import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

const APP = "mon-univers-tv";
const json = (req: Request, status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return jsonResponse(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return json(req, 405, { ok: false, error: "Méthode non autorisée." });

  const authorization = await authorizeRequest(req, APP);
  if (!authorization.ok) return authorization.response;

  try {
    const body = await req.json().catch(() => ({}));
    const query = typeof body.query === "string" ? body.query.trim().slice(0, 100) : "";
    const action = body.action === "details" ? "details" : "search";
    const media = body.media === "tv" ? "tv" : "movie";
    const id = Math.max(0, Math.floor(Number(body.id) || 0));
    const key = Deno.env.get("TMDB_API_KEY");
    if (!key) return json(req, 503, { ok: false, error: "La clé TMDB n'est pas configurée dans les secrets du projet central.", setup_required: true });
    if (action === "search" && !query) return json(req, 200, { ok: true, results: [] });
    if (action === "details" && !id) return json(req, 400, { ok: false, error: "Identifiant du titre manquant." });

    const headers = { Authorization: "Bearer " + key, Accept: "application/json" };
    const signal = AbortSignal.timeout(9000);
    if (action === "search") {
      const endpoint = new URL("https://api.themoviedb.org/3/search/multi");
      endpoint.searchParams.set("query", query);
      endpoint.searchParams.set("language", "fr-FR");
      endpoint.searchParams.set("region", "FR");
      endpoint.searchParams.set("include_adult", "false");
      endpoint.searchParams.set("page", String(Math.max(1, Math.min(10, Number(body.page) || 1))));
      const upstream = await fetch(endpoint, { headers, signal });
      if (!upstream.ok) return json(req, 502, { ok: false, error: "Le catalogue TMDB est momentanément indisponible." });
      const data = await upstream.json();
      const results = (data.results || [])
        .filter((x: any) => ["movie", "tv"].includes(x.media_type) && x.adult !== true)
        .slice(0, 30)
        .map((x: any) => ({
          id: x.id,
          media_type: x.media_type,
          title: x.title || x.name || "",
          year: (x.release_date || x.first_air_date || "").slice(0, 4),
          overview: x.overview || "",
          poster: x.poster_path ? "https://image.tmdb.org/t/p/w500" + x.poster_path : "",
          backdrop: x.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + x.backdrop_path : "",
          rating: x.vote_average || null,
          language: x.original_language || "",
        }));
      return json(req, 200, { ok: true, results, page: data.page, total_pages: data.total_pages });
    }

    const root = media === "tv" ? "tv" : "movie";
    const [detailsResponse, providersResponse] = await Promise.all([
      fetch("https://api.themoviedb.org/3/" + root + "/" + id + "?language=fr-FR&append_to_response=videos", { headers, signal }),
      fetch("https://api.themoviedb.org/3/" + root + "/" + id + "/watch/providers", { headers, signal }),
    ]);
    if (!detailsResponse.ok) return json(req, 502, { ok: false, error: "La fiche du titre est indisponible." });
    const details = await detailsResponse.json();
    const providerData = providersResponse.ok ? await providersResponse.json() : {};
    const fr = providerData.results?.FR || {};
    const videos = (details.videos?.results || [])
      .filter((v: any) => v.site === "YouTube" && ["Trailer", "Teaser"].includes(v.type))
      .slice(0, 8)
      .map((v: any) => ({ name: v.name, key: v.key, type: v.type }));
    const providers = ["flatrate", "free", "ads", "rent", "buy"].flatMap(kind =>
      (fr[kind] || []).map((p: any) => ({
        id: p.provider_id,
        name: p.provider_name,
        logo: p.logo_path ? "https://image.tmdb.org/t/p/w92" + p.logo_path : "",
        type: kind,
        link: fr.link || "",
      })),
    );
    return json(req, 200, {
      ok: true, id, media_type: media, title: details.title || details.name || "",
      overview: details.overview || "", videos, providers,
      provider_link: fr.link || "", homepage: details.homepage || "",
    });
  } catch (error) {
    console.error("movie-search:", error);
    return json(req, 502, { ok: false, error: "La recherche catalogue a échoué ou a expiré." });
  }
});
