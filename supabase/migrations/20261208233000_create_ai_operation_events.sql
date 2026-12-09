-- Historique central des opérations FIFOU / Mon Univers.
-- Les événements ne contiennent que des métadonnées d'audit, jamais les paramètres métier.
create table if not exists public.ai_operation_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  source_app_slug text not null,
  app_slug text not null,
  capability_key text not null,
  route_name text not null default '',
  status text not null check (status in ('success', 'error', 'confirmation_required', 'denied', 'skipped')),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  created_at timestamptz not null default now()
);

create index if not exists ai_operation_events_owner_created_idx
  on public.ai_operation_events (owner_id, created_at desc);

create index if not exists ai_operation_events_conversation_created_idx
  on public.ai_operation_events (conversation_id, created_at desc)
  where conversation_id is not null;

create index if not exists ai_operation_events_app_created_idx
  on public.ai_operation_events (owner_id, app_slug, created_at desc);

alter table public.ai_operation_events enable row level security;

revoke all on public.ai_operation_events from anon, authenticated;
grant select on public.ai_operation_events to authenticated;
grant select, insert, update, delete on public.ai_operation_events to service_role;

drop policy if exists "Users read operation events in accessible apps" on public.ai_operation_events;
create policy "Users read operation events in accessible apps"
  on public.ai_operation_events
  for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    and (
      app_slug = 'mon-univers'
      or exists (
        select 1
        from public.app_access aa
        join public.managed_apps ma on ma.id = aa.app_id
        where aa.user_id = (select auth.uid())
          and ma.slug = ai_operation_events.app_slug
      )
    )
  );

comment on table public.ai_operation_events is
  'Journal central des opérations FIFOU/Mon Univers. Métadonnées uniquement, filtrées par propriétaire et accès applicatif.';
comment on column public.ai_operation_events.source_app_slug is
  'Application depuis laquelle la demande a été formulée.';
comment on column public.ai_operation_events.app_slug is
  'Application cible sur laquelle la capacité a été exécutée.';
comment on column public.ai_operation_events.conversation_id is
  'Conversation d’origine, si l’opération provient d’un échange conversationnel.';
