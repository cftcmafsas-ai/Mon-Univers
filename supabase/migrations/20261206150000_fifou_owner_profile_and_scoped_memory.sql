-- FIFOU central owner profile and scoped preference memory.
-- Additive prototype migration; do not apply to production until reviewed.

create table if not exists public.fifou_owner_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  onboarding_status text not null default 'not_started'
    check (onboarding_status in ('not_started','in_progress','completed','paused')),
  preferred_interaction text not null default 'oral'
    check (preferred_interaction in ('oral','written','both')),
  onboarding_started_at timestamptz,
  onboarding_completed_at timestamptz,
  profile_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fifou_preferences (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  scope_type text not null check (scope_type in ('global','app','folder')),
  scope_key text not null default '',
  preference_key text not null,
  preference_value jsonb not null,
  source text not null default 'owner'
    check (source in ('owner','confirmed_by_owner','imported')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fifou_preferences_scope_key_check check (
    (scope_type = 'global' and scope_key = '') or
    (scope_type in ('app','folder') and length(trim(scope_key)) > 0)
  ),
  constraint fifou_preferences_owner_scope_key_unique
    unique (owner_id, scope_type, scope_key, preference_key)
);

create index if not exists fifou_preferences_owner_active_idx
  on public.fifou_preferences (owner_id, is_active, scope_type, scope_key);

alter table public.fifou_owner_profiles enable row level security;
alter table public.fifou_preferences enable row level security;

revoke all on public.fifou_owner_profiles from anon, authenticated;
revoke all on public.fifou_preferences from anon, authenticated;
grant select, insert, update, delete on public.fifou_owner_profiles to authenticated;
grant select, insert, update, delete on public.fifou_preferences to authenticated;

 drop policy if exists fifou_owner_profiles_owner_all on public.fifou_owner_profiles;
create policy fifou_owner_profiles_owner_all on public.fifou_owner_profiles
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

 drop policy if exists fifou_preferences_owner_all on public.fifou_preferences;
create policy fifou_preferences_owner_all on public.fifou_preferences
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
