/* ============================================================================
   NONAKTIFKAN APLIKASI SEMENTARA — v43z203
   Untuk pembaruan aplikasi: guru menonaktifkan akses SISWA dari Portal Guru > Pengaturan > Pemeliharaan.
   Guru tetap bisa login dan menyalakannya kembali kapan saja.

   Perilaku di sisi siswa (dijaga server DAN tampilan):
   - Halaman login : siswa tidak bisa login. Pop up "Layanan Dinonaktifkan Sementara" tampil (beserta catatan guru).
   - Sedang di portal : pop up tampil dan siswa diminta keluar (paling lambat sekitar 1 menit, mengikuti ping tiap 60 detik).
   - Sedang mengerjakan ujian : TIDAK diputus, jawaban aman. Pop up baru tampil setelah ujian (hasil, bukti, survei) selesai
     dan siswa kembali ke portal.
   - Memasukkan token ujian ditolak oleh server selama aplikasi nonaktif.

   Berkas ini memuat: (1) panel Pengaturan guru, (2) pop up siswa, (3) pengait ke api() / UI.tampilkan.
   Aksi server: getPemeliharaan, simpanPemeliharaan (wajib deploy ulang cbt-api). Dimuat SETELAH app.js dan modul lain.
   ============================================================================ */
(function () {
  'use strict';
  if (window.Pemeliharaan) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAKS = 300;
  const LAYAR_DIJAGA = ['ujian-screen', 'bukti-screen', 'survei-screen', 'hasil-screen'];   // pop up menunggu sampai siswa meninggalkan layar-layar ini

  const P = { info: null, memuat: false, sibuk: false, galat: '' };   // status dari server (sisi guru)
  let el = null, mode = '', tertunda = null;

  const adalahSiswa = () => { try { return !!(state && state.user && state.user.role === 'siswa'); } catch (e) { return false; } };
  const adalahGuru = () => { try { return !!(state && state.user && state.user.role === 'guru'); } catch (e) { return false; } };
  const terlihat = (id) => { const e = $(id); return !!e && !e.classList.contains('hidden'); };
  function dalamUjian() {   // sama persis dengan rumus di Siswa.mulaiPing
    try { return !!(state.sesiId && state.ujian && state.ujian.id && !state.submitting && !AntiCheat.modeSurvei); } catch (e) { return false; }
  }
  function bolehTampil() { return !dalamUjian() && !LAYAR_DIJAGA.some(terlihat); }
  function waktuPanjang(iso) {
    const t = iso ? new Date(iso) : null;
    if (!t || isNaN(t.getTime())) return '';
    return t.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':');
  }

  // ======================================================================== POP UP SISWA
  // Dua roda gigi berbingkai emas (jalur dibuat dari rumus agar tajam di semua ukuran layar)
  function roda(cx, cy, ro, ri, n, lubang) {
    const langkah = 2 * Math.PI / n; let d = '';
    for (let i = 0; i < n; i++) {
      const a = i * langkah;
      [[a - langkah * .30, ri], [a - langkah * .17, ro], [a + langkah * .17, ro], [a + langkah * .30, ri]].forEach((p, j) => {
        d += (i === 0 && j === 0 ? 'M' : 'L') + (cx + p[1] * Math.cos(p[0])).toFixed(1) + ' ' + (cy + p[1] * Math.sin(p[0])).toFixed(1) + ' ';
      });
    }
    d += 'Z M' + (cx + lubang) + ' ' + cy + ' A' + lubang + ' ' + lubang + ' 0 1 0 ' + (cx - lubang) + ' ' + cy + ' A' + lubang + ' ' + lubang + ' 0 1 0 ' + (cx + lubang) + ' ' + cy + ' Z';
    return d;
  }
  const IKON_GIGI = '<svg class="pmh-gigi" viewBox="0 0 100 100" focusable="false" aria-hidden="true">' +
    '<path class="besar" fill-rule="evenodd" d="' + roda(39, 58, 31, 25, 10, 9) + '"/>' +
    '<path class="kecil" fill-rule="evenodd" d="' + roda(72, 29, 20, 15.5, 8, 5.5) + '"/></svg>';

  function tutup(cepat) {
    if (!el) return;
    const e = el; el = null; mode = '';
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.classList.remove('pmh-terkunci');
    if (cepat) { e.remove(); return; }
    e.classList.add('pmh-tutup');
    setTimeout(() => e.remove(), 270);
  }
  async function keluarAkun() {
    const b = el && el.querySelector('.pmh-tombol');
    if (b) { b.disabled = true; b.textContent = 'Keluar…'; }
    try { await Auth.logout(); }
    catch (e) { try { sessionStorage.removeItem('cbt_user'); } catch (x) { /* abaikan */ } location.reload(); return; }
    // Auth.logout bisa berhenti diam-diam (mis. masih di langkah unggah bukti): tombol dipulihkan agar bisa dicoba lagi.
    setTimeout(() => { const t = el && el.querySelector('.pmh-tombol'); if (t) { t.disabled = false; t.textContent = 'Keluar dari Akun'; } }, 4000);
  }
  function aksiTombol() { if (mode === 'sesi') keluarAkun(); else tutup(); }
  function onKey(ev) {
    if (!el) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); aksiTombol(); }
    else if (ev.key === 'Tab') { ev.preventDefault(); const b = el.querySelector('.pmh-tombol'); if (b) b.focus({ preventScroll: true }); }   // fokus terkunci di pop up
  }

  // info: { aktif, catatan, sejak } | opsi.mode: 'pratinjau' | 'login' | 'sesi'
  function tampil(info, opsi) {
    info = info || {};
    const m = (opsi && opsi.mode) || 'login';
    if (el) { if (mode === m) return; tutup(true); }
    mode = m;
    const catatan = String(info.catatan || '').trim();
    const sejak = m === 'pratinjau' && !info.aktif ? '' : waktuPanjang(info.sejak);
    const pesan = m === 'sesi'
      ? 'Mohon maaf atas ketidaknyamanannya. Aplikasi sedang <strong>dinonaktifkan sementara</strong> untuk keperluan pembaruan sistem. Anda akan keluar dari akun; silakan masuk kembali beberapa saat lagi.'
      : 'Mohon maaf atas ketidaknyamanannya. Saat ini aplikasi sedang <strong>dinonaktifkan sementara</strong> untuk keperluan pembaruan sistem. Silakan mencoba kembali beberapa saat lagi.';
    const ket = (opsi && opsi.paksa) ? '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>Jawaban terakhir Anda sudah disimpan. Lanjutkan setelah aplikasi aktif.' : m === 'pratinjau' ? '<i class="fa-solid fa-eye" aria-hidden="true"></i>Ini hanya pratinjau. Siswa belum terpengaruh.'
      : (m === 'sesi' ? '<i class="fa-solid fa-shield-halved" aria-hidden="true"></i>Jawaban dan nilai Anda tersimpan aman.'
        : '<i class="fa-solid fa-hourglass-half" aria-hidden="true"></i>Pembaruan sedang berlangsung.');
    const teksTombol = m === 'pratinjau' ? 'Tutup Pratinjau' : (m === 'sesi' ? 'Keluar dari Akun' : 'Mengerti');

    el = document.createElement('div');
    el.className = 'pmh-backdrop';
    el.innerHTML =
      '<div class="pmh-kartu" role="alertdialog" aria-modal="true" aria-labelledby="pmh-judul" aria-describedby="pmh-pesan">' +
        '<div class="pmh-partikel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '<span class="pmh-sudut s1" aria-hidden="true"></span><span class="pmh-sudut s2" aria-hidden="true"></span><span class="pmh-sudut s3" aria-hidden="true"></span><span class="pmh-sudut s4" aria-hidden="true"></span>' +
        '<div class="pmh-medali" aria-hidden="true">' + IKON_GIGI + '</div>' +
        '<span class="pmh-lencana">Pemeliharaan Sistem</span>' +
        '<h2 class="pmh-judul" id="pmh-judul"><b>Layanan Dinonaktifkan</b><span>Sementara</span></h2>' +
        '<p class="pmh-pesan" id="pmh-pesan">' + pesan + '</p>' +
        '<div class="pmh-garis" aria-hidden="true"><i></i></div>' +
        (catatan ? '<div class="pmh-catatan"><small>Catatan dari guru</small><p>' + esc(catatan) + '</p></div>' : '') +
        '<div class="pmh-bar" aria-hidden="true"></div>' +
        '<p class="pmh-ket">' + ket + (sejak ? '<span class="pmh-sejak">Dinonaktifkan sejak ' + esc(sejak) + '</span>' : '') + '</p>' +
        '<div class="pmh-aksi"><button type="button" class="pmh-tombol">' + teksTombol + '</button></div>' +
      '</div>';
    document.body.appendChild(el);
    if (m === 'sesi') document.documentElement.classList.add('pmh-terkunci');   // dashboard siswa di belakangnya disembunyikan
    el.querySelector('.pmh-tombol').addEventListener('click', aksiTombol);
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const t = el && el.querySelector('.pmh-tombol'); if (t) t.focus({ preventScroll: true }); }, 80);
  }

  // ======================================================================== PENGAIT SISI SISWA
  // Dipanggil dari api() (app.js) untuk SETIAP jawaban server: login/cekToken/ping/getPortalSiswa dst.
  function dariRespons(aksi, res) {
    if (!res) return;
    const info = res.pemeliharaan;
    if (info && info.aktif) {
      if (!state || !state.user) { tampil(info, { mode: 'login' }); return; }   // halaman login
      if (!adalahSiswa()) return;
      tertunda = info;
      if (info.paksa && !el) { keluarPaksa(info); return; }   // guru memilih mengeluarkan semua siswa, termasuk yang sedang ujian
      if (bolehTampil()) tampil(info, { mode: 'sesi' });
      return;
    }
    // ping berhasil tanpa status pemeliharaan = aplikasi sudah diaktifkan kembali
    if (aksi === 'ping' && res.ok) {
      tertunda = null;
      if (el && mode === 'sesi') tutup();     // guru menyalakan lagi sebelum siswa sempat menekan Keluar
    }
  }
  // Pengeluaran paksa: simpan jawaban terakhir ke server, hentikan penjaga anti-curang (agar keluar tidak dihitung pelanggaran), lalu pop up.
  let paksaJalan = false;
  async function keluarPaksa(info) {
    if (paksaJalan) return; paksaJalan = true;
    try {
      if (dalamUjian()) {
        try { clearInterval(state.timerHandle); clearInterval(state.autosaveHandle); } catch (e) { /* abaikan */ }
        try { AntiCheat.nonaktifkan(); } catch (e) { /* abaikan */ }
        try { await api('simpanJawaban', { sesiId: state.sesiId, jawaban: JSON.stringify(state.jawaban || {}), ragu: JSON.stringify(state.ragu || []) }); } catch (e) { /* abaikan */ }
      }
      tampil(info, { mode: 'sesi', paksa: true });
    } finally { paksaJalan = false; }
  }
  function tampilTertunda() {
    if (!tertunda || el || !adalahSiswa() || !bolehTampil()) return;
    tampil(tertunda, { mode: 'sesi' });
  }
  // Siswa selesai ujian lalu kembali ke portal -> pop up yang tertahan sekarang tampil
  const tampilkanAsli = UI.tampilkan;
  UI.tampilkan = function (id) {
    const r = tampilkanAsli.apply(UI, arguments);
    if (tertunda) setTimeout(tampilTertunda, 350);
    return r;
  };

  // ======================================================================== PANEL GURU
  function gambarPanel() {
    const panel = $('pmh-panel'); if (!panel) return;
    const info = P.info;
    const mati = !!(info && info.aktif);
    const st = $('pmh-status'), chip = $('pmh-chip'), teks = $('pmh-status-teks');
    st.className = 'pmh-status ' + (P.memuat && !info ? 'memuat' : (mati ? 'mati' : ''));
    if (P.memuat && !info) {
      chip.innerHTML = '<i class="fa-solid fa-spinner fa-spin-pulse"></i> Memeriksa';
      teks.textContent = 'Memeriksa status aplikasi…';
    } else if (!info) {
      chip.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Gagal';
      teks.innerHTML = 'Status aplikasi belum bisa dimuat. ' + esc(P.galat || '') + ' <a href="#" id="pmh-ulang">Coba lagi</a>';
    } else if (mati) {
      chip.innerHTML = '<i class="fa-solid fa-screwdriver-wrench"></i> Dinonaktifkan';
      const sejak = waktuPanjang(info.sejak);
      teks.innerHTML = 'Siswa <strong>tidak bisa login</strong>. Hanya guru yang dapat masuk.' +
        (sejak ? '<span class="pmh-sejak">Sejak ' + esc(sejak) + (info.oleh ? ' · oleh ' + esc(info.oleh) : '') + '</span>' : '');
    } else {
      chip.innerHTML = '<i class="fa-solid fa-circle-check"></i> Aktif';
      teks.innerHTML = 'Aplikasi berjalan normal. Siswa <strong>bisa login</strong> dan mengerjakan ujian.';
    }
    const ulang = $('pmh-ulang'); if (ulang) ulang.onclick = (e) => { e.preventDefault(); muatPanel(); };

    const tb = $('pmh-btn-toggle');
    tb.className = (mati ? 'accent' : 'pmh-mati') + ' pmh-toggle';
    tb.innerHTML = P.sibuk ? '<i class="fa-solid fa-gear pmh-putar"></i> Memproses…'
      : (mati ? '<i class="fa-solid fa-power-off"></i> Aktifkan Kembali Aplikasi' : '<i class="fa-solid fa-screwdriver-wrench"></i> Nonaktifkan Aplikasi');
    tb.disabled = P.sibuk || !info;
    $('pmh-btn-pratinjau').disabled = P.sibuk;
    const area = $('pmh-catatan'); area.disabled = P.sibuk;
    const pk = $('pmh-paksa'); pk.disabled = P.sibuk; if (mati && document.activeElement !== pk) pk.checked = !!info.paksa;
    const bs = $('pmh-btn-simpan');
    const berubah = mati && (area.value.trim() !== String(info.catatan || '').trim() || pk.checked !== !!info.paksa);
    bs.hidden = !berubah; bs.disabled = P.sibuk;
    gambarBanner();
    hitung();
  }
  function hitung() {
    const area = $('pmh-catatan'), h = $('pmh-hitung'); if (!area || !h) return;
    const n = area.value.length;
    h.textContent = n + ' / ' + MAKS;
    h.classList.toggle('hampir', n >= MAKS - 30);
    const bs = $('pmh-btn-simpan');
    const pk = $('pmh-paksa'); if (bs && P.info) bs.hidden = !(P.info.aktif && (area.value.trim() !== String(P.info.catatan || '').trim() || (pk && pk.checked !== !!P.info.paksa)));
  }

  // Penanda di Portal Guru supaya tidak lupa mengaktifkan kembali
  function gambarBanner() {
    let b = $('pmh-banner');
    const mati = !!(P.info && P.info.aktif);
    if (!mati) { if (b) b.remove(); return; }
    if (!b) {
      const main = document.querySelector('#guru-portal .main'); if (!main) return;
      b = document.createElement('div'); b.id = 'pmh-banner'; b.className = 'pmh-banner'; b.setAttribute('role', 'status');
      b.innerHTML = '<span class="pmh-banner-ikon"><i class="fa-solid fa-screwdriver-wrench"></i></span>' +
        '<span class="pmh-banner-teks"><strong>Aplikasi sedang dinonaktifkan untuk siswa.</strong> Siswa tidak bisa login sampai Anda mengaktifkannya kembali.</span>' +
        '<button type="button" class="pmh-banner-btn">Buka Pengaturan</button>';
      b.querySelector('button').addEventListener('click', () => { UI.gantiTabGuru('tab-pengaturan'); setTimeout(() => { const p = $('pmh-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120); });
      main.insertBefore(b, main.firstChild);
    }
  }

  async function muatPanel(senyap) {
    if (!adalahGuru()) return;
    if (!senyap) { P.memuat = true; P.galat = ''; gambarPanel(); }
    try {
      const r = await api('getPemeliharaan', {});
      if (!r || !r.ok) throw new Error((r && r.error) || 'Server tidak merespons.');
      P.info = { aktif: !!r.aktif, catatan: r.catatan || '', sejak: r.sejak || '', oleh: r.oleh || '', paksa: !!r.paksa };
      P.galat = '';
      const area = $('pmh-catatan');
      if (area && document.activeElement !== area) area.value = P.info.aktif ? P.info.catatan : area.value;
    } catch (e) {
      if (!senyap) { P.info = null; P.galat = /Aksi tidak dikenal|tidak sah|Akses ditolak/i.test(String(e.message)) ? 'Deploy ulang server (cbt-api) terlebih dahulu.' : String(e.message || ''); }
    }
    P.memuat = false;
    gambarPanel();
  }

  async function ubah(aktifBaru) {
    if (P.sibuk || !P.info) return;
    const catatan = ($('pmh-catatan').value || '').trim().slice(0, MAKS);
    const ya = aktifBaru
      ? await Dialog.konfirmasi({
          judul: 'Nonaktifkan Aplikasi?', tipe: 'warning', ikon: 'fa-screwdriver-wrench', teksYa: 'Ya, Nonaktifkan', teksBatal: 'Batal',
          pesan: 'Semua siswa **tidak akan bisa login** dan siswa yang sedang di portal akan diminta keluar. ' + ($('pmh-paksa').checked ? '**Siswa yang sedang mengerjakan ujian ikut dikeluarkan** (jawaban terakhir disimpan, waktu ujian tetap berjalan).' : 'Siswa yang sedang mengerjakan ujian tidak diputus, tetapi akan diminta keluar setelah selesai.') + '\n\nGuru tetap bisa login dan mengaktifkan kembali kapan saja.'
        })
      : await Dialog.konfirmasi({
          judul: 'Aktifkan Kembali Aplikasi?', tipe: 'success', ikon: 'fa-power-off', teksYa: 'Ya, Aktifkan', teksBatal: 'Batal',
          pesan: 'Siswa akan bisa **login dan mengikuti ujian** seperti biasa. Pop up pemeliharaan tidak lagi tampil.'
        });
    if (!ya) return;
    P.sibuk = true; gambarPanel();
    const adaProses = !!(window.Proses && typeof Proses.mulai === 'function');
    if (adaProses) {
      try { Proses.mulai({ owner: 'pemeliharaan', judul: aktifBaru ? 'Menonaktifkan Aplikasi' : 'Mengaktifkan Aplikasi', pesan: aktifBaru ? 'Menyimpan status pemeliharaan' : 'Memulihkan akses siswa', ikon: aktifBaru ? 'fa-screwdriver-wrench' : 'fa-power-off' }); } catch (e) { /* abaikan */ }
    }
    try {
      const r = await api('simpanPemeliharaan', { aktif: aktifBaru, catatan, paksa: aktifBaru && $('pmh-paksa').checked });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Server tidak merespons.');
      P.info = { aktif: !!r.aktif, catatan: r.catatan || '', sejak: r.sejak || '', oleh: r.oleh || '', paksa: !!r.paksa };
      if (!aktifBaru) { $('pmh-catatan').value = ''; $('pmh-paksa').checked = false; }
      const pesan = aktifBaru ? 'Siswa tidak bisa login lagi. ' + ($('pmh-paksa').checked ? 'Semua siswa, termasuk yang sedang ujian, akan dikeluarkan dalam sekitar 1 menit.' : 'Siswa di portal akan diminta keluar dalam sekitar 1 menit; yang sedang ujian tidak diputus.') : 'Siswa sudah bisa login dan mengikuti ujian kembali.';
      const judul = aktifBaru ? 'Aplikasi Dinonaktifkan' : 'Aplikasi Aktif Kembali';
      if (adaProses && Proses.sukses(pesan, judul)) { /* pop up proses berubah jadi Selesai */ } else toast(judul + '. ' + pesan, 'success');
    } catch (e) {
      const pesan = 'Gagal menyimpan: ' + String((e && e.message) || e);
      if (!(adaProses && Proses.gagal(pesan, 'Gagal Menyimpan'))) toast(pesan, 'error');
    } finally { P.sibuk = false; gambarPanel(); }
  }
  async function simpanCatatan() {
    if (P.sibuk || !P.info || !P.info.aktif) return;
    P.sibuk = true; gambarPanel();
    try {
      const r = await api('simpanPemeliharaan', { aktif: true, catatan: ($('pmh-catatan').value || '').trim().slice(0, MAKS), paksa: $('pmh-paksa').checked });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Server tidak merespons.');
      P.info = { aktif: !!r.aktif, catatan: r.catatan || '', sejak: r.sejak || '', oleh: r.oleh || '', paksa: !!r.paksa };
      toast('Catatan untuk siswa diperbarui.', 'success');
    } catch (e) { toast('Gagal menyimpan catatan: ' + String((e && e.message) || e), 'error'); }
    finally { P.sibuk = false; gambarPanel(); }
  }
  function pratinjau() {
    const area = $('pmh-catatan');
    tampil({ aktif: !!(P.info && P.info.aktif), catatan: area ? area.value : '', sejak: P.info ? P.info.sejak : '' }, { mode: 'pratinjau' });
  }

  function pasangPanel() {
    const area = $('pmh-catatan'); if (!area || area.dataset.terpasang) return;
    area.dataset.terpasang = '1';
    area.maxLength = MAKS;
    area.addEventListener('input', hitung);
    $('pmh-paksa').addEventListener('change', hitung);
    $('pmh-btn-toggle').addEventListener('click', () => ubah(!(P.info && P.info.aktif)));
    $('pmh-btn-pratinjau').addEventListener('click', pratinjau);
    $('pmh-btn-simpan').addEventListener('click', simpanCatatan);
    hitung();
  }

  // buka tab Pengaturan -> muat status; login guru -> muat senyap (untuk penanda di atas halaman)
  const gantiTabAsli = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) {
    const r = gantiTabAsli.apply(UI, arguments);
    if (tabId === 'tab-pengaturan') { pasangPanel(); muatPanel(); }
    return r;
  };
  if (typeof Guru !== 'undefined' && typeof Guru.init === 'function') {
    const initAsli = Guru.init;
    Guru.init = function () { const r = initAsli.apply(this, arguments); setTimeout(() => { pasangPanel(); muatPanel(true); }, 700); return r; };
  }

  window.Pemeliharaan = { tampil, tutup, dariRespons, muatPanel, pratinjau, status: () => P.info };
})();
