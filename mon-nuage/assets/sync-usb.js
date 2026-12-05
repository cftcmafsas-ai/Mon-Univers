import {centralAuth} from './central-auth.js?v=4';
import {uploadStoredVerified,catalogFileId} from './storage-drive.js?v=content26';

const db=centralAuth;
const {data:auth,error:authError}=await db.auth.getUser();
if(authError||!auth.user){location.replace('index.html');throw Error('Connexion requise');}
const user=auth.user,root=document.getElementById('usb-sync');
if(root){
 const pick=root.querySelector('#usb-pick'),run=root.querySelector('#usb-run'),status=root.querySelector('#usb-status'),folder=root.querySelector('#usb-folder');
 const toCloud=root.querySelector('#usb-to-cloud'),toUsb=root.querySelector('#cloud-to-usb');
 const googleToggle=root.querySelector('#google-temp-toggle');
 const say=t=>status.textContent=t;
 if(googleToggle){googleToggle.addEventListener('change',()=>{const details=document.getElementById('settings-storage-options');if(details){details.open=googleToggle.checked;if(googleToggle.checked)details.scrollIntoView({behavior:'smooth',block:'center'});}else{say('Le panneau Google Drive temporaire n’est pas encore chargé. Recharge les paramètres puis réessaie.');}});document.addEventListener('toggle',event=>{if(event.target?.id==='settings-storage-options')googleToggle.checked=event.target.open;},true);}
 let directory=null,busy=false;
 const safeName=n=>String(n||'fichier').replaceAll('/','_').replaceAll(String.fromCharCode(92),'_').replaceAll(String.fromCharCode(0),'_');
 const kind=f=>{const ext=String(f.name).toLowerCase().split('.').pop();return f.type?.startsWith('image/')||['heic','heif','jpg','jpeg','png','gif','webp','avif','tif','tiff'].includes(ext)?'image':f.type?.startsWith('video/')?'video':f.type?.startsWith('audio/')?'audio':'document';};
 function transferLimit(field){try{const p=JSON.parse(localStorage.getItem('transfer-options-v1:'+user.id)||'{}');return Math.max(1,Math.min(24,Number(p[field])||24));}catch{return 24;}}
 async function runPool(items,limit,task){let next=0;const workers=Array.from({length:Math.min(limit,items.length)},async()=>{while(true){const index=next++;if(index>=items.length)return;await task(items[index],index);}});await Promise.all(workers);}
 async function walk(handle){const found=[];for await(const entry of handle.values()){if(entry.kind==='file'){const file=await entry.getFile();found.push({file,relative:entry.name});}}return found;}
 async function cloudRows(){const rows=[];for(let offset=0;;offset+=1000){const result=await db.from('files').select('id,name,type,size,mime_type,storage_path,folder').eq('user_id',user.id).order('name').range(offset,offset+999);if(result.error)throw result.error;rows.push(...(result.data||[]));if((result.data||[]).length<1000)break;}return rows;}
 async function downloadToUsb(item,onProgress=()=>{}){
  const signed=await db.storage.from('mon-univers-private').createSignedUrl(item.storage_path,3600);
  if(signed.error||!signed.data?.signedUrl)throw signed.error||Error('Lien de téléchargement indisponible');
  const response=await fetch(signed.data.signedUrl);if(!response.ok)throw Error('Téléchargement HTTP '+response.status);
  const handle=await directory.getFileHandle(safeName(item.name),{create:true});
  const writable=await handle.createWritable();let received=0;
  try{
   if(response.body?.getReader){const reader=response.body.getReader();while(true){const part=await reader.read();if(part.done)break;received+=part.value.byteLength;await writable.write(part.value);onProgress(received,Number(item.size)||0);}}
   else{const blob=await response.blob();received=blob.size;await writable.write(blob);onProgress(received,Number(item.size)||0);}
   if(received!==Number(item.size))throw Error('Taille reçue différente : fichier non écrit');
   await writable.close();
  }catch(error){try{await writable.abort(error);}catch{}throw error;}
 }
 pick.addEventListener('click',async()=>{
  if(!('showDirectoryPicker'in window)){say('Ce navigateur ne permet pas de choisir un dossier USB directement. Essaie Chrome ou Edge sur ordinateur, dans une page sécurisée.');return;}
  try{directory=await window.showDirectoryPicker({id:'mon-nuage-usb',mode:'readwrite'});folder.textContent='Dossier connecté : '+directory.name;say('Dossier prêt. Les fichiers directement à sa racine seront synchronisés ; les sous-dossiers ne sont pas inclus.');run.disabled=false;}
  catch(e){if(e.name!=='AbortError')say('Connexion du dossier impossible : '+e.message);}
 });
 run.addEventListener('click',async()=>{
  if(busy||!directory)return;
  if(!toCloud.checked&&!toUsb.checked){say('Coche au moins un sens de synchronisation.');return;}
  busy=true;run.disabled=true;pick.disabled=true;let sent=0,received=0,skipped=0,failed=0;
  try{
   const local=await walk(directory),cloud=await cloudRows();
   const localByName=new Map(local.map(x=>[x.file.name,x]));
   const cloudByName=new Map(cloud.map(x=>[x.name,x]));
   if(toCloud.checked){
    const candidates=local.filter(item=>{const existing=cloudByName.get(item.file.name);if(existing){skipped++;return false;}if(!item.file.size){skipped++;return false;}return true;});
    let finished=0,doneBytes=0;const totalBytes=candidates.reduce((n,item)=>n+item.file.size,0),progress=new Map();
    const updateUploadStatus=()=>{const active=[...progress.entries()].map(([name,value])=>name+' '+Math.round(value.sent/Math.max(1,value.total)*100)+'%').slice(0,2).join(' · ');const currentBytes=doneBytes+[...progress.values()].reduce((n,value)=>n+value.sent,0);const pct=totalBytes?Math.min(100,Math.round(currentBytes/totalBytes*100)):100;say('Clé USB → Mon Nuage : '+finished+'/'+candidates.length+' fichier(s), '+pct+' %'+(active?' — '+active:''));};
    await runPool(candidates,transferLimit('uploads'),async item=>{
     const identity=await catalogFileId('usb:'+item.file.name+':'+item.file.size+':'+(item.file.lastModified||0),user.id),path=user.id+'/mon-nuage/usb-'+identity+'-'+safeName(item.file.name),id=await catalogFileId(path,user.id);let uploaded=false;
     try{
      await uploadStoredVerified(path,item.file,db,(sentBytes,total)=>{progress.set(item.file.name,{sent:sentBytes,total});updateUploadStatus();});
      uploaded=true;
      const row={id,user_id:user.id,name:item.file.name,type:kind(item.file),size:item.file.size,mime_type:item.file.type||null,storage_path:path,folder:'',tags:[],is_favorite:false};
      const saved=await db.from('files').insert(row);if(saved.error)throw saved.error;
      sent++;cloudByName.set(item.file.name,row);doneBytes+=item.file.size;finished++;progress.delete(item.file.name);updateUploadStatus();
     }catch(error){failed++;progress.delete(item.file.name);if(uploaded){try{await db.storage.from('mon-univers-private').remove([path]);}catch{}}say('Envoi USB de « '+item.file.name+' » impossible : '+error.message);}
    });
   }
   if(toUsb.checked){
    const fresh=await cloudRows();
    const candidates=fresh.filter(item=>{
     if(item.folder){skipped++;return false;}
     if(String(item.storage_path||'').startsWith('gdrive/')){skipped++;return false;}
     const localItem=localByName.get(item.name);
     if(localItem){skipped++;return false;}
     return true;
    });
    let finished=0,doneBytes=0;const totalBytes=candidates.reduce((n,item)=>n+(Number(item.size)||0),0),progress=new Map();
    const updateDownloadStatus=()=>{const active=[...progress.entries()].map(([name,value])=>name+' '+Math.round(value.sent/Math.max(1,value.total)*100)+'%').slice(0,2).join(' · ');const currentBytes=doneBytes+[...progress.values()].reduce((n,value)=>n+value.sent,0);const pct=totalBytes?Math.min(100,Math.round(currentBytes/totalBytes*100)):100;say('Mon Nuage → clé USB : '+finished+'/'+candidates.length+' fichier(s), '+pct+' %'+(active?' — '+active:''));};
    await runPool(candidates,transferLimit('downloads'),async item=>{
     try{await downloadToUsb(item,(sentBytes,total)=>{progress.set(item.id,{sent:sentBytes,total});updateDownloadStatus();});received++;finished++;doneBytes+=Number(item.size)||0;progress.delete(item.id);updateDownloadStatus();}
     catch(error){failed++;finished++;progress.delete(item.id);updateDownloadStatus();say('Copie USB de « '+item.name+' » impossible : '+error.message);}
    });
   }
   say('Synchronisation terminée : '+sent+' envoyé(s) vers Mon Nuage, '+received+' copié(s) sur la clé, '+skipped+' ignoré(s) (déjà présent(s), conflit, fichier vide ou source Google), '+failed+' erreur(s). Aucun fichier source n’a été supprimé ni remplacé.');
  }catch(e){say('Synchronisation interrompue : '+e.message+' — les fichiers déjà copiés restent conservés.');}
  finally{busy=false;run.disabled=false;pick.disabled=false;}
 });
}
