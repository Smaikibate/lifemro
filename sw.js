const CACHE='lifemro-v10';
const ASSETS=['./','index.html','styles.css','app.js','manifest.webmanifest','ext.js','sync.js','lookup.js','icons/logo.svg','icons/favicon-32.png','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/icon-512-maskable.png','fonts/Inter-latin.woff2','fonts/Inter-latin-ext.woff2','fonts/Inter-cyrillic.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('lifemro-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// network-first so updates show up, cache fallback for offline
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone(); caches.open(CACHE).then(c=>c.put(e.request,cp)); return r;}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))));
});
