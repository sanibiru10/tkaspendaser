/* ============================================================================
   UNDUH PDF PEMBAHASAN (akun siswa)
   - Tombol "Unduh PDF Pembahasan" di layar Detail Jawaban siswa (tab Pembahasan Soal).
   - Hanya tes LITERASI & NUMERASI. Tab Pembahasan Survei tidak mendapat tombol ini.
   - Guru dapat mematikannya per ujian (kotak "Izinkan siswa mengunduh PDF detail & pembahasan"
     di form ujian; kolom Ujian.unduh_pdf, kosong = aktif). Cocok dimatikan untuk ulangan/ujian.
   - PDF mengikuti tab yang sedang dibuka: "Yang Salah" atau "Semua Soal".
   - PDF dibuat di browser (html2pdf dari cdnjs, dimuat saat pertama dipakai) dari data yang sama
     dengan layar Detail Jawaban, jadi rumus (KaTeX) dan gambar soal ikut tampil.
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
  async function buatPdfPintar_(area, opt, beriFooter) {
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
    const potongan = []; let awal = 0;
    while (awal < H) {
      let akhir = awal + tinggiHal;
      if (akhir >= H) akhir = H; else akhir = cariPotong_(ctx, W, akhir, Math.min(jendela, akhir - awal - 10), 4);
      if (akhir <= awal) akhir = Math.min(H, awal + tinggiHal);
      potongan.push([awal, akhir]); awal = akhir;
    }
    while (potongan.length > 1 && areaKosong_(ctx, W, potongan[potongan.length - 1][0], potongan[potongan.length - 1][1])) potongan.pop(); // buang halaman akhir yang kosong
    const hal = document.createElement('canvas'), hg = hal.getContext('2d');
    potongan.forEach((pt, n) => {
      const a = pt[0], h = pt[1] - pt[0];
      hal.width = W; hal.height = h; hg.fillStyle = '#fff'; hg.fillRect(0, 0, W, h); hg.drawImage(canvas, 0, a, W, h, 0, 0, W, h);
      if (n > 0) pdf.addPage();
      pdf.addImage(hal.toDataURL('image/jpeg', (opt.image && opt.image.quality) || 0.88), 'JPEG', ml, mt, lebarMm, h * lebarMm / W, undefined, 'FAST');
    });
    beriFooter(pdf);
    return pdf.output('blob');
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
      try { blob = await buatPdfPintar_(area, opt, beriFooter); }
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
