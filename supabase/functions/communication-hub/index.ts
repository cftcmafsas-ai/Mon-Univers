import {
  authorizeRequest,
  canCreate,
  canRead,
  canUpdate,
} from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;

const CHANNELS = new Set([
  "phone_call", "video_call", "voicemail", "instant_message", "sms",
  "rcs", "email", "social_message", "file_share", "other",
]);
const EVENT_TYPES = new Set([
  "call", "missed_call", "message", "email", "voicemail", "transcription",
  "summary", "file_shared", "call_transfer", "delivery_status", "other",
]);
const DIRECTIONS = new Set(["incoming", "outgoing", "internal", "system"]);
const STATUSES = new Set([
  "recorded", "queued", "sent", "delivered", "read", "missed",
  "rejected", "failed", "archived",
]);

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function requiredString(value: unknown, max = 500): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}
function optionalString(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > max) return undefined;
  return value.trim();
}
function boundedObject(value: unknown, maxBytes: number): value is JsonObject {
  return isObject(value) && new TextEncoder().encode(JSON.stringify(value)).length <= maxBytes;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: JsonObject;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
    body = parsed;
  } catch {
    return jsonResponse(req, 400, { ok: false, error: "Corps JSON invalide." });
  }

  const appSlug = body.app_slug;
  if (!requiredString(appSlug, 80) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(appSlug)) {
    return jsonResponse(req, 400, { ok: false, error: "app_slug invalide." });
  }
  const authorization = await authorizeRequest(req, appSlug);
  if (!authorization.ok) return authorization.response;
  const { user, serviceClient, accessLevel } = authorization.context;
  const readActions = new Set(["list", "get", "contact-timeline", "recording-download-url"]);
  const writeActions = new Set(["create", "link-contact", "unlink-contact", "update-status", "recording-upload-url", "recording-finalize", "recording-transcribe"]);
  const requiredScope = readActions.has(String(body.action))
    ? "communications.read"
    : writeActions.has(String(body.action))
    ? "communications.write"
    : null;
  if (!requiredScope) return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });

  try {
    const { data: permission, error: permissionError } = await serviceClient
      .from("app_service_permissions")
      .select("id")
      .eq("owner_id", user.id)
      .eq("app_slug", appSlug)
      .eq("service_scope", requiredScope)
      .is("revoked_at", null)
      .maybeSingle();
    if (permissionError) throw permissionError;
    if (!permission) return jsonResponse(req, 403, { ok: false, error: "Cette application n'est pas autorisée à utiliser ce service." });

    // Audio recordings use the existing private Mon Univers bucket. A dedicated
    // top-level bucket is intentionally not created: this project enforces one
    // canonical storage bucket. The object path is owner/app/event scoped.
    if (body.action === "recording-upload-url") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Création interdite." });
      if (!requiredString(body.event_id, 80) || typeof body.mime_type !== "string") {
        return jsonResponse(req, 400, { ok: false, error: "Événement et format audio obligatoires." });
      }
      const audioTypes: Record<string, string> = {
        "audio/mp4": "m4a",
        "audio/mpeg": "mp3",
        "audio/aac": "aac",
        "audio/ogg": "ogg",
        "audio/wav": "wav",
        "audio/webm": "webm",
        "audio/x-m4a": "m4a",
        "audio/flac": "flac",
      };
      const extension = audioTypes[body.mime_type];
      if (!extension) return jsonResponse(req, 400, { ok: false, error: "Format audio non autorisé." });
      const { data: event, error: eventError } = await serviceClient.from("communication_events")
        .select("id,recording_consent_status").eq("owner_id", user.id)
        .eq("source_app", appSlug).eq("id", body.event_id).maybeSingle();
      if (eventError) throw eventError;
      if (!event) return jsonResponse(req, 404, { ok: false, error: "Communication introuvable." });
      if (event.recording_consent_status !== "granted") {
        return jsonResponse(req, 403, { ok: false, error: "Le consentement explicite à l'enregistrement est requis." });
      }
      const objectName = crypto.randomUUID() + "." + extension;
      const folder = `${user.id}/${appSlug}/communications/${event.id}/recordings`;
      const objectPath = `${folder}/${objectName}`;
      const { data: signed, error: signedError } = await serviceClient.storage
        .from("mon-univers").createSignedUploadUrl(objectPath, { upsert: false });
      if (signedError) throw signedError;
      return jsonResponse(req, 200, {
        ok: true,
        bucket: "mon-univers",
        path: objectPath,
        object_name: objectName,
        token: signed.token,
        signed_url: signed.signedUrl,
        max_size_bytes: 52428800,
        mime_type: body.mime_type,
      });
    }



    if (body.action === "recording-transcribe") {
      if (!canUpdate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Modification interdite." });
      if (!requiredString(body.event_id, 80)) return jsonResponse(req, 400, { ok: false, error: "event_id obligatoire." });
      const apiKey = Deno.env.get("GEMINI_API_KEY");
      if (!apiKey) return jsonResponse(req, 503, { ok: false, error: "Service de transcription non configuré." });
      const { data: event, error: eventError } = await serviceClient.from("communication_events")
        .select("id,recording_consent_status,recording_storage_path,transcript_text,metadata")
        .eq("owner_id", user.id).eq("source_app", appSlug).eq("id", body.event_id).maybeSingle();
      if (eventError) throw eventError;
      if (!event || !event.recording_storage_path) return jsonResponse(req, 404, { ok: false, error: "Enregistrement introuvable." });
      if (event.recording_consent_status !== "granted") {
        return jsonResponse(req, 403, { ok: false, error: "Le consentement explicite est requis pour traiter cet enregistrement." });
      }
      const expectedPrefix = `${user.id}/${appSlug}/communications/${event.id}/recordings/`;
      if (!event.recording_storage_path.startsWith(expectedPrefix)) {
        return jsonResponse(req, 403, { ok: false, error: "Chemin d'enregistrement non autorisé." });
      }
      const { data: attachments, error: attachmentError } = await serviceClient.from("communication_attachments")
        .select("mime_type,size_bytes").eq("owner_id", user.id).eq("event_id", event.id)
        .eq("storage_bucket", "mon-univers").eq("storage_path", event.recording_storage_path)
        .is("deleted_at", null).limit(1);
      if (attachmentError) throw attachmentError;
      const attachment = attachments?.[0];
      if (!attachment || !/^audio\//i.test(String(attachment.mime_type))) {
        return jsonResponse(req, 404, { ok: false, error: "Pièce jointe audio introuvable." });
      }
      const mimeType = String(attachment.mime_type).toLowerCase();
      const supportedTypes = new Set(["audio/mp4","audio/mpeg","audio/aac","audio/ogg","audio/wav","audio/webm","audio/flac","audio/mp3","audio/m4a","audio/x-m4a"]);
      if (!supportedTypes.has(mimeType)) return jsonResponse(req, 415, { ok: false, error: "Format audio non pris en charge pour la transcription." });
      const { data: audioBlob, error: downloadError } = await serviceClient.storage
        .from("mon-univers").download(event.recording_storage_path);
      if (downloadError) throw downloadError;
      if (!audioBlob || audioBlob.size < 1) return jsonResponse(req, 404, { ok: false, error: "Fichier audio vide ou introuvable." });
      const maxInlineBytes = 12 * 1024 * 1024;
      if (audioBlob.size > maxInlineBytes) {
        return jsonResponse(req, 413, { ok: false, error: "Fichier trop volumineux pour la transcription directe (12 Mo maximum). L'enregistrement est conservé." });
      }
      const bytes = new Uint8Array(await audioBlob.arrayBuffer());
      let binary = "";
      const chunkSize = 0x8000;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
      }
      const audioBase64 = btoa(binary);
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: "Transcris fidèlement et intégralement les paroles audibles. Ne résume pas, ne traduis pas et n'invente rien. Identifie les interlocuteurs par Intervenant 1, Intervenant 2 uniquement lorsque les voix sont clairement distinctes. Détecte la langue principale. Réponds uniquement en JSON avec les clés language (code BCP-47 court, par exemple fr ou en) et transcript (texte intégral)." },
              { inlineData: { mimeType, data: audioBase64 } }
            ]
          }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 }
        })
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error("Gemini transcription request failed", response.status, errorText.slice(0, 500));
        return jsonResponse(req, response.status === 429 ? 429 : 502, { ok: false, error: "Le service de transcription n'a pas pu traiter l'audio. L'enregistrement reste conservé." });
      }
      const generated = await response.json();
      const generatedText = generated?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("").trim();
      if (!generatedText) return jsonResponse(req, 502, { ok: false, error: "Aucune transcription n'a été retournée. L'enregistrement reste conservé." });
      let result: { language?: string; transcript?: string };
      try {
        result = JSON.parse(generatedText);
      } catch {
        return jsonResponse(req, 502, { ok: false, error: "Réponse de transcription illisible. L'enregistrement reste conservé." });
      }
      if (typeof result.transcript !== "string" || !result.transcript.trim() || result.transcript.length > 100000) {
        return jsonResponse(req, 502, { ok: false, error: "Transcription vide ou trop longue. L'enregistrement reste conservé." });
      }
      const language = typeof result.language === "string" && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(result.language) ? result.language : null;
      const existingMetadata = isObject(event.metadata) ? event.metadata : {};
      const metadata = {
        ...existingMetadata,
        audio_transcription: {
          provider: "gemini",
          model: "gemini-3.8-flash",
          completed_at: new Date().toISOString(),
          mime_type: mimeType,
          size_bytes: audioBlob.size
        }
      };
      const { data: updated, error: updateError } = await serviceClient.from("communication_events")
        .update({ transcript_text: result.transcript.trim(), original_language: language, metadata })
        .eq("owner_id", user.id).eq("source_app", appSlug).eq("id", event.id)
        .eq("recording_consent_status", "granted").select("*").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return jsonResponse(req, 409, { ok: false, error: "Le consentement a changé pendant le traitement. La transcription n'a pas été enregistrée." });
      return jsonResponse(req, 200, { ok: true, transcript_text: updated.transcript_text, original_language: updated.original_language, event: updated });
    }

    if (body.action === "recording-download-url") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      if (!requiredString(body.event_id, 80)) return jsonResponse(req, 400, { ok: false, error: "event_id obligatoire." });
      const { data: event, error: eventError } = await serviceClient.from("communication_events")
        .select("id,recording_storage_path").eq("owner_id", user.id)
        .eq("source_app", appSlug).eq("id", body.event_id).maybeSingle();
      if (eventError) throw eventError;
      if (!event || !event.recording_storage_path) {
        return jsonResponse(req, 404, { ok: false, error: "Aucun enregistrement disponible." });
      }
      const expectedPrefix = `${user.id}/${appSlug}/communications/${event.id}/recordings/`;
      if (!event.recording_storage_path.startsWith(expectedPrefix)) {
        return jsonResponse(req, 403, { ok: false, error: "Chemin d'enregistrement non autorisé." });
      }
      const { data: signed, error: signedError } = await serviceClient.storage
        .from("mon-univers").createSignedUrl(event.recording_storage_path, 60);
      if (signedError) throw signedError;
      return jsonResponse(req, 200, { ok: true, signed_url: signed.signedUrl, expires_in: 60 });
    }

    if (body.action === "recording-finalize") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Création interdite." });
      if (!requiredString(body.event_id, 80) || !requiredString(body.object_name, 80) ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(m4a|mp3|aac|ogg|wav|webm|flac)$/i.test(body.object_name)) {
        return jsonResponse(req, 400, { ok: false, error: "Référence de fichier invalide." });
      }
      const { data: event, error: eventError } = await serviceClient.from("communication_events")
        .select("id,recording_consent_status").eq("owner_id", user.id)
        .eq("source_app", appSlug).eq("id", body.event_id).maybeSingle();
      if (eventError) throw eventError;
      if (!event) return jsonResponse(req, 404, { ok: false, error: "Communication introuvable." });
      if (event.recording_consent_status !== "granted") {
        return jsonResponse(req, 403, { ok: false, error: "Le consentement à l'enregistrement n'est plus valide." });
      }
      const folder = `${user.id}/${appSlug}/communications/${event.id}/recordings`;
      const objectPath = `${folder}/${body.object_name}`;
      const { data: objects, error: listError } = await serviceClient.storage.from("mon-univers")
        .list(folder, { search: body.object_name, limit: 10 });
      if (listError) throw listError;
      const object = (objects ?? []).find((item) => item.name === body.object_name);
      if (!object) return jsonResponse(req, 404, { ok: false, error: "Fichier audio téléversé introuvable." });
      const sizeBytes = Number(object.metadata?.size ?? object.metadata?.contentLength ?? 0);
      const mimeType = String(object.metadata?.mimetype ?? object.metadata?.contentType ?? "");
      const allowedTypes = new Set(["audio/mp4","audio/mpeg","audio/aac","audio/ogg","audio/wav","audio/webm","audio/x-m4a","audio/flac"]);
      if (!Number.isFinite(sizeBytes) || sizeBytes < 1 || sizeBytes > 52428800 || !allowedTypes.has(mimeType)) {
        await serviceClient.storage.from("mon-univers").remove([objectPath]);
        return jsonResponse(req, 400, { ok: false, error: "Fichier audio non conforme (format ou taille maximale de 50 Mo)." });
      }
      const { data: existingAttachment, error: existingError } = await serviceClient.from("communication_attachments")
        .select("*").eq("owner_id", user.id).eq("event_id", event.id)
        .eq("storage_path", objectPath).is("deleted_at", null).maybeSingle();
      if (existingError) throw existingError;
      const { data: attachment, error: attachmentError } = existingAttachment
        ? { data: existingAttachment, error: null }
        : await serviceClient.from("communication_attachments").insert({
            owner_id: user.id,
            event_id: event.id,
            file_name: body.object_name,
            mime_type: mimeType,
            size_bytes: sizeBytes,
            storage_bucket: "mon-univers",
            storage_path: objectPath,
            source_kind: "storage_object",
          }).select("*").single();
      if (attachmentError) throw attachmentError;
      const { data: updatedEvent, error: updateError } = await serviceClient.from("communication_events")
        .update({ recording_storage_path: objectPath }).eq("owner_id", user.id)
        .eq("source_app", appSlug).eq("id", event.id).select("*").maybeSingle();
      if (updateError || !updatedEvent) {
        await serviceClient.from("communication_attachments").delete().eq("owner_id", user.id).eq("id", attachment.id);
        await serviceClient.storage.from("mon-univers").remove([objectPath]);
        if (updateError) throw updateError;
        return jsonResponse(req, 404, { ok: false, error: "Communication introuvable lors de la finalisation." });
      }
      return jsonResponse(req, 201, { ok: true, attachment, event: updatedEvent });
    }

    if (body.action === "list") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      const limitValue = body.limit === undefined ? 50 : Number(body.limit);
      const offsetValue = body.offset === undefined ? 0 : Number(body.offset);
      if (!Number.isInteger(limitValue) || limitValue < 1 || !Number.isInteger(offsetValue) || offsetValue < 0) {
        return jsonResponse(req, 400, { ok: false, error: "Pagination invalide." });
      }
      const limit = Math.min(limitValue, 100);
      let query = serviceClient.from("communication_events").select("*")
        .eq("owner_id", user.id)
        .eq("source_app", appSlug)
        .is("deleted_at", null)
        .order("occurred_at", { ascending: false });
      if (body.channel !== undefined) {
        if (typeof body.channel !== "string" || !CHANNELS.has(body.channel)) return jsonResponse(req, 400, { ok: false, error: "Canal invalide." });
        query = query.eq("channel", body.channel);
      }
      if (body.event_type !== undefined) {
        if (typeof body.event_type !== "string" || !EVENT_TYPES.has(body.event_type)) return jsonResponse(req, 400, { ok: false, error: "Type d'événement invalide." });
        query = query.eq("event_type", body.event_type);
      }
      if (body.before !== undefined) {
        if (typeof body.before !== "string" || Number.isNaN(Date.parse(body.before))) return jsonResponse(req, 400, { ok: false, error: "Date de filtre invalide." });
        query = query.lt("occurred_at", body.before);
      }
      const { data, error } = await query.range(offsetValue, offsetValue + limit - 1);
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true, data: data ?? [], limit, offset: offsetValue });
    }

    if (body.action === "contact-timeline") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      if (!requiredString(body.contact_id, 80)) return jsonResponse(req, 400, { ok: false, error: "contact_id obligatoire." });
      const { data: contact, error: contactError } = await serviceClient.from("central_contacts")
        .select("id").eq("owner_id", user.id).eq("id", body.contact_id).maybeSingle();
      if (contactError) throw contactError;
      if (!contact) return jsonResponse(req, 404, { ok: false, error: "Contact introuvable." });
      const { data: links, error: linksError } = await serviceClient.from("communication_event_contacts")
        .select("event_id,participant_role").eq("owner_id", user.id).eq("contact_id", body.contact_id);
      if (linksError) throw linksError;
      const eventIds = [...new Set((links ?? []).map((row) => row.event_id))];
      if (!eventIds.length) return jsonResponse(req, 200, { ok: true, data: [] });
      const { data, error } = await serviceClient.from("communication_events").select("*")
        .eq("owner_id", user.id).eq("source_app", appSlug).is("deleted_at", null).in("id", eventIds)
        .order("occurred_at", { ascending: false }).limit(100);
      if (error) throw error;
      const roles = new Map<string, string>();
      for (const link of links ?? []) roles.set(link.event_id, link.participant_role);
      return jsonResponse(req, 200, {
        ok: true,
        data: (data ?? []).map((event) => ({ ...event, participant_role: roles.get(event.id) ?? "participant" })),
      });
    }

    if (body.action === "get") {
      if (!canRead(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Lecture interdite." });
      if (!requiredString(body.event_id, 80)) return jsonResponse(req, 400, { ok: false, error: "event_id obligatoire." });
      const { data, error } = await serviceClient.from("communication_events").select("*")
        .eq("owner_id", user.id).eq("source_app", appSlug).eq("id", body.event_id).maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Événement introuvable." });
      const { data: participants, error: participantsError } = await serviceClient.from("communication_event_contacts")
        .select("contact_id,participant_role,central_contacts(id,display_name)")
        .eq("owner_id", user.id).eq("event_id", body.event_id);
      if (participantsError) throw participantsError;
      return jsonResponse(req, 200, { ok: true, data: { ...data, participants: participants ?? [] } });
    }

    if (body.action === "create") {
      if (!canCreate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Création interdite." });
      if (typeof body.channel !== "string" || !CHANNELS.has(body.channel)) return jsonResponse(req, 400, { ok: false, error: "Canal invalide." });
      if (typeof body.event_type !== "string" || !EVENT_TYPES.has(body.event_type)) return jsonResponse(req, 400, { ok: false, error: "Type d'événement invalide." });
      const direction = body.direction === undefined ? "system" : body.direction;
      const status = body.status === undefined ? "recorded" : body.status;
      if (typeof direction !== "string" || !DIRECTIONS.has(direction)) return jsonResponse(req, 400, { ok: false, error: "Sens invalide." });
      if (typeof status !== "string" || !STATUSES.has(status)) return jsonResponse(req, 400, { ok: false, error: "État invalide." });
      const row: JsonObject = {
        owner_id: user.id,
        channel: body.channel,
        event_type: body.event_type,
        direction,
        status,
        source_app: appSlug,
      };
      for (const [field, max] of [["subject", 500], ["preview", 2000], ["body_text", 100000], ["translated_text", 100000], ["transcript_text", 100000], ["summary_text", 20000]] as const) {
        if (body[field] === undefined) continue;
        if (typeof body[field] !== "string" || body[field].length > max) return jsonResponse(req, 400, { ok: false, error: "Champ invalide : " + field });
        row[field] = body[field].trim();
      }
      const sourceProvider = body.source_provider === undefined ? "internal" : body.source_provider;
      if (typeof sourceProvider !== "string" || !sourceProvider.trim() || sourceProvider.trim().length > 100) {
        return jsonResponse(req, 400, { ok: false, error: "source_provider invalide." });
      }
      row.source_provider = sourceProvider.trim();
      for (const [field, max] of [["source_ref", 500], ["original_language", 20], ["translated_language", 20]] as const) {
        const value = optionalString(body[field], max);
        if (value === undefined) return jsonResponse(req, 400, { ok: false, error: "Champ invalide : " + field });
        if (value !== undefined) row[field] = value;
      }
      if (body.metadata !== undefined) {
        if (!boundedObject(body.metadata, 65536)) return jsonResponse(req, 400, { ok: false, error: "Métadonnées invalides ou trop volumineuses." });
        row.metadata = body.metadata;
      }
      if (body.occurred_at !== undefined) {
        if (typeof body.occurred_at !== "string" || Number.isNaN(Date.parse(body.occurred_at))) return jsonResponse(req, 400, { ok: false, error: "occurred_at invalide." });
        row.occurred_at = body.occurred_at;
      }
      if (body.duration_seconds !== undefined) {
        const duration = Number(body.duration_seconds);
        if (!Number.isInteger(duration) || duration < 0 || duration > 864000) return jsonResponse(req, 400, { ok: false, error: "Durée invalide." });
        row.duration_seconds = duration;
      }
      if (body.recording_consent_status !== undefined) {
        const consent = body.recording_consent_status;
        if (typeof consent !== "string" || !["not_applicable","pending","granted","denied","withdrawn","unknown"].includes(consent)) return jsonResponse(req, 400, { ok: false, error: "Statut de consentement invalide." });
        row.recording_consent_status = consent;
      }
      const { data, error } = await serviceClient.from("communication_events").insert(row).select("*").single();
      if (error) throw error;
      return jsonResponse(req, 201, { ok: true, data });
    }

    if (body.action === "link-contact" || body.action === "unlink-contact") {
      if (!canUpdate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Modification interdite." });
      if (!requiredString(body.event_id, 80) || !requiredString(body.contact_id, 80)) {
        return jsonResponse(req, 400, { ok: false, error: "event_id et contact_id sont obligatoires." });
      }
      const role = body.participant_role === undefined ? "participant" : body.participant_role;
      if (typeof role !== "string" || !["sender","recipient","caller","callee","participant","mentioned"].includes(role)) {
        return jsonResponse(req, 400, { ok: false, error: "Rôle du participant invalide." });
      }
      const [{ data: event, error: eventError }, { data: contact, error: contactError }] = await Promise.all([
        serviceClient.from("communication_events").select("id").eq("owner_id", user.id).eq("source_app", appSlug).eq("id", body.event_id).maybeSingle(),
        serviceClient.from("central_contacts").select("id").eq("owner_id", user.id).eq("id", body.contact_id).is("archived_at", null).maybeSingle(),
      ]);
      if (eventError) throw eventError;
      if (contactError) throw contactError;
      if (!event || !contact) return jsonResponse(req, 404, { ok: false, error: "Événement ou contact introuvable." });
      if (body.action === "link-contact") {
        const { data, error } = await serviceClient.from("communication_event_contacts")
          .insert({ owner_id: user.id, event_id: body.event_id, contact_id: body.contact_id, participant_role: role })
          .select("*").single();
        if (error?.code === "23505") return jsonResponse(req, 200, { ok: true, already_linked: true });
        if (error) throw error;
        return jsonResponse(req, 201, { ok: true, data });
      }
      const { error } = await serviceClient.from("communication_event_contacts").delete()
        .eq("owner_id", user.id).eq("event_id", body.event_id)
        .eq("contact_id", body.contact_id).eq("participant_role", role);
      if (error) throw error;
      return jsonResponse(req, 200, { ok: true });
    }

    if (body.action === "update-status") {
      if (!canUpdate(accessLevel)) return jsonResponse(req, 403, { ok: false, error: "Modification interdite." });
      if (!requiredString(body.event_id, 80) || typeof body.status !== "string" || !STATUSES.has(body.status)) {
        return jsonResponse(req, 400, { ok: false, error: "Événement ou état invalide." });
      }
      const { data, error } = await serviceClient.from("communication_events").update({ status: body.status })
        .eq("owner_id", user.id).eq("source_app", appSlug).eq("id", body.event_id).select("*").maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(req, 404, { ok: false, error: "Événement introuvable." });
      return jsonResponse(req, 200, { ok: true, data });
    }

    return jsonResponse(req, 400, { ok: false, error: "Action inconnue." });
  } catch (error) {
    console.error("communication-hub:", error);
    return jsonResponse(req, 500, { ok: false, error: "Opération de communication impossible." });
  }
});
