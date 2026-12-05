import {fileUrl} from './storage-drive.js?v=content26';
const MAX_ARCHIVE=50*1048576,MAX_ENTRY=12*1048576,MAX_TOTAL=80*1048576;
function crc32(data){const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);table[n]=c>>>0;}let crc=0xffffffff;for(const b of data)crc=table[(crc^b)&255]^(crc>>>8);return(crc^0xffffffff)>>>0;}
export function zipEntries(bytes){
 if(bytes.length>MAX_ARCHIVE||bytes.length<22)throw Error('Archive trop grande ou invalide');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50&&i+22+view.getUint16(i+20,true)===bytes.length){end=i;break;}
 if(end<0)throw Error('Fin ZIP introuvable');
 const count=view.getUint16(end+10,true),centralSize=view.getUint32(end+12,true),central=view.getUint32(end+16,true);
 if(view.getUint16(end+4,true)||view.getUint16(end+6,true)||view.getUint16(end+8,true)!==count||count===65535||central===0xffffffff)throw Error('ZIP multi-volume ou ZIP64 non pris en charge');
 if(count>200||centralSize>2*1048576||central+centralSize>end)throw Error('Archive trop volumineuse ou incohérente');
 const entries=[];let offset=central,total=0;
 for(let i=0;i<count;i++){
 if(offset+46>central+centralSize||view.getUint32(offset,true)!==0x02014b50)throw Error('Table ZIP invalide');
 const flags=view.getUint16(offset+8,true),method=view.getUint16(offset+10,true),crc=view.getUint32(offset+16,true),compressed=view.getUint32(offset+20,true),size=view.getUint32(offset+24,true),nameLength=view.getUint16(offset+28,true),extraLength=view.getUint16(offset+30,true),commentLength=view.getUint16(offset+32,true),local=view.getUint32(offset+42,true),next=offset+46+nameLength+extraLength+commentLength;
 if(next>central+centralSize||local+30>central||compressed===0xffffffff||size===0xffffffff)throw Error('Entrée ZIP hors limites');
 const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+nameLength));
 if(!name||name.includes('\0')||name.includes('\\')||name.startsWith('/')||/^[a-z]:/i.test(name)||name.split('/').includes('..'))throw Error('Chemin dangereux dans l’archive');
 total+=size;if(size>MAX_ENTRY||total>MAX_TOTAL||size>1048576&&size/Math.max(1,compressed)>200)throw Error('Décompression refusée : limites de sécurité dépassées');
 if(flags&1)throw Error('Archive chiffrée : utilisez une application compatible');
 if(![0,8].includes(method))throw Error('Méthode de compression non prise en charge');
 entries.push({name,flags,method,crc,compressed,size,local,central});offset=next;
 }
 if(offset!==central+centralSize)throw Error('Taille du répertoire ZIP incohérente');return entries;
}
async function readBounded(stream,limit,signal){const reader=stream.getReader(),chunks=[];let total=0;try{while(true){if(signal?.aborted)throw Error('Lecture arrêtée');const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>limit)throw Error('Limite de taille dépassée');chunks.push(value);}const all=new Uint8Array(total);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}return all;}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
export async function extractEntry(bytes,entry,signal){
 if(signal?.aborted)throw Error('Lecture arrêtée');const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),p=entry.local;
 if(p+30>bytes.length||view.getUint32(p,true)!==0x04034b50||view.getUint16(p+6,true)&1||view.getUint16(p+8,true)!==entry.method)throw Error('En-tête local ZIP invalide');
 const start=p+30+view.getUint16(p+26,true)+view.getUint16(p+28,true);if(start+entry.compressed>entry.central)throw Error('Contenu ZIP hors limites');
 let data=bytes.subarray(start,start+entry.compressed);
 if(entry.method===8){if(typeof DecompressionStream==='undefined')throw Error('Décompression locale indisponible : téléchargez l’original');let decoder;try{decoder=new DecompressionStream('deflate-raw');}catch{throw Error('Compression ZIP non prise en charge par ce navigateur');}data=await readBounded(new Blob([data]).stream().pipeThrough(decoder),MAX_ENTRY,signal);}
 if(data.length!==entry.size||crc32(data)!==entry.crc)throw Error('Intégrité du fichier non confirmée');return data;
}
export function attachDocumentTools({container,file,db}){
 const extension=String(file.name||'').split('.').pop().toLowerCase();if(!['docx','pages','zip'].includes(extension))return;
 const make=(tag,text)=>{const element=document.createElement(tag);if(text)element.textContent=text;return element;};
 const panel=make('section');panel.className='panel';panel.style.cssText='max-height:65dvh;overflow:auto;width:100%;background:var(--card);color:var(--text)';
 const start=make('button',extension==='docx'?'Lire le texte Word localement':extension==='pages'?'Chercher un aperçu Pages incorporé':'Voir le contenu du ZIP');start.type='button';start.className='btn';
 const stop=make('button','Arrêter la lecture');stop.type='button';stop.className='btn';stop.disabled=true;
 const status=make('p','Lecture sur cet appareil, sans service de conversion. Aucun import ni extraction automatique vers votre espace.');status.setAttribute('role','status');const content=make('div');panel.append(start,stop,status,content);container.append(panel);
 let controller,urls=[];const release=()=>{controller?.abort();for(const url of urls)URL.revokeObjectURL(url);urls=[];};stop.onclick=()=>{controller?.abort();status.textContent='Arrêt demandé';};
 const observer=new MutationObserver(()=>{if(!panel.isConnected){release();observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});
 start.onclick=async()=>{
 release();controller=new AbortController();start.disabled=true;stop.disabled=false;content.replaceChildren();status.textContent='Lecture locale du document…';const timer=setTimeout(()=>controller.abort(),20000);
 try{
 if(Number(file.size)>MAX_ARCHIVE)throw Error('Maximum 50 Mo pour cet aperçu');const url=await fileUrl(file.storage_path,db);if(controller.signal.aborted)throw Error('Lecture arrêtée ou délai dépassé');const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw Error('Fichier inaccessible : HTTP '+response.status);if(!response.body)throw Error('Lecture progressive indisponible : utilisez Télécharger');const bytes=await readBounded(response.body,MAX_ARCHIVE,controller.signal);const entries=zipEntries(bytes);
 if(extension==='docx'){
 const entry=entries.find(e=>e.name==='word/document.xml');if(!entry)throw Error('Contenu Word introuvable');if(entry.size>5*1048576)throw Error('Texte Word trop volumineux pour l’aperçu');const data=await extractEntry(bytes,entry,controller.signal);const xmlText=new TextDecoder().decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(xmlText))throw Error('Déclarations XML non autorisées');const xml=new DOMParser().parseFromString(xmlText,'application/xml');if(xml.getElementsByTagName('parsererror').length)throw Error('Document XML invalide');const paragraphs=[...xml.getElementsByTagNameNS('*','p')];let length=0;for(const p of paragraphs.slice(0,3000)){const text=[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('');length+=text.length;if(length>250000)break;content.append(make('p',text));}status.textContent='Aperçu du texte Word, limité à 3 000 paragraphes et 250 000 caractères. La mise en page, les images et les annotations ne sont pas reproduites. Téléchargez l’original pour la version complète.';
 }else if(extension==='pages'){
 const names=['quicklook/preview.pdf','preview.pdf','quicklook/preview.jpg','preview.jpg','quicklook/preview.png','preview.png'];const entry=names.map(name=>entries.find(e=>e.name.toLowerCase()===name)).find(Boolean);if(!entry)throw Error('Aucun aperçu incorporé : ouvrez l’original dans Pages');const data=await extractEntry(bytes,entry,controller.signal),pdf=entry.name.toLowerCase().endsWith('.pdf'),mime=pdf?'application/pdf':entry.name.toLowerCase().endsWith('.png')?'image/png':'image/jpeg';const preview=make(pdf?'iframe':'img');const address=URL.createObjectURL(new Blob([data],{type:mime}));urls.push(address);preview.src=address;preview.title=file.name;if(pdf)preview.setAttribute('sandbox','allow-downloads');else preview.alt='Aperçu incorporé du document Pages';preview.style.cssText='width:100%;min-height:260px;max-height:55dvh;object-fit:contain';content.append(preview);status.textContent='Aperçu incorporé au document Pages, pas un éditeur Pages. Sa présence et sa lisibilité dépendent du fichier et du navigateur.';
 }else{
 for(const entry of entries){const row=make('div');row.append(make('p',entry.name+' — '+entry.size+' octets'));if(!entry.name.endsWith('/')){const button=make('button','Préparer ce fichier');button.type='button';button.className='btn';button.onclick=async()=>{button.disabled=true;try{const data=await extractEntry(bytes,entry,controller.signal),url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));urls.push(url);const link=make('a','Enregistrer ce fichier');link.className='btn';link.href=url;link.download=entry.name.split('/').pop();row.append(link);}catch(e){row.append(make('p',e.message));}finally{button.disabled=false;}};row.append(button);}content.append(row);}status.textContent=entries.length+' entrée(s). Choisissez explicitement chaque fichier à enregistrer. Aucun fichier n’est exécuté ni ajouté automatiquement dans Mon nuage.';
 }
 }catch(error){status.textContent=controller.signal.aborted?'Lecture arrêtée ou délai de 20 secondes dépassé. L’original est conservé.':error.message+' — L’original et son téléchargement restent disponibles.';}
 finally{clearTimeout(timer);start.disabled=false;stop.disabled=true;}
 };
}