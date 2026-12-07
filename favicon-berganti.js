/* Ikon di tab browser berganti warna perlahan (Burgundy, Rose Gold, Royal Plum, dst.).
   Hanya memakai ikon bawaan; kalau guru memasang logo sendiri (Identitas Aplikasi), putaran berhenti.
   Tidak mengubah ikon layar utama HP (itu gambar tetap, lihat ganti-ikon.py). Berhenti saat tab tidak aktif. */
(function () {
  'use strict';
  var TEMA = ['burgundy-wine', 'rose-gold', 'royal-plum', 'midnight-black', 'champagne-pink', 'pink-mewah', 'emerald-green', 'deep-teal'];
  var JEDA = 4000;
  var link = document.getElementById('app-favicon');
  if (!link) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var i = 0;
  function bawaan() {
    var h = link.getAttribute('href') || '';
    return /^icons\/(logo-test-32\.png|tema\/)/.test(h);
  }
  setInterval(function () {
    if (document.hidden || !bawaan()) return;
    i = (i + 1) % TEMA.length;
    link.setAttribute('href', 'icons/tema/' + TEMA[i] + '/logo-test-32.png');
  }, JEDA);
})();
