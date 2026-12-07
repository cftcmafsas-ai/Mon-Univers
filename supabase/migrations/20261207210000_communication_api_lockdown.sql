-- Verrouiller les tables de communication derrière les services centraux authentifiés.
-- Les applications ne doivent pas pouvoir contourner app_service_permissions via PostgREST.
alter table public.communication_events enable row level security;
alter table public.communication_event_contacts enable row level security;
alter table public.communication_attachments enable row level security;
alter table public.communication_security_scans enable row level security;

revoke all on public.communication_events from anon, authenticated;
revoke all on public.communication_event_contacts from anon, authenticated;
revoke all on public.communication_attachments from anon, authenticated;
revoke all on public.communication_security_scans from anon, authenticated;

grant all on public.communication_events to service_role;
grant all on public.communication_event_contacts to service_role;
grant all on public.communication_attachments to service_role;
grant all on public.communication_security_scans to service_role;

comment on table public.communication_events is
  'Historique central des communications. Accès applicatif exclusivement via les services Mon Univers après vérification des portées.';
comment on table public.communication_event_contacts is
  'Associations contact-communication accessibles exclusivement via les services Mon Univers autorisés.';
comment on table public.communication_attachments is
  'Références de pièces jointes accessibles exclusivement via les services Mon Univers autorisés.';
comment on table public.communication_security_scans is
  'Résultats de contrôle de sécurité accessibles exclusivement via les services Mon Univers autorisés.';
