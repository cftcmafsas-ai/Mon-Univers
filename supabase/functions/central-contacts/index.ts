import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function requiredString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > max) return undefined;
  return value.trim();
}
function response(req: Request, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}
function cleanStringArray(value: unknown, maxItems: number, maxLength: number): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maxItems) return null;
  const items: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item.trim().length === 0 || item.trim().length > maxLength) return null;
    const clean = item.trim();
    if (!items.includes(clean)) items.push(clean);
  }
  return items;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return response(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return response(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return response(req, 405, { ok: false, error: "Méthode non autorisée." });

  const authorization = req.headers.get("Authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return response(req, 401, { ok: false, error: "Authentification requise." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return response(req, 500, { ok: false, error: "Configuration serveur indisponible." });

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(match[1]);
  if (userError || !userData.user) return response(req, 401, { ok: false, error: "Session invalide ou expirée." });
  const user = userData.user;

  let body: JsonObject;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) return response(req, 400, { ok: false, error: "Corps JSON invalide." });
    body = parsed;
  } catch {
    return response(req, 400, { ok: false, error: "Corps JSON invalide." });
  }

  const action = body.action;
  try {
    if (action === "list") {
      const limitValue = body.limit === undefined ? 100 : Number(body.limit);
      const offsetValue = body.offset === undefined ? 0 : Number(body.offset);
      if (!Number.isInteger(limitValue) || limitValue < 1 || !Number.isInteger(offsetValue) || offsetValue < 0) {
        return response(req, 400, { ok: false, error: "Pagination invalide." });
      }
      const limit = Math.min(limitValue, 100);
      let query = userClient.from("central_contacts").select("*")
        .eq("owner_id", user.id)
        .order("updated_at", { ascending: false });
      if (body.include_archived !== true) query = query.is("archived_at", null);
      const search = typeof body.search === "string" ? body.search.trim().slice(0, 120) : "";
      if (search) {
        const pattern = "%" + search.replace(/[\\%_]/g, "\\$&") + "%";
        const fields = ["display_name", "first_name", "last_name", "email", "phone", "company"];
        const results = await Promise.all(fields.map((field) => {
          let fieldQuery = userClient.from("central_contacts").select("*").eq("owner_id", user.id);
          if (body.include_archived !== true) fieldQuery = fieldQuery.is("archived_at", null);
          return fieldQuery.ilike(field, pattern).order("updated_at", { ascending: false }).limit(100);
        }));
        const map = new Map<string, JsonObject>();
        for (const result of results) {
          if (result.error) throw result.error;
          for (const row of result.data ?? []) map.set(row.id, row as unknown as JsonObject);
        }
        const rows = Array.from(map.values()).sort((a, b) =>
          String(b.updated_at).localeCompare(String(a.updated_at))
        );
        return response(req, 200, { ok: true, data: rows.slice(offsetValue, offsetValue + limit), total: rows.length });
      }
      const { data, error, count } = await query.range(offsetValue, offsetValue + limit - 1);
      if (error) throw error;
      return response(req, 200, { ok: true, data: data ?? [], total: count ?? null });
    }

    if (action === "create") {
      const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
      if (!displayName || displayName.length > 180) return response(req, 400, { ok: false, error: "Le nom du contact est obligatoire (180 caractères maximum)." });
      const row: JsonObject = { owner_id: user.id, display_name: displayName };
      for (const [field, max] of [["first_name", 120], ["last_name", 120], ["email", 254], ["phone", 80], ["company", 180], ["job_title", 180], ["source_app", 80], ["source_ref", 180]] as const) {
        const value = optionalText(body[field], max);
        if (value === undefined) return response(req, 400, { ok: false, error: "Champ invalide : " + field });
        if (value !== undefined) row[field] = value;
      }
      const notes = optionalText(body.notes, 20000);
      if (notes === undefined) return response(req, 400, { ok: false, error: "Notes invalides." });
      if (notes !== undefined) row.notes = notes;
      for (const [field, maxItems, maxLength] of [["tags", 50, 60]] as const) {
        const values = cleanStringArray(body[field], maxItems, maxLength);
        if (!values) return response(req, 400, { ok: false, error: "Liste de catégories invalide." });
        row[field] = values;
      }
      for (const [field, maxItems, maxBytes] of [["addresses", 20, 65536], ["social_links", 30, 32768]] as const) {
        const value = body[field] === undefined ? [] : body[field];
        if (!Array.isArray(value) || value.length > maxItems || new TextEncoder().encode(JSON.stringify(value)).length > maxBytes) {
          return response(req, 400, { ok: false, error: "Données structurées invalides : " + field });
        }
        row[field] = value;
      }
      if (body.favorite !== undefined && typeof body.favorite !== "boolean") return response(req, 400, { ok: false, error: "favorite doit être un booléen." });
      if (body.favorite !== undefined) row.favorite = body.favorite;
      const { data, error } = await userClient.from("central_contacts").insert(row).select("*").single();
      if (error) throw error;
      return response(req, 201, { ok: true, data });
    }

    if (action === "update") {
      if (!requiredString(body.contact_id)) return response(req, 400, { ok: false, error: "contact_id est obligatoire." });
      const patch: JsonObject = {};
      if (body.display_name !== undefined) {
        if (typeof body.display_name !== "string" || !body.display_name.trim() || body.display_name.trim().length > 180) return response(req, 400, { ok: false, error: "Nom invalide." });
        patch.display_name = body.display_name.trim();
      }
      for (const [field, max] of [["first_name", 120], ["last_name", 120], ["email", 254], ["phone", 80], ["company", 180], ["job_title", 180], ["source_app", 80], ["source_ref", 180], ["notes", 20000]] as const) {
        if (body[field] === undefined) continue;
        const value = optionalText(body[field], max);
        if (value === undefined) return response(req, 400, { ok: false, error: "Champ invalide : " + field });
        patch[field] = value;
      }
      if (body.tags !== undefined) {
        const values = cleanStringArray(body.tags, 50, 60);
        if (!values) return response(req, 400, { ok: false, error: "Liste de catégories invalide." });
        patch.tags = values;
      }
      for (const [field, maxItems, maxBytes] of [["addresses", 20, 65536], ["social_links", 30, 32768]] as const) {
        if (body[field] === undefined) continue;
        const value = body[field];
        if (!Array.isArray(value) || value.length > maxItems || new TextEncoder().encode(JSON.stringify(value)).length > maxBytes) return response(req, 400, { ok: false, error: "Données structurées invalides : " + field });
        patch[field] = value;
      }
      if (body.favorite !== undefined) {
        if (typeof body.favorite !== "boolean") return response(req, 400, { ok: false, error: "favorite doit être un booléen." });
        patch.favorite = body.favorite;
      }
      if (!Object.keys(patch).length) return response(req, 400, { ok: false, error: "Aucune modification fournie." });
      const { data, error } = await userClient.from("central_contacts").update(patch)
        .eq("owner_id", user.id).eq("id", body.contact_id).is("archived_at", null).select("*").maybeSingle();
      if (error) throw error;
      if (!data) return response(req, 404, { ok: false, error: "Contact introuvable." });
      return response(req, 200, { ok: true, data });
    }

    if (action === "archive") {
      if (!requiredString(body.contact_id)) return response(req, 400, { ok: false, error: "contact_id est obligatoire." });
      const { data, error } = await userClient.from("central_contacts").update({ archived_at: new Date().toISOString() })
        .eq("owner_id", user.id).eq("id", body.contact_id).is("archived_at", null).select("id,display_name,archived_at").maybeSingle();
      if (error) throw error;
      if (!data) return response(req, 404, { ok: false, error: "Contact introuvable ou déjà archivé." });
      return response(req, 200, { ok: true, data, note: "Fiche archivée et conservée. Aucune suppression définitive." });
    }

    if (action === "restore") {
      if (!requiredString(body.contact_id)) return response(req, 400, { ok: false, error: "contact_id est obligatoire." });
      const { data, error } = await userClient.from("central_contacts").update({ archived_at: null })
        .eq("owner_id", user.id).eq("id", body.contact_id).not("archived_at", "is", null)
        .select("id,display_name,archived_at").maybeSingle();
      if (error) throw error;
      if (!data) return response(req, 404, { ok: false, error: "Contact archivé introuvable." });
      return response(req, 200, { ok: true, data, note: "Fiche restaurée dans le carnet actif." });
    }

    if (action === "find-duplicates") {
      const { data, error } = await userClient.from("central_contacts")
        .select("id,display_name,email,phone,company,normalized_email,normalized_phone,updated_at")
        .eq("owner_id", user.id).is("archived_at", null).limit(2000);
      if (error) throw error;
      const rows = data ?? [];
      const groups = new Map<string, { matched_by: string; value: string; contacts: JsonObject[] }>();
      for (const row of rows) {
        for (const [field, label] of [["normalized_email", "email"], ["normalized_phone", "téléphone"]] as const) {
          const value = row[field];
          if (typeof value !== "string" || !value) continue;
          const key = label + ":" + value;
          const group = groups.get(key) ?? { matched_by: label, value, contacts: [] };
          group.contacts.push({ id: row.id, display_name: row.display_name, email: row.email, phone: row.phone, company: row.company });
          groups.set(key, group);
        }
      }
      const duplicates = Array.from(groups.values()).filter(group => group.contacts.length > 1);
      return response(req, 200, { ok: true, data: { scanned_contacts: rows.length, duplicates, deletion_performed: false, note: "Analyse en lecture seule. Aucune fiche n'a été modifiée, fusionnée ou supprimée." } });
    }

    if (action === "merge") {
      if (!requiredString(body.keep_contact_id) || !requiredString(body.merge_contact_id)) return response(req, 400, { ok: false, error: "Les deux identifiants de contacts sont obligatoires." });
      const { data, error } = await userClient.rpc("merge_central_contacts", {
        p_keep_id: body.keep_contact_id,
        p_merge_id: body.merge_contact_id,
      });
      if (error) throw error;
      const { data: merged, error: readError } = await userClient.from("central_contacts").select("*")
        .eq("owner_id", user.id).eq("id", data).single();
      if (readError) throw readError;
      return response(req, 200, { ok: true, data: merged, archived_contact_id: body.merge_contact_id, note: "Fusion terminée. La fiche secondaire est archivée et reste récupérable." });
    }

    return response(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("central-contacts:", error);
    return response(req, 500, { ok: false, error: "Opération sur le carnet de contacts impossible." });
  }
});
