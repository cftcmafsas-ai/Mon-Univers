import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ImapFlow } from "npm:imapflow@1.0.164";
import { simpleParser } from "npm:mailparser@3.9.0";
import nodemailer from "npm:nodemailer@6.9.16";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ORIGINS = new Set([
  "https://mon-univers.rodolphetorrestirado.com",
  "https://www.mon-univers.rodolphetorrestirado.com",
  "https://mon-nuage.rodolphetorrestirado.com",
  "https://ma-gestion-web.rodolphetorrestirado.com",
  "https://ma-musique.rodolphetorrestirado.com",
  "https://espace-creatif.rodolphetorrestirado.com",
  "https://go-pro.rodolphetorrestirado.com",
  "https://guerisseur-de-lame.rodolphetorrestirado.com",
  "https://nave-messagerie.rodolphetorrestirado.com",
  "https://nave-navigateur.rodolphetorrestirado.com",
]);
const REDIRECT_URI = "https://mon-univers.rodolphetorrestirado.com/messagerie.html";
const GOOGLE_SCOPES = ["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/gmail.send"];
const MICROSOFT_SCOPES = ["openid","email","profile","offline_access","User.Read","Mail.Read","Mail.ReadWrite","Mail.Send"];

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
const b64url=(bytes:Uint8Array)=>bytesToBase64(bytes).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const randomBytes=(n:number)=>crypto.getRandomValues(new Uint8Array(n));
const sha256=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const hex=(bytes:Uint8Array)=>Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
function base64Bytes(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function cryptoKey(){const raw=(Deno.env.get("MAIL_ENCRYPTION_KEY")||Deno.env.get("SERVICE_CONNECTION_ENCRYPTION_KEY"))?.trim();let bytes:Uint8Array;if(raw){if(/^[0-9a-fA-F]{64}$/.test(raw)){bytes=Uint8Array.from(raw.match(/.{2}/g)!,x=>parseInt(x,16));}else{try{bytes=base64Bytes(raw);}catch{throw new Error("MAIL_ENCRYPTION_KEY_INVALID");}}}else{const root=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!root)throw new Error("MAIL_ENCRYPTION_KEY_MISSING");bytes=await sha256("mon-univers/mail-connections/v1:"+root);}if(bytes.length!==32)throw new Error("MAIL_ENCRYPTION_KEY_INVALID");const keyBytes=new Uint8Array(bytes.length);keyBytes.set(bytes);return crypto.subtle.importKey("raw",keyBytes.buffer as ArrayBuffer,{name:"AES-GCM"},false,["encrypt","decrypt"]);}
async function encrypt(value:any){const key=await cryptoKey(),iv=randomBytes(12),plain=new TextEncoder().encode(JSON.stringify(value));const cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,plain));const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);return "\\x"+hex(packed);}
async function decrypt(value:string){const raw=value.startsWith("\\x")?Uint8Array.from(value.slice(2).match(/.{2}/g)||[],x=>parseInt(x,16)):base64Bytes(value);const iv=raw.slice(0,12),cipher=raw.slice(12);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},await cryptoKey(),cipher);return JSON.parse(new TextDecoder().decode(plain));}
async function userFrom(req:Request){const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new Error("AUTH_REQUIRED");const auth=createClient(PROJECT_URL,ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});const {data,error}=await auth.auth.getUser(token);if(error||!data.user)throw new Error("AUTH_INVALID");return data.user;}
function decodeGmailBody(payload:any):string{if(!payload)return"";if(payload.body?.data){const raw=payload.body.data.replace(/-/g,"+").replace(/_/g,"/");try{return new TextDecoder().decode(base64Bytes(raw));}catch{}}for(const p of payload.parts||[]){const result=decodeGmailBody(p);if(result)return result;}return"";}
async function refreshToken(provider:string,creds:any){if(!creds.refresh_token)return creds;let url="",body:any={client_id:"",client_secret:"",grant_type:"refresh_token",refresh_token:creds.refresh_token};if(provider==="gmail"){body.client_id=Deno.env.get("MAIL_GOOGLE_CLIENT_ID")||Deno.env.get("SERVICE_GOOGLE_CLIENT_ID");body.client_secret=Deno.env.get("MAIL_GOOGLE_CLIENT_SECRET")||Deno.env.get("SERVICE_GOOGLE_CLIENT_SECRET");url="https://oauth2.googleapis.com/token";}else if(provider==="yahoo"){body.client_id=Deno.env.get("YAHOO_CLIENT_ID");body.client_secret=Deno.env.get("YAHOO_CLIENT_SECRET");url="https://api.login.yahoo.com/oauth2/get_token";}else{body.client_id=Deno.env.get("MAIL_MICROSOFT_CLIENT_ID")||Deno.env.get("SERVICE_MICROSOFT_CLIENT_ID")||Deno.env.get("MICROSOFT_CLIENT_ID");body.client_secret=Deno.env.get("MAIL_MICROSOFT_CLIENT_SECRET")||Deno.env.get("SERVICE_MICROSOFT_CLIENT_SECRET")||Deno.env.get("MICROSOFT_CLIENT_SECRET");body.scope=MICROSOFT_SCOPES.join(" ");url="https://login.microsoftonline.com/common/oauth2/v2.0/token";}if(!body.client_id||!body.client_secret)throw new Error("OAUTH_PROVIDER_NOT_CONFIGURED");const res=await fetch(url,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(Object.entries(body).filter(([,v])=>v!=null) as [string,string][])});const data=await res.json();if(!res.ok)throw new Error("TOKEN_REFRESH_FAILED");return {...creds,...data,refresh_token:data.refresh_token||creds.refresh_token,expires_at:Date.now()+Number(data.expires_in||3600)*1000};}
async function syncGmail(creds:any){
 const headers={Authorization:"Bearer "+creds.access_token};
 const lr=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/labels",{headers});if(!lr.ok)throw new Error("GMAIL_FOLDERS_FAILED");
 const ld=await lr.json(),labels=ld.labels||[],folders=labels.map((x:any)=>({provider_folder_id:x.id,folder_name:x.name,folder_type:x.type==="system"?"system":"user",total_count:Number(x.messagesTotal||0),unread_count:Number(x.messagesUnread||0)})),labelNames=new Map(labels.map((x:any)=>[x.id,x.name]));
 const params=new URLSearchParams({maxResults:"100",includeSpamTrash:"true"});if(creds.gmail_page_token)params.set("pageToken",creds.gmail_page_token);if(creds.gmail_full_scan_done)params.set("q","newer_than:2d");
 const list=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?"+params.toString(),{headers});if(!list.ok)throw new Error("GMAIL_LIST_FAILED");
 const rows=await list.json(),messages:any[]=[],attachments:any[]=[],ids=(rows.messages||[]).slice(0,100);
 for(let i=0;i<ids.length;i+=8){
  const batch=await Promise.all(ids.slice(i,i+8).map(async(item:any)=>{
   const res=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+item.id+"?format=full",{headers});if(!res.ok)return null;
   const m=await res.json(),hs=m.payload?.headers||[],get=(name:string)=>hs.find((h:any)=>h.name?.toLowerCase()===name.toLowerCase())?.value||"";
   const from=get("From"),match=from.match(/^(.*?)\s*<([^>]+)>$/),body=decodeGmailBody(m.payload),parts:any[]=[];
   const walk=(part:any)=>{if(!part)return;if(part.filename&&part.body)parts.push(part);for(const child of (part.parts||[]))walk(child);};walk(m.payload);
   const labelIds=m.labelIds||[],names=labelIds.map((id:string)=>labelNames.get(id)||id),isSent=labelIds.includes("SENT"),isInbox=labelIds.includes("INBOX"),primary=isSent?"SENT":(isInbox?"INBOX":(names[0]||"INBOX")),messageDate=m.internalDate?new Date(Number(m.internalDate)).toISOString():null;
   const msg={provider_message_id:m.id,provider_thread_id:m.threadId||null,folder_name:primary,folder_ids:labelIds,subject:get("Subject"),from_name:match?match[1].replace(/^"|"$/g,""):"",from_email:match?match[2]:from,to_addresses:get("To").split(",").filter(Boolean).map((email:string)=>({email:email.trim()})),cc_addresses:get("Cc").split(",").filter(Boolean).map((email:string)=>({email:email.trim()})),preview:m.snippet||"",body_text:body.slice(0,100000),received_at:messageDate,sent_at:isSent?messageDate:null,is_read:!labelIds.includes("UNREAD"),is_starred:labelIds.includes("STARRED"),has_attachments:parts.length>0,provider_labels:labelIds};
   const files:any[]=[];
   for(const part of parts){if(Number(part.body?.size||0)>50*1024*1024)continue;let encoded=part.body?.data||"";if(part.body?.attachmentId){const ar=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+m.id+"/attachments/"+part.body.attachmentId,{headers});if(!ar.ok)continue;encoded=(await ar.json()).data||"";}if(!encoded)continue;const standard=encoded.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(encoded.length/4)*4,"=");files.push({provider_message_id:m.id,file_name:String(part.filename||"piece-jointe").replace(/[\\/\0]/g,"_").slice(0,240),mime_type:part.mimeType||"application/octet-stream",size_bytes:Number(part.body?.size||0),content_id:part.headers?.find((h:any)=>h.name?.toLowerCase()==="content-id")?.value||null,is_inline:!!part.headers?.some((h:any)=>h.name?.toLowerCase()==="content-disposition"&&/inline/i.test(h.value||"")),content_bytes:standard});}
   return {msg,files};
  }));
  for(const item of batch){if(item){messages.push(item.msg);attachments.push(...item.files);}}
 }
 creds.gmail_page_token=rows.nextPageToken||null;if(!rows.nextPageToken)creds.gmail_full_scan_done=true;
 return {messages,attachments,folders,has_more:!!rows.nextPageToken};
}
async function syncMicrosoft(creds:any){
 const headers={Authorization:"Bearer "+creds.access_token},folders:any[]=[];
 const seen=new Set<string>();
 async function readFolderLevel(url:string,parentPath:string){
  let next=url;
  while(next){
   const response=await fetch(next,{headers});if(!response.ok)throw new Error("MICROSOFT_FOLDERS_FAILED");
   const page=await response.json();
   for(const f of page.value||[]){
    if(seen.has(f.id))continue;seen.add(f.id);
    const fullName=parentPath?parentPath+" / "+(f.displayName||"Dossier"):(f.displayName||"Dossier");
    folders.push({provider_folder_id:f.id,folder_name:fullName,folder_type:"provider",total_count:Number(f.totalItemCount||0),unread_count:Number(f.unreadItemCount||0)});
    if(Number(f.childFolderCount||0)>0)await readFolderLevel("https://graph.microsoft.com/v1.0/me/mailFolders/"+encodeURIComponent(f.id)+"/childFolders?$top=100&includeHiddenFolders=true&$select=id,displayName,parentFolderId,totalItemCount,unreadItemCount,childFolderCount",fullName);
   }
   next=page["@odata.nextLink"]||"";
  }
 }
 await readFolderLevel("https://graph.microsoft.com/v1.0/me/mailFolders?$top=100&includeHiddenFolders=true&$select=id,displayName,parentFolderId,totalItemCount,unreadItemCount,childFolderCount","");
 const folderNames=new Map(folders.map((x:any)=>[x.provider_folder_id,x.folder_name]));
 let messageUrl=creds.microsoft_page_url||"https://graph.microsoft.com/v1.0/me/messages?$top=100&$select=id,conversationId,subject,from,toRecipients,ccRecipients,bodyPreview,body,receivedDateTime,sentDateTime,isRead,flag,hasAttachments,parentFolderId";
 if(creds.microsoft_full_scan_done){const since=new Date(Date.now()-2*24*60*60*1000).toISOString();messageUrl="https://graph.microsoft.com/v1.0/me/messages?$top=100&$select=id,conversationId,subject,from,toRecipients,ccRecipients,bodyPreview,body,receivedDateTime,sentDateTime,isRead,flag,hasAttachments,parentFolderId&$filter="+encodeURIComponent("receivedDateTime ge "+since+" or sentDateTime ge "+since);}
 const res=await fetch(messageUrl,{headers});
 if(!res.ok)throw new Error("MICROSOFT_LIST_FAILED");
 const data=await res.json(),messages=[],attachments:any[]=[];
 for(const m of (data.value||[])){
  messages.push({provider_message_id:m.id,provider_thread_id:m.conversationId||null,folder_name:folderNames.get(m.parentFolderId)||"Autres",folder_ids:m.parentFolderId?[m.parentFolderId]:[],subject:m.subject||"",from_name:m.from?.emailAddress?.name||"",from_email:m.from?.emailAddress?.address||"",to_addresses:(m.toRecipients||[]).map((x:any)=>x.emailAddress),cc_addresses:(m.ccRecipients||[]).map((x:any)=>x.emailAddress),preview:m.bodyPreview||"",body_text:m.body?.content||"",received_at:m.receivedDateTime||null,sent_at:m.sentDateTime||null,is_read:!!m.isRead,is_starred:m.flag?.flagStatus==="flagged",has_attachments:!!m.hasAttachments,provider_labels:[]});
  if(!m.hasAttachments)continue;
  const ar=await fetch("https://graph.microsoft.com/v1.0/me/messages/"+encodeURIComponent(m.id)+"/attachments?$top=50",{headers});
  if(!ar.ok)continue;
  const ad=await ar.json();
  for(const a of (ad.value||[])){
   if(a["@odata.type"]!=="#microsoft.graph.fileAttachment"||!a.contentBytes||Number(a.size||0)>50*1024*1024)continue;
   attachments.push({provider_message_id:m.id,file_name:String(a.name||"piece-jointe").replace(/[\\/\\0]/g,"_").slice(0,240),mime_type:a.contentType||"application/octet-stream",size_bytes:Number(a.size||0),content_id:a.contentId||null,is_inline:!!a.isInline,content_bytes:a.contentBytes});
  }
 }
 creds.microsoft_page_url=data["@odata.nextLink"]||null;if(!data["@odata.nextLink"])creds.microsoft_full_scan_done=true;
 return {messages,attachments,folders,has_more:!!data["@odata.nextLink"]};
}

async function verifyYahooImap(email:string,password:string){const client=new ImapFlow({host:"imap.mail.yahoo.com",port:993,secure:true,auth:{user:email,pass:password},logger:false,connectionTimeout:15000,greetingTimeout:15000});let connected=false;try{await client.connect();connected=true;const lock=await client.getMailboxLock("INBOX");try{const s=await client.status("INBOX",{messages:true,unseen:true});return {messages:Number(s.messages||0),unseen:Number(s.unseen||0)};}finally{lock.release();}}catch(e){const m=String((e as Error)?.message||"");if(/AUTHENTICATIONFAILED|Invalid credentials|authentication/i.test(m))throw new Error("IMAP_AUTH_FAILED");throw new Error("IMAP_CONNECTION_FAILED");}finally{if(connected)await client.logout().catch(()=>{});}}
async function verifyYahooSmtp(email:string,password:string){const t=nodemailer.createTransport({host:"smtp.mail.yahoo.com",port:465,secure:true,auth:{user:email,pass:password},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:20000});try{await t.verify();return true;}catch(e){const m=String((e as Error)?.message||"");if(/auth|535|invalid credentials/i.test(m))throw new Error("SMTP_AUTH_FAILED");throw new Error("SMTP_CONNECTION_FAILED");}finally{t.close();}}
function bytesToBase64(value:Uint8Array){let binary="";for(let i=0;i<value.length;i+=0x8000)binary+=String.fromCharCode(...value.subarray(i,i+0x8000));return btoa(binary);}
async function syncYahooImap(email:string,creds:any){
 const auth=creds.access_token?{user:email,accessToken:String(creds.access_token)}:{user:email,pass:String(creds.password||"")};
 const c=new ImapFlow({host:"imap.mail.yahoo.com",port:993,secure:true,auth,logger:false,connectionTimeout:15000,greetingTimeout:15000});
 let connected=false;
 try{
  await c.connect();connected=true;
  const lock=await c.getMailboxLock("INBOX");
  try{
   const status=await c.status("INBOX",{messages:true,unseen:true,uidNext:true}),first=Math.max(1,Number(status.uidNext||1)-50);
   const items=await c.fetchAll(first+":*",{uid:true,envelope:true,flags:true,internalDate:true,source:true},{uid:true});
   const messages:any[]=[],attachments:any[]=[];
   for(const item of items){
    const parsed= item.source ? await simpleParser(item.source) : null,env=item.envelope||{},from=parsed?.from?.value?.[0]||env.from?.[0]||{},date=parsed?.date||(item.internalDate instanceof Date?item.internalDate:null);
    const providerId="yahoo-"+String(item.uid),subject=String(parsed?.subject||env.subject||"(sans objet)");
    const fileAttachments=(parsed?.attachments||[]).filter((a:any)=>!a.related&&Number(a.size||0)<=50*1024*1024);
    messages.push({provider_message_id:providerId,provider_thread_id:null,folder_name:"INBOX",folder_ids:["INBOX"],subject,from_name:String(from.name||""),from_email:String(from.address||email),to_addresses:(parsed?.to?.value||env.to||[]).map((a:any)=>({email:String(a.address||""),name:String(a.name||"")})).filter((a:any)=>a.email),cc_addresses:(parsed?.cc?.value||env.cc||[]).map((a:any)=>({email:String(a.address||""),name:String(a.name||"")})).filter((a:any)=>a.email),preview:String(parsed?.text||subject).replace(/\\s+/g," ").slice(0,320),body_text:String(parsed?.text||""),received_at:date instanceof Date?date.toISOString():null,is_read:!!item.flags?.has("\\Seen"),is_starred:!!item.flags?.has("\\Flagged"),has_attachments:fileAttachments.length>0,provider_labels:["INBOX"]});
    for(const a of fileAttachments){const bytes=new Uint8Array(a.content);attachments.push({provider_message_id:providerId,file_name:String(a.filename||"piece-jointe"),mime_type:String(a.contentType||"application/octet-stream"),size_bytes:Number(a.size||bytes.length),content_id:a.cid||null,is_inline:false,content_bytes:bytesToBase64(bytes)});}
   }
   return {messages,folders:[{provider_folder_id:"INBOX",folder_name:"INBOX",folder_type:"system",total_count:Number(status.messages||0),unread_count:Number(status.unseen||0)}],attachments,has_more:false};
  }finally{lock.release();}
 }finally{if(connected)await c.logout().catch(()=>{});}
}

async function archiveMailAttachments(admin:any,ownerId:string,connectionId:string,items:any[]){
 if(!items.length)return 0;
 const ids=[...new Set(items.map(x=>x.provider_message_id))];
 const {data:rows,error}=await admin.from("mail_messages").select("id,provider_message_id").eq("owner_id",ownerId).eq("connection_id",connectionId).in("provider_message_id",ids);
 if(error)throw error;
 const byProvider=new Map((rows||[]).map((x:any)=>[x.provider_message_id,x.id]));
 const messageIds=[...byProvider.values()];
 if(!messageIds.length)return 0;
 const {data:existing,error:existingError}=await admin.from("mail_attachments").select("message_id,file_name,size_bytes").eq("owner_id",ownerId).in("message_id",messageIds);
 if(existingError)throw existingError;
 const key=(messageId:string,name:string,size:number)=>messageId+"|"+name+"|"+size;
 const savedKeys=new Set((existing||[]).map((x:any)=>key(x.message_id,x.file_name,Number(x.size_bytes||0))));
 let saved=0;
 for(const a of items){
  const messageId=String(byProvider.get(String(a.provider_message_id))||"");if(!messageId)continue;
  const fileName=String(a.file_name||"piece-jointe").replace(/[\\/\0]/g,"_").slice(0,240),fileSize=Number(a.size_bytes||0),dedupeKey=key(messageId,fileName,fileSize);
  if(savedKeys.has(dedupeKey))continue;
  const path=ownerId+"/mail/"+connectionId+"/"+messageId+"/"+crypto.randomUUID()+"-"+fileName;
  const bytes=Uint8Array.from(atob(a.content_bytes),c=>c.charCodeAt(0));
  const upload=await admin.storage.from("mon-univers-private").upload(path,bytes,{contentType:a.mime_type,upsert:false});
  if(upload.error)throw upload.error;
  const ins=await admin.from("mail_attachments").insert({owner_id:ownerId,message_id:messageId,file_name:fileName,mime_type:a.mime_type,size_bytes:fileSize,storage_bucket:"mon-univers-private",storage_path:path,content_id:a.content_id,is_inline:a.is_inline});
  if(ins.error){await admin.storage.from("mon-univers-private").remove([path]);throw ins.error;}
  savedKeys.add(dedupeKey);saved++;
 }
 return saved;
}

async function indexMailCommunication(admin:any,ownerId:string,connection:any,message:any){
 const messageId=String(message.id||"");
 if(!messageId)return null;
 const fromEmail=String(message.from_email||"").trim().toLowerCase();
 const recipients=[...(Array.isArray(message.to_addresses)?message.to_addresses:[]),...(Array.isArray(message.cc_addresses)?message.cc_addresses:[])].map((item:any)=>String(item?.email||item?.address||item||"").trim().toLowerCase()).filter((value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
 const folderText=[message.folder_name,...(message.folder_ids||[]),...(message.provider_labels||[])].join(" ").toLowerCase();
 const accountEmail=String(connection.account_email||"").trim().toLowerCase();
 const sentFolder=/(^|[\s/_-])(sent|sentitems|sent items|sent messages|sent mail|envoyés?|éléments envoyés|courrier envoyé)([\s/_-]|$)/i.test(folderText);
 const outgoing=sentFolder||!!(fromEmail&&accountEmail&&fromEmail===accountEmail);
 const eventPayload={
  owner_id:ownerId,channel:"email",event_type:"email",direction:outgoing?"outgoing":"incoming",status:outgoing?"sent":"delivered",
  occurred_at:(outgoing?message.sent_at:message.received_at)||message.received_at||message.sent_at||new Date().toISOString(),
  subject:String(message.subject||"").slice(0,500),preview:String(message.preview||"").slice(0,2000),body_text:"",
  source_app:"mon-univers",source_provider:"mail-hub",source_ref:"mail-message:"+messageId,
  metadata:{mail_message_id:messageId,connection_id:connection.id,provider:connection.provider,account_email:connection.account_email,from_email:fromEmail,to_addresses:message.to_addresses||[],cc_addresses:message.cc_addresses||[],mailbox_type:connection.mailbox_type||"personal"}
 };
 const {data:event,error:eventError}=await admin.from("communication_events").upsert(eventPayload,{onConflict:"owner_id,source_app,source_provider,source_ref"}).select("id").single();
 if(eventError)throw eventError;
 const {data:contacts,error:contactsError}=await admin.from("central_contacts").select("id,email,normalized_email").eq("owner_id",ownerId).is("archived_at",null);
 if(contactsError)throw contactsError;
 const contactByEmail=new Map<string,string>();
 for(const contact of contacts||[]){const email=String(contact.normalized_email||contact.email||"").trim().toLowerCase();if(email)contactByEmail.set(email,contact.id);}
 const links:any[]=[];
 const senderContact=contactByEmail.get(fromEmail);if(senderContact)links.push({owner_id:ownerId,event_id:event.id,contact_id:senderContact,participant_role:"sender"});
 for(const email of recipients){const contactId=contactByEmail.get(email);if(contactId)links.push({owner_id:ownerId,event_id:event.id,contact_id:contactId,participant_role:"recipient"});}
 if(links.length){const {error:linkError}=await admin.from("communication_event_contacts").upsert(links,{onConflict:"event_id,contact_id,participant_role",ignoreDuplicates:true});if(linkError)throw linkError;}
 return event.id;
}

async function sendProviderMail(provider:string,creds:any,from:string,to:string,cc:string,subject:string,body:string,attachments:any[]=[]){
 const cleanName=(value:string)=>String(value||"piece-jointe").replace(/[\\/\r\n"\0]/g,"_").slice(0,180);
 if(provider==="gmail"){
  const boundary="nave_"+crypto.randomUUID().replace(/-/g,"");
  const encodedSubject="=?UTF-8?B?"+btoa(unescape(encodeURIComponent(subject)))+"?=";
  let mime="To: "+to+"\r\n"+(cc?"Cc: "+cc+"\r\n":"")+"From: "+from+"\r\nSubject: "+encodedSubject+"\r\nMIME-Version: 1.0\r\n";
  if(attachments.length){
   mime+="Content-Type: multipart/mixed; boundary=\""+boundary+"\"\r\n\r\n";
   mime+="--"+boundary+"\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n"+body+"\r\n";
   for(const file of attachments){
    const bytes=base64Bytes(String(file.contentBytes||""));
    const base64=bytesToBase64(bytes).replace(/.{1,76}/g,"$&\r\n");
    const type=String(file.mimeType||"application/octet-stream").replace(/[\r\n]/g,"");
    const name=cleanName(file.filename);
    mime+="--"+boundary+"\r\nContent-Type: "+type+"; name=\""+name+"\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\""+name+"\"; filename*=UTF-8''"+encodeURIComponent(String(file.filename||name))+"\r\n\r\n"+base64+"\r\n";
   }
   mime+="--"+boundary+"--";
  }else{mime+="Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n"+body;}
  const raw=b64url(new TextEncoder().encode(mime));
  const res=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",headers:{Authorization:"Bearer "+creds.access_token,"Content-Type":"application/json"},body:JSON.stringify({raw})});
  if(!res.ok)throw new Error("GMAIL_SEND_FAILED: "+(await res.text()).slice(0,500));
  return await res.json();
 }
 if(provider==="microsoft"){
  const fileAttachments=attachments.map(file=>({ "@odata.type":"#microsoft.graph.fileAttachment",name:cleanName(file.filename),contentType:file.mimeType||"application/octet-stream",contentBytes:file.contentBytes }));
  const message:any={subject,body:{contentType:"Text",content:body},toRecipients:[{emailAddress:{address:to}}]};if(cc)message.ccRecipients=cc.split(",").map(value=>value.trim()).filter(Boolean).map(address=>({emailAddress:{address}}));
  if(fileAttachments.length)message.attachments=fileAttachments;
  const res=await fetch("https://graph.microsoft.com/v1.0/me/sendMail",{method:"POST",headers:{Authorization:"Bearer "+creds.access_token,"Content-Type":"application/json"},body:JSON.stringify({message,saveToSentItems:true})});
  if(!res.ok)throw new Error("MICROSOFT_SEND_FAILED: "+(await res.text()).slice(0,500));
  return {sent:true};
 }
 throw new Error("PROVIDER_SEND_NOT_SUPPORTED");
}

Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"";
 if(req.method==="OPTIONS")return new Response("ok",{headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}});
 if(origin && origin!=="null" && !ORIGINS.has(origin))return json({error:"ORIGIN_DENIED"},403,origin);
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405,origin);
 try{
  const user=await userFrom(req),admin=createClient(PROJECT_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({})),action=String(body.action||"");
  if(action==="diagnostics"){
   const present=(name:string)=>!!Deno.env.get(name)?.trim();
   return json({providers:{google:{client_id:present("MAIL_GOOGLE_CLIENT_ID"),client_secret:present("MAIL_GOOGLE_CLIENT_SECRET")},microsoft:{client_id:present("MAIL_MICROSOFT_CLIENT_ID"),client_secret:present("MAIL_MICROSOFT_CLIENT_SECRET")}},encryption_key:present("MAIL_ENCRYPTION_KEY")},200,origin);
  }
  if(action==="discover"){const email=String(body.email||"").trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"INVALID_EMAIL"},400,origin);return json({provider:await detectProvider(email)},200,origin);}
  if(action==="accounts"){const {data,error}=await admin.from("mail_connections").select("id,provider,account_email,display_name,connection_status,last_successful_sync_at,last_error_code,mailbox_type,created_at").eq("owner_id",user.id).order("created_at");if(error)throw error;return json({accounts:data||[]},200,origin);}

  if(action==="imap-connect"){
 const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),mailboxType=body.mailbox_type==="professional"?"professional":"personal",provider=await detectProvider(email);
 if(provider.id!=="yahoo")return json({error:"IMAP_PROVIDER_NOT_SUPPORTED",provider:provider.id},409,origin);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!password||password.length>512)return json({error:"IMAP_INVALID_CREDENTIALS"},400,origin);
 let imapStatus:any;try{imapStatus=await verifyYahooImap(email,password);}catch(err){const e=String((err as Error)?.message||"IMAP_CONNECTION_FAILED");return json({error:e,details:e==="IMAP_AUTH_FAILED"?"Yahoo a refusé le mot de passe d’application.":"La connexion IMAP Yahoo a échoué."},e==="IMAP_AUTH_FAILED"?401:502,origin);}
 try{await verifyYahooSmtp(email,password);}catch(err){const e=String((err as Error)?.message||"SMTP_CONNECTION_FAILED");return json({error:e,details:e==="SMTP_AUTH_FAILED"?"Yahoo a refusé l’authentification SMTP.":"La connexion SMTP Yahoo n’a pas pu être vérifiée."},502,origin);}
 const encrypted=await encrypt({protocol:"imap+smtp",username:email,password,imap:{host:"imap.mail.yahoo.com",port:993,security:"SSL/TLS"},smtp:{host:"smtp.mail.yahoo.com",port:465,security:"SSL/TLS"}});
 const {data:existing,error:lookupError}=await admin.from("mail_connections").select("id").eq("owner_id",user.id).eq("provider","yahoo").eq("mailbox_type",mailboxType).eq("account_email",email).maybeSingle();if(lookupError)throw lookupError;
 const payload={owner_id:user.id,provider:"yahoo",account_email:email,display_name:email,connection_status:"pending",encrypted_credentials:encrypted,encryption_key_version:1,scopes:["imap_verified","smtp_verified"],access_token_expires_at:null,last_error_code:null,mailbox_type:mailboxType,updated_at:new Date().toISOString()};
 const saved=existing?await admin.from("mail_connections").update(payload).eq("id",existing.id).select("id").single():await admin.from("mail_connections").insert(payload).select("id").single();if(saved.error)throw saved.error;
 return json({authenticated:true,connection_status:"pending",account:{id:saved.data.id,email,provider:"yahoo",mailbox_type:mailboxType},imap_verified:true,smtp_verified:true,inbox_messages:imapStatus.messages},200,origin);
}
if(action==="oauth-start"){
   const email=String(body.email||"").trim().toLowerCase(),requestedProvider=String(body.provider||"").trim().toLowerCase(),provider=(requestedProvider==="gmail"||requestedProvider==="google")?{id:"gmail",...PROVIDERS.gmail}:requestedProvider==="microsoft"||requestedProvider==="outlook"||requestedProvider==="hotmail"?{id:"microsoft",...PROVIDERS.microsoft}:await detectProvider(email),mailboxType=body.mailbox_type==="professional"?"professional":"personal";
   if(provider.id!=="gmail"&&provider.id!=="microsoft")return json({error:"OAUTH_NOT_AVAILABLE_FOR_PROVIDER",provider:provider.id,details:"Ce fournisseur nécessite un connecteur IMAP sécurisé ou un mot de passe spécifique à l’application. Aucun secret ne sera demandé dans cette page."},409,origin);
   const clientId=provider.id==="gmail"?Deno.env.get("MAIL_GOOGLE_CLIENT_ID"):Deno.env.get("MAIL_MICROSOFT_CLIENT_ID"),clientSecret=provider.id==="gmail"?Deno.env.get("MAIL_GOOGLE_CLIENT_SECRET"):Deno.env.get("MAIL_MICROSOFT_CLIENT_SECRET");if(!clientId||!clientSecret)return json({error:"OAUTH_PROVIDER_NOT_CONFIGURED",provider:provider.id},503,origin);
   const state=b64url(randomBytes(32)),verifier=b64url(randomBytes(48)),challenge=b64url(await sha256(verifier)),expires=new Date(Date.now()+10*60*1000).toISOString();
   const {error}=await admin.from("mail_oauth_states").insert({state_hash:hex(await sha256(state)),owner_id:user.id,provider:provider.id,mailbox_type:mailboxType,code_verifier:verifier,redirect_uri:REDIRECT_URI,expires_at:expires});
   if(error)throw error;
   const google=provider.id==="gmail",base=google?"https://accounts.google.com/o/oauth2/v2/auth":"https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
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
   const tokens=await tokenRes.json();if(!tokenRes.ok||!tokens.access_token)return json({error:"OAUTH_TOKEN_EXCHANGE_FAILED"},400,origin);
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
   if(!["gmail","microsoft","yahoo"].includes(connection.provider))return json({error:"PROVIDER_SYNC_REQUIRES_IMAP_GATEWAY"},409,origin);
   let creds:any,syncResult:any;
   try{
    creds=await decrypt(connection.encrypted_credentials);
    if(!creds.access_token||Number(creds.expires_at||0)<Date.now()+60000)creds=await refreshToken(connection.provider,creds);
    if(connection.provider==="yahoo")syncResult=await syncYahooImap(connection.account_email,creds);else{if(!creds.access_token||Number(creds.expires_at||0)<Date.now()+60000)creds=await refreshToken(connection.provider,creds);syncResult=connection.provider==="gmail"?await syncGmail(creds):await syncMicrosoft(creds);}
   }catch(syncError){
    const code=String((syncError as Error)?.message||"MAIL_SYNC_FAILED").slice(0,100);
    await admin.from("mail_connections").update({connection_status:"reauthorization_required",last_error_code:code,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);
    throw syncError;
   }
   const messages=syncResult.messages;
   if(syncResult.folders?.length){const folderRows=syncResult.folders.map((f:any,index:number)=>({...f,owner_id:user.id,connection_id:id,mailbox_type:connection.mailbox_type,sort_order:index,updated_at:new Date().toISOString()}));const {error:folderError}=await admin.from("mail_folders").upsert(folderRows,{onConflict:"connection_id,provider_folder_id"});if(folderError)throw folderError;}
   if(creds!==null){const enc=await encrypt(creds);await admin.from("mail_connections").update({encrypted_credentials:enc,access_token_expires_at:creds.expires_at?new Date(Number(creds.expires_at)).toISOString():null,last_successful_sync_at:new Date().toISOString(),connection_status:"connected",last_error_code:null,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);}
   let communicationIndexWarnings=0;
   if(messages.length){
    const rows=messages.map((m:any)=>({...m,owner_id:user.id,connection_id:id}));
    const {data:savedRows,error:upsertError}=await admin.from("mail_messages").upsert(rows,{onConflict:"connection_id,provider_message_id"}).select("id,provider_message_id,folder_name,folder_ids,provider_labels,subject,preview,from_email,to_addresses,cc_addresses,received_at,sent_at");
    if(upsertError)throw upsertError;
    for(const message of savedRows||[]){try{await indexMailCommunication(admin,user.id,connection,message);}catch(indexError){communicationIndexWarnings++;console.error("MAIL_COMMUNICATION_INDEX_FAILED",message.id,indexError);}}
   }
   const attachmentsArchived=await archiveMailAttachments(admin,user.id,id,syncResult.attachments||[]);
   return json({synced:true,account_id:id,messages_received:messages.length,folders_received:(syncResult.folders||[]).length,attachments_archived:attachmentsArchived,communication_index_warnings:communicationIndexWarnings,has_more:!!syncResult.has_more},200,origin);
  }
  if(action==="send"){
   const id=String(body.connection_id||""),to=String(body.to||"").trim(),cc=String(body.cc||"").trim(),ccAddresses=cc.split(/[;,]/).map(value=>value.trim()).filter(Boolean),subject=String(body.subject||""),messageBody=String(body.body||""),files=Array.isArray(body.attachments)?body.attachments:[];
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||ccAddresses.length>20||ccAddresses.some(address=>!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))||!subject.trim()||!messageBody.trim())return json({error:"INVALID_MESSAGE"},400,origin);
   if(files.length>10)return json({error:"TOO_MANY_ATTACHMENTS"},400,origin);
   let totalBytes=0;
   for(const file of files){try{const bytes=base64Bytes(String(file.contentBytes||"")),size=bytes.length;if(!file.filename||size>20*1024*1024||Number(file.size)!==size)return json({error:"INVALID_ATTACHMENT"},400,origin);totalBytes+=size;}catch{return json({error:"INVALID_ATTACHMENT"},400,origin);}}
   if(totalBytes>25*1024*1024)return json({error:"ATTACHMENTS_TOO_LARGE"},413,origin);
   const {data:connection,error}=await admin.from("mail_connections").select("*").eq("id",id).eq("owner_id",user.id).maybeSingle();
   if(error||!connection)return json({error:"MAIL_ACCOUNT_NOT_FOUND"},404,origin);
   if(!["gmail","microsoft","yahoo"].includes(connection.provider))return json({error:"PROVIDER_SEND_REQUIRES_IMAP_GATEWAY"},409,origin);
   let creds=await decrypt(connection.encrypted_credentials);if(connection.provider==="yahoo"?(creds.access_token&&Number(creds.expires_at||0)<Date.now()+60000):(!creds.access_token||Number(creds.expires_at||0)<Date.now()+60000))creds=await refreshToken(connection.provider,creds);
   let providerResult:any={};
   if(connection.provider==="yahoo"){
    const t=nodemailer.createTransport({host:"smtp.mail.yahoo.com",port:465,secure:true,auth:creds.access_token?{type:"OAuth2",user:connection.account_email,accessToken:String(creds.access_token)}:{user:connection.account_email,pass:creds.password},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:20000});
    try{providerResult=await t.sendMail({from:connection.account_email,to,cc:ccAddresses.length?ccAddresses.join(", "):undefined,subject,text:messageBody,attachments:files.map((file:any)=>({filename:String(file.filename),content:base64Bytes(String(file.contentBytes)),contentType:file.mimeType||"application/octet-stream"}))});}finally{t.close();}
   }else providerResult=await sendProviderMail(connection.provider,creds,connection.account_email,to,ccAddresses.join(", "),subject,messageBody,files);
   const now=new Date().toISOString(),providerMessageId=String(providerResult?.id||providerResult?.messageId||("sent-"+crypto.randomUUID()));
   const sentRow={owner_id:user.id,connection_id:id,provider_message_id:providerMessageId,provider_thread_id:providerResult?.threadId||null,folder_name:"SENT",folder_ids:["SENT"],provider_labels:["SENT"],subject,from_name:connection.display_name||null,from_email:connection.account_email,to_addresses:[{email:to}],cc_addresses:ccAddresses.map(email=>({email})),preview:messageBody.slice(0,300),body_text:messageBody,received_at:now,sent_at:now,is_read:true,is_starred:false,has_attachments:files.length>0,updated_at:now};
   const {data:savedMessage,error:saveMessageError}=await admin.from("mail_messages").upsert(sentRow,{onConflict:"connection_id,provider_message_id"}).select("id").single();
   if(saveMessageError)throw new Error("MAIL_SENT_BUT_ARCHIVE_FAILED: "+saveMessageError.message);
   let archived=0,archiveWarning=null;
   if(files.length){try{archived=await archiveMailAttachments(admin,user.id,id,files.map((file:any)=>({provider_message_id:providerMessageId,file_name:file.filename,mime_type:file.mimeType||"application/octet-stream",size_bytes:Number(file.size||0),content_id:null,is_inline:false,content_bytes:file.contentBytes})));}catch(error){archiveWarning=String(error);}}
   const {error:credentialSaveError}=await admin.from("mail_connections").update({encrypted_credentials:await encrypt(creds),access_token_expires_at:creds.expires_at?new Date(Number(creds.expires_at)).toISOString():null,updated_at:now}).eq("id",id).eq("owner_id",user.id);
   if(credentialSaveError)throw credentialSaveError;
   let communicationEventId=null,communicationIndexWarning=null;
   try{communicationEventId=await indexMailCommunication(admin,user.id,connection,{...sentRow,id:savedMessage.id});}
   catch(indexError){communicationIndexWarning=String(indexError);console.error("MAIL_COMMUNICATION_INDEX_FAILED",savedMessage.id,indexError);}
   return json({sent:true,account_id:id,message_id:savedMessage.id,communication_event_id:communicationEventId,communication_index_warning:communicationIndexWarning,attachments_saved:archived,warning:archiveWarning},200,origin);
  }
  if(action==="preview-spam-cleanup"||action==="clean-spam"){
   const connectionId=String(body.connection_id||"");
   let connectionQuery=admin.from("mail_connections").select("id,provider,account_email,encrypted_credentials,connection_status").eq("owner_id",user.id).eq("connection_status","connected");
   if(connectionId)connectionQuery=connectionQuery.eq("id",connectionId);
   const {data:connections,error:connectionError}=await connectionQuery;
   if(connectionError)throw connectionError;
   const supported=(connections||[]).filter((x:any)=>["gmail","microsoft"].includes(x.provider));
   const candidates:any[]=[],preserved:any[]=[];
   for(const connection of supported){
    const {data:rows,error:rowsError}=await admin.from("mail_messages").select("id,provider_message_id,folder_name,folder_ids,provider_labels,subject,from_name,from_email,received_at").eq("owner_id",user.id).eq("connection_id",connection.id).order("received_at",{ascending:false}).limit(1000);
    if(rowsError)throw rowsError;
    for(const message of rows||[]){
     const folder=[message.folder_name,...(message.folder_ids||[]),...(message.provider_labels||[])].join(" ").toLowerCase();
     if(!/(spam|junk|bulk|indésirable|courrier indésirable)/i.test(folder))continue;
     const email=String(message.from_email||"").toLowerCase(),domain=email.split("@").pop()||"";
     const trustedDomains=["facebookmail.com","facebook.com","instagram.com","mail.instagram.com","tiktok.com","microsoft.com","accountprotection.microsoft.com","google.com","accounts.google.com","yahoo.com","apple.com","github.com","cloudflare.com","supabase.com","openai.com"];
     const subject=String(message.subject||"").toLowerCase();
     const accountNotice=/(confirm|verification|verify|activation|security code|one.time|password reset|welcome|inscription|confirmer|vérification|vérifier|code de sécurité|activation|réinitialisation|création de compte)/i.test(subject);
     const keep=trustedDomains.some(d=>domain===d||domain.endsWith("."+d))||accountNotice;
     const item={id:message.id,provider_message_id:message.provider_message_id,connection_id:connection.id,provider:connection.provider,account_email:connection.account_email,from_email:message.from_email,subject:message.subject,folder_name:message.folder_name,received_at:message.received_at,reason:keep?"Message potentiellement lié à une inscription, une vérification ou un service connu":"Courrier indésirable sans correspondance reconnue"};
     (keep?preserved:candidates).push(item);
    }
   }
   if(action==="preview-spam-cleanup")return json({preview:true,candidates:candidates.slice(0,200),candidate_count:candidates.length,preserved_count:preserved.length,unsupported_connections:(connections||[]).filter((x:any)=>!["gmail","microsoft"].includes(x.provider)).map((x:any)=>({provider:x.provider,email:x.account_email}))},200,origin);
   const results:any[]=[];
   const byConnection=new Map<string,any[]>();
   for(const item of candidates){if(!byConnection.has(item.connection_id))byConnection.set(item.connection_id,[]);byConnection.get(item.connection_id)!.push(item);}
   for(const [id,items] of byConnection){
    const connection=supported.find((x:any)=>x.id===id);if(!connection)continue;
    let creds=await decrypt(connection.encrypted_credentials);if(!creds.access_token||Number(creds.expires_at||0)<Date.now()+60000)creds=await refreshToken(connection.provider,creds);
    for(const item of items){
     let response:Response;
     if(connection.provider==="gmail")response=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+encodeURIComponent(item.provider_message_id)+"/trash",{method:"POST",headers:{Authorization:"Bearer "+creds.access_token}});
     else response=await fetch("https://graph.microsoft.com/v1.0/me/messages/"+encodeURIComponent(item.provider_message_id)+"/move",{method:"POST",headers:{Authorization:"Bearer "+creds.access_token,"Content-Type":"application/json"},body:JSON.stringify({destinationId:"deleteditems"})});
     if(!response.ok){results.push({id:item.id,deleted:false,error:"MOVE_TO_TRASH_FAILED"});continue;}
     await admin.from("mail_messages").update({folder_name:"Corbeille",folder_ids:["TRASH"],provider_labels:["TRASH"],updated_at:new Date().toISOString()}).eq("id",item.id).eq("owner_id",user.id);
     results.push({id:item.id,deleted:true});
    }
    await admin.from("mail_connections").update({encrypted_credentials:await encrypt(creds),access_token_expires_at:creds.expires_at?new Date(Number(creds.expires_at)).toISOString():null,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);
   }
   return json({cleaned:true,deleted_count:results.filter(x=>x.deleted).length,failed_count:results.filter(x=>!x.deleted).length,preserved_count:preserved.length,results:results.slice(0,200)},200,origin);
  }
  if(action==="list-attachments"){
   const messageId=String(body.message_id||"");
   const limit=Math.min(Math.max(Number(body.limit)||100,1),200);
   let query=admin.from("mail_attachments").select("id,message_id,file_name,mime_type,size_bytes,created_at").eq("owner_id",user.id).eq("is_inline",false).order("created_at",{ascending:false}).limit(limit);
   if(messageId)query=query.eq("message_id",messageId);
   const {data:attachments,error}=await query;if(error)throw error;
   const ids=[...new Set((attachments||[]).map((a:any)=>a.message_id))];
   const {data:messages,error:messageError}=ids.length?await admin.from("mail_messages").select("id,connection_id,subject,from_name,from_email,received_at").eq("owner_id",user.id).in("id",ids):{data:[],error:null};
   if(messageError)throw messageError;
   const byId=new Map((messages||[]).map((m:any)=>[m.id,m]));
   return json({attachments:(attachments||[]).map((a:any)=>({...a,message:byId.get(a.message_id)||null}))},200,origin);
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
   const limit=Math.min(Math.max(Number(body.limit)||100,1),100),{data,error}=await admin.from("mail_messages").select("id,connection_id,provider_message_id,provider_thread_id,folder_name,folder_ids,subject,from_name,from_email,to_addresses,cc_addresses,preview,body_text,received_at,sent_at,is_read,is_starred,has_attachments,provider_labels,created_at,mail_connections(account_email,provider,mailbox_type),mail_attachments(id,file_name,mime_type,size_bytes)").eq("owner_id",user.id).order("received_at",{ascending:false,nullsFirst:false}).limit(limit);
   if(error)throw error;return json({messages:data||[]},200,origin);
  }
  if(action==="folders"){
   const {data,error}=await admin.from("mail_folders").select("id,connection_id,provider_folder_id,folder_name,parent_id,sort_order,mailbox_type,folder_type,unread_count,total_count,mail_connections(account_email,provider)").eq("owner_id",user.id).order("sort_order");
   if(error)throw error;return json({folders:data||[]},200,origin);
  }
  return json({error:"UNKNOWN_ACTION"},400,origin);
 }catch(e){const message=String((e as Error)?.message||e);const status=message==="AUTH_REQUIRED"||message==="AUTH_INVALID"?401:500;const safeCodes=new Set(["IMAP_AUTH_FAILED","IMAP_SERVER_UNAVAILABLE","IMAP_INVALID_CREDENTIALS","IMAP_PROVIDER_NOT_SUPPORTED","MAIL_ENCRYPTION_KEY_MISSING","MAIL_ENCRYPTION_KEY_INVALID","TOKEN_REFRESH_FAILED","MICROSOFT_LIST_FAILED","GMAIL_LIST_FAILED","MICROSOFT_SEND_FAILED","GMAIL_SEND_FAILED","OAUTH_PROVIDER_NOT_CONFIGURED"]);return json({error:status===401?message:(safeCodes.has(message)?message:"MAIL_SERVICE_ERROR")},status,origin);}
});