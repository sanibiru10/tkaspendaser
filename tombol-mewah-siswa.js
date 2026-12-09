/* v43z292 -- Data Siswa: tombol deret atas diberi ikon baru berwarna timbul + tampilan mewah.
   Hanya mengganti kelas ikon & menambah kelas tema (mw, mw-*). Fungsi tombol (onclick, id) TIDAK diubah.
   Tombol yang disuntik skrip lain (Naik Kelas, Arsip Kelas, Nonaktifkan, Hapus Data Ganda) ikut ditangani lewat MutationObserver. */
(function () {
  'use strict';
  const PETA = [
    // [cocok (id atau potongan onclick), ikon, tema, muka]   muka: '' = gading, 'emas', 'navy', 'bahaya'
    ['Guru.segarkan',            'fa-arrows-rotate',   'teal',   ''],
    ['unduhTemplateSiswa',       'fa-file-arrow-down', 'biru',   ''],
    ['rapikanTanggalLahir',      'fa-calendar-check',  'hijau',  ''],
    ['input-import-siswa',       'fa-cloud-arrow-up',  'emas',   'emas'],
    ['btn-naik-kelas',           'fa-graduation-cap',  'ungu',   ''],
    ['btn-arsip-kelas',          'fa-box-archive',     'indigo', ''],
    ['btn-nonaktif-siswa',       'fa-user-slash',      'rose',   ''],
    ['btn-nonaktif-ujian',       'fa-user-clock',      'jingga', ''],
    ['btn-hapus-ganda',          'fa-clone',           'langit', ''],
    ['bukaKartuLogin',           'fa-id-card',         'emas',   'emas'],
    ['unduhAkunSiswa',           'fa-file-excel',      'hijau',  ''],
    ['resetDeviceKelas',         'fa-unlock-keyhole',  'biru',   ''],
    ['btn-belum-mengerjakan',    'fa-hourglass-half',  'emas',   'navy'],
    ['btn-blokir-tidak-ikut',    'fa-user-lock',       'rose',   'bahaya'],
    ['btn-buka-blokir-tidak-ikut','fa-lock-open',      'hijau',  ''],
    ['hapusKelas',               'fa-trash-can',       'merah',  'bahaya']
  ];
  function terapkan(b) {
    if (!b || b.dataset.mw) return;
    const kunci = (b.id || '') + ' ' + (b.getAttribute('onclick') || '');
    const p = PETA.find(x => kunci.indexOf(x[0]) > -1);
    if (!p) return;
    const ik = b.querySelector(':scope > i:first-child'); if (!ik) return;
    b.dataset.mw = '1';
    b.classList.add('mw', 'mw-' + p[2]); if (p[3]) b.classList.add('mw-m-' + p[3]);
    // pertahankan kelas putar (fa-spin) bila ada; ganti hanya nama ikonnya
    const spin = ik.classList.contains('fa-spin');
    ik.className = 'fa-solid ' + p[1] + (spin ? ' fa-spin' : '');
  }
  function semua() {
    const tab = document.getElementById('tab-siswa'); if (!tab) return;
    tab.querySelectorAll('.sw-bar .toolbar-actions > button').forEach(terapkan);
    const t = document.getElementById('btn-tambah-siswa-manual');
    if (t && !t.dataset.mw) { const ik = t.querySelector('i'); if (ik) { t.dataset.mw = '1'; t.classList.add('mw-tambah'); ik.className = 'fa-solid fa-user-plus'; } }
  }
  function mulai() {
    semua();
    const tab = document.getElementById('tab-siswa'); if (!tab) return;
    let tunda = 0;
    new MutationObserver(() => { clearTimeout(tunda); tunda = setTimeout(semua, 30); }).observe(tab, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
