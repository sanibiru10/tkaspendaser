/* ============================================================================
   FILTER SEMUA MENU MEWAH (v43z306)
   Memakai ulang gaya & dropdown buatan dari filter-siswa-mewah.css/.js (yang dipakai Data Siswa)
   untuk SEMUA baris filter di portal guru: Rekap Nilai, Rekap Ikut, Latihan, Analisis Latihan,
   Saran, Leaderboard, Leaderboard Survei, Survei, Hasil Tes, Analisis, Analisis Materi,
   Perkembangan, Log Pelanggaran, dan filter di Bank Soal.

   Cara kerja (hanya tampilan, id/onchange/oninput tidak diubah):
   - <select> di dalam .filter-bar dibungkus <span class="fs-pilih"> + ikon timbul berwarna,
     lalu diberi dropdown buatan oleh FilterMewah.perindah (select asli tetap sumber nilai).
   - <input type="search"> dibungkus <span class="sw-cari"> + ikon kaca pembesar
     (emoji 🔍 di awal placeholder dibuang karena sudah ada ikon).
   - <label class="filter-cek"> diberi ikon (emoji di depan teks diganti ikon) + penanda centang.
   - Bagian yang digambar ulang lewat kode ikut dihiasi otomatis (MutationObserver).
   Jika filter-siswa-mewah.js gagal dimuat atau skrip ini error, semua filter tetap berfungsi
   dengan tampilan lama. Rollback: hapus <script>/<link> berkas ini.
   ============================================================================ */
(function () {
  'use strict';

  var PORTAL = '#guru-portal';

  // [pola pada id + title + aria-label, warna, ikon] — urutan menentukan prioritas
  var PETA_PILIH = [
    [/kelas/i, 'emas', 'school'],
    [/urut/i, 'ungu', 'arrow-down-wide-short'],
    [/jumlah|teratas/i, 'ungu', 'list-ol'],
    [/cakupan/i, 'navy', 'bullseye'],
    [/waktu/i, 'biru', 'clock'],
    [/kategori/i, 'biru', 'tags'],
    [/(^|[-_ ])isi\b|pdf/i, 'merah', 'file-pdf'],
    [/paket/i, 'navy', 'box-archive'],
    [/mode|hitung|dasar/i, 'kuning', 'calculator'],
    [/saring|perhatian/i, 'merah', 'filter'],
    [/status|tampil/i, 'hijau', 'circle-user'],
    [/ujian|simulasi|tes\b/i, 'biru', 'file-pen']
  ];
  var PETA_CEK = [
    [/blokir/i, 'ban'],
    [/cepat/i, 'bolt'],
    [/lengkap/i, 'circle-check'],
    [/menurun|turun/i, 'arrow-trend-down'],
    [/kurang/i, 'triangle-exclamation'],
    [/cek|abaikan/i, 'eye-slash']
  ];
  var EMOJI_AWAL = /^\s*(?:\uD83D\uDEAB|\u26A1|\u26A0|\u2705|\uD83D\uDC41|\uD83D\uDD0D)\uFE0F?\s*/;

  function api() { return window.FilterMewah; }

  function pilihIkon(sel) {
    var kunci = [sel.id, sel.getAttribute('title'), sel.getAttribute('aria-label')].join(' ');
    for (var i = 0; i < PETA_PILIH.length; i++) if (PETA_PILIH[i][0].test(kunci)) return [PETA_PILIH[i][1], PETA_PILIH[i][2]];
    return ['biru', 'filter'];
  }

  function hiasiPilih(sel) {
    if (sel._fsHias || !sel.parentNode) return;
    sel._fsHias = true;
    if (sel.closest('.fs-pilih') || sel.multiple || sel.size > 1) return;
    var f = api(); if (!f || typeof f.perindah !== 'function') return;
    var p = pilihIkon(sel);
    var wrap = document.createElement('span'); wrap.className = 'fs-pilih';
    var ik = document.createElement('i');
    ik.className = 'fs-ik fs-ik-' + p[0] + ' fa-solid fa-' + p[1]; ik.setAttribute('aria-hidden', 'true');
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(ik); wrap.appendChild(sel);
    if (/ujian/i.test(sel.id) && !/daftar-ujian/.test(sel.id)) wrap.classList.add('fs-lebar'); // v43z600: filter Kelola Ujian tidak ikut dilebarkan
    f.perindah(wrap);
  }

  function hiasiCari(inp) {
    if (inp._fsHias || !inp.parentNode) return;
    inp._fsHias = true;
    if (inp.closest('.sw-cari, .fs-cari, .db-cari')) return;
    var w = document.createElement('span'); w.className = 'sw-cari fs-auto';
    var i = document.createElement('i'); i.className = 'fa-solid fa-magnifying-glass'; i.setAttribute('aria-hidden', 'true');
    inp.parentNode.insertBefore(w, inp); w.appendChild(i); w.appendChild(inp);
    var ph = inp.getAttribute('placeholder');
    if (ph) inp.setAttribute('placeholder', ph.replace(/^\s*\uD83D\uDD0D\s*/, ''));
  }

  function hiasiCek(lbl) {
    if (lbl._fsHias) return;
    lbl._fsHias = true;
    var cb = lbl.querySelector('input[type="checkbox"]');
    if (!cb) return;
    // buang emoji di depan teks (diganti ikon)
    for (var n = lbl.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = n.nodeValue.replace(EMOJI_AWAL, ' '); break; }
    }
    if (!lbl.querySelector('i')) {
      var kunci = [cb.id, lbl.getAttribute('title'), lbl.textContent].join(' ');
      var ikon = 'filter';
      for (var k = 0; k < PETA_CEK.length; k++) if (PETA_CEK[k][0].test(kunci)) { ikon = PETA_CEK[k][1]; break; }
      var i = document.createElement('i'); i.className = 'fa-solid fa-' + ikon + ' fs-cek-ik'; i.setAttribute('aria-hidden', 'true');
      cb.insertAdjacentElement('afterend', i);
    }
    var f = api(); if (f && typeof f.pasangCek === 'function') f.pasangCek(lbl);
  }

  function pindai() {
    try {
      if (!api()) return;
      var a, i;
      a = document.querySelectorAll(PORTAL + ' .filter-bar select, ' + PORTAL + ' #tab-bank-soal .toolbar select[id^="filter-"], ' + PORTAL + ' .toolbar > select[id^="pilih-ujian-"], ' + PORTAL + ' .toolbar > select#ht-ujian');
      for (i = 0; i < a.length; i++) hiasiPilih(a[i]);
      a = document.querySelectorAll(PORTAL + ' .filter-bar input[type="search"]');
      for (i = 0; i < a.length; i++) hiasiCari(a[i]);
      a = document.querySelectorAll(PORTAL + ' .filter-bar .filter-cek');
      for (i = 0; i < a.length; i++) hiasiCek(a[i]);
    } catch (e) { console.error('filter-semua-mewah: dilewati', e); }
  }

  var tunda = 0;
  function jadwalkan() { clearTimeout(tunda); tunda = setTimeout(pindai, 120); }

  function mulai() {
    pindai();
    var akar = document.querySelector(PORTAL);
    if (akar && !akar._fsAwas) {
      akar._fsAwas = true;
      try { new MutationObserver(jadwalkan).observe(akar, { childList: true, subtree: true }); } catch (e) { /* abaikan */ }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
