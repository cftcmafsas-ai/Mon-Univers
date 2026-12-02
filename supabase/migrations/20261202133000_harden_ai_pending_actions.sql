-- The confirmation endpoint may change status and resolution time only.
-- Keep action parameters and ownership immutable to authenticated clients.
revoke update on public.ai_pending_actions from authenticated;
grant update (status, resolved_at) on public.ai_pending_actions to authenticated;
