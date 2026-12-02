-- Central registry expansion for NAVE, integrated Agenda and future Mon Univers applications.
-- Additive only: existing records, buckets and storage objects are preserved.

alter table public.app_records drop constraint if exists app_records_app_slug_check;
alter table public.app_preferences drop constraint if exists app_preferences_app_slug_check;

-- App slugs are now governed by managed_apps + app_access and RLS, not a hard-coded list.
-- Existing four application rows are retained unchanged.
insert into public.managed_apps (owner_id, slug, name, base_url)
select seed.owner_id, v.slug, v.name, v.base_url
from (
  select owner_id from public.managed_apps where slug='mon-nuage' order by created_at limit 1
) seed
cross join (values
 ('nave-navigateur','NAVE Navigateur','https://mon-univers.rodolphetorrestirado.com/'),
 ('nave-messagerie','NAVE Messagerie','https://mon-univers.rodolphetorrestirado.com/'),
 ('mon-univers-agenda','Agenda','https://mon-univers.rodolphetorrestirado.com/')
) as v(slug,name,base_url)
on conflict (owner_id,slug) do update
set name=excluded.name, base_url=excluded.base_url;

insert into public.app_access (app_id,user_id,access_level)
select ma.id,ma.owner_id,'admin'
from public.managed_apps ma
where ma.slug in ('nave-navigateur','nave-messagerie','mon-univers-agenda')
on conflict (app_id,user_id) do update set access_level='admin';

-- Each registered app gets a private bucket. Existing buckets and their contents remain untouched.
insert into storage.buckets(id,name,public)
select ma.slug || '-private', ma.slug || '-private', false
from public.managed_apps ma
where ma.slug in ('nave-navigateur','nave-messagerie','mon-univers-agenda')
on conflict(id) do update set public=false;

-- Generic per-app object policies. They apply to present and future registered apps.
do $$
begin
  execute 'drop policy if exists managed_app_private_select on storage.objects';
  execute 'create policy managed_app_private_select on storage.objects for select to authenticated using (
    (bucket_id like ''%-private'')
    and exists (
      select 1 from public.managed_apps ma
      join public.app_access aa on aa.app_id=ma.id
      where bucket_id=ma.slug || ''-private''
        and aa.user_id=(select auth.uid())
        and ma.owner_id=(select auth.uid())
    )
    and (storage.foldername(name))[1]=(select auth.uid())::text
  )';

  execute 'drop policy if exists managed_app_private_insert on storage.objects';
  execute 'create policy managed_app_private_insert on storage.objects for insert to authenticated with check (
    (bucket_id like ''%-private'')
    and exists (
      select 1 from public.managed_apps ma
      join public.app_access aa on aa.app_id=ma.id
      where bucket_id=ma.slug || ''-private''
        and aa.user_id=(select auth.uid())
        and ma.owner_id=(select auth.uid())
        and aa.access_level in (''admin'',''user'')
    )
    and (storage.foldername(name))[1]=(select auth.uid())::text
  )';

  execute 'drop policy if exists managed_app_private_update on storage.objects';
  execute 'create policy managed_app_private_update on storage.objects for update to authenticated using (
    (bucket_id like ''%-private'')
    and exists (
      select 1 from public.managed_apps ma
      join public.app_access aa on aa.app_id=ma.id
      where bucket_id=ma.slug || ''-private''
        and aa.user_id=(select auth.uid())
        and ma.owner_id=(select auth.uid())
        and aa.access_level in (''admin'',''user'')
    )
    and (storage.foldername(name))[1]=(select auth.uid())::text
  ) with check (
    (bucket_id like ''%-private'')
    and exists (
      select 1 from public.managed_apps ma
      join public.app_access aa on aa.app_id=ma.id
      where bucket_id=ma.slug || ''-private''
        and aa.user_id=(select auth.uid())
        and ma.owner_id=(select auth.uid())
        and aa.access_level in (''admin'',''user'')
    )
    and (storage.foldername(name))[1]=(select auth.uid())::text
  )';

  execute 'drop policy if exists managed_app_private_delete on storage.objects';
  execute 'create policy managed_app_private_delete on storage.objects for delete to authenticated using (
    (bucket_id like ''%-private'')
    and exists (
      select 1 from public.managed_apps ma
      join public.app_access aa on aa.app_id=ma.id
      where bucket_id=ma.slug || ''-private''
        and aa.user_id=(select auth.uid())
        and ma.owner_id=(select auth.uid())
        and aa.access_level=''admin''
    )
    and (storage.foldername(name))[1]=(select auth.uid())::text
  )';
end $$;

comment on table public.managed_apps is 'Registre central des applications fonctionnelles gérées par Mon Univers. Les sites de présentation ne doivent pas y être inscrits.';
comment on table public.app_access is 'Droits par utilisateur et application; source unique des autorisations des services centraux.';
