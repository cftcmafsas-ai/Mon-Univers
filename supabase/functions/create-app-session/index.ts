import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const OFFICIAL_APPLICATION_ORIGINS = new Set([
  "https://mon-univers.rodolphetorrestirado.com",
  "https://www.mon-univers.rodolphetorrestirado.com",
  "https://prototype-initial-app-shell.mon-nuage-photo-messagerie.pages.dev",
]);

function isOfficialApplicationOrigin(origin: string): boolean {
  return OFFICIAL_APPLICATION_ORIGINS.has(origin);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const originAllowed = !origin || isOfficialApplicationOrigin(origin);
  const allowedOrigin = isOfficialApplicationOrigin(origin)
    ? origin
    : "https://mon-univers.rodolphetorrestirado.com";
  const cors = {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") {
    if (!originAllowed) return new Response("Origine refusée", { status: 403, headers: cors });
    return new Response("ok", { headers: cors });
  }
  // L'absence d'Origin est tolérée pour les appels serveur à serveur :
  // le JWT reste vérifié ci-dessous et l'accès à l'application est contrôlé dans app_access.
  if (!originAllowed) {
    return Response.json({ error: "Origine refusée" }, { status: 403, headers: cors });
  }
  if (req.method !== "POST") return Response.json({ error: "Méthode refusée" }, { status: 405, headers: cors });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const body = await req.json().catch(() => ({}));
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "") || String(body?.access_token || "");
    if (!token) return Response.json({ error: "Session centrale absente" }, { status: 401, headers: cors });

    const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user?.email) {
      return Response.json({ error: "Session centrale invalide ou expirée" }, { status: 401, headers: cors });
    }

    const app = String(body?.app || "").trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(app)) {
      return Response.json({ error: "Identifiant d’application invalide" }, { status: 400, headers: cors });
    }

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: access, error: accessError } = await admin
      .from("app_access")
      .select("access_level, managed_apps!inner(slug,base_url,owner_id)")
      .eq("user_id", userData.user.id)
      .eq("managed_apps.slug", app)
      .maybeSingle();
    if (accessError) throw accessError;
    if (!access || !["admin", "user", "viewer"].includes(access.access_level)) {
      return Response.json({ error: "Aucun accès à cette application" }, { status: 403, headers: cors });
    }

    const appInfo = Array.isArray(access.managed_apps) ? access.managed_apps[0] : access.managed_apps;
    if (!appInfo?.base_url) {
      return Response.json({ error: "Destination centrale non configurée" }, { status: 403, headers: cors });
    }
    const previewOrigin = "https://prototype-initial-app-shell.mon-nuage-photo-messagerie.pages.dev";
    const useMonNuagePreview = origin === previewOrigin && app === "mon-nuage";
    const destination = new URL(useMonNuagePreview ? previewOrigin : appInfo.base_url);
    if (destination.protocol !== "https:" ||
        !(destination.hostname === "rodolphetorrestirado.com" ||
          destination.hostname.endsWith(".rodolphetorrestirado.com") ||
          (useMonNuagePreview && destination.origin === previewOrigin))) {
      return Response.json({ error: "Destination d’application non autorisée" }, { status: 403, headers: cors });
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: userData.user.email,
    });
    if (linkError) throw linkError;
    const tokenHash = link?.properties?.hashed_token;
    if (!tokenHash) throw new Error("Impossible de générer le code de connexion temporaire");

    const requestedAiTrustToken = typeof body?.ai_trust_token === "string" ? body.ai_trust_token : "";
    let forwardedAiTrustToken = "";
    if (/^[A-Za-z0-9_-]{40,60}$/.test(requestedAiTrustToken)) {
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(requestedAiTrustToken)));
      const tokenHash = Array.from(digest, value => value.toString(16).padStart(2, "0")).join("");
      const { data: trustSession, error: trustError } = await admin.from("ai_trust_sessions")
        .select("id").eq("owner_id", userData.user.id).eq("token_hash", tokenHash)
        .gt("expires_at", new Date().toISOString()).maybeSingle();
      if (!trustError && trustSession) forwardedAiTrustToken = requestedAiTrustToken;
    }

    return Response.json({
      target: destination.toString(),
      token_hash: tokenHash,
      type: "magiclink",
      app,
      ai_trust_token: forwardedAiTrustToken || null,
    }, { headers: { ...cors, "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("create-app-session:", error);
    return Response.json({ error: "Création de session inter-application impossible" }, { status: 500, headers: cors });
  }
});
