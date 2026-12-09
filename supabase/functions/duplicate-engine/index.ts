import { authorizeRequest, canRead } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

const PAGE_SIZE = 1000;
const MAX_SCAN_ROWS = 20000;
const MAX_RESULTS = 200;
const SHA256 = /^[a-f0-9]{64}$/i;

type IndexedFile = {
  id: string;
  app_slug: string;
  canonical_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number;
  sha256: string | null;
  metadata: Record<string, unknown>;
};

type FileRef = {
  file_id: string;
  app_slug: string;
  path: string;
  name: string;
  size_bytes: number;
  mime_type: string | null;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function digest(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
}

function safePath(value: string): string | null {
  const path = value.replaceAll("\\", "/").replace(/^\/+/, "").trim();
  if (!path || path.length > 1024 || path.split("/").some((part) => !part || part === "." || part === "..")) return null;
  if (/[\u0000-\u001f\u007f]/.test(path)) return null;
  return path;
}

function isQuarantined(file: IndexedFile): boolean {
  return file.metadata?.lifecycle === "quarantined" ||
    typeof file.metadata?.quarantined_at === "string";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { ok: false, error: "Méthode non autorisée." });

  const authorization = await authorizeRequest(req, "mon-univers");
  if (!authorization.ok) return authorization.response;
  const { user, serviceClient, accessLevel } = authorization.context;
  if (accessLevel !== "admin" || !canRead(accessLevel)) {
    return jsonResponse(req, 403, { ok: false, error: "L'analyse universelle est réservée à l'administration de Mon Univers." });
  }
  const { data: profile, error: profileError } = await serviceClient
    .from("ai_assistant_profiles")
    .select("workspace_ai_access_granted_at,workspace_ai_access_revoked_at")
    .eq("owner_id", user.id).maybeSingle();
  const grantedAt = profile?.workspace_ai_access_granted_at ? new Date(profile.workspace_ai_access_granted_at).getTime() : 0;
  const revokedAt = profile?.workspace_ai_access_revoked_at ? new Date(profile.workspace_ai_access_revoked_at).getTime() : 0;
  if (profileError || !grantedAt || revokedAt >= grantedAt) {
    return jsonResponse(req, 403, { ok: false, error: "Accès FIFOU non autorisé ou révoqué." });
  }
  const { data: permission, error: permissionError } = await serviceClient
    .from("ai_app_permissions")
    .select("enabled,can_read")
    .eq("owner_id", user.id).eq("app_slug", "mon-univers").maybeSingle();
  if (permissionError || permission?.enabled !== true || permission.can_read !== true) {
    return jsonResponse(req, 403, { ok: false, error: "La lecture FIFOU de Mon Univers n'est pas autorisée." });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
    body = parsed;
  } catch {
    return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
  }
  if (body.action !== "scan") {
    return jsonResponse(req, 400, { ok: false, error: "Action inconnue. Cette version ne réalise que l'analyse en lecture seule." });
  }

  const requested = Number(body.max_results ?? 50);
  const maxResults = Number.isFinite(requested) ? Math.min(MAX_RESULTS, Math.max(1, Math.floor(requested))) : 50;
  const startedAt = new Date().toISOString();
  const indexed: IndexedFile[] = [];
  let truncated = false;

  for (let offset = 0; offset < MAX_SCAN_ROWS; offset += PAGE_SIZE) {
    const end = Math.min(offset + PAGE_SIZE, MAX_SCAN_ROWS) - 1;
    const { data, error } = await serviceClient
      .from("storage_file_index")
      .select("id,app_slug,canonical_path,file_name,mime_type,size_bytes,sha256,metadata")
      .eq("owner_id", user.id)
      .order("app_slug", { ascending: true })
      .order("canonical_path", { ascending: true })
      .range(offset, end);
    if (error) {
      console.error("duplicate-engine: lecture de l'index impossible", error);
      return jsonResponse(req, 500, { ok: false, error: "Impossible de lire l'index central des fichiers." });
    }
    const rows = (data ?? []) as IndexedFile[];
    indexed.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    if (offset + PAGE_SIZE >= MAX_SCAN_ROWS) truncated = true;
  }

  const active = indexed.filter((file) => !isQuarantined(file) && safePath(file.canonical_path) !== null);
  const unhashedFiles = active.filter((file) => !file.sha256 || !SHA256.test(file.sha256)).length;
  const hashGroups = new Map<string, IndexedFile[]>();
  for (const file of active) {
    if (!file.sha256 || !SHA256.test(file.sha256)) continue;
    const hash = file.sha256.toLowerCase();
    const group = hashGroups.get(hash) ?? [];
    group.push(file);
    hashGroups.set(hash, group);
  }

  const fileGroups = Array.from(hashGroups.entries())
    .filter(([, group]) => group.length > 1 && new Set(group.map((file) => Number(file.size_bytes))).size === 1)
    .map(([sha256, group]) => ({
      sha256,
      size_bytes: Number(group[0].size_bytes),
      count: group.length,
      items: group.slice(0, 20).map((file): FileRef => ({
        file_id: file.id,
        app_slug: file.app_slug,
        path: file.canonical_path,
        name: file.file_name,
        size_bytes: Number(file.size_bytes),
        mime_type: file.mime_type,
      })),
      items_truncated: group.length > 20,
    }))
    .sort((a, b) => b.count - a.count);

  const anomalousHashGroups = Array.from(hashGroups.values())
    .filter((group) => group.length > 1 && new Set(group.map((file) => Number(file.size_bytes))).size > 1).length;

  type FolderState = { app_slug: string; path: string; entries: Array<{ relative_path: string; sha256: string; size_bytes: number }>; complete: boolean };
  const folders = new Map<string, FolderState>();
  for (const file of active) {
    const path = safePath(file.canonical_path);
    if (!path) continue;
    const parts = path.split("/");
    for (let depth = 1; depth < parts.length; depth++) {
      const folderPath = parts.slice(0, depth).join("/");
      const key = file.app_slug + "\u0000" + folderPath;
      const folder = folders.get(key) ?? { app_slug: file.app_slug, path: folderPath, entries: [], complete: true };
      const hash = file.sha256 && SHA256.test(file.sha256) ? file.sha256.toLowerCase() : "";
      if (!hash) folder.complete = false;
      folder.entries.push({
        relative_path: parts.slice(depth).join("/"),
        sha256: hash,
        size_bytes: Number(file.size_bytes),
      });
      folders.set(key, folder);
    }
  }

  const folderGroups = new Map<string, Array<{ app_slug: string; path: string; file_count: number }>>();
  let incompleteFolderCandidates = 0;
  for (const folder of folders.values()) {
    if (!folder.entries.length) continue;
    if (!folder.complete) { incompleteFolderCandidates++; continue; }
    folder.entries.sort((a, b) => a.relative_path.localeCompare(b.relative_path));
    const manifest = JSON.stringify(folder.entries);
    const fingerprint = await digest(manifest);
    const group = folderGroups.get(fingerprint) ?? [];
    group.push({ app_slug: folder.app_slug, path: folder.path, file_count: folder.entries.length });
    folderGroups.set(fingerprint, group);
  }

  const duplicateFolders = Array.from(folderGroups.entries())
    .filter(([, group]) => group.length > 1)
    .map(([fingerprint, group]) => ({ fingerprint, count: group.length, folders: group.slice(0, 20), folders_truncated: group.length > 20 }))
    .sort((a, b) => b.count - a.count);

  const scanId = crypto.randomUUID();
  const completedAt = new Date().toISOString();
  const report = {
    scan_id: scanId,
    scope: "all-authorized-applications",
    algorithm: "sha256-exact-content-and-recursive-folder-manifest",
    started_at: startedAt,
    completed_at: completedAt,
    files_scanned: active.length,
    files_without_sha256: unhashedFiles,
    duplicate_file_group_count: fileGroups.length,
    duplicate_file_groups: fileGroups.slice(0, maxResults),
    duplicate_folder_group_count: duplicateFolders.length,
    duplicate_folder_groups: duplicateFolders.slice(0, maxResults),
    anomalous_hash_groups: anomalousHashGroups,
    folder_candidates: folders.size,
    incomplete_folder_candidates: incompleteFolderCandidates,
    indexed_rows_read: indexed.length,
    scan_limit: MAX_SCAN_ROWS,
    truncated,
    deletion_performed: false,
    move_performed: false,
    note: "Analyse exacte en lecture seule. Aucun fichier, dossier ou objet Storage n'a été déplacé, renommé ni supprimé. Les fichiers sans SHA-256 sont signalés et exclus des comparaisons exactes.",
  };

  const recordKey = "universal-duplicate-scan:" + scanId;
  const { error: saveError } = await serviceClient.from("app_records").insert({
    owner_id: user.id,
    app_slug: "mon-univers",
    module_key: "duplicate_analysis",
    record_key: recordKey,
    payload: report,
  });
  if (saveError) {
    console.error("duplicate-engine: sauvegarde du rapport impossible", saveError);
    return jsonResponse(req, 500, { ok: false, error: "L'analyse est terminée, mais son rapport n'a pas pu être enregistré dans Mon Univers." });
  }

  return jsonResponse(req, 200, {
    ok: true,
    data: { ...report, record_key: recordKey },
  });
});
