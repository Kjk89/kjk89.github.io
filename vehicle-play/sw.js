var CACHE='vehicle-play-v2';
var ASSETS=["./","./index.html","./manifest.webmanifest","./icon.svg","./kit/lock.js","./kit/lock.css","./puzzles/","./puzzles/index.html","./vehicles/","./vehicles/index.html"];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){var pfx=CACHE.replace(/-v\d+$/,'-v');return Promise.all(ks.filter(function(k){return k!==CACHE&&k.indexOf(pfx)===0;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var req=e.request;if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
  if(req.mode==='navigate'){ // network first so updates show up, cache when offline (each page under its own address)
    var u=new URL(req.url);u.search='';u.hash='';var key=u.href,alt=/\/$/.test(key)?key+'index.html':key.replace(/index\.html$/,'');
    e.respondWith(fetch(req).then(function(res){if(res.ok&&!res.redirected){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(key,cp);});}return res;}).catch(function(){return caches.open(CACHE).then(function(c){return c.match(key).then(function(r){return r||c.match(alt);}).then(function(r){return r||c.match('./index.html');});});}));return;}
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(r){return r||fetch(req).then(function(res){if(res.ok){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(req,cp);});}return res;});}));
});
