-- Central document intelligence, dynamic categories, extraction provenance and safe duplicate cleanup.
-- Applied to the central Mon Univers project as migration 20261211071335.
create table if not exists public.document_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.document_categories(id) on delete set null,
  category_key text not null,
  label text not null,
  description text not null default '',
  origin text not null default 'automatic' check (origin in ('automatic','manual','system')),
  status text not null default 'provisional' check (status in ('provisional','active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_categories_key_nonempty check (length(btrim(category_key)) > 0),
  constraint document_categories_label_nonempty check (length(btrim(label)) > 0),
  constraint document_categories_owner_key_unique unique(owner_id, category_key)
);

create table if not exists public.central_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_file_id uuid references public.storage_file_index(id) on delete set null,
  source_app text not null,
  source_ref text,
  original_name text not null,
  mime_type text,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[a-fA-F0-9]{64}$'),
  processing_status text not null default 'queued'
    check (processing_status in ('queued','extracting','needs_review','completed','unsupported','failed')),
  extraction_version integer not null default 1,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint central_documents_name_nonempty check (length(btrim(original_name)) > 0),
  constraint central_documents_source_nonempty check (length(btrim(source_app)) > 0),
  constraint central_documents_storage_file_unique unique(owner_id, storage_file_id)
);

create unique index if not exists central_documents_source_ref_unique
  on public.central_documents(owner_id, source_app, source_ref)
  where source_ref is not null;
create index if not exists central_documents_owner_status_idx
  on public.central_documents(owner_id, processing_status, created_at desc);
create index if not exists central_documents_owner_sha_idx
  on public.central_documents(owner_id, sha256) where sha256 is not null;

create table if not exists public.document_facts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.central_documents(id) on delete cascade,
  category_id uuid references public.document_categories(id) on delete set null,
  fact_type text not null,
  fact_key text not null,
  fact_value jsonb not null,
  confidence numeric(5,4) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  verification_status text not null default 'unconfirmed'
    check (verification_status in ('extracted','verified','unconfirmed')),
  source_location jsonb not null default '{}'::jsonb check (jsonb_typeof(source_location) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_facts_key_nonempty check (length(btrim(fact_key)) > 0)
);
create index if not exists document_facts_document_idx on public.document_facts(owner_id, document_id);
create index if not exists document_facts_category_idx on public.document_facts(owner_id, category_id);

create table if not exists public.document_category_assignments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.central_documents(id) on delete cascade,
  category_id uuid not null references public.document_categories(id) on delete cascade,
  confidence numeric(5,4) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  assignment_reason text not null default '',
  created_at timestamptz not null default now(),
  unique(document_id, category_id)
);

create table if not exists public.document_duplicate_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  sha256 text not null check (sha256 ~ '^[a-fA-F0-9]{64}$'),
  size_bytes bigint not null check (size_bytes >= 0),
  canonical_file_id uuid not null references public.storage_file_index(id) on delete restrict,
  duplicate_file_ids uuid[] not null default '{}',
  status text not null default 'detected'
    check (status in ('detected','cleanup_queued','cleaned','needs_review','dismissed')),
  detection_method text not null default 'sha256_exact',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, sha256, size_bytes),
  check (not (canonical_file_id = any(duplicate_file_ids)))
);

create table if not exists public.document_duplicate_actions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  duplicate_group_id uuid not null references public.document_duplicate_groups(id) on delete cascade,
  canonical_file_id uuid not null references public.storage_file_index(id) on delete restrict,
  duplicate_file_id uuid not null references public.storage_file_index(id) on delete restrict,
  bucket_id text,
  object_path text,
  status text not null default 'queued'
    check (status in ('queued','removed','failed','skipped','retained')),
  action_note text not null default '',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(duplicate_group_id, duplicate_file_id),
  check (canonical_file_id <> duplicate_file_id)
);

create table if not exists public.document_processing_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.central_documents(id) on delete set null,
  event_type text not null,
  status text not null default 'completed',
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists document_processing_events_owner_created_idx
  on public.document_processing_events(owner_id, created_at desc);

alter table public.document_categories enable row level security;
alter table public.central_documents enable row level security;
alter table public.document_facts enable row level security;
alter table public.document_category_assignments enable row level security;
alter table public.document_duplicate_groups enable row level security;
alter table public.document_duplicate_actions enable row level security;
alter table public.document_processing_events enable row level security;

drop policy if exists document_categories_owner_all on public.document_categories;
create policy document_categories_owner_all on public.document_categories for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists central_documents_owner_all on public.central_documents;
create policy central_documents_owner_all on public.central_documents for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists document_facts_owner_all on public.document_facts;
create policy document_facts_owner_all on public.document_facts for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists document_category_assignments_owner_all on public.document_category_assignments;
create policy document_category_assignments_owner_all on public.document_category_assignments for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists document_duplicate_groups_owner_read on public.document_duplicate_groups;
create policy document_duplicate_groups_owner_read on public.document_duplicate_groups for select to authenticated
  using ((select auth.uid()) = owner_id);
drop policy if exists document_duplicate_actions_owner_read on public.document_duplicate_actions;
create policy document_duplicate_actions_owner_read on public.document_duplicate_actions for select to authenticated
  using ((select auth.uid()) = owner_id);
drop policy if exists document_processing_events_owner_read on public.document_processing_events;
create policy document_processing_events_owner_read on public.document_processing_events for select to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.document_categories to authenticated;
grant select, insert, update, delete on public.central_documents to authenticated;
grant select, insert, update, delete on public.document_facts to authenticated;
grant select, insert, update, delete on public.document_category_assignments to authenticated;
grant select on public.document_duplicate_groups to authenticated;
grant select on public.document_duplicate_actions to authenticated;
grant select on public.document_processing_events to authenticated;
