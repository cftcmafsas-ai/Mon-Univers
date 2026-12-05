import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const CENTRAL_URL="https://lsvfgknxxbhpsgptfxwt.supabase.co";
const CENTRAL_KEY="sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM";
const allowedOrigins=new Set(["https://mon-nuage.rodolphetorrestorido.com","https://mon-administration.rodolphetorrestorido.com"]);
let responseOrigin="https://mon-nuage.rodolphetorrestorido.com";
const cors=()=>({"Access-Control-Allow-Origin":responseOrigin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, prefer, range","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const tables=new Set(["files","folders","photo_contacts","photo_collections","photo_collection_items","photo_collection_exclusions","profiles","settings","site_color_preferences","mem_profiles","mem_tracks","mem_playlists","mem_playlist_tracks","mem_access_codes"]);
const owner={files:"user_id",folders:"user_id",photo_contacts:"user_id",photo_collections:"user_id",photo_collection_items:"user_id",photo_collection_exclusions:"user_id",profiles:"id",settings:"user_id",site_color_preferences:"user_id",mem_profiles:"user_id",mem_tracks:"user_id",mem_playlists:"user_id",mem_playlist_tracks:"user_id",mem_access_codes:"user_id"};
const out=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors(),"Content-Type":"application/json"}});
function swap(x,a,b){if(typeof x==="string")return x.split(a).join(b);if(Array.isArray(x))return x.map(v=>swap(v,a,b));if(x&&typeof x==="object")return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,swap(v,a,b)]));return x;}
function randomPassword(){const bytes=crypto.getRandomValues(new Uint8Array(48));return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")+"aA9!";}
async function findOrProvisionLegacyUser(admin,centralUser){
 const email=centralUser.email?.trim().toLowerCase();
 if(!email||!centralUser.email_confirmed_at)return {error:"A verified Mon Univers email is required",status:403};
 const {data:listed,error:le}=await admin.auth.admin.listUsers({page:1,perPage:1000});
 if(le)return {error:"Unable to map account",status:503};
 let legacy=listed.users.find(u=>u.user_metadata?.central_user_id===centralUser.id);
 if(!legacy)legacy=listed.users.find(u=>u.email?.toLowerCase()===email);
 if(legacy){
  const mapped=legacy.user_metadata?.central_user_id;
  if(mapped&&mapped!==centralUser.id)return {error:"This legacy account is already linked to another central account",status:409};
  const {data,error}=await admin.auth.admin.updateUserById(legacy.id,{email_confirm:true,user_metadata:{...(legacy.user_metadata||{}),central_user_id:centralUser.id,managed_by:"mon-univers"}});
  if(error)return {error:"Unable to link the Mon Nuage account",status:503};
  return {user:data.user};
 }
 const {data,error}=await admin.auth.admin.createUser({email,password:randomPassword(),email_confirm:true,user_metadata:{central_user_id:centralUser.id,managed_by:"mon-univers"}});
 if(!error&&data.user)return {user:data.user};
 // A concurrent first login may have created the account between listUsers and createUser.
 const {data:again,error:againError}=await admin.auth.admin.listUsers({page:1,perPage:1000});
 if(!againError){
  const raced=again.users.find(u=>u.user_metadata?.central_user_id===centralUser.id);
  if(raced)return {user:raced};
 }
 return {error:"Unable to provision the Mon Nuage account",status:503};
}
Deno.serve(async req=>{
 const origin=req.headers.get("Origin")||"";if(origin&& !allowedOrigins.has(origin))return out({error:"Origin denied"},403);if(origin)responseOrigin=origin;
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors()});
 if(req.method!=="POST")return out({error:"Method not allowed"},405);
 
 const token=(req.headers.get("Authorization")||"").match(/^Bearer\s+(.+)$/i)?.[1];if(!token)return out({error:"Mon Univers login required"},401);
 try{
  const central=createClient(CENTRAL_URL,CENTRAL_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
  const {data:auth,error:ae}=await central.auth.getUser(token);if(ae||!auth.user?.email)return out({error:"Invalid Mon Univers session"},401);
  const {data:grants,error:ge}=await central.from("app_access").select("access_level,managed_apps!inner(slug)").eq("user_id",auth.user.id).eq("managed_apps.slug","mon-nuage");
  if(ge)return out({error:"Unable to verify Mon Nuage access"},503);
  if(!grants?.some(g=>["admin","full","write","read"].includes(g.access_level)))return out({error:"No Mon Nuage access"},403);
  const legacyUrl=Deno.env.get("SUPABASE_URL")||"";
  const secretMap=Deno.env.get("SUPABASE_SECRET_KEYS");
  const secret=secretMap?JSON.parse(secretMap).default:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!legacyUrl||!secret)return out({error:"Legacy backend secret is not configured"},503);
  const admin=createClient(legacyUrl,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const mapped=await findOrProvisionLegacyUser(admin,auth.user);
  if(mapped.error)return out({error:mapped.error},mapped.status||503);
  const legacy=mapped.user;
  const b=await req.json().catch(()=>null);if(!b||typeof b!=="object")return out({error:"Invalid request"},400);
  if(b.action==="rest"){
   const table=String(b.table||""),method=String(b.method||"GET").toUpperCase();
   if(!tables.has(table)||!["GET","POST","PATCH","DELETE"].includes(method))return out({error:"Table or method denied"},403);
   const col=owner[table],params=new URLSearchParams(String(b.query||""));
   if(["GET","PATCH","DELETE"].includes(method)){const v=params.get(col);if(v&&v!=="eq."+auth.user.id&&v!=="eq."+legacy.id)return out({error:"Owner mismatch"},403);params.set(col,"eq."+legacy.id);}
   let payload=b.body;
   if(method==="POST"){for(const row of Array.isArray(payload)?payload:[payload]){if(!row||typeof row!=="object")return out({error:"Invalid row"},400);if(row[col]&&row[col]!==auth.user.id&&row[col]!==legacy.id)return out({error:"Owner mismatch"},403);row[col]=legacy.id;}}
   else if(method==="PATCH"&&payload&&typeof payload==="object"){if(payload[col]&&payload[col]!==auth.user.id&&payload[col]!==legacy.id)return out({error:"Owner mismatch"},403);delete payload[col];}
   if(payload!==undefined)payload=swap(payload,auth.user.id,legacy.id);
   const url=new URL(legacyUrl+"/rest/v1/"+table);params.forEach((v,k)=>url.searchParams.set(k,v));
   const headers=new Headers({apikey:secret,Authorization:"Bearer "+secret,Accept:"application/json"});if(b.prefer)headers.set("Prefer",String(b.prefer));headers.set("Content-Type","application/json");
   const upstream=await fetch(url,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload)});
   const raw=await upstream.text();let data;try{data=raw?JSON.parse(raw):null}catch{data=raw;}
   if(!upstream.ok)return out({error:data?.message||"Mon Nuage database request failed",details:data,code:data?.code},upstream.status);
   return out(swap(data,legacy.id,auth.user.id),upstream.status);
  }
  if(b.action==="storage"){
   const op=String(b.operation||""),bucket="mon-univers",root=auth.user.id+"/mon-nuage/";
   const path=String(b.path||"");
   if(op!=="list"&&!path.startsWith(root))return out({error:"Path denied"},403);
   if(op==="list"){
    const prefix=String(b.prefix||"");
    if(!prefix.startsWith(root))return out({error:"List path denied"},403);
    const limit=Math.min(1000,Math.max(1,Number(b.limit)||500)),offset=Math.max(0,Number(b.offset)||0);
    const {data,error}=await central.storage.from(bucket).list(prefix,{limit,offset,sortBy:{column:"name",order:"asc"}});
    if(error)return out({error:error.message},400);
    return out({items:data||[],prefix,limit,offset});
   }
   if(op==="signedUrl"){
    const {data,error}=await central.storage.from(bucket).createSignedUrl(path,Math.min(3600,Math.max(60,Number(b.expiresIn)||3600)),{download:b.download===true});
    if(error)return out({error:error.message},400);return out({signedUrl:data.signedUrl});
   }
   if(op==="upload"){
    const bytes=Uint8Array.from(atob(String(b.base64||"")),c=>c.charCodeAt(0));
    const {data,error}=await central.storage.from(bucket).upload(path,bytes,{contentType:String(b.contentType||"application/octet-stream"),upsert:b.upsert===true});
    if(error)return out({error:error.message},400);return out({path:data.path});
   }
   if(op==="remove"){
    const paths=(Array.isArray(b.paths)?b.paths:[]).map(String);
    if(paths.some(p=>!p.startsWith(root)))return out({error:"Delete path denied"},403);
    const {data,error}=await central.storage.from(bucket).remove(paths);
    if(error)return out({error:error.message},400);return out({data});
   }
   return out({error:"Storage operation denied"},403);
  }
  return out({error:"Unknown action"},400);
 }catch(e){return out({error:e instanceof Error?e.message:"Internal bridge error"},500);}
});