const VERSION='kitora-shell-2.5-data-columns';
const MODEL_CACHE='kitora-models-2.0-642e07800294';
const BASE=new URL('./',self.location);
const SHELL=["./", "./index.html", "./style.css", "./expanded.css", "./app.js", "./catalog.js", "./engine.js", "./exports.js", "./utilities.js", "./icon.svg", "./icon-192.png", "./icon-512.png", "./manifest.webmanifest", "./huong-dan-ai.html", "./THIRD_PARTY_NOTICES.md", "./modules/background-editor.js", "./modules/background-engine.js", "./modules/background-math.js", "./modules/background-worker.js", "./modules/background.js", "./modules/data-business.js", "./modules/data-core.js", "./modules/data-documents.js", "./modules/data-qr.js", "./modules/data-tables.js", "./modules/data-transform.js", "./modules/dev-core.js", "./modules/dev-regex-worker.js", "./modules/document-common.js", "./modules/document-image.js", "./modules/document-pdf.js", "./modules/pdf-inline-review.js", "./modules/pdf-review.js", "./modules/documents.js", "./modules/media.js", "./modules/text-dev-calc.js", "./modules/background-editor.css"].map(p=>new URL(p,BASE).href);
async function cacheShell(){const cache=await caches.open(VERSION);for(const url of SHELL){const response=await fetch(url,{cache:'reload',credentials:'same-origin'});if(!response.ok||response.redirected)throw new Error('Không lưu được đầy đủ giao diện. Kiểm tra kết nối rồi thử lại.');await cache.put(url,response);}return{ready:true};}
self.addEventListener('install',event=>{event.waitUntil(cacheShell().then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith('phuckit-shell-')&&key!==VERSION)||(key.startsWith('phuckit-models-')&&key!==MODEL_CACHE))await caches.delete(key);await self.clients.claim();})());});
self.addEventListener('message',event=>{if(event.data?.type==='CACHE_SHELL')event.waitUntil(cacheShell().then(result=>event.ports[0]?.postMessage(result)).catch(error=>event.ports[0]?.postMessage({error:error.message})));});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==BASE.origin||url.pathname.includes('/api/')||url.pathname.includes('/downloads/')||url.pathname.includes('/cdn-cgi/'))return;
 const backgroundRoot=new URL('./optional-ai/background/',BASE);
 if(url.pathname.startsWith(backgroundRoot.pathname)){
  if(url.pathname===new URL('assets.json',backgroundRoot).pathname)return;
  event.respondWith((async()=>{
   try{
    const manifests=await caches.open('phuckit-background-manifest-v1');
    const saved=await manifests.match(new URL('assets.json',backgroundRoot).href);
    if(saved){
     const manifest=await saved.json();
     if(typeof manifest.version==='string'&&/^[a-zA-Z0-9._-]{1,120}$/.test(manifest.version)){
      const cache=await caches.open('phuckit-background-'+manifest.version);
      const cached=await cache.match(request);
      if(cached)return cached;
     }
    }
   }catch{}
   try{return await fetch(request);}catch{return new Response('Bộ Xóa nền AI chưa được lưu đầy đủ. Kết nối mạng và mở lại công cụ.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});}
  })());
  return;
 }
 const vendor=url.pathname.startsWith(new URL('./vendor/',BASE).pathname)||url.pathname.startsWith(new URL('./extra-vendor/',BASE).pathname);const shell=SHELL.includes(url.href);const navigation=request.mode==='navigate'&&(url.pathname===BASE.pathname||url.pathname===new URL('index.html',BASE).pathname);
 if(!vendor&&!shell&&!navigation)return;
 event.respondWith((async()=>{
  const activeCache=await caches.open(vendor?MODEL_CACHE:VERSION);
  const cached=await activeCache.match(navigation?new URL('index.html',BASE).href:request);
  if(cached)return cached;
  try{const response=await fetch(request);if(response.ok&&!response.redirected&&(!vendor||!(response.headers.get('content-type')||'').includes('text/html'))){const cache=await caches.open(vendor?MODEL_CACHE:VERSION);await cache.put(request,response.clone());}return response;}catch{if(navigation){const fallback=await activeCache.match(new URL('index.html',BASE).href);if(fallback)return fallback;}return new Response('Tài nguyên chưa được tải offline. Kết nối mạng và chọn Dùng offline.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});}
 })());
});
