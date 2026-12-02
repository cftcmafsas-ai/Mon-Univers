-- Ajoute la séparation personnelle/professionnelle aux tables privées de messagerie.
-- Certaines bases historiques exposent encore des tables mail_* publiques et n'ont pas
-- les tables privées prévues par mailbox_central_foundation. Dans ce cas, cette migration
-- est volontairement sans effet plutôt que de modifier des tables publiques différentes.

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'private' and table_name = 'mail_connections'
  ) then
    execute 'alter table private.mail_connections add column if not exists mailbox_type text not null default ''personal''';
    if not exists (
      select 1 from pg_constraint
      where conname = 'mail_connections_mailbox_type_check'
        and conrelid = 'private.mail_connections'::regclass
    ) then
      execute 'alter table private.mail_connections add constraint mail_connections_mailbox_type_check check (mailbox_type in (''personal'',''professional''))';
    end if;
    execute 'drop index if exists private.mail_connections_owner_provider_email_uidx';
    execute 'create unique index if not exists mail_connections_owner_provider_type_email_uidx on private.mail_connections (owner_id, provider, mailbox_type, lower(account_email))';
    execute 'create index if not exists mail_connections_owner_type_status_idx on private.mail_connections (owner_id, mailbox_type, connection_status)';
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'private' and table_name = 'mail_folders'
  ) then
    execute 'alter table private.mail_folders add column if not exists mailbox_type text not null default ''personal''';
    if not exists (
      select 1 from pg_constraint
      where conname = 'mail_folders_mailbox_type_check'
        and conrelid = 'private.mail_folders'::regclass
    ) then
      execute 'alter table private.mail_folders add constraint mail_folders_mailbox_type_check check (mailbox_type in (''personal'',''professional''))';
    end if;
    execute 'create index if not exists mail_folders_owner_type_connection_order_idx on private.mail_folders (owner_id, mailbox_type, connection_id, sort_order)';
  end if;
end;
$$;
