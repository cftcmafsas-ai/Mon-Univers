let ready;
function libraries(){
 if(!ready)ready=(async()=>{
  importScripts('https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/full.umd.js');
  self.Module={locateFile:path=>new URL(path,'https://docs.opencv.org/4.13.0/').href};
  importScripts('https://docs.opencv.org/4.13.0/opencv.js');
  let engine=self.cv;
  if(engine&&typeof engine.then==='function')engine=await engine;
  const start=Date.now();
  while(!engine?.Mat){if(Date.now()-start>90000)throw Error('OpenCV non initialisé après 90 secondes');await new Promise(r=>setTimeout(r,100));engine=self.cv;if(engine&&typeof engine.then==='function')engine=await engine;}
  return engine;
 })();
 return ready;
}
function fingerprint(data){
 const values=[];
 for(let v=0;v<8;v++)for(let u=0;u<8;u++){
  let sum=0;
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)sum+=data[y*32+x]*Math.cos((2*x+1)*u*Math.PI/64)*Math.cos((2*y+1)*v*Math.PI/64);
  values.push(sum);
 }
 const sorted=values.slice(1).sort((a,b)=>a-b);const median=sorted[31];
 return values.map((v,i)=>i&&v>median?'1':'0').join('');
}
function distance(a,b){let n=0;for(let i=0;i<64;i++)n+=a[i]!==b[i];return n;}
self.onmessage=async({data:m})=>{
 try{
  const cv=await libraries();
  if(m.type==='init'){postMessage({id:m.id,result:{ready:true}});return;}
  const image=new ImageData(new Uint8ClampedArray(m.rgba),m.width,m.height);
  const src=cv.matFromImageData(image),gray=new cv.Mat(),small=new cv.Mat();
  let result;
  try{
   cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);
   cv.resize(gray,small,new cv.Size(32,32),0,0,cv.INTER_AREA);
   let sum=0,squares=0,n=0;
   for(let y=1;y<gray.rows-1;y++)for(let x=1;x<gray.cols-1;x++){
    const k=y*gray.cols+x;
    const value=gray.data[k-1]+gray.data[k+1]+gray.data[k-gray.cols]+gray.data[k+gray.cols]-4*gray.data[k];
    sum+=value;squares+=value*value;n++;
   }
   const digest=await crypto.subtle.digest('SHA-256',m.bytes);
   const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
   let meta={},metadataStatus='Lues';
   try{meta=await self.exifr.parse(m.bytes,{pick:['DateTimeOriginal','Make','Model','Software','Orientation'],gps:false})||{};if(!Object.keys(meta).length)metadataStatus='Absentes ou non prises en charge';}catch(e){metadataStatus='Métadonnées illisibles : '+e.message;}
   result={hash,phash:fingerprint(small.data),sharpness:n?Math.max(0,squares/n-(sum/n)**2):0,meta,metadataStatus};
  }finally{src.delete();gray.delete();small.delete();}
  postMessage({id:m.id,result});
 }catch(e){postMessage({id:m.id,error:String(e.message||e)});}
};