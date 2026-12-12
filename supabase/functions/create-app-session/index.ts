import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CENTRAL_ORIGIN = "https://mon-univers.rodolphetorrestirado.com";

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isCentralOrigin(origin: string): boolean {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  const host = new URL(normalized).hostname;
  return normalized === CENTRAL_ORIGIN ||
    normalized === "https://www.mon-univers.rodolphetorrestirado.com" ||
    host.endsWith(".rodolphetorrestirado.com");
}

async function isRegisteredApplicationOrigin(origin: string, admin: ReturnType<typeof createClient>): Promise<boolean> {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  if (isCentralOrigin(normalized)) return true;

  // New app origins become eligible only after registration in Mon Univers.
  const { data, error } = await admin.from("managed_apps").select("base_url");
  if (error) throw error;
  return (data || []).some((row: { base_url?: string | null }) =>
    row.base_url ? normalizeOrigin(row.base_url) === normalized : false
  );
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const originAllowed = !origin || await isRegisteredApplicationOrigin(origin, admin);
  const allowedOrigin = origin && originAllowed ? normalizeOrigin(origin)! : CENTRAL_ORIGIN;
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
  // Le JWT et les droits app_access restent obligatoires pour toute ouverture.
  if (!originAllowed) {
    return Response.json({ error: "Origine refusée" }, { status: 403, headers: cors });
  }
  if (req.method !== "POST") return Response.json({ error: "Méthode refusée", headers: cors });

  try {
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
    const destination = new URL(appInfo.base_url);
    if (destination.protocol !== "https:" ||
        !(destination.hostname === "rodolphetorrestirado.com" ||
          destination.hostname.endsWith(".rodolphetorrestirado.com") ||
          destination.hostname === "contact-intelligent.pages.dev" ||
          destination.hostname === "mon-entreprise.pages.dev")) {
      return Response.json({ error: "Destination d’application non autorisée" }, { status: 403, headers: cors });
    }

    if (body?.issue_token === false) {
      return Response.json({
        target: destination.toString(),
        app,
        type: "none",
      }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: userData.user.email,
    });
    if (linkError) throw linkError;
    const tokenHash = link?.properties?.hashed_token;
    if (!tokenHash) throw new Error("Impossible de générer le code de connexion temporaire");



    return Response.json({
      target: destination.toString(),
      token_hash: tokenHash,
      type: "magiclink",
      app,
    }, { headers: { ...cors, "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("create-app-session:", error);
    return Response.json({ error: "Création de session inter-application impossible" }, { status: 500, headers: cors });
  }
});
