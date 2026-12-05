import {centralAuth} from './central-auth.js?v=4';
import {storageLink,bindMedia,fileUrl,providerControl,uploadDrive,copyStored,removeStored,ensureStorageAccess} from './storage-drive.js?v=content24';
import {openDuplicateResolution} from './duplicate-resolution.js?v=refresh22';
const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const panel=make('section');panel.className='panel';panel.id='local-photo-comparison';
const start=make('button','Analyser les versions et leur définition');start.className='btn primary';start.type='button';
const stop=make('button','Arrêter cette analyse');stop.className='btn';stop.type='button';stop.disabled=true;
const report=make('button','Exporter la sélection CSV');report.className='btn';report.type='button';report.disabled=true;
const status=make('p','Prêt. Les bibliothèques sont chargées uniquement au lancement.');status.setAttribute('role','status');
const output=make('div');
panel.append(make('h2','Comparer les versions dans ce navigateur'),make('p','Analyse gratuite avec OpenCV.js et exifr. Aucun envoi à un service d’analyse tiers. La netteté est un indicateur, pas une note universelle de qualité. Les cases de cette liste servent au rapport CSV. Le traitement demande une sélection distincte et une confirmation ; les ressemblances restent à vérifier. Le traitement des copies choisies est disponible dans chaque groupe, après récapitulatif et confirmation.'),start,stop,report,status,output);
document.querySelector('main').prepend(panel);
const style=make('style');style.textContent='#local-photo-comparison [hidden]{display:none!important}.local-photo-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:14px}.local-photo-card{border:1px solid #aaa5;border-radius:16px;padding:14px;min-width:0}.local-photo-card p{overflow-wrap:anywhere}.local-photo-card img{width:100%;height:180px;object-fit:contain}.local-photo-card label{display:flex;gap:10px;align-items:center}.local-photo-card input{width:22px;height:22px}.local-photo-card details{margin:10px 0}';document.head.append(style);
let worker,sequence=0,pending=new Map(),cancelled=false,results=[],selected=new Set(),groupResults=[];
function closeWorker(){worker?.terminate();worker=null;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Analyse arrêtée'));}pending.clear();}
function callWorker(message,transfers=[]){
 if(!worker){worker=new Worker(new URL('./photo-compare-worker.js?v=refresh22',import.meta.url));worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;clearTimeout(p.timer);pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.result);};worker.onerror=e=>{status.textContent='Erreur du moteur local : '+e.message;closeWorker();};}
 return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);closeWorker();reject(Error('Moteur photo sans réponse. Relancez ou utilisez Copies identiques, indépendant d’OpenCV.'));},message.type==='init'?Math.min(120,Math.max(15,Number(localStorage.getItem('photo-engine-timeout'))||35))*1000:120000);pending.set(id,{resolve,reject,timer});worker.postMessage({...message,id},transfers);});
}
function hamming(a,b){let d=0;for(let i=0;i<64;i++)d+=a[i]!==b[i];return d;}
function yieldUI(){return new Promise(r=>setTimeout(r,0));}
async function analyze(file,db){
 if(Number(file.size)>50*1048576)throw Error('Plus de 50 Mo : fichier laissé à vérifier pour limiter la mémoire');
 const url=await fileUrl(file.storage_path,db);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
 let response,blob;
 try{response=await fetch(url,{signal:controller.signal});if(!response.ok)throw Error('Téléchargement HTTP '+response.status);blob=await response.blob();}finally{clearTimeout(timeout);}
 if(blob.size>50*1048576)throw Error('Taille réelle supérieure à 50 Mo');
 const objectUrl=URL.createObjectURL(blob),img=new Image();
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Décodage trop long')),30000);img.onload=()=>{clearTimeout(timer);resolve();};img.onerror=()=>{clearTimeout(timer);reject(Error('Format non décodable par ce navigateur'));};img.src=objectUrl;});
  const width=img.naturalWidth,height=img.naturalHeight;
  if(!width||!height||width*height>32000000)throw Error('Dimensions absentes ou supérieures à 32 mégapixels : vérification manuelle');
  const scale=Math.min(1,256/Math.max(width,height));
  const canvas=make('canvas');canvas.width=Math.max(3,Math.round(width*scale));canvas.height=Math.max(3,Math.round(height*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(img,0,0,canvas.width,canvas.height);
  const rgba=context.getImageData(0,0,canvas.width,canvas.height).data.buffer;
  const bytes=await blob.arrayBuffer();
  const computed=await callWorker({type:'analyze',rgba,bytes,width:canvas.width,height:canvas.height},[rgba,bytes]);
  canvas.width=canvas.height=1;
  return {...file,...computed,width,height,actualSize:blob.size,format:blob.type||'Non indiqué',url};
 }finally{img.src='';URL.revokeObjectURL(objectUrl);}
}
async function groupPhotos(){
 const assigned=new Set(),groups=[];
 for(let i=0;i<results.length;i++){
  if(cancelled)break;if(assigned.has(i))continue;
  const reference=results[i],group=[reference];
  for(let j=i+1;j<results.length;j++){
   if(assigned.has(j))continue;const other=results[j];
   const ratio=Math.abs(reference.width/reference.height-other.width/other.height)/(reference.width/reference.height);
   if(reference.hash===other.hash||(ratio<0.01&&hamming(reference.phash,other.phash)<=4)){group.push(other);assigned.add(j);}
   if(j%500===0){await yieldUI();if(cancelled)break;}
  }
  if(group.length>1)groups.push(group);await yieldUI();
 }
 return groups;
}
function render(){
 output.replaceChildren();selected.clear();
 for(const [index,group]of groupResults.entries()){
  const exact=group.every(f=>f.hash===group[0].hash);
  const sorted=[...group].sort((a,b)=>b.width*b.height-a.width*a.height||b.sharpness-a.sharpness||String(a.id).localeCompare(String(b.id)));
  const keeper=sorted[0],section=make('section');section.className='panel';
  section.append(make('h3','Groupe '+(index+1)+' — '+group.length+' fichiers'),make('p',exact?'Contenu strictement identique : aucune différence de qualité entre ces copies. Une destination est proposée ; aucune suppression n’est présélectionnée dans la fenêtre de traitement.':'Ressemblance détectée, à vérifier. Version de plus grande définition proposée en premier ; cela ne prouve pas qu’il s’agit de l’original. Aucune suppression présélectionnée.'));
  const grid=make('div');grid.className='local-photo-grid';
  for(const f of sorted){
   const card=make('article');card.className='local-photo-card';const img=make('img');img.src=f.url;img.alt=f.name;img.loading='lazy';
   card.append(img,make('h4',f.id===keeper.id?'Version proposée à conserver':'Autre copie'),make('p',f.name),make('p',f.width+' × '+f.height+' pixels · '+(f.width*f.height/1000000).toFixed(2)+' Mpx'),make('p',(f.actualSize/1048576).toFixed(3)+' Mo · '+f.actualSize.toLocaleString('fr-FR')+' octets · '+f.format),make('p','Netteté indicative : '+f.sharpness.toFixed(1)+' (images comparables seulement)'));
   const details=make('details');details.append(make('summary','Dates, appareil et informations supplémentaires'),make('p','Dossier : '+(f.folder||'Racine')),make('p','Ajout au compte : '+(f.created_at?new Date(f.created_at).toLocaleString('fr-FR'):'Non indiqué')),make('p','Prise de vue : '+(f.meta.DateTimeOriginal?new Date(f.meta.DateTimeOriginal).toLocaleString('fr-FR'):'Non indiquée')),make('p','Appareil : '+([f.meta.Make,f.meta.Model].filter(Boolean).join(' ')||'Non indiqué')),make('p','Logiciel déclaré : '+(f.meta.Software||'Non indiqué')),make('p','Métadonnées : '+f.metadataStatus),make('p','Identifiant : '+f.id));card.append(details);
   const open=make('a','Ouvrir pour comparer');open.className='btn';open.href=f.url;open.target='_blank';open.rel='noopener noreferrer';card.append(open);
   const label=make('label'),check=make('input');check.type='checkbox';check.checked=exact&&f.id!==keeper.id;
   if(check.checked)selected.add(f.id);
   check.onchange=()=>{if(check.checked)selected.add(f.id);else selected.delete(f.id);};
   label.append(check,make('span','Inclure dans la liste des copies à retirer'));card.append(label);
   const manage=make('a','Gérer ce fichier dans Mes fichiers');manage.href='files.html?file='+encodeURIComponent(f.id);manage.className='btn';card.append(manage);grid.append(card);
  }
  const resolve=make('button','Comparer et traiter les copies choisies');resolve.type='button';resolve.className='btn primary';resolve.onclick=()=>{const db=centralAuth;openDuplicateResolution({db,items:sorted,type:'photo',onDone:async result=>{const ids=new Set(result.removed_ids);results=results.filter(f=>!ids.has(f.id));groupResults=groupResults.map(g=>g.filter(f=>!ids.has(f.id))).filter(g=>g.length>1);render();}});};section.append(resolve,grid);output.append(section);
 }
 report.disabled=!groupResults.length;
 if(!groupResults.length)output.append(make('p','Aucun groupe trouvé parmi les photos effectivement analysées. Les fichiers ignorés ou en erreur ne sont pas couverts.'));
}
stop.onclick=()=>{cancelled=true;status.textContent='Arrêt demandé ; résultats partiels uniquement.';closeWorker();};
start.onclick=async()=>{
 start.disabled=true;stop.disabled=false;report.disabled=true;cancelled=false;results=[];groupResults=[];selected.clear();output.replaceChildren();const errors=[];let scanned=0;
 try{
  status.textContent='Lecture de la liste des photos et du cache local…';
  const db=centralAuth;
  const auth=await db.auth.getUser();if(auth.error||!auth.data.user)throw Error('Connexion requise');const uid=auth.data.user.id;
  const all=[];
  for(let offset=0;!cancelled;offset+=500){const response=await db.from('files').select('id,name,size,storage_path,folder,created_at').eq('user_id',uid).eq('type','image').order('id').range(offset,offset+499);if(response.error)throw response.error;all.push(...response.data);if(response.data.length<500)break;}
  const cacheKey='photo-analysis-computed-v1:'+uid;let stored={};try{const parsed=JSON.parse(localStorage.getItem(cacheKey)||'{}');if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))stored=parsed;}catch{}let reused=0,initialized=false;
for(const file of all){if(cancelled)break;status.textContent='Analyse locale : '+(++scanned)+' / '+all.length+' — '+file.name+' · '+reused+' résultat(s) réutilisé(s)';const key=JSON.stringify([file.id,file.storage_path,file.size,file.created_at]);try{const cached=Number(file.size)>0?stored[key]:null;if(cached&&/^[a-f0-9]{64}$/.test(cached.hash||'')&&/^[01]{64}$/.test(cached.phash||'')&&Number.isFinite(cached.sharpness)&&cached.width>0&&cached.height>0){results.push({...file,...cached,url:await fileUrl(file.storage_path,db)});reused++;}else{if(!initialized){status.textContent='Chargement du moteur photo pour les fichiers non encore analysés…';await callWorker({type:'init'});initialized=true;}const computed=await analyze(file,db);results.push(computed);const {hash,phash,sharpness,meta,metadataStatus,width,height,actualSize,format}=computed;stored[key]={hash,phash,sharpness,meta,metadataStatus,width,height,actualSize,format};}}catch(e){errors.push(file.name+' : '+e.message);if(!worker&&!initialized)throw e;}await yieldUI();}
try{const keys=Object.keys(stored).slice(-500);localStorage.setItem(cacheKey,JSON.stringify(Object.fromEntries(keys.map(k=>[k,stored[k]]))));}catch{}
  if(!cancelled){status.textContent='Comparaison des empreintes visuelles…';groupResults=await groupPhotos();render();}
  status.textContent=(cancelled?'Analyse arrêtée. ':'Analyse terminée. ')+results.length+' photos analysées, '+errors.length+' ignorées ou en erreur, '+groupResults.length+' groupes. Aucun fichier supprimé. Aucune garantie de couverture des recadrages, retouches ou formats non décodables.';
  if(errors.length){const details=make('details');details.append(make('summary','Voir les fichiers non analysés'));for(const error of errors)details.append(make('p',error));output.append(details);}
 }catch(e){status.textContent='Analyse non terminée : '+e.message;}
 finally{start.disabled=false;stop.disabled=true;closeWorker();}
};
report.onclick=()=>{
 const rows=[['groupe','id','nom','largeur_pixels','hauteur_pixels','taille_octets','nettete_indicative','selection_a_retirer','sha256']];
 groupResults.forEach((group,i)=>group.forEach(f=>rows.push([i+1,f.id,f.name,f.width,f.height,f.actualSize,f.sharpness.toFixed(2),selected.has(f.id)?'oui':'non',f.hash])));
 const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';const csv='\uFEFF'+rows.map(row=>row.map(quote).join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=make('a');link.href=url;link.download='comparaison-photos-selection.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
};