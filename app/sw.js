// Keeps the app's own files, so a kept Tide opens without its site. The site is always asked first.
const SHELF = 'tide-app';
addEventListener('install', (e) => e.waitUntil((async () => { const list = await (await fetch('/api/files')).json(), shelf = await caches.open(SHELF); await shelf.addAll(list); await skipWaiting(); })()));
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin || /^\/(?:api|data|open)\//.test(url.pathname)) return;
  e.respondWith((async () => {
    const shelf = await caches.open(SHELF), path = url.pathname === '/index.html' ? '/' : url.pathname;
    if (path.startsWith('/wllama/')) { const had = await shelf.match(path); if (had) return had; }
    try { const res = await fetch(e.request, { signal: AbortSignal.timeout(6000) }); if (res.ok) { e.waitUntil(shelf.put(path, res.clone())); return res; } throw new Error('gone'); } catch { return (await shelf.match(path)) ?? new Response('Tide is not on this device, and its site is closed.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } }); }
  })());
});
