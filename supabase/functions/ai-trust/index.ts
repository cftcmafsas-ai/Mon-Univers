import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

const json = (req: Request, status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
const digest = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return json(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return json(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return json(req, 405, { ok: false, error: "Méthode non autorisée." });

  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json(req, 500, { ok: false, error: "Configuration serveur indisponible." });
  const bearer = req.headers.get("Authorization") || "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  if (!token) return json(req, 401, { ok: false, error: "Connexion Mon Univers requise." });

  const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await auth.auth.getUser(token);
  const user = userData.user;
  if (userError || !user) return json(req, 401, { ok: false, error: "Session Mon Univers invalide." });

  let body: Record<string, unknown>;
  try { const parsed = await req.json(); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error(); body = parsed; }
  catch { return json(req, 400, { ok: false, error: "Corps JSON invalide." }); }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = typeof body.action === "string" ? body.action : "";
  if (action === "heartbeat") {
    const sessionToken = typeof body.session_token === "string" ? body.session_token : "";
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(sessionToken)) return json(req, 400, { ok: false, error: "Jeton de session FIFOU invalide." });
    const tokenHash = await digest(sessionToken);
    const now = new Date();
    const { data: active, error: heartbeatError } = await admin.from("ai_trust_sessions")
      .select("id").eq("owner_id", user.id).eq("token_hash", tokenHash)
      .gt("expires_at", now.toISOString()).maybeSingle();
    if (heartbeatError) return json(req, 500, { ok: false, error: "Renouvellement de la session FIFOU impossible." });
    if (!active) return json(req, 401, { ok: false, error: "La session FIFOU a expiré. Déverrouillez-la à nouveau." });
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
    const { error: renewError } = await admin.from("ai_trust_sessions").update({ expires_at: expiresAt })
      .eq("id", active.id).eq("owner_id", user.id);
    if (renewError) return json(req, 500, { ok: false, error: "Renouvellement de la session FIFOU impossible." });
    return json(req, 200, { ok: true, expires_at: expiresAt });
  }
  if (action === "status") {
    const { data: profileStatus, error: profileStatusError } = await admin.from("ai_assistant_profiles")
      .select("workspace_ai_access_granted_at,workspace_ai_access_revoked_at").eq("owner_id", user.id).maybeSingle();
    if (profileStatusError) return json(req, 500, { ok: false, error: "État de FIFOU indisponible." });
    const grantedAt = profileStatus?.workspace_ai_access_granted_at ? new Date(profileStatus.workspace_ai_access_granted_at).getTime() : 0;
    const revokedAt = profileStatus?.workspace_ai_access_revoked_at ? new Date(profileStatus.workspace_ai_access_revoked_at).getTime() : 0;
    if (!grantedAt || revokedAt >= grantedAt) return json(req, 200, { ok: true, unlocked: false });
    const { data: active, error: statusError } = await admin.from("ai_trust_sessions").select("id")
      .eq("owner_id", user.id).or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).limit(1).maybeSingle();
    if (statusError) return json(req, 500, { ok: false, error: "État de la session FIFOU indisponible." });
    return json(req, 200, { ok: true, unlocked: !!active });
  }
  if (action === "lock") {
    const { error: lockError } = await admin.from("ai_trust_sessions").delete().eq("owner_id", user.id);
    if (lockError) return json(req, 500, { ok: false, error: "Verrouillage central de FIFOU impossible." });
    return json(req, 200, { ok: true, unlocked: false, locked: true });
  }
  let rotation: { salt: string; verifier: string } | null = null;
  const proof = typeof body.proof === "string" ? body.proof : "";
  if (!/^[A-Za-z0-9_+\/=\-]{40,60}$/.test(proof)) return json(req, 400, { ok: false, error: "Preuve de secret invalide." });

  const { data: profile, error: profileError } = await admin.from("ai_assistant_profiles")
    .select("secret_salt,secret_verifier,secret_configured,workspace_ai_access_granted_at,workspace_ai_access_revoked_at").eq("owner_id", user.id).maybeSingle();
  if (profileError || !profile) return json(req, 404, { ok: false, error: "Profil assistant introuvable." });
  const grantedAt = profile.workspace_ai_access_granted_at ? new Date(profile.workspace_ai_access_granted_at).getTime() : 0;
  const revokedAt = profile.workspace_ai_access_revoked_at ? new Date(profile.workspace_ai_access_revoked_at).getTime() : 0;
  if (!grantedAt || revokedAt >= grantedAt) {
    return json(req, 403, { ok: false, error: "L’accès de l’assistant à votre environnement n’a pas été autorisé. Donnez votre accord dans Mon Univers avant de déverrouiller." });
  }

  if (action === "setup") {
    const salt = typeof body.salt === "string" ? body.salt : "";
    if (!/^[A-Za-z0-9_+\/=\-]{20,30}$/.test(salt)) return json(req, 400, { ok: false, error: "Sel de sécurité invalide." });
    if (profile.secret_configured && profile.secret_verifier) return json(req, 409, { ok: false, error: "Le secret de confiance est déjà configuré. Déverrouillez-le." });
    const verifier = await digest(proof);
    const { error } = await admin.from("ai_assistant_profiles").update({
      secret_salt: salt, secret_verifier: verifier, secret_configured: true, updated_at: new Date().toISOString(),
    }).eq("owner_id", user.id);
    if (error) return json(req, 500, { ok: false, error: "Enregistrement du secret de confiance impossible." });
  } else if (action === "rotate") {
    const salt = typeof body.salt === "string" ? body.salt : "";
    if (!/^[A-Za-z0-9_+\/=\-]{20,30}$/.test(salt)) return json(req, 400, { ok: false, error: "Sel de sécurité invalide." });
    rotation = { salt, verifier: await digest(proof) };
  } else if (action === "unlock") {
    if (!profile.secret_configured || !profile.secret_salt || !profile.secret_verifier) {
      return json(req, 409, { ok: false, error: "Le secret de confiance doit d'abord être configuré." });
    }
    const candidate = await digest(proof);
    if (candidate.length !== profile.secret_verifier.length || !crypto.subtle) return json(req, 403, { ok: false, error: "Secret de confiance incorrect." });
    let mismatch = 0;
    for (let i = 0; i < candidate.length; i++) mismatch |= candidate.charCodeAt(i) ^ profile.secret_verifier.charCodeAt(i);
    if (mismatch !== 0) return json(req, 403, { ok: false, error: "Secret de confiance incorrect." });
  } else {
    return json(req, 400, { ok: false, error: "Action inconnue." });
  }

  const sessionToken = randomToken();
  const tokenHash = await digest(sessionToken);
  await admin.from("ai_trust_sessions").delete().eq("owner_id", user.id);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const { error: insertError } = await admin.from("ai_trust_sessions").insert({ owner_id: user.id, token_hash: tokenHash, expires_at: expiresAt });
  if (insertError) return json(req, 500, { ok: false, error: "Impossible d'ouvrir la session centrale de FIFOU." });
  if (rotation) {
    const { error: rotateError } = await admin.from("ai_assistant_profiles").update({
      secret_salt: rotation.salt, secret_verifier: rotation.verifier, secret_configured: true, updated_at: new Date().toISOString(),
    }).eq("owner_id", user.id);
    if (rotateError) {
      await admin.from("ai_trust_sessions").delete().eq("owner_id", user.id);
      return json(req, 500, { ok: false, error: "Modification du secret personnel IA impossible." });
    }
  }
  return json(req, 200, { ok: true, unlocked: true, session_token: sessionToken, expires_at: expiresAt });
});
