-- Central project/task tracker shared by Mon Univers and FIFOU.
create table if not exists public.ai_project_work_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_key text not null,
  app_slug text not null default 'global',
  task_key text not null,
  title text not null,
  description text not null default '',
  last_update_note text not null default '',
  status text not null default 'planned'
    check (status in ('planned','in_progress','blocked','completed')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  due_at timestamptz,
  completed_at timestamptz,
  source_app_slug text not null default 'mon-univers',
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_project_work_project_key_check check (length(project_key) between 1 and 80),
  constraint ai_project_work_task_key_check check (length(task_key) between 1 and 80),
  constraint ai_project_work_title_check check (length(title) between 1 and 160),
  constraint ai_project_work_description_check check (length(description) <= 4000),
  constraint ai_project_work_note_check check (length(last_update_note) <= 1000),
  constraint ai_project_work_unique unique (owner_id, project_key, app_slug, task_key),
  constraint ai_project_work_scope_check check (app_slug = 'global' or app_slug ~ '^[a-z0-9][a-z0-9_-]*$')
);

create index if not exists ai_project_work_owner_project_status_idx
  on public.ai_project_work_items (owner_id, project_key, status, updated_at desc);
create index if not exists ai_project_work_owner_scope_idx
  on public.ai_project_work_items (owner_id, app_slug, updated_at desc);

alter table public.ai_project_work_items enable row level security;
drop policy if exists ai_project_work_select_self on public.ai_project_work_items;
create policy ai_project_work_select_self on public.ai_project_work_items
  for select to authenticated using (
    (select auth.uid()) = owner_id
    and (
      (app_slug = 'global' and exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = 'mon-univers'
      ))
      or exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = ai_project_work_items.app_slug
      )
    )
  );
drop policy if exists ai_project_work_insert_self on public.ai_project_work_items;
create policy ai_project_work_insert_self on public.ai_project_work_items
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and (
      (app_slug = 'global' and exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = 'mon-univers'
          and aa.access_level in ('admin','user')
      ))
      or exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = ai_project_work_items.app_slug
          and aa.access_level in ('admin','user')
      )
    )
  );
drop policy if exists ai_project_work_update_self on public.ai_project_work_items;
create policy ai_project_work_update_self on public.ai_project_work_items
  for update to authenticated using (
    (select auth.uid()) = owner_id
    and (
      (app_slug = 'global' and exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = 'mon-univers'
          and aa.access_level in ('admin','user')
      ))
      or exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = ai_project_work_items.app_slug
          and aa.access_level in ('admin','user')
      )
    )
  )
  with check (
    (select auth.uid()) = owner_id
    and (
      (app_slug = 'global' and exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = 'mon-univers'
          and aa.access_level in ('admin','user')
      ))
      or exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = ai_project_work_items.app_slug
          and aa.access_level in ('admin','user')
      )
    )
  );
drop policy if exists ai_project_work_delete_self on public.ai_project_work_items;
create policy ai_project_work_delete_self on public.ai_project_work_items
  for delete to authenticated using (
    (select auth.uid()) = owner_id
    and (
      (app_slug = 'global' and exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = 'mon-univers'
          and aa.access_level = 'admin'
      ))
      or exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = ai_project_work_items.app_slug
          and aa.access_level = 'admin'
      )
    )
  );
grant select, insert, update, delete on public.ai_project_work_items to authenticated;

create table if not exists public.ai_project_work_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.ai_project_work_items(id) on delete cascade,
  project_key text not null,
  app_slug text not null,
  task_key text not null,
  previous_status text,
  new_status text not null
    check (new_status in ('planned','in_progress','blocked','completed')),
  note text not null default '',
  source_app_slug text not null,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_project_work_events_owner_created_idx
  on public.ai_project_work_events (owner_id, created_at desc);
alter table public.ai_project_work_events enable row level security;
drop policy if exists ai_project_work_events_select_self on public.ai_project_work_events;
create policy ai_project_work_events_select_self on public.ai_project_work_events
  for select to authenticated using (
    (select auth.uid()) = owner_id
    and (
      (app_slug = 'global' and exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = 'mon-univers'
      ))
      or exists (
        select 1 from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid()) and ma.slug = ai_project_work_events.app_slug
      )
    )
  );
grant select on public.ai_project_work_events to authenticated;
revoke insert, update, delete on public.ai_project_work_events from authenticated;

create or replace function public.track_ai_project_work_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.ai_project_work_events
      (owner_id, item_id, project_key, app_slug, task_key, previous_status, new_status, note, source_app_slug, conversation_id)
    values
      (new.owner_id, new.id, new.project_key, new.app_slug, new.task_key,
       case when tg_op = 'INSERT' then null else old.status end,
       new.status, new.last_update_note, new.source_app_slug, new.conversation_id);
  end if;
  return new;
end;
$$;
revoke all on function public.track_ai_project_work_status() from public, anon, authenticated;
drop trigger if exists track_ai_project_work_status on public.ai_project_work_items;
create trigger track_ai_project_work_status
  after insert or update of status on public.ai_project_work_items
  for each row execute function public.track_ai_project_work_status();

create or replace function public.set_ai_project_work_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at = now();
  elsif new.status <> 'completed' then
    new.completed_at = null;
  end if;
  return new;
end;
$$;
revoke all on function public.set_ai_project_work_updated_at() from public, anon, authenticated;
drop trigger if exists set_ai_project_work_updated_at on public.ai_project_work_items;
create trigger set_ai_project_work_updated_at
  before update on public.ai_project_work_items
  for each row execute function public.set_ai_project_work_updated_at();

insert into public.ai_capability_catalog
  (capability_key, description, endpoint, tool_name, params, permission_level, risk_level, catalog_version, availability_scope, is_enabled, sort_order)
values
  ('list_project_work_items', 'Consulte le suivi central des projets et tâches : éléments planifiés, en cours, bloqués et terminés, filtrés par projet et application accessible.', '/functions/v1/ai-chat', 'list_project_work_items',
   '{"project_key":"string?","app_slug":"string?","status":"string?","limit":"integer?"}'::jsonb, 'viewer+', 'read', '2.8', array['*']::text[], true, 65),
  ('manage_project_work_item', 'Met à jour automatiquement le registre interne des tâches et jalons du propriétaire (planned, in_progress, blocked, completed). Écriture limitée aux métadonnées du suivi, soumise aux permissions user+/can_create/can_update, aux périmètres applicatifs, à RLS et à la journalisation ; ne déclenche aucune action externe.', '/functions/v1/ai-chat', 'manage_project_work_item',
   '{"action":"string","project_key":"string","task_key":"string","app_slug":"string?","title":"string?","description":"string?","status":"string?","priority":"string?","due_at":"string?","note":"string?"}'::jsonb, 'user+', 'write', '2.8', array['*']::text[], true, 66)
on conflict (capability_key) do update set
  description = excluded.description,
  endpoint = excluded.endpoint,
  tool_name = excluded.tool_name,
  params = excluded.params,
  permission_level = excluded.permission_level,
  risk_level = excluded.risk_level,
  catalog_version = excluded.catalog_version,
  availability_scope = excluded.availability_scope,
  is_enabled = excluded.is_enabled,
  sort_order = excluded.sort_order;
