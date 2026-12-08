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
    const query = typeof body.query === "string" ? body.query.trim().slice(0, 100) : "";
    const action = body.action === "details" ? "details" : "search";
    const media = body.media === "tv" ? "tv" : "movie";
    const id = Math.max(0, Math.floor(Number(body.id) || 0));
    const key = Deno.env.get("TMDB_API_KEY");
    if (!key) return jsonResponse(req, 503, {
      error: "La clé TMDB doit être configurée dans les secrets du projet Mon Univers.",
      setup_required: true,
    });
    if (action === "search" && !query) return jsonResponse(req, 200, { results: [] });
    if (action === "details" && !id) return jsonResponse(req, 400, { error: "Identifiant du titre manquant." });

    const headers = { Authorization: "Bearer " + key, Accept: "application/json" };
    if (action === "search") {
      const endpoint = new URL("https://api.themoviedb.org/3/search/multi");
      endpoint.searchParams.set("query", query);
      endpoint.searchParams.set("language", "fr-FR");
      endpoint.searchParams.set("region", "FR");
      endpoint.searchParams.set("include_adult", "false");
      endpoint.searchParams.set("page", String(Math.max(1, Math.min(10, Number(body.page) || 1))));
      const upstream = await fetch(endpoint, { headers });
      if (!upstream.ok) return jsonResponse(req, 502, { error: "Le catalogue TMDB est momentanément indisponible." });
      const data = await upstream.json();
      const results = (data.results || [])
        .filter((item: any) => ["movie", "tv"].includes(item.media_type) && item.adult !== true)
        .slice(0, 30)
        .map((item: any) => ({
          id: item.id,
          media_type: item.media_type,
          title: item.title || item.name || "",
          year: (item.release_date || item.first_air_date || "").slice(0, 4),
          overview: item.overview || "",
          poster: item.poster_path ? "https://image.tmdb.org/t/p/w500" + item.poster_path : "",
          backdrop: item.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + item.backdrop_path : "",
          rating: item.vote_average || null,
          language: item.original_language || "",
        }));
      return jsonResponse(req, 200, { results, page: data.page, total_pages: data.total_pages });
    }

    const root = media === "tv" ? "tv" : "movie";
    const [detailsResponse, providersResponse] = await Promise.all([
      fetch("https://api.themoviedb.org/3/" + root + "/" + id + "?language=fr-FR&append_to_response=videos", { headers }),
      fetch("https://api.themoviedb.org/3/" + root + "/" + id + "/watch/providers", { headers }),
    ]);
    if (!detailsResponse.ok) return jsonResponse(req, 502, { error: "La fiche du titre est indisponible." });
    const details = await detailsResponse.json();
    const providerData = providersResponse.ok ? await providersResponse.json() : {};
    const fr = providerData.results?.FR || {};
    const videos = (details.videos?.results || [])
      .filter((video: any) => video.site === "YouTube" && ["Trailer", "Teaser"].includes(video.type))
      .slice(0, 8)
      .map((video: any) => ({ name: video.name, key: video.key, type: video.type }));
    const providers = ["flatrate", "free", "ads", "rent", "buy"].flatMap((kind) =>
      (fr[kind] || []).map((provider: any) => ({
        id: provider.provider_id,
        name: provider.provider_name,
        logo: provider.logo_path ? "https://image.tmdb.org/t/p/w92" + provider.logo_path : "",
        type: kind,
        link: fr.link || "",
      }))
    );
    return jsonResponse(req, 200, {
      id,
      media_type: media,
      title: details.title || details.name || "",
      overview: details.overview || "",
      videos,
      providers,
      provider_link: fr.link || "",
      homepage: details.homepage || "",
    });
  } catch (error) {
    console.error("movie-search Mon Univers TV:", error);
    return jsonResponse(req, 500, { error: "Impossible de traiter cette demande." });
  }
});
