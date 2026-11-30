import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ORIGIN = "https://mon-univers.rodolphetorrestirado.com";
const TARGETS: Record<string, string> = {
  "ma-gestion-web": "https://ma-gestion-web.rodolphetorrestirado.com",
  "mon-nuage": "https://mon-nuage.rodolphetorrestirado.com",
  "ma-musique": "https://mon-espace-musique.rodolphetorrestirado.com",
  "espace-creatif": "https://espace-creatif.rodolphetorrestirado.com",
};

Deno.serve(async (req: Request) => {
  const cors = {
    "Access-Control-Allow-Origin": ORIGIN,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.headers.get("origin") !== ORIGIN) {
    return Response.json({ error: "Origine refusée" }, { status: 403, headers: cors });
  }
  if (req.method !== "POST") return Response.json({ error: "Méthode refusée" }, { status: 405, headers: cors });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) return Response.json({ error: "Session centrale absente" }, { status: 401, headers: cors });

    const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user?.email) {
      return Response.json({ error: "Session centrale invalide ou expirée" }, { status: 401, headers: cors });
    }

    const body = await req.json().catch(() => ({}));
    const app = String(body?.app || "");
    const target = TARGETS[app];
    if (!target) return Response.json({ error: "Application non autorisée" }, { status: 400, headers: cors });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: access, error: accessError } = await admin
      .from("app_access")
      .select("access_level, managed_apps!inner(slug)")
      .eq("user_id", userData.user.id)
      .eq("managed_apps.slug", app)
      .maybeSingle();
    if (accessError) throw accessError;
    if (!access || !["admin", "user", "viewer"].includes(access.access_level)) {
      return Response.json({ error: "Aucun accès à cette application" }, { status: 403, headers: cors });
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: userData.user.email,
    });
    if (linkError) throw linkError;
    const tokenHash = link?.properties?.hashed_token;
    if (!tokenHash) throw new Error("Impossible de générer le code de connexion temporaire");

    return Response.json({
      target,
      token_hash: tokenHash,
      type: "magiclink",
      app,
    }, { headers: { ...cors, "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("create-app-session:", error);
    return Response.json({ error: "Création de session inter-application impossible" }, { status: 500, headers: cors });
  }
});
