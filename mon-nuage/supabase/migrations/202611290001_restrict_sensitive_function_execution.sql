-- Restrict sensitive SECURITY DEFINER RPCs to authenticated application users
-- and the service role. These functions already enforce auth.uid() internally.
-- Keep authenticated EXECUTE: both RPCs are part of signed-in app workflows.
REVOKE ALL ON FUNCTION public.cleanup_duplicate_tracks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_duplicate_tracks() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.redeem_access_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_access_code(text) TO authenticated, service_role;
