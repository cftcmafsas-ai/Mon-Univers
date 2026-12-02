import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";
const MAX_ITERATIONS = 5;
const SYSTEM_PROMPT = "Tu es l'assistant de Mon Univers. Tu peux appeler les outils fournis pour agir sur les données, fichiers et préférences de l'utilisateur. Réponds en français. Ne prétends jamais avoir fait une action si tu ne l'as pas réellement faite via un outil.";

function isObject(value: unknown): value is JsonObject { return value !== null && typeof value === "object" && !Array.isArray(value); }
function reply(req: Request, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" } });
}
function schemaType(value: string): string | undefined {
  switch (value.trim().toLowerCase().replace(/\?$/, "").trim()) {
    case "string": return "STRING"; case "number": return "NUMBER"; case "integer": return "INTEGER";
    case "boolean": return "BOOLEAN"; case "object": return "OBJECT"; case "array": return "ARRAY"; default: return undefined;
  }
}
export function convertManifestToGeminiTools(manifest: unknown): JsonObject[] {
  if (!isObject(manifest) || !Array.isArray(manifest.tools)) throw new Error("Manifeste invalide : tools absent.");
  const declarations = manifest.tools.map((entry) => {
    if (!isObject(entry) || typeof entry.name !== "string" || typeof entry.description !== "string" || !isObject(entry.params)) throw new Error("Déclaration d'outil invalide dans le manifeste.");
    const properties: JsonObject = {}; const required: string[] = [];
    for (const [name, raw] of Object.entries(entry.params)) {
      if (typeof raw !== "string") continue;
      const optional = raw.trim().endsWith("?"); const descriptor = raw.trim().replace(/\?$/, "").trim(); const type = schemaType(descriptor);
      properties[name] = { ...(type ? { type } : {}), description: type ? "Paramètre " + name + " (" + descriptor + ")." : "Paramètre " + name + " : " + descriptor + ".", ...(type === "ARRAY" ? { items: { type: "STRING" } } : {}) };
      if (!optional) required.push(name);
    }
    return { name: entry.name, description: entry.description, parameters: { type: "OBJECT", properties, ...(required.length ? { required } : {}) } };
  });
  return [{ function_declarations: declarations }];
}
function textFromParts(parts: unknown[]): string {
  return parts.filter((p): p is JsonObject => isObject(p) && typeof p.text === "string").map((p) => p.text as string).join("").trim();
}
function messageTitle(message: string): string {
  const clean = message.replace(/\s+/g, " ").trim(); return clean.length > 72 ? clean.slice(0, 69) + "…" : clean || "Nouvelle conversation";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return reply(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return reply(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: JsonObject;
  try { const value: unknown = await req.json(); if (!isObject(value)) throw new Error("invalid_json"); body = value; }
  catch { return reply(req, 400, { ok: false, error: "Corps JSON invalide." }); }

  const action = typeof body.action === "string" ? body.action : "chat";
  const appSlug = typeof body.app_slug === "string" ? body.app_slug.trim() : "";
  if (!appSlug) return reply(req, 400, { ok: false, error: "Le champ app_slug est obligatoire." });

  const auth = await authorizeRequest(req, appSlug);
  if (!auth.ok) {
    let error = "Authentification ou autorisation refusée.";
    try { const result: unknown = await auth.response.clone().json(); if (isObject(result) && typeof result.error === "string") error = result.error; } catch { /* message générique */ }
    return reply(req, auth.response.status, { ok: false, error });
  }
  const { user, userClient } = auth.context;

  if (action === "history") {
    const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
    if (conversationId) {
      const { data: conversation, error: conversationError } = await userClient.from("ai_conversations").select("id").eq("id", conversationId).eq("owner_id", user.id).maybeSingle();
      if (conversationError) return reply(req, 500, { ok: false, error: "Impossible de charger cette conversation." });
      if (!conversation) return reply(req, 404, { ok: false, error: "Conversation introuvable." });
      const { data: rows, error } = await userClient.from("ai_messages").select("id, role, content, tools_used, iterations, tokens_used, created_at").eq("conversation_id", conversationId).eq("owner_id", user.id).order("created_at", { ascending: true });
      if (error) return reply(req, 500, { ok: false, error: "Impossible de charger les messages." });
      return reply(req, 200, { ok: true, conversation_id: conversationId, messages: rows ?? [] });
    }
    const { data: rows, error } = await userClient.from("ai_conversations").select("id, app_slug, title, updated_at, ai_messages(count)").eq("owner_id", user.id).eq("archived", false).order("updated_at", { ascending: false }).limit(10);
    if (error) return reply(req, 500, { ok: false, error: "Impossible de charger les conversations récentes." });
    const conversations = (rows ?? []).map((row: JsonObject) => {
      const relation = Array.isArray(row.ai_messages) ? row.ai_messages[0] : null;
      const count = isObject(relation) && typeof relation.count === "number" ? relation.count : 0;
      return { id: row.id, app_slug: row.app_slug, title: row.title, updated_at: row.updated_at, message_count: count };
    });
    return reply(req, 200, { ok: true, conversations });
  }
  if (action !== "chat") return reply(req, 400, { ok: false, error: "Action inconnue." });

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return reply(req, 400, { ok: false, error: "Le champ message est obligatoire." });
  if (message.length > 20000) return reply(req, 413, { ok: false, error: "Le message est trop long." });

  const apiKey = Deno.env.get("GEMINI_API_KEY"); const supabaseUrl = Deno.env.get("SUPABASE_URL"); const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!apiKey || !supabaseUrl || !anonKey) return reply(req, 500, { ok: false, error: "Configuration serveur incomplète : GEMINI_API_KEY ou Supabase absent." });

  let geminiTools: JsonObject[];
  try { const manifestUrl = new URL("../../../TOOLS_MANIFEST.json", import.meta.url); const manifest: unknown = JSON.parse(await Deno.readTextFile(manifestUrl)); geminiTools = convertManifestToGeminiTools(manifest); }
  catch (error) { console.error("ai-chat: manifeste inaccessible/invalide", error); return reply(req, 500, { ok: false, error: "Le manifeste des outils est indisponible ou invalide." }); }

  let conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
  let previousMessages: JsonObject[] = [];
  if (conversationId) {
    const { data: conversation, error } = await userClient.from("ai_conversations").select("id").eq("id", conversationId).eq("owner_id", user.id).maybeSingle();
    if (error) return reply(req, 500, { ok: false, error: "Impossible de vérifier la conversation." });
    if (!conversation) return reply(req, 404, { ok: false, error: "Conversation introuvable ou inaccessible." });
    const { data: previous, error: historyError } = await userClient.from("ai_messages").select("role, content").eq("conversation_id", conversationId).eq("owner_id", user.id).in("role", ["user", "assistant"]).order("created_at", { ascending: false }).limit(20);
    if (historyError) return reply(req, 500, { ok: false, error: "Impossible de récupérer le contexte précédent." });
    previousMessages = (previous ?? []).reverse() as JsonObject[];
  } else {
    const { data: created, error } = await userClient.from("ai_conversations").insert({ owner_id: user.id, app_slug: appSlug, title: messageTitle(message) }).select("id").single();
    if (error || !created) { console.error("ai-chat: création conversation impossible", error); return reply(req, 500, { ok: false, error: "Impossible de créer une conversation persistante." }); }
    conversationId = created.id as string;
  }

  const { error: saveUserError } = await userClient.from("ai_messages").insert({ conversation_id: conversationId, owner_id: user.id, role: "user", content: message });
  if (saveUserError) { console.error("ai-chat: sauvegarde message utilisateur impossible", saveUserError); return reply(req, 500, { ok: false, error: "Impossible d'enregistrer votre message." }); }
  await userClient.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("owner_id", user.id);

  const bearer = req.headers.get("Authorization") ?? "";
  const contents: JsonObject[] = previousMessages.map((row) => ({ role: row.role === "assistant" ? "model" : "user", parts: [{ text: String(row.content ?? "") }] }));
  contents.push({ role: "user", parts: [{ text: message }] });
  const toolsUsed: string[] = []; let finalText = ""; let totalTokens: number | null = null; let completedIterations = 0;

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
    completedIterations = iteration;
    let response: Response;
    try {
      response = await fetch(GEMINI_URL, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] }, contents, tools: geminiTools, toolConfig: { functionCallingConfig: { mode: "AUTO" } } }) });
    } catch (error) { console.error("ai-chat: connexion Gemini impossible", error); return reply(req, 502, { ok: false, error: "Impossible de joindre Gemini.", conversation_id: conversationId }); }

    let result: unknown; try { result = await response.json(); } catch { result = null; }
    if (!response.ok || !isObject(result)) {
      const errorMessage = isObject(result) && isObject(result.error) && typeof result.error.message === "string" ? result.error.message : "Gemini a renvoyé une réponse invalide.";
      console.error("ai-chat: erreur Gemini", response.status, errorMessage); return reply(req, 502, { ok: false, error: errorMessage, conversation_id: conversationId });
    }
    if (isObject(result.usageMetadata) && typeof result.usageMetadata.totalTokenCount === "number") totalTokens = result.usageMetadata.totalTokenCount;
    const candidates = Array.isArray(result.candidates) ? result.candidates : []; const candidate = candidates[0];
    if (!isObject(candidate) || !isObject(candidate.content) || !Array.isArray(candidate.content.parts)) return reply(req, 502, { ok: false, error: "Gemini n'a fourni aucun contenu exploitable.", conversation_id: conversationId });
    const parts = candidate.content.parts.filter(isObject); const calls = parts.filter((part) => isObject(part.functionCall));
    if (calls.length === 0) { finalText = textFromParts(parts); if (!finalText) return reply(req, 502, { ok: false, error: "Gemini a renvoyé une réponse finale vide.", conversation_id: conversationId }); break; }

    contents.push({ role: "model", parts }); const functionResponses: JsonObject[] = [];
    for (const part of calls) {
      const call = part.functionCall;
      if (!isObject(call) || typeof call.name !== "string" || !call.name.trim()) return reply(req, 502, { ok: false, error: "Appel d'outil Gemini mal formé.", conversation_id: conversationId });
      const toolName = call.name; const args: JsonObject = isObject(call.args) ? { ...call.args } : {};
      if (!Object.prototype.hasOwnProperty.call(args, "app_slug")) args.app_slug = appSlug;
      let toolResult: JsonObject;
      try {
        const toolResponse = await fetch(supabaseUrl + "/functions/v1/ai-tools", { method: "POST", headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ tool_name: toolName, params: args }) });
        const parsed: unknown = await toolResponse.json(); toolResult = isObject(parsed) ? parsed : { ok: false, error: "Réponse d'outil invalide." }; if (!toolResponse.ok) toolResult.ok = false;
      } catch (error) { console.error("ai-chat: exécution outil échouée", toolName, error); toolResult = { ok: false, error: "Impossible d'exécuter cet outil." }; }
      toolsUsed.push(toolName); functionResponses.push({ functionResponse: { name: toolName, response: toolResult } });
    }
    contents.push({ role: "user", parts: functionResponses });
  }

  if (!finalText) return reply(req, 200, { ok: false, error: "Limite de " + MAX_ITERATIONS + " itérations atteinte avant une réponse finale.", conversation_id: conversationId, tools_used: toolsUsed, iterations: completedIterations });

  const { error: saveAssistantError } = await userClient.from("ai_messages").insert({ conversation_id: conversationId, owner_id: user.id, role: "assistant", content: finalText, tools_used: toolsUsed, iterations: completedIterations, tokens_used: totalTokens });
  if (saveAssistantError) { console.error("ai-chat: sauvegarde réponse assistant impossible", saveAssistantError); return reply(req, 500, { ok: false, error: "La réponse a été générée mais son enregistrement a échoué.", conversation_id: conversationId }); }
  await userClient.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("owner_id", user.id);
  return reply(req, 200, { ok: true, conversation_id: conversationId, message: finalText, tools_used: toolsUsed, iterations: completedIterations });
});
