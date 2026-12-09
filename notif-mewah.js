/* ============================================================================
   NOTIFIKASI MEWAH & POP UP PROSES UNIVERSAL (v43z193)
   Berdiri sendiri — tidak mengubah app.js maupun berkas lain. Dimuat PALING AKHIR (setelah muat-popup.js).

   1) NOTIFIKASI HASIL. Tulisan kotak hijau / merah kecil di POJOK KANAN ATAS (toast) diganti kartu mewah di tengah layar
      (medali emas, judul, pesan):
        - Berhasil   -> kartu zamrud, menutup sendiri (tidak menghalangi klik di belakangnya)
        - Gagal      -> kartu koral + tombol "Mengerti" (tetap tampil sampai dibaca)
        - Perhatian  -> kartu kuning untuk isian yang belum lengkap (mis. "Pilih ujian dahulu")
        - Informasi  -> kartu biru, menutup sendiri
      Pesan beruntun dari jenis yang sama digabung dalam satu kartu. Saat siswa sedang mengerjakan ujian/survei, kartu
      tampil kecil di bagian atas dan tidak pernah menutup layar soal. Cara kerjanya memantau kotak #toast, jadi SEMUA
      pemanggil toast() otomatis ikut tanpa mengubah satu baris pun di berkas lain.

   2) POP UP PROSES UNTUK SEMUA TOMBOL. proses-mewah.js hanya mengenal sebagian aksi. Di sini aksi yang belum dikenal
      (nonaktifkan siswa, impor soal, unggah gambar, cek/hapus data ganda, pengecualian leaderboard, target latihan,
      sertifikat, dst.) ikut memakai pop up proses yang sama, dan aksi baru di masa depan otomatis mendapat judul dari
      namanya. Aksi baca (get...) hanya diberi pop up bila dipicu klik pengguna. Aksi otomatis (ping, simpan jawaban,
      catat aktivitas) dan layar ujian TIDAK pernah diganggu. Pop up baru tampil bila proses > ±0,3 detik, jadi aksi cepat
      tidak berkedip, dan tidak pernah menimpa pop up proses lain yang sedang tampil.

   3) TOMBOL BERLABEL "Memproses..." yang bekerja di perangkat (tanpa server) ikut mendapat pop up proses.

   4) Teks kecil di samping tombol Segarkan ("Diperbarui 10.22.11" / "Gagal memperbarui") dibuat menjadi lencana emas;
      bila gagal, kartu Gagal ikut tampil.
   Dapat dipanggil manual: Notif.sukses('...'), Notif.gagal('...'), Notif.info('...'), Notif.perhatian('...').
   ============================================================================ */
(function () {
  'use strict';
  if (window.Notif) return;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bersih = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const modeUjian = () => {
    const a = document.getElementById('ujian-screen'), b = document.getElementById('survei-screen');
    return !!((a && !a.classList.contains('hidden')) || (b && !b.classList.contains('hidden')));
  };

  /* ==========================================================================
     1) NOTIFIKASI HASIL
     ========================================================================== */
  const JENIS = {
    success: { kelas: 'pr-sukses nt-s', ikon: 'fa-check', lencana: 'Selesai', judul: 'Berhasil', modal: false, tutup: 2300 },
    error:   { kelas: 'pr-gagal nt-e',  ikon: 'fa-xmark', lencana: 'Gagal', judul: 'Terjadi Kendala', modal: true, tutup: 0 },
    warn:    { kelas: 'nt-w',           ikon: 'fa-exclamation', lencana: 'Perhatian', judul: 'Periksa Kembali', modal: true, tutup: 0 },
    info:    { kelas: 'nt-i',           ikon: 'fa-info', lencana: 'Informasi', judul: 'Informasi', modal: false, tutup: 3800 },
  };

  const POLA_ISIAN = /^(isi|pilih|masukkan|lengkapi|centang|tentukan|pastikan|tambahkan|unggah dulu|ketik)\b|wajib (diisi|dipilih)|tidak boleh kosong|belum (dipilih|diisi|ada yang dipilih)|minimal \d|maksimal \d|harus (diisi|dipilih|berisi|\d)/i;
  function jenisDari(kelasToast, teks) {
    if (kelasToast === 'error') return POLA_ISIAN.test(teks) ? 'warn' : 'error';
    if (kelasToast === 'success') return 'success';
    return POLA_ISIAN.test(teks) ? 'warn' : 'info';
  }
  function judulDari(jenis, teks) {
    if (jenis === 'success') {
      if (/disalin|tersalin/i.test(teks)) return 'Tersalin';
      if (/dihapus|terhapus/i.test(teks)) return 'Terhapus';
      if (/disimpan|tersimpan/i.test(teks)) return 'Tersimpan';
      if (/diunduh|terunduh|dicetak/i.test(teks)) return 'Berkas Siap';
      if (/dikirim|terkirim/i.test(teks)) return 'Terkirim';
      if (/diperbarui|diubah|terubah/i.test(teks)) return 'Diperbarui';
      if (/dibuka|diaktifkan|dinonaktifkan|diblokir/i.test(teks)) return 'Status Diperbarui';
      return 'Berhasil';
    }
    if (jenis === 'error') {
      if (/sesi.*berakhir/i.test(teks)) return 'Sesi Berakhir';
      if (/terhubung|koneksi|jaringan|internet|timeout|fetch/i.test(teks)) return 'Koneksi Bermasalah';
      if (/belum diperbarui|deploy ulang|aksi tidak dikenal/i.test(teks)) return 'Server Perlu Diperbarui';
      if (/menyalin/i.test(teks)) return 'Gagal Menyalin';
      return 'Terjadi Kendala';
    }
    if (jenis === 'warn') return 'Periksa Isian';
    return JENIS[jenis].judul;
  }

  let aktif = null;          // {el, jenis, baris[], timer, modal, ...}
  let antre = [];
  let timerAntre = 0;

  function bangun(jenis, ujian) {
    const j = JENIS[jenis];
    const modal = j.modal && !ujian;
    const el = document.createElement('div');
    el.className = 'pr-backdrop nt-backdrop ' + (modal ? 'nt-modal' : 'nt-ringan') + (ujian ? ' nt-ujian' : '');
    const bintang = jenis === 'success' ? '<div class="pr-bintang" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' : '';
    el.innerHTML =
      '<div class="pr-kartu nt-kartu ' + j.kelas + '" role="' + (modal ? 'alertdialog' : 'status') + '" aria-live="' + (jenis === 'error' ? 'assertive' : 'polite') + '"' + (modal ? ' aria-modal="true"' : '') + ' aria-labelledby="nt-judul" aria-describedby="nt-isi">' +
        bintang +
        '<div class="pr-medali" aria-hidden="true"><span class="pr-cincin"></span><span class="pr-cincin pr-dalam"></span><i class="fa-solid ' + j.ikon + ' pr-ikon"></i></div>' +
        '<span class="pr-lencana">' + j.lencana + '</span>' +
        '<h2 class="pr-judul" id="nt-judul"></h2>' +
        '<div class="nt-isi" id="nt-isi"></div>' +
        '<div class="nt-waktu" aria-hidden="true"><i></i></div>' +
        '<div class="pr-aksi nt-aksi"><button type="button" class="nt-tutup">Mengerti</button></div>' +
      '</div>';
    el.querySelector('.nt-tutup').addEventListener('click', () => tutup());
    el.querySelector('.nt-kartu').addEventListener('click', (ev) => { if (!aktif || aktif.modal) return; if (!ev.target.closest('button')) tutup(); });
    if (modal) el.addEventListener('mousedown', (ev) => { if (ev.target === el && aktif && aktif.jenis !== 'error') tutup(); });
    document.body.appendChild(el);
    return { el, modal };
  }

  function isi(a) {
    const kotak = a.el.querySelector('.nt-isi');
    kotak.innerHTML = a.baris.map((b) => '<p class="pr-pesan">' + esc(b) + '</p>').join('');
    a.el.querySelector('.pr-judul').textContent = a.baris.length > 1 && a.jenis === 'success' ? 'Berhasil' : judulDari(a.jenis, a.baris[0]);
    if (a.baris.length > 1) kotak.classList.add('nt-banyak'); else kotak.classList.remove('nt-banyak');
  }

  function jadwalTutup(a) {
    clearTimeout(a.timer);
    const j = JENIS[a.jenis];
    let ms = j.tutup;
    if (!ms && a.ujian) ms = 7000;                       // saat ujian, kartu galat pun tidak menetap
    if (a.jenis === 'warn' && !ms) ms = 0;
    if (!ms) { a.el.classList.remove('nt-berwaktu'); return; }
    ms += Math.min(2600, a.baris.join(' ').length * 16);
    const bar = a.el.querySelector('.nt-waktu i');
    a.el.classList.add('nt-berwaktu');
    if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = 'nt-susut ' + ms + 'ms linear forwards'; }
    a.timer = setTimeout(() => { if (aktif === a) tutup(); }, ms);
  }

  const prosesTampil = () => { try { const s = window.Proses && Proses.saatIni && Proses.saatIni(); return !!(s && s.el); } catch (e) { return false; } };

  function jalankanAntre() {
    clearTimeout(timerAntre); timerAntre = 0;
    if (aktif || !antre.length) return;
    if (prosesTampil()) { timerAntre = setTimeout(jalankanAntre, 250); return; }   // jangan menumpuk di atas pop up proses
    const n = antre.shift();
    tampilSekarang(n.jenis, n.teks);
  }

  function tampilSekarang(jenis, teks) {
    const ujian = modeUjian();
    const b = bangun(jenis, ujian);
    const a = { el: b.el, jenis, baris: [teks], timer: 0, modal: b.modal, ujian, fokusAwal: document.activeElement };
    aktif = a;
    isi(a);
    if (b.modal) {
      document.addEventListener('keydown', onKey, true);
      setTimeout(() => { const t = a.el.querySelector('.nt-tutup'); if (t && aktif === a) t.focus({ preventScroll: true }); }, 90);
    }
    jadwalTutup(a);
  }

  function onKey(ev) {
    if (!aktif || !aktif.modal) return;
    if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); tutup(); }
  }

  function tutup(cepat) {
    const a = aktif; if (!a) return;
    aktif = null;
    clearTimeout(a.timer);
    document.removeEventListener('keydown', onKey, true);
    const selesai = () => {
      a.el.remove();
      if (a.modal && a.fokusAwal && a.fokusAwal.isConnected && typeof a.fokusAwal.focus === 'function') { try { a.fokusAwal.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
      jalankanAntre();
    };
    if (cepat) { selesai(); return; }
    a.el.classList.add('pr-keluar');
    setTimeout(selesai, 240);
  }

  function tampil(jenis, teks) {
    teks = bersih(teks);
    if (!teks) return;
    if (!JENIS[jenis]) jenis = 'info';
    // jenis sama & kartu masih terbuka -> gabungkan (maks. 4 baris, tanpa duplikat)
    if (aktif && aktif.jenis === jenis && !aktif.el.classList.contains('pr-keluar')) {
      if (aktif.baris.indexOf(teks) < 0) { aktif.baris.push(teks); if (aktif.baris.length > 4) aktif.baris.shift(); isi(aktif); }
      jadwalTutup(aktif);
      return;
    }
    // galat yang belum dibaca tidak boleh tergusur oleh pesan ringan -> antre
    if (aktif && (aktif.modal || JENIS[jenis].modal)) {
      if (!antre.some((x) => x.jenis === jenis && x.teks === teks)) antre.push({ jenis, teks });
      return;
    }
    if (aktif) tutup(true);
    if (prosesTampil()) { antre.push({ jenis, teks }); jalankanAntre(); return; }
    tampilSekarang(jenis, teks);
  }

  window.Notif = {
    sukses: (t) => tampil('success', t), gagal: (t) => tampil('error', t),
    perhatian: (t) => tampil('warn', t), info: (t) => tampil('info', t),
    tampil: (jenis, t) => tampil(jenis, t), tutup: () => tutup(),
  };

  // ---- pemantau kotak toast lama: setiap toast baru dialihkan ke kartu mewah ----
  function alihkan(n) {
    if (!n || n.nodeType !== 1 || !n.classList || !n.classList.contains('toast-item')) return;
    const teks = bersih(n.textContent);
    const kls = n.classList.contains('error') ? 'error' : n.classList.contains('success') ? 'success' : '';
    n.remove();
    if (teks) tampil(jenisDari(kls, teks), teks);
  }
  const kotakToast = document.getElementById('toast');
  if (kotakToast) {
    new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(alihkan))).observe(kotakToast, { childList: true });
    Array.prototype.slice.call(kotakToast.children).forEach(alihkan);
    document.documentElement.classList.add('nt-aktif');   // baru sekarang kotak toast lama disembunyikan
  }

  /* ==========================================================================
     2) POP UP PROSES UNTUK SEMUA AKSI
     ========================================================================== */
  let klikAt = 0;
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('button, a, [role="button"], .nav-tab, label, summary') : null;
    if (t) klikAt = Date.now();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.closest && e.target.closest('input, select')) klikAt = Date.now(); }, true);

  // aksi yang TIDAK pernah diberi pop up (otomatis / sudah punya layar sendiri / terjadi saat ujian)
  const SENYAP = new Set(['ping', 'simpanJawaban', 'catatAktivitas', 'logout', 'simpanRiwayatLatihan', 'lapor', 'laporSurvei',
    'submitUjian', 'simpanSurvei', 'getTema', 'getBranding', 'getPortalSiswa', 'getPengumumanSiswa', 'getTokenAktif', 'getPengaturanLock']);

  // [judul, pesan, ikon, tunda ms] — melengkapi daftar di proses-mewah.js (yang sudah dikenal di sana tetap dipakai di sana)
  const EXTRA = {
    nonaktifkanSiswa: ['Memproses Akun Siswa', 'Status akun siswa sedang diperbarui', 'fa-user-slash', 250],
    importSoal: ['Mengimpor Soal', 'Soal sedang dibaca dan disimpan', 'fa-file-import', 200],
    simpanSoal: ['Menyimpan Soal', 'Soal sedang disimpan', 'fa-floppy-disk', 300],
    simpanUjian: ['Menyimpan Ujian', 'Ujian sedang disimpan', 'fa-floppy-disk', 300],
    uploadGambar: ['Mengunggah Gambar', 'Gambar sedang diunggah', 'fa-image', 300],
    uploadBuktiOrek: ['Mengunggah Bukti', 'Berkas bukti sedang diunggah', 'fa-cloud-arrow-up', 300],
    setLatihanUjian: ['Menyimpan Pengaturan Latihan', 'Pengaturan latihan sedang disimpan', 'fa-dumbbell', 300],
    setTargetLatihan: ['Menyimpan Target Latihan', 'Target latihan sedang disimpan', 'fa-bullseye', 300],
    setLbKecuali: ['Menyimpan Pengecualian', 'Daftar pengecualian leaderboard sedang disimpan', 'fa-ranking-star', 300],
    batalLbKecuali: ['Membatalkan Pengecualian', 'Pengecualian leaderboard sedang dibatalkan', 'fa-ranking-star', 300],
    simpanSertifikatGuru: ['Menyimpan Sertifikat', 'Desain sertifikat sedang disimpan', 'fa-award', 300],
    simpanPengaturanTokenSiswa: ['Menyimpan Pengaturan Token', 'Pengaturan token sedang disimpan', 'fa-key', 300],
    cekSiswaGanda: ['Memeriksa Data Ganda', 'Mencari akun siswa yang kembar', 'fa-magnifying-glass', 250],
    hapusSiswaGanda: ['Menghapus Data Ganda', 'Akun ganda sedang dibersihkan', 'fa-broom', 250],
    mulaiLatihan: ['Menyiapkan Latihan', 'Soal latihan sedang disiapkan', 'fa-dumbbell', 300],
    getSurveiSesi: ['Memuat Hasil Survei', 'Jawaban survei sedang dimuat', 'fa-clipboard-list', 350],
    getBuktiOrek: ['Memuat Bukti', 'Berkas bukti sedang dimuat', 'fa-image', 350],
    getHasil: ['Memuat Hasil', 'Hasil ujian sedang dimuat', 'fa-square-poll-vertical', 350],
    getDetailJawabanBanyak: ['Memuat Detail Jawaban', 'Detail jawaban sedang dimuat', 'fa-book-open', 350],
    getSertifikatSiswa: ['Memuat Sertifikat', 'Data sertifikat sedang dimuat', 'fa-award', 350],
    getSertifikatGuru: ['Memuat Sertifikat', 'Data sertifikat sedang dimuat', 'fa-award', 350],
  };

  const KATA_AWAL = [
    [/^get/, 'Memuat', 'fa-spinner', 'sedang dimuat'], [/^simpan/, 'Menyimpan', 'fa-floppy-disk', 'sedang disimpan'],
    [/^hapus/, 'Menghapus', 'fa-trash-can', 'sedang dihapus'], [/^ubah/, 'Mengubah', 'fa-pen-to-square', 'sedang diperbarui'],
    [/^set|^atur/, 'Menyimpan Pengaturan', 'fa-sliders', 'sedang disimpan'], [/^update/, 'Memperbarui', 'fa-pen-to-square', 'sedang diperbarui'],
    [/^import/, 'Mengimpor', 'fa-file-import', 'sedang diimpor'], [/^upload/, 'Mengunggah', 'fa-cloud-arrow-up', 'sedang diunggah'],
    [/^cek/, 'Memeriksa', 'fa-magnifying-glass', 'sedang diperiksa'], [/^kirim/, 'Mengirim', 'fa-paper-plane', 'sedang dikirim'],
    [/^blokir/, 'Memproses Blokir', 'fa-user-lock', 'sedang diproses'], [/^bukaBlokir/, 'Membuka Blokir', 'fa-lock-open', 'sedang diproses'],
    [/^reset/, 'Mereset', 'fa-rotate-left', 'sedang direset'], [/^hitung/, 'Menghitung', 'fa-calculator', 'sedang dihitung'],
    [/^batal/, 'Membatalkan', 'fa-rotate-left', 'sedang dibatalkan'], [/^naik/, 'Menaikkan', 'fa-arrow-up', 'sedang diproses'],
    [/^arsip/, 'Mengarsipkan', 'fa-box-archive', 'sedang diarsipkan'], [/^nonaktif/, 'Memproses Akun', 'fa-user-slash', 'sedang diproses'],
    [/^paksa/, 'Menyinkronkan', 'fa-rotate', 'sedang disinkronkan'], [/^pemantauan/, 'Memproses', 'fa-eye', 'sedang diproses'],
  ];
  function turunkan(action) {
    for (const [re, kata, ikon, ket] of KATA_AWAL) {
      if (!re.test(action)) continue;
      const sisa = action.replace(re, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
      const benda = sisa ? sisa.charAt(0).toUpperCase() + sisa.slice(1) : 'Data';
      const judul = /^Menyimpan Pengaturan$/.test(kata) ? kata : kata + ' ' + benda;
      return [judul, (sisa || 'Data') + ' ' + ket, ikon, /^get/.test(action) ? 350 : 300];
    }
    return null;
  }

  const apiLapis = window.api;
  if (typeof apiLapis === 'function') {
    window.api = function (action) {
      const p = apiLapis.apply(this, arguments);
      try {
        if (!window.Proses || Proses.aktif() || SENYAP.has(action) || modeUjian()) return p;   // sudah ditangani / tidak boleh mengganggu
        const baca = /^get/.test(action);
        if (baca && Date.now() - klikAt > 1500) return p;                                     // pembacaan otomatis -> diam
        const info = EXTRA[action] || turunkan(action);
        if (!info) return p;
        const h = Proses.mulai({ owner: 'api', judul: info[0], pesan: info[1], ikon: info[2], tunda: (typeof Proses.tundaUntuk === 'function' ? Proses.tundaUntuk(action, info[3]) : info[3]) });
        const fin = () => Proses.akhiri(h);
        Promise.resolve(p).then(fin, fin);
      } catch (e) { /* abaikan: pemanggilan tetap berjalan seperti biasa */ }
      return p;
    };
  }

  /* ==========================================================================
     3) TOMBOL BERLABEL "Memproses..." (kerja di perangkat)
     ========================================================================== */
  const POLA_LABEL = /^\s*(Mem|Meng|Meny|Men|Me)[a-z]{3,}[^.…]{0,40}(\.\.\.|…)\s*$/;
  const lacakTombol = new Set();
  function periksaTombol(b) {
    if (!b || b.nodeType !== 1 || b.tagName !== 'BUTTON' || lacakTombol.has(b) || modeUjian()) return;
    if (b.closest('.pr-backdrop, .nt-backdrop')) return;
    const t = bersih(b.textContent);
    if (!POLA_LABEL.test(t) || !window.Proses || Proses.aktif()) return;
    lacakTombol.add(b);
    const judul = t.replace(/(\.\.\.|…)\s*$/, '').trim();
    const h = Proses.mulai({ owner: 'tombol', judul: judul.length > 3 ? judul : 'Sedang Diproses', pesan: 'Mohon tunggu, proses sedang berjalan', ikon: 'fa-gear', tunda: 800 });
    const mulaiAt = Date.now();
    const timer = setInterval(() => {
      const masih = b.isConnected && POLA_LABEL.test(bersih(b.textContent));
      if (masih && Date.now() - mulaiAt < 120000) return;
      clearInterval(timer); lacakTombol.delete(b);
      try { Proses.akhiri(h); } catch (e) { /* abaikan */ }
    }, 250);
  }
  new MutationObserver((muts) => {
    for (const m of muts) {
      const t = m.target && (m.target.nodeType === 1 ? m.target : m.target.parentElement);
      const b = t && t.closest ? t.closest('button') : null;
      if (b) periksaTombol(b);
      m.addedNodes && m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.tagName === 'BUTTON') periksaTombol(n); });
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled'] });

  /* ==========================================================================
     4) Lencana "Diperbarui ..." di samping tombol Segarkan
     ========================================================================== */
  const pantauSegar = (el) => {
    if (!el || el.dataset.ntPantau) return; el.dataset.ntPantau = '1';
    new MutationObserver(() => {
      if (el.classList.contains('gagal') && el.textContent.trim()) {
        el.textContent = '';
        tampil('error', 'Data gagal diperbarui. Periksa koneksi internet, lalu tekan Segarkan sekali lagi.');
      }
      el.classList.toggle('nt-ada', !!el.textContent.trim());
    }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    el.classList.toggle('nt-ada', !!el.textContent.trim());
  };
  document.querySelectorAll('.segar-info').forEach(pantauSegar);
  new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.matches && n.matches('.segar-info')) pantauSegar(n);
    if (n.querySelectorAll) n.querySelectorAll('.segar-info').forEach(pantauSegar);
  }))).observe(document.body, { childList: true, subtree: true });
})();
