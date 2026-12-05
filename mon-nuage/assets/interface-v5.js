
const root=document.documentElement;
const palettes=['nature','turquoise','mint','sky','sand','lavender'];
function applyPalette(value){root.dataset.mdPalette=palettes.includes(value)?value:'nature';}
try{applyPalette(localStorage.getItem('md-palette-nature25')||'nature');}catch{applyPalette('nature');}
document.body.classList.add('md-interface');
const page=location.pathname.split('/').pop()||'index.html';
const main=document.querySelector('main');
const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
function navigation(entries){if(!main)return;const nav=node('nav');nav.className='md-page-nav';nav.setAttribute('aria-label','Rubriques de la page');for(const [label,href] of entries){const a=node('a',label);a.href=href;nav.append(a);}if(['files.html','collections.html','collection.html'].includes(page)){const tools=document.getElementById('page-tools');if(tools)tools.insertBefore(nav,tools.querySelector('[data-storage-options]'));else main.append(nav);}else main.prepend(nav);}
if(page==='duplicates.html')navigation([['Copies identiques','#exact-photos'],['Versions ressemblantes','#local-photo-comparison'],['Réglages','settings.html#analysis-settings']]);
if(page==='duplicates.html'){const scan=document.getElementById('scan');const panel=scan?.closest('section');if(panel)panel.id='exact-photos';const local=document.getElementById('local-photo-comparison');if(panel&&local)panel.after(local);}
if(page==='files.html')navigation([['Ajouter','add.html'],['Collections','collections.html'],['Photos en double','duplicates.html']]);
if(page==='collections.html'||page==='collection.html')navigation([['Toutes les collections','collections.html'],['Classement automatique','analysis.html'],['Contacts','contacts.html'],['Fichiers','files.html']]);
if(page==='add.html'){navigation([['Mes fichiers','files.html'],['Réglages des transferts','settings.html#transfer-settings']]);const hint=node('p','Le nombre d’envois simultanés est réglable dans Paramètres. Gardez cette page ouverte pendant l’envoi. Aucun gain de débit ni transfert après fermeture n’est garanti.');main?.prepend(hint);}
if(page==='settings.html'&&main){const section=node('section');section.className='panel';section.id='transfer-settings';section.append(node('h2','Transferts'));const status=node('p');status.setAttribute('role','status');const transfer=node('label','Fichiers envoyés simultanément');const count=node('select');for(const [v,title] of [[1,'1 — connexion fragile'],[3,'3 — équilibré, par défaut'],[6,'6 — parallèle renforcé']]){const o=node('option',title);o.value=v;count.append(o);}let saved='3';try{saved=localStorage.getItem('md-upload-concurrency')||'3';}catch{}count.value=['1','3','6'].includes(saved)?saved:'3';count.onchange=()=>{try{localStorage.setItem('md-upload-concurrency',count.value);status.textContent='Réglage appliqué au prochain lancement d’une file d’envoi.';}catch{status.textContent='Enregistrement impossible.';}};transfer.append(count);section.append(transfer,node('p','Ces préférences sont locales à ce navigateur. Six transferts ne garantissent pas un meilleur débit. Les limites de taille et de stockage du serveur restent inchangées. Le mode sombre existant reste disponible séparément.'),status);main.prepend(section);
const categories=[['Compte et sécurité',['Mon profil','Sécurité']],['Présentation et accueil',['Apparence','Personnaliser À portée de main','Personnalisation de la présentation']],['Installation',['Installer Mon nuage']]];
for(const [title,titles] of categories){const sections=[...main.querySelectorAll(':scope > section.panel')].filter(s=>titles.includes(s.querySelector('h2')?.textContent));if(!sections.length)continue;const details=node('details');details.className='md-settings-group';details.open=true;details.append(node('summary',title));sections[0].before(details);details.append(...sections);}}

if(page==='index.html'){
  const destinations=new Map([
    ['https://headless-zlqlgqkfrnz-guerrisseur-140b.wix-site-host.com/','https://guerisseur-de-lame.rodolphetorres.workers.dev'],
    ['https://headless-jzsfhrdevmx-guerrisseur-140b.wix-site-host.com/','https://ma-gestion-web.rodolphetorres.workers.dev'],
    ['https://headless-ujizxddugul-guerrisseur-140b.wix-site-host.com/','https://bleu-pro.rodolphetorres.workers.dev']
  ]);
  for(const link of document.querySelectorAll('.duo a[href],#other-spaces a[href]')){
    const destination=destinations.get(link.href);
    if(destination)link.href=destination;
  }
  const creativeUrl='https://espace-creatif.rodolphetorres.workers.dev';
  const list=document.querySelector('.duo-list');
  if(list&&!list.querySelector('a[href="'+creativeUrl+'"]')){
    const item=node('div');item.className='duo-item';
    const link=node('a','Accéder');link.className='duo-btn';link.href=creativeUrl;
    item.append(node('b','Espace Créatif'),node('span','Découvrir mon espace créatif.'),link);list.append(item);
  }
  document.getElementById('other-spaces')?.remove();
  (function(){
    if(document.getElementById('pastel-theme-toggle'))return;
    const themes=[
      ['ciel','Vert naturel','#F8F7F2','#FFFEFA','#304638','#657363','#40624D','#E6EEE5','#E2E5D9'],
      ['azur','Bleu azur','#f4f7ff','#fcfdff','#46557a','#7c88a8','#cdd9f7','#e6edfc','#e2e8f6'],
      ['perle','Gris perle','#f8f8fa','#fefefe','#55575f','#85878f','#dcdde3','#eeeef2','#e8e8ec'],
      ['rose','Rose poudré','#fff8f9','#fffafb','#684c56','#987b85','#f0d0d9','#faeaef','#f4e6eb'],
      ['lavande','Lavande','#faf8ff','#fdfbff','#594f70','#887e9e','#ddd3f1','#f1ebfa','#efe9f5'],
      ['menthe','Menthe','#f5fcf9','#fbfffd','#45665a','#78978a','#d2ece0','#eaf7f1','#e6f3ed'],
      ['peche','Pêche','#fff9f5','#fffdfb','#76584a','#a08070','#f7dbca','#fceee6','#f6ebe4'],
      ['vanille','Jaune vanille','#fffdf4','#fffef8','#6b6245','#958a68','#f5ebc6','#faf5e1','#f3eedd']
    ];
    const key='pastel-theme-v1';
    const style=node('style');style.id='pastel-theme-styles';
    style.textContent=`
body{background:var(--site-bg)!important;color:var(--site-text)!important;transition:background .2s,color .2s;--bg:var(--site-bg);--card:var(--site-card);--tx:var(--site-text);--text:var(--site-text);--mu:var(--site-muted);--muted:var(--site-muted);--bd:var(--site-border);--border:var(--site-border);--line:var(--site-border);--p1:var(--site-soft);--p2:var(--site-soft);--p3:var(--site-accent);--accent:var(--site-accent);--primary:var(--site-accent);--soft:var(--site-soft);--ac:var(--site-accent);--dk:var(--site-text)}
header,footer,.hero,.feature-card,.box,.c,.card,.duo-card,.spaces-card,.color-system,main,.modal-card,.panel{background-color:var(--site-card)!important;color:var(--site-text)!important;border-color:var(--site-border)!important}
h1,h2,h3,h4,p,label,li,small,strong,b{color:inherit}p,.muted,.sub,footer{color:var(--site-muted)!important}
a{color:var(--site-text)}.btn,button,.button,.space-btn,.duo-btn{background:var(--site-accent)!important;color:#fff!important;border-color:var(--site-border)!important}
.cta .primary,.closing .primary,.duo-btn,.md-account-fab,.md-account-actions a,.md-account-actions a+a{background:linear-gradient(135deg,var(--site-soft),var(--site-accent))!important;color:var(--site-text)!important;border:1px solid var(--site-border)!important;box-shadow:0 6px 16px rgba(48,70,56,.16)!important}
.md-account-fab span{background:#f5e5dc!important;color:#8a6957!important}
.cta .primary:hover,.closing .primary:hover,.duo-btn:hover,.md-account-fab:hover,.md-account-actions a:hover{background:linear-gradient(135deg,var(--site-accent),var(--site-soft))!important;color:var(--site-text)!important;filter:none!important}
nav a,.ck{background:var(--site-soft)!important;color:var(--site-text)!important}
input,textarea,select{background:var(--site-card)!important;color:var(--site-text)!important;border-color:var(--site-border)!important}
#pastel-theme-panel{position:fixed;right:86px;bottom:84px;z-index:10015;width:min(330px,calc(100vw - 112px));box-sizing:border-box;padding:0;overflow:hidden;background:linear-gradient(145deg,var(--site-card),var(--site-soft));color:var(--site-text);border:1px solid var(--site-border);border-radius:22px;box-shadow:0 18px 48px rgba(48,70,56,.2);font:14px/1.45 system-ui,sans-serif}
#pastel-theme-panel .pt-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;background:linear-gradient(110deg,var(--site-soft),var(--site-card));border-bottom:1px solid var(--site-border)}
#pastel-theme-panel .pt-title{font:700 17px/1.25 system-ui,sans-serif;margin:0;color:var(--site-text)}
#pastel-theme-panel .pt-subtitle{margin:3px 0 0;font-size:12px;color:var(--site-muted)}
#pastel-theme-panel .pt-close{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;padding:0;border:1px solid var(--site-border);border-radius:50%;background:var(--site-card)!important;color:var(--site-text)!important;font-size:22px;line-height:1;cursor:pointer}
#pastel-theme-panel .pt-body{padding:13px 15px 15px}
#pastel-theme-panel .pt-colors{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
#pastel-theme-panel .pt-colors button{display:flex;align-items:center;gap:9px;min-height:44px;width:100%;padding:8px 10px;border:1px solid var(--site-border);border-radius:13px;background:var(--site-card)!important;color:var(--site-text)!important;font:600 12px system-ui,sans-serif;cursor:pointer;transition:transform .15s,box-shadow .15s}
#pastel-theme-panel .pt-colors button:hover{transform:translateY(-1px);box-shadow:0 5px 12px rgba(48,70,56,.09)}
#pastel-theme-panel button[aria-pressed=true]{outline:2px solid var(--site-accent);outline-offset:1px;background:var(--site-soft)!important}
#pastel-theme-panel i{display:block;width:23px;height:23px;flex:none;border-radius:50%;border:1px solid rgba(0,0,0,.09);box-shadow:inset 0 0 0 3px rgba(255,255,255,.32)}
#pastel-theme-panel .pt-reset{display:block;width:100%;margin-top:12px;padding:9px 12px;border:1px solid var(--site-border);border-radius:999px;background:var(--site-soft)!important;color:var(--site-text)!important;font:650 12px system-ui,sans-serif;cursor:pointer}
#pastel-theme-toggle{position:fixed;right:86px;bottom:18px;z-index:10010;display:grid;place-items:center;width:54px;height:54px;padding:0;border:1px solid var(--site-border);border-radius:50%;background:linear-gradient(135deg,var(--site-soft),var(--site-accent))!important;color:var(--site-text)!important;font-size:23px;box-shadow:0 10px 28px rgba(48,70,56,.18);cursor:pointer}
@media(max-width:760px){#pastel-theme-toggle{right:74px;bottom:16px;width:50px;height:50px}#pastel-theme-panel{right:74px;bottom:76px;width:min(310px,calc(100vw - 92px));}}
#pastel-theme-panel[hidden]{display:none!important}`;
    document.head.append(style);
    const panel=node('aside');panel.id='pastel-theme-panel';panel.hidden=true;panel.setAttribute('aria-label','Choisir une couleur pastel');
    const toggle=node('button','🎨');toggle.id='pastel-theme-toggle';toggle.type='button';toggle.setAttribute('aria-label','Ouvrir les couleurs pastel');toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');
    function show(open){panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));}
    const head=node('div');head.className='pt-head';
    const heading=node('div');const title=node('p','Choisissez votre ambiance');title.className='pt-title';const subtitle=node('p','Une palette douce pour votre espace');subtitle.className='pt-subtitle';heading.append(title,subtitle);
    const close=node('button','×');close.className='pt-close';close.type='button';close.setAttribute('aria-label','Fermer les couleurs');close.onclick=()=>show(false);head.append(heading,close);
    const body=node('div');body.className='pt-body';
    const grid=node('div');grid.className='pt-colors';
    function apply(id){const p=themes.find(x=>x[0]===id)||themes[0];['bg','card','text','muted','accent','soft','border'].forEach((name,i)=>root.style.setProperty('--site-'+name,p[i+2]));try{localStorage.setItem(key,p[0]);}catch{}grid.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===p[0])));}
    for(const p of themes){const b=node('button');b.type='button';b.dataset.theme=p[0];b.setAttribute('aria-label',p[1]);b.setAttribute('aria-pressed','false');const dot=node('i');dot.style.background=p[6];b.append(dot,node('span',p[1]));b.onclick=()=>apply(p[0]);grid.append(b);}
    const reset=node('button','Rétablir la couleur d’origine');reset.className='pt-reset';reset.type='button';reset.onclick=()=>apply('ciel');
    body.append(grid,reset);panel.append(head,body);document.body.append(panel,toggle);
    toggle.onclick=()=>show(panel.hidden);
    document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&e.target!==toggle)show(false);});
    document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){show(false);toggle.focus();}});
    let saved='ciel';try{saved=localStorage.getItem(key)||'ciel';}catch{}apply(saved);
  })();
}

if(page==='index.html'){
  const header=document.querySelector('header.header');
  const identity=header?.querySelector('.identity');
  if(header&&identity){
    header.classList.add('md-landing-header');

  }
}
