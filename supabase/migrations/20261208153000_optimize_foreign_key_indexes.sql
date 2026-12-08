-- Add indexes for foreign-key columns reported as unindexed by Supabase advisors.
-- Additive only: no table rows, policies, or application data are modified.
create index if not exists idx_mail_folders_parent_id_fk on public.mail_folders (parent_id);
create index if not exists idx_mail_attachments_message_id_fk on public.mail_attachments (message_id);
create index if not exists idx_mail_sync_runs_connection_id_fk on public.mail_sync_runs (connection_id);
create index if not exists idx_mail_oauth_states_owner_id_fk on public.mail_oauth_states (owner_id);
create index if not exists idx_ai_messages_owner_id_fk on public.ai_messages (owner_id);
create index if not exists idx_ai_jobs_app_id_fk on public.ai_jobs (app_id);
create index if not exists idx_ai_job_runs_app_id_fk on public.ai_job_runs (app_id);
create index if not exists idx_ai_job_runs_conversation_id_fk on public.ai_job_runs (conversation_id);
create index if not exists idx_service_connection_oauth_states_owner_id_fk on public.service_connection_oauth_states (owner_id);
create index if not exists idx_communication_event_contacts_contact_id_fk on public.communication_event_contacts (contact_id);
create index if not exists idx_communication_attachments_event_id_fk on public.communication_attachments (event_id);
create index if not exists idx_communication_attachments_source_mail_attachment_id_fk on public.communication_attachments (source_mail_attachment_id);
create index if not exists idx_communication_security_scans_event_id_fk on public.communication_security_scans (event_id);
create index if not exists idx_app_service_permissions_granted_by_fk on public.app_service_permissions (granted_by);
create index if not exists idx_mon_nuage_conversation_participants_contact_id_fk on public.mon_nuage_conversation_participants (contact_id);
create index if not exists idx_mon_nuage_conversation_participants_user_id_fk on public.mon_nuage_conversation_participants (user_id);
create index if not exists idx_mon_nuage_messages_conversation_id_fk on public.mon_nuage_messages (conversation_id);
create index if not exists idx_mon_nuage_messages_sender_contact_id_fk on public.mon_nuage_messages (sender_contact_id);
create index if not exists idx_mon_nuage_messages_sender_user_id_fk on public.mon_nuage_messages (sender_user_id);
create index if not exists idx_mon_nuage_message_receipts_owner_id_fk on public.mon_nuage_message_receipts (owner_id);
create index if not exists idx_mon_nuage_message_receipts_user_id_fk on public.mon_nuage_message_receipts (user_id);
create index if not exists idx_mon_nuage_conversation_invitations_accepted_by_fk on public.mon_nuage_conversation_invitations (accepted_by);
create index if not exists idx_mon_nuage_conversation_invitations_conversation_id_fk on public.mon_nuage_conversation_invitations (conversation_id);
