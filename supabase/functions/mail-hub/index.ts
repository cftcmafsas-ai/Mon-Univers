import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ORIGINS = new Set([
  "https://mon-univers.rodolphetorrestirado.com",
  "https://www.mon-univers.rodolphetorrestirado.com",
  "https://mon-nuage.rodolphetirado.com",
  "https://mon-nuage.rodolphetorrestirado.com",
  "https://ma-gestion-web.rodolphetorrestirado.com",
]);
const GOOGLE_SCOPES = ["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/gmail.send"];
const MICROSOFT_SCOPES = ["openid","email","profile","offline_access","User.Read","Mail.ReadWrite","Mail.Send"];

const PROVIDERS: Record<string, any> = {
  gmail: { label:"Gmail / Google Workspace", domains:["gmail.com","googlemail.com"], imap:{host:"imap.gmail.com",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.gmail.com",port:465,security:"SSL/TLS"}, auth:"oauth2" },
  microsoft: { label:"Outlook / Hotmail / Live / Microsoft 365", domains:["outlook.com","outlook.fr","hotmail.com","hotmail.fr","live.com","live.fr","msn.com"], imap:{host:"outlook.office365.com",port:993,security:"SSL/TLS"}, smtp:{host:"smtp-mail.outlook.com",port:587,security:"STARTTLS"}, auth:"oauth2" },
  yahoo: { label:"Yahoo Mail", domains:["yahoo.com","yahoo.fr","ymail.com","rocketmail.com"], imap:{host:"imap.mail.yahoo.com",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.mail.yahoo.com",port:465,security:"SSL/TLS"}, auth:"app-password" },
  icloud: { label:"Apple iCloud Mail", domains:["icloud.com","me.com","mac.com"], imap:{host:"imap.mail.me.com",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.mail.me.com",port:587,security:"STARTTLS"}, auth:"app-password" },
  orange: { label:"Orange / Wanadoo", domains:["orange.fr","wanadoo.fr"], imap:{host:"imap.orange.fr",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.orange.fr",port:465,security:"SSL/TLS"}, auth:"password" },
  sfr: { label:"SFR / Neuf", domains:["sfr.fr","neuf.fr","cegetel.net","9online.fr"], imap:{host:"imap.sfr.fr",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.sfr.fr",port:465,security:"SSL/TLS"}, auth:"password" },
  free: { label:"Free", domains:["free.fr"], imap:{host:"imap.free.fr",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.free.fr",port:465,security:"SSL/TLS"}, auth:"password" },
  bouygues: { label:"Bouygues Telecom", domains:["bbox.fr"], imap:{host:"imap.bbox.fr",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.bbox.fr",port:465,security:"SSL/TLS"}, auth:"password" },
  laposte: { label:"La Poste", domains:["laposte.net"], imap:{host:"imap.laposte.net",port:993,security:"SSL/TLS"}, smtp:{host:"smtp.laposte.net",port:587,security:"STARTTLS"}, auth:"password" },
  gmx: { label:"GMX", domains:["gmx.com","gmx.fr","gmx.de","gmx.net"], imap:{host:"imap.gmx.com",port:993,security:"SSL/TLS"}, smtp:{host:"mail.gmx.com",port:465,security:"SSL/TLS"}, auth:"password" },
  proton: { label:"Proton Mail", domains:["proton.me","protonmail.com","protonmail.ch","pm.me"], auth:"bridge", note:"Proton Mail Bridge requis." },
};
const providerFor = (email: string) => {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  for (const [id,p] of Object.entries(PROVIDERS)) if (p.domains.some((d:string)=>domain===d||domain.endsWith("."+d))) return {id,...p};
  return {id:"imap",label:"Autre fournisseur / domaine professionnel",auth:"autodiscover",note:"Découverte DNS/autoconfig requise côté serveur."};
};
async function detectProvider(email:string){
 const known=providerFor(email);if(known.id!=="imap")return known;
 const domain=email.trim().toLowerCase().split("@")[1]||"";
 if(!domain)return known;
 try{
  const response=await fetch("https://cloudflare-dns.com/dns-query?name="+encodeURIComponent(domain)+"&type=MX",{headers:{accept:"application/dns-json"}});
  if(response.ok){
   const data=await response.json(),mx=(data.Answer||[]).map((x:any)=>String(x.data||"").toLowerCase());
   if(mx.some((x:string)=>x.includes("google.com")||x.includes("googlemail.com")))return {id:"gmail",label:"Google Workspace (domaine professionnel)",auth:"oauth2",domains:[domain],imap:{host:"imap.gmail.com",port:993,security:"SSL/TLS"},smtp:{host:"smtp.gmail.com",port:465,security:"SSL/TLS"}};
   if(mx.some((x:string)=>x.includes("outlook.com")||x.includes("protection.outlook.com")||x.includes("microsoft.com")))return {id:"microsoft",label:"Microsoft 365 (domaine professionnel)",auth:"oauth2",domains:[domain],imap:{host:"outlook.office365.com",port:993,security:"SSL/TLS"},smtp:{host:"smtp-mail.outlook.com",port:587,security:"STARTTLS"}};
  }
 }catch(_){}
 return known;
}
const json=(body:any,status=200,origin="")=>Response.json(body,{status,headers:{
  "Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type",
  "Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"
}});
const b64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const randomBytes=(n:number)=>crypto.getRandomValues(new Uint8Array(n));
const sha256=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const hex=(bytes:Uint8Array)=>Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
function base64Bytes(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function cryptoKey(){const raw=Deno.env.get("MAIL_ENCRYPTION_KEY");if(!raw)throw new Error("MAIL_ENCRYPTION_KEY_MISSING");const bytes=base64Bytes(raw);if(bytes.length!==32)throw new Error("MAIL_ENCRYPTION_KEY_INVALID");return crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["encrypt","decrypt"]);}
async function encrypt(value:any){const key=await cryptoKey(),iv=randomBytes(12),plain=new TextEncoder().encode(JSON.stringify(value));const cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,plain));const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);return "\\x"+hex(packed);}
async function decrypt(value:string){const raw=value.startsWith("\\x")?Uint8Array.from(value.slice(2).match(/.{2}/g)||[],x=>parseInt(x,16)):base64Bytes(value);const iv=raw.slice(0,12),cipher=raw.slice(12);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},await cryptoKey(),cipher);return JSON.parse(new TextDecoder().decode(plain));}
async function userFrom(req:Request){const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new Error("AUTH_REQUIRED");const auth=createClient(PROJECT_URL,ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});const {data,error}=await auth.auth.getUser(token);if(error||!data.user)throw new Error("AUTH_INVALID");return data.user;}
function decodeGmailBody(payload:any):string{if(!payload)return"";if(payload.body?.data){const raw=payload.body.data.replace(/-/g,"+").replace(/_/g,"/");try{return new TextDecoder().decode(base64Bytes(raw));}catch{}}for(const p of payload.parts||[]){const result=decodeGmailBody(p);if(result)return result;}return"";}
async function refreshToken(provider:string,creds:any){if(!creds.refresh_token)throw new Error("REFRESH_TOKEN_MISSING");let url="",body:any={client_id:"",client_secret:"",grant_type:"refresh_token",refresh_token:creds.refresh_token};if(provider==="gmail"){body.client_id=Deno.env.get("MAIL_GOOGLE_CLIENT_ID");body.client_secret=Deno.env.get("MAIL_GOOGLE_CLIENT_SECRET");url="https://oauth2.googleapis.com/token";}else{body.client_id=Deno.env.get("MAIL_MICROSOFT_CLIENT_ID");body.client_secret=Deno.env.get("MAIL_MICROSOFT_CLIENT_SECRET");body.scope=MICROSOFT_SCOPES.join(" ");url="https://login.microsoftonline.com/common/oauth2/v2.0/token";}if(!body.client_id||!body.client_secret)throw new Error("OAUTH_PROVIDER_NOT_CONFIGURED");const res=await fetch(url,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(Object.entries(body).filter(([,v])=>v!=null) as [string,string][])});const data=await res.json();if(!res.ok)throw new Error("TOKEN_REFRESH_FAILED");return {...creds,...data,refresh_token:data.refresh_token||creds.refresh_token,expires_at:Date.now()+Number(data.expires_in||3600)*1000};}
async function syncGmail(creds:any){
 const headers={Authorization:"Bearer "+creds.access_token};
 const list=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=40",{headers});
 if(!list.ok)throw new Error("GMAIL_LIST_FAILED_"+list.status);
 const rows=await list.json(),messages=[],attachments:any[]=[];
 for(const item of (rows.messages||[]).slice(0,40)){
  const res=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+item.id+"?format=full",{headers});
  if(!res.ok)continue;
  const m=await res.json(),hs=m.payload?.headers||[];
  const get=(name:string)=>hs.find((h:any)=>h.name?.toLowerCase()===name.toLowerCase())?.value||"";
  const from=get("From"),match=from.match(/^(.*?)\s*<([^>]+)>$/),body=decodeGmailBody(m.payload);
  const parts:any[]=[];
  const walk=(part:any)=>{if(!part)return;if(part.filename&&part.body)parts.push(part);for(const child of (part.parts||[]))walk(child);};
  walk(m.payload);
  messages.push({provider_message_id:m.id,provider_thread_id:m.threadId||null,folder_name:"INBOX",subject:get("Subject"),from_name:match?match[1].replace(/^"|"$/g,""):"",from_email:match?match[2]:from,to_addresses:get("To").split(",").filter(Boolean).map((email:string)=>({email:email.trim()})),cc_addresses:get("Cc").split(",").filter(Boolean).map((email:string)=>({email:email.trim()})),preview:m.snippet||"",body_text:body.slice(0,100000),received_at:m.internalDate?new Date(Number(m.internalDate)).toISOString():null,is_read:!(m.labelIds||[]).includes("UNREAD"),is_starred:(m.labelIds||[]).includes("STARRED"),has_attachments:parts.length>0,provider_labels:m.labelIds||[]});
  for(const part of parts){
   if(Number(part.body?.size||0)>50*1024*1024)continue;
   let encoded=part.body?.data||"";
   if(part.body?.attachmentId){const ar=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+m.id+"/attachments/"+part.body.attachmentId,{headers});if(!ar.ok)continue;encoded=(await ar.json()).data||"";}
   if(!encoded)continue;
   const standard=encoded.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(encoded.length/4)*4,"=");
   attachments.push({provider_message_id:m.id,file_name:String(part.filename||"piece-jointe").replace(/[\\\\/\\0]/g,"_").slice(0,240),mime_type:part.mimeType||"application/octet-stream",size_bytes:Number(part.body?.size||0),content_id:part.headers?.find((h:any)=>h.name?.toLowerCase()==="content-id")?.value||null,is_inline:!!part.headers?.some((h:any)=>h.name?.toLowerCase()==="content-disposition"&&/inline/i.test(h.value||"")),content_bytes:standard});
  }
 }
 return {messages,attachments};
}
async function syncMicrosoft(creds:any){
 const headers={Authorization:"Bearer "+creds.access_token};
 const res=await fetch("https://graph.microsoft.com/v1.0/me/messages?$top=40&$select=id,conversationId,subject,from,toRecipients,ccRecipients,bodyPreview,body,receivedDateTime,sentDateTime,isRead,flag,hasAttachments",{headers});
 if(!res.ok)throw new Error("MICROSOFT_LIST_FAILED_"+res.status);
 const data=await res.json(),messages=[],attachments:any[]=[];
 for(const m of (data.value||[])){
  messages.push({provider_message_id:m.id,provider_thread_id:m.conversationId||null,folder_name:"INBOX",subject:m.subject||"",from_name:m.from?.emailAddress?.name||"",from_email:m.from?.emailAddress?.address||"",to_addresses:(m.toRecipients||[]).map((x:any)=>x.emailAddress),cc_addresses:(m.ccRecipients||[]).map((x:any)=>x.emailAddress),preview:m.bodyPreview||"",body_text:m.body?.content||"",received_at:m.receivedDateTime||null,sent_at:m.sentDateTime||null,is_read:!!m.isRead,is_starred:m.flag?.flagStatus==="flagged",has_attachments:!!m.hasAttachments,provider_labels:[]});
  if(!m.hasAttachments)continue;
  const ar=await fetch("https://graph.microsoft.com/v1.0/me/messages/"+encodeURIComponent(m.id)+"/attachments?$top=50",{headers});
  if(!ar.ok)continue;
  const ad=await ar.json();
  for(const a of (ad.value||[])){
   if(a["@odata.type"]!=="#microsoft.graph.fileAttachment"||!a.contentBytes||Number(a.size||0)>50*1024*1024)continue;
   attachments.push({provider_message_id:m.id,file_name:String(a.name||"piece-jointe").replace(/[\\/\\0]/g,"_").slice(0,240),mime_type:a.contentType||"application/octet-stream",size_bytes:Number(a.size||0),content_id:a.contentId||null,is_inline:!!a.isInline,content_bytes:a.contentBytes});
  }
 }
 return {messages,attachments};
}
async function archiveMailAttachments(admin:any,ownerId:string,connectionId:string,items:any[]){
 if(!items.length)return 0;
 const ids=[...new Set(items.map(x=>x.provider_message_id))];
 const {data:rows,error}=await admin.from("mail_messages").select("id,provider_message_id").eq("owner_id",ownerId).eq("connection_id",connectionId).in("provider_message_id",ids);
 if(error)throw error;
 const byProvider=new Map((rows||[]).map((x:any)=>[x.provider_message_id,x.id]));
 let saved=0;
 for(const a of items){
  const messageId=byProvider.get(a.provider_message_id);if(!messageId)continue;
  const path=ownerId+"/"+connectionId+"/"+messageId+"/"+crypto.randomUUID()+"-"+a.file_name;
  const bytes=Uint8Array.from(atob(a.content_bytes),c=>c.charCodeAt(0));
  const upload=await admin.storage.from("mon-univers-mail-private").upload(path,bytes,{contentType:a.mime_type,upsert:false});
  if(upload.error)throw upload.error;
  const ins=await admin.from("mail_attachments").insert({owner_id:ownerId,message_id:messageId,file_name:a.file_name,mime_type:a.mime_type,size_bytes:a.size_bytes,storage_bucket:"mon-univers-mail-private",storage_path:path,content_id:a.content_id,is_inline:a.is_inline});
  if(ins.error){await admin.storage.from("mon-univers-mail-private").remove([path]);throw ins.error;}
  saved++;
 }
 return saved;
}


async function sendProviderMail(provider:string,creds:any,from:string,to:string,subject:string,body:string){
 if(provider==="gmail"){
  const mime="To: "+to+"\r\nFrom: "+from+"\r\nSubject: =?UTF-8?B?"+btoa(unescape(encodeURIComponent(subject)))+"?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n"+body;
  const raw=b64url(new TextEncoder().encode(mime));
  const res=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",headers:{Authorization:"Bearer "+creds.access_token,"Content-Type":"application/json"},body:JSON.stringify({raw})});
  if(!res.ok)throw new Error("GMAIL_SEND_FAILED_"+res.status);
  return await res.json();
 }
 const res=await fetch("https://graph.microsoft.com/v1.0/me/sendMail",{method:"POST",headers:{Authorization:"Bearer "+creds.access_token,"Content-Type":"application/json"},body:JSON.stringify({message:{subject,body:{contentType:"Text",content:body},toRecipients:[{emailAddress:{address:to}}]},saveToSentItems:true})});
 if(!res.ok)throw new Error("MICROSOFT_SEND_FAILED_"+res.status);
 return {sent:true};
}

Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"";
 if(req.method==="OPTIONS")return new Response("ok",{headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}});
 if(origin && origin!=="null" && !ORIGINS.has(origin))return json({error:"ORIGIN_DENIED"},403,origin);
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405,origin);
 try{
  const user=await userFrom(req),admin=createClient(PROJECT_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({})),action=String(body.action||"");
  if(action==="discover"){const email=String(body.email||"").trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"INVALID_EMAIL"},400,origin);return json({provider:await detectProvider(email)},200,origin);}
  if(action==="diagnostics"){return json({providers:{microsoft:{client_id:!!Deno.env.get("MAIL_MICROSOFT_CLIENT_ID"),client_secret:!!Deno.env.get("MAIL_MICROSOFT_CLIENT_SECRET")},google:{client_id:!!Deno.env.get("MAIL_GOOGLE_CLIENT_ID"),client_secret:!!Deno.env.get("MAIL_GOOGLE_CLIENT_SECRET")}},encryption_key:!!Deno.env.get("MAIL_ENCRYPTION_KEY"),redirect_uri:origin+"/messagerie.html"},200,origin);}
  if(action==="accounts"){const {data,error}=await admin.from("mail_connections").select("id,provider,account_email,display_name,connection_status,last_successful_sync_at,last_error_code,mailbox_type,created_at").eq("owner_id",user.id).order("created_at");if(error)throw error;return json({accounts:data||[]},200,origin);}
  if(action==="oauth-start"){
   const email=String(body.email||"").trim().toLowerCase(),provider=await detectProvider(email),mailboxType=body.mailbox_type==="professional"?"professional":"personal";
   if(provider.id!=="gmail"&&provider.id!=="microsoft")return json({error:"OAUTH_NOT_AVAILABLE_FOR_PROVIDER",provider:provider.id,details:"Ce fournisseur nécessite un connecteur IMAP sécurisé ou un mot de passe spécifique à l’application. Aucun secret ne sera demandé dans cette page."},409,origin);
   const google=provider.id==="gmail",clientId=google?Deno.env.get("MAIL_GOOGLE_CLIENT_ID"):Deno.env.get("MAIL_MICROSOFT_CLIENT_ID"),clientSecret=google?Deno.env.get("MAIL_GOOGLE_CLIENT_SECRET"):Deno.env.get("MAIL_MICROSOFT_CLIENT_SECRET");
   const encryptionRaw=Deno.env.get("MAIL_ENCRYPTION_KEY");
   if(!clientId||!clientSecret||!encryptionRaw){const missing=[...(!clientId?["CLIENT_ID"]:[]),...(!clientSecret?["CLIENT_SECRET"]:[]),...(!encryptionRaw?["MAIL_ENCRYPTION_KEY"]:[])];return json({error:!encryptionRaw?"MAIL_ENCRYPTION_KEY_MISSING":"OAUTH_PROVIDER_NOT_CONFIGURED",provider:provider.id,missing},503,origin);}
   try{if(base64Bytes(encryptionRaw).length!==32)return json({error:"MAIL_ENCRYPTION_KEY_INVALID"},503,origin);}catch{return json({error:"MAIL_ENCRYPTION_KEY_INVALID"},503,origin);}
   const redirectUri=origin+"/messagerie.html";
   const state=b64url(randomBytes(32)),verifier=b64url(randomBytes(48)),challenge=b64url(await sha256(verifier)),expires=new Date(Date.now()+10*60*1000).toISOString();
   const {error}=await admin.from("mail_oauth_states").insert({state_hash:hex(await sha256(state)),owner_id:user.id,provider:provider.id,mailbox_type:mailboxType,code_verifier:verifier,redirect_uri:redirectUri,expires_at:expires});
   if(error)throw error;
   const base=google?"https://accounts.google.com/o/oauth2/v2/auth":"https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
   const params=new URLSearchParams({client_id:clientId,response_type:"code",redirect_uri:REDIRECT_URI,response_mode:"query",scope:(google?GOOGLE_SCOPES:MICROSOFT_SCOPES).join(" "),state,code_challenge:challenge,code_challenge_method:"S256",prompt:"select_account",access_type:"offline"});
   return json({authorization_url:base+"?"+params.toString(),provider:provider.id},200,origin);
  }
  if(action==="oauth-complete"){
   const state=String(body.state||""),code=String(body.code||"");if(!state||!code)return json({error:"OAUTH_CALLBACK_INCOMPLETE"},400,origin);
   const stateHash=hex(await sha256(state)),{data:flow,error:flowError}=await admin.from("mail_oauth_states").select("*").eq("state_hash",stateHash).eq("owner_id",user.id).is("used_at",null).gt("expires_at",new Date().toISOString()).maybeSingle();
   if(flowError||!flow)return json({error:"OAUTH_STATE_INVALID_OR_EXPIRED"},400,origin);
   const google=flow.provider==="gmail",clientId=google?Deno.env.get("MAIL_GOOGLE_CLIENT_ID"):Deno.env.get("MAIL_MICROSOFT_CLIENT_ID"),clientSecret=google?Deno.env.get("MAIL_GOOGLE_CLIENT_SECRET"):Deno.env.get("MAIL_MICROSOFT_CLIENT_SECRET");
   if(!clientId||!clientSecret)return json({error:"OAUTH_PROVIDER_NOT_CONFIGURED"},503,origin);
   const tokenUrl=google?"https://oauth2.googleapis.com/token":"https://login.microsoftonline.com/common/oauth2/v2.0/token";
   const tokenRes=await fetch(tokenUrl,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,code,code_verifier:flow.code_verifier,grant_type:"authorization_code",redirect_uri:flow.redirect_uri})});
   const tokens=await tokenRes.json();if(!tokenRes.ok||!tokens.access_token)return json({error:"OAUTH_TOKEN_EXCHANGE_FAILED",provider_error:tokens.error||"unknown",provider_message:String(tokens.error_description||"Le fournisseur a refusé l’échange du code.").slice(0,240)},400,origin);
   let email=String(body.email||"").toLowerCase();
   if(google){const profile=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+tokens.access_token}});if(profile.ok){const p=await profile.json();email=p.email||email;}}
   else{const profile=await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName",{headers:{Authorization:"Bearer "+tokens.access_token}});if(profile.ok){const p=await profile.json();email=String(p.mail||p.userPrincipalName||email).toLowerCase();}}
   if(!email)return json({error:"PROVIDER_EMAIL_UNAVAILABLE"},400,origin);
   const encrypted=await encrypt({...tokens,expires_at:Date.now()+Number(tokens.expires_in||3600)*1000});
   const {data:existing}=await admin.from("mail_connections").select("id").eq("owner_id",user.id).eq("provider",flow.provider).eq("mailbox_type",flow.mailbox_type).eq("account_email",email).maybeSingle();
   const payload={owner_id:user.id,provider:flow.provider,account_email:email,display_name:email,connection_status:"connected",encrypted_credentials:encrypted,encryption_key_version:1,scopes:flow.provider==="gmail"?GOOGLE_SCOPES:MICROSOFT_SCOPES,access_token_expires_at:new Date(Date.now()+Number(tokens.expires_in||3600)*1000).toISOString(),last_error_code:null,mailbox_type:flow.mailbox_type,updated_at:new Date().toISOString()};
   const save=existing?await admin.from("mail_connections").update(payload).eq("id",existing.id).select("id").single():await admin.from("mail_connections").insert(payload).select("id").single();
   if(save.error)throw save.error;
   await admin.from("mail_oauth_states").update({used_at:new Date().toISOString()}).eq("state_hash",stateHash);
   return json({connected:true,account:{id:save.data.id,email,provider:flow.provider,mailbox_type:flow.mailbox_type}},200,origin);
  }
  if(action==="sync"){
   const id=String(body.connection_id||"");const {data:connection,error}=await admin.from("mail_connections").select("*").eq("id",id).eq("owner_id",user.id).maybeSingle();if(error||!connection)return json({error:"MAIL_ACCOUNT_NOT_FOUND"},404,origin);
   if(!["gmail","microsoft"].includes(connection.provider))return json({error:"PROVIDER_SYNC_REQUIRES_IMAP_GATEWAY"},409,origin);
   let creds:any,syncResult:any;
   try{
    creds=await decrypt(connection.encrypted_credentials);
    if(!creds.access_token||Number(creds.expires_at||0)<Date.now()+60000)creds=await refreshToken(connection.provider,creds);
    syncResult=connection.provider==="gmail"?await syncGmail(creds):await syncMicrosoft(creds);
   }catch(syncError){
    const code=String((syncError as Error)?.message||"MAIL_SYNC_FAILED").slice(0,100);
    await admin.from("mail_connections").update({connection_status:"reauthorization_required",last_error_code:code,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);
    throw syncError;
   }
   const messages=syncResult.messages;
   if(creds!==null){const enc=await encrypt(creds);await admin.from("mail_connections").update({encrypted_credentials:enc,access_token_expires_at:new Date(Number(creds.expires_at||Date.now()+3600000)).toISOString(),last_successful_sync_at:new Date().toISOString(),connection_status:"connected",last_error_code:null,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);}
   if(messages.length){const rows=messages.map((m:any)=>({...m,owner_id:user.id,connection_id:id}));const {error:upsertError}=await admin.from("mail_messages").upsert(rows,{onConflict:"connection_id,provider_message_id"});if(upsertError)throw upsertError;}
   const attachmentsArchived=await archiveMailAttachments(admin,user.id,id,syncResult.attachments||[]);
   return json({synced:true,account_id:id,messages_received:messages.length,attachments_archived:attachmentsArchived},200,origin);
  }
  if(action==="send"){
   const id=String(body.connection_id||""),to=String(body.to||"").trim(),subject=String(body.subject||""),messageBody=String(body.body||"");
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||!subject.trim()||!messageBody.trim())return json({error:"INVALID_MESSAGE"},400,origin);
   const {data:connection,error}=await admin.from("mail_connections").select("*").eq("id",id).eq("owner_id",user.id).maybeSingle();
   if(error||!connection)return json({error:"MAIL_ACCOUNT_NOT_FOUND"},404,origin);
   if(!["gmail","microsoft"].includes(connection.provider))return json({error:"PROVIDER_SEND_REQUIRES_IMAP_GATEWAY"},409,origin);
   let creds=await decrypt(connection.encrypted_credentials);if(!creds.access_token||Number(creds.expires_at||0)<Date.now()+60000)creds=await refreshToken(connection.provider,creds);
   await sendProviderMail(connection.provider,creds,connection.account_email,to,subject,messageBody);
   await admin.from("mail_connections").update({encrypted_credentials:await encrypt(creds),access_token_expires_at:new Date(Number(creds.expires_at||Date.now()+3600000)).toISOString(),updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);
   return json({sent:true,account_id:id},200,origin);
  }
  if(action==="attachment-link"){
   const attachmentId=String(body.attachment_id||"");
   const {data:attachment,error}=await admin.from("mail_attachments").select("id,storage_bucket,storage_path,file_name").eq("id",attachmentId).eq("owner_id",user.id).maybeSingle();
   if(error||!attachment)return json({error:"MAIL_ATTACHMENT_NOT_FOUND"},404,origin);
   if(!attachment.storage_bucket||!attachment.storage_path)return json({error:"MAIL_ATTACHMENT_NOT_STORED"},404,origin);
   const {data:signed,error:signedError}=await admin.storage.from(attachment.storage_bucket).createSignedUrl(attachment.storage_path,90,{download:attachment.file_name});
   if(signedError||!signed?.signedUrl)throw signedError||new Error("ATTACHMENT_LINK_FAILED");
   return json({url:signed.signedUrl},200,origin);
  }
  if(action==="messages"){
   const limit=Math.min(Math.max(Number(body.limit)||50,1),100),{data,error}=await admin.from("mail_messages").select("id,connection_id,provider_message_id,provider_thread_id,folder_name,subject,from_name,from_email,to_addresses,cc_addresses,preview,body_text,received_at,sent_at,is_read,is_starred,has_attachments,created_at,mail_attachments(id,file_name,mime_type,size_bytes)").eq("owner_id",user.id).order("received_at",{ascending:false,nullsFirst:false}).limit(limit);
   if(error)throw error;return json({messages:data||[]},200,origin);
  }
  return json({error:"UNKNOWN_ACTION"},400,origin);
 }catch(e){const message=String((e as Error)?.message||e),action="request";const status=message==="AUTH_REQUIRED"||message==="AUTH_INVALID"?401:500;const safe=message==="MAIL_ENCRYPTION_KEY_MISSING"||message==="MAIL_ENCRYPTION_KEY_INVALID"||message==="OAUTH_PROVIDER_NOT_CONFIGURED"||message==="TOKEN_REFRESH_FAILED"||message==="REFRESH_TOKEN_MISSING"||message==="MICROSOFT_LIST_FAILED"||message==="GMAIL_LIST_FAILED"||message==="MICROSOFT_SEND_FAILED"||message==="GMAIL_SEND_FAILED"||/^(MICROSOFT|GMAIL)_(LIST|SEND)_FAILED_\d{3}$/.test(message);console.error("mail-hub failure",message);return json({error:status===401?message:(safe?message:"MAIL_SERVICE_ERROR")},status,origin);}
});