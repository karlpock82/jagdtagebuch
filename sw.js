/* Macht die App ohne Netz startbar. Bei jeder Änderung an der App VERSION erhöhen. */
const VERSION = '15';
const CACHE = 'jagd-app-' + VERSION, SCHRIFT = 'jagd-schrift';
const DATEIEN = ['./', 'index.html', 'app.js', 'spiel.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
const SCHRIFT_CSS = 'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=Zilla+Slab:wght@600;700&display=swap';

async function holeSchrift() {
  const c = await caches.open(SCHRIFT);
  if (await c.match(SCHRIFT_CSS)) return;
  const r = await fetch(SCHRIFT_CSS); if (!r.ok) return;
  const css = await r.clone().text();
  const urls = new Set([...css.matchAll(/\/\* latin \*\/[^}]*url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m => m[1]));
  await c.addAll([...urls]);
  await c.put(SCHRIFT_CSS, r);
}
self.addEventListener('install', ev => ev.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(DATEIEN.map(d => new Request(d, {cache: 'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('jagd-app-') && n !== CACHE) await caches.delete(n);
  await self.clients.claim();
  await holeSchrift().catch(() => {});
})()));
self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    ev.respondWith((async () => {
      const c = await caches.open(CACHE);
      return await c.match(ev.request.mode === 'navigate' ? 'index.html' : ev.request, {ignoreSearch: true}) || fetch(ev.request);
    })());
  } else if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    ev.respondWith((async () => await (await caches.open(SCHRIFT)).match(url.href) || fetch(ev.request))());
  }
});
