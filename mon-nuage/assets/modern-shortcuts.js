(() => {
 const shapes={
 files:['M8 20h19l7 7h22v25H8z','M9 20v-7h17l7 7 M8 28h48'],
 collections:['M12 12h36v34H12z','M20 20h36v34H20z M25 43l9-10 7 7 5-5 6 8 M42 28h.1'],
 contacts:['M15 10h36v45H15z','M15 10h36v45H15z M9 19h11 M9 32h11 M9 45h11 M29 25a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M24 47a11 10 0 0 1 22 0'],
 favorites:['M32 8l7 15 17 2-12 12 3 18-15-9-15 9 3-18L8 25l17-2z','M32 8l7 15 17 2-12 12 3 18-15-9-15 9 3-18L8 25l17-2z'],
 duplicates:['M10 10h31v31H10z','M10 10h31v31H10z M23 23h31v31H23z'],
 add:['M10 10h44v44H10z','M32 20v24 M20 32h24'],
 settings:['M32 12a20 20 0 1 0 0 40a20 20 0 1 0 0-40','M32 24a8 8 0 1 0 0 16a8 8 0 1 0 0-16 M32 6v8 M32 50v8 M6 32h8 M50 32h8']
 };
 function kind(href){const url=new URL(href,location.href);if(url.hash==='#favorites')return 'favorites';const page=url.pathname.split('/').pop();return ({'files.html':'files','collections.html':'collections','contacts.html':'contacts','duplicates.html':'duplicates','add.html':'add','settings.html':'settings'})[page]||'files';}
 function update(){
 const grid=document.querySelector('.dashboard-shortcuts .shortcut-grid');if(!grid)return;
 for(const link of grid.querySelectorAll('a')){
 const name=kind(link.getAttribute('href')||'home.html');
 if(link.dataset.mdModern===name&&link.querySelector('.md-modern-icon'))continue;
 link.querySelector('.md-modern-icon')?.remove();
 const icon=document.createElement('span');icon.className='md-modern-icon';icon.setAttribute('aria-hidden','true');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('focusable','false');
 shapes[name].forEach((d,index)=>{const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);path.setAttribute('class',index===0?'md-modern-soft':'md-modern-line');svg.append(path);});
 icon.append(svg);link.prepend(icon);link.dataset.mdModern=name;
 }
 }
 const section=document.querySelector('.dashboard-shortcuts');if(!section)return;
 update();new MutationObserver(update).observe(section,{childList:true,subtree:true});
})();