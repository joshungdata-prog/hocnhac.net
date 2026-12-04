const CACHE='hocnhac-platform-v10-14';
const STATIC=['./offline.html','./assets/icons/icon-192.png','./assets/piano-hands.js?v=3-58','./assets/count-in-v58/count-90.wav','./assets/count-in-v58/count-170.wav','./assets/count-in-v58/count-280.wav','./assets/count-in-v58/count-420.wav','./assets/front.js?v=3-58','./assets/front.css?v=3-58','./content/demo.xml'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(STATIC.map(u=>c.add(u).catch(()=>null)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 if(e.request.url.includes('tonejs.github.io/audio/salamander/')){
   e.respondWith(caches.open(CACHE).then(async cache=>{const hit=await cache.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)cache.put(e.request,r.clone());return r;}));
   return;
 }
 const url=new URL(e.request.url);
 if(url.pathname.includes('/api/')||url.pathname.endsWith('.php')){
   e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>caches.match(e.request).then(c=>c||(e.request.mode==='navigate'?caches.match('./offline.html'):Response.error()))));
   return;
 }
 const codeAsset=/\.(?:js|css|json)$/i.test(url.pathname);
 if(codeAsset&&url.origin===location.origin&&/[?&]v=[^&]+/.test(url.search)){
   // Tên file có mã phiên bản (?v=…): dùng bản trong cache ngay, tải mới ở lần sau khi mã đổi → vào trang rất nhanh.
   e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}return r;})));
   return;
 }
 if(codeAsset&&url.origin===location.origin){
   // Network first: prevent stale plugin/engine JS from producing an empty lesson.
   e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{
     if(r.ok){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}
     return r;
   }).catch(()=>caches.match(e.request).then(c=>c||Response.error())));
   return;
 }
 e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request).then(r=>{if(r.ok&&url.origin===location.origin){const copy=r.clone();caches.open(CACHE).then(cache=>cache.put(e.request,copy));}return r;})));
});
