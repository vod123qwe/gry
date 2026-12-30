// Strażnik półki: pliki gier leżą w f/ zaszyfrowane (AES-GCM), odszyfrowuje je w locie kluczem z hasła.
const BOX = 'gry-pliki-1', ROOT = new URL('./', self.location).pathname; let key = null, idx = null, busy = null;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'klucz') { key = idx = busy = null; } e.waitUntil(self.clients.claim().then(() => e.ports[0]?.postMessage(1))); });

const readKey = () => new Promise((ok, no) => { const r = indexedDB.open('gry', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const q = r.result.transaction('k').objectStore('k').get('key'); q.onsuccess = () => { r.result.close(); ok(q.result || null); }; q.onerror = () => { r.result.close(); no(q.error); }; }; });
async function open(buf, gz) { const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)); return gz ? new Response(new Blob([out]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : out; }

// Spis gier: świeży przy wejściu, z pamięci podręcznej bez internetu.
async function load() {
  key ||= await readKey(); if (!key) return null; const box = await caches.open(BOX), url = ROOT + 'index.bin'; let r;
  try { r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); await box.put(url, r.clone()); } catch (x) { r = await box.match(url); if (!r) throw x; }
  try { idx = JSON.parse(new TextDecoder().decode(await open(await r.arrayBuffer(), true))); } catch { key = idx = null; return null; }
  const keep = new Set(Object.values(idx.files).map((f) => ROOT + 'f/' + f[0])); for (const q of await box.keys()) { const p = new URL(q.url).pathname; if (p !== url && !keep.has(p)) await box.delete(q); }
  return idx;
}
const index = (fresh) => { if (idx && !fresh) return Promise.resolve(idx); busy ||= load().finally(() => { busy = null; }); return busy; };

async function file(path, range) {
  const f = idx.files[path]; if (!f) return new Response('Nie ma takiego pliku', { status: 404 });
  const box = await caches.open(BOX), url = ROOT + 'f/' + f[0]; let r = await box.match(url);
  if (!r) { r = await fetch(url); if (!r.ok) return new Response('', { status: 502 }); box.put(url, r.clone()).catch(() => {}); }
  const b = await open(await r.arrayBuffer(), f[2]), H = { 'Content-Type': f[1], 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }, m = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!m || (!m[1] && !m[2])) return new Response(b, { headers: { ...H, 'Content-Length': b.byteLength } });
  const n = b.byteLength, a = m[1] ? +m[1] : Math.max(0, n - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1; if (a > z) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { ...H, 'Content-Range': `bytes ${a}-${z}/${n}`, 'Content-Length': z - a + 1 } });
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(ROOT + 'g/')) return;
  const nav = e.request.mode === 'navigate'; let p; try { p = decodeURIComponent(u.pathname.slice(ROOT.length + 2)); } catch { return; }
  e.respondWith((async () => {
    const I = await index(nav || p === '_lista'); if (!I) return nav ? Response.redirect(ROOT + '#' + p.split('/')[0]) : new Response('', { status: 403 });
    if (p === '_lista') return new Response(JSON.stringify({ games: I.games, fonts: I.fonts }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (nav && !p.includes('/')) return Response.redirect(ROOT + (I.files[p + '/index.html'] ? `g/${p}/${u.search}` : ''));
    return file(p.endsWith('/') ? p + 'index.html' : p, e.request.headers.get('range'));
  })());
});
