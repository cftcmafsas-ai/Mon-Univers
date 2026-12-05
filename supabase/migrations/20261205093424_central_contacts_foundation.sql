-- Carnet d'adresses central de Mon Univers.
-- Table indépendante de photo_contacts : aucune fiche photo existante n'est déplacée ou modifiée.

create table if not exists public.central_contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 180),
  first_name text,
  last_name text,
  email text,
  normalized_email text generated always as (nullif(lower(btrim(email)), '')) stored,
  phone text,
  normalized_phone text generated always as (nullif(regexp_replace(coalesce(phone, ''), '[^0-9+]', '', 'g'), '')) stored,
  company text,
  job_title text,
  notes text not null default '' check (char_length(notes) <= 20000),
  addresses jsonb not null default '[]'::jsonb
    check (jsonb_typeof(addresses) = 'array' and octet_length(addresses::text) <= 65536),
  social_links jsonb not null default '[]'::jsonb
    check (jsonb_typeof(social_links) = 'array' and jsonb_array_length(social_links) <= 30 and octet_length(social_links::text) <= 32768),
  tags text[] not null default '{}',
  favorite boolean not null default false,
  source_app text,
  source_ref text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists central_contacts_owner_updated_idx
  on public.central_contacts(owner_id, updated_at desc);
create index if not exists central_contacts_owner_email_idx
  on public.central_contacts(owner_id, normalized_email)
  where normalized_email is not null and archived_at is null;
create index if not exists central_contacts_owner_phone_idx
  on public.central_contacts(owner_id, normalized_phone)
  where normalized_phone is not null and archived_at is null;
create index if not exists central_contacts_owner_name_idx
  on public.central_contacts(owner_id, lower(display_name));

drop trigger if exists central_contacts_touch_updated_at on public.central_contacts;
create trigger central_contacts_touch_updated_at
  before update on public.central_contacts
  for each row execute function public.touch_central_app_data_updated_at();

alter table public.central_contacts enable row level security;
revoke all on public.central_contacts from anon;
revoke all on public.central_contacts from authenticated;
grant select, insert, update on public.central_contacts to authenticated;

drop policy if exists central_contacts_select_own on public.central_contacts;
create policy central_contacts_select_own on public.central_contacts
  for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists central_contacts_insert_own on public.central_contacts;
create policy central_contacts_insert_own on public.central_contacts
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists central_contacts_update_own on public.central_contacts;
create policy central_contacts_update_own on public.central_contacts
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Fusion atomique : conserve la fiche principale et archive la fiche secondaire.
-- Aucun DELETE physique n'est accordé au rôle authenticated.
create or replace function public.merge_central_contacts(p_keep_id uuid, p_merge_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_keep public.central_contacts%rowtype;
  v_merge public.central_contacts%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentification requise';
  end if;
  if p_keep_id is null or p_merge_id is null or p_keep_id = p_merge_id then
    raise exception 'Deux fiches distinctes sont requises';
  end if;

  select * into v_keep
  from public.central_contacts
  where id = p_keep_id and owner_id = (select auth.uid()) and archived_at is null
  for update;
  if not found then raise exception 'Fiche principale introuvable'; end if;

  select * into v_merge
  from public.central_contacts
  where id = p_merge_id and owner_id = (select auth.uid()) and archived_at is null
  for update;
  if not found then raise exception 'Fiche à fusionner introuvable'; end if;

  update public.central_contacts
  set
    display_name = coalesce(nullif(v_keep.display_name, ''), v_merge.display_name),
    first_name = coalesce(nullif(v_keep.first_name, ''), v_merge.first_name),
    last_name = coalesce(nullif(v_keep.last_name, ''), v_merge.last_name),
    email = coalesce(nullif(v_keep.email, ''), v_merge.email),
    phone = coalesce(nullif(v_keep.phone, ''), v_merge.phone),
    company = coalesce(nullif(v_keep.company, ''), v_merge.company),
    job_title = coalesce(nullif(v_keep.job_title, ''), v_merge.job_title),
    notes = nullif(concat_ws(E'\n\n', nullif(v_keep.notes, ''), nullif(v_merge.notes, '')), ''),
    addresses = coalesce((
      select jsonb_agg(value)
      from (select distinct value from jsonb_array_elements(v_keep.addresses || v_merge.addresses)) as merged_addresses
    ), '[]'::jsonb),
    social_links = coalesce((
      select jsonb_agg(value)
      from (select distinct value from jsonb_array_elements(v_keep.social_links || v_merge.social_links)) as merged_links
    ), '[]'::jsonb),
    tags = array(
      select distinct tag
      from unnest(coalesce(v_keep.tags, '{}'::text[]) || coalesce(v_merge.tags, '{}'::text[])) as tag
      where btrim(tag) <> ''
      order by tag
    ),
    favorite = v_keep.favorite or v_merge.favorite
  where id = v_keep.id and owner_id = (select auth.uid());

  update public.central_contacts
  set archived_at = now()
  where id = v_merge.id and owner_id = (select auth.uid());

  return v_keep.id;
end;
$$;

revoke all on function public.merge_central_contacts(uuid, uuid) from public, anon;
grant execute on function public.merge_central_contacts(uuid, uuid) to authenticated;

comment on table public.central_contacts is
  'Carnet d''adresses personnel central de Mon Univers. Séparé des contacts photo de Mon Nuage. Les fiches archivées restent conservées.';
comment on function public.merge_central_contacts(uuid, uuid) is
  'Fusion atomique de deux fiches appartenant à auth.uid(); la fiche secondaire est archivée, jamais supprimée.';
