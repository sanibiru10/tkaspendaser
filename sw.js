/* ============================================================================
   SERVICE WORKER — TKA SPENDASER (PWA)
   - Membuat aplikasi bisa DIINSTAL di HP (Chrome/Edge/Samsung Internet).
   - Strategi: JARINGAN DULU, cache sebagai cadangan. Jadi saat online, siswa
     selalu mendapat file terbaru (tidak ada versi lama yang "nyangkut");
     saat sinyal putus, tampilan aplikasi tetap bisa dibuka dari cache.
   - Permintaan ke server data (Google Apps Script) TIDAK PERNAH di-cache,
     supaya soal, nilai, dan jawaban ujian selalu langsung dari server.
   Setelah mengganti file aplikasi, naikkan angka VERSI di bawah ini.
   ============================================================================ */
const VERSI = 'spendaser-v2-hp647';
const CACHE_APP = VERSI + '-app';
const CACHE_CDN = VERSI + '-cdn';

const SHELL = [
  './', 'index.html', 'manifest.json', 'info-ikon.css', 'info-ikon.js', 'sertifikat-lokal.js', 'icons/tutwuri.png', 'icons/smpn2.png', 'icons/favicon.ico', 'icons/logo-test-192.png', 'icons/logo-test-512.png', 'icons/apple-touch-icon.png', 'gabung-1.css?v=b4ef1cbd', 'gabung-1.js?v=8a564ee6', 'gabung-2.js?v=5e5d8829'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_APP).then((c) =>
      // satu per satu: bila ada berkas yang tidak ada, instalasi tetap berhasil
      Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSI)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Host CDN yang boleh di-cache (font, ikon, KaTeX, dll.)
const CDN_OK = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

// v43z630: sinyal lemah -- bila jaringan belum menjawab dalam BATAS_JARINGAN dan salinan dengan alamat PERSIS sama ada, salinan dipakai.
const BATAS_JARINGAN = 4000;
async function jaringanDulu(req, namaCache, tunda) {
  const cache = await caches.open(namaCache);
  // cache:'no-cache' = selalu cek ke server (ETag) -- tanpa ini cache HTTP GitHub Pages (~10 menit) bisa menyajikan berkas LAMA.
  const ambil = fetch(req, req.url.indexOf(self.location.origin) === 0 ? { cache: 'no-cache' } : undefined)
    .then(async (res) => { if (res && res.ok) await cache.put(req, res.clone()).catch(() => {}); return res; });
  if (tunda) tunda(ambil.catch(() => {}));   // salinan tetap diperbarui walau sudah dijawab dari cache
  try {
    let pewaktu;
    const lambat = new Promise((r) => { pewaktu = setTimeout(async () => r(await cache.match(req)), BATAS_JARINGAN); });
    const cepat = await Promise.race([ambil, lambat]);
    clearTimeout(pewaktu);
    return cepat || (await ambil);
  } catch (err) {
    const hit = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const beranda = (await cache.match('index.html')) || (await cache.match('./'));
      if (beranda) return beranda;
    }
    throw err;
  }
}

async function cacheDulu(req, namaCache) {
  const cache = await caches.open(namaCache);
  let hit = await cache.match(req, { ignoreVary: true });
  // salinan tanpa CORS (opaque) tidak bisa dibaca oleh permintaan CORS (unduh gambar Leaderboard)
  if (hit && hit.type === 'opaque' && req.mode === 'cors') hit = undefined;
  const ambil = (async () => {
    let res = null;
    // lembar gaya & huruf diminta dengan CORS agar salinannya bisa dipakai kedua jenis permintaan, juga saat offline
    if (req.mode === 'no-cors') {
      try { res = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); if (!res.ok) res = null; } catch (e) { res = null; }
    }
    if (!res) res = await fetch(req);
    if (res.ok || (res.type === 'opaque' && !hit)) cache.put(req, res.clone());
    return res;
  })().catch(() => null);
  return hit || (await ambil) || Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // POST ke server data: biarkan lewat
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;          // jangan cache SW itu sendiri
    e.respondWith(jaringanDulu(req, CACHE_APP, (p) => e.waitUntil(p)));
    return;
  }
  if (CDN_OK.includes(url.hostname)) {
    e.respondWith(cacheDulu(req, CACHE_CDN));
    return;
  }
  // selain itu (mis. script.google.com / API data): tidak disentuh, selalu ke jaringan
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
