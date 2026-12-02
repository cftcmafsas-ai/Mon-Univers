-- Coffre-fort central des comptes externes : chiffrement côté navigateur, RLS par propriétaire.
create table if not exists public.account_vault_config (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  salt text not null,
  check_iv text not null,
  check_ciphertext text not null,
  kdf_iterations integer not null default 310000 check (kdf_iterations between 100000 and 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.account_vault_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (char_length(provider) between 1 and 80),
  label text not null check (char_length(label) between 1 and 100),
  login_hint text,
  website text,
  ciphertext text not null,
  iv text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists account_vault_items_owner_updated_idx
  on public.account_vault_items (owner_id, updated_at desc);

alter table public.account_vault_config enable row level security;
alter table public.account_vault_items enable row level security;

revoke all on public.account_vault_config from anon, authenticated;
revoke all on public.account_vault_items from anon, authenticated;
grant select, insert, update, delete on public.account_vault_config to authenticated;
grant select, insert, update, delete on public.account_vault_items to authenticated;

drop policy if exists "Users manage own account vault config" on public.account_vault_config;
create policy "Users manage own account vault config" on public.account_vault_config
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage own account vault items" on public.account_vault_items;
create policy "Users manage own account vault items" on public.account_vault_items
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create or replace function public.set_account_vault_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.set_account_vault_updated_at() from public, anon, authenticated;

drop trigger if exists set_account_vault_config_updated_at on public.account_vault_config;
create trigger set_account_vault_config_updated_at
  before update on public.account_vault_config
  for each row execute function public.set_account_vault_updated_at();

drop trigger if exists set_account_vault_items_updated_at on public.account_vault_items;
create trigger set_account_vault_items_updated_at
  before update on public.account_vault_items
  for each row execute function public.set_account_vault_updated_at();

comment on table public.account_vault_config is
  'Client-side encrypted account vault key derivation and encrypted verifier. Never stores the master password.';
comment on table public.account_vault_items is
  'Third-party account records encrypted in the browser with AES-256-GCM; RLS restricts rows to their owner.';
