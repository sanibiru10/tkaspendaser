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
    const k = Math.min(1, 1200 / Math.max(w0, h0));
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
        const kandidat = [im.getAttribute('src')], id = im.getAttribute('data-drive-id');
        if (id && typeof kandidatUrlDrive_ === 'function') kandidatUrlDrive_(id).forEach((u) => { if (kandidat.indexOf(u) === -1) kandidat.push(u); });
        let hasil = '';
        for (const u of kandidat.slice(0, 2)) { try { hasil = await ambilGambar_(u, true); } catch (e) { hasil = ''; } if (hasil) break; }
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
    let terbaik = null, mulai = -1;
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
  // ---------- penyusun halaman per kartu (v43z239) ----------
  // Tiap kartu soal (dan kepala dokumen) adalah satu blok. Blok yang tidak muat di sisa halaman dipindah UTUH ke halaman berikutnya
  // (potong di tengah jarak antar blok). Hanya kartu yang lebih tinggi dari satu halaman yang dibelah, di celah antar baris.
  function susunHalaman_(area, ctx, W, H, tinggiHal, jendela, pxPerMm) {
    const akar = area.querySelector('#up-isi'); if (!akar) return null;
    const r0 = area.getBoundingClientRect(); if (!r0.width || !r0.height) return null;
    const k = W / r0.width;
    const mentah = [];
    Array.from(akar.children).forEach((el) => {
      const r = el.getBoundingClientRect(); if (!r.height) return;
      mentah.push({
        a: Math.max(0, Math.round((r.top - r0.top) * k)), b: Math.min(H, Math.round((r.bottom - r0.top) * k)),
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
      const info = { x1: x.x1, x2: x.x2, warna: x.warna };
      hasil.push({ a: awal, b: akhir, atas, bawah: x.kartu ? info : null });
      atas = x.kartu ? info : null; awal = akhir;
    }
    hasil.push({ a: awal, b: H, atas, bawah: null });
    return hasil;
  }

  async function buatPdfKanvasTunggal_(area, opt, beriFooter) {
    const canvas = await window.html2pdf().set(opt).from(area).toCanvas().get('canvas');
    if (!canvas || !canvas.width || !canvas.height) throw new Error('Kanvas dokumen kosong.');
    const kecil = document.createElement('canvas'); kecil.width = 8; kecil.height = 8;
    const kg = kecil.getContext('2d'); kg.fillStyle = '#fff'; kg.fillRect(0, 0, 8, 8);
    const pdf = await window.html2pdf().set(opt).from(kecil, 'canvas').toPdf().get('pdf'); // hanya untuk mendapat objek jsPDF dengan pengaturan yang sama
    if (!pdf || typeof pdf.addImage !== 'function') throw new Error('Objek PDF tidak tersedia.');
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
    const tinggiHal = Math.floor(W * tinggiMm / lebarMm), jendela = Math.floor(tinggiHal * 0.25);
    let potongan = null;
    try { potongan = susunHalaman_(area, ctx, W, H, tinggiHal, jendela, W / lebarMm); } catch (e) { console.warn('Penyusun halaman per kartu gagal, memakai pemotong celah:', e); potongan = null; }
    if (!potongan || !potongan.length) { // cadangan: potong di celah kosong saja (cara v43z234)
      potongan = []; let awal0 = 0;
      while (awal0 < H) {
        let akhir = awal0 + tinggiHal;
        if (akhir >= H) akhir = H; else akhir = cariPotong_(ctx, W, akhir, Math.min(jendela, akhir - awal0 - 10), 4);
        if (akhir <= awal0) akhir = Math.min(H, awal0 + tinggiHal);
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
  function unitKartu_(kartu, top0, maksUtuh) {
    const hasil = [];
    const tambah = (el) => { const r = el.getBoundingClientRect(); if (r.height > 0) hasil.push({ a: r.top - top0, b: r.bottom - top0 }); };
    const pecah = (el) => {
      const ch = Array.from(el.children).filter((c) => c.getBoundingClientRect().height > 0);
      if (!ch.length) { tambah(el); return; }
      ch.forEach((c) => { if (/^(UL|OL)$/.test(c.tagName) && c.children.length) Array.from(c.children).forEach(tambah); else tambah(c); });
    };
    kartu.querySelectorAll('.dj-head, .opsi-item, .dj-jodoh-row, .dj-uraian, .dj-catatan, .dj-card > img').forEach(tambah);
    kartu.querySelectorAll('.pertanyaan, .dj-pembahasan').forEach((el) => {
      if (el.classList.contains('dj-pembahasan') && el.getBoundingClientRect().height <= maksUtuh) tambah(el); // kotak pembahasan tetap utuh bila muat
      else pecah(el);
    });
    return hasil;
  }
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
      g.units = g.kartu ? unitKartu_(g.kartu, f.top, r0.width * nisbahHal * 0.7) : [];
      const cs = g.kartu ? getComputedStyle(g.kartu) : null;
      g.warna = (cs && cs.borderTopColor) || '#cfd6e0';
      g.warnaKiri = (cs && cs.borderLeftColor) || g.warna;
    });
    return { kel, lebarCss: r0.width };
  }
  // Pilih baris potong untuk kartu yang lebih tinggi dari satu halaman: di antara dua bagian soal; bila tidak ada, di celah kosong.
  function pilihPotong_(src, g, sa, k, mulai, batas, sb, jendela, sisaMin) {
    const U = g.units.map((u) => ({ a: sa + u.a * k, b: sa + u.b * k }));
    let terbaik = 0;
    U.forEach((u) => {
      const c = Math.ceil(u.b) + 2;
      if (c > batas || c >= sb - (sisaMin || 0) || c < mulai + (batas - mulai) * 0.3 || c <= terbaik) return;
      if (U.every((v) => v.b <= c || v.a >= c)) terbaik = c;
    });
    if (terbaik) return terbaik;
    let c = batas;
    try { c = cariPotong_(src.getContext('2d'), src.width, batas, Math.min(jendela, batas - mulai - 10), 4); } catch (e) { c = batas; }
    return (c > mulai + 10 && c <= batas) ? c : batas;
  }
  async function buatPdfPotongan_(area, opt, beriFooter, lapor) {
    const nisbahHal = (297 - opt.margin[0] - opt.margin[2]) / (210 - opt.margin[1] - opt.margin[3]); // tinggi : lebar area cetak (A4)
    const { kel, lebarCss } = kelompokkanBlok_(area, nisbahHal);
    if (!kel.length) throw new Error('Dokumen kosong.');
    const kecil = document.createElement('canvas'); kecil.width = 8; kecil.height = 8;
    const kg = kecil.getContext('2d'); kg.fillStyle = '#fff'; kg.fillRect(0, 0, 8, 8);
    const pdf = await window.html2pdf().set(opt).from(kecil, 'canvas').toPdf().get('pdf');
    if (!pdf || typeof pdf.addImage !== 'function') throw new Error('Objek PDF tidak tersedia.');
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    const batasCss = lebarCss * tinggiMm / lebarMm * 3; // tinggi satu bagian: maks. ~3 halaman
    const bagian = []; let cur = [];
    kel.forEach((g) => { if (cur.length && g.b - cur[0].a > batasCss) { bagian.push(cur); cur = []; } cur.push(g); });
    if (cur.length) bagian.push(cur);

    let W = 0, tinggiHal = 0, tebal = 2, jendela = 0, padPx = 0, pxMm = 0, pg = null, pgx = null, y = 0, nHal = 0;
    const mulaiHal = () => { pg = document.createElement('canvas'); pg.width = W; pg.height = tinggiHal; pgx = pg.getContext('2d'); pgx.fillStyle = '#fff'; pgx.fillRect(0, 0, W, tinggiHal); y = 0; };
    const tutupHal = () => {
      if (!pg || y <= 0) { pg = null; return; }
      const t = document.createElement('canvas'); t.width = W; t.height = y; t.getContext('2d').drawImage(pg, 0, 0, W, y, 0, 0, W, y);
      if (nHal > 0) pdf.addPage();
      nHal++;
      pdf.addImage(t.toDataURL('image/jpeg', (opt.image && opt.image.quality) || 0.88), 'JPEG', ml, mt, lebarMm, y * lebarMm / W, undefined, 'FAST');
      pg = null; y = 0;
    };
    const taruh = (src, sy, sh, dy) => { pgx.drawImage(src, 0, sy, src.width, sh, 0, dy, src.width, sh); };
    const tempatkan = (src, sa, sb, gap, g, k) => {
      const h = sb - sa; if (h <= 0) return;
      if (!pg) mulaiHal();
      let g0 = y === 0 ? 0 : gap;
      if (y + g0 + h <= tinggiHal) { taruh(src, sa, h, y + g0); y += g0 + h; return; }
      if (h <= tinggiHal) { tutupHal(); mulaiHal(); taruh(src, sa, h, 0); y = h; return; }
      // lebih tinggi dari satu halaman: belah di antara bagian soal, tutup bingkai di tiap potongan
      if (tinggiHal - y - g0 < tinggiHal * 0.3) { tutupHal(); mulaiHal(); g0 = 0; }
      let mulai = sa, atas = false, jaga = 0;
      const pad = g.kartu ? padPx : 0, lk = Math.max(2, Math.round(1.2 * pxMm)), lr = Math.max(1, Math.round(0.3 * pxMm));
      // ruang kosong di atas/bawah potongan diberi sisi bingkai + garis penutup supaya kotak soal tetap terlihat tertutup rapi
      const bingkai = (py, tinggi, garisAtas, garisBawah) => {
        if (!g.kartu) return;
        pgx.fillStyle = g.warnaKiri; pgx.fillRect(0, py, lk, tinggi);
        pgx.fillStyle = g.warna; pgx.fillRect(W - lr, py, lr, tinggi);
        if (garisAtas) pgx.fillRect(0, py, W, tebal);
        if (garisBawah) pgx.fillRect(0, py + tinggi - tebal, W, tebal);
      };
      while (mulai < sb && jaga++ < 300) {
        const gg = y === 0 ? 0 : g0, py = y + gg, tp = atas ? pad : 0, ruang = tinggiHal - py - tp;
        if (sb - mulai <= ruang) {
          if (atas) bingkai(py, tp, true, false);
          taruh(src, mulai, sb - mulai, py + tp);
          y = py + tp + (sb - mulai); return;
        }
        const cut = pilihPotong_(src, g, sa, k, mulai, mulai + ruang - pad, sb, jendela, Math.round(tinggiHal * 0.1));
        if (atas) bingkai(py, tp, true, false);
        taruh(src, mulai, cut - mulai, py + tp);
        bingkai(py + tp + (cut - mulai), pad, false, true);
        y = py + tp + (cut - mulai) + pad; tutupHal(); mulaiHal();
        mulai = cut; atas = true; g0 = 0;
      }
    };

    let sebelumnya = null;
    for (let n = 0; n < bagian.length; n++) {
      const grup = bagian[n], a0 = grup[0].a;
      if (lapor) lapor(n + 1, bagian.length);
      const penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      const wr = document.createElement('div'); wr.id = 'up-area';
      const isi = document.createElement('div'); isi.id = 'up-isi';
      grup.forEach((g) => g.els.forEach((el) => isi.appendChild(el.cloneNode(true))));
      wr.appendChild(isi); penampung.appendChild(wr); document.body.appendChild(penampung);
      let c;
      try { c = await window.html2pdf().set(opt).from(wr).toCanvas().get('canvas'); } finally { penampung.remove(); }
      if (!c || !c.width || !c.height) throw new Error('Kanvas bagian dokumen kosong.');
      if (!W) { W = c.width; tinggiHal = Math.floor(W * tinggiMm / lebarMm); pxMm = W / lebarMm; tebal = Math.max(2, Math.round(0.35 * pxMm)); padPx = Math.round(2.4 * pxMm); jendela = Math.floor(tinggiHal * 0.25); }
      if (c.width !== W) throw new Error('Lebar bagian dokumen tidak seragam.');
      const k = c.width / lebarCss;
      grup.forEach((g) => {
        const sa = Math.max(0, Math.round((g.a - a0) * k)), sb = Math.min(c.height, Math.round((g.b - a0) * k));
        const gap = sebelumnya ? Math.max(0, Math.round((g.a - sebelumnya.b) * k)) : 0;
        tempatkan(c, sa, sb, gap, g, k);
        sebelumnya = g;
      });
    }
    tutupHal();
    if (!nHal) throw new Error('Tidak ada halaman yang dibuat.');
    beriFooter(pdf);
    return pdf.output('blob');
  }
  async function buatPdfPintar_(area, opt, beriFooter, lapor) {
    try { return await buatPdfPotongan_(area, opt, beriFooter, lapor); }
    catch (e) { console.warn('PDF per bagian gagal, memakai cara kanvas tunggal:', e); }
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
      penampung.appendChild(area); document.body.appendChild(penampung);
      // letakkan label (Jawaban Anda / Kunci) sebelum teks opsi, sama seperti cetak detail guru
      area.querySelectorAll('.opsi-item').forEach((it) => { const tag = it.querySelector('.dj-tag'), isi = it.querySelector('.opsi-konten'); if (tag && isi) it.insertBefore(tag, isi); });
      renderMatika(area);
      if (sub) sub.textContent = 'Memuat gambar soal...';
      const gagalGambar = await sematkanGambar_(area, (a, b) => { if (sub) sub.textContent = 'Memuat gambar soal (' + a + '/' + b + ')...'; });
      if (sub) sub.textContent = 'Menyiapkan PDF, mohon tunggu...';
      const gambar = Array.from(area.querySelectorAll('img')).filter((im) => !im.complete).map((im) => new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); }));
      await Promise.race([Promise.all(gambar), new Promise((r) => setTimeout(r, 6000))]);
      const opt = {
        margin: [13, 14, 18, 14], image: { type: 'jpeg', quality: 0.88 },
        html2canvas: { scale: 1.7, useCORS: true, backgroundColor: '#ffffff', logging: false },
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
      if (!blob) { // cadangan: cara lama (potong per tinggi halaman)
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

  return { unduh, segarkan };
})();
