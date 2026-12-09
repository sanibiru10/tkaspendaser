/* ============================================================================
   POP UP PROSES MEWAH
   Mengganti tulisan hijau kecil di pojok ("Mengunggah gambar...", "Menyimpan 40 soal...", dst.) dengan pop up
   elegan di tengah layar: medali emas berputar, judul, pesan, batang kemajuan (angka "5/12" terbaca otomatis),
   lalu berubah menjadi Selesai (hijau) atau Gagal (merah) begitu proses berakhir.

   Cara kerja (tanpa mengubah app.js / berkas lain):
   1. toast('Mengunggah ...')  -> tanpa jenis dan memuat "..." dianggap PROGRES  -> pop up tampil / diperbarui.
   2. toast('...', 'success' | 'error') saat pop up tampil -> pop up berubah jadi Selesai / Gagal (lalu menutup sendiri
      bila Selesai). Bila tidak ada pop up, toast biasa tetap muncul seperti semula.
   3. jalankanDenganTombolSibuk (tombol Simpan Soal / Simpan Ujian / Tambah Siswa) dibungkus: pop up muncul bila proses
      lebih dari ±0,3 detik, sehingga kesalahan isian yang cepat tetap tampil sebagai toast biasa.
   4. Kemajuan PDF/ZIP (Hasil Tes, Laporan PDF Siswa, Rekap Analisis Topik) dipantau dari teks progresnya.
   Pengaman: pop up tidak akan "nyangkut" -- menutup sendiri bila tidak ada kegiatan, dan muncul tombol Tutup
   bila proses terlalu lama. Dapat dipanggil manual: Proses.mulai({judul, pesan, persen}) ... Proses.sukses(pesan).
   ============================================================================ */
(function () {
  'use strict';
  if (window.Proses) return;

  const MIN_TAMPIL = 700;      // ms: pop up minimal tampil sebelum berubah ke hasil (agar tidak berkedip)
  const TUTUP_SUKSES = 1800;   // ms: Selesai menutup sendiri
  const TUNDA_TOMBOL = 800;    // ms: tunda untuk proses tombol (v43z278: 300 -> 800 agar proses singkat tidak berkedip)
  const IDLE_TUTUP = 5000;     // ms: tanpa kegiatan & tanpa permintaan jaringan -> tutup sendiri
  const BATAS_MAKS = 240000;   // ms: batas mutlak
  const TOMBOL_TUTUP_SETELAH = 15000;

  let S = null;     // proses aktif {mode, owner, judul, pesan, persen, ikon, mulai, ubah, tampilAt, el, ...}
  let timerSukses = null;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bersih = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const tanpaTitik = (s) => bersih(s).replace(/[.…\s]+$/, '');

  // ---- judul & ikon otomatis dari kata kerja pada pesan ----
  const ATURAN = [
    [/pdf|zip|laporan/i, 'fa-file-pdf', 'Menyusun Dokumen'],
    [/gambar|logo/i, 'fa-image', null],
    [/cadangan|memulihkan|pulihkan/i, 'fa-database', 'Cadangan Data'],
    [/google sheets/i, 'fa-table-cells', 'Sinkron Google Sheets'],
    [/mengunggah|unggah|terunggah/i, 'fa-cloud-arrow-up', 'Mengunggah Data'],
    [/menyimpan/i, 'fa-floppy-disk', 'Menyimpan Data'],
    [/menghapus/i, 'fa-trash-can', 'Menghapus Data'],
    [/memindahkan/i, 'fa-box-archive', 'Memindahkan ke Arsip'],
    [/mengembalikan/i, 'fa-rotate-left', 'Mengembalikan Data'],
    [/mengubah nama/i, 'fa-pen-to-square', 'Mengubah Nama'],
    [/mengambil|menarik|mengumpulkan/i, 'fa-cloud-arrow-down', 'Mengambil Data'],
    [/mengirim/i, 'fa-paper-plane', 'Mengirim Data'],
    [/menghitung/i, 'fa-calculator', 'Menghitung Nilai'],
    [/rumus|mengonversi|dikonversi/i, 'fa-square-root-variable', 'Mengonversi Rumus'],
    [/memuat/i, 'fa-spinner', 'Memuat Data'],
    [/menyiapkan|menyusun|membuat/i, 'fa-hourglass-half', 'Menyiapkan'],
  ];
  function tebak(pesan) {
    for (const [re, ikon, judul] of ATURAN) {
      if (re.test(pesan)) {
        let j = judul;
        if (!j) j = /logo/i.test(pesan) ? (/menyisipkan/i.test(pesan) ? 'Menyisipkan Gambar' : 'Mengunggah Logo') : (/menyisipkan/i.test(pesan) ? 'Menyisipkan Gambar' : 'Mengunggah Gambar');
        if (/mengunggah|terunggah/i.test(pesan) && /soal/i.test(pesan)) j = 'Mengunggah Soal';
        else if (/menyimpan/i.test(pesan) && /soal/i.test(pesan)) j = 'Menyimpan Soal';
        else if (/menghapus/i.test(pesan) && /soal/i.test(pesan)) j = 'Menghapus Soal';
        else if (/menghapus/i.test(pesan) && /nilai/i.test(pesan)) j = 'Menghapus Nilai';
        return { ikon, judul: j };
      }
    }
    return { ikon: 'fa-gear', judul: 'Sedang Diproses' };
  }
  function persenDari(pesan) {
    const m = /(\d+)\s*(?:\/|dari)\s*(\d+)/i.exec(pesan || '');
    if (!m) return null;
    const n = +m[1], t = +m[2];
    if (!t || n > t) return null;
    return { n, t, p: Math.max(0, Math.min(100, Math.round(n / t * 100))) };
  }

  // ---- tampilan ----
  function bangun() {
    const el = document.createElement('div');
    el.className = 'pr-backdrop';
    el.innerHTML =
      '<div class="pr-kartu pr-kerja" role="alertdialog" aria-modal="true" aria-labelledby="pr-judul" aria-describedby="pr-pesan">' +
        '<div class="pr-bintang" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '<div class="pr-medali" aria-hidden="true"><span class="pr-cincin"></span><span class="pr-cincin pr-dalam"></span><i class="fa-solid fa-gear pr-ikon"></i></div>' +
        '<span class="pr-lencana">Sedang diproses</span>' +
        '<h2 class="pr-judul" id="pr-judul"></h2>' +
        '<p class="pr-pesan" id="pr-pesan" aria-live="polite"></p>' +
        '<div class="pr-bar pr-tak-tentu" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span class="pr-isi"></span></div>' +
        '<div class="pr-meta"><span class="pr-persen"></span><span class="pr-waktu"></span></div>' +
        '<div class="pr-garis" aria-hidden="true"><i class="fa-solid fa-diamond"></i></div>' +
        '<p class="pr-petunjuk">Mohon tunggu dan jangan menutup atau memuat ulang halaman.</p>' +
        '<div class="pr-aksi"><button type="button" class="pr-tutup">Tutup</button></div>' +
      '</div>';
    el.querySelector('.pr-tutup').addEventListener('click', () => tutup());
    document.body.appendChild(el);
    return el;
  }
  const q = (cls) => S && S.el && S.el.querySelector(cls);

  function gambar() {
    if (!S || !S.el) return;
    const kartu = S.el.querySelector('.pr-kartu');
    kartu.classList.remove('pr-kerja', 'pr-sukses', 'pr-gagal');
    kartu.classList.add('pr-' + (S.mode === 'kerja' ? 'kerja' : S.mode));
    const ikon = q('.pr-ikon');
    const lencana = q('.pr-lencana');
    const pesanEl = q('.pr-pesan');
    const bar = q('.pr-bar');
    const isi = q('.pr-isi');
    const lbl = q('.pr-persen');
    if (S.mode === 'kerja') {
      ikon.className = 'fa-solid ' + S.ikon + ' pr-ikon' + (S.ikon === 'fa-spinner' ? ' fa-spin-pulse' : '');
      lencana.textContent = 'Sedang diproses';
      q('.pr-judul').textContent = S.judul;
      pesanEl.innerHTML = esc(tanpaTitik(S.pesan)) + '<span class="pr-titik" aria-hidden="true"><i></i><i></i><i></i></span>';
      if (S.persen) {
        bar.classList.remove('pr-tak-tentu');
        isi.style.width = S.persen.p + '%';
        bar.setAttribute('aria-valuenow', String(S.persen.p));
        lbl.textContent = S.persen.n + ' dari ' + S.persen.t + '  ·  ' + S.persen.p + '%';
      } else {
        bar.classList.add('pr-tak-tentu');
        isi.style.width = '';
        bar.removeAttribute('aria-valuenow');
        lbl.textContent = '';
      }
    } else {
      const ok = S.mode === 'sukses';
      ikon.className = 'fa-solid ' + (ok ? 'fa-check' : 'fa-xmark') + ' pr-ikon';
      lencana.textContent = ok ? 'Selesai' : 'Gagal';
      q('.pr-judul').textContent = S.judulHasil || (ok ? 'Berhasil' : 'Terjadi Kendala');
      pesanEl.textContent = S.pesanHasil || '';
      bar.classList.remove('pr-tak-tentu');
      bar.setAttribute('aria-valuenow', '100');
    }
  }

  function tampilkan() {
    if (!S || S.el || S.selesai) return;
    S.el = bangun();
    S.tampilAt = Date.now();
    gambar();
    perbaruiWaktu();
  }
  function perbaruiWaktu() {
    const w = q('.pr-waktu');
    if (!w || !S || S.mode !== 'kerja') return;
    const d = Math.max(0, Math.round((Date.now() - S.mulai) / 1000));
    w.textContent = d >= 2 ? 'Berjalan ' + d + ' dtk' : '';
  }

  // ---- siklus hidup ----
  function tutup(cepat) {
    clearTimeout(timerSukses); timerSukses = null;
    const p = S; S = null;
    if (!p) return;
    p.selesai = true;
    clearTimeout(p.timerTunda); clearTimeout(p.timerAkhir);
    document.removeEventListener('keydown', onKey, true);
    const el = p.el; if (!el) return;
    if (cepat) { el.remove(); return; }
    el.classList.add('pr-keluar');
    setTimeout(() => el.remove(), 260);
  }
  function onKey(ev) {
    if (!S || !S.el) return;
    if (ev.key === 'Escape' && (S.mode !== 'kerja' || S.el.querySelector('.pr-boleh-tutup'))) { ev.preventDefault(); tutup(); }
  }

  function mulai(opsi) {
    opsi = opsi || {};
    const pesan = bersih(opsi.pesan || opsi.judul || 'Sedang memproses');
    const tb = tebak(pesan);
    if (S && S.mode === 'kerja') { perbarui(opsi); return S; }
    if (S) tutup(true);
    S = {
      mode: 'kerja', owner: opsi.owner || 'manual',
      judul: opsi.judul || tb.judul, ikon: opsi.ikon || tb.ikon, pesan: pesan, persen: persenDari(pesan),
      mulai: Date.now(), ubah: Date.now(), el: null, tampilAt: 0, selesai: false, timerTunda: null, tanpaTutup: !!opsi.tanpaTutup,
    };
    if (typeof opsi.persen === 'number') S.persen = { n: Math.round(opsi.persen), t: 100, p: Math.max(0, Math.min(100, Math.round(opsi.persen))), hanyaPersen: true };
    document.addEventListener('keydown', onKey, true);
    if (opsi.tunda > 0) S.timerTunda = setTimeout(tampilkan, opsi.tunda); else tampilkan();
    return S;
  }
  function perbarui(opsi) {
    if (!S || S.mode !== 'kerja') return mulai(opsi);
    opsi = opsi || {};
    if (opsi.tanpaTutup) S.tanpaTutup = true;   // v43z279: proses yang tidak boleh ditutup di tengah jalan
    if (opsi.pesan != null) {
      S.pesan = bersih(opsi.pesan);
      if (!opsi.judul) { const tb = tebak(S.pesan); S.ikon = opsi.ikon || tb.ikon; if (!S.judulTetap) S.judul = tb.judul; }
      S.persen = persenDari(S.pesan); // tanpa angka "n/N" -> batang bergerak bebas (tak tentu)
    }
    if (opsi.judul) { S.judul = opsi.judul; S.judulTetap = true; }
    if (opsi.ikon) S.ikon = opsi.ikon;
    if (typeof opsi.persen === 'number') S.persen = { n: Math.round(opsi.persen), t: 100, p: Math.max(0, Math.min(100, Math.round(opsi.persen))) };
    S.ubah = Date.now();
    gambar();
    return S;
  }
  function hasil(mode, pesan, judul) {
    if (!S) return false;
    const proses = S;
    const terapkan = () => {
      if (S !== proses || proses.selesai) return;
      clearTimeout(proses.timerTunda); clearTimeout(proses.timerAkhir);
      proses.mode = mode; proses.pesanHasil = bersih(pesan); proses.judulHasil = judul || null;
      if (!proses.el) tampilkan(); else gambar();
      clearTimeout(timerSukses);
      if (mode === 'sukses') timerSukses = setTimeout(() => { if (S === proses) tutup(); }, TUTUP_SUKSES + Math.min(2500, proses.pesanHasil.length * 12));
      else { const b = q('.pr-tutup'); if (b) setTimeout(() => b.focus({ preventScroll: true }), 80); }
    };
    const sisa = proses.el ? Math.max(0, proses.tampilAt + MIN_TAMPIL - Date.now()) : 0;
    if (sisa > 0) setTimeout(terapkan, sisa); else terapkan();
    return true;
  }
  const sukses = (pesan, judul) => hasil('sukses', pesan, judul);
  const gagal = (pesan, judul) => hasil('gagal', pesan, judul);

  // ---- pengaman (tidak nyangkut) ----
  setInterval(() => {
    if (!S) return;
    const sekarang = Date.now();
    if (S.mode === 'kerja') {
      perbaruiWaktu();
      if (!S.tanpaTutup && S.el && sekarang - S.mulai > TOMBOL_TUTUP_SETELAH) { const k = S.el.querySelector('.pr-kartu'); if (k) k.classList.add('pr-boleh-tutup'); }
      if (sekarang - S.mulai > (S.tanpaTutup ? 600000 : BATAS_MAKS)) { tutup(); return; }
      if (S.owner === 'toast' || S.owner.indexOf('pantau:') === 0) {
        let aktif = false; try { aktif = jumlahRequestBerjalan > 0; } catch (e) { /* abaikan */ }
        if (!aktif && sekarang - S.ubah > IDLE_TUTUP) tutup();
      }
    }
    pantauPdf();
  }, 400);

  // ---- 1) pembungkus toast ----
  const toastAsli = window.toast;
  if (typeof toastAsli === 'function') {
    window.toast = function (pesan, jenis) {
      try {
        const teks = bersih(pesan);
        if (!jenis && /\.\.\.|…/.test(teks)) {
          if (S && S.mode === 'kerja') perbarui({ pesan: teks }); else mulai({ pesan: teks, owner: 'toast' });
          return;
        }
        if (jenis === 'success' || jenis === 'error') {
          if (S && S.mode === 'kerja' && S.el) { hasil(jenis === 'success' ? 'sukses' : 'gagal', teks); return; }
          if (S && S.mode === 'kerja' && !S.el) tutup(true); // proses cepat berakhir sebelum pop up tampil -> toast biasa
        }
      } catch (e) { /* bila gagal, pakai toast biasa */ }
      return toastAsli.apply(this, arguments);
    };
  }

  // ---- 2) pembungkus tombol sibuk (Simpan Soal / Simpan Ujian / Tambah Siswa) ----
  const JUDUL_TOMBOL = {
    'btn-simpan-soal': ['Menyimpan Soal', 'fa-floppy-disk'],
    'btn-simpan-ujian': ['Menyimpan Ujian', 'fa-floppy-disk'],
    'btn-tambah-siswa-manual': ['Menambah Siswa', 'fa-user-plus'],
  };
  const tombolAsli = window.jalankanDenganTombolSibuk;
  if (typeof tombolAsli === 'function') {
    window.jalankanDenganTombolSibuk = function (idTombol, teksSibuk, fn) {
      const info = JUDUL_TOMBOL[idTombol] || ['Menyimpan Data', 'fa-floppy-disk'];
      return tombolAsli.call(this, idTombol, teksSibuk, async function () {
        let h = null;
        try { h = mulai({ owner: 'tombol', judul: info[0], ikon: info[1], pesan: 'Data sedang disimpan, mohon tunggu', tunda: TUNDA_TOMBOL }); } catch (e) { /* abaikan */ }
        try { return await fn.apply(this, arguments); }
        finally { akhiri(h); }
      });
    };
  }

  // ---- 3) pemantau kemajuan PDF / ZIP (teks progres milik modul lain) ----
  const PANTAU = [
    { id: 'ht-progres', bar: null, judul: 'Menyusun PDF Hasil', ikon: 'fa-file-zipper' },
    { id: 'lp-status', bar: '#lp-prog i', judul: 'Laporan PDF Siswa', ikon: 'fa-file-pdf' },
    { id: 'rk-status', bar: '#rk-prog i', judul: 'Rekap Analisis Topik', ikon: 'fa-file-pdf' },
  ];
  function pantauPdf() {
    for (const w of PANTAU) {
      const el = document.getElementById(w.id);
      if (!el) { w.akhir = ''; continue; }
      const t = bersih(el.textContent);
      const milik = S && S.owner === 'pantau:' + w.id;
      let persen = null;
      if (w.bar) { const b = document.querySelector(w.bar); const m = b && /([\d.]+)%/.exec(b.style.width || ''); if (m) persen = parseFloat(m[1]); }
      if (t !== w.akhir) {
        w.akhir = t;
        if (t && /(\.\.\.|…)$/.test(t)) {
          if (S && S.mode === 'kerja') perbarui({ pesan: t, persen: persen == null ? undefined : persen });
          else mulai({ pesan: t, judul: w.judul, ikon: w.ikon, owner: 'pantau:' + w.id, persen: persen == null ? undefined : persen });
          continue;
        }
        if (milik && S.mode === 'kerja') {
          if (/^Selesai/i.test(t)) sukses(t, 'Dokumen Siap');
          else if (/^Gagal/i.test(t)) gagal(t, 'Gagal Membuat Dokumen');
          else if (!t) tutup();
        }
      } else if (milik && S.mode === 'kerja' && persen != null && (!S.persen || S.persen.p !== Math.round(persen))) {
        perbarui({ persen: persen });
      }
    }
  }


  // ---- akhir proses: beri jeda singkat agar toast hasil (sukses/gagal) sempat mengubah pop up ----
  function akhiri(h) {
    if (!h || S !== h || S.mode !== 'kerja') return;
    if (!S.el) { tutup(true); return; }   // selesai sebelum sempat tampil -> tidak perlu pop up
    clearTimeout(S.timerAkhir);
    S.timerAkhir = setTimeout(() => { if (S === h && S.mode === 'kerja') tutup(); }, 450);
  }

  // v43z278: jeda sebelum pop up muncul. Proses ringan baru memunculkan pop up bila > 1 detik; proses yang dikenal berat > 0,5 detik.
  // Proses yang selesai lebih cepat dari jeda ini tidak memunculkan pop up sama sekali (hasilnya tetap lewat toast).
  const TUNDA_RINGAN = 1000, TUNDA_BERAT = 500;
  const AKSI_BERAT = new Set(['importSiswa', 'importSoal', 'hapusKelas', 'blokirTidakIkut', 'bukaBlokirTidakIkut', 'hitungUlangNilaiUjian', 'resetDeviceKelas',
    'hapusSemuaSaran', 'hapusSoalBanyak', 'ubahStatusSoalBanyak', 'ubahNamaKategori', 'hapusUjian', 'hapusNilaiSiswa', 'nonaktifkanSiswa', 'cekSiswaGanda',
    'hapusSiswaGanda', 'uploadGambar', 'uploadBuktiOrek', 'uploadFotoProfil', 'getDetailJawabanBanyak', 'getDetailJawaban', 'mulaiUjian', 'paksaFlushSesiSekarang']);
  function tundaUntuk(aksi, dasar) { return Math.max(Number(dasar) || 0, AKSI_BERAT.has(aksi) ? TUNDA_BERAT : TUNDA_RINGAN); }

  // ---- 4) pembungkus api(): proses server yang lambat (akun siswa & guru) ----
  // [judul, pesan, ikon, tunda ms (opsional)]. Pop up hanya muncul bila proses > tunda, jadi aksi cepat tidak mengganggu.
  // Sengaja TIDAK memuat: submitUjian & simpanSurvei (sudah punya layar kirim sendiri), ping/simpanJawaban (otomatis), dan get* (memakai penanda memuat).
  const API = {
    login: ['Memeriksa Akun', 'Memverifikasi data login', 'fa-shield-halved', 250],
    mulaiUjian: ['Menyiapkan Ujian', 'Memuat soal dan memeriksa token', 'fa-file-pen', 250],
    cekToken: ['Memeriksa Token', 'Mencocokkan token ujian', 'fa-key', 300],
    kirimSaran: ['Mengirim Saran', 'Pesan Anda sedang dikirim', 'fa-paper-plane', 250],
    uploadFotoProfil: ['Menyimpan Foto Profil', 'Foto sedang diunggah', 'fa-camera', 250],
    hapusFotoProfil: ['Menghapus Foto Profil', 'Foto sedang dihapus', 'fa-trash-can', 300],
    hapusFotoProfilGuru: ['Menghapus Foto Profil', 'Foto sedang dihapus', 'fa-trash-can', 300],
    simpanKarakterProfil: ['Menyimpan Profil', 'Data profil sedang disimpan', 'fa-id-card', 300],
    updateAkunGuru: ['Menyimpan Akun', 'Data akun sedang disimpan', 'fa-user-gear', 300],
    setTokenSiswa: ['Menyimpan Token Siswa', 'Pengaturan token sedang disimpan', 'fa-key', 300],
    setTokenKelas: ['Menyimpan Token Kelas', 'Pengaturan token sedang disimpan', 'fa-key', 300],
    setTampilTokenUjian: ['Menyimpan Pengaturan', 'Pengaturan token sedang disimpan', 'fa-key', 300],
    setAntiCurangUjian: ['Menyimpan Pengaturan', 'Pengaturan anti-curang sedang disimpan', 'fa-shield-halved', 300],
    simpanPengaturanLock: ['Menyimpan Pengaturan', 'Pengaturan kunci perangkat sedang disimpan', 'fa-lock', 300],
    simpanTema: ['Menyimpan Tema', 'Tampilan sedang disimpan', 'fa-palette', 300],
    simpanBranding: ['Menyimpan Identitas Sekolah', 'Data sedang disimpan', 'fa-school', 300],
    importSiswa: ['Mengimpor Data Siswa', 'Akun siswa sedang dibuat', 'fa-users', 200],
    updateSiswa: ['Menyimpan Data Siswa', 'Perubahan sedang disimpan', 'fa-user-pen', 300],
    hapusSiswa: ['Menghapus Siswa', 'Akun siswa sedang dihapus', 'fa-user-minus', 300],
    hapusKelas: ['Menghapus Kelas', 'Seluruh siswa pada kelas sedang dihapus', 'fa-trash-can', 250],
    blokirSiswa: ['Memproses Blokir Akun', 'Status akun sedang diubah', 'fa-user-lock', 300],
    blokirTidakIkut: ['Memblokir Akun Massal', 'Akun yang belum ikut ujian sedang diblokir', 'fa-user-lock', 200],
    bukaBlokirTidakIkut: ['Membuka Blokir Massal', 'Blokir akun sedang dibuka', 'fa-lock-open', 200],
    resetDevice: ['Mereset Perangkat', 'Kunci perangkat sedang direset', 'fa-mobile-screen', 300],
    resetDeviceKelas: ['Mereset Perangkat Kelas', 'Kunci perangkat sedang direset', 'fa-mobile-screen', 250],
    simpanPengumuman: ['Menyimpan Pengumuman', 'Pengumuman sedang disimpan', 'fa-bullhorn', 250],
    hapusPengumuman: ['Menghapus Pengumuman', 'Pengumuman sedang dihapus', 'fa-trash-can', 300],
    aturPengumuman: ['Mengubah Status Pengumuman', 'Perubahan sedang disimpan', 'fa-bullhorn', 300],
    hapusUjian: ['Menghapus Ujian', 'Ujian dan datanya sedang dihapus', 'fa-trash-can', 250],
    hapusNilaiSiswa: ['Menghapus Nilai', 'Nilai sedang dihapus', 'fa-trash-can', 250],
    hitungUlangNilaiUjian: ['Menghitung Ulang Nilai', 'Seluruh nilai ujian sedang dihitung ulang', 'fa-calculator', 200],
    ubahStatusSoalBanyak: ['Memindahkan Soal', 'Status soal sedang diubah', 'fa-box-archive', 250],
    hapusSoalBanyak: ['Menghapus Soal', 'Soal sedang dihapus', 'fa-trash-can', 250],
    hapusSoal: ['Menghapus Soal', 'Soal sedang dihapus', 'fa-trash-can', 300],
    ubahNamaKategori: ['Mengubah Nama', 'Nama sedang diperbarui di seluruh data', 'fa-pen-to-square', 250],
    simpanPaketSurvei: ['Menyimpan Paket Survei', 'Butir survei sedang disimpan', 'fa-clipboard-list', 250],
    hapusPaketSurvei: ['Menghapus Paket Survei', 'Paket survei sedang dihapus', 'fa-trash-can', 300],
    hapusBuktiOrek: ['Menghapus Bukti', 'Bukti sedang dihapus', 'fa-trash-can', 300],
    hapusSaran: ['Menghapus Pesan', 'Pesan sedang dihapus', 'fa-trash-can', 300],
    hapusSemuaSaran: ['Menghapus Semua Pesan', 'Pesan sedang dihapus', 'fa-trash-can', 250],
    pemantauanTambahWaktu: ['Menambah Waktu', 'Waktu siswa sedang diperbarui', 'fa-clock', 300],
    pemantauanReset: ['Mereset Ujian Siswa', 'Sesi ujian sedang direset', 'fa-rotate-left', 300],
    pemantauanForceFinish: ['Mengakhiri Ujian Siswa', 'Ujian sedang diselesaikan paksa', 'fa-flag-checkered', 300],
    pemantauanHapusPelanggaran: ['Menghapus Pelanggaran', 'Catatan sedang dihapus', 'fa-trash-can', 300],
    paksaFlushSesiSekarang: ['Menyinkronkan Data', 'Data sesi sedang disinkronkan', 'fa-rotate', 250],
    getDetailJawaban: ['Memuat Pembahasan', 'Detail jawaban sedang dimuat', 'fa-book-open', 450],
  };
  const apiAsli = window.api;
  if (typeof apiAsli === 'function') {
    window.api = function (action) {
      const info = API[action];
      if (!info || S) return apiAsli.apply(this, arguments);   // sudah ada pop up lain -> jangan menimpa
      let h = null;
      try { h = mulai({ owner: 'api', judul: info[0], pesan: info[1], ikon: info[2], tunda: tundaUntuk(action, info[3]) }); } catch (e) { /* abaikan */ }
      const p = apiAsli.apply(this, arguments);
      const fin = () => akhiri(h);
      Promise.resolve(p).then(fin, fin);
      return p;
    };
  }

  // ---- 5) pembungkus metode unduh/cetak berkas (Excel, PDF, cadangan) ----
  function bungkus(obj, nama, judul, pesan, ikon) {
    if (!obj || typeof obj[nama] !== 'function') return;
    const asli = obj[nama];
    obj[nama] = function () {
      if (S) return asli.apply(this, arguments);
      let h = null;
      try { h = mulai({ owner: 'api', judul, pesan, ikon, tunda: 500 }); } catch (e) { /* abaikan */ }
      let r;
      try { r = asli.apply(this, arguments); } catch (e) { akhiri(h); throw e; }
      const fin = () => akhiri(h);
      Promise.resolve(r).then(fin, fin);
      return r;
    };
  }
  function pasangBungkus() {
    try {
      const G = typeof Guru !== 'undefined' ? Guru : null;
      bungkus(G, 'unduhRekapCSV', 'Menyiapkan Berkas Excel', 'Rekap nilai sedang disusun', 'fa-file-excel');
      bungkus(G, 'unduhAkunSiswa', 'Menyiapkan Berkas Excel', 'Daftar akun siswa sedang disusun', 'fa-file-excel');
      bungkus(G, 'unduhAnalisisSoalCSV', 'Menyiapkan Berkas Excel', 'Analisis soal sedang disusun', 'fa-file-excel');
      bungkus(G, 'unduhAnalisisJawabanCSV', 'Menyiapkan Berkas Excel', 'Analisis jawaban sedang disusun', 'fa-file-excel');
      bungkus(G, 'unduhEvaluasiSalah', 'Menyiapkan Berkas Excel', 'Evaluasi jawaban sedang disusun', 'fa-file-excel');
      bungkus(G, 'unduhCadanganJson', 'Menyiapkan Cadangan', 'Data sedang dikemas', 'fa-database');
      bungkus(G, 'unduhPdfPelanggaran', 'Menyusun PDF', 'Log pelanggaran sedang disusun', 'fa-file-pdf');
      bungkus(G, 'cetakDetailKelas', 'Menyiapkan Cetakan', 'Detail jawaban kelas sedang disusun', 'fa-print');
      bungkus(typeof UI !== 'undefined' ? UI : null, 'tesKoneksiServer', 'Menguji Koneksi', 'Menghubungi server Google Sheets', 'fa-wifi');
      bungkus(window.Anbk, 'cetakKartuLogin', 'Menyusun PDF', 'Kartu login sedang dibuat', 'fa-id-card');
    } catch (e) { /* abaikan */ }
  }
  pasangBungkus();

  window.Proses = { mulai, perbarui, sukses, gagal, akhiri, tundaUntuk, saatIni: () => S, tutup: () => tutup(), aktif: () => !!S };
})();
