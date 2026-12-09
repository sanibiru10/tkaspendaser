/* ============================================================================
   POP UP MEMUAT DATA (v43z165) — memakai pop up proses mewah (proses-mewah.js) setiap kali guru MEMUAT data
   dari server di menu Portal Guru:
   - saat membuka sebuah menu (Dashboard, Bank Soal, Kelola Ujian, Rekap Nilai, Data Siswa, Status Login, Analisis,
     Log Pelanggaran, Pemantauan, Hasil Tes/Survei, Rekap Keikutsertaan, Latihan Siswa, Soal Sering Salah,
     Analisis Materi, Perkembangan, Pengumuman, Saran, dst.)
   - saat menekan tombol Segarkan, dan saat mengganti pilihan (mis. memilih ujian) di Portal Guru
   Cara kerja: permintaan data (api get...) yang dimulai segera setelah pemicu di atas dilacak; pop up tampil bila
   memuat lebih dari ±0,1 detik, tetap satu pop up selama rangkaian permintaan berlanjut, lalu menutup sendiri.
   - Penyegaran otomatis berkala (realtime) TIDAK memunculkan pop up.
   - Tidak menimpa pop up proses lain yang sedang tampil. Tidak mengubah isi/cara kerja data.
   - Leaderboard & Leaderboard Survei memakai MuatPopup.mulai/kemajuan/akhiri langsung (batang kemajuan n/N).
   Dimuat SETELAH proses-mewah.js dan semua menu guru.
   ============================================================================ */
(function () {
  'use strict';
  if (window.MuatPopup) return;
  const TUNDA = 800;          // ms: pop up baru tampil bila memuat lebih lama dari ini (v43z278: 100 -> 800 agar muat cepat tidak berkedip)
  const JENDELA = 2500;       // ms: sejak pemicu, permintaan data pertama dianggap dimulai pengguna
  const JEDA = 250;           // ms: jeda antar permintaan beruntun sebelum pop up ditutup

  // ---- API untuk modul lain ----
  function mulai(judul, pesan, ikon) {
    try {
      if (!window.Proses || Proses.aktif()) return null;   // sudah ada pop up lain -> jangan menimpa
      return Proses.mulai({ owner: 'muat', judul: judul, pesan: pesan, ikon: ikon || 'fa-spinner', tunda: TUNDA });
    } catch (e) { return null; }
  }
  function kemajuan(h, pesan, judul, ikon) {
    try { if (h && Proses.saatIni && Proses.saatIni() === h) Proses.perbarui({ pesan: pesan, judul: judul, ikon: ikon }); } catch (e) { /* abaikan */ }
  }
  function akhiri(h) { try { if (h && Proses.akhiri) Proses.akhiri(h); } catch (e) { /* abaikan */ } }
  window.MuatPopup = { mulai, kemajuan, akhiri };

  // ---- pelacak otomatis permintaan data menu guru ----
  const BACA = new Set(['getDaftarSiswa', 'getDaftarUjian', 'getBankSoal', 'getRekapNilai', 'getRekapSurvei', 'getRekapLatihan',
    'getAnalisisMateri', 'getAnalisisSoal', 'getAnalisisLatihan', 'getLogPelanggaran', 'getPemantauanUjian', 'getPengumuman',
    'getSaran', 'getPaketSurvei', 'getPengaturanLock']);
  let izinSampai = 0, h = null, tutupan = null, jml = 0, timerJeda = 0;
  const picu = () => { izinSampai = Date.now() + JENDELA; };

  function labelMenu() {
    const t = document.querySelector('#guru-portal .nav-tab.active');
    let nama = '', ikon = '';
    if (t) {
      const sp = t.querySelector('span'); nama = ((sp ? sp.textContent : t.textContent) || '').replace(/\s+/g, ' ').trim();
      const i = t.querySelector('i'); if (i) { const m = /\bfa-(?!solid|regular|brands|fw|lg|nav)[a-z0-9-]+/.exec(i.className || ''); if (m) ikon = m[0]; }
    }
    return { judul: nama && nama.length < 40 ? 'Memuat ' + nama : 'Memuat Data', ikon: ikon || 'fa-spinner' };
  }

  function lacak(p) {
    if (!window.Proses || !p || typeof p.then !== 'function') return;
    if (h && Proses.saatIni() !== h) h = null;                       // pop up lama sudah tertutup
    if (!h && tutupan && Proses.saatIni() === tutupan && tutupan.mode === 'kerja') {   // rangkaian berlanjut: hidupkan lagi
      clearTimeout(tutupan.timerAkhir); h = tutupan;
    }
    if (!h) {
      if (Date.now() > izinSampai) return;                           // bukan dipicu pengguna (mis. penyegaran otomatis)
      const l = labelMenu();
      h = mulai(l.judul, 'Mengambil data terbaru dari server', l.ikon);
      if (!h) return;                                                // ada pop up proses lain
    }
    clearTimeout(timerJeda);
    jml++;
    const fin = () => {
      jml = Math.max(0, jml - 1);
      if (jml > 0) return;
      clearTimeout(timerJeda);
      if (h && !h.el) { akhiri(h); h = null; return; }                // belum sempat tampil (muat cepat) -> batalkan, tanpa kedip
      timerJeda = setTimeout(() => { if (jml === 0 && h) { tutupan = h; akhiri(h); h = null; } }, JEDA);
    };
    p.then(fin, fin);
  }

  const apiLapis = window.api;
  if (typeof apiLapis === 'function') {
    window.api = function (action) {
      const p = apiLapis.apply(this, arguments);
      try { if (BACA.has(action)) lacak(p); } catch (e) { /* abaikan */ }
      return p;
    };
  }

  // ---- pemicu dari pengguna ----
  if (typeof UI !== 'undefined' && UI && typeof UI.gantiTabGuru === 'function') {
    const asli = UI.gantiTabGuru;
    UI.gantiTabGuru = function () { picu(); return asli.apply(this, arguments); };
  }
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('#guru-portal .btn-segarkan') : null;
    if (b) picu();
  }, true);
  document.addEventListener('change', (e) => {
    const s = e.target && e.target.closest ? e.target.closest('#guru-portal select') : null;
    if (s) picu();
  }, true);
})();
