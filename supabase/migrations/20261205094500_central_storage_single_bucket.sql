-- Stockage unique de Mon Univers.
-- Tous les fichiers applicatifs sont physiquement stockés dans mon-univers-private.
-- L'application reste isolée logiquement dans le chemin: owner_id/app_slug/...
insert into storage.buckets (id, name, public)
values ('mon-univers-private', 'mon-univers-private', false)
on conflict (id) do nothing;

drop policy if exists mon_univers_storage_select on storage.objects;
create policy mon_univers_storage_select on storage.objects
for select to authenticated
using (
  bucket_id = 'mon-univers-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = (storage.foldername(name))[2]
  )
);

drop policy if exists mon_univers_storage_insert on storage.objects;
create policy mon_univers_storage_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'mon-univers-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = (storage.foldername(name))[2]
      and aa.access_level in ('admin', 'user')
  )
);

drop policy if exists mon_univers_storage_update on storage.objects;
create policy mon_univers_storage_update on storage.objects
for update to authenticated
using (
  bucket_id = 'mon-univers-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = (storage.foldername(name))[2]
      and aa.access_level in ('admin', 'user')
  )
)
with check (
  bucket_id = 'mon-univers-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = (storage.foldername(name))[2]
      and aa.access_level in ('admin', 'user')
  )
);

drop policy if exists mon_univers_storage_delete on storage.objects;
create policy mon_univers_storage_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'mon-univers-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.app_access aa
    join public.managed_apps ma on ma.id = aa.app_id
    where aa.user_id = (select auth.uid())
      and ma.slug = (storage.foldername(name))[2]
      and aa.access_level = 'admin'
  )
);

-- Le catalogue de synchronisation accepte les applications gérées par Mon Univers.
alter table public.storage_file_index
  drop constraint if exists storage_file_index_app_slug_check;
alter table public.storage_file_index
  add constraint storage_file_index_app_slug_check
  check (app_slug in (
    'mon-nuage',
    'ma-gestion-web',
    'ma-musique',
    'espace-creatif',
    'mon-univers-agenda',
    'nave-messagerie',
    'nave-navigateur'
  ));

comment on bucket storage.buckets is 'Stockage privé unique de Mon Univers; les chemins sont cloisonnés par utilisateur et application.';
