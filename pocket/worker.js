const CACHE="rylto-pocket-16";
const local=["index.html","remote.html","remote.js","app.js","see.js","story.js","words.js","free.js","live.html","live.js","live-mic.js","layout.js","reader-worker.js","voice.js","voice-worker.js","say.js","say.json","voices.bin","saudi.json","app.css","night.webp","fonts/kufi_medium.ttf","app.webmanifest","icon-192.png","icon-512.png"].map(s=>new URL(s,self.registration.scope).href);
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(local.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(k=>k.startsWith("rylto-pocket-")&&k!==CACHE).map(k=>caches.delete(k))))));
// فتحه من المجلد أو برابط بعده ؟ = نفس الصفحة، حتى بدون نت
const known=request=>{const u=new URL(request.url);u.hash="";if(request.mode==="navigate"){u.search="";if(u.pathname.endsWith("/"))u.pathname+="index.html"}return local.includes(u.href)?u.href:""};
// هالسطرين يخلون المتصفح يشغّل أكثر من نواة: القراءة والصوت أسرع بكثير
const shared=r=>{if(!r||!r.ok||r.type==="opaque")return r;const h=new Headers(r.headers);h.set("Cross-Origin-Opener-Policy","same-origin");h.set("Cross-Origin-Embedder-Policy","require-corp");h.set("Cross-Origin-Resource-Policy","same-origin");return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
self.addEventListener("fetch",event=>{
 const url=event.request.method==="GET"&&known(event.request);if(!url)return;
 event.respondWith(caches.open(CACHE).then(c=>c.match(url)).then(hit=>hit||fetch(event.request)).then(shared));
});
