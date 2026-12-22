/* ============================================================================
   UNDUH PDF PEMBAHASAN (akun siswa)
   - Tombol "Unduh PDF Pembahasan" di layar Detail Jawaban siswa (tab Pembahasan Soal).
   - Hanya tes LITERASI & NUMERASI. Tab Pembahasan Survei tidak mendapat tombol ini.
   - Guru dapat mematikannya per ujian (kotak "Izinkan siswa mengunduh PDF detail & pembahasan"
     di form ujian; kolom Ujian.unduh_pdf, kosong = aktif). Cocok dimatikan untuk ulangan/ujian.
   - PDF mengikuti tab yang sedang dibuka: "Yang Salah" atau "Semua Soal".
   - PDF dibuat di browser (html2pdf dari cdnjs, dimuat saat pertama dipakai) dari data yang sama
     dengan layar Detail Jawaban, jadi rumus (KaTeX) dan gambar soal ikut tampil.
   v43z239: halaman PDF disusun PER KARTU SOAL - kartu tidak lagi terbelah di tengah bingkai; bila tidak muat, kartu pindah utuh ke
   halaman berikutnya. Kartu yang lebih tinggi dari satu halaman dipotong di celah antar baris dan bingkainya ditutup rapi.
   v43z240: PDF dirender per bagian (beberapa kartu sekaligus, bukan satu kanvas raksasa) agar aman di HP/iPhone; kartu yang terpaksa
   dibelah hanya dipotong di antara bagian soal (kepala, pertanyaan, tiap pilihan, pembahasan), bukan di tengah kotak.
   File ini hanya menambah; tidak mengubah alur Detail Jawaban yang sudah ada.
   ============================================================================ */
const UnduhPembahasan = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const URL_H2P = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
  const NAMA_JENIS = { literasi: 'Literasi', numerasi: 'Numerasi' };
  let sibuk = false;

  // ---------- jenis tes: Literasi / Numerasi (sama seperti pengelompokan di Portal Siswa) ----------
  function jenisTes(meta) {
    if (!meta) return '';
    try { if (typeof PG !== 'undefined' && PG && typeof PG.jenisItem === 'function') return PG.jenisItem({ judul: meta.judul, kategori: meta.kategori }) || ''; } catch (e) { /* pakai cadangan */ }
    const t = String(meta.judul || '') + ' ' + String(meta.kategori || '');
    return /literasi/i.test(t) ? 'literasi' : (/numerasi/i.test(t) ? 'numerasi' : '');
  }
  function diizinkan() {
    const m = ExamEngine.detailMeta;
    return !!(m && m.unduhPdf !== false && NAMA_JENIS[jenisTes(m)]);
  }

  // ---------- tombol di layar Detail Jawaban ----------
  function segarkan() {
    const bar = $('dj-pdf-bar'); if (!bar) return;
    bar.classList.toggle('hidden', !diizinkan());
    const sub = $('dj-pdf-sub'); if (!sub) return;
    const items = ExamEngine.detailItems || [];
    const semua = ExamEngine.detailFilter === 'semua';
    const n = semua ? items.length : items.filter((it) => it.status !== 'benar').length;
    sub.innerHTML = '<span class="dj-pdf-ket">' + (semua ? 'Semua soal' : 'Soal yang salah / belum benar') + '</span><span class="dj-pdf-chip">' + n + ' soal</span><strong class="dj-pdf-ajak">Simpan untuk belajar</strong>';
  }

  // ---------- pemuat pustaka ----------
  let _p = null;
  function muatH2P() {
    if (window.html2pdf) return Promise.resolve();
    if (_p) return _p;
    return (_p = new Promise((ok, gagal) => {
      const el = document.createElement('script'); el.src = URL_H2P;
      el.onload = () => (window.html2pdf ? ok() : gagal(new Error('Pustaka PDF tidak termuat.')));
      el.onerror = () => { _p = null; gagal(new Error('Pustaka PDF tidak dapat dimuat. Periksa koneksi internet.')); };
      document.head.appendChild(el);
    }));
  }

  // ---------- isi dokumen ----------
  function namaSekolah() {
    try { if (typeof Guru !== 'undefined' && Guru._identitasSekolah_) { const n = Guru._identitasSekolah_().namaSekolah; if (n) return n; } } catch (e) { /* abaikan */ }
    return 'SMP Negeri 2 Seririt';
  }
  const fmtNilai = (v) => { const n = Number(v); return isNaN(n) ? '-' : (Math.round(n * 100) / 100).toString().replace('.', ','); };

  function htmlDokumen(meta, items, filter) {
    const u = (typeof state !== 'undefined' && state.user) || {};
    const jenis = NAMA_JENIS[jenisTes(meta)] || '';
    const total = items.length, salah = items.filter((it) => it.status !== 'benar').length, benar = total - salah;
    const tampil = [];
    items.forEach((it, i) => { if (filter === 'semua' || it.status !== 'benar') tampil.push({ it, no: i + 1 }); });
    const tgl = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const sekolah = namaSekolah();
    const kartu = tampil.length
      ? tampil.map((x) => ExamEngine.htmlItemDetail_(x.it, x.no)).join('')
      : '<div class="up-kosong">Semua jawaban benar. Tidak ada soal yang perlu dibahas.</div>';
    return `<div id="up-isi">
      <header class="up-cover">
        <div class="up-cover-baris">
          <img class="up-logo" src="icons/tutwuri.png" alt=""><img class="up-logo" src="icons/smpn2.png" alt="">
          <div class="up-cover-t">
            <span class="up-eyebrow">Detail &amp; Pembahasan Hasil Ujian</span>
            <h1>${esc(meta.judul || '-')}</h1>
            <p class="up-sekolah">${esc(sekolah)}</p>
            ${jenis ? `<span class="up-jenis">${esc(jenis)}</span>` : ''}
          </div>
        </div>
      </header>
      <section class="up-peserta">
        <div class="up-kotak"><span>Nama</span><b>${esc(u.nama || '-')}</b></div>
        <div class="up-kotak"><span>Kelas</span><b>${esc(u.kelas || '-')}</b></div>
        <div class="up-kotak up-nilai"><span>Nilai</span><b>${esc(fmtNilai(meta.nilai))}</b></div>
      </section>
      <div class="up-ringkas">
        <span class="up-chip">${total} soal</span>
        <span class="up-chip ok">${benar} benar</span>
        <span class="up-chip no">${salah} perlu diperiksa</span>
        <span class="up-chip info">Memuat: ${filter === 'semua' ? 'semua soal' : 'soal yang salah / belum benar'}</span>
      </div>
      <div class="up-sekat">Soal &amp; Pembahasan</div>
      ${kartu}
      <div class="up-foot">Dicetak ${esc(tgl)} · ${esc(sekolah)}</div>
    </div>`;
  }

  const namaBerkas = (t) => String(t || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Pembahasan';

  // ---------- gambar: diubah ke data URL supaya benar-benar ikut tergambar di PDF (v43z234) ----------
  // Penyebab gambar kosong: gambar yang sudah tampil di layar tersimpan di cache browser TANPA header CORS; html2canvas lalu
  // memuat ulang dengan crossOrigin dan mendapat salinan cache itu, sehingga gagal dan hanya kotak bergaris yang tersisa.
  // Di sini tiap gambar luar diambil ulang tanpa cache (fetch CORS), dikecilkan, lalu dipasang sebagai data URL.
  const WAKTU_GAMBAR = 9000;
  function gambarKeJpeg_(im) {
    const w0 = im.naturalWidth, h0 = im.naturalHeight;
    if (!w0 || !h0) throw new Error('Gambar kosong.');
    const k = Math.min(1, 1600 / Math.max(w0, h0)); // v43z364: 800 px membuat teks di dalam gambar (infografis, teks bacaan) buram saat tampil lebar; 1600 px
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  }
  function dataUrlDariBlob_(blob) {
    return new Promise((ok, gagal) => {
      const u = URL.createObjectURL(blob), im = new Image();
      const t = setTimeout(() => { URL.revokeObjectURL(u); gagal(new Error('Waktu habis.')); }, WAKTU_GAMBAR);
      im.onload = () => { clearTimeout(t); try { ok(gambarKeJpeg_(im)); } catch (e) { gagal(e); } finally { URL.revokeObjectURL(u); } };
      im.onerror = () => { clearTimeout(t); URL.revokeObjectURL(u); gagal(new Error('Gambar tidak terbaca.')); };
      im.src = u;
    });
  }
  async function ambilGambar_(url, hemat) {
    try { // cara 1: fetch CORS tanpa cache
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), WAKTU_GAMBAR);
      let r; try { r = await fetch(url, { mode: 'cors', cache: 'reload', credentials: 'omit', signal: ctl.signal }); } finally { clearTimeout(t); }
      if (r && r.ok) { const b = await r.blob(); if (/^image\//i.test(b.type)) return await dataUrlDariBlob_(b); }
    } catch (e) { if (hemat) throw e; /* lanjut ke cara 2 */ }
    if (hemat) throw new Error('Gambar tidak dapat dimuat.');
    return new Promise((ok, gagal) => { // cara 2: elemen Image ber-crossOrigin dengan alamat dibedakan (menghindari cache tanpa CORS)
      const im = new Image(); im.crossOrigin = 'anonymous';
      const t = setTimeout(() => gagal(new Error('Waktu habis.')), WAKTU_GAMBAR);
      im.onload = () => { clearTimeout(t); try { ok(gambarKeJpeg_(im)); } catch (e) { gagal(e); } };
      im.onerror = () => { clearTimeout(t); gagal(new Error('Gambar tidak dapat dimuat.')); };
      im.src = url + (url.indexOf('?') === -1 ? '?' : '&') + 'pdf=' + Date.now();
    });
  }
  // Mengembalikan jumlah gambar yang tetap tidak bisa dimuat (diganti keterangan singkat, bukan kotak kosong).
  // v43z235: cara utama = minta server mengambilkan gambar Drive (peramban siswa sering ditolak Google: CORS / pembatasan permintaan).
  function idDriveGambar_(im) {
    const d = im.getAttribute('data-drive-id'); if (d) return d;
    const sr = im.getAttribute('src') || '';
    const m = sr.match(/googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,})/) || sr.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/) || (sr.indexOf('drive.google.com') !== -1 ? sr.match(/[?&]id=([A-Za-z0-9_-]{10,})/) : null);
    return m ? m[1] : '';
  }
  const kunciGambar_ = (im) => idDriveGambar_(im) || (im.getAttribute('src') || '');
  const cacheGambar_ = {};   // kunci -> data URL; dipakai ulang bila siswa mengunduh lagi (hilang saat halaman ditutup)
  function blobDariBase64_(b64, mime) {
    const raw = atob(b64), a = new Uint8Array(raw.length);
    for (let k = 0; k < raw.length; k++) a[k] = raw.charCodeAt(k);
    return new Blob([a], { type: mime });
  }
  async function ambilLewatServer_(daftar, lapor) {
    const peta = {};
    if (typeof api !== 'function') return peta;
    const ids = []; daftar.forEach((im) => { const id = kunciGambar_(im); if (id && !cacheGambar_[id] && ids.indexOf(id) === -1) ids.push(id); });
    daftar.forEach((im) => { const id = kunciGambar_(im); if (id && cacheGambar_[id]) peta[id] = cacheGambar_[id]; });
    if (!ids.length) return peta;
    const kelompok = []; for (let k = 0; k < ids.length; k += 2) kelompok.push(ids.slice(k, k + 2));
    let selesai = 0, j = 0;
    const kerja = async () => {
      while (j < kelompok.length) {
        const ks = kelompok[j++];
        try {
          const res = await api('ambilGambarSoal', { ids: ks, _senyap: true });
          const g = (res && res.ok && res.gambar) || {};
          for (const id of Object.keys(g)) {
            try { peta[id] = cacheGambar_[id] = await dataUrlDariBlob_(blobDariBase64_(g[id].base64, g[id].mime || 'image/jpeg')); } catch (e) { /* id ini dicoba lewat cara lama */ }
          }
        } catch (e) { /* kelompok ini dicoba lewat cara lama */ }
        // v43z410: server membatasi total respons (5 MB) dan menjatuhkan gambar sisanya tanpa pesan; id yang belum terkirim diminta ulang satu per satu.
        if (ks.length > 1) {
          for (const id of ks) {
            if (peta[id]) continue;
            try {
              const r2 = await api('ambilGambarSoal', { ids: [id], _senyap: true });
              const g2 = (r2 && r2.ok && r2.gambar && r2.gambar[id]) || null;
              if (g2) peta[id] = cacheGambar_[id] = await dataUrlDariBlob_(blobDariBase64_(g2.base64, g2.mime || 'image/jpeg'));
            } catch (e) { /* tetap dicoba lewat cara lama */ }
          }
        }
        selesai += ks.length; if (lapor) lapor(Math.min(selesai, ids.length), ids.length);
      }
    };
    await Promise.all([kerja(), kerja()]);
    return peta;
  }
  async function sematkanGambar_(area, lapor) {
    let daftar = Array.from(area.querySelectorAll('img')).filter((im) => {
      const sr = im.getAttribute('src') || '';
      if (!/^https?:/i.test(sr)) return false; // data:, blob:, dan berkas lokal tidak perlu diubah
      try { return new URL(sr, location.href).origin !== location.origin; } catch (e) { return false; }
    });
    try {
      const peta = await ambilLewatServer_(daftar, lapor);
      daftar = daftar.filter((im) => {
        const id = kunciGambar_(im);
        if (id && peta[id]) { im.removeAttribute('data-drive-id'); im.removeAttribute('data-drive-tahap'); im.src = peta[id]; return false; }
        return true; // belum berhasil: coba cara lama di bawah
      });
    } catch (e) { /* server tidak tersedia: semua gambar memakai cara lama */ }
    let gagal = 0, i = 0;
    const kerja = async () => {
      while (i < daftar.length) {
        const im = daftar[i++];
        // v43z410: gambar tambahan dari aplikasi (galeri >= 2) disimpan sebagai <img> di dalam teks Pertanyaan TANPA data-drive-id,
        // sehingga hanya alamat "drive.google.com/thumbnail" (tanpa izin CORS) yang dicoba dan gambar jatuh jadi keterangan.
        // ID Drive kini dikenali juga dari src, lalu alamat googleusercontent (yang mengizinkan CORS) dicoba lebih dulu.
        const srcAsli = im.getAttribute('src'), id = idDriveGambar_(im);
        let kandidat = [srcAsli];
        if (id && typeof kandidatUrlDrive_ === 'function') kandidat = kandidatUrlDrive_(id).concat([srcAsli]).filter((u, k, a) => u && a.indexOf(u) === k);
        let hasil = '';
        for (const u of kandidat.slice(0, 3)) { try { hasil = await ambilGambar_(u, true); } catch (e) { hasil = ''; } if (hasil) break; }
        if (hasil) { im.removeAttribute('data-drive-id'); im.removeAttribute('data-drive-tahap'); im.src = hasil; }
        else {
          gagal++;
          const ph = document.createElement('div'); ph.textContent = '[Gambar tidak dapat dimuat ke PDF - lihat di aplikasi]';
          ph.style.cssText = 'display:inline-block;padding:1.5mm 3mm;margin:1mm 0;border:.2mm dashed #bbb;color:#6b7686;font:italic 8.5pt Poppins,sans-serif;background:#fafbfd';
          im.replaceWith(ph);
        }
      }
    };
    await Promise.all([kerja(), kerja(), kerja(), kerja()]);
    return gagal;
  }

  // ---------- pemotong halaman: potong hanya di celah kosong antar baris (v43z234) ----------
  // html2pdf memotong kanvas tepat di batas halaman sehingga baris teks bisa terbelah. Di sini batas dicari ke atas sampai
  // menemukan deretan baris piksel tanpa tinta (celah antar baris/paragraf), lalu halaman dipotong di situ.
  function cariPotong_(ctx, W, yNom, jendela, minRun) {
    const y0 = Math.max(0, yNom - jendela), h = yNom - y0;
    if (h <= minRun) return yNom;
    const d = ctx.getImageData(0, y0, W, h).data;
    const x1 = Math.floor(W * 0.04), x2 = Math.floor(W * 0.96);
    const aman = new Uint8Array(h);
    for (let r = 0; r < h; r++) {
      let ok = 1; const dasar = r * W * 4;
      for (let x = x1; x < x2; x += 2) { const i = dasar + x * 4; if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 205) { ok = 0; break; } }
      aman[r] = ok;
    }
    // v43z254: celah PUTIH murni didahulukan (antar pilihan/paragraf). Baris di dalam kotak berwarna pucat (pilihan jawaban, pembahasan)
    // tidak lagi dianggap celah selama masih ada celah putih di jendela pencarian; cara lama hanya dipakai bila celah putih tidak ada.
    const putih = new Uint8Array(h); let adaPutih = false;
    for (let r = 0; r < h; r++) {
      if (!aman[r]) continue;
      let ok = 1; const dasar = r * W * 4;
      for (let x = x1; x < x2; x += 2) { const i = dasar + x * 4; if (d[i] < 252 || d[i + 1] < 252 || d[i + 2] < 252) { ok = 0; break; } }
      putih[r] = ok; if (ok) adaPutih = true;
    }
    let terbaik = null, mulai = -1;
    if (adaPutih) {
      for (let r = 0; r <= h; r++) {
        const a = r < h && putih[r] === 1;
        if (a && mulai < 0) mulai = r;
        if (!a && mulai >= 0) { if (r - mulai >= Math.max(3, minRun)) terbaik = { mulai, akhir: r }; mulai = -1; }
      }
      if (terbaik) return y0 + terbaik.akhir - Math.min(Math.floor((terbaik.akhir - terbaik.mulai) / 2), 8);
      mulai = -1;
    }
    for (let r = 0; r <= h; r++) {
      const a = r < h && aman[r] === 1;
      if (a && mulai < 0) mulai = r;
      if (!a && mulai >= 0) { if (r - mulai >= minRun) terbaik = { mulai, akhir: r }; mulai = -1; } // deretan terendah yang cukup tebal menang
    }
    if (!terbaik) return yNom;
    return y0 + terbaik.akhir - Math.min(Math.floor((terbaik.akhir - terbaik.mulai) / 2), 8);
  }
  function areaKosong_(ctx, W, y0, y1) {
    const h = y1 - y0; if (h <= 0) return true;
    const d = ctx.getImageData(0, y0, W, h).data;
    for (let i = 0; i < d.length; i += 16) { if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 235) return false; }
    return true;
  }
  // v43z259: posisi kartu di gambar bisa bergeser dari ukuran layar. Batas asli kartu dibaca dari garis tepi kirinya pada kanvas.
  function rentangKartu_(c, x, k) {
    try {
      const x0 = Math.max(0, Math.round(x * k)), lebar = Math.max(2, Math.round(2 * k)), d = c.getContext('2d').getImageData(x0, 0, lebar, c.height).data, hasil = [];
      let m = -1;
      for (let y = 0; y <= c.height; y++) {
        let isi = false;
        for (let i = y * lebar * 4; y < c.height && i < (y + 1) * lebar * 4 && !isi; i += 4) isi = d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245;
        if (isi && m < 0) m = y;
        if (!isi && m >= 0) { if (y - m > 20 * k) hasil.push({ a: m, b: y }); m = -1; }
      }
      return hasil;
    } catch (e) { return []; }
  }

  // Rentang asli satu kartu: tingginya mirip dan posisinya paling dekat dengan perkiraan (px kanvas); null bila tidak ditemukan.
  function cariKartu_(c, x, k, kira, tinggi) {
    return rentangKartu_(c, x, k)
      .filter((q) => Math.abs(q.b - q.a - tinggi) <= Math.max(12 * k, tinggi * 0.15) && Math.abs(q.a - kira) <= 150 * k)
      .sort((p, q) => Math.abs(p.a - kira) - Math.abs(q.a - kira))[0] || null;
  }

  // ---------- penyusun halaman per kartu (v43z239) ----------
  // Tiap kartu soal (dan kepala dokumen) adalah satu blok. Blok yang tidak muat di sisa halaman dipindah UTUH ke halaman berikutnya
  // (potong di tengah jarak antar blok). Hanya kartu yang lebih tinggi dari satu halaman yang dibelah, di celah antar baris.
  function susunHalaman_(area, ctx, W, H, tinggiHal, jendela, foto) {
    const akar = area.querySelector('#up-isi'); if (!akar) return null;
    const r0 = area.getBoundingClientRect(); if (!r0.width || !r0.height) return null;
    const k = W / r0.width;
    const mentah = [], fotoAsal = foto.map((f) => ({ a: f.a, b: f.b }));
    let geser = 0; // v43z259: selisih posisi gambar PDF terhadap ukuran layar
    Array.from(akar.children).forEach((el) => {
      const r = el.getBoundingClientRect(); if (!r.height) return;
      let atas = (r.top - r0.top) * k + geser, bawah = (r.bottom - r0.top) * k + geser;
      const asli = el.classList.contains('dj-card') ? cariKartu_(ctx.canvas, r.left - r0.left, k, atas, bawah - atas) : null;
      if (asli) {
        fotoAsal.forEach((f, n) => { if (f.a >= (r.top - r0.top) * k && f.b <= (r.bottom - r0.top) * k) { const d = asli.a - (r.top - r0.top) * k; foto[n] = { a: f.a + d, b: f.b + d + (asli.b - asli.a) - r.height * k }; } });
        atas = asli.a; bawah = asli.b; geser = asli.b - (r.bottom - r0.top) * k;
      }
      mentah.push({
        a: Math.max(0, Math.round(atas)), b: Math.min(H, Math.round(bawah)),
        x1: Math.max(0, Math.round((r.left - r0.left) * k)), x2: Math.min(W, Math.round((r.right - r0.left) * k)),
        kartu: el.classList.contains('dj-card'), sekat: el.classList.contains('up-sekat'),
        warna: (el.classList.contains('dj-card') && getComputedStyle(el).borderTopColor) || '#cfd6e0'
      });
    });
    if (!mentah.length) return null;
    const blok = []; // judul "Soal & Pembahasan" selalu ikut kartu pertama di bawahnya
    for (let i = 0; i < mentah.length; i++) {
      const x = mentah[i];
      if (x.sekat && mentah[i + 1]) { blok.push(Object.assign({}, mentah[i + 1], { a: x.a })); i++; } else blok.push(x);
    }
    const hasil = []; let awal = 0, atas = null, i = 0, aman = 0;
    while (i < blok.length && aman++ < 5000) {
      const x = blok[i];
      if (x.b - awal <= tinggiHal) { i++; continue; }               // muat di halaman ini
      const tinggi = x.b - x.a, sisa = tinggiHal - (x.a - awal);
      if (x.a > awal + 2 && (tinggi <= tinggiHal || sisa < tinggiHal * 0.3 || !x.kartu)) {
        // pindahkan blok utuh ke halaman baru: potong di tengah jarak dengan blok sebelumnya
        const sebelum = i > 0 ? blok[i - 1].b : awal;
        const potong = Math.max(awal + 1, Math.round((sebelum + x.a) / 2));
        hasil.push({ a: awal, b: potong, atas, bawah: null }); atas = null; awal = x.a; continue;
      }
      // blok lebih tinggi dari satu halaman: belah di celah antar baris, bingkai ditutup di tiap potongan
      let akhir = cariPotong_(ctx, W, awal + tinggiHal, Math.min(jendela, tinggiHal - 10), 4);
      if (akhir <= awal + 10) akhir = awal + tinggiHal;
      const naik = window.PdfSusun.hindari(akhir, foto); if (naik > awal + 10) akhir = naik;
      const info = { x1: x.x1, x2: x.x2, warna: x.warna };
      hasil.push({ a: awal, b: akhir, atas, bawah: x.kartu ? info : null });
      atas = x.kartu ? info : null; awal = akhir;
    }
    hasil.push({ a: awal, b: H, atas, bawah: null });
    return hasil;
  }

  // v43z242: saat menggambar kanvas, pemisah halaman bawaan html2pdf HARUS dimatikan. Bila aktif, html2pdf menyisipkan ruang
  // kosong ke dokumen sebelum digambar, sehingga posisi kartu yang sudah diukur meleset: soal terbelah dan halaman banyak kosong.
  const tanpaPemisah_ = (opt) => Object.assign({}, opt, { pagebreak: { mode: [], before: [], after: [], avoid: [] }, html2canvas: Object.assign({}, opt.html2canvas, { scrollX: 0, scrollY: 0 }) }); // v43z513: posisi gulir layar tidak boleh menggeser kanvas

  // ---------- v43z246: PDF lebih kecil & cepat (terutama HP siswa / jaringan lemah) ----------
  // Ukuran berkas & waktu proses ditentukan oleh resolusi gambar halaman. Perangkat sentuh / memori kecil / jaringan lambat memakai profil ringan.
  function profilUnduh_() {
    let ringan = false;
    try {
      const k = navigator.connection || {};
      ringan = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && !(window.matchMedia && window.matchMedia('(hover: hover)').matches)) ||
        (navigator.deviceMemory && navigator.deviceMemory <= 4) || !!k.saveData || /(^|-)(slow-)?2g|3g/.test(k.effectiveType || '');
    } catch (e) { ringan = true; }
    return ringan ? { skala: 1.6, kualitas: 0.8, hal: 4 } : { skala: 2.0, kualitas: 0.86, hal: 5 }; // v43z274: lebih tajam saat di-zoom (sebelumnya 1.2/0.66 dan 1.4/0.76)
  }
  let profAktif_ = { skala: 2.0, kualitas: 0.86, hal: 5 };
  let modePolos_ = false; // true = percobaan ulang tanpa jalan pintas html2canvas
  // html2canvas menyalin SELURUH dokumen aplikasi (DOM + CSS) tiap kali dipanggil; itu yang membuat penyusunan halaman lama di HP.
  // Elemen lain di <body> diabaikan sehingga yang disalin hanya wadah PDF. Bila hasilnya kosong/gagal, diulang dengan cara biasa.
  const hanyaWadahPdf_ = (el) => !!(el && el.parentNode === document.body && !(el.classList && el.classList.contains('html2pdf__overlay')));
  function kanvasKosong_(c) {
    try {
      const w = 48, h = Math.max(1, Math.min(4000, Math.round(w * c.height / c.width)));
      const t = document.createElement('canvas'); t.width = w; t.height = h;
      const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(c, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      for (let i = 0; i < d.length; i += 4) { if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 240) return false; }
      return true;
    } catch (e) { return false; }
  }
  async function gambarKanvas_(el, opt) {
    const polos = tanpaPemisah_(opt);
    if (!modePolos_) {
      try {
        const cepat = Object.assign({}, polos, { html2canvas: Object.assign({}, polos.html2canvas, { ignoreElements: hanyaWadahPdf_ }) });
        const c = await window.html2pdf().set(cepat).from(el).toCanvas().get('canvas');
        if (c && c.width && c.height && !kanvasKosong_(c)) return c;
        console.warn('Jalan pintas html2canvas menghasilkan kanvas kosong, diulang dengan cara biasa.');
      } catch (e) { console.warn('Jalan pintas html2canvas gagal, diulang dengan cara biasa:', e); }
    }
    return await window.html2pdf().set(polos).from(el).toCanvas().get('canvas');
  }
  async function buatPdfKanvasTunggal_(area, opt, beriFooter) {
    area.style.paddingBottom = Math.max(230, Math.round(area.offsetHeight * 0.1)) + 'px'; // cadangan ruang agar dasar dokumen tidak terpangkas (halaman kosong dibuang di bawah)
    const canvas = await gambarKanvas_(area, opt);
    if (!canvas || !canvas.width || !canvas.height) throw new Error('Kanvas dokumen kosong.');
    const kecil = document.createElement('canvas'); kecil.width = 8; kecil.height = 8;
    const kg = kecil.getContext('2d'); kg.fillStyle = '#fff'; kg.fillRect(0, 0, 8, 8);
    const pdf = await window.html2pdf().set(opt).from(kecil, 'canvas').toPdf().get('pdf'); // hanya untuk mendapat objek jsPDF dengan pengaturan yang sama
    if (!pdf || typeof pdf.addImage !== 'function') throw new Error('Objek PDF tidak tersedia.');
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
    const tinggiHal = Math.floor(W * tinggiMm / lebarMm), jendela = Math.floor(tinggiHal * 0.25);
    await window.PdfSusun.siapkan(area);
    const r0 = area.getBoundingClientRect(), skala = W / r0.width;
    const foto = window.PdfSusun.gambar([area], r0.top).map((r) => ({ a: r.a * skala, b: r.b * skala }));
    let potongan = null;
    try { potongan = susunHalaman_(area, ctx, W, H, tinggiHal, jendela, foto); } catch (e) { console.warn('Penyusun halaman per kartu gagal, memakai pemotong celah:', e); potongan = null; }
    if (!potongan || !potongan.length) { // cadangan: potong di celah kosong saja (cara v43z234)
      potongan = []; let awal0 = 0;
      while (awal0 < H) {
        let akhir = awal0 + tinggiHal;
        if (akhir >= H) akhir = H; else akhir = cariPotong_(ctx, W, akhir, Math.min(jendela, akhir - awal0 - 10), 4);
        if (akhir <= awal0) akhir = Math.min(H, awal0 + tinggiHal);
        if (akhir < H) { const naik = window.PdfSusun.hindari(akhir, foto); if (naik > awal0 + 10) akhir = naik; }
        potongan.push({ a: awal0, b: akhir }); awal0 = akhir;
      }
    }
    while (potongan.length > 1 && areaKosong_(ctx, W, potongan[potongan.length - 1].a, potongan[potongan.length - 1].b)) potongan.pop(); // buang halaman akhir yang kosong
    const hal = document.createElement('canvas'), hg = hal.getContext('2d');
    const tebal = Math.max(2, Math.round(0.3 * W / lebarMm));
    potongan.forEach((pt, n) => {
      const a = pt.a, h = pt.b - pt.a;
      hal.width = W; hal.height = h; hg.fillStyle = '#fff'; hg.fillRect(0, 0, W, h); hg.drawImage(canvas, 0, a, W, h, 0, 0, W, h);
      // kartu yang terpaksa terbelah antar halaman: tutup bingkai di bawah potongan & buka bingkai di atas potongan lanjutan
      if (pt.atas) { hg.fillStyle = pt.atas.warna; hg.fillRect(pt.atas.x1, 0, pt.atas.x2 - pt.atas.x1, tebal); }
      if (pt.bawah) { hg.fillStyle = pt.bawah.warna; hg.fillRect(pt.bawah.x1, h - tebal, pt.bawah.x2 - pt.bawah.x1, tebal); }
      if (n > 0) pdf.addPage();
      pdf.addImage(hal.toDataURL('image/jpeg', (opt.image && opt.image.quality) || 0.88), 'JPEG', ml, mt, lebarMm, h * lebarMm / W, undefined, 'FAST');
    });
    beriFooter(pdf);
    return pdf.output('blob');
  }

  // ---------- PDF per bagian (v43z240) ----------
  // Dokumen tidak lagi digambar sebagai SATU kanvas raksasa (bisa gagal di HP/iPhone bila halaman banyak). Kartu-kartu dikelompokkan
  // menjadi bagian setinggi maks. ~3 halaman, tiap bagian digambar sendiri, lalu tiap kartu ditempatkan utuh ke halaman PDF.
  // Bila gagal, dipakai cara kanvas tunggal (v43z239), lalu cara standar html2pdf.
  function kelompokkanBlok_(area, nisbahHal) {
    const akar = area.querySelector('#up-isi'); if (!akar) throw new Error('Struktur dokumen tidak ditemukan.');
    const r0 = area.getBoundingClientRect(); if (!r0.width) throw new Error('Lebar dokumen nol.');
    const anak = Array.from(akar.children).filter((el) => el.getBoundingClientRect().height > 0);
    const kel = []; let tunda = null, kepala = null;
    anak.forEach((el) => {
      const kls = el.classList;
      if (kls.contains('up-foot') && kel.length) { kel[kel.length - 1].els.push(el); return; } // keterangan cetak ikut kartu terakhir, tidak sendirian di halaman
      if (kls.contains('up-cover') || kls.contains('up-peserta') || kls.contains('up-ringkas')) { if (!kepala) { kepala = { els: [] }; kel.push(kepala); } kepala.els.push(el); return; }
      kepala = null;
      if (tunda) { tunda.els.push(el); if (kls.contains('dj-card')) tunda.kartu = el; tunda = null; return; } // judul "Soal & Pembahasan" ikut elemen sesudahnya
      if (kls.contains('up-sekat')) { tunda = { els: [el], kartu: null }; kel.push(tunda); return; }
      kel.push({ els: [el], kartu: kls.contains('dj-card') ? el : null });
    });
    kel.forEach((g) => {
      const f = g.els[0].getBoundingClientRect(), l = g.els[g.els.length - 1].getBoundingClientRect();
      g.a = f.top - r0.top; g.b = l.bottom - r0.top;
      const cs = g.kartu ? getComputedStyle(g.kartu) : null;
      g.warna = (cs && cs.borderTopColor) || '#cfd6e0';
      g.warnaKiri = (cs && cs.borderLeftColor) || g.warna;
    });
    return { kel, lebarCss: r0.width };
  }
  async function buatPdfPotongan_(area, opt, beriFooter, lapor, halPerBagian) {
    const nisbahHal = (297 - opt.margin[0] - opt.margin[2]) / (210 - opt.margin[1] - opt.margin[3]); // tinggi : lebar area cetak (A4)
    const { kel, lebarCss } = kelompokkanBlok_(area, nisbahHal);
    if (!kel.length) throw new Error('Dokumen kosong.');
    const kecil = document.createElement('canvas'); kecil.width = 8; kecil.height = 8;
    const kg = kecil.getContext('2d'); kg.fillStyle = '#fff'; kg.fillRect(0, 0, 8, 8);
    const pdf = await window.html2pdf().set(opt).from(kecil, 'canvas').toPdf().get('pdf');
    if (!pdf || typeof pdf.addImage !== 'function') throw new Error('Objek PDF tidak tersedia.');
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    const batasCss = lebarCss * tinggiMm / lebarMm * (halPerBagian || profAktif_.hal || 3); // tinggi satu bagian: maks. ~3 halaman (percobaan ulang: lebih kecil)
    const bagian = []; let cur = [];
    kel.forEach((g) => { if (cur.length && g.b - cur[0].a > batasCss) { bagian.push(cur); cur = []; } cur.push(g); });
    if (cur.length) bagian.push(cur);

    const tata = window.PdfSusun.penata(pdf, opt, cariPotong_);

    let sebelumnya = null;
    for (let n = 0; n < bagian.length; n++) {
      const grup = bagian[n], a0 = grup[0].a;
      if (lapor) lapor(n + 1, bagian.length);
      const penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      const wr = document.createElement('div'); wr.id = 'up-area'; wr.style.paddingBottom = '60mm'; // cadangan ruang agar dasar kartu terakhir tidak terpangkas
      const isi = document.createElement('div'); isi.id = 'up-isi';
      grup.forEach((g) => g.els.forEach((el) => isi.appendChild(el.cloneNode(true))));
      wr.appendChild(isi); penampung.appendChild(wr); document.body.appendChild(penampung);
      let c; const ukur = [];
      try {
        await window.PdfSusun.siapkan(wr);
        // diukur pada salinan yang benar-benar digambar
        let anakKe = 0; const rw = wr.getBoundingClientRect();
        grup.forEach((g) => {
          const els = Array.from(isi.children).slice(anakKe, anakKe += g.els.length);
          const f = els[0].getBoundingClientRect(), l = els[els.length - 1].getBoundingClientRect(), kt = els.find((e) => e.classList.contains('dj-card'));
          const rk = kt && kt.getBoundingClientRect();
          ukur.push({ ka: rk ? rk.top - rw.top : null, kb: rk ? rk.bottom - rw.top : 0, kx: rk ? rk.left - rw.left : 0, a: f.top - rw.top, b: l.bottom - rw.top, titik: kt ? window.PdfSusun.titik(kt, f.top) : [], gambar: window.PdfSusun.gambar(els, f.top) });
        });
        c = await gambarKanvas_(wr, opt);
      } finally { penampung.remove(); }
      if (!c || !c.width || !c.height) throw new Error('Kanvas bagian dokumen kosong.');
      const k = c.width / lebarCss;
      let geser = 0;
      grup.forEach((g, i) => {
        const u = ukur[i];
        let atas = u.a * k + geser, bawah = u.b * k + geser, rasio = 1;
        const r = u.ka !== null ? cariKartu_(c, u.kx, k, u.ka * k + geser, (u.kb - u.ka) * k) : null; // dicocokkan per kartu
        if (r) {
          atas = r.a - (u.ka - u.a) * k; bawah = r.b + (u.b - u.kb) * k;
          rasio = (r.b - r.a) / ((u.kb - u.ka) * k); geser = r.b - u.kb * k;
        }
        const sa = Math.max(0, Math.round(atas)), sb = Math.min(c.height, Math.round(bawah));
        const gap = sebelumnya ? Math.max(0, Math.round((g.a - sebelumnya.b) * k)) : 0;
        tata.tempatkan(c, sa, sb, gap, { kartu: g.kartu, titik: u.titik.map((t) => t * k * rasio), gambar: u.gambar.map((r) => ({ a: r.a * k * rasio, b: r.b * k * rasio })), warna: g.warna, warnaKiri: g.warnaKiri });
        sebelumnya = g;
      });
    }
    tata.selesai();
    beriFooter(pdf);
    return pdf.output('blob');
  }
  let alasanCadangan_ = '';
  async function buatPdfPintar_(area, opt, beriFooter, lapor) {
    alasanCadangan_ = '';
    const galat = (e) => String((e && e.message) || e || 'tidak diketahui').slice(0, 120);
    // v43z261: jalur utama menggambar tiap kartu soal sendiri, tanpa perkiraan posisi
    try { const p = await window.PdfSusun.perKartu(area, opt, 'up-area', cariPotong_, lapor); beriFooter(p); return p.output('blob'); }
    catch (e) { console.warn('PDF per kartu gagal:', e); alasanCadangan_ = galat(e); }
    try { return await buatPdfPotongan_(area, opt, beriFooter, lapor); }
    catch (e) { console.warn('PDF per bagian gagal:', e); alasanCadangan_ = alasanCadangan_ || galat(e); }
    // v43z245/46: percobaan ulang yang lebih ringan (kanvas kecil, bagian pendek, tanpa jalan pintas) sebelum turun ke cara cadangan
    try {
      modePolos_ = true;
      const ringan = Object.assign({}, opt, { html2canvas: Object.assign({}, opt.html2canvas, { scale: Math.min(1.0, (opt.html2canvas && opt.html2canvas.scale) || 1.0) }) });
      return await buatPdfPotongan_(area, ringan, beriFooter, lapor, 2);
    } catch (e) { console.warn('PDF per bagian (ringan) gagal, memakai cara kanvas tunggal:', e); alasanCadangan_ = alasanCadangan_ || galat(e); }
    finally { modePolos_ = false; }
    return await buatPdfKanvasTunggal_(area, opt, beriFooter);
  }

  // ---------- unduh ----------
  async function unduh() {
    if (sibuk) return;
    const meta = ExamEngine.detailMeta, items = ExamEngine.detailItems || [];
    if (!diizinkan() || !meta) { toast('Unduh PDF tidak tersedia untuk ujian ini.', 'info'); return; }
    sibuk = true;
    const btn = $('btn-unduh-pdf-detail'), sub = $('dj-pdf-sub'), teksAwal = sub ? sub.textContent : '';
    if (btn) { btn.disabled = true; btn.classList.add('sibuk'); }
    if (sub) sub.textContent = 'Menyiapkan PDF, mohon tunggu...';
    let penampung = null;
    try {
      await muatH2P();
      const u = (typeof state !== 'undefined' && state.user) || {};
      penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      const area = document.createElement('div'); area.id = 'up-area'; area.innerHTML = htmlDokumen(meta, items, ExamEngine.detailFilter);
      try { if (typeof UnduhSoal !== 'undefined' && UnduhSoal.rapikanTeksArea) UnduhSoal.rapikanTeksArea(area); } catch (e) { /* v43z420: satuan berpangkat dan koma desimal rumus; gagal = teks apa adanya */ }
      penampung.appendChild(area); document.body.appendChild(penampung);
      // letakkan label (Jawaban Anda / Kunci) sebelum teks opsi, sama seperti cetak detail guru
      area.querySelectorAll('.opsi-item').forEach((it) => { const tag = it.querySelector('.dj-tag'), isi = it.querySelector('.opsi-konten'); if (tag && isi) it.insertBefore(tag, isi); });
      renderMatika(area);
      if (sub) sub.textContent = 'Memuat gambar soal...';
      const gagalGambar = await sematkanGambar_(area, (a, b) => { if (sub) sub.textContent = 'Memuat gambar soal (' + a + '/' + b + ')...'; });
      if (sub) sub.textContent = 'Menyiapkan PDF, mohon tunggu...';
      const gambar = Array.from(area.querySelectorAll('img')).filter((im) => !im.complete).map((im) => new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); }));
      await Promise.race([Promise.all(gambar), new Promise((r) => setTimeout(r, 6000))]);
      profAktif_ = profilUnduh_();
      const opt = {
        margin: [13, 14, 18, 14], image: { type: 'jpeg', quality: profAktif_.kualitas },
        html2canvas: { scale: profAktif_.skala, scrollX: 0, scrollY: 0, useCORS: true, backgroundColor: '#ffffff', logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['.dj-card', '.up-cover', '.up-peserta', '.up-sekat', '.up-ringkas', '.dj-head', '.opsi-item', '.dj-jodoh-row', '.dj-uraian', '.katex-display', 'img'] }
      };
      const sekolah = namaSekolah();
      const beriFooter = (pdf) => {
        const n = pdf.internal.getNumberOfPages(), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
        for (let i = 1; i <= n; i++) {
          pdf.setPage(i);
          pdf.setDrawColor(201, 162, 74); pdf.setLineWidth(0.3); pdf.line(14, H - 12, W - 14, H - 12);
          pdf.setFontSize(8); pdf.setTextColor(107, 118, 134);
          pdf.text(String(sekolah + ' · ' + (u.nama || '')).slice(0, 80), 14, H - 8);
          pdf.text('Halaman ' + i + ' dari ' + n, W - 14, H - 8, { align: 'right' });
        }
        try { pdf.setProperties({ title: 'Pembahasan ' + (meta.judul || ''), author: sekolah, creator: sekolah }); } catch (e) { /* abaikan */ }
      };
      let blob = null;
      try { blob = await buatPdfPintar_(area, opt, beriFooter, (a, b) => { if (sub) sub.textContent = 'Menyusun halaman PDF (' + a + '/' + b + ')...'; }); }
      catch (e) { console.warn('Pemotong halaman cerdas gagal, memakai cara standar:', e); blob = null; }
      // v43z263: beri tahu bila PDF tidak dibuat dengan cara utama
      if (blob && alasanCadangan_) toast('PDF dibuat dengan cara cadangan. Periksa apakah ada bagian terpotong. Penyebab: ' + alasanCadangan_ + '.', 'info');
      if (!blob) { // v43z260: cadangan per kartu
        try { const p = await window.PdfSusun.perKartu(area, opt, 'up-area', cariPotong_); beriFooter(p); blob = p.output('blob'); }
        catch (e) { console.warn('Cadangan per kartu gagal:', e); blob = null; }
      }
      if (!blob) { // cadangan terakhir: cara lama (potong per tinggi halaman)
        toast('PDF dibuat dengan cara cadangan, tata letak bisa kurang rapi. Penyebab: ' + (alasanCadangan_ || 'tidak diketahui') + '.', 'info');
        const kerja = window.html2pdf().set(opt).from(area).toPdf();
        await kerja.get('pdf').then(beriFooter);
        blob = await kerja.outputPdf('blob');
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = namaBerkas('Pembahasan - ' + (meta.judul || '') + (u.nama ? ' - ' + u.nama : '')) + '.pdf';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast('PDF pembahasan berhasil dibuat.', 'success');
      if (gagalGambar) toast(gagalGambar + ' gambar tidak dapat dimuat ke PDF (diganti keterangan). Gambar tetap bisa dilihat di aplikasi.', 'info');
    } catch (e) {
      console.error(e);
      toast('PDF gagal dibuat: ' + ((e && e.message) || e), 'error');
    } finally {
      if (penampung) penampung.remove();
      sibuk = false;
      if (btn) { btn.disabled = false; btn.classList.remove('sibuk'); }
      segarkan();
      if (sub && !sub.textContent) sub.textContent = teksAwal;
    }
  }

  // ---------- pasang ke alur detail jawaban siswa (membungkus, tidak mengganti isi) ----------
  const _buka = ExamEngine.bukaDetailJawaban;
  ExamEngine.bukaDetailJawaban = async function () {
    ExamEngine.detailMeta = null; // jangan memakai data ujian sebelumnya bila pemuatan gagal
    const hasil = await _buka.apply(ExamEngine, arguments);
    try { segarkan(); } catch (e) { /* abaikan */ }
    return hasil;
  };
  const _render = ExamEngine.renderDetailJawaban;
  ExamEngine.renderDetailJawaban = function () {
    const hasil = _render.apply(ExamEngine, arguments);
    try { segarkan(); } catch (e) { /* abaikan */ }
    return hasil;
  };

  // v43z409: bagian dalam dibuka agar unduh-soal.js (PDF soal guru) memakai mesin PDF yang sama (tanpa menyalin kode).
  const _dalam = {
    muatH2P, sematkanGambar_, cariPotong_, profilUnduh_, buatPdfPintar_, namaSekolah, namaBerkas,
    setProfil: (p) => { profAktif_ = p; },
    alasan: () => alasanCadangan_
  };
  return { unduh, segarkan, _dalam };
})();
