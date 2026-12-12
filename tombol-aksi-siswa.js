/* v43z382 — Menjeda animasi tombol mewah yang sedang di luar layar (hemat baterai/CPU di HP). Hanya menambah/melepas kelas .ak-jeda;
   tidak mengubah tombol, data, atau berkas lain. Tanpa IntersectionObserver (peramban lama) tidak melakukan apa-apa: animasi tetap jalan seperti biasa.
   Kembali ke v43z381: hapus <script> berkas ini di index.html (dan namanya di sw.js). */
(function () {
  'use strict';
  if (typeof IntersectionObserver === 'undefined' || typeof WeakSet === 'undefined') return;
  var SEL = '#sw-screen .sw-ph .sw-btn.mini, #sw-screen td .sw-btn.mini, #sw-screen .sw-chip, #sw-segarkan, .upp-seg button, .upp-lihat';
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('ak-jeda', !e.isIntersecting); });
  }, { rootMargin: '40px' });
  var sudah = new WeakSet(), tmr = null;
  function pindai() {
    try {
      var d = document.querySelectorAll(SEL);
      for (var i = 0; i < d.length; i++) { if (!sudah.has(d[i])) { sudah.add(d[i]); io.observe(d[i]); } }
    } catch (e) { /* abaikan */ }
  }
  function jadwal() { if (tmr) return; tmr = setTimeout(function () { tmr = null; pindai(); }, 250); }
  function mulai() {
    pindai();
    try { new MutationObserver(jadwal).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* abaikan */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
