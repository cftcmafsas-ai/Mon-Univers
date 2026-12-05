export function fieldName(property){return String(property?.[0]||'').split('.').pop().toLowerCase();}
export function contactProperties(contact,depth=0){
 const details=contact.contact_details||{};
 let properties=Array.isArray(details.vcard_properties)?details.vcard_properties:[];
 if(depth<4&&Array.isArray(details.merged_contact_records))for(const source of details.merged_contact_records){properties=properties.concat(contactProperties(source,depth+1));if(source.email)properties.push(['email',{},'text',source.email]);if(source.phone)properties.push(['tel',{},'text',source.phone]);}
 return properties;
}
export function values(contact,name){return [...new Set(contactProperties(contact).filter(p=>fieldName(p)===name).flatMap(p=>p.slice(3)).flat(Infinity).map(String).filter(Boolean))];}
export async function portraitData(blob){
 if(blob.size>8*1048576)throw Error('Portrait de plus de 8 Mo : choisissez une image plus petite.');
 const url=URL.createObjectURL(blob),image=new Image();
 try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Décodage du portrait trop long')),20000);image.onload=()=>{clearTimeout(timer);resolve();};image.onerror=()=>{clearTimeout(timer);reject(Error('Portrait non décodable par ce navigateur'));};image.src=url;});
 if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>40000000)throw Error('Portrait trop grand ou invalide');
 const scale=Math.min(1,256/Math.max(image.naturalWidth,image.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',0.82);canvas.width=canvas.height=1;if(data.length>180000)throw Error('Portrait trop volumineux après réduction');return data;
 }finally{image.src='';URL.revokeObjectURL(url);}
}
export function showContactDetails({db,uid,contact,root}){
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const section=make('section');section.className='panel';const portrait=make('img');portrait.alt='Portrait de '+contact.name;portrait.style.cssText='width:110px;height:110px;object-fit:cover;border-radius:50%';portrait.hidden=!contact.avatar_data_url;if(contact.avatar_data_url)portrait.src=contact.avatar_data_url;
 const input=make('input');input.type='file';input.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';input.setAttribute('aria-label','Choisir la photo de ce contact');const status=make('p');status.setAttribute('role','status');
 section.append(make('h3','Portrait et informations du contact'),portrait,make('label','Choisir ou remplacer le portrait'),input,status);
 input.onchange=async()=>{const file=input.files[0];if(!file)return;input.disabled=true;try{const data=await portraitData(file);const response=await db.from('photo_contacts').update({avatar_data_url:data}).eq('user_id',uid).eq('id',contact.id).select('id').single();if(response.error)throw response.error;contact.avatar_data_url=data;portrait.src=data;portrait.hidden=false;status.textContent='Portrait enregistré dans votre compte.';window.dispatchEvent(new Event('contacts-updated'));}catch(e){status.textContent='Portrait non enregistré : '+e.message;}finally{input.disabled=false;input.value='';}};
 const details=make('details');details.append(make('summary','Toutes les coordonnées et informations importées'));
 const seen=new Set();const all=[...(contact.email?[['email',{},'text',contact.email]]:[]),...(contact.phone?[['tel',{},'text',contact.phone]]:[]),...contactProperties(contact)];
 const labels={email:'E-mail',tel:'Téléphone',url:'Site Internet',adr:'Adresse',org:'Organisation',title:'Fonction',note:'Note',bday:'Anniversaire',anniversary:'Date importante',nickname:'Surnom'};
 for(const p of all){const key=fieldName(p);if(['version','fn','n','uid','photo'].includes(key))continue;const value=p.slice(3).flat(Infinity).map(v=>typeof v==='object'?JSON.stringify(v):String(v)).filter(Boolean).join(' · ');if(!value||seen.has(key+'|'+value))continue;seen.add(key+'|'+value);details.append(make('p',(labels[key]||key)+' : '+value));}
 if(!seen.size)details.append(make('p','Aucune information complémentaire importée.'));
 section.append(details);root.prepend(section);
}