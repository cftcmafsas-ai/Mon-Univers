import {requireMonNuageUser,centralAuth} from './central-auth.js?v=8';
import {attachDocumentTools} from './document-local.js?v=documents24';
import {storageLink,bindMedia,openStoredDownload} from './central-storage.js?v=6';
import {readAllRows} from './read-all.js?v=refresh22';
const supabase=centralAuth;
const user=await requireMonNuageUser();
const $=id=>document.getElementById(id);
$('welcome').textContent='Bonjour '+(user.user_metadata?.name||user.email);
$('logout').addEventListener('click',async()=>{await centralAuth.auth.signOut();location.href='index.html';});
const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
function fmt(size){if(!size)return'0 o';const units=['o','Ko','Mo','Go'];let i=0;while(size>=1024&&i<3){size/=1024;i++;}return size.toFixed(i?1:0)+' '+units[i];}
function openViewer(item){
 const container=$('viewer-content');container.replaceChildren();
 const ext=String(item.name||'').split('.').pop().toLowerCase();
 if(['doc','docx','pages','zip'].includes(ext)){
  const title=make('h3',item.name),download=make('button','Ouvrir / Télécharger l’original'),note=make('p','L’original reste inchangé. Les aperçus locaux sont limités selon le format.');
  download.type='button';download.className='btn';download.addEventListener('click',()=>openStoredDownload(item.storage_path,item.name,supabase).catch(e=>{note.textContent=e.message;}));
  container.append(title,note,download);attachDocumentTools({container,file:item,db:supabase});$('viewer').classList.remove('hidden');return;
 }
 const kind=item.type==='image'?'img':item.type==='video'?'video':item.type==='audio'?'audio':'iframe';
 const media=document.createElement(kind);bindMedia(media,item.storage_path,supabase);media.title=item.name;
 if(kind==='img')media.alt=item.name;if(kind==='video'||kind==='audio')media.controls=true;if(kind==='iframe')media.setAttribute('sandbox','allow-downloads');
 container.append(media);$('viewer').classList.remove('hidden');
}
$('close-viewer').addEventListener('click',()=>{$('viewer').classList.add('hidden');$('viewer-content').replaceChildren();});
let files=[];
async function load(){
 try{files=await readAllRows(()=>supabase.from('files').select('*').eq('user_id',user.id).order('id'));files.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));}
 catch(e){$('welcome').textContent='Chargement impossible : '+e.message;return;}
 const total=files.reduce((sum,file)=>sum+(file.size||0),0);
 $('stat-files').textContent=files.length;$('stat-photos').textContent=files.filter(f=>f.type==='image').length;$('stat-videos').textContent=files.filter(f=>f.type==='video').length;$('stat-storage').textContent=fmt(total);
 renderItems('recent',files.slice(0,8));renderItems('favorites',files.filter(f=>f.is_favorite).slice(0,8));
 $('fav-empty').hidden=files.some(f=>f.is_favorite);
}
function renderItems(id,list){
 const root=$(id);root.replaceChildren();
 list.forEach(item=>{
  const card=make('div');card.className='item';
  if(item.type==='image'){const img=make('img');bindMedia(img,item.storage_path,supabase);img.alt=item.name;card.append(img);}
  else card.append(make('span',item.type==='video'?'🎬':item.type==='audio'?'🎵':'📄'));
  const meta=make('div',item.name);meta.className='meta';card.append(meta);
  const favorite=make('button',item.is_favorite?'Retirer des favoris':'Ajouter aux favoris');favorite.type='button';favorite.className='chip';favorite.setAttribute('aria-pressed',String(!!item.is_favorite));
  favorite.addEventListener('click',async event=>{event.stopPropagation();favorite.disabled=true;const result=await supabase.from('files').update({is_favorite:!item.is_favorite}).eq('id',item.id).eq('user_id',user.id);if(result.error){favorite.disabled=false;alert('Favori non enregistré : '+result.error.message);return;}await load();});
  card.append(favorite);card.addEventListener('click',()=>openViewer(item));root.append(card);
 });
}
load();
const shortcutKey='home-shortcuts-v1:'+user.id;
const shortcutDefaults=[
 {id:'files',label:'Mes fichiers',href:'files.html'},
 {id:'collections',label:'Collections',href:'collections.html'},
 {id:'contacts',label:'Contacts et photos',href:'contacts.html'},
 {id:'duplicates',label:'Photos en double',href:'duplicates.html'}
];
let shortcuts=shortcutDefaults.map(x=>({...x,visible:true}));
try{const saved=JSON.parse(localStorage.getItem(shortcutKey));if(Array.isArray(saved)){const byId=new Map(shortcutDefaults.map(x=>[x.id,x]));const seen=new Set();shortcuts=saved.filter(x=>byId.has(x.id)&&!seen.has(x.id)&&seen.add(x.id)).map(x=>({...byId.get(x.id),visible:x.visible!==false}));shortcuts.push(...shortcutDefaults.filter(x=>!seen.has(x.id)).map(x=>({...x,visible:true})));}}catch{}
const grid=document.querySelector('.dashboard-shortcuts .shortcut-grid');
if(grid){
 grid.replaceChildren();
 shortcuts.filter(x=>x.visible).forEach((item,index)=>{
  const link=make('a');link.href=item.href;link.dataset.shortcut=item.id;
  const number=make('span',String(index+1).padStart(2,'0'));const title=make('strong',item.label);
  link.append(number,title);grid.append(link);
 });
 if(!shortcuts.some(x=>x.visible))grid.append(make('p','Aucun raccourci affiché. Tu peux en réactiver dans Paramètres.'));
}
const displayKey='display-options-v1:'+user.id;
let display={stats:true,favorites:true,recent:true,view:'grid',sort:'date'};
try{const saved=JSON.parse(localStorage.getItem(displayKey));if(saved&&typeof saved==='object')display={...display,...saved};}catch{}
const stats=document.querySelector('.stats');if(stats)stats.hidden=!display.stats;
const favoriteSection=$('favorites')?.closest('section');if(favoriteSection)favoriteSection.hidden=!display.favorites;
const recentSection=$('recent')?.closest('section');if(recentSection)recentSection.hidden=!display.recent;
