// App shell: network-first (fresh online, opens offline). Map tiles you have viewed are cached for offline use.
const C="futminna-v2",T="futminna-tiles-v1",A=["./","index.html","style.css","app.js","firebase-config.js","leaflet.js","leaflet.css","favicon.svg","manifest.webmanifest"];
const trim=async c=>{const k=await c.keys();for(const x of k.slice(0,Math.max(0,k.length-300)))await c.delete(x)};
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==T).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=="GET")return;
  if(u.hostname.endsWith("tile.openstreetmap.org")){
    e.respondWith(caches.open(T).then(async c=>{const m=await c.match(r);if(m)return m;
      try{const res=await fetch(r);if(res.ok){c.put(r,res.clone());trim(c)}return res}catch{return Response.error()}}));return}
  if(u.origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(m=>m||caches.match("index.html"))))});
