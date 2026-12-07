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

  // Batas baris teks di dalam satu elemen (koordinat relatif terhadap top0). Rect yang saling menimpa vertikal digabung menjadi satu baris.
  function barisTeks_(el, top0) {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const rs = Array.from(rg.getClientRects()).filter((r) => r.height > 1 && r.width > 0).sort((p, q) => p.top - q.top);
    const baris = [];
    rs.forEach((r) => {
      const l = baris[baris.length - 1];
      if (l && r.top < l.b - 1) { l.b = Math.max(l.b, r.bottom); l.a = Math.min(l.a, r.top); } else baris.push({ a: r.top, b: r.bottom });
    });
    return baris.map((l) => ({ a: l.a - top0, b: l.b - top0 }));
  }

  // Bagian-bagian dalam satu kartu soal yang boleh menjadi tempat pembelahan (koordinat relatif terhadap atas elemen acuan).
  function unitKartu_(kartu, top0, maksUtuh) {
    const hasil = [];
    const tambah = (el) => { const r = el.getBoundingClientRect(); if (r.height > 0) hasil.push({ a: r.top - top0, b: r.bottom - top0 }); };
    // bagian yang sangat besar (paragraf/tabel panjang) dipecah per baris teks; bila barisnya tidak terbaca, tetap satu bagian
    const tambahBesar = (el) => {
      if (el.getBoundingClientRect().height > maksUtuh * 0.5) {
        let baris = []; try { baris = barisTeks_(el, top0); } catch (e) { baris = []; }
        if (baris.length > 1) { baris.forEach((b) => hasil.push(b)); return; }
      }
      tambah(el);
    };
    const pecah = (el) => {
      const ch = Array.from(el.children).filter((c) => c.getBoundingClientRect().height > 0);
      if (!ch.length) { tambahBesar(el); return; }
      ch.forEach((c) => { if (/^(UL|OL)$/.test(c.tagName) && c.children.length) Array.from(c.children).forEach(tambahBesar); else tambahBesar(c); });
    };
    kartu.querySelectorAll('.dj-head, .opsi-item, .dj-jodoh-row, .dj-uraian, .dj-catatan, .dj-card > img').forEach(tambah);
    kartu.querySelectorAll('.pertanyaan, .dj-pembahasan').forEach((el) => {
      if (el.classList.contains('dj-pembahasan') && el.getBoundingClientRect().height <= maksUtuh) tambah(el); // kotak pembahasan tetap utuh bila muat
      else pecah(el);
    });
    return hasil;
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
      const f = Math.min(1, 1400 / sisi), c = document.createElement('canvas');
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
        let hasil = '';
        for (const u of kandidat.slice(0, 2)) { try { hasil = await ambilGambar_(u); } catch (e) { hasil = ''; } if (hasil) break; }
        if (hasil) { im.removeAttribute('data-drive-id'); im.removeAttribute('data-drive-tahap'); im.src = hasil; diganti.push(im); }
      }
    };
    await Promise.all([kerja(), kerja(), kerja(), kerja()]);
    // tunggu gambar baru terpasang sebelum tata letak diukur
    await Promise.race([Promise.all(diganti.map((im) => (im.decode ? im.decode().catch(() => null) : null))), new Promise((r) => setTimeout(r, 6000))]);
  }

  // area: elemen #cetak-area yang sudah terpasang di DOM (di luar layar), rumus & gambar sudah siap.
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
      const grup = bagian[n];
      const penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      const wr = document.createElement('div'); wr.id = 'cetak-area';
      const salinan = grup.map((g) => g.els.map((el) => { const c = el.cloneNode(true); wr.appendChild(c); return c; }));
      penampung.appendChild(wr); document.body.appendChild(penampung);
      let c, lebarSalinan = lebarCss; const ukur = [];
      try {
        // posisi tiap blok diukur pada salinannya sendiri (bukan dari dokumen asli) supaya tepat sama dengan yang digambar
        const rw = wr.getBoundingClientRect(); if (rw.width) lebarSalinan = rw.width;
        grup.forEach((g, i) => {
          const f = salinan[i][0].getBoundingClientRect(), l = salinan[i][salinan[i].length - 1].getBoundingClientRect();
          const idxKartu = g.kartu ? g.els.indexOf(g.kartu) : -1; // kartu bisa diikuti keterangan cetak, jadi bukan selalu elemen terakhir
          const kartuSalinan = idxKartu >= 0 ? salinan[i][idxKartu] : null;
          const cs = kartuSalinan ? getComputedStyle(kartuSalinan) : null;
          ukur.push({
            a: f.top - rw.top, b: l.bottom - rw.top,
            units: kartuSalinan ? unitKartu_(kartuSalinan, f.top, rw.width * ((tinggiMm / lebarMm)) * 0.7) : [],
            warna: (cs && cs.borderTopColor) || '#b9bec6', warnaKiri: (cs && cs.borderLeftColor) || '#8a8f98'
          });
        });
        c = await window.html2pdf().set(opt).from(wr).toCanvas().get('canvas');
      } finally { penampung.remove(); }
      if (!c || !c.width || !c.height) throw new Error('Kanvas bagian dokumen kosong.');
      if (!W) { W = c.width; tinggiHal = Math.floor(W * tinggiMm / lebarMm); pxMm = W / lebarMm; tebal = Math.max(2, Math.round(0.35 * pxMm)); padPx = Math.round(2.4 * pxMm); jendela = Math.floor(tinggiHal * 0.25); }
      if (c.width !== W) throw new Error('Lebar bagian dokumen tidak seragam.');
      const k = c.width / lebarSalinan;
      grup.forEach((g, i) => {
        const u = ukur[i];
        const sa = Math.max(0, Math.round(u.a * k)), sb = Math.min(c.height, Math.round(u.b * k));
        const gap = sebelumnya ? Math.max(0, Math.round((g.a - sebelumnya.b) * k)) : 0;
        tempatkan(c, sa, sb, gap, { kartu: g.kartu, units: u.units, warna: u.warna, warnaKiri: u.warnaKiri }, k);
        sebelumnya = g;
      });
    }
    tutupHal();
    if (!nHal) throw new Error('Tidak ada halaman yang dibuat.');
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

  return { buat };
})();
