/* 離線快取（2026-12）：網站檔案先從手機的快取拿，同時在背景跟 GitHub 比對；檔案有變就存新版，並通知頁面跳「有新版本」。
   Firebase（登入、存檔）是別的網域，完全不經過這裡。
   緊急關閉：把 KILL 改成 true 推上去，玩家下次開頁面就會清掉快取並移除這個 Service Worker。 */
var KILL = false;
var CACHE = 'ba-v1';

self.addEventListener('install', function () { self.skipWaiting() });
self.addEventListener('activate', function (ev) {
  ev.waitUntil(KILL
    ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k) })) }).then(function () { return self.registration.unregister() })
    : caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE }).map(function (k) { return caches.delete(k) })) }).then(function () { return self.clients.claim() }));
});

/* 資料表網址後面帶每 5 分鐘變一次的參數，存快取時拿掉，才不會每 5 分鐘就當成新檔案 */
function keyOf(req) { var u = new URL(req.url); if (/\/assets\/data\/[^/]+\.csv$/.test(u.pathname)) { u.search = ''; return new Request(u.href) } return req }
function notify() { self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ t: 'ba-upd' }) }) }) }

self.addEventListener('fetch', function (ev) {
  var req = ev.request, u = new URL(req.url);
  if (KILL || req.method !== 'GET' || u.origin !== self.location.origin || req.headers.has('range') || /\/assets\/audio\//.test(u.pathname)) return;
  var key = keyOf(req), watch = req.mode === 'navigate' || /\.(html|js|csv)$/.test(u.pathname) || /\/$/.test(u.pathname);
  ev.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(key).then(function (old) {
      var oldC = old && old.clone(); /* 先複製一份，原本那份會交給頁面用掉 */
      var net = fetch(req, { cache: 'no-cache' }).then(function (r) {
        if (r && r.status === 200 && r.type === 'basic') {
          /* 只比內容：GitHub 不同機房給的 ETag 可能不一樣，用 ETag 比會一直誤報有新版 */
          var put = function () { return c.put(key, r.clone()) };
          if (old && watch) Promise.all([oldC.text(), r.clone().text()]).then(function (t) { if (t[0] !== t[1]) put().then(notify) });
          else put();
        }
        return r;
      });
      if (old) { ev.waitUntil(net.catch(function () { })); return old }
      return net;
    });
  }));
});
