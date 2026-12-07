-- Autorisations granulaires par service, gouvernées depuis Mon Univers.
-- Aucune application ne reçoit d'accès implicite aux communications.
create table if not exists public.app_service_permissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null check (app_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(app_slug) <= 80),
  service_scope text not null check (service_scope in (
    'communications.read',
    'communications.write',
    'contacts.read',
    'contacts.write',
    'security_scans.read',
    'security_scans.write'
  )),
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (owner_id, app_slug, service_scope)
);
create index if not exists app_service_permissions_active_idx
  on public.app_service_permissions(owner_id, app_slug, service_scope)
  where revoked_at is null;

alter table public.app_service_permissions enable row level security;
revoke all on public.app_service_permissions from anon;
revoke insert, update, delete on public.app_service_permissions from authenticated;
grant select on public.app_service_permissions to authenticated;
drop policy if exists app_service_permissions_read_own on public.app_service_permissions;
create policy app_service_permissions_read_own on public.app_service_permissions
  for select to authenticated using (owner_id = (select auth.uid()));

-- Enregistrer Mon Univers comme application centrale sans modifier les applications existantes.
insert into public.managed_apps(owner_id, slug, name, base_url)
select owner_id, 'mon-univers', 'Mon Univers', 'https://mon-univers.rodolphetorrestirado.com/'
from public.managed_apps
where slug = 'mon-univers-agenda'
limit 1
on conflict (owner_id, slug) do update
set name = excluded.name, base_url = excluded.base_url;

insert into public.app_access(app_id, user_id, access_level)
select id, owner_id, 'admin'
from public.managed_apps
where slug = 'mon-univers'
on conflict (app_id, user_id) do update set access_level = 'admin';

-- Seul Mon Univers reçoit initialement les droits de lecture/écriture des communications.
insert into public.app_service_permissions(owner_id, app_slug, service_scope, granted_by)
select owner_id, 'mon-univers', scope, owner_id
from public.managed_apps
cross join (values ('communications.read'), ('communications.write')) as scopes(scope)
where slug = 'mon-univers'
on conflict (owner_id, app_slug, service_scope) do update
set revoked_at = null, granted_by = excluded.granted_by, granted_at = now();

comment on table public.app_service_permissions is
  'Droits de service explicites par application. Mon Univers gouverne les autorisations ; aucune application ne reçoit de portée implicite.';
