// Aero 背單字：離線快取＋加速開啟
// - index.html：先上網抓最新版；網路慢超過 3 秒或離線，就先用快取（之後背景更新）
// - 圖片、units.*.js、Kokoro 音檔：檔名不變內容就不變，直接用快取（最快）
const CACHE = "aero-61f377ad";
// 圖片與單元資料：裝好後在背景一次存好，離線也看得到（由 tools/build.py 產生）
const STATIC = "aero-static";   // 檔名含內容雜湊的檔案（圖片、單元資料、Kokoro 音檔）放這裡，改版也不用重抓
const ASSETS = ["./units.8ef3c6c5.js", "./img/aero/090b67c3.jpg", "./img/aero/0f503d0f.jpg", "./img/aero/1a609162.jpg", "./img/aero/3a74b39b.jpg", "./img/aero/4b2e6cdd.jpg", "./img/aero/551ae9d9.jpg", "./img/aero/58a1212e.jpg", "./img/aero/6598f0bd.jpg", "./img/aero/69d58b50.jpg", "./img/aero/776bd115.jpg", "./img/aero/78d0ef23.jpg", "./img/aero/81d37ceb.jpg", "./img/aero/aa11314d.jpg", "./img/aero/c08fcabb.jpg", "./img/aero/c899a111.jpg", "./img/aero/cf556960.jpg", "./img/aero/ea2f5528.jpg", "./img/aero/fac4b405.jpg", "./img/aero/fc156068.jpg", "./img/aero/ffa635ec.jpg", "./img/zb/0082af31.png", "./img/zb/04f67378.png", "./img/zb/08e68586.png", "./img/zb/14882881.png", "./img/zb/170038b1.png", "./img/zb/1924cc53.png", "./img/zb/1cb2185d.png", "./img/zb/1e8a1508.png", "./img/zb/1eae751b.png", "./img/zb/2878a9fe.png", "./img/zb/29f630cb.png", "./img/zb/2aee3c30.png", "./img/zb/2e386fa7.png", "./img/zb/2e6f8fcf.png", "./img/zb/357fee24.png", "./img/zb/36015f76.png", "./img/zb/3ea5843e.png", "./img/zb/4757793a.png", "./img/zb/478a76c0.png", "./img/zb/493c47e0.png", "./img/zb/544cf28d.png", "./img/zb/61a1dead.png", "./img/zb/6a22a854.png", "./img/zb/6c7b05b5.png", "./img/zb/6eaa30e4.png", "./img/zb/76022172.png", "./img/zb/7dc253cc.png", "./img/zb/80a06b5b.png", "./img/zb/81804d97.png", "./img/zb/831245fb.png", "./img/zb/860c8e64.png", "./img/zb/964a6060.png", "./img/zb/9c117cbf.png", "./img/zb/9dd011ea.png", "./img/zb/a08f4700.png", "./img/zb/ac9d35be.png", "./img/zb/b4790b5d.png", "./img/zb/b5fc151a.png", "./img/zb/c0d6e5e5.png", "./img/zb/c11e19c0.png", "./img/zb/c5ddc34e.png", "./img/zb/c98a3d65.png", "./img/zb/d7532928.png", "./img/zb/db1b1df6.png", "./img/zb/e3f6ea75.png", "./img/zb/e6554fbe.png", "./img/zb/edb7a39a.png", "./img/zb/f01c8079.png", "./img/zb/f5e849ee.png", "./img/zb/f699c2bc.png", "./img/zb/f722c159.png", "./img/zb/fb6a50a2.png"];
const CORE = ["./", "./index.html", "./manifest.webmanifest",
  "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE && k !== STATIC).map(k => caches.delete(k)));
    await self.clients.claim();
    try {
      const c = await caches.open(STATIC);
      // 清掉舊版的圖片／單元資料（Kokoro 音檔保留）
      for (const r of await c.keys()) {
        const p = new URL(r.url).pathname;
        if (/\/(img\/|units\.)/.test(p) && !ASSETS.some(a => p.endsWith(a.slice(1)))) await c.delete(r);
      }
      // 背景存好全部圖片與單元資料，離線也能用
      await Promise.all(ASSETS.map(u => c.match(u).then(hit => hit ||
        fetch(u).then(r => r.ok ? c.put(u, r) : null).catch(() => null))));
    } catch (err) {}
  })());
});

function putCache(req, res, name) {
  if (res && res.ok) { const copy = res.clone(); caches.open(name || CACHE).then(c => c.put(req, copy)); }
  return res;
}
function isStatic(url) {
  return /\/img\//.test(url.pathname) || /\/units\.[0-9a-f]{8}\.js$/.test(url.pathname) ||
    /\/kokoro\/[ws]\//.test(url.pathname) || /\/icons\//.test(url.pathname);
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (isStatic(url)) {
    // 快取優先
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => putCache(req, res, STATIC))));
    return;
  }

  const isPage = req.mode === "navigate" || /\/(index\.html)?$/.test(url.pathname);
  if (isPage) {
    // 網路優先，但最多等 3 秒；逾時先給快取版，網路版抓到後存起來給下次用
    const net = fetch(req).then(res => putCache(req, res));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = () => caches.match(req).then(r => r || caches.match("./index.html")).then(r => {
        if (r && !done) { done = true; resolve(r); }
      });
      const timer = setTimeout(fallback, 3000);
      net.then(res => { clearTimeout(timer); if (!done) { done = true; resolve(res); } })
         .catch(() => { clearTimeout(timer); fallback().then(() => { if (!done) { done = true; resolve(Response.error()); } }); });
    }));
    return;
  }

  // 其他（kokoro/index.json 等）：網路優先，離線用快取
  e.respondWith(fetch(req).then(res => putCache(req, res)).catch(() => caches.match(req)));
});
