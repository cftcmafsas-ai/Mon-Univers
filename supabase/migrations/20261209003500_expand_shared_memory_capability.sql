-- Keep the database-backed capability definition aligned with TOOLS_MANIFEST.json.
update public.ai_capability_catalog
set description = 'Enregistre une consigne durable, une décision confirmée, un projet en cours, une préférence ou une méthode de travail dans la mémoire commune Mon Univers et FIFOU. Utilise une portée globale depuis Mon Univers ou la portée de l’application courante. Cette mémoire ne crée aucune autorisation.',
    params = '{"app_slug":"string?","memory_type":"string?","workflow_key":"string","title":"string","instructions":"string"}'::jsonb,
    catalog_version = '2.7',
    is_enabled = true
where capability_key = 'remember_workflow';
