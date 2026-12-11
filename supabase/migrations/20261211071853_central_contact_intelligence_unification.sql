-- Unification de Contact Intelligent dans le socle central Mon Univers.
-- Les fiches, interactions et pièces jointes utilisent les identifiants centraux.
-- Aucun stockage parallèle ni aucune suppression de données existantes.

alter table public.central_contacts
  add column if not exists photo_file_id uuid references public.storage_file_index(id) on delete set null,
  add column if not exists relationship_type text,
  add column if not exists custom_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(custom_fields) = 'object');

create table if not exists public.central_contact_sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact_id uuid not null references public.central_contacts(id) on delete cascade,
  source_app text not null,
  source_ref text not null,
  source_updated_at timestamptz,
  last_seen_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint central_contact_sources_app_nonempty check (length(btrim(source_app)) > 0),
  constraint central_contact_sources_ref_nonempty check (length(btrim(source_ref)) > 0),
  unique(owner_id, source_app, source_ref)
);
create index if not exists central_contact_sources_contact_idx
  on public.central_contact_sources(owner_id, contact_id);

create table if not exists public.central_contact_interactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact_id uuid not null references public.central_contacts(id) on delete cascade,
  interaction_type text not null,
  direction text check (direction is null or direction in ('incoming','outgoing','internal','unknown')),
  status text,
  subject text,
  summary text not null default '',
  occurred_at timestamptz not null default now(),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  source_app text,
  source_ref text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint central_contact_interactions_type_nonempty check (length(btrim(interaction_type)) > 0)
);
create index if not exists central_contact_interactions_timeline_idx
  on public.central_contact_interactions(owner_id, contact_id, occurred_at desc);
create unique index if not exists central_contact_interactions_source_unique
  on public.central_contact_interactions(owner_id, source_app, source_ref)
  where source_app is not null and source_ref is not null;

create table if not exists public.central_contact_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact_id uuid not null references public.central_contacts(id) on delete cascade,
  document_id uuid not null references public.central_documents(id) on delete cascade,
  interaction_id uuid references public.central_contact_interactions(id) on delete set null,
  relation_type text not null default 'attachment',
  created_at timestamptz not null default now(),
  unique(owner_id, contact_id, document_id, relation_type)
);
create index if not exists central_contact_documents_contact_idx
  on public.central_contact_documents(owner_id, contact_id, created_at desc);

create table if not exists public.central_contact_merge_history (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kept_contact_id uuid not null references public.central_contacts(id) on delete restrict,
  merged_contact_id uuid not null,
  merged_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(merged_snapshot) = 'object'),
  merge_reason text not null default 'manual_or_verified_duplicate',
  created_at timestamptz not null default now(),
  check (kept_contact_id <> merged_contact_id)
);

alter table public.central_contact_sources enable row level security;
alter table public.central_contact_interactions enable row level security;
alter table public.central_contact_documents enable row level security;
alter table public.central_contact_merge_history enable row level security;

drop policy if exists central_contact_sources_owner_all on public.central_contact_sources;
create policy central_contact_sources_owner_all on public.central_contact_sources
  for all to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
drop policy if exists central_contact_interactions_owner_all on public.central_contact_interactions;
create policy central_contact_interactions_owner_all on public.central_contact_interactions
  for all to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
drop policy if exists central_contact_documents_owner_all on public.central_contact_documents;
create policy central_contact_documents_owner_all on public.central_contact_documents
  for all to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
drop policy if exists central_contact_merge_history_owner_read on public.central_contact_merge_history;
create policy central_contact_merge_history_owner_read on public.central_contact_merge_history
  for select to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.central_contact_sources to authenticated;
grant select, insert, update, delete on public.central_contact_interactions to authenticated;
grant select, insert, update, delete on public.central_contact_documents to authenticated;
grant select on public.central_contact_merge_history to authenticated;

drop trigger if exists central_contact_sources_touch_updated_at on public.central_contact_sources;
create trigger central_contact_sources_touch_updated_at before update on public.central_contact_sources
  for each row execute function public.touch_central_app_data_updated_at();
drop trigger if exists central_contact_interactions_touch_updated_at on public.central_contact_interactions;
create trigger central_contact_interactions_touch_updated_at before update on public.central_contact_interactions
  for each row execute function public.touch_central_app_data_updated_at();

comment on table public.central_contacts is
  'Fiches de contacts uniques et partagées par toutes les applications autorisées de Mon Univers.';
comment on table public.central_contact_interactions is
  'Historique relationnel centralisé : appels, messages, e-mails, rendez-vous et notes, avec provenance applicative.';
comment on table public.central_contact_documents is
  'Liens entre contacts, documents du stockage central et interactions; les fichiers binaires restent dans le stockage central.';
comment on table public.central_contact_sources is
  'Identifiants externes permettant de relier une même personne entre les applications sans créer de fiches en double.';
