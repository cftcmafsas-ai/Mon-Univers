import {portraitData,contactProperties,fieldName,values} from './contact-details.js?v=refresh22';
let library;
async function parser(){if(!library)library=import('https://unpkg.com/ical.js@2.2.1/dist/ical.min.js').then(m=>m.default).catch(error=>{library=null;throw error;});return library;}
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase().replace(/\s+/g,' ');
const phoneKey=value=>{let s=String(value||'').replace(/^tel:/i,'').replace(/[^0-9+]/g,'');if(s.startsWith('00'))s='+'+s.slice(2);return s;};
const unique=items=>{const seen=new Set();return items.filter(item=>{const key=JSON.stringify(item);if(seen.has(key))return false;seen.add(key);return true;});};
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const snapshot=c=>JSON.stringify([c.name,c.email,c.phone,c.avatar_data_url,c.contact_details]);
async function photoFrom(properties,warnings,name){
 const p=properties.find(item=>fieldName(item)==='photo');if(!p)return null;
 try{
 let value=String(p[3]||'');let mime='image/jpeg';
 if(/^data:/i.test(value)){const match=value.match(/^data:(image\/(?:jpeg|png|gif|webp|heic|heif));base64,([\s\S]+)$/i);if(!match)throw Error('Format de photo incorporée non pris en charge');mime=match[1];value=match[2];}
 else if(/^[a-z][a-z0-9+.-]*:/i.test(value)){throw Error('Photo distante non téléchargée automatiquement');}
 value=value.replace(/\s/g,'');if(value.length>12*1048576||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Photo trop volumineuse ou encodage non pris en charge');
 const binary=atob(value);const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return await portraitData(new Blob([bytes],{type:mime}));
 }catch(e){warnings.push(name+' — portrait non importé : '+e.message);return null;}
}
function matchContact(incoming,existing){
 if(incoming.uid){let byUid=existing.filter(c=>c.contact_details?.vcard_uid===incoming.uid);const own=incoming.uid.match(/^urn:uuid:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);if(!byUid.length&&own)byUid=existing.filter(c=>c.id===own[1].toLowerCase()&&!c.contact_details?.vcard_uid);if(byUid.length)return byUid;}
 const emails=new Set(incoming.properties.filter(p=>fieldName(p)==='email').flatMap(p=>p.slice(3)).flat(Infinity).map(normalize));
 const phones=new Set(incoming.properties.filter(p=>fieldName(p)==='tel').flatMap(p=>p.slice(3)).flat(Infinity).map(phoneKey));
 return existing.filter(c=>[c.email,...values(c,'email')].some(v=>v&&emails.has(normalize(v)))||[c.phone,...values(c,'tel')].some(v=>v&&phones.has(phoneKey(v))));
}
function payload(incoming,current){
 const previous=current?.contact_details||{};
 const details={...previous,vcard_properties:unique([...(previous.vcard_properties||[]),...(current?.email?[['email',{},'text',current.email]]:[]),...(current?.phone?[['tel',{},'text',current.phone]]:[]),...incoming.properties]),vcard_uid:incoming.uid||previous.vcard_uid||null,import_source:'vcard'};
 if(new TextEncoder().encode(JSON.stringify(details)).length>524288)throw Error('Informations trop volumineuses : fiche non importée');
 const first=name=>incoming.properties.find(p=>fieldName(p)===name)?.[3];
 const result={name:incoming.name,email:String(first('email')||current?.email||'')||null,phone:String(first('tel')||current?.phone||'').replace(/^tel:/i,'')||null,contact_details:details};
 if(incoming.portrait)result.avatar_data_url=incoming.portrait;
 return result;
}
export function installVcardSync({db,uid,book,upload,download,output,contacts}){
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 book.querySelector('h2').textContent='Importer, mettre à jour ou exporter le carnet';
 book.querySelector('p').textContent='Import vCard 3 ou 4 : portraits incorporés, e-mails, téléphones, sites, adresses et autres champs. Un nouvel import complète les fiches reconnues et ajoute les nouvelles ; il ne supprime pas les fiches absentes ni les anciennes valeurs non fournies.';
 const review=make('input');review.type='checkbox';review.checked=localStorage.getItem('vcard-review-default')!=='no';review.style.cssText='width:22px;height:22px;min-width:22px';const reviewLabel=make('label');reviewLabel.style.cssText='display:flex;gap:10px;align-items:center';reviewLabel.append(review,make('span','Afficher le récapitulatif avant d’appliquer les changements'));
 const reset=make('button','Réinitialiser le carnet de l’application…');reset.type='button';reset.className='btn danger';reset.onclick=()=>{const button=document.getElementById('reset-all-contacts');if(!button){output.textContent='Ouvrez Contacts puis Gérer les contacts pour réinitialiser le carnet.';return;}button.scrollIntoView({block:'center'});button.click();};book.insertBefore(reviewLabel,upload);book.append(reset);
 let busy=false;
 upload.onchange=async()=>{
 const file=upload.files[0];if(!file||busy)return;busy=true;upload.disabled=true;reset.disabled=true;let added=0,updated=0,unchanged=0,ambiguous=0,failed=0;const warnings=[];
 try{
 if(file.size>50*1048576)throw Error('Maximum : 50 Mo. Fractionnez le carnet si nécessaire.');
 output.textContent='Lecture locale du fichier vCard…';const ICAL=await parser();const text=await file.text();if(text.includes('\uFFFD'))throw Error('Encodage illisible : exportez le carnet en UTF-8.');
 const cards=text.match(/BEGIN:VCARD[\s\S]*?END:VCARD/gi)||[];if(!cards.length)throw Error('Aucune fiche vCard trouvée.');
 let existing=await contacts();const plans=[],seen=new Set(),targeted=new Map();
 for(let i=0;i<cards.length;i++){
 output.textContent='Lecture des fiches : '+(i+1)+' / '+cards.length;
 try{
 const parsed=ICAL.parse(cards[i]);if(!Array.isArray(parsed)||String(parsed[0]).toLowerCase()!=='vcard')throw Error('Structure vCard non reconnue');
 const all=parsed[1];const version=String(all.find(p=>fieldName(p)==='version')?.[3]||'');if(!['3.0','4.0'].includes(version))throw Error('Version '+version+' non prise en charge : exportez en vCard 3 ou 4');
 const name=String(all.find(p=>fieldName(p)==='fn')?.[3]||'').trim();if(!name)throw Error('Nom FN manquant');
 const properties=all.filter(p=>!['photo','version'].includes(fieldName(p)));const sourceUid=String(all.find(p=>fieldName(p)==='uid')?.[3]||'').trim();
 const portrait=await photoFrom(all,warnings,name);const incoming={name,properties,uid:sourceUid,portrait};const key=JSON.stringify(incoming);if(seen.has(key)){unchanged++;continue;}seen.add(key);
 const matches=matchContact(incoming,existing);
 if(matches.length>1){ambiguous++;warnings.push(name+' — plusieurs fiches correspondent, aucune mise à jour');continue;}
 const current=matches[0];
 if(current&&!(sourceUid&&current.contact_details?.vcard_uid===sourceUid)&&normalize(current.name)!==normalize(name)){ambiguous++;warnings.push(name+' — coordonnées partagées avec '+current.name+', vérification nécessaire');continue;}
 if(!current&&existing.some(c=>normalize(c.name)===normalize(name))){ambiguous++;warnings.push(name+' — nom déjà présent sans identifiant commun, aucune création');continue;}
 const next=payload(incoming,current);
 if(current&&JSON.stringify([current.name,current.email,current.phone,current.contact_details,current.avatar_data_url])===JSON.stringify([next.name,next.email,next.phone,next.contact_details,next.avatar_data_url||current.avatar_data_url])){unchanged++;continue;}
 const plan={incoming,current,base:current?snapshot(current):null,next,conflict:false};
 if(current&&targeted.has(current.id)){targeted.get(current.id).conflict=true;plan.conflict=true;ambiguous++;warnings.push(name+' — plusieurs versions différentes pour la même fiche, non appliquées');}
 else if(current)targeted.set(current.id,plan);
 plans.push(plan);
 }catch(e){failed++;warnings.push('Fiche '+(i+1)+' — '+e.message);}
 if((i&15)===15)await tick();
 }
 const active=plans.filter(p=>!p.conflict);const old=book.querySelector('[data-vcard-review]');old?.remove();const details=make('details');details.dataset.vcardReview='true';details.append(make('summary','Voir les changements et les avertissements'));
 for(const plan of active)details.append(make('p',(plan.current?'Mise à jour : ':'Ajout : ')+plan.incoming.name+(plan.incoming.portrait?' — avec portrait':'')));
 for(const warning of warnings)details.append(make('p',warning));book.append(details);
 if(review.checked&&active.length){details.open=true;const approved=await new Promise(resolve=>{const box=make('div');const yes=make('button','Appliquer '+active.length+' changement(s)');yes.type='button';yes.className='btn primary';const no=make('button','Annuler');no.type='button';no.className='btn';const finish=v=>{box.remove();resolve(v);};yes.onclick=()=>finish(true);no.onclick=()=>finish(false);box.append(yes,no);details.append(box);});if(!approved){output.textContent='Import annulé : aucun changement enregistré.';return;}}
 existing=await contacts();
 let appliedPlans=0;for(const plan of active){
 try{
 const matches=matchContact(plan.incoming,existing);
 if(plan.current){
 const fresh=existing.find(c=>c.id===plan.current.id);
 if(!fresh||snapshot(fresh)!==plan.base){ambiguous++;warnings.push(plan.incoming.name+' — fiche modifiée depuis la comparaison, non mise à jour');continue;}
 let query=db.from('photo_contacts').update(plan.next).eq('user_id',uid).eq('id',fresh.id).eq('name',fresh.name);query=fresh.contact_details==null?query.is('contact_details',null):query.eq('contact_details',JSON.stringify(fresh.contact_details));
 query=fresh.email===null?query.is('email',null):query.eq('email',fresh.email);query=fresh.phone===null?query.is('phone',null):query.eq('phone',fresh.phone);query=fresh.avatar_data_url==null?query.is('avatar_data_url',null):query.eq('avatar_data_url',fresh.avatar_data_url);
 const response=await query.select('*').single();if(response.error)throw response.error;existing=existing.map(c=>c.id===fresh.id?response.data:c);updated++;
 }else{
 if(matches.length||existing.some(c=>normalize(c.name)===normalize(plan.incoming.name))){ambiguous++;warnings.push(plan.incoming.name+' — fiche apparue depuis la comparaison, non créée');continue;}
 const response=await db.from('photo_contacts').insert({user_id:uid,...plan.next}).select('*').single();if(response.error)throw response.error;existing.push(response.data);added++;
 }
 }catch(e){failed++;warnings.push(plan.incoming.name+' — enregistrement non confirmé : '+e.message);}
 output.textContent=added+' ajouté(s), '+updated+' mis à jour…';if((++appliedPlans%20)===0)await tick();
 }
 output.textContent=added+' contact(s) ajouté(s), '+updated+' mis à jour, '+unchanged+' inchangé(s), '+ambiguous+' cas ambigu(s), '+failed+' échec(s). '+warnings.length+' avertissement(s). Aucun contact supprimé. Les photos non exportées ou non décodables ne sont pas inventées.';
 if(warnings.length)details.open=true;
 }catch(e){output.textContent='Import interrompu : '+e.message+' — '+added+' ajout(s), '+updated+' mise(s) à jour déjà enregistrés.';}
 finally{busy=false;upload.disabled=false;reset.disabled=false;upload.value='';window.dispatchEvent(new Event('contacts-updated'));}
 };
 download.textContent='Préparer le carnet complet (.zip contenant le .vcf)';
 download.onclick=async()=>{
 if(busy)return;busy=true;download.disabled=true;upload.disabled=true;reset.disabled=true;
 try{
 const ICAL=await parser(),list=await contacts();if(!list.length){output.textContent='Aucun contact à exporter.';return;}
 const cards=list.map(c=>{
 const properties=contactProperties(c).filter(p=>!['version','fn','photo','uid'].includes(fieldName(p)));properties.push(['uid',{},'text',c.contact_details?.vcard_uid||'urn:uuid:'+c.id]);
 if(c.email)properties.push(['email',{},'text',c.email]);if(c.phone)properties.push(['tel',{},'text',c.phone]);
 for(const link of c.profile_links||[])properties.push(['url',{},'uri',link.url]);
 const all=[['version',{},'text','3.0'],['fn',{},'text',c.name],...unique(properties)];
 if(c.avatar_data_url?.startsWith('data:image/jpeg;base64,'))all.push(['photo',{encoding:'b',type:'JPEG'},'binary',c.avatar_data_url.split(',')[1]]);
 return ICAL.stringify(['vcard',all,[]]);
 });
 const text=cards.map(c=>c.trim()).join('\r\n')+'\r\n';
 const count=(text.match(/^BEGIN:VCARD\r?$/gm)||[]).length;
 if(count!==list.length||(text.match(/^END:VCARD\r?$/gm)||[]).length!==count)throw Error('Export incomplet : aucun téléchargement proposé');
 for(const [index,card] of cards.entries()){if(String(ICAL.parse(card)[0]).toLowerCase()!=='vcard')throw Error('Fiche invalide');if((index&31)===31)await tick();}
 const enc=new TextEncoder(),name=enc.encode('contacts-complets.vcf'),data=enc.encode(text);
 const crcTable=new Uint32Array(256);for(let n=0;n<256;n++){let value=n;for(let bit=0;bit<8;bit++)value=(value>>>1)^((value&1)?0xedb88320:0);crcTable[n]=value>>>0;}let crc=0xffffffff;for(let offset=0;offset<data.length;offset+=1048576){const end=Math.min(offset+1048576,data.length);for(let i=offset;i<end;i++)crc=crcTable[(crc^data[i])&255]^(crc>>>8);output.textContent=count+' fiches préparées — intégrité du ZIP : '+Math.round(end/data.length*100)+' %';await tick();}crc=(crc^0xffffffff)>>>0;
 const local=new Uint8Array(30+name.length),lv=new DataView(local.buffer);
 lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(12,33,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);local.set(name,30);
 const central=new Uint8Array(46+name.length),cv=new DataView(central.buffer);
 cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(14,33,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);central.set(name,46);
 const footer=new Uint8Array(22),fv=new DataView(footer.buffer);
 fv.setUint32(0,0x06054b50,true);fv.setUint16(8,1,true);fv.setUint16(10,1,true);fv.setUint32(12,central.length,true);fv.setUint32(16,local.length+data.length,true);
 const blob=new Blob([local,data,central,footer],{type:'application/zip'});
 const old=book.querySelector('[data-export-package]');if(old){URL.revokeObjectURL(old.dataset.url);old.remove();}
 const panel=make('div');panel.dataset.exportPackage='true';panel.dataset.url=URL.createObjectURL(blob);
 const link=make('a','Télécharger le carnet complet — '+count+' fiches (.zip)');link.className='btn';link.href=panel.dataset.url;link.download='contacts-complets.zip';panel.append(link);
 const file=new File([blob],'contacts-complets.zip',{type:'application/zip'});
 if(navigator.canShare&&navigator.canShare({files:[file]})){const share=make('button','Partager / Enregistrer le carnet complet');share.type='button';share.className='btn';share.onclick=async()=>{try{await navigator.share({files:[file]});output.textContent=count+' fiches transmises au menu de partage. Vérifiez le ZIP dans Fichiers.';}catch(e){output.textContent='Partage non terminé. Le lien de téléchargement reste disponible.';}};panel.append(share);}
 panel.append(make('p','Le ZIP contient le carnet complet dans contacts-complets.vcf. Aucun contact modifié.'));book.append(panel);
 output.textContent=count+' fiches préparées et structure vCard contrôlée. Téléchargez le ZIP ci-dessous. Enregistrement sur votre appareil non confirmé.';

 }catch(e){output.textContent='Export impossible : '+e.message;}finally{busy=false;download.disabled=false;upload.disabled=false;reset.disabled=false;}
 };
}