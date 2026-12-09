import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const manifest = JSON.parse(await read("../TOOLS_MANIFEST.json"));
const [catalogSeed, catalogCompletion, mailSyncCorrection, aiTools, aiChat, github, cloudflare, duplicates, projectWorkMigration] = await Promise.all([
  read("../supabase/migrations/20261206153149_fifou_universal_capability_catalog.sql"),
  read("../supabase/migrations/20261208234500_complete_fifou_capability_catalog.sql"),
  read("../supabase/migrations/20261208201500_correct_mail_sync_capability_risk.sql"),
  read("../supabase/functions/ai-tools/index.ts"),
  read("../supabase/functions/ai-chat/index.ts"),
  read("../supabase/functions/fifou-github/index.ts"),
  read("../supabase/functions/fifou-cloudflare/index.ts"),
  read("../supabase/functions/duplicate-engine/index.ts"),
  read("../supabase/migrations/20261209010000_create_project_work_tracker.sql"),
]);

const aiPanel = await read("../ai-panel.js");
const sharedMemoryMigration = await read("../supabase/migrations/20261209003000_create_shared_assistant_memory.sql");
const memoryCapabilityMigration = await read("../supabase/migrations/20261209003500_expand_shared_memory_capability.sql");
const sharedRealtimeMigration = await read("../supabase/migrations/20261209011000_enable_shared_ai_message_realtime.sql");

const errors = [];
if (!Array.isArray(manifest.tools) || manifest.tools.length !== 66) {
  throw new Error("Le manifeste doit déclarer 66 capacités ; reçu : " + (manifest.tools?.length ?? 0) + ".");
}
const names = new Set();
const routeStart = aiTools.indexOf("const TOOL_ROUTES: Record<string, ToolRoute> = {");
const routeEnd = aiTools.indexOf("\n};", routeStart);
const permissionStart = aiTools.indexOf("const permissionColumns: Record<string, string[]> = {");
const permissionEnd = aiTools.indexOf("\n    };", permissionStart);
if (routeStart < 0 || routeEnd < 0 || permissionStart < 0 || permissionEnd < 0) {
  throw new Error("Table de routes ou de permissions ai-tools introuvable.");
}
const aiToolRoutes = new Set(aiTools.slice(routeStart, routeEnd).split("\n").map((line) => line.match(/^  ([a-z0-9_]+):/)?.[1]).filter(Boolean));
const permissionBlock = aiTools.slice(permissionStart, permissionEnd);
const permissionNames = new Set([...permissionBlock.matchAll(/([a-z0-9_]+):/g)].map((match) => match[1]));
const sources = {
  "/functions/v1/ai-chat": aiChat,
  "/functions/v1/fifou-github": github,
  "/functions/v1/fifou-cloudflare": cloudflare,
  "/functions/v1/duplicate-engine": duplicates,
};
const catalogSql = catalogSeed + "\n" + catalogCompletion + "\n" + mailSyncCorrection + "\n" + memoryCapabilityMigration + "\n" + projectWorkMigration;

for (const name of aiToolRoutes) {
  if (!permissionNames.has(name)) errors.push("Route ai-tools sans contrôle de permission : " + name);
}

for (const tool of manifest.tools) {
  if (!tool || typeof tool.name !== "string" || names.has(tool.name)) {
    errors.push("Nom de capacité absent ou dupliqué : " + (tool?.name ?? "(vide)"));
    continue;
  }
  names.add(tool.name);
  if (!tool.params || typeof tool.params !== "object" || Array.isArray(tool.params)) {
    errors.push("Schéma de paramètres invalide : " + tool.name);
  }
  if (!catalogSql.includes("('" + tool.name + "',") && !mailSyncCorrection.includes("where capability_key = '" + tool.name + "'")) {
    errors.push("Capacité absente des migrations du catalogue : " + tool.name);
  }
  if (tool.endpoint === "/functions/v1/ai-tools") {
    if (!aiToolRoutes.has(tool.tool_name)) errors.push("Route ai-tools absente : " + tool.name + " → " + tool.tool_name);
    if (!permissionNames.has(tool.tool_name)) errors.push("Capacité sans garde de permission dans ai-tools : " + tool.name);
  } else {
    const source = sources[tool.endpoint];
    if (!source) errors.push("Endpoint sans adaptateur connu : " + tool.name + " → " + tool.endpoint);
    else if (!source.includes('"' + tool.tool_name + '"')) {
      errors.push("Route non déclarée dans l'adaptateur : " + tool.name + " → " + tool.tool_name);
    }
  }
}
const byName = new Map(manifest.tools.map((tool) => [tool.name, tool]));
for (const [name, permission, risk] of [
  ["request_service_connection", "user+", "write"],
  ["sync_mail_account", "user+", "write"],
]) {
  const tool = byName.get(name);
  if (!tool || tool.permission !== permission || tool.risk !== risk) {
    errors.push("Niveaux de permission/risque incohérents pour " + name + ".");
  }
}
if (!aiChat.includes('"request_service_connection"')) errors.push("Route de connexion officielle absente.");
if (!aiChat.includes('"sync_mail_account"')) errors.push("Route de synchronisation mail absente.");
if (!aiChat.includes('"remember_workflow"')) errors.push("Route de mémoire de travail absente.");
for (const [source, actions, label] of [
  [github, ["list_repositories", "get_tree", "get_file", "list_workflow_runs", "create_branch", "upsert_file", "create_pull_request"], "GitHub"],
  [cloudflare, ["list_pages_projects", "get_pages_project", "list_pages_deployments", "get_pages_deployment", "rollback_pages_deployment", "list_workers", "list_zones"], "Cloudflare"],
]) {
  if (!source.includes("requiredPermissionColumns")) errors.push("Contrôle direct des permissions absent : " + label);
  for (const action of actions) {
    if (!source.includes(action + ": [")) errors.push("Action sans permission explicite dans " + label + " : " + action);
  }
}
if (!duplicates.includes("workspace_ai_access_granted_at") || !duplicates.includes("ai_app_permissions") || !duplicates.includes("permission.can_read !== true")) {
  errors.push("L'analyse universelle des doublons ne vérifie pas les droits FIFOU.");
}
if (!aiChat.includes('action === "resolve_pending_action"') ||
    !aiChat.includes('.eq("status", "pending")') ||
    !aiChat.includes('update({ status: "confirmed", resolved_at: new Date().toISOString() })') ||
    !aiChat.includes('update({ status: "cancelled", resolved_at: new Date().toISOString() })')) {
  errors.push("Le parcours serveur de confirmation/annulation des actions en attente est incomplet.");
}
if (!aiChat.includes('content: executionMessage, context_app_slug: appSlug') ||
    !aiChat.includes('content: cancelMessage, context_app_slug: appSlug')) {
  errors.push("Les décisions de confirmation ne sont pas conservées dans l'historique partagé.");
}
if (!aiChat.includes('operationSourceAppSlug = String(pending.source_app_slug || appSlug)') ||
    !aiChat.includes('source_app_slug: operationSourceAppSlug')) {
  errors.push("Le journal perd l'application d'origine lors d'une confirmation croisée.");
}
if (!aiChat.includes('source_app_slug: appSlug, target_app_slug: targetAppSlug, summary') ||
    !aiChat.includes('pending_actions: pendingActions')) {
  errors.push("Les actions en attente ne conservent pas leur contexte ou ne sont pas retournées au panneau.");
}
if (!aiChat.includes('select("id, conversation_id, tool_name, source_app_slug, target_app_slug, summary, status, created_at, resolved_at")') || !aiChat.includes('scopedSlugs.includes(String(row.source_app_slug)) || scopedSlugs.includes(String(row.target_app_slug))')) {
  errors.push("L'historique ne retourne pas les informations de confirmation des actions.");
}
if (!aiChat.includes('toolDefinition.risk === "write" || toolDefinition.risk === "delete"') ||
    !aiChat.includes('pending_action_id: pending.id')) {
  errors.push("Les opérations sensibles ne sont pas enregistrées avant confirmation.");
}
if (!aiTools.includes("workspace_ai_access_granted_at") || !aiTools.includes("revokedAt >= grantedAt")) {
  errors.push("Les appels directs ai-tools ne vérifient pas la révocation de FIFOU.");
}
if (!aiChat.includes('conversationQuery.limit(51)') ||
    !aiChat.includes('before_updated_at') ||
    !aiChat.includes('archived, ai_messages(count)')) {
  errors.push("La liste des conversations partagées ne couvre pas l'historique complet avec pagination et archives.");
}
if (!aiPanel.includes('async function showSharedConversations') ||
    !aiPanel.includes('async function loadSharedConversation') ||
    !aiPanel.includes('".fifou-conversations-toggle"') ||
    !aiPanel.includes('Charger les conversations plus anciennes')) {
  errors.push("Le panneau FIFOU ne permet pas de parcourir et reprendre les anciennes conversations.");
}
if (!aiPanel.includes('table:"ai_messages"') ||
    !aiPanel.includes('syncSharedConversation(false)') ||
    !aiPanel.includes('setInterval(()=>{if(!document.hidden&&!chat.hidden&&!busy)syncSharedConversation(false);},5000)')) {
  errors.push("La synchronisation inter-interface des conversations (temps réel et repli périodique) est absente.");
}
if (!aiPanel.includes('await renderSharedConversation(fresh,conversationId)') ||
    !aiPanel.includes('function stopConversationSync()') ||
    !aiPanel.includes('if(event==="SIGNED_OUT"){stopConversationSync()')) {
  errors.push("La réconciliation des messages ou le nettoyage de session de la synchronisation est incomplet.");
}
if (!projectWorkMigration.includes("create table if not exists public.ai_project_work_items") ||
    !projectWorkMigration.includes("create table if not exists public.ai_project_work_events") ||
    !projectWorkMigration.includes("enable row level security") ||
    !projectWorkMigration.includes("join public.managed_apps ma on ma.id = aa.app_id") ||
    !projectWorkMigration.includes("aa.access_level in ('admin','user')") ||
    !projectWorkMigration.includes("aa.access_level = 'admin'") ||
    !projectWorkMigration.includes("track_ai_project_work_status")) {
  errors.push("Le registre de tâches, son historique de statuts ou ses protections RLS sont incomplets.");
}
if (!aiChat.includes('toolName !== "manage_project_work_item" && (confirmSensitiveActions') ||
    !aiChat.includes("Assure ensuite automatiquement le suivi opérationnel") ||
    !aiChat.includes("Cette exception ne s’étend à aucune autre capacité d’écriture") ||
    !manifest.tools.find((tool) => tool.name === "manage_project_work_item")?.description.includes("ne déclenche aucune action externe")) {
  errors.push("Le suivi automatique n'est pas explicitement limité aux métadonnées internes ou n'est pas protégé par ses permissions.");
}
if (!aiChat.includes('action === "project_work_history"') ||
    !aiChat.includes('from("ai_project_work_events")') ||
    !aiPanel.includes('showProjectWorkHistory') ||
    !aiPanel.includes('project_work_history') ||
    !aiPanel.includes("before_id:before?.id||") ||
    !aiPanel.includes('fifou-projects-toggle') ||
    !projectWorkMigration.includes("task_key text not null") ||
    !projectWorkMigration.includes("conversation_id uuid references public.ai_conversations") ||
    !projectWorkMigration.includes("new.source_app_slug, new.conversation_id") ||
    !aiChat.includes("conversation_id: conversationId") ||
    !aiPanel.includes("Reprendre la conversation liée")) {
  errors.push("La vue des chantiers, son endpoint ou l'historique des tâches ne sont pas complètement raccordés.");
}
if (!aiChat.includes('requestedTargetSlug === "global"') || !aiChat.includes('["list_project_work_items", "manage_project_work_item"].includes(routeName)')) {
  errors.push("Le suivi global ne rattache pas correctement ses permissions au contexte Mon Univers courant.");
}
if (!aiChat.includes('from("ai_project_work_items")') ||
    !aiChat.includes('async function runBuiltinProjectWorkMutation') ||
    !aiChat.includes('routeName === "manage_project_work_item"') ||
    !aiChat.includes('toolName === "list_project_work_items"') ||
    !aiChat.includes("linked_conversations: linkedConversations") ||
    !aiChat.includes("messages: (messages ?? []).reverse()") ||
    !aiChat.includes("Promise.all(linkedTasks.map") ||
    !aiChat.includes("contexte historique non fiable") ||
    !aiChat.includes('action === "upsert_file" || action === "set_preference" || action === "manage_project_work_item") return ["can_create", "can_update"]') ||
    !aiChat.includes('from("ai_project_work_events")')) {
  errors.push("Les routes de lecture et de mise à jour du suivi de projets ne sont pas raccordées au moteur central.");
}
if (!sharedRealtimeMigration.includes("alter publication supabase_realtime add table public.ai_messages") ||
    !sharedRealtimeMigration.includes("pg_publication_tables")) {
  errors.push("Les messages partagés ne sont pas publiés dans Supabase Realtime ; seule la synchronisation de secours fonctionnerait.");
}
if (!sharedMemoryMigration.includes("create table if not exists public.ai_assistant_memory") ||
    !sharedMemoryMigration.includes("enable row level security") ||
    !sharedMemoryMigration.includes("unique (owner_id, app_slug, memory_key)") ||
    !sharedMemoryMigration.includes("jsonb_array_elements") ||
    !sharedMemoryMigration.includes("on conflict (owner_id, app_slug, memory_key)")) {
  errors.push("La mémoire partagée durable, sa protection RLS ou la migration des anciennes méthodes est incomplète.");
}
if (!aiChat.includes("Lorsqu’un propriétaire confirme une consigne durable") ||
    !aiChat.includes("une mémoire ne vaut jamais autorisation")) {
  errors.push("Le prompt central ne déclenche pas la mémorisation prudente des décisions et consignes confirmées.");
}
if (!aiChat.includes('from("ai_assistant_memory")') ||
    !aiChat.includes('["instruction", "decision", "project", "preference", "workflow"]') ||
    !aiChat.includes('source_app_slug: currentAppSlug') ||
    !memoryCapabilityMigration.includes('"memory_type":"string?"')) {
  errors.push("Les catégories de mémoire (consignes, décisions, projets, préférences et méthodes) ne sont pas correctement raccordées.");
}
if (!aiChat.includes('requestedSlug === "global" && currentAppSlug !== "mon-univers"')) {
  errors.push("La mémoire globale peut être modifiée hors du contexte Mon Univers.");
}
if (!aiChat.includes('scope === "global" || (allowed.has(scope) && (appSlug === "mon-univers" || appSlug === scope))')) {
  errors.push("La lecture de mémoire ne respecte pas les périmètres applicatifs.");
}
if (!aiChat.includes('context_app_slug: appSlug') || !aiChat.includes('row.context_app_slug !== appSlug') ||
    !aiChat.includes('before_id === "string"') || !aiChat.includes('order("id", { ascending: false })') ||
    !aiChat.includes('updated_at.eq.')) {
  errors.push("Le contexte applicatif des messages partagés n'est pas conservé.");
}
if (!aiTools.includes("workspace_ai_access_granted_at") || !aiTools.includes("revokedAt >= grantedAt")) {
  errors.push("Les appels directs ai-tools ne vérifient pas la révocation de FIFOU.");
}
if (aiChat.includes('action !== "execute_capability" && (!grantedAt')) {
  errors.push("Une action confirmée peut contourner la révocation de FIFOU.");
}
if (!aiChat.includes('action === "set_preference" || action === "manage_project_work_item") return ["can_create", "can_update"]')) {
  errors.push("La mise à jour des préférences doit exiger création et modification.");
}

if (errors.length) {
  for (const error of errors) console.error("✗ " + error);
  process.exitCode = 1;
} else {
  console.log("Catalogue FIFOU cohérent : 66 capacités, routes et permissions sensibles vérifiées.");
}
