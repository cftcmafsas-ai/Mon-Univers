import {
  authorizeRequest,
  canCreate,
  canRead,
  canUpdate,
} from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
    body = parsed;
  } catch {
    return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
  }

  const appSlug = body.app_slug;
  if (!requiredString(appSlug)) {
    return jsonResponse(req, 400, { ok: false, error: "app_slug est obligatoire." });
  }

  const authorization = await authorizeRequest(req, appSlug);
  if (!authorization.ok) return authorization.response;
  const { user, userClient, accessLevel } = authorization.context;

  try {
    if (body.action === "list") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      const { data, error } = await userClient.from("app_preferences").select("*")
        .eq("owner_id", user.id).eq("app_slug", appSlug)
        .order("preference_key", { ascending: true });
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data });
    }

    if (body.action === "get") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      if (!requiredString(body.preference_key)) {
        return jsonResponse(req, 400, { ok: false, error: "preference_key est obligatoire." });
      }
      const { data, error } = await userClient.from("app_preferences").select("*")
        .eq("owner_id", user.id).eq("app_slug", appSlug)
        .eq("preference_key", body.preference_key).maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Préférence introuvable." });
      return jsonResponse(req, 200, { ok: true, data });
    }

    if (body.action === "set") {
      if (!requiredString(body.preference_key)) {
        return jsonResponse(req, 400, { ok: false, error: "preference_key est obligatoire." });
      }
      if (!Object.prototype.hasOwnProperty.call(body, "value")) {
        return jsonResponse(req, 400, { ok: false, error: "value est obligatoire." });
      }

      // Upsert is both a create and an update: viewer is denied, user/admin allowed.
      if (!canCreate(accessLevel) || !canUpdate(accessLevel)) {
        return jsonResponse(req, 403, { ok: false, error: "Modification des préférences interdite." });
      }
      const { data, error } = await userClient.from("app_preferences").upsert({
        owner_id: user.id,
        app_slug: appSlug,
        preference_key: body.preference_key,
        value: body.value,
      }, { onConflict: "owner_id,app_slug,preference_key" }).select("*").single();
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data });
    }

    return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("app-preferences:", error);
    return jsonResponse(req, 500, { ok: false, error: "Opération sur les préférences impossible." });
  }
});
