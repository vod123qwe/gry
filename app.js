// Półka z grami: hasło -> klucz -> lista gier. Pliki odszyfrowuje sw.js.
const $ = (s) => document.querySelector(s), gate = $('#gate'), pw = $('#pw'), msg = $('#msg'), btn = $('#gate button'), shelf = $('#shelf'), lock = $('#lock'), SLABS = shelf.innerHTML;
const db = () => new Promise((ok, no) => { const r = indexedDB.open('gry', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('k', 'readwrite'), q = fn(t.objectStore('k')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

// Strażnik musi pilnować tej karty, zanim o cokolwiek zapytamy.
async function guard() {
  if (!('serviceWorker' in navigator)) throw new Error('sw');
  await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('sw')), 8000); navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(t); ok(); }, { once: true }); reg.active.postMessage('przejmij'); });
}
const tell = (m) => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); navigator.serviceWorker.controller.postMessage(m, [c.port2]); });

async function derive(pass) {
  const r = await fetch('key.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('net'); const { salt, iter } = await r.json();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
}
async function list() { const r = await fetch('g/_lista'); if (r.status === 403) return null; if (!r.ok) throw new Error('net'); return r.json(); }

function draw(games) {
  document.body.classList.remove('locked'); gate.hidden = true; lock.hidden = false; shelf.innerHTML = ''; shelf.style.setProperty('--n', games.length);
  games.forEach((g, i) => {
    const a = document.createElement('a'), im = new Image(), t = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p'), b = document.createElement('span');
    a.className = 'game'; a.href = g.url || `g/${g.slug}/`; for (const [k, v] of Object.entries({ i, accent: g.accent, face: `"${g.face}"`, size: g.size, wt: g.weight, pos: g.pos })) if (v !== undefined) a.style.setProperty('--' + k, v);
    im.src = `g/_okladki/${g.cover}`; im.alt = ''; t.className = 'txt'; h.textContent = g.name; p.textContent = g.line.replace(/(^|\s)([aiouwz]) /gi, '$1$2\u00a0'); b.className = 'play'; b.textContent = g.verb || 'Graj'; t.append(h, p, b); a.append(im, t); shelf.append(a);
    a.onclick = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); a.classList.add('go'); setTimeout(() => { location.href = a.href; }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 420); };
  });
}
async function show() {
  const L = await list(); if (!L) return false;
  for (const f of L.fonts) document.fonts.add(new FontFace(f.face, `url(g/_okladki/${f.file})`, { weight: f.weight || '400 700', ...(f.range && { unicodeRange: f.range }) }));
  const want = L.games.find((g) => g.slug === decodeURIComponent(location.hash.slice(1))); if (want) { history.replaceState(null, '', location.pathname); if (!want.url) { location.href = `g/${want.slug}/`; return true; } }
  draw(L.games); return true;
}
const ask = (text = '') => { document.body.classList.add('locked'); shelf.innerHTML = SLABS; lock.hidden = true; gate.hidden = false; msg.textContent = text; if (matchMedia('(hover:hover)').matches) pw.focus(); };
const WHY = { net: 'Nie udało się pobrać gier. Sprawdź internet i spróbuj jeszcze raz.', sw: 'Ta przeglądarka nie otworzy gier. Wyłącz tryb prywatny albo użyj innej.' }, why = (e) => WHY[e.message] || WHY.net;

gate.onsubmit = async (e) => {
  e.preventDefault(); msg.textContent = ''; gate.classList.remove('no'); btn.disabled = true; btn.textContent = 'Otwieram';
  try { const key = await derive(pw.value); await guard(); await store((s) => s.put(key, 'key')); await tell('klucz'); if (await show()) pw.value = ''; else { msg.textContent = 'To nie to hasło.'; void gate.offsetWidth; gate.classList.add('no'); pw.select(); } } catch (x) { console.warn(x); msg.textContent = why(x); }
  btn.disabled = false; btn.textContent = 'Wejdź';
};
lock.onclick = async () => { await store((s) => s.delete('key')); await tell('klucz'); ask(); };
addEventListener('pageshow', (e) => { if (e.persisted) shelf.querySelectorAll('.go').forEach((a) => a.classList.remove('go')); });
try { await guard(); if (!(await show())) ask(); } catch (x) { console.warn(x); ask(why(x)); }
