/* ============================================================================
   TOMBOL SEMUA MENU MEWAH (v43z306) — pasangan tombol-semua-mewah.css
   Menandai tombol bervarian (secondary/accent/danger/violet/ok/warn/info/small/icon) dengan kelas .tm
   + warna varian (.tm-v-*), dan menambahkan ikon bila tombol belum punya (dipilih dari kata pada teks).
   Hanya tampilan: teks, id, onclick tidak diubah. Tombol berkelas lain (Unduh, Segarkan, Kembali, tab,
   chip, Data Siswa .mw, dll.) dilewati. Bila skrip ini gagal, tombol tampil seperti sebelumnya.
   ============================================================================ */
(function () {
  'use strict';
  var RUANG = '#guru-portal, #detail-screen, .modal';
  var LEWATI = '.btn-salin-token, .rt-btn, [data-no-ikon], .soal-grid button, .tgl, .nav-tab, .detail-tab, .mw';
  var VARIAN = { secondary: 1, accent: 1, danger: 1, violet: 1, ok: 1, warn: 1, info: 1, small: 1 };
  var BOLEH = { secondary: 1, accent: 1, danger: 1, violet: 1, ok: 1, warn: 1, info: 1, small: 1, icon: 1, hidden: 1 };
  var URUT = ['danger', 'accent', 'violet', 'ok', 'warn', 'info'];

  // [pola teks, ikon] — urutan menentukan prioritas
  var PETA = [
    [/^(hapus|buang|singkirkan)/i, 'trash-can'],
    [/^(simpan|terapkan)/i, 'floppy-disk'],
    [/^(batal|tutup|nanti|tidak)/i, 'xmark'],
    [/^(tambah|buat|baru|\+)/i, 'plus'],
    [/^(ubah|edit|ganti nama)/i, 'pen'],
    [/^(lihat|detail|buka detail|tinjau|pratinjau)/i, 'eye'],
    [/^(salin|duplikat|kloning)/i, 'copy'],
    [/^(kirim|publikasi|terbitkan)/i, 'paper-plane'],
    [/^(cari|temukan)/i, 'magnifying-glass'],
    [/^(impor|import|unggah|upload)/i, 'file-import'],
    [/^(ekspor|export)/i, 'file-export'],
    [/^(kembali|sebelumnya)/i, 'arrow-left'],
    [/^(lanjut|selanjutnya|berikut)/i, 'arrow-right'],
    [/^(reset|atur ulang|pulihkan|kembalikan|urungkan)/i, 'rotate-left'],
    [/^(aktifkan)/i, 'power-off'],
    [/^(buka)/i, 'lock-open'],
    [/^(kunci|nonaktifkan|blokir|tahan)/i, 'lock'],
    [/^(arsip)/i, 'box-archive'],
    [/^(pilih semua|centang)/i, 'check-double'],
    [/^(izinkan|pilih|ya\b|ok\b|oke|setuju|konfirmasi|selesai|proses|jalankan|mulai)/i, 'check'],
    [/^(keluar|logout)/i, 'right-from-bracket']
  ];

  function kelasVarian(b) {
    for (var i = 0; i < URUT.length; i++) if (b.classList.contains(URUT[i])) return URUT[i];
    if (b.dataset.tmTanpaKelas === '1') return varianTeks(b);
    return '';
  }
  // tombol tanpa kelas apa pun (mis. "Buat Ujian Baru", "Aktifkan", "Tutup"): dihias bila bukan tab/pilihan/navigasi
  var ATRIBUT_LEWATI = ['data-tab', 'data-m', 'data-f', 'data-aksi', 'data-act', 'data-saring', 'data-filter', 'role', 'aria-pressed', 'aria-selected'];
  function tanpaKelasLayak(b) {
    if (b.classList.length && !Array.prototype.every.call(b.classList, function (n) { return n === 'tm' || n.indexOf('tm-') === 0 || n === 'hidden'; })) return false;
    for (var i = 0; i < ATRIBUT_LEWATI.length; i++) if (b.hasAttribute(ATRIBUT_LEWATI[i])) return false;
    if (b.closest('nav, header, .sidebar, .menu-hero, .rb-seg, .modal-close, [role="tablist"], [role="group"]')) return false;
    var t = (b.textContent || '').replace(/\s+/g, ' ').trim();
    return !!t && t.length <= 40 && !!b.closest('#guru-portal .main, #guru-portal .panel');
  }
  function varianTeks(b) {
    var t = (b.textContent || '').trim();
    if (/^(hapus|nonaktifkan|blokir|keluar|reset)/i.test(t)) return 'danger';
    if (/^(buat|tambah|simpan|terapkan)/i.test(t)) return 'accent';
    if (/^(aktifkan)/i.test(t)) return 'ok';
    return '';
  }
  function layak(b) {
    if (!b.closest(RUANG) || b.matches(LEWATI)) return false;
    var ada = false, c = b.classList, asli = 0;
    for (var q = 0; q < c.length; q++) if (c[q] !== 'tm' && c[q].indexOf('tm-') !== 0 && c[q] !== 'hidden') asli++;
    if (!asli) {
      if (tanpaKelasLayak(b)) { b.dataset.tmTanpaKelas = '1'; return true; }
      delete b.dataset.tmTanpaKelas; return false;
    }
    delete b.dataset.tmTanpaKelas;
    for (var i = 0; i < c.length; i++) {
      var n = c[i];
      if (n === 'tm' || n.indexOf('tm-') === 0) continue;
      if (!BOLEH[n]) return false;
      if (VARIAN[n]) ada = true;
    }
    return ada;
  }
  function bersihkan(b) {
    var buang = [];
    for (var i = 0; i < b.classList.length; i++) { var n = b.classList[i]; if (n === 'tm' || n.indexOf('tm-') === 0) buang.push(n); }
    buang.forEach(function (n) { b.classList.remove(n); });
    b._tmSig = null;
  }
  function ikonAwal(b) {
    var n = b.firstElementChild;
    return n && n.tagName === 'I' && /\bfa-/.test(n.className) ? n : null;
  }
  // v43z309: tombol aksi Rekap Nilai — emoji 🔍 di depan "Detail Jawaban" diganti ikon (seragam dengan tombol lain)
  function ikonRekap(b) {
    if (b.dataset.tmRekap === '1' || !b.matches('#tabel-rekap td.aksi > button')) return;
    var n = b.firstChild;
    while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
    if (!n || n.nodeType !== 3) return;
    var t = n.nodeValue.replace(/^\s+/, '');
    if (t.indexOf('\uD83D\uDD0D') !== 0) return;
    var i = document.createElement('i');
    i.className = 'fa-solid fa-magnifying-glass'; i.setAttribute('aria-hidden', 'true');
    n.nodeValue = t.slice(2).replace(/^[\uFE0E\uFE0F]/, '').replace(/^\s+/, '');
    b.insertBefore(i, n);
    b.dataset.tmRekap = '1';
  }
  function proses(b) {
    ikonRekap(b);
    var sig = b.className + '|' + b.innerHTML;
    if (b._tmSig === sig) return;
    if (!layak(b)) { if (b.classList.contains('tm')) bersihkan(b); b._tmSig = null; return; }
    // ikon dari kata pada teks, hanya bila belum ada ikon sama sekali
    if (!b.querySelector('i.fa-solid, i.fa-regular, i.fa-brands')) {
      var teks = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (teks && teks.length <= 40) {
        for (var k = 0; k < PETA.length; k++) {
          if (PETA[k][0].test(teks)) {
            var i = document.createElement('i');
            i.className = 'fa-solid fa-' + PETA[k][1]; i.setAttribute('aria-hidden', 'true');
            b.insertBefore(i, b.firstChild);
            break;
          }
        }
      }
    }
    var v = kelasVarian(b);
    ['accent', 'danger', 'violet', 'ok', 'warn', 'info'].forEach(function (x) { b.classList.remove('tm-v-' + x); });
    b.classList.add('tm');
    if (v) b.classList.add('tm-v-' + v);
    var ik = ikonAwal(b);
    var kosong = !(b.textContent || '').trim();
    b.classList.toggle('tm-ik', !!ik);
    b.classList.toggle('tm-saja', !!ik && kosong);
    b._tmSig = b.className + '|' + b.innerHTML;
  }

  function pindaiSemua() {
    try {
      var a = document.querySelectorAll('button');
      for (var i = 0; i < a.length; i++) proses(a[i]);
    } catch (e) { console.error('tombol-semua-mewah: dilewati', e); }
  }
  // hanya simpul yang baru muncul / tombol yang isinya berubah (hemat saat tabel besar diperbarui)
  var baru = [], tunda = 0;
  function sapu() {
    var a = baru; baru = [];
    try {
      for (var k = 0; k < a.length; k++) {
        var n = a[k];
        if (!n || n.nodeType !== 1 || !n.isConnected) continue;
        if (n.tagName === 'BUTTON') proses(n);
        else { var d = n.querySelectorAll('button'); for (var j = 0; j < d.length; j++) proses(d[j]); }
      }
    } catch (e) { console.error('tombol-semua-mewah: dilewati', e); }
  }
  function mulai() {
    pindaiSemua(); setTimeout(pindaiSemua, 700);
    try {
      new MutationObserver(function (muts) {
        for (var m = 0; m < muts.length; m++) {
          var t = muts[m].target, ad = muts[m].addedNodes;
          var btn = t && t.nodeType === 1 && t.closest ? t.closest('button') : null;
          if (btn) baru.push(btn);
          for (var j = 0; j < ad.length; j++) if (ad[j].nodeType === 1) baru.push(ad[j]);
        }
        if (baru.length) { clearTimeout(tunda); sapu(); } // v43z310: langsung (sebelum layar digambar) agar tombol tidak sempat tampil polos lalu berubah = kedip
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) { /* abaikan */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
