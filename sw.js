// 曲QR：一度開いたら、ページを端末に保存して、ネットのない所でも開けるようにする
// ページを直したら VERSION を1つ上げる
const VERSION = "kyoku-qr-v1";
const FONTS = "kyoku-qr-fonts";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(["./index.html"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // 同じ yannsi.github.io にある他の作品の保存は消さない（自分の古い版だけ消す）
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("kyoku-qr-") && k !== VERSION && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 文字の形（Google Fonts）：使ったぶんだけ保存しておく
  if (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === "opaque") c.put(req, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  // ページ：ネットがあれば最新を取る。3秒待っても来なければ（または圏外なら）保存したものを出す
  if (req.mode !== "navigate") return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), saved = await cache.match("./index.html");
    const net = fetch(req).then(r => { if (r.ok) cache.put("./index.html", r.clone()); return r; });
    if (!saved) return net;
    return Promise.race([net.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 3000))]);
  })());
});
