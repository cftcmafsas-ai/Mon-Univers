-- Autorisations initiales du centre Mon Univers sur les six services partagés.
-- Les autres applications restent sans accès tant qu'un administrateur ne leur accorde pas une portée.
insert into public.app_service_permissions(owner_id, app_slug, service_scope, granted_by, granted_at, revoked_at)
select app.owner_id, 'mon-univers', scope.service_scope, app.owner_id, now(), null
from public.managed_apps as app
cross join (values
  ('communications.read'),
  ('communications.write'),
  ('contacts.read'),
  ('contacts.write'),
  ('security_scans.read'),
  ('security_scans.write')
) as scope(service_scope)
where app.slug = 'mon-univers'
on conflict (owner_id, app_slug, service_scope) do update
set granted_by = excluded.granted_by,
    granted_at = now(),
    revoked_at = null;

comment on table public.app_service_permissions is
  'Droits de service explicites par application. Mon Univers gouverne les autorisations ; aucune application ne reçoit de portée implicite.';
