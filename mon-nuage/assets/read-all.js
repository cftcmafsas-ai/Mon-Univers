export async function readAllRows(make,{signal,onProgress}={}){
 const all=[];
 for(let offset=0;;offset+=500){
 if(signal?.aborted)throw Error('Lecture annulée');
 const controller=new AbortController();let timer;const cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});let result;
 try{let query=make().range(offset,offset+499);if(typeof query.abortSignal==='function')query=query.abortSignal(controller.signal);result=await Promise.race([query,new Promise((resolve,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Lecture interrompue : aucune réponse dans le délai de 20 secondes. Relancez le chargement.'));},20000);})]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
 if(signal?.aborted)throw Error('Lecture annulée');if(result.error)throw result.error;if(!Array.isArray(result.data))throw Error('Réponse de lecture invalide');const rows=result.data;all.push(...rows);onProgress?.(all.length);if(rows.length<500)return all;await new Promise(resolve=>setTimeout(resolve,0));
 }
}
