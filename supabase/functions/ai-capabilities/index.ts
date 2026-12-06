import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;

function response(req: Request, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

Deno.serve(async (req: Request) => {
  if (!isAllowedOrigin(req)) return response(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders(req) });
  if (req.method !== "POST") return response(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: JsonObject;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) throw new Error("invalid_json");
    body = parsed;
  } catch {
    return response(req, 400, { ok: false, error: "Corps JSON invalide." });
  }

  const appSlug = typeof body.app_slug === "string" ? body.app_slug.trim() : "";
  if (!appSlug) return response(req, 400, { ok: false, error: "Le champ app_slug est obligatoire." });

  const authorization = await authorizeRequest(req, appSlug);
  if (!authorization.ok) {
    let error = "Authentification ou autorisation refusée.";
    try {
      const parsed: unknown = await authorization.response.clone().json();
      if (isObject(parsed) && typeof parsed.error === "string") error = parsed.error;
    } catch { /* conserve le message générique */ }
    return response(req, authorization.response.status, { ok: false, error });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return response(req, 500, { ok: false, error: "Configuration du catalogue FIFOU indisponible." });
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: rows, error } = await serviceClient
    .from("ai_capability_catalog")
    .select("capability_key, description, endpoint, tool_name, params, permission_level, risk_level, catalog_version, availability_scope, provider")
    .eq("is_enabled", true)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("ai-capabilities: lecture du catalogue impossible", error);
    return response(req, 503, { ok: false, error: "Le catalogue universel FIFOU est temporairement indisponible." });
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return response(req, 503, { ok: false, error: "Le catalogue universel FIFOU n'est pas encore initialisé." });
  }

  const versions = [...new Set(rows.map((row: JsonObject) => String(row.catalog_version ?? "")))];
  if (versions.length !== 1 || !versions[0]) {
    return response(req, 503, { ok: false, error: "Le catalogue FIFOU contient des versions incohérentes." });
  }

  const capabilities = rows.map((row: JsonObject) => {
    if (
      typeof row.capability_key !== "string" ||
      typeof row.description !== "string" ||
      typeof row.endpoint !== "string" ||
      typeof row.tool_name !== "string" ||
      !isObject(row.params)
    ) throw new Error("Déclaration invalide dans le catalogue FIFOU.");

    const scope = Array.isArray(row.availability_scope) ? row.availability_scope : ["*"];
    return {
      id: row.capability_key,
      name: row.capability_key,
      description: row.description,
      endpoint: row.endpoint,
      tool_name: row.tool_name,
      params: row.params,
      permission: row.permission_level,
      risk: row.risk_level,
      provider: row.provider,
      availability_scope: scope,
      available: scope.includes("*") || scope.includes(appSlug),
    };
  });

  return response(req, 200, {
    ok: true,
    assistant: "FIFOU",
    app_slug: appSlug,
    catalog_version: versions[0],
    distribution: "universal",
    total: capabilities.length,
    capabilities,
  });
});
