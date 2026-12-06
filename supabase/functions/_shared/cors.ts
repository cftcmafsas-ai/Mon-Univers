export const ALLOWED_ORIGINS = new Set([
  "https://mon-univers.rodolphetorrestirado.com",
  "https://nave-navigateur.rodolphetorrestirado.com",
  "https://nave-messagerie.rodolphetorrestirado.com",
  "https://mon-nuage.rodolphetorrestirado.com",
  "https://ma-gestion-web.rodolphetorrestirado.com",
  "https://espace-creatif.rodolphetorrestirado.com",
  "https://ma-musique.rodolphetorrestirado.com",
  "https://prototype-initial-app-shell.mon-nuage-photo-messagerie.pages.dev",
]);

function isOfficialApplicationOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" &&
      (parsed.hostname === "rodolphetorrestirado.com" ||
       /^(?:www\.)?[a-z0-9-]+\.rodolphetorrestirado\.com$/i.test(parsed.hostname));
  } catch {
    return false;
  }
}

export function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("Origin");
  return !origin || ALLOWED_ORIGINS.has(origin) || isOfficialApplicationOrigin(origin);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json; charset=utf-8",
  };
  if (ALLOWED_ORIGINS.has(origin) || isOfficialApplicationOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

export function jsonResponse(
  req: Request,
  status: number,
  body: { ok: boolean; data?: unknown; error?: string },
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(req),
  });
}
