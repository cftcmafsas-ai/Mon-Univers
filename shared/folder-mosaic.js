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

    async function render(node) {
      const id = node.dataset.folderId;
      if (!id || mounted.has(node)) return;
      mounted.set(node, true);
      const medallion = document.createElement("button");
      medallion.type = "button";
      medallion.className = "mu-folder-medallion";
      medallion.title = "Personnaliser le visuel";
      medallion.setAttribute("aria-label", "Personnaliser le visuel du dossier");
      medallion.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        chooser(id, node.dataset.folderName || node.querySelector("[data-folder-name],.fname,.folder-name,.folder-mosaic-name")?.textContent?.trim() || "Dossier");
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
          const btn = document.querySelector(selector + '[data-folder-id="' + CSS.escape(folderId) + '"] .mu-folder-medallion');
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
          const btn = document.querySelector(selector + '[data-folder-id="' + CSS.escape(folderId) + '"] .mu-folder-medallion');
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
          const btn = document.querySelector(selector + '[data-folder-id="' + CSS.escape(folderId) + '"] .mu-folder-medallion');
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
    return { refresh, getCustomizations: () => ({ ...values }), disconnect: () => observer.disconnect() };
  }

  global.MonUniversFolderMosaic = { mount };
})(window);
