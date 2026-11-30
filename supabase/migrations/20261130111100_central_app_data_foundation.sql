-- Mon Univers: central data foundation for Mon Nuage and Ma Gestion Web.
-- Additive migration. Existing app databases and records are intentionally untouched.

create table if not exists public.app_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null check (app_slug in ('mon-nuage','ma-gestion-web')),
  module_key text not null check (length(btrim(module_key)) > 0),
  record_key text not null default gen_random_uuid()::text,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, app_slug, module_key, record_key)
);
create index if not exists app_records_owner_app_module_idx on public.app_records(owner_id, app_slug, module_key);
create index if not exists app_records_updated_at_idx on public.app_records(owner_id, updated_at desc);

create table if not exists public.app_preferences (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null check (app_slug in ('mon-nuage','ma-gestion-web')),
  preference_key text not null check (length(btrim(preference_key)) > 0),
  value jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, app_slug, preference_key)
);
create index if not exists app_preferences_owner_app_idx on public.app_preferences(owner_id, app_slug);

create or replace function public.touch_central_app_data_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;

drop trigger if exists app_records_touch_updated_at on public.app_records;
create trigger app_records_touch_updated_at before update on public.app_records
for each row execute function public.touch_central_app_data_updated_at();
drop trigger if exists app_preferences_touch_updated_at on public.app_preferences;
create trigger app_preferences_touch_updated_at before update on public.app_preferences
for each row execute function public.touch_central_app_data_updated_at();

alter table public.app_records enable row level security;
alter table public.app_preferences enable row level security;

-- A row is visible only to its owner and only through an app for which that
-- user has an app_access entry. Writes require user/admin; deletes require admin.
do $$
declare t text; p text;
begin
  foreach t in array array['app_records','app_preferences'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select_own_authorized_app', t);
    execute format('create policy %I on public.%I for select to authenticated using (
      owner_id = (select auth.uid()) and exists (
        select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%I.app_slug
      ))', t || '_select_own_authorized_app', t, t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own_authorized_app', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (
      owner_id = (select auth.uid()) and exists (
        select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%I.app_slug and aa.access_level in (''admin'',''user'')
      ))', t || '_insert_own_authorized_app', t, t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own_authorized_app', t);
    execute format('create policy %I on public.%I for update to authenticated using (
      owner_id = (select auth.uid()) and exists (
        select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%I.app_slug and aa.access_level in (''admin'',''user'')
      )) with check (
      owner_id = (select auth.uid()) and exists (
        select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%I.app_slug and aa.access_level in (''admin'',''user'')
      ))', t || '_update_own_authorized_app', t, t, t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own_authorized_app', t);
    execute format('create policy %I on public.%I for delete to authenticated using (
      owner_id = (select auth.uid()) and exists (
        select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%I.app_slug and aa.access_level=''admin''
      ))', t || '_delete_own_authorized_app', t, t);
  end loop;
end $$;

grant select, insert, update, delete on public.app_records to authenticated;
grant select, insert, update, delete on public.app_preferences to authenticated;

-- Private object stores remain separated by application and by user folder:
-- object path must start with the authenticated user's UUID.
insert into storage.buckets(id,name,public) values
 ('mon-nuage-private','mon-nuage-private',false),
 ('ma-gestion-web-private','ma-gestion-web-private',false)
on conflict(id) do update set public=false;

do $$
declare b text; a text;
begin
  foreach b in array array['mon-nuage-private','ma-gestion-web-private'] loop
    a := case when b='mon-nuage-private' then 'mon-nuage' else 'ma-gestion-web' end;
    execute format('drop policy if exists %I on storage.objects', b || '_select');
    execute format('create policy %I on storage.objects for select to authenticated using (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L))', b || '_select', b, a);
    execute format('drop policy if exists %I on storage.objects', b || '_insert');
    execute format('create policy %I on storage.objects for insert to authenticated with check (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level in (''admin'',''user'')))', b || '_insert', b, a);
    execute format('drop policy if exists %I on storage.objects', b || '_update');
    execute format('create policy %I on storage.objects for update to authenticated using (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level in (''admin'',''user'')))
      with check (bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level in (''admin'',''user'')))',
      b || '_update', b, a, b, a);
    execute format('drop policy if exists %I on storage.objects', b || '_delete');
    execute format('create policy %I on storage.objects for delete to authenticated using (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level=''admin''))', b || '_delete', b, a);
  end loop;
end $$;
