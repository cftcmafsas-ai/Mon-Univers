import {requireMonNuageUser,centralAuth} from './central-auth.js?v=6';
const supabase=centralAuth;
const user=await requireMonNuageUser();
const $=id=>document.getElementById(id);
const preferenceCache=new Map();
async function loadPreferences(){
 const {data,error}=await supabase.from('app_preferences').select('preference_key,value').eq('owner_id',user.id).eq('app_slug','mon-nuage');
 if(error)throw new Error('Chargement des paramètres centraux impossible : '+error.message);
 (data||[]).forEach(row=>preferenceCache.set(row.preference_key,row.value));
}
async function savePreference(key,value){
 const {data,error}=await supabase.from('app_preferences').upsert({owner_id:user.id,app_slug:'mon-nuage',preference_key:key,value},{onConflict:'owner_id,app_slug,preference_key'}).select('id').single();
 if(error||!data?.id)throw error||new Error('Enregistrement central non confirmé.');
 preferenceCache.set(key,value);
 return true;
}
await loadPreferences();
$('name').value=user.user_metadata?.name||'';
$('email').value=user.email||'';
if(preferenceCache.get('theme')==='dark'){document.documentElement.dataset.theme='dark';$('theme').textContent='Désactiver';}
$('save').addEventListener('click',async()=>{
 const {error}=await centralAuth.auth.updateUser({data:{name:$('name').value.trim()}});
 $('message').textContent=error?'Enregistrement impossible : '+error.message:'Profil enregistré dans Mon Univers.';
});
$('theme').addEventListener('click',async()=>{
 const dark=document.documentElement.dataset.theme!=='dark';
 const status=$('theme');status.disabled=true;
 try{
  await savePreference('theme',dark?'dark':'light');
  if(dark){document.documentElement.dataset.theme='dark';status.textContent='Désactiver';}
  else{document.documentElement.dataset.theme='';status.textContent='Activer';}
 }catch(error){$('message').textContent='Thème non enregistré : '+error.message;}
 finally{status.disabled=false;}
});
$('logout').addEventListener('click',async()=>{await centralAuth.auth.signOut();location.href='index.html';});

const shortcutsKey='home-shortcuts';
const shortcutDefaults=[
 {id:'files',label:'Mes fichiers',href:'files.html'},
 {id:'collections',label:'Collections',href:'collections.html'},
 {id:'contacts',label:'Contacts et photos',href:'contacts.html'},
 {id:'duplicates',label:'Photos en double',href:'duplicates.html'}
];
let shortcuts=shortcutDefaults.map(x=>({...x,visible:true}));
const savedShortcuts=preferenceCache.get(shortcutsKey);
if(Array.isArray(savedShortcuts)){
 const byId=new Map(shortcutDefaults.map(x=>[x.id,x])),seen=new Set();
 shortcuts=savedShortcuts.filter(x=>byId.has(x.id)&&!seen.has(x.id)&&seen.add(x.id)).map(x=>({...byId.get(x.id),visible:x.visible!==false}));
 shortcuts.push(...shortcutDefaults.filter(x=>!seen.has(x.id)).map(x=>({...x,visible:true})));
}
const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
async function saveShortcuts(){
 try{await savePreference(shortcutsKey,shortcuts.map(({id,visible})=>({id,visible})));$('shortcut-status').textContent='Raccourcis enregistrés dans Mon Univers.';}
 catch(error){$('shortcut-status').textContent='Raccourcis non enregistrés : '+error.message;}
}
function renderShortcuts(){
 const root=$('shortcut-options');if(!root)return;root.replaceChildren();
 shortcuts.forEach((item,index)=>{
  const row=make('div');row.className='md-setting-row';
  const label=make('label');label.className='md-setting-check';
  const box=make('input');box.type='checkbox';box.checked=item.visible;
  box.addEventListener('change',()=>{item.visible=box.checked;saveShortcuts();});
  label.append(box,make('span',item.label));row.append(label);
  const controls=make('div');controls.className='md-setting-order';
  [['↑',-1,'Monter'],['↓',1,'Descendre']].forEach(([glyph,delta,title])=>{
   const b=make('button',glyph);b.type='button';b.className='md-icon-button';b.title=title;b.setAttribute('aria-label',title+' '+item.label);b.disabled=index+delta<0||index+delta>=shortcuts.length;
   b.addEventListener('click',()=>{const target=index+delta;[shortcuts[index],shortcuts[target]]=[shortcuts[target],shortcuts[index]];saveShortcuts();renderShortcuts();});controls.append(b);
  });
  row.append(controls);root.append(row);
 });
 const note=make('p','Coche les raccourcis que tu veux voir sur l’accueil. Utilise les flèches pour changer leur ordre.');note.className='md-settings-help';root.prepend(note);
}
renderShortcuts();

const displayKey='display-options';
let display={stats:true,favorites:true,recent:true,view:'grid',sort:'date',...(preferenceCache.get(displayKey)||{})};
async function saveDisplay(){
 try{await savePreference(displayKey,display);$('display-options-status').textContent='Présentation enregistrée dans Mon Univers.';}
 catch(error){$('display-options-status').textContent='Présentation non enregistrée : '+error.message;}
}
const displayRoot=$('display-options-controls');
if(displayRoot){
 const checks=[['stats','Afficher les statistiques sur l’accueil'],['favorites','Afficher les favoris sur l’accueil'],['recent','Afficher les fichiers récents sur l’accueil']];
 checks.forEach(([key,title])=>{const label=make('label');label.className='md-setting-check md-setting-block';const input=make('input');input.type='checkbox';input.checked=!!display[key];input.addEventListener('change',()=>{display[key]=input.checked;saveDisplay();});label.append(input,make('span',title));displayRoot.append(label);});
 [['view','Affichage des fichiers',[['grid','Grille'],['list','Liste']]],['sort','Tri par défaut',[['date','Plus récents'],['name','Nom A–Z'],['size','Plus volumineux']]]].forEach(([key,title,values])=>{const label=make('label',title);label.className='md-setting-select';const select=make('select');values.forEach(([value,text])=>{const option=make('option',text);option.value=value;select.append(option);});select.value=display[key];select.addEventListener('change',()=>{display[key]=select.value;saveDisplay();});label.append(select);displayRoot.append(label);});
}
const transferRoot=$('transfer-options-controls');
if(transferRoot){
 const key='transfer-options';
 let transfer={uploads:24,localUploads:24,downloads:24,...(preferenceCache.get(key)||{})};
 const addSelect=(id,title,field,options,help,unit='transferts simultanés')=>{
  const label=make('label',title);label.className='md-setting-select';
  const select=make('select');select.id=id;
  options.forEach(n=>{const option=make('option',n+' '+unit);option.value=String(n);select.append(option);});
  select.value=String(transfer[field]);if(!options.includes(Number(select.value)))select.value=String(options[options.length-1]);
  select.addEventListener('change',async()=>{transfer[field]=Number(select.value);select.disabled=true;try{await savePreference(key,transfer);$('transfer-settings-status').textContent='Réglages enregistrés dans Mon Univers.';}catch(error){$('transfer-settings-status').textContent='Réglages non enregistrés : '+error.message;}finally{select.disabled=false;}});
  label.append(select);transferRoot.append(label);
  if(help){const p=make('p',help);p.className='md-settings-help';transferRoot.append(p);}
 };
 addSelect('upload-concurrency','Envois depuis « Ajouter »','uploads',[1,2,4,8,12,16,20,24],'Valeur initiale : 24. S’applique aux envois depuis Ajouter et à la synchronisation Clé USB → Mon Nuage.');
 addSelect('local-upload-concurrency','Transferts depuis le stockage provisoire','localUploads',[1,2,4,8,12,16,20,24],'Ces transferts provisoires seront supprimés au profit du stockage central.');
 addSelect('download-concurrency','Préparation des téléchargements groupés','downloads',[1,2,4,8,12,16,20,24],'S’applique à la préparation des téléchargements groupés et à la copie Mon Nuage → clé USB.','liens préparés simultanément');
}
