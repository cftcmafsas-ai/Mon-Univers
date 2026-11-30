alter table private.mail_connections
  add column if not exists mailbox_type text not null default 'personal';
alter table private.mail_folders
  add column if not exists mailbox_type text not null default 'personal';
do $$
begin
  if not exists (select 1 from pg_constraint where conname='mail_connections_mailbox_type_check' and conrelid='private.mail_connections'::regclass) then
    alter table private.mail_connections add constraint mail_connections_mailbox_type_check check (mailbox_type in ('personal','professional'));
  end if;
  if not exists (select 1 from pg_constraint where conname='mail_folders_mailbox_type_check' and conrelid='private.mail_folders'::regclass) then
    alter table private.mail_folders add constraint mail_folders_mailbox_type_check check (mailbox_type in ('personal','professional'));
  end if;
end $$;
drop index if exists private.mail_connections_owner_provider_email_uidx;
create unique index if not exists mail_connections_owner_provider_type_email_uidx
  on private.mail_connections (owner_id, provider, mailbox_type, lower(account_email));
create index if not exists mail_connections_owner_type_status_idx
  on private.mail_connections (owner_id, mailbox_type, connection_status);
create index if not exists mail_folders_owner_type_connection_order_idx
  on private.mail_folders (owner_id, mailbox_type, connection_id, sort_order);
