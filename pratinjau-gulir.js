/* v43z335/336 — Mengunci gulir halaman selama jendela Pratinjau terbuka (Pratinjau Soal, Pengumuman, Pemeliharaan)
   dan (v43z336) selama jendela isian/detail (.modal-backdrop) mana pun terbuka.
   Hanya menambah/melepas kelas "gulir-pratinjau-terkunci" pada <html>; tidak menyentuh data atau fungsi lain. */
(function () {
  'use strict';
  var KELAS = 'gulir-pratinjau-terkunci', root = document.documentElement, aktif = false, jadwal = 0;
  function adaPratinjau() {
    if (document.querySelector('.modal-backdrop:not(.hidden), .pm-prev')) return true;
    var t = document.querySelector('.pmh-backdrop .pmh-tombol');   // pemeliharaan: hanya mode pratinjau (guru)
    return !!(t && /pratinjau/i.test(t.textContent || ''));
  }
  function periksa() {
    jadwal = 0;
    var ada = adaPratinjau();
    if (ada === aktif) return;
    aktif = ada; root.classList.toggle(KELAS, ada);
  }
  function tunda() { if (!jadwal) jadwal = (window.requestAnimationFrame || setTimeout)(periksa); }
  function mulai() {
    if (!document.body) return;
    new MutationObserver(tunda).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    periksa();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
