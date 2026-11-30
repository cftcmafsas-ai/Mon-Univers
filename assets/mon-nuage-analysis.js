import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const CENTRAL_URL='https://lsvfgknxxbhpsgptfxwt.supabase.co';
const CENTRAL_KEY='sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM';
const LEGACY_URL='https://aosyeewlrzibqaklhcxp.supabase.co';
const LEGACY_KEY='sb_publishable_MNA_y086hJoleBjry7sm1Q_Mt0yNAnv';
const central=createClient(CENTRAL_URL,CENTRAL_KEY,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
const status=$('cloud-settings-status');

const saveButton=$('save-cloud-settings');
const settingFields=[
 ['scan-photos','photo_duplicates_enabled'],
 ['scan-contacts','contact_duplicates_enabled'],
 ['scan-files','file_duplicates_enabled'],
 ['scan-orphans','orphaned_storage_enabled'],
 ['auto-photos','auto_scan_photos'],
 ['auto-contacts','auto_scan_contacts'],
 ['auto-files','auto_scan_files']
];
const localSettingsKey='mon-univers-analysis-settings-v1';
function readLocalSettings(){try{return JSON.parse(localStorage.getItem(localSettingsKey)||'{}')}catch{return {};}}
function applySettings(values){for(const [id,column] of settingFields){const input=$(id);if(input&&typeof values[column]==='boolean')input.checked=values[column];}if($('scan-frequency')&&values.scan_frequency)$('scan-frequency').value=values.scan_frequency;}
function collectSettings(){const values={scan_frequency:$('scan-frequency')?.value||'manual'};for(const [id,column] of settingFields)values[column]=!!$(id)?.checked;return values;}
async function loadSavedSettings(){
 const local=readLocalSettings();applySettings(local);
 try{
  const {data:{session:active}}=await central.auth.getSession();
  if(!active?.user){if(status)status.textContent='Préférences de cet appareil chargées. Connectez-vous pour les synchroniser entre vos espaces.';return;}
  const {data,error}=await central.from('mon_nuage_analysis_settings').select('*').eq('user_id',active.user.id).maybeSingle();
  if(error)throw error;
  if(data){applySettings(data);try{localStorage.setItem(localSettingsKey,JSON.stringify(collectSettings()));}catch{}}
  if(status)status.textContent='Vos préférences ont été chargées.';
 }catch(error){if(status)status.textContent='Préférences locales chargées. Synchronisation en ligne indisponible : '+error.message;}
}
async function saveAllSettings(){
 if(!saveButton)return;
 const original=saveButton.textContent;saveButton.disabled=true;saveButton.textContent='Enregistrement…';
 if(status)status.textContent='Enregistrement de vos préférences…';
 const localValues=collectSettings();
 try{
  localStorage.setItem(localSettingsKey,JSON.stringify(localValues));
  const themeSaved=window.__monUniversTheme?.save?.();
  if(themeSaved===false)throw Error('Le navigateur refuse de conserver les préférences sur cet appareil.');
 }catch(error){if(status)status.textContent='Enregistrement local impossible : '+error.message;saveButton.disabled=false;saveButton.textContent=original;return;}
 try{
  const {data:{session:active},error:sessionError}=await central.auth.getSession();
  if(sessionError)throw sessionError;
  if(!active?.user){if(status)status.textContent='✓ Préférences enregistrées sur cet appareil. Connectez-vous à Mon Univers pour les synchroniser entre vos espaces.';return;}
  const values={...localValues,user_id:active.user.id,updated_at:new Date().toISOString()};
  const {data:existing,error:readError}=await central.from('mon_nuage_analysis_settings').select('user_id').eq('user_id',active.user.id).maybeSingle();
  if(readError)throw readError;
  const result=existing
   ?await central.from('mon_nuage_analysis_settings').update(values).eq('user_id',active.user.id).select('user_id').maybeSingle()
   :await central.from('mon_nuage_analysis_settings').insert(values).select('user_id').single();
  if(result.error)throw result.error;
  if(status)status.textContent='✓ Préférences enregistrées sur cet appareil et synchronisées avec Mon Univers.';
 }catch(error){if(status)status.textContent='✓ Préférences enregistrées sur cet appareil. Synchronisation en ligne impossible : '+error.message;}
 finally{saveButton.disabled=false;saveButton.textContent=original;}
}
const markSettingsDirty=()=>{if(status)status.textContent='Modifications en attente · cliquez sur « Enregistrer mes paramètres » pour les conserver.';};
settingFields.forEach(([id])=>$(id)?.addEventListener('change',markSettingsDirty));
$('scan-frequency')?.addEventListener('change',markSettingsDirty);
document.querySelectorAll('[data-theme-choice]').forEach(button=>button.addEventListener('click',markSettingsDirty));
saveButton?.addEventListener('click',saveAllSettings);
void loadSavedSettings();

const bridgeUrl=LEGACY_URL+'/functions/v1/mon-nuage-bridge';
let stopped=false;
async function session(){const {data,error}=await central.auth.getSession();if(error||!data.session?.user)throw Error('Connecte-toi à Mon Univers pour lancer les analyses.');return data.session;}
async function bridge(session,body){const response=await fetch(bridgeUrl,{method:'POST',headers:{apikey:LEGACY_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||'Pont Mon Nuage indisponible ('+response.status+')');return data;}
async function getFiles(s,user,types){let all=[],last='';for(let page=0;page<200;page++){const params={select:'id,name,size,storage_path,folder,type',user_id:'eq.'+user,order:'id.asc',limit:'500'};if(last)params.id='gt.'+last;const rows=await bridge(s,{action:'rest',table:'files',method:'GET',query:new URLSearchParams(params).toString()});if(!Array.isArray(rows))throw Error('Réponse de la bibliothèque de fichiers invalide.');all.push(...rows);if(rows.length<500)break;last=String(rows[rows.length-1].id);}return types?all.filter(f=>types.includes(String(f.type||'').toLowerCase())):all;}
async function digest(s,user,path,size){const signed=await bridge(s,{action:'storage',bucket:'files',operation:'signedUrl',path,expiresIn:300});const response=await fetch(signed.signedUrl);if(!response.ok)throw Error('Lecture impossible : '+path);const buffer=await response.arrayBuffer();if(size!=null&&buffer.byteLength!==Number(size))throw Error('Taille réelle différente de la fiche : '+path);const hash=await crypto.subtle.digest('SHA-256',buffer);return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
async function enqueue(s,user,kind,fingerprint,refs,details){const {error}=await central.from('mon_nuage_verification_queue').upsert({user_id:user,kind,fingerprint,item_refs:refs,details,status:'pending',decision:null,reviewed_at:null,updated_at:new Date().toISOString()},{onConflict:'user_id,kind,fingerprint',ignoreDuplicates:true});if(error)throw error;}
function groupsBySize(files){const m=new Map();for(const f of files){const n=Number(f.size);if(!f.storage_path||!Number.isFinite(n)||n<=0)continue;if(!m.has(n))m.set(n,[]);m.get(n).push(f);}return [...m.values()].filter(g=>g.length>1).flat();}
async function scanExact(s,user,files,kind){const candidates=groupsBySize(files);const hashes=new Map();let done=0;for(const f of candidates){if(stopped)break;if(Number(f.size)>50*1024*1024)continue;const hash=await digest(s,user,f.storage_path,f.size);const key=f.size+':'+hash;if(!hashes.has(key))hashes.set(key,[]);hashes.get(key).push(f);done++;if(done%10===0)status.textContent='Analyse '+kind+' : '+done+' fichier(s) vérifié(s)…';}for(const [key,items] of hashes){if(items.length<2)continue;const hash=key.split(':').slice(1).join(':');const refs=items.map(f=>({provider:'supabase',record_id:f.id,path:f.storage_path,name:f.name,size:Number(f.size),type:f.type}));await enqueue(s,user,kind,'sha256:'+hash,refs,{name:items[0].name,size:Number(items[0].size),count:items.length,algorithm:'SHA-256'});}return done;}
function norm(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');}
async function scanContacts(s,user){let rows=[],last='';for(let page=0;page<200;page++){const params={select:'id,name,email,phone',user_id:'eq.'+user,order:'id.asc',limit:'500'};if(last)params.id='gt.'+last;const batch=await bridge(s,{action:'rest',table:'photo_contacts',method:'GET',query:new URLSearchParams(params).toString()});if(!Array.isArray(batch))throw Error('Réponse du carnet de contacts invalide.');rows.push(...batch);if(batch.length<500)break;last=String(batch[batch.length-1].id);}const signals=new Map();for(const c of rows||[]){for(const [kind,value] of [['email',norm(c.email)],['phone',String(c.phone||'').replace(/[^0-9+]/g,'')]]){if(!value)continue;const key=kind+':'+value;if(!signals.has(key))signals.set(key,[]);signals.get(key).push(c);}}let count=0;for(const [key,items] of signals){const unique=[...new Map(items.map(x=>[x.id,x])).values()];if(unique.length<2)continue;const ids=unique.map(x=>String(x.id)).sort();const encoded=new TextEncoder().encode(key+'|'+ids.join('|'));const hash=await crypto.subtle.digest('SHA-256',encoded);const fp=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');await enqueue(s,user,'contact_duplicate','contact:'+fp,unique.map(c=>({record_id:c.id,name:c.name,email:c.email,phone:c.phone})),{matched_on:key.split(':')[0],matched_value:key.slice(key.indexOf(':')+1),count:unique.length});count++;}return count;}
async function scanOrphans(s,user,files){const known=new Set(files.map(f=>f.storage_path).filter(Boolean));const found=[];const queue=[user+'/'];let visited=0;while(queue.length&&visited<5000&&!stopped){const prefix=queue.shift();let offset=0;while(offset<10000&&!stopped){const result=await bridge(s,{action:'storage',bucket:'files',operation:'list',path:prefix,prefix,limit:500,offset});for(const item of result.items||[]){const name=String(item.name||'');if(!name||name==='.'||name==='..')continue;const path=prefix+name;if(item.id==null){queue.push(path+'/');continue;}visited++;if(!known.has(path)&&!name.startsWith('.'))found.push({path,name,size:Number(item.metadata?.size||0)});}if((result.items||[]).length<500)break;offset+=500;}}let count=0;for(const item of found){if(stopped)break;if(!item.size||item.size>50*1024*1024)continue;const hash=await digest(s,user,item.path,item.size);const refs=[{provider:'supabase',path:item.path,name:item.name,size:item.size}];await enqueue(s,user,'orphaned_storage','sha256:'+hash,refs,{name:item.name,size:item.size,reason:'storage_object_without_file_record',algorithm:'SHA-256'});count++;}return count;}
const GOOGLE_CLIENT_ID='991801802842-2r9qtp5bbc3geu2mtpk0oegii50jp6bd.apps.googleusercontent.com';
let googleToken='',googleTokenExpiry=0,googleTokenClient=null;
function googleReady(){return !!googleToken&&Date.now()<googleTokenExpiry;}
async function connectGoogleDrive(){if(!window.google?.accounts?.oauth2){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=resolve;script.onerror=()=>reject(Error('Le service de connexion Google ne se charge pas.'));document.head.append(script);});}return new Promise((resolve,reject)=>{googleTokenClient=window.google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.readonly',include_granted_scopes:true,callback:response=>{if(response.error||!response.access_token){reject(Error('Autorisation Google Drive refusée : '+(response.error||'jeton absent')));return;}googleToken=response.access_token;googleTokenExpiry=Date.now()+Math.max(0,Number(response.expires_in||3600)-60)*1000;$('scan-google-drive').disabled=false;status.textContent='Google Drive est connecté pour cette session. Tu peux lancer son analyse.';resolve(true);},error_callback:error=>reject(Error('Connexion Google interrompue : '+error.type))});googleTokenClient.requestAccessToken({prompt:'consent'});});}
async function googleFetch(url){if(!googleReady())throw Error('Reconnecte Google Drive avant de lancer son analyse.');const response=await fetch(url,{headers:{Authorization:'Bearer '+googleToken}});if(!response.ok){const body=await response.json().catch(()=>({}));if(response.status===401){googleToken='';googleTokenExpiry=0;$('scan-google-drive').disabled=true;}throw Error(body.error?.message||'Google Drive a répondu '+response.status);}return response;}
async function scanGoogleDrive(){const button=$('scan-google-drive');button.disabled=true;try{const active=await session();userId=active.user.id;if(!googleReady())await connectGoogleDrive();status.textContent='Lecture de Google Drive…';let pageToken='',files=[],pages=0;do{const params=new URLSearchParams({q:"trashed = false and mimeType != 'application/vnd.google-apps.folder'",fields:'nextPageToken,files(id,name,size,mimeType,modifiedTime)',pageSize:'1000'});if(pageToken)params.set('pageToken',pageToken);const response=await googleFetch('https://www.googleapis.com/drive/v3/files?'+params);const data=await response.json();files.push(...(data.files||[]));pageToken=data.nextPageToken||'';pages++;if(pages>100)throw Error('Bibliothèque Drive trop volumineuse pour une seule analyse.');}while(pageToken);const candidates=files.filter(f=>f.id&&f.size&&Number(f.size)>0&&Number(f.size)<=50*1024*1024&&!String(f.mimeType||'').startsWith('application/vnd.google-apps.'));const groups=new Map();let checked=0;for(const file of candidates){const response=await googleFetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media');const bytes=await response.arrayBuffer();if(bytes.byteLength!==Number(file.size))continue;const digest=await crypto.subtle.digest('SHA-256',bytes);const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');if(!groups.has(hash))groups.set(hash,[]);groups.get(hash).push(file);checked++;if(checked%10===0)status.textContent='Google Drive : '+checked+' fichier(s) comparé(s)…';}let duplicates=0;for(const [hash,items] of groups){if(items.length<2)continue;const refs=items.map(f=>({provider:'gdrive',record_id:null,path:'gdrive/'+f.id,name:f.name,size:Number(f.size),mime_type:f.mimeType,modified_time:f.modifiedTime}));await enqueue(null,userId,'file_duplicate','sha256:gdrive:'+hash,refs,{provider:'Google Drive',name:items[0].name,size:Number(items[0].size),count:items.length,algorithm:'SHA-256'});duplicates++;}status.textContent='Analyse Google Drive terminée : '+checked+' fichier(s) comparé(s), '+duplicates+' groupe(s) de doublons exacts transmis à la file de vérification.';await $('load-cloud-queue').click();}catch(e){status.textContent='Analyse Google Drive impossible : '+e.message;}finally{button.disabled=!googleReady();}}
let userId=null;
async function run(){if($('run-cloud-analysis')?.disabled)return;const active=await session();userId=active.user.id;stopped=false;const button=$('run-cloud-analysis');button.disabled=true;const stop=$('stop-cloud-analysis');if(stop)stop.hidden=false;try{const s=await session(),user=s.user.id;let cfg=readLocalSettings();const settings=await central.from('mon_nuage_analysis_settings').select('*').eq('user_id',user).maybeSingle();if(!settings.error&&settings.data)cfg=settings.data;const enabled=(key)=>cfg[key]!==false;const files=await getFiles(s,user);let result=[];if(enabled('photo_duplicates_enabled'))result.push('Photos : '+await scanExact(s,user,files.filter(f=>String(f.type).toLowerCase()==='image'),'photo_duplicate')+' fichiers lus');if(enabled('file_duplicates_enabled'))result.push('Fichiers : '+await scanExact(s,user,files.filter(f=>String(f.type).toLowerCase()!=='image'),'file_duplicate')+' fichiers lus');if(enabled('contact_duplicates_enabled'))result.push('Contacts : '+await scanContacts(s,user)+' groupes');if(enabled('orphaned_storage_enabled'))result.push('Objets orphelins : '+await scanOrphans(s,user,files)+' éléments');status.textContent=stopped?'Analyse arrêtée. Les résultats déjà vérifiés sont conservés.': 'Analyse terminée. '+result.join(' · ');$('load-cloud-queue')?.click();}catch(e){status.textContent='Analyse impossible : '+e.message;}finally{button.disabled=false;if(stop)stop.hidden=true;}}
$('run-cloud-analysis')?.addEventListener('click',run);$('connect-google-drive')?.addEventListener('click',async()=>{try{await connectGoogleDrive();}catch(e){status.textContent=e.message;}});$('scan-google-drive')?.addEventListener('click',scanGoogleDrive);
$('stop-cloud-analysis')?.addEventListener('click',()=>{stopped=true;status.textContent='Arrêt demandé…';});
