-- Complete the central FIFOU catalogue to match TOOLS_MANIFEST.json v2.6.
-- Additive and idempotent: existing capability definitions are updated in place.
insert into public.ai_capability_catalog
  (capability_key, description, endpoint, tool_name, params, permission_level, risk_level, catalog_version, availability_scope, provider, sort_order, is_enabled)
values
  ('list_whatsapp_business_accounts', 'Liste les entreprises, comptes WhatsApp Business et numéros de téléphone autorisés sur une connexion WhatsApp déjà établie.', '/functions/v1/ai-chat', 'list_whatsapp_business_accounts', '{"connection_id":"string"}'::jsonb, 'viewer+', 'read', '2.6', array['*']::text[], 'whatsapp', 44, true),
  ('send_whatsapp_message', 'Envoie un message texte à un numéro via un compte WhatsApp Business connecté et un numéro d''expéditeur autorisé.', '/functions/v1/ai-chat', 'send_whatsapp_message', '{"connection_id":"string","phone_number_id":"string","to":"string","message":"string"}'::jsonb, 'user+', 'write', '2.6', array['*']::text[], 'whatsapp', 45, true),
  ('send_whatsapp_document', 'Envoie un document par URL HTTPS via un compte WhatsApp Business connecté et un numéro d''expéditeur autorisé.', '/functions/v1/ai-chat', 'send_whatsapp_document', '{"connection_id":"string","phone_number_id":"string","to":"string","media_url":"string","caption":"string?","file_name":"string?"}'::jsonb, 'user+', 'write', '2.6', array['*']::text[], 'whatsapp', 46, true),
  ('analyze_mail_spam', 'Analyse les dossiers de courrier indésirable des comptes Gmail et Microsoft connectés et présente les messages candidats sans rien déplacer.', '/functions/v1/ai-chat', 'analyze_mail_spam', '{"connection_id":"string?"}'::jsonb, 'viewer+', 'read', '2.6', array['*']::text[], 'mail', 47, true),
  ('clean_mail_spam', 'Déplace vers la corbeille les messages identifiés comme indésirables après présentation de l''analyse et accord explicite du propriétaire. Ne supprime pas définitivement les messages.', '/functions/v1/ai-chat', 'clean_mail_spam', '{"connection_id":"string?"}'::jsonb, 'user+', 'write', '2.6', array['*']::text[], 'mail', 48, true),
  ('list_mail_attachments', 'Liste les pièces jointes enregistrées dans la messagerie centrale, éventuellement pour un message précis.', '/functions/v1/ai-chat', 'list_mail_attachments', '{"message_id":"string?","limit":"number?"}'::jsonb, 'viewer+', 'read', '2.6', array['*']::text[], 'mail', 49, true),
  ('get_mail_attachment_link', 'Génère un lien temporaire de téléchargement pour une pièce jointe appartenant au compte connecté.', '/functions/v1/ai-chat', 'get_mail_attachment_link', '{"attachment_id":"string"}'::jsonb, 'viewer+', 'read', '2.6', array['*']::text[], 'mail', 50, true),
  ('github_list_repositories', 'Liste les dépôts GitHub autorisés de l''écosystème Mon Univers.', '/functions/v1/fifou-github', 'list_repositories', '{}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'github', 51, true),
  ('github_get_tree', 'Inspecte l''arborescence d''un dépôt GitHub autorisé sur une branche ou un commit.', '/functions/v1/fifou-github', 'get_tree', '{"repository":"string","ref":"string?"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'github', 52, true),
  ('github_get_file', 'Lit un fichier texte d''un dépôt GitHub autorisé.', '/functions/v1/fifou-github', 'get_file', '{"repository":"string","path":"string","ref":"string?"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'github', 53, true),
  ('github_create_branch', 'Crée une branche de travail FIFOU à partir d''une branche de référence.', '/functions/v1/fifou-github', 'create_branch', '{"repository":"string","base_branch":"string?","branch_name":"string"}'::jsonb, 'admin', 'write', '2.6', array['*']::text[], 'github', 54, true),
  ('github_upsert_file', 'Crée ou modifie un fichier sur une branche fifou/ dédiée d''un dépôt autorisé.', '/functions/v1/fifou-github', 'upsert_file', '{"repository":"string","path":"string","branch":"string","message":"string","content":"string"}'::jsonb, 'admin', 'write', '2.6', array['*']::text[], 'github', 55, true),
  ('github_create_pull_request', 'Ouvre une pull request en brouillon vers la branche principale d''un dépôt autorisé.', '/functions/v1/fifou-github', 'create_pull_request', '{"repository":"string","head_branch":"string","base_branch":"string?","title":"string","body":"string?"}'::jsonb, 'admin', 'write', '2.6', array['*']::text[], 'github', 56, true),
  ('github_list_workflow_runs', 'Consulte les exécutions récentes des workflows GitHub Actions d''un dépôt autorisé.', '/functions/v1/fifou-github', 'list_workflow_runs', '{"repository":"string","branch":"string?"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'github', 57, true),
  ('cloudflare_list_pages_projects', 'Liste les projets Cloudflare Pages du compte central.', '/functions/v1/fifou-cloudflare', 'list_pages_projects', '{}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'cloudflare', 58, true),
  ('cloudflare_get_pages_project', 'Consulte la configuration et l''état d''un projet Cloudflare Pages.', '/functions/v1/fifou-cloudflare', 'get_pages_project', '{"project":"string"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'cloudflare', 59, true),
  ('cloudflare_list_pages_deployments', 'Liste les déploiements récents d''un projet Cloudflare Pages.', '/functions/v1/fifou-cloudflare', 'list_pages_deployments', '{"project":"string"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'cloudflare', 60, true),
  ('cloudflare_get_pages_deployment', 'Consulte le détail d''un déploiement Cloudflare Pages.', '/functions/v1/fifou-cloudflare', 'get_pages_deployment', '{"project":"string","deployment_id":"string"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'cloudflare', 61, true),
  ('cloudflare_rollback_pages_deployment', 'Restaure un déploiement Cloudflare Pages antérieur explicitement désigné.', '/functions/v1/fifou-cloudflare', 'rollback_pages_deployment', '{"project":"string","deployment_id":"string"}'::jsonb, 'admin', 'write', '2.6', array['*']::text[], 'cloudflare', 62, true),
  ('cloudflare_list_workers', 'Liste les Workers du compte Cloudflare central.', '/functions/v1/fifou-cloudflare', 'list_workers', '{}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'cloudflare', 63, true),
  ('cloudflare_list_zones', 'Liste les zones DNS et domaines du compte Cloudflare central.', '/functions/v1/fifou-cloudflare', 'list_zones', '{}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'cloudflare', 64, true),
  ('scan_universal_duplicates', 'Analyse l''index central de toutes les applications autorisées pour détecter les fichiers strictement identiques par SHA-256 et les dossiers identiques par manifeste récursif. Lecture seule : aucun fichier n''est déplacé, renommé ou supprimé. Enregistre le rapport dans Mon Univers.', '/functions/v1/duplicate-engine', 'scan', '{"max_results":"number?"}'::jsonb, 'admin', 'read', '2.6', array['*']::text[], 'storage', 65, true)
on conflict (capability_key) do update set
  description = excluded.description,
  endpoint = excluded.endpoint,
  tool_name = excluded.tool_name,
  params = excluded.params,
  permission_level = excluded.permission_level,
  risk_level = excluded.risk_level,
  catalog_version = excluded.catalog_version,
  availability_scope = excluded.availability_scope,
  provider = excluded.provider,
  sort_order = excluded.sort_order,
  is_enabled = true,
  updated_at = now();

do $$
declare
  missing_count integer;
begin
  select count(*) into missing_count
  from (values
    ('list_whatsapp_business_accounts'),
    ('send_whatsapp_message'),
    ('send_whatsapp_document'),
    ('analyze_mail_spam'),
    ('clean_mail_spam'),
    ('list_mail_attachments'),
    ('get_mail_attachment_link'),
    ('github_list_repositories'),
    ('github_get_tree'),
    ('github_get_file'),
    ('github_create_branch'),
    ('github_upsert_file'),
    ('github_create_pull_request'),
    ('github_list_workflow_runs'),
    ('cloudflare_list_pages_projects'),
    ('cloudflare_get_pages_project'),
    ('cloudflare_list_pages_deployments'),
    ('cloudflare_get_pages_deployment'),
    ('cloudflare_rollback_pages_deployment'),
    ('cloudflare_list_workers'),
    ('cloudflare_list_zones'),
    ('scan_universal_duplicates')
  ) as expected(capability_key)
  where not exists (
    select 1 from public.ai_capability_catalog c
    where c.capability_key = expected.capability_key and c.is_enabled = true
  );
  if missing_count <> 0 then
    raise exception 'FIFOU catalogue incomplet : % capacités manquantes', missing_count;
  end if;
end;
$$;
