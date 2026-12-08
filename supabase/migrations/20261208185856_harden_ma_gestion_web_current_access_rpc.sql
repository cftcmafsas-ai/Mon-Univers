create or replace function public.get_ma_gestion_web_my_access()
returns text
language sql
stable
security definer
set search_path = ''
as $function$
  select aa.access_level
  from public.app_access aa
  join public.managed_apps ma on ma.id = aa.app_id
  where ma.slug = 'ma-gestion-web'
    and aa.user_id = auth.uid()
  limit 1
$function$;

revoke all on function public.get_ma_gestion_web_my_access() from public, anon;
grant execute on function public.get_ma_gestion_web_my_access() to authenticated, service_role;
