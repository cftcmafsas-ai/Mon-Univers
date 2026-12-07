import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { ok: false, error: "Méthode non autorisée." });

  const auth = await authorizeRequest(req, "mon-univers");
  if (!auth.ok) return auth.response;
  const { user, serviceClient, accessLevel } = auth.context;
  if (accessLevel !== "admin") return jsonResponse(req, 403, { ok: false, error: "Réservé au propriétaire de Mon Univers." });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
  }
  if (body.action !== "overview") return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });

  const [appsResult, capabilitiesResult, profileResult, logsResult, sessionsResult] = await Promise.all([
    serviceClient.from("managed_apps").select("slug,name,base_url").eq("owner_id", user.id).order("name"),
    serviceClient.from("ai_capability_catalog").select("capability_key,description,permission_level,risk_level,provider,is_enabled,sort_order").order("sort_order"),
    serviceClient.from("ai_assistant_profiles").select("assistant_name,secret_configured,workspace_ai_access_granted_at,workspace_ai_access_revoked_at,confirm_actions").eq("owner_id", user.id).maybeSingle(),
    serviceClient.from("ai_tool_logs").select("result_status,created_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    serviceClient.from("ai_trust_sessions").select("id,expires_at").eq("owner_id", user.id).or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).limit(1),
  ]);
  const errors = [appsResult.error, capabilitiesResult.error, profileResult.error, logsResult.error, sessionsResult.error].filter(Boolean);
  if (errors.length) {
    console.error("fifou-control overview:", errors);
    return jsonResponse(req, 500, { ok: false, error: "Le tableau de pilotage FIFOU est momentanément indisponible." });
  }
  const capabilities = capabilitiesResult.data ?? [];
  const logs = logsResult.data ?? [];
  const grantedAt = profileResult.data?.workspace_ai_access_granted_at ? new Date(profileResult.data.workspace_ai_access_granted_at).getTime() : 0;
  const revokedAt = profileResult.data?.workspace_ai_access_revoked_at ? new Date(profileResult.data.workspace_ai_access_revoked_at).getTime() : 0;
  return jsonResponse(req, 200, {
    ok: true,
    assistant: {
      name: profileResult.data?.assistant_name ?? "FIFOU",
      secret_configured: !!profileResult.data?.secret_configured,
      workspace_access_granted: !!grantedAt && revokedAt < grantedAt,
      session_unlocked: (sessionsResult.data ?? []).length > 0,
      confirm_actions: profileResult.data?.confirm_actions ?? true,
    },
    applications: appsResult.data ?? [],
    capabilities,
    totals: {
      applications: (appsResult.data ?? []).length,
      capabilities: capabilities.length,
      enabled_capabilities: capabilities.filter((item) => item.is_enabled).length,
      read_capabilities: capabilities.filter((item) => item.risk_level === "read").length,
      write_capabilities: capabilities.filter((item) => item.risk_level === "write").length,
      delete_capabilities: capabilities.filter((item) => item.risk_level === "delete").length,
      tool_calls_last_200: logs.length,
      successful_calls: logs.filter((item) => item.result_status === "success").length,
      failed_calls: logs.filter((item) => item.result_status === "error").length,
    },
    recent_activity: logs.slice(0, 12),
  });
});
