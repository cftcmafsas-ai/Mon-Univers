create table if not exists public.mon_univers_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint mon_univers_settings_preferences_object
    check (jsonb_typeof(preferences) = 'object')
);

alter table public.mon_univers_settings enable row level security;

drop policy if exists mon_univers_settings_select_self on public.mon_univers_settings;
create policy mon_univers_settings_select_self
  on public.mon_univers_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists mon_univers_settings_insert_self on public.mon_univers_settings;
create policy mon_univers_settings_insert_self
  on public.mon_univers_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists mon_univers_settings_update_self on public.mon_univers_settings;
create policy mon_univers_settings_update_self
  on public.mon_univers_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists mon_univers_settings_delete_self on public.mon_univers_settings;
create policy mon_univers_settings_delete_self
  on public.mon_univers_settings
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.mon_univers_settings to authenticated;
