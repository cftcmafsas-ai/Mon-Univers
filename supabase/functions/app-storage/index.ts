import {
  authorizeRequest,
  canCreate,
  canDelete,
  canRead,
} from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

const BUCKETS: Record<string, string> = {
  "mon-nuage": "mon-nuage-private",
  "ma-gestion-web": "ma-gestion-web-private",
  "ma-musique": "ma-musique-private",
  "espace-creatif": "espace-creatif-private",
  "nave-messagerie": "mon-univers-mail-private",
};

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function safeFolder(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") return null;
  const parts = value.split("/").filter(Boolean);
  if (parts.some((part) => part === "." || part === ".." || part.includes("\\") || part.includes("\u0000"))) return null;
  return parts.join("/");
}

function ownedPath(userId: string, value: unknown): string | null {
  if (!requiredString(value)) return null;
  const path = value.replace(/^\/+/, "");
  if (!path || path.split("/").some((part) => !part || part === "." || part === "..")) return null;
  if (!path.startsWith(`${userId}/`)) return null;
  return path;
}

function decodeBase64(value: string): Uint8Array | null {
  try {
    const raw = value.includes(",") && /^data:[^,]*;base64,/i.test(value)
      ? value.slice(value.indexOf(",") + 1)
      : value;
    const binary = atob(raw.replace(/\s/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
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
  if (!requiredString(appSlug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(appSlug)) {
    return jsonResponse(req, 400, { ok: false, error: "app_slug absent ou invalide." });
  }

  const authorization = await authorizeRequest(req, appSlug);
  if (!authorization.ok) return authorization.response;
  const { user, userClient, accessLevel } = authorization.context;
  const bucket = `${appSlug}-private`;

  try {
    if (body.action === "list") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      const folder = safeFolder(body.folder);
      if (folder === null) return jsonResponse(req, 400, { ok: false, error: "folder invalide." });
      const prefix = [user.id, folder].filter(Boolean).join("/");
      const limitValue = body.limit === undefined ? 100 : Number(body.limit);
      const offsetValue = body.offset === undefined ? 0 : Number(body.offset);
      if (!Number.isInteger(limitValue) || limitValue < 1 || !Number.isInteger(offsetValue) || offsetValue < 0) {
        return jsonResponse(req, 400, { ok: false, error: "Pagination invalide." });
      }
      const { data, error } = await userClient.storage.from(bucket).list(prefix, {
        limit: Math.min(limitValue, 100),
        offset: offsetValue,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data: { bucket, folder: prefix, files: data } });
    }

    if (body.action === "upload") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Envoi de fichier interdit." });
      if (!requiredString(body.file_name) || /[/\\]/.test(body.file_name) || body.file_name === "." || body.file_name === "..") {
        return jsonResponse(req, 400, { ok: false, error: "file_name invalide." });
      }
      if (!requiredString(body.content_base64)) {
        return jsonResponse(req, 400, { ok: false, error: "content_base64 est obligatoire." });
      }
      const folder = safeFolder(body.folder);
      if (folder === null) return jsonResponse(req, 400, { ok: false, error: "folder invalide." });
      const bytes = decodeBase64(body.content_base64);
      if (!bytes) return jsonResponse(req, 400, { ok: false, error: "Contenu base64 invalide." });
      const path = [user.id, folder, body.file_name].filter(Boolean).join("/");
      const contentType = requiredString(body.content_type) ? body.content_type : "application/octet-stream";
      const { data: uploaded, error: uploadError } = await userClient.storage.from(bucket).upload(path, bytes, {
        contentType,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data: signed, error: signError } = await userClient.storage.from(bucket).createSignedUrl(uploaded.path, 3600);
      if (signError) throw signError;
      return jsonResponse(req, 201, {
        ok: true,
        data: { bucket, path: uploaded.path, signedUrl: signed.signedUrl, expiresIn: 3600 },
      });
    }

    if (body.action === "download") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Téléchargement interdit." });
      const path = ownedPath(user.id, body.file_path);
      if (!path) return jsonResponse(req, 400, { ok: false, error: "file_path invalide ou hors de votre espace." });
      const { data, error } = await userClient.storage.from(bucket).createSignedUrl(path, 3600);
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data: { bucket, path, signedUrl: data.signedUrl, expiresIn: 3600 } });
    }

    if (body.action === "delete") {
      if (!canDelete(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Suppression interdite : le niveau admin est requis." });
      const path = ownedPath(user.id, body.file_path);
      if (!path) return jsonResponse(req, 400, { ok: false, error: "file_path invalide ou hors de votre espace." });
      const { data, error } = await userClient.storage.from(bucket).remove([path]);
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data: { bucket, path, removed: data } });
    }

    return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("app-storage:", error);
    return jsonResponse(req, 500, { ok: false, error: "Opération sur les fichiers impossible." });
  }
});
