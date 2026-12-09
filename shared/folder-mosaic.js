/* Mon Univers — composant commun de dossiers en mosaïque.
   Données et médias centralisés ; aucune exécution des fichiers importés. */
(function (global) {
  "use strict";
  const BUCKET = "mon-univers";
  const PREF_KEY = "folder-customizations-v1";
  const mounted = new WeakMap();

  function iconFor(item) {
    if (!item) return "📁";
    if (item.kind === "symbol") return item.value || "📁";
    const type = String(item.mimeType || "").toLowerCase();
    const name = String(item.name || "").toLowerCase();
    if (type.startsWith("image/")) return "🖼️";
    if (type.startsWith("video/")) return "🎬";
    if (type.startsWith("audio/")) return "🎵";
    if (type.includes("pdf") || name.endsWith(".pdf")) return "📄";
    if (/\.(stl|obj|gltf|glb|fbx|3mf)$/.test(name) || /model|3d/.test(type)) return "🧊";
    if (/zip|compressed|archive/.test(type) || /\.(zip|7z|rar|tar|gz)$/.test(name)) return "📦";
    return "📎";
  }

  function safeSegment(value) {
    return String(value || "folder").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "folder";
  }

  async function digest(file) {
    const bytes = await file.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  }

  async function verifyUpload(client, path, file) {
    const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, 300);
    if (error || !data?.signedUrl) throw error || new Error("Lien de vérification indisponible.");
    const response = await fetch(data.signedUrl);
    if (!response.ok) throw new Error("Lecture de vérification impossible (HTTP " + response.status + ").");
    const remote = await response.blob();
    if (remote.size !== file.size) throw new Error("La taille du fichier reçu ne correspond pas à l'original.");
    const [localHash, remoteHash] = await Promise.all([digest(file), digest(remote)]);
    if (localHash !== remoteHash) throw new Error("L'empreinte SHA-256 du fichier reçu est différente.");
    return localHash;
  }

  async function catalog(client, userId, appSlug, path, file, hash) {
    const found = await client.from("storage_file_index").select("id")
      .eq("owner_id", userId).eq("app_slug", appSlug).eq("canonical_path", path).maybeSingle();
    if (found.error) throw found.error;
    let fileId = found.data?.id;
    if (!fileId) {
      const inserted = await client.from("storage_file_index").insert({
        owner_id: userId, app_slug: appSlug, canonical_path: path,
        file_name: file.name || "Visuel de dossier",
        mime_type: file.type || "application/octet-stream",
        size_bytes: Number(file.size) || 0,
        sha256: hash,
        modified_at: file.lastModified ? new Date(file.lastModified).toISOString() : null,
        metadata: { source: "mon-univers-folder-mosaic", sha256: hash, purpose: "folder-medallion" }
      }).select("id").single();
      if (inserted.error) throw inserted.error;
      fileId = inserted.data.id;
    } else {
      const indexed = await client.from("storage_file_index").update({ sha256: hash })
        .eq("id", fileId).eq("owner_id", userId);
      if (indexed.error) throw indexed.error;
    }
    const existing = await client.from("storage_file_replicas").select("id")
      .eq("owner_id", userId).eq("file_id", fileId).eq("target", "cloud")
      .eq("bucket_id", BUCKET).eq("object_path", path).maybeSingle();
    if (existing.error) throw existing.error;
    const row = {
      owner_id: userId, file_id: fileId, target: "cloud", bucket_id: BUCKET,
      object_path: path, size_bytes: Number(file.size) || 0,
      replica_status: "verified", sha256: hash,
      verified_at: new Date().toISOString(), last_checked_at: new Date().toISOString()
    };
    const saved = existing.data
      ? await client.from("storage_file_replicas").update(row).eq("id", existing.data.id).eq("owner_id", userId)
      : await client.from("storage_file_replicas").insert(row);
    if (saved.error) throw saved.error;
  }

  async function mount(options) {
    const client = options?.client;
    const userId = options?.userId;
    const appSlug = options?.appSlug;
    if (!client || !userId || !/^[a-z0-9-]+$/.test(String(appSlug || ""))) {
      throw new Error("Connexion centrale, utilisateur ou application manquant pour les dossiers.");
    }
    const selector = options.selector || "[data-folder-id]";
    const roots = options.root || document;
    const loaded = await client.from("app_preferences").select("value")
      .eq("owner_id", userId).eq("app_slug", appSlug).eq("preference_key", PREF_KEY).maybeSingle();
    if (loaded.error) throw loaded.error;
    let values = loaded.data?.value && typeof loaded.data.value === "object" && !Array.isArray(loaded.data.value)
      ? loaded.data.value : {};
    const centralLoaded = await client.from("mon_univers_settings").select("preferences")
      .eq("user_id", userId).maybeSingle();
    let folderCatalog = !centralLoaded.error && centralLoaded.data?.preferences?.folderCatalog
      && typeof centralLoaded.data.preferences.folderCatalog === "object"
      && !Array.isArray(centralLoaded.data.preferences.folderCatalog)
      ? centralLoaded.data.preferences.folderCatalog : {};
    if (centralLoaded.error) console.warn("Catalogue central des dossiers indisponible", centralLoaded.error);
    let copyBuffer = null;
    let activeMenu = null;

    const catalogKey = folderId => appSlug + ":" + folderId;
    const findNode = folderId => Array.from(roots.querySelectorAll(selector)).find(node => node.dataset.folderId === folderId) || null;
    const folderTitle = node => node.querySelector("[data-folder-title],strong,.fname,.folder-name,.folder-mosaic-name") || node;
    const announce = message => {
      let status = document.querySelector(".mu-folder-status");
      if (!status) {
        status = document.createElement("div");
        status.className = "mu-folder-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        document.body.append(status);
      }
      status.textContent = message;
      status.hidden = false;
      clearTimeout(status._muHideTimer);
      status._muHideTimer = setTimeout(() => { status.hidden = true; }, 3200);
    };

    async function saveFolderCatalog(next) {
      const savePreference = global.__monUniversSavePreference;
      if (typeof savePreference === "function") {
        await savePreference("folderCatalog", next);
      } else {
        const { data: existing, error: readError } = await client.from("mon_univers_settings")
          .select("preferences").eq("user_id", userId).maybeSingle();
        if (readError) throw readError;
        const preferences = { ...(existing?.preferences || {}), folderCatalog: next };
        const { error } = await client.from("mon_univers_settings").upsert({
          user_id: userId, preferences, updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
        if (error) throw error;
      }
      const verification = await client.from("mon_univers_settings").select("preferences")
        .eq("user_id", userId).maybeSingle();
      if (verification.error) throw verification.error;
      const persisted = verification.data?.preferences?.folderCatalog;
      if (!persisted || Object.entries(next).some(([key, record]) => {
        const saved = persisted[key];
        return !saved || saved.name !== record.name || Boolean(saved.deleted) !== Boolean(record.deleted)
          || saved.updatedAt !== record.updatedAt;
      })) throw new Error("Le catalogue des dossiers n’a pas été confirmé dans le stockage central.");
      folderCatalog = next;
      const preferences = { ...(global.__monUniversCentralPreferences || {}), folderCatalog: next };
      global.__monUniversCentralPreferences = preferences;
      global.dispatchEvent(new CustomEvent("mon-univers-central-preferences-ready", { detail: preferences }));
      global.dispatchEvent(new CustomEvent("mon-univers-folder-catalog-change", { detail: { appSlug, folderCatalog: next } }));
    }

    async function save(folderId, next) {
      const before = values[folderId];
      const updated = { ...values };
      if (next === null) delete updated[folderId];
      else updated[folderId] = next;
      const result = await client.from("app_preferences").upsert({
        owner_id: userId, app_slug: appSlug, preference_key: PREF_KEY, value: updated
      }, { onConflict: "owner_id,app_slug,preference_key" }).select("id").single();
      if (result.error || !result.data?.id) throw result.error || new Error("Enregistrement central non confirmé.");
      values = updated;
      return before;
    }

    function applyFolderRecord(node) {
      const id = node.dataset.folderId;
      if (!id) return;
      const record = folderCatalog[catalogKey(id)];
      node.hidden = Boolean(record?.deleted);
      if (record?.name) {
        node.dataset.folderName = record.name;
        const title = folderTitle(node);
        if (title !== node) title.textContent = record.name;
      }
    }

    function closeContextMenu(returnFocus = false) {
      if (!activeMenu) return;
      document.removeEventListener("pointerdown", activeMenu.outside, true);
      const { menu, title } = activeMenu;
      activeMenu = null;
      menu.remove();
      if (returnFocus && title?.isConnected) title.focus();
    }

    function openRenameDialog(node, title) {
      const dialog = document.createElement("dialog");
      dialog.className = "mu-folder-rename-dialog";
      const form = document.createElement("form");
      const heading = document.createElement("h3");
      heading.textContent = "Renommer le dossier";
      const label = document.createElement("label");
      label.textContent = "Nouveau nom";
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 90;
      input.required = true;
      input.value = node.dataset.folderName || title.textContent.trim() || "Dossier";
      label.append(input);
      const actions = document.createElement("div");
      actions.className = "mu-folder-actions";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Annuler";
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Enregistrer";
      actions.append(cancel, submit);
      form.append(heading, label, actions);
      dialog.append(form);
      document.body.append(dialog);
      const dismiss = () => { if (dialog.open) dialog.close(); dialog.remove(); };
      cancel.addEventListener("click", dismiss);
      form.addEventListener("submit", async event => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        submit.disabled = true;
        try {
          const key = catalogKey(node.dataset.folderId);
          const next = { ...folderCatalog, [key]: {
            ...(folderCatalog[key] || {}), name, deleted: false, updatedAt: new Date().toISOString()
          } };
          await saveFolderCatalog(next);
          node.dataset.folderName = name;
          title.textContent = name;
          const select = node.querySelector(".pilotage-app-select");
          if (select) {
            select.dataset.appName = name;
            select.setAttribute("aria-label", "Ajouter " + name + " à la sélection");
          }
          announce("Dossier renommé et enregistré dans Mon Univers.");
          dismiss();
        } catch (error) {
          announce("Renommage impossible : " + (error.message || "erreur inconnue"));
          submit.disabled = false;
        }
      });
      dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
      dialog.showModal();
      input.focus();
      input.select();
    }

    async function deleteFolder(node) {
      const name = node.dataset.folderName || "ce dossier";
      if (!global.confirm("Supprimer « " + name + " » de Mon Univers ? Cette suppression sera synchronisée.")) return;
      const key = catalogKey(node.dataset.folderId);
      const next = { ...folderCatalog, [key]: {
        ...(folderCatalog[key] || {}), name, deleted: true, updatedAt: new Date().toISOString()
      } };
      try {
        await saveFolderCatalog(next);
        node.hidden = true;
        announce("Dossier supprimé et suppression enregistrée dans Mon Univers.");
      } catch (error) {
        announce("Suppression impossible : " + (error.message || "erreur inconnue"));
      }
    }

    function wireClonedCard(node) {
      const open = node.querySelector(".pilotage-app-open[data-open-app]");
      if (open) open.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        node.dispatchEvent(new CustomEvent("mu-folder-open-app", {
          bubbles: true, composed: true, detail: { key: open.dataset.openApp }
        }));
      });
      const select = node.querySelector(".pilotage-app-select[data-select-app]");
      if (select) select.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        node.dispatchEvent(new CustomEvent("mu-folder-select-app", {
          bubbles: true, composed: true, detail: { key: select.dataset.selectApp, button: select }
        }));
      });
    }

    async function pasteFolder(targetNode) {
      if (!copyBuffer?.template) return;
      const clone = copyBuffer.template.cloneNode(true);
      const newId = "copy-" + (global.crypto?.randomUUID?.() || (Date.now() + "-" + Math.random().toString(36).slice(2)));
      clone.dataset.folderId = newId;
      clone.dataset.folderName = copyBuffer.name;
      clone.hidden = false;
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach(element => element.removeAttribute("id"));
      clone.querySelectorAll(".mu-folder-medallion").forEach(element => element.remove());
      clone.querySelectorAll("[data-mu-folder-menu-bound],[data-folder-context-name]").forEach(element => {
        element.removeAttribute("data-mu-folder-menu-bound");
        element.removeAttribute("data-folder-context-name");
      });
      clone.classList.remove("is-folder-open", "is-charging");
      clone.removeAttribute("aria-current");
      const title = folderTitle(clone);
      if (title !== clone) title.textContent = copyBuffer.name;
      const key = catalogKey(newId);
      const next = { ...folderCatalog, [key]: {
        name: copyBuffer.name, deleted: false, copiedFrom: copyBuffer.sourceId, updatedAt: new Date().toISOString()
      } };
      try {
        if (copyBuffer.customization) await save(newId, copyBuffer.customization);
        await saveFolderCatalog(next);
        wireClonedCard(clone);
        targetNode.after(clone);
        refresh();
        announce("Dossier collé et enregistré dans Mon Univers.");
      } catch (error) {
        announce("Collage impossible : " + (error.message || "erreur inconnue"));
      }
    }

    function copyFolder(node) {
      const template = node.cloneNode(true);
      copyBuffer = {
        template,
        sourceId: node.dataset.folderId,
        name: node.dataset.folderName || folderTitle(node).textContent.trim() || "Dossier",
        customization: values[node.dataset.folderId] ? JSON.parse(JSON.stringify(values[node.dataset.folderId])) : null
      };
      announce("Dossier copié. Ouvre le menu d’un autre dossier puis choisis « Coller ».");
    }

    function openContextMenu(node, title, x, y) {
      closeContextMenu(false);
      const menu = document.createElement("div");
      menu.className = "mu-folder-context-menu";
      menu.setAttribute("role", "menu");
      menu.setAttribute("aria-label", "Actions du dossier " + (node.dataset.folderName || "Dossier"));
      const actions = [
        ["Renommer", () => openRenameDialog(node, title)],
        ["Supprimer", () => deleteFolder(node)],
        ["Copier", () => copyFolder(node)],
        ["Coller", () => pasteFolder(node)]
      ];
      actions.forEach(([label, action]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("role", "menuitem");
        button.textContent = label;
        if (label === "Coller" && !copyBuffer) button.disabled = true;
        button.addEventListener("click", () => {
          closeContextMenu(false);
          Promise.resolve(action()).catch(error => announce(error.message || "Action impossible."));
        });
        menu.append(button);
      });
      document.body.append(menu);
      const rect = title.getBoundingClientRect();
      const left = Number.isFinite(x) && x > 0 ? x : rect.left;
      const top = Number.isFinite(y) && y > 0 ? y : rect.bottom;
      menu.style.left = Math.max(8, Math.min(left, global.innerWidth - menu.offsetWidth - 8)) + "px";
      menu.style.top = Math.max(8, Math.min(top, global.innerHeight - menu.offsetHeight - 8)) + "px";
      const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
      const outside = event => { if (!menu.contains(event.target)) closeContextMenu(false); };
      activeMenu = { menu, title, outside };
      document.addEventListener("pointerdown", outside, true);
      menu.addEventListener("keydown", event => {
        const index = items.indexOf(document.activeElement);
        if (event.key === "Escape") { event.preventDefault(); closeContextMenu(true); }
        else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const delta = event.key === "ArrowDown" ? 1 : -1;
          items[(index + delta + items.length) % items.length].focus();
        } else if (event.key === "Home") { event.preventDefault(); items[0].focus(); }
        else if (event.key === "End") { event.preventDefault(); items[items.length - 1].focus(); }
      });
      items[0]?.focus();
    }

    function attachFolderMenu(node) {
      const title = folderTitle(node);
      if (!title || title === node || title.dataset.muFolderMenuBound === "true") return;
      title.dataset.muFolderMenuBound = "true";
      title.dataset.folderContextName = "true";
      if (!title.hasAttribute("tabindex")) title.tabIndex = 0;
      title.setAttribute("aria-haspopup", "menu");
      title.setAttribute("aria-label", "Actions du dossier " + (node.dataset.folderName || title.textContent.trim()));
      title.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        openContextMenu(node, title, event.clientX, event.clientY);
      });
      title.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " " || event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
          event.preventDefault();
          event.stopPropagation();
          openContextMenu(node, title, 0, 0);
        }
      });
      node.addEventListener("contextmenu", event => {
        event.preventDefault();
        openContextMenu(node, title, event.clientX, event.clientY);
      });
    }

    async function render(node) {
      const id = node.dataset.folderId;
      if (!id) return;
      applyFolderRecord(node);
      if (mounted.has(node)) return;
      mounted.set(node, true);
      attachFolderMenu(node);
      const medallion = document.createElement("button");
      medallion.type = "button";
      medallion.className = "mu-folder-medallion";
      medallion.title = "Personnaliser le visuel";
      medallion.setAttribute("aria-label", "Personnaliser le visuel du dossier");
      medallion.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        medallion.dispatchEvent(new CustomEvent("mu-folder-medallion-activate", {
          bubbles: true, composed: true, detail: { folderId: id }
        }));
        chooser(id, node.dataset.folderName || folderTitle(node).textContent.trim() || "Dossier");
      });
      const target = node.querySelector("[data-folder-medallion-slot]") || node;
      target.append(medallion);
      await paint(medallion, values[id], node.dataset.folderDefault || "📁");
    }

    async function paint(button, item, fallback) {
      button.replaceChildren();
      const visual = item ? iconFor(item) : fallback;
      if (item?.kind === "file" && String(item.mimeType || "").startsWith("image/")) {
        const image = document.createElement("img");
        image.alt = "";
        image.loading = "lazy";
        image.draggable = false;
        button.append(image);
        const signed = await client.storage.from(BUCKET).createSignedUrl(item.path, 3600);
        if (!signed.error && signed.data?.signedUrl && image.isConnected) image.src = signed.data.signedUrl;
        else if (image.isConnected) image.replaceWith(document.createTextNode(visual));
      } else {
        const mark = document.createElement("span");
        mark.textContent = visual;
        button.append(mark);
      }
    }

    function chooser(folderId, folderName) {
      const findMedallion = () => findNode(folderId)?.querySelector(".mu-folder-medallion");
      const dialog = document.createElement("dialog");
      dialog.className = "mu-folder-dialog";
      const heading = document.createElement("h3");
      heading.textContent = "Visuel du dossier « " + folderName + " »";
      const note = document.createElement("p");
      note.textContent = "Choisis un symbole libre ou importe un fichier. Le réglage est enregistré dans Mon Univers.";
      const inputLabel = document.createElement("label");
      inputLabel.textContent = "Symbole ou émoticône";
      const symbol = document.createElement("input");
      symbol.type = "text";
      symbol.maxLength = 24;
      symbol.value = values[folderId]?.kind === "symbol" ? values[folderId].value : "";
      symbol.placeholder = "📁  ⭐  🪷  🎨";
      inputLabel.append(symbol);
      const fileLabel = document.createElement("label");
      fileLabel.className = "mu-folder-file-label";
      fileLabel.textContent = "Importer un fichier — tous formats";
      const file = document.createElement("input");
      file.type = "file";
      file.accept = "*/*";
      fileLabel.append(file);
      const status = document.createElement("p");
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      const actions = document.createElement("div");
      actions.className = "mu-folder-actions";
      const remove = document.createElement("button");
      remove.type = "button"; remove.textContent = "Retirer le visuel";
      const close = document.createElement("button");
      close.type = "button"; close.textContent = "Fermer";
      const apply = document.createElement("button");
      apply.type = "button"; apply.textContent = "Enregistrer le symbole";
      actions.append(remove, close, apply);
      dialog.append(heading, note, inputLabel, fileLabel, status, actions);
      document.body.append(dialog);
      dialog.showModal();
      const dismiss = () => { if (dialog.open) dialog.close(); dialog.remove(); };
      close.onclick = dismiss;
      remove.onclick = async () => {
        remove.disabled = true;
        try {
          await save(folderId, null);
          const btn = findMedallion();
          if (btn) await paint(btn, null, btn.closest("[data-folder-id]")?.dataset.folderDefault || "📁");
          dismiss();
        } catch (error) { status.textContent = error.message || "Enregistrement impossible."; remove.disabled = false; }
      };
      apply.onclick = async () => {
        const value = symbol.value.trim();
        if (!value) { status.textContent = "Saisis un symbole ou importe un fichier."; return; }
        apply.disabled = true;
        try {
          await save(folderId, { kind: "symbol", value, updatedAt: new Date().toISOString() });
          const btn = findMedallion();
          if (btn) await paint(btn, values[folderId], "📁");
          dismiss();
        } catch (error) { status.textContent = error.message || "Enregistrement impossible."; apply.disabled = false; }
      };
      file.onchange = async () => {
        const asset = file.files?.[0];
        if (!asset) return;
        file.disabled = true; apply.disabled = true; remove.disabled = true;
        status.textContent = "Envoi et vérification dans le stockage central…";
        let path = "";
        let cataloged = false;
        try {
          const folderPart = safeSegment(folderId);
          const fileName = safeSegment(asset.name).slice(-90) || "visuel";
          path = userId + "/" + appSlug + "/folder-customizations/" + folderPart + "/" + crypto.randomUUID() + "-" + fileName;
          const uploaded = await client.storage.from(BUCKET).upload(path, asset, {
            upsert: false, cacheControl: "3600", contentType: asset.type || "application/octet-stream"
          });
          if (uploaded.error) throw uploaded.error;
          const hash = await verifyUpload(client, path, asset);
          await catalog(client, userId, appSlug, path, asset, hash);
          cataloged = true;
          await save(folderId, {
            kind: "file", path, name: asset.name || fileName,
            mimeType: asset.type || "application/octet-stream",
            size: Number(asset.size) || 0, sha256: hash, updatedAt: new Date().toISOString()
          });
          const btn = findMedallion();
          if (btn) await paint(btn, values[folderId], "📁");
          dismiss();
        } catch (error) {
          if (path && !cataloged) {
            const cleanup = await client.storage.from(BUCKET).remove([path]);
            if (cleanup.error) console.warn("Nettoyage du fichier non validé impossible", cleanup.error);
          }
          status.textContent = "Fichier non validé : " + (error.message || "erreur inconnue");
          file.disabled = false; apply.disabled = false; remove.disabled = false;
        }
      };
    }

    function refresh() {
      roots.querySelectorAll(selector).forEach(node => { render(node).catch(error => console.error("Dossier Mon Univers", error)); });
    }
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(roots === document ? document.body : roots, { childList: true, subtree: true });
    return {
      refresh,
      getCustomizations: () => ({ ...values }),
      getFolderCatalog: () => ({ ...folderCatalog }),
      disconnect: () => { closeContextMenu(false); observer.disconnect(); }
    };
  }

  global.MonUniversFolderMosaic = { mount };
})(window);
