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
    // La lecture des préférences ne doit jamais bloquer les clics de navigation.
    // En cas d'indisponibilité de la table, on monte les interactions avec les valeurs par défaut.
    if (loaded.error) console.warn("Préférences des dossiers indisponibles ; navigation conservée avec les valeurs par défaut.", loaded.error);
    let values = !loaded.error && loaded.data?.value && typeof loaded.data.value === "object" && !Array.isArray(loaded.data.value)
      ? loaded.data.value : {};
    const centralLoaded = await client.from("mon_univers_settings").select("preferences")
      .eq("user_id", userId).maybeSingle();
    let folderCatalog = !centralLoaded.error && centralLoaded.data?.preferences?.folderCatalog
      && typeof centralLoaded.data.preferences.folderCatalog === "object"
      && !Array.isArray(centralLoaded.data.preferences.folderCatalog)
      ? centralLoaded.data.preferences.folderCatalog : {};
    if (centralLoaded.error) console.warn("Catalogue central des dossiers indisponible", centralLoaded.error);
    let copyBuffer = null;
    let editorDialog = null, editorInput = null, editorNode = null;
    const pendingClicks = new WeakMap();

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

    async function saveFolderCatalog(next){
      const savePreference=global.__monUniversSavePreference;
      if(typeof savePreference!=="function"){const error=new Error("Enregistrement central indisponible : __monUniversSavePreference n’existe pas.");announce(error.message);throw error;}
      await savePreference("folderCatalog",next);
      const verification=await client.from("mon_univers_settings").select("preferences").eq("user_id",userId).maybeSingle();
      if(verification.error)throw verification.error;
      const persisted=verification.data?.preferences?.folderCatalog;
      if(!persisted||Object.entries(next).some(([key,record])=>{const saved=persisted[key];return !saved||saved.name!==record.name||Boolean(saved.deleted)!==Boolean(record.deleted)||saved.updatedAt!==record.updatedAt||JSON.stringify(saved.icon??null)!==JSON.stringify(record.icon??null);}))
        throw new Error("Le catalogue des dossiers n’a pas été confirmé dans le stockage central.");
      folderCatalog=next;global.__monUniversCentralPreferences={...(global.__monUniversCentralPreferences||{}),folderCatalog:next};
    }
    async function saveFolderIcon(folderId,icon){
      const key=catalogKey(folderId),current=folderCatalog[key]||{id:folderId,name:findNode(folderId)?.dataset.folderName||"Dossier",deleted:false};
      await saveFolderCatalog({...folderCatalog,[key]:{...current,icon:icon||null,updatedAt:new Date().toISOString()}});
      refresh();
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

    function wireClonedCard(node){
      const open=node.querySelector(".pilotage-app-open[data-open-app]");
      if(open)open.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();node.dispatchEvent(new CustomEvent("mu-folder-open-app",{bubbles:true,composed:true,detail:{key:open.dataset.openApp}}));});
      const select=node.querySelector(".pilotage-app-select[data-select-app]");
      if(select)select.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();node.dispatchEvent(new CustomEvent("mu-folder-select-app",{bubbles:true,composed:true,detail:{key:select.dataset.selectApp,button:select}}));});
    }
    function ensureEditorDialog(){
      if(editorDialog)return editorDialog;
      const dialog=document.createElement("dialog");dialog.className="mu-folder-editor-dialog";dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-labelledby","mu-folder-editor-title");
      const heading=document.createElement("h3");heading.id="mu-folder-editor-title";heading.textContent="Modifier le dossier";
      const label=document.createElement("label");label.textContent="Nom du dossier";const input=document.createElement("input");input.type="text";input.maxLength=90;input.required=true;label.append(input);
      const status=document.createElement("p");status.className="mu-folder-editor-status";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
      const actions=document.createElement("div");actions.className="mu-folder-actions mu-folder-editor-actions";
      const make=text=>{const b=document.createElement("button");b.type="button";b.textContent=text;actions.append(b);return b;};
      const rename=make("Renommer"),remove=make("Supprimer"),changeIcon=make("Changer l’icône"),copy=make("Copier"),paste=make("Coller"),close=make("Fermer");
      dialog.append(heading,label,status,actions);document.body.append(dialog);
      const dismiss=()=>{if(dialog.open)dialog.close();editorNode=null;};
      close.addEventListener("click",dismiss);dialog.addEventListener("cancel",e=>{e.preventDefault();dismiss();});
      dialog.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const f=[...dialog.querySelectorAll("input:not(:disabled),button:not(:disabled)")];if(!f.length)return;if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus();}});
      rename.addEventListener("click",async()=>{
        if(!editorNode)return;const name=input.value.trim();if(!name){input.focus();status.textContent="Saisis un nom de dossier.";return;}rename.disabled=true;
        try{const id=editorNode.dataset.folderId,key=catalogKey(id),current=folderCatalog[key]||{};await saveFolderCatalog({...folderCatalog,[key]:{...current,id,name,deleted:false,updatedAt:new Date().toISOString()}});editorNode.dataset.folderName=name;const t=folderTitle(editorNode);if(t!==editorNode)t.textContent=name;const select=editorNode.querySelector(".pilotage-app-select");if(select){select.dataset.appName=name;select.setAttribute("aria-label","Ajouter "+name+" à la sélection");}status.textContent="Nom enregistré dans Mon Univers.";announce("Dossier renommé.");refresh();}
        catch(error){status.textContent="Renommage impossible : "+(error.message||"erreur inconnue");announce(status.textContent);}finally{rename.disabled=false;}
      });
      remove.addEventListener("click",async()=>{
        if(!editorNode)return;const id=editorNode.dataset.folderId,name=editorNode.dataset.folderName||"ce dossier";if(!global.confirm("Êtes-vous sûr ? Supprimer « "+name+" » de Mon Univers ?"))return;remove.disabled=true;
        try{const key=catalogKey(id);await saveFolderCatalog({...folderCatalog,[key]:{...(folderCatalog[key]||{}),id,name,deleted:true,updatedAt:new Date().toISOString()}});editorNode.hidden=true;announce("Dossier supprimé.");refresh();dismiss();}
        catch(error){status.textContent="Suppression impossible : "+(error.message||"erreur inconnue");announce(status.textContent);}finally{remove.disabled=false;}
      });
      changeIcon.addEventListener("click",()=>{if(!editorNode)return;const id=editorNode.dataset.folderId,name=editorNode.dataset.folderName||folderTitle(editorNode).textContent.trim();dismiss();chooser(id,name);});
      copy.addEventListener("click",()=>{if(!editorNode)return;copyFolder(editorNode);paste.disabled=!copyBuffer;status.textContent="Dossier copié. Ouvre un autre dossier pour le coller.";});
      paste.addEventListener("click",async()=>{if(!editorNode||!copyBuffer)return;paste.disabled=true;try{await pasteFolder(editorNode);status.textContent="Copie collée et enregistrée.";announce("Dossier collé.");}catch(error){status.textContent="Collage impossible : "+(error.message||"erreur inconnue");announce(status.textContent);}finally{paste.disabled=!copyBuffer;}});
      editorDialog=dialog;editorInput=input;dialog._muEditorStatus=status;dialog._muEditorPaste=paste;return dialog;
    }
    function openEditor(node){const d=ensureEditorDialog(),t=folderTitle(node);editorNode=node;editorInput.value=node.dataset.folderName||(t!==node?t.textContent.trim():"")||"Dossier";d._muEditorStatus.textContent="";d._muEditorPaste.disabled=!copyBuffer;if(!d.open)d.showModal();editorInput.focus();editorInput.select();}
    function copyFolder(node){const id=node.dataset.folderId,key=catalogKey(id);copyBuffer={id,name:node.dataset.folderName||folderTitle(node).textContent.trim()||"Dossier",icon:folderCatalog[key]?.icon||values[id]||{kind:"symbol",value:node.dataset.folderDefault||"📁"},template:node.cloneNode(true),customization:values[id]?JSON.parse(JSON.stringify(values[id])):null};announce("Dossier copié.");refresh();}
    async function pasteFolder(targetNode){
      if(!copyBuffer?.template)return;const clone=copyBuffer.template.cloneNode(true),id="folder-"+(global.crypto?.randomUUID?.()||(Date.now()+"-"+Math.random().toString(36).slice(2))),name="Copie de "+copyBuffer.name;
      clone.dataset.folderId=id;clone.dataset.folderName=name;clone.hidden=false;clone.removeAttribute("id");clone.querySelectorAll("[id]").forEach(el=>el.removeAttribute("id"));clone.querySelectorAll(".mu-folder-medallion").forEach(el=>el.remove());clone.classList.remove("is-folder-open","is-charging");clone.removeAttribute("aria-current");
      const title=folderTitle(clone);if(title!==clone)title.textContent=name;const key=catalogKey(id);
      if(copyBuffer.customization)await save(id,copyBuffer.customization);
      await saveFolderCatalog({...folderCatalog,[key]:{id,name,icon:copyBuffer.icon||null,deleted:false,copiedFrom:copyBuffer.id,updatedAt:new Date().toISOString()}});
      wireClonedCard(clone);targetNode.after(clone);refresh();
    }

    async function render(node){
      const id=node.dataset.folderId;if(!id)return;applyFolderRecord(node);
      const isPilotageTile=node.matches(".pilotage-tile[data-pilotage-view]");
      const medallions=Array.from(node.querySelectorAll(".mu-folder-medallion"));
      let medallion=medallions[0]||null;
      medallions.slice(1).forEach(extra=>extra.remove());
      if(isPilotageTile&&medallion?.tagName==="BUTTON"){
        const display=document.createElement("span");display.className="mu-folder-medallion";medallion.replaceWith(display);medallion=display;
      }
      if(!medallion){
        medallion=document.createElement(isPilotageTile?"span":"button");medallion.className="mu-folder-medallion";
        (node.querySelector("[data-folder-medallion-slot]")||node).append(medallion);
      }
      if(isPilotageTile){
        medallion.setAttribute("role","button");medallion.setAttribute("tabindex","0");
        medallion.setAttribute("aria-label","Choisir ou modifier le visuel de "+(node.dataset.folderName||folderTitle(node).textContent.trim()||"cette tuile"));
        medallion.title="Choisir ou modifier la photo";
        if(!medallion.dataset.muChooserReady){
          medallion.dataset.muChooserReady="1";
          const open=event=>{event.preventDefault();event.stopPropagation();chooser(id,node.dataset.folderName||folderTitle(node).textContent.trim()||"Dossier");};
          medallion.addEventListener("click",open);
          medallion.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){open(event);}});
        }
      }else if(!medallion.dataset.muChooserReady){
        medallion.type="button";medallion.title="Personnaliser le visuel du dossier";medallion.setAttribute("aria-label","Personnaliser le visuel du dossier");
        medallion.dataset.muChooserReady="1";
        medallion.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();global.clearTimeout(medallion._muChooserTimer);medallion._muChooserTimer=global.setTimeout(()=>chooser(id,node.dataset.folderName||folderTitle(node).textContent.trim()||"Dossier"),250);});
      }
      mounted.set(node,true);await paint(medallion,folderCatalog[catalogKey(id)]?.icon||values[id],node.dataset.folderDefault||"📁");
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
          await saveFolderIcon(folderId, null);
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
          const iconRecord={kind:"symbol",value,updatedAt:new Date().toISOString()};
          await save(folderId,iconRecord);await saveFolderIcon(folderId,iconRecord);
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
          const iconRecord={kind:"file",path,name:asset.name||fileName,mimeType:asset.type||"application/octet-stream",size:Number(asset.size)||0,sha256:hash,updatedAt:new Date().toISOString()};
          await save(folderId,iconRecord);await saveFolderIcon(folderId,iconRecord);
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

    async function migrateLegacyTilePhotos(){
      if(appSlug!=="mon-univers"||typeof indexedDB==="undefined"||typeof File==="undefined")return;
      const tiles=Array.from(roots.querySelectorAll(selector)).filter(node=>node.matches(".pilotage-tile[data-pilotage-view]"));
      if(!tiles.length)return;
      let database;
      try{
        database=await new Promise((resolve,reject)=>{
          const request=indexedDB.open("mon-univers-tile-photos",1);
          request.onupgradeneeded=()=>{const database=request.result;if(!database.objectStoreNames.contains("photos"))database.createObjectStore("photos");};
          request.onsuccess=()=>resolve(request.result);
          request.onerror=()=>reject(request.error);
        });
        const read=key=>new Promise((resolve,reject)=>{
          const transaction=database.transaction("photos","readonly");
          const request=transaction.objectStore("photos").get(key);
          request.onsuccess=()=>resolve(request.result||null);
          request.onerror=()=>reject(request.error);
        });
        for(const node of tiles){
          const id=node.dataset.folderId||node.dataset.pilotageView;
          if(!id||values[id]||folderCatalog[catalogKey(id)]?.icon)continue;
          const legacyBlob=await read(id);
          if(!legacyBlob||!String(legacyBlob.type||"").startsWith("image/"))continue;
          const extension=String(legacyBlob.type).split("/")[1]?.replace(/[^a-z0-9]/gi,"")||"webp";
          const asset=new File([legacyBlob],"photo-tuile."+extension,{type:legacyBlob.type,lastModified:Date.now()});
          const path=userId+"/"+appSlug+"/folder-customizations/"+safeSegment(id)+"/"+crypto.randomUUID()+"-"+safeSegment(asset.name);
          const uploaded=await client.storage.from(BUCKET).upload(path,asset,{upsert:false,cacheControl:"3600",contentType:asset.type});
          if(uploaded.error)throw uploaded.error;
          try{
            const hash=await verifyUpload(client,path,asset);
            await catalog(client,userId,appSlug,path,asset,hash);
            const record={kind:"file",path,name:asset.name,mimeType:asset.type,size:Number(asset.size)||0,sha256:hash,updatedAt:new Date().toISOString()};
            await save(id,record);
            await saveFolderIcon(id,record);
          }catch(error){
            const cleanup=await client.storage.from(BUCKET).remove([path]);
            if(cleanup.error)console.warn("Nettoyage de la photo historique impossible",cleanup.error);
            throw error;
          }
        }
      }finally{database?.close();}
    }

    function folderFromTarget(target){if(!(target instanceof Element))return null;const n=target.closest(selector);return n&&(roots===document||roots.contains(n))?n:null;}
    function activateFolder(node){
      if(!node?.isConnected)return;
      const id=node.dataset.folderId||"";
      if(node.classList.contains("pilotage-app-card")&&id.startsWith("app:")){node.dispatchEvent(new CustomEvent("mu-folder-open-app",{bubbles:true,composed:true,detail:{key:id.slice(4)}}));return;}
      const link=node.matches("a[href]")?node:node.querySelector("a[href]");
      if(link?.href){if(link.target==="_blank"){const opened=global.open(link.href,"_blank","noopener,noreferrer");if(opened)opened.opener=null;}else global.location.assign(link.href);}
    }
    function refresh(){roots.querySelectorAll(selector).forEach(n=>render(n).catch(error=>{console.error("Dossier Mon Univers",error);announce("Actualisation impossible : "+(error.message||"erreur inconnue"));}));}
    const onFolderClick=event=>{
      if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const node=folderFromTarget(event.target);
      if(!node)return;
      // Les tuiles du Centre de pilotage sont pilotées exclusivement par index.html.
      if(node.matches(".pilotage-tile[data-pilotage-view]"))return;
      // Les commandes d'ouverture et de sélection des applications gardent leurs
      // propres gestionnaires : ne pas les neutraliser au niveau document.
      if(event.target.closest(".pilotage-app-select,[data-select-app],.pilotage-app-open,.mu-folder-medallion"))return;
      // Déclencher la navigation pendant le geste utilisateur : un délai rendait
      // window.open() bloqué par les protections anti-pop-up des navigateurs.
      event.preventDefault();
      event.stopImmediatePropagation();
      activateFolder(node);
    };
    const onFolderDoubleClick=event=>{
      const node=folderFromTarget(event.target);
      if(!node)return;
      // Les tuiles de navigation disposent déjà de leur médaillon de personnalisation.
      // Un double-clic ne doit donc pas remplacer l'ouverture de leur page.
      if(node.matches(".pilotage-tile,.pilotage-app-card,.pilotage-site-card,.pilotage-more-apps"))return;
      const medallion=event.target.closest(".mu-folder-medallion");
      if(medallion)global.clearTimeout(medallion._muChooserTimer);
      event.preventDefault();
      event.stopImmediatePropagation();
      openEditor(node);
    };
    document.addEventListener("click",onFolderClick,true);document.addEventListener("dblclick",onFolderDoubleClick,true);
    refresh();
    migrateLegacyTilePhotos().catch(error=>console.warn("Migration des anciennes photos des tuiles non terminée",error));
    // Observer uniquement les nouveaux dossiers. Observer chaque mutation interne
    // relançait render(), qui repeignait les médaillons et déclenchait une boucle
    // infinie de mutations, rendant les clics de navigation inopérants.
    const observer = new MutationObserver(records => {
      const addedFolders = new Set();
      for (const record of records) {
        for (const added of record.addedNodes) {
          if (!(added instanceof Element)) continue;
          if (added.matches(selector)) addedFolders.add(added);
          added.querySelectorAll(selector).forEach(node => addedFolders.add(node));
        }
      }
      addedFolders.forEach(node => {
        render(node).catch(error => {
          console.error("Dossier Mon Univers", error);
          announce("Actualisation impossible : " + (error.message || "erreur inconnue"));
        });
      });
    });
    observer.observe(roots === document ? document.body : roots, { childList: true, subtree: true });
    return {
      refresh,
      getCustomizations: () => ({ ...values }),
      getFolderCatalog: () => ({ ...folderCatalog }),
      openEditor,
      disconnect: () => { observer.disconnect(); document.removeEventListener('click',onFolderClick,true); document.removeEventListener('dblclick',onFolderDoubleClick,true); }
    };
  }

  global.MonUniversFolderMosaic = { mount };
})(window);
