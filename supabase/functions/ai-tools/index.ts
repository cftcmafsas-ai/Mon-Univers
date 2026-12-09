import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;

const MAX_LOG_VALUE_LENGTH = 1000;

const SENSITIVE_LOG_KEYS = new Set([
  "password",
  "token",
  "secret",
  "key",
  "access_token",
  "refresh_token",
]);

function sanitizeLogParams(value: unknown, toolName: string, currentKey = ""): unknown {
  if (SENSITIVE_LOG_KEYS.has(currentKey.toLowerCase())) {
    return "[REDACTED]";
  }
  const contactPrivateKeys = new Set(["display_name","first_name","last_name","email","phone","company","job_title","notes","addresses","social_links","tags"]);
  if (["list_contacts","create_contact","update_contact","archive_contact","restore_contact","find_duplicate_contacts","merge_contacts"].includes(toolName) && contactPrivateKeys.has(currentKey.toLowerCase())) {
    return "[CONTACT_DATA_REDACTED]";
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogParams(item, toolName));
  }

  if (isObject(value)) {
    const sanitized: JsonObject = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      if (toolName === "upload_file" && (key === "content" || key === "content_base64")) {
        const length = typeof nestedValue === "string" ? nestedValue.length : 0;
        sanitized[key] = `[BASE64_TRUNCATED: ${length} chars]`;
      } else {
        sanitized[key] = sanitizeLogParams(nestedValue, toolName, key);
      }
    }
    return sanitized;
  }

  if (typeof value === "string" && value.length > MAX_LOG_VALUE_LENGTH) {
    return value.slice(0, MAX_LOG_VALUE_LENGTH) + "...[truncated]";
  }

  return value;
}

type ToolRoute = {
  functionName: "app-records" | "app-storage" | "app-preferences" | "central-contacts";
  action: string;
};

const TOOL_ROUTES: Record<string, ToolRoute> = {
  list_records: { functionName: "app-records", action: "list" },
  get_record: { functionName: "app-records", action: "get" },
  create_record: { functionName: "app-records", action: "create" },
  update_record: { functionName: "app-records", action: "update" },
  delete_record: { functionName: "app-records", action: "delete" },
  list_files: { functionName: "app-storage", action: "list" },
  create_folder: { functionName: "app-storage", action: "create-folder" },
  move_file: { functionName: "app-storage", action: "move" },
  find_duplicate_files: { functionName: "app-storage", action: "find-duplicates" },
  upload_file: { functionName: "app-storage", action: "upload" },
  download_file: { functionName: "app-storage", action: "download" },
  delete_file: { functionName: "app-storage", action: "delete" },
  get_preference: { functionName: "app-preferences", action: "get" },
  set_preference: { functionName: "app-preferences", action: "set" },
  list_preferences: { functionName: "app-preferences", action: "list" },
  list_contacts: { functionName: "central-contacts", action: "list" },
  create_contact: { functionName: "central-contacts", action: "create" },
  update_contact: { functionName: "central-contacts", action: "update" },
  archive_contact: { functionName: "central-contacts", action: "archive" },
  restore_contact: { functionName: "central-contacts", action: "restore" },
  find_duplicate_contacts: { functionName: "central-contacts", action: "find-duplicates" },
  merge_contacts: { functionName: "central-contacts", action: "merge" },
};

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function response(
  req: Request,
  status: number,
  body: { ok: boolean; tool_name: string; data?: unknown; error?: string; timestamp: string },
): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(req) });
}

function errorMessage(value: unknown, fallback: string): string {
  if (isObject(value) && typeof value.error === "string") return value.error;
  return fallback;
}

Deno.serve(async (req: Request) => {
  const startedAt = performance.now();
  let toolName = "unknown";

  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) {
      return response(req, 403, {
        ok: false, tool_name: toolName, error: "Origine refusée.", timestamp: new Date().toISOString(),
      });
    }
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }

  if (!isAllowedOrigin(req)) {
    return response(req, 403, {
      ok: false, tool_name: toolName, error: "Origine refusée.", timestamp: new Date().toISOString(),
    });
  }

  if (req.method !== "POST") {
    return response(req, 405, {
      ok: false, tool_name: toolName, error: "Méthode non autorisée.", timestamp: new Date().toISOString(),
    });
  }

  let body: JsonObject;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) throw new Error("invalid_json");
    body = parsed;
  } catch {
    return response(req, 400, {
      ok: false, tool_name: toolName, error: "Corps JSON invalide.", timestamp: new Date().toISOString(),
    });
  }

  toolName = requiredString(body.tool_name) ? body.tool_name : "unknown";
  const params = body.params;
  if (!isObject(params)) {
    return response(req, 400, {
      ok: false, tool_name: toolName, error: "params doit être un objet JSON.", timestamp: new Date().toISOString(),
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorizationHeader = req.headers.get("Authorization") ?? "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response(req, 500, {
      ok: false, tool_name: toolName, error: "Configuration serveur indisponible.", timestamp: new Date().toISOString(),
    });
  }

  const internalOwnerId = req.headers.get("x-fifou-internal-owner") ?? "";
  const internalSecret = req.headers.get("x-job-secret") ?? "";
  const internalReadTools = new Set(["list_records","get_record","list_files","find_duplicate_files","download_file","get_preference","list_preferences"]);
  let ownerId: string;
  let internalCall = false;
  if (internalOwnerId) {
    if (!internalReadTools.has(toolName)) {
      return response(req, 403, { ok: false, tool_name: toolName, error: "Les automatisations sont limitées aux outils de consultation.", timestamp: new Date().toISOString() });
    }
    const serverClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: secretValid, error: secretError } = await serverClient.rpc("verify_ai_jobs_runner_secret", { p_secret: internalSecret });
    if (secretError || secretValid !== true) return response(req, 401, { ok: false, tool_name: toolName, error: "Authentification interne refusée.", timestamp: new Date().toISOString() });
    const { data: userData, error: userError } = await serverClient.auth.admin.getUserById(internalOwnerId);
    if (userError || !userData.user) return response(req, 401, { ok: false, tool_name: toolName, error: "Propriétaire introuvable.", timestamp: new Date().toISOString() });
    const { data: profile, error: profileError } = await serverClient.from("ai_assistant_profiles").select("workspace_ai_access_granted_at,workspace_ai_access_revoked_at").eq("owner_id", internalOwnerId).maybeSingle();
    const grantedAt = profile?.workspace_ai_access_granted_at ? new Date(profile.workspace_ai_access_granted_at).getTime() : 0;
    const revokedAt = profile?.workspace_ai_access_revoked_at ? new Date(profile.workspace_ai_access_revoked_at).getTime() : 0;
    if (profileError || !grantedAt || revokedAt >= grantedAt) return response(req, 403, { ok: false, tool_name: toolName, error: "Accès FIFOU non autorisé ou révoqué.", timestamp: new Date().toISOString() });
    const appSlug = params.app_slug;
    if (!requiredString(appSlug)) return response(req, 400, { ok: false, tool_name: toolName, error: "params.app_slug est obligatoire.", timestamp: new Date().toISOString() });
    const { data: access, error: accessError } = await serverClient.from("app_access").select("access_level, managed_apps!inner(slug)").eq("user_id", internalOwnerId).eq("managed_apps.slug", appSlug).maybeSingle();
    if (accessError || !access || !["admin","user","viewer"].includes(access.access_level)) return response(req, 403, { ok: false, tool_name: toolName, error: "Aucun accès à cette application.", timestamp: new Date().toISOString() });
    const { data: appPermission, error: permissionError } = await serverClient.from("ai_app_permissions").select("can_read,enabled").eq("owner_id", internalOwnerId).eq("app_slug", appSlug).maybeSingle();
    if (permissionError || !appPermission?.enabled || appPermission.can_read !== true) return response(req, 403, { ok: false, tool_name: toolName, error: "La consultation de cette application n'est pas autorisée pour FIFOU.", timestamp: new Date().toISOString() });
    ownerId = internalOwnerId;
    internalCall = true;
  } else {
    const globalContactTools = new Set(["list_contacts","create_contact","update_contact","archive_contact","restore_contact","find_duplicate_contacts","merge_contacts"]);
    const appSlug = globalContactTools.has(toolName) ? "mon-univers" : params.app_slug;
    if (!requiredString(appSlug)) {
      return response(req, 400, {
        ok: false, tool_name: toolName, error: "params.app_slug est obligatoire.", timestamp: new Date().toISOString(),
      });
    }
    if (globalContactTools.has(toolName) && params.app_slug !== undefined && params.app_slug !== "mon-univers") {
      return response(req, 403, { ok: false, tool_name: toolName, error: "Le carnet central est réservé au contexte Mon Univers.", timestamp: new Date().toISOString() });
    }
    const authorization = await authorizeRequest(req, appSlug);
    if (!authorization.ok) {
      let authError = "Authentification ou autorisation refusée.";
      try {
        authError = errorMessage(await authorization.response.clone().json(), authError);
      } catch { /* conserve le message générique */ }
      return response(req, authorization.response.status, {
        ok: false, tool_name: toolName, error: authError, timestamp: new Date().toISOString(),
      });
    }
    ownerId = authorization.context.user.id;
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (!internalCall) {
    const { data: assistantProfile, error: assistantProfileError } = await serviceClient
      .from("ai_assistant_profiles")
      .select("workspace_ai_access_granted_at,workspace_ai_access_revoked_at")
      .eq("owner_id", ownerId).maybeSingle();
    const grantedAt = assistantProfile?.workspace_ai_access_granted_at ? new Date(assistantProfile.workspace_ai_access_granted_at).getTime() : 0;
    const revokedAt = assistantProfile?.workspace_ai_access_revoked_at ? new Date(assistantProfile.workspace_ai_access_revoked_at).getTime() : 0;
    if (assistantProfileError || !grantedAt || revokedAt >= grantedAt) {
      return response(req, 403, { ok: false, tool_name: toolName, error: "Accès FIFOU non autorisé ou révoqué.", timestamp: new Date().toISOString() });
    }
    const globalContactTools = new Set(["list_contacts","create_contact","update_contact","archive_contact","restore_contact","find_duplicate_contacts","merge_contacts"]);
    const appSlug = globalContactTools.has(toolName) ? "mon-univers" : String(params.app_slug ?? "");
    const permissionColumns: Record<string, string[]> = {
      list_records: ["can_read"], get_record: ["can_read"],
      list_files: ["can_read"], find_duplicate_files: ["can_read"], download_file: ["can_read"],
      get_preference: ["can_read"], list_preferences: ["can_read"],
      list_contacts: ["can_read"], find_duplicate_contacts: ["can_read"],
      create_record: ["can_create"], create_folder: ["can_create"], upload_file: ["can_create"],
      create_contact: ["can_create"],
      update_record: ["can_update"], move_file: ["can_update"], update_contact: ["can_update"],
      archive_contact: ["can_update"], restore_contact: ["can_update"], merge_contacts: ["can_update"],
      set_preference: ["can_create", "can_update"],
      delete_record: ["can_delete"], delete_file: ["can_delete"],
    };
    const requiredColumns = permissionColumns[toolName];
    if (!requiredString(appSlug) || !requiredColumns) {
      return response(req, 403, { ok: false, tool_name: toolName, error: "Capacité sans règle de permission explicite.", timestamp: new Date().toISOString() });
    }
    const { data: permission, error: permissionError } = await serviceClient
      .from("ai_app_permissions")
      .select("enabled,can_read,can_create,can_update,can_delete")
      .eq("owner_id", ownerId).eq("app_slug", appSlug).maybeSingle();
    if (permissionError || permission?.enabled !== true || requiredColumns.some((column) => (permission as Record<string, unknown>)[column] !== true)) {
      return response(req, 403, { ok: false, tool_name: toolName, error: "Permission FIFOU insuffisante pour cette opération dans cette application.", timestamp: new Date().toISOString() });
    }
  }

  const supportedTools = new Set(["list_records","get_record","create_record","update_record","delete_record","list_files","create_folder","move_file","find_duplicate_files","upload_file","download_file","delete_file","get_preference","set_preference","list_preferences","list_contacts","create_contact","update_contact","archive_contact","restore_contact","find_duplicate_contacts","merge_contacts"]);
  if (!supportedTools.has(toolName)) return response(req, 403, { ok: false, tool_name: toolName, error: "Outil absent de la liste des fonctions disponibles.", timestamp: new Date().toISOString() });
  // L'instruction explicite du propriétaire autorise l'opération : aucune validation Mon Univers répétitive.
  // L'authentification, l'accès à l'application, les contrôles de rôle, RLS et la journalisation restent actifs.

  // Crée d'abord une trace : aucun outil n'est exécuté si l'audit ne peut pas être initialisé.
  const { data: logRow, error: logInsertError } = await serviceClient
    .from("ai_tool_logs")
    .insert({
      owner_id: ownerId,
      tool_name: toolName,
      params: sanitizeLogParams(params, toolName),
      result_status: "error",
      duration_ms: 0,
    })
    .select("id")
    .single();

  if (logInsertError || !logRow) {
    console.error("ai-tools: création du journal impossible:", logInsertError);
    return response(req, 500, {
      ok: false, tool_name: toolName, error: "Journalisation indisponible : l'outil n'a pas été exécuté.",
      timestamp: new Date().toISOString(),
    });
  }

  const route = TOOL_ROUTES[toolName];
  if (!route) {
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    await serviceClient.from("ai_tool_logs")
      .update({ result_status: "error", duration_ms: durationMs })
      .eq("id", logRow.id).eq("owner_id", ownerId);

    return response(req, 400, {
      ok: false, tool_name: toolName, error: "Outil inconnu ou non autorisé dans le manifeste.",
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const childResponse = await fetch(
      `${supabaseUrl}/functions/v1/${route.functionName}`,
      {
        method: "POST",
        headers: {
          ...(internalCall ? { "x-fifou-internal-owner": ownerId, "x-job-secret": internalSecret } : { Authorization: authorizationHeader }),
          apikey: anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...params, action: route.action }),
      },
    );

    let childBody: unknown;
    try {
      childBody = await childResponse.json();
    } catch {
      childBody = null;
    }

    const childOk = childResponse.ok && !(isObject(childBody) && childBody.ok === false);
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    const { error: logUpdateError } = await serviceClient.from("ai_tool_logs")
      .update({ result_status: childOk ? "success" : "error", duration_ms: durationMs })
      .eq("id", logRow.id).eq("owner_id", ownerId);

    if (logUpdateError) {
      // La trace initiale reste présente avec result_status=error si sa mise à jour échoue.
      console.error("ai-tools: mise à jour du journal impossible:", logUpdateError);
    }

    if (childOk) {
      const data = isObject(childBody) && Object.prototype.hasOwnProperty.call(childBody, "data")
        ? childBody.data
        : childBody;
      return response(req, childResponse.status, {
        ok: true, tool_name: toolName, data, timestamp: new Date().toISOString(),
      });
    }

    return response(req, childResponse.status, {
      ok: false,
      tool_name: toolName,
      error: errorMessage(childBody, "L'outil appelé a renvoyé une erreur."),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    const { error: logUpdateError } = await serviceClient.from("ai_tool_logs")
      .update({ result_status: "error", duration_ms: durationMs })
      .eq("id", logRow.id).eq("owner_id", ownerId);
    if (logUpdateError) console.error("ai-tools: journalisation de l'erreur impossible:", logUpdateError);
    console.error("ai-tools:", error);
    return response(req, 502, {
      ok: false, tool_name: toolName, error: "Impossible de joindre l'outil demandé.",
      timestamp: new Date().toISOString(),
    });
  }
});
