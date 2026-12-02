-- Align the central application directory with the official Ma Musique domain.
update public.managed_apps
set base_url = 'https://ma-musique.rodolphetorrestirado.com/'
where slug = 'ma-musique';
