create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.mail_connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gmail','microsoft','yahoo','icloud','imap')),
  account_email text not null check (length(btrim(account_email)) between 3 and 320),
  display_name text,
  connection_status text not null default 'pending' check (connection_status in ('pending','connected','reauthorization_required','error','disconnected')),
  encrypted_credentials bytea,
  encryption_key_version smallint,
  scopes text[] not null default '{}',
  access_token_expires_at timestamptz,
  last_successful_sync_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mail_connections_credentials_pair check (
    (encrypted_credentials is null and encryption_key_version is null)
    or (encrypted_credentials is not null and encryption_key_version is not null)
  )
);

create unique index if not exists mail_connections_owner_provider_email_uidx
  on private.mail_connections (owner_id, provider, lower(account_email));
create index if not exists mail_connections_owner_status_idx
  on private.mail_connections (owner_id, connection_status);

create table if not exists private.mail_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid references private.mail_connections(id) on delete cascade,
  folder_name text not null check (length(btrim(folder_name)) between 1 and 80),
  parent_id uuid references private.mail_folders(id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mail_folders_not_self_parent check (parent_id is null or parent_id <> id)
);
create index if not exists mail_folders_owner_connection_order_idx
  on private.mail_folders (owner_id, connection_id, sort_order);

alter table private.mail_connections enable row level security;
alter table private.mail_folders enable row level security;

revoke all on all tables in schema private from public, anon, authenticated;
grant select, insert, update, delete on private.mail_connections, private.mail_folders to service_role;
alter default privileges in schema private revoke all on tables from public, anon, authenticated;