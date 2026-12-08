-- Mailbox synchronization writes synchronized state and messages to the workspace.
-- It must not be exposed as a viewer-only, read-only capability.
update public.ai_capability_catalog
set permission_level = 'user+',
    risk_level = 'write',
    updated_at = now()
where capability_key = 'sync_mail_account';

do $$
begin
  if not exists (
    select 1
    from public.ai_capability_catalog
    where capability_key = 'sync_mail_account'
      and permission_level = 'user+'
      and risk_level = 'write'
  ) then
    raise exception 'sync_mail_account capability is missing or could not be updated';
  end if;
end;
$$;
