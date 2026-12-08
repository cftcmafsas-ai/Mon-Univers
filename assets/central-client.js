import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const client = createClient(
  "https://lsvfgknxxbhpsgptfxwt.supabase.co",
  "sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM",
  {
    auth: {
      storage: window.sessionStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

async function getAccessToken() {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  const token = data.session?.access_token;
  if (!token) throw new Error("Aucune session Mon Univers active. Connectez-vous puis réessayez.");
  return token;
}

window.__MU_CENTRAL_AUTH__ = Object.freeze({ getAccessToken });
export default client;
