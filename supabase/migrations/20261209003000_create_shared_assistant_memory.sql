-- Durable shared memory for Mon Univers and FIFOU.
-- Existing workflow memories are migrated without changing their scope or keys.
create table if not exists public.ai_assistant_memory (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null default 'global',
  memory_type text not null default 'workflow'
    check (memory_type in ('instruction','decision','project','preference','workflow')),
  memory_key text not null,
  title text not null,
  content text not null,
  source_app_slug text not null default 'mon-univers',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_assistant_memory_scope_key_unique unique (owner_id, app_slug, memory_key),
  constraint ai_assistant_memory_scope_check check (app_slug = 'global' or app_slug ~ '^[a-z0-9][a-z0-9_-]*$'),
  constraint ai_assistant_memory_key_check check (length(memory_key) between 1 and 80),
  constraint ai_assistant_memory_title_check check (length(title) between 1 and 120),
  constraint ai_assistant_memory_content_check check (length(content) between 1 and 3000)
);

create index if not exists ai_assistant_memory_owner_scope_updated_idx
  on public.ai_assistant_memory (owner_id, app_slug, updated_at desc);

alter table public.ai_assistant_memory enable row level security;

drop policy if exists ai_assistant_memory_select_self on public.ai_assistant_memory;
create policy ai_assistant_memory_select_self
  on public.ai_assistant_memory for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists ai_assistant_memory_insert_self on public.ai_assistant_memory;
create policy ai_assistant_memory_insert_self
  on public.ai_assistant_memory for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists ai_assistant_memory_update_self on public.ai_assistant_memory;
create policy ai_assistant_memory_update_self
  on public.ai_assistant_memory for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists ai_assistant_memory_delete_self on public.ai_assistant_memory;
create policy ai_assistant_memory_delete_self
  on public.ai_assistant_memory for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.ai_assistant_memory to authenticated;

-- One-time, idempotent migration of the legacy JSON memory array.
insert into public.ai_assistant_memory
  (owner_id, app_slug, memory_type, memory_key, title, content, source_app_slug, updated_at)
select
  settings.user_id,
  coalesce(nullif(item->>'app_slug', ''), 'global'),
  'workflow',
  coalesce(
    nullif(left(item->>'workflow_key', 80), ''),
    'legacy-' || substr(md5(coalesce(item->>'title','') || '|' || coalesce(item->>'instructions','')), 1, 24)
  ),
  left(coalesce(nullif(item->>'title',''), 'Méthode importée'), 120),
  left(coalesce(nullif(item->>'instructions',''), 'Méthode conservée depuis la mémoire historique.'), 3000),
  coalesce(nullif(item->>'app_slug',''), 'mon-univers'),
  coalesce(nullif(item->>'updated_at','')::timestamptz, settings.updated_at)
from public.mon_univers_settings as settings
cross join lateral jsonb_array_elements(
  case
    when jsonb_typeof(settings.preferences->'ai_working_memory') = 'array'
      then settings.preferences->'ai_working_memory'
    else '[]'::jsonb
  end
) as item
where jsonb_typeof(item) = 'object'
  and nullif(item->>'title','') is not null
  and nullif(item->>'instructions','') is not null
on conflict (owner_id, app_slug, memory_key) do update
set title = excluded.title,
    content = excluded.content,
    updated_at = greatest(public.ai_assistant_memory.updated_at, excluded.updated_at);
