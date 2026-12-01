const CACHE="homefirst90-v6";
const ASSETS=["/manifest.webmanifest","/icon.svg"];

self.addEventListener("install",event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});

self.addEventListener("activate",event=>{
  event.waitUntil(Promise.all([
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))),
    self.clients.claim()
  ]));
});

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);

  // Never intercept cross-origin requests. In particular, the Render API
  // must be contacted live instead of returning an old cached funnel report.
  if(url.origin!==self.location.origin)return;
  if(url.pathname.startsWith("/api/")||url.pathname==="/metrics.html")return;

  const isNavigation=event.request.mode==="navigate" ||
    (event.request.headers.get("accept")||"").includes("text/html");
  if(isNavigation){
    event.respondWith(
      fetch(event.request)
        .then(response=>{
          if(response.ok){
            const copy=response.clone();
            caches.open(CACHE).then(cache=>cache.put(event.request,copy));
          }
          return response;
        })
        .catch(()=>caches.match(event.request).then(hit=>hit||caches.match("/")))
    );
    return;
  }

  // Only these static offline assets are cache-first. JS, CSS and other
  // resources use the browser's normal network handling and update promptly.
  if(!ASSETS.includes(url.pathname))return;
  event.respondWith(
    caches.match(event.request).then(hit=>hit||fetch(event.request).then(response=>{
      if(response.ok){
        const copy=response.clone();
        caches.open(CACHE).then(cache=>cache.put(event.request,copy));
      }
      return response;
    }))
  );
});
