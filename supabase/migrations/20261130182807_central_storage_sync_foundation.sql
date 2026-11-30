-- Mon Univers: metadata foundation for safe bidirectional storage synchronization.
-- File contents remain in Mon Univers private Storage buckets. This schema tracks
-- devices, sync jobs, file identities and verified replicas; it does not connect
-- to an SMB share by itself.

create table if not exists public.storage_sync_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 120),
  device_type text not null check (device_type in ('smb_storage','computer','phone','tablet','external_ssd')),
  protocol text not null check (protocol in ('smb','https_agent','cloud')),
  host text,
  share_name text,
  root_path text not null default '/',
  port integer not null default 445 check (port between 1 and 65535),
  connection_status text not null default 'unconfigured'
    check (connection_status in ('unconfigured','offline','online','needs_auth','error')),
  enabled boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (protocol <> 'smb' or (host is not null and length(btrim(host)) > 0 and share_name is not null and length(btrim(share_name)) > 0))
);
create index if not exists storage_sync_devices_owner_idx on public.storage_sync_devices(owner_id);

create table if not exists public.storage_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.storage_sync_devices(id) on delete set null,
  direction text not null check (direction in ('cloud_to_smb','smb_to_cloud','device_to_cloud','bidirectional')),
  status text not null default 'queued'
    check (status in ('queued','scanning','comparing','copying','verifying','completed','needs_review','failed','cancelled')),
  files_scanned bigint not null default 0 check (files_scanned >= 0),
  files_added bigint not null default 0 check (files_added >= 0),
  duplicates_found bigint not null default 0 check (duplicates_found >= 0),
  conflicts_found bigint not null default 0 check (conflicts_found >= 0),
  bytes_transferred bigint not null default 0 check (bytes_transferred >= 0),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object'),
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists storage_sync_jobs_owner_created_idx on public.storage_sync_jobs(owner_id, created_at desc);
create index if not exists storage_sync_jobs_device_status_idx on public.storage_sync_jobs(device_id, status);

create table if not exists public.storage_file_index (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null check (app_slug in ('mon-nuage','ma-gestion-web')),
  canonical_path text not null check (length(btrim(canonical_path)) > 0),
  file_name text not null check (length(btrim(file_name)) > 0),
  mime_type text,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  modified_at timestamptz,
  indexed_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, app_slug, canonical_path)
);
create index if not exists storage_file_index_owner_app_idx on public.storage_file_index(owner_id, app_slug);
create index if not exists storage_file_index_hash_idx on public.storage_file_index(owner_id, sha256) where sha256 is not null;

create table if not exists public.storage_file_replicas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  file_id uuid not null references public.storage_file_index(id) on delete cascade,
  target text not null check (target in ('cloud','smb')),
  device_id uuid references public.storage_sync_devices(id) on delete set null,
  bucket_id text,
  object_path text,
  relative_path text,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  replica_status text not null default 'pending'
    check (replica_status in ('pending','verified','stale','missing','error')),
  verified_at timestamptz,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (target <> 'cloud' or (bucket_id is not null and object_path is not null)),
  check (target <> 'smb' or (device_id is not null and relative_path is not null))
);
create index if not exists storage_file_replicas_file_idx on public.storage_file_replicas(owner_id, file_id);
create index if not exists storage_file_replicas_device_idx on public.storage_file_replicas(device_id, replica_status);

create table if not exists public.storage_sync_conflicts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.storage_sync_jobs(id) on delete set null,
  file_id uuid references public.storage_file_index(id) on delete set null,
  canonical_path text not null,
  conflict_kind text not null
    check (conflict_kind in ('same_path_different_content','possible_document_duplicate','concurrent_versions','metadata_mismatch')),
  cloud_sha256 text check (cloud_sha256 is null or cloud_sha256 ~ '^[0-9a-f]{64}$'),
  smb_sha256 text check (smb_sha256 is null or smb_sha256 ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending'
    check (status in ('pending','keep_both','cloud_wins','smb_wins','merged','dismissed')),
  decision_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists storage_sync_conflicts_owner_status_idx on public.storage_sync_conflicts(owner_id, status, created_at desc);

create or replace function public.touch_storage_sync_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;

do $$
declare t text;
begin
  foreach t in array array['storage_sync_devices','storage_sync_jobs','storage_file_index','storage_file_replicas'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_touch_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_storage_sync_updated_at()', t || '_touch_updated_at', t);
  end loop;
end $$;

alter table public.storage_sync_devices enable row level security;
alter table public.storage_sync_jobs enable row level security;
alter table public.storage_file_index enable row level security;
alter table public.storage_file_replicas enable row level security;
alter table public.storage_sync_conflicts enable row level security;

create policy "storage_sync_devices_owner_all" on public.storage_sync_devices
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "storage_sync_jobs_owner_all" on public.storage_sync_jobs
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "storage_file_index_authorized_app_all" on public.storage_file_index
for all to authenticated
using (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid()) and ma.slug = app_slug
  )
)
with check (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid()) and ma.slug = app_slug
      and aa.access_level in ('admin','user')
  )
);

create policy "storage_file_replicas_owner_all" on public.storage_file_replicas
for all to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.storage_file_index fi
    where fi.id = file_id and fi.owner_id = (select auth.uid())
  )
);

create policy "storage_sync_conflicts_owner_all" on public.storage_sync_conflicts
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.storage_sync_devices to authenticated;
grant select, insert, update, delete on public.storage_sync_jobs to authenticated;
grant select, insert, update, delete on public.storage_file_index to authenticated;
grant select, insert, update, delete on public.storage_file_replicas to authenticated;
grant select, insert, update, delete on public.storage_sync_conflicts to authenticated;
