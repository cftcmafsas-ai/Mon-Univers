drop table if exists public.account_vault_items cascade;
drop table if exists public.account_vault_config cascade;
drop table if exists public.ai_trust_sessions cascade;

alter table if exists public.ai_assistant_profiles
  drop column if exists secret_salt,
  drop column if exists secret_verifier,
  drop column if exists secret_configured;
