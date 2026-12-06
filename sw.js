// 离线版缓存：每次都先用手机里存的这一份打开（没网、网很慢、网站被墙都能用），
// 有网时在后台取新版，下次打开生效。改了图标或清单时把 V 换个日期。
const V = 'kyrj-2026-12-06-login';
const CORE = ['index.html', 'auth-config.js', 'auth-gate.css', 'auth-gate.js', 'logo.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png'];

// 带过跳转的响应不能直接交给页面导航，复制一份干净的
const clean = res => res.redirected
  ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }))
  : res;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('kyrj-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const authConfigUrl = new URL('auth-config.js', self.registration.scope).href;
  if (r.url === authConfigUrl) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(async res => {
      if (!res.ok) throw new Error('Login configuration unavailable');
      const cache = await caches.open(V);
      await cache.put(r, res.clone());
      return res;
    }).catch(async () => (await caches.open(V)).match(r)));
    return;
  }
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
