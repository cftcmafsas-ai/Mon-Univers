import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

type Body = Record<string, unknown>;
const SCOPES = new Set([
  "communications.read", "communications.write",
  "contacts.read", "contacts.write",
  "security_scans.read", "security_scans.write",
  "storage.read", "storage.write", "storage.delete",
  "apps.read", "apps.write",
  "users.read", "users.write",
  "settings.read", "settings.write",
  "fifou.read", "fifou.write", "fifou.admin",
]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isObject(value: unknown): value is Body {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: Body;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
    body = parsed;
  } catch {
    return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
  }

  const authorization = await authorizeRequest(req, "mon-univers");
  if (!authorization.ok) return authorization.response;
  const { user, serviceClient, accessLevel } = authorization.context;
  if (accessLevel !== "admin") return jsonResponse(req, 403, { ok: false, error: "Seul l'administrateur de Mon Univers peut gérer ces autorisations." });

  try {
    if (body.action === "list") {
      const { data: apps, error: appsError } = await serviceClient.from("managed_apps")
        .select("slug,name,base_url")
        .eq("owner_id", user.id)
        .order("name", { ascending: true });
      if (appsError) throw appsError;
      const { data: permissions, error: permissionsError } = await serviceClient.from("app_service_permissions")
        .select("id,app_slug,service_scope,granted_at,revoked_at")
        .eq("owner_id", user.id)
        .order("app_slug", { ascending: true });
      if (permissionsError) throw permissionsError;
      return jsonResponse(req, 200, { ok: true, apps: apps ?? [], permissions: permissions ?? [] });
    }

    if (body.action !== "grant" && body.action !== "revoke") {
      return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
    }
    const appSlug = body.app_slug;
    const scope = body.service_scope;
    if (typeof appSlug !== "string" || !SLUG.test(appSlug) || appSlug === "mon-univers") {
      return jsonResponse(req, 400, { ok: false, error: "Application cible invalide." });
    }
    if (typeof scope !== "string" || !SCOPES.has(scope)) {
      return jsonResponse(req, 400, { ok: false, error: "Portée de service invalide." });
    }
    const { data: app, error: appError } = await serviceClient.from("managed_apps")
      .select("slug").eq("owner_id", user.id).eq("slug", appSlug).maybeSingle();
    if (appError) throw appError;
    if (!app) return jsonResponse(req, 404, { ok: false, error: "Application non enregistrée dans Mon Univers." });

    if (body.action === "grant") {
      const { data, error } = await serviceClient.from("app_service_permissions")
        .upsert({
          owner_id: user.id,
          app_slug: appSlug,
          service_scope: scope,
          granted_by: user.id,
          granted_at: new Date().toISOString(),
          revoked_at: null,
        }, { onConflict: "owner_id,app_slug,service_scope" })
        .select("id,app_slug,service_scope,granted_at,revoked_at")
        .single();
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data });
    }

    const { data, error } = await serviceClient.from("app_service_permissions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("owner_id", user.id).eq("app_slug", appSlug).eq("service_scope", scope)
      .is("revoked_at", null)
      .select("id,app_slug,service_scope,granted_at,revoked_at")
      .maybeSingle();
    if (error) throw error;
    return jsonResponse(req, 200, { ok: true, revoked: Boolean(data), data });
  } catch (error) {
    console.error("manage-app-service-permissions:", error);
    return jsonResponse(req, 500, { ok: false, error: "Gestion des autorisations impossible." });
  }
});
