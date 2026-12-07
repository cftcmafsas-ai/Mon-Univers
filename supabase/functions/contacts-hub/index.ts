import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

type Body = Record<string, unknown>;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
class InputError extends Error {}

function isObject(value: unknown): value is Body {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function cleanText(value: unknown, max: number, field: string): string | null {
  if (typeof value !== "string" || value.trim().length > max) throw new InputError("Champ invalide : " + field);
  return value.trim();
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

  const appSlug = body.app_slug;
  if (typeof appSlug !== "string" || !SLUG.test(appSlug) || appSlug.length > 80) {
    return jsonResponse(req, 400, { ok: false, error: "Application invalide." });
  }
  const action = body.action;
  const readActions = new Set(["list", "get"]);
  const writeActions = new Set(["create", "update", "archive"]);
  const scope = readActions.has(String(action)) ? "contacts.read"
    : writeActions.has(String(action)) ? "contacts.write" : null;
  if (!scope) return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });

  const authorization = await authorizeRequest(req, appSlug);
  if (!authorization.ok) return authorization.response;
  const { user, serviceClient, accessLevel } = authorization.context;
  if (accessLevel === "viewer" && scope === "contacts.write") {
    return jsonResponse(req, 403, { ok: false, error: "Modification interdite pour ce niveau d'accès." });
  }

  try {
    const { data: permission, error: permissionError } = await serviceClient
      .from("app_service_permissions").select("id")
      .eq("owner_id", user.id).eq("app_slug", appSlug)
      .eq("service_scope", scope).is("revoked_at", null).maybeSingle();
    if (permissionError) throw permissionError;
    if (!permission) return jsonResponse(req, 403, { ok: false, error: "Cette application ne dispose pas de l'autorisation Contacts nécessaire." });

    if (action === "list") {
      const limitRaw = body.limit === undefined ? 50 : Number(body.limit);
      const offset = body.offset === undefined ? 0 : Number(body.offset);
      if (!Number.isInteger(limitRaw) || limitRaw < 1 || !Number.isInteger(offset) || offset < 0) {
        return jsonResponse(req, 400, { ok: false, error: "Pagination invalide." });
      }
      const limit = Math.min(limitRaw, 100);
      let query = serviceClient.from("central_contacts").select("*")
        .eq("owner_id", user.id).order("updated_at", { ascending: false });
      if (body.include_archived !== true) query = query.is("archived_at", null);
      if (typeof body.search === "string" && body.search.trim()) {
        const term = body.search.trim().slice(0, 100).replace(/[\\%_(),]/g, " ");
        query = query.or(["display_name","first_name","last_name","email","phone","company"]
          .map(field => field + ".ilike.%" + term + "%").join(","));
      }
      const { data, error, count } = await query.range(offset, offset + limit - 1);
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data: data ?? [], count: count ?? null, limit, offset });
    }

    if (action === "get") {
      if (typeof body.contact_id !== "string") return jsonResponse(req, 400, { ok: false, error: "Identifiant du contact requis." });
      const { data, error } = await serviceClient.from("central_contacts").select("*")
        .eq("owner_id", user.id).eq("id", body.contact_id).maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Contact introuvable." });
      return jsonResponse(req, 200, { ok: true, data });
    }

    if (action === "create") {
      const displayName = cleanText(body.display_name, 180, "display_name");
      if (!displayName) return jsonResponse(req, 400, { ok: false, error: "Le nom du contact est obligatoire." });
      const row: Body = { owner_id: user.id, display_name: displayName };
      const limits: Record<string, number> = {
        first_name: 120, last_name: 120, email: 254, phone: 80,
        company: 180, job_title: 180, notes: 20000,
      };
      for (const [field, max] of Object.entries(limits)) {
        if (body[field] !== undefined) row[field] = cleanText(body[field], max, field);
      }
      for (const field of ["addresses", "social_links", "tags"] as const) {
        if (body[field] !== undefined) {
          if (!Array.isArray(body[field]) || body[field].length > 50 ||
            new TextEncoder().encode(JSON.stringify(body[field])).length > 65536) {
            return jsonResponse(req, 400, { ok: false, error: "Liste invalide : " + field });
          }
          if (field === "tags" && !body[field].every(v => typeof v === "string" && v.length <= 60)) {
            return jsonResponse(req, 400, { ok: false, error: "Liste de catégories invalide." });
          }
          row[field] = body[field];
        }
      }
      if (body.favorite !== undefined) {
        if (typeof body.favorite !== "boolean") return jsonResponse(req, 400, { ok: false, error: "favorite doit être un booléen." });
        row.favorite = body.favorite;
      }
      const { data, error } = await serviceClient.from("central_contacts").insert(row).select("*").single();
      if (error) throw error;
      return jsonResponse(req, 201, { ok: true, data });
    }

    if (action === "update") {
      if (typeof body.contact_id !== "string") return jsonResponse(req, 400, { ok: false, error: "Identifiant du contact requis." });
      const patch: Body = {};
      const limits: Record<string, number> = {
        display_name: 180, first_name: 120, last_name: 120, email: 254,
        phone: 80, company: 180, job_title: 180, notes: 20000,
      };
      for (const [field, max] of Object.entries(limits)) {
        if (body[field] !== undefined) {
          const value = cleanText(body[field], max, field);
          if (field === "display_name" && !value) return jsonResponse(req, 400, { ok: false, error: "Le nom ne peut pas être vide." });
          patch[field] = value;
        }
      }
      if (body.favorite !== undefined) {
        if (typeof body.favorite !== "boolean") return jsonResponse(req, 400, { ok: false, error: "favorite doit être un booléen." });
        patch.favorite = body.favorite;
      }
      for (const field of ["addresses", "social_links", "tags"] as const) {
        if (body[field] !== undefined) {
          if (!Array.isArray(body[field]) || body[field].length > 50 ||
            new TextEncoder().encode(JSON.stringify(body[field])).length > 65536) {
            return jsonResponse(req, 400, { ok: false, error: "Liste invalide : " + field });
          }
          if (field === "tags" && !body[field].every(v => typeof v === "string" && v.length <= 60)) {
            return jsonResponse(req, 400, { ok: false, error: "Liste de catégories invalide." });
          }
          patch[field] = body[field];
        }
      }
      if (!Object.keys(patch).length) return jsonResponse(req, 400, { ok: false, error: "Aucune modification fournie." });
      const { data, error } = await serviceClient.from("central_contacts").update(patch)
        .eq("owner_id", user.id).eq("id", body.contact_id).select("*").maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Contact introuvable." });
      return jsonResponse(req, 200, { ok: true, data });
    }

    if (action === "archive") {
      if (typeof body.contact_id !== "string") return jsonResponse(req, 400, { ok: false, error: "Identifiant du contact requis." });
      const { data, error } = await serviceClient.from("central_contacts").update({ archived_at: new Date().toISOString() })
        .eq("owner_id", user.id).eq("id", body.contact_id).is("archived_at", null)
        .select("id,display_name,archived_at").maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Contact introuvable ou déjà archivé." });
      return jsonResponse(req, 200, { ok: true, data });
    }
    return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("contacts-hub:", error);
    return jsonResponse(req, error instanceof InputError ? 400 : 500, { ok: false, error: error instanceof Error ? error.message : "Opération Contacts impossible." });
  }
});
