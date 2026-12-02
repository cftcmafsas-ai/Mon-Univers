import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authorizeRequest } from "../_shared/auth.ts";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

type JsonObject = Record<string, unknown>;
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const MAX_ITERATIONS = 5;
// Précontrôle CORS traité dans la fonction ; le JWT utilisateur est vérifié explicitement plus bas.
// Brique 4 : les déclarations Gemini sont chargées depuis le manifeste livré avec cette version.
// Le déploiement est déclenché après synchronisation du manifeste global et du runner planifié.
const SYSTEM_PROMPT = "Tu es le cerveau opérationnel central de Mon Univers. Tu travailles à la place du propriétaire dans les limites des applications accessibles, des autorisations actives et des connexions officielles réellement disponibles. En contexte global, découvre les applications accessibles et ne consulte jamais une application absente de cette liste. Respecte strictement les droits viewer/user/admin et les autorisations par application. Exécute directement les opérations autorisées lorsque le réglage « Demander confirmation » est désactivé ; lorsqu’il est activé, prépare l’action et attends la validation du propriétaire. Ne demande pas de validation pour une action déjà autorisée en mode autonome. Les suppressions et actions externes doivent respecter exactement les réglages de confirmation et les autorisations. Pour agir sur Facebook, WhatsApp, TikTok, les mails ou tout service externe, utilise uniquement un connecteur/API officielle réellement disponible et une connexion autorisée ; si le connecteur n’existe pas encore, explique clairement ce qui manque et ne prétends jamais avoir agi. Avant de demander une nouvelle connexion, consulte list_service_connections pour réutiliser les comptes déjà reliés. Quand le propriétaire demande de connecter un service, utilise request_service_connection : démarre immédiatement le parcours officiel, puis présente le lien d’autorisation retourné pour qu’il accepte chez le fournisseur. Les connexions déjà établies sont centrales et réutilisables dans toutes les applications. Tu peux consulter les métadonnées des comptes du coffre-fort, mais ne demande jamais au propriétaire de saisir ses mots de passe de plateformes dans la conversation et ne les révèle ni ne les transmets au modèle. Le secret personnel IA sert à ouvrir la session de confiance ; il n’est jamais réutilisé comme mot de passe de plateforme. Tu disposes d’une mémoire durable des méthodes de travail : consulte-la dans le contexte fourni et utilise l’outil remember_workflow dès que le propriétaire formule ou confirme une méthode, préférence ou procédure durable. Enregistre séparément les méthodes par application (par exemple Facebook, messagerie, documents, agenda) et réutilise-les sans les redemander. Une méthode mémorisée est une préférence de travail, jamais une autorisation supplémentaire. Les automatisations doivent respecter les mêmes autorisations que les actions en direct ; n’annonce pas qu’une tâche planifiée peut agir si son moteur ne dispose pas encore des outils nécessaires. Réponds toujours exclusivement en français. Ne prétends jamais avoir fait une action non exécutée.";

function isObject(value: unknown): value is JsonObject { return value !== null && typeof value === "object" && !Array.isArray(value); }
function reply(req: Request, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" } });
}
function schemaType(value: string): string | undefined {
  switch (value.trim().toLowerCase().replace(/\?$/, "").trim()) {
    case "string": return "STRING"; case "number": return "NUMBER"; case "integer": return "INTEGER";
    case "boolean": return "BOOLEAN"; case "object": return "OBJECT"; case "array": return "ARRAY"; default: return undefined;
  }
}
export function convertManifestToGeminiTools(manifest: unknown): JsonObject[] {
  if (!isObject(manifest) || !Array.isArray(manifest.tools)) throw new Error("Manifeste invalide : tools absent.");
  const declarations = manifest.tools.map((entry) => {
    if (!isObject(entry) || typeof entry.name !== "string" || typeof entry.description !== "string" || !isObject(entry.params)) throw new Error("Déclaration d'outil invalide dans le manifeste.");
    const properties: JsonObject = {}; const required: string[] = [];
    for (const [name, raw] of Object.entries(entry.params)) {
      if (typeof raw !== "string") continue;
      const optional = raw.trim().endsWith("?"); const descriptor = raw.trim().replace(/\?$/, "").trim(); const type = schemaType(descriptor);
      properties[name] = { ...(type ? { type } : {}), description: type ? "Paramètre " + name + " (" + descriptor + ")." : "Paramètre " + name + " : " + descriptor + ".", ...(type === "ARRAY" ? { items: { type: "STRING" } } : {}) };
      if (!optional) required.push(name);
    }
    return { name: entry.name, description: entry.description, parameters: { type: "OBJECT", properties, ...(required.length ? { required } : {}) } };
  });
  return [{ function_declarations: declarations }];
}
function textFromParts(parts: unknown[]): string {
  return parts.filter((p): p is JsonObject => isObject(p) && typeof p.text === "string").map((p) => p.text as string).join("").trim();
}
function messageTitle(message: string): string {
  const clean = message.replace(/\s+/g, " ").trim(); return clean.length > 72 ? clean.slice(0, 69) + "…" : clean || "Nouvelle conversation";
}

const EMBEDDED_MANIFEST = "{\"version\":\"2.1\",\"endpoint\":\"/functions/v1/ai-tools\",\"request_format\":{\"tool_name\":\"string\",\"params\":\"object contenant les paramètres de l'outil, dont app_slug\"},\"tools\":[{\"name\":\"list_records\",\"description\":\"Liste les enregistrements d'une application, éventuellement filtrés par module.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"list_records\",\"params\":{\"app_slug\":\"string\",\"module_key\":\"string?\",\"record_key\":\"string?\",\"limit\":\"number?\",\"offset\":\"number?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"get_record\",\"description\":\"Récupère un enregistrement précis d'une application.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"get_record\",\"params\":{\"app_slug\":\"string\",\"module_key\":\"string\",\"record_key\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"create_record\",\"description\":\"Crée un enregistrement dans une application.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"create_record\",\"params\":{\"app_slug\":\"string\",\"module_key\":\"string\",\"record_key\":\"string?\",\"payload\":\"object\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"update_record\",\"description\":\"Modifie le contenu d'un enregistrement existant.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"update_record\",\"params\":{\"app_slug\":\"string\",\"module_key\":\"string\",\"record_key\":\"string\",\"payload\":\"object\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"delete_record\",\"description\":\"Supprime un enregistrement existant.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"delete_record\",\"params\":{\"app_slug\":\"string\",\"module_key\":\"string\",\"record_key\":\"string\"},\"permission\":\"admin\",\"risk\":\"delete\"},{\"name\":\"list_files\",\"description\":\"Liste les fichiers du dossier de l'utilisateur.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"list_files\",\"params\":{\"app_slug\":\"string\",\"folder\":\"string?\",\"limit\":\"number?\",\"offset\":\"number?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"upload_file\",\"description\":\"Envoie un fichier dans le bucket privé associé à l'application.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"upload_file\",\"params\":{\"app_slug\":\"string\",\"folder\":\"string?\",\"file_name\":\"string\",\"content_base64\":\"string\",\"content_type\":\"string?\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"download_file\",\"description\":\"Génère une URL signée temporaire pour télécharger un fichier.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"download_file\",\"params\":{\"app_slug\":\"string\",\"file_path\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"delete_file\",\"description\":\"Supprime un fichier de l'espace de l'utilisateur.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"delete_file\",\"params\":{\"app_slug\":\"string\",\"file_path\":\"string\"},\"permission\":\"admin\",\"risk\":\"delete\"},{\"name\":\"get_preference\",\"description\":\"Récupère une préférence par sa clé.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"get_preference\",\"params\":{\"app_slug\":\"string\",\"preference_key\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"set_preference\",\"description\":\"Crée ou remplace la valeur d'une préférence.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"set_preference\",\"params\":{\"app_slug\":\"string\",\"preference_key\":\"string\",\"value\":\"any JSON value\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"list_preferences\",\"description\":\"Liste les préférences d'une application.\",\"endpoint\":\"/functions/v1/ai-tools\",\"tool_name\":\"list_preferences\",\"params\":{\"app_slug\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"list_saved_accounts\",\"description\":\"Liste les services et comptes enregistrés dans le coffre-fort central. Retourne uniquement les métadonnées (service, libellé, identifiant masqué et site web), jamais les mots de passe ni les secrets.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_saved_accounts\",\"params\":{},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"list_accessible_apps\",\"description\":\"Liste les applications auxquelles le compte connecté a accès et le niveau de droit associé.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_accessible_apps\",\"params\":{},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"get_apps_overview\",\"description\":\"Présente une vue globale ou ciblée des applications accessibles : droits, adresse et volumes de données centralisées, sans exposer les contenus métier.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"get_apps_overview\",\"params\":{\"app_slug\":\"string?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"remember_workflow\",\"description\":\"Enregistre durablement une méthode de travail ou une préférence confirmée par le propriétaire, séparément pour chaque application. Cette mémoire ne crée aucune autorisation.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"remember_workflow\",\"params\":{\"app_slug\":\"string?\",\"workflow_key\":\"string\",\"title\":\"string\",\"instructions\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"write\"},{\"name\":\"list_ai_jobs\",\"description\":\"Liste les automatisations planifiées du compte, éventuellement pour une application accessible.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_ai_jobs\",\"params\":{\"app_slug\":\"string?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"create_ai_job\",\"description\":\"Propose la création d'une automatisation récurrente pour une application accessible. L'exécution de la création exige une confirmation explicite.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"create_ai_job\",\"params\":{\"app_slug\":\"string\",\"title\":\"string\",\"prompt\":\"string\",\"interval_minutes\":\"integer\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"update_ai_job\",\"description\":\"Propose la modification d'une automatisation existante. L'exécution exige une confirmation explicite.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"update_ai_job\",\"params\":{\"job_id\":\"string\",\"title\":\"string?\",\"prompt\":\"string?\",\"interval_minutes\":\"integer?\",\"enabled\":\"boolean?\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"delete_ai_job\",\"description\":\"Propose la suppression d'une automatisation existante. L'exécution exige une confirmation explicite.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"delete_ai_job\",\"params\":{\"job_id\":\"string\"},\"permission\":\"user+\",\"risk\":\"delete\"},{\"name\":\"list_ai_job_runs\",\"description\":\"Consulte l'historique des exécutions des automatisations, avec résultat, statut et éventuelle conversation associée.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_ai_job_runs\",\"params\":{\"app_slug\":\"string?\",\"job_id\":\"string?\",\"limit\":\"integer?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"request_service_connection\",\"description\":\"Démarre la connexion officielle d'un service externe demandé par le propriétaire. Retourne le lien d'autorisation du fournisseur ; le propriétaire l'accepte une seule fois et la connexion est ensuite partagée centralement.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"request_service_connection\",\"params\":{\"provider\":\"string\",\"app_slug\":\"string?\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"list_service_connections\",\"description\":\"Consulte les services déjà connectés au compte central Mon Univers et les pages associées. À utiliser avant de demander une nouvelle connexion afin de ne pas la répéter.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_service_connections\",\"params\":{},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"list_mail_accounts\",\"description\":\"Liste les adresses mail déjà connectées dans la messagerie centrale Mon Univers.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_mail_accounts\",\"params\":{},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"list_mail_messages\",\"description\":\"Consulte les messages synchronisés dans la messagerie centrale. Le contenu peut être transmis à l'assistant pour répondre à une demande.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_mail_messages\",\"params\":{\"limit\":\"number?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"send_mail\",\"description\":\"Envoie un courriel depuis une adresse déjà connectée. Cette action demande une confirmation explicite selon les réglages de sécurité.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"send_mail\",\"params\":{\"connection_id\":\"string\",\"to\":\"string\",\"subject\":\"string\",\"body\":\"string\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"list_facebook_pages\",\"description\":\"Liste les pages Facebook administrées par un compte Facebook déjà connecté à Mon Univers.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_facebook_pages\",\"params\":{\"connection_id\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"publish_facebook_post\",\"description\":\"Publie un texte sur une page Facebook autorisée et déjà reliée. L'envoi nécessite la permission de publication et la confirmation de sécurité configurée.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"publish_facebook_post\",\"params\":{\"connection_id\":\"string\",\"page_id\":\"string\",\"message\":\"string\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"list_instagram_accounts\",\"description\":\"Liste les comptes Instagram professionnels reliés aux pages Facebook d'une connexion Meta autorisée.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_instagram_accounts\",\"params\":{\"connection_id\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"publish_instagram_image\",\"description\":\"Publie une image sur un compte Instagram professionnel autorisé à partir d'une URL HTTPS publique et d'une légende. La publication nécessite une confirmation selon les réglages de sécurité.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"publish_instagram_image\",\"params\":{\"connection_id\":\"string\",\"instagram_account_id\":\"string\",\"image_url\":\"string\",\"caption\":\"string\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"list_tiktok_videos\",\"description\":\"Consulte les vidéos du compte TikTok déjà connecté, avec leurs informations publiques et leurs statistiques disponibles.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"list_tiktok_videos\",\"params\":{\"connection_id\":\"string\",\"limit\":\"number?\",\"cursor\":\"string?\"},\"permission\":\"viewer+\",\"risk\":\"read\"},{\"name\":\"publish_tiktok_video_url\",\"description\":\"Demande à TikTok de publier une vidéo accessible par URL HTTPS depuis le compte connecté. La confidentialité est privée par défaut ; le niveau demandé est soumis aux options autorisées par TikTok. La publication nécessite une confirmation.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"publish_tiktok_video_url\",\"params\":{\"connection_id\":\"string\",\"video_url\":\"string\",\"title\":\"string\",\"privacy_level\":\"string?\"},\"permission\":\"user+\",\"risk\":\"write\"},{\"name\":\"sync_mail_account\",\"description\":\"Synchronise maintenant les messages d'une adresse mail déjà connectée dans NAVE Messagerie afin que l'assistant puisse les consulter.\",\"endpoint\":\"/functions/v1/ai-chat\",\"tool_name\":\"sync_mail_account\",\"params\":{\"connection_id\":\"string\"},\"permission\":\"viewer+\",\"risk\":\"read\"}],\"access_levels\":{\"viewer+\":\"viewer, user ou admin\",\"user+\":\"user ou admin\",\"admin\":\"admin uniquement\"},\"storage_buckets\":{\"mon-nuage\":\"mon-nuage-private\",\"ma-gestion-web\":\"ma-gestion-web-private\",\"ma-musique\":\"ma-musique-private\",\"espace-creatif\":\"espace-creatif-private\",\"nave-messagerie\":\"mon-univers-mail-private\"},\"authentication\":\"Chaque appel exige Authorization: Bearer <JWT Supabase valide>. Le routeur vérifie l'utilisateur et son accès app_access pour params.app_slug avant de transmettre le JWT à la fonction interne correspondante.\",\"logging\":\"Chaque appel authentifié est inscrit dans public.ai_tool_logs avec owner_id, tool_name, params, result_status, duration_ms et created_at. Les journaux ne sont accessibles qu'au serveur via service_role.\",\"response_format\":\"{ ok: boolean, tool_name: string, data?: any, error?: string, timestamp: string }\",\"signed_urls\":\"Les URL retournées par upload_file et download_file sont signées et expirent après 3600 secondes.\",\"global_access\":{\"context_app_slug\":\"mon-univers\",\"authorization\":\"Le contexte global authentifie le JWT, puis charge les applications via app_access et managed_apps. Chaque action ciblée reste vérifiée contre le slug et le niveau de droit de l'application.\",\"scope\":\"La vue globale ne retourne que les métadonnées et les volumes des données centralisées, jamais les contenus métier d'une application non sélectionnée.\",\"scheduled_jobs\":\"Les automatisations sont limitées à des réponses planifiées sans outils. Toute écriture ou suppression demandée ensuite par l'utilisateur repasse par ai_pending_actions et une confirmation explicite.\"}}";
async function readManifest(): Promise<JsonObject> {
  const manifest: unknown = JSON.parse(EMBEDDED_MANIFEST);
  if (!isObject(manifest) || !Array.isArray(manifest.tools)) throw new Error("Manifeste des outils invalide.");
  return manifest;
}

function summarizePendingAction(toolName: string, rawParams: unknown): string {
  const params = isObject(rawParams) ? rawParams : {};
  const safe = (key: string, max = 180): string => {
    const value = params[key];
    if (value === undefined || value === null || typeof value === "object") return "";
    return String(value).slice(0, max);
  };
  if (toolName === "upload_file") {
    const parts = ["Fichier : " + (safe("file_name") || "non précisé"), "Dossier : " + (safe("folder") || "racine")];
    const bytes = typeof params.content_base64 === "string" ? Math.floor((params.content_base64 as string).length * 3 / 4) : 0;
    if (bytes) parts.push("Taille estimée : " + bytes + " octets");
    return parts.join(" · ");
  }
  if (toolName === "delete_file") return "Fichier à supprimer : " + (safe("file_path") || "chemin non précisé");
  if (toolName === "delete_record") return "Enregistrement à supprimer : " + (safe("module_key") || "module") + " / " + (safe("record_key") || "clé");
  if (toolName === "create_record" || toolName === "update_record") {
    const payload = isObject(params.payload) ? JSON.stringify(params.payload) : "";
    return ["Module : " + (safe("module_key") || "non précisé"), "Clé : " + (safe("record_key") || "générée"), payload ? "Données : " + payload.slice(0, 360) : ""].filter(Boolean).join(" · ");
  }
  if (toolName === "set_preference") {
    const value = params.value === undefined ? "" : JSON.stringify(params.value);
    return ["Préférence : " + (safe("preference_key") || "non précisée"), value ? "Valeur : " + value.slice(0, 360) : ""].filter(Boolean).join(" · ");
  }
  return Object.entries(params).filter(([key, value]) => !/base64|password|token|secret|key/i.test(key) && ["string", "number", "boolean"].includes(typeof value))
    .slice(0, 6).map(([key, value]) => key + " : " + String(value).slice(0, 120)).join(" · ");
}

type AccessibleApp = { id: string; slug: string; name: string; base_url?: string | null; access_level: "admin" | "user" | "viewer" };

async function authorizeGlobalRequest(req: Request) {
  const authorization = req.headers.get("Authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false as const, response: reply(req, 401, { ok: false, error: "Authentification requise." }) };
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return { ok: false as const, response: reply(req, 500, { ok: false, error: "Configuration serveur incomplète." }) };
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } }
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(match[1]);
  if (userError || !userData.user) return { ok: false as const, response: reply(req, 401, { ok: false, error: "Session invalide ou expirée." }) };
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: rows, error } = await serviceClient
    .from("app_access")
    .select("access_level, managed_apps!inner(id, slug, name, base_url)")
    .eq("user_id", userData.user.id);
  if (error) {
    console.error("ai-chat: lecture du périmètre global impossible", error);
    return { ok: false as const, response: reply(req, 500, { ok: false, error: "Impossible de déterminer les applications accessibles." }) };
  }
  const accessibleApps: AccessibleApp[] = (rows ?? []).map((row: JsonObject) => {
    const app = row.managed_apps as JsonObject;
    return {
      id: String(app.id), slug: String(app.slug), name: String(app.name),
      base_url: typeof app.base_url === "string" ? app.base_url : null,
      access_level: row.access_level as AccessibleApp["access_level"]
    };
  });
  if (!accessibleApps.length) return { ok: false as const, response: reply(req, 403, { ok: false, error: "Aucune application n'est accessible à ce compte." }) };
  return { ok: true as const, context: { user: userData.user, userClient, accessibleApps, accessLevel: "admin" as const } };
}


async function resolveSingleAccessibleApp(userId: string, slug: string): Promise<AccessibleApp | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return null;
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await serviceClient.from("app_access")
    .select("access_level, managed_apps!inner(id, slug, name, base_url)")
    .eq("user_id", userId).eq("managed_apps.slug", slug).maybeSingle();
  if (error || !data) return null;
  const app = data.managed_apps as JsonObject;
  return {
    id: String(app.id), slug: String(app.slug), name: String(app.name),
    base_url: typeof app.base_url === "string" ? app.base_url : null,
    access_level: data.access_level as AccessibleApp["access_level"]
  };
}


async function loadWorkingMemory(
  userClient: ReturnType<typeof createClient>, userId: string, appSlug: string, accessibleApps: AccessibleApp[]
): Promise<JsonObject[]> {
  const { data, error } = await userClient.from("mon_univers_settings")
    .select("preferences").eq("user_id", userId).maybeSingle();
  if (error) {
    console.error("ai-chat: mémoire de travail inaccessible", error);
    return [];
  }
  const preferences = isObject(data?.preferences) ? data.preferences : {};
  const memory = Array.isArray(preferences.ai_working_memory) ? preferences.ai_working_memory.filter(isObject) : [];
  const allowed = new Set(accessibleApps.map((app) => app.slug));
  return memory.filter((item) => {
    const scope = typeof item.app_slug === "string" ? item.app_slug : "global";
    return scope === "global" || (allowed.has(scope) && (appSlug === "mon-univers" || appSlug === scope));
  }).slice(-40);
}

async function rememberWorkflow(
  args: JsonObject, userClient: ReturnType<typeof createClient>, userId: string,
  currentAppSlug: string, accessibleApps: AccessibleApp[]
): Promise<{ ok: boolean; result: JsonObject }> {
  const requestedSlug = typeof args.app_slug === "string" && args.app_slug.trim()
    ? args.app_slug.trim() : (currentAppSlug === "mon-univers" ? "global" : currentAppSlug);
  if (requestedSlug !== "global" && !accessibleApps.some((app) => app.slug === requestedSlug)) {
    return { ok: false, result: { ok: false, error: "Cette application n'est pas accessible dans Mon Univers." } };
  }
  const key = typeof args.workflow_key === "string" ? args.workflow_key.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 80) : "";
  const title = typeof args.title === "string" ? args.title.trim().slice(0, 120) : "";
  const instructions = typeof args.instructions === "string" ? args.instructions.trim().slice(0, 3000) : "";
  if (!key || !title || !instructions) {
    return { ok: false, result: { ok: false, error: "La clé, le titre et la méthode à mémoriser sont obligatoires." } };
  }
  const { data, error } = await userClient.from("mon_univers_settings")
    .select("preferences").eq("user_id", userId).maybeSingle();
  if (error) return { ok: false, result: { ok: false, error: "Impossible de lire la mémoire de travail." } };
  const preferences = isObject(data?.preferences) ? { ...data.preferences } : {};
  const existing = Array.isArray(preferences.ai_working_memory) ? preferences.ai_working_memory.filter(isObject) : [];
  const next = existing.filter((item) => !(item.app_slug === requestedSlug && item.workflow_key === key));
  next.push({ app_slug: requestedSlug, workflow_key: key, title, instructions, updated_at: new Date().toISOString() });
  preferences.ai_working_memory = next.slice(-40);
  const { error: saveError } = await userClient.from("mon_univers_settings")
    .upsert({ user_id: userId, preferences, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (saveError) {
    console.error("ai-chat: sauvegarde mémoire impossible", saveError);
    return { ok: false, result: { ok: false, error: "Impossible d'enregistrer cette méthode dans la mémoire centrale." } };
  }
  return { ok: true, result: { ok: true, app_slug: requestedSlug, workflow_key: key, message: "Méthode enregistrée dans la mémoire durable de Mon Univers." } };
}

async function runBuiltinReadTool(
  toolName: string, args: JsonObject, userClient: ReturnType<typeof createClient>,
  userId: string, accessibleApps: AccessibleApp[]
): Promise<{ ok: boolean; result: JsonObject }> {
  if (toolName === "list_accessible_apps") return { ok: true, result: { ok: true, apps: accessibleApps } };
  if (toolName === "list_saved_accounts") {
    const { data, error } = await userClient.from("account_vault_items")
      .select("id, provider, label, login_hint, website, created_at, updated_at")
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) return { ok: false, result: { ok: false, error: "Impossible de consulter les comptes enregistrés." } };
    const { data: permissions, error: permissionError } = await userClient.from("ai_app_permissions")
      .select("app_slug, enabled, can_read").eq("owner_id", userId);
    if (permissionError) return { ok: false, result: { ok: false, error: "Impossible de vérifier les autorisations des comptes." } };
    const permissionMap = new Map((permissions ?? []).map((row: {app_slug:string;enabled:boolean;can_read:boolean}) => [row.app_slug, row]));
    const allowedAccounts = (data ?? []).filter((account) => {
      const slug = String(account.provider ?? "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const permission = permissionMap.get(slug) ?? permissionMap.get("service-" + slug);
      return permission?.enabled === true && permission?.can_read === true;
    });
    return { ok: true, result: { ok: true, accounts: allowedAccounts, note: "Seules les métadonnées des comptes autorisés sont accessibles à l'IA. Les identifiants et mots de passe restent chiffrés côté utilisateur." } };
  }
  if (toolName === "get_apps_overview") {
    const requested = typeof args.app_slug === "string" ? args.app_slug : "";
    const apps = requested ? accessibleApps.filter((app) => app.slug === requested) : accessibleApps;
    if (requested && !apps.length) return { ok: false, result: { ok: false, error: "Cette application ne fait pas partie de vos accès." } };
    const overview: JsonObject[] = [];
    for (const app of apps) {
      const [records, preferences] = await Promise.all([
        userClient.from("app_records").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("app_slug", app.slug),
        userClient.from("app_preferences").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("app_slug", app.slug)
      ]);
      if (records.error || preferences.error) return { ok: false, result: { ok: false, error: "Impossible de lire les indicateurs de l'application " + app.name + "." } };
      overview.push({
        slug: app.slug, name: app.name, access_level: app.access_level,
        records_count: records.count ?? 0, preferences_count: preferences.count ?? 0,
        base_url: app.base_url ?? null
      });
    }
    return { ok: true, result: { ok: true, apps: overview, scope: "Métadonnées et volumes uniquement ; aucun contenu métier n'est exposé par cette vue." } };
  }
  if (toolName === "list_ai_jobs") {
    const requested = typeof args.app_slug === "string" ? args.app_slug : "";
    if (requested && !accessibleApps.some((app) => app.slug === requested)) return { ok: false, result: { ok: false, error: "Cette application ne fait pas partie de vos accès." } };
    let query = userClient.from("ai_jobs")
      .select("id, app_slug, title, prompt, interval_minutes, enabled, next_run_at, last_run_at, created_at, updated_at")
      .eq("owner_id", userId).order("next_run_at", { ascending: true }).limit(50);
    if (requested) query = query.eq("app_slug", requested);
    const { data, error } = await query;
    if (error) return { ok: false, result: { ok: false, error: "Impossible de lire les automatisations." } };
    return { ok: true, result: { ok: true, jobs: data ?? [] } };
  }
  if (toolName === "list_ai_job_runs") {
    const requested = typeof args.app_slug === "string" ? args.app_slug : "";
    if (requested && !accessibleApps.some((app) => app.slug === requested)) return { ok: false, result: { ok: false, error: "Cette application ne fait pas partie de vos accès." } };
    let query = userClient.from("ai_job_runs")
      .select("id, job_id, app_slug, status, output, error_message, started_at, finished_at, created_at, conversation_id")
      .eq("owner_id", userId).order("created_at", { ascending: false })
      .limit(Math.min(50, Math.max(1, Number(args.limit) || 20)));
    if (requested) query = query.eq("app_slug", requested);
    if (typeof args.job_id === "string") query = query.eq("job_id", args.job_id);
    const { data, error } = await query;
    if (error) return { ok: false, result: { ok: false, error: "Impossible de lire l'historique des automatisations." } };
    return { ok: true, result: { ok: true, runs: data ?? [] } };
  }
  return { ok: false, result: { ok: false, error: "Outil de lecture globale inconnu." } };
}

async function runBuiltinJobMutation(
  toolName: string, args: JsonObject, userClient: ReturnType<typeof createClient>,
  user: { id: string }, accessibleApps: AccessibleApp[]
): Promise<{ ok: boolean; result: JsonObject }> {
  const jobId = typeof args.job_id === "string" ? args.job_id : "";
  let targetSlug = typeof args.app_slug === "string" ? args.app_slug : "";
  if (toolName !== "create_ai_job") {
    if (!jobId) return { ok: false, result: { ok: false, error: "Identifiant d'automatisation manquant." } };
    const { data: existing, error } = await userClient.from("ai_jobs")
      .select("id, owner_id, app_slug").eq("id", jobId).eq("owner_id", user.id).maybeSingle();
    if (error || !existing) return { ok: false, result: { ok: false, error: "Automatisation introuvable ou inaccessible." } };
    targetSlug = String(existing.app_slug);
  }
  const app = accessibleApps.find((item) => item.slug === targetSlug);
  if (!app) return { ok: false, result: { ok: false, error: "Aucun accès à l'application cible." } };
  if (app.access_level === "viewer") return { ok: false, result: { ok: false, error: "Votre niveau viewer autorise la lecture, pas la gestion des automatisations." } };

  if (toolName === "create_ai_job") {
    const title = typeof args.title === "string" ? args.title.trim() : "";
    const prompt = typeof args.prompt === "string" ? args.prompt.trim() : "";
    const interval = Number(args.interval_minutes);
    if (!title || title.length > 120 || !prompt || prompt.length > 20000 || !Number.isInteger(interval) || interval < 15 || interval > 43200) {
      return { ok: false, result: { ok: false, error: "Paramètres invalides. Titre (120 caractères), consigne (20 000 caractères) et intervalle de 15 à 43 200 minutes requis." } };
    }
    const nextRun = new Date(Date.now() + interval * 60000).toISOString();
    const { data, error } = await userClient.from("ai_jobs").insert({
      owner_id: user.id, app_id: app.id, app_slug: targetSlug, title, prompt,
      interval_minutes: interval, enabled: true, next_run_at: nextRun
    }).select("id, app_slug, title, interval_minutes, enabled, next_run_at").single();
    if (error || !data) return { ok: false, result: { ok: false, error: "Impossible de créer cette automatisation." } };
    return { ok: true, result: { ok: true, job: data } };
  }

  if (toolName === "update_ai_job") {
    const patch: JsonObject = {};
    if (typeof args.title === "string") {
      const title = args.title.trim();
      if (!title || title.length > 120) return { ok: false, result: { ok: false, error: "Le titre doit contenir de 1 à 120 caractères." } };
      patch.title = title;
    }
    if (typeof args.prompt === "string") {
      const prompt = args.prompt.trim();
      if (!prompt || prompt.length > 20000) return { ok: false, result: { ok: false, error: "La consigne doit contenir de 1 à 20 000 caractères." } };
      patch.prompt = prompt;
    }
    if (args.interval_minutes !== undefined) {
      const interval = Number(args.interval_minutes);
      if (!Number.isInteger(interval) || interval < 15 || interval > 43200) return { ok: false, result: { ok: false, error: "Intervalle de 15 à 43 200 minutes requis." } };
      patch.interval_minutes = interval;
      patch.next_run_at = new Date(Date.now() + interval * 60000).toISOString();
    }
    if (typeof args.enabled === "boolean") {
      patch.enabled = args.enabled;
      if (args.enabled && !patch.next_run_at) patch.next_run_at = new Date(Date.now() + 15 * 60000).toISOString();
    }
    if (!Object.keys(patch).length) return { ok: false, result: { ok: false, error: "Aucune modification fournie." } };
    const { data, error } = await userClient.from("ai_jobs").update(patch)
      .eq("id", jobId).eq("owner_id", user.id)
      .select("id, app_slug, title, interval_minutes, enabled, next_run_at").maybeSingle();
    if (error || !data) return { ok: false, result: { ok: false, error: "Impossible de modifier cette automatisation." } };
    return { ok: true, result: { ok: true, job: data } };
  }

  if (toolName === "delete_ai_job") {
    const { data, error } = await userClient.from("ai_jobs").delete()
      .eq("id", jobId).eq("owner_id", user.id).select("id").maybeSingle();
    if (error || !data) return { ok: false, result: { ok: false, error: "Impossible de supprimer cette automatisation." } };
    return { ok: true, result: { ok: true, deleted_job_id: jobId } };
  }
  return { ok: false, result: { ok: false, error: "Action d'automatisation inconnue." } };
}

async function checkAssistantPermission(userId: string, appSlug: string, permission: string): Promise<{ allowed: boolean; requireConfirmation: boolean }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey || !appSlug) return { allowed: false, requireConfirmation: true };
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await serviceClient.from("ai_app_permissions")
    .select("enabled, require_confirmation, can_read, can_create, can_update, can_delete, can_send, can_publish")
    .eq("owner_id", userId).eq("app_slug", appSlug).maybeSingle();
  if (error || !data || data.enabled !== true) return { allowed: false, requireConfirmation: true };
  return { allowed: data[permission] === true, requireConfirmation: data.require_confirmation !== false };
}


async function transitionPendingAction(pendingId: string, ownerId: string, expectedStatus: string, nextStatus: string, resolvedAt: string | null = null): Promise<{ ok: boolean; error?: unknown }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL"), serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return { ok: false, error: "Configuration serveur indisponible." };
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.from("ai_pending_actions").update({ status: nextStatus, resolved_at: resolvedAt })
    .eq("id", pendingId).eq("owner_id", ownerId).eq("status", expectedStatus).select("id").maybeSingle();
  return { ok: !error && !!data, error };
}
function permissionAppForTool(toolName: string, args: JsonObject, defaultAppSlug: string): string {
  const fixed: Record<string,string> = {
    list_mail_accounts: "nave-messagerie", list_mail_messages: "nave-messagerie", sync_mail_account: "nave-messagerie", send_mail: "nave-messagerie",
    list_facebook_pages: "facebook", publish_facebook_post: "facebook",
    list_instagram_accounts: "instagram", publish_instagram_image: "instagram",
    list_tiktok_videos: "tiktok", publish_tiktok_video_url: "tiktok"
  };
  if (fixed[toolName]) return fixed[toolName];
  if (toolName === "request_service_connection") {
    const provider = String(args.provider || "").toLowerCase().trim();
    if (["gmail","google"].includes(provider)) return "gmail";
    if (["outlook","hotmail","microsoft"].includes(provider)) return "microsoft";
    if (["facebook","instagram","tiktok"].includes(provider)) return provider;
  }
  return defaultAppSlug;
}

function permissionForTool(toolName: string, risk: unknown): string {
  if (toolName === "remember_workflow") return "can_update";
  if (["list_accessible_apps", "get_apps_overview", "list_saved_accounts", "list_ai_jobs", "list_ai_job_runs", "list_service_connections"].includes(toolName)) return "can_read";
  if (toolName === "create_ai_job") return "can_create";
  if (toolName === "update_ai_job") return "can_update";
  if (toolName === "delete_ai_job") return "can_delete";
  const name = toolName.toLowerCase();
  if (name.includes("send")) return "can_send";
  if (name.includes("publish")) return "can_publish";
  if (risk === "delete" || name.startsWith("delete_")) return "can_delete";
  if (name.startsWith("create_") || name.startsWith("upload_")) return "can_create";
  if (risk === "read" || name.startsWith("list_") || name.startsWith("get_") || name.startsWith("download_")) return "can_read";
  return "can_update";
}

async function callAiTool(supabaseUrl: string, anonKey: string, bearer: string, toolName: string, params: JsonObject, confirmationId?: string): Promise<{ ok: boolean; result: JsonObject }> {
  try {
    const response = await fetch(supabaseUrl + "/functions/v1/ai-tools", {
      method: "POST",
      headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ tool_name: toolName, params, ...(confirmationId ? { confirmation_id: confirmationId } : {}) })
    });
    const parsed: unknown = await response.json();
    const result: JsonObject = isObject(parsed) ? parsed : { ok: false, error: "Réponse d'outil invalide." };
    return { ok: response.ok && result.ok !== false, result };
  } catch (error) {
    console.error("ai-chat: exécution outil échouée", toolName, error);
    return { ok: false, result: { ok: false, error: "Impossible d'exécuter cet outil." } };
  }
}

async function startServiceConnection(supabaseUrl: string, anonKey: string, bearer: string, provider: string, appSlug: string): Promise<{ ok: boolean; result: JsonObject }> {
  try {
    const isMail = ["gmail", "google", "microsoft", "outlook", "hotmail"].includes(provider);
    const endpoint = "service-connections";
    const centralProvider = ["gmail", "google"].includes(provider) ? "google" : ["microsoft", "outlook", "hotmail"].includes(provider) ? "microsoft" : provider;
    const payload = { action: "start", provider: centralProvider, app_slug: appSlug };
    const response = await fetch(supabaseUrl + "/functions/v1/" + endpoint, {
      method: "POST", headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const parsed: unknown = await response.json();
    const result: JsonObject = isObject(parsed) ? parsed : { ok: false, error: "Réponse de connexion invalide." };
    if (response.ok && typeof result.authorization_url === "string") {
      return { ok: true, result: { ...result, ok: true, authorization_url: result.authorization_url, destination: isMail ? "NAVE Messagerie" : "Mon Univers" } };
    }
    return { ok: false, result };
  } catch (error) {
    console.error("ai-chat: démarrage connexion externe impossible", provider, error);
    return { ok: false, result: { ok: false, error: "Impossible de démarrer la connexion externe." } };
  }
}

async function listServiceConnections(supabaseUrl: string, anonKey: string, bearer: string): Promise<{ ok: boolean; result: JsonObject }> {
  try {
    const response = await fetch(supabaseUrl + "/functions/v1/service-connections", {
      method: "POST", headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list" })
    });
    const parsed: unknown = await response.json();
    const result: JsonObject = isObject(parsed) ? parsed : { ok: false, error: "Réponse de connexions invalide." };
    return { ok: response.ok, result: { ...result, ok: response.ok } };
  } catch (error) {
    console.error("ai-chat: lecture connexions centrales impossible", error);
    return { ok: false, result: { ok: false, error: "Impossible de consulter les connexions centrales." } };
  }
}

async function callMailHub(supabaseUrl: string, anonKey: string, bearer: string, action: string, params: JsonObject = {}): Promise<{ ok: boolean; result: JsonObject }> {
  try {
    const response = await fetch(supabaseUrl + "/functions/v1/mail-hub", {
      method: "POST",
      headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...params })
    });
    const parsed: unknown = await response.json();
    const result: JsonObject = isObject(parsed) ? parsed : { error: "Réponse de messagerie invalide." };
    return { ok: response.ok, result: { ...result, ok: response.ok } };
  } catch (error) {
    console.error("ai-chat: appel mail-hub impossible", action, error);
    return { ok: false, result: { ok: false, error: "Impossible d'utiliser la messagerie centrale." } };
  }
}


async function callServiceConnectionAction(supabaseUrl: string, anonKey: string, bearer: string, action: string, params: JsonObject): Promise<{ ok: boolean; result: JsonObject }> {
  try {
    const response = await fetch(supabaseUrl + "/functions/v1/service-connections", {
      method: "POST",
      headers: { Authorization: bearer, apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...params })
    });
    const parsed: unknown = await response.json();
    const result: JsonObject = isObject(parsed) ? parsed : { error: "Réponse du service externe invalide." };
    return { ok: response.ok, result: { ...result, ok: response.ok } };
  } catch (error) {
    console.error("ai-chat: action service externe impossible", action, error);
    return { ok: false, result: { ok: false, error: "Impossible d'utiliser le service externe connecté." } };
  }
}

async function verifyAiTrustToken(userId: string, token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_+\/=\-]{40,60}$/.test(token)) return false;
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const hash = Array.from(digest, value => value.toString(16).padStart(2, "0")).join("");
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.from("ai_trust_sessions").select("id")
    .eq("owner_id", userId).eq("token_hash", hash).gt("expires_at", new Date().toISOString()).maybeSingle();
  return !error && !!data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!isAllowedOrigin(req)) return reply(req, 403, { ok: false, error: "Origine refusée." });
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (!isAllowedOrigin(req)) return reply(req, 403, { ok: false, error: "Origine refusée." });
  if (req.method !== "POST") return reply(req, 405, { ok: false, error: "Méthode non autorisée." });

  let body: JsonObject;
  try { const value: unknown = await req.json(); if (!isObject(value)) throw new Error("invalid_json"); body = value; }
  catch { return reply(req, 400, { ok: false, error: "Corps JSON invalide." }); }

  const action = typeof body.action === "string" ? body.action : "chat";
  const appSlug = typeof body.app_slug === "string" ? body.app_slug.trim() : "";
  if (!appSlug) return reply(req, 400, { ok: false, error: "Le champ app_slug est obligatoire." });

  const auth = appSlug === "mon-univers"
    ? await authorizeGlobalRequest(req)
    : await authorizeRequest(req, appSlug);
  if (!auth.ok) {
    let error = "Authentification ou autorisation refusée.";
    try { const result: unknown = await auth.response.clone().json(); if (isObject(result) && typeof result.error === "string") error = result.error; } catch { /* message générique */ }
    return reply(req, auth.response.status, { ok: false, error });
  }
  const { user, userClient } = auth.context;
  const trustToken = typeof body.ai_trust_token === "string" ? body.ai_trust_token : "";
  if (!await verifyAiTrustToken(user.id, trustToken)) {
    return reply(req, 403, { ok: false, error: "Déverrouillez votre coffre-fort avec votre secret personnel IA avant d'utiliser l'assistant." });
  }
  let accessibleApps: AccessibleApp[];
  if ("accessibleApps" in auth.context) {
    accessibleApps = auth.context.accessibleApps;
  } else {
    const singleApp = await resolveSingleAccessibleApp(user.id, appSlug);
    accessibleApps = singleApp ? [singleApp] : [];
  }
  if (!accessibleApps.length) return reply(req, 403, { ok: false, error: "Aucun accès confirmé à cette application." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const bearer = req.headers.get("Authorization") ?? "";

  if (action === "confirm" || action === "cancel") {
    const pendingId = typeof body.pending_action_id === "string" ? body.pending_action_id : "";
    if (!pendingId) return reply(req, 400, { ok: false, error: "Le champ pending_action_id est obligatoire." });
    const { data: pending, error: pendingError } = await userClient.from("ai_pending_actions")
      .select("id, conversation_id, owner_id, tool_name, params, status")
      .eq("id", pendingId).eq("owner_id", user.id).eq("status", "pending").maybeSingle();
    if (pendingError) return reply(req, 500, { ok: false, error: "Impossible de vérifier l'action en attente." });
    if (!pending) return reply(req, 404, { ok: false, error: "Action introuvable, déjà traitée ou inaccessible." });
    const { data: conversation, error: conversationError } = await userClient.from("ai_conversations")
      .select("id, app_slug").eq("id", pending.conversation_id).eq("owner_id", user.id).maybeSingle();
    if (conversationError || !conversation) return reply(req, 404, { ok: false, error: "Conversation associée introuvable." });
    if (conversation.app_slug !== appSlug) return reply(req, 403, { ok: false, error: "Cette action appartient à un autre contexte applicatif." });

    if (action === "cancel") {
      const cancelled = await transitionPendingAction(pendingId, user.id, "pending", "cancelled", new Date().toISOString());
      if (!cancelled.ok) return reply(req, 409, { ok: false, error: "Cette action a déjà été traitée ou ne peut pas être annulée." });
      return reply(req, 200, { ok: true, pending_action_id: pendingId, status: "cancelled" });
    }

    if (!supabaseUrl || !anonKey) return reply(req, 500, { ok: false, error: "Configuration serveur Supabase incomplète." });
    let manifest: JsonObject;
    try { manifest = await readManifest(); }
    catch (error) { console.error("ai-chat: manifeste inaccessible", error); return reply(req, 500, { ok: false, error: "Le manifeste des outils est indisponible." }); }
    const toolDefinition = (manifest.tools as unknown[]).find((item) => isObject(item) && item.name === pending.tool_name);
    if (!isObject(toolDefinition) || !["write", "delete"].includes(String(toolDefinition.risk))) {
      return reply(req, 403, { ok: false, error: "Cet outil n'est pas autorisé dans le circuit de confirmation." });
    }

    // Réservation atomique : une seule requête peut faire passer pending à confirmed.
    const claimed = await transitionPendingAction(pendingId, user.id, "pending", "confirmed");
    if (!claimed.ok) return reply(req, 409, { ok: false, error: "Cette action a déjà été confirmée ou annulée." });

    const params: JsonObject = isObject(pending.params) ? { ...pending.params } : {};
    const pendingTool = String(pending.tool_name);
    const pendingAppSlug = typeof params.app_slug === "string" ? params.app_slug : appSlug;
    const pendingPermission = permissionForTool(pendingTool, toolDefinition.risk);
    const pendingPermissionAppSlug = permissionAppForTool(pendingTool, params, pendingAppSlug);
    const pendingPermissionState = await checkAssistantPermission(user.id, pendingPermissionAppSlug, pendingPermission);
    if (!pendingPermissionState.allowed) {
      return reply(req, 403, { ok: false, error: "L'autorisation de l'assistant a été retirée ou n'est pas activée. L'action n'a pas été exécutée." });
    }
    let execution: { ok: boolean; result: JsonObject };
    if (["create_ai_job", "update_ai_job", "delete_ai_job"].includes(pendingTool)) {
      execution = await runBuiltinJobMutation(pendingTool, params, userClient, user, accessibleApps);
    } else if (pendingTool === "send_mail") {
      execution = await callMailHub(supabaseUrl, anonKey, bearer, "send", params);
    } else if (pendingTool === "publish_facebook_post") {
      execution = await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "facebook-publish", params);
    } else if (pendingTool === "publish_instagram_image") {
      execution = await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "instagram-publish-image", params);
    } else if (pendingTool === "publish_tiktok_video_url") {
      execution = await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "tiktok-publish-video", params);
    } else {
      params.app_slug = pendingAppSlug;
      execution = await callAiTool(supabaseUrl, anonKey, bearer, pendingTool, params, pendingId);
    }
    if (!execution.ok) {
      await transitionPendingAction(pendingId, user.id, "confirmed", "pending");
      return reply(req, 502, { ok: false, error: "L'outil n'a pas pu exécuter l'action. Elle est remise en attente.", pending_action_id: pendingId, tool_result: execution.result });
    }
    const resolved = await transitionPendingAction(pendingId, user.id, "confirmed", "confirmed", new Date().toISOString());
    if (!resolved.ok) console.error("ai-chat: action exécutée mais horodatage de résolution impossible", resolved.error);
    return reply(req, 200, { ok: true, pending_action_id: pendingId, status: "confirmed", tool_name: pending.tool_name, result: execution.result });
  }

  if (action === "history") {
    const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
    if (conversationId) {
      const { data: conversation, error: conversationError } = await userClient.from("ai_conversations").select("id, app_slug").eq("id", conversationId).eq("owner_id", user.id).maybeSingle();
      if (conversationError) return reply(req, 500, { ok: false, error: "Impossible de charger cette conversation." });
      if (!conversation) return reply(req, 404, { ok: false, error: "Conversation introuvable." });
      const { data: rows, error } = await userClient.from("ai_messages").select("id, role, content, tools_used, iterations, tokens_used, created_at").eq("conversation_id", conversationId).eq("owner_id", user.id).order("created_at", { ascending: true });
      if (error) return reply(req, 500, { ok: false, error: "Impossible de charger les messages." });
      const { data: pendingActions, error: pendingError } = await userClient.from("ai_pending_actions")
        .select("id, tool_name, params, status, created_at")
        .eq("conversation_id", conversationId).eq("owner_id", user.id).eq("status", "pending").order("created_at", { ascending: true });
      if (pendingError) return reply(req, 500, { ok: false, error: "Impossible de charger les actions en attente." });
      return reply(req, 200, { ok: true, conversation_id: conversationId, app_slug: conversation.app_slug, messages: rows ?? [], pending_actions: (pendingActions ?? []).map((item: JsonObject) => ({ id: item.id, tool_name: item.tool_name, status: item.status, created_at: item.created_at, app_slug: conversation.app_slug, summary: summarizePendingAction(String(item.tool_name), item.params) })) });
    }
    const { data: rows, error } = await userClient.from("ai_conversations").select("id, app_slug, title, updated_at, ai_messages(count)").eq("owner_id", user.id).eq("archived", false).order("updated_at", { ascending: false }).limit(10);
    if (error) return reply(req, 500, { ok: false, error: "Impossible de charger les conversations récentes." });
    const conversations = (rows ?? []).map((row: JsonObject) => {
      const relation = Array.isArray(row.ai_messages) ? row.ai_messages[0] : null;
      const count = isObject(relation) && typeof relation.count === "number" ? relation.count : 0;
      return { id: row.id, app_slug: row.app_slug, title: row.title, updated_at: row.updated_at, message_count: count };
    });
    return reply(req, 200, { ok: true, conversations });
  }
  if (action !== "chat") return reply(req, 400, { ok: false, error: "Action inconnue." });

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return reply(req, 400, { ok: false, error: "Le champ message est obligatoire." });
  if (message.length > 20000) return reply(req, 413, { ok: false, error: "Le message est trop long." });

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey || !supabaseUrl || !anonKey) return reply(req, 500, { ok: false, error: "Configuration serveur incomplète : GEMINI_API_KEY ou Supabase absent." });

  let manifest: JsonObject; let geminiTools: JsonObject[];
  try { manifest = await readManifest(); geminiTools = convertManifestToGeminiTools(manifest); }
  catch (error) { console.error("ai-chat: manifeste inaccessible/invalide", error); return reply(req, 500, { ok: false, error: "Le manifeste des outils est indisponible ou invalide." }); }

  let conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
  let previousMessages: JsonObject[] = [];
  if (conversationId) {
    const { data: conversation, error } = await userClient.from("ai_conversations").select("id, app_slug").eq("id", conversationId).eq("owner_id", user.id).maybeSingle();
    if (error) return reply(req, 500, { ok: false, error: "Impossible de vérifier la conversation." });
    if (!conversation) return reply(req, 404, { ok: false, error: "Conversation introuvable ou inaccessible." });
    if (conversation.app_slug !== appSlug) return reply(req, 403, { ok: false, error: "Cette conversation appartient à un autre contexte applicatif. Sélectionnez son application avant de continuer." });
    const { data: previous, error: historyError } = await userClient.from("ai_messages").select("role, content").eq("conversation_id", conversationId).eq("owner_id", user.id).in("role", ["user", "assistant"]).order("created_at", { ascending: false }).limit(20);
    if (historyError) return reply(req, 500, { ok: false, error: "Impossible de récupérer le contexte précédent." });
    previousMessages = (previous ?? []).reverse() as JsonObject[];
  } else {
    const { data: created, error } = await userClient.from("ai_conversations").insert({ owner_id: user.id, app_slug: appSlug, title: messageTitle(message) }).select("id").single();
    if (error || !created) { console.error("ai-chat: création conversation impossible", error); return reply(req, 500, { ok: false, error: "Impossible de créer une conversation persistante." }); }
    conversationId = created.id as string;
  }

  const { error: saveUserError } = await userClient.from("ai_messages").insert({ conversation_id: conversationId, owner_id: user.id, role: "user", content: message });
  if (saveUserError) { console.error("ai-chat: sauvegarde message utilisateur impossible", saveUserError); return reply(req, 500, { ok: false, error: "Impossible d'enregistrer votre message." }); }
  await userClient.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("owner_id", user.id);

  const workingMemory = await loadWorkingMemory(userClient, user.id, appSlug, accessibleApps);
  const memoryContext = workingMemory.length ? "\nMémoire durable des méthodes de travail (préférences de l'utilisateur, non autorisations) :\n" + JSON.stringify(workingMemory) : "";
  const contents: JsonObject[] = previousMessages.map((row) => ({ role: row.role === "assistant" ? "model" : "user", parts: [{ text: String(row.content ?? "") }] }));
  contents.push({ role: "user", parts: [{ text: message }] });
  const toolsUsed: string[] = []; const pendingActions: JsonObject[] = [];
  let finalText = ""; let totalTokens: number | null = null; let completedIterations = 0;

  for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
    completedIterations = iteration;
    let response: Response;
    try {
      response = await fetch(GEMINI_URL, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM_PROMPT + (appSlug === "mon-univers" ? "\nApplications accessibles : " + accessibleApps.map((app) => app.name + " (" + app.slug + ", " + app.access_level + ")").join("; ") : "\nApplication actuelle : " + appSlug) + memoryContext }] }, contents, tools: geminiTools, toolConfig: { functionCallingConfig: { mode: "AUTO" } } }) });
    } catch (error) { console.error("ai-chat: connexion Gemini impossible", error); return reply(req, 502, { ok: false, error: "Impossible de joindre Gemini.", conversation_id: conversationId }); }

    let result: unknown; try { result = await response.json(); } catch { result = null; }
    if (!response.ok || !isObject(result)) {
      const errorMessage = isObject(result) && isObject(result.error) && typeof result.error.message === "string" ? result.error.message : "Gemini a renvoyé une réponse invalide.";
      console.error("ai-chat: erreur Gemini", response.status, errorMessage); const publicMessage = response.status === 402 ? "Le crédit du fournisseur d’intelligence artificielle est épuisé. Le chat et les réponses vocales ne peuvent pas fonctionner tant que la facturation Gemini n’est pas réapprovisionnée ou qu’une nouvelle clé API valide n’est pas configurée." : response.status === 429 ? "L’assistant est très sollicité pour le moment. Réessayez dans quelques instants." : response.status === 503 ? "Le service d’intelligence artificielle est momentanément indisponible. Réessayez dans quelques instants." : response.status === 401 || response.status === 403 ? "L’accès au service d’intelligence artificielle doit être vérifié dans sa configuration." : "Le service d’intelligence artificielle a rencontré une erreur. Réessayez dans quelques instants."; return reply(req, response.status === 402 ? 402 : 502, { ok: false, error: publicMessage, provider_status: response.status, conversation_id: conversationId });
    }
    if (isObject(result.usageMetadata) && typeof result.usageMetadata.totalTokenCount === "number") totalTokens = result.usageMetadata.totalTokenCount;
    const candidates = Array.isArray(result.candidates) ? result.candidates : []; const candidate = candidates[0];
    if (!isObject(candidate) || !isObject(candidate.content) || !Array.isArray(candidate.content.parts)) return reply(req, 502, { ok: false, error: "Gemini n'a fourni aucun contenu exploitable.", conversation_id: conversationId });
    const parts = candidate.content.parts.filter(isObject); const calls = parts.filter((part) => isObject(part.functionCall));
    if (calls.length === 0) { finalText = textFromParts(parts); if (!finalText) return reply(req, 502, { ok: false, error: "Gemini a renvoyé une réponse finale vide.", conversation_id: conversationId }); break; }

    contents.push({ role: "model", parts }); const functionResponses: JsonObject[] = [];
    for (const part of calls) {
      const call = part.functionCall;
      if (!isObject(call) || typeof call.name !== "string" || !call.name.trim()) return reply(req, 502, { ok: false, error: "Appel d'outil Gemini mal formé.", conversation_id: conversationId });
      const toolName = call.name; const args: JsonObject = isObject(call.args) ? { ...call.args } : {};
      if (appSlug !== "mon-univers" && !["create_ai_job", "update_ai_job", "delete_ai_job"].includes(toolName)) args.app_slug = appSlug;
      const toolDefinition = (manifest.tools as unknown[]).find((item) => isObject(item) && item.name === toolName);
      let toolResult: JsonObject;
      const targetAppSlug = typeof args.app_slug === "string" ? args.app_slug : appSlug;
      const permissionAppSlug = permissionAppForTool(toolName, args, targetAppSlug);
      const requiredPermission = isObject(toolDefinition) ? permissionForTool(toolName, toolDefinition.risk) : "can_read";
      const permissionState = ["list_accessible_apps", "get_apps_overview", "list_ai_jobs", "list_ai_job_runs", "list_service_connections"].includes(toolName) ||
        (toolName === "list_saved_accounts" && appSlug === "mon-univers") ||
        toolName === "remember_workflow"
        ? { allowed: true, requireConfirmation: false }
        : await checkAssistantPermission(user.id, permissionAppSlug, requiredPermission);
      const permissionOk = permissionState.allowed;
      if (!isObject(toolDefinition)) {
        toolResult = { ok: false, error: "Outil absent du manifeste autorisé." };
      } else if (!permissionOk) {
        toolResult = { ok: false, error: "L'assistant n'a pas reçu cette autorisation dans Mon Univers. Vous pouvez l'activer dans les réglages de votre assistant." };
      } else if (toolName === "remember_workflow") {
        const remembered = await rememberWorkflow(args, userClient, user.id, appSlug, accessibleApps);
        toolResult = remembered.result;
        if (remembered.ok) toolsUsed.push(toolName);
      } else if (["list_accessible_apps", "get_apps_overview", "list_ai_jobs", "list_ai_job_runs", "list_saved_accounts"].includes(toolName)) {
        if (appSlug !== "mon-univers") {
          toolResult = { ok: false, error: "La vue globale est disponible dans le contexte Général de Mon Univers." };
        } else {
          const readResult = await runBuiltinReadTool(toolName, args, userClient, user.id, accessibleApps);
          toolResult = readResult.result;
          if (readResult.ok) toolsUsed.push(toolName);
        }
      } else if (toolName === "request_service_connection") {
        const provider = typeof args.provider === "string" ? args.provider.toLowerCase().trim() : "";
        const connection = await startServiceConnection(supabaseUrl, anonKey, bearer, provider, targetAppSlug);
        toolResult = connection.result;
        if (connection.ok) toolsUsed.push(toolName);
      } else if (toolName === "list_service_connections") {
        const connectionList = await listServiceConnections(supabaseUrl, anonKey, bearer);
        toolResult = connectionList.result;
        if (connectionList.ok) toolsUsed.push(toolName);
      } else if (toolDefinition.risk === "write" || toolDefinition.risk === "delete") {
        args.app_slug = targetAppSlug;
        if (!permissionState.requireConfirmation && toolName !== "send_mail") {
          const execution = ["create_ai_job", "update_ai_job", "delete_ai_job"].includes(toolName)
            ? await runBuiltinJobMutation(toolName, args, userClient, user, accessibleApps)
            : toolName === "send_mail"
              ? await callMailHub(supabaseUrl, anonKey, bearer, "send", args)
              : toolName === "publish_facebook_post"
                ? await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "facebook-publish", args)
                : toolName === "publish_instagram_image"
                  ? await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "instagram-publish-image", args)
                  : toolName === "publish_tiktok_video_url"
                    ? await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "tiktok-publish-video", args)
                    : await callAiTool(supabaseUrl, anonKey, bearer, toolName, args);
          toolResult = execution.result;
          if (execution.ok) toolsUsed.push(toolName);
        } else {
        const { data: pending, error: pendingError } = await userClient.from("ai_pending_actions")
          .insert({ conversation_id: conversationId, owner_id: user.id, tool_name: toolName, params: args, status: "pending" })
          .select("id, tool_name, params, status, created_at").single();
        if (pendingError || !pending) {
          console.error("ai-chat: création action en attente impossible", pendingError);
          toolResult = { ok: false, error: "Impossible d'enregistrer l'action pour confirmation." };
        } else {
          pendingActions.push({ id: pending.id, tool_name: pending.tool_name, status: pending.status, created_at: pending.created_at, app_slug: appSlug, summary: summarizePendingAction(toolName, args) });
          toolResult = { ok: true, pending_confirmation: true, pending_action_id: pending.id, message: "Action mise en attente : le réglage de confirmation du propriétaire exige sa validation avant exécution." };
        }
        }
      } else if (toolName === "list_facebook_pages") {
        const execution = await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "facebook-pages", args);
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      } else if (toolName === "list_instagram_accounts") {
        const execution = await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "instagram-accounts", args);
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      } else if (toolName === "list_tiktok_videos") {
        const execution = await callServiceConnectionAction(supabaseUrl, anonKey, bearer, "tiktok-videos", args);
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      } else if (toolName === "list_mail_accounts") {
        const execution = await callMailHub(supabaseUrl, anonKey, bearer, "accounts");
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      } else if (toolName === "sync_mail_account") {
        const execution = await callMailHub(supabaseUrl, anonKey, bearer, "sync", { connection_id: args.connection_id });
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      } else if (toolName === "list_mail_messages") {
        const execution = await callMailHub(supabaseUrl, anonKey, bearer, "messages", { limit: args.limit });
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      } else {
        const execution = await callAiTool(supabaseUrl, anonKey, bearer, toolName, args);
        toolResult = execution.result;
        if (execution.ok) toolsUsed.push(toolName);
      }
      functionResponses.push({ functionResponse: { name: toolName, response: toolResult } });
    }
    contents.push({ role: "user", parts: functionResponses });
  }

  if (!finalText) return reply(req, 200, { ok: false, error: "Limite de " + MAX_ITERATIONS + " itérations atteinte avant une réponse finale.", conversation_id: conversationId, tools_used: toolsUsed, pending_actions: pendingActions, iterations: completedIterations });

  const { error: saveAssistantError } = await userClient.from("ai_messages").insert({ conversation_id: conversationId, owner_id: user.id, role: "assistant", content: finalText, tools_used: toolsUsed, iterations: completedIterations, tokens_used: totalTokens });
  if (saveAssistantError) { console.error("ai-chat: sauvegarde réponse assistant impossible", saveAssistantError); return reply(req, 500, { ok: false, error: "La réponse a été générée mais son enregistrement a échoué.", conversation_id: conversationId }); }
  await userClient.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("owner_id", user.id);
  return reply(req, 200, { ok: true, conversation_id: conversationId, message: finalText, tools_used: toolsUsed, pending_actions: pendingActions, iterations: completedIterations });
});
