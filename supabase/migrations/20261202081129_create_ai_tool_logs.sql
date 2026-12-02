create table if not exists public.ai_tool_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  tool_name text not null,
  params jsonb not null default '{}'::jsonb,
  result_status text not null check (result_status in ('success', 'error')),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  created_at timestamptz not null default now()
);

create index if not exists ai_tool_logs_owner_created_at_idx
  on public.ai_tool_logs (owner_id, created_at desc);

create index if not exists ai_tool_logs_tool_created_at_idx
  on public.ai_tool_logs (tool_name, created_at desc);

alter table public.ai_tool_logs enable row level security;

-- Les journaux sont écrits uniquement côté serveur avec la clé service_role.
revoke all on table public.ai_tool_logs from anon, authenticated;
grant select, insert, update on table public.ai_tool_logs to service_role;
