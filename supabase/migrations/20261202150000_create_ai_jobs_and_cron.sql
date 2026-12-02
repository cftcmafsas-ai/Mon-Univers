-- Brique 4 : automatisations personnelles, historiques d'exécution et dispatcher Cron.
-- Les tables sont créées uniquement après vérification de leur présence dans information_schema.

do $$
begin
  if not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'managed_apps')
     or not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'app_access')
     or not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'ai_conversations')
     or not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'ai_messages') then
    raise exception 'Prerequis manquant : appliquer les migrations Mon Univers, ai_conversations et ai_messages avant ai_jobs.';
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'ai_jobs'
  ) then
    create table public.ai_jobs (
      id uuid primary key default gen_random_uuid(),
      owner_id uuid not null references auth.users(id) on delete cascade,
      app_id uuid not null references public.managed_apps(id) on delete cascade,
      app_slug text not null,
      title text not null check (length(btrim(title)) between 1 and 120),
      prompt text not null check (length(btrim(prompt)) between 1 and 20000),
      interval_minutes integer not null check (interval_minutes between 15 and 43200),
      enabled boolean not null default true,
      next_run_at timestamptz not null default (now() + interval '1 day'),
      last_run_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
  end if;

  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'ai_job_runs'
  ) then
    create table public.ai_job_runs (
      id uuid primary key default gen_random_uuid(),
      job_id uuid not null references public.ai_jobs(id) on delete cascade,
      owner_id uuid not null references auth.users(id) on delete cascade,
      app_id uuid not null references public.managed_apps(id) on delete cascade,
      app_slug text not null,
      conversation_id uuid references public.ai_conversations(id) on delete set null,
      status text not null default 'queued'
        check (status in ('queued', 'running', 'succeeded', 'failed', 'skipped')),
      output text,
      error_message text,
      started_at timestamptz not null default now(),
      finished_at timestamptz,
      created_at timestamptz not null default now()
    );
  end if;
end;
$$;

create index if not exists ai_jobs_due_idx
  on public.ai_jobs (enabled, next_run_at) where enabled = true;
create index if not exists ai_jobs_owner_updated_idx
  on public.ai_jobs (owner_id, updated_at desc);
create index if not exists ai_job_runs_owner_created_idx
  on public.ai_job_runs (owner_id, created_at desc);
create index if not exists ai_job_runs_job_created_idx
  on public.ai_job_runs (job_id, created_at desc);

alter table public.ai_jobs enable row level security;
alter table public.ai_job_runs enable row level security;

revoke all on public.ai_jobs from anon, authenticated;
revoke all on public.ai_job_runs from anon, authenticated;
grant select, insert, update, delete on public.ai_jobs to authenticated;
grant select on public.ai_job_runs to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_jobs'
      and policyname = 'Users manage jobs for apps they can access'
  ) then
    create policy "Users manage jobs for apps they can access"
      on public.ai_jobs for all to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (
          select 1 from public.app_access aa
          where aa.user_id = (select auth.uid())
            and aa.app_id = ai_jobs.app_id
        )
      )
      with check (
        owner_id = (select auth.uid())
        and exists (
          select 1 from public.app_access aa
          where aa.user_id = (select auth.uid())
            and aa.app_id = ai_jobs.app_id
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_job_runs'
      and policyname = 'Users read own automation runs'
  ) then
    create policy "Users read own automation runs"
      on public.ai_job_runs for select to authenticated
      using (
        owner_id = (select auth.uid())
        and exists (
          select 1 from public.app_access aa
          where aa.user_id = (select auth.uid())
            and aa.app_id = ai_job_runs.app_id
        )
      );
  end if;
end;
$$;

create or replace function public.set_ai_job_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.set_ai_job_updated_at() from public, anon, authenticated;
drop trigger if exists set_ai_jobs_updated_at on public.ai_jobs;
create trigger set_ai_jobs_updated_at
  before update on public.ai_jobs
  for each row execute function public.set_ai_job_updated_at();

-- Cron dispatch is installed after the legacy history is reconciled.
-- Cron/pg_net sont activés uniquement ici ; aucune clé privée n'est stockée dans la migration.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function public.dispatch_ai_jobs()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  runner_secret text;
begin
  select decrypted_secret
    into runner_secret
  from vault.decrypted_secrets
  where name = 'ai_jobs_runner_secret'
  limit 1;

  -- Le cron reste inactif côté réseau tant que le secret n'a pas été ajouté dans Vault.
  if runner_secret is null or length(runner_secret) < 32 then
    return;
  end if;

  perform net.http_post(
    url := 'https://lsvfgknxxbhpsgptfxwt.supabase.co/functions/v1/ai-jobs-runner',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM',
      'x-job-secret', runner_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
end;
$$;
revoke all on function public.dispatch_ai_jobs() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from cron.job where jobname = 'mon-univers-ai-jobs-dispatch'
  ) then
    perform cron.schedule(
      'mon-univers-ai-jobs-dispatch',
      '* * * * *',
      'select public.dispatch_ai_jobs();'
    );
  end if;
end;
$$;
