(()=>{"use strict";
if(!document.body||document.getElementById("mon-univers-ai-panel-host"))return;
const URL0="https://lsvfgknxxbhpsgptfxwt.supabase.co",KEY="sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM",ENDPOINT=URL0+"/functions/v1/ai-chat";
const path=location.pathname,hostname=location.hostname.toLowerCase(),vaultUrl="https://mon-univers.rodolphetorrestirado.com/comptes.html#account-vault";
const appContext=hostname.startsWith("mon-nuage.")?{slug:"mon-nuage",label:"Mon Nuage"}:hostname.startsWith("ma-gestion-web.")?{slug:"ma-gestion-web",label:"Ma Gestion Web"}:hostname.startsWith("ma-musique.")?{slug:"ma-musique",label:"Ma Musique"}:hostname.startsWith("espace-creatif.")?{slug:"espace-creatif",label:"Espace Créatif"}:hostname.startsWith("mon-univers.")&&path.includes("messagerie")?{slug:"mon-univers",label:"Messagerie NAVE"}:hostname.startsWith("mon-univers.")&&path.includes("navigateur")?{slug:"mon-univers",label:"Navigation NAVE"}:{slug:"mon-univers",label:"Général"};const page=appContext.label;
const choices=[["Mon Nuage","mon-nuage"],["Ma Gestion Web","ma-gestion-web"],["GoPro","go-pro"],["Guérisseur de l’Âme","guerisseur-de-lame"],["Espace Créatif","espace-creatif"],["Ma Musique","ma-musique"],["Général","mon-univers"]];

const host=document.createElement("div");host.id="mon-univers-ai-panel-host";host.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none";document.body.append(host);
const root=host.attachShadow?host.attachShadow({mode:"open"}):host;
root.innerHTML=`
<style>
*{box-sizing:border-box}.voice-status{pointer-events:auto;position:fixed;right:88px;bottom:32px;max-width:min(65vw,310px);padding:8px 12px;border:1px solid #70deff55;border-radius:999px;background:#0b1c39eF;color:#bcecff;font:11px system-ui;box-shadow:0 6px 22px #0006;cursor:pointer}.voice-status.active{border-color:#65e8c488;color:#b9ffe8}.launcher{pointer-events:auto;position:fixed;right:22px;bottom:22px;width:54px;height:54px;border:1px solid #70deff88;border-radius:50%;background:linear-gradient(145deg,#173e68,#413477);color:#effcff;font:24px system-ui;cursor:pointer;box-shadow:0 8px 28px #0007,0 0 22px #42caff35;display:grid;place-items:center}
.drawer{pointer-events:auto;position:fixed;right:0;top:0;height:100vh;height:100dvh;width:400px;max-width:100vw;background:linear-gradient(155deg,#0a162ffb,#111130fc);border-left:1px solid #68d3ff55;box-shadow:-18px 0 55px #0008;color:#edf7ff;font:14px/1.45 system-ui,sans-serif;display:flex;flex-direction:column;transform:translateX(105%);visibility:hidden;transition:transform .24s,visibility .24s}.drawer.open{transform:translateX(0);visibility:visible}
.head{padding:17px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #80bfff28;background:linear-gradient(110deg,#163d604d,#47347b40)}.head-copy{flex:1;min-width:100px}.head strong{display:block;font-size:16px}.head small{display:block;color:#9bb8d8;font-size:11px;margin-top:3px}.close{width:35px;height:35px;border:1px solid #8bcfff45;border-radius:10px;background:#102849;color:#eafaff;font-size:20px;cursor:pointer}
.context{padding:12px 15px;border-bottom:1px solid #80bfff1c;display:grid;gap:6px}.context label{font-size:11px;color:#a8c2e2;font-weight:700}select{width:100%;padding:10px 12px;border:1px solid #70bde94d;border-radius:11px;background:#0b1c39;color:#eaf7ff;font:13px system-ui}.page-note{font-size:10px;color:#7f9dbf}
.messages{flex:1;min-height:0;overflow:auto;padding:16px 13px;display:flex;flex-direction:column;gap:12px}.welcome{margin:auto 4px;color:#a9bfdf;text-align:center;padding:24px 12px;font-size:13px}.welcome b{display:block;color:#e9f8ff;font-size:16px;margin-bottom:8px}.msg{max-width:92%;padding:11px 12px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.user{align-self:flex-end;background:linear-gradient(130deg,#225b83,#4c438a);border:1px solid #80dfff45;color:white;border-bottom-right-radius:4px}.assistant{align-self:flex-start;background:#162a4ce8;border:1px solid #83b9ef2c;color:#e7f2ff;border-bottom-left-radius:4px}.tools{margin-top:9px;padding-top:8px;border-top:1px solid #8cbde52b;color:#9dc8e9;font-size:10px}.tools strong{display:block;color:#82e7ff;margin-bottom:4px}.tools span{display:inline-block;margin:2px 4px 0 0;padding:3px 6px;border:1px solid #78c9e72b;border-radius:7px;background:#0b2740;color:#c2e9ff}.error{color:#ffc2cb;background:#56233366;border:1px solid #ff7e9666;border-radius:10px;padding:9px;font-size:12px}.typing{color:#9fc4e5;font-size:11px;padding:3px 8px}
.composer{padding:12px 13px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #80bfff2b;background:#08162e}.write-toggle{padding:9px 13px;border:1px solid #70bde94d;border-radius:11px;background:#102849;color:#d9f4ff;font:12px system-ui;cursor:pointer}.compose-row textarea,.compose-row .send{display:none}.compose-row.writing textarea,.compose-row.writing .send{display:block}.compose-row{display:flex;gap:8px;align-items:flex-end}textarea{flex:1;min-width:0;min-height:43px;max-height:120px;resize:vertical;padding:11px 12px;border:1px solid #70bde94d;border-radius:12px;background:#0d2040;color:#f1f8ff;font:13px/1.4 system-ui}.voice{height:43px;min-width:43px;padding:0 11px;border:1px solid #70bde94d;border-radius:12px;background:#102849;color:#d9f4ff;font-size:17px;cursor:pointer}.voice.active{background:#713e68;border-color:#ff9ac8}.voice:disabled{opacity:.45}.send{height:43px;padding:0 15px;border:1px solid #72dfff65;border-radius:12px;background:linear-gradient(120deg,#167da1,#6654b5);color:white;font-weight:750;cursor:pointer}.send:disabled{opacity:.5}.hint{margin-top:7px;color:#6f8cac;font-size:10px}.voice-state{min-height:14px;margin-top:5px;color:#9bc6e6;font-size:10px}.login{color:#c3d9f4;text-align:center;padding:18px;font-size:13px}.login a{color:#81e7ff}.welcome-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}.welcome-action{border:1px solid #70dfff66;border-radius:10px;padding:10px 13px;background:linear-gradient(120deg,#167da1,#6654b5);color:white;font:700 12px system-ui;cursor:pointer}.welcome-action.secondary{background:#102849;color:#d9f4ff}
@media(max-width:600px){.launcher{right:15px;bottom:15px;width:50px;height:50px}.drawer{width:100vw;border:0}.head{padding-top:max(14px,env(safe-area-inset-top))}}@media(prefers-reduced-motion:reduce){.drawer{transition:none}}
</style>
<button class="voice-status" type="button" aria-live="polite" title="État de la conversation vocale">Connexion vocale en préparation…</button>
<button class="launcher" type="button" aria-label="Parler à Filou, l’intelligence de Mon Univers" title="Parler à Filou">🎙</button>
<aside class="drawer" aria-label="Filou — intelligence artificielle de Mon Univers" aria-hidden="true"><header class="head"><div class="head-copy"><strong>Filou · Intelligence centrale</strong><small>Votre intelligence centrale, partout dans votre univers</small></div><button class="voice speak-toggle" type="button" aria-label="Activer ou couper la réponse vocale" title="Réponse vocale activée">🔊</button><button class="close" type="button" aria-label="Fermer">×</button></header>
<div class="context"><label for="ai-context">Contexte de conversation</label><select id="ai-context"><option value="general" selected>Général — tout Mon Univers</option><option value="mon-nuage">Mon Nuage</option><option value="ma-gestion-web">Ma Gestion Web</option><option value="go-pro">GoPro</option><option value="guerisseur-de-lame">Guérisseur de l’Âme</option><option value="espace-creatif">Espace Créatif</option><option value="ma-musique">Ma Musique</option></select><div class="page-note"></div><label for="ai-recent">Conversations récentes</label><select id="ai-recent"><option value="">Nouvelle conversation</option></select></div>
<div class="messages" role="log" aria-live="polite"></div><div class="composer"><div class="login" hidden></div><div class="compose-row"><textarea rows="1" placeholder="Écrivez votre consigne…" aria-label="Votre consigne"></textarea><button class="voice mic" type="button" aria-label="Démarrer ou arrêter la conversation orale" title="Conversation orale">🎙</button><button class="send" type="button">Envoyer</button></div><button class="write-toggle" type="button">Écrire exceptionnellement</button><div class="hint">Conversation orale par défaut. L’écriture est une option de dépannage.</div><div class="voice-state" role="status" aria-live="polite"></div></div></aside>`;
const $=s=>root.querySelector(s),drawer=$(".drawer"),messages=$(".messages"),input=$("textarea"),send=$(".send"),select=$("#ai-context"),recent=$("#ai-recent"),login=$(".login"),compose=$(".compose-row"),hint=$(".hint"),voiceStatus=$(".voice-status"),writeToggle=$(".write-toggle");
$(".page-note").textContent="Page actuelle : "+page;if(appContext.slug!=="mon-univers")select.value=appContext.slug;
let client=null,token=null,uid=null,busy=false,history=[],conversationId=null,conversations=[],voiceEnabled=true,voiceMode=false,recognition=null;const voiceState=$(".voice-state"),micButton=$(".mic"),speakerButton=$(".speak-toggle");

function save(){}
function scroll(){messages.scrollTop=messages.scrollHeight}
function toolLabel(name){const labels={list_records:"Consulter les enregistrements",get_record:"Lire un enregistrement",create_record:"Créer un enregistrement",update_record:"Modifier un enregistrement",delete_record:"Supprimer un enregistrement",list_files:"Consulter les fichiers",upload_file:"Ajouter un fichier",download_file:"Télécharger un fichier",delete_file:"Supprimer un fichier",get_preference:"Lire un paramètre",set_preference:"Modifier un paramètre",list_preferences:"Consulter les paramètres",list_saved_accounts:"Consulter les comptes enregistrés",list_accessible_apps:"Consulter les applications autorisées",get_apps_overview:"Consulter la vue générale",list_ai_jobs:"Consulter les automatisations",create_ai_job:"Créer une automatisation",update_ai_job:"Modifier une automatisation",delete_ai_job:"Supprimer une automatisation",list_ai_job_runs:"Consulter l’historique des automatisations"};return labels[name]||"Action de Mon Univers"}
function add(role,content,used){
 const el=document.createElement("div");el.className="msg "+role;
 const raw=String(content??"");const chunks=raw.split(/(https:\/\/[^\s<>"']+)/g);
 for(const chunk of chunks){if(/^https:\/\//i.test(chunk)){let href=chunk;let tail="";const trim=href.match(/[),.!?;:]+$/);if(trim){tail=trim[0];href=href.slice(0,-tail.length)}const link=document.createElement("a");link.href=href;link.target="_blank";link.rel="noopener noreferrer";link.textContent=href;link.style.cssText="color:#8fe5ff;text-decoration:underline;overflow-wrap:anywhere";el.append(link,document.createTextNode(tail))}else el.append(document.createTextNode(chunk))}
 if(role==="assistant"&&used&&used.length){const meta=document.createElement("div");meta.className="tools";const title=document.createElement("strong");title.textContent="Outils utilisés";meta.append(title);used.forEach(x=>{const tag=document.createElement("span");tag.textContent=toolLabel(x);meta.append(tag)});el.append(meta)}
 messages.append(el);scroll()
}
function render(){messages.innerHTML="";history.forEach(x=>add(x.role,x.content,x.tools))}
function setVoiceStatus(text,active=false){voiceStatus.textContent=text;voiceStatus.classList.toggle("active",active);voiceStatus.title=text}
function frenchVoices(){return ("speechSynthesis" in window?window.speechSynthesis.getVoices():[]).filter(v=>/^fr([_-]|$)/i.test(v.lang||""))}
function masculineVoice(){const voices=frenchVoices();return voices.find(v=>/(henri|thomas|paul|nicolas|daniel|antoine|luc|mathieu|male|homme)/i.test(v.name))||voices.find(v=>/fr[-_]FR/i.test(v.lang))||voices[0]||null}
function speak(text){if(!("speechSynthesis" in window)){setVoiceStatus("Réponse vocale indisponible sur ce navigateur.");if(voiceMode)setTimeout(startListening,500);return}try{recognition?.stop()}catch{}assistantSpeaking=true;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang="fr-FR";utterance.pitch=0.82;utterance.rate=0.98;const voice=masculineVoice();if(voice)utterance.voice=voice;utterance.onstart=()=>setVoiceStatus("Je te réponds…",true);utterance.onend=()=>{assistantSpeaking=false;if(voiceMode&&recognition){setVoiceStatus("Je t’écoute…",true);setTimeout(startListening,450)}};utterance.onerror=()=>{assistantSpeaking=false;if(voiceMode)setTimeout(startListening,500)};window.speechSynthesis.speak(utterance)}

function error(text){const e=document.createElement("div");e.className="error";e.textContent=text;messages.append(e);scroll()}
function connected(ok){login.hidden=ok;compose.hidden=false;hint.hidden=false;send.disabled=false;micButton.disabled=!recognition}
function showWelcome(){
 login.hidden=false;login.replaceChildren();
 const greeting=document.createElement("div");
 greeting.textContent="Bonjour et bienvenue dans Mon Univers. Je suis votre assistant central. Je peux vous accompagner pour retrouver votre compte ou créer votre espace. Que souhaitez-vous faire ?";
 const actions=document.createElement("div");actions.className="welcome-actions";
 const signIn=document.createElement("button");signIn.type="button";signIn.className="welcome-action";signIn.textContent="Me connecter";signIn.addEventListener("click",()=>location.href="https://mon-univers.rodolphetorrestirado.com/?connexion=1");
 const signUp=document.createElement("button");signUp.type="button";signUp.className="welcome-action secondary";signUp.textContent="Créer mon compte";signUp.addEventListener("click",()=>location.href="https://mon-univers.rodolphetorrestirado.com/inscription.html");
 actions.append(signIn,signUp);login.append(greeting,actions);
 drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");
 voiceMode=!!recognition;
 const welcome="Bonjour, je suis FIFOU, ton assistant central. Souhaites-tu créer ton compte Mon Univers ou te connecter à ton compte ? Tu peux me répondre oralement, je t’écoute.";
 if("speechSynthesis" in window)speak(welcome);else if(voiceMode)startListening();
}
function context(){if(select.value==="general")return{label:page==="Général"?"Vue globale de tout Mon Univers":page+" — environnement central Mon Univers",slug:"mon-univers"};return choices.find(x=>x[1]===select.value)||{label:"Vue globale de tout Mon Univers",slug:"mon-univers"}}

async function refreshTrustStatus(){
 if(!token)return false;
 try{
  const response=await fetch(URL0+"/functions/v1/ai-trust",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"apikey":KEY},body:JSON.stringify({action:"status"})});
  const result=await response.json().catch(()=>({}));
  const unlocked=!!response.ok&&!!result.ok&&!!result.unlocked;
  if(unlocked)sessionStorage.setItem("mu_ai_trust_unlocked","1");else sessionStorage.removeItem("mu_ai_trust_unlocked");
  return unlocked;
 }catch(error){sessionStorage.removeItem("mu_ai_trust_unlocked");return false;}
}
async function request(payload){const r=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"apikey":KEY},body:JSON.stringify(payload)});const data=await r.json().catch(()=>({}));if(!r.ok||!data.ok)throw new Error(data.error||"Réponse indisponible ("+r.status+").");return data}
async function loadConversations(){if(!token)return;try{const data=await request({action:"history",app_slug:context().slug});conversations=Array.isArray(data.conversations)?data.conversations:[];const active=conversationId;recent.innerHTML="";const fresh=document.createElement("option");fresh.value="";fresh.textContent="Nouvelle conversation";recent.append(fresh);conversations.forEach(item=>{const opt=document.createElement("option");opt.value=item.id;opt.textContent=(item.title||"Conversation")+" · "+(item.message_count||0);recent.append(opt)});recent.value=active&&conversations.some(x=>x.id===active)?active:""}catch(e){/* L’historique central sera rechargé dès que la connexion sera rétablie. */}}
async function selectConversation(id){if(!id){conversationId=null;history=[];;save();render();return}if(busy)return;try{const data=await request({action:"history",app_slug:context().slug,conversation_id:id});conversationId=id;if(data.app_slug){select.value=choices.some(x=>x[1]===data.app_slug)?data.app_slug:"general"}history=(data.messages||[]).filter(x=>x.role==="user"||x.role==="assistant").map(x=>({role:x.role,content:x.content,tools:Array.isArray(x.tools_used)?x.tools_used:[]}));save();render()}catch(e){error("Chargement de la conversation impossible : "+e.message);recent.value=conversationId||""}}
async function submit(){const message=input.value.trim();if(!message||busy)return;if(!token){history.push({role:"user",content:message});add("user",message);input.value="";input.style.height="43px";if(/cr[ée]er|inscri|nouveau compte|ouvrir un compte/i.test(message)){add("assistant","Très bien. Je vous accompagne vers la création de votre compte central Mon Univers.");setTimeout(()=>{location.href="https://mon-univers.rodolphetorrestirado.com/inscription.html"},350)}else if(/connecte|connexion|connecter|ouvrir mon compte|mon compte|identifie|identification/i.test(message)){add("assistant","Bien sûr. Je vous ouvre la connexion sécurisée de Mon Univers.");setTimeout(()=>{location.href="https://mon-univers.rodolphetorrestirado.com/?connexion=1"},350)}else{add("assistant","Je peux vous aider à vous connecter ou à créer votre compte. Choisissez l’une des deux actions proposées juste au-dessus.")}return}if(!await refreshTrustStatus()){if(voiceMode){add("assistant","Pour protéger ton mot de passe, ne le prononce pas dans cette conversation. Ouvre le Coffre-fort puis utilise le bouton « Prononcer mon mot de passe » : la reconnaissance se fera directement dans le champ sécurisé.");setTimeout(()=>{location.href=vaultUrl},250);}else{add("user",message);add("assistant","Ton environnement est verrouillé. Ouvre le coffre-fort Mon Univers et saisis ton mot de passe commun, ou utilise le bouton vocal de déverrouillage. Le mot de passe ne doit pas être envoyé dans une conversation.");setTimeout(()=>{location.href=vaultUrl},350);}input.value="";return}
if(/(?:changer|modifier|renouveler|réinitialiser).{0,35}mot de passe|mot de passe.{0,25}(?:changer|modifier|renouveler)/i.test(message)){
 history.push({role:"user",content:message});add("user",message);
 const reply="Bien sûr. Je vais t’accompagner oralement. Tu vas d’abord déverrouiller ton coffre avec ton secret actuel ; ensuite FIFOU te demandera le nouveau secret et te fera le répéter. Il restera masqué et ne passera pas dans notre conversation.";
 history.push({role:"assistant",content:reply});add("assistant",reply);save();input.value="";input.style.height="43px";
 voiceMode=false;try{recognition?.stop()}catch{}
 speak(reply);
 setTimeout(()=>{location.href=vaultUrl.replace("#account-vault","?mode=change-password#account-vault")},6500);
 return;
}
const c=context();
const prompt="Contexte de l’application : "+c.label+".\nMessage de l’utilisateur :\n"+message;
history.push({role:"user",content:message});add("user",message);save();input.value="";input.style.height="43px";busy=true;send.disabled=true;
const wait=document.createElement("div");wait.className="typing";wait.textContent="L’assistant réfléchit…";messages.append(wait);scroll();
try{const payload={action:"chat",message:prompt,app_slug:c.slug};if(conversationId)payload.conversation_id=conversationId;const data=await request(payload);wait.remove();if(data.conversation_id)conversationId=data.conversation_id;const answer=typeof data.message==="string"?data.message:"Je n’ai pas reçu de réponse exploitable.",used=Array.isArray(data.tools_used)?data.tools_used:[];history.push({role:"assistant",content:answer,tools:used});add("assistant",answer,used);if(voiceEnabled)speak(answer);save();await loadConversations();recent.value=conversationId||""}
catch(e){wait.remove();const networkError=e instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(String(e&&e.message||""));error(networkError?"La connexion avec l’assistant a été interrompue. Vérifiez votre connexion puis réessayez.":(e.message||"Une erreur est survenue pendant l’envoi."));save()}finally{busy=false;send.disabled=false;input.focus();if(voiceMode)setTimeout(()=>{if(!assistantSpeaking&&(!("speechSynthesis" in window)||!window.speechSynthesis.speaking))startListening()},650)}}
$(".launcher").addEventListener("click",()=>{drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");if(token&&recognition&&sessionStorage.getItem("mu_ai_trust_unlocked")){voiceMode=true;setVoiceStatus("Je t’écoute…",true);startListening()}});
$(".close").addEventListener("click",()=>{drawer.classList.remove("open");drawer.setAttribute("aria-hidden","true")});send.addEventListener("click",submit);recent.addEventListener("change",()=>selectConversation(recent.value));select.addEventListener("change",async()=>{conversationId=null;history=[];;render();await loadConversations();if(conversations.length)await selectConversation(conversations[0].id);});
writeToggle.addEventListener("click",()=>{compose.classList.toggle("writing");writeToggle.textContent=compose.classList.contains("writing")?"Fermer le mode écrit":"Écrire exceptionnellement";if(compose.classList.contains("writing"))input.focus()});input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submit()}});input.addEventListener("input",()=>{input.style.height="43px";input.style.height=Math.min(input.scrollHeight,120)+"px"});
async function init(){try{const supa=await import("https://esm.sh/@supabase/supabase-js@2");client=supa.createClient(URL0,KEY,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});let session=null;for(let attempt=0;attempt<15;attempt++){const {data,error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;if(data.session){session=data.session;break;}await new Promise(resolve=>setTimeout(resolve,200));}if(!session){connected(false);showWelcome();setVoiceStatus("Bienvenue. Je peux vous guider vers votre compte Mon Univers.");if(hostname==="mon-univers.rodolphetorrestirado.com"&&(path==="/"||path==="/index.html")&&new URLSearchParams(location.search).get("ouvrir")==="1"){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");}return}uid=session.user.id;token=session.access_token;render();connected(true);if(!await refreshTrustStatus()){login.hidden=false;login.textContent="Ton compte est connecté, mais FIFOU est verrouillé. Déverrouille ton coffre-fort pour commencer notre échange oral. ";const a=document.createElement("a");a.href=vaultUrl;a.textContent="Déverrouiller FIFOU";login.append(a);setVoiceStatus("Prononce ton mot de passe dans le champ vocal sécurisé pour retrouver FIFOU.");}else{login.hidden=true;await loadConversations();if(conversations.length)await selectConversation(conversations[0].id);voiceMode=!!recognition;if(voiceMode){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");speak("Bonjour, je suis FIFOU. Je suis là et je t’écoute. Quels sont les besoins les plus importants pour toi aujourd’hui ? Prends ton temps ; je te laisserai terminer avant de répondre.");}else setVoiceStatus("La conversation vocale n’est pas prise en charge.");}client.auth.onAuthStateChange(async(event,session)=>{token=session&&session.access_token||null;if(event==="SIGNED_OUT"){sessionStorage.removeItem("mu_ai_unlocked_user");sessionStorage.removeItem("mu_ai_trust_unlocked");uid=null;history=[];conversationId=null;conversations=[];;voiceMode=false;try{recognition?.stop()}catch{}render();connected(false);recent.innerHTML='<option value="">Nouvelle conversation</option>';drawer.classList.remove("open");drawer.setAttribute("aria-hidden","true");setVoiceStatus("Connecte-toi à Mon Univers pour activer ma voix.")}else if(session&&session.user.id!==uid){uid=session.user.id;conversationId=null;history=[];;render();connected(true);if(await refreshTrustStatus()){await loadConversations();if(conversations.length)await selectConversation(conversations[0].id);voiceMode=!!recognition;if(voiceMode){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");speak("Bonjour, je suis FIFOU. Je t’écoute. Prends ton temps.");}}else setVoiceStatus("Déverrouille ton coffre-fort pour activer ma voix.")}})}catch(e){connected(false);error("Connexion à Mon Univers indisponible : "+(e.message||"erreur inconnue"))}}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let voiceTranscript="",recognitionStarted=false,greetingSpoken=false,assistantSpeaking=false,voiceTurnFinishing=false;
function finishVoiceTurn(force=false){
 const spoken=voiceTranscript.trim();
 voiceTranscript="";
 voiceTurnFinishing=false;
 if((!voiceMode&&!force)||busy)return;
 if(spoken){
  input.value=spoken;
  input.dispatchEvent(new Event("input"));
  voiceState.textContent="Merci, j’ai bien écouté. Je prends maintenant le temps de te répondre…";
  submit();
 }else if(voiceMode)setTimeout(startListening,450);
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
 recognition.onspeechend=()=>{voiceState.textContent="Je t’écoute toujours. Prends ton temps."};
 recognition.onresult=event=>{
  const finalParts=[],interimParts=[];
  for(let i=0;i<event.results.length;i++){
   const result=event.results[i],transcript=result[0]?.transcript||"";
   if(result.isFinal)finalParts.push(transcript);
   else interimParts.push(transcript);
  }
  voiceTranscript=finalParts.join(" ").replace(/\s+/g," ").trim();
  if(interimParts.length)voiceState.textContent="Je t’écoute encore…";
  if(/(?:fifou[ ,]*)?(?:j'ai terminé|c'est tout|à toi|tu peux répondre|je te laisse répondre)\.?$/i.test(voiceTranscript)){
   voiceTranscript=voiceTranscript.replace(/(?:fifou[ ,]*)?(?:j'ai terminé|c'est tout|à toi|tu peux répondre|je te laisse répondre)\.?$/i,"").trim();
   voiceTurnFinishing=true;
   try{recognition.stop()}catch{finishVoiceTurn(true)}
  }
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
  if(voiceTurnFinishing){finishVoiceTurn(true);return;}
  if(voiceMode&&!busy&&!assistantSpeaking&&!("speechSynthesis" in window&&window.speechSynthesis.speaking))setTimeout(startListening,350);
 };
 micButton.addEventListener("click",()=>{
  voiceMode=!voiceMode;
  micButton.classList.toggle("active",voiceMode);
  micButton.title=voiceMode?"Arrêter la conversation orale":"Démarrer la conversation orale";
  micButton.setAttribute("aria-label",micButton.title);
  if(voiceMode){
   voiceState.textContent="Je t’écoute sans te couper. Pour me laisser répondre, dis « FIFOU, à toi » ou appuie sur le micro.";
   setVoiceStatus("Je t’écoute sans te couper. Dis « FIFOU, à toi » lorsque tu as terminé.",true);
   startListening();
  }else{
   voiceState.textContent="Je termine ton message avant de te répondre.";
   setVoiceStatus("Je termine de t’écouter…");
   if(voiceTranscript.trim()){voiceTurnFinishing=true;try{recognition.stop()}catch{finishVoiceTurn(true)}}
   else{voiceTranscript="";try{recognition.stop()}catch{};voiceState.textContent="Mode oral en pause.";setVoiceStatus("Conversation vocale en pause.");}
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
voiceStatus.addEventListener("click",()=>{if(!token){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");return}if(!sessionStorage.getItem("mu_ai_trust_unlocked")){location.href=vaultUrl;return}if(recognition){voiceMode=true;setVoiceStatus("Je t’écoute…",true);startListening()}});
$( ".launcher" ).addEventListener("click",()=>{drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");if(token&&recognition&&sessionStorage.getItem("mu_ai_trust_unlocked")){voiceMode=true;setVoiceStatus("Je t’écoute…",true);startListening()}});render();connected(false);if("speechSynthesis" in window){window.speechSynthesis.addEventListener("voiceschanged",()=>{})}if(new URLSearchParams(location.search).get("ouvrir")==="1"){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false")}init();
})();