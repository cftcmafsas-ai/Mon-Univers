import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin, jsonResponse } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;
const OWNER = "cftcmafsas-ai";
const ALLOWED_REPOSITORIES = new Set([
  "Mon-Univers",
  "Mon-Nuage",
  "Ma-Gestion-Web",
  "Ma-Musique",
  "Espace-Creatif",
  "Go-Pro",
  "Guerisseur-dAme",
  "Mon-Nuage-Photo-Messagerie",
  "Mon-Univers-TV",
  "Capture-d-ecran",
]);

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function text(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function fail(req: Request, status: number, error: string): Response {
  return jsonResponse(req, status, { ok: false, error });
}
function validBranch(value: string): boolean {
  return /^fifou\/[a-z0-9][a-z0-9._/-]{0,100}$/i.test(value) && !value.includes("..") && !value.includes("//");
}
function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
function decodeBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return fail(req, 403, "Origine refusée.");
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return fail(req, 403, "Origine refusée.");
  if (req.method !== "POST") return fail(req, 405, "Méthode non autorisée.");

  const auth = await authorizeRequest(req, "mon-univers");
  if (!auth.ok) return auth.response;
  const { user, serviceClient, accessLevel } = auth.context;
  if (accessLevel !== "admin") return fail(req, 403, "Accès administrateur Mon Univers requis.");

  const { data: profile, error: profileError } = await serviceClient
    .from("ai_assistant_profiles")
    .select("workspace_ai_access_granted_at,workspace_ai_access_revoked_at")
    .eq("owner_id", user.id)
    .maybeSingle();
  const grantedAt = profile?.workspace_ai_access_granted_at ? new Date(profile.workspace_ai_access_granted_at).getTime() : 0;
  const revokedAt = profile?.workspace_ai_access_revoked_at ? new Date(profile.workspace_ai_access_revoked_at).getTime() : 0;
  if (profileError || !grantedAt || revokedAt >= grantedAt) return fail(req, 403, "Accès de FIFOU non autorisé ou révoqué.");

  const token = Deno.env.get("GITHUB_TOKEN");
  if (!token) return fail(req, 503, "Connecteur GitHub non configuré : le secret serveur GITHUB_TOKEN est absent.");

  let body: JsonObject;
  try {
    const parsed: unknown = await req.json();
    if (!isObject(parsed)) throw new Error("invalid_json");
    body = parsed;
  } catch {
    return fail(req, 400, "Corps JSON invalide.");
  }

  const action = text(body.action, 80);
  const requiredPermissionColumns: Record<string, string[]> = {
    list_repositories: ["can_read"], get_tree: ["can_read"], get_file: ["can_read"], list_workflow_runs: ["can_read"],
    create_branch: ["can_create"], create_pull_request: ["can_create"],
    upsert_file: ["can_create", "can_update"],
  };
  const requiredColumns = requiredPermissionColumns[action];
  if (!requiredColumns) return fail(req, 400, "Action GitHub inconnue.");
  const { data: fifouPermission, error: fifouPermissionError } = await serviceClient
    .from("ai_app_permissions")
    .select("enabled,can_read,can_create,can_update")
    .eq("owner_id", user.id).eq("app_slug", "mon-univers").maybeSingle();
  if (fifouPermissionError || fifouPermission?.enabled !== true ||
      requiredColumns.some((column) => (fifouPermission as Record<string, unknown>)[column] !== true)) {
    return fail(req, 403, "Permission FIFOU insuffisante pour cette opération GitHub.");
  }
  const repository = text(body.repository, 120);
  if (repository && (!ALLOWED_REPOSITORIES.has(repository) || repository.includes("/") || repository.includes(".."))) {
    return fail(req, 403, "Dépôt hors périmètre autorisé.");
  }
  const api = async (path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: unknown }> => {
    const response = await fetch("https://api.github.com" + path, {
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + token,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    let data: unknown;
    try { data = await response.json(); } catch { data = {}; }
    return { ok: response.ok, status: response.status, data };
  };
  const errorResponse = (result: { status: number; data: unknown }): Response => {
    const message = isObject(result.data) && typeof result.data.message === "string" ? result.data.message : "Erreur GitHub.";
    return fail(req, result.status >= 400 && result.status < 600 ? result.status : 502, message.slice(0, 300));
  };
  const repoPath = "/repos/" + OWNER + "/" + repository;

  try {
    if (action === "list_repositories") {
      const result = await api("/users/" + OWNER + "/repos?per_page=100&sort=updated");
      if (!result.ok) return errorResponse(result);
      const items = Array.isArray(result.data) ? result.data : [];
      return jsonResponse(req, 200, { ok: true, repositories: items.filter((item) => isObject(item) && ALLOWED_REPOSITORIES.has(text(item.name))).map((item) => ({ name: item.name, full_name: item.full_name, private: item.private, default_branch: item.default_branch, html_url: item.html_url, updated_at: item.updated_at })) });
    }

    if (!repository) return fail(req, 400, "Le dépôt est obligatoire.");

    if (action === "get_tree") {
      const ref = text(body.ref || "main", 150);
      const result = await api(repoPath + "/git/trees/" + encodeURIComponent(ref) + "?recursive=1");
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) ? result.data : {};
      const tree = Array.isArray(data.tree) ? data.tree.slice(0, 500) : [];
      return jsonResponse(req, 200, { ok: true, sha: data.sha, truncated: data.truncated === true || (Array.isArray(data.tree) && data.tree.length > 500), tree });
    }

    if (action === "get_file") {
      const path = text(body.path, 500);
      const ref = text(body.ref || "main", 150);
      if (!path || path.startsWith("/") || path.split("/").includes("..")) return fail(req, 400, "Chemin de fichier invalide.");
      if (/(^|\/)(\.env(?:\..*)?|credentials?\.json|id_rsa|.*\.(?:pem|key|p12|pfx))$/i.test(path)) return fail(req, 403, "Lecture des fichiers contenant des secrets interdite.");
      const result = await api(repoPath + "/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(ref));
      if (!result.ok) return errorResponse(result);
      if (!isObject(result.data) || result.data.type !== "file" || typeof result.data.content !== "string") return fail(req, 400, "La ressource demandée n'est pas un fichier texte.");
      const decoded = decodeBase64(result.data.content);
      if (decoded.length > 500000) return fail(req, 413, "Fichier trop volumineux pour une lecture directe.");
      return jsonResponse(req, 200, { ok: true, path, sha: result.data.sha, content: decoded });
    }

    if (action === "create_branch" || action === "create_pull_request") return fail(req, 403, "La création de branches et de pull requests est désactivée : FIFOU travaille directement sur main.");

    if (action === "create_branch") {
      const base = text(body.base_branch || "main", 150);
      const branch = text(body.branch_name, 120);
      if (!validBranch(branch)) return fail(req, 400, "La branche doit commencer par fifou/.");
      const baseRef = await api(repoPath + "/git/ref/heads/" + encodeURIComponent(base));
      if (!baseRef.ok) return errorResponse(baseRef);
      if (!isObject(baseRef.data) || !isObject(baseRef.data.object) || typeof baseRef.data.object.sha !== "string") return fail(req, 502, "Référence de branche GitHub invalide.");
      const created = await api(repoPath + "/git/refs", { method: "POST", body: JSON.stringify({ ref: "refs/heads/" + branch, sha: baseRef.data.object.sha }) });
      if (!created.ok) return errorResponse(created);
      return jsonResponse(req, 201, { ok: true, branch, sha: isObject(created.data) && isObject(created.data.object) ? created.data.object.sha : null });
    }

    if (action === "upsert_file") {
      const path = text(body.path, 500);
      const branch = text(body.branch || "main", 120);
      const message = text(body.message, 180);
      const content = typeof body.content === "string" ? body.content : "";
      if (!path || path.startsWith("/") || path.split("/").includes("..")) return fail(req, 400, "Chemin de fichier invalide.");
      if (/(^|\/)(\.env(?:\..*)?|credentials?\.json|id_rsa|.*\.(?:pem|key|p12|pfx))$/i.test(path)) return fail(req, 403, "Modification des fichiers contenant des secrets interdite.");
      if (branch !== "main") return fail(req, 403, "Les modifications sont autorisées uniquement sur main.");
      if (!message || content.length > 500000) return fail(req, 400, "Message requis ou contenu trop volumineux.");
      const encodedPath = path.split("/").map(encodeURIComponent).join("/");
      const existing = await api(repoPath + "/contents/" + encodedPath + "?ref=" + encodeURIComponent(branch));
      const sha = existing.ok && isObject(existing.data) && typeof existing.data.sha === "string" ? existing.data.sha : undefined;
      if (!existing.ok && existing.status !== 404) return errorResponse(existing);
      const payload: JsonObject = { message, content: encodeBase64(content), branch };
      if (sha) payload.sha = sha;
      const updated = await api(repoPath + "/contents/" + encodedPath, { method: "PUT", body: JSON.stringify(payload) });
      if (!updated.ok) return errorResponse(updated);
      const data = isObject(updated.data) ? updated.data : {};
      const commit = isObject(data.commit) ? data.commit : {};
      const file = isObject(data.content) ? data.content : {};
      return jsonResponse(req, 200, { ok: true, path, branch, commit_sha: commit.sha ?? null, file_sha: file.sha ?? null, html_url: file.html_url ?? null });
    }

    if (action === "create_pull_request") {
      const head = text(body.head_branch, 120);
      const base = text(body.base_branch || "main", 120);
      const title = text(body.title, 180);
      const description = text(body.body, 5000);
      if (!validBranch(head) || !title) return fail(req, 400, "Branche fifou/ et titre obligatoires.");
      const result = await api(repoPath + "/pulls", { method: "POST", body: JSON.stringify({ title, body: description, head, base, draft: true }) });
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) ? result.data : {};
      return jsonResponse(req, 201, { ok: true, number: data.number ?? null, html_url: data.html_url ?? null, state: data.state ?? null, draft: data.draft ?? true });
    }

    if (action === "list_workflow_runs") {
      const branch = text(body.branch || "main", 120);
      const result = await api(repoPath + "/actions/runs?branch=" + encodeURIComponent(branch) + "&per_page=20");
      if (!result.ok) return errorResponse(result);
      const data = isObject(result.data) ? result.data : {};
      const runs = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
      return jsonResponse(req, 200, { ok: true, total_count: data.total_count ?? runs.length, workflow_runs: runs.map((run) => isObject(run) ? ({ id: run.id, name: run.name, event: run.event, status: run.status, conclusion: run.conclusion, head_branch: run.head_branch, head_sha: run.head_sha, html_url: run.html_url, created_at: run.created_at, updated_at: run.updated_at }) : null) });
    }

    return fail(req, 400, "Action GitHub inconnue.");
  } catch (error) {
    console.error("fifou-github:", error);
    return fail(req, 502, "Le service GitHub n'a pas pu terminer l'opération.");
  }
});
