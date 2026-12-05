import { centralAuth, requireMonNuageUser } from './central-auth.js?v=7';

let userPromise;
async function user(){
 if(!userPromise)userPromise=requireMonNuageUser();
 return userPromise;
}
export async function loadCentralPreferences(){
 const current=await user();
 const {data,error}=await centralAuth.from('app_preferences').select('preference_key,value').eq('owner_id',current.id).eq('app_slug','mon-nuage');
 if(error)throw error;
 const values=Object.create(null);
 for(const row of data||[])values[row.preference_key]=row.value;
 return values;
}
export async function saveCentralPreference(key,value){
 const current=await user();
 const {error}=await centralAuth.from('app_preferences').upsert({owner_id:current.id,app_slug:'mon-nuage',preference_key:key,value},{onConflict:'owner_id,app_slug,preference_key'});
 if(error)throw error;
 return true;
}
export async function removeCentralPreference(key){
 const current=await user();
 const {error}=await centralAuth.from('app_preferences').delete().eq('owner_id',current.id).eq('app_slug','mon-nuage').eq('preference_key',key);
 if(error)throw error;
 return true;
}
