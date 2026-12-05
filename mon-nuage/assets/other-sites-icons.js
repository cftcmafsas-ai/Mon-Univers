(() => {
 const shapes={
 spirituel:[['M32 10c7 9 12 16 12 23a12 12 0 0 1-24 0c0-7 5-14 12-23z','md-site-soft'],['M32 26c4 5 6 9 6 13a6 6 0 0 1-12 0c0-4 2-8 6-13z','md-site-accent'],['M32 10c7 9 12 16 12 23a12 12 0 0 1-24 0c0-7 5-14 12-23z','md-site-line']],
 bleupro:[['M32 32m-20 0a20 20 0 1 0 40 0a20 20 0 1 0-40 0','md-site-soft'],['M22 24a14 14 0 0 1 20 0 M22 40a14 14 0 0 0 20 0 M32 12v40 M12 32h40','md-site-line'],['M20 20h.1 M44 20h.1 M20 44h.1 M44 44h.1 M32 12h.1','md-site-accent']],
 gestion:[['M10 14h44v36H10z','md-site-soft'],['M10 14h44v8H10z','md-site-accent'],['M28 30c4-6 10-8 16-6-1 6-6 10-12 10h-4z','md-site-accent2'],['M10 14h44v36H10z M10 22h44 M18 18h.1 M25 18h.1 M32 18h.1','md-site-line']]
 };
 function kind(text){const value=(text||'').trim().toLowerCase();if(value.includes('guérisseur')||value.includes('guerisseur'))return 'spirituel';if(value.includes('bleu pro'))return 'bleupro';if(value.includes('ma gestion'))return 'gestion';return null;}
 function update(){
 const title=document.getElementById('other-spaces-title');if(!title)return;
 const grid=title.nextElementSibling;if(!grid)return;
 for(const link of grid.querySelectorAll(':scope > a')){
 const name=kind(link.textContent);
 if(!name)continue;
 if(link.dataset.mdSiteIcon===name&&link.querySelector('.md-site-icon'))continue;
 link.querySelector('.md-site-icon')?.remove();
 const icon=document.createElement('span');icon.className='md-site-icon';icon.setAttribute('aria-hidden','true');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('focusable','false');
 shapes[name].forEach(([d,className])=>{const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);path.setAttribute('class',className);svg.append(path);});
 icon.append(svg);link.prepend(icon);link.dataset.mdSiteIcon=name;
 }
 }
 update();new MutationObserver(update).observe(document.body,{childList:true,subtree:true});
})();