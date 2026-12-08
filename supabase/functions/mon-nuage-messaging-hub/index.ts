import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
type Obj = Record<string, unknown>;
const APP = "mon-nuage";
const ORIGINS = new Set(["https://mon-univers.rodolphetorrestirado.com","https://www.mon-univers.rodolphetorrestirado.com","https://mon-nuage.rodolphetorrestirado.com"]);
function isObject(v: unknown): v is Obj { return v !== null && typeof v === "object" && !Array.isArray(v); }
function response(req: Request,status: number,body: Obj) {
 const origin=req.headers.get("Origin") ?? "";
 const headers:Record<string,string>={"Content-Type":"application/json; charset=utf-8","Vary":"Origin","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
 if(ORIGINS.has(origin)||(/^https:\/\/[a-z0-9-]+\.rodolphetorrestirado\.com$/i.test(origin)))headers["Access-Control-Allow-Origin"]=origin;
 return new Response(JSON.stringify(body),{status,headers});
}
function validText(v:unknown,max:number):v is string{return typeof v==="string"&&v.trim().length>0&&v.trim().length<=max;}
function validIds(v:unknown):v is string[]{return Array.isArray(v)&&v.length<=50&&v.every(x=>typeof x==="string"&&/^[0-9a-f-]{36}$/i.test(x));}
function randomToken(){const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");}
async function hashToken(token:string){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")??"";
 const allowed=!origin||ORIGINS.has(origin)||/^https:\/\/[a-z0-9-]+\.rodolphetorrestirado\.com$/i.test(origin);
 if(req.method==="OPTIONS")return allowed?new Response("ok",{headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"}}):response(req,403,{ok:false,error:"Origine refusée."});
 if(!allowed)return response(req,403,{ok:false,error:"Origine refusée."});
 if(req.method!=="POST")return response(req,405,{ok:false,error:"Méthode non autorisée."});
 const authorization=req.headers.get("Authorization")??"";
 const token=authorization.match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)return response(req,401,{ok:false,error:"Connexion à Mon Univers requise."});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!secret)return response(req,500,{ok:false,error:"Configuration serveur indisponible."});
 const userClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}}});
 const {data:userData,error:userError}=await userClient.auth.getUser(token);
 if(userError||!userData.user)return response(req,401,{ok:false,error:"Session invalide ou expirée."});
 const user=userData.user;
 const service=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:access,error:accessError}=await service.from("app_access").select("access_level,managed_apps!inner(slug)").eq("user_id",user.id).eq("managed_apps.slug",APP).maybeSingle();
  if(accessError)throw accessError;
  let body:Obj;try{const p:unknown=await req.json();if(!isObject(p))return response(req,400,{ok:false,error:"Corps JSON invalide."});body=p;}catch{return response(req,400,{ok:false,error:"Corps JSON invalide."});}
  const action=String(body.action??"");
  if(action!=="accept-invitation"&&(!access||!["admin","user","viewer"].includes(access.access_level)))return response(req,403,{ok:false,error:"Aucun accès à Mon Nuage."});
  const reads=new Set(["list-conversations","list-messages","list-invitations"]);
  const writes=new Set(["create-conversation","save-draft","send-message","update-message-status","create-invitation","revoke-invitation","accept-invitation"]);
  const scope=reads.has(action)?"communications.read":writes.has(action)?"communications.write":null;
  if(!scope)return response(req,400,{ok:false,error:"Action inconnue."});
  if(action!=="accept-invitation"){
   const {data:permission,error:permissionError}=await service.from("app_service_permissions").select("id").eq("owner_id",user.id).eq("app_slug",APP).eq("service_scope",scope).is("revoked_at",null).maybeSingle();
   if(permissionError)throw permissionError;if(!permission)return response(req,403,{ok:false,error:"Service de messagerie non autorisé."});
  }
  async function canUseConversation(conversationId:string){
   const {data:c,error}=await service.from("mon_nuage_conversations").select("id,owner_id,title,conversation_type,source_app").eq("id",conversationId).eq("source_app",APP).maybeSingle();
   if(error)throw error;if(!c)return null;
   if(c.owner_id===user.id)return c;
   const {data:p,error:pe}=await service.from("mon_nuage_conversation_participants").select("id").eq("conversation_id",c.id).eq("user_id",user.id).maybeSingle();
   if(pe)throw pe;return p?c:null;
  }
  async function userHasAppPermission(userId:string,serviceScope:string){
   const {data:a,error:ae}=await service.from("app_access").select("access_level,managed_apps!inner(slug)").eq("user_id",userId).eq("managed_apps.slug",APP).maybeSingle();
   if(ae)throw ae;if(!a||!["admin","user","viewer"].includes(a.access_level))return false;
   const {data:p,error:pe}=await service.from("app_service_permissions").select("id").eq("owner_id",userId).eq("app_slug",APP).eq("service_scope",serviceScope).is("revoked_at",null).maybeSingle();
   if(pe)throw pe;return !!p;
  }
  if(action==="list-conversations"){
   const {data:participants,error:pe}=await service.from("mon_nuage_conversation_participants").select("conversation_id").eq("user_id",user.id);if(pe)throw pe;
   const ids=[...new Set((participants??[]).map((p:any)=>p.conversation_id))];
   let query=service.from("mon_nuage_conversations").select("id,owner_id,title,conversation_type,created_at,updated_at,last_message_at,mon_nuage_conversation_participants(id,contact_id,user_id,participant_role)").eq("source_app",APP);
   query=ids.length?query.or("owner_id.eq."+user.id+",id.in.("+ids.join(",")+")"):query.eq("owner_id",user.id);
   const {data,error}=await query.order("last_message_at",{ascending:false,nullsFirst:false}).limit(100);
   if(error)throw error;
   const rows=data??[],conversationIds=rows.map((conversation:any)=>conversation.id);
   if(!conversationIds.length)return response(req,200,{ok:true,data:[]});
   const {data:sentMessages,error:sentError}=await service.from("mon_nuage_messages").select("id,conversation_id,sender_user_id").in("conversation_id",conversationIds).eq("source_app",APP).eq("status","sent").is("deleted_at",null);
   if(sentError)throw sentError;
   const incoming=(sentMessages??[]).filter((message:any)=>message.sender_user_id!==user.id);
   const incomingIds=incoming.map((message:any)=>message.id);
   const {data:receipts,error:receiptError}=incomingIds.length?await service.from("mon_nuage_message_receipts").select("message_id").eq("user_id",user.id).in("message_id",incomingIds):{data:[],error:null};
   if(receiptError)throw receiptError;
   const readIds=new Set((receipts??[]).map((receipt:any)=>receipt.message_id));
   const unreadByConversation=new Map<string,number>();
   for(const message of incoming){if(!readIds.has(message.id))unreadByConversation.set(message.conversation_id,(unreadByConversation.get(message.conversation_id)??0)+1);}
   return response(req,200,{ok:true,data:rows.map((conversation:any)=>({...conversation,unread_count:unreadByConversation.get(conversation.id)??0}))});
  }
  if(action==="create-conversation"){
   if(!["admin","user"].includes(access?.access_level))return response(req,403,{ok:false,error:"Création interdite."});
   const title=typeof body.title==="string"?body.title.trim():"";if(title.length>200)return response(req,400,{ok:false,error:"Titre trop long."});
   const type=body.conversation_type===undefined?"direct":body.conversation_type;if(typeof type!=="string"||!["direct","group","notes"].includes(type))return response(req,400,{ok:false,error:"Type invalide."});
   const ids=body.contact_ids===undefined?[]:body.contact_ids;if(!validIds(ids)||(type==="direct"&&ids.length>1))return response(req,400,{ok:false,error:"Liste de contacts invalide."});
   if(ids.length){const {data:contacts,error}=await service.from("central_contacts").select("id").eq("owner_id",user.id).is("archived_at",null).in("id",ids);if(error)throw error;if((contacts??[]).length!==new Set(ids).size)return response(req,404,{ok:false,error:"Contact introuvable."});}
   const {data:conversation,error}=await service.from("mon_nuage_conversations").insert({owner_id:user.id,source_app:APP,title,conversation_type:type}).select("id,owner_id,title,conversation_type,created_at,updated_at,last_message_at").single();if(error)throw error;
   if(ids.length){const {error:pe}=await service.from("mon_nuage_conversation_participants").insert(ids.map((contact_id:string)=>({owner_id:user.id,conversation_id:conversation.id,contact_id})));if(pe){await service.from("mon_nuage_conversations").delete().eq("id",conversation.id).eq("owner_id",user.id);throw pe;}}
   return response(req,201,{ok:true,data:conversation});
  }
  if(action==="list-messages"){
   if(!validText(body.conversation_id,36))return response(req,400,{ok:false,error:"Conversation obligatoire."});
   const c=await canUseConversation(body.conversation_id);if(!c)return response(req,404,{ok:false,error:"Conversation introuvable."});
   const {data:messages,error}=await service.from("mon_nuage_messages").select("id,conversation_id,sender_kind,sender_user_id,sender_contact_id,body_text,status,metadata,created_at,sent_at,delivered_at,read_at").eq("owner_id",c.owner_id).eq("source_app",APP).eq("conversation_id",c.id).is("deleted_at",null).order("created_at",{ascending:true}).limit(500);if(error)throw error;
   const unread=(messages??[]).filter((message:any)=>message.sender_user_id!==user.id&&message.status==="sent");
   if(unread.length){
    const receipts=unread.map((message:any)=>({owner_id:c.owner_id,conversation_id:c.id,message_id:message.id,user_id:user.id}));
    const {error:receiptError}=await service.from("mon_nuage_message_receipts").upsert(receipts,{onConflict:"message_id,user_id",ignoreDuplicates:true});if(receiptError)throw receiptError;
   }
   const messageIds=(messages??[]).map((message:any)=>message.id);
   const {data:readReceipts,error:readError}=messageIds.length?await service.from("mon_nuage_message_receipts").select("message_id,user_id,read_at").in("message_id",messageIds):{data:[],error:null};
   if(readError)throw readError;
   const byMessage=new Map<string,any[]>();
   for(const receipt of readReceipts??[]){const group=byMessage.get(receipt.message_id)??[];group.push({user_id:receipt.user_id,read_at:receipt.read_at});byMessage.set(receipt.message_id,group);}
   const {data:storagePermission,error:storagePermissionError}=await service.from("app_service_permissions").select("id").eq("owner_id",user.id).eq("app_slug",APP).eq("service_scope","storage.read").is("revoked_at",null).maybeSingle();
   if(storagePermissionError)throw storagePermissionError;
   const canReadAudio=!!storagePermission;
   const enriched=await Promise.all((messages??[]).map(async(message:any)=>{
     const metadata=isObject(message.metadata)?message.metadata:{};
     const audioPath=typeof metadata.audio_storage_path==="string"?metadata.audio_storage_path:"";
     let audioUrl=null;
     if(canReadAudio&&audioPath&&message.sender_user_id&&audioPath.startsWith(String(message.sender_user_id)+"/mon-nuage/")&&!audioPath.split("/").includes("..")){
      const {data:signed}=await service.storage.from("mon-univers").createSignedUrl(audioPath,3600);
      audioUrl=signed?.signedUrl??null;
     }
     return {...message,metadata:{...metadata,audio_url:audioUrl},read_receipts:byMessage.get(message.id)??[]};
    }));
    return response(req,200,{ok:true,data:enriched});
  }
  if(action==="save-draft"||action==="send-message"){
   if(!["admin","user"].includes(access?.access_level))return response(req,403,{ok:false,error:"Écriture interdite."});
   const inputMetadata=body.metadata===undefined?{}:body.metadata;
    if(!isObject(inputMetadata))return response(req,400,{ok:false,error:"Métadonnées du message invalides."});
    const audioPath=typeof inputMetadata.audio_storage_path==="string"?inputMetadata.audio_storage_path:"";
    const transcript=typeof inputMetadata.audio_transcript==="string"?inputMetadata.audio_transcript.trim():"";
    const audioMime=typeof inputMetadata.audio_mime_type==="string"?inputMetadata.audio_mime_type:"";
    const audioDuration=Number(inputMetadata.audio_duration_seconds);
    const textValue=typeof body.body_text==="string"?body.body_text.trim():"";
    if(!validText(body.conversation_id,36)||textValue.length>20000||(!textValue&&!audioPath)||transcript.length>20000)return response(req,400,{ok:false,error:"Message vide ou trop long."});
    if(audioPath&&(!audioPath.startsWith(user.id+"/mon-nuage/")||audioPath.split("/").includes("..")))return response(req,400,{ok:false,error:"Le fichier vocal doit appartenir à votre espace Mon Nuage."});
    if(audioPath&&(!/^audio\/[a-z0-9.+-]+$/i.test(audioMime)||!Number.isInteger(audioDuration)||audioDuration<1||audioDuration>3600))return response(req,400,{ok:false,error:"Fichier vocal ou durée invalide."});
    if(action==="save-draft"&&audioPath)return response(req,400,{ok:false,error:"Un message vocal ne peut pas être enregistré comme brouillon."});
    const messageText=textValue||transcript||"Message vocal";
    const messageMetadata={origin:APP,...(audioPath?{audio_storage_path:audioPath,audio_mime_type:audioMime,audio_duration_seconds:audioDuration,audio_transcript:transcript,audio_owner_consent:"granted"}:{})};
   const c=await canUseConversation(body.conversation_id);if(!c)return response(req,404,{ok:false,error:"Conversation introuvable."});
   const sent=action==="send-message";
   const now=new Date().toISOString();
   const {data,error}=await service.from("mon_nuage_messages").insert({owner_id:c.owner_id,source_app:APP,conversation_id:c.id,sender_kind:c.owner_id===user.id?"owner":"participant",sender_user_id:user.id,body_text:messageText,status:sent?"sent":"draft",sent_at:sent?now:null,metadata:messageMetadata}).select("id,conversation_id,sender_kind,sender_user_id,body_text,status,metadata,created_at,sent_at").single();if(error)throw error;
   const {error:ue}=await service.from("mon_nuage_conversations").update({updated_at:now,last_message_at:now}).eq("id",c.id).eq("owner_id",c.owner_id).eq("source_app",APP);if(ue)throw ue;
   return response(req,201,{ok:true,data,delivery:sent?"internal_message_saved":"not_sent"});
  }
  if(action==="update-message-status"){
   if(!["admin","user"].includes(access?.access_level))return response(req,403,{ok:false,error:"Modification interdite."});
   if(!validText(body.message_id,36)||!["draft","queued","failed"].includes(String(body.status)))return response(req,400,{ok:false,error:"État invalide."});
   const {data,error}=await service.from("mon_nuage_messages").update({status:body.status}).eq("id",body.message_id).eq("owner_id",user.id).eq("sender_user_id",user.id).eq("source_app",APP).select("id,status").maybeSingle();if(error)throw error;if(!data)return response(req,404,{ok:false,error:"Message introuvable."});return response(req,200,{ok:true,data});
  }
  if(action==="create-invitation"){
   if(!["admin","user"].includes(access?.access_level))return response(req,403,{ok:false,error:"Invitation interdite."});
   if(!validText(body.conversation_id,36)||!validText(body.email,254)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()))return response(req,400,{ok:false,error:"Conversation ou adresse e-mail invalide."});
   const c=await canUseConversation(body.conversation_id);if(!c||c.owner_id!==user.id)return response(req,404,{ok:false,error:"Conversation introuvable ou invitation non autorisée."});
   const email=body.email.trim().toLowerCase();if(email===String(user.email??"").toLowerCase())return response(req,400,{ok:false,error:"Vous êtes déjà propriétaire de cette conversation."});
   let invitee:any=null;
   for(let page=1;page<=10&&!invitee;page++){
    const {data:users,error:usersError}=await service.auth.admin.listUsers({page,perPage:1000});if(usersError)throw usersError;
    invitee=users.users.find((u:any)=>String(u.email??"").toLowerCase()===email)??null;
    if(users.users.length<1000)break;
   }
   if(!invitee)return response(req,404,{ok:false,error:"Ce compte n'existe pas encore dans Mon Univers. La messagerie invite uniquement les comptes déjà créés via Mon Univers."});
   if(invitee.id===user.id)return response(req,400,{ok:false,error:"Invitation vers votre propre compte impossible."});
   const {data:existing,error:existingError}=await service.from("mon_nuage_conversation_participants").select("id").eq("conversation_id",c.id).eq("user_id",invitee.id).maybeSingle();if(existingError)throw existingError;
   if(existing)return response(req,409,{ok:false,error:"Ce compte participe déjà à la conversation."});
   const raw=randomToken(),tokenHash=await hashToken(raw),expiresAt=new Date(Date.now()+7*24*60*60*1000).toISOString();
   const {data:invitation,error}=await service.from("mon_nuage_conversation_invitations").insert({owner_id:user.id,conversation_id:c.id,invited_email:email,token_hash:tokenHash,expires_at:expiresAt}).select("id,invited_email,expires_at,created_at").single();if(error)throw error;
   const link="https://mon-nuage.rodolphetorrestirado.com/?view=messages#invitation="+raw;
   return response(req,201,{ok:true,data:{...invitation,link}});
  }
  if(action==="list-invitations"){
   if(!validText(body.conversation_id,36))return response(req,400,{ok:false,error:"Conversation obligatoire."});
   const c=await canUseConversation(body.conversation_id);if(!c||c.owner_id!==user.id)return response(req,404,{ok:false,error:"Conversation introuvable."});
   const {data,error}=await service.from("mon_nuage_conversation_invitations").select("id,invited_email,expires_at,accepted_at,revoked_at,created_at").eq("owner_id",user.id).eq("conversation_id",c.id).order("created_at",{ascending:false}).limit(50);if(error)throw error;return response(req,200,{ok:true,data:data??[]});
  }
  if(action==="revoke-invitation"){
   if(!validText(body.invitation_id,36))return response(req,400,{ok:false,error:"Invitation obligatoire."});
   const {data,error}=await service.from("mon_nuage_conversation_invitations").update({revoked_at:new Date().toISOString()}).eq("id",body.invitation_id).eq("owner_id",user.id).is("accepted_at",null).is("revoked_at",null).select("id").maybeSingle();if(error)throw error;if(!data)return response(req,404,{ok:false,error:"Invitation active introuvable."});return response(req,200,{ok:true,data});
  }
  if(action==="accept-invitation"){
   if(!validText(body.token,128))return response(req,400,{ok:false,error:"Lien d'invitation invalide."});
   if(!user.email||!user.email_confirmed_at)return response(req,403,{ok:false,error:"Une adresse e-mail vérifiée est nécessaire."});
   const tokenHash=await hashToken(body.token);
   const {data:invitation,error}=await service.from("mon_nuage_conversation_invitations").select("id,owner_id,conversation_id,invited_email,expires_at,accepted_at,accepted_by,revoked_at").eq("token_hash",tokenHash).maybeSingle();if(error)throw error;
   if(!invitation||invitation.revoked_at||new Date(invitation.expires_at).getTime()<Date.now())return response(req,404,{ok:false,error:"Invitation expirée, révoquée ou inconnue."});
   if(String(user.email).toLowerCase()!==invitation.invited_email)return response(req,403,{ok:false,error:"Cette invitation est réservée à l'adresse e-mail indiquée."});
   if(invitation.accepted_at&&invitation.accepted_by!==user.id)return response(req,409,{ok:false,error:"Cette invitation a déjà été utilisée."});
   const {data:c,error:ce}=await service.from("mon_nuage_conversations").select("id,owner_id,title,conversation_type").eq("id",invitation.conversation_id).eq("owner_id",invitation.owner_id).eq("source_app",APP).maybeSingle();if(ce)throw ce;if(!c)return response(req,404,{ok:false,error:"La conversation n'existe plus."});
   const {data:ownerAccess,error:ownerAccessError}=await service.from("app_access").select("app_id,managed_apps!inner(slug)").eq("user_id",c.owner_id).eq("managed_apps.slug",APP).maybeSingle();if(ownerAccessError)throw ownerAccessError;if(!ownerAccess)return response(req,500,{ok:false,error:"Accès Mon Nuage du propriétaire introuvable."});
   const {data:existingAccess,error:existingAccessError}=await service.from("app_access").select("id").eq("app_id",ownerAccess.app_id).eq("user_id",user.id).maybeSingle();if(existingAccessError)throw existingAccessError;
   if(!existingAccess){const {error:grantError}=await service.from("app_access").insert({app_id:ownerAccess.app_id,user_id:user.id,access_level:"viewer"});if(grantError&&grantError.code!=="23505")throw grantError;}
   const grants=["communications.read","communications.write"].map(service_scope=>({owner_id:user.id,app_slug:APP,service_scope,granted_by:c.owner_id,revoked_at:null}));
   const {error:grantError}=await service.from("app_service_permissions").upsert(grants,{onConflict:"owner_id,app_slug,service_scope"});if(grantError)throw grantError;
   const {data:existingParticipant,error:existingParticipantError}=await service.from("mon_nuage_conversation_participants").select("id").eq("conversation_id",c.id).eq("user_id",user.id).maybeSingle();if(existingParticipantError)throw existingParticipantError;
   if(!existingParticipant){
    const {error:pe}=await service.from("mon_nuage_conversation_participants").insert({owner_id:c.owner_id,conversation_id:c.id,user_id:user.id,contact_id:null,participant_role:"participant"});
    if(pe&&pe.code!=="23505")throw pe;
   }
   if(!invitation.accepted_at){const {error:ie}=await service.from("mon_nuage_conversation_invitations").update({accepted_at:new Date().toISOString(),accepted_by:user.id}).eq("id",invitation.id).is("accepted_at",null);if(ie)throw ie;}
   return response(req,200,{ok:true,data:{conversation:c}});
  }
  return response(req,400,{ok:false,error:"Action inconnue."});
 }catch(error){console.error("mon-nuage-messaging-hub",error);return response(req,500,{ok:false,error:"Opération de messagerie impossible."});}
});