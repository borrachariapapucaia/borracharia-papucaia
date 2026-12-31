/* Guarda o aplicativo no aparelho para abrir sem internet. Busca a versão nova sempre que há conexão. */
const V='papucaia-18',BASE=['./','index.html','app.js','nuvem.js','camera.mjs','promocoes.mjs','confianca.mjs','config.js','documentos.mjs','qrcode.mjs','logo.png','manifest.webmanifest','icones/192.png'];
const FORA=['www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com','cdnjs.cloudflare.com'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  if(FORA.includes(u.hostname)){e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(k=>k.put(e.request,c))}return n})));return}
  if(u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(k=>k.put(e.request,c))}return n}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
/* avisos: chegam mesmo com o sistema fechado */
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.titulo||'Borracharia Papucaia',{body:d.texto||'Abra o sistema para ver os avisos.',icon:'icones/192.png',tag:'avisos',lang:'pt-BR'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL('./#inicio',self.registration.scope).href;e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async l=>{const c=l.find(c=>c.url.startsWith(self.registration.scope));if(c)return c.focus();return self.clients.openWindow(u)}))});
