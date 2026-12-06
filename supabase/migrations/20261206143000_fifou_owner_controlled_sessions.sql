-- FIFOU owner-controlled trust sessions: no automatic expiry.
-- NULL expires_at means the owner must explicitly lock or sign out.
alter table public.ai_trust_sessions
  alter column expires_at drop not null;

update public.ai_trust_sessions
set expires_at = null
where expires_at is not null;
