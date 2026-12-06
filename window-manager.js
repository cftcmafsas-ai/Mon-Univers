/* Stage Manager de Mon Univers — bureau interne, fenêtres indépendantes et espaces de travail.
   Le gestionnaire appartient à Mon Univers et non au système d'exploitation.
   Les applications raccordées chargent ce même composant central. */
(async()=>{
'use strict';
if(window.top!==window)return;
if(window.__MU_STAGE_MANAGER__)return;
window.__MU_STAGE_MANAGER__=true;
const KEY='mu-window-manager-v1',CHANNEL='mu-window-manager-sync-v1';
const PROJECT='https://lsvfgknxxbhpsgptfxwt.supabase.co',ANON='sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM';
const defaults={enabled:true,position:'right',layout:'mosaic',autoArrange:true};
let prefs={...defaults};try{prefs={...prefs,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
let windows=[],activeId=null,workspace=1,hidden=false;
const apps=[
{id:'home',name:'Mon Univers',url:'index.html',symbol:'✦',group:'Centre de contrôle'},
{id:'apps',name:'Mes applications',url:'applications.html',symbol:'▦',group:'Centre de contrôle'},
{id:'cloud',name:'Mon Nuage Photo et Messagerie',url:'applications.html?open=mon-nuage',symbol:'☁',group:'Applications'},
{id:'management',name:'Ma Gestion Web',url:'applications.html?open=ma-gestion-web',symbol:'⌘',group:'Applications'},
{id:'music',name:'Ma Musique',url:'applications.html?open=ma-musique',symbol:'♫',group:'Applications'},
{id:'creative',name:'Espace Créatif',url:'applications.html?open=espace-creatif',symbol:'✧',group:'Applications'},
{id:'settings',name:'Paramètres',url:'settings.html',symbol:'⚙',group:'Mon Univers'}
];
let channel;try{channel=new BroadcastChannel(CHANNEL);channel.onmessage=e=>{if(e.data?.type==='prefs'){prefs={...defaults,...e.data.prefs};applyPrefs()}}}catch{}
async function loadCentral(){try{const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2');const client=createClient(PROJECT,ANON,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const {data:{session}}=await client.auth.getSession();if(!session)return;const {data}=await client.from('mon_univers_settings').select('preferences').eq('user_id',session.user.id).maybeSingle();if(data?.preferences?.windowManager){prefs={...defaults,...data.preferences.windowManager};applyPrefs()}}catch(e){console.info('Stage Manager : préférences locales utilisées.',e?.message||e)}}
const css=document.createElement('style');css.textContent=`
#mu-stage-launcher{position:fixed;z-index:2147482000;left:18px;bottom:18px;border:1px solid #c7d9ef;border-radius:16px;padding:11px 15px;background:linear-gradient(135deg,#fff,#edf5ff);color:#34577d;box-shadow:0 10px 32px #456b992b;font:700 13px Inter,system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;gap:9px}
#mu-stage-launcher .mu-stage-symbol{font-size:19px;color:#6b91c5}
#mu-stage{position:fixed;inset:0;z-index:2147481990;display:none;background:radial-gradient(ellipse at 50% 0%,#e9f4ff 0%,#f4f7fc 55%,#e9eff8 100%);color:#294365;font:13px/1.4 Inter,system-ui,sans-serif;overflow:hidden}
#mu-stage[data-open=true]{display:block}
#mu-stage *{box-sizing:border-box}
.mu-stage-top{height:64px;display:flex;align-items:center;gap:14px;padding:0 22px;border-bottom:1px solid #d6e2f1;background:#ffffffb8;backdrop-filter:blur(16px)}
.mu-stage-brand{font-size:15px;font-weight:800;letter-spacing:.02em}.mu-stage-sub{color:#7188a5;font-size:12px}
.mu-stage-actions{margin-left:auto;display:flex;gap:8px;align-items:center}
.mu-stage-btn{border:1px solid #c9d9ed;border-radius:11px;background:#fff;color:#41638a;padding:8px 11px;font:600 12px inherit;cursor:pointer}
.mu-stage-btn.primary{background:#e8f3ff;border-color:#a9c9ed;color:#315d8c}
.mu-stage-body{height:calc(100% - 64px);display:grid;grid-template-columns:220px 1fr;min-height:0}
.mu-stage-sidebar{padding:18px 13px;border-right:1px solid #d8e4f2;background:#f8fbffb8;overflow:auto}
.mu-stage-label{margin:0 8px 10px;color:#8195ae;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
.mu-stage-app{width:100%;display:flex;align-items:center;gap:10px;padding:10px;border:1px solid transparent;border-radius:12px;background:transparent;color:#385a80;text-align:left;cursor:pointer;font:600 12px inherit;margin:3px 0}
.mu-stage-app:hover{background:#fff;border-color:#d8e5f4}.mu-stage-app i{font-style:normal;font-size:18px;width:24px;text-align:center;color:#7199c9}
.mu-stage-workspace{position:relative;overflow:hidden;padding:24px;min-width:0}
.mu-stage-welcome{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;color:#7890ad;pointer-events:none}
.mu-stage-welcome strong{font-size:20px;color:#52749a}.mu-stage-welcome span{font-size:12px}
.mu-stage-window{position:absolute;display:flex;flex-direction:column;min-width:280px;min-height:190px;width:min(760px,70vw);height:min(520px,70vh);background:#fff;border:1px solid #c8d9ed;border-radius:16px;box-shadow:0 18px 48px #34577d25;overflow:hidden;resize:both}
.mu-stage-window[data-active=true]{border-color:#83b4e8;box-shadow:0 20px 55px #3c72aa35,0 0 0 2px #c7e2ff}
.mu-stage-titlebar{height:42px;flex:none;display:flex;align-items:center;gap:9px;padding:0 10px 0 14px;background:linear-gradient(90deg,#f8fbff,#edf5ff);border-bottom:1px solid #e0e9f4;cursor:grab;user-select:none;touch-action:none}
.mu-stage-titlebar:active{cursor:grabbing}.mu-stage-title{font-weight:750;color:#385c83;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
.mu-stage-control{width:25px;height:25px;border:0;border-radius:8px;background:#fff;color:#58799c;cursor:pointer;font-size:15px}
.mu-stage-frame{width:100%;height:100%;border:0;background:#fff;flex:1}
.mu-stage-dock{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:7px;max-width:85%;overflow:auto;padding:7px;border:1px solid #d2e0f0;border-radius:15px;background:#ffffffd9;backdrop-filter:blur(14px);box-shadow:0 8px 28px #456b991f}
.mu-stage-dock button{border:1px solid #e0e9f4;border-radius:10px;padding:8px 11px;background:#f7faff;color:#46688e;white-space:nowrap;cursor:pointer;font:600 11px inherit}
.mu-stage-dock button[aria-current=true]{background:#e5f2ff;border-color:#9fc4eb}
.mu-stage-toast{position:absolute;right:20px;bottom:20px;padding:10px 13px;border-radius:12px;background:#fff;border:1px solid #d5e2f1;color:#54718f;box-shadow:0 8px 24px #456b9920;display:none}
@media(max-width:720px){.mu-stage-body{grid-template-columns:1fr}.mu-stage-sidebar{display:flex;gap:5px;overflow-x:auto;border-right:0;border-bottom:1px solid #d8e4f2;padding:8px}.mu-stage-sidebar .mu-stage-label{display:none}.mu-stage-app{width:auto;min-width:max-content;margin:0;padding:8px}.mu-stage-workspace{padding:8px}.mu-stage-window{left:4%!important;top:3%!important;width:92%!important;height:80%!important;min-width:0;resize:none}.mu-stage-top{padding:0 10px}.mu-stage-sub{display:none}}
`;document.head.append(css);
const launcher=document.createElement('button');launcher.id='mu-stage-launcher';launcher.type='button';launcher.innerHTML='<span class="mu-stage-symbol">▧</span><span>Espaces de travail</span>';
const stage=document.createElement('section');stage.id='mu-stage';stage.setAttribute('aria-label','Stage Manager de Mon Univers');stage.innerHTML=`
<header class="mu-stage-top"><div><div class="mu-stage-brand">Mon Univers · Espaces de travail</div><div class="mu-stage-sub">Organisez vos applications dans des fenêtres indépendantes</div></div><div class="mu-stage-actions"><button class="mu-stage-btn" data-action="arrange">Organiser en mosaïque</button><button class="mu-stage-btn" data-action="new">Nouvelle fenêtre</button><button class="mu-stage-btn primary" data-action="close">Fermer l’espace ×</button></div></header>
<div class="mu-stage-body"><aside class="mu-stage-sidebar"><p class="mu-stage-label">Applications</p><div class="mu-stage-apps"></div></aside><main class="mu-stage-workspace"><div class="mu-stage-welcome"><strong>Votre espace, à votre façon</strong><span>Ouvrez une application pour créer sa fenêtre, puis déplacez-la ou redimensionnez-la.</span></div><nav class="mu-stage-dock" aria-label="Fenêtres ouvertes"></nav><div class="mu-stage-toast" role="status"></div></main></div>`;
document.body.append(launcher,stage);
const sidebar=stage.querySelector('.mu-stage-apps'),area=stage.querySelector('.mu-stage-workspace'),dock=stage.querySelector('.mu-stage-dock'),welcome=stage.querySelector('.mu-stage-welcome'),toast=stage.querySelector('.mu-stage-toast');
function notify(msg){toast.textContent=msg;toast.style.display='block';clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.style.display='none',3600)}
function openStage(){if(prefs.enabled===false){notify('Activez le Stage Manager dans les paramètres de Mon Univers.');return}stage.dataset.open='true';hidden=false}
function closeStage(){stage.dataset.open='false';hidden=true}
launcher.addEventListener('click',openStage);
stage.querySelector('[data-action=close]').addEventListener('click',closeStage);
function renderApps(){sidebar.replaceChildren();let group='';for(const app of apps){if(app.group!==group){group=app.group;const label=document.createElement('p');label.className='mu-stage-label';label.textContent=group;sidebar.append(label)}const b=document.createElement('button');b.className='mu-stage-app';b.type='button';const icon=document.createElement('i');icon.textContent=app.symbol;const name=document.createElement('span');name.textContent=app.name;b.append(icon,name);b.addEventListener('click',()=>openWindow(app));sidebar.append(b)}}
function activate(id){activeId=id;windows.forEach(w=>{const el=stage.querySelector('[data-window-id="'+w.id+'"]');if(el)el.dataset.active=String(w.id===id)});renderDock()}
function renderDock(){dock.replaceChildren();windows.forEach(w=>{const b=document.createElement('button');b.textContent=w.name;b.setAttribute('aria-current',String(w.id===activeId));b.addEventListener('click',()=>{const el=stage.querySelector('[data-window-id="'+w.id+'"]');if(el){el.style.display='flex';activate(w.id)}});dock.append(b)});welcome.hidden=windows.length>0}
function openWindow(app){const existing=windows.find(w=>w.appId===app.id);if(existing){const el=stage.querySelector('[data-window-id="'+existing.id+'"]');if(el)el.style.display='flex';activate(existing.id);return}
const id='mu-stage-window-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);const item={id,appId:app.id,name:app.name,url:new URL(app.url,location.href).href};windows.push(item);
const win=document.createElement('article');win.className='mu-stage-window';win.dataset.windowId=id;win.innerHTML='<div class="mu-stage-titlebar"><span class="mu-stage-title"></span><button class="mu-stage-control" type="button" title="Réduire">−</button><button class="mu-stage-control" type="button" title="Plein espace">□</button><button class="mu-stage-control" type="button" title="Fermer">×</button></div><iframe class="mu-stage-frame" loading="eager" allow="clipboard-read; clipboard-write; fullscreen; microphone; camera" referrerpolicy="strict-origin-when-cross-origin"></iframe>';
win.querySelector('.mu-stage-title').textContent=app.name;const frame=win.querySelector('iframe');frame.src=item.url;const bar=win.querySelector('.mu-stage-titlebar');const [minBtn,maxBtn,closeBtn]=win.querySelectorAll('.mu-stage-control');
minBtn.addEventListener('click',()=>{win.style.display='none';renderDock()});
maxBtn.addEventListener('click',()=>{if(win.dataset.max==='true'){Object.assign(win.style,{left:win.dataset.left,top:win.dataset.top,width:win.dataset.width,height:win.dataset.height});win.dataset.max='false'}else{win.dataset.left=win.style.left;win.dataset.top=win.style.top;win.dataset.width=win.style.width;win.dataset.height=win.style.height;Object.assign(win.style,{left:'2%',top:'2%',width:'96%',height:'90%'});win.dataset.max='true'}activate(id)});
closeBtn.addEventListener('click',()=>{win.remove();windows=windows.filter(w=>w.id!==id);activeId=windows.at(-1)?.id||null;activate(activeId);renderDock()});
let drag=null;bar.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;activate(id);const r=win.getBoundingClientRect();drag={x:e.clientX-r.left,y:e.clientY-r.top};bar.setPointerCapture(e.pointerId)});bar.addEventListener('pointermove',e=>{if(!drag)return;const x=Math.max(0,Math.min(area.clientWidth-win.offsetWidth,e.clientX-drag.x-area.getBoundingClientRect().left));const y=Math.max(0,Math.min(area.clientHeight-70,e.clientY-drag.y-area.getBoundingClientRect().top));win.style.left=x+'px';win.style.top=y+'px'});bar.addEventListener('pointerup',()=>drag=null);bar.addEventListener('pointercancel',()=>drag=null);
win.addEventListener('pointerdown',()=>activate(id));area.append(win);activate(id);renderDock();if(windows.length===1)arrange();
}
function arrange(){const visible=windows.map(w=>stage.querySelector('[data-window-id="'+w.id+'"]')).filter(el=>el&&el.style.display!=='none');const n=visible.length;if(!n)return;const cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols),gap=16,pad=16,w=(area.clientWidth-pad*2-gap*(cols-1))/cols,h=(area.clientHeight-pad*2-gap*(rows-1)-48)/rows;visible.forEach((el,i)=>{el.dataset.max='false';Object.assign(el.style,{left:(pad+(i%cols)*(w+gap))+'px',top:(pad+Math.floor(i/cols)*(h+gap))+'px',width:Math.max(280,w)+'px',height:Math.max(190,h)+'px',display:'flex'});activate(el.dataset.windowId)});notify('Fenêtres organisées en mosaïque.')}
stage.querySelector('[data-action=arrange]').addEventListener('click',arrange);
stage.querySelector('[data-action=new]').addEventListener('click',()=>{openStage();notify('Choisissez une application dans la colonne de gauche.')});
renderApps();renderDock();
function applyPrefs(){launcher.hidden=prefs.enabled===false;launcher.style.left=prefs.position==='left'?'18px':prefs.position==='right'?'auto':'50%';launcher.style.right=prefs.position==='right'?'18px':'auto';launcher.style.top=prefs.position==='top'?'78px':'auto';launcher.style.bottom=prefs.position==='bottom'?'18px':prefs.position==='top'?'auto':'18px';if(prefs.position==='top')launcher.style.transform='translateX(-50%)';else if(prefs.position==='bottom')launcher.style.transform='translateX(-50%)';else launcher.style.transform='none';try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
window.MonUniversWindowManager={getPreferences:()=>({...prefs}),setPreferences:next=>{prefs={...prefs,...next};applyPrefs();try{channel?.postMessage({type:'prefs',prefs})}catch{}},open:openStage,openApp:id=>{const app=apps.find(x=>x.id===id);if(app){openStage();openWindow(app)}},arrange};
document.addEventListener('click',event=>{const a=event.target.closest('a[href]');if(!a||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.target==='_blank'||a.hasAttribute('download'))return;const url=new URL(a.href,location.href);if(url.origin!==location.origin)return;if(!/applications\.html\?open=|settings\.html|applications\.html$/.test(url.pathname+url.search))return;event.preventDefault();const match=apps.find(app=>new URL(app.url,location.href).pathname===url.pathname&&new URL(app.url,location.href).search===url.search);openStage();openWindow(match||{id:'page-'+url.pathname+url.search,name:a.textContent.trim()||'Application',url:url.href})},true);
window.addEventListener('storage',e=>{if(e.key===KEY){try{prefs={...defaults,...JSON.parse(e.newValue||'{}')};applyPrefs()}catch{}}});
applyPrefs();loadCentral();
})();