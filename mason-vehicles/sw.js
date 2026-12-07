/* Old home-screen link (this folder) now redirects into Vehicle Play (../vehicle-play/vehicles/).
   Network first for pages, so a stale cached copy is replaced by the redirect page when online;
   offline, the cached page checks whether Vehicle Play is saved on the tablet. */
var MODE='vehicles';
var CACHE='mason-vehicles-v9';
var ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','../vehicle-play/','../vehicle-play/index.html','../vehicle-play/'+MODE+'/','../vehicle-play/'+MODE+'/index.html','../vehicle-play/manifest.webmanifest','../vehicle-play/icon.svg','../vehicle-play/kit/lock.js','../vehicle-play/kit/lock.css'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(ASSETS.map(function(a){return c.add(a).catch(function(){});}));}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){var pfx='mason-vehicles-v';return Promise.all(ks.filter(function(k){return k!==CACHE&&k.indexOf(pfx)===0;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var req=e.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==location.origin)return;
  if(req.mode==='navigate'){
    var u=new URL(req.url);u.search='';u.hash='';var key=u.href,alt=/\/$/.test(key)?key+'index.html':key.replace(/index\.html$/,'');
    var fallback=function(){return caches.match('./index.html').then(function(r){return r||caches.match('./');});};
    e.respondWith(fetch(req).then(function(res){if(res.ok&&!res.redirected){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(key,cp);});}return res;}).catch(function(){
      return caches.match(key).then(function(r){return r||caches.match(alt);}).then(function(r){return r||fallback();});
    }));return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(r){return r||fetch(req).then(function(res){if(res.ok){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(req,cp);});}return res;});}));
});
