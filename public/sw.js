// Deliberately never cache portal/API/auth responses or member records.
const CACHE="logos-offline-v1";
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(c=>c.add("/offline.html")).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("logos-offline-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{
 const u=new URL(event.request.url);
 if(u.origin!==self.location.origin||event.request.method!=="GET"||u.pathname.startsWith("/api/")||u.pathname.startsWith("/auth/"))return;
 if(event.request.mode==="navigate")event.respondWith(fetch(event.request).catch(()=>caches.match("/offline.html")));
});
