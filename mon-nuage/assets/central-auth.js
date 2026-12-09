// Session et autorisations Mon Nuage centralisées dans Mon Univers.
const centralAuth = window.supabase.createClient(
  'https://lsvfgknxxbhpsgptfxwt.supabase.co',
  'sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM',
  { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

const nuageSignoutChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("mu-central-signout-v1") : null;
async function clearNuageSession() {
  try { await centralAuth.auth.signOut({ scope: "local" }); }
  catch (error) { console.warn("Mon Nuage : déconnexion locale impossible", error); }
}
nuageSignoutChannel?.addEventListener("message", event => {
  if (event.data?.type === "MU_CENTRAL_SIGNOUT") clearNuageSession();
});
window.addEventListener("message", event => {
  if (event.source !== window.parent || !["https://mon-univers.rodolphetorrestirado.com", "https://www.mon-univers.rodolphetorrestirado.com"].includes(event.origin)) return;
  if (event.data?.type === "MU_CENTRAL_SIGNOUT") {
    nuageSignoutChannel?.postMessage({ type: "MU_CENTRAL_SIGNOUT" });
    clearNuageSession();
  }
});

async function requestMonUniversSession() {
  if (window.parent === window) return null;
  let parentOrigin = '';
  try { parentOrigin = new URL(document.referrer).origin; } catch {}
  if (!['https://mon-univers.rodolphetorrestirado.com', 'https://www.mon-univers.rodolphetorrestirado.com'].includes(parentOrigin)) return null;
  const nonce = crypto.randomUUID();
  return await new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener('message', listener);
      resolve(value);
    };
    const listener = event => {
      if (event.source !== window.parent || event.origin !== parentOrigin) return;
      const data = event.data || {};
      if (data.nonce !== nonce) return;
      if (data.type === 'MU_CENTRAL_APP_SESSION_RESPONSE' && data.token_hash && data.otp_type === 'magiclink') finish(data.token_hash);
      else if (data.type === 'MU_CENTRAL_APP_SESSION_ERROR') finish(null);
    };
    window.addEventListener('message', listener);
    const timer = setTimeout(() => finish(null), 7000);
    window.parent.postMessage({ type: 'MU_CENTRAL_APP_SESSION_REQUEST', nonce, app: 'mon-nuage' }, parentOrigin);
  });
}

const ssoReady = (async () => {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  if (tokenHash && type === 'magiclink') {
    history.replaceState(null, '', location.pathname + location.search);
    const { error } = await centralAuth.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
    if (error) throw new Error('La connexion Mon Univers n’a pas pu être transférée : ' + error.message);
    return;
  }
  if (window.parent !== window) {
    const handoff = await requestMonUniversSession();
    if (handoff) {
      const { error } = await centralAuth.auth.verifyOtp({ token_hash: handoff, type: 'magiclink' });
      if (error) throw new Error('La connexion centrale Mon Nuage a échoué : ' + error.message);
      return;
    }
  }
  if (params.get('mu_sso') === '1') {
    const access_token = params.get('mu_access_token');
    const refresh_token = params.get('mu_refresh_token');
    history.replaceState(null, '', location.pathname + location.search);
    if (!access_token || !refresh_token) throw new Error('Le transfert sécurisé de Mon Univers est incomplet. Retourne dans Mon Univers et ouvre Mon Nuage à nouveau.');
    const { error } = await centralAuth.auth.setSession({ access_token, refresh_token });
    if (error) throw new Error('La connexion Mon Univers n’a pas pu être transférée : ' + error.message);
  }
})();

export async function requireMonNuageUser({ redirect = true } = {}) {
  await ssoReady;
  const { data, error } = await centralAuth.auth.getUser();
  if (error || !data?.user) {
    if (redirect) {
      const requestedPage = (location.pathname.split('/').pop() || 'home.html') + location.search;
      const allowedPage = /^(home|files|settings|contacts|duplicates|collections|collection|add|security|analysis)\.html(?:\?[^#]*)?$/.test(requestedPage)
        ? requestedPage : 'home.html';
      location.assign('login.html?next=' + encodeURIComponent(allowedPage));
    }
    throw new Error('Session Mon Univers absente ou expirée. Connecte-toi depuis Mon Univers pour ouvrir Mon Nuage.');
  }
  const { data: access, error: accessError } = await centralAuth
    .from('app_access')
    .select('access_level,managed_apps!inner(slug)')
    .eq('user_id', data.user.id)
    .eq('managed_apps.slug', 'mon-nuage')
    .maybeSingle();
  if (accessError) throw new Error('Vérification des droits Mon Nuage impossible : ' + accessError.message);
  if (!access || !['admin', 'user', 'viewer'].includes(access.access_level)) {
    throw new Error('Ce compte ne dispose pas des droits nécessaires pour accéder à Mon Nuage. Contacte l’administrateur de Mon Univers.');
  }
  return data.user;
}

export { centralAuth, ssoReady };
