import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { error: "Origine refusée." });
  if (req.method !== "POST") return jsonResponse(req, 405, { error: "Méthode non autorisée." });

  const authorization = await authorizeRequest(req, "mon-univers-tv");
  if (!authorization.ok) return authorization.response;

  try {
    const body = await req.json().catch(() => ({}));
    const query = typeof body.query === "string" ? body.query.trim().slice(0, 120) : "";
    if (!query) return jsonResponse(req, 200, {
      youtube: [], youtube_error: null, youtube_setup_required: false,
      tokyvideo: [], tokyvideo_error: null,
    });

    const key = Deno.env.get("YOUTUBE_API_KEY");
    if (!key) return jsonResponse(req, 200, {
      youtube: [],
      youtube_error: "La clé YouTube doit être configurée dans les secrets du projet Mon Univers.",
      youtube_setup_required: true,
      tokyvideo: [],
      tokyvideo_error: "La source Tokyvideo n'est pas encore raccordée au service central.",
    });

    const endpoint = new URL("https://www.googleapis.com/youtube/v3/search");
    endpoint.searchParams.set("part", "snippet");
    endpoint.searchParams.set("type", "video");
    endpoint.searchParams.set("q", query);
    endpoint.searchParams.set("maxResults", "15");
    endpoint.searchParams.set("regionCode", "FR");
    endpoint.searchParams.set("relevanceLanguage", "fr");
    endpoint.searchParams.set("safeSearch", "moderate");
    endpoint.searchParams.set("key", key);
    const upstream = await fetch(endpoint);
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return jsonResponse(req, 200, {
      youtube: [],
      youtube_error: data.error?.message || "Recherche YouTube indisponible.",
      youtube_setup_required: false,
      tokyvideo: [],
      tokyvideo_error: "La source Tokyvideo n'est pas encore raccordée au service central.",
    });

    const youtube = (data.items || []).map((item: any) => ({
      id: item.id?.videoId,
      title: item.snippet?.title || "",
      channel: item.snippet?.channelTitle || "",
      publishedAt: item.snippet?.publishedAt || "",
      description: item.snippet?.description || "",
      thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || "",
      url: "https://www.youtube.com/watch?v=" + item.id?.videoId,
      source: "youtube",
    })).filter((item: any) => item.id);

    return jsonResponse(req, 200, {
      youtube,
      youtube_error: null,
      youtube_setup_required: false,
      tokyvideo: [],
      tokyvideo_error: "La source Tokyvideo n'est pas encore raccordée au service central.",
    });
  } catch (error) {
    console.error("video-search Mon Univers TV:", error);
    return jsonResponse(req, 500, { error: "Impossible d’effectuer les recherches vidéo." });
  }
});
