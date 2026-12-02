import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, isAllowedOrigin } from "../_shared/cors.ts";

const reply=(req:Request,status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders(req),"Content-Type":"application/json","Cache-Control":"no-store"}});
const ROLES=["admin","user","viewer"] as const;
type Role=typeof ROLES[number];

Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS"){if(!isAllowedOrigin(req))return reply(req,403,{error:"Origine refusée."});return new Response("ok",{status:200,headers:corsHeaders(req)});}
 if(!isAllowedOrigin(req))return reply(req,403,{error:"Origine refusée."});
 if(req.method!=="POST")return reply(req,405,{error:"Méthode non autorisée."});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply(req,500,{error:"Configuration serveur indisponible."});
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");if(!token)return reply(req,401,{error:"Connexion Mon Univers requise."});
 const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:userData,error:userError}=await auth.auth.getUser(token);const user=userData.user;
 if(userError||!user)return reply(req,401,{error:"Session Mon Univers invalide."});
 let body:Record<string,unknown>;try{body=await req.json();}catch{return reply(req,400,{error:"Requête invalide."});}
 const action=String(body.action||"");const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:app,error:appError}=await admin.from("managed_apps").select("id,owner_id").eq("slug","espace-creatif").maybeSingle();
 if(appError||!app)return reply(req,404,{error:"Application Espace Créatif introuvable."});
 if(app.owner_id!==user.id)return reply(req,403,{error:"Seul l’administrateur propriétaire peut gérer les accès."});
 if(action==="list"){
  const {data:rows,error}=await admin.from("app_access").select("user_id,access_level,created_at").eq("app_id",app.id).order("created_at",{ascending:true});
  if(error)return reply(req,500,{error:"Lecture des accès impossible."});
  const members=await Promise.all((rows||[]).map(async row=>{const {data}=await admin.auth.admin.getUserById(row.user_id);return {user_id:row.user_id,email:data?.user?.email||"Adresse indisponible",access_level:row.access_level,created_at:row.created_at,is_owner:row.user_id===app.owner_id};}));
  return reply(req,200,{ok:true,members});
 }
 const userId=String(body.user_id||"");
 if(action==="invite"){
  const email=String(body.email||"").trim().toLowerCase();const role=String(body.role||"user") as Role;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply(req,400,{error:"Adresse e-mail invalide."});
  if(!ROLES.includes(role))return reply(req,400,{error:"Rôle invalide."});
  const {data:userList,error:listError}=await admin.auth.admin.listUsers({page:1,perPage:1000});
  if(listError)return reply(req,500,{error:"Recherche du compte impossible."});
  let target=(userList.users||[]).find(item=>String(item.email||"").toLowerCase()===email)||null;
  let invited=false;
  if(!target){
    const {data:invitation,error:inviteError}=await admin.auth.admin.inviteUserByEmail(email,{redirectTo:"https://mon-univers.rodolphetorrestirado.com/"});
    if(inviteError||!invitation.user)return reply(req,400,{error:inviteError?.message||"Invitation impossible."});
    target=invitation.user;invited=true;
  }
  const {error:accessError}=await admin.from("app_access").upsert({app_id:app.id,user_id:target.id,access_level:role},{onConflict:"app_id,user_id"});
  if(accessError)return reply(req,500,{error:invited?"Invitation envoyée, mais attribution du rôle impossible. Réessayez depuis la gestion des accès.":"Attribution du rôle impossible."});
  return reply(req,200,{ok:true,invited,email,user_id:target.id,role});
 }
 if(!userId)return reply(req,400,{error:"Compte cible manquant."});
 if(userId===app.owner_id)return reply(req,403,{error:"Le compte propriétaire ne peut pas être modifié ici."});
 if(action==="update"){
  const role=String(body.role||"") as Role;if(!ROLES.includes(role))return reply(req,400,{error:"Rôle invalide."});
  const {error}=await admin.from("app_access").update({access_level:role}).eq("app_id",app.id).eq("user_id",userId);
  if(error)return reply(req,500,{error:"Modification du rôle impossible."});
  return reply(req,200,{ok:true});
 }
 if(action==="revoke"){
  const {error}=await admin.from("app_access").delete().eq("app_id",app.id).eq("user_id",userId);
  if(error)return reply(req,500,{error:"Retrait de l’accès impossible."});
  return reply(req,200,{ok:true});
 }
 return reply(req,400,{error:"Action inconnue."});
});
