/* v43z335-337 — Mengunci gulir halaman selama ada jendela/lapisan yang terbuka di atas halaman:
   Pratinjau (Soal, Pengumuman, Pemeliharaan), jendela isian/detail (.modal-backdrop), dialog & proses,
   Naik Kelas, Rekap Belum, Saran, pengecualian Leaderboard, penampil Materi, Kumpulkan, dan jendela ANBK.
   Hanya menambah/melepas kelas "gulir-pratinjau-terkunci" pada <html>; tidak menyentuh data atau fungsi lain.
   Jendela dianggap terbuka hanya bila benar-benar tampil (bukan display:none / tersembunyi), jadi kunci tidak
   tertinggal walau jendela ditutup lewat kelas hidden, atribut hidden, style, atau dihapus dari halaman. */
(function () {
  'use strict';
  var KELAS = 'gulir-pratinjau-terkunci', root = document.documentElement, aktif = false, jadwal = 0;
  var SEL = '.modal-backdrop, .pm-prev, .nt-backdrop, .pr-backdrop, .nk-backdrop, .rb-backdrop, .sr-backdrop, ' +
            '#survei-screen.sv-pratinjau, .kc-bg, .lbk-ov, .lbks-ov, .mtv, .kumpul-backdrop, .anbk-modal-bg, #overlay-kirim, .bg-backdrop';
  function tampil(el) {
    if (!el || !el.getClientRects || el.getClientRects().length === 0) return false;
    var cs = window.getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.pointerEvents !== 'none';
  }
  function adaLapisan() {
    var daftar = document.querySelectorAll(SEL);
    for (var i = 0; i < daftar.length; i++) if (tampil(daftar[i])) return true;
    var t = document.querySelector('.pmh-backdrop .pmh-tombol');   // pemeliharaan: hanya mode pratinjau (guru)
    return !!(t && /pratinjau/i.test(t.textContent || ''));
  }
  function periksa() {
    jadwal = 0;
    var ada = adaLapisan();
    if (ada === aktif) return;
    aktif = ada; root.classList.toggle(KELAS, ada);
  }
  function tunda() { if (!jadwal) jadwal = (window.requestAnimationFrame || setTimeout)(periksa); }
  function mulai() {
    if (!document.body) return;
    new MutationObserver(tunda).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    periksa();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
