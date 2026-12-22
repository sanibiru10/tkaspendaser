/* v43z243 - Penyusun halaman PDF (dipakai PDF siswa & ZIP PDF guru).
   Halaman diisi penuh; kartu soal boleh bersambung, tetapi hanya dipotong di antara baris teks, pilihan jawaban,
   atau gambar (tidak pernah di tengahnya).
   v43z254: setiap titik potong DIPERIKSA pada piksel hasil gambar (bukan hanya pada ukuran di layar): garis potong hanya boleh jatuh
   di deretan baris yang benar-benar putih (celah antar pilihan/paragraf), tidak pernah di dalam teks, kotak pilihan, kotak pembahasan,
   atau gambar. Bila ukuran di layar sedikit meleset dari hasil gambar, titik potong digeser ke celah putih terdekat. Tepi atas/bawah tiap
   blok juga dirapikan agar garis bingkai kartu tidak terpotong. */
window.PdfSusun = (() => {
  'use strict';
  const AWAL_MM = 34; // v43z366: potongan pertama kartu (nomor soal + judul + beberapa baris) minimal setinggi ini; bila sisa halaman kurang, kartu pindah utuh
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


  // ---------- v43z254: pemeriksaan piksel ----------
  // Peta baris yang benar-benar putih di bagian dalam kanvas (tanpa tepi kiri/kanan tempat garis bingkai kartu berada).
  const _putih = { 252: new WeakMap(), 235: new WeakMap() };
  // ambang 252 = putih murni (celah antar pilihan/paragraf); 235 = putih atau latar kuning kotak pembahasan (#fbf4df) tanpa tinta (celah antar baris di dalam kotak pembahasan; kotak pilihan hijau/merah tidak termasuk)
  function petaPutih(src, ambang) {
    ambang = ambang || 252;
    let p = _putih[ambang].get(src); if (p) return p;
    const W = src.width, H = src.height, ctx = src.getContext('2d');
    const x1 = Math.floor(W * 0.06), lebar = Math.max(1, Math.ceil(W * 0.955) - x1);
    p = new Uint8Array(H);
    for (let y0 = 0; y0 < H; y0 += 256) {
      const h = Math.min(256, H - y0), d = ctx.getImageData(x1, y0, lebar, h).data;
      for (let r = 0; r < h; r++) {
        let ok = 1; const dasar = r * lebar * 4;
        for (let x = 0; x < lebar; x += 2) { const i = dasar + x * 4; const r = d[i], g = d[i + 1], b = d[i + 2];
          if (ambang >= 252 ? (r < 252 || g < 252 || b < 252) : !((r >= 252 && g >= 252 && b >= 252) || (Math.abs(r - 251) <= 6 && Math.abs(g - 244) <= 6 && Math.abs(b - 223) <= 9))) { ok = 0; break; } }
        p[y0 + r] = ok;
      }
    }
    _putih[ambang].set(src, p); return p;
  }
  // Deretan baris putih (celah) di rentang [lo, hi]; bagian yang menyentuh gambar (dengan sedikit jarak aman) dibuang.
  function celahPutih(p, lo, hi, minRun, foto, aman) {
    lo = Math.max(0, Math.floor(lo)); hi = Math.min(p.length, Math.floor(hi));
    const hasil = []; let m = -1;
    for (let r = lo; r <= hi; r++) {
      const w = r < hi && p[r] === 1;
      if (w && m < 0) m = r;
      if (!w && m >= 0) { if (r - m >= minRun) hasil.push({ a: m, b: r }); m = -1; }
    }
    if (!foto || !foto.length) return hasil;
    let pecah = hasil;
    foto.forEach((f) => {
      const fa = f.a - aman, fb = f.b + aman, baru = [];
      pecah.forEach((c) => {
        if (c.b <= fa || c.a >= fb) { baru.push(c); return; }
        if (fa - c.a >= minRun) baru.push({ a: c.a, b: fa });
        if (c.b - fb >= minRun) baru.push({ a: fb, b: c.b });
      });
      pecah = baru;
    });
    return pecah;
  }

  // v43z254: bila potongan jatuh di dalam kotak pembahasan (latar pucat), ukur lebar kotak & warna garisnya dari baris itu
  function ukurKotak(src, baris) {
    try {
      const W = src.width, d = src.getContext('2d').getImageData(0, baris, W, 1).data;
      const ink = (x) => { const i = x * 4; return d[i] < 252 || d[i + 1] < 252 || d[i + 2] < 252; };
      let x1 = -1, x2 = -1;
      for (let x = Math.round(W * 0.02); x < Math.round(W * 0.985); x++) if (ink(x)) { if (x1 < 0) x1 = x; x2 = x; }
      if (x1 < 0 || x2 - x1 < W * 0.5) return null;
      const lum = (x) => { const i = x * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
      const px = lum(x2) < 225 ? x2 : (lum(x1) < 225 ? x1 : -1), i = px * 4;
      return { x1, x2: x2 + 1, warna: px < 0 ? '#e3c36a' : 'rgb(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ')' };
    } catch (e) { return null; }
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
      const sa0 = sa; // titik potong & gambar diukur dari tepi atas semula
      // v43z254: tepi atas/bawah blok dirapikan ke baris putih terdekat agar garis bingkai kartu tidak terpotong bila ukuran layar meleset sedikit
      try {
        const pt = petaPutih(src), lim = Math.round(3 * mm);
        let k1 = 0; while (sa > 0 && k1 < lim && pt[sa] === 0 && pt[sa - 1] === 0) { sa--; k1++; }
        let k2 = 0; while (sb < src.height && k2 < lim && pt[sb - 1] === 0 && pt[sb] === 0) { sb++; k2++; }
      } catch (e) { /* bila kanvas tidak terbaca, pakai ukuran semula */ }
      if (!pg) baru();
      const pad = g.kartu ? Math.round(2.4 * mm) : 0, tebal = Math.max(2, Math.round(0.35 * mm));
      const bingkai = (py, atas) => {
        if (!pad) return;
        x.fillStyle = g.warnaKiri; x.fillRect(0, py, Math.round(1.2 * mm), pad);
        x.fillStyle = g.warna; x.fillRect(W - tebal, py, tebal, pad); x.fillRect(0, atas ? py : py + pad - tebal, W, tebal);
      };
      let mulai = sa, lanjut = false, jaga = 0, kotakLanjut = null;
      while (mulai < sb && jaga++ < 300) {
        const py = y + (y && !lanjut ? gap : 0), tp = lanjut ? pad : 0, ruang = TH - py - tp, sisa = sb - mulai;
        if (sisa <= ruang) {
          if (lanjut) bingkai(py, true);
          x.drawImage(src, 0, mulai, W, sisa, 0, py + tp, W, sisa);
          if (kotakLanjut) { x.fillStyle = kotakLanjut.warna; x.fillRect(kotakLanjut.x1, py + tp, kotakLanjut.x2 - kotakLanjut.x1, Math.max(2, Math.round(0.3 * mm))); }
          y = py + tp + sisa; return;
        }
        // pindah utuh bila ruang yang terbuang kecil
        if (y && !lanjut && sisa <= TH && ruang <= TH * BOROS) { tutup(); baru(); continue; }
        const foto = (g.gambar || []).map((r) => ({ a: sa0 + r.a, b: sa0 + r.b }));
        // v43z254: titik potong dari ukuran layar hanya dipakai bila (setelah digeser ke celah) benar-benar jatuh di baris putih
        const lo = mulai + Math.round((lanjut ? 8 : AWAL_MM) * mm), hi = Math.min(sb - Math.round(6 * mm), mulai + ruang - pad), geser = Math.round(6 * mm), jarak = Math.round(0.8 * mm);
        let cut = 0, pt = null, pb = null;
        try { pt = petaPutih(src, 252); pb = petaPutih(src, 235); } catch (e) { pt = null; }
        if (pt) {
          // tingkat 1: celah putih murni. Tingkat 2: celah bebas tinta di latar pucat, hanya di dekat titik potong dari ukuran layar
          // (titik itu tidak pernah berada di dalam kotak pilihan, sehingga pilihan jawaban tidak ikut terbelah).
          const celah = celahPutih(pt, lo - geser, hi + geser, 3, foto, jarak);
          const celah2 = celahPutih(pb, lo - geser, hi + geser, 3, foto, jarak);
          const calon = g.titik.map((c) => Math.round(sa0 + c)).filter((c) => c > lo - geser && c <= hi + geser).sort((a, b) => b - a);
          const dekat = (daftar, c, batas) => { let t0 = 0, jauh = batas + 1; daftar.forEach((r) => { const t = (r.a + r.b) >> 1, d = Math.abs(t - c); if (d < jauh && t >= lo && t <= hi) { jauh = d; t0 = t; } }); return t0; };
          for (let i2 = 0; i2 < calon.length && !cut; i2++) cut = dekat(celah, calon[i2], geser) || dekat(celah2, calon[i2], Math.round(3 * mm));
        } else {
          g.titik.forEach((c) => { const p = Math.round(sa0 + c); if (p > lo && p <= hi && p > cut && hindari(p, foto) === p) cut = p; });
        }
        if (!cut) {
          if (y) { tutup(); baru(); continue; }
          // satu bagian lebih tinggi dari halaman: cari celah PUTIH terendah di halaman ini; bila tidak ada, celah tanpa tinta (cara lama)
          const batas = mulai + ruang - pad;
          if (pt) {
            const semua = celahPutih(pt, mulai + Math.round(10 * mm), batas, 3, foto, jarak);
            if (semua.length) { const c = semua[semua.length - 1]; cut = (c.a + c.b) >> 1; }
          }
          if (!cut) {
            cut = cariCelah(src.getContext('2d'), W, batas, Math.floor(TH * 0.25), 4);
            if (cut <= mulai + 10 || cut > batas) cut = batas;
            cut = hindari(cut, foto);
            if (cut <= mulai + 10) cut = batas;
          }
        }
        if (lanjut) bingkai(py, true);
        x.drawImage(src, 0, mulai, W, cut - mulai, 0, py + tp, W, cut - mulai);
        // kotak pembahasan yang terbelah diberi garis penutup di bawah dan garis pembuka di halaman berikutnya
        const tk = Math.max(2, Math.round(0.3 * mm));
        let kotak = null;
        try { if (pt && pt[cut] === 0) kotak = ukurKotak(src, cut); } catch (e) { kotak = null; }
        if (kotakLanjut) { x.fillStyle = kotakLanjut.warna; x.fillRect(kotakLanjut.x1, py + tp, kotakLanjut.x2 - kotakLanjut.x1, tk); }
        if (kotak) { x.fillStyle = kotak.warna; x.fillRect(kotak.x1, py + tp + cut - mulai - tk, kotak.x2 - kotak.x1, tk); }
        kotakLanjut = kotak;
        bingkai(py + tp + cut - mulai, false);
        y = py + tp + cut - mulai + pad; tutup(); baru();
        mulai = cut; lanjut = true;
      }
    }
    return { tempatkan, selesai: () => { tutup(); if (!n) throw new Error('Tidak ada halaman yang dibuat.'); } };
  }
  // baris terbawah yang berisi (bukan putih)
  function dasarIsi_(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = d.length - 4; i >= 0; i -= 4) if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) return Math.floor(i / 4 / c.width) + 1;
    return 0;
  }
  // v43z262: daerah yang tidak boleh dibelah, diukur pada salinan yang benar-benar digambar (px CSS dari tepi atas kanvas)
  function larangan_(d) {
    const akar = d.querySelector('.html2pdf__container');
    if (!akar) return null;
    const r0 = akar.getBoundingClientRect(), daftar = [];
    const tambah = (r, ekstra) => { if (r.height > 0) daftar.push({ a: r.top - r0.top - 1, b: r.bottom - r0.top + 1 + (ekstra || 0) }); };
    const jalan = d.createTreeWalker(akar, 4), rg = d.createRange(); // 4 = simpul teks: tiap baris tulisan
    for (let t = jalan.nextNode(); t; t = jalan.nextNode()) { if (!t.nodeValue.trim()) continue; rg.selectNodeContents(t); Array.from(rg.getClientRects()).forEach((r) => tambah(r)); }
    akar.querySelectorAll('img, svg, tr, .katex, .opsi-item, .dj-jodoh-row').forEach((el) => tambah(el.getBoundingClientRect()));
    akar.querySelectorAll('.dj-label').forEach((el) => tambah(el.getBoundingClientRect(), 28)); // label ikut baris pertamanya
    // v43z366: nomor soal selalu bersama minimal 3 baris pertama pertanyaan; bacaan panjang boleh bersambung agar halaman terisi
    const q = akar.querySelector('.pertanyaan');
    if (q) {
      const baris = [], jq = d.createTreeWalker(q, 4);
      for (let t = jq.nextNode(); t; t = jq.nextNode()) { if (!t.nodeValue.trim()) continue; rg.selectNodeContents(t); Array.from(rg.getClientRects()).forEach((r) => { if (r.height > 1) baris.push(r); }); }
      baris.sort((x, z) => x.top - z.top);
      let n = 0, bawah = 0, akhir = 0;
      for (const r of baris) { if (r.top >= bawah - 2) { if (++n > 3) break; akhir = r.bottom; } bawah = Math.max(bawah, r.bottom); }
      daftar.push({ a: 0, b: (baris.length && n > 3 ? akhir : q.getBoundingClientRect().bottom) - r0.top + 1 });
    }
    return { daftar, lebar: r0.width };
  }
  // ---------- v43z367: gambar soal ditempel ulang dari berkas aslinya agar teks di dalamnya tajam ----------
  function foto_(d) {
    const akar = d.querySelector('.html2pdf__container');
    if (!akar) return [];
    const r0 = akar.getBoundingClientRect(), gaya = d.defaultView.getComputedStyle;
    return Array.from(akar.querySelectorAll('img')).map((im, i) => {
      const r = im.getBoundingClientRect(), s = gaya(im), n = (v) => parseFloat(v) || 0;
      const x = r.left - r0.left + n(s.borderLeftWidth) + n(s.paddingLeft), y = r.top - r0.top + n(s.borderTopWidth) + n(s.paddingTop);
      const w = r.width - n(s.borderLeftWidth) - n(s.borderRightWidth) - n(s.paddingLeft) - n(s.paddingRight);
      const h = r.height - n(s.borderTopWidth) - n(s.borderBottomWidth) - n(s.paddingTop) - n(s.paddingBottom);
      const nw = im.naturalWidth, nh = im.naturalHeight, sk = nw && nh ? Math.min(w / nw, h / nh) : 0;
      return { i, src: im.getAttribute('src') || '', x: x + (w - nw * sk) / 2, y: y + (h - nh * sk) / 2, w: nw * sk, h: nh * sk, nw };
    });
  }
  const muat_ = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  // Hanya ditempel bila posisi di kanvas benar-benar cocok dengan gambar aslinya (mencegah gambar bayangan bila ukuran meleset).
  function cocok_(c, im, x, y, w, h) {
    const kecil = (src, sx, sy, sw, sh) => { const t = document.createElement('canvas'); t.width = t.height = 24; const g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 24, 24); g.drawImage(src, sx, sy, sw, sh, 0, 0, 24, 24); return g.getImageData(0, 0, 24, 24).data; };
    try {
      const p = kecil(c, x, y, w, h), q = kecil(im, 0, 0, im.naturalWidth, im.naturalHeight);
      let beda = 0; for (let i = 0; i < p.length; i += 4) beda += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]);
      return beda / (24 * 24 * 3) < 22;
    } catch (e) { return false; }
  }
  // titik potong terendah di antara min dan maks yang tidak mengenai daerah terlarang; 0 bila tidak ada
  function titikAman_(daftar, min, maks) {
    let y = Math.floor(maks), ulang = true;
    while (ulang && y > min) { ulang = false; for (const z of daftar) if (y > z.a && y < z.b) { y = Math.floor(z.a); ulang = true; } }
    return y > min ? y : 0;
  }
  // v43z260: cadangan tanpa pengukuran posisi: tiap kartu digambar sendiri, sehingga batasnya pasti tepat.
  async function perKartu(area, opt, idWadah, cariCelah, lapor) {
    const daftar = []; let judul = [];
    const buka = (el) => {
      if (el.matches('#up-isi, .cp-siswa, .cp-soal')) { Array.from(el.children).forEach(buka); return; }
      if (!el.getBoundingClientRect().height) return;
      if (el.matches('.up-sekat, .ht-grup, .cp-sub, .cp-banner')) { judul.push(el); return; } // judul ikut blok sesudahnya
      if (el.matches('.up-foot, .cp-foot') && daftar.length) { daftar[daftar.length - 1].push(el); return; }
      daftar.push(judul.concat(el)); judul = [];
    };
    Array.from(area.children).forEach(buka);
    if (judul.length) daftar.push(judul);
    if (!daftar.length) throw new Error('Dokumen kosong.');
    const kecil = document.createElement('canvas'); kecil.width = 8; kecil.height = 8;
    const pdf = await window.html2pdf().set(opt).from(kecil, 'canvas').toPdf().get('pdf');
    const mt = opt.margin[0], ml = opt.margin[1], mb = opt.margin[2], mr = opt.margin[3];
    const lebarMm = pdf.internal.pageSize.getWidth() - ml - mr, tinggiMm = pdf.internal.pageSize.getHeight() - mt - mb;
    const abaikan = (el) => !!(el && el.parentNode === document.body && !(el.classList && el.classList.contains('html2pdf__overlay'))); // hanya wadah PDF yang disalin (lebih cepat)
    const polos = Object.assign({}, opt, { pagebreak: { mode: [] }, html2canvas: Object.assign({}, opt.html2canvas, { ignoreElements: abaikan, scrollX: 0, scrollY: 0 }) }); // v43z513: tanpa scrollX/Y = 0, layar yang tergulir menggeser isi kanvas (gambar terbelah, halaman kosong)
    let y = 0;
    for (const els of daftar) {
      const penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      // salin kartu beserta susunan induknya, agar gaya dokumen tetap sama
      const wr = area.cloneNode(false); wr.id = idWadah;
      const induk = new Map([[area, wr]]);
      const salinInduk = (n) => { if (!induk.has(n)) { const s = n.cloneNode(false); salinInduk(n.parentNode).appendChild(s); induk.set(n, s); } return induk.get(n); };
      els.forEach((el) => salinInduk(el.parentNode).appendChild(el.cloneNode(true)));
      penampung.appendChild(wr); document.body.appendChild(penampung);
      // v43z261: ruang cadangan besar agar isi tidak terpangkas walau di HP menjadi lebih tinggi; sisa putihnya dibuang
      wr.style.setProperty('padding-bottom', Math.round(wr.offsetHeight * 0.8 + 300) + 'px', 'important');
      if (lapor) lapor(daftar.indexOf(els) + 1, daftar.length);
      let c;
      let ukur = null, daftarFoto = [];
      const pindai = Object.assign({}, polos, { html2canvas: Object.assign({}, polos.html2canvas, { onclone: (d) => { if (opt.html2canvas && opt.html2canvas.onclone) opt.html2canvas.onclone(d); ukur = larangan_(d); daftarFoto = foto_(d); } }) });
      let fotoLive = [], lebarLive = 0;
      try {
        await siapkan(wr);
        // v43z274: zona gambar juga diukur dari tata letak asli (sumber kedua); bila ukuran dari salinan html2canvas meleset, gambar tetap terlindungi
        try { const rw = wr.getBoundingClientRect(); lebarLive = rw.width; fotoLive = gambar([wr], rw.top); } catch (e) { fotoLive = []; }
        c = await window.html2pdf().set(pindai).from(wr).toCanvas().get('canvas');
      }
      finally { penampung.remove(); }
      if (!c || !c.width || !c.height) throw new Error('Kanvas kartu kosong.');
      const W = c.width, TH = Math.floor(W * tinggiMm / lebarMm);
      const akhir = dasarIsi_(c);
      if (akhir >= c.height - 2) throw new Error('Isi kartu melebihi ruang gambar.');
      const H = Math.min(c.height, akhir + Math.round(W * 3 / lebarMm)); // sisakan jarak 3 mm antar kartu
      const k = ukur && ukur.lebar ? W / ukur.lebar : 0, mm = W / lebarMm;
      const aman = k ? ukur.daftar.map((z) => ({ a: z.a * k, b: z.b * k })) : null;
      // v43z274: sabuk pengaman piksel. Titik potong dari ukuran layar hanya dipakai bila baris di sekitarnya benar-benar kosong
      // (putih / latar kuning pembahasan tanpa tinta); bila tidak, dicari celah kosong terdekat yang tidak menyentuh gambar.
      const kLive = lebarLive ? W / lebarLive : 0;
      const zFoto = kLive ? fotoLive.map((r) => ({ a: r.a * kLive - 2, b: r.b * kLive + 2 })) : [];
      const amanGab = aman ? aman.concat(zFoto) : null;
      let pb = null; try { pb = petaPutih(c, 235); } catch (e) { pb = null; }
      const dalam = (yy, daftar) => !!daftar && daftar.some((z) => yy > z.a && yy < z.b);
      const barisKosong = (yy) => !pb || (yy > 1 && yy < c.height - 2 && pb[yy - 1] === 1 && pb[yy] === 1 && pb[yy + 1] === 1);
      const celahPiksel = (lo, hi) => {
        if (!pb) return 0;
        const gaps = celahPutih(pb, lo, hi, 3, null, 0);
        for (let i = gaps.length - 1; i >= 0; i--) { const m = (gaps[i].a + gaps[i].b) >> 1; if (!dalam(m, aman) && !dalam(m, zFoto)) return m; }
        return 0;
      };
      const tempel = [];
      if (k) for (const f of daftarFoto) {
        if (!/^data:image\/(jpe?g|png)[;,]/i.test(f.src) || !f.w || f.nw <= f.w * k) continue; // hanya bila berkas asli lebih rinci daripada hasil gambar
        const im = await muat_(f.src);
        if (im && cocok_(c, im, f.x * k, f.y * k, f.w * k, f.h * k)) tempel.push(f);
      }
      let a = 0;
      while (a < H) {
        const ruang = Math.floor((tinggiMm - y) * mm);
        let b = H;
        if (H - a > ruang) {
          // isi sisa halaman bila masih cukup luas (>= 18%); potongan minimal 18 mm di tiap halaman
          let cut = 0;
          const lo = a + (a ? 18 : AWAL_MM) * mm, hi = Math.min(a + ruang, H - 28 * mm), bisaIsi = !y || ruang >= TH * 0.18;
          if (aman && bisaIsi) cut = titikAman_(amanGab, lo, hi);
          if (cut && !barisKosong(Math.round(cut))) cut = celahPiksel(lo, hi); // titik dari ukuran layar tidak jatuh di baris kosong: cari celah nyata
          if (!cut && !aman && bisaIsi) cut = celahPiksel(lo, hi);
          if (!cut && y) { pdf.addPage(); y = 0; continue; }
          if (!cut) cut = celahPiksel(a + 10 * mm, Math.min(a + TH, H - 10 * mm));
          if (!cut) { cut = cariCelah(c.getContext('2d'), W, a + TH, Math.floor(TH * 0.25), 4); if (cut <= a + 10) cut = a + TH; cut = hindari(cut, zFoto) > a + 10 ? hindari(cut, zFoto) : cut; }
          b = cut;
        }
        const t = document.createElement('canvas'); t.width = W; t.height = b - a;
        const x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, b - a); x.drawImage(c, 0, a, W, b - a, 0, 0, W, b - a);
        const h = (b - a) * lebarMm / W;
        pdf.addImage(t.toDataURL('image/jpeg', (opt.image && opt.image.quality) || 0.8), 'JPEG', ml, mt + y, lebarMm, h, undefined, 'FAST');
        tempel.forEach((f) => { if (f.y * k >= a - 2 && (f.y + f.h) * k <= b + 2) pdf.addImage(f.src, /^data:image\/png/i.test(f.src) ? 'PNG' : 'JPEG', ml + f.x * k / mm, mt + y + (f.y * k - a) / mm, f.w * k / mm, f.h * k / mm, undefined, 'FAST'); });
        // tutup bingkai pada sambungan agar potongan terlihat rapi
        pdf.setDrawColor(200, 204, 212); pdf.setLineWidth(0.3);
        if (a > 0) pdf.line(ml, mt + y, ml + lebarMm, mt + y);
        y += h; a = b;
        if (a < H) { pdf.line(ml, mt + y, ml + lebarMm, mt + y); pdf.addPage(); y = 0; }
      }
    }
    if (idWadah === 'cetak-area') { // nomor halaman PDF guru (PDF siswa memakai footernya sendiri)
      const n = pdf.internal.getNumberOfPages(), PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight();
      for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(85, 85, 85); pdf.text('Halaman ' + i + ' dari ' + n, PW / 2, PH - 8, { align: 'center' }); }
    }
    return pdf;
  }
  return { titik, siapkan, gambar, hindari, penata, perKartu };
})();
