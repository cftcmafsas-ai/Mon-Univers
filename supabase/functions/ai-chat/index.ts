import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";
const MAX_ITERATIONS = 5;
const SYSTEM_PROMPT = "Tu es l'assistant de Mon Univers. Tu peux appeler les outils fournis pour agir sur les données, fichiers et préférences de l'utilisateur. Réponds en français. Ne prétends jamais avoir fait une action si tu ne l'as pas réellement faite via un outil.";

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function reply(req: Request, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" } });
}
function schemaType(value: string): string | undefined {
  switch (value.trim().toLowerCase().replace(/\?$/, "").trim()) {
    case "string": return "STRING";
    case "number": return "NUMBER";
    case "integer": return "INTEGER";
    case "boolean": return "BOOLEAN";
    case "object": return "OBJECT";
    case "array": return "ARRAY";
    default: return undefined;
  }
}

/** Convertit le manifeste réel name/description/params en function_declarations Gemini. */
export function convertManifestToGeminiTools(manifest: unknown): JsonObject[] {
  if (!isObject(manifest) || !Array.isArray(manifest.tools)) throw new Error("Manifeste invalide : tools absent.");
  const declarations = manifest.tools.map((entry) => {
    if (!isObject(entry) || typeof entry.name !== "string" || typeof entry.description !== "string" || !isObject(entry.params)) {
      throw new Error("Déclaration d'outil invalide dans le manifeste.");
    }
    const properties: JsonObject = {};
    const required: string[] = [];
    for (const [name, raw] of Object.entries(entry.params)) {
      if (typeof raw !== "string") continue;
      const optional = raw.trim().endsWith("?");
      const descriptor = raw.trim().replace(/\?$/, "").trim();
      const type = schemaType(descriptor);
      properties[name] = {
        ...(type ? { type } : {}),
        description: type ? `Paramètre ${name} (${descriptor}).` : `Paramètre ${name} : ${descriptor}.`,
        ...(type === "ARRAY" ? { items: { type: "STRING" } } : {}),
      };
      if (!optional) required.push(name);
    }
    return {
      name: entry.name,
      description: entry.description,
      parameters: { type: "OBJECT", properties, ...(required.length ? { required } : {}) },
    };
  });
  return [{ function_declarations: declarations }];
}
function textFromParts(parts: unknown[]): string {
  return parts.filter((p): p is JsonObject => isObject(p) && typeof p.text === "string")
    .map((p) => p.text as string).join("").trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return reply(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return reply(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: JsonObject;
  try {
    const value: unknown = await req.json();
    if (!isObject(value)) throw new Error("invalid_json");
    body = value;
  } catch {
    return reply(req, 400, { ok: false, error: "Corps JSON invalide." });
  }
  const appSlug = typeof body.app_slug === "string" ? body.app_slug.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!appSlug || !message) return reply(req, 400, { ok: false, error: "Les champs app_slug et message sont obligatoires." });

  const auth = await authorizeRequest(req, appSlug);
  if (!auth.ok) {
    let error = "Authentification ou autorisation refusée.";
    try {
      const result: unknown = await auth.response.clone().json();
      if (isObject(result) && typeof result.error === "string") error = result.error;
    } catch { /* message générique */ }
    return reply(req, auth.response.status, { ok: false, error });
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!apiKey || !supabaseUrl || !anonKey) return reply(req, 500, { ok: false, error: "Configuration serveur incomplète : GEMINI_API_KEY ou Supabase absent." });

  let geminiTools: JsonObject[];
  try {
    const manifestUrl = new URL("../../../TOOLS_MANIFEST.json", import.meta.url);
    const manifest: unknown = JSON.parse(await Deno.readTextFile(manifestUrl));
    geminiTools = convertManifestToGeminiTools(manifest);
  } catch (error) {
    console.error("ai-chat: manifeste inaccessible/invalide", error);
    return reply(req, 500, { ok: false, error: "Le manifeste des outils est indisponible ou invalide." });
  }

  const bearer = req.headers.get("Authorization") ?? "";
  const contents: JsonObject[] = [{ role: "user", parts: [{ text: message }] }];
  const toolsUsed: string[] = [];

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
    let response: Response;
    try {
      response = await fetch(GEMINI_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          tools: geminiTools,
          toolConfig: { functionCallingConfig: { mode: "AUTO" } },
        }),
      });
    } catch (error) {
      console.error("ai-chat: connexion Gemini impossible", error);
      return reply(req, 502, { ok: false, error: "Impossible de joindre Gemini." });
    }

    let result: unknown;
    try { result = await response.json(); } catch { result = null; }
    if (!response.ok || !isObject(result)) {
      const message = isObject(result) && isObject(result.error) && typeof result.error.message === "string"
        ? result.error.message : "Gemini a renvoyé une réponse invalide.";
      console.error("ai-chat: erreur Gemini", response.status, message);
      return reply(req, 502, { ok: false, error: message });
    }
    const candidates = Array.isArray(result.candidates) ? result.candidates : [];
    const candidate = candidates[0];
    if (!isObject(candidate) || !isObject(candidate.content) || !Array.isArray(candidate.content.parts)) {
      return reply(req, 502, { ok: false, error: "Gemini n'a fourni aucun contenu exploitable." });
    }
    const parts = candidate.content.parts.filter(isObject);
    const calls = parts.filter((part) => isObject(part.functionCall));
    if (calls.length === 0) {
      const message = textFromParts(parts);
      if (!message) return reply(req, 502, { ok: false, error: "Gemini a renvoyé une réponse finale vide." });
      return reply(req, 200, { ok: true, message, tools_used: toolsUsed, iterations: iteration });
    }

    contents.push({ role: "model", parts });
    const functionResponses: JsonObject[] = [];
    for (const part of calls) {
      const call = part.functionCall;
      if (!isObject(call) || typeof call.name !== "string" || !call.name.trim()) {
        return reply(req, 502, { ok: false, error: "Appel d'outil Gemini mal formé." });
      }
      const toolName = call.name;
      const args: JsonObject = isObject(call.args) ? { ...call.args } : {};
      if (!Object.prototype.hasOwnProperty.call(args, "app_slug")) args.app_slug = appSlug;

      let toolResult: JsonObject;
      try {
        const toolResponse = await fetch(`${supabaseUrl}/functions/v1/ai-tools`, {
          method: "POST",
          headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ tool_name: toolName, params: args }),
        });
        const parsed: unknown = await toolResponse.json();
        toolResult = isObject(parsed) ? parsed : { ok: false, error: "Réponse d'outil invalide." };
        if (!toolResponse.ok) toolResult.ok = false;
      } catch (error) {
        console.error("ai-chat: exécution outil échouée", toolName, error);
        toolResult = { ok: false, error: "Impossible d'exécuter cet outil." };
      }
      toolsUsed.push(toolName);
      functionResponses.push({ functionResponse: { name: toolName, response: toolResult } });
    }
    // Gemini attend functionResponse dans un message de rôle user.
    contents.push({ role: "user", parts: functionResponses });
  }

  return reply(req, 200, {
    ok: false,
    error: `Limite de ${MAX_ITERATIONS} itérations atteinte avant une réponse finale.`,
    tools_used: toolsUsed,
    iterations: MAX_ITERATIONS,
  });
});
