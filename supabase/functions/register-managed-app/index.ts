import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("Origin");
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" &&
      (parsed.hostname === "contact-intelligent.pages.dev" ||
       parsed.hostname === "rodolphetorrestirado.com" ||
       /^(?:www\\.)?[a-z0-9-]+\\.rodolphetorrestirado\\.com$/i.test(parsed.hostname));
  } catch { return false; }
}
function corsHeaders(req: Request): Record<string,string> {
  const origin=req.headers.get("Origin")||"";
  return {
    ...(isAllowedOrigin(req)?{"Access-Control-Allow-Origin":origin}:{}),
    "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Vary":"Origin",
    "Content-Type":"application/json; charset=utf-8"
  };
}
function jsonResponse(req:Request,status:number,body:Record<string,unknown>):Response {
 return new Response(JSON.stringify(body),{status,headers:corsHeaders(req)});
}


function textValue(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { ok: false, error: "Méthode non autorisée." });

  try {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return jsonResponse(req, 401, { ok: false, error: "Session Mon Univers requise." });
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user) return jsonResponse(req, 401, { ok: false, error: "Session centrale invalide." });

    const body = await req.json().catch(() => ({}));
    const slug = String(body?.slug || "").trim();
    const name = String(body?.name || "").trim();
    const baseUrl = String(body?.base_url || "").trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 48 ||
        ["go-pro", "guerisseur-de-lame"].includes(slug) ||
        !textValue(name, 100) || !textValue(baseUrl, 300)) {
      return jsonResponse(req, 400, { ok: false, error: "Identifiant, nom ou adresse d’application invalide." });
    }
    const parsedUrl = new URL(baseUrl);
    if (parsedUrl.protocol !== "https:" ||
        !(parsedUrl.hostname === "rodolphetorrestirado.com" ||
          parsedUrl.hostname.endsWith(".rodolphetorrestirado.com") ||
          parsedUrl.hostname === "contact-intelligent.pages.dev") ||
        parsedUrl.username || parsedUrl.password) {
      return jsonResponse(req, 400, { ok: false, error: "L’application doit utiliser un sous-domaine HTTPS officiel." });
    }

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    // Seul le propriétaire disposant du rôle admin sur Mon Univers peut
    // enregistrer ou modifier le registre central des applications.
    const { data: existingAdmin, error: rightsError } = await admin.from("app_access")
      .select("id,managed_apps!inner(slug,owner_id)")
      .eq("user_id", userData.user.id)
      .eq("access_level", "admin")
      .eq("managed_apps.slug", "mon-univers")
      .eq("managed_apps.owner_id", userData.user.id)
      .limit(1);
    if (rightsError) throw rightsError;
    if (!existingAdmin?.length) return jsonResponse(req, 403, { ok: false, error: "Seul un administrateur central peut enregistrer une application." });

    const { data: app, error: appError } = await admin.from("managed_apps")
      .upsert({ owner_id: userData.user.id, slug, name, base_url: parsedUrl.origin + parsedUrl.pathname.replace(/\/$/, "") + "/" },
        { onConflict: "owner_id,slug" })
      .select("id,slug,name,base_url")
      .single();
    if (appError) throw appError;
    const { error: accessError } = await admin.from("app_access")
      .upsert({ app_id: app.id, user_id: userData.user.id, access_level: "admin" }, { onConflict: "app_id,user_id" });
    if (accessError) throw accessError;

    // Toute application créée par l'administrateur central rejoint le contrat
    // commun Contacts. Les autorisations restent révocables dans Mon Univers.
    const { error: contactPermissionsError } = await admin.from("app_service_permissions")
      .upsert(
        ["contacts.read", "contacts.write"].map((service_scope) => ({
          owner_id: userData.user.id,
          app_slug: slug,
          service_scope,
          granted_by: userData.user.id,
          granted_at: new Date().toISOString(),
          revoked_at: null,
        })),
        { onConflict: "owner_id,app_slug,service_scope" },
      );
    if (contactPermissionsError) throw contactPermissionsError;

    const bucket = slug + "-private";
    const { error: bucketError } = await admin.storage.createBucket(bucket, { public: false });
    if (bucketError && !/already exists/i.test(bucketError.message || "")) throw bucketError;

    return jsonResponse(req, 201, { ok: true, data: { ...app, bucket, access_level: "admin" } });
  } catch (error) {
    console.error("register-managed-app:", error);
    return jsonResponse(req, 500, { ok: false, error: "Enregistrement central de l’application impossible." });
  }
});
