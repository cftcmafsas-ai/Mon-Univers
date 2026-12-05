(function(){
var SUPABASE_URL="https://lsvfgknxxbhpsgptfxwt.supabase.co";
var SUPABASE_KEY="sb_publishable_EOu9Iteyr3zDCkWOMGzSUA_-6SM04ZM";
var SITE_KEY="mes-documents";
var client=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
var buttons=Array.prototype.slice.call(document.querySelectorAll(".color-preference .swatch"));
var status=document.getElementById("color-status");
function applyColor(color){document.documentElement.style.setProperty("--primary",color);document.documentElement.style.setProperty("--primary2","color-mix(in srgb, "+color+" 70%, black)");var addBtn=document.querySelector(".dashboard-add");if(addBtn){addBtn.style.setProperty("background",color,"important");}var activeNav=document.querySelector(".bottomnav a.active");if(activeNav){activeNav.style.setProperty("color",color,"important");}buttons.forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.color===color))});}
function setStatus(t){status.textContent=t;}
async function loadPreference(){var r=await client.auth.getUser();var user=r.data.user;if(!user){setStatus("Connecte-toi pour enregistrer une couleur.");return;}var res=await client.from("site_color_preferences").select("circle_color").eq("user_id",user.id).eq("site_key",SITE_KEY).maybeSingle();if(res.error){setStatus("Erreur de lecture : "+res.error.message);return;}if(res.data&&res.data.circle_color){applyColor(res.data.circle_color);setStatus("Couleur enregistrée : "+res.data.circle_color);}else{setStatus("Aucune couleur enregistrée pour ce site.");}}
async function savePreference(color){var r=await client.auth.getUser();var user=r.data.user;if(!user){setStatus("Connecte-toi pour enregistrer une couleur.");return;}applyColor(color);setStatus("Enregistrement…");var res=await client.from("site_color_preferences").upsert({user_id:user.id,site_key:SITE_KEY,circle_color:color},{onConflict:"user_id,site_key"});if(res.error){setStatus("Erreur d’enregistrement : "+res.error.message);return;}setStatus("Couleur enregistrée : "+color);}
buttons.forEach(function(b){b.addEventListener("click",function(){savePreference(b.dataset.color);});});
loadPreference();
})();