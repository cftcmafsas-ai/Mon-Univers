-- Let users with edit access remove their own app data and files.
-- Ownership and app authorization remain enforced by RLS.

drop policy if exists app_records_delete_own_authorized_app on public.app_records;
create policy app_records_delete_own_authorized_app
on public.app_records for delete to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = app_records.app_slug
      and aa.access_level in ('admin','user')
  )
);

drop policy if exists app_preferences_delete_own_authorized_app on public.app_preferences;
create policy app_preferences_delete_own_authorized_app
on public.app_preferences for delete to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = app_preferences.app_slug
      and aa.access_level in ('admin','user')
  )
);

drop policy if exists "ma-gestion-web-private_delete" on storage.objects;
create policy ma_gestion_web_private_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'ma-gestion-web-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = 'ma-gestion-web'
      and aa.access_level in ('admin','user')
  )
);
