-- Autorise explicitement Mon Nuage à consommer les services centraux
-- Contacts et Communications. Les droits restent révocables par Mon Univers.
insert into public.app_service_permissions(owner_id, app_slug, service_scope, granted_by, granted_at, revoked_at)
select app.owner_id, 'mon-nuage', scope.service_scope, app.owner_id, now(), null
from public.managed_apps as app
cross join (values
  ('contacts.read'),
  ('contacts.write'),
  ('communications.read'),
  ('communications.write')
) as scope(service_scope)
where app.slug = 'mon-nuage'
on conflict (owner_id, app_slug, service_scope) do update
set granted_by = excluded.granted_by,
    granted_at = now(),
    revoked_at = null;
