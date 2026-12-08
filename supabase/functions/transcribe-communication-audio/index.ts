import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type Obj = Record<string, unknown>;
const APP = "mon-nuage";
const BUCKET = "mon-univers";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const MAX_AUDIO_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME = new Set(["audio/webm","audio/mp4","audio/ogg","audio/wav","audio/mpeg","audio/mp3","audio/aac","audio/flac","audio/opus","audio/m4a"]);
const LANGUAGE_NAMES: Record<string,string> = {fr:"français",en:"anglais",pt:"portugais",es:"espagnol",de:"allemand",it:"italien",nl:"néerlandais"};

function isObject(value: unknown): value is Obj {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function response(req: Request, status: number, body: Obj) {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string,string> = {
    "Content-Type":"application/json; charset=utf-8",
    "Vary":"Origin",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods":"POST, OPTIONS"
  };
  if (origin === "https://www.mon-univers.rodolphetorrestirado.com" || /^https:\/\/[a-z0-9-]+\.rodolphetorrestirado\.com$/i.test(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x4000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x4000));
  }
  return btoa(binary);
}
function validText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const allowedOrigin = !origin || origin === "https://www.mon-univers.rodolphetorrestirado.com" || /^https:\/\/[a-z0-9-]+\.rodolphetorrestirado\.com$/i.test(origin);
  if (req.method === "OPTIONS") {
    if (!allowedOrigin) return response(req, 403, { ok:false, error:"Origine refusée." });
    const headers: Record<string,string> = {
      "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods":"POST, OPTIONS",
      "Vary":"Origin"
    };
    if (origin) headers["Access-Control-Allow-Origin"] = origin;
    return new Response("ok", { headers });
  }
  if (!allowedOrigin) return response(req, 403, { ok:false, error:"Origine refusée." });
  if (req.method !== "POST") return response(req, 405, { ok:false, error:"Méthode non autorisée." });

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return response(req, 401, { ok:false, error:"Connexion à Mon Univers requise." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!url || !anonKey || !serviceKey || !geminiKey) {
    return response(req, 500, { ok:false, error:"Configuration serveur de transcription incomplète." });
  }

  const userClient = createClient(url, anonKey, {
    auth:{ persistSession:false, autoRefreshToken:false },
    global:{ headers:{ Authorization:authorization } }
  });
  const { data:userData, error:userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return response(req, 401, { ok:false, error:"Session Mon Univers invalide ou expirée." });
  const user = userData.user;
  const service = createClient(url, serviceKey, { auth:{ persistSession:false, autoRefreshToken:false } });

  try {
    let body: Obj;
    try {
      const parsed: unknown = await req.json();
      if (!isObject(parsed)) return response(req, 400, { ok:false, error:"Corps JSON invalide." });
      body = parsed;
    } catch {
      return response(req, 400, { ok:false, error:"Corps JSON invalide." });
    }

    const audioPath = body.audio_storage_path;
    if (!validText(audioPath, 1024) || !audioPath.startsWith(user.id + "/" + APP + "/") || audioPath.split("/").includes("..")) {
      return response(req, 400, { ok:false, error:"Le fichier audio doit appartenir à votre espace Mon Nuage." });
    }

    const { data:access, error:accessError } = await service.from("app_access")
      .select("access_level,managed_apps!inner(slug)")
      .eq("user_id", user.id)
      .eq("managed_apps.slug", APP)
      .maybeSingle();
    if (accessError) throw accessError;
    if (!access || !["admin","user"].includes(String(access.access_level))) {
      return response(req, 403, { ok:false, error:"Vous n'avez pas l'autorisation d'envoyer un message vocal." });
    }

    const { data:permission, error:permissionError } = await service.from("app_service_permissions")
      .select("id")
      .eq("owner_id", user.id)
      .eq("app_slug", APP)
      .eq("service_scope", "communications.write")
      .is("revoked_at", null)
      .maybeSingle();
    if (permissionError) throw permissionError;
    if (!permission) return response(req, 403, { ok:false, error:"La transcription des communications n'est pas autorisée pour ce compte." });
    const { data:storagePermission, error:storagePermissionError } = await service.from("app_service_permissions")
      .select("id")
      .eq("owner_id", user.id)
      .eq("app_slug", APP)
      .eq("service_scope", "storage.read")
      .is("revoked_at", null)
      .maybeSingle();
    if (storagePermissionError) throw storagePermissionError;
    if (!storagePermission) return response(req, 403, { ok:false, error:"La lecture du stockage central n'est pas autorisée pour ce compte." });

    const { data:audio, error:downloadError } = await service.storage.from(BUCKET).download(audioPath);
    if (downloadError || !audio) return response(req, 404, { ok:false, error:"Enregistrement audio introuvable dans le stockage central." });
    if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return response(req, 413, { ok:false, error:"Le message vocal dépasse la taille maximale de transcription (12 Mo)." });
    }

    const requestedMime = typeof body.audio_mime_type === "string" ? body.audio_mime_type.toLowerCase().split(";")[0].trim() : "";
    const storedMime = (audio.type || "").toLowerCase().split(";")[0].trim();
    const mimeType = requestedMime || storedMime;
    if (!ALLOWED_MIME.has(mimeType)) return response(req, 415, { ok:false, error:"Format audio non pris en charge pour la transcription." });

    const language = typeof body.language === "string" && LANGUAGE_NAMES[body.language] ? body.language : "fr";
    const prompt = "Transcris fidèlement et intégralement les paroles audibles dans cet enregistrement, en " + LANGUAGE_NAMES[language] + ". Ne résume pas, ne traduis pas, n'ajoute aucun commentaire. Conserve les noms propres et la ponctuation. Si un passage est réellement inaudible, indique [inaudible]. Réponds uniquement avec le texte transcrit.";
    const audioBytes = new Uint8Array(await audio.arrayBuffer());
    const geminiResponse = await fetch(GEMINI_URL, {
      method:"POST",
      headers:{ "Content-Type":"application/json", "x-goog-api-key":geminiKey },
      body:JSON.stringify({
        contents:[{
          role:"user",
          parts:[
            { text:prompt },
            { inlineData:{ mimeType, data:bytesToBase64(audioBytes) } }
          ]
        }],
        generationConfig:{ temperature:0, maxOutputTokens:4096 }
      })
    });

    let result: unknown;
    try { result = await geminiResponse.json(); } catch { result = null; }
    if (!geminiResponse.ok || !isObject(result)) {
      const detail = isObject(result) && isObject(result.error) && typeof result.error.message === "string" ? result.error.message : "Réponse Gemini invalide.";
      console.error("transcribe-communication-audio: erreur fournisseur", geminiResponse.status, detail);
      return response(req, 502, { ok:false, error:"Le service de transcription est momentanément indisponible.", provider_status:geminiResponse.status });
    }

    const candidates = Array.isArray(result.candidates) ? result.candidates : [];
    const candidate = candidates[0];
    const parts = isObject(candidate) && isObject(candidate.content) && Array.isArray(candidate.content.parts) ? candidate.content.parts : [];
    const transcript = parts.filter(isObject).map(part => typeof part.text === "string" ? part.text : "").join("").trim();
    if (!transcript) return response(req, 502, { ok:false, error:"Aucune transcription exploitable n'a été produite." });

    return response(req, 200, {
      ok:true,
      transcript,
      provider:"gemini-3.8-flash",
      language,
      audio_bytes:audio.size,
      total_tokens:isObject(result.usageMetadata) && typeof result.usageMetadata.totalTokenCount === "number" ? result.usageMetadata.totalTokenCount : null
    });
  } catch (error) {
    console.error("transcribe-communication-audio:", error);
    return response(req, 500, { ok:false, error:"La transcription du message vocal a échoué." });
  }
});