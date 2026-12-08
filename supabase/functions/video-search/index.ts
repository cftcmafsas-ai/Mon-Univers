import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

const APP = "mon-univers-tv";
const reply = (req: Request, status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
  });

function normalizeToky(raw: any) {
  const arr = Array.isArray(raw) ? raw : (raw?.results || raw?.videos || raw?.items || raw?.data || []);
  return arr.map((v: any) => {
    const path = v.url || v.permalink || v.path || v.slug || "";
    const url = typeof path === "string"
      ? (path.startsWith("http") ? path : path.startsWith("/") ? "https://www.tokyvideo.com" + path : path ? "https://www.tokyvideo.com/video/" + path : "")
      : "";
    return {
      id: String(v.id || v.video_id || v.videoId || v.identifier || path || ""),
      title: v.title || v.name || v.description || "Vidéo Tokyvideo",
      thumbnail: v.thumbnail || v.thumbnail_url || v.image || v.cover || v.poster || "",
      description: v.description || v.summary || "",
      url,
      source: "tokyvideo",
    };
  }).filter((v: any) => v.url).slice(0, 20);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "Méthode non autorisée." });

  const authorization = await authorizeRequest(req, APP);
  if (!authorization.ok) return authorization.response;

  try {
    const body = await req.json().catch(() => ({}));
    const query = typeof body.query === "string" ? body.query.trim().slice(0, 120) : "";
    if (!query) return reply(req, 200, { ok: true, youtube: [], tokyvideo: [] });

    const key = Deno.env.get("YOUTUBE_API_KEY");
    const jobs = [
      (async () => {
        if (!key) return { ok: false, error: "La clé YouTube n'est pas configurée dans les secrets du projet central.", setup_required: true };
        const url = new URL("https://www.googleapis.com/youtube/v3/search");
        url.searchParams.set("part", "snippet");
        url.searchParams.set("type", "video");
        url.searchParams.set("q", query);
        url.searchParams.set("maxResults", "15");
        url.searchParams.set("regionCode", "FR");
        url.searchParams.set("relevanceLanguage", "fr");
        url.searchParams.set("safeSearch", "moderate");
        url.searchParams.set("key", key);
        const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
        const data = await response.json();
        if (!response.ok) return { ok: false, error: "La recherche YouTube est momentanément indisponible." };
        return {
          ok: true,
          results: (data.items || []).map((v: any) => ({
            id: v.id?.videoId,
            title: v.snippet?.title || "",
            channel: v.snippet?.channelTitle || "",
            publishedAt: v.snippet?.publishedAt || "",
            description: v.snippet?.description || "",
            thumbnail: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.medium?.url || "",
            url: "https://www.youtube.com/watch?v=" + v.id?.videoId,
            source: "youtube",
          })).filter((v: any) => v.id),
        };
      })(),
      (async () => {
        const url = new URL("https://api.tokyvideo.com/search-ajax");
        url.searchParams.set("q", query);
        url.searchParams.set("wr", "false");
        url.searchParams.set("lang", "fr_FR");
        const response = await fetch(url, {
          headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(7000),
        });
        if (!response.ok) return { ok: false, error: "La recherche Tokyvideo est momentanément indisponible." };
        return { ok: true, results: normalizeToky(await response.json()) };
      })(),
    ];
    const [youtube, tokyvideo] = await Promise.all(jobs.map(p => p.catch(() => ({ ok: false, error: "Source momentanément indisponible." }))));
    return reply(req, 200, {
      ok: true,
      youtube: youtube.ok ? youtube.results : [],
      youtube_error: youtube.ok ? null : youtube.error,
      youtube_setup_required: !!youtube.setup_required,
      tokyvideo: tokyvideo.ok ? tokyvideo.results : [],
      tokyvideo_error: tokyvideo.ok ? null : tokyvideo.error,
      tokyvideo_api_status: "Endpoint Tokyvideo non documenté officiellement ; source expérimentale.",
    });
  } catch (error) {
    console.error("video-search:", error);
    return reply(req, 502, { ok: false, error: "La recherche vidéo a échoué ou a expiré." });
  }
});
