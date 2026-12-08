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

  const [appsResult, capabilitiesResult, profileResult, logsResult, connectionsResult, recordsResult, inventoryResults] = await Promise.all([
    serviceClient.from("managed_apps").select("slug,name,base_url").eq("owner_id", user.id).order("name"),
    serviceClient.from("ai_capability_catalog").select("capability_key,description,endpoint,tool_name,params,permission_level,risk_level,catalog_version,availability_scope,provider,is_enabled,sort_order").order("sort_order"),
    serviceClient.from("ai_assistant_profiles").select("assistant_name,workspace_ai_access_granted_at,workspace_ai_access_revoked_at,confirm_actions").eq("owner_id", user.id).maybeSingle(),
    serviceClient.from("ai_tool_logs").select("result_status,created_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
    serviceClient.from("service_connections").select("id,provider,account_label,status,scopes,token_expires_at,connected_at,revoked_at").eq("owner_id", user.id).order("provider"),
    serviceClient.from("app_records").select("app_slug").eq("owner_id", user.id),
    Promise.all([
      serviceClient.from("app_records").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
      serviceClient.from("central_contacts").select("id", { count: "exact", head: true }).eq("owner_id", user.id).is("archived_at", null),
      serviceClient.from("communication_events").select("id", { count: "exact", head: true }).eq("owner_id", user.id).is("deleted_at", null),
      serviceClient.from("mail_messages").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
      serviceClient.from("mail_connections").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
      serviceClient.from("photo_collections").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      serviceClient.from("photo_contacts").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      serviceClient.from("files").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      serviceClient.from("folders").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      serviceClient.from("storage_file_index").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
    ]),
  ]);
  const inventoryErrors = inventoryResults.map((item) => item.error).filter(Boolean);
  const errors = [appsResult.error, capabilitiesResult.error, profileResult.error, logsResult.error, connectionsResult.error, recordsResult.error, ...inventoryErrors].filter(Boolean);
  if (errors.length) {
    console.error("fifou-control overview:", errors);
    return jsonResponse(req, 500, { ok: false, error: "Le tableau de pilotage FIFOU est momentanément indisponible." });
  }
  const capabilities = capabilitiesResult.data ?? [];
  const logs = logsResult.data ?? [];
  const inventoryLabels = ["Enregistrements applicatifs", "Contacts centraux", "Historique des communications", "Messages de messagerie", "Comptes de messagerie", "Collections photo Mon Nuage", "Contacts photo Mon Nuage", "Fichiers indexés par Ma Gestion Web", "Dossiers Ma Gestion Web", "Fichiers dans le stockage central"];
  const inventoryKeys = ["app_records", "central_contacts", "communication_events", "mail_messages", "mail_connections", "photo_collections", "photo_contacts", "files", "folders", "storage_file_index"];
  const dataInventory = inventoryResults.map((item, index) => ({ key: inventoryKeys[index], label: inventoryLabels[index], count: item.count ?? 0 }));
  const now = Date.now();
  const connections = (connectionsResult.data ?? []).map((item) => {
    const expiresAt = item.token_expires_at ? new Date(item.token_expires_at).getTime() : null;
    const health = item.revoked_at || item.status === "revoked"
      ? "revoked"
      : expiresAt !== null && Number.isFinite(expiresAt) && expiresAt <= now
        ? "expired"
        : item.status === "connected" ? "connected" : "attention";
    return { id: item.id, provider: item.provider, account_label: item.account_label, status: item.status, health, scopes: item.scopes ?? [], token_expires_at: item.token_expires_at, connected_at: item.connected_at };
  });
  const recordCounts = new Map<string, number>();
  for (const record of recordsResult.data ?? []) recordCounts.set(record.app_slug, (recordCounts.get(record.app_slug) ?? 0) + 1);
  const applications = (appsResult.data ?? []).map((app) => ({ ...app, central_records: recordCounts.get(app.slug) ?? 0 }));
  const grantedAt = profileResult.data?.workspace_ai_access_granted_at ? new Date(profileResult.data.workspace_ai_access_granted_at).getTime() : 0;
  const revokedAt = profileResult.data?.workspace_ai_access_revoked_at ? new Date(profileResult.data.workspace_ai_access_revoked_at).getTime() : 0;
  return jsonResponse(req, 200, {
    ok: true,
    assistant: {
      name: profileResult.data?.assistant_name ?? "FIFOU",
      workspace_access_granted: !!grantedAt && revokedAt < grantedAt,
      confirm_actions: profileResult.data?.confirm_actions ?? true,
    },
    applications,
    service_connections: connections,
    data_inventory: dataInventory,
    capabilities,
    totals: {
      applications: applications.length,
      central_records: (recordsResult.data ?? []).length,
      indexed_data_records: dataInventory.reduce((sum, item) => sum + item.count, 0),
      service_connections: connections.length,
      operational_connections: connections.filter((item) => item.health === "connected").length,
      expired_connections: connections.filter((item) => item.health === "expired").length,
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
