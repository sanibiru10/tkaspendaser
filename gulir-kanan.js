/* Bilah gulir kanan-kiri melayang untuk tabel lebar (guru & siswa).
   Tidak mengubah tabel/isi; hanya menambah satu bilah di tepi bawah layar yang tersinkron dengan tabel.
   Hanya untuk perangkat dengan mouse; di layar sentuh geser jari sudah cukup. */
(function () {
  'use strict';
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var SEL = '#tabel-rekap, #daftar-siswa, #daftar-ujian, #tabel-log, #tabel-pemantauan, #tabel-status-login, #tabel-analisis-soal, #dashboard-ujian-terbaru, .sw-tabel-bungkus, .table-wrap, .table-scroll-x, .pj-wrap, .sv-mx-wrap';
  var bar = document.createElement('div'), isi = document.createElement('div');
  bar.id = 'gk-bar'; bar.setAttribute('aria-hidden', 'true'); bar.appendChild(isi);
  var aktif = null, kunci = false, antre = false;

  function bisaGulir(el) {
    if (!el || !el.offsetParent || el.scrollWidth <= el.clientWidth + 2) return false;
    var o = getComputedStyle(el).overflowX;
    return o === 'auto' || o === 'scroll';
  }
  function cari() {
    var vh = window.innerHeight, daftar = document.querySelectorAll(SEL);
    for (var i = 0; i < daftar.length; i++) {
      var el = daftar[i];
      if (!bisaGulir(el)) continue;
      var r = el.getBoundingClientRect();
      // sebagian tabel tampil, dan tepi bawahnya (tempat bilah bawaan) masih di bawah layar
      if (r.top < vh - 80 && r.bottom > vh + 2 && r.width > 120) {
        var x = Math.min(Math.max(r.left + r.width / 2, 0), window.innerWidth - 1), y = vh - 40;
        var t = document.elementFromPoint(x, y);
        if (t && (el === t || el.contains(t))) return el;   // bukan tertutup jendela/modal
      }
    }
    return null;
  }
  function pasang(el) {
    if (aktif && aktif !== el) aktif.removeEventListener('scroll', dariTabel);
    if (el && aktif !== el) el.addEventListener('scroll', dariTabel, { passive: true });
    aktif = el;
  }
  function dariTabel() { if (kunci || !aktif) return; kunci = true; bar.scrollLeft = aktif.scrollLeft; kunci = false; }
  bar.addEventListener('scroll', function () { if (kunci || !aktif) return; kunci = true; aktif.scrollLeft = bar.scrollLeft; kunci = false; }, { passive: true });

  function perbarui() {
    antre = false;
    var el = cari();
    pasang(el);
    if (!el) { bar.classList.remove('tampil'); return; }
    var r = el.getBoundingClientRect();
    bar.style.left = Math.max(r.left, 0) + 'px';
    bar.style.width = Math.min(r.width, window.innerWidth - Math.max(r.left, 0)) + 'px';
    isi.style.width = el.scrollWidth + 'px';
    bar.classList.add('tampil');
    kunci = true; bar.scrollLeft = el.scrollLeft; kunci = false;
  }
  function jadwal() { if (!antre) { antre = true; requestAnimationFrame(perbarui); } }

  function mulai() {
    document.body.appendChild(bar);
    window.addEventListener('scroll', jadwal, { passive: true, capture: true });
    window.addEventListener('resize', jadwal);
    new MutationObserver(jadwal).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    jadwal();
  }
  if (document.body) mulai(); else document.addEventListener('DOMContentLoaded', mulai);
})();
