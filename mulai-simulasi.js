/* ============================================================================
   v43z229 — TOMBOL "MULAI SIMULASI" HIDUP / MATI (portal siswa)
   - Tidak ada simulasi aktif  -> tombol abu-abu, tidak bisa diklik.
   - Ada simulasi aktif        -> tombol berwarna mewah berganti-ganti + bergerak (lihat mulai-simulasi.css).
   Berlaku di semua tempat tombol itu muncul: menu samping (layar lebar), tombol di banner Dashboard,
   tombol di halaman kosong, dan menu geser di HP.
   "Simulasi aktif" memakai aturan yang SAMA dengan layar token (aksi getTokenAktif): ujian berstatus aktif,
   dalam jadwal, dan boleh diikuti kelas siswa ini. Tidak ada logika/ID/onclick lama yang diubah;
   berkas ini hanya menambahkan kelas CSS dan atribut disabled pada tombol-tombol tersebut.
   ============================================================================ */
(function () {
  'use strict';
  const SEL = '#sw-screen .sw-cta, #sw-screen button[onclick*="mulaiSimulasi"], .ms-cta';
  const JEDA_CEK = 120000;     // v43z464: cek ulang tiap 2 menit (dulu 30 detik; hanya saat layar portal tampil & tab terlihat)
  const UMUR_MAKS = 60000;     // v43z464: data dianggap segar 60 detik (dulu 20 detik)
  const TIP_MATI = 'Belum ada simulasi yang aktif. Tunggu guru/pengawas membuka simulasi.';
  const TIP_SELESAI = 'Semua simulasi yang aktif sudah Anda kerjakan. Tunggu guru/pengawas membuka simulasi berikutnya.';   // v43z282

  let uid = null, aktif = null, judul = '', waktu = 0, minta = false, antri = 0, selesaiSemua = false;

  const portalTampil = () => {
    try {
      const sw = document.getElementById('sw-screen');
      return !!(sw && !sw.classList.contains('hidden') && state && state.user && state.user.role === 'siswa');
    } catch (e) { return false; }
  };

  function terapkan() {
    antri = 0;
    document.querySelectorAll(SEL).forEach((b) => {
      b.classList.add('ms-sim');
      if (aktif === null) { b.classList.remove('ms-sim-on', 'ms-sim-off'); return; }
      b.classList.toggle('ms-sim-on', aktif);
      b.classList.toggle('ms-sim-off', !aktif);
      if (aktif) {
        b.disabled = false; b.removeAttribute('aria-disabled');
        b.title = judul ? 'Simulasi aktif: ' + judul : 'Ada simulasi aktif — klik untuk mulai';
      } else {
        b.disabled = true; b.setAttribute('aria-disabled', 'true'); b.title = selesaiSemua ? TIP_SELESAI : TIP_MATI;
      }
    });
  }
  const jadwalkan = () => { if (!antri) antri = requestAnimationFrame(terapkan); };

  // Ambil daftar simulasi aktif tanpa memicu bilah loading (permintaan latar belakang, senyap).
  async function ambil() {
    const u = state.user, badan = { action: 'getTokenAktif', siswaId: u.id };
    if (u.tokenSiswa) badan.tokenSiswa = u.tokenSiswa;
    if (typeof modeServerAktif === 'function' && modeServerAktif() && typeof efektifApiUrl === 'function') {
      const r = await fetch(efektifApiUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(badan) });
      return r.json();
    }
    return api('getTokenAktif', { siswaId: u.id });   // mode lokal
  }

  async function segarkan(paksa) {
    if (minta || !portalTampil() || document.hidden) return;
    if (uid !== state.user.id) { uid = state.user.id; aktif = null; judul = ''; waktu = 0; selesaiSemua = false; jadwalkan(); }
    if (!paksa && aktif !== null && Date.now() - waktu < UMUR_MAKS) return;
    minta = true;
    try {
      const res = await ambil();
      if (res && res.ok && Array.isArray(res.ujian)) {
        aktif = res.ujian.length > 0; judul = aktif ? String(res.ujian[0].judul || '') : ''; selesaiSemua = !aktif && res.semuaSelesai === true; waktu = Date.now();
        terapkan();
      }
      // jika gagal (jaringan/server): status lama dipertahankan; bila belum pernah berhasil, tombol tetap tampil seperti semula
    } catch (e) { /* abaikan */ } finally { minta = false; }
  }

  // Tombol dibuat ulang oleh portal-siswa.js / menu-siswa.js setiap halaman berganti -> beri kelas lagi.
  new MutationObserver(() => { jadwalkan(); if (portalTampil() && (aktif === null || Date.now() - waktu > UMUR_MAKS)) segarkan(false); })
    .observe(document.body, { childList: true, subtree: true });

  // pengaman: tombol mati tidak boleh meneruskan klik
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('.ms-sim.ms-sim-off');
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  document.addEventListener('visibilitychange', () => { if (!document.hidden) segarkan(true); });
  window.addEventListener('focus', () => segarkan(false));
  // v43z529: tidak menarik data selagi siswa diam; sentuhan pertama setelah diam langsung mengecek lagi.
  const BATAS_DIAM = 180000;
  let sentuhTerakhir = Date.now();
  ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => {
    const diam = Date.now() - sentuhTerakhir >= BATAS_DIAM;
    sentuhTerakhir = Date.now();
    if (diam) segarkan(true);
  }, { passive: true, capture: true }));
  setInterval(() => { if (Date.now() - sentuhTerakhir < BATAS_DIAM) segarkan(true); }, JEDA_CEK);
  segarkan(false);
  window.MulaiSimulasi = { segarkan: () => segarkan(true), _status: () => ({ aktif, judul }) };
})();
