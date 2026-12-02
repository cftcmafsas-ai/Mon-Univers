do $$
begin
  if not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'ai_pending_actions'
  ) then
    create table public.ai_pending_actions (
      id uuid primary key default gen_random_uuid(),
      conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
      owner_id uuid not null references auth.users(id) on delete cascade,
      tool_name text not null,
      params jsonb not null default '{}'::jsonb,
      status text not null default 'pending'
        check (status in ('pending', 'confirmed', 'cancelled')),
      created_at timestamptz not null default now(),
      resolved_at timestamptz
    );
  end if;
end;
$$;

create index if not exists ai_pending_actions_owner_created_idx
  on public.ai_pending_actions (owner_id, created_at desc);
create index if not exists ai_pending_actions_conversation_status_idx
  on public.ai_pending_actions (conversation_id, status, created_at);

alter table public.ai_pending_actions enable row level security;

revoke all on public.ai_pending_actions from anon, authenticated;
grant select, insert, update on public.ai_pending_actions to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'ai_pending_actions'
      and policyname = 'Users manage own pending actions'
  ) then
    create policy "Users manage own pending actions"
      on public.ai_pending_actions
      for all
      to authenticated
      using (
        (select auth.uid()) = owner_id
        and exists (
          select 1 from public.ai_conversations c
          where c.id = conversation_id
            and c.owner_id = (select auth.uid())
        )
      )
      with check (
        (select auth.uid()) = owner_id
        and exists (
          select 1 from public.ai_conversations c
          where c.id = conversation_id
            and c.owner_id = (select auth.uid())
        )
      );
  end if;
end;
$$;
