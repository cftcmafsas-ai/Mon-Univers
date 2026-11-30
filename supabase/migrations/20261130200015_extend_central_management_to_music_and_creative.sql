-- Extend Mon Univers central administration to the four managed applications.
-- Existing app data is untouched; each application's rows and objects remain isolated.
alter table public.app_records drop constraint if exists app_records_app_slug_check;
alter table public.app_records add constraint app_records_app_slug_check
  check (app_slug in ('mon-nuage','ma-gestion-web','ma-musique','espace-creatif'));

alter table public.app_preferences drop constraint if exists app_preferences_app_slug_check;
alter table public.app_preferences add constraint app_preferences_app_slug_check
  check (app_slug in ('mon-nuage','ma-gestion-web','ma-musique','espace-creatif'));

alter table public.storage_file_index drop constraint if exists storage_file_index_app_slug_check;
alter table public.storage_file_index add constraint storage_file_index_app_slug_check
  check (app_slug in ('mon-nuage','ma-gestion-web','ma-musique','espace-creatif'));

insert into public.managed_apps(owner_id,slug,name,base_url)
values
 ('c368301e-472b-4105-9604-727de4567252','ma-musique','Ma Musique',null),
 ('c368301e-472b-4105-9604-727de4567252','espace-creatif','Espace Créatif','https://espace-creatif.rodolphetorrestirado.com/')
on conflict(owner_id,slug) do update set
 name=excluded.name,
 base_url=coalesce(excluded.base_url,public.managed_apps.base_url);

insert into public.app_access(app_id,user_id,access_level)
select id,'c368301e-472b-4105-9604-727de4567252','admin'
from public.managed_apps
where owner_id='c368301e-472b-4105-9604-727de4567252'
  and slug in ('ma-musique','espace-creatif')
on conflict(app_id,user_id) do update set access_level='admin';

insert into storage.buckets(id,name,public) values
 ('ma-musique-private','ma-musique-private',false),
 ('espace-creatif-private','espace-creatif-private',false)
on conflict(id) do update set public=false;

do $$
declare b text; a text;
begin
  foreach b in array array['ma-musique-private','espace-creatif-private'] loop
    a := case when b='ma-musique-private' then 'ma-musique' else 'espace-creatif' end;

    execute format('drop policy if exists %I on storage.objects', b || '_select');
    execute format('create policy %I on storage.objects for select to authenticated using (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L))', b || '_select', b, a);

    execute format('drop policy if exists %I on storage.objects', b || '_insert');
    execute format('create policy %I on storage.objects for insert to authenticated with check (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level in (''admin'',''user'')))', b || '_insert', b, a);

    execute format('drop policy if exists %I on storage.objects', b || '_update');
    execute format('create policy %I on storage.objects for update to authenticated using (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level in (''admin'',''user'')))
      with check (bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level in (''admin'',''user'')))',
      b || '_update', b, a, b, a);

    execute format('drop policy if exists %I on storage.objects', b || '_delete');
    execute format('create policy %I on storage.objects for delete to authenticated using (
      bucket_id=%L and (storage.foldername(name))[1]=(select auth.uid())::text
      and exists(select 1 from public.app_access aa join public.managed_apps ma on ma.id=aa.app_id
        where aa.user_id=(select auth.uid()) and ma.slug=%L and aa.access_level=''admin''))', b || '_delete', b, a);
  end loop;
end $$;