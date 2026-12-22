/* ============================================================================
   v43z241 — CETAK / PDF PORTAL GURU: kartu soal tidak terpotong sembarangan
   Padanan perbaikan v43z239/v43z240 (PDF siswa) untuk jalur milik guru. Berkas ini hanya MENAMBAH; berkas lain tidak diubah
   kecuali satu pemanggilan kecil di hasil-tes.js (fungsi pdfDariHtml, dengan cadangan cara lama).

   (A) Cetak lewat dialog Cetak (Guru._cetakArea_ -> window.print): Detail Jawaban per siswa & per kelas (Rekap Nilai),
       Hasil Literasi & Numerasi (satu siswa / satu kelas / seluruh siswa). Kartu yang lebih tinggi dari satu halaman
       (diberi kelas cp-panjang oleh app.js) dulu boleh dibelah di mana saja. Sekarang, sesaat sebelum jendela cetak dibuka,
       bagian-bagiannya (kepala, tiap pilihan, tiap paragraf pertanyaan/pembahasan, kotak pembahasan bila muat) diberi
       kelas cp-utuh sehingga pembelahan hanya terjadi di antara bagian. Bingkai digambar ulang di tiap potongan (lihat pdf-guru-rapi.css).

   (B) ZIP "satu PDF per siswa" (hasil-tes.js, html2pdf): dulu satu kanvas dipotong rata per halaman sehingga kartu soal bisa
       terbelah di tengah. PdfGuruRapi.buat() menggambar dokumen per bagian (maks. ~3 halaman), lalu menempatkan tiap kartu UTUH
       ke halaman PDF. Kartu yang tidak muat di sisa halaman pindah seluruhnya; kartu yang lebih tinggi dari satu halaman dibelah
       hanya di antara bagian soal dan bingkainya ditutup rapi di tiap potongan. Judul materi ikut kartu pertama di bawahnya;
       keterangan "Dicetak ..." ikut kartu terakhir. Tiap halaman diberi nomor "Halaman x dari y" di tengah bawah. Bila gagal, hasil-tes.js memakai cara lama (html2pdf biasa), jadi PDF tetap jadi.
   ============================================================================ */
const PdfGuruRapi = (() => {
  'use strict';

  /* ------------------------------------------------------------------ (A) penanda sebelum cetak */
  const MAKS_TINGGI_BAGIAN = 500; // px layar; bagian yang lebih tinggi dari ini tidak dipaksa utuh (agar Chrome tidak meregangkan isinya)
  const MAKS_TINGGI_PEMBAHASAN = 560;

  function tandaiSebelumCetak_() {
    const area = document.getElementById('cetak-area');
    if (!area || !document.body.classList.contains('cetak-detail-siswa')) return;
    const panjang = area.querySelectorAll('.dj-card.cp-panjang');
    if (!panjang.length) return;
    const gayaLama = area.getAttribute('style');
    area.style.cssText = 'display:block;position:absolute;left:-99999px;top:0;width:182mm;visibility:hidden'; // ukur seperti app.js
    try {
      const pasang = (el, maks) => { if (el.offsetHeight <= (maks || MAKS_TINGGI_BAGIAN)) el.classList.add('cp-utuh'); };
      panjang.forEach((k) => {
        k.querySelectorAll('.dj-head, .opsi-item, .dj-jodoh-row, .dj-uraian-teks, .dj-catatan, .dj-label, .dj-card > img').forEach((e) => pasang(e));
        k.querySelectorAll('.pertanyaan, .dj-pembahasan').forEach((el) => {
          if (el.classList.contains('dj-pembahasan') && el.offsetHeight <= MAKS_TINGGI_PEMBAHASAN) { el.classList.add('cp-utuh'); return; } // kotak pembahasan utuh bila muat
          Array.from(el.children).forEach((c) => {
            if (/^(UL|OL)$/.test(c.tagName)) Array.from(c.children).forEach((li) => pasang(li)); else pasang(c);
          });
        });
      });
    } finally {
      if (gayaLama == null) area.removeAttribute('style'); else area.setAttribute('style', gayaLama);
    }
  }

  // Dipasang pada window.print: berjalan tepat sebelum dialog cetak, setelah #cetak-area siap (gambar, rumus, cp-panjang).
  (function pasangKaitCetak() {
    const asli = window.print;
    if (typeof asli !== 'function' || asli.__pdfGuruRapi) return;
    const bungkus = function () {
      try { tandaiSebelumCetak_(); } catch (e) { console.warn('Perapian cetak guru dilewati:', e); }
      return asli.apply(this, arguments);
    };
    bungkus.__pdfGuruRapi = true;
    window.print = bungkus;
  })();

  /* ------------------------------------------------------------------ (B) PDF per bagian untuk ZIP */
  // Mencari baris potong di celah kosong (tanpa tinta) sedekat mungkin ke bawah batas.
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
      if (!a && mulai >= 0) { if (r - mulai >= minRun) terbaik = { mulai, akhir: r }; mulai = -1; }
    }
    if (!terbaik) return yNom;
    return y0 + terbaik.akhir - Math.min(Math.floor((terbaik.akhir - terbaik.mulai) / 2), 8);
  }

  // Menjadikan anak-anak #cetak-area sebagai blok: kartu soal (di dalam .cp-soal / .cp-siswa dibuka), judul menempel ke blok sesudahnya,
  // keterangan cetak menempel ke blok sebelumnya.
  function kumpulBlok_(area) {
    const r0 = area.getBoundingClientRect(); if (!r0.width) throw new Error('Lebar dokumen nol.');
    const rata = [];
    const buka = (el) => {
      if (el.classList && (el.classList.contains('cp-siswa') || el.classList.contains('cp-soal'))) { Array.from(el.children).forEach(buka); return; }
      const r = el.getBoundingClientRect(); if (r.height > 0) rata.push({ el, top: r.top - r0.top, bottom: r.bottom - r0.top });
    };
    Array.from(area.children).forEach(buka);
    const kel = []; let tunda = [];
    rata.forEach((x) => {
      const k = x.el.classList;
      if (k.contains('cp-foot') && kel.length) { kel[kel.length - 1].els.push(x.el); kel[kel.length - 1].b = x.bottom; return; }
      if (k.contains('ht-grup') || k.contains('cp-sub') || k.contains('cp-banner')) { tunda.push(x); return; } // judul: ikut blok sesudahnya
      const els = tunda.map((t) => t.el).concat([x.el]);
      kel.push({ els, a: (tunda.length ? tunda[0].top : x.top), b: x.bottom, kartu: k.contains('dj-card') ? x.el : null });
      tunda = [];
    });
    if (tunda.length) kel.push({ els: tunda.map((t) => t.el), a: tunda[0].top, b: tunda[tunda.length - 1].bottom, kartu: null });
    return { kel, lebarCss: r0.width };
  }

  // ---- gambar dari server lain: diambil ulang tanpa cache (fetch CORS), dikecilkan, lalu dipasang sebagai data URL ----
  // Gambar yang sudah tampil di layar tersimpan di cache browser TANPA header CORS; html2canvas lalu mendapat salinan itu dan gagal
  // (hanya kotak kosong). Bila pengambilan ulang gagal, gambar dibiarkan seperti semula (cara lama).
  const _gambarCache = new Map();
  async function jpegDariBlob_(blob) {
    if (!/^image\/(jpeg|png|webp|bmp)/i.test(blob.type)) { // svg/gif: pasang apa adanya
      return await new Promise((ok, gagal) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = () => gagal(new Error('Gagal membaca gambar.')); fr.readAsDataURL(blob); });
    }
    const url = URL.createObjectURL(blob);
    try {
      const im = await new Promise((ok, gagal) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => gagal(new Error('Gambar rusak.')); g.src = url; });
      const sisi = Math.max(im.naturalWidth, im.naturalHeight); if (!sisi) throw new Error('Ukuran gambar nol.');
      const f = Math.min(1, 1600 / sisi), c = document.createElement('canvas'); // v43z364: 1000 -> 1600 px agar teks di dalam gambar terbaca
      c.width = Math.max(1, Math.round(im.naturalWidth * f)); c.height = Math.max(1, Math.round(im.naturalHeight * f));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85);
    } finally { URL.revokeObjectURL(url); }
  }
  async function ambilGambar_(url) {
    if (_gambarCache.has(url)) return _gambarCache.get(url);
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => { if (ctl) ctl.abort(); }, 9000);
    try {
      const r = await fetch(url, { cache: 'reload', mode: 'cors', credentials: 'omit', signal: ctl ? ctl.signal : undefined });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const hasil = await jpegDariBlob_(await r.blob());
      if (_gambarCache.size > 80) _gambarCache.delete(_gambarCache.keys().next().value);
      _gambarCache.set(url, hasil); return hasil;
    } finally { clearTimeout(t); }
  }
  async function sematkanGambar_(area) {
    const daftar = Array.from(area.querySelectorAll('img')).filter((im) => {
      const sr = im.getAttribute('src') || '';
      if (!/^https?:/i.test(sr)) return false; // data:, blob:, dan berkas lokal tidak perlu diubah
      try { return new URL(sr, location.href).origin !== location.origin; } catch (e) { return false; }
    });
    if (!daftar.length) return;
    let i = 0; const diganti = [];
    const kerja = async () => {
      while (i < daftar.length) {
        const im = daftar[i++];
        const kandidat = [im.getAttribute('src')], id = im.getAttribute('data-drive-id');
        if (id && typeof kandidatUrlDrive_ === 'function') { try { kandidatUrlDrive_(id).forEach((u) => { if (kandidat.indexOf(u) === -1) kandidat.push(u); }); } catch (e) { /* abaikan */ } }
        // v43z365: minta versi Drive yang lebih besar (w1600) lebih dulu supaya teks di dalam gambar terbaca; bila gagal, pakai alamat semula
        const naik = (u) => String(u).replace(/=w1000(?![0-9])/, '=w1600').replace(/sz=w1000(?![0-9])/, 'sz=w1600');
        const urut = []; kandidat.forEach((u) => { const b = naik(u); if (b !== u && urut.indexOf(b) === -1) urut.push(b); });
        kandidat.forEach((u) => { if (urut.indexOf(u) === -1) urut.push(u); });
        let hasil = '';
        for (const u of urut.slice(0, 3)) { try { hasil = await ambilGambar_(u); } catch (e) { hasil = ''; } if (hasil) break; }
        if (hasil) { im.removeAttribute('data-drive-id'); im.removeAttribute('data-drive-tahap'); im.src = hasil; diganti.push(im); }
      }
    };
    await Promise.all([kerja(), kerja(), kerja(), kerja()]);
    // tunggu gambar baru terpasang sebelum tata letak diukur
    await Promise.race([Promise.all(diganti.map((im) => (im.decode ? im.decode().catch(() => null) : null))), new Promise((r) => setTimeout(r, 6000))]);
  }

  // v43z242: saat menggambar kanvas, pemisah halaman bawaan html2pdf HARUS dimatikan. Bila aktif, html2pdf menyisipkan ruang
  // kosong ke dokumen sebelum digambar, sehingga posisi kartu yang sudah diukur meleset: soal terbelah dan halaman banyak kosong.
  const tanpaPemisah_ = (opt) => Object.assign({}, opt, { pagebreak: { mode: [], before: [], after: [], avoid: [] }, html2canvas: Object.assign({}, opt.html2canvas, { scrollX: 0, scrollY: 0 }) }); // v43z513: posisi gulir layar tidak boleh menggeser kanvas

  // area: elemen #cetak-area yang sudah terpasang di DOM (di luar layar), rumus & gambar sudah siap.
  // v43z258: posisi kartu di gambar bisa bergeser dari ukuran layar. Batas asli kartu dibaca dari garis tepi kirinya pada kanvas.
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

  // opt: pengaturan html2pdf (margin, image, html2canvas, jsPDF). Mengembalikan Blob PDF.
  async function buat(area, opt) {
    if (!window.html2pdf) throw new Error('html2pdf belum dimuat.');
    try { await sematkanGambar_(area); } catch (e) { console.warn('Gambar luar dibiarkan seperti semula:', e); }
    const { kel, lebarCss } = kumpulBlok_(area);
    if (!kel.length) throw new Error('Dokumen kosong.');
    const kecil = document.createElement('canvas'); kecil.width = 8; kecil.height = 8;
    const kg = kecil.getContext('2d'); kg.fillStyle = '#fff'; kg.fillRect(0, 0, 8, 8);
    const pdf = await window.html2pdf().set(opt).from(kecil, 'canvas').toPdf().get('pdf'); // hanya untuk mendapat objek jsPDF dengan pengaturan yang sama
    if (!pdf || typeof pdf.addImage !== 'function') throw new Error('Objek PDF tidak tersedia.');
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    const batasCss = lebarCss * tinggiMm / lebarMm * 3; // tinggi satu bagian: maks. ~3 halaman
    const bagian = []; let cur = [];
    kel.forEach((g) => { if (cur.length && g.b - cur[0].a > batasCss) { bagian.push(cur); cur = []; } cur.push(g); });
    if (cur.length) bagian.push(cur);

    const tata = window.PdfSusun.penata(pdf, opt, cariPotong_);

    let sebelumnya = null;
    for (let n = 0; n < bagian.length; n++) {
      const grup = bagian[n];
      const penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      const wr = document.createElement('div'); wr.id = 'cetak-area';
      wr.style.setProperty('padding-bottom', '60mm', 'important'); // cadangan ruang agar dasar kartu terakhir tidak terpangkas
      const salinan = grup.map((g) => g.els.map((el) => { const c = el.cloneNode(true); wr.appendChild(c); return c; }));
      penampung.appendChild(wr); document.body.appendChild(penampung);
      let c, lebarSalinan = lebarCss; const ukur = [];
      try {
        await window.PdfSusun.siapkan(wr);
        // posisi tiap blok diukur pada salinannya sendiri (bukan dari dokumen asli) supaya tepat sama dengan yang digambar
        const rw = wr.getBoundingClientRect(); if (rw.width) lebarSalinan = rw.width;
        grup.forEach((g, i) => {
          const f = salinan[i][0].getBoundingClientRect(), l = salinan[i][salinan[i].length - 1].getBoundingClientRect();
          const idxKartu = g.kartu ? g.els.indexOf(g.kartu) : -1; // kartu bisa diikuti keterangan cetak, jadi bukan selalu elemen terakhir
          const kartuSalinan = idxKartu >= 0 ? salinan[i][idxKartu] : null;
          const cs = kartuSalinan ? getComputedStyle(kartuSalinan) : null;
          const rk = kartuSalinan && kartuSalinan.getBoundingClientRect();
          ukur.push({
            kartu: rk ? { a: rk.top - rw.top, b: rk.bottom - rw.top, x: rk.left - rw.left } : null,
            a: f.top - rw.top, b: l.bottom - rw.top,
            titik: kartuSalinan ? window.PdfSusun.titik(kartuSalinan, f.top) : [],
            gambar: window.PdfSusun.gambar(salinan[i], f.top),
            warna: (cs && cs.borderTopColor) || '#b9bec6', warnaKiri: (cs && cs.borderLeftColor) || '#8a8f98'
          });
        });
        c = await window.html2pdf().set(tanpaPemisah_(opt)).from(wr).toCanvas().get('canvas');
      } finally { penampung.remove(); }
      if (!c || !c.width || !c.height) throw new Error('Kanvas bagian dokumen kosong.');
      const k = c.width / lebarSalinan;
      let geser = 0;
      grup.forEach((g, i) => {
        const u = ukur[i], kt = u.kartu;
        let atas = u.a * k + geser, bawah = u.b * k + geser, rasio = 1;
        if (kt) {
          // rentang yang tingginya mirip dan posisinya paling dekat dengan perkiraan; bila tidak ada, pakai perkiraan
          const tinggi = (kt.b - kt.a) * k, kira = kt.a * k + geser;
          const r = rentangKartu_(c, kt.x, k)
            .filter((q) => Math.abs(q.b - q.a - tinggi) <= Math.max(12 * k, tinggi * 0.15) && Math.abs(q.a - kira) <= 150 * k)
            .sort((p, q) => Math.abs(p.a - kira) - Math.abs(q.a - kira))[0];
          if (r) {
            atas = r.a - (kt.a - u.a) * k; bawah = r.b + (u.b - kt.b) * k;
            rasio = (r.b - r.a) / tinggi; geser = r.b - kt.b * k;
          }
        }
        const sa = Math.max(0, Math.round(atas)), sb = Math.min(c.height, Math.round(bawah));
        const gap = sebelumnya ? Math.max(0, Math.round((g.a - sebelumnya.b) * k)) : 0;
        tata.tempatkan(c, sa, sb, gap, { kartu: g.kartu, titik: u.titik.map((t) => t * k * rasio), gambar: u.gambar.map((r) => ({ a: r.a * k * rasio, b: r.b * k * rasio })), warna: u.warna, warnaKiri: u.warnaKiri });
        sebelumnya = g;
      });
    }
    tata.selesai();
    // nomor halaman di tengah bawah (area margin bawah 16 mm), sama seperti hasil cetak lewat dialog; gagal -> PDF tetap jadi tanpa nomor
    try {
      const n = pdf.internal.getNumberOfPages(), PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight();
      for (let i = 1; i <= n; i++) {
        pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(85, 85, 85);
        pdf.text('Halaman ' + i + ' dari ' + n, PW / 2, PH - 8, { align: 'center' });
      }
    } catch (e) { console.warn('Nomor halaman dilewati:', e); }
    return pdf.output('blob');
  }

  return { buat, cariPotong: cariPotong_, sematkanGambar: sematkanGambar_ };
})();
// v43z245: const tingkat-atas TIDAK menjadi window.PdfGuruRapi; hasil-tes.js memeriksa window.PdfGuruRapi sehingga jalur rapi tak pernah berjalan.
window.PdfGuruRapi = PdfGuruRapi;
