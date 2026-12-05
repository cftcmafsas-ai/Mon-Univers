import { centralAuth, requireMonNuageUser } from './central-auth.js?v=7';

const user = await requireMonNuageUser();
const uid = user.id;
const bucket = 'mon-univers';
const db = centralAuth;

function assertOwnedPath(path) {
  if (typeof path !== 'string' || !path.startsWith(uid + '/mon-nuage/') || path.startsWith(uid + '//')) {
    throw new Error('Chemin de stockage non autorisé.');
  }
  return path;
}
function rejectLegacyPath(path) {
  if (String(path || '').startsWith('gdrive/')) {
    throw new Error('Les anciens liens Google Drive sont désactivés. Les fichiers de test ne font plus partie de Mon Nuage.');
  }
}
export function storageLink(path) {
  rejectLegacyPath(path);
  return '#';
}
export async function fileUrl(path, source = db) {
  rejectLegacyPath(path); assertOwnedPath(path);
  const { data, error } = await source.storage.from(bucket).createSignedUrl(path, 3600);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Lien temporaire de lecture absent.');
  return data.signedUrl;
}
export function bindMedia(node, path, source = db) {
  let disposed = false;
  fileUrl(path, source).then(url => {
    if (!disposed && node.isConnected) node.src = url;
  }).catch(error => {
    if (!node.isConnected) return;
    node.dataset.mdMediaState = 'error';
    node.title = error.message || 'Aperçu indisponible.';
  });
  node.addEventListener('load', () => { node.dataset.mdMediaState = 'loaded'; }, { once: true });
  const observer = new MutationObserver(() => {
    if (!node.isConnected) { disposed = true; observer.disconnect(); }
  });
  if (node.parentNode) observer.observe(node.parentNode, { childList: true, subtree: true });
}
export async function ensureStorageAccess(paths) {
  for (const path of new Set((paths || []).filter(Boolean))) {
    rejectLegacyPath(path); assertOwnedPath(path);
  }
  return true;
}
export async function removeStored(paths, source = db) {
  try {
    const clean = [...new Set((paths || []).filter(Boolean))];
    for (const path of clean) { rejectLegacyPath(path); assertOwnedPath(path); }
    if (clean.length) {
      const { error } = await source.storage.from(bucket).remove(clean);
      if (error) throw error;
    }
    return { error: null };
  } catch (error) { return { error }; }
}
export async function copyStored(path, newPath, name, source = db) {
  rejectLegacyPath(path); assertOwnedPath(path); assertOwnedPath(newPath);
  const { error } = await source.storage.from(bucket).copy(path, newPath);
  if (error) throw error;
  return newPath;
}
export function providerControl(input, userId) {
  const label = document.createElement('label');
  label.textContent = 'Stockage des fichiers : Mon Univers';
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Stockage des fichiers');
  const option = new Option('Mon Univers — stockage central', 'supabase');
  select.add(option); select.value = 'supabase'; select.disabled = true;
  label.append(select);
  input.closest('label')?.before(label);
  return select;
}
export function storageAccessState(provider) {
  return provider === 'supabase'
    ? { ready: true, reason: 'Stockage central Mon Univers prêt.' }
    : { ready: false, reason: 'Le stockage externe est désactivé. Utilise Mon Univers.' };
}
export async function catalogFileId(path, userId = uid) {
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId + ':' + path))), x => x.toString(16).padStart(2, '0')).join('');
  return hash.slice(0,8)+'-'+hash.slice(8,12)+'-4'+hash.slice(13,16)+'-8'+hash.slice(17,20)+'-'+hash.slice(20,32);
}
export async function catalogMonNuageFile(file, path, size, source = db) {
  assertOwnedPath(path);
  if (!file || !file.name) throw new Error('Informations du fichier manquantes pour l’index central.');
  const found = await source.from('storage_file_index')
    .select('id')
    .eq('owner_id', uid)
    .eq('app_slug', 'mon-nuage')
    .eq('canonical_path', path)
    .maybeSingle();
  if (found.error) throw found.error;
  let fileId = found.data?.id;
  if (!fileId) {
    const inserted = await source.from('storage_file_index').insert({
      owner_id: uid,
      app_slug: 'mon-nuage',
      canonical_path: path,
      file_name: file.name,
      mime_type: file.type || null,
      size_bytes: Number(size) || 0,
      modified_at: file.lastModified ? new Date(file.lastModified).toISOString() : null,
      metadata: { source: 'mon-nuage', mon_nuage_file_id: String(file.id || '') }
    }).select('id').single();
    if (inserted.error) throw inserted.error;
    fileId = inserted.data.id;
  }
  const replica = await source.from('storage_file_replicas')
    .select('id,replica_status')
    .eq('owner_id', uid)
    .eq('file_id', fileId)
    .eq('target', 'cloud')
    .eq('bucket_id', bucket)
    .eq('object_path', path)
    .limit(1)
    .maybeSingle();
  if (replica.error) throw replica.error;
  const payload = {
    owner_id: uid,
    file_id: fileId,
    target: 'cloud',
    bucket_id: bucket,
    object_path: path,
    size_bytes: Number(size) || 0,
    replica_status: replica.data?.replica_status === 'verified' ? 'verified' : 'pending'
  };
  const saved = replica.data
    ? await source.from('storage_file_replicas').update(payload).eq('id', replica.data.id).eq('owner_id', uid)
    : await source.from('storage_file_replicas').insert(payload);
  if (saved.error) throw saved.error;
  return { fileId, replicaStatus: payload.replica_status };
}
export async function uploadStoredVerified(path, file, source = db, onProgress = () => {}) {
  assertOwnedPath(path);
  if (!file || file.size === 0) throw new Error('Fichier vide : aucun envoi effectué.');
  const storage = source.storage.from(bucket);
  if (file.size > 6 * 1048576) {
    if (!window.tus?.Upload) throw new Error('Le transfert des gros fichiers est indisponible. Recharge la page et réessaie.');
    const { data, error } = await source.auth.getSession();
    if (error || !data?.session?.access_token) throw error || new Error('Session expirée.');
    const endpoint = 'https://lsvfgknxxbhpsgptfxwt.storage.supabase.co/storage/v1/upload/resumable';
    await new Promise((resolve, reject) => {
      const upload = new window.tus.Upload(file, {
        endpoint, retryDelays: [0,3000,5000,10000,20000],
        headers: { authorization: 'Bearer '+data.session.access_token, apikey: 'sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM', 'x-upsert': 'false' },
        metadata: { bucketName: bucket, objectName: path, contentType: file.type || 'application/octet-stream', cacheControl: '3600' },
        chunkSize: 6*1024*1024, uploadDataDuringCreation: true, removeFingerprintOnSuccess: true,
        fingerprint: async f => 'mon-univers:'+uid+':'+path+':'+f.size+':'+(f.lastModified||0),
        onError: reject, onProgress, onSuccess: () => resolve()
      });
      upload.findPreviousUploads().then(previous => { if (previous.length) upload.resumeFromPreviousUpload(previous[0]); upload.start(); }).catch(reject);
    });
  } else {
    const { error } = await storage.upload(path, file, { cacheControl: '3600', contentType: file.type || 'application/octet-stream', upsert: false });
    if (error) throw error;
    onProgress(file.size, file.size);
  }
  const { data: signed, error: signedError } = await storage.createSignedUrl(path, 300);
  if (signedError) throw signedError;
  const response = await fetch(signed.signedUrl);
  if (!response.ok) throw new Error('Vérification du fichier impossible : HTTP '+response.status);
  const remote = await response.blob();
  if (remote.size !== file.size) throw new Error('La taille du fichier enregistré ne correspond pas à l’original.');
  const [a,b] = await Promise.all([file.arrayBuffer(), remote.arrayBuffer()]);
  const [ha,hb] = await Promise.all([crypto.subtle.digest('SHA-256',a),crypto.subtle.digest('SHA-256',b)]);
  if (Array.from(new Uint8Array(ha)).some((v,i)=>v!==new Uint8Array(hb)[i])) throw new Error('La vérification du contenu a échoué.');
  return { recovered: false };
}
export async function openStoredDownload(path, name, source = db) {
  const address = await fileUrl(path, source);
  const dialog = document.createElement('dialog'); dialog.className = 'app-dialog';
  const title = document.createElement('h3'); title.textContent = name;
  const note = document.createElement('p'); note.textContent = 'Lien sécurisé prêt. Le fichier reste stocké dans Mon Univers.';
  const link = document.createElement('a'); link.className = 'btn primary'; link.href = address; link.download = name; link.textContent = 'Télécharger';
  const close = document.createElement('button'); close.type = 'button'; close.className = 'btn'; close.textContent = 'Fermer';
  close.onclick = () => { dialog.close(); dialog.remove(); };
  dialog.append(title,note,link,close); document.body.append(dialog); dialog.showModal();
}
