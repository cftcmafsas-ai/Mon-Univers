import {
  authorizeRequest,
  canCreate,
  canDelete,
  canRead,
  canUpdate,
} from "../_shared/auth.ts";
import { isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: {
      ...Object.fromEntries(Object.entries((await import("../_shared/cors.ts")).corsHeaders(req))),
    } });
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

  const action = body.action;
  const appSlug = body.app_slug;
  if (!requiredString(appSlug)) {
    return jsonResponse(req, 400, { ok: false, error: "app_slug est obligatoire." });
  }

  const authorization = await authorizeRequest(req, appSlug);
  if (!authorization.ok) return authorization.response;
  const { user, userClient, accessLevel } = authorization.context;

  try {
    if (action === "list") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      const limitValue = body.limit === undefined ? 100 : Number(body.limit);
      const offsetValue = body.offset === undefined ? 0 : Number(body.offset);
      if (!Number.isInteger(limitValue) || limitValue < 1 || !Number.isInteger(offsetValue) || offsetValue < 0) {
        return jsonResponse(req, 400, { ok: false, error: "Pagination invalide." });
      }
      const limit = Math.min(limitValue, 100);
      let query = userClient.from("app_records").select("*")
        .eq("owner_id", user.id)
        .eq("app_slug", appSlug)
        .order("updated_at", { ascending: false })
        .range(offsetValue, offsetValue + limit - 1);
      if (body.module_key !== undefined) {
        if (!requiredString(body.module_key)) return jsonResponse(req, 400, { ok: false, error: "module_key invalide." });
        query = query.eq("module_key", body.module_key);
      }
      if (body.record_key !== undefined) {
        if (!requiredString(body.record_key)) return jsonResponse(req, 400, { ok: false, error: "record_key invalide." });
        query = query.eq("record_key", body.record_key);
      }
      const { data, error } = await query;
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data });
    }

    if (action === "create") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Création interdite." });
      if (!requiredString(body.module_key)) return jsonResponse(req, 400, { ok: false, error: "module_key est obligatoire." });
      if (body.record_key !== undefined && !requiredString(body.record_key)) {
        return jsonResponse(req, 400, { ok: false, error: "record_key invalide." });
      }
      if (!isObject(body.payload)) return jsonResponse(req, 400, { ok: false, error: "payload doit être un objet JSON." });
      const insertRow: Record<string, unknown> = {
        owner_id: user.id,
        app_slug: appSlug,
        module_key: body.module_key,
        payload: body.payload,
      };
      if (body.record_key !== undefined) insertRow.record_key = body.record_key;
      const { data, error } = await userClient.from("app_records").insert(insertRow).select("*").single();
      if (error) throw error;
      return jsonResponse(req, 201, { ok: true, data });
    }

    if (action === "get" || action === "update" || action === "delete") {
      if (!requiredString(body.module_key) || !requiredString(body.record_key)) {
        return jsonResponse(req, 400, { ok: false, error: "module_key et record_key sont obligatoires pour cette action." });
      }

      if (action === "get") {
        if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
        const { data, error } = await userClient.from("app_records").select("*")
          .eq("owner_id", user.id).eq("app_slug", appSlug)
          .eq("module_key", body.module_key).eq("record_key", body.record_key).maybeSingle();
        if (error) throw error;
        if (!data) return jsonResponse(req, 404, { ok: false, error: "Enregistrement introuvable." });
        return jsonResponse(req, 200, { ok: true, data });
      }

      if (action === "update") {
        if (!canUpdate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Modification interdite." });
        if (!isObject(body.payload)) return jsonResponse(req, 400, { ok: false, error: "payload doit être un objet JSON." });
        const { data, error } = await userClient.from("app_records").update({ payload: body.payload })
          .eq("owner_id", user.id).eq("app_slug", appSlug)
          .eq("module_key", body.module_key).eq("record_key", body.record_key)
          .select("*").maybeSingle();
        if (error) throw error;
        if (!data) return jsonResponse(req, 404, { ok: false, error: "Enregistrement introuvable." });
        return jsonResponse(req, 200, { ok: true, data });
      }

      if (!canDelete(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Suppression interdite." });
      const { data, error } = await userClient.from("app_records").delete()
        .eq("owner_id", user.id).eq("app_slug", appSlug)
        .eq("module_key", body.module_key).eq("record_key", body.record_key)
        .select("id").maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Enregistrement introuvable." });
      return jsonResponse(req, 200, { ok: true, data });
    }

    return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("app-records:", error);
    return jsonResponse(req, 500, { ok: false, error: "Opération sur les enregistrements impossible." });
  }
});
