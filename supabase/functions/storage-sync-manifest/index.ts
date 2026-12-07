import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ORIGIN = "https://mon-univers.rodolphetorrestirado.com";
const MAX_FILES = 200;
const MAX_PATH = 1024;
const SHA256 = /^[a-f0-9]{64}$/i;

const corsHeaders = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { ...corsHeaders, "Cache-Control": "no-store" },
  });
}

function categoryFor(appSlug: string, mimeType: string | null, fileName: string, path: string): string {
  if (appSlug !== "mon-nuage") return "Fichiers";
  const ext = fileName.includes(".") ? fileName.split(".").pop()!.toLowerCase() : "";
  const mime = (mimeType || "").toLowerCase();
  const first = path.split("/")[0].toLowerCase();
  const aliases: Record<string, string[]> = {
    Photos: ["photos", "photo", "images", "image", "pictures", "picture"],
    "Vidéos": ["vidéos", "videos", "video", "movies", "films"],
    Audio: ["audio", "musique", "music", "sounds", "sons"],
    Documents: ["documents", "document", "docs"],
  };
  if (Object.entries(aliases).some(([category, values]) => values.includes(first))) return first[0].toUpperCase() + first.slice(1);
  if (mime.startsWith("image/") || ["jpg","jpeg","png","gif","webp","heic","heif","bmp","tif","tiff","svg","raw","dng"].includes(ext)) return "Photos";
  if (mime.startsWith("video/") || ["mp4","mov","m4v","avi","mkv","webm","3gp","mts","m2ts"].includes(ext)) return "Vidéos";
  if (mime.startsWith("audio/") || ["mp3","wav","m4a","aac","flac","ogg","opus","wma"].includes(ext)) return "Audio";
  if (["pdf","doc","docx","odt","rtf","txt","csv","xls","xlsx","ods","ppt","pptx","odp"].includes(ext)) return "Documents";
  return "Autres";
}

function cloudPath(appSlug: string, file: { canonical_path: string; file_name: string; mime_type: string | null }): string {
  const category = categoryFor(appSlug, file.mime_type, file.file_name, file.canonical_path);
  const first = file.canonical_path.split("/")[0].toLowerCase();
  const known = ["photos","photo","images","image","pictures","picture","vidéos","videos","video","movies","films","audio","musique","music","sounds","sons","documents","document","docs"];
  if (appSlug === "mon-nuage" && known.includes(first)) return file.canonical_path;
  return appSlug === "mon-nuage" ? category + "/" + file.canonical_path : file.canonical_path;
}

function cleanPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.replaceAll("\\", "/").replace(/^\/+/, "").trim();
  if (!path || path.length > MAX_PATH || path.split("/").some(part => !part || part === "." || part === "..")) return null;
  if (/[\u0000-\u001f\u007f]/.test(path)) return null;
  return path;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.headers.get("origin") !== ORIGIN) return json({ error: "Origine refusée" }, 403);
  if (req.method !== "POST") return json({ error: "Méthode refusée" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return json({ error: "Connexion à Mon Univers requise" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !publishableKey) return json({ error: "Configuration du service indisponible" }, 503);

  const supabase = createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user) return json({ error: "Session Mon Univers invalide ou expirée" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Corps JSON invalide" }, 400); }

  const deviceId = typeof body.device_id === "string" ? body.device_id : "";
  const appSlug = ["mon-univers", "mon-nuage", "ma-gestion-web", "ma-musique", "espace-creatif", "mon-univers-agenda", "nave-messagerie", "nave-navigateur"].includes(String(body.app || "")) ? String(body.app) : "";
  const direction = body.direction === "cloud_to_smb" || body.direction === "smb_to_cloud" || body.direction === "device_to_cloud" || body.direction === "bidirectional"
    ? body.direction : "";
  const files = body.files;

  if (!deviceId || !appSlug || !direction || !Array.isArray(files) || files.length < 1 || files.length > MAX_FILES) {
    return json({ error: `Paramètres invalides. Fournis un appareil, une application, une direction et de 1 à ${MAX_FILES} fichiers.` }, 400);
  }

  const { data: device, error: deviceError } = await supabase
    .from("storage_sync_devices")
    .select("id, protocol, connection_status, enabled")
    .eq("id", deviceId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (deviceError) return json({ error: "Impossible de vérifier le stockage déclaré" }, 500);
  if (!device || !device.enabled || !["smb", "https_agent"].includes(device.protocol)) return json({ error: "Appareil source introuvable ou désactivé" }, 404);

  const normalized: Array<{ canonical_path: string; file_name: string; mime_type: string | null; size_bytes: number; sha256: string | null; modified_at: string | null; metadata: Record<string, unknown> }> = [];
  for (const raw of files) {
    if (!raw || typeof raw !== "object") return json({ error: "Entrée de fichier invalide" }, 400);
    const item = raw as Record<string, unknown>;
    const path = cleanPath(item.path);
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const size = Number(item.size_bytes);
    const hash = item.sha256 == null ? null : String(item.sha256).toLowerCase();
    if (!path || !name || name.length > 255 || !Number.isSafeInteger(size) || size < 0 || (hash !== null && !SHA256.test(hash))) {
      return json({ error: "Un fichier contient un chemin, un nom, une taille ou une empreinte invalide" }, 400);
    }
    const modified = item.modified_at == null ? null : String(item.modified_at);
    if (modified && Number.isNaN(Date.parse(modified))) return json({ error: "Date de modification invalide" }, 400);
    normalized.push({
      canonical_path: path,
      file_name: name,
      mime_type: typeof item.mime_type === "string" ? item.mime_type.slice(0, 160) : null,
      size_bytes: size,
      sha256: hash,
      modified_at: modified,
      metadata: item.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata) ? item.metadata as Record<string, unknown> : {},
    });
  }

  const uniquePaths = new Set(normalized.map(f => f.canonical_path));
  if (uniquePaths.size !== normalized.length) return json({ error: "Le manifeste contient plusieurs fois le même chemin" }, 400);

  const { data: job, error: jobError } = await supabase
    .from("storage_sync_jobs")
    .insert({
      owner_id: user.id,
      device_id: deviceId,
      direction,
      status: "scanning",
      files_scanned: normalized.length,
      summary: { source: "local_connector_manifest", app_slug: appSlug, manifest_only: true },
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (jobError || !job) return json({ error: "Impossible de créer le suivi d'analyse" }, 500);


  let added = 0;
  let duplicates = 0;
  let conflicts = 0;
  let errors = 0;
  const duplicateSamples: string[] = [];
  const conflictSamples: string[] = [];
  const uploadCandidates: Array<{ file_id: string; path: string; storage_path: string; category: string; name: string; size_bytes: number; sha256: string | null; mime_type: string | null }> = [];

  for (const file of normalized) {
    const { data: samePath, error: pathError } = await supabase
      .from("storage_file_index")
      .select("id, sha256, size_bytes")
      .eq("owner_id", user.id)
      .eq("app_slug", appSlug)
      .eq("canonical_path", file.canonical_path)
      .maybeSingle();
    if (pathError) { errors++; continue; }

    if (samePath) {
      if (samePath.sha256 && file.sha256 && samePath.sha256 === file.sha256) {
        const { data: replica, error: replicaError } = await supabase
          .from("storage_file_replicas")
          .select("id")
          .eq("owner_id", user.id)
          .eq("file_id", samePath.id)
          .eq("target", "cloud")
          .eq("replica_status", "verified")
          .maybeSingle();
        if (replicaError) { errors++; continue; }
        if (replica) {
          duplicates++;
          if (duplicateSamples.length < 10) duplicateSamples.push(file.canonical_path);
        } else {
          uploadCandidates.push({ file_id: samePath.id, path: file.canonical_path, storage_path: `${user.id}/${appSlug}/${cloudPath(appSlug, file)}`, category: categoryFor(appSlug, file.mime_type, file.file_name, file.canonical_path), name: file.file_name, size_bytes: file.size_bytes, sha256: file.sha256, mime_type: file.mime_type });
        }
        continue;
      }
      const conflictKind = samePath.sha256 && file.sha256
        ? "same_path_different_content"
        : "metadata_mismatch";
      const { error: conflictError } = await supabase.from("storage_sync_conflicts").insert({
        owner_id: user.id,
        job_id: job.id,
        file_id: samePath.id,
        canonical_path: file.canonical_path,
        conflict_kind: conflictKind,
        cloud_sha256: samePath.sha256,
        smb_sha256: file.sha256,
        status: "pending",
        decision_note: "Chemin déjà indexé : comparaison nécessaire avant tout remplacement.",
      });
      if (conflictError) errors++;
      else {
        conflicts++;
        if (conflictSamples.length < 10) conflictSamples.push(file.canonical_path);
      }
      continue;
    }

    if (file.sha256) {
      const { data: matches, error: matchError } = await supabase
        .from("storage_file_index")
        .select("id, canonical_path")
        .eq("owner_id", user.id)
        .eq("app_slug", appSlug)
        .eq("sha256", file.sha256)
        .limit(5);
      if (matchError) { errors++; continue; }
      let verifiedDuplicate = false;
      for (const match of matches || []) {
        const { data: replica, error: replicaError } = await supabase
          .from("storage_file_replicas")
          .select("id")
          .eq("owner_id", user.id)
          .eq("file_id", match.id)
          .eq("target", "cloud")
          .eq("replica_status", "verified")
          .maybeSingle();
        if (replicaError) { errors++; break; }
        if (replica) { verifiedDuplicate = true; break; }
      }
      if (verifiedDuplicate) {
        duplicates++;
        if (duplicateSamples.length < 10) duplicateSamples.push(file.canonical_path);
        continue;
      }
    }

    const { data: inserted, error: insertError } = await supabase
      .from("storage_file_index")
      .insert({
        owner_id: user.id,
        app_slug: appSlug,
        ...file,
        metadata: { ...file.metadata, category: categoryFor(appSlug, file.mime_type, file.file_name, file.canonical_path) },
        indexed_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (insertError || !inserted) { errors++; continue; }
    added++;
    uploadCandidates.push({ file_id: inserted.id, path: file.canonical_path, storage_path: `${user.id}/${appSlug}/${cloudPath(appSlug, file)}`, category: categoryFor(appSlug, file.mime_type, file.file_name, file.canonical_path), name: file.file_name, size_bytes: file.size_bytes, sha256: file.sha256, mime_type: file.mime_type });
  }

  const summary = {
    source: "local_browser_folder",
    app_slug: appSlug,
    organization: appSlug === "mon-nuage" ? "automatic_media_and_document_categories" : "preserve_original_folder_tree",
    manifest_only: false,
    note: "Inventaire comparé. Les fichiers candidats sont prêts pour un transfert direct et vérifié vers le stockage privé.",
    duplicate_samples: duplicateSamples,
    conflict_samples: conflictSamples,
    upload_candidates: uploadCandidates.length,
  };
  await supabase.from("storage_sync_jobs").update({
    status: uploadCandidates.length ? "copying" : ((conflicts || errors) ? "needs_review" : "completed"),
    files_added: added,
    duplicates_found: duplicates,
    conflicts_found: conflicts,
    error_message: errors ? `${errors} entrée(s) n'ont pas pu être indexées` : null,
    summary,
    completed_at: uploadCandidates.length ? null : new Date().toISOString(),
  }).eq("id", job.id).eq("owner_id", user.id);

  return json({
    job_id: job.id,
    status: uploadCandidates.length ? "copying" : ((conflicts || errors) ? "needs_review" : "completed"),
    scanned: normalized.length,
    indexed: added,
    duplicate_candidates: duplicates,
    conflicts,
    errors,
    manifest_only: false,
    upload_candidates: uploadCandidates,
    message: "Inventaire enregistré. Aucun transfert ni aucune suppression n'a été effectué.",
  }, 200);
});
