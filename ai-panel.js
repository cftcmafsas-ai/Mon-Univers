(()=>{"use strict";
if(!document.body||document.getElementById("mon-univers-ai-panel-host"))return;
const URL0="https://lsvfgknxxbhpsgptfxwt.supabase.co",KEY="sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM",ENDPOINT=URL0+"/functions/v1/ai-chat";
const path=location.pathname,page=path.startsWith("/nave/")?"Navigateur NAVE":path.startsWith("/messagerie/")?"Messagerie NAVE":"Général";
const choices=[["Mon Nuage","mon-nuage"],["Ma Gestion Web","ma-gestion-web"],["Esprit Créatif","espace-creatif"],["Ma Musique","ma-musique"],["Général","mon-univers"]];

const host=document.createElement("div");host.id="mon-univers-ai-panel-host";host.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none";document.body.append(host);
const root=host.attachShadow?host.attachShadow({mode:"open"}):host;
root.innerHTML=`
<style>
*{box-sizing:border-box}.voice-status{pointer-events:auto;position:fixed;right:88px;bottom:32px;max-width:min(65vw,310px);padding:8px 12px;border:1px solid #70deff55;border-radius:999px;background:#0b1c39eF;color:#bcecff;font:11px system-ui;box-shadow:0 6px 22px #0006;cursor:pointer}.voice-status.active{border-color:#65e8c488;color:#b9ffe8}.launcher{pointer-events:auto;position:fixed;right:22px;bottom:22px;width:54px;height:54px;border:1px solid #70deff88;border-radius:50%;background:linear-gradient(145deg,#173e68,#413477);color:#effcff;font:24px system-ui;cursor:pointer;box-shadow:0 8px 28px #0007,0 0 22px #42caff35;display:grid;place-items:center}
.drawer{pointer-events:auto;position:fixed;right:0;top:0;height:100vh;height:100dvh;width:400px;max-width:100vw;background:linear-gradient(155deg,#0a162ffb,#111130fc);border-left:1px solid #68d3ff55;box-shadow:-18px 0 55px #0008;color:#edf7ff;font:14px/1.45 system-ui,sans-serif;display:flex;flex-direction:column;transform:translateX(105%);visibility:hidden;transition:transform .24s,visibility .24s}.drawer.open{transform:translateX(0);visibility:visible}
.head{padding:17px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #80bfff28;background:linear-gradient(110deg,#163d604d,#47347b40)}.head-copy{flex:1;min-width:100px}.head strong{display:block;font-size:16px}.voice-choice{width:142px;max-width:34vw;padding:8px 7px;font-size:11px}.voice-test{height:35px;min-width:35px;padding:0 8px;font-size:12px}.head small{display:block;color:#9bb8d8;font-size:11px;margin-top:3px}.close{width:35px;height:35px;border:1px solid #8bcfff45;border-radius:10px;background:#102849;color:#eafaff;font-size:20px;cursor:pointer}
.context{padding:12px 15px;border-bottom:1px solid #80bfff1c;display:grid;gap:6px}.context label{font-size:11px;color:#a8c2e2;font-weight:700}select{width:100%;padding:10px 12px;border:1px solid #70bde94d;border-radius:11px;background:#0b1c39;color:#eaf7ff;font:13px system-ui}.page-note{font-size:10px;color:#7f9dbf}
.messages{flex:1;min-height:0;overflow:auto;padding:16px 13px;display:flex;flex-direction:column;gap:12px}.welcome{margin:auto 4px;color:#a9bfdf;text-align:center;padding:24px 12px;font-size:13px}.welcome b{display:block;color:#e9f8ff;font-size:16px;margin-bottom:8px}.msg{max-width:92%;padding:11px 12px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.user{align-self:flex-end;background:linear-gradient(130deg,#225b83,#4c438a);border:1px solid #80dfff45;color:white;border-bottom-right-radius:4px}.assistant{align-self:flex-start;background:#162a4ce8;border:1px solid #83b9ef2c;color:#e7f2ff;border-bottom-left-radius:4px}.tools{margin-top:9px;padding-top:8px;border-top:1px solid #8cbde52b;color:#9dc8e9;font-size:10px}.tools strong{display:block;color:#82e7ff;margin-bottom:4px}.tools span{display:inline-block;margin:2px 4px 0 0;padding:3px 6px;border:1px solid #78c9e72b;border-radius:7px;background:#0b2740;color:#c2e9ff}.error{color:#ffc2cb;background:#56233366;border:1px solid #ff7e9666;border-radius:10px;padding:9px;font-size:12px}.typing{color:#9fc4e5;font-size:11px;padding:3px 8px}
.composer{padding:12px 13px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #80bfff2b;background:#08162e}.compose-row{display:flex;gap:8px;align-items:flex-end}textarea{flex:1;min-width:0;min-height:43px;max-height:120px;resize:vertical;padding:11px 12px;border:1px solid #70bde94d;border-radius:12px;background:#0d2040;color:#f1f8ff;font:13px/1.4 system-ui}.voice{height:43px;min-width:43px;padding:0 11px;border:1px solid #70bde94d;border-radius:12px;background:#102849;color:#d9f4ff;font-size:17px;cursor:pointer}.voice.active{background:#713e68;border-color:#ff9ac8}.voice:disabled{opacity:.45}.send{height:43px;padding:0 15px;border:1px solid #72dfff65;border-radius:12px;background:linear-gradient(120deg,#167da1,#6654b5);color:white;font-weight:750;cursor:pointer}.send:disabled{opacity:.5}.hint{margin-top:7px;color:#6f8cac;font-size:10px}.voice-state{min-height:14px;margin-top:5px;color:#9bc6e6;font-size:10px}.login{color:#c3d9f4;text-align:center;padding:18px;font-size:13px}.login a{color:#81e7ff}
@media(max-width:600px){.launcher{right:15px;bottom:15px;width:50px;height:50px}.drawer{width:100vw;border:0}.head{padding-top:max(14px,env(safe-area-inset-top))}}@media(prefers-reduced-motion:reduce){.drawer{transition:none}}
</style>
<button class="voice-status" type="button" aria-live="polite" title="État de la conversation vocale">Connexion vocale en préparation…</button>
<button class="launcher" type="button" aria-label="Écrire à l’assistant Mon Univers" title="Écrire à l’assistant">✎</button>
<aside class="drawer" aria-label="Assistant Mon Univers" aria-hidden="true"><header class="head"><div class="head-copy"><strong>Assistant Mon Univers</strong><small>Votre assistant intelligent, partout dans votre univers</small></div><select class="voice-choice" aria-label="Choisir la voix de l’assistant" title="Voix française, voix masculine en priorité"><option value="">Chargement des voix…</option></select><button class="voice voice-test" type="button" aria-label="Tester la voix choisie" title="Écouter un exemple">▶</button><button class="voice speak-toggle" type="button" aria-label="Activer ou couper la réponse vocale" title="Réponse vocale activée">🔊</button><button class="close" type="button" aria-label="Fermer">×</button></header>
<div class="context"><label for="ai-context">Contexte de conversation</label><select id="ai-context"><option value="general" selected>Général — tout Mon Univers</option><option value="mon-nuage">Mon Nuage</option><option value="ma-gestion-web">Ma Gestion Web</option><option value="espace-creatif">Esprit Créatif</option><option value="ma-musique">Ma Musique</option></select><div class="page-note"></div><label for="ai-recent">Conversations récentes</label><select id="ai-recent"><option value="">Nouvelle conversation</option></select></div>
<div class="messages" role="log" aria-live="polite"></div><div class="composer"><div class="login" hidden></div><div class="compose-row"><textarea rows="1" placeholder="Écrivez ou dictez votre message…" aria-label="Votre message"></textarea><button class="voice mic" type="button" aria-label="Dicter un message" title="Démarrer la conversation orale">🎙</button><button class="send" type="button">Envoyer</button></div><div class="hint">Vous pouvez écrire ou parler en continu. Activez le microphone pour dialoguer oralement ; les réponses sont lues en français.</div><div class="voice-state" role="status" aria-live="polite"></div></div></aside>`;
const $=s=>root.querySelector(s),drawer=$(".drawer"),messages=$(".messages"),input=$("textarea"),send=$(".send"),select=$("#ai-context"),recent=$("#ai-recent"),login=$(".login"),compose=$(".compose-row"),hint=$(".hint"),voiceStatus=$(".voice-status");
$(".page-note").textContent="Page actuelle : "+page;if(page!=="Général")select.value="general";
let client=null,token=null,uid=null,busy=false,history=[],conversationId=null,conversations=[],pendingActions=[],voiceEnabled=true,voiceMode=false,recognition=null;const voiceState=$(".voice-state"),micButton=$(".mic"),speakerButton=$(".speak-toggle"),voicePicker=$(".voice-choice"),voiceTest=$(".voice-test");

function save(){}
function scroll(){messages.scrollTop=messages.scrollHeight}
function toolLabel(name){const labels={list_records:"Consulter les enregistrements",get_record:"Lire un enregistrement",create_record:"Créer un enregistrement",update_record:"Modifier un enregistrement",delete_record:"Supprimer un enregistrement",list_files:"Consulter les fichiers",upload_file:"Ajouter un fichier",download_file:"Télécharger un fichier",delete_file:"Supprimer un fichier",get_preference:"Lire un paramètre",set_preference:"Modifier un paramètre",list_preferences:"Consulter les paramètres",list_saved_accounts:"Consulter les comptes enregistrés",list_accessible_apps:"Consulter les applications autorisées",get_apps_overview:"Consulter la vue générale",list_ai_jobs:"Consulter les automatisations",create_ai_job:"Créer une automatisation",update_ai_job:"Modifier une automatisation",delete_ai_job:"Supprimer une automatisation",list_ai_job_runs:"Consulter l’historique des automatisations"};return labels[name]||"Action de Mon Univers"}
function add(role,content,used){const el=document.createElement("div");el.className="msg "+role;el.textContent=content;if(role==="assistant"&&used&&used.length){const meta=document.createElement("div");meta.className="tools";const title=document.createElement("strong");title.textContent="Outils utilisés";meta.append(title);used.forEach(x=>{const tag=document.createElement("span");tag.textContent=toolLabel(x);meta.append(tag)});el.append(meta)}messages.append(el);scroll()}
function render(){messages.innerHTML="";const w=document.createElement("div");w.className="welcome";const b=document.createElement("b");b.textContent="Bonjour !";w.append(b,document.createTextNode("Que veux-tu faire aujourd’hui ? Je peux t’aider dans tout ton univers, à l’écrit comme à la voix."));messages.append(w);history.forEach(x=>add(x.role,x.content,x.tools));renderPendingActions()}
function renderPendingActions(){if(!pendingActions.length)return;const heading=document.createElement("div");heading.className="tools";heading.textContent="Actions en attente de votre confirmation";messages.append(heading);pendingActions.forEach(item=>{const card=document.createElement("div");card.className="msg assistant";const title=document.createElement("strong");title.textContent="Action proposée : "+toolLabel(String(item.tool_name||""));const detail=document.createElement("div");detail.textContent=(item.summary?String(item.summary)+" · ":"")+"Cette opération ne sera exécutée qu’après votre confirmation.";detail.style.cssText="margin-top:5px;color:#c5d9ef;font-size:12px";const controls=document.createElement("div");controls.style.cssText="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap";const yes=document.createElement("button");yes.type="button";yes.textContent="Confirmer";yes.style.cssText="padding:8px 12px;border:1px solid #6be4bd88;border-radius:9px;background:#125b4b;color:#effff9;font-weight:700;cursor:pointer";yes.addEventListener("click",()=>resolvePending(item.id,"confirm",yes));const no=document.createElement("button");no.type="button";no.textContent="Annuler";no.style.cssText="padding:8px 12px;border:1px solid #ff9aa488;border-radius:9px;background:#562b3b;color:#fff0f2;font-weight:700;cursor:pointer";no.addEventListener("click",()=>resolvePending(item.id,"cancel",no));controls.append(yes,no);card.append(title,detail,controls);messages.append(card)});scroll()}
async function resolvePending(id,action,button){if(busy)return;const item=pendingActions.find(x=>x.id===id);if(!item)return;busy=true;button.disabled=true;try{const result=await request({action,app_slug:item.app_slug||context().slug,pending_action_id:id});pendingActions=pendingActions.filter(x=>x.id!==id);const note=(action==="confirm"?"Action confirmée et exécutée : ":"Action annulée : ")+String(item.tool_name||"outil")+".";history.push({role:"assistant",content:note,tools:[]});save();render();if(result.result&&result.result.error)error(String(result.result.error));}catch(e){error(e.message||"Impossible de traiter cette action.");button.disabled=false}finally{busy=false}}
function setVoiceStatus(text,active=false){voiceStatus.textContent=text;voiceStatus.classList.toggle("active",active);voiceStatus.title=text}
const VOICE_PREF_KEY="mon-univers-ai-voice";
function frenchVoices(){return ("speechSynthesis" in window?window.speechSynthesis.getVoices():[]).filter(v=>/^fr([_-]|$)/i.test(v.lang||""))}
function refreshVoiceChoices(){if(!("speechSynthesis" in window)){voicePicker.innerHTML="<option value=\"\">Voix indisponible</option>";voicePicker.disabled=true;voiceTest.disabled=true;return}const voices=frenchVoices();const saved=localStorage.getItem(VOICE_PREF_KEY)||"";const masculine=/(henri|thomas|paul|nicolas|daniel|antoine|luc|mathieu|male)/i;voices.sort((a,b)=>Number(masculine.test(b.name))-Number(masculine.test(a.name)));voicePicker.replaceChildren();if(!voices.length){const option=document.createElement("option");option.value="";option.textContent="Aucune voix française installée";voicePicker.append(option);voicePicker.disabled=true;voiceTest.disabled=true;return}voicePicker.disabled=false;voiceTest.disabled=false;for(const voice of voices){const option=document.createElement("option");option.value=voice.name+"|"+voice.lang;option.textContent=(masculine.test(voice.name)?"Voix masculine · ":"Voix française · ")+voice.name;voicePicker.append(option)}const selected=voices.find(v=>v.name+"|"+v.lang===saved)||voices.find(v=>masculine.test(v.name))||voices[0];voicePicker.value=selected.name+"|"+selected.lang;if(!saved)localStorage.setItem(VOICE_PREF_KEY,voicePicker.value)}
voicePicker.addEventListener("change",()=>localStorage.setItem(VOICE_PREF_KEY,voicePicker.value));
function speak(text){if(!("speechSynthesis" in window)){setVoiceStatus("Réponse vocale indisponible sur ce navigateur.");if(voiceMode)setTimeout(startListening,500);return}try{recognition?.stop()}catch{}assistantSpeaking=true;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang="fr-FR";const selected=voicePicker.value.split("|");const voices=frenchVoices();const voice=voices.find(v=>v.name===selected[0]&&v.lang===selected[1])||voices.find(v=>/(henri|thomas|paul|nicolas|daniel|antoine|luc|mathieu)/i.test(v.name))||voices[0];if(voice)utterance.voice=voice;utterance.onstart=()=>setVoiceStatus("Je te réponds…",true);utterance.onend=()=>{assistantSpeaking=false;if(voiceMode&&recognition){setVoiceStatus("Je t’écoute…",true);setTimeout(startListening,450)}};utterance.onerror=()=>{assistantSpeaking=false;if(voiceMode)setTimeout(startListening,500)};window.speechSynthesis.speak(utterance)}
voiceTest.addEventListener("click",()=>speak("Bonjour, je suis votre assistant Mon Univers. Je suis prêt à vous écouter."));
function error(text){const e=document.createElement("div");e.className="error";e.textContent=text;messages.append(e);scroll()}
function connected(ok){login.hidden=ok;compose.hidden=false;hint.hidden=false;send.disabled=false;micButton.disabled=!recognition}
function context(){if(select.value==="general")return{label:"Vue globale de tout Mon Univers",slug:"mon-univers"};return choices.find(x=>x[1]===select.value)||{label:"Vue globale de tout Mon Univers",slug:"mon-univers"}}

async function request(payload){const aiTrustToken=sessionStorage.getItem("mu_ai_trust_token")||"";const r=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"apikey":KEY},body:JSON.stringify({...payload,ai_trust_token:aiTrustToken})});const data=await r.json().catch(()=>({}));if(!r.ok||!data.ok)throw new Error(data.error||"Réponse indisponible ("+r.status+").");return data}
async function loadConversations(){if(!token)return;try{const data=await request({action:"history",app_slug:context().slug});conversations=Array.isArray(data.conversations)?data.conversations:[];const active=conversationId;recent.innerHTML="";const fresh=document.createElement("option");fresh.value="";fresh.textContent="Nouvelle conversation";recent.append(fresh);conversations.forEach(item=>{const opt=document.createElement("option");opt.value=item.id;opt.textContent=(item.title||"Conversation")+" · "+(item.message_count||0);recent.append(opt)});recent.value=active&&conversations.some(x=>x.id===active)?active:""}catch(e){/* L’historique central sera rechargé dès que la connexion sera rétablie. */}}
async function selectConversation(id){if(!id){conversationId=null;history=[];pendingActions=[];save();render();return}if(busy)return;try{const data=await request({action:"history",app_slug:context().slug,conversation_id:id});conversationId=id;if(data.app_slug){select.value=choices.some(x=>x[1]===data.app_slug)?data.app_slug:"general"}history=(data.messages||[]).filter(x=>x.role==="user"||x.role==="assistant").map(x=>({role:x.role,content:x.content,tools:Array.isArray(x.tools_used)?x.tools_used:[]}));pendingActions=Array.isArray(data.pending_actions)?data.pending_actions:[];save();render()}catch(e){error("Chargement de la conversation impossible : "+e.message);recent.value=conversationId||""}}
async function submit(){const message=input.value.trim();if(!message||busy)return;if(!token){history.push({role:"user",content:message});add("user",message);input.value="";input.style.height="43px";if(/connecte|connexion|connecter|ouvrir mon compte|mon compte|identifie|identification/i.test(message)){add("assistant","Bien sûr. Je t’ouvre la connexion sécurisée de Mon Univers.");setTimeout(()=>{location.href="/?connexion=1"},350)}else{add("assistant","Pour protéger ton espace, connecte-toi d’abord à Mon Univers. Ensuite, déverrouille ton coffre-fort avec ton secret personnel IA. Je pourrai alors t’accompagner dans tes applications et tes données autorisées.")}return}if(!sessionStorage.getItem("mu_ai_trust_token")){add("user",message);add("assistant","Ton espace est encore verrouillé. Ouvre ton coffre-fort Mon Univers et saisis ton secret personnel IA avant de me confier tes données ou tes actions.");setTimeout(()=>{location.href="/comptes.html#account-vault"},350);input.value="";return}
const c=context();
const prompt="Contexte de l’application : "+c.label+".\nMessage de l’utilisateur :\n"+message;
history.push({role:"user",content:message});add("user",message);save();input.value="";input.style.height="43px";busy=true;send.disabled=true;
const wait=document.createElement("div");wait.className="typing";wait.textContent="L’assistant réfléchit…";messages.append(wait);scroll();
try{const payload={action:"chat",message:prompt,app_slug:c.slug};if(conversationId)payload.conversation_id=conversationId;const data=await request(payload);wait.remove();if(data.conversation_id)conversationId=data.conversation_id;pendingActions=Array.isArray(data.pending_actions)?data.pending_actions:[];const answer=typeof data.message==="string"?data.message:"Je n’ai pas reçu de réponse exploitable.",used=Array.isArray(data.tools_used)?data.tools_used:[];history.push({role:"assistant",content:answer,tools:used});add("assistant",answer,used);if(voiceEnabled)speak(answer);renderPendingActions();save();await loadConversations();recent.value=conversationId||""}
catch(e){wait.remove();const networkError=e instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(String(e&&e.message||""));error(networkError?"La connexion avec l’assistant a été interrompue. Vérifiez votre connexion puis réessayez.":(e.message||"Une erreur est survenue pendant l’envoi."));save()}finally{busy=false;send.disabled=false;input.focus();if(voiceMode)setTimeout(()=>{if(!assistantSpeaking&&(!("speechSynthesis" in window)||!window.speechSynthesis.speaking))startListening()},650)}}
$(".launcher").addEventListener("click",()=>{drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");if(token)input.focus()});
$(".close").addEventListener("click",()=>{drawer.classList.remove("open");drawer.setAttribute("aria-hidden","true")});send.addEventListener("click",submit);recent.addEventListener("change",()=>selectConversation(recent.value));select.addEventListener("change",async()=>{conversationId=null;history=[];pendingActions=[];render();await loadConversations();if(conversations.length)await selectConversation(conversations[0].id);});
input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submit()}});input.addEventListener("input",()=>{input.style.height="43px";input.style.height=Math.min(input.scrollHeight,120)+"px"});
async function init(){try{const supa=await import("https://esm.sh/@supabase/supabase-js@2");client=supa.createClient(URL0,KEY,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});const {data,error:err}=await client.auth.getSession();if(err)throw err;if(!data.session){connected(false);login.textContent="Connecte-toi à Mon Univers pour démarrer la conversation vocale. Tu peux aussi m’écrire depuis cette fenêtre.";setVoiceStatus("Connecte-toi à Mon Univers pour activer ma voix.");return}uid=data.session.user.id;token=data.session.access_token;render();connected(true);if(!sessionStorage.getItem("mu_ai_trust_token")){login.hidden=false;login.textContent="Ton compte est connecté, mais ton espace personnel reste verrouillé. Déverrouille ton coffre-fort pour démarrer notre conversation privée. ";const a=document.createElement("a");a.href="/comptes.html#account-vault";a.textContent="Ouvrir mon coffre-fort";login.append(a);setVoiceStatus("Déverrouille ton coffre-fort pour que je puisse te parler.");}else{login.hidden=true;await loadConversations();if(conversations.length)await selectConversation(conversations[0].id);voiceMode=!!recognition;if(voiceMode){setVoiceStatus("Je me prépare à t’écouter…",true);setTimeout(startListening,650)}else setVoiceStatus("La conversation vocale n’est pas prise en charge.");}client.auth.onAuthStateChange(async(event,session)=>{token=session&&session.access_token||null;if(event==="SIGNED_OUT"){sessionStorage.removeItem("mu_ai_unlocked_user");sessionStorage.removeItem("mu_ai_trust_token");uid=null;history=[];conversationId=null;conversations=[];pendingActions=[];voiceMode=false;try{recognition?.stop()}catch{}render();connected(false);recent.innerHTML='<option value="">Nouvelle conversation</option>';drawer.classList.remove("open");drawer.setAttribute("aria-hidden","true");setVoiceStatus("Connecte-toi à Mon Univers pour activer ma voix.")}else if(session&&session.user.id!==uid){uid=session.user.id;conversationId=null;history=[];pendingActions=[];render();connected(true);if(sessionStorage.getItem("mu_ai_trust_token")){await loadConversations();if(conversations.length)await selectConversation(conversations[0].id);voiceMode=!!recognition;if(voiceMode){setVoiceStatus("Je me prépare à t’écouter…",true);setTimeout(startListening,650)}}else setVoiceStatus("Déverrouille ton coffre-fort pour activer ma voix.")}})}catch(e){connected(false);error("Connexion à Mon Univers indisponible : "+(e.message||"erreur inconnue"))}}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let voiceTranscript="",voiceSilenceTimer=null,recognitionStarted=false,greetingSpoken=false,assistantSpeaking=false;
function clearVoiceSilence(){if(voiceSilenceTimer){clearTimeout(voiceSilenceTimer);voiceSilenceTimer=null}}
function finishVoiceTurn(){
 clearVoiceSilence();
 const spoken=voiceTranscript.trim();
 voiceTranscript="";
 if(!voiceMode||busy)return;
 if(spoken){
  input.value=spoken;
  input.dispatchEvent(new Event("input"));
  voiceState.textContent="Tu as terminé. Je prends maintenant le temps de comprendre et de te répondre…";
  submit();
 }else setTimeout(startListening,450);
}
function scheduleVoiceFinish(){
 clearVoiceSilence();
 if(!voiceTranscript.trim())return;
 voiceSilenceTimer=setTimeout(()=>{try{recognition?.stop()}catch{finishVoiceTurn()}},4000);
}
function startListening(){
 if(!recognition||!voiceMode||busy||recognitionStarted||assistantSpeaking||("speechSynthesis" in window&&window.speechSynthesis.speaking))return;
 try{recognition.start()}catch{voiceState.textContent="Le microphone est déjà actif ou en cours de démarrage."}
}
if(Recognition){
 recognition=new Recognition();
 recognition.lang="fr-FR";
 recognition.continuous=true;
 recognition.interimResults=true;
 recognition.maxAlternatives=1;
 recognition.onstart=()=>{
  recognitionStarted=true;
  micButton.classList.add("active");
  voiceState.textContent="Je t’écoute. Prends ton temps, je ne répondrai pas pendant que tu parles.";
  setVoiceStatus("Je t’écoute…",true);
  if(voiceMode&&!greetingSpoken){
   greetingSpoken=true;
   try{recognition.stop()}catch{}
   speak("Bonjour, je suis là. Je t’écoute. Prends ton temps, je te répondrai lorsque tu auras terminé.");
  }
 };
 recognition.onspeechstart=()=>{clearVoiceSilence();voiceState.textContent="Je t’écoute… continue à ton rythme."};
 recognition.onspeechend=()=>{scheduleVoiceFinish()};
 recognition.onresult=event=>{
  const finalParts=[],interimParts=[];
  for(let i=0;i<event.results.length;i++){
   const result=event.results[i],transcript=result[0]?.transcript||"";
   if(result.isFinal)finalParts.push(transcript);
   else interimParts.push(transcript);
  }
  voiceTranscript=finalParts.join(" ").replace(/\\s+/g," ").trim();
  if(interimParts.length)voiceState.textContent="Je t’écoute encore…";
  if(voiceTranscript)scheduleVoiceFinish();
 };
 recognition.onerror=event=>{
  clearVoiceSilence();
  voiceState.textContent=event.error==="not-allowed"?"Autorise le microphone dans ton navigateur.":"L’écoute a rencontré une difficulté : "+event.error+".";
  if(event.error==="not-allowed"||event.error==="service-not-allowed"){
   voiceMode=false;
   setVoiceStatus("Autorise le microphone, puis touche ici pour réessayer.");
  }else setVoiceStatus("Écoute interrompue. Reprise automatique…");
 };
 recognition.onend=()=>{
  recognitionStarted=false;
  micButton.classList.remove("active");
  if(voiceMode&&!busy){
   if(voiceTranscript.trim())finishVoiceTurn();
   else if(!assistantSpeaking&&!("speechSynthesis" in window&&window.speechSynthesis.speaking))setTimeout(startListening,500);
  }
 };
 micButton.addEventListener("click",()=>{
  voiceMode=!voiceMode;
  micButton.classList.toggle("active",voiceMode);
  micButton.title=voiceMode?"Arrêter la conversation orale":"Démarrer la conversation orale";
  micButton.setAttribute("aria-label",micButton.title);
  if(voiceMode){
   voiceState.textContent="Mode conversation orale activé. Je t’écoute jusqu’à ce que tu aies terminé.";
   setVoiceStatus("Je t’écoute…",true);
   startListening();
  }else{
   clearVoiceSilence();voiceTranscript="";
   voiceState.textContent="Mode oral arrêté.";
   setVoiceStatus("Conversation vocale en pause.");
   try{recognition.stop()}catch{}
   if("speechSynthesis" in window)window.speechSynthesis.cancel();
  }
 });
}else{
 micButton.disabled=true;
 micButton.title="La conversation orale n’est pas prise en charge par ce navigateur";
 voiceState.textContent="Conversation orale non prise en charge par ce navigateur.";
}
speakerButton.addEventListener("click",()=>{
 voiceEnabled=!voiceEnabled;
 speakerButton.textContent=voiceEnabled?"🔊":"🔇";
 speakerButton.title=voiceEnabled?"Réponse vocale activée":"Réponse vocale désactivée";
 if(!voiceEnabled&&"speechSynthesis" in window){window.speechSynthesis.cancel();assistantSpeaking=false;}
 if(!voiceEnabled&&voiceMode)setTimeout(startListening,350);
});
voiceStatus.addEventListener("click",()=>{if(!token){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");return}if(!sessionStorage.getItem("mu_ai_trust_token")){location.href="/comptes.html#account-vault";return}if(recognition){voiceMode=true;setVoiceStatus("Je t’écoute…",true);startListening()}});
$( ".launcher" ).addEventListener("click",()=>{drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");if(token)input.focus()});render();connected(false);if("speechSynthesis" in window){refreshVoiceChoices();window.speechSynthesis.addEventListener("voiceschanged",refreshVoiceChoices)}init();
})();