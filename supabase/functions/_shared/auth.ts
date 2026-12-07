import { createClient, type SupabaseClient, type User } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonResponse } from "./cors.ts";

export type AccessLevel = "admin" | "user" | "viewer";

export interface AuthorizedRequest {
  user: User;
  userClient: SupabaseClient;
  serviceClient: SupabaseClient;
  accessLevel: AccessLevel;
}

export type AuthorizationResult =
  | { ok: true; context: AuthorizedRequest }
  | { ok: false; response: Response };

const ACCESS_LEVELS: AccessLevel[] = ["admin", "user", "viewer"];

export async function authorizeRequest(
  req: Request,
  appSlug: string,
): Promise<AuthorizationResult> {
  const authorization = req.headers.get("Authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, response: jsonResponse(req, 401, { ok: false, error: "Authentification requise." }) };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Configuration Supabase incomplète.");
    return { ok: false, response: jsonResponse(req, 500, { ok: false, error: "Configuration serveur indisponible." }) };
  }

  const token = match[1];
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) {
    return { ok: false, response: jsonResponse(req, 401, { ok: false, error: "Session invalide ou expirée." }) };
  }

  // Server-only client: use it only after verifying the user's JWT and app access.
  // Every data query in the calling service must also filter by the verified owner_id.
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: access, error: accessError } = await serviceClient
    .from("app_access")
    .select("access_level, managed_apps!inner(slug)")
    .eq("user_id", userData.user.id)
    .eq("managed_apps.slug", appSlug)
    .maybeSingle();

  if (accessError) {
    console.error("Vérification app_access impossible:", accessError);
    return { ok: false, response: jsonResponse(req, 500, { ok: false, error: "Vérification des droits impossible." }) };
  }

  if (!access || !ACCESS_LEVELS.includes(access.access_level as AccessLevel)) {
    return { ok: false, response: jsonResponse(req, 403, { ok: false, error: "Aucun accès à cette application." }) };
  }

  return {
    ok: true,
    context: {
      user: userData.user,
      userClient,
      serviceClient,
      accessLevel: access.access_level as AccessLevel,
    },
  };
}

export function canRead(_level: AccessLevel): boolean {
  return true;
}

export function canCreate(level: AccessLevel): boolean {
  return level === "admin" || level === "user";
}

export function canUpdate(level: AccessLevel): boolean {
  return level === "admin" || level === "user";
}

export function canDelete(level: AccessLevel): boolean {
  return level === "admin";
}
