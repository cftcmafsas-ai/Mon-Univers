/* FIFOU Universal SDK — Mon Univers.
 * The catalogue is central. Apps receive the same complete capability list.
 * Authentication and app-level authorization are delegated to Supabase and ai-capabilities.
 */
(() => {
  "use strict";
  if (window.FIFOU && window.FIFOU.__universalSdk) return;

  const SUPABASE_URL = "https://lsvfgknxxbhpsgptfxwt.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM";
  const CATALOG_ENDPOINT = SUPABASE_URL + "/functions/v1/ai-capabilities";
  const listeners = new Map();

  let client = null;
  let appSlug = "";
  let catalog = [];
  let catalogVersion = "";
  let refreshPromise = null;
  let authSubscription = null;
  let refreshTimer = null;

  function emit(name, detail) {
    (listeners.get(name) || []).forEach((callback) => {
      try { callback(detail); } catch (error) { console.error("FIFOU listener:", error); }
    });
    window.dispatchEvent(new CustomEvent("fifou:" + name, { detail }));
  }

  function on(name, callback) {
    if (typeof callback !== "function") throw new TypeError("Le rappel FIFOU doit être une fonction.");
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(callback);
    return () => listeners.get(name)?.delete(callback);
  }

  async function refresh() {
    if (!client || !appSlug) throw new Error("FIFOU n'est pas encore connecté à cette application.");
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      const accessToken = data?.session?.access_token;
      if (!accessToken) {
        catalog = [];
        catalogVersion = "";
        emit("signed-out", { app_slug: appSlug });
        throw new Error("Connectez-vous à Mon Univers pour charger les capacités FIFOU.");
      }

      const response = await fetch(CATALOG_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": "Bearer " + accessToken,
        },
        body: JSON.stringify({ app_slug: appSlug }),
        credentials: "omit",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.ok !== true || !Array.isArray(result.capabilities)) {
        throw new Error(typeof result?.error === "string" ? result.error : "Impossible de charger le catalogue FIFOU.");
      }

      const previousVersion = catalogVersion;
      catalog = result.capabilities;
      catalogVersion = String(result.catalog_version || "");
      const snapshot = {
        app_slug: appSlug,
        assistant: "FIFOU",
        catalog_version: catalogVersion,
        total: catalog.length,
        capabilities: catalog.slice(),
      };
      emit(previousVersion && previousVersion !== catalogVersion ? "catalog-updated" : "catalog-ready", snapshot);
      return snapshot;
    })();

    try { return await refreshPromise; }
    finally { refreshPromise = null; }
  }

  function getCapabilities() {
    return catalog.map((capability) => ({ ...capability, params: { ...(capability.params || {}) } }));
  }

  function getCapability(name) {
    const capability = catalog.find((item) => item.name === name || item.id === name);
    return capability ? { ...capability, params: { ...(capability.params || {}) } } : null;
  }

  function connect(options) {
    const config = options || {};
    const suppliedClient = config.supabase || config.client;
    const suppliedSlug = String(config.appSlug || config.app_slug || window.MON_UNIVERS_APP_SLUG || "").trim();
    if (!suppliedClient || !suppliedClient.auth || typeof suppliedClient.auth.getSession !== "function") {
      throw new TypeError("FIFOU attend le client Supabase déjà authentifié de l'application.");
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(suppliedSlug)) {
      throw new TypeError("FIFOU attend le slug officiel de l'application Mon Univers.");
    }

    if (authSubscription?.unsubscribe) authSubscription.unsubscribe();
    if (refreshTimer) window.clearInterval(refreshTimer);
    client = suppliedClient;
    appSlug = suppliedSlug;

    if (typeof client.auth.onAuthStateChange === "function") {
      const result = client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
          catalog = [];
          catalogVersion = "";
          emit("signed-out", { app_slug: appSlug });
        } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
          refresh().catch((error) => emit("error", { message: error.message }));
        }
      });
      authSubscription = result?.data?.subscription || null;
    }

    refreshTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh().catch((error) => emit("error", { message: error.message }));
      }
    }, 60000);

    return refresh();
  }

  function disconnect() {
    if (authSubscription?.unsubscribe) authSubscription.unsubscribe();
    if (refreshTimer) window.clearInterval(refreshTimer);
    authSubscription = null;
    refreshTimer = null;
    client = null;
    appSlug = "";
    catalog = [];
    catalogVersion = "";
  }

  window.FIFOU = Object.freeze({
    __universalSdk: true,
    version: "1.0.0",
    connect,
    refresh,
    disconnect,
    on,
    getCapabilities,
    getCapability,
    get appSlug() { return appSlug; },
    get catalogVersion() { return catalogVersion; },
  });
})();
