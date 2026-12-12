import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BASE = "https://mon-univers.rodolphetorrestirado.com";
const CALLBACK = BASE + "/connexion-services.html";
const ORIGINS = new Set([BASE,"https://www.mon-univers.rodolphetorrestirado.com","https://mon-nuage.rodolphetorrestirado.com","https://ma-gestion-web.rodolphetorrestirado.com","https://ma-musique.rodolphetorrestirado.com","https://espace-creatif.rodolphetorrestirado.com","https://nave-messagerie.rodolphetorrestirado.com","https://nave-navigateur.rodolphetorrestirado.com","https://calendrier-egyptien.pages.dev"]);
type Provider = {label:string; clientId:()=>string; clientSecret:()=>string; authorize:string; token:string; scopes:string[]; clientParam:string; tokenAuth?:"body"|"basic"; profile:(token:string)=>Promise<{id:string;label:string}>};
const env=(key:string)=>Deno.env.get(key)?.trim()||"";
const providers:Record<string,Provider>={
 facebook:{label:"Facebook",clientId:()=>env("META_CLIENT_ID"),clientSecret:()=>env("META_CLIENT_SECRET"),authorize:"https://www.facebook.com/v27.0/dialog/oauth",token:"https://graph.facebook.com/v27.0/oauth/access_token",scopes:["public_profile","email","pages_show_list","pages_read_engagement","pages_manage_posts"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://graph.facebook.com/v27.0/me?fields=id,name&access_token="+encodeURIComponent(t));const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.name||"Facebook")};}},
 instagram:{label:"Instagram",clientId:()=>env("META_CLIENT_ID"),clientSecret:()=>env("META_CLIENT_SECRET"),authorize:"https://www.facebook.com/v27.0/dialog/oauth",token:"https://graph.facebook.com/v27.0/oauth/access_token",scopes:["instagram_basic","instagram_content_publish","pages_show_list","pages_read_engagement"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://graph.facebook.com/me?fields=id,name&access_token="+encodeURIComponent(t));const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.name||"Meta")};}},
 tiktok:{label:"TikTok",clientId:()=>env("TIKTOK_CLIENT_KEY"),clientSecret:()=>env("TIKTOK_CLIENT_SECRET"),authorize:"https://www.tiktok.com/v2/auth/authorize/",token:"https://open.tiktokapis.com/v2/oauth/token/",scopes:["user.info.basic","video.list","video.upload","video.publish"],clientParam:"client_key",tokenAuth:"body",profile:async t=>{const r=await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name",{headers:{Authorization:"Bearer "+t}});const d=await r.json();const u=d.data?.user;if(!r.ok||!u?.open_id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(u.open_id),label:String(u.display_name||"TikTok")};}},
 google:{label:"Google",clientId:()=>env("SERVICE_GOOGLE_CLIENT_ID")||env("MAIL_GOOGLE_CLIENT_ID"),clientSecret:()=>env("SERVICE_GOOGLE_CLIENT_SECRET")||env("MAIL_GOOGLE_CLIENT_SECRET"),authorize:"https://accounts.google.com/o/oauth2/v2/auth",token:"https://oauth2.googleapis.com/token",scopes:["openid","email","profile","https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/gmail.modify","https://www.googleapis.com/auth/gmail.send","https://www.googleapis.com/auth/calendar.events.readonly"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.name||d.email||"Google")};}},
 "google-drive":{label:"Google Drive",clientId:()=>env("SERVICE_GOOGLE_CLIENT_ID")||env("MAIL_GOOGLE_CLIENT_ID"),clientSecret:()=>env("SERVICE_GOOGLE_CLIENT_SECRET")||env("MAIL_GOOGLE_CLIENT_SECRET"),authorize:"https://accounts.google.com/o/oauth2/v2/auth",token:"https://oauth2.googleapis.com/token",scopes:["openid","email","profile","https://www.googleapis.com/auth/drive.readonly"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.name||d.email||"Google Drive")};}},
 youtube:{label:"YouTube",clientId:()=>env("SERVICE_GOOGLE_CLIENT_ID")||env("MAIL_GOOGLE_CLIENT_ID"),clientSecret:()=>env("SERVICE_GOOGLE_CLIENT_SECRET")||env("MAIL_GOOGLE_CLIENT_SECRET"),authorize:"https://accounts.google.com/o/oauth2/v2/auth",token:"https://oauth2.googleapis.com/token",scopes:["openid","email","profile","https://www.googleapis.com/auth/youtube.readonly"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.name||d.email||"YouTube")};}},
 microsoft:{label:"Microsoft",clientId:()=>env("SERVICE_MICROSOFT_CLIENT_ID")||env("MICROSOFT_CLIENT_ID")||env("MAIL_MICROSOFT_CLIENT_ID"),clientSecret:()=>env("SERVICE_MICROSOFT_CLIENT_SECRET")||env("MICROSOFT_CLIENT_SECRET")||env("MAIL_MICROSOFT_CLIENT_SECRET"),authorize:"https://login.microsoftonline.com/common/oauth2/v2.0/authorize",token:"https://login.microsoftonline.com/common/oauth2/v2.0/token",scopes:["openid","profile","email","offline_access","User.Read","Mail.Read","Mail.ReadWrite","Mail.Send","Calendars.Read"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://graph.microsoft.com/v1.0/me?$select=id,displayName,userPrincipalName",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.displayName||d.userPrincipalName||"Microsoft")};}},
  yahoo:{label:"Yahoo Mail",clientId:()=>env("YAHOO_CLIENT_ID"),clientSecret:()=>env("YAHOO_CLIENT_SECRET"),authorize:"https://api.login.yahoo.com/oauth2/request_auth",token:"https://api.login.yahoo.com/oauth2/get_token",scopes:["openid","email","profile","mail-r","mail-w"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://api.login.yahoo.com/openid/v1/userinfo",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok||!d.sub)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.sub),label:String(d.name||d.email||"Yahoo Mail")};}},
  whatsapp:{label:"WhatsApp Business",clientId:()=>env("META_CLIENT_ID"),clientSecret:()=>env("META_CLIENT_SECRET"),authorize:"https://www.facebook.com/v27.0/dialog/oauth",token:"https://graph.facebook.com/v27.0/oauth/access_token",scopes:["public_profile","business_management","whatsapp_business_management","whatsapp_business_messaging"],clientParam:"client_id",profile:async t=>{const r=await fetch("https://graph.facebook.com/v27.0/me?fields=id,name",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok||!d.id)throw new Error("PROVIDER_PROFILE_FAILED");return{id:String(d.id),label:String(d.name||"WhatsApp Business")};}},
};
const response=(body:unknown,status:number,origin:string)=>Response.json(body,{status,headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"}});
const bytes=(n:number)=>crypto.getRandomValues(new Uint8Array(n));
const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const hash=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const hex=(b:Uint8Array)=>Array.from(b).map(x=>x.toString(16).padStart(2,"0")).join("");
async function encryptionKey(){const raw=env("SERVICE_CONNECTION_ENCRYPTION_KEY")||env("MAIL_ENCRYPTION_KEY");let b:Uint8Array;if(raw){if(/^[0-9a-f]{64}$/i.test(raw))b=Uint8Array.from(raw.match(/.{2}/g)!,x=>parseInt(x,16));else{const s=raw.replace(/-/g,"+").replace(/_/g,"/");b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));}}else{const root=env("SUPABASE_SERVICE_ROLE_KEY");if(!root)throw new Error("SERVICE_CONNECTION_ENCRYPTION_KEY_MISSING");b=await hash("mon-univers/service-connections/v1:"+root);}if(b.length!==32)throw new Error("SERVICE_CONNECTION_ENCRYPTION_KEY_INVALID");const keyMaterial=new ArrayBuffer(b.length);new Uint8Array(keyMaterial).set(b);return crypto.subtle.importKey("raw",keyMaterial,{name:"AES-GCM"},false,["encrypt","decrypt"]);}
async function encrypt(value:unknown){const iv=bytes(12),plain=new TextEncoder().encode(JSON.stringify(value)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await encryptionKey(),plain));const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);return "\\x"+hex(packed);}
async function decryptCredentials(value: unknown): Promise<any> {
  const packedHex=String(value||"").replace(/^\\x/,"");
  if(!/^[0-9a-f]+$/i.test(packedHex)||packedHex.length<56||packedHex.length%2!==0)throw new Error("CREDENTIALS_INVALID");
  const packed=Uint8Array.from(packedHex.match(/.{2}/g)!,x=>parseInt(x,16));
  const iv=packed.slice(0,12),cipher=packed.slice(12);
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},await encryptionKey(),cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}
async function loadServiceCredentials(admin: any, connection: any): Promise<any> {
  const credentials=await decryptCredentials(connection.encrypted_credentials);
  const expiresAt=Number(credentials.expires_at||0);
  if(!expiresAt||expiresAt>Date.now()+120000)return credentials;
  const provider=String(connection.provider||"");
  let tokenData:any;
  if(provider==="google"||provider==="google-drive"||provider==="youtube"||provider==="microsoft"||provider==="yahoo"){
    const google=provider==="google"||provider==="google-drive"||provider==="youtube",yahoo=provider==="yahoo";
    const clientId=google?(env("SERVICE_GOOGLE_CLIENT_ID")||env("MAIL_GOOGLE_CLIENT_ID")):yahoo?env("YAHOO_CLIENT_ID"):(env("SERVICE_MICROSOFT_CLIENT_ID")||env("MICROSOFT_CLIENT_ID")||env("MAIL_MICROSOFT_CLIENT_ID"));
    const clientSecret=google?(env("SERVICE_GOOGLE_CLIENT_SECRET")||env("MAIL_GOOGLE_CLIENT_SECRET")):yahoo?env("YAHOO_CLIENT_SECRET"):(env("SERVICE_MICROSOFT_CLIENT_SECRET")||env("MICROSOFT_CLIENT_SECRET")||env("MAIL_MICROSOFT_CLIENT_SECRET"));
    if(!clientId||!clientSecret||!credentials.refresh_token)throw new Error("SERVICE_REAUTH_REQUIRED");
    const body=new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:"refresh_token",refresh_token:String(credentials.refresh_token),...(google||yahoo?{}:{scope:["openid","profile","email","offline_access","User.Read","Mail.Read","Mail.Send"].join(" ")})});
    const response=await fetch(google?"https://oauth2.googleapis.com/token":yahoo?"https://api.login.yahoo.com/oauth2/get_token":"https://login.microsoftonline.com/common/oauth2/v2.0/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body});
    tokenData=await response.json();if(!response.ok||!tokenData.access_token)throw new Error("SERVICE_TOKEN_REFRESH_FAILED");
  }else if(provider==="tiktok"){
    if(!credentials.refresh_token||!env("TIKTOK_CLIENT_KEY")||!env("TIKTOK_CLIENT_SECRET"))throw new Error("SERVICE_REAUTH_REQUIRED");
    const body=new URLSearchParams({client_key:env("TIKTOK_CLIENT_KEY"),client_secret:env("TIKTOK_CLIENT_SECRET"),grant_type:"refresh_token",refresh_token:String(credentials.refresh_token)});
    const response=await fetch("https://open.tiktokapis.com/v2/oauth/token/",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body});
    tokenData=await response.json();tokenData=tokenData.data||tokenData;if(!response.ok||!tokenData.access_token)throw new Error("SERVICE_TOKEN_REFRESH_FAILED");
  }else if(provider==="facebook"||provider==="instagram"||provider==="whatsapp"){
    if(!credentials.access_token||!env("META_CLIENT_ID")||!env("META_CLIENT_SECRET"))throw new Error("SERVICE_REAUTH_REQUIRED");
    const url="https://graph.facebook.com/v27.0/oauth/access_token?"+new URLSearchParams({grant_type:"fb_exchange_token",client_id:env("META_CLIENT_ID"),client_secret:env("META_CLIENT_SECRET"),fb_exchange_token:String(credentials.access_token)});
    const response=await fetch(url);tokenData=await response.json();if(!response.ok||!tokenData.access_token)throw new Error("SERVICE_TOKEN_REFRESH_FAILED");
    if(provider==="instagram"||provider==="facebook"){const fields=provider==="instagram"?"id,name,category,access_token,instagram_business_account{id,username}":"id,name,category,access_token";
    const pagesResponse=await fetch("https://graph.facebook.com/v27.0/me/accounts?fields="+encodeURIComponent(fields)+"&access_token="+encodeURIComponent(String(tokenData.access_token)));
    const pages=await pagesResponse.json();if(!pagesResponse.ok)throw new Error("SERVICE_PAGE_REFRESH_FAILED");
    credentials.provider_data={...(credentials.provider_data||{}),pages:(pages.data||[]).map((page:Record<string,unknown>)=>({id:String(page.id||""),name:String(page.name||""),category:String(page.category||""),access_token:String(page.access_token||""),instagram_business_account:page.instagram_business_account||null}))};}
  }else{
    throw new Error("SERVICE_REAUTH_REQUIRED");
  }
  const expiry=Date.now()+Number(tokenData.expires_in||3600)*1000;
  const updated={...credentials,access_token:String(tokenData.access_token),refresh_token:tokenData.refresh_token||credentials.refresh_token||null,token_type:tokenData.token_type||credentials.token_type||"Bearer",expires_at:expiry};
  const metadata=(provider==="facebook"||provider==="instagram")?{pages:(updated.provider_data?.pages||[]).map((page:Record<string,unknown>)=>({id:page.id,name:page.name,category:page.category,instagram_business_account:page.instagram_business_account?{id:String((page.instagram_business_account as Record<string,unknown>).id||""),username:String((page.instagram_business_account as Record<string,unknown>).username||"")}:null}))}:connection.provider_metadata;
  const {error}=await admin.from("service_connections").update({encrypted_credentials:await encrypt(updated),token_expires_at:new Date(expiry).toISOString(),provider_metadata:metadata,updated_at:new Date().toISOString()}).eq("id",connection.id).eq("owner_id",connection.owner_id);
  if(error)throw error;
  return updated;
}
async function completeOAuth(admin: any, body: Record<string, unknown>, origin: string, ownerId: string): Promise<Response> {
 const state=String(body.state||""),code=String(body.code||"");
 if(!state||!code)return response({error:"RETOUR_OAUTH_INCOMPLET"},400,origin);
 const stateHash=hex(await hash(state));
 const {data:flow,error}=await admin.from("service_connection_oauth_states").update({used_at:new Date().toISOString()}).eq("state_hash",stateHash).eq("owner_id",ownerId).is("used_at",null).gt("expires_at",new Date().toISOString()).select("*").maybeSingle();
 if(error||!flow)return response({error:"DEMANDE_OAUTH_EXPIREE"},400,origin);
 const p=providers[String(flow.provider)];
 if(!p||!p.clientId()||!p.clientSecret())return response({error:"FOURNISSEUR_NON_CONFIGURE"},503,origin);
 const params=new URLSearchParams({client_id:p.clientId(),client_secret:p.clientSecret(),code,grant_type:"authorization_code",redirect_uri:flow.redirect_uri});
 if(flow.provider==="tiktok"){params.set("client_key",p.clientId());params.set("code_verifier",flow.code_verifier);params.delete("client_id");}
 else if(flow.provider==="google"||flow.provider==="google-drive"||flow.provider==="youtube"||flow.provider==="microsoft")params.set("code_verifier",flow.code_verifier);
 const tokenRes=await fetch(p.token,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:params});
 const tokens=await tokenRes.json();
 if(!tokenRes.ok||!(tokens.access_token||tokens.data?.access_token))return response({error:"ECHANGE_JETON_ECHOUE"},400,origin);
 let access=String(tokens.access_token||tokens.data.access_token);
 let expirySeconds=Number(tokens.expires_in||tokens.data?.expires_in||3600);
 if(flow.provider==="facebook"||flow.provider==="instagram"||flow.provider==="whatsapp"){
  const longRes=await fetch("https://graph.facebook.com/v27.0/oauth/access_token?"+new URLSearchParams({grant_type:"fb_exchange_token",client_id:p.clientId(),client_secret:p.clientSecret(),fb_exchange_token:access}));
  const longTokens=await longRes.json();
  if(longRes.ok&&longTokens.access_token){access=String(longTokens.access_token);expirySeconds=Number(longTokens.expires_in||5184000);}
 }
 const profile=await p.profile(access);
 let email="";
 if(flow.provider==="google"||flow.provider==="google-drive"||flow.provider==="youtube"){const r=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+access}});const d=await r.json();email=String(d.email||"").toLowerCase();}
 if(flow.provider==="microsoft"){const r=await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName",{headers:{Authorization:"Bearer "+access}});const d=await r.json();email=String(d.mail||d.userPrincipalName||"").toLowerCase();}
  if(flow.provider==="yahoo"){const r=await fetch("https://api.login.yahoo.com/openid/v1/userinfo",{headers:{Authorization:"Bearer "+access}});const d=await r.json();email=String(d.email||"").toLowerCase();}
 let providerData:Record<string,unknown>={};
 if(flow.provider==="instagram"||flow.provider==="facebook"){const fields=flow.provider==="instagram"?"id,name,category,access_token,instagram_business_account{id,username}":"id,name,category,access_token";const r=await fetch("https://graph.facebook.com/v27.0/me/accounts?fields="+encodeURIComponent(fields)+"&access_token="+encodeURIComponent(access));const d=await r.json();if(!r.ok)throw new Error("INSTAGRAM_PAGES_LOOKUP_FAILED");providerData={pages:(d.data||[]).map((page:Record<string,unknown>)=>({id:String(page.id||""),name:String(page.name||""),category:String(page.category||""),access_token:String(page.access_token||""),instagram_business_account:page.instagram_business_account||null}))};}else if(flow.provider==="whatsapp"){const r=await fetch("https://graph.facebook.com/v27.0/me/businesses?fields="+encodeURIComponent("id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}"),{headers:{Authorization:"Bearer "+access}});const d=await r.json();if(!r.ok)throw new Error("WHATSAPP_BUSINESS_LOOKUP_FAILED");const businesses=(d.data||[]).map((b:Record<string,unknown>)=>({id:String(b.id||""),name:String(b.name||""),whatsapp_business_accounts:((b.owned_whatsapp_business_accounts as any)?.data||[]).map((w:Record<string,unknown>)=>({id:String(w.id||""),name:String(w.name||""),phone_numbers:((w.phone_numbers as any)?.data||[]).map((p:Record<string,unknown>)=>({id:String(p.id||""),display_phone_number:String(p.display_phone_number||""),verified_name:String(p.verified_name||"")}))}))}));const accounts=businesses.flatMap((b:any)=>b.whatsapp_business_accounts||[]);if(!accounts.length)throw new Error("WHATSAPP_BUSINESS_ACCOUNT_NOT_FOUND");providerData={businesses};}
 const expiresAt=new Date(Date.now()+expirySeconds*1000).toISOString();
 const scopes=Array.isArray(flow.scopes)?flow.scopes:p.scopes;
 const encrypted=await encrypt({access_token:access,refresh_token:tokens.refresh_token||tokens.data?.refresh_token||null,token_type:tokens.token_type||tokens.data?.token_type||"Bearer",expires_at:Date.now()+expirySeconds*1000,provider_data:providerData});
 const {data:existing,error:findError}=await admin.from("service_connections").select("id").eq("owner_id",flow.owner_id).eq("provider",flow.provider).eq("provider_account_id",profile.id).maybeSingle();
 if(findError)throw findError;
 const metadata=(flow.provider==="facebook"||flow.provider==="instagram")?{pages:((providerData.pages||[]) as Array<Record<string,unknown>>).map(page=>({id:page.id,name:page.name,category:page.category,instagram_business_account:page.instagram_business_account?{id:String((page.instagram_business_account as Record<string,unknown>).id||""),username:String((page.instagram_business_account as Record<string,unknown>).username||"")}:null}))}:flow.provider==="whatsapp"?{businesses:providerData.businesses}:{};
 const payload={owner_id:flow.owner_id,provider:flow.provider,provider_account_id:profile.id,account_label:profile.label,status:"connected",scopes,provider_metadata:metadata,encrypted_credentials:encrypted,token_expires_at:expiresAt,connected_at:new Date().toISOString(),revoked_at:null,updated_at:new Date().toISOString()};
 const saved=existing?await admin.from("service_connections").update(payload).eq("id",existing.id).select("id").single():await admin.from("service_connections").insert(payload).select("id").single();
 if(saved.error)throw saved.error;
 if((flow.provider==="google"||flow.provider==="microsoft"||flow.provider==="yahoo")&&email){
  const mailProvider=flow.provider==="google"?"gmail":flow.provider==="yahoo"?"yahoo":"microsoft";
  const mailKeyRaw=env("MAIL_ENCRYPTION_KEY")||env("SERVICE_CONNECTION_ENCRYPTION_KEY");
  let keyBytes:Uint8Array;if(mailKeyRaw){if(/^[0-9a-f]{64}$/i.test(mailKeyRaw))keyBytes=Uint8Array.from(mailKeyRaw.match(/.{2}/g)!,x=>parseInt(x,16));else{const s=mailKeyRaw.replace(/-/g,"+").replace(/_/g,"/");keyBytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));}}else{const root=env("SUPABASE_SERVICE_ROLE_KEY");if(!root)throw new Error("MAIL_ENCRYPTION_KEY_MISSING");keyBytes=await hash("mon-univers/mail-connections/v1:"+root);}
  if(keyBytes.length!==32)throw new Error("MAIL_ENCRYPTION_KEY_INVALID");
  const mailKeyMaterial=new ArrayBuffer(keyBytes.length);new Uint8Array(mailKeyMaterial).set(keyBytes);const key=await crypto.subtle.importKey("raw",mailKeyMaterial,{name:"AES-GCM"},false,["encrypt"]),iv=bytes(12);
  const mailCredentials={access_token:access,refresh_token:tokens.refresh_token||null,expires_at:Date.now()+expirySeconds*1000};
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(mailCredentials))));
  const packed=new Uint8Array(iv.length+cipher.length);packed.set(iv);packed.set(cipher,iv.length);
  const mailEncrypted="\\x"+hex(packed);
  const {data:mailExisting,error:mailFindError}=await admin.from("mail_connections").select("id").eq("owner_id",flow.owner_id).eq("provider",mailProvider).eq("mailbox_type","personal").eq("account_email",email).maybeSingle();
  if(mailFindError)throw mailFindError;
  const mailPayload={owner_id:flow.owner_id,provider:mailProvider,account_email:email,display_name:profile.label,connection_status:"connected",encrypted_credentials:mailEncrypted,encryption_key_version:1,scopes,access_token_expires_at:expiresAt,last_error_code:null,mailbox_type:"personal",updated_at:new Date().toISOString()};
  const mailSaved=mailExisting?await admin.from("mail_connections").update(mailPayload).eq("id",mailExisting.id):await admin.from("mail_connections").insert(mailPayload);
  if(mailSaved.error)throw mailSaved.error;
 }
 return response({ok:true,connected:true,connection_id:saved.data.id,provider:flow.provider,account_label:profile.label,app_slug:flow.app_slug,mail_account:email||null},200,origin);
}
async function getUser(req:Request){const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new Error("AUTH_REQUIRED");const c=createClient(URL,ANON,{auth:{persistSession:false,autoRefreshToken:false}});const {data,error}=await c.auth.getUser(token);if(error||!data.user)throw new Error("AUTH_INVALID");return data.user;}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||BASE;
 if(req.method==="OPTIONS")return response({ok:true},200,origin);
 if(!ORIGINS.has(origin))return response({error:"ORIGIN_DENIED"},403,origin);
 if(req.method!=="POST")return response({error:"METHOD_NOT_ALLOWED"},405,origin);
 try{
  const admin=createClient(URL,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}}),body=await req.json().catch(()=>({})),action=String(body.action||"");
  const user=await getUser(req);
  if(action==="complete")return await completeOAuth(admin,body,origin,user.id);
  if(action==="diagnostics"){
   return response({providers:Object.fromEntries(Object.entries(providers).map(([id,p])=>[id,{configured:!!p.clientId()&&!!p.clientSecret(),label:p.label,scopes:p.scopes}])),encryption_key:!!(env("SERVICE_CONNECTION_ENCRYPTION_KEY")||env("MAIL_ENCRYPTION_KEY")||env("SUPABASE_SERVICE_ROLE_KEY"))},200,origin);
  }
  if(action==="list"){
   const {data,error}=await admin.from("service_connections").select("id,provider,provider_account_id,account_label,status,scopes,provider_metadata,token_expires_at,connected_at,created_at").eq("owner_id",user.id).order("created_at");
   if(error)throw error;return response({connections:data||[]},200,origin);
  }
  if(action==="check-meta"){
    const {data:connections,error}=await admin.from("service_connections").select("id,owner_id,provider,account_label,status,scopes,encrypted_credentials,token_expires_at,provider_metadata").eq("owner_id",user.id).in("provider",["facebook","instagram","whatsapp"]).eq("status","connected").is("revoked_at",null);
    if(error)throw error;
    const checks=[];
    for(const connection of connections||[]){
     try{
      const credentials=await loadServiceCredentials(admin,connection);
      const profile=await providers[connection.provider].profile(String(credentials.access_token||""));
      let assets=0,verified=false;
      if(connection.provider==="facebook"||connection.provider==="instagram"){
       const fields=connection.provider==="instagram"?"id,name,instagram_business_account{id,username}":"id,name";
       const api=await fetch("https://graph.facebook.com/v27.0/me/accounts?fields="+encodeURIComponent(fields)+"&access_token="+encodeURIComponent(String(credentials.access_token||"")));
       const result=await api.json().catch(()=>({}));
       if(!api.ok)throw new Error(api.status===401?"META_TOKEN_REJECTED":api.status===403?"META_PERMISSION_DENIED":"META_PAGES_READ_FAILED");
       assets=Array.isArray(result.data)?result.data.length:0;verified=true;
      }else{
       const api=await fetch("https://graph.facebook.com/v27.0/me/businesses?fields="+encodeURIComponent("id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id}}"),{headers:{Authorization:"Bearer "+String(credentials.access_token||"")}});
       const result=await api.json().catch(()=>({}));
       if(!api.ok)throw new Error(api.status===401?"META_TOKEN_REJECTED":api.status===403?"META_PERMISSION_DENIED":"WHATSAPP_BUSINESS_READ_FAILED");
       assets=(result.data||[]).reduce((sum:number,business:Record<string,unknown>)=>sum+(((business.owned_whatsapp_business_accounts as any)?.data||[]).length),0);
       if(assets===0)throw new Error("WHATSAPP_BUSINESS_ACCOUNT_NOT_FOUND");
       verified=true;
      }
      checks.push({connection_id:connection.id,provider:connection.provider,account_label:connection.account_label||profile.label,health:"operational",profile_verified:true,assets_count:assets,assets_verified:verified,token_expires_at:new Date(Number(credentials.expires_at||0)).toISOString()});
     }catch(error){
      const code=String((error as Error)?.message||"").slice(0,90);
      checks.push({connection_id:connection.id,provider:connection.provider,account_label:connection.account_label,health:code==="SERVICE_REAUTH_REQUIRED"?"reauthorization_required":code==="SERVICE_TOKEN_REFRESH_FAILED"||code==="META_TOKEN_REJECTED"?"refresh_failed":code==="META_PERMISSION_DENIED"?"permission_denied":code==="WHATSAPP_BUSINESS_ACCOUNT_NOT_FOUND"?"business_account_missing":"check_failed",error_code:code});
     }
    }
    return response({ok:true,checks,checked_at:new Date().toISOString()},200,origin);
   }
   if(action==="check-google"){
   const {data:connections,error}=await admin.from("service_connections").select("id,owner_id,provider,account_label,status,scopes,encrypted_credentials,token_expires_at").eq("owner_id",user.id).in("provider",["google","google-drive"]).eq("status","connected").is("revoked_at",null);
   if(error)throw error;
   const checks=[];
   for(const connection of connections||[]){
    try{
     const credentials=await loadServiceCredentials(admin,connection);
     const profile=await providers[connection.provider].profile(String(credentials.access_token||""));
     let driveFiles: number|null=null;
     if(connection.provider==="google-drive"){
      const url="https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id,name,mimeType)";
      const api=await fetch(url,{headers:{Authorization:"Bearer "+String(credentials.access_token||"")}});
      const result=await api.json().catch(()=>({}));
      if(!api.ok)throw new Error(api.status===401?"GOOGLE_TOKEN_REJECTED":api.status===403?"GOOGLE_DRIVE_PERMISSION_DENIED":"GOOGLE_DRIVE_READ_FAILED");
      driveFiles=Array.isArray(result.files)?result.files.length:0;
     }
     checks.push({connection_id:connection.id,provider:connection.provider,account_label:connection.account_label,health:"operational",profile_verified:true,drive_read_verified:connection.provider==="google-drive",sample_files:driveFiles,token_expires_at:new Date(Number(credentials.expires_at||0)).toISOString()});
    }catch(error){
     const code=String((error as Error)?.message||"").slice(0,90);
     checks.push({connection_id:connection.id,provider:connection.provider,account_label:connection.account_label,health:code==="SERVICE_REAUTH_REQUIRED"?"reauthorization_required":code==="SERVICE_TOKEN_REFRESH_FAILED"||code==="GOOGLE_TOKEN_REJECTED"?"refresh_failed":code==="GOOGLE_DRIVE_PERMISSION_DENIED"?"permission_denied":"check_failed",error_code:code});
    }
   }
   return response({ok:true,checks,checked_at:new Date().toISOString()},200,origin);
  }
  if(action==="start"){
   const providerId=String(body.provider||"").toLowerCase(),appSlug=String(body.app_slug||"mon-univers"),p=providers[providerId];
   if(!p)return response({error:"FOURNISSEUR_NON_PRIS_EN_CHARGE",provider:providerId},400,origin);
   const {data:appAccess,error:appAccessError}=await admin.from("app_access").select("access_level,managed_apps!inner(slug)").eq("user_id",user.id).eq("managed_apps.slug",appSlug).maybeSingle();
   if(appAccessError)throw appAccessError;
   if(!appAccess||!["admin","user"].includes(String(appAccess.access_level))||(appSlug==="mon-univers"&&appAccess.access_level!=="admin"))return response({error:"APPLICATION_NON_AUTORISEE"},403,origin);
   const {data:existingConnections,error:existingError}=await admin.from("service_connections").select("id,owner_id,provider,provider_account_id,account_label,status,scopes,encrypted_credentials,token_expires_at,provider_metadata").eq("owner_id",user.id).eq("provider",providerId).eq("status","connected").is("revoked_at",null).order("updated_at",{ascending:false}).limit(5);
   if(existingError)throw existingError;
   for(const existing of existingConnections||[]){
    try{
     const credentials=await loadServiceCredentials(admin,existing);
     const grantedScopes=Array.isArray(existing.scopes)?existing.scopes:[];
     const missingScopes=p.scopes.filter(scope=>!grantedScopes.includes(scope));
     if(!missingScopes.length){
      const profile=await p.profile(String(credentials.access_token||""));
      return response({ok:true,already_connected:true,connected:true,connection_id:existing.id,provider:providerId,label:p.label,account_label:existing.account_label||profile.label,authorization_not_required:true},200,origin);
     }
    }catch(error){console.warn("Connexion existante à renouveler",providerId,String((error as Error)?.message||"").slice(0,80));}
   }
   if(!p.clientId()||!p.clientSecret())return response({error:"FOURNISSEUR_NON_CONFIGURE",provider:providerId,label:p.label},503,origin);
   const state=b64(bytes(32)),verifier=b64(bytes(48)),challenge=b64(await hash(verifier)),expires=new Date(Date.now()+10*60*1000).toISOString();
   const {error}=await admin.from("service_connection_oauth_states").insert({state_hash:hex(await hash(state)),owner_id:user.id,provider:providerId,app_slug:appSlug,redirect_uri:CALLBACK,code_verifier:verifier,scopes:p.scopes,expires_at:expires});
   if(error)throw error;
   const params=new URLSearchParams({[p.clientParam]:p.clientId(),response_type:"code",redirect_uri:CALLBACK,scope:providerId==="tiktok"?p.scopes.join(","):p.scopes.join(" "),state});
   if(providerId==="google"||providerId==="google-drive"||providerId==="youtube"||providerId==="microsoft"){params.set("code_challenge",challenge);params.set("code_challenge_method","S256");}
   if(providerId==="google"||providerId==="google-drive"||providerId==="youtube"){params.set("access_type","offline");params.set("prompt","consent");}
   if(providerId==="facebook"||providerId==="instagram"||providerId==="whatsapp"){params.set("auth_type","rerequest");params.set("display","popup");}
   if(providerId==="tiktok"){params.set("client_key",p.clientId());params.set("code_challenge",challenge);params.set("code_challenge_method","S256");}
   return response({ok:true,provider:providerId,label:p.label,authorization_url:p.authorize+"?"+params.toString(),expires_at:expires},200,origin);
  }
  if(action==="calendar-events"){
    const start=String(body.start||new Date().toISOString()),end=String(body.end||new Date(Date.now()+366*86400000).toISOString());
    const {data:connections,error}=await admin.from("service_connections").select("id,owner_id,provider,account_label,encrypted_credentials,status,scopes").eq("owner_id",user.id).in("provider",["google","microsoft"]).eq("status","connected").is("revoked_at",null);
    if(error)throw error;
    const events:any[]=[],authorization_required:string[]=[],sync_errors:string[]=[];
    for(const connection of connections||[]){
      const provider=String(connection.provider),required=provider==="google"?"https://www.googleapis.com/auth/calendar.events.readonly":"Calendars.Read";
      if(!Array.isArray(connection.scopes)||!connection.scopes.includes(required)){authorization_required.push(provider);continue;}
      try{
        const credentials=await loadServiceCredentials(admin,connection),token=String(credentials.access_token||"");
        if(provider==="google"){
          const params=new URLSearchParams({timeMin:start,timeMax:end,singleEvents:"true",orderBy:"startTime",maxResults:"2500"});
          const api=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?"+params.toString(),{headers:{Authorization:"Bearer "+token}});
          const result=await api.json();
          if(!api.ok)throw new Error("GOOGLE_CALENDAR_API_FAILED");
          for(const item of result.items||[]){
            const begin=item.start?.dateTime||item.start?.date||"";
            if(!begin)continue;
            events.push({id:"google:"+String(item.id||crypto.randomUUID()),title:String(item.summary||"Sans titre"),date:String(begin).slice(0,10),time:item.start?.dateTime?String(item.start.dateTime).slice(11,16):"",description:String(item.description||""),location:String(item.location||""),agenda:connection.account_label||"Google Agenda",agendaId:"external-google",color:"#4df0ff",kind:"event",source:"external"});
          }
        }else{
          const params=new URLSearchParams({startDateTime:start,endDateTime:end});
          const api=await fetch("https://graph.microsoft.com/v1.0/me/calendarView?"+params.toString()+"&$top=1000&$select=id,subject,start,end,location,bodyPreview,isAllDay",{headers:{Authorization:"Bearer "+token,Prefer:'outlook.timezone="UTC"'}});
          const result=await api.json();
          if(!api.ok)throw new Error("MICROSOFT_CALENDAR_API_FAILED");
          for(const item of result.value||[]){
            const begin=String(item.start?.dateTime||"");
            if(!begin)continue;
            events.push({id:"microsoft:"+String(item.id||crypto.randomUUID()),title:String(item.subject||"Sans titre"),date:begin.slice(0,10),time:item.isAllDay?"":begin.slice(11,16),description:String(item.bodyPreview||""),location:String(item.location?.displayName||""),agenda:connection.account_label||"Calendrier Microsoft",agendaId:"external-microsoft",color:"#4df0ff",kind:"event",source:"external"});
          }
        }
      }catch(error){sync_errors.push(provider+":"+String((error as Error)?.message||"SYNC_FAILED").slice(0,80));}
    }
    return response({events,authorization_required:[...new Set(authorization_required)],sync_errors,checked_at:new Date().toISOString()},200,origin);
  }
  if(action==="google-drive-list"){
    const id=String(body.connection_id||""),pageSize=Math.min(Math.max(Number(body.page_size)||50,1),100),pageToken=String(body.page_token||""),query=String(body.query||"").slice(0,500);
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status,scopes").eq("id",id).eq("owner_id",user.id).eq("provider","google-drive").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"GOOGLE_DRIVE_CONNECTION_NOT_FOUND"},404,origin);
    if(!Array.isArray(connection.scopes)||!connection.scopes.includes("https://www.googleapis.com/auth/drive.readonly"))return response({error:"GOOGLE_DRIVE_SCOPE_MISSING"},403,origin);
    const credentials=await loadServiceCredentials(admin,connection);
    const params=new URLSearchParams({pageSize:String(pageSize),orderBy:"modifiedTime desc",fields:"nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink,size,parents)",q:query||"trashed = false"});
    if(pageToken)params.set("pageToken",pageToken);
    const api=await fetch("https://www.googleapis.com/drive/v3/files?"+params.toString(),{headers:{Authorization:"Bearer "+String(credentials.access_token)}});
    const result=await api.json();
    if(!api.ok)return response({error:"GOOGLE_DRIVE_LIST_FAILED",provider_error:result.error?.status||null},502,origin);
    return response({files:result.files||[],next_page_token:result.nextPageToken||null},200,origin);
  }
  if(action==="youtube-channel"){
    const id=String(body.connection_id||"");
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status,scopes").eq("id",id).eq("owner_id",user.id).eq("provider","youtube").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"YOUTUBE_CONNECTION_NOT_FOUND"},404,origin);
    if(!Array.isArray(connection.scopes)||!connection.scopes.includes("https://www.googleapis.com/auth/youtube.readonly"))return response({error:"YOUTUBE_SCOPE_MISSING"},403,origin);
    const credentials=await loadServiceCredentials(admin,connection);
    const api=await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",{headers:{Authorization:"Bearer "+String(credentials.access_token)}});
    const result=await api.json();
    if(!api.ok)return response({error:"YOUTUBE_CHANNEL_LOOKUP_FAILED",provider_error:result.error?.status||null},502,origin);
    return response({channels:result.items||[]},200,origin);
  }
  if(action==="facebook-pages"){
    const id=String(body.connection_id||"");
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,provider,provider_metadata,encrypted_credentials,status").eq("id",id).eq("owner_id",user.id).eq("provider","facebook").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"FACEBOOK_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin, connection);
    const pages=Array.isArray(credentials.provider_data?.pages)?credentials.provider_data.pages:[];
    return response({pages:pages.map((page:Record<string,unknown>)=>({id:String(page.id||""),name:String(page.name||""),category:String(page.category||"")}))},200,origin);
  }
  if(action==="facebook-publish"){
    const id=String(body.connection_id||""),pageId=String(body.page_id||""),message=String(body.message||"").trim();
    if(!id||!pageId||!message||message.length>63206)return response({error:"FACEBOOK_POST_INVALID"},400,origin);
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status").eq("id",id).eq("owner_id",user.id).eq("provider","facebook").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"FACEBOOK_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin, connection);
    const page=(Array.isArray(credentials.provider_data?.pages)?credentials.provider_data.pages:[]).find((item:Record<string,unknown>)=>String(item.id||"")===pageId);
    if(!page||!page.access_token)return response({error:"FACEBOOK_PAGE_NOT_AUTHORIZED"},403,origin);
    const published=await fetch("https://graph.facebook.com/v27.0/"+encodeURIComponent(pageId)+"/feed",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({message,access_token:String(page.access_token)})});
    const result=await published.json();
    if(!published.ok||!result.id)return response({error:"FACEBOOK_PUBLISH_FAILED",provider_error:result.error?.code||null},502,origin);
    return response({published:true,post_id:String(result.id),page_id:pageId},200,origin);
  }
  if(action==="instagram-accounts"){
    const id=String(body.connection_id||"");
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status").eq("id",id).eq("owner_id",user.id).eq("provider","instagram").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"INSTAGRAM_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin, connection);
    const pages=Array.isArray(credentials.provider_data?.pages)?credentials.provider_data.pages:[];
    return response({accounts:pages.filter((page:Record<string,unknown>)=>!!page.instagram_business_account).map((page:Record<string,unknown>)=>({page_id:String(page.id||""),page_name:String(page.name||""),instagram_account_id:String((page.instagram_business_account as Record<string,unknown>).id||""),username:String((page.instagram_business_account as Record<string,unknown>).username||"")}))},200,origin);
  }
  if(action==="instagram-publish-image"){
    const id=String(body.connection_id||""),accountId=String(body.instagram_account_id||""),imageUrl=String(body.image_url||""),caption=String(body.caption||"").trim();
    let parsedUrl:URL|null=null;try{parsedUrl=new globalThis.URL(imageUrl);}catch{}
    if(!id||!accountId||!parsedUrl||parsedUrl.protocol!=="https:"||!caption||caption.length>2200)return response({error:"INSTAGRAM_POST_INVALID"},400,origin);
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status").eq("id",id).eq("owner_id",user.id).eq("provider","instagram").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"INSTAGRAM_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin, connection);
    const pages=Array.isArray(credentials.provider_data?.pages)?credentials.provider_data.pages:[];
    const page=pages.find((item:Record<string,unknown>)=>String((item.instagram_business_account as Record<string,unknown>|undefined)?.id||"")===accountId);
    if(!page||!page.access_token)return response({error:"INSTAGRAM_ACCOUNT_NOT_AUTHORIZED"},403,origin);
    const token=String(page.access_token);
    const containerRes=await fetch("https://graph.facebook.com/v27.0/"+encodeURIComponent(accountId)+"/media",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({image_url:imageUrl,caption,access_token:token})});
    const container=await containerRes.json();
    if(!containerRes.ok||!container.id)return response({error:"INSTAGRAM_MEDIA_CREATE_FAILED",provider_error:container.error?.code||null},502,origin);
    const publishRes=await fetch("https://graph.facebook.com/v27.0/"+encodeURIComponent(accountId)+"/media_publish",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({creation_id:String(container.id),access_token:token})});
    const published=await publishRes.json();
    if(!publishRes.ok||!published.id)return response({error:"INSTAGRAM_PUBLISH_FAILED",provider_error:published.error?.code||null},502,origin);
    return response({published:true,media_id:String(published.id),instagram_account_id:accountId},200,origin);
  }
  if(action==="whatsapp-assets"){
    const id=String(body.connection_id||"");
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status,provider_metadata").eq("id",id).eq("owner_id",user.id).eq("provider","whatsapp").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"WHATSAPP_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin,connection),businesses=Array.isArray(credentials.provider_data?.businesses)?credentials.provider_data.businesses:(connection.provider_metadata?.businesses||[]);
    return response({businesses},200,origin);
  }
  if(action==="whatsapp-send-message"||action==="whatsapp-send-document"){
    const id=String(body.connection_id||""),phoneId=String(body.phone_number_id||""),to=String(body.to||"").replace(/[^0-9]/g,""),textBody=String(body.message||body.caption||"").trim(),mediaUrl=String(body.media_url||"");
    if(!id||!phoneId||!to||to.length<8||to.length>15)return response({error:"WHATSAPP_MESSAGE_INVALID"},400,origin);
    if(action==="whatsapp-send-message"&&(!textBody||textBody.length>4096))return response({error:"WHATSAPP_MESSAGE_INVALID"},400,origin);
    if(action==="whatsapp-send-document"&&(!/^https:\/\//i.test(mediaUrl)||mediaUrl.length>2000))return response({error:"WHATSAPP_MEDIA_URL_INVALID"},400,origin);
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status,provider_metadata").eq("id",id).eq("owner_id",user.id).eq("provider","whatsapp").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"WHATSAPP_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin,connection),businesses=Array.isArray(credentials.provider_data?.businesses)?credentials.provider_data.businesses:(connection.provider_metadata?.businesses||[]);
    const allowed=businesses.some((b:Record<string,unknown>)=>((b.whatsapp_business_accounts as any)||[]).some((w:Record<string,unknown>)=>((w.phone_numbers as any)||[]).some((p:Record<string,unknown>)=>String(p.id)===phoneId)));
    if(!allowed)return response({error:"WHATSAPP_PHONE_NOT_AUTHORIZED"},403,origin);
    const payload=action==="whatsapp-send-message"?{messaging_product:"whatsapp",to,type:"text",text:{preview_url:false,body:textBody}}:{messaging_product:"whatsapp",to,type:"document",document:{link:mediaUrl,caption:textBody||undefined,filename:String(body.file_name||"piece-jointe").slice(0,240)}};
    const sent=await fetch("https://graph.facebook.com/v27.0/"+encodeURIComponent(phoneId)+"/messages",{method:"POST",headers:{Authorization:"Bearer "+String(credentials.access_token),"content-type":"application/json"},body:JSON.stringify(payload)});
    const result=await sent.json();if(!sent.ok||result.error)return response({error:"WHATSAPP_SEND_FAILED",provider_error:result.error?.code||null,details:result.error?.message||null},502,origin);
    return response({sent:true,message_id:String(result.messages?.[0]?.id||""),recipient:to},200,origin);
  }
  if(action==="tiktok-videos"){
    const id=String(body.connection_id||""),limit=Math.min(Math.max(Number(body.limit)||20,1),20),cursor=String(body.cursor||"");
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status").eq("id",id).eq("owner_id",user.id).eq("provider","tiktok").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"TIKTOK_CONNECTION_NOT_FOUND"},404,origin);
    const credentials=await loadServiceCredentials(admin, connection);
    if(!credentials.access_token)return response({error:"TIKTOK_TOKEN_MISSING"},409,origin);
    const fields="id,title,video_description,create_time,share_url,embed_link,cover_image_url,duration,like_count,comment_count,share_count,view_count";
    const url="https://open.tiktokapis.com/v2/video/list/?fields="+encodeURIComponent(fields);
    const api=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+String(credentials.access_token),"content-type":"application/json"},body:JSON.stringify({max_count:limit,...(cursor?{cursor:Number(cursor)}:{})})});
    const result=await api.json();
    if(!api.ok||result.error?.code&&result.error.code!=="ok")return response({error:"TIKTOK_VIDEO_LIST_FAILED",provider_error:result.error?.code||null},502,origin);
    return response({videos:result.data?.videos||[],cursor:result.data?.cursor||null,has_more:!!result.data?.has_more},200,origin);
  }
  if(action==="tiktok-publish-video"){
    const id=String(body.connection_id||""),videoUrl=String(body.video_url||""),title=String(body.title||"").trim(),privacy=String(body.privacy_level||"SELF_ONLY");
    let parsedUrl:URL|null=null;try{parsedUrl=new globalThis.URL(videoUrl);}catch{}
    const allowedPrivacy=new Set(["PUBLIC_TO_EVERYONE","MUTUAL_FOLLOW_FRIENDS","FOLLOWER_OF_CREATOR","SELF_ONLY"]);
    if(!id||!parsedUrl||parsedUrl.protocol!=="https:"||!title||title.length>150||!allowedPrivacy.has(privacy))return response({error:"TIKTOK_POST_INVALID"},400,origin);
    const {data:connection,error}=await admin.from("service_connections").select("id,owner_id,encrypted_credentials,status,scopes").eq("id",id).eq("owner_id",user.id).eq("provider","tiktok").eq("status","connected").maybeSingle();
    if(error||!connection)return response({error:"TIKTOK_CONNECTION_NOT_FOUND"},404,origin);
    if(!Array.isArray(connection.scopes)||!connection.scopes.includes("video.publish"))return response({error:"TIKTOK_PUBLISH_SCOPE_MISSING"},403,origin);
    const credentials=await loadServiceCredentials(admin, connection);
    if(!credentials.access_token)return response({error:"TIKTOK_TOKEN_MISSING"},409,origin);
    const api=await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/",{method:"POST",headers:{Authorization:"Bearer "+String(credentials.access_token),"content-type":"application/json"},body:JSON.stringify({post_info:{title,privacy_level:privacy,disable_duet:false,disable_comment:false,disable_stitch:false},source_info:{source:"PULL_FROM_URL",video_url:videoUrl}})});
    const result=await api.json();
    if(!api.ok||result.error?.code&&result.error.code!=="ok")return response({error:"TIKTOK_PUBLISH_FAILED",provider_error:result.error?.code||null},502,origin);
    return response({publish_id:String(result.data?.publish_id||""),status:"processing",privacy_level:privacy},200,origin);
  }
  if(action==="revoke"){
   const id=String(body.connection_id||"");const {error}=await admin.from("service_connections").update({status:"revoked",revoked_at:new Date().toISOString(),encrypted_credentials:null,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",user.id);
   if(error)throw error;return response({ok:true,revoked:true},200,origin);
  }
  return response({error:"ACTION_INCONNUE"},400,origin);
 }catch(e){const message=String((e as Error)?.message||e);const status=message==="AUTH_REQUIRED"||message==="AUTH_INVALID"?401:500;console.error("service-connections",message);return response({error:status===401?message:"SERVICE_CONNECTION_ERROR",code:message.slice(0,90)},status,origin);}
});
