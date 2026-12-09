(()=>{"use strict";
if(!document.body||document.getElementById("mon-univers-ai-panel-host"))return;
const URL0="https://lsvfgknxxbhpsgptfxwt.supabase.co",KEY="sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM",ENDPOINT=URL0+"/functions/v1/ai-chat";
const path=location.pathname,hostname=location.hostname.toLowerCase().replace(/^www\./,"");
const appContext=hostname.startsWith("mon-nuage.")?{slug:"mon-nuage",label:"Mon Nuage"}:hostname.startsWith("ma-gestion-web.")?{slug:"ma-gestion-web",label:"Ma Gestion Web"}:hostname.startsWith("ma-musique.")?{slug:"ma-musique",label:"Ma Musique"}:hostname.startsWith("espace-creatif.")?{slug:"espace-creatif",label:"Espace Créatif"}:hostname.startsWith("go-pro.")?{slug:"go-pro",label:"GoPro"}:hostname.startsWith("guerisseur-de-lame.")?{slug:"guerisseur-de-lame",label:"Guérisseur de l’Âme"}:hostname.startsWith("mon-univers.")&&path.includes("messagerie")?{slug:"nave-messagerie",label:"Messagerie NAVE"}:hostname.startsWith("mon-univers.")&&path.includes("navigateur")?{slug:"nave-navigateur",label:"Navigation NAVE"}:hostname.startsWith("mon-univers.")&&path.includes("agenda")?{slug:"mon-univers-agenda",label:"Agenda"}:hostname==="mon-univers.rodolphetorrestirado.com"?{slug:"mon-univers",label:"Général"}:{slug:"",label:"Application non reconnue"};
const host=document.createElement("div");host.id="mon-univers-ai-panel-host";host.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none";const controlMain=document.querySelector(".control-main");const commandBar=controlMain?.querySelector(".command-bar");const commandActions=commandBar?.querySelector(".command-actions");const dashboardPlacement=!!(controlMain&&commandBar&&commandActions);if(dashboardPlacement){host.classList.add("fifou-dashboard-host");host.style.cssText="position:relative;display:flex;align-items:center;justify-content:center;flex:0 0 116px;width:116px;height:112px;min-height:112px;z-index:8;pointer-events:none;overflow:visible";commandActions.insertAdjacentElement("beforebegin",host);}else{document.body.append(host);}
const root=host.attachShadow?host.attachShadow({mode:"open"}):host;
root.innerHTML=`
<style>
:host{all:initial}*{box-sizing:border-box}
.fifou-widget{position:fixed;right:max(24px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none}.fifou-orb{--energy:1;pointer-events:auto;position:relative;width:88px;height:88px;border:0;border-radius:50%;padding:0;background:transparent;cursor:pointer;isolation:isolate;outline:none;filter:drop-shadow(0 0 15px #26dfff75) drop-shadow(0 0 32px #735dff48);transition:transform .35s ease,filter .35s ease}
.fifou-orb:hover{transform:scale(1.07);filter:drop-shadow(0 0 20px #26dfffaa) drop-shadow(0 0 42px #735dff77)}
.fifou-orb:focus-visible{outline:2px solid #9af4ff;outline-offset:9px}.fifou-name{font:800 13px/1.1 system-ui,sans-serif;letter-spacing:3px;color:#c9f8ff;text-shadow:0 0 8px #42dfff,0 0 20px #6c63ff;pointer-events:none}.fifou-chat{position:fixed;right:24px;bottom:132px;width:min(380px,calc(100vw - 28px));height:min(520px,calc(100dvh - 180px));display:flex;flex-direction:column;pointer-events:auto;border:1px solid #6ddfff66;border-radius:22px;background:linear-gradient(145deg,#101d3af2,#080f25f5);box-shadow:0 18px 70px #02081899,0 0 35px #41cfff22;backdrop-filter:blur(22px);color:#eff9ff;overflow:hidden;font-family:system-ui,sans-serif}.fifou-chat[hidden]{display:none}.fifou-chat header{display:flex;align-items:center;justify-content:space-between;padding:15px 18px;border-bottom:1px solid #80dfff2b;letter-spacing:2px}.fifou-close{border:0;background:transparent;color:#d9f7ff;font-size:26px;cursor:pointer}.fifou-messages{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}.fifou-message{max-width:90%;padding:11px 13px;border-radius:15px;background:#1a3156;color:#edfaff;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}.fifou-message.user{align-self:flex-end;background:#33427b}.fifou-message.assistant{align-self:flex-start;border:1px solid #72dfff38}.fifou-intro{margin:auto;color:#b9cee8;text-align:center;font-size:14px}.fifou-form{display:flex;gap:8px;padding:12px;border-top:1px solid #80dfff2b}.fifou-input{min-width:0;flex:1;border:1px solid #7ccfff55;border-radius:12px;background:#07142b;color:#fff;padding:11px 12px;font:14px system-ui}.fifou-form button{border:0;border-radius:12px;padding:0 14px;background:linear-gradient(110deg,#168ebc,#655bd0);color:white;font-weight:700;cursor:pointer}.fifou-mode{padding:0 14px 12px;color:#a8bedc;font:11px system-ui}.fifou-chat header strong{font:800 13px system-ui;letter-spacing:3px;color:#bdf7ff;text-shadow:0 0 10px #35dfff}.fifou-header-actions{display:flex;align-items:center;gap:8px}.fifou-history-toggle,.fifou-conversations-toggle,.fifou-projects-toggle{border:1px solid #78dfff55;border-radius:9px;padding:6px 9px;background:#10284b;color:#c9f8ff;font:600 11px system-ui;cursor:pointer}.fifou-history{max-height:190px;overflow:auto;padding:8px 12px;border-bottom:1px solid #80dfff2b;background:#08152b}.fifou-history[hidden]{display:none}.fifou-history-item{padding:7px 8px;border-bottom:1px solid #80dfff20;color:#d9f3ff;font:12px/1.4 system-ui}.fifou-history-item small{display:block;color:#9eb8d6;font-size:10px}:host(.fifou-dashboard-host) .fifou-widget{position:relative;top:auto;left:auto;right:auto;bottom:auto;transform:none;margin:0 auto;gap:4px}:host(.fifou-dashboard-host) .fifou-orb{width:78px;height:78px}:host(.fifou-dashboard-host) .fifou-name{font-size:11px;letter-spacing:2.5px}
.energy-core{position:absolute;inset:13px;border-radius:50%;background:radial-gradient(circle at 38% 34%,#ffffff 0 3%,#c9ffff 5%,#63eaff 13%,#247de9 30%,#5039b7 55%,#111b55 76%,#07112e 100%);box-shadow:inset -8px -10px 22px #080b35c9,inset 5px 5px 15px #ffffffb8,0 0 14px #55eaff,0 0 28px #368affb8,0 0 48px #684cff7a;animation:corePulse 3.8s ease-in-out infinite}
.energy-core:before,.energy-core:after{content:"";position:absolute;inset:-9px;border-radius:50%;border:1.5px solid #7af4ffb8;transform:rotateX(67deg) rotateZ(-24deg);box-shadow:0 0 9px #5feaff, inset 0 0 10px #50dfff66;animation:orbitA 4.5s linear infinite}
.energy-core:after{inset:-14px;border-color:#a68affaa;transform:rotateX(72deg) rotateZ(52deg);animation:orbitB 6s linear infinite}
.plasma{position:absolute;inset:0;border-radius:50%;overflow:visible;filter:blur(.2px)}
.plasma:before,.plasma:after{content:"";position:absolute;inset:2px;border-radius:50%;background:conic-gradient(from 20deg,transparent 0 9%,#8df7ff 12%,transparent 17% 27%,#9a8bff 32%,transparent 39% 54%,#5eeeff 60%,transparent 66% 80%,#b4a1ff 86%,transparent 92%);mask:radial-gradient(circle,transparent 53%,#000 57% 63%,transparent 69%);-webkit-mask:radial-gradient(circle,transparent 53%,#000 57% 63%,transparent 69%);animation:plasmaSpin 5.2s linear infinite}
.plasma:after{inset:-5px;opacity:.65;transform:rotate(35deg) scale(.91);animation:plasmaSpin 7.5s linear infinite reverse}
.arc{position:absolute;inset:4px;border-radius:50%;border:1px solid transparent;border-top-color:#c4ffff;border-right-color:#57dfff;filter:drop-shadow(0 0 4px #63eaff);animation:arcSpin 2.8s linear infinite}
.arc.two{inset:-3px;border-top-color:#b8a4ff;border-right-color:transparent;border-bottom-color:#5cecff;animation-duration:4.1s;animation-direction:reverse}
.arc.three{inset:9px;border-left-color:#fff;border-bottom-color:#6cecff;animation-duration:1.9s}
.fifou-orb:before{content:"";position:absolute;inset:-17px;border-radius:50%;background:radial-gradient(circle,#4deaff30 0 30%,#6a5bff18 48%,transparent 72%);filter:blur(8px);animation:aura 3.2s ease-in-out infinite;z-index:-1}
.fifou-orb[data-state="listening"] .energy-core{animation:listenPulse .72s ease-in-out infinite}
.fifou-orb[data-state="thinking"] .energy-core{animation:thinkPulse 1.15s ease-in-out infinite}
.fifou-orb[data-state="thinking"] .arc{animation-duration:.8s}
.fifou-orb[data-state="speaking"] .energy-core{animation:speakPulse .34s ease-in-out infinite alternate}
.fifou-orb[data-state="speaking"] .plasma:before{animation-duration:1.1s}
.fifou-orb[data-state="disconnected"]{filter:grayscale(.45) drop-shadow(0 0 12px #8aa8c455)}
@keyframes corePulse{0%,100%{transform:scale(.96);filter:brightness(.95)}50%{transform:scale(1.04);filter:brightness(1.25)}}
@keyframes listenPulse{0%,100%{transform:scale(.94);box-shadow:0 0 14px #55eaff,0 0 28px #368affb8}50%{transform:scale(1.12);box-shadow:0 0 24px #8fffff,0 0 48px #368aff}}
@keyframes thinkPulse{0%,100%{transform:scale(.92) rotate(0)}50%{transform:scale(1.08) rotate(12deg)}}
@keyframes speakPulse{from{transform:scale(.98)}to{transform:scale(1.12)}}
@keyframes orbitA{to{transform:rotateX(67deg) rotateZ(336deg)}}
@keyframes orbitB{to{transform:rotateX(72deg) rotateZ(412deg)}}
@keyframes plasmaSpin{to{transform:rotate(360deg)}}
@keyframes arcSpin{to{transform:rotate(360deg)}}
@keyframes aura{0%,100%{transform:scale(.88);opacity:.55}50%{transform:scale(1.18);opacity:1}}
@media(max-width:600px){.fifou-widget{right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom))}.fifou-orb{width:72px;height:72px}:host(.fifou-dashboard-host){width:94px!important;flex-basis:94px!important;height:104px!important;min-height:104px!important}:host(.fifou-dashboard-host) .fifou-orb{width:70px;height:70px}}
@media(prefers-reduced-motion:reduce){.energy-core,.energy-core:before,.energy-core:after,.plasma:before,.plasma:after,.arc,.fifou-orb:before{animation-duration:8s!important}}
</style>
<div class="fifou-widget"><button class="fifou-orb" type="button" data-state="connecting" aria-label="Parler à FIFOU" title="Parler à FIFOU">
 <span class="plasma" aria-hidden="true"></span><span class="energy-core" aria-hidden="true"></span><span class="arc" aria-hidden="true"></span><span class="arc two" aria-hidden="true"></span><span class="arc three" aria-hidden="true"></span>
</button><span class="fifou-name">FIFOU</span></div>
<section class="fifou-chat" aria-label="Conversation avec FIFOU" hidden>
 <header><strong>FIFOU</strong><div class="fifou-header-actions"><button class="fifou-history-toggle" type="button">Opérations</button><button class="fifou-conversations-toggle" type="button">Conversations</button><button class="fifou-projects-toggle" type="button">Chantiers</button><button class="fifou-close" type="button" aria-label="Fermer">×</button></div></header><div class="fifou-history" aria-label="Historique des opérations" hidden></div>
 <div class="fifou-messages" aria-live="polite"><p class="fifou-intro">Je suis là. Tu peux me parler ou m’écrire.</p></div>
 <form class="fifou-form"><input class="fifou-input" type="text" autocomplete="off" placeholder="Écris à FIFOU…" aria-label="Message à FIFOU"><button type="submit">Envoyer</button></form>
 <small class="fifou-mode">Conversation disponible sans déverrouiller les actions.</small>
</section>`;
if(dashboardPlacement){const widget=root.querySelector(".fifou-widget");if(widget){widget.style.position="relative";widget.style.top="auto";widget.style.right="auto";widget.style.bottom="auto";widget.style.left="auto";widget.style.transform="none";widget.style.margin="0 auto";}}const orb=root.querySelector(".fifou-orb");
const chat=root.querySelector(".fifou-chat"),messages=root.querySelector(".fifou-messages"),form=root.querySelector(".fifou-form"),input=root.querySelector(".fifou-input");
let client=null,token=null,uid=null,busy=false,conversationId=null,restoringHistory=false,conversationListCursor=null,conversationChannel=null,conversationSyncTimer=null,lastSyncedMessageId=null,recognition=null,assistantSpeaking=false,sessionReady=false,trustReady=false,voiceStarted=false,freeHistory=[],wakeAfterSpeak=false;
const setState=state=>orb.dataset.state=state;
function voices(){return("speechSynthesis"in window?window.speechSynthesis.getVoices():[]).filter(v=>/^fr([_-]|$)/i.test(v.lang||""))}
function speak(text){if(!("speechSynthesis"in window)){setState("idle");return}assistantSpeaking=true;try{window.speechSynthesis.cancel()}catch{}const utterance=new SpeechSynthesisUtterance(String(text||""));utterance.lang="fr-FR";utterance.pitch=.94;utterance.rate=.98;const available=voices();const voice=available.find(v=>/fr[-_]FR/i.test(v.lang))||available[0];if(voice)utterance.voice=voice;utterance.onstart=()=>setState("speaking");utterance.onend=()=>{assistantSpeaking=false;setState(sessionReady?"idle":"disconnected");if(wakeAfterSpeak){wakeAfterSpeak=false;setTimeout(()=>beginListening(),250)}};utterance.onerror=()=>{assistantSpeaking=false;setState("idle")};window.speechSynthesis.speak(utterance)}
async function requestCentralSession(){
 const nonce=(crypto.randomUUID?.()||String(Date.now())+"-"+Math.random().toString(36).slice(2));
 if(window.parent!==window){
  let parentOrigin="";
  try{parentOrigin=new URL(document.referrer).origin}catch{}
  if(["https://mon-univers.rodolphetorrestirado.com","https://www.mon-univers.rodolphetorrestirado.com"].includes(parentOrigin)){
   const handoff=await new Promise(resolve=>{
    let settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);window.removeEventListener("message",listener);resolve(value)};
    const listener=event=>{if(event.source!==window.parent||event.origin!==parentOrigin)return;const data=event.data||{};if(data.nonce!==nonce)return;if(data.type==="MU_CENTRAL_APP_SESSION_RESPONSE"&&data.token_hash&&data.otp_type==="magiclink")finish({token_hash:data.token_hash,type:data.otp_type});else if(data.type==="MU_CENTRAL_APP_SESSION_ERROR")finish(null)};
    window.addEventListener("message",listener);const timer=setTimeout(()=>finish(null),6500);
    window.parent.postMessage({type:"MU_CENTRAL_APP_SESSION_REQUEST",nonce,app:appContext.slug},parentOrigin);
   });
   if(handoff)return handoff;
  }
 }
 if(typeof BroadcastChannel==="undefined")return null;
 return await new Promise(resolve=>{let settled=false,channel,interval;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);clearInterval(interval);try{channel?.close()}catch{}resolve(value)};try{channel=new BroadcastChannel("mu-central-session-bridge-v1")}catch{return resolve(null)}channel.addEventListener("message",event=>{const data=event.data||{};if(data.type==="MU_CENTRAL_SESSION_RESPONSE"&&data.nonce===nonce&&data.access_token&&data.refresh_token)finish({access_token:data.access_token,refresh_token:data.refresh_token})});const send=()=>channel.postMessage({type:"MU_CENTRAL_SESSION_REQUEST",nonce});send();interval=setInterval(send,350);const timer=setTimeout(()=>finish(null),4500)});
}
async function refreshTrustStatus(){trustReady=!!(token&&sessionReady);return trustReady}
async function request(payload){const response=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"apikey":KEY},body:JSON.stringify(payload)});const data=await response.json().catch(()=>({}));if(!response.ok||!data.ok)throw new Error(data.error||"Réponse indisponible ("+response.status+").");return data}
async function showOperationHistory(){const panel=root.querySelector(".fifou-history");if(!panel)return;panel.hidden=false;panel.replaceChildren();const loading=document.createElement("div");loading.className="fifou-history-item";loading.textContent="Chargement de l’historique…";panel.append(loading);try{const data=await request({action:"operation_history",app_slug:appContext.slug,limit:50});panel.replaceChildren();const entries=[...(Array.isArray(data.events)?data.events:[]).map(event=>({...event,entry_type:"operation"})),...(Array.isArray(data.pending_actions)?data.pending_actions:[]).map(event=>({...event,entry_type:"pending"})),...(Array.isArray(data.automation_runs)?data.automation_runs:[]).map(event=>({...event,entry_type:"automation"}))].sort((a,b)=>new Date(b.created_at||b.started_at||0)-new Date(a.created_at||a.started_at||0));if(!entries.length){const empty=document.createElement("div");empty.className="fifou-history-item";empty.textContent="Aucune opération enregistrée pour le moment.";panel.append(empty);return}for(const event of entries){const item=document.createElement("div");item.className="fifou-history-item";const label=document.createElement("span");const target=String(event.app_slug||"Mon Univers");if(event.entry_type==="pending"){label.textContent="Action à confirmer · "+String(event.tool_name||"Opération")+" · "+target}else if(event.entry_type==="automation"){label.textContent="Automatisation · "+String(event.status||"Exécution")+" · "+target}else{const source=String(event.source_app_slug||"");label.textContent=String(event.capability_key||"Opération")+" · "+target+(source&&source!==target?" (depuis "+source+")":"")}const meta=document.createElement("small");const dateValue=event.created_at||event.started_at;const date=dateValue?new Date(dateValue).toLocaleString("fr-FR"):"Date inconnue";const statuses={success:"Réussie",error:"Échec",confirmation_required:"En attente de confirmation",denied:"Refusée",skipped:"Non exécutée",pending:"En attente",confirmed:"Confirmée",cancelled:"Annulée",queued:"Programmée",running:"En cours",succeeded:"Réussie",failed:"Échec"};const status=statuses[event.status]||"Statut inconnu";meta.textContent=status+" · "+date+(event.duration_ms!=null&&Number.isFinite(Number(event.duration_ms))?" · "+Number(event.duration_ms)+" ms":"");item.append(label,meta);if(event.entry_type==="pending"&&event.status==="pending")renderPendingActionCard(event,item);panel.append(item)}}catch(error){panel.replaceChildren();const failed=document.createElement("div");failed.className="fifou-history-item";failed.textContent=error?.message||"Impossible de charger l’historique.";panel.append(failed)}}
async function renderSharedConversation(detail,id){
 if(!Array.isArray(detail.messages))throw new Error("Les messages de cette conversation sont indisponibles.");
 conversationId=id;messages.replaceChildren();
 for(const row of detail.messages){if(row.role==="user"||row.role==="assistant")addMessage(row.role,String(row.content||""));}
 if(!messages.children.length)messages.innerHTML='<p class="fifou-intro">Cette conversation ne contient aucun message.</p>';
 lastSyncedMessageId=detail.messages.length?String(detail.messages[detail.messages.length-1].id):null;
 const operations=await request({action:"operation_history",app_slug:appContext.slug,limit:100});
 const pending=(Array.isArray(operations.pending_actions)?operations.pending_actions:[]).filter(item=>item.conversation_id===id&&item.status==="pending");
 for(const item of pending){const notice=addMessage("assistant","Une action est toujours en attente de confirmation.");renderPendingActionCard(item,notice);}
 messages.scrollTop=messages.scrollHeight;
}
async function syncSharedConversation(force=false){
 if(!conversationId||!token||!sessionReady||busy)return;
 try{
  const detail=await request({action:"history",app_slug:appContext.slug,conversation_id:conversationId});
  if(!Array.isArray(detail.messages))return;
  const latest=detail.messages.length?String(detail.messages[detail.messages.length-1].id):null;
  if(force||latest!==lastSyncedMessageId)await renderSharedConversation(detail,conversationId);
 }catch(error){console.warn("FIFOU : synchronisation de la conversation impossible",error);}
}
function stopConversationSync(){
 if(conversationChannel){try{client?.removeChannel(conversationChannel)}catch{}conversationChannel=null;}
 if(conversationSyncTimer){clearInterval(conversationSyncTimer);conversationSyncTimer=null;}
 lastSyncedMessageId=null;
}
function startConversationSync(id){
 stopConversationSync();
 if(!id||!client||!uid)return;
 try{
  conversationChannel=client.channel("fifou-conversation-"+id)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"ai_messages",filter:"conversation_id=eq."+id},payload=>{
    if(payload?.new?.owner_id===uid)syncSharedConversation(false);
   }).subscribe();
 }catch(error){console.warn("FIFOU : canal temps réel indisponible",error);}
 conversationSyncTimer=setInterval(()=>{if(!document.hidden&&!chat.hidden&&!busy)syncSharedConversation(false);},5000);
}
async function loadSharedConversation(id){
 if(!id||busy)return;
 const panel=root.querySelector(".fifou-history");panel.hidden=false;panel.replaceChildren();
 const loading=document.createElement("div");loading.className="fifou-history-item";loading.textContent="Ouverture de la conversation…";panel.append(loading);
 try{
  const detail=await request({action:"history",app_slug:appContext.slug,conversation_id:id});
  await renderSharedConversation(detail,id);startConversationSync(id);panel.hidden=true;
 }catch(error){panel.replaceChildren();const failed=document.createElement("div");failed.className="fifou-history-item";failed.textContent=error?.message||"Impossible d’ouvrir cette conversation.";panel.append(failed);}
}
async function showProjectWorkHistory(){
 const panel=root.querySelector(".fifou-history");panel.hidden=false;panel.replaceChildren();
 const loading=document.createElement("div");loading.className="fifou-history-item";loading.textContent="Chargement des chantiers…";panel.append(loading);
 try{
  const data=await request({action:"project_work_history",app_slug:appContext.slug,limit:100});
  panel.replaceChildren();
  const items=Array.isArray(data.items)?data.items:[];
  const events=Array.isArray(data.events)?data.events:[];
  const statuses={planned:"Planifiée",in_progress:"En cours",blocked:"Bloquée",completed:"Terminée"};
  const priorities={low:"Basse",normal:"Normale",high:"Haute",urgent:"Urgente"};
  const counts={planned:0,in_progress:0,blocked:0,completed:0};
  for(const entry of items)if(Object.prototype.hasOwnProperty.call(counts,entry.status))counts[entry.status]++;
  const summary=document.createElement("div");summary.className="fifou-history-item";
  summary.style.cssText="display:flex;flex-wrap:wrap;gap:7px;color:#d9f3ff";
  summary.textContent="Total : "+items.length+" · À faire : "+counts.planned+" · En cours : "+counts.in_progress+" · Bloquées : "+counts.blocked+" · Terminées : "+counts.completed;
  panel.append(summary);
  const heading=document.createElement("div");heading.className="fifou-history-item";heading.style.cssText="font-weight:800;color:#9cefff";heading.textContent="SUIVI DES CHANTIERS";panel.append(heading);
  if(!items.length){const empty=document.createElement("div");empty.className="fifou-history-item";empty.textContent="Aucune tâche n’est encore enregistrée. FIFOU pourra alimenter ce registre au fil des travaux.";panel.append(empty);}
  for(const entry of items){
   const card=document.createElement("div");card.className="fifou-history-item";card.style.cssText="margin:5px 0;padding:10px;border:1px solid #6bdfff35;border-radius:11px;background:#102441";
   const title=document.createElement("strong");title.style.cssText="display:block;color:#f0fbff;font-size:13px";title.textContent=String(entry.title||entry.task_key||"Tâche sans titre");
   const meta=document.createElement("small");meta.textContent=[String(entry.project_key||"Projet"),String(entry.app_slug||"global"),statuses[entry.status]||"Statut inconnu","Priorité "+(priorities[entry.priority]||"Normale")].join(" · ");
   card.append(title,meta);
   if(entry.description){const desc=document.createElement("div");desc.style.cssText="margin-top:6px;color:#c5d9ef;font-size:12px;white-space:pre-wrap";desc.textContent=String(entry.description);card.append(desc);}
   if(entry.last_update_note){const note=document.createElement("small");note.style.cssText="display:block;margin-top:6px;color:#a8e8f7";note.textContent="Dernière note : "+String(entry.last_update_note);card.append(note);}
   if(entry.due_at){const due=document.createElement("small");due.style.cssText="display:block;margin-top:4px;color:#b8cce4";due.textContent="Échéance : "+new Date(entry.due_at).toLocaleDateString("fr-FR");card.append(due);}
   if(entry.conversation_id){const resume=document.createElement("button");resume.type="button";resume.className="fifou-history-toggle";resume.style.cssText="margin-top:8px;padding:6px 9px";resume.textContent="Reprendre la conversation liée";resume.addEventListener("click",()=>loadSharedConversation(String(entry.conversation_id)));card.append(resume);}
   panel.append(card);
  }
  const historyTitle=document.createElement("div");historyTitle.className="fifou-history-item";historyTitle.style.cssText="margin-top:10px;font-weight:800;color:#9cefff";historyTitle.textContent="DERNIÈRES ÉVOLUTIONS";panel.append(historyTitle);
  if(!events.length){const empty=document.createElement("div");empty.className="fifou-history-item";empty.textContent="Aucune évolution enregistrée.";panel.append(empty);}
  for(const event of events.slice(0,20)){
   const row=document.createElement("div");row.className="fifou-history-item";
   const label=document.createElement("span");label.textContent=String(event.project_key||"Projet")+" · "+String(event.task_key||"Tâche")+" · "+(statuses[event.previous_status]||"Nouvelle")+" → "+(statuses[event.new_status]||"Statut inconnu");
   const meta=document.createElement("small");meta.textContent=[event.source_app_slug||"Source inconnue",event.created_at?new Date(event.created_at).toLocaleString("fr-FR"):"Date inconnue",event.note||""].filter(Boolean).join(" · ");
   row.append(label,meta);if(event.conversation_id){const resume=document.createElement("button");resume.type="button";resume.className="fifou-history-toggle";resume.style.cssText="margin-top:6px;padding:5px 8px";resume.textContent="Ouvrir la conversation";resume.addEventListener("click",()=>loadSharedConversation(String(event.conversation_id)));row.append(resume);}panel.append(row);
  }
 }catch(error){panel.replaceChildren();const failed=document.createElement("div");failed.className="fifou-history-item";failed.textContent=error?.message||"Impossible de charger le suivi des chantiers.";panel.append(failed);}
}
async function showSharedConversations(before=null){
 const panel=root.querySelector(".fifou-history");panel.hidden=false;
 if(!before){panel.replaceChildren();conversationListCursor=null;}
 const loading=document.createElement("div");loading.className="fifou-history-item";loading.textContent=before?"Chargement des conversations plus anciennes…":"Chargement des conversations…";panel.append(loading);
 try{
  const data=await request({action:"history",app_slug:appContext.slug,before_updated_at:before?.updated_at||"",before_id:before?.id||""});
  loading.remove();
  const entries=Array.isArray(data.conversations)?data.conversations:[];
  if(!before&&!entries.length){const empty=document.createElement("div");empty.className="fifou-history-item";empty.textContent="Aucune conversation enregistrée.";panel.append(empty);return;}
  for(const entry of entries){
   const button=document.createElement("button");button.type="button";button.className="fifou-history-item";button.style.cssText="display:block;width:100%;text-align:left;background:transparent;border:0;border-bottom:1px solid #80dfff20;cursor:pointer";
   const title=document.createElement("strong");title.style.cssText="display:block;color:#e8faff;font:600 12px/1.4 system-ui";title.textContent=String(entry.title||"Conversation sans titre");
   const meta=document.createElement("small");meta.textContent=[String(entry.app_slug||"Mon Univers"),new Date(entry.updated_at).toLocaleString("fr-FR"),String(entry.message_count||0)+" messages",entry.archived?"Archivée":""].filter(Boolean).join(" · ");
   button.append(title,meta);button.addEventListener("click",()=>loadSharedConversation(entry.id));panel.append(button);
  }
  if(entries.length)conversationListCursor={updated_at:entries[entries.length-1].updated_at,id:entries[entries.length-1].id};
  if(data.has_more&&conversationListCursor){
   const more=document.createElement("button");more.type="button";more.className="fifou-history-toggle";more.style.cssText="margin:9px 0;padding:8px 10px";more.textContent="Charger les conversations plus anciennes";
   more.addEventListener("click",()=>{more.disabled=true;more.remove();showSharedConversations(conversationListCursor);});panel.append(more);
  }
 }catch(error){loading.textContent=error?.message||"Impossible de charger les conversations.";}
}
async function restoreSharedConversation(){if(!token||!uid||restoringHistory)return;restoringHistory=true;try{const recent=await request({action:"history",app_slug:appContext.slug});const latest=Array.isArray(recent.conversations)?recent.conversations[0]:null;if(!latest?.id)return;await loadSharedConversation(latest.id);}catch(error){console.warn("FIFOU : restauration de l’historique partagé impossible",error);}finally{restoringHistory=false}}
function contextLabel(){return appContext.label+" — environnement central Mon Univers"}
async function acquireCentralSession(){if(!client)return null;const waitForSharedNuageSession=appContext.slug==="mon-nuage";const attempts=waitForSharedNuageSession?16:4;for(let attempt=0;attempt<attempts;attempt++){try{const current=await client.auth.getSession();if(current.data?.session)return current.data.session;}catch{}if(!waitForSharedNuageSession){const bridged=await requestCentralSession();if(bridged?.token_hash){const restored=await client.auth.verifyOtp({token_hash:bridged.token_hash,type:bridged.type||"magiclink"});if(!restored.error&&restored.data?.session)return restored.data.session;}else if(bridged?.access_token&&bridged?.refresh_token){const restored=await client.auth.setSession(bridged);if(!restored.error&&restored.data?.session)return restored.data.session;}}await new Promise(resolve=>setTimeout(resolve,450));}return null}async function ensureConnection(){const session=await acquireCentralSession();if(!session){sessionReady=false;trustReady=false;setState("disconnected");return false}uid=session.user.id;token=session.access_token;sessionReady=true;trustReady=await refreshTrustStatus();setState(trustReady?"idle":"disconnected");return true}async function init(){try{const supa=await import("https://esm.sh/@supabase/supabase-js@2");client=supa.createClient(URL0,KEY,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});client.auth.onAuthStateChange((event,nextSession)=>{token=nextSession?.access_token||null;if(event==="SIGNED_OUT"){stopConversationSync();sessionReady=false;trustReady=false;uid=null;conversationId=null;messages.innerHTML='<p class="fifou-intro">Je suis là. Tu peux me parler ou m’écrire.</p>';setState("disconnected")}else if(nextSession){const changed=nextSession.user.id!==uid;uid=nextSession.user.id;sessionReady=true;if(changed){stopConversationSync();conversationId=null;messages.innerHTML='<p class="fifou-intro">Je suis là. Tu peux me parler ou m’écrire.</p>';}refreshTrustStatus().then(ok=>{setState(ok?"idle":"disconnected");if(changed)restoreSharedConversation();});}});await ensureConnection();if(sessionReady)await restoreSharedConversation()}catch{sessionReady=false;trustReady=false;setState("disconnected")}}
const oauthChannel=typeof BroadcastChannel!=="undefined"?new BroadcastChannel("mu-oauth-return-v1"):null;
const oauthHosts=["accounts.google.com","www.facebook.com","facebook.com","login.microsoftonline.com","www.tiktok.com","api.login.yahoo.com"];
function addMessage(role,text){
 const intro=messages.querySelector(".fifou-intro");if(intro)intro.remove();
 const node=document.createElement("div");node.className="fifou-message "+role;const raw=String(text||"");
 if(role==="assistant"){
  const urlPattern=/https:\/\/[^\s<>"']+/g;let cursor=0,match;
  while((match=urlPattern.exec(raw))!==null){
   const candidate=match[0].replace(/[),.;!?]+$/,"");let parsed;try{parsed=new URL(candidate)}catch{continue}
   if(!oauthHosts.includes(parsed.hostname)||!(/oauth|authorize|dialog/i.test(parsed.pathname)))continue;
   node.append(document.createTextNode(raw.slice(cursor,match.index)));
   const button=document.createElement("button");button.type="button";button.textContent="Connecter "+(parsed.hostname.includes("google")?"Google":parsed.hostname.includes("facebook")?"Meta":parsed.hostname.includes("microsoft")?"Microsoft":parsed.hostname.includes("tiktok")?"TikTok":"Yahoo");
   button.style.cssText="display:block;margin:9px 0 2px;padding:10px 13px;border:1px solid #78e5ff;border-radius:11px;background:linear-gradient(110deg,#168ebc,#655bd0);color:white;font-weight:750;cursor:pointer";
   button.addEventListener("click",()=>{const popup=window.open(candidate,"mu-provider-oauth","popup,width=620,height=760");if(!popup){const link=document.createElement("a");link.href=candidate;link.target="_blank";link.rel="noopener noreferrer";link.click();}});
   node.append(button);cursor=match.index+match[0].length;
  }
  node.append(document.createTextNode(raw.slice(cursor)));
  if(!node.childNodes.length)node.textContent=raw;
 }else node.textContent=raw;
 messages.append(node);messages.scrollTop=messages.scrollHeight;return node;
}
function renderPendingActionCard(action,parent){
 if(!action||!action.id||action.status!=="pending")return;
 const card=document.createElement("div");card.className="fifou-pending-action";
 card.style.cssText="margin-top:10px;padding:12px;border:1px solid #f3c86b88;border-radius:12px;background:#172746;color:#fff";
 const title=document.createElement("strong");title.textContent="Action en attente de confirmation";
 const summary=document.createElement("p");summary.style.cssText="margin:7px 0 10px;color:#dcecff;white-space:pre-wrap";summary.textContent=String(action.summary||action.tool_name||"Opération sensible");
 const controls=document.createElement("div");controls.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
 const confirm=document.createElement("button");confirm.type="button";confirm.textContent="Confirmer l’action";confirm.style.cssText="padding:8px 11px;border:0;border-radius:9px;background:linear-gradient(110deg,#168ebc,#655bd0);color:white;font-weight:700;cursor:pointer";
 const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Annuler";cancel.style.cssText="padding:8px 11px;border:1px solid #91a9c8;border-radius:9px;background:#172746;color:#e5efff;cursor:pointer";
 confirm.addEventListener("click",()=>resolvePendingAction(action.id,"confirm",card));
 cancel.addEventListener("click",()=>resolvePendingAction(action.id,"cancel",card));
 controls.append(confirm,cancel);card.append(title,summary,controls);parent.append(card);
}
async function resolvePendingAction(id,decision,card){
 if(busy)return;busy=true;setState("thinking");
 const buttons=card.querySelectorAll("button");buttons.forEach(button=>button.disabled=true);
 try{
  if(!sessionReady||!token){const connected=await ensureConnection();if(!connected)throw new Error("Session Mon Univers indisponible.");}
  const result=await request({action:"resolve_pending_action",app_slug:appContext.slug,pending_action_id:id,decision});
  card.replaceChildren();card.textContent=result.message||(decision==="confirm"?"Action confirmée.":"Action annulée.");
  addMessage("assistant",result.message||(decision==="confirm"?"Action confirmée.":"Action annulée."));
  if(result.result?.error)addMessage("assistant",result.result.error);
 }catch(error){
  const message=error?.message||"Impossible de traiter cette confirmation.";
  const notice=document.createElement("p");notice.textContent=message;notice.style.color="#ffcf9c";card.append(notice);
  buttons.forEach(button=>button.disabled=false);
 }finally{busy=false;setState("idle");}
}
async function completeOAuthReturn(payload){
 if(!token||!payload?.code||!payload?.state)return;
 try{
  const response=await fetch(URL0+"/functions/v1/service-connections",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"apikey":KEY},body:JSON.stringify({action:"complete",code:payload.code,state:payload.state})});
  const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||"La connexion n’a pas pu être finalisée.");
  const label=result.account_label||result.provider||"Service";addMessage("assistant","Connexion réussie : "+label+". Le compte est maintenant enregistré dans Mon Univers.");
  setTimeout(()=>{if(!busy)sendToFifou("La connexion "+label+" vient d’être terminée. Vérifie les accès disponibles et confirme que le service est prêt.",false);},650);
 }catch(error){addMessage("assistant",error?.message||"Le retour du fournisseur n’a pas pu être finalisé.");}
}
if(oauthChannel)oauthChannel.addEventListener("message",event=>{const data=event.data||{};if(data.type==="MON_UNIVERS_OAUTH_RETURN"){if(data.error)addMessage("assistant",data.error);else completeOAuthReturn(data);}});
window.addEventListener("message",event=>{const data=event.data||{};if(data.type==="MON_UNIVERS_OAUTH_RETURN"){if(data.error)addMessage("assistant",data.error);else completeOAuthReturn(data);}});
 window.addEventListener("message",event=>{if(event.source!==window.parent||!["https://mon-univers.rodolphetorrestirado.com","https://www.mon-univers.rodolphetorrestirado.com"].includes(event.origin))return;const data=event.data||{};if(data.type==="MU_CENTRAL_SIGNOUT"){fifouSignoutChannel?.postMessage({type:"MU_CENTRAL_SIGNOUT"});stopConversationSync();conversationId=null;sessionReady=false;trustReady=false;token=null;uid=null;try{window.speechSynthesis?.cancel();recognition?.stop();}catch{}client?.auth.signOut({scope:"local"}).catch(error=>console.warn("FIFOU: déconnexion locale impossible",error));}});
const fifouSignoutChannel=typeof BroadcastChannel!=="undefined"?new BroadcastChannel("mu-central-signout-v1"):null;
fifouSignoutChannel?.addEventListener("message",event=>{if(event.data?.type!=="MU_CENTRAL_SIGNOUT")return;stopConversationSync();conversationId=null;sessionReady=false;trustReady=false;token=null;uid=null;try{window.speechSynthesis?.cancel();recognition?.stop();}catch{}client?.auth.signOut({scope:"local"}).catch(error=>console.warn("FIFOU: déconnexion locale impossible",error));});
async function sendToFifou(raw,voice=false){const message=String(raw||"").trim();if(!message||busy)return;chat.hidden=false;addMessage("user",message);busy=true;setState("thinking");try{if(!sessionReady||!token){const connected=await ensureConnection();if(!connected)throw new Error("Ouvre d’abord ta session Mon Univers pour établir la connexion sécurisée.");}const prompt="Contexte de l’application : "+contextLabel()+".\\nMessage de l’utilisateur :\\n"+message;let data;if(await refreshTrustStatus()){const payload={action:"chat",message:prompt,app_slug:appContext.slug};if(conversationId)payload.conversation_id=conversationId;data=await request(payload);if(data.conversation_id)conversationId=data.conversation_id;}else{data=await request({action:"chat",app_slug:appContext.slug,message:prompt,history:freeHistory});}const answer=typeof data.message==="string"?data.message:"Je n’ai pas reçu de réponse exploitable.";freeHistory.push({role:"user",content:prompt},{role:"model",content:answer});freeHistory=freeHistory.slice(-12);if(conversationId){const fresh=await request({action:"history",app_slug:appContext.slug,conversation_id:conversationId});await renderSharedConversation(fresh,conversationId);startConversationSync(conversationId);}else{const answerNode=addMessage("assistant",answer);for(const pending of (Array.isArray(data.pending_actions)?data.pending_actions:[]))renderPendingActionCard(pending,answerNode);}if(voice)speak(answer);else setState("idle");}catch(error){const detail=error?.message||"Je rencontre une difficulté de connexion.";addMessage("assistant",detail);if(voice)speak(detail);else setState("idle");}finally{busy=false}}
async function handleUtterance(raw){let message=String(raw||"").trim();if(!message)return;const wake=/^fifou[\\s,.:;!?-]*/i.test(message);if(wake)message=message.replace(/^fifou[\\s,.:;!?-]*/i,"").trim();if(!message){chat.hidden=false;addMessage("assistant","Je suis là. Je t’écoute.");wakeAfterSpeak=true;speak("Je suis là. Je t’écoute.");return}await sendToFifou(message,true)}
async function beginListening(){if(busy||assistantSpeaking)return;chat.hidden=false;if(!sessionReady||!token){const connected=await ensureConnection();if(!connected){addMessage("assistant","Je n’arrive pas à établir la connexion à ta session Mon Univers. Vérifie que tu es connecté à ton espace.");return}}const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Recognition){addMessage("assistant","La reconnaissance vocale n’est pas disponible dans ce navigateur. Tu peux continuer à m’écrire ici.");return}try{recognition=new Recognition();recognition.lang="fr-FR";recognition.continuous=false;recognition.interimResults=false;recognition.maxAlternatives=1;let transcript="";recognition.onstart=()=>setState("listening");recognition.onresult=event=>{transcript=String(event.results?.[0]?.[0]?.transcript||"").trim()};recognition.onerror=()=>{setState("idle");if(!transcript)addMessage("assistant","Je n’ai pas pu entendre ta demande. Tu peux réessayer ou m’écrire.")};recognition.onend=()=>{recognition=null;if(transcript)handleUtterance(transcript);else if(!assistantSpeaking)setState("idle")};recognition.start()}catch{recognition=null;setState("idle");addMessage("assistant","Je ne peux pas démarrer l’écoute vocale. Tu peux m’écrire ici.")}}
orb.addEventListener("click",()=>{chat.hidden=!chat.hidden;if(!chat.hidden){if(assistantSpeaking){try{window.speechSynthesis.cancel()}catch{}assistantSpeaking=false}if(conversationId)syncSharedConversation(false);beginListening()}});
root.querySelector(".fifou-history-toggle").addEventListener("click",()=>{const panel=root.querySelector(".fifou-history");if(panel.hidden)showOperationHistory();else panel.hidden=true});root.querySelector(".fifou-conversations-toggle").addEventListener("click",()=>{const panel=root.querySelector(".fifou-history");if(panel.hidden)showSharedConversations();else panel.hidden=true});root.querySelector(".fifou-projects-toggle").addEventListener("click",()=>{const panel=root.querySelector(".fifou-history");if(panel.hidden)showProjectWorkHistory();else panel.hidden=true});root.querySelector(".fifou-close").addEventListener("click",()=>{chat.hidden=true;if(recognition){try{recognition.stop()}catch{}}});window.addEventListener("focus",()=>{if(conversationId&&!busy)syncSharedConversation(false)});document.addEventListener("visibilitychange",()=>{if(!document.hidden&&conversationId&&!busy)syncSharedConversation(false)});
form.addEventListener("submit",event=>{event.preventDefault();const value=input.value.trim();if(!value)return;input.value="";sendToFifou(value,false)});
if("speechSynthesis"in window)window.speechSynthesis.addEventListener("voiceschanged",()=>{});
setState("connecting");init();
})();