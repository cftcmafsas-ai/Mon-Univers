import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

type Body = Record<string, unknown>;
const LEVELS = new Set(["admin", "user", "viewer"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const auth = await authorizeRequest(req, "mon-univers");
  if (!auth.ok) return auth.response;
  const { user, serviceClient, accessLevel } = auth.context;
  if (accessLevel !== "admin") {
    return jsonResponse(req, 403, { ok: false, error: "L'administration des comptes est réservée au propriétaire de Mon Univers." });
  }

  try {
    const { data: apps, error: appsError } = await serviceClient.from("managed_apps")
      .select("id,slug,name,base_url").eq("owner_id", user.id).order("name");
    if (appsError) throw appsError;
    const appRows = apps ?? [];
    const appBySlug = new Map(appRows.map((app) => [app.slug, app]));

    if (body.action === "list") {
      const { data: accessRows, error } = await serviceClient.from("app_access")
        .select("user_id,app_id,access_level,created_at")
        .in("app_id", appRows.map((app) => app.id));
      if (error) throw error;
      const ids = [...new Set((accessRows ?? []).map((row) => row.user_id))];
      const { data: profiles, error: profileError } = ids.length
        ? await serviceClient.from("profiles").select("id,full_name,email,created_at").in("id", ids)
        : { data: [], error: null };
      if (profileError) throw profileError;
      const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
      const users = ids.map((id) => {
        const profile = profileById.get(id);
        const rights = (accessRows ?? []).filter((row) => row.user_id === id);
        return {
          id,
          full_name: profile?.full_name ?? "",
          email: profile?.email ?? "",
          created_at: profile?.created_at ?? null,
          is_owner: id === user.id,
          applications: rights.map((right) => ({
            slug: appRows.find((app) => app.id === right.app_id)?.slug ?? "",
            access_level: right.access_level,
          })),
        };
      }).sort((a, b) => Number(b.is_owner) - Number(a.is_owner) || a.email.localeCompare(b.email));
      return jsonResponse(req, 200, { ok: true, applications: appRows, users });
    }

    if (body.action === "invite") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const fullName = typeof body.full_name === "string" ? body.full_name.trim().slice(0, 100) : "";
      const level = typeof body.access_level === "string" ? body.access_level : "user";
      const requestedSlugs = Array.isArray(body.app_slugs) ? body.app_slugs : appRows.map((app) => app.slug);
      if (!EMAIL.test(email) || email.length > 254) return jsonResponse(req, 400, { ok: false, error: "Adresse e-mail invalide." });
      if (!LEVELS.has(level) || !requestedSlugs.length || requestedSlugs.length > appRows.length) {
        return jsonResponse(req, 400, { ok: false, error: "Niveau d'accès ou sélection d'applications invalide." });
      }
      const selected = [...new Set(requestedSlugs.filter((slug): slug is string => typeof slug === "string"))]
        .map((slug) => appBySlug.get(slug));
      if (selected.length !== new Set(requestedSlugs).size || selected.some((app) => !app)) {
        return jsonResponse(req, 400, { ok: false, error: "Une application demandée n'appartient pas à ce propriétaire." });
      }

      const { data: invite, error: inviteError } = await serviceClient.auth.admin.inviteUserByEmail(email, {
        data: { full_name: fullName, invited_from: "mon-univers" },
        redirectTo: "https://mon-univers.rodolphetorrestirado.com/",
      });
      if (inviteError) throw inviteError;
      if (!invite.user) throw new Error("Invitation créée sans identifiant utilisateur.");
      const { error: profileError } = await serviceClient.from("profiles").upsert({
        id: invite.user.id,
        full_name: fullName || email,
        email,
      }, { onConflict: "id" });
      if (profileError) throw profileError;
      const rows = selected.map((app) => ({ app_id: app!.id, user_id: invite.user!.id, access_level: level }));
      const { error: accessError } = await serviceClient.from("app_access").upsert(rows, { onConflict: "app_id,user_id" });
      if (accessError) throw accessError;
      return jsonResponse(req, 201, { ok: true, invited: true, user_id: invite.user.id, email, access_level: level, applications: selected.map((app) => app!.slug) });
    }

    if (body.action === "set-access" || body.action === "revoke") {
      const targetId = typeof body.user_id === "string" ? body.user_id : "";
      const slug = typeof body.app_slug === "string" ? body.app_slug : "";
      const app = appBySlug.get(slug);
      if (!targetId || !app) return jsonResponse(req, 400, { ok: false, error: "Utilisateur ou application invalide." });
      if (targetId === user.id) return jsonResponse(req, 403, { ok: false, error: "Le compte propriétaire ne peut pas être modifié ici." });
      if (body.action === "revoke") {
        const { error } = await serviceClient.from("app_access").delete()
          .eq("app_id", app.id).eq("user_id", targetId);
        if (error) throw error;
        return jsonResponse(req, 200, { ok: true, revoked: true, user_id: targetId, app_slug: slug });
      }
      const level = typeof body.access_level === "string" ? body.access_level : "";
      if (!LEVELS.has(level)) return jsonResponse(req, 400, { ok: false, error: "Niveau d'accès invalide." });
      const { error } = await serviceClient.from("app_access")
        .upsert({ app_id: app.id, user_id: targetId, access_level: level }, { onConflict: "app_id,user_id" });
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, user_id: targetId, app_slug: slug, access_level: level });
    }

    return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("manage-central-users:", error);
    return jsonResponse(req, 500, { ok: false, error: "Gestion centrale des utilisateurs impossible." });
  }
});
