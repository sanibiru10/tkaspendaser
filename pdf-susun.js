/* v43z243 - Penyusun halaman PDF (dipakai PDF siswa & ZIP PDF guru).
   Halaman diisi penuh; kartu soal boleh bersambung, tetapi hanya dipotong di antara baris teks, pilihan jawaban,
   atau gambar (tidak pernah di tengahnya). */
window.PdfSusun = (() => {
  'use strict';
  const BOROS = 0.1; // kartu dipindah utuh hanya bila ruang yang ditinggalkan <= 10% halaman

  // Titik potong aman di dalam kartu, dalam px CSS relatif terhadap top0.
  function titik(kartu, top0) {
    const atom = [], larang = [];
    const kotak = (el) => { const r = el.getBoundingClientRect(); return { a: r.top - top0, b: r.bottom - top0, h: r.height }; };
    const utuh = '.dj-head, .opsi-item, .dj-jodoh-row, .dj-catatan, tr, img, svg, .katex-display';
    kartu.querySelectorAll(utuh).forEach((el) => { const r = kotak(el); if (r.h > 1) atom.push(r); });
    // teks di luar elemen utuh: dibaca per baris
    kartu.querySelectorAll('.pertanyaan, .dj-pembahasan, .dj-uraian').forEach((blok) => {
      const rects = [], jalan = document.createTreeWalker(blok, NodeFilter.SHOW_TEXT);
      let t;
      while ((t = jalan.nextNode())) {
        if (!t.textContent.trim() || t.parentElement.closest('.katex, .opsi-item, tr, svg')) continue;
        const rg = document.createRange(); rg.selectNodeContents(t);
        Array.from(rg.getClientRects()).forEach((r) => rects.push(r));
      }
      blok.querySelectorAll('.katex').forEach((el) => rects.push(el.getBoundingClientRect()));
      const baris = [];
      rects.filter((r) => r.height > 1).sort((p, q) => p.top - q.top).forEach((r) => {
        const l = baris[baris.length - 1], a = r.top - top0, b = r.bottom - top0;
        if (l && a < l.b - 2) l.b = Math.max(l.b, b); else baris.push({ a, b });
      });
      baris.forEach((l) => atom.push(l));
      if (baris.length > 3) { larang.push((baris[0].b + baris[1].a) / 2); larang.push((baris[baris.length - 2].b + baris[baris.length - 1].a) / 2); } // tanpa baris yatim
    });
    // judul tidak boleh tertinggal sendirian di dasar halaman
    const judul = Array.from(kartu.querySelectorAll('.dj-head, .dj-label')).map(kotak);
    atom.sort((p, q) => p.a - q.a);
    // pertanyaan, gambarnya, dan pilihan pertama selalu bersama (tidak berlaku bila sangat panjang)
    const o1 = kartu.querySelector('.opsi-item, .dj-jodoh-row'), awalMin = o1 && kotak(o1).b < 520 ? kotak(o1).b : 0;
    const hasil = []; let dasar = 0;
    atom.forEach((u) => {
      if (dasar && u.a >= dasar - 1) {
        const c = (dasar + u.a) / 2;
        if (c >= awalMin && !larang.some((x) => Math.abs(x - c) < 2) && !judul.some((j) => c >= j.b - 2 && c <= j.b + 12)) hasil.push(c);
      }
      dasar = Math.max(dasar, u.b);
    });
    return hasil;
  }

  // Gambar harus sudah terbaca SEBELUM posisinya diukur; gambar sangat tinggi diperkecil agar muat satu halaman.
  async function siapkan(akar) {
    const daftar = Array.from(akar.querySelectorAll('img'));
    daftar.forEach((im) => { im.loading = 'eager'; });
    await Promise.race([Promise.all(daftar.map((im) => (im.decode ? im.decode().catch(() => null) : null))), new Promise((r) => setTimeout(r, 8000))]);
    daftar.forEach((im) => {
      if (im.getBoundingClientRect().height > 680) { im.style.setProperty('max-height', '180mm', 'important'); im.style.setProperty('width', 'auto', 'important'); im.style.setProperty('height', 'auto', 'important'); }
    });
  }
  // Rentang tegak gambar/diagram di dalam elemen (px CSS relatif terhadap top0).
  function gambar(els, top0) {
    const hasil = [];
    els.forEach((el) => {
      const d = Array.from(el.querySelectorAll('img, svg, canvas'));
      if (el.matches('img')) d.push(el);
      d.forEach((x) => { const r = x.getBoundingClientRect(); if (r.height > 1) hasil.push({ a: r.top - top0, b: r.bottom - top0 }); });
    });
    return hasil;
  }
  // Bila garis potong jatuh di dalam gambar, naikkan ke atas gambar tersebut.
  function hindari(cut, daftar) {
    let c = cut, ubah = true;
    while (ubah) {
      ubah = false;
      daftar.forEach((r) => { if (c > r.a - 2 && c < r.b + 2) { c = Math.floor(r.a) - 3; ubah = true; } });
    }
    return c;
  }

  // Menempatkan blok-blok gambar ke halaman PDF.
  function penata(pdf, opt, cariCelah) {
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    let W = 0, TH = 0, mm = 0, pg = null, x = null, y = 0, n = 0;
    const baru = () => { pg = document.createElement('canvas'); pg.width = W; pg.height = TH; x = pg.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, TH); y = 0; };
    const tutup = () => {
      if (pg && y > 0) {
        const t = document.createElement('canvas'); t.width = W; t.height = y; t.getContext('2d').drawImage(pg, 0, 0, W, y, 0, 0, W, y);
        if (n++ > 0) pdf.addPage();
        pdf.addImage(t.toDataURL('image/jpeg', (opt.image && opt.image.quality) || 0.88), 'JPEG', ml, mt, lebarMm, y * lebarMm / W, undefined, 'FAST');
      }
      pg = null; y = 0;
    };
    // g: { kartu, titik (px kanvas, relatif atas blok), warna, warnaKiri }
    function tempatkan(src, sa, sb, gap, g) {
      if (!W) { W = src.width; TH = Math.floor(W * tinggiMm / lebarMm); mm = W / lebarMm; }
      if (src.width !== W) throw new Error('Lebar bagian dokumen tidak seragam.');
      if (sb <= sa) return;
      if (!pg) baru();
      const pad = g.kartu ? Math.round(2.4 * mm) : 0, tebal = Math.max(2, Math.round(0.35 * mm));
      const bingkai = (py, atas) => {
        if (!pad) return;
        x.fillStyle = g.warnaKiri; x.fillRect(0, py, Math.round(1.2 * mm), pad);
        x.fillStyle = g.warna; x.fillRect(W - tebal, py, tebal, pad); x.fillRect(0, atas ? py : py + pad - tebal, W, tebal);
      };
      let mulai = sa, lanjut = false, jaga = 0;
      while (mulai < sb && jaga++ < 300) {
        const py = y + (y && !lanjut ? gap : 0), tp = lanjut ? pad : 0, ruang = TH - py - tp, sisa = sb - mulai;
        if (sisa <= ruang) {
          if (lanjut) bingkai(py, true);
          x.drawImage(src, 0, mulai, W, sisa, 0, py + tp, W, sisa); y = py + tp + sisa; return;
        }
        // pindah utuh bila ruang yang terbuang kecil
        if (y && !lanjut && sisa <= TH && ruang <= TH * BOROS) { tutup(); baru(); continue; }
        const foto = (g.gambar || []).map((r) => ({ a: sa + r.a, b: sa + r.b }));
        let cut = 0;
        g.titik.forEach((c) => { const p = Math.round(sa + c); if (p > mulai + 8 * mm && p - mulai <= ruang - pad && p < sb - 6 * mm && p > cut && hindari(p, foto) === p) cut = p; });
        if (!cut) {
          if (y) { tutup(); baru(); continue; }
          // satu bagian lebih tinggi dari halaman: cari celah kosong
          const batas = mulai + ruang - pad;
          cut = cariCelah(src.getContext('2d'), W, batas, Math.floor(TH * 0.25), 4);
          if (cut <= mulai + 10 || cut > batas) cut = batas;
          cut = hindari(cut, foto);
          if (cut <= mulai + 10) cut = batas;
        }
        if (lanjut) bingkai(py, true);
        x.drawImage(src, 0, mulai, W, cut - mulai, 0, py + tp, W, cut - mulai);
        bingkai(py + tp + cut - mulai, false);
        y = py + tp + cut - mulai + pad; tutup(); baru();
        mulai = cut; lanjut = true;
      }
    }
    return { tempatkan, selesai: () => { tutup(); if (!n) throw new Error('Tidak ada halaman yang dibuat.'); } };
  }
  return { titik, siapkan, gambar, hindari, penata };
})();
