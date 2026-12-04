const CACHE = 'erke-app-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

const OFFLINE_PAGE = '<!doctype html><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>二课作战地图</title>' +
  '<div style="font:15px/1.7 -apple-system,\'PingFang SC\',sans-serif;padding:48px 24px;color:#14171c">' +
  '<h2 style="font-size:18px;margin:0 0 10px">还没有离线副本</h2>' +
  '<p style="color:#6b7280;margin:0 0 14px">这台设备还没成功打开过 App，暂时没有可用的本地版本。</p>' +
  '<p style="color:#6b7280;margin:0">联网后重新打开一次即可；打开成功后，断网也能继续用。</p></div>';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async url => {
      try {
        const resp = await fetch(url, { cache: 'reload' });
        if (resp && resp.ok) await cache.put(url, resp);
      } catch (e) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function cachedShell() {
  return (await caches.match('./index.html')) ||
         (await caches.match('./')) ||
         new Response(OFFLINE_PAGE, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  let url;
  try { url = new URL(event.request.url); } catch (e) { return; }
  if (url.origin !== location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const resp = await fetch(event.request);
        // 关键：5xx / 403 之类不能当网页交给用户，更不能写进缓存
        if (!resp || !resp.ok) throw new Error('bad response ' + (resp && resp.status));
        const copy = resp.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
        return resp;
      } catch (e) {
        return cachedShell();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const hit = await caches.match(event.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const resp = await fetch(event.request);
      if (resp && resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE).then(c => c.put(event.request, copy)).catch(() => {});
      }
      return resp;
    } catch (e) {
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
