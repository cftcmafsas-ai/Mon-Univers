create table if not exists private.mail_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references private.mail_connections(id) on delete cascade,
  provider_message_id text not null,
  provider_thread_id text,
  folder_name text not null default 'INBOX',
  subject text not null default '',
  from_name text,
  from_email text not null default '',
  to_addresses jsonb not null default '[]'::jsonb check (jsonb_typeof(to_addresses) = 'array'),
  cc_addresses jsonb not null default '[]'::jsonb check (jsonb_typeof(cc_addresses) = 'array'),
  preview text not null default '',
  body_text text not null default '',
  received_at timestamptz,
  sent_at timestamptz,
  is_read boolean not null default false,
  is_starred boolean not null default false,
  has_attachments boolean not null default false,
  provider_labels text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (connection_id, provider_message_id)
);
create index if not exists mail_messages_owner_received_idx on private.mail_messages (owner_id, received_at desc nulls last);
create index if not exists mail_messages_connection_folder_received_idx on private.mail_messages (connection_id, folder_name, received_at desc nulls last);
create index if not exists mail_messages_owner_unread_idx on private.mail_messages (owner_id, received_at desc nulls last) where is_read = false;
create table if not exists private.mail_attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references private.mail_messages(id) on delete cascade,
  file_name text not null,
  mime_type text,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  storage_bucket text,
  storage_path text,
  content_id text,
  is_inline boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists mail_attachments_message_idx on private.mail_attachments (owner_id, message_id);
create table if not exists private.mail_sync_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references private.mail_connections(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','running','completed','partial','failed')),
  messages_scanned integer not null default 0 check (messages_scanned >= 0),
  messages_added integer not null default 0 check (messages_added >= 0),
  folders_scanned integer not null default 0 check (folders_scanned >= 0),
  error_code text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists mail_sync_runs_owner_started_idx on private.mail_sync_runs (owner_id, started_at desc);
create table if not exists private.mail_oauth_states (
  state_hash text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gmail','microsoft')),
  mailbox_type text not null check (mailbox_type in ('personal','professional')),
  code_verifier text not null,
  redirect_uri text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mail_oauth_states_expiry_idx on private.mail_oauth_states (expires_at);
alter table private.mail_messages enable row level security;
alter table private.mail_attachments enable row level security;
alter table private.mail_sync_runs enable row level security;
alter table private.mail_oauth_states enable row level security;
drop policy if exists mail_messages_deny_client on private.mail_messages;
create policy mail_messages_deny_client on private.mail_messages for all to authenticated using (false) with check (false);
drop policy if exists mail_attachments_deny_client on private.mail_attachments;
create policy mail_attachments_deny_client on private.mail_attachments for all to authenticated using (false) with check (false);
drop policy if exists mail_sync_runs_deny_client on private.mail_sync_runs;
create policy mail_sync_runs_deny_client on private.mail_sync_runs for all to authenticated using (false) with check (false);
drop policy if exists mail_oauth_states_deny_client on private.mail_oauth_states;
create policy mail_oauth_states_deny_client on private.mail_oauth_states for all to authenticated using (false) with check (false);
revoke all on all tables in schema private from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema private to service_role;
alter default privileges in schema private revoke all on tables from public, anon, authenticated;