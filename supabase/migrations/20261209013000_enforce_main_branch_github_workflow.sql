-- FIFOU travaille directement sur main : désactivation des outils de branches et de pull requests.
update public.ai_capability_catalog
set is_enabled = false
where capability_key in ('github_create_branch', 'github_create_pull_request');

update public.ai_capability_catalog
set description = 'Crée ou modifie directement un fichier sur la branche main d''un dépôt autorisé ; relis le fichier et son SHA avant toute mise à jour.',
    params = '{"repository":"string","path":"string","branch":"string?","message":"string","content":"string"}'::jsonb
where capability_key = 'github_upsert_file';
