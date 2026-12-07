import {
  authorizeRequest,
  canCreate,
  canDelete,
  canRead,
} from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";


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

function ownedPath(userId: string, appSlug: string, value: unknown): string | null {
  if (!requiredString(value)) return null;
  const path = value.replace(/^\/+/, "");
  if (!path || path.split("/").some((part) => !part || part === "." || part === "..")) return null;
  if (!path.startsWith(`${userId}/${appSlug}/`)) return null;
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
  const { user, userClient, serviceClient, accessLevel } = authorization.context;
  const bucket = "mon-univers";
  const appRoot = `${user.id}/${appSlug}`;

  try {
    if (body.action === "admin-overview") {
      if (appSlug !== "mon-univers" || accessLevel !== "admin") {
        return jsonResponse(req, 403, { ok: false, error: "Le tableau de bord global est réservé à l'administration de Mon Univers." });
      }
      const [appsResult, filesResult, jobsResult, devicesResult] = await Promise.all([
        serviceClient.from("managed_apps").select("slug,name,base_url").eq("owner_id", user.id).order("name", { ascending: true }),
        serviceClient.from("storage_file_index").select("app_slug,size_bytes,sha256").eq("owner_id", user.id).limit(10000),
        serviceClient.from("storage_sync_jobs").select("id,direction,status,files_scanned,files_added,duplicates_found,conflicts_found,bytes_transferred,created_at,completed_at").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(20),
        serviceClient.from("storage_sync_devices").select("id,label,device_type,protocol,connection_status,enabled,last_seen_at").eq("owner_id", user.id).order("created_at", { ascending: false }),
      ]);
      if (appsResult.error) throw appsResult.error;
      if (filesResult.error) throw filesResult.error;
      if (jobsResult.error) throw jobsResult.error;
      if (devicesResult.error) throw devicesResult.error;
      const stats = new Map<string, { files: number; bytes: number; hashed: number }>();
      for (const file of filesResult.data ?? []) {
        const current = stats.get(file.app_slug) ?? { files: 0, bytes: 0, hashed: 0 };
        current.files++;
        current.bytes += Number(file.size_bytes || 0);
        if (file.sha256) current.hashed++;
        stats.set(file.app_slug, current);
      }
      const applications = (appsResult.data ?? []).map((app) => ({
        ...app,
        storage: stats.get(app.slug) ?? { files: 0, bytes: 0, hashed: 0 },
      }));
      const totals = applications.reduce((sum, app) => ({
        files: sum.files + app.storage.files,
        bytes: sum.bytes + app.storage.bytes,
        hashed: sum.hashed + app.storage.hashed,
      }), { files: 0, bytes: 0, hashed: 0 });
      return jsonResponse(req, 200, {
        ok: true,
        data: {
          bucket,
          applications,
          totals,
          devices: devicesResult.data ?? [],
          recent_sync_jobs: jobsResult.data ?? [],
          inventory_limit: 10000,
          inventory_truncated: (filesResult.data ?? []).length === 10000,
        },
      });
    }

    if (body.action === "list") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      const folder = safeFolder(body.folder);
      if (folder === null) return jsonResponse(req, 400, { ok: false, error: "folder invalide." });
      const prefix = [appRoot, folder].filter(Boolean).join("/");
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
      const entries = (data ?? []).filter((item) => item.name !== ".mon-univers-folder");
      const folders = entries.filter((item) => item.id === null);
      const files = entries.filter((item) => item.id !== null);
      return jsonResponse(req, 200, { ok: true, data: { bucket, folder: prefix, files: entries, folders, objects: files } });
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
      const path = [appRoot, folder, body.file_name].filter(Boolean).join("/");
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

    if (body.action === "create-folder") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Création de dossier interdite." });
      const parent = safeFolder(body.parent_folder ?? body.folder);
      const name = body.folder_name;
      if (parent === null || !requiredString(name) || name.trim() !== name ||
          name.length > 120 || /[/\\]/.test(name) || name === "." || name === ".." ||
          name === ".mon-univers-folder" || /[\u0000-\u001f]/.test(name)) {
        return jsonResponse(req, 400, { ok: false, error: "Nom ou emplacement de dossier invalide." });
      }
      const markerPath = [appRoot, parent, name, ".mon-univers-folder"].filter(Boolean).join("/");
      const { data: created, error: createError } = await userClient.storage.from(bucket).upload(
        markerPath, new Uint8Array(0), { contentType: "application/x-directory", upsert: false },
      );
      if (createError) {
        const message = String(createError.message || "");
        if (/already exists|duplicate|409/i.test(message)) {
          return jsonResponse(req, 409, { ok: false, error: "Ce dossier existe déjà." });
        }
        throw createError;
      }
      return jsonResponse(req, 201, { ok: true, data: { bucket, folder: [parent, name].filter(Boolean).join("/"), marker_path: created.path } });
    }

    if (body.action === "move") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Déplacement de fichier interdit." });
      const source = ownedPath(user.id, appSlug, body.file_path);
      const destinationFolder = safeFolder(body.destination_folder);
      const requestedName = body.new_file_name === undefined ? source?.split("/").pop() : body.new_file_name;
      if (!source || destinationFolder === null || !requiredString(requestedName) ||
          requestedName.trim() !== requestedName || requestedName.length > 240 ||
          /[/\\]/.test(requestedName) || requestedName === "." || requestedName === ".." ||
          /[\u0000-\u001f]/.test(requestedName)) {
        return jsonResponse(req, 400, { ok: false, error: "Chemin source ou destination invalide." });
      }
      const destination = [appRoot, destinationFolder, requestedName].filter(Boolean).join("/");
      if (destination === source) return jsonResponse(req, 200, { ok: true, data: { bucket, source, destination, unchanged: true } });
      const { data: moved, error: moveError } = await userClient.storage.from(bucket).move(source, destination);
      if (moveError) {
        const message = String(moveError.message || "");
        if (/already exists|duplicate|409/i.test(message)) {
          return jsonResponse(req, 409, { ok: false, error: "Un fichier existe déjà à cet emplacement. Aucun fichier n'a été remplacé." });
        }
        throw moveError;
      }
      return jsonResponse(req, 200, { ok: true, data: { bucket, source, destination, moved } });
    }

    if (body.action === "find-duplicates") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Analyse des fichiers interdite." });
      const maxFiles = 500;
      const maxFileBytes = 20 * 1024 * 1024;
      const maxTotalBytes = 100 * 1024 * 1024;
      const queue = [appRoot];
      const seenFolders = new Set<string>();
      const candidates: Array<{ path: string; name: string; size: number; contentType: string | null }> = [];
      let truncated = false;
      while (queue.length && candidates.length < maxFiles) {
        const current = queue.shift()!;
        if (seenFolders.has(current)) continue;
        seenFolders.add(current);
        let offset = 0;
        while (true) {
          const { data: entries, error: listError } = await userClient.storage.from(bucket).list(current, {
            limit: 1000, offset, sortBy: { column: "name", order: "asc" },
          });
          if (listError) throw listError;
          const page = entries ?? [];
          for (const entry of page) {
            if (entry.name === ".mon-univers-folder") continue;
            const path = current + "/" + entry.name;
            if (entry.id === null) queue.push(path);
            else {
              const size = Number(entry.metadata?.size ?? 0);
              candidates.push({ path, name: entry.name, size, contentType: typeof entry.metadata?.mimetype === "string" ? entry.metadata.mimetype : null });
              if (candidates.length >= maxFiles) { truncated = true; break; }
            }
          }
          if (truncated || page.length < 1000) break;
          offset += page.length;
        }
        if (truncated) break;
      }
      const bySize = new Map<number, typeof candidates>();
      for (const file of candidates) {
        if (file.size > 0 && file.size <= maxFileBytes) {
          const group = bySize.get(file.size) ?? [];
          group.push(file);
          bySize.set(file.size, group);
        }
      }
      const hashGroups = new Map<string, Array<{ path: string; name: string; size: number; content_type: string | null }>>();
      let hashedFiles = 0;
      let totalBytes = 0;
      const skippedLarge = candidates.filter((file) => file.size > maxFileBytes).length;
      for (const sameSizeFiles of bySize.values()) {
        if (sameSizeFiles.length < 2) continue;
        for (const file of sameSizeFiles) {
          if (totalBytes + file.size > maxTotalBytes) { truncated = true; continue; }
          const { data: blob, error: downloadError } = await userClient.storage.from(bucket).download(file.path);
          if (downloadError || !blob) continue;
          const bytes = await blob.arrayBuffer();
          const digest = await crypto.subtle.digest("SHA-256", bytes);
          const hash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
          const group = hashGroups.get(hash) ?? [];
          group.push({ path: file.path, name: file.name, size: file.size, content_type: file.contentType });
          hashGroups.set(hash, group);
          hashedFiles++;
          totalBytes += file.size;
        }
      }
      const duplicates = Array.from(hashGroups.entries())
        .filter(([, group]) => group.length > 1)
        .map(([sha256, files]) => ({ sha256, size: files[0].size, files }));
      return jsonResponse(req, 200, { ok: true, data: {
        bucket, scanned_files: candidates.length, hashed_files: hashedFiles,
        skipped_large_files: skippedLarge, duplicates, duplicate_file_count: duplicates.reduce((sum, group) => sum + group.files.length, 0),
        truncated, deletion_performed: false,
        note: "Analyse en lecture seule : aucun fichier n'a été déplacé ni supprimé. Les fichiers dépassant 20 Mo ou la limite totale de 100 Mo ne sont pas hachés.",
      } });
    }

    if (body.action === "download") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Téléchargement interdit." });
      const path = ownedPath(user.id, appSlug, body.file_path);
      if (!path) return jsonResponse(req, 400, { ok: false, error: "file_path invalide ou hors de votre espace." });
      const { data, error } = await userClient.storage.from(bucket).createSignedUrl(path, 3600);
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data: { bucket, path, signedUrl: data.signedUrl, expiresIn: 3600 } });
    }

    if (body.action === "delete") {
      if (!canDelete(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Suppression interdite : le niveau admin est requis." });
      const path = ownedPath(user.id, appSlug, body.file_path);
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
