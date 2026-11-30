drop policy if exists mail_connections_deny_client on private.mail_connections;
create policy mail_connections_deny_client on private.mail_connections
for all to authenticated using (false) with check (false);
drop policy if exists mail_folders_deny_client on private.mail_folders;
create policy mail_folders_deny_client on private.mail_folders
for all to authenticated using (false) with check (false);