var CACHE='road-school-v1';
var ASSETS=["./","./index.html","./manifest.webmanifest","./icon.svg","./voice.js","./kit/lock.js","./kit/lock.css"];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var req=e.request;if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
  if(req.mode==='navigate'){ // network first so updates show up, cache when offline
    e.respondWith(fetch(req).then(function(res){var cp=res.clone();caches.open(CACHE).then(function(c){c.put('./index.html',cp);});return res;}).catch(function(){return caches.match('./index.html');}));return;}
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(r){return r||fetch(req).then(function(res){if(res.ok){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(req,cp);});}return res;});}));
});
