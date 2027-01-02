const SHELL_PREFIX='gm-public-shell-';
const SHELL_CACHE=SHELL_PREFIX+'v31';
const MEDIA_CACHE='gm-public-images-v1';
const AUDIO_CACHE='gm-public-audio-v1';
const ROOT=new URL(self.registration.scope);
const INDEX=new URL('./index.html',ROOT).href;
const FILES=[
  "./index.html",
  "./manifest.webmanifest?v=watercolor-83",
  "./styles.css?v=watercolor-106",
  "./routes.css?v=watercolor-92",
  "./admin/config.js?v=watercolor-87",
  "./walk.progress.js?v=watercolor-99",
  "./routes.api.js?v=watercolor-105",
  "./walk.demo.js?v=watercolor-99",
  "./map.yandex.js?v=watercolor-99",
  "./app.watercolor.js?v=watercolor-107",
  "./assets/brand-museum.png",
  "./assets/brand-vtb.png",
  "./assets/instruction-cat.png",
  "./assets/intro-man-cat.png",
  "./assets/intro-palace-soft.png",
  "./assets/point-cat-finish.png",
  "./assets/point-cat-start.png",
  "./assets/project-cat.png",
  "./assets/route-forward.png",
  "./assets/gallery-map-bg.png",
  "./assets/river-map-bg.png",
  "./assets/travel-map-background.jpg",
  "./assets/point-photo-pending.png",
  "./assets/gallery-photo-arcade.png",
  "./assets/gallery-photo-canal.png",
  "./assets/Montserrat-Medium.ttf",
  "./assets/Montserrat-Regular.ttf",
  "./assets/NimbusSans-Bold.otf",
  "./assets/CaviarDreams-Bold.ttf",
  "./assets/NimbusSans-Regular.otf",
  "./assets/Montserrat-SemiBold.ttf",
  "./assets/CaviarDreams.ttf",
  "./assets/Montserrat-Italic.ttf"
];
const SHELL_URLS=new Set(FILES.map(file=>new URL(file,ROOT).href));
self.addEventListener('install',event=>{
  // Do not skipWaiting: an existing walk keeps its current app version.
  event.waitUntil((async()=>{
    const cache=await caches.open(SHELL_CACHE);
    try {
      // Limit concurrency and require a complete shell before activation.
      for(let i=0;i<FILES.length;i+=4){
        await cache.addAll(FILES.slice(i,i+4).map(file=>new Request(new URL(file,ROOT),{cache:'reload'})));
      }
    } catch(error){await caches.delete(SHELL_CACHE);throw error;}
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil(Promise.all([
    caches.keys().then(keys=>Promise.all(keys.filter(key=>(key.startsWith(SHELL_PREFIX)&&key!==SHELL_CACHE)||key.startsWith('gorod-muzyki-watercolor-v83-')).map(key=>caches.delete(key)))),
    self.clients.claim()
  ]));
});
function isPublicPage(raw){
  const u=new URL(raw);
  return u.origin===ROOT.origin&&(u.pathname===ROOT.pathname||u.pathname===new URL(INDEX).pathname);
}
function imageKey(url){
  if(url.hostname!=='storage.yandexcloud.net'||url.protocol!=='https:'||
    !/^\/[^/]+\/(?:routes\/[\w-]+\/images\/[\w-]+\/|media\/images\/)[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(url.pathname))return null;
  const key=new URL(url);key.search='';key.hash='';return key.href;
}
async function fromShell(request,url){
  const cache=await caches.open(SHELL_CACHE);
  const match=await cache.match(request.mode==='navigate'?INDEX:request,{ignoreVary:true});
  if(match)return match;
  const response=await fetch(request);
  if(response.ok&&response.status===200&&request.destination!=='audio')try{await cache.put(request,response.clone());}catch{}
  return response;
}
async function fromMedia(event,key){
  const client=event.clientId&&await self.clients.get(event.clientId);
  if(!client||!isPublicPage(client.url))return fetch(event.request);
  const cache=await caches.open(MEDIA_CACHE);
  const cached=await cache.match(key);
  if(cached)return cached;
  const response=await fetch(event.request);
  if(response.ok&&response.headers.get('content-type')?.startsWith('image/'))try{await cache.put(key,response.clone());}catch{}
  return response;
}
function audioKey(url){
  if(url.hostname!=='storage.yandexcloud.net'||url.protocol!=='https:'||
    !/^\/[^/]+\/routes\/[\w-]+\/audio\/[\w-]+\/[0-9a-f-]{36}\.(mp3|m4a|ogg)$/i.test(url.pathname))return null;
  const key=new URL(url);key.search='';key.hash='';return key.href;
}
async function fromAudio(event,key){
  const request=event.request;
  const client=event.clientId&&await self.clients.get(event.clientId);
  if(!client||!isPublicPage(client.url))return fetch(request);
  const cache=await caches.open(AUDIO_CACHE);
  const cached=await cache.match(key);
  if(!cached){
    const response=await fetch(request);
    if(response.status===200&&/^(audio\/|application\/ogg)/i.test(response.headers.get('content-type')||''))
      try{await cache.put(key,response.clone());}catch{}
    return response;
  }
  const range=request.headers.get('range');
  if(!range)return cached;
  const blob=await cached.blob(),m=/^bytes=(\d*)-(\d*)$/.exec(range);
  const start=m&&m[1]?Number(m[1]):m&&m[2]?Math.max(0,blob.size-Number(m[2])):blob.size;
  const end=m&&m[1]&&m[2]?Math.min(Number(m[2]),blob.size-1):blob.size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=blob.size)
    return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
  return new Response(blob.slice(start,end+1),{status:206,headers:{
    'Content-Type':cached.headers.get('Content-Type')||blob.type,'Content-Range':`bytes ${start}-${end}/${blob.size}`,
    'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
  }});
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  // Public drawing assets only. Admin, external map SDK, API and uploads are not cached.
  if(url.origin===ROOT.origin){
    if(request.mode==='navigate'&&isPublicPage(url.href)){event.respondWith(fromShell(request,url));return;}
    if(SHELL_URLS.has(url.href)||url.pathname.startsWith(new URL('assets/',ROOT).pathname)){
      // Preserve Range semantics for cached local audio.
      if(request.headers.has('range'))event.respondWith((async()=>{
        const cached=await (await caches.open(SHELL_CACHE)).match(url.href);
        if(!cached)return fetch(request);
        const b=await cached.blob(),m=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range'));
        if(!m||(!m[1]&&!m[2]))return fetch(request);
        const start=m[1]?Number(m[1]):Math.max(0,b.size-Number(m[2]));
        const end=m[1]&&m[2]?Math.min(Number(m[2]),b.size-1):b.size-1;
        if(start>end||start>=b.size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}});
        return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||b.type,'Content-Range':`bytes ${start}-${end}/${b.size}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
      })());
      else event.respondWith(fromShell(request,url));
    }
    return;
  }
  const ak=audioKey(url);
  if(ak&&request.destination==='audio'){event.respondWith(fromAudio(event,ak));return;}
  const key=imageKey(url);
  if(key&&request.destination==='image')event.respondWith(fromMedia(event,key));
});
