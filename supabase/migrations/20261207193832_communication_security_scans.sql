-- Historique central des contrôles anti-fraude et anti-malware.
-- Cette table conserve les verdicts et preuves techniques minimales, jamais les contenus dangereux.
create table if not exists public.communication_security_scans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid references public.communication_events(id) on delete set null,
  channel text not null check (channel in ('email','instant_message','phone_call','voicemail','video_call','file_share','web_link','other')),
  object_kind text not null check (object_kind in ('message','url','email_attachment','video','audio','document','image','qr_code','voice_audio','caller_identity','other')),
  object_sha256 text check (object_sha256 is null or object_sha256 ~ '^[a-f0-9]{64}$'),
  object_ref text check (object_ref is null or char_length(object_ref) <= 1024),
  scanner_name text not null default 'pending' check (char_length(scanner_name) <= 120),
  scanner_version text check (scanner_version is null or char_length(scanner_version) <= 80),
  verdict text not null default 'pending'
    check (verdict in ('pending','clean','suspicious','malicious','unknown','error')),
  risk_score numeric(5,4) check (risk_score is null or (risk_score >= 0 and risk_score <= 1)),
  detections jsonb not null default '[]'::jsonb
    check (jsonb_typeof(detections) = 'array' and octet_length(detections::text) <= 32768),
  action_taken text not null default 'none'
    check (action_taken in ('none','allow','warn','quarantine','block','reject')),
  quarantine_reason text check (quarantine_reason is null or char_length(quarantine_reason) <= 1000),
  voice_consent_status text not null default 'not_applicable'
    check (voice_consent_status in ('not_applicable','not_requested','pending','granted','denied','withdrawn')),
  model_confidence numeric(5,4) check (model_confidence is null or (model_confidence >= 0 and model_confidence <= 1)),
  scanned_at timestamptz,
  created_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 32768)
);
create index if not exists communication_security_scans_owner_time_idx
  on public.communication_security_scans(owner_id, created_at desc);
create index if not exists communication_security_scans_owner_verdict_idx
  on public.communication_security_scans(owner_id, verdict, created_at desc);
create index if not exists communication_security_scans_event_idx
  on public.communication_security_scans(owner_id, event_id)
  where event_id is not null;
create index if not exists communication_security_scans_hash_idx
  on public.communication_security_scans(owner_id, object_sha256)
  where object_sha256 is not null;

alter table public.communication_security_scans enable row level security;
revoke all on public.communication_security_scans from anon;
grant select, insert, update on public.communication_security_scans to authenticated;

drop policy if exists communication_security_scans_select_own on public.communication_security_scans;
create policy communication_security_scans_select_own on public.communication_security_scans
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists communication_security_scans_insert_own on public.communication_security_scans;
create policy communication_security_scans_insert_own on public.communication_security_scans
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and (
      event_id is null or exists (
        select 1 from public.communication_events e
        where e.id = event_id and e.owner_id = (select auth.uid())
      )
    )
  );
drop policy if exists communication_security_scans_update_own on public.communication_security_scans;
create policy communication_security_scans_update_own on public.communication_security_scans
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      event_id is null or exists (
        select 1 from public.communication_events e
        where e.id = event_id and e.owner_id = (select auth.uid())
      )
    )
  );

comment on table public.communication_security_scans is
  'Verdicts et métadonnées des contrôles de sécurité des communications : phishing, pièces jointes, contenus malveillants et risque de voix synthétique. Ne stocke ni les pièces jointes ni les empreintes biométriques vocales.';
