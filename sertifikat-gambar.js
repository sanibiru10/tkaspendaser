/* ============================================================================
   SERTIFIKAT — MESIN GAMBAR (v43z180)
   Menggambar selembar sertifikat A4 landscape (2480 x 1754 px) di <canvas>. Dipakai untuk pratinjau layar DAN untuk PDF
   (canvas -> JPEG -> jsPDF), jadi tampilan layar sama persis dengan hasil unduhan.
   - 6 tema mewah dengan ornamen berbeda: emas (kerajaan), zamrud (art deco), safir (gelombang perak), rubi (damask),
     malam (hitam-emas, sinar), ametis (cincin rose gold).
   - CAP GURU dibuat otomatis (bulat / persegi) dengan nama sekolah, nama guru, dan NIP; tanda tangan guru berupa gambar.
   - Tidak membaca/menulis data apa pun; hanya menggambar dari objek `data` (lihat render()).
   - Font mewah (Great Vibes, Cormorant Garamond, Playfair Display) dimuat dari Google Fonts; bila gagal dimuat,
     otomatis memakai font cadangan (Georgia / Times / cursive) sehingga sertifikat tetap tercetak.
   ============================================================================ */
'use strict';
const SertifikatGambar = (function () {
  const W = 2480, H = 1754;
  const SANS = '"Montserrat","Poppins","Segoe UI",Arial,sans-serif';
  const FONTSET = {
    klasik: { nama: 'Klasik (Playfair + Great Vibes)', judul: '"Playfair Display","Cormorant Garamond",Georgia,"Times New Roman",serif', badan: '"Cormorant Garamond","Playfair Display",Georgia,"Times New Roman",serif', tulis: '"Great Vibes","Snell Roundhand","Segoe Script","Brush Script MT",cursive', tulisBerat: '400', tulisGaya: '', judulBerat: '800', jarak: 22, skala: 1, namaMaks: 200 },
    anggun: { nama: 'Anggun (Cinzel + Pinyon Script)', judul: '"Cinzel","Playfair Display",Georgia,"Times New Roman",serif', badan: '"Cormorant Garamond","Playfair Display",Georgia,"Times New Roman",serif', tulis: '"Pinyon Script","Great Vibes","Snell Roundhand","Brush Script MT",cursive', tulisBerat: '400', tulisGaya: '', judulBerat: '700', jarak: 18, skala: 1, namaMaks: 190 },
    modern: { nama: 'Modern (Montserrat + Playfair)', judul: SANS, badan: SANS, tulis: '"Playfair Display",Georgia,"Times New Roman",serif', tulisBerat: '700', tulisGaya: 'italic ', judulBerat: '700', jarak: 12, skala: 0.84, namaMaks: 150 }
  };
  let FONT = FONTSET.klasik;
  const fB = (w, px) => w + ' ' + Math.round(px * FONT.skala) + 'px ' + FONT.badan;

  const EMAS = ['#8a6414', '#d9b04c', '#fbebb0', '#b98a22'];
  const PERAK = ['#68758a', '#b3bdcc', '#f4f7fb', '#8794a8'];
  const ROSE = ['#8a4f3d', '#d49a83', '#f9ddce', '#b9705a'];

  const COPPER = ['#7a3f1d', '#c87f4f', '#f3c9a5', '#a45a2f'];
  const PALET = {
    navy:     { nama: 'Navy & Emas',        kertas: ['#fffdf6', '#f6ead0'], utama: '#10264d', utama2: '#1d4283', logam: EMAS,   teks: '#1b2540' },
    zamrud:   { nama: 'Zamrud & Emas',      kertas: ['#f8fcf6', '#e3f0e0'], utama: '#0a4536', utama2: '#13705a', logam: EMAS,   teks: '#12261f' },
    safir:    { nama: 'Safir & Perak',      kertas: ['#fafcff', '#e1eaf7'], utama: '#13306f', utama2: '#2b5cb8', logam: PERAK,  teks: '#14223f' },
    rubi:     { nama: 'Anggur & Emas',      kertas: ['#fffaf6', '#f6e3d8'], utama: '#650e20', utama2: '#9a1c38', logam: EMAS,   teks: '#3a1018' },
    malam:    { nama: 'Hitam & Emas',       kertas: ['#1b1b24', '#08080c'], utama: '#08080c', utama2: '#2b2b38', logam: EMAS,   teks: '#f6e9bf', gelap: true },
    ametis:   { nama: 'Ungu & Rose Gold',   kertas: ['#fcf9ff', '#ebe2f7'], utama: '#38196b', utama2: '#5d36a6', logam: ROSE,   teks: '#26123f' },
    teal:     { nama: 'Teal & Emas',        kertas: ['#f5fbfb', '#dcefee'], utama: '#0b4f57', utama2: '#13808c', logam: EMAS,   teks: '#0e2a2e' },
    tembaga:  { nama: 'Espresso & Tembaga', kertas: ['#fdf8f3', '#efe0d0'], utama: '#3e2417', utama2: '#6d4228', logam: COPPER, teks: '#2e1a10' },
    mawar:    { nama: 'Mawar & Rose Gold',  kertas: ['#fff8f8', '#f8e4e6'], utama: '#8c2f4f', utama2: '#b94b6f', logam: ROSE,   teks: '#4a1628' },
    kobalt:   { nama: 'Kobalt & Emas',      kertas: ['#f8faff', '#dfe8fb'], utama: '#0f3b9c', utama2: '#2f6be0', logam: EMAS,   teks: '#10224f' },
    zaitun:   { nama: 'Zaitun & Emas',      kertas: ['#fbfbf2', '#e8ead0'], utama: '#3d4a1c', utama2: '#66792c', logam: EMAS,   teks: '#232b0f' },
    langit:   { nama: 'Langit & Perak',     kertas: ['#fbfeff', '#dff1fb'], utama: '#1c5f8f', utama2: '#3b9bd3', logam: PERAK,  teks: '#12384f' },
    arang:    { nama: 'Arang & Perak',      kertas: ['#2a2d33', '#101216'], utama: '#101216', utama2: '#3a3f49', logam: PERAK,  teks: '#eef1f6', gelap: true },
    midnight: { nama: 'Midnight & Emas',    kertas: ['#14234a', '#070d21'], utama: '#070d21', utama2: '#22366e', logam: EMAS,   teks: '#f4e8c4', gelap: true }
  };
  const GAYA = { kerajaan: 'Kerajaan (ukiran sudut)', deco: 'Art Deco (kipas)', gelombang: 'Gelombang guilloche', damask: 'Damask klasik', sinar: 'Sinar mewah', cincin: 'Cincin konsentris', kawung: 'Batik Kawung', modern: 'Modern minimalis' };
  const LEGACY = { emas: ['kerajaan', 'navy'], zamrud: ['deco', 'zamrud'], safir: ['gelombang', 'safir'], rubi: ['damask', 'rubi'], malam: ['sinar', 'malam'], ametis: ['cincin', 'ametis'] };
  function hex2rgb(h) { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(r) { return '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  function campur(a, b, t) { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v, i) => v + (y[i] - v) * t)); }
  const terangkan = (c, t) => campur(c, '#ffffff', t), gelapkan = (c, t) => campur(c, '#000000', t);
  function turunPalet(k) {
    k = k || {}; const u = k.utama || '#10264d', a = k.aksen || '#c9a24a', gelap = !!k.gelap, kr = k.kertas || (gelap ? '#15151c' : '#fbf6e9');
    return { nama: 'Warna sendiri', kertas: gelap ? [terangkan(kr, 0.07), gelapkan(kr, 0.45)] : [terangkan(kr, 0.6), campur(kr, '#c9b27a', 0.18)], utama: gelap ? gelapkan(u, 0.1) : u, utama2: terangkan(u, 0.22), logam: [gelapkan(a, 0.38), a, terangkan(a, 0.6), gelapkan(a, 0.12)], teks: gelap ? '#f6ead0' : gelapkan(u, 0.5), gelap };
  }
  function resolveTema(d) {
    let gaya = d.gaya, palet = d.palet;
    if (!gaya && d.tema && LEGACY[d.tema]) { gaya = LEGACY[d.tema][0]; palet = LEGACY[d.tema][1]; }
    if (!BINGKAI[gaya]) gaya = 'kerajaan';
    const p = palet === 'kustom' ? turunPalet(d.kustom) : (PALET[palet] || PALET.navy);
    return Object.assign({}, p, { gaya });
  }


  // ---------------- font & gambar ----------------
  let fontJanji = null;
  function muatFont() {
    if (fontJanji) return fontJanji;
    fontJanji = new Promise((res) => {
      try {
        if (!document.getElementById('sert-font-css')) {
          const l = document.createElement('link'); l.id = 'sert-font-css'; l.rel = 'stylesheet';
          l.href = 'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Pinyon+Script&family=Cinzel:wght@600;700;800&family=Montserrat:wght@500;600;700;800&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,700&display=swap';
          document.head.appendChild(l);
        }
        const t = setTimeout(res, 4500);
        const f = ['400 90px "Great Vibes"', '400 90px "Pinyon Script"', '700 60px "Cinzel"', '700 40px "Montserrat"', '600 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"', '700 40px "Cormorant Garamond"', '700 90px "Playfair Display"', 'italic 700 90px "Playfair Display"'];
        Promise.all(f.map((x) => document.fonts.load(x, 'Aa'))).then(() => { clearTimeout(t); res(); }).catch(() => { clearTimeout(t); res(); });
      } catch (e) { res(); }
    });
    return fontJanji;
  }
  const cacheGambar = {};
  function muatGambar(src) {
    if (!src) return Promise.resolve(null);
    if (cacheGambar[src]) return cacheGambar[src];
    cacheGambar[src] = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    return cacheGambar[src];
  }

  // ---------------- alat gambar ----------------
  const rad = (d) => d * Math.PI / 180;
  function gradLogam(ctx, x0, y0, x1, y1, pal) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, pal[0]); g.addColorStop(0.3, pal[1]); g.addColorStop(0.5, pal[2]); g.addColorStop(0.72, pal[1]); g.addColorStop(1, pal[3]);
    return g;
  }
  function spasi(ctx, teks, x, y, jarak, align) {
    const huruf = Array.from(String(teks));
    const lebar = huruf.reduce((a, c) => a + ctx.measureText(c).width + jarak, 0) - jarak;
    let px = align === 'center' ? x - lebar / 2 : align === 'right' ? x - lebar : x;
    const al = ctx.textAlign; ctx.textAlign = 'left';
    huruf.forEach((c) => { ctx.fillText(c, px, y); px += ctx.measureText(c).width + jarak; });
    ctx.textAlign = al;
    return lebar;
  }
  function lebarSpasi(ctx, teks, jarak) { return Array.from(String(teks)).reduce((a, c) => a + ctx.measureText(c).width + jarak, 0) - jarak; }
  function bungkus(ctx, teks, maks) {
    const kata = String(teks).split(/\s+/).filter(Boolean), baris = []; let cur = '';
    kata.forEach((k) => { const coba = cur ? cur + ' ' + k : k; if (ctx.measureText(coba).width > maks && cur) { baris.push(cur); cur = k; } else cur = coba; });
    if (cur) baris.push(cur);
    return baris;
  }
  function pasKan(ctx, teks, fontFn, ukuran, maks, min) {
    let u = ukuran; ctx.font = fontFn(u);
    while (ctx.measureText(teks).width > maks && u > min) { u -= 4; ctx.font = fontFn(u); }
    return u;
  }
  function rosette(ctx, cx, cy, R, n, warna, lw, alpha) {
    // pola guilloche (hipotrokoid) berlapis
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = warna; ctx.lineWidth = lw;
    for (let k = 0; k < 3; k++) {
      const r = R * (0.62 - k * 0.12), d = R * (0.34 + k * 0.05), a = R - r; // jari-jari lingkaran bergulir
      ctx.beginPath();
      for (let i = 0; i <= 720; i++) {
        const t = i / 720 * Math.PI * 2 * n;
        const x = cx + (a) * Math.cos(t) + d * Math.cos(a / r * t);
        const y = cy + (a) * Math.sin(t) - d * Math.sin(a / r * t);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function kawung(ctx, x, y, r, warna, lw) {
    ctx.save(); ctx.strokeStyle = warna; ctx.lineWidth = lw;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => { ctx.beginPath(); ctx.ellipse(x + d[0] * r * 0.5, y + d[1] * r * 0.5, r * 0.5, r * 0.26, d[0] ? 0 : Math.PI / 2, 0, Math.PI * 2); ctx.stroke(); });
    ctx.fillStyle = warna; ctx.beginPath(); ctx.arc(x, y, r * 0.09, 0, 7); ctx.fill(); ctx.restore();
  }
  function belahKetupat(ctx, x, y, s, fill) {
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.75, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.75, y); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  function pemisah(ctx, cx, y, lebar, pal, utama) {
    const g = gradLogam(ctx, cx - lebar / 2, y, cx + lebar / 2, y, pal);
    ctx.save(); ctx.strokeStyle = g; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - lebar / 2, y); ctx.lineTo(cx - 40, y); ctx.moveTo(cx + 40, y); ctx.lineTo(cx + lebar / 2, y); ctx.stroke();
    belahKetupat(ctx, cx, y, 17, g); belahKetupat(ctx, cx - 38, y, 8, g); belahKetupat(ctx, cx + 38, y, 8, g);
    ctx.fillStyle = g; [cx - lebar / 2, cx + lebar / 2].forEach((x) => { ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); });
    ctx.restore();
  }
  function bintang(ctx, cx, cy, R, r, n, fill, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI / n) + (rot || -Math.PI / 2), rr = i % 2 ? r : R;
      const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function daun(ctx, x, y, sudut, p, l, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(sudut);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(p * 0.45, -l, p, 0); ctx.quadraticCurveTo(p * 0.45, l, 0, 0); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  }

  // ---------------- latar & bingkai per gaya ----------------
  function latar(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, t.kertas[0]); g.addColorStop(1, t.kertas[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1500);
    v.addColorStop(0, t.gelap ? 'rgba(255,220,130,.10)' : 'rgba(255,255,255,.55)'); v.addColorStop(1, t.gelap ? 'rgba(0,0,0,.35)' : 'rgba(150,110,40,.10)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    // serat kertas halus
    ctx.save(); ctx.globalAlpha = t.gelap ? 0.05 : 0.045; ctx.strokeStyle = t.gelap ? '#e8c874' : '#9b7a2c'; ctx.lineWidth = 1;
    for (let x = -H; x < W; x += 26) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); }
    ctx.restore();
  }
  function pitaBingkai(ctx, t, ins, lebar) {
    ctx.save();
    ctx.lineWidth = lebar; ctx.strokeStyle = t.utama; ctx.strokeRect(ins + lebar / 2, ins + lebar / 2, W - 2 * ins - lebar, H - 2 * ins - lebar);
    ctx.lineWidth = 3; ctx.strokeStyle = gradLogam(ctx, 0, 0, W, H, t.logam);
    ctx.strokeRect(ins + 7, ins + 7, W - 2 * ins - 14, H - 2 * ins - 14);
    ctx.strokeRect(ins + lebar - 8, ins + lebar - 8, W - 2 * ins - 2 * lebar + 16, H - 2 * ins - 2 * lebar + 16);
    ctx.restore();
  }
  function garisLogam(ctx, t, ins, lw) {
    ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = gradLogam(ctx, 0, 0, W, H, t.logam);
    ctx.strokeRect(ins, ins, W - 2 * ins, H - 2 * ins); ctx.restore();
  }
  function sudutGulung(ctx, x, y, fx, fy, pal, s) {
    // ornamen sudut: tiga busur kuartal + spiral + daun
    ctx.save(); ctx.translate(x, y); ctx.scale(fx, fy);
    const g = gradLogam(ctx, 0, 0, 260 * s, 260 * s, pal);
    ctx.strokeStyle = g; ctx.fillStyle = g; ctx.lineCap = 'round';
    [[200, 5], [158, 4], [116, 3]].forEach(([r, w]) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r * s, 0, Math.PI / 2); ctx.stroke(); });
    ctx.lineWidth = 4; ctx.beginPath();
    for (let i = 0; i <= 90; i++) { const th = i / 90 * Math.PI * 3.1, r = (6 + i * 0.9) * s * 0.55; const px = 62 * s + r * Math.cos(th + 0.6), py = 62 * s + r * Math.sin(th + 0.6); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(62 * s, 62 * s, 9 * s, 0, 7); ctx.fill();
    daun(ctx, 214 * s, 20 * s, rad(8), 70 * s, 14 * s, g); daun(ctx, 20 * s, 214 * s, rad(82), 70 * s, 14 * s, g);
    daun(ctx, 176 * s, 22 * s, rad(5), 46 * s, 9 * s, g); daun(ctx, 22 * s, 176 * s, rad(85), 46 * s, 9 * s, g);
    ctx.restore();
  }

  const BINGKAI = {
    kerajaan(ctx, t) {
      rosette(ctx, W / 2, H / 2 + 20, 640, 7, t.utama, 1.6, 0.07);
      pitaBingkai(ctx, t, 36, 34);
      garisLogam(ctx, t, 110, 3);
      [[118, 118, 1, 1], [W - 118, 118, -1, 1], [118, H - 118, 1, -1], [W - 118, H - 118, -1, -1]].forEach((c) => sudutGulung(ctx, c[0], c[1], c[2], c[3], t.logam, 1));
    },
    deco(ctx, t) {
      pitaBingkai(ctx, t, 36, 40);
      const g = gradLogam(ctx, 0, 0, W, H, t.logam); ctx.save(); ctx.strokeStyle = g; ctx.lineWidth = 4;
      const kiri = 112, kanan = W - 112, atas = 112, bawah = H - 112, r = 21;
      for (let x = kiri + 150; x <= kanan - 150; x += 2 * r) { [atas, bawah].forEach((y, k) => { ctx.beginPath(); ctx.arc(x, y, r, k ? Math.PI : 0, k ? 2 * Math.PI : Math.PI); ctx.stroke(); }); }
      for (let y = atas + 150; y <= bawah - 150; y += 2 * r) { [kiri, kanan].forEach((x, k) => { ctx.beginPath(); ctx.arc(x, y, r, k ? Math.PI / 2 : -Math.PI / 2, k ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke(); }); }
      ctx.restore();
      [[kiri - 6, atas - 6, 1, 1], [kanan + 6, atas - 6, -1, 1], [kiri - 6, bawah + 6, 1, -1], [kanan + 6, bawah + 6, -1, -1]].forEach((c) => {
        ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(c[2], c[3]); ctx.strokeStyle = g; ctx.fillStyle = g; ctx.lineWidth = 5;
        for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(i * 30, 0); ctx.lineTo(i * 30, i * 8); ctx.lineTo(0, i * 30); ctx.lineWidth = 4; ctx.stroke(); }
        // kipas
        ctx.lineWidth = 3; for (let a = 0; a <= 90; a += 9) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(210 * Math.cos(rad(a)), 210 * Math.sin(rad(a))); ctx.stroke(); }
        ctx.restore();
      });
      // pola kipas samar di tengah
      ctx.save(); ctx.globalAlpha = 0.07; ctx.strokeStyle = t.utama; ctx.lineWidth = 2;
      for (let r2 = 60; r2 < 700; r2 += 34) { ctx.beginPath(); ctx.arc(W / 2, H + 120, r2 * 1.5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
      ctx.restore();
    },
    gelombang(ctx, t) {
      // pita gelombang atas & bawah
      const g = gradLogam(ctx, 0, 0, W, 0, t.logam);
      ctx.save();
      [[40, 1], [H - 40, -1]].forEach(([y0, d]) => {
        ctx.fillStyle = t.utama; ctx.fillRect(40, d > 0 ? 40 : H - 40 - 80, W - 80, 80);
        for (let k = 0; k < 9; k++) {
          ctx.beginPath(); ctx.lineWidth = k % 3 === 0 ? 2.6 : 1.5; ctx.strokeStyle = k % 2 ? g : t.utama2;
          for (let x = 40; x <= W - 40; x += 6) { const y = (d > 0 ? 80 : H - 80) + Math.sin(x / 130 + k * 0.55) * 24 + Math.sin(x / 47 + k) * 5; if (x === 40) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
          ctx.stroke();
        }
      });
      ctx.lineWidth = 3; ctx.strokeStyle = g; ctx.strokeRect(40, 40, W - 80, H - 80); ctx.strokeRect(58, 58, W - 116, H - 116);
      ctx.lineWidth = 34; ctx.strokeStyle = t.utama; ctx.beginPath(); ctx.moveTo(57, 150); ctx.lineTo(57, H - 150); ctx.moveTo(W - 57, 150); ctx.lineTo(W - 57, H - 150); ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = g; ctx.strokeRect(172, 172, W - 344, H - 344);
      ctx.restore();
      [[172, 172], [W - 172, 172], [172, H - 172], [W - 172, H - 172]].forEach((c) => { rosette(ctx, c[0], c[1], 64, 5, t.utama2, 2, 0.9); ctx.beginPath(); ctx.arc(c[0], c[1], 10, 0, 7); ctx.fillStyle = g; ctx.fill(); });
      rosette(ctx, W / 2, H / 2 + 30, 620, 6, t.utama2, 1.6, 0.06);
    },
    damask(ctx, t) {
      pitaBingkai(ctx, t, 36, 64);
      const g = gradLogam(ctx, 0, 0, W, H, t.logam); ctx.save();
      // kisi belah ketupat emas pada pita
      const baris = (x0, y0, n, dx, dy) => { for (let i = 0; i < n; i++) { belahKetupat(ctx, x0 + i * dx, y0 + i * dy, 12, g); } };
      baris(120, 68, Math.floor((W - 240) / 44), 44, 0); baris(120, H - 68, Math.floor((W - 240) / 44), 44, 0);
      baris(68, 120, Math.floor((H - 240) / 44), 0, 44); baris(W - 68, 120, Math.floor((H - 240) / 44), 0, 44);
      ctx.restore();
      garisLogam(ctx, t, 126, 3);
      [[126, 126, 1, 1], [W - 126, 126, -1, 1], [126, H - 126, 1, -1], [W - 126, H - 126, -1, -1]].forEach((c) => { sudutGulung(ctx, c[0], c[1], c[2], c[3], t.logam, 0.9); });
      // damask samar
      ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = t.utama;
      for (let y = 200; y < H - 150; y += 120) for (let x = 200 + ((y / 120) % 2) * 60; x < W - 150; x += 120) { belahKetupat(ctx, x, y, 38, t.utama); }
      ctx.restore();
    },
    sinar(ctx, t) {
      const g = gradLogam(ctx, 0, 0, W, H, t.logam);
      ctx.save(); ctx.translate(W / 2, H / 2 + 60);
      for (let i = 0; i < 56; i++) { ctx.rotate(Math.PI * 2 / 56); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1700, -26); ctx.lineTo(1700, 26); ctx.closePath(); ctx.fillStyle = i % 2 ? 'rgba(235,190,80,.055)' : 'rgba(235,190,80,.02)'; ctx.fill(); }
      ctx.restore();
      ctx.save(); ctx.lineWidth = 10; ctx.strokeStyle = g;
      const n = 74; const p = (ins) => { ctx.beginPath(); ctx.moveTo(ins + n, ins); ctx.lineTo(W - ins - n, ins); ctx.lineTo(W - ins, ins + n); ctx.lineTo(W - ins, H - ins - n); ctx.lineTo(W - ins - n, H - ins); ctx.lineTo(ins + n, H - ins); ctx.lineTo(ins, H - ins - n); ctx.lineTo(ins, ins + n); ctx.closePath(); };
      p(46); ctx.stroke(); ctx.lineWidth = 3; p(76); ctx.stroke(); ctx.lineWidth = 2; p(100); ctx.stroke();
      ctx.restore();
      [[46, 46, 1, 1], [W - 46, 46, -1, 1], [46, H - 46, 1, -1], [W - 46, H - 46, -1, -1]].forEach((c) => {
        ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(c[2], c[3]); ctx.strokeStyle = g; ctx.fillStyle = g; ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(100 + i * 22, 100 + i * 22); ctx.lineTo(260 + i * 22, 100 + i * 22); ctx.moveTo(100 + i * 22, 100 + i * 22); ctx.lineTo(100 + i * 22, 260 + i * 22); ctx.stroke(); }
        belahKetupat(ctx, 130, 130, 28, g); ctx.restore();
      });
    },
    kawung(ctx, t) {
      ctx.save(); ctx.globalAlpha = 0.06;
      for (let y = 190, br = 0; y < H - 150; y += 110, br++) for (let x = 190 + (br % 2) * 55; x < W - 150; x += 110) kawung(ctx, x, y, 80, t.utama, 2);
      ctx.restore();
      pitaBingkai(ctx, t, 36, 64);
      const g = gradLogam(ctx, 0, 0, W, H, t.logam);
      for (let x = 112; x <= W - 112; x += 60) [68, H - 68].forEach((y) => kawung(ctx, x, y, 38, g, 3));
      for (let y = 112; y <= H - 112; y += 60) [68, W - 68].forEach((x) => kawung(ctx, x, y, 38, g, 3));
      garisLogam(ctx, t, 126, 3);
      [[126, 126, 1, 1], [W - 126, 126, -1, 1], [126, H - 126, 1, -1], [W - 126, H - 126, -1, -1]].forEach((c) => sudutGulung(ctx, c[0], c[1], c[2], c[3], t.logam, 0.85));
    },
    modern(ctx, t) {
      const g = gradLogam(ctx, 0, 0, W, H, t.logam);
      ctx.save(); ctx.fillStyle = t.utama; ctx.fillRect(40, 40, W - 80, 16); ctx.fillRect(40, H - 56, W - 80, 16); ctx.fillRect(40, 40, 16, H - 80); ctx.fillRect(W - 56, 40, 16, H - 80);
      ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.strokeRect(76, 76, W - 152, H - 152); ctx.lineWidth = 1.5; ctx.strokeRect(92, 92, W - 184, H - 184);
      [[76, 76, 1, 1], [W - 76, 76, -1, 1], [76, H - 76, 1, -1], [W - 76, H - 76, -1, -1]].forEach((c) => {
        ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(c[2], c[3]); ctx.fillStyle = g; ctx.fillRect(-10, -10, 210, 20); ctx.fillRect(-10, -10, 20, 210); belahKetupat(ctx, 236, 0, 12, g); belahKetupat(ctx, 0, 236, 12, g); ctx.restore();
      });
      [76, H - 76].forEach((y) => belahKetupat(ctx, W / 2, y, 16, g));
      ctx.restore(); rosette(ctx, W / 2, H / 2 + 20, 620, 6, t.utama2, 1.4, 0.05);
    },
    cincin(ctx, t) {
      pitaBingkai(ctx, t, 36, 40);
      const g = gradLogam(ctx, 0, 0, W, H, t.logam);
      garisLogam(ctx, t, 112, 3);
      [[112, 112], [W - 112, 112], [112, H - 112], [W - 112, H - 112]].forEach((c, i) => {
        ctx.save(); ctx.beginPath(); ctx.rect(i % 2 ? c[0] - 230 : c[0], i > 1 ? c[1] - 230 : c[1], 230, 230); ctx.clip();
        ctx.lineWidth = 3; ctx.strokeStyle = g;
        for (let r = 40; r <= 220; r += 30) { ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 7); ctx.stroke(); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c[0], c[1], 18, 0, 7); ctx.fill(); ctx.restore();
      });
      ctx.save(); ctx.fillStyle = g;
      for (let x = 380; x < W - 380; x += 36) { [112, H - 112].forEach((y) => { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }); }
      for (let y = 380; y < H - 380; y += 36) { [112, W - 112].forEach((x) => { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }); }
      ctx.restore();
      rosette(ctx, W / 2, H / 2 + 20, 620, 5, t.utama2, 1.6, 0.06);
    }
  };

  // ---------------- medali ----------------
  function medali(ctx, cx, cy, r, t, peringkat, polos) {
    const g = gradLogam(ctx, cx - r, cy - r, cx + r, cy + r, t.logam);
    // pita
    if (!polos) {
    ctx.save();
    [[-1, 0.28], [1, -0.28]].forEach(([d, rot]) => {
      ctx.save(); ctx.translate(cx + d * r * 0.4, cy + r * 0.55); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.lineTo(r * 0.3, 0); ctx.lineTo(r * 0.3, r * 0.85); ctx.lineTo(0, r * 0.68); ctx.lineTo(-r * 0.3, r * 0.85); ctx.closePath();
      ctx.fillStyle = t.utama2; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = g; ctx.stroke(); ctx.restore();
    });
    ctx.restore();
    // daun laurel
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const a = rad(118 + i * 13); [[1, 0], [-1, 0]].forEach(([d]) => {
        const ax = d > 0 ? a : Math.PI - a; const rr = r * 1.12;
        daun(ctx, cx + rr * Math.cos(ax), cy + rr * Math.sin(ax), ax + (d > 0 ? -rad(70) : rad(70)) + Math.PI * (d > 0 ? 0 : 0), r * 0.36, r * 0.1, g);
      });
    }
    ctx.restore();
    }
    // cakram bergerigi
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    bintang(ctx, cx, cy, r, r * (polos ? 0.93 : 0.9), polos ? 44 : 28, g, 0); ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, 7); ctx.strokeStyle = t.logam[0]; ctx.lineWidth = 3; ctx.stroke();
    const dalam = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.1, cx, cy, r * 0.72);
    dalam.addColorStop(0, t.utama2); dalam.addColorStop(1, t.utama);
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, 0, 7); ctx.fillStyle = dalam; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = g; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = g; ctx.stroke();
    ctx.fillStyle = g; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (peringkat > 0) {
      ctx.font = '800 ' + Math.round(r * 0.95) + 'px ' + FONT.judul; ctx.fillText(String(peringkat), cx, cy + r * 0.04);
    } else {
      bintang(ctx, cx, cy - r * 0.03, r * 0.42, r * 0.17, 5, g);
    }
    ctx.textBaseline = 'alphabetic';
  }

  // ---------------- cap guru ----------------
  function acak(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function teksBusur(ctx, teks, cx, cy, R, ukuran, atas, jarak) {
    const huruf = Array.from(teks); ctx.font = '700 ' + ukuran + 'px ' + FONTSET.klasik.badan;
    const lebar = huruf.map((c) => ctx.measureText(c).width + jarak);
    const total = lebar.reduce((a, b) => a + b, 0) / R;
    let th = atas ? -Math.PI / 2 - total / 2 : Math.PI / 2 + total / 2;
    huruf.forEach((c, i) => {
      const step = lebar[i] / R, mid = atas ? th + step / 2 : th - step / 2;
      ctx.save(); ctx.translate(cx + R * Math.cos(mid), cy + R * Math.sin(mid)); ctx.rotate(atas ? mid + Math.PI / 2 : mid - Math.PI / 2);
      ctx.textAlign = 'center'; ctx.fillText(c, 0, 0); ctx.restore();
      th += atas ? step : -step;
    });
  }
  const WARNA_CAP = { biru: '#1f3fa3', ungu: '#5a2a9a', merah: '#b3202f', hitam: '#1c1c22' };
  function buatCap(o) {
    o = o || {}; const warna = WARNA_CAP[o.warna] || WARNA_CAP.biru, sekolah = String(o.sekolah || 'SMP NEGERI').toUpperCase();
    const nama = String(o.nama || '').toUpperCase(), jabatan = String(o.jabatan || 'GURU').toUpperCase();
    const nip = (o.labelNip ? o.labelNip + '. ' : 'NIP. ') + (o.nip || '');
    const persegi = o.bentuk === 'persegi';
    const c = document.createElement('canvas'); c.width = persegi ? 760 : 620; c.height = persegi ? 420 : 620;
    const x = c.getContext('2d'); x.fillStyle = warna; x.strokeStyle = warna; x.textBaseline = 'alphabetic';
    if (!persegi) {
      const cx = 310, cy = 310;
      x.lineWidth = 12; x.beginPath(); x.arc(cx, cy, 292, 0, 7); x.stroke();
      x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 274, 0, 7); x.stroke();
      x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 168, 0, 7); x.stroke();
      const uk = Math.min(46, Math.max(28, 560 / Math.max(10, sekolah.length) * 1.25));
      teksBusur(x, sekolah, cx, cy, 214, uk, true, 3);
      teksBusur(x, jabatan, cx, cy, 214 + uk * 0.72, Math.min(40, uk), false, 6);
      [-1, 1].forEach((d) => { bintang(x, cx + d * 232, cy + 2, 16, 7, 5, warna); });
      bintang(x, cx, cy - 92, 22, 9, 5, warna);
      x.textAlign = 'center';
      let u = 40; const f = (n) => '800 ' + n + 'px ' + FONTSET.klasik.badan; x.font = f(u);
      const kata = bungkus(x, nama, 290);
      while (kata.length > 2 && u > 22) { u -= 3; x.font = f(u); kata.splice(0, kata.length, ...bungkus(x, nama, 290)); }
      const baris = kata.slice(0, 3); let y = cy - 30 + (baris.length === 1 ? 20 : 0);
      baris.forEach((b) => { x.fillText(b, cx, y); y += u * 1.05; });
      x.font = '700 26px ' + FONTSET.klasik.badan; const lebarNip = x.measureText(nip).width; if (lebarNip > 290) x.font = '700 ' + Math.floor(26 * 290 / lebarNip) + 'px ' + FONTSET.klasik.badan;
      x.fillText(nip, cx, cy + 128);
    } else {
      x.lineWidth = 10; x.strokeRect(14, 14, 732, 392); x.lineWidth = 3; x.strokeRect(34, 34, 692, 352);
      x.textAlign = 'center';
      const baris = [[sekolah, 800, 50], [jabatan, 700, 36], [nama, 800, 44], [nip, 700, 34]];
      let y = 100; baris.forEach(([tx, w, u], i) => {
        const f = (n) => w + ' ' + n + 'px ' + FONTSET.klasik.badan; let s = u; x.font = f(s); while (x.measureText(tx).width > 640 && s > 18) { s -= 2; x.font = f(s); }
        x.fillText(tx, 380, y); y += i === 1 ? 70 : 74;
        if (i === 1) { x.lineWidth = 3; x.beginPath(); x.moveTo(90, y - 58); x.lineTo(670, y - 58); x.stroke(); }
      });
    }
    // efek tinta: bintik kosong & tepi tidak rata
    const rnd = acak(nama.length * 977 + (o.nip ? String(o.nip).length * 31 : 7)); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 520; i++) { x.globalAlpha = 0.25 + rnd() * 0.6; x.beginPath(); x.arc(rnd() * c.width, rnd() * c.height, 0.8 + rnd() * 2.6, 0, 7); x.fill(); }
    for (let i = 0; i < 26; i++) { x.globalAlpha = 0.18; x.beginPath(); x.arc(rnd() * c.width, rnd() * c.height, 6 + rnd() * 14, 0, 7); x.fill(); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    return c;
  }

  // ---------------- tata letak utama ----------------
  function romawi(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n] || String(n); }

  async function render(canvas, d, opsi) {
    opsi = opsi || {};
    const skala = opsi.skala || 1; const t = resolveTema(d);
    await muatFont();
    const [logoTw, logoSek, ttd] = await Promise.all([d.logo === false ? null : muatGambar('icons/tutwuri.png'), d.logo === false ? null : muatGambar('icons/smpn2.png'), muatGambar(d.ttd)]);
    FONT = FONTSET[d.huruf] || FONTSET.klasik;
    canvas.width = Math.round(W * skala); canvas.height = Math.round(H * skala);
    const ctx = canvas.getContext('2d'); ctx.setTransform(skala, 0, 0, skala, 0, 0); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
    const emas = gradLogam(ctx, 600, 300, 1900, 700, t.logam);
    const teksUtama = t.teks, teksSamar = t.gelap ? '#cdbf94' : '#55627a';

    latar(ctx, t); BINGKAI[t.gaya](ctx, t);

    // logo
    const tinggiLogo = 170;
    const taruh = (img, sisi) => {
      if (!img) return; const w = img.width * tinggiLogo / img.height, x = sisi < 0 ? 250 : W - 250 - w, y = 170;
      ctx.save();
      if (t.gelap) { ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(x + w / 2, y + tinggiLogo / 2, Math.max(w, tinggiLogo) / 2 + 12, 0, 7); ctx.fill(); }
      ctx.drawImage(img, x, y, w, tinggiLogo); ctx.restore();
    };
    taruh(logoTw, -1); taruh(logoSek, 1);

    // kop
    ctx.fillStyle = teksUtama; ctx.font = '700 50px ' + FONT.judul; spasi(ctx, String(d.sekolah || '').toUpperCase(), W / 2, 232, 9, 'center');
    ctx.font = fB('600', 34); ctx.fillStyle = teksSamar;
    if (d.kop2) spasi(ctx, String(d.kop2), W / 2, 286, 4, 'center');
    pemisah(ctx, W / 2, 326, 760, t.logam, t.utama);

    // judul
    ctx.save(); const judulTeks = String(d.judul || 'SERTIFIKAT').toUpperCase(); let uj = 214; ctx.font = FONT.judulBerat + ' ' + uj + 'px ' + FONT.judul;
    while (lebarSpasi(ctx, judulTeks, FONT.jarak) > 1900 && uj > 90) { uj -= 6; ctx.font = FONT.judulBerat + ' ' + uj + 'px ' + FONT.judul; }
    ctx.shadowColor = t.gelap ? 'rgba(0,0,0,.7)' : 'rgba(60,40,0,.28)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 7;
    ctx.fillStyle = emas; spasi(ctx, judulTeks, W / 2, 520, FONT.jarak, 'center'); ctx.restore();
    ctx.font = '700 52px ' + FONT.judul; ctx.fillStyle = t.gelap ? t.logam[2] : t.utama2;
    spasi(ctx, String(d.label || 'PENGHARGAAN').toUpperCase(), W / 2, 604, 16, 'center');
    ctx.font = fB('italic 600', 50); ctx.fillStyle = teksSamar; ctx.fillText('diberikan kepada', W / 2, 700);

    // nama siswa
    const nama = String(d.siswa && d.siswa.nama || '').trim();
    const fn = (u) => FONT.tulisGaya + FONT.tulisBerat + ' ' + u + 'px ' + FONT.tulis; const un = pasKan(ctx, nama, fn, FONT.namaMaks, 1760, 80);
    ctx.font = fn(un); ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3; ctx.fillStyle = t.gelap ? t.logam[2] : t.utama; ctx.fillText(nama, W / 2, 870); ctx.restore();
    pemisah(ctx, W / 2, 922, 1100, t.logam, t.utama);
    const info = []; if (d.siswa && d.siswa.nisn) info.push('NISN ' + d.siswa.nisn); if (d.siswa && d.siswa.kelas) info.push('Kelas ' + d.siswa.kelas);
    ctx.font = fB('600', 44); ctx.fillStyle = teksUtama; ctx.fillText(info.join('   •   '), W / 2, 988);

    // kalimat penghargaan
    ctx.font = fB('500', 50); ctx.fillStyle = teksUtama;
    const bar = bungkus(ctx, d.kalimat || '', 1640).slice(0, 4); let y = 1070;
    bar.forEach((b) => { ctx.fillText(b, W / 2, y); y += 62; });

    // medali tengah bawah
    if (d.medali === 'tanpa') {
      pemisah(ctx, W / 2, 1420, 760, t.logam, t.utama);
      if (d.peringkat > 0) { ctx.font = FONT.judulBerat + ' 64px ' + FONT.judul; ctx.fillStyle = t.gelap ? t.logam[2] : t.utama; spasi(ctx, 'PERINGKAT ' + romawi(d.peringkat), W / 2, 1520, 12, 'center'); }
      else bintang(ctx, W / 2, 1500, 40, 16, 5, emas);
    } else medali(ctx, W / 2, 1404, 118, t, d.peringkat || 0, d.medali === 'segel');
    if (d.peringkat > 0 && d.medali !== 'tanpa') {
      ctx.font = '700 30px ' + FONT.judul; ctx.fillStyle = t.gelap ? t.logam[2] : t.utama; spasi(ctx, 'PERINGKAT ' + romawi(d.peringkat), W / 2, 1596, 5, 'center');
    }

    // blok kiri: nomor & tanggal
    ctx.textAlign = 'left'; ctx.font = fB('600', 34); ctx.fillStyle = teksSamar;
    ctx.fillText('Nomor Sertifikat', 330, 1524);
    ctx.font = fB('700', 38); ctx.fillStyle = teksUtama; ctx.fillText(String(d.nomor || '-'), 330, 1572);
    ctx.textAlign = 'center';

    // blok kanan: tanda tangan + cap
    const bx = 1950, warnaBlok = t.gelap ? '#1b2540' : teksUtama;
    if (t.gelap) { // tema gelap: panel gading agar tanda tangan & cap tetap terbaca
      ctx.save(); ctx.fillStyle = 'rgba(247,238,212,.95)'; ctx.strokeStyle = emas; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx - 345, 1236, 690, 392, 22) : ctx.rect(bx - 345, 1236, 690, 392); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.font = fB('600', 40); ctx.fillStyle = warnaBlok;
    ctx.fillText((d.kota ? d.kota + ', ' : '') + (d.tanggal || ''), bx, 1282);
    ctx.font = fB('600', 38); ctx.fillText((d.jabatan || 'Guru') + ',', bx, 1330);
    const adaCap = d.cap && d.cap.tampil !== false;
    if (ttd) {
      const th = 190, tw = Math.min(520, ttd.width * th / ttd.height), tH = ttd.height * tw / ttd.width;
      ctx.drawImage(ttd, bx - tw / 2 + 50, 1356 + (190 - Math.min(tH, 190)) / 2, tw, Math.min(tH, 190));
    }
    if (adaCap) {
      const cap = buatCap({ bentuk: d.cap.bentuk, warna: d.cap.warna, sekolah: d.cap.teksSekolah || d.sekolah, nama: d.guruNama, nip: d.guruNip, labelNip: d.labelNip, jabatan: d.cap.teksJabatan || d.jabatan });
      const cw = cap.width * (d.cap.bentuk === 'persegi' ? 0.33 : 0.38); const ch = cap.height * cw / cap.width;
      ctx.save(); ctx.translate(bx - 205, 1438); ctx.rotate(rad(-9)); ctx.globalAlpha = 0.88; ctx.drawImage(cap, -cw / 2, -ch / 2, cw, ch); ctx.restore();
    }
    ctx.fillStyle = warnaBlok; ctx.font = fB('800', 46);
    const gn = String(d.guruNama || ''); const gu = pasKan(ctx, gn, (u) => '800 ' + u + 'px ' + FONT.badan, 46, 560, 28); ctx.font = '800 ' + gu + 'px ' + FONT.badan;
    ctx.fillText(gn, bx, 1558); const lg = Math.min(ctx.measureText(gn).width, 560);
    ctx.fillStyle = emas; ctx.fillRect(bx - lg / 2, 1568, lg, 4);
    ctx.fillStyle = warnaBlok; ctx.font = fB('600', 36); ctx.fillText((d.labelNip ? d.labelNip + '. ' : 'NIP. ') + (d.guruNip || '-'), bx, 1612);
    return canvas;
  }

  return { render, muatFont, buatCap, PALET, GAYA, FONTSET, LEGACY, turunPalet, W, H, WARNA_CAP };
})();
