const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function temporary(r){return !r.status||r.status===429||r.status>=500||/load failed|failed to fetch|network|timeout/i.test(r.error?.message||'');}
export async function readContacts(db,uid){
 const all=[];
 for(let offset=0;;offset+=50){
 const controller=new AbortController();let timer;let result;
 try{result=await Promise.race([db.from('photo_contacts').select('*').eq('user_id',uid).order('id').range(offset,offset+49).abortSignal(controller.signal),new Promise((resolve,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Lecture du carnet interrompue après 20 secondes sans réponse. Relancez le chargement.'));},20000);})]);}finally{clearTimeout(timer);}
 if(result.error)throw result.error;if(!Array.isArray(result.data))throw Error('Réponse du carnet invalide');all.push(...result.data);if(result.data.length<50)break;await new Promise(resolve=>setTimeout(resolve,0));
 }
 return all.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'fr',{sensitivity:'base'}));
}
export async function storeContact(db,uid,contact,progress){let last;for(let i=0;i<4;i++){if(i){progress('Nouvelle tentative réseau '+i+' sur 3…');await wait(1000*2**(i-1));let q=db.from('photo_contacts').select('id').eq('user_id',uid).eq('name',contact.name);q=contact.email?q.eq('email',contact.email):q.is('email',null);q=contact.phone?q.eq('phone',contact.phone):q.is('phone',null);const found=await q.limit(1);if(found.error){last=found.error;if(!temporary(found))throw found.error;continue;}if(found.data.length)return;}const r=await db.from('photo_contacts').insert({user_id:uid,...contact});if(!r.error)return;last=r.error;if(!temporary(r))throw r.error;}throw last||Error('Réseau indisponible');}