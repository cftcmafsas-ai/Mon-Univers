const volumes=document.getElementById('volumes');
const status=document.getElementById('status');
const seen=new Set();
function human(bytes){if(bytes<1024)return bytes+' o';const units=['Ko','Mo','Go','To'];let n=bytes/1024,i=0;while(n>=1024&&i<3){n/=1024;i++}return n.toFixed(1)+' '+units[i]}
function addVolume(v){
  if(seen.has(v.fingerprint))return;seen.add(v.fingerprint);
  const card=document.createElement('section');card.className='volume';
  const title=document.createElement('h2');title.textContent=v.label;
  const info=document.createElement('p');info.textContent=v.mount_point+' · '+v.file_system+' · '+human(v.total_bytes);
  const row=document.createElement('div');row.className='row';
  const accept=document.createElement('button');accept.textContent='Autoriser l’analyse locale';
  const reject=document.createElement('button');reject.textContent='Ignorer';
  accept.addEventListener('click',async()=>{try{await window.__TAURI__.core.invoke('approve_local_scan',{fingerprint:v.fingerprint});status.textContent='Autorisation locale enregistrée pour '+v.label+'. Le raccordement au registre central et à la synchronisation reste à finaliser.';accept.disabled=true}catch(e){status.textContent=String(e)}});
  reject.addEventListener('click',()=>{card.remove();status.textContent='Volume ignoré. Aucun contenu n’a été lu.'});
  row.append(accept,reject);card.append(title,info,row);volumes.prepend(card);
}
window.__TAURI__.event.listen('fifou-volume-detected',event=>addVolume(event.payload));
window.__TAURI__.core.invoke('list_removable_volumes').then(items=>{if(items.length){items.forEach(addVolume)}else{volumes.innerHTML='<p>Aucun disque amovible détecté pour le moment.</p>'}});
