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
const VERSI = 'spendaser-v2-hp614';
const CACHE_APP = VERSI + '-app';
const CACHE_CDN = VERSI + '-cdn';

const SHELL = [
  './', 'index.html', 'manifest.json', 'config.js',
  'style.css', 'anbk.css', 'tka-tetap.css', 'soal-panel.css', 'bukti-mewah.css', 'soal-panel.js', 'mobile.css', 'tombol.css', 'hasil-mewah.css', 'popup-blokir.css', 'siswa-mewah.css', 'foto-di-ikon.css', 'pesan-dashboard.css', 'saran.css', 'feedback-survei.css', 'siswa-halaman.css', 'pengumuman.css', 'unduh-pembahasan.css', 'unduh-pembahasan-hidup.css', 'unduh-pembahasan-portal.css', 'tombol-aksi-siswa.css', 'tombol-aksi-siswa.js', 'pdf-guru-rapi.css', 'gulir-kanan.css', 'pratinjau-gulir.css', 'pratinjau-gulir.js', 'ujian-modal.css', 'ujian-modal.js', 'pilihan-mewah.css', 'pilihan-mewah.js', 'memuat-mewah.css', 'survei-petunjuk.css', 'proses-mewah.css', 'dialog-mewah.css', 'blokir-mewah.css', 'blokir-bahaya.css', 'modal-mewah.css', 'rekap-hp.css', 'rapikan-hp.css', 'filter-siswa-mewah.css', 'filter-siswa-mewah.js', 'filter-semua-mewah.js', 'tombol-semua-mewah.css', 'tombol-semua-mewah.js', 'info-ikon.css', 'menu-siswa.css', 'dashboard-hp.css', 'bilah-guru.css', 'nama-guru-mewah.css', 'keterangan-mewah.css', 'kunci-perangkat-hp.css', 'alasan-blokir.css', 'naik-kelas.css', 'naik-kelas.js', 'arsip-kelas.css', 'arsip-kelas.js', 'nonaktif-siswa.css', 'nonaktif-siswa.js', 'sampah-siswa.css', 'sampah-siswa.js', 'nonaktif-ujian.css', 'nonaktif-ujian.js', 'materi.css', 'materi.js', 'jejak-materi.css', 'jejak-materi.js', 'pemeliharaan.css', 'pemeliharaan.js', 'hapus-ganda.js', 'migrasi.js', 'notif-mewah.js', 'notif-mewah.css', 'proses-mewah.js', 'info-ikon.js', 'alasan-blokir.js', 'muat-popup.js', 'menu-siswa.js',
  'app.js', 'anbk.js', 'peringatan-cepat.js', 'survei.js', 'kunci-ujian.js', 'gangguan-berulang.js', 'leaderboard.js', 'lb-kecuali.js', 'lb-kecuali.css', 'lb-kecuali-siswa.js', 'lb-kecuali-siswa.css', 'leaderboard-survei.js',
  'analisis-materi.js', 'perkembangan.js', 'hasil-tes.js', 'rekap-ikut.js', 'laporan-pdf.js', 'token-siswa.js', 'portal-siswa.js', 'latihan.js', 'latihan-guru.js', 'latihan-akses.js', 'latihan-akses.css', 'sertifikat.js', 'sertifikat-lokal.js', 'sertifikat-gambar.js', 'sertifikat-pdf.js', 'sertifikat-font.js', 'sertifikat.css', 'sertifikat-mewah.css', 'analisis-latihan.js', 'tombol-kembali.js',
  'foto-profil.js', 'tombol.js', 'hasil-mewah.js', 'popup-blokir.js', 'cepat-keputusan.js', 'tema-muat.js', 'cepat-keputusan.css', 'blokir-manual.js', 'blokir-manual.css', 'siswa-mewah.js', 'foto-di-ikon.js', 'pesan-dashboard.js', 'saran.js', 'feedback-survei.js', 'kirim-tertunda.js', 'kumpul-otomatis.js', 'pengumuman.js', 'pdf-susun.js', 'unduh-pembahasan.js', 'unduh-pembahasan-portal.js', 'pdf-guru-rapi.js', 'filter-pemantauan.js', 'filter-pemantauan.css', 'gulir-kanan.js', 'picker-otomatis.js', 'memuat-mewah.js', 'pwa.js', 'logo-berganti.css', 'favicon-berganti.js', 'mulai-simulasi.js', 'ikut-ujian.js', 'ikut-ujian.css', 'mulai-simulasi.css', 'bank-soal-mewah.css', 'unduh-soal.css', 'unduh-soal.js', 'tema-portal.js',
  'icons/tutwuri.png', 'icons/smpn2.png', 'icons/favicon.ico',
  'icons/logo-test-192.png', 'icons/logo-test-512.png', 'icons/apple-touch-icon.png'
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

async function jaringanDulu(req, namaCache) {
  const cache = await caches.open(namaCache);
  try {
    // cache:'no-cache' = selalu cek ke server (ETag) -- tanpa ini cache HTTP GitHub Pages (~10 menit) bisa menyajikan berkas LAMA.
    const res = await fetch(req, req.url.indexOf(self.location.origin) === 0 ? { cache: 'no-cache' } : undefined);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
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
    e.respondWith(jaringanDulu(req, CACHE_APP));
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
