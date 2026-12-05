(function(){
  "use strict";
  var URL="https://lsvfgknxxbhpsgptfxwt.supabase.co",KEY="sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM",ENDPOINT=URL+"/functions/v1/mail-hub";
  function start(){
    var client=window.mgClient;
    if(!client&&window.supabase&&window.supabase.createClient)client=window.supabase.createClient(URL,KEY,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    if(!client)return;
    client.auth.getSession().then(async function(result){
      var session=result.data&&result.data.session;if(!session)return;
      var headers={"Content-Type":"application/json","apikey":KEY,"Authorization":"Bearer "+session.access_token};
      async function call(action,extra){var response=await fetch(ENDPOINT,{method:"POST",headers:headers,body:JSON.stringify(Object.assign({action:action},extra||{}))});var data=await response.json();if(!response.ok)throw new Error(data.error||"service indisponible");return data;}
      var accountData=await call("accounts"),accounts=accountData.accounts||[];
      for(var i=0;i<accounts.length;i++){var account=accounts[i];if(account.connection_status==="connected"&&(account.provider==="gmail"||account.provider==="microsoft")){try{await call("sync",{connection_id:account.id});}catch(error){console.warn("Synchronisation de la boîte",error);}}}
      var messageData=await call("messages",{limit:1}),messages=messageData.messages||[];
      var panel=document.getElementById("central-mail-sync");if(!panel){panel=document.createElement("aside");panel.id="central-mail-sync";document.body.appendChild(panel);}
      panel.style.cssText="position:fixed;z-index:90;right:14px;bottom:calc(82px + env(safe-area-inset-bottom,0px));max-width:min(330px,calc(100vw - 28px));padding:12px 15px;border:1px solid rgba(255,53,212,.7);border-radius:16px;background:rgba(255,255,255,.92);color:#38405e;box-shadow:0 8px 30px rgba(110,75,150,.16);backdrop-filter:blur(16px);font:12px/1.5 system-ui,sans-serif";
      var title=document.createElement("strong");title.textContent="Messagerie centralisée Mon Univers";
      var info=document.createElement("div");info.textContent=accounts.length+" adresse(s) partagée(s) · "+messages.length+" aperçu de message disponible";
      var link=document.createElement("a");link.href="https://mon-univers.rodolphetorrestirado.com/messagerie.html";link.textContent="Ouvrir la messagerie";link.style.cssText="display:inline-block;margin-top:5px;color:#8a3c9b;font-weight:700";
      panel.replaceChildren(title,info,link);
    }).catch(function(error){console.warn("Messagerie centrale non chargée",error);});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();