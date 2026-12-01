/* Kalender & pilihan waktu otomatis terbuka saat kolom tanggal/waktu diklik.
   Berlaku untuk semua input type date, time, datetime-local, dan month (Jadwal Token,
   Tanggal Lahir siswa, Jam tayang Pengumuman, dst.), termasuk yang dibuat belakangan.
   Hanya menambah perilaku klik; nilai, tampilan, dan fungsi lain tidak berubah.
   Di HP/layar sentuh tidak dipakai (peramban sudah membuka pemilih sendiri saat diketuk). */
(function () {
  'use strict';
  if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
  var TIPE = { 'date': 1, 'time': 1, 'datetime-local': 1, 'month': 1 };

  var gaya = document.createElement('style');
  gaya.textContent = 'input[type=date]:not(:disabled),input[type=time]:not(:disabled),input[type=datetime-local]:not(:disabled),input[type=month]:not(:disabled){cursor:pointer}';
  document.head.appendChild(gaya);

  document.addEventListener('click', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'INPUT' || !TIPE[el.type]) return;
    if (el.disabled || el.readOnly || typeof el.showPicker !== 'function') return;
    // Klik pada ikon kalender/jam di ujung kanan sudah ditangani peramban sendiri.
    var r = el.getBoundingClientRect();
    if (e.clientX > r.right - 34) return;
    try { el.showPicker(); } catch (err) { /* peramban menolak: tetap bisa diketik */ }
  }, true);
})();
