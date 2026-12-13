// 离线版缓存：每次都先用手机里存的这一份打开（没网、网很慢、网站被墙都能用），
// 有网时在后台取新版。新版装好后接管页面，页面没在输入就自己刷新（见 index.html 的 updInit）。
// 每次发布都把 V 换成新的版本号。
const V = 'kyrj-2026-12-13d';
const CORE = ['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'assets/cook-food-atlas.webp', 'assets/cook-food-more.webp', 'cook-visuals.js', 'cook-plate-3d.js', 'cook-servings.js', 'cook-cuisines.js', 'cook-search.js', 'cook-library.js', 'cook-sync.js', 'day-guide.js', 'day-guide.css', 'cook-index.js', 'cook-sources.js', 'cook-live.js', 'cook-notes.js', 'cook-notes.css', 'app-finish.css', 'meal-rhythm.js', 'meal-photos.js', 'exercise-icons.js', 'skin-products.js', 'care-tools.css', 'app-language.js', 'daily-tools.js', 'daily-tools.css', 'assets/cook-market-tote.webp', 'assets/meal-bowl.webp'];

// 带过跳转的响应不能直接交给页面导航，复制一份干净的
const clean = res => res.redirected
  ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }))
  : res;

self.addEventListener('install', e => {
  // cache: 'reload' 绕过浏览器自己的 HTTP 缓存，装进来的一定是刚发布的文件，不是几分钟前的旧副本
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('kyrj-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    const net = fetch(r.url, { cache: 'no-cache' }).then(clean).then(async res => {
      if (res.ok) { const c = await caches.open(V); await c.put('index.html', res.clone()); }
      return res;
    }).catch(() => null);
    e.waitUntil(net);
    e.respondWith(caches.match('index.html').then(old => old || net.then(res => res || new Response(
      '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:16px/1.6 system-ui;padding:24px">没连上网，这台手机也还没存过这个页面。连上网再打开一次。</p>',
      { headers: { 'Content-Type': 'text/html;charset=utf-8' } }))));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
    if (res.ok && res.type === 'basic') { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
    return res;
  })));
});
