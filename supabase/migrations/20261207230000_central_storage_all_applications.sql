-- Étendre l'index central de stockage à toutes les applications de l'écosystème.
-- Les fichiers restent dans les buckets privés ; cette table porte leur inventaire central.
alter table public.storage_file_index
  drop constraint if exists storage_file_index_app_slug_check;
alter table public.storage_file_index
  add constraint storage_file_index_app_slug_check
  check (app_slug in (
    'mon-univers','mon-nuage','ma-gestion-web','ma-musique',
    'espace-creatif','mon-univers-agenda','nave-messagerie','nave-navigateur'
  ));

-- Les versions appartiennent au propriétaire et sont administrables depuis le centre.
drop policy if exists storage_file_versions_owner_all on public.storage_file_versions;
create policy storage_file_versions_owner_all on public.storage_file_versions
for all to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.storage_file_index fi
    where fi.id = file_id and fi.owner_id = (select auth.uid())
  )
);
grant select, insert, update, delete on public.storage_file_versions to authenticated;

comment on table public.storage_file_index is
'Index central des fichiers de toutes les applications, administré par Mon Univers.';
comment on table public.storage_file_versions is
'Historique des versions de fichiers centralisé et rattaché au propriétaire.';