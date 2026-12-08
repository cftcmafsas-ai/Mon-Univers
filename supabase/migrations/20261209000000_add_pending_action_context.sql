alter table public.ai_pending_actions
  add column if not exists source_app_slug text not null default 'mon-univers',
  add column if not exists target_app_slug text not null default 'mon-univers',
  add column if not exists summary text;

comment on column public.ai_pending_actions.source_app_slug is
  'Application depuis laquelle le propriétaire a demandé l’opération à confirmer.';
comment on column public.ai_pending_actions.target_app_slug is
  'Application cible de l’opération en attente.';
comment on column public.ai_pending_actions.summary is
  'Résumé lisible de l’opération à confirmer, sans secrets ni contenu sensible.';
