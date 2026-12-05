import {centralAuth,requireMonNuageUser} from './central-auth.js?v=6';
import {uploadStoredVerified,catalogFileId} from './central-storage.js?v=9';

const root=document.getElementById('local-temporary-storage');
if(root){
 const storeName='temporary-files';
 const input=root.querySelector('#local-temporary-input');
 const choose=root.querySelector('#local-temporary-choose');
 const status=root.querySelector('#local-temporary-status');
 const list=root.querySelector('#local-temporary-list');
 const folderSelect=document.getElementById('import-folder');
 const client=centralAuth;
 let user;
 try { user=await requireMonNuageUser(); }
 catch(error){status.textContent=error.message;choose.disabled=true;}
 if(user){
  const dbName='mon-nuage-local-'+user.id;
  function openDb(){
   return new Promise((resolve,reject)=>{
    const request=indexedDB.open(dbName,1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(storeName)){const store=db.createObjectStore(storeName,{keyPath:'id'});store.createIndex('savedAt','savedAt');}};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||Error('Base locale indisponible'));
    request.onblocked=()=>reject(Error('Fermez les autres onglets Mon Nuage puis réessayez.'));
   });
  }
  async function transaction(mode,action){
   const db=await openDb();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,mode),store=tx.objectStore(storeName);
    let result;
    try{result=action(store);}catch(error){db.close();reject(error);return;}
    tx.oncomplete=()=>{db.close();resolve(result?.result??result);};
    tx.onerror=()=>{const error=tx.error||Error('Opération locale impossible');db.close();reject(error);};
    tx.onabort=()=>{const error=tx.error||Error('Opération locale interrompue');db.close();reject(error);};
   });
  }
  async function all(){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(storeName,'readonly'),request=tx.objectStore(storeName).getAll();request.onsuccess=()=>resolve(request.result||[]);request.onerror=()=>reject(request.error||Error('Lecture locale impossible'));tx.oncomplete=()=>db.close();tx.onerror=()=>{db.close();reject(tx.error||Error('Lecture locale impossible'));};});}
  const fmt=n=>{let v=Number(n)||0,u=['o','Ko','Mo','Go'],i=0;while(v>=1024&&i<3){v/=1024;i++;}return v.toFixed(i?1:0)+' '+u[i];};
  const safeName=n=>String(n||'fichier').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120)||'fichier';
  const kind=f=>f.type?.startsWith('image/')||/\.(heic|heif|jpe?g|png|gif|webp|avif|tiff?)$/i.test(f.name)?'image':f.type?.startsWith('video/')?'video':f.type?.startsWith('audio/')?'audio':'document';
  function button(label,action,style='btn'){const b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;b.addEventListener('click',action);return b;}
  async function refresh(){
   try{
    const rows=(await all()).sort((a,b)=>b.savedAt-a.savedAt);list.replaceChildren();
    if(!rows.length){list.textContent='Aucun fichier provisoire sur cet appareil.';}
    for(const item of rows){
     const card=document.createElement('article');card.className='panel';card.style.margin='10px 0';
     const title=document.createElement('strong');title.textContent=item.name;
     const info=document.createElement('p');info.textContent=fmt(item.size)+' · Ajouté le '+new Date(item.savedAt).toLocaleString('fr-FR');
     const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
     const download=button('Télécharger',()=>{const url=URL.createObjectURL(item.blob),a=document.createElement('a');a.href=url;a.download=item.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);});
     const send=button('Transférer vers Mon Nuage',()=>transfer(item,send),'btn primary');
     const del=button('Supprimer',async()=>{if(!confirm('Supprimer « '+item.name+' » du stockage provisoire de cet appareil ?'))return;try{await transaction('readwrite',s=>s.delete(item.id));await refresh();}catch(e){status.textContent='Suppression impossible : '+e.message;}},'btn');
     actions.append(download,send,del);card.append(title,info,actions);list.append(card);
    }
    const total=rows.reduce((n,x)=>n+(Number(x.size)||0),0);
    let quota='';try{const estimate=await navigator.storage?.estimate?.();if(estimate?.quota)quota=' Espace navigateur estimé : '+fmt(estimate.usage||0)+' utilisé(s) sur '+fmt(estimate.quota)+'.';}catch{}
    status.textContent=rows.length+' fichier(s) provisoire(s), '+fmt(total)+'. Ces fichiers restent dans ce navigateur et ne sont pas synchronisés.'+quota;
   }catch(error){status.textContent='Stockage local indisponible : '+error.message;}
  }
  let activeTransfers=0;const transferWaiters=[];
  function localTransferLimit(){return 3;}
  async function acquireTransferSlot(){
   if(activeTransfers<localTransferLimit()){activeTransfers++;return;}
   await new Promise(resolve=>transferWaiters.push(resolve));
  }
  function releaseTransferSlot(){const next=transferWaiters.shift();if(next)next();else activeTransfers--;}
  async function transfer(item,control){
   control.disabled=true;await acquireTransferSlot();status.textContent='Transfert de « '+item.name+' » vers Mon Nuage… ('+activeTransfers+'/'+localTransferLimit()+')';
   try{
    const path=user.id+'/mon-nuage/local-'+item.id+'-'+safeName(item.name),id=await catalogFileId(path,user.id);
    const existing=await client.from('files').select('id,storage_path').eq('id',id).eq('user_id',user.id).maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data&&existing.data.storage_path!==path)throw Error('Conflit de fichier : aucune donnée locale n’a été supprimée.');
    if(!existing.data){const file=new File([item.blob],item.name,{type:item.type||item.blob.type||'application/octet-stream',lastModified:item.lastModified||Date.now()});await uploadStoredVerified(path,file,client,(sent,total)=>{status.textContent='Transfert de « '+item.name+' » : '+Math.round(sent/Math.max(1,total)*100)+' %';});}
    const folder=folderSelect?.value||'';
    const saved=await client.from('files').upsert({id,user_id:user.id,name:item.name,type:item.kind||'document',size:item.size,mime_type:item.type||null,storage_path:path,folder,tags:[],is_favorite:false},{onConflict:'id',ignoreDuplicates:true});
    if(saved.error)throw saved.error;
    const verify=await client.from('files').select('id,storage_path').eq('id',id).eq('user_id',user.id).single();
    if(verify.error||!verify.data||verify.data.storage_path!==path)throw verify.error||Error('Enregistrement cloud non confirmé.');
    await transaction('readwrite',s=>s.delete(item.id));
    status.textContent='« '+item.name+' » est maintenant enregistré dans Mon Nuage. La copie provisoire locale a été retirée après vérification.';
    await refresh();
   }catch(error){status.textContent='Transfert non terminé : '+error.message+'. Le fichier provisoire est conservé sur cet appareil.';control.disabled=false;}
   finally{releaseTransferSlot();}
  }
  choose.addEventListener('click',()=>input.click());
  input.addEventListener('change',async()=>{
   const files=Array.from(input.files||[]);input.value='';if(!files.length)return;
   choose.disabled=true;let done=0,failed=[];
   try{
    for(const file of files){
     const item={id:crypto.randomUUID(),name:file.name,size:file.size,type:file.type||'',kind:kind(file),lastModified:file.lastModified||Date.now(),savedAt:Date.now(),blob:file};
     const control=button('Transfert en cours',()=>{},'btn primary');
     try{await transfer(item,control);if(!control.disabled)failed.push(file.name+' : transfert non confirmé');else done++;}
     catch(error){failed.push(file.name+' : '+error.message);}
    }
    status.textContent=done+' fichier(s) confirmé(s) dans Mon Univers.'+(failed.length?' Échecs : '+failed.join(' ; '):'');
   }finally{choose.disabled=false;await refresh();}
  });
  (async()=>{try{const pending=(await all()).sort((a,b)=>a.savedAt-b.savedAt);if(pending.length)status.textContent=pending.length+' ancien(s) fichier(s) provisoire(s) à centraliser…';for(const item of pending){const control=button('Transfert automatique',()=>{},'btn primary');await transfer(item,control);if(!control.disabled)break;}await refresh();}catch(error){status.textContent='Centralisation des anciens fichiers provisoires impossible : '+error.message;}})();
 }
}
