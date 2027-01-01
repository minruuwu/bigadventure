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

/* 2026-12 減負：每個檔案存快取時記下時間（sw-t），在有效期內直接用、不在背景重抓。
   之前每開一頁就把一兩百個檔案全部在背景重抓、重寫一次，手機（尤其 iPhone）的快取被塞爆，下一頁反而要等十幾秒。
   頁面／程式／資料表 3 分鐘內不重抓，圖片 1 天內不重抓。 */
var TTL_W = 3 * 60 * 1000, TTL_I = 24 * 3600 * 1000;
function stamp(r, b) { var h = new Headers(r.headers); h.set('sw-t', String(Date.now())); return new Response(b, { status: 200, statusText: r.statusText, headers: h }) }

self.addEventListener('fetch', function (ev) {
  var req = ev.request, u = new URL(req.url);
  if (KILL || req.method !== 'GET' || u.origin !== self.location.origin || req.headers.has('range') || /\/assets\/audio\//.test(u.pathname) || /\/tools\//.test(u.pathname) /* 工具頁、草稿圖不快取，改了馬上看得到 */) return;
  /* 劇本（assets/data/story/*.json）檔案很小、改了要馬上看到：先抓網路，3 秒沒回應或離線才用快取 */
  if (/\/assets\/data\/story\/[^/]+\.json$/.test(u.pathname)) {
    ev.respondWith(caches.open(CACHE).then(function (c) {
      var bare = new URL(req.url); bare.search = '';
      var net = fetch(req, { cache: 'no-cache' }).then(function (r) { if (r && r.status === 200) { var r2 = r.clone(); r2.blob().then(function (b) { var s = stamp(r2, b); return c.put(req, s.clone()).then(function () { return c.put(bare.href, s) }) }).catch(function () { }) } return r });
      var late = new Promise(function (res) { setTimeout(res, 3000) }).then(function () { return c.match(req).then(function (o) { return o || c.match(bare.href) }) });
      return Promise.race([net.catch(function () { return late }), late.then(function (o) { return o || net })]).then(function (r) { return r || net });
    }));
    return;
  }
  var key = keyOf(req), watch = req.mode === 'navigate' || /\.(html|js|csv|json)$/.test(u.pathname) /* json：劇本，改了要 3 分鐘內就更新，不能等 1 天 */ || /\/$/.test(u.pathname);
  ev.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(key).then(function (o1) {
      /* 沒有完全同網址的（例如網址多了 ?v=），用進遊戲時預先抓好的同一個檔案；剛抓不到 10 分鐘就直接複製一份，不重抓 */
      /* 2026-12-23 加速：先找「網址去掉參數」的那一份（預載存的就是這種），不再用很慢的 ignoreSearch 掃整個快取 */
      var bare = new URL(key.url); bare.search = '';
      return o1 ? o1 : (bare.href === key.url ? Promise.resolve(null) : c.match(bare.href)).then(function (o2) { if (o2 && Date.now() - (+o2.headers.get('sw-t') || 0) < 600000) { c.put(key, o2.clone()); return [o2] } return o2 ? { fb: o2 } : null });
    }).then(function (old) {
      if (Array.isArray(old)) return old[0];
      var fbk = old && old.fb; if (fbk) old = fbk;
      if (old && !fbk && Date.now() - (+old.headers.get('sw-t') || 0) < (watch ? TTL_W : TTL_I)) return old;
      var oldC = old && watch && !fbk ? old.clone() : null; /* 先複製一份，原本那份會交給頁面用掉 */
      var net = fetch(req, { cache: 'no-cache' }).then(function (r) {
        if (r && r.status === 200 && r.type === 'basic') r.clone().blob().then(function (b) {
          var s = stamp(r, b);
          /* 只比內容：GitHub 不同機房給的 ETag 可能不一樣，用 ETag 比會一直誤報有新版 */
          if (oldC) return Promise.all([oldC.text(), b.text()]).then(function (t) { return c.put(key, s).then(function () { if (t[0] !== t[1]) notify() }) });
          return c.put(key, s.clone()).then(function () { var b0 = new URL(key.url); b0.search = ''; if (b0.href !== key.url) return c.put(b0.href, s) }); /* 順便存一份不帶參數的，之後換版本號也找得到 */
        }).catch(function () { });
        return r;
      });
      /* 程式換了版本號（?v=）：快取裡只有沒帶參數的舊版，先等網路抓新版，3 秒沒回應或離線才用舊的；不然頁面是新的、程式是舊的，新劇情演出會不見 */
      if (old && fbk && /\.js$/.test(u.pathname) && /[?&]v=/.test(u.search)) {
        var keep = old.clone(); ev.waitUntil(net.catch(function () { }));
        return Promise.race([net.then(function (r) { return r && r.status === 200 ? r : keep }).catch(function () { return keep }), new Promise(function (res) { setTimeout(function () { res(keep) }, 3000) })]);
      }
      if (old) { ev.waitUntil(net.catch(function () { })); return old }
      return net;
    });
  }));
});
