
let reportURL=null;
async function fetchLocalText(path){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);try{const response=await fetch(path,{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);return await response.text();}finally{clearTimeout(timer);}}
async function parserModule(){let timer;try{return await Promise.race([import('https://cdn.jsdelivr.net/npm/acorn@8.19.0/dist/acorn.mjs'),new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(Error('Chargement du parseur trop long : contrôle incomplet')),20000);})]);}finally{clearTimeout(timer);}}
const key='mes-documents-syntax-result';
const make=(tag,text)=>{const element=document.createElement(tag);if(text)element.textContent=text;return element;};
const dedicated=!!document.getElementById('syntax-results');let running=false;
function show(result){
 const network=result.failures.filter(item=>item.kind==='network').length;
 const syntax=result.failures.filter(item=>item.kind==='syntax').length;
 const summary=result.error?'Contrôle incomplet : '+result.error:network?'Contrôle incomplet : '+network+' fichier(s) inaccessible(s), '+syntax+' erreur(s) de syntaxe.':syntax?syntax+' erreur(s) de syntaxe détectée(s) ; '+result.checked+' fichier(s) analysé(s).':result.checked+' fichier(s) analysé(s) : aucune erreur de syntaxe détectée.';
 if(dedicated){
  document.getElementById('syntax-status').textContent=summary;
  const root=document.getElementById('syntax-results');root.replaceChildren();
  for(const item of result.failures)root.append(make('p',(item.kind==='network'?'Accès réseau : ':'Syntaxe : ')+item.path+' — '+item.error));
  root.append(make('p','Dernier contrôle local : '+new Date(result.at).toLocaleString('fr-FR')));if(reportURL)URL.revokeObjectURL(reportURL);reportURL=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const exportReport=make('a','Enregistrer le rapport JSON');exportReport.className='btn';exportReport.href=reportURL;exportReport.download='diagnostic-mes-documents.json';root.append(exportReport);
  root.append(make('p','Ce contrôle ne teste pas les interactions, les imports, les droits d’accès ni les opérations de stockage.'));
 }else{
  let link=document.getElementById('syntax-summary');
  if(!link){link=make('a');link.id='syntax-summary';link.className='btn';link.href='diagnostics.html';const tools=document.getElementById('page-tools');if(tools)tools.prepend(link);else document.querySelector('main')?.append(link);}
  link.textContent=summary+' Voir le contrôle';
 }
}
async function run(force=false){
 if(running)return;running=true;
 const button=document.getElementById('syntax-run');if(button)button.disabled=true;
 const result={engine:2,at:new Date().toISOString(),checked:0,failures:[],release:null,complete:false};
 try{
  const manifest=JSON.parse(await fetchLocalText('assets/javascript-manifest.json'));
  if(!Array.isArray(manifest.scripts)||!manifest.scripts.length||typeof manifest.release!=='string')throw Error('Manifeste invalide ou vide');
  result.release=manifest.release;
  let cached;try{cached=JSON.parse(localStorage.getItem(key)||'null');}catch{}
  if(!force&&cached?.engine===2&&cached.release===manifest.release&&cached.complete&&!cached.error&&Array.isArray(cached.failures)&&!cached.failures.length){Object.assign(result,cached);return;}
  const {parse}=await parserModule();
  for(const path of [...new Set(manifest.scripts)]){
   if(typeof path!=='string'||!/^assets\/[a-z0-9._-]+\.js$/i.test(path)){result.failures.push({kind:'network',path:String(path),error:'Chemin non autorisé dans le manifeste'});continue;}
   let source;
   try{source=await fetchLocalText(path);}catch(error){result.failures.push({kind:'network',path,error:error.message});continue;}
   result.checked++;if(dedicated)document.getElementById('syntax-status').textContent='Contrôle : '+result.checked+' / '+manifest.scripts.length+' modules';
   try{parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true});}catch(error){result.failures.push({kind:'syntax',path,error:error.message});}
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  result.complete=!result.failures.some(item=>item.kind==='network');
 }catch(error){result.error=error.message;}
 finally{
  try{localStorage.setItem(key,JSON.stringify(result));}catch{}
  if(result.release)show(result);else show({...result,error:result.error||'Version non identifiée'});
  running=false;if(button)button.disabled=false;
 }
}
const button=document.getElementById('syntax-run');if(button)button.onclick=()=>run(true);run(dedicated);