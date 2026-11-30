-- Centralized access management for Ma Gestion Web.
-- Only the owner of the managed app may list or change its access grants.

create or replace function public.get_ma_gestion_web_my_access()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select aa.access_level
  from public.app_access aa
  join public.managed_apps ma on ma.id = aa.app_id
  where ma.slug = 'ma-gestion-web'
    and aa.user_id = auth.uid()
  limit 1
$$;

create or replace function public.list_ma_gestion_web_access()
returns table(user_id uuid, email text, full_name text, access_level text)
language plpgsql
security definer
set search_path = ''
as $$
declare v_app_id uuid;
begin
  select ma.id into v_app_id
  from public.managed_apps ma
  where ma.slug = 'ma-gestion-web' and ma.owner_id = auth.uid()
  limit 1;
  if v_app_id is null then raise exception 'Accès administrateur refusé'; end if;
  return query
    select p.id, p.email, p.full_name, aa.access_level
    from public.app_access aa
    join public.profiles p on p.id = aa.user_id
    where aa.app_id = v_app_id
    order by case aa.access_level when 'admin' then 0 when 'user' then 1 else 2 end, p.email;
end;
$$;

create or replace function public.set_ma_gestion_web_access(p_email text, p_access_level text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_app_id uuid; v_user_id uuid;
begin
  select ma.id into v_app_id
  from public.managed_apps ma
  where ma.slug = 'ma-gestion-web' and ma.owner_id = auth.uid()
  limit 1;
  if v_app_id is null then raise exception 'Accès administrateur refusé'; end if;
  if p_email is null or length(btrim(p_email)) = 0 then raise exception 'Adresse e-mail obligatoire'; end if;
  select p.id into v_user_id from public.profiles p
  where lower(p.email) = lower(btrim(p_email)) limit 1;
  if v_user_id is null then
    raise exception 'Aucun compte Mon Univers ne correspond à cette adresse. Le compte doit d’abord être créé dans Mon Univers.';
  end if;
  if v_user_id = auth.uid() then raise exception 'Vous ne pouvez pas modifier votre propre accès administrateur'; end if;
  if p_access_level = 'none' then
    delete from public.app_access aa where aa.app_id = v_app_id and aa.user_id = v_user_id;
    return;
  end if;
  if p_access_level not in ('admin','user','viewer') then raise exception 'Niveau d’accès invalide'; end if;
  if exists(select 1 from public.app_access aa where aa.app_id = v_app_id and aa.user_id = v_user_id) then
    update public.app_access aa set access_level = p_access_level
    where aa.app_id = v_app_id and aa.user_id = v_user_id;
  else
    insert into public.app_access(app_id,user_id,access_level) values(v_app_id,v_user_id,p_access_level);
  end if;
end;
$$;

revoke all on function public.get_ma_gestion_web_my_access() from public;
revoke all on function public.list_ma_gestion_web_access() from public;
revoke all on function public.set_ma_gestion_web_access(text,text) from public;
grant execute on function public.get_ma_gestion_web_my_access() to authenticated;
grant execute on function public.list_ma_gestion_web_access() to authenticated;
grant execute on function public.set_ma_gestion_web_access(text,text) to authenticated;
