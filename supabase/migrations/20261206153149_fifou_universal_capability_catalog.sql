-- FIFOU universal capability catalogue.
-- This migration is prepared on prototype/fifou-universal-core; it is not deployed to production.
create table if not exists public.ai_capability_catalog (
  capability_key text primary key,
  description text not null,
  endpoint text not null,
  tool_name text not null,
  params jsonb not null default '{}'::jsonb,
  permission_level text not null check (permission_level in ('viewer+','user+','admin')),
  risk_level text not null check (risk_level in ('read','write','delete')),
  catalog_version text not null,
  availability_scope text[] not null default array['*']::text[],
  provider text,
  sort_order integer not null default 0,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_capability_catalog_params_object check (jsonb_typeof(params) = 'object')
);

alter table public.ai_capability_catalog enable row level security;
revoke all on table public.ai_capability_catalog from anon, authenticated;
grant select on table public.ai_capability_catalog to service_role;

comment on table public.ai_capability_catalog is
'Catalogue central des capacités FIFOU. Toutes les applications présentes et futures découvrent le même catalogue complet. Exécution et autorisations restent contrôlées par les services centraux.';

insert into public.ai_capability_catalog
(capability_key, description, endpoint, tool_name, params, permission_level, risk_level, catalog_version, availability_scope, provider, sort_order)
values
('list_records', 'Liste les enregistrements d''une application, éventuellement filtrés par module.', '/functions/v1/ai-tools', 'list_records', '{"app_slug":"string","module_key":"string?","record_key":"string?","limit":"number?","offset":"number?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 0),
('get_record', 'Récupère un enregistrement précis d''une application.', '/functions/v1/ai-tools', 'get_record', '{"app_slug":"string","module_key":"string","record_key":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 1),
('create_record', 'Crée un enregistrement dans une application.', '/functions/v1/ai-tools', 'create_record', '{"app_slug":"string","module_key":"string","record_key":"string?","payload":"object"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 2),
('update_record', 'Modifie le contenu d''un enregistrement existant.', '/functions/v1/ai-tools', 'update_record', '{"app_slug":"string","module_key":"string","record_key":"string","payload":"object"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 3),
('delete_record', 'Supprime un enregistrement existant.', '/functions/v1/ai-tools', 'delete_record', '{"app_slug":"string","module_key":"string","record_key":"string"}'::jsonb, 'admin', 'delete', '2.4', ARRAY['*']::text[], NULL, 4),
('list_files', 'Liste les fichiers du dossier de l''utilisateur.', '/functions/v1/ai-tools', 'list_files', '{"app_slug":"string","folder":"string?","limit":"number?","offset":"number?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 5),
('create_folder', 'Crée un dossier dans l''espace privé de l''application sans modifier les fichiers existants.', '/functions/v1/ai-tools', 'create_folder', '{"app_slug":"string","parent_folder":"string?","folder_name":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 6),
('move_file', 'Déplace ou renomme un fichier dans l''espace privé de l''application sans écraser un fichier existant.', '/functions/v1/ai-tools', 'move_file', '{"app_slug":"string","file_path":"string","destination_folder":"string?","new_file_name":"string?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 7),
('find_duplicate_files', 'Analyse les fichiers pour détecter les doublons exacts par empreinte SHA-256. Lecture seule : ne supprime et ne modifie aucun fichier.', '/functions/v1/ai-tools', 'find_duplicate_files', '{"app_slug":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 8),
('upload_file', 'Envoie un fichier dans le bucket privé associé à l''application.', '/functions/v1/ai-tools', 'upload_file', '{"app_slug":"string","folder":"string?","file_name":"string","content_base64":"string","content_type":"string?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 9),
('download_file', 'Génère une URL signée temporaire pour télécharger un fichier.', '/functions/v1/ai-tools', 'download_file', '{"app_slug":"string","file_path":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 10),
('delete_file', 'Supprime un fichier de l''espace de l''utilisateur.', '/functions/v1/ai-tools', 'delete_file', '{"app_slug":"string","file_path":"string"}'::jsonb, 'admin', 'delete', '2.4', ARRAY['*']::text[], NULL, 11),
('get_preference', 'Récupère une préférence par sa clé.', '/functions/v1/ai-tools', 'get_preference', '{"app_slug":"string","preference_key":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 12),
('set_preference', 'Crée ou remplace la valeur d''une préférence.', '/functions/v1/ai-tools', 'set_preference', '{"app_slug":"string","preference_key":"string","value":"any JSON value"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 13),
('list_preferences', 'Liste les préférences d''une application.', '/functions/v1/ai-tools', 'list_preferences', '{"app_slug":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 14),
('list_saved_accounts', 'Liste les services et comptes enregistrés dans le coffre-fort central. Retourne uniquement les métadonnées (service, libellé, identifiant masqué et site web), jamais les mots de passe ni les secrets.', '/functions/v1/ai-chat', 'list_saved_accounts', '{}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 15),
('list_accessible_apps', 'Liste les applications auxquelles le compte connecté a accès et le niveau de droit associé.', '/functions/v1/ai-chat', 'list_accessible_apps', '{}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 16),
('get_apps_overview', 'Présente une vue globale ou ciblée des applications accessibles : droits, adresse et volumes de données centralisées, sans exposer les contenus métier.', '/functions/v1/ai-chat', 'get_apps_overview', '{"app_slug":"string?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 17),
('remember_workflow', 'Enregistre durablement une méthode de travail ou une préférence confirmée par le propriétaire, séparément pour chaque application. Cette mémoire ne crée aucune autorisation.', '/functions/v1/ai-chat', 'remember_workflow', '{"app_slug":"string?","workflow_key":"string","title":"string","instructions":"string"}'::jsonb, 'viewer+', 'write', '2.4', ARRAY['*']::text[], NULL, 18),
('list_ai_jobs', 'Liste les automatisations planifiées du compte, éventuellement pour une application accessible.', '/functions/v1/ai-chat', 'list_ai_jobs', '{"app_slug":"string?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 19),
('create_ai_job', 'Propose la création d''une automatisation récurrente pour une application accessible. L''exécution de la création exige une confirmation explicite.', '/functions/v1/ai-chat', 'create_ai_job', '{"app_slug":"string","title":"string","prompt":"string","interval_minutes":"integer"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 20),
('update_ai_job', 'Propose la modification d''une automatisation existante. L''exécution exige une confirmation explicite.', '/functions/v1/ai-chat', 'update_ai_job', '{"job_id":"string","title":"string?","prompt":"string?","interval_minutes":"integer?","enabled":"boolean?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 21),
('delete_ai_job', 'Propose la suppression d''une automatisation existante. L''exécution exige une confirmation explicite.', '/functions/v1/ai-chat', 'delete_ai_job', '{"job_id":"string"}'::jsonb, 'user+', 'delete', '2.4', ARRAY['*']::text[], NULL, 22),
('list_ai_job_runs', 'Consulte l''historique des exécutions des automatisations, avec résultat, statut et éventuelle conversation associée.', '/functions/v1/ai-chat', 'list_ai_job_runs', '{"app_slug":"string?","job_id":"string?","limit":"integer?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 23),
('request_service_connection', 'Démarre la connexion officielle d''un service externe demandé par le propriétaire. Retourne le lien d''autorisation du fournisseur ; le propriétaire l''accepte une seule fois et la connexion est ensuite partagée centralement.', '/functions/v1/ai-chat', 'request_service_connection', '{"provider":"string","app_slug":"string?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 24),
('list_service_connections', 'Consulte les services déjà connectés au compte central Mon Univers et les pages associées. À utiliser avant de demander une nouvelle connexion afin de ne pas la répéter.', '/functions/v1/ai-chat', 'list_service_connections', '{}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 25),
('list_mail_accounts', 'Liste les adresses mail déjà connectées dans la messagerie centrale Mon Univers.', '/functions/v1/ai-chat', 'list_mail_accounts', '{}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], 'mail', 26),
('list_mail_messages', 'Consulte les messages synchronisés dans la messagerie centrale. Le contenu peut être transmis à l''assistant pour répondre à une demande.', '/functions/v1/ai-chat', 'list_mail_messages', '{"limit":"number?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], 'mail', 27),
('send_mail', 'Envoie un courriel depuis une adresse déjà connectée. Cette action demande une confirmation explicite selon les réglages de sécurité.', '/functions/v1/ai-chat', 'send_mail', '{"connection_id":"string","to":"string","subject":"string","body":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], 'mail', 28),
('list_facebook_pages', 'Liste les pages Facebook administrées par un compte Facebook déjà connecté à Mon Univers.', '/functions/v1/ai-chat', 'list_facebook_pages', '{"connection_id":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], 'facebook', 29),
('publish_facebook_post', 'Publie un texte sur une page Facebook autorisée et déjà reliée. L''envoi nécessite la permission de publication et la confirmation de sécurité configurée.', '/functions/v1/ai-chat', 'publish_facebook_post', '{"connection_id":"string","page_id":"string","message":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], 'facebook', 30),
('list_instagram_accounts', 'Liste les comptes Instagram professionnels reliés aux pages Facebook d''une connexion Meta autorisée.', '/functions/v1/ai-chat', 'list_instagram_accounts', '{"connection_id":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], 'instagram', 31),
('publish_instagram_image', 'Publie une image sur un compte Instagram professionnel autorisé à partir d''une URL HTTPS publique et d''une légende. La publication nécessite une confirmation selon les réglages de sécurité.', '/functions/v1/ai-chat', 'publish_instagram_image', '{"connection_id":"string","instagram_account_id":"string","image_url":"string","caption":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], 'instagram', 32),
('list_tiktok_videos', 'Consulte les vidéos du compte TikTok déjà connecté, avec leurs informations publiques et leurs statistiques disponibles.', '/functions/v1/ai-chat', 'list_tiktok_videos', '{"connection_id":"string","limit":"number?","cursor":"string?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], 'tiktok', 33),
('publish_tiktok_video_url', 'Demande à TikTok de publier une vidéo accessible par URL HTTPS depuis le compte connecté. La confidentialité est privée par défaut ; le niveau demandé est soumis aux options autorisées par TikTok. La publication nécessite une confirmation.', '/functions/v1/ai-chat', 'publish_tiktok_video_url', '{"connection_id":"string","video_url":"string","title":"string","privacy_level":"string?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], 'tiktok', 34),
('sync_mail_account', 'Synchronise maintenant les messages d''une adresse mail déjà connectée dans NAVE Messagerie afin que l''assistant puisse les consulter.', '/functions/v1/ai-chat', 'sync_mail_account', '{"connection_id":"string"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], 'mail', 35),
('list_contacts', 'Recherche et liste les contacts du carnet central de Mon Univers. Les fiches archivées sont exclues par défaut.', '/functions/v1/ai-tools', 'list_contacts', '{"search":"string?","limit":"number?","offset":"number?","include_archived":"boolean?"}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 36),
('create_contact', 'Crée une fiche dans le carnet central de Mon Univers.', '/functions/v1/ai-tools', 'create_contact', '{"display_name":"string","first_name":"string?","last_name":"string?","email":"string?","phone":"string?","company":"string?","job_title":"string?","notes":"string?","tags":"array?","addresses":"array?","social_links":"array?","favorite":"boolean?","source_app":"string?","source_ref":"string?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 37),
('update_contact', 'Modifie une fiche du carnet central de Mon Univers.', '/functions/v1/ai-tools', 'update_contact', '{"contact_id":"string","display_name":"string?","first_name":"string?","last_name":"string?","email":"string?","phone":"string?","company":"string?","job_title":"string?","notes":"string?","tags":"array?","addresses":"array?","social_links":"array?","favorite":"boolean?"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 38),
('archive_contact', 'Archive une fiche du carnet central sans la supprimer définitivement. La fiche reste conservée et récupérable.', '/functions/v1/ai-tools', 'archive_contact', '{"contact_id":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 39),
('restore_contact', 'Restaure une fiche précédemment archivée dans le carnet central de Mon Univers.', '/functions/v1/ai-tools', 'restore_contact', '{"contact_id":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 40),
('find_duplicate_contacts', 'Repère les contacts susceptibles d''être des doublons en comparant les adresses e-mail et les numéros de téléphone normalisés. Lecture seule.', '/functions/v1/ai-tools', 'find_duplicate_contacts', '{}'::jsonb, 'viewer+', 'read', '2.4', ARRAY['*']::text[], NULL, 41),
('merge_contacts', 'Fusionne deux fiches du carnet central : conserve la fiche principale, rassemble les informations et archive la fiche secondaire sans la supprimer. À utiliser uniquement après accord explicite.', '/functions/v1/ai-tools', 'merge_contacts', '{"keep_contact_id":"string","merge_contact_id":"string"}'::jsonb, 'user+', 'write', '2.4', ARRAY['*']::text[], NULL, 42)
on conflict (capability_key) do update set
 description=excluded.description,
 endpoint=excluded.endpoint,
 tool_name=excluded.tool_name,
 params=excluded.params,
 permission_level=excluded.permission_level,
 risk_level=excluded.risk_level,
 catalog_version=excluded.catalog_version,
 availability_scope=excluded.availability_scope,
 provider=excluded.provider,
 sort_order=excluded.sort_order,
 is_enabled=true,
 updated_at=now();
