const displayError = error => {
 const message = String(error?.message || error || '').trim();
 if (!message) return 'Une erreur est survenue. Réessaie dans quelques instants.';
 if (/[àâçéèêëîïôùûüÿœæ]/i.test(message) || /\b(impossible|indisponible|introuvable|invalide|interrompu|interrompue|annulé|annulée|non confirmé|non confirmée|enregistré|enregistrée|connexion|autorisation|sélection|fichier|dossier|accès|erreur|délai|expiré|expirée|différente)\b/i.test(message)) return message;
 return 'Une erreur technique est survenue. Vérifie ta connexion et tes autorisations, puis réessaie.';
};
import {requireMonNuageUser,centralAuth} from './central-auth.js?v=6';
import {attachDocumentTools} from './document-local.js?v=documents23';
import {storageLink,bindMedia,fileUrl,copyStored,removeStored,ensureStorageAccess,openStoredDownload} from './central-storage.js?v=9';
function escapeHtml(value){return String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll(String.fromCharCode(34),'&quot;').replaceAll(String.fromCharCode(39),'&#39;');}
import {readAllRows} from './read-all.js?v=refresh22';

async function appDialog(message, initial, ask) {
 return new Promise(resolve => {
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog';
  const form = document.createElement('form');
  const title = document.createElement('h3');
  title.textContent = message;
  form.append(title);
  let input;
  if (!ask) {
   input = document.createElement('input');
   input.value = initial || '';
   input.required = true;
   input.setAttribute('aria-label', message);
   form.append(input);
  }
  const actions = document.createElement('div');
  actions.className = 'dialog-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button'; cancel.textContent = 'Annuler'; cancel.className = 'btn';
  const submit = document.createElement('button');
  submit.type = 'submit'; submit.textContent = ask ? 'Confirmer' : 'Enregistrer'; submit.className = 'btn primary';
  actions.append(cancel, submit); form.append(actions); dialog.append(form); document.body.append(dialog);
  const finish = value => { dialog.close(); dialog.remove(); resolve(value); };
  cancel.onclick = () => finish(ask ? false : null);
  dialog.oncancel = event => { event.preventDefault(); finish(ask ? false : null); };
  form.onsubmit = event => { event.preventDefault(); if (!ask && !input.value.trim()) return; finish(ask ? true : input.value.trim()); };
  dialog.showModal(); if (input) { input.focus(); input.select(); }
 });
}
const appPrompt = (message, initial) => appDialog(message, initial, false);
const appConfirm = message => appDialog(message, '', true);
const supabase=centralAuth;
let user,current='',folders=[],files=[],filter='all',selected=new Set(),view=(localStorage.getItem('fileView')||'grid'),sort='date',q=new URLSearchParams(location.search).get('q')||'';
let clip=null;try{const saved=JSON.parse(localStorage.getItem('clip')||'null');if(saved&&Array.isArray(saved.ids)&&['copy','cut'].includes(saved.mode))clip={mode:saved.mode,ids:saved.ids.filter(id=>typeof id==='string')};}catch{localStorage.removeItem('clip');}
user=await requireMonNuageUser();
const centralPreferences=new Map();
const prefResult=await centralAuth.from('app_preferences').select('preference_key,value').eq('owner_id',user.id).eq('app_slug','mon-nuage');
if(prefResult.error)throw new Error('Chargement des préférences centrales impossible : '+prefResult.error.message);
(prefResult.data||[]).forEach(row=>centralPreferences.set(row.preference_key,row.value));
async function saveCentralPreference(key,value){
 const {data,error}=await centralAuth.from('app_preferences').upsert({owner_id:user.id,app_slug:'mon-nuage',preference_key:key,value},{onConflict:'owner_id,app_slug,preference_key'}).select('id').single();
 if(error||!data?.id)throw error||new Error('Enregistrement central non confirmé.');
 centralPreferences.set(key,value);
}
const $=s=>document.querySelector(s);
function url(p){return storageLink(p,supabase)}
function fmt(s){if(!s)return'';const u=['o','Ko','Mo','Go'];let i=0;while(s>=1024&&i<3){s/=1024;i++}return s.toFixed(i?1:0)+' '+u[i]}
async function load(){let f,fl;try{[f,fl]=await Promise.all([readAllRows(()=>supabase.from('files').select('*').eq('user_id',user.id).order('id')),readAllRows(()=>supabase.from('folders').select('*').eq('user_id',user.id).order('id'))]);}catch(e){document.getElementById('count').textContent='Chargement impossible : '+displayError(e);return;}files=f;folders=fl;const targetId=new URLSearchParams(location.search).get('file');if(targetId){const target=files.find(x=>x.id===targetId);if(target){current=target.folder||'';selected.clear();selected.add(target.id);}}render()}
function crumbs(){let chain=[],id=current;while(id){const f=folders.find(x=>x.id===id);if(!f)break;chain.unshift(f);id=f.parent_id}return chain}
function visible(){let list=files.filter(f=>q || (f.folder||'')===current);if(filter==='recent'){const cutoff=Date.now()-7*24*60*60*1000;list=list.filter(f=>new Date(f.created_at).getTime()>=cutoff);list.sort(function(a,b){return new Date(b.created_at)-new Date(a.created_at);});}else if(filter!=='all')list=list.filter(f=>f.type===filter);if(q)list=list.filter(f=>f.name.toLowerCase().includes(q.toLowerCase()));if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));else if(sort==='size')list.sort((a,b)=>(b.size||0)-(a.size||0));else list.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));return list}
function render(){const bc=$('#breadcrumb');bc.innerHTML='<button class="crumb" data-id="">Accueil</button>';crumbs().forEach(f=>{bc.innerHTML+='<span> / </span><button class="crumb" data-id="'+f.id+'">'+escapeHtml(f.name)+'</button>'});bc.querySelectorAll('.crumb').forEach(b=>b.onclick=()=>{current=b.dataset.id;selected.clear();render()});const gf=folders.filter(f=>(f.parent_id||'')===current);const fg=$('#folders');fg.innerHTML='';gf.forEach(f=>{const d=document.createElement('div');d.className='folder';d.innerHTML='<span class="ficon">📁</span><span class="fname">'+escapeHtml(f.name)+'</span><span class="factions"><button class="icon" data-a="rename">✏️</button><button class="icon" data-a="del">🗑</button></span>';d.querySelector('.ficon').innerHTML="<svg viewBox=\"0 0 48 36\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M3 5h16l5 5h21v23H3z\"/><path fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" d=\"M3 11V4h16l5 6h21\"/></svg>";d.querySelector('.fname').onclick=()=>{current=f.id;selected.clear();render()};d.querySelector('[data-a=rename]').onclick=async e=>{e.stopPropagation();await runFileAction(async()=>{const name=await appPrompt('Nouveau nom du dossier',f.name);if(!name)return false;checkedMutation(await supabase.from('folders').update({name}).eq('id',f.id).eq('user_id',user.id).select('id').single());},'Nom du dossier enregistré.');};d.querySelector('[data-a=del]').onclick=async e=>{e.stopPropagation();await runFileAction(async()=>{if(!await appConfirm('Retirer le dossier '+f.name+' ? Ses fichiers et sous-dossiers seront conservés dans le parent.'))return false;const result=checkedMutation(await supabase.rpc('remove_document_folder',{p_folder:f.id}));if(result?.removed_folder_id!==f.id)throw Error('Résultat non confirmé : actualisez avant toute nouvelle tentative');},'Dossier retiré ; fichiers et sous-dossiers conservés.');};fg.appendChild(d)});const g=$('#gallery');g.innerHTML='';const list=visible();$('#empty').style.display=list.length?'none':'block';$('#count').textContent=list.length+' élément(s)';list.forEach(it=>{const d=document.createElement('div');d.className='item '+view+(selected.has(it.id)?' selected':'');const sel=document.createElement('button');sel.className='sel'+(selected.has(it.id)?' on':'');sel.innerHTML=selected.has(it.id)?'✓':'';sel.onclick=e=>{e.stopPropagation();if(selected.has(it.id))selected.delete(it.id);else selected.add(it.id);render()};d.appendChild(sel);const favorite=document.createElement('button');favorite.type='button';favorite.className='chip';favorite.textContent=it.is_favorite?'Retirer des favoris':'Ajouter aux favoris';favorite.setAttribute('aria-pressed',String(!!it.is_favorite));favorite.onclick=async e=>{e.stopPropagation();favorite.disabled=true;const result=await supabase.from('files').update({is_favorite:!it.is_favorite}).eq('id',it.id).eq('user_id',user.id);if(result.error){favorite.disabled=false;alert('Favori non enregistré : '+displayError(result.error));return;}it.is_favorite=!it.is_favorite;render();};d.appendChild(favorite);if(it.type==='image'){const img=document.createElement('img');bindMedia(img,it.storage_path,supabase);img.alt=it.name;img.loading='lazy';d.appendChild(img)}else{const icon=document.createElement('span');icon.className='big';icon.textContent=it.type==='video'?'Vidéo':it.type==='audio'?'Audio':'Document';d.appendChild(icon)}const meta=document.createElement('div');meta.className='meta';meta.innerHTML='<div class="name">'+escapeHtml(it.name)+'</div><div class="sub">'+fmt(it.size)+(it.is_favorite?' • ★':'')+'</div>';d.appendChild(meta);d.onclick=()=>openViewer(it);g.appendChild(d)});$('#actionbar').classList.toggle('hidden',selected.size===0);$('#selcount').textContent=selected.size+' sélectionné(s)';const p=$('#paste');p.classList.toggle('hidden',!clip||!clip.ids.length);p.textContent='Coller ('+(clip?.ids?.length||0)+')'}
function openViewer(it){
 const c=document.getElementById('viewer-content');c.replaceChildren();
 const title=document.createElement('h3');title.textContent=it.name;c.append(title);
 const ext=String(it.name||'').split('.').pop().toLowerCase();
 const native=it.type==='image'||it.type==='video'||it.type==='audio'||ext==='pdf'||it.mime_type==='application/pdf';
 if(native){const kind=it.type==='image'?'img':it.type==='video'?'video':it.type==='audio'?'audio':'iframe';const media=document.createElement(kind);bindMedia(media,it.storage_path,supabase);media.title=it.name;if(kind==='img')media.alt=it.name;if(kind==='video'||kind==='audio')media.controls=true;if(kind==='iframe')media.setAttribute('sandbox','allow-downloads');c.append(media);}
 const note=document.createElement('p');
 note.textContent=ext==='pages'?'Document Apple Pages : utilisez Ouvrir / Télécharger, puis Pages ou une application compatible. Pas de lecteur Pages intégré.':['doc','docx'].includes(ext)?'Document Word : utilisez Ouvrir / Télécharger, puis Word ou une application compatible. Pas de lecteur Word intégré.':ext==='zip'?'Archive ZIP : téléchargez-la pour consulter ou extraire son contenu dans une application compatible. Aucune extraction automatique dans Mon Nuage.':native?'Si l’aperçu est indisponible, utilisez Ouvrir / Télécharger.':'Aucun aperçu intégré pour ce format. Utilisez Ouvrir / Télécharger avec une application compatible.';
 const download=document.createElement('button');download.type='button';download.className='btn';download.textContent='Ouvrir / Télécharger le fichier';
 download.onclick=async()=>{download.disabled=true;try{await openStoredDownload(it.storage_path,it.name,supabase);}catch(e){note.textContent='Ouverture non confirmée : '+displayError(e);}finally{download.disabled=false;}};
 c.append(note,download);if(['docx','pages','zip'].includes(ext))note.textContent='Une consultation locale est proposée ci-dessous. Le téléchargement de l’original reste disponible.';attachDocumentTools({container:c,file:it,db:supabase});document.getElementById('viewer').classList.remove('hidden');
}
$('#close-viewer').onclick=()=>{$('#viewer').classList.add('hidden');$('#viewer-content').innerHTML=''};
$('#search').value=q;$('#search').oninput=e=>{q=e.target.value;render()};
$('#sort').onchange=e=>{sort=e.target.value;render()};
$('#view-toggle').onclick=()=>{view=view==='grid'?'list':'grid';localStorage.setItem('fileView',view);render()};
$('#new-folder').onclick=()=>runFileAction(async()=>{const name=await appPrompt('Nom du nouveau dossier');if(!name)return false;checkedMutation(await supabase.from('folders').insert({user_id:user.id,name,parent_id:current||null}).select('id').single());},'Dossier créé.');
$('#paste').onclick=async()=>{if(!clip)return;try{const target=current;if(clip.mode==='cut'){for(const id of clip.ids){const r=await supabase.from('files').update({folder:target}).eq('id',id).eq('user_id',user.id);if(r.error)throw r.error;}}else{for(const id of clip.ids){const it=files.find(f=>f.id===id);if(!it)continue;const proposed=user.id+'/mon-nuage/'+crypto.randomUUID()+'-'+it.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=await copyStored(it.storage_path,proposed,it.name,supabase);const r=await supabase.from('files').insert({user_id:user.id,name:it.name,type:it.type,size:it.size,mime_type:it.mime_type,storage_path:path,folder:target,tags:[],is_favorite:false});if(r.error)throw Error('Copie créée mais fiche non enregistrée : '+displayError(r.error));}}localStorage.removeItem('clip');clip=null;await load();}catch(e){alert(displayError(e));}};
document.querySelectorAll('.chip[data-filter]').forEach(c=>c.onclick=()=>{document.querySelectorAll('.chip').forEach(x=>x.classList.remove('active'));c.classList.add('active');filter=c.dataset.filter;render()});
$('#fav').onclick=()=>runFileAction(async()=>{const ids=[...selected];if(!ids.length)return false;const target=ids.some(id=>!files.find(file=>file.id===id)?.is_favorite);const rows=checkedMutation(await supabase.from('files').update({is_favorite:target}).eq('user_id',user.id).in('id',ids).select('id'));if(rows.length!==ids.length)throw Error(rows.length+' résultat(s) confirmé(s) sur '+ids.length+' : actualisez avant de réessayer');selected.clear();},'Favoris enregistrés.');
$('#rename').onclick=()=>runFileAction(async()=>{if(selected.size!==1)return false;const item=files.find(file=>file.id===[...selected][0]);if(!item)throw Error('Sélection expirée : actualisez');const name=await appPrompt('Nouveau nom',item.name);if(!name)return false;checkedMutation(await supabase.from('files').update({name}).eq('id',item.id).eq('user_id',user.id).select('id').single());selected.clear();},'Nom du fichier enregistré.');
$('#move').onclick=()=>openPicker('move');
$('#copy').onclick=()=>{clip={mode:'copy',ids:[...selected]};localStorage.setItem('clip',JSON.stringify(clip));selected.clear();render()};
$('#cut').onclick=()=>{clip={mode:'cut',ids:[...selected]};localStorage.setItem('clip',JSON.stringify(clip));selected.clear();render()};
$('#del').onclick=async()=>{
 const targets=files.filter(file=>selected.has(file.id));if(!targets.length||!await appConfirm('Supprimer '+targets.length+' fichier(s) sélectionné(s) ? Les fichiers seront retirés du stockage central.'))return;
 try{await ensureStorageAccess(targets.map(x=>x.storage_path));}catch(e){alert(displayError(e));return;} let removed=0;const warnings=[];
 for(const item of targets){
 try{
 const response=await supabase.from('files').delete().eq('id',item.id).eq('user_id',user.id).select('id');if(response.error)throw response.error;if(!response.data?.some(row=>row.id===item.id))throw Error('Suppression de la fiche non confirmée');removed++;selected.delete(item.id);
 if(item.storage_path?.startsWith(user.id+'/')){const refs=await supabase.from('files').select('id').eq('user_id',user.id).eq('storage_path',item.storage_path).limit(1);if(refs.error)throw Error('Fiche retirée, contrôle du stockage impossible : '+refs.error.message);if(!refs.data.length){const cleanup=await removeStored([item.storage_path],supabase);if(cleanup.error)throw Error('Fiche retirée, nettoyage du stockage non confirmé : '+displayError(cleanup.error));}}
 }catch(error){warnings.push(item.name+' : '+displayError(error));}
 }
 await load();if(warnings.length)await appConfirm(removed+' fiche(s) retirée(s). Vérifications nécessaires : '+warnings.join(' ; '));
};
function downloadConcurrency(){try{const p=JSON.parse(localStorage.getItem('transfer-options-v1:'+user.id)||'{}');return Math.max(1,Math.min(24,Number(p.downloads)||24));}catch{return 24;}}
async function prepareBatchDownloads(items){
 const dialog=document.createElement('dialog');dialog.className='app-dialog';
 const title=document.createElement('h3');title.textContent='Télécharger plusieurs fichiers';
 const note=document.createElement('p');note.setAttribute('role','status');note.textContent='Préparation des liens directs…';
 const list=document.createElement('div');list.style.cssText='display:grid;gap:10px;max-height:55vh;overflow:auto';
 const close=document.createElement('button');close.type='button';close.className='btn';close.textContent='Fermer';close.onclick=()=>{dialog.close();dialog.remove();};
 dialog.append(title,note,list,close);document.body.append(dialog);dialog.showModal();
 const results=new Array(items.length);let next=0,finished=0;
 const worker=async()=>{while(true){const index=next++;if(index>=items.length)return;const item=items[index];try{
  let address;
  address=await fileUrl(item.storage_path,supabase);
  if(!address)throw Error('Lien absent');results[index]={item,address};
 }catch(error){results[index]={item,error:displayError(error)};}
 finished++;if(dialog.isConnected)note.textContent='Liens préparés : '+finished+' / '+items.length+' ('+downloadConcurrency()+' en parallèle)…';}};
 await Promise.all(Array.from({length:Math.min(downloadConcurrency(),items.length)},worker));
 if(!dialog.isConnected)return true;
 list.replaceChildren();
 results.forEach(result=>{const row=document.createElement('div');row.style.cssText='display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap';
  const label=document.createElement('span');label.textContent=result.item.name;row.append(label);
  if(result.address){const link=document.createElement('a');link.className='btn primary';link.href=result.address;link.download=result.item.name;link.rel='noopener';link.textContent='Télécharger';row.append(link);}
  else{const error=document.createElement('span');error.textContent='Échec : '+result.error;row.append(error);}
  list.append(row);
 });
 const failed=results.filter(x=>x.error).length;
 note.textContent=(items.length-failed)+' lien(s) prêt(s) sur '+items.length+'. Les fichiers sont téléchargés directement depuis leur stockage ; appuie sur chaque bouton. Ton navigateur gère les téléchargements simultanés.';
 return true;
}
$('#download').onclick=()=>runFileAction(async()=>{
 const items=files.filter(file=>selected.has(file.id));if(!items.length)return false;
 if(items.length===1)return await openStoredDownload(items[0].storage_path,items[0].name,supabase);
 return await prepareBatchDownloads(items);
},'Liens de téléchargement préparés.');
$('#share').onclick=async()=>{if(selected.size!==1)return;const it=files.find(f=>f.id===[...selected][0]);try{const link=await fileUrl(it.storage_path,supabase);try{await navigator.clipboard.writeText(link);alert('Lien temporaire copié, valable au plus une heure. Toute personne possédant ce lien peut lire le fichier pendant sa validité.');}catch{await appPrompt('Lien de partage temporaire :',link);}}catch(e){alert('Partage impossible : '+displayError(e));}};
function openPicker(){const m=$('#picker');const list=$('#picker-folders');list.innerHTML='<button class="pick" data-id="">📁 Racine</button>';folders.forEach(f=>{list.innerHTML+='<button class="pick" data-id="'+f.id+'">📁 '+escapeHtml(f.name)+'</button>'});list.querySelectorAll('.pick').forEach(b=>b.onclick=async()=>{const target=b.dataset.id;await runFileAction(async()=>{const ids=[...selected];if(!ids.length)return false;const rows=checkedMutation(await supabase.from('files').update({folder:target}).eq('user_id',user.id).in('id',ids).select('id'));if(rows.length!==ids.length)throw Error(rows.length+' déplacement(s) confirmé(s) sur '+ids.length+' : actualisez avant de réessayer');selected.clear();m.classList.add('hidden');},'Déplacement enregistré.');});m.classList.remove('hidden')}
$('#close-picker').onclick=()=>$('#picker').classList.add('hidden');
try{const saved=JSON.parse(localStorage.getItem('display-options-v1:'+user.id));if(saved){sort=['date','name','size'].includes(saved.sort)?saved.sort:'date';view=saved.view==='list'?'list':'grid';document.getElementById('sort').value=sort;}}catch{}
load();
const selectAll = document.createElement('button');
selectAll.className = 'chip'; selectAll.textContent = 'Tout sélectionner';
selectAll.onclick = () => { const list = visible(); const all = list.length && list.every(f => selected.has(f.id)); list.forEach(f => all ? selected.delete(f.id) : selected.add(f.id)); render(); };
document.querySelector('.toolbar').append(selectAll);
for (const button of document.querySelectorAll('.actions button')) { button.textContent = button.title; button.setAttribute('aria-label', button.title); }
document.getElementById('new-folder').textContent = 'Nouveau dossier';
document.getElementById('search').placeholder = 'Rechercher dans tous les dossiers';

const displayKey='display-options';
let displayOptions={stats:true,favorites:true,recent:true,view:'grid',sort:'date',...(centralPreferences.get(displayKey)||{})};
function applyDisplayOptions(){const stats=document.querySelector('.stats');if(stats)stats.hidden=!displayOptions.stats;for(const [id,key] of [['favorites','favorites'],['recent','recent']]){const section=document.getElementById(id)?.closest('section');if(section)section.hidden=!displayOptions[key];}}
function displayNode(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
async function saveDisplayOptions(){const status=document.getElementById('display-options-status');try{await saveCentralPreference(displayKey,displayOptions);if(status)status.textContent='Options enregistrées dans Mon Univers.';applyDisplayOptions();}catch(error){if(status)status.textContent='Options non enregistrées : '+error.message;}}
const displayRoot=document.getElementById('display-options-controls');
if(displayRoot){for(const [key,title] of [['stats','Afficher les statistiques sur l’accueil'],['favorites','Afficher les favoris sur l’accueil'],['recent','Afficher les fichiers récents sur l’accueil']]){const label=displayNode('label');label.style.cssText='display:block;margin:14px 0';const box=displayNode('input');box.type='checkbox';box.style.cssText='width:auto;min-width:0';box.checked=!!displayOptions[key];box.onchange=()=>{displayOptions[key]=box.checked;saveDisplayOptions();};label.append(box,document.createTextNode(' '+title));displayRoot.append(label);}for(const [key,title,values] of [['view','Présentation des fichiers',[['grid','Grille'],['list','Liste']]],['sort','Tri par défaut',[['date','Plus récents'],['name','Nom A–Z'],['size','Plus lourds']]]]){const label=displayNode('label',title);label.style.cssText='display:block;margin:14px 0';const select=displayNode('select');for(const [value,text] of values){const option=displayNode('option',text);option.value=value;select.append(option);}select.value=displayOptions[key];select.onchange=()=>{displayOptions[key]=select.value;saveDisplayOptions();};label.append(select);displayRoot.append(label);}}
const analysisRoot=document.getElementById('analysis-options-controls');
if(analysisRoot){for(const [key,title] of [['autoCollections','Classer les nouvelles photos à l’ouverture de Collections'],['auto-photo-duplicates','Rechercher les doublons exacts à l’ouverture de Doublons']]){const label=displayNode('label');label.style.cssText='display:block;margin:14px 0';const box=displayNode('input');box.type='checkbox';box.style.cssText='width:auto;min-width:0';box.checked=centralPreferences.get(key)==='yes';const status=displayNode('span');status.setAttribute('role','status');box.onchange=async()=>{box.disabled=true;try{await saveCentralPreference(key,box.checked?'yes':'no');status.textContent=' — Enregistré dans Mon Univers';}catch(error){status.textContent=' — Non enregistré : '+error.message;box.checked=!box.checked;}finally{box.disabled=false;}};label.append(box,document.createTextNode(' '+title),status);analysisRoot.append(label);}}
applyDisplayOptions();
window.addEventListener('md-files-updated',load);

let fileActionBusy=false;
function checkedMutation(result){if(result.error)throw result.error;return result.data;}
function reportFileAction(message){let note=document.getElementById('file-action-status');if(!note){note=document.createElement('p');note.id='file-action-status';note.setAttribute('role','status');document.querySelector('.toolbar').after(note);}note.textContent=message;}
async function runFileAction(task,success){
 if(fileActionBusy){reportFileAction('Une opération est déjà en cours.');return;}
 fileActionBusy=true;const controls=[...document.querySelectorAll('#actionbar button,#folders button,#gallery button,#new-folder,#paste')].map(element=>[element,element.disabled]);for(const [element]of controls)element.disabled=true;
 try{reportFileAction('Opération en cours…');const result=await task();if(result===false){reportFileAction('Action annulée ou aucune sélection applicable.');return;}await load();reportFileAction(success+' Si la liste n’est pas actualisée, rechargez-la avant une nouvelle tentative.');}
 catch(error){reportFileAction('Opération non entièrement confirmée : '+displayError(error)+' Certaines actions du lot peuvent déjà être enregistrées ; actualisez avant de réessayer.');}
 finally{fileActionBusy=false;for(const [element,disabled]of controls)if(element.isConnected)element.disabled=disabled;}
}