/* Gestionnaire de fenêtres central Mon Univers : rail mosaïque interne aux applications. */
(async()=>{
'use strict';
const KEY='mu-window-manager-v1', PREF='windowManager', CHANNEL='mu-window-manager-sync-v1';
const PROJECT='https://lsvfgknxxbhpsgptfxwt.supabase.co', ANON='sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM';
const defaults={enabled:true,position:'right',layout:'mosaic',autoArrange:true};
let prefs={...defaults};try{prefs={...prefs,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
const page={url:location.origin+location.pathname+location.search,title:document.title||'Page sans titre',seen:Date.now()};
let pages=[];try{pages=JSON.parse(localStorage.getItem(KEY+':pages')||'[]')}catch{}
pages=pages.filter(x=>x&&x.url&&x.url!==page.url);pages.unshift(page);pages=pages.slice(0,12);try{localStorage.setItem(KEY+':pages',JSON.stringify(pages))}catch{}
let channel;try{channel=new BroadcastChannel(CHANNEL);channel.onmessage=e=>{if(e.data?.type==='prefs'){prefs={...defaults,...e.data.prefs};apply()}}}catch{}
async function loadCentral(){try{const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2');const client=createClient(PROJECT,ANON,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const {data:{session}}=await client.auth.getSession();if(!session)return;const {data,error}=await client.from('mon_univers_settings').select('preferences').eq('user_id',session.user.id).maybeSingle();if(error)throw error;if(data?.preferences?.[PREF]){prefs={...defaults,...data.preferences[PREF]};localStorage.setItem(KEY,JSON.stringify(prefs));if(prefs.autoArrange===false){try{const current=JSON.parse(localStorage.getItem(KEY+':pages')||'[]').filter(x=>x.url!==page.url);localStorage.setItem(KEY+':pages',JSON.stringify(current))}catch{}}apply()}}catch(err){console.info('Gestionnaire de fenêtres : réglages locaux utilisés.',err?.message||err)}}
const css=document.createElement('style');css.textContent=`
#mu-window-manager{position:fixed;z-index:2147482000;display:flex;gap:8px;padding:9px;background:rgba(245,249,255,.96);border:1px solid #b9cee8;border-radius:17px;box-shadow:0 10px 32px rgba(43,75,120,.16);backdrop-filter:blur(12px);color:#294768;font:12px/1.35 Inter,system-ui,sans-serif;max-width:94vw;max-height:70vh;overflow:auto}
#mu-window-manager[data-position=right],#mu-window-manager[data-position=left]{top:50%;transform:translateY(-50%);flex-direction:column;width:112px}
#mu-window-manager[data-position=right]{right:12px}#mu-window-manager[data-position=left]{left:12px}
#mu-window-manager[data-position=top],#mu-window-manager[data-position=bottom]{left:50%;transform:translateX(-50%);flex-direction:row;width:max-content;overflow-x:auto}
#mu-window-manager[data-position=top]{top:12px}#mu-window-manager[data-position=bottom]{bottom:12px}
#mu-window-manager[hidden]{display:none}.mu-wm-head{font-weight:800;white-space:nowrap;display:flex;align-items:center;gap:5px}
.mu-wm-list{display:flex;gap:7px}#mu-window-manager[data-position=right] .mu-wm-list,#mu-window-manager[data-position=left] .mu-wm-list{flex-direction:column}
.mu-wm-card{display:flex;flex-direction:column;gap:4px;min-width:76px;min-height:54px;padding:8px;border:1px solid #d5e2f2;border-radius:12px;background:linear-gradient(145deg,#fff,#edf5ff);color:#31577f;text-decoration:none;overflow:hidden}
.mu-wm-card[aria-current=true]{border-color:#72aee8;background:#e4f2ff;box-shadow:inset 0 0 0 1px #b4d7f8}.mu-wm-card span{font-size:10px;color:#66809e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mu-wm-card strong{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mu-wm-hide{border:0;background:transparent;color:#597796;cursor:pointer;font:inherit;margin-left:auto}
@media(max-width:600px){#mu-window-manager[data-position=right],#mu-window-manager[data-position=left]{width:88px;max-height:55vh}}
`;document.head.append(css);
const root=document.createElement('aside');root.id='mu-window-manager';root.setAttribute('aria-label','Gestionnaire de fenêtres');root.innerHTML='<div class="mu-wm-head">▦ Fenêtres <button class="mu-wm-hide" type="button" aria-label="Masquer le gestionnaire">×</button></div><div class="mu-wm-list"></div>';document.body.append(root);
function render(){const list=root.querySelector('.mu-wm-list');list.replaceChildren();let items=[];try{items=JSON.parse(localStorage.getItem(KEY+':pages')||'[]')}catch{}items.slice(0,8).forEach(item=>{const a=document.createElement('a');a.className='mu-wm-card';a.href=item.url;a.setAttribute('aria-current',String(item.url===page.url));const hint=document.createElement('span');hint.textContent=item.url===page.url?'PAGE ACTIVE':'ESPACE OUVERT';const title=document.createElement('strong');title.textContent=item.title||'Page';a.append(hint,title);list.append(a)})}
function apply(){root.dataset.position=['left','right','top','bottom'].includes(prefs.position)?prefs.position:'right';root.hidden=prefs.enabled===false;try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}render()}
root.querySelector('.mu-wm-hide').addEventListener('click',()=>{root.hidden=true});
apply();loadCentral();window.addEventListener('storage',e=>{if(e.key===KEY){try{prefs={...defaults,...JSON.parse(e.newValue||'{}')};apply()}catch{}}});
window.MonUniversWindowManager={getPreferences:()=>({...prefs}),setPreferences:next=>{prefs={...prefs,...next};apply();try{channel?.postMessage({type:'prefs',prefs})}catch{}}};
})();