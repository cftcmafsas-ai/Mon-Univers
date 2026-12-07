-- Fondation de l'historique unifié des communications de Mon Univers.
-- Les courriels restent dans mail_messages ; cette table est un index d'activité
-- et ne duplique pas leur contenu ni leurs pièces jointes.
create table if not exists public.communication_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in (
    'phone_call','video_call','voicemail','instant_message','sms','rcs',
    'email','social_message','file_share','other'
  )),
  event_type text not null check (event_type in (
    'call','missed_call','message','email','voicemail','transcription',
    'summary','file_shared','call_transfer','delivery_status','other'
  )),
  direction text not null default 'system'
    check (direction in ('incoming','outgoing','internal','system')),
  status text not null default 'recorded'
    check (status in ('recorded','queued','sent','delivered','read','missed','rejected','failed','archived')),
  occurred_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  subject text not null default '' check (char_length(subject) <= 500),
  preview text not null default '' check (char_length(preview) <= 2000),
  body_text text not null default '' check (char_length(body_text) <= 100000),
  original_language text check (original_language is null or char_length(original_language) <= 20),
  translated_text text not null default '' check (char_length(translated_text) <= 100000),
  translated_language text check (translated_language is null or char_length(translated_language) <= 20),
  transcript_text text not null default '' check (char_length(transcript_text) <= 100000),
  summary_text text not null default '' check (char_length(summary_text) <= 20000),
  source_app text not null default 'mon-univers' check (char_length(source_app) <= 80),
  source_provider text not null default 'internal' check (char_length(source_provider) <= 100),
  source_ref text check (source_ref is null or char_length(source_ref) <= 500),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 65536),
  recording_consent_status text not null default 'not_applicable'
    check (recording_consent_status in ('not_applicable','pending','granted','denied','withdrawn','unknown')),
  recording_storage_path text check (recording_storage_path is null or char_length(recording_storage_path) <= 1024),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists communication_events_owner_time_idx
  on public.communication_events(owner_id, occurred_at desc);
create index if not exists communication_events_owner_channel_time_idx
  on public.communication_events(owner_id, channel, occurred_at desc);
create index if not exists communication_events_owner_type_time_idx
  on public.communication_events(owner_id, event_type, occurred_at desc);
create unique index if not exists communication_events_source_unique_idx
  on public.communication_events(owner_id, source_app, source_provider, source_ref);

create table if not exists public.communication_event_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.communication_events(id) on delete cascade,
  contact_id uuid not null references public.central_contacts(id) on delete restrict,
  participant_role text not null default 'participant'
    check (participant_role in ('sender','recipient','caller','callee','participant','mentioned')),
  created_at timestamptz not null default now(),
  unique (event_id, contact_id, participant_role)
);
create index if not exists communication_event_contacts_contact_idx
  on public.communication_event_contacts(owner_id, contact_id, created_at desc);
create index if not exists communication_event_contacts_event_idx
  on public.communication_event_contacts(owner_id, event_id);

create table if not exists public.communication_attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.communication_events(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  storage_bucket text not null default 'mon-univers'
    check (storage_bucket = 'mon-univers'),
  storage_path text check (storage_path is null or char_length(storage_path) <= 1024),
  source_kind text not null default 'storage_object'
    check (source_kind in ('storage_object','mail_attachment','provider_reference')),
  source_mail_attachment_id uuid references public.mail_attachments(id) on delete restrict,
  source_ref text check (source_ref is null or char_length(source_ref) <= 500),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (source_kind = 'mail_attachment' and source_mail_attachment_id is not null)
    or source_kind <> 'mail_attachment'
  )
);
create index if not exists communication_attachments_event_idx
  on public.communication_attachments(owner_id, event_id, created_at desc);
create index if not exists communication_attachments_source_mail_idx
  on public.communication_attachments(owner_id, source_mail_attachment_id)
  where source_mail_attachment_id is not null;

drop trigger if exists communication_events_touch_updated_at on public.communication_events;
create trigger communication_events_touch_updated_at
  before update on public.communication_events
  for each row execute function public.touch_central_app_data_updated_at();

alter table public.communication_events enable row level security;
alter table public.communication_event_contacts enable row level security;
alter table public.communication_attachments enable row level security;

revoke all on public.communication_events from anon;
revoke all on public.communication_event_contacts from anon;
revoke all on public.communication_attachments from anon;
grant select, insert, update on public.communication_events to authenticated;
grant select, insert, delete on public.communication_event_contacts to authenticated;
grant select, insert, update on public.communication_attachments to authenticated;

drop policy if exists communication_events_select_own on public.communication_events;
create policy communication_events_select_own on public.communication_events
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists communication_events_insert_own on public.communication_events;
create policy communication_events_insert_own on public.communication_events
  for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists communication_events_update_own on public.communication_events;
create policy communication_events_update_own on public.communication_events
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists communication_event_contacts_select_own on public.communication_event_contacts;
create policy communication_event_contacts_select_own on public.communication_event_contacts
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists communication_event_contacts_insert_own on public.communication_event_contacts;
create policy communication_event_contacts_insert_own on public.communication_event_contacts
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.communication_events e
      where e.id = event_id and e.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.central_contacts c
      where c.id = contact_id and c.owner_id = (select auth.uid()) and c.archived_at is null
    )
  );
drop policy if exists communication_event_contacts_delete_own on public.communication_event_contacts;
create policy communication_event_contacts_delete_own on public.communication_event_contacts
  for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists communication_attachments_select_own on public.communication_attachments;
create policy communication_attachments_select_own on public.communication_attachments
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists communication_attachments_insert_own on public.communication_attachments;
create policy communication_attachments_insert_own on public.communication_attachments
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.communication_events e
      where e.id = event_id and e.owner_id = (select auth.uid())
    )
    and (
      source_mail_attachment_id is null
      or exists (
        select 1 from public.mail_attachments a
        where a.id = source_mail_attachment_id and a.owner_id = (select auth.uid())
      )
    )
  );
drop policy if exists communication_attachments_update_own on public.communication_attachments;
create policy communication_attachments_update_own on public.communication_attachments
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.communication_events e
      where e.id = event_id and e.owner_id = (select auth.uid())
    )
    and (
      source_mail_attachment_id is null
      or exists (
        select 1 from public.mail_attachments a
        where a.id = source_mail_attachment_id and a.owner_id = (select auth.uid())
      )
    )
  );

comment on table public.communication_events is
  'Index central des événements Téléphone, Messages, e-mails, vocaux et partages. Les messages e-mail restent dans mail_messages et sont référencés sans duplication.';
comment on table public.communication_event_contacts is
  'Association multi-contact entre les événements de communication et le carnet central central_contacts.';
comment on table public.communication_attachments is
  'Références des pièces jointes dans le stockage privé central mon-univers ; ne stocke pas de copie binaire.';
