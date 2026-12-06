-- FIFOU : mémoire propriétaire à trois portées et session sans expiration.
-- Migration additive : ne supprime ni ne migre aucune donnée existante.

alter table public.ai_trust_sessions
  alter column expires_at drop not null;

create table if not exists public.fifou_owner_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  discovery_status text not null default 'not_started'
    check (discovery_status in ('not_started','in_progress','completed')),
  profile_summary text not null default '',
  discovery_started_at timestamptz,
  discovery_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fifou_owner_preferences (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  scope_type text not null check (scope_type in ('global','application','folder')),
  app_slug text,
  context_id text,
  context_label text,
  preference_key text not null,
  preference_value jsonb not null,
  source text not null default 'conversation',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fifou_preference_scope_valid check (
    (scope_type = 'global' and app_slug is null and context_id is null)
    or (scope_type = 'application' and app_slug is not null and context_id is null)
    or (scope_type = 'folder' and app_slug is not null and context_id is not null)
  )
);

create unique index if not exists fifou_owner_preferences_scope_key
  on public.fifou_owner_preferences (
    owner_id, scope_type, coalesce(app_slug, ''), coalesce(context_id, ''), preference_key
  );
create index if not exists fifou_owner_preferences_lookup
  on public.fifou_owner_preferences (owner_id, is_active, scope_type, app_slug, context_id);

alter table public.fifou_owner_profiles enable row level security;
alter table public.fifou_owner_preferences enable row level security;

drop policy if exists fifou_owner_profiles_owner_all on public.fifou_owner_profiles;
create policy fifou_owner_profiles_owner_all
  on public.fifou_owner_profiles for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists fifou_owner_preferences_owner_all on public.fifou_owner_preferences;
create policy fifou_owner_preferences_owner_all
  on public.fifou_owner_preferences for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.fifou_owner_profiles to authenticated;
grant select, insert, update, delete on public.fifou_owner_preferences to authenticated;
revoke all on public.fifou_owner_profiles from anon;
revoke all on public.fifou_owner_preferences from anon;

update public.ai_capability_catalog set catalog_version = '2.5', updated_at = now() where is_enabled = true;

insert into public.ai_capability_catalog
  (capability_key, description, endpoint, tool_name, params, permission_level, risk_level, catalog_version, availability_scope, provider, sort_order, is_enabled)
values
  ('remember_preference',
   'Enregistrer une préférence ou un besoin confirmé du propriétaire à portée générale, application ou dossier.',
   '/functions/v1/ai-tools', 'remember_preference',
   '{"scope":"string","preference_key":"string","value":"string","app_slug":"string?","context_id":"string?","context_label":"string?"}'::jsonb,
   'user+', 'write', '2.5', array['*']::text[], 'fifou-core', 900, true),
  ('complete_owner_discovery',
   'Marquer comme terminé le premier échange de découverte des besoins du propriétaire.',
   '/functions/v1/ai-tools', 'complete_owner_discovery',
   '{"profile_summary":"string"}'::jsonb,
   'user+', 'write', '2.5', array['*']::text[], 'fifou-core', 901, true)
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
