const SUPABASE_URL = "https://lsvfgknxxbhpsgptfxwt.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM";
const ALLOWED_ORIGINS = new Set([
  "https://mon-univers.rodolphetorrestirado.com",
  "https://www.mon-univers.rodolphetorrestirado.com",
  "https://mon-nuage.rodolphetorrestirado.com",
  "https://ma-gestion-web.rodolphetorrestirado.com",
  "https://mon-espace-musique.rodolphetorrestirado.com",
  "https://espace-creatif.rodolphetorrestirado.com",
  "https://nave.rodolphetorrestirado.com",
  "https://www.nave.rodolphetorrestirado.com",
  "https://nave-navigateur.rodolphetorrestirado.com",
  "https://www.nave-navigateur.rodolphetorrestirado.com"
]);

let nextCommandId = 0;

export class BrowserSession {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/state") {
      return Response.json(await this.ctx.storage.get("state") || null);
    }
    if (request.method === "PUT" && url.pathname === "/state") {
      const state = await request.json();
      await this.ctx.storage.put("state", state);
      return Response.json({ ok: true });
    }
    if (request.method === "DELETE" && url.pathname === "/state") {
      await this.ctx.storage.delete("state");
      return Response.json({ ok: true });
    }
    return new Response("Not found", { status: 404 });
  }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

function corsHeaders(origin) {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    "access-control-allow-headers": "authorization,content-type",
    "vary": "Origin"
  };
}

async function authenticate(request) {
  const authorization = request.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+$/i.test(authorization)) return null;
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_ANON_KEY, authorization }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user && user.id ? user : null;
}

function pathOf(request) {
  const pathname = new URL(request.url).pathname;
  return pathname.startsWith("/nave-api/") ? pathname.slice("/nave-api".length) : pathname;
}

function targetIdFrom(value) {
  if (typeof value === "string") return value;
  return value?.id || value?.targetId || value?.target?.id || null;
}

function sessionStub(env, userId) {
  const id = env.SESSIONS.idFromName(userId);
  return env.SESSIONS.get(id);
}

async function getState(stub) {
  const response = await stub.fetch("https://session.internal/state");
  return response.json();
}

async function saveState(stub, state) {
  await stub.fetch("https://session.internal/state", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(state)
  });
}

async function clearState(stub) {
  await stub.fetch("https://session.internal/state", { method: "DELETE" });
}

async function ensureSession(env, stub) {
  let state = await getState(stub);
  if (state?.sessionId) {
    const existing = await env.BROWSER.getSession(state.sessionId).catch(() => null);
    if (existing) {
      try {
        const targets = await env.BROWSER.devtools.listTargets(state.sessionId);
        let page = targets.find(target => target.type === "page" && target.id === state.targetId)
          || targets.find(target => target.type === "page");
        if (!page) {
          const createdTarget = await env.BROWSER.devtools.newTarget(state.sessionId, "about:blank");
          page = { id: targetIdFrom(createdTarget) };
        }
        if (page?.id) {
          state.targetId = page.id;
          await saveState(stub, state);
          return state;
        }
      } catch {
        // Une session ou un onglet peut avoir été fermé côté Browser Run.
      }
    }
    await env.BROWSER.closeSession(state.sessionId).catch(() => {});
    await clearState(stub);
  }
  const created = await env.BROWSER.acquire({ keepAlive: 600000, targets: true });
  const targets = await env.BROWSER.devtools.listTargets(created.sessionId);
  let page = targets.find(target => target.type === "page");
  if (!page) {
    const createdTarget = await env.BROWSER.devtools.newTarget(created.sessionId, "about:blank");
    page = { id: targetIdFrom(createdTarget) };
  }
  if (!page?.id) {
    await env.BROWSER.closeSession(created.sessionId).catch(() => {});
    throw new Error("Browser Run a démarré, mais aucun onglet de navigation n’a pu être créé.");
  }
  state = { sessionId: created.sessionId, targetId: page.id, createdAt: Date.now() };
  await saveState(stub, state);
  return state;
}

async function withPage(env, state, callback) {
  const connection = await env.BROWSER.connectSession(state.sessionId, { targetId: state.targetId });
  const response = await connection.webSocket.fetch("https://browser-binding.invalid", {
    headers: { Upgrade: "websocket" }
  });
  if (!response.webSocket) throw new Error("Connexion au navigateur distant impossible.");
  const socket = response.webSocket;
  socket.accept();
  try {
    return await callback(socket);
  } finally {
    try { socket.close(); } catch {}
  }
}

function waitForEvent(socket, eventName, timeoutMs = 12000) {
  return new Promise(resolve => {
    const finish = value => {
      clearTimeout(timer);
      socket.removeEventListener("message", onMessage);
      resolve(value);
    };
    const onMessage = event => {
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message.method === eventName) finish(true);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    socket.addEventListener("message", onMessage);
  });
}

function cdp(socket, method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextCommandId;
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Le navigateur distant ne répond pas à temps."));
    }, 20000);
    const cleanup = () => {
      clearTimeout(timeout);
      socket.removeEventListener("message", onMessage);
      socket.removeEventListener("close", onClose);
      socket.removeEventListener("error", onError);
    };
    const onClose = () => {
      cleanup();
      reject(new Error("La connexion au navigateur distant a été interrompue."));
    };
    const onMessage = event => {
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      if (message.id !== id) return;
      cleanup();
      if (message.error) reject(new Error(message.error.message || "Erreur du navigateur."));
      else resolve(message.result || {});
    };
    const onError = () => {
      cleanup();
      reject(new Error("Une erreur de communication est survenue avec le navigateur distant."));
    };
    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClose);
    socket.addEventListener("error", onError);
    try {
      socket.send(JSON.stringify({ id, method, params }));
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

async function snapshot(env, state) {
  const data = await withPage(env, state, async socket => {
    await cdp(socket, "Page.enable");
    await cdp(socket, "Runtime.enable");
    await cdp(socket, "Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    const evaluated = await cdp(socket, "Runtime.evaluate", {
      expression: "({url: location.href, title: document.title, readyState: document.readyState, bodyText: (document.body?.innerText || '').slice(0, 1200)})",
      returnByValue: true
    });
    const page = evaluated.result?.value || {};
    const pageError = (String(page.url || "").startsWith("chrome-error://") || /ERR_[A-Z_]+/.test(page.bodyText || ""))
      ? String(page.bodyText || "La page distante signale une erreur réseau.").slice(0, 500)
      : "";
    const shot = await cdp(socket, "Page.captureScreenshot", {
      format: "jpeg", quality: 68, fromSurface: true, captureBeyondViewport: false
    });
    return { url: page.url || "about:blank", title: page.title || "Nouvel onglet", readyState: page.readyState || "", pageError, screenshot: shot.data || "" };
  });
  const targets = await env.BROWSER.devtools.listTargets(state.sessionId);
  return {
    ...data,
    tabs: targets.filter(target => target.type === "page").map(target => ({
      id: target.id, title: target.title || "Nouvel onglet", url: target.url || "about:blank",
      active: target.id === state.targetId
    }))
  };
}

function validWebUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch { return null; }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  if (url.username || url.password) return null;
  return url.href;
}

async function handleApi(request, env, user) {
  const pathname = pathOf(request);
  const stub = sessionStub(env, user.id);

  if (request.method === "DELETE" && pathname === "/api/session") {
    const state = await getState(stub);
    if (state?.sessionId) await env.BROWSER.closeSession(state.sessionId).catch(() => {});
    await clearState(stub);
    return json({ ok: true });
  }

  const state = await ensureSession(env, stub);

  if (request.method === "GET" && pathname === "/api/state") {
    return json(await snapshot(env, state));
  }

  if (request.method === "POST" && pathname === "/api/navigate") {
    const body = await request.json();
    const destination = validWebUrl(body.url);
    if (!destination) return json({ error: "Adresse invalide : seules les adresses HTTP et HTTPS sont autorisées." }, 400);
    const navigation = await withPage(env, state, async socket => {
      await cdp(socket, "Page.enable");
      const loaded = waitForEvent(socket, "Page.loadEventFired", 12000);
      const result = await cdp(socket, "Page.navigate", { url: destination });
      if (result.errorText) return { errorText: result.errorText };
      const loadTimedOut = !(await loaded);
      return { loadTimedOut };
    });
    if (navigation?.errorText) {
      return json({ error: "Le navigateur n’a pas pu ouvrir " + new URL(destination).hostname + " : " + navigation.errorText }, 502);
    }
    const result = await snapshot(env, state);
    result.loadTimedOut = Boolean(navigation?.loadTimedOut);
    return json(result);
  }

  if (request.method === "POST" && pathname === "/api/control") {
    const body = await request.json();
    const action = String(body.action || "");
    if (action === "new-tab") {
      const createdTarget = await env.BROWSER.devtools.newTarget(state.sessionId, "about:blank");
      state.targetId = targetIdFrom(createdTarget);
      if (!state.targetId) return json({ error: "Impossible de créer un nouvel onglet." }, 502);
      await saveState(stub, state);
      return json(await snapshot(env, state));
    }
    if (action === "switch-tab") {
      const id = String(body.targetId || "");
      const tabs = await env.BROWSER.devtools.listTargets(state.sessionId);
      if (!tabs.some(tab => tab.id === id && tab.type === "page")) return json({ error: "Onglet introuvable." }, 404);
      state.targetId = id;
      await saveState(stub, state);
      await env.BROWSER.devtools.activateTarget(state.sessionId, id);
      return json(await snapshot(env, state));
    }
    if (action === "close-tab") {
      const tabs = (await env.BROWSER.devtools.listTargets(state.sessionId)).filter(tab => tab.type === "page");
      if (tabs.length <= 1) return json({ error: "Conservez au moins un onglet ouvert." }, 400);
      await env.BROWSER.devtools.closeTarget(state.sessionId, state.targetId);
      const next = tabs.find(tab => tab.id !== state.targetId);
      state.targetId = next.id;
      await saveState(stub, state);
      await env.BROWSER.devtools.activateTarget(state.sessionId, next.id);
      return json(await snapshot(env, state));
    }
    if (action === "back" || action === "forward") {
      return json(await withPage(env, state, async socket => {
        const history = await cdp(socket, "Page.getNavigationHistory");
        const index = history.currentIndex + (action === "back" ? -1 : 1);
        const entry = history.entries?.[index];
        if (entry) await cdp(socket, "Page.navigateToHistoryEntry", { entryId: entry.id });
        return { moved: Boolean(entry) };
      }).then(async () => { await new Promise(resolve => setTimeout(resolve, 450)); return snapshot(env, state); }));
    }
    if (action === "reload") {
      await withPage(env, state, socket => cdp(socket, "Page.reload", { ignoreCache: false }));
      await new Promise(resolve => setTimeout(resolve, 500));
      return json(await snapshot(env, state));
    }
    if (action === "click") {
      const x = Math.max(0, Math.min(1280, Number(body.x) || 0));
      const y = Math.max(0, Math.min(800, Number(body.y) || 0));
      await withPage(env, state, async socket => {
        await cdp(socket, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
        await cdp(socket, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
        await cdp(socket, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      });
      await new Promise(resolve => setTimeout(resolve, 650));
      return json(await snapshot(env, state));
    }
    if (action === "type") {
      const value = String(body.text || "").slice(0, 4000);
      await withPage(env, state, socket => cdp(socket, "Input.insertText", { text: value }));
      return json(await snapshot(env, state));
    }
    if (action === "key") {
      const key = String(body.key || "");
      if (!["Enter", "Tab", "Escape", "Backspace", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", " "].includes(key)) {
        return json({ error: "Touche non autorisée." }, 400);
      }
      await withPage(env, state, async socket => {
        await cdp(socket, "Input.dispatchKeyEvent", { type: "keyDown", key });
        await cdp(socket, "Input.dispatchKeyEvent", { type: "keyUp", key });
      });
      await new Promise(resolve => setTimeout(resolve, 500));
      return json(await snapshot(env, state));
    }
    if (action === "scroll") {
      const deltaY = Math.max(-900, Math.min(900, Number(body.deltaY) || 0));
      await withPage(env, state, socket => cdp(socket, "Input.dispatchMouseEvent", {
        type: "mouseWheel", x: 640, y: 360, deltaX: 0, deltaY
      }));
      return json(await snapshot(env, state));
    }
    return json({ error: "Commande inconnue." }, 400);
  }

  return json({ error: "Route introuvable." }, 404);
}

export default {
  async fetch(request, env) {
    const pathname = pathOf(request);
    // Sans Origin, ne jamais déduire l’origine depuis l’URL du Worker : valider le Referer.
    const requestOrigin = request.headers.get("origin");
    let origin = requestOrigin || "";
    if (!requestOrigin) {
      const referer = request.headers.get("referer") || "";
      try {
        origin = referer ? new URL(referer).origin : "";
      } catch {
        origin = "";
      }
    }
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      if (!cors["access-control-allow-origin"]) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: { ...cors, "access-control-max-age": "600" } });
    }
    if (pathname === "/health") {
      return json({ service: "NAVE", status: "ready", browserBinding: Boolean(env.BROWSER) }, 200, cors);
    }
    if (!pathname.startsWith("/api/")) return json({ error: "NAVE Browser API" }, 404);
    if (!cors["access-control-allow-origin"]) return json({ error: "Origine non autorisée." }, 403);
    if (!env.BROWSER || !env.SESSIONS) return json({ error: "Le Worker NAVE n'est pas encore configuré avec Browser Run." }, 503, cors);

    try {
      const user = await authenticate(request);
      if (!user) return json({ error: "La session Mon Univers est absente ou expirée. Reconnectez-vous puis ouvrez NAVE depuis Mon Univers." }, 401, cors);
      const response = await handleApi(request, env, user);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      return json({ error: error?.message || "Erreur du navigateur distant." }, 502, cors);
    }
  }
};
