import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;
function isObject(value: unknown): value is JsonObject { return value !== null && typeof value === "object" && !Array.isArray(value); }
function text(value: unknown, max = 300): string { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function fail(req: Request, status: number, error: string): Response { return jsonResponse(req, status, { ok: false, error }); }

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return fail(req, 403, "Origine refusée.");
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return fail(req, 403, "Origine refusée.");
  if (req.method !== "POST") return fail(req, 405, "Méthode non autorisée.");

  const auth = await authorizeRequest(req, "mon-univers");
  if (!auth.ok) return auth.response;
  const { user, serviceClient, accessLevel } = auth.context;
  if (accessLevel !== "admin") return fail(req, 403, "Accès administrateur Mon Univers requis.");

  const { data: profile, error: profileError } = await serviceClient
    .from("ai_assistant_profiles")
    .select("workspace_ai_access_granted_at,workspace_ai_access_revoked_at")
    .eq("owner_id", user.id)
    .maybeSingle();
  const grantedAt = profile?.workspace_ai_access_granted_at ? new Date(profile.workspace_ai_access_granted_at).getTime() : 0;
  const revokedAt = profile?.workspace_ai_access_revoked_at ? new Date(profile.workspace_ai_access_revoked_at).getTime() : 0;
  if (profileError || !grantedAt || revokedAt >= grantedAt) return fail(req, 403, "Accès de FIFOU non autorisé ou révoqué.");

  const token = Deno.env.get("CLOUDFLARE_API_TOKEN");
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  if (!token || !accountId) return fail(req, 503, "Connecteur Cloudflare non configuré : les secrets serveur CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID sont requis.");

  let body: JsonObject;
  try { const parsed: unknown = await req.json(); if (!isObject(parsed)) throw new Error("invalid_json"); body = parsed; }
  catch { return fail(req, 400, "Corps JSON invalide."); }

  const action = text(body.action, 80);
  const requiredPermissionColumns: Record<string, string[]> = {
    list_pages_projects: ["can_read"], get_pages_project: ["can_read"],
    list_pages_deployments: ["can_read"], get_pages_deployment: ["can_read"],
    list_workers: ["can_read"], list_zones: ["can_read"],
    rollback_pages_deployment: ["can_update"],
  };
  const requiredColumns = requiredPermissionColumns[action];
  if (!requiredColumns) return fail(req, 400, "Action Cloudflare inconnue.");
  const { data: fifouPermission, error: fifouPermissionError } = await serviceClient
    .from("ai_app_permissions")
    .select("enabled,can_read,can_update")
    .eq("owner_id", user.id).eq("app_slug", "mon-univers").maybeSingle();
  if (fifouPermissionError || fifouPermission?.enabled !== true ||
      requiredColumns.some((column) => (fifouPermission as Record<string, unknown>)[column] !== true)) {
    return fail(req, 403, "Permission FIFOU insuffisante pour cette opération Cloudflare.");
  }
  const project = text(body.project, 120);
  const deploymentId = text(body.deployment_id, 160);
  const api = async (path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: unknown }> => {
    const response = await fetch("https://api.cloudflare.com/client/v4" + path, {
      ...init,
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    let data: unknown; try { data = await response.json(); } catch { data = {}; }
    const valid = isObject(data) && data.success === true;
    return { ok: response.ok && valid, status: response.status, data };
  };
  const errorResponse = (result: { status: number; data: unknown }): Response => {
    const errors = isObject(result.data) && Array.isArray(result.data.errors) ? result.data.errors : [];
    const first = errors.length && isObject(errors[0]) ? errors[0] : {};
    const message = typeof first.message === "string" ? first.message : "Erreur API Cloudflare.";
    return fail(req, result.status >= 400 && result.status < 600 ? result.status : 502, message.slice(0, 300));
  };
  const root = "/accounts/" + encodeURIComponent(accountId);

  try {
    if (action === "list_pages_projects") {
      const result = await api(root + "/pages/projects");
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) && Array.isArray(result.data.result) ? result.data.result : [];
      return jsonResponse(req, 200, { ok: true, projects: data.map((item) => isObject(item) ? ({ name: item.name, subdomain: item.subdomain, production_branch: item.production_branch, created_on: item.created_on, latest_deployment: item.latest_deployment }) : null) });
    }
    if (action === "get_pages_project") {
      if (!project) return fail(req, 400, "Le nom du projet Pages est obligatoire.");
      const result = await api(root + "/pages/projects/" + encodeURIComponent(project));
      if (!result.ok) return errorResponse(result);
      return jsonResponse(req, 200, { ok: true, project: isObject(result.data) ? result.data.result : null });
    }
    if (action === "list_pages_deployments") {
      if (!project) return fail(req, 400, "Le nom du projet Pages est obligatoire.");
      const result = await api(root + "/pages/projects/" + encodeURIComponent(project) + "/deployments?per_page=20");
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) && Array.isArray(result.data.result) ? result.data.result : [];
      return jsonResponse(req, 200, { ok: true, deployments: data.map((item) => isObject(item) ? ({ id: item.id, short_id: item.short_id, environment: item.environment, url: item.url, created_on: item.created_on, latest_stage: item.latest_stage, deployment_trigger: item.deployment_trigger }) : null) });
    }
    if (action === "get_pages_deployment") {
      if (!project || !deploymentId) return fail(req, 400, "Projet et identifiant du déploiement obligatoires.");
      const result = await api(root + "/pages/projects/" + encodeURIComponent(project) + "/deployments/" + encodeURIComponent(deploymentId));
      if (!result.ok) return errorResponse(result);
      return jsonResponse(req, 200, { ok: true, deployment: isObject(result.data) ? result.data.result : null });
    }
    if (action === "rollback_pages_deployment") {
      if (!project || !deploymentId) return fail(req, 400, "Projet et identifiant du déploiement obligatoires.");
      const result = await api(root + "/pages/projects/" + encodeURIComponent(project) + "/deployments/" + encodeURIComponent(deploymentId) + "/rollback", { method: "POST" });
      if (!result.ok) return errorResponse(result);
      return jsonResponse(req, 200, { ok: true, rollback: isObject(result.data) ? result.data.result : null });
    }
    if (action === "list_workers") {
      const result = await api(root + "/workers/scripts");
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) && Array.isArray(result.data.result) ? result.data.result : [];
      return jsonResponse(req, 200, { ok: true, workers: data.map((item) => isObject(item) ? ({ id: item.id, etag: item.etag, handlers: item.handlers, modified_on: item.modified_on, created_on: item.created_on, usage_model: item.usage_model }) : null) });
    }
    if (action === "list_zones") {
      const result = await api("/zones?account.id=" + encodeURIComponent(accountId) + "&per_page=100");
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) && Array.isArray(result.data.result) ? result.data.result : [];
      return jsonResponse(req, 200, { ok: true, zones: data.map((item) => isObject(item) ? ({ id: item.id, name: item.name, status: item.status, paused: item.paused, type: item.type, modified_on: item.modified_on }) : null) });
    }
    return fail(req, 400, "Action Cloudflare inconnue.");
  } catch (error) {
    console.error("fifou-cloudflare:", error);
    return fail(req, 502, "Le service Cloudflare n'a pas pu terminer l'opération.");
  }
});
