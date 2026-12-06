-- FIFOU : la session de confiance centrale n'expire pas automatiquement.
-- Seule la déconnexion/verrouillage explicite du propriétaire la révoque.
-- Les anciennes sessions avec une date d'expiration conservent leur échéance.
alter table public.ai_trust_sessions
  alter column expires_at drop not null;
