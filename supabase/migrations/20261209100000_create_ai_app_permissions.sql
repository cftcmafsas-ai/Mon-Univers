-- Autorisations FIFOU par application, gouvernées par Mon Univers.
-- Les propriétaires des applications reçoivent les droits complets de leur propre assistant.
-- Les droits d'un autre utilisateur ne sont jamais déduits de cette ligne.
create table if not exists public.ai_app_permissions (
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null check (app_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(app_slug) <= 80),
  enabled boolean not null default false,
  can_read boolean not null default false,
  can_create boolean not null default false,
  can_update boolean not null default false,
  can_delete boolean not null default false,
  can_send boolean not null default false,
  can_publish boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, app_slug)
);

alter table public.ai_app_permissions enable row level security;
revoke all on public.ai_app_permissions from anon, authenticated;
grant select, insert, update, delete on public.ai_app_permissions to service_role;

comment on table public.ai_app_permissions is
'Permissions FIFOU par application. Le moteur serveur les vérifie avant chaque appel d’outil. Les secrets et les permissions ne sont jamais exposés au navigateur.';

-- Initialisation des droits du propriétaire de chaque application enregistrée.
-- Les autres comptes et applications ne reçoivent aucun droit implicite.
insert into public.ai_app_permissions (
  owner_id, app_slug, enabled,
  can_read, can_create, can_update, can_delete, can_send, can_publish
)
select
  app.owner_id, app.slug, true,
  true, true, true, true, true, true
from public.managed_apps as app
where app.owner_id is not null
on conflict (owner_id, app_slug) do nothing;
