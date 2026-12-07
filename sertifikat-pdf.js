/* ============================================================================
   SERTIFIKAT PDF — v43z179 (+ v43z220: koleksi 300 bingkai & ratusan huruf) (+ v43z219: 30 gaya bingkai baru, Bingkai Unggahan, desain Premium: 5 bingkai, 4 huruf, 9 palet, medali laurel)
   Menggambar sertifikat A4 landscape LANGSUNG dengan jsPDF (vektor, teks tajam, ukuran kecil) — bukan tangkapan layar.
   Enam desain lama (emas, hijau, biru, merah, ungu, jingga) + generator v43z180: 8 gaya x 13 palet + warna kustom (pilihan desain tanpa batas).
   Cap guru dibuat otomatis (cap bundar bertulis nama sekolah & nama guru) atau memakai gambar cap yang diunggah guru.
   Dipakai oleh sertifikat.js (pratinjau/unduh guru & unduh siswa). Tidak memuat/ mengubah berkas lain.
   Pustaka jsPDF dimuat saat dibutuhkan lewat muatPustaka_('jspdf') yang sudah ada di app.js.
   ============================================================================ */
'use strict';
const SertifikatPdf = (function () {
  const W = 297, H = 210;
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const RAD = Math.PI / 180;

  // ---------------- teks aman untuk font bawaan PDF (WinAnsi) ----------------
  function aman(s) {
    return String(s == null ? '' : s).normalize('NFC')
      .replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019\u201A]/g, "'").replace(/[\u201C\u201D\u201E]/g, '"')
      .replace(/\u2026/g, '...').replace(/[\u00A0\u2009\u202F]/g, ' ')
      // v43z181: huruf di luar jangkauan font PDF (mis. ā, ś, ō, ğ) diganti huruf dasarnya (a, s, o, g), bukan dibuang
      .replace(/[^\x20-\x7E\u00A1-\u00FF]/g, (c) => { const d = c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return /^[\x20-\x7E\u00A1-\u00FF]+$/.test(d) ? d : ''; });
  }
  // true bila teks mengandung huruf yang tidak bisa dicetak persis (diganti huruf dasar atau dibuang)
  function tidakPersis(str) { const a = String(str == null ? '' : str).normalize('NFC').replace(/[\u2013\u2014\u2212\u2018\u2019\u201A\u201C\u201D\u201E\u2026\u00A0\u2009\u202F]/g, ' '); return aman(a) !== a.replace(/[\u0000-\u001f]/g, ''); }
  function tanggalIndo(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
    return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
  }
  const angkaId = (n) => (Math.round(Number(n) * 100) / 100).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

  // ---------------- alat gambar ----------------
  const campur = (c, t) => [Math.round(c[0] + (255 - c[0]) * t), Math.round(c[1] + (255 - c[1]) * t), Math.round(c[2] + (255 - c[2]) * t)];
  const isi = (doc, c) => doc.setFillColor(c[0], c[1], c[2]);
  const garis = (doc, c, lw) => { doc.setDrawColor(c[0], c[1], c[2]); if (lw != null) doc.setLineWidth(lw); };
  const tinta = (doc, c) => doc.setTextColor(c[0], c[1], c[2]);
  function poli(doc, p, gaya) {
    const rel = []; for (let i = 1; i < p.length; i++) rel.push([p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]]);
    doc.lines(rel, p[0][0], p[0][1], [1, 1], gaya || 'F', true);
  }
  function bintang(doc, cx, cy, R, r, n, putar, gaya) {
    const p = []; for (let i = 0; i < n * 2; i++) { const a = (putar + i * 180 / n) * RAD, rr = i % 2 ? r : R; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    poli(doc, p, gaya);
  }
  const belah = (doc, cx, cy, s, gaya) => poli(doc, [[cx, cy - s], [cx + s, cy], [cx, cy + s], [cx - s, cy]], gaya);
  function teksSpasi(doc, str, cx, y, spasi, rata) {
    const cs = Array.from(str), ws = cs.map(c => doc.getTextWidth(c)), total = ws.reduce((a, b) => a + b, 0) + spasi * (cs.length - 1);
    let x = rata === 'kiri' ? cx : cx - total / 2;
    cs.forEach((c, i) => { doc.text(c, x, y); x += ws[i] + spasi; });
    return total;
  }
  function muatKan(doc, str, lebarMaks, ukuran, minUkuran) {
    let u = ukuran; doc.setFontSize(u);
    while (doc.getTextWidth(str) > lebarMaks && u > minUkuran) { u -= 1; doc.setFontSize(u); }
    return u;
  }
  // teks mengikuti busur lingkaran. atas=true: huruf menghadap keluar (busur atas); false: busur bawah (terbaca dari kiri ke kanan)
  function teksBusur(doc, str, cx, cy, r, pusatDeg, atas, ukuran, rot) {
    doc.setFontSize(ukuran);
    const cs = Array.from(str), ws = cs.map(c => doc.getTextWidth(c)), total = ws.reduce((a, b) => a + b, 0);
    const tinggiHuruf = ukuran * 0.3528 * 0.72, rr = atas ? r : r + tinggiHuruf;
    let acc = 0; const mulai = pusatDeg - (total / rr) * 90 / Math.PI;
    cs.forEach((c, i) => {
      const w = ws[i], a = mulai + ((acc + w / 2) / rr) / RAD + rot; acc += w;
      const rad = a * RAD;
      if (atas) { const px = cx + rr * Math.sin(rad), py = cy - rr * Math.cos(rad); doc.text(c, px - Math.cos(rad) * w / 2, py - Math.sin(rad) * w / 2, { angle: -a }); }
      else { const px = cx + rr * Math.sin(rad), py = cy + rr * Math.cos(rad); doc.text(c, px - Math.cos(rad) * w / 2, py + Math.sin(rad) * w / 2, { angle: a }); }
    });
    return (total / rr) / RAD;
  }

  // ---------------- medali (rosette dengan pita) ----------------
  function medali(doc, cx, cy, R, C, peringkat) {
    isi(doc, C.pita);
    poli(doc, [[cx - .78 * R, cy + .3 * R], [cx - .02 * R, cy + .55 * R], [cx - .3 * R, cy + 1.9 * R], [cx - .52 * R, cy + 1.55 * R], [cx - .85 * R, cy + 1.8 * R]]);
    poli(doc, [[cx + .78 * R, cy + .3 * R], [cx + .02 * R, cy + .55 * R], [cx + .3 * R, cy + 1.9 * R], [cx + .52 * R, cy + 1.55 * R], [cx + .85 * R, cy + 1.8 * R]]);
    isi(doc, campur(C.pita, -0.0)); garis(doc, C.pitaGelap, 0.25);
    doc.line(cx - .52 * R, cy + 1.55 * R, cx - .02 * R, cy + .55 * R); doc.line(cx + .52 * R, cy + 1.55 * R, cx + .02 * R, cy + .55 * R);
    isi(doc, C.tepi);
    for (let i = 0; i < 28; i++) { const a = i * 360 / 28 * RAD; doc.circle(cx + R * .96 * Math.cos(a), cy + R * .96 * Math.sin(a), R * .085, 'F'); }
    doc.circle(cx, cy, R * .96, 'F');
    isi(doc, C.isi); doc.circle(cx, cy, R * .84, 'F');
    garis(doc, C.tepi, 0.5); doc.circle(cx, cy, R * .72, 'S');
    isi(doc, C.tepi);
    if (peringkat > 0) {
      doc.setFont('times', 'bold'); doc.setFontSize(R * 3.4); tinta(doc, C.tepiGelap);
      doc.text(String(peringkat), cx, cy + R * .36, { align: 'center' });
    } else bintang(doc, cx, cy, R * .52, R * .22, 5, -90, 'F');
  }

  // ---------------- cap guru otomatis ----------------
  function capOtomatis(doc, cx, cy, R, d) {
    const ink = [30, 62, 160], rot = -10;
    garis(doc, ink, 0.9); doc.circle(cx, cy, R, 'S');
    garis(doc, ink, 0.3); doc.circle(cx, cy, R - 1.5, 'S');
    garis(doc, ink, 0.35); doc.circle(cx, cy, R * .5, 'S');
    tinta(doc, ink); doc.setFont('helvetica', 'bold');
    const nmSek = aman((d.sekolah && d.sekolah.nama) || '').toUpperCase();
    const nmGuru = aman((d.penandatangan && d.penandatangan.nama) || '').toUpperCase();
    const rTeks = R - 4.9;
    let u = 6.2; doc.setFontSize(u);
    const batas = (R * 2 * Math.PI * 0.62);
    const lebarTeks = (s) => Array.from(s).reduce((a, c) => a + doc.getTextWidth(c), 0);
    while (lebarTeks(nmSek) > batas && u > 3.6) { u -= .3; doc.setFontSize(u); }
    teksBusur(doc, nmSek, cx, cy, rTeks, 0, true, u, rot);
    let u2 = 5.6; doc.setFontSize(u2);
    while (lebarTeks(nmGuru) > batas * .95 && u2 > 3.4) { u2 -= .3; doc.setFontSize(u2); }
    teksBusur(doc, nmGuru, cx, cy, rTeks - 0.3, 0, false, u2, -rot);
    isi(doc, ink);
    [90 + rot, 270 + rot].forEach(a => { const r2 = (R - 3.7), x = cx + r2 * Math.sin(a * RAD), y = cy - r2 * Math.cos(a * RAD); bintang(doc, x, y, 1.15, .5, 5, -90, 'F'); });
    bintang(doc, cx, cy - R * .2, R * .17, R * .07, 5, -90, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(R * .5); tinta(doc, ink);
    doc.text('GURU', cx, cy + R * .24, { align: 'center' });
    doc.setFontSize(R * .26); doc.text(aman((d.tahunAjaran || '')), cx, cy + R * .4, { align: 'center' });
  }

  // ---------------- tema warna & latar ----------------
  function bingkaiGanda(doc, C, x, y, w, h, lw1, lw2, jarak) {
    garis(doc, C.a, lw1); doc.rect(x, y, w, h, 'S');
    garis(doc, C.b, lw2); doc.rect(x + jarak, y + jarak, w - 2 * jarak, h - 2 * jarak, 'S');
  }

  const TEMA = {
    // ---- EMAS : Prestasi (rata-rata nilai tertinggi) ----
    emas: {
      cx: 148.5, sx: 232, xKiri: 30, judulY: 54, namaWarna: [38, 46, 80], judulWarna: [138, 96, 14], aksen: [176, 128, 28], teks: [60, 56, 50],
      medal: { pita: [150, 28, 40], pitaGelap: [110, 15, 28], tepi: [196, 150, 40], tepiGelap: [120, 80, 8], isi: [250, 236, 190], garis: [196, 150, 40] },
      latar(doc) {
        isi(doc, [251, 246, 230]); doc.rect(0, 0, W, H, 'F');
        const emasGelap = [166, 118, 24], emasTerang = [214, 176, 80];
        // watermark cincin berlapis
        for (let r = 16; r <= 78; r += 4.4) { garis(doc, campur(emasTerang, r % 8.8 < 4.4 ? .62 : .78), 0.22); doc.circle(148.5, 108, r, 'S'); }
        for (let i = 0; i < 24; i++) { const a = i * 15 * RAD; garis(doc, campur(emasTerang, .8), 0.2); doc.line(148.5 + 16 * Math.cos(a), 108 + 16 * Math.sin(a), 148.5 + 78 * Math.cos(a), 108 + 78 * Math.sin(a)); }
        bingkaiGanda(doc, { a: emasGelap, b: emasTerang }, 7, 7, W - 14, H - 14, 1.8, 0.4, 3.2);
        garis(doc, emasGelap, 0.7); doc.rect(13, 13, W - 26, H - 26, 'S');
        // ornamen sudut
        [[13, 13, 1, 1], [W - 13, 13, -1, 1], [13, H - 13, 1, -1], [W - 13, H - 13, -1, -1]].forEach(([x, y, sx, sy]) => {
          garis(doc, emasGelap, 0.6); isi(doc, emasGelap);
          for (let k = 1; k <= 3; k++) { const r = k * 4.2; doc.lines([[0, 0]], x, y, [1, 1]); const seg = 12; let px = x + sx * r, py = y; for (let s = 1; s <= seg; s++) { const a = (s / seg) * 90 * RAD, nx = x + sx * r * Math.cos(a), ny = y + sy * r * Math.sin(a); doc.line(px, py, nx, ny); px = nx; py = ny; } }
          doc.circle(x + sx * 2, y + sy * 2, 0.9, 'F'); belah(doc, x + sx * 9.5, y + sy * 9.5, 2.1, 'F');
        });
        // hiasan garis di bawah baris sekolah
        garis(doc, emasGelap, 0.5); doc.line(88, 38.5, 130, 38.5); doc.line(167, 38.5, 209, 38.5); isi(doc, emasGelap); belah(doc, 148.5, 38.5, 2.1, 'F'); belah(doc, 138, 38.5, 1.1, 'F'); belah(doc, 159, 38.5, 1.1, 'F');
      }
    },

    // ---- HIJAU : Terajin ----
    hijau: {
      cx: 163, sx: 238, xKiri: 42, judulY: 56, namaWarna: [16, 70, 48], judulWarna: [18, 100, 62], aksen: [217, 150, 20], teks: [52, 62, 56],
      medal: { pita: [217, 150, 20], pitaGelap: [160, 100, 8], tepi: [20, 110, 70], tepiGelap: [10, 70, 42], isi: [226, 244, 232], garis: [20, 110, 70] },
      latar(doc) {
        isi(doc, [243, 250, 245]); doc.rect(0, 0, W, H, 'F');
        const g1 = [18, 92, 58], g2 = [38, 132, 86], g3 = [90, 176, 130];
        isi(doc, g1); doc.rect(0, 0, 27, H, 'F');
        // pola belah ketupat di pita kiri
        for (let y = 6; y < H; y += 12) for (let k = 0; k < 2; k++) { const yy = y + (k ? 6 : 0); if (yy > 16 && yy < 46) continue; isi(doc, k ? g3 : g2); belah(doc, 6.8 + k * 13.6, yy, 3.4, 'F'); }
        isi(doc, [217, 150, 20]); doc.rect(27, 0, 1.6, H, 'F');
        garis(doc, g2, 0.5); doc.line(31, 0, 31, H);
        // lencana kecil di pita
        isi(doc, [243, 250, 245]); doc.circle(13.5, 31, 8.2, 'F'); isi(doc, g1); doc.circle(13.5, 31, 6.8, 'F'); isi(doc, [243, 250, 245]); bintang(doc, 13.5, 31, 4.6, 1.9, 5, -90, 'F');
        // zig-zag bawah
        for (let x = 32; x < W; x += 9) { isi(doc, g2); poli(doc, [[x, H], [x + 4.5, H - 6], [x + 9, H]], 'F'); isi(doc, g3); poli(doc, [[x + 2.2, H], [x + 4.5, H - 3], [x + 6.8, H]], 'F'); }
        isi(doc, g1); doc.rect(W - 6, 0, 6, H - 6, 'F');
        // bingkai tipis
        garis(doc, g2, 0.5); doc.rect(37, 9, W - 37 - 14, H - 24, 'S'); garis(doc, [217, 150, 20], 0.25); doc.rect(38.8, 10.8, W - 37 - 14 - 3.6, H - 24 - 3.6, 'S');
      }
    },

    // ---- BIRU : Peserta ----
    biru: {
      cx: 148.5, sx: 232, xKiri: 30, judulY: 57, namaWarna: [16, 44, 100], judulWarna: [18, 56, 128], aksen: [0, 142, 196], teks: [50, 58, 72],
      medal: { pita: [0, 142, 196], pitaGelap: [0, 96, 140], tepi: [18, 56, 128], tepiGelap: [10, 34, 84], isi: [226, 240, 252], garis: [18, 56, 128] },
      latar(doc) {
        isi(doc, [255, 255, 255]); doc.rect(0, 0, W, H, 'F');
        const nv = [18, 52, 118], bl = [40, 116, 196], cy = [0, 168, 214];
        // gelombang atas
        isi(doc, cy); doc.lines([[W, 0], [0, 18], [-70, 8, -150, -14, -W, 6]], 0, 0, [1, 1], 'F', true);
        isi(doc, bl); doc.lines([[W, 0], [0, 15], [-90, 10, -170, -16, -W, 4]], 0, 0, [1, 1], 'F', true);
        isi(doc, nv); doc.lines([[W, 0], [0, 10], [-100, 9, -190, -14, -W, 3]], 0, 0, [1, 1], 'F', true);
        // gelombang bawah
        isi(doc, cy); doc.lines([[W, 0], [0, -14], [-90, -10, -170, 12, -W, -4]], 0, H, [1, 1], 'F', true);
        isi(doc, nv); doc.lines([[W, 0], [0, -10], [-100, -8, -180, 10, -W, -3]], 0, H, [1, 1], 'F', true);
        // kisi titik sudut
        isi(doc, campur(bl, .55));
        for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { doc.circle(14 + i * 5, 44 + j * 5, 0.6, 'F'); doc.circle(W - 14 - i * 5, H - 44 - j * 5, 0.6, 'F'); }
        garis(doc, campur(bl, .7), 0.4); doc.line(14, 48, 14, 168); doc.line(W - 14, 42, W - 14, 162);
      }
    },

    // ---- MERAH : kategori lain (disiplin / teladan) ----
    merah: {
      cx: 148.5, sx: 232, xKiri: 32, judulY: 54, namaWarna: [92, 18, 32], judulWarna: [120, 22, 38], aksen: [188, 142, 38], teks: [60, 52, 50],
      medal: { pita: [188, 142, 38], pitaGelap: [140, 100, 18], tepi: [120, 22, 38], tepiGelap: [80, 10, 24], isi: [252, 236, 226], garis: [188, 142, 38] },
      latar(doc) {
        const mr = [120, 22, 38], em = [196, 150, 46];
        isi(doc, mr); doc.rect(0, 0, W, H, 'F');
        isi(doc, [255, 249, 242]); doc.rect(9, 9, W - 18, H - 18, 'F');
        garis(doc, em, 0.8); doc.rect(11.5, 11.5, W - 23, H - 23, 'S'); garis(doc, em, 0.3); doc.rect(13.2, 13.2, W - 26.4, H - 26.4, 'S');
        isi(doc, em);
        for (let x = 22; x < W - 20; x += 8) { doc.circle(x, 16.5, 0.95, 'F'); doc.circle(x, H - 16.5, 0.95, 'F'); }
        for (let y = 24; y < H - 20; y += 8) { doc.circle(16.5, y, 0.95, 'F'); doc.circle(W - 16.5, y, 0.95, 'F'); }
        [[12, 12], [W - 12, 12], [12, H - 12], [W - 12, H - 12]].forEach(([x, y]) => { isi(doc, mr); belah(doc, x, y, 7.2, 'F'); isi(doc, em); belah(doc, x, y, 5.6, 'F'); isi(doc, mr); belah(doc, x, y, 3.6, 'F'); isi(doc, em); doc.circle(x, y, 1.1, 'F'); });
        // lattice belah ketupat samar di tengah
        garis(doc, campur(mr, .88), 0.25);
        for (let k = 1; k <= 6; k++) { const s = k * 13; poli(doc, [[148.5, 108 - s], [148.5 + s * 1.5, 108], [148.5, 108 + s], [148.5 - s * 1.5, 108]], 'S'); }
        garis(doc, em, 0.5); doc.line(92, 39, 205, 39); isi(doc, mr); belah(doc, 148.5, 39, 2.2, 'F'); isi(doc, em); belah(doc, 148.5, 39, 1.1, 'F');
      }
    },

    // ---- UNGU : kategori lain (kreatif / inovatif) ----
    ungu: {
      cx: 148.5, sx: 232, xKiri: 36, judulY: 54, namaWarna: [58, 22, 112], judulWarna: [86, 36, 158], aksen: [210, 156, 24], teks: [58, 54, 70],
      medal: { pita: [168, 85, 220], pitaGelap: [110, 40, 170], tepi: [210, 156, 24], tepiGelap: [140, 96, 6], isi: [250, 240, 205], garis: [210, 156, 24] },
      latar(doc) {
        isi(doc, [250, 247, 255]); doc.rect(0, 0, W, H, 'F');
        // gradasi samping (jalur halus)
        const a = [64, 22, 130], b = [176, 96, 236], n = 22;
        for (let i = 0; i < n; i++) { const t = i / (n - 1), c = [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; isi(doc, c); doc.rect(i * 0.9, 0, 0.95, H, 'F'); doc.rect(W - (i + 1) * 0.9, 0, 0.95, H, 'F'); }
        isi(doc, [210, 156, 24]); doc.rect(20, 0, 0.9, H, 'F'); doc.rect(W - 20.9, 0, 0.9, H, 'F');
        // deretan segi enam (atas & bawah)
        garis(doc, campur([120, 60, 200], .55), 0.35);
        for (let x = 30; x < W - 26; x += 11) for (const y of [11, H - 11]) { const p = []; for (let i = 0; i < 6; i++) p.push([x + 4.4 * Math.cos(i * 60 * RAD), y + 4.4 * Math.sin(i * 60 * RAD)]); poli(doc, p, 'S'); }
        // kilau emas
        isi(doc, [210, 156, 24]);
        [[34, 30, 5], [W - 34, 30, 5], [34, 108, 3.4], [W - 34, 108, 3.4]].forEach(([x, y, s]) => { poli(doc, [[x, y - s], [x + s * .28, y - s * .28], [x + s, y], [x + s * .28, y + s * .28], [x, y + s], [x - s * .28, y + s * .28], [x - s, y], [x - s * .28, y - s * .28]], 'F'); });
        garis(doc, [210, 156, 24], 0.5); doc.line(104, 39.5, 193, 39.5); isi(doc, [86, 36, 158]); bintang(doc, 148.5, 39.5, 2.8, 1.2, 4, -90, 'F');
        garis(doc, campur([120, 60, 200], .5), 0.3); doc.rect(25, 19, W - 50, H - 38, 'S');
      }
    },

    // ---- JINGGA : kategori lain (semangat / kemajuan) ----
    jingga: {
      cx: 148.5, sx: 232, xKiri: 32, judulY: 54, subOff: 15, namaWarna: [120, 50, 8], judulWarna: [255, 255, 255], aksen: [224, 110, 20], teks: [74, 56, 44], pita: true,
      medal: { pita: [196, 70, 20], pitaGelap: [140, 44, 8], tepi: [232, 128, 30], tepiGelap: [150, 70, 6], isi: [255, 238, 205], garis: [232, 128, 30] },
      latar(doc) {
        isi(doc, [255, 246, 228]); doc.rect(0, 0, W, H, 'F');
        // sunburst
        isi(doc, [255, 232, 196]);
        const N = 36, cx = 148.5, cy = 105;
        for (let i = 0; i < N; i += 2) { const a1 = (i * 360 / N) * RAD, a2 = ((i + 1) * 360 / N) * RAD; poli(doc, [[cx, cy], [cx + 260 * Math.cos(a1), cy + 260 * Math.sin(a1)], [cx + 260 * Math.cos(a2), cy + 260 * Math.sin(a2)]], 'F'); }
        // panel krem
        isi(doc, [255, 252, 244]); doc.roundedRect(15, 14, W - 30, H - 28, 7, 7, 'F');
        garis(doc, [232, 128, 30], 1.6); doc.roundedRect(15, 14, W - 30, H - 28, 7, 7, 'S');
        garis(doc, [250, 190, 110], 0.45); doc.roundedRect(18.5, 17.5, W - 37, H - 35, 5, 5, 'S');
        isi(doc, [232, 128, 30]);
        [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]].forEach(([x, y]) => { bintang(doc, x, y, 4.2, 1.7, 8, -90, 'F'); isi(doc, [255, 252, 244]); doc.circle(x, y, 1.3, 'F'); isi(doc, [232, 128, 30]); });
        // pita judul
        const py = 43, ph = 17;
        isi(doc, [160, 52, 10]); poli(doc, [[34, py + 5], [52, py + 5], [52, py + ph + 5], [34, py + ph + 5], [41, py + ph / 2 + 5]], 'F'); poli(doc, [[W - 34, py + 5], [W - 52, py + 5], [W - 52, py + ph + 5], [W - 34, py + ph + 5], [W - 41, py + ph / 2 + 5]], 'F');
        isi(doc, [200, 76, 14]); doc.rect(50, py, W - 100, ph, 'F');
        isi(doc, [120, 36, 4]); poli(doc, [[50, py + ph], [50, py + ph + 5], [57, py + ph]], 'F'); poli(doc, [[W - 50, py + ph], [W - 50, py + ph + 5], [W - 57, py + ph]], 'F');
        garis(doc, [255, 214, 150], 0.4); doc.line(54, py + 2, W - 54, py + 2); doc.line(54, py + ph - 2, W - 54, py + ph - 2);
      }
    }
  };

  // ============================================================================================
  // GENERATOR DESAIN (v43z180) — 8 gaya x 13 palet warna + warna kustom pilihan guru = pilihan desain tanpa batas.
  // Id desain: "<gaya>-<palet>" (mis. "artdeco-safir"). Palet "kustom" memakai dua warna pilihan guru (warna utama & warna aksen).
  // Enam id lama (emas, hijau, biru, merah, ungu, jingga) tetap berlaku persis seperti sebelumnya.
  // ============================================================================================
  const gelap = (c, f) => [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)];
  const lum = (c) => c[0] * .299 + c[1] * .587 + c[2] * .114;
  const hexRgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const PALET = {
    // v43z219: palet Premium (dua warna: warna utama gelap + emas / rose gold / perak) — dipasangkan dengan bingkai Premium
    navyemas:     { nama: 'Navy & Emas',        u: [18, 36, 92],  a: [190, 148, 52] },
    zamrudemas:   { nama: 'Zamrud & Emas',      u: [16, 84, 52],  a: [186, 146, 50] },
    unguroseg:    { nama: 'Ungu & Rose Gold',   u: [82, 38, 112], a: [200, 138, 128] },
    marunemas:    { nama: 'Marun & Emas',       u: [112, 24, 40], a: [190, 148, 52] },
    biruroyal:    { nama: 'Biru Royal & Perak', u: [24, 56, 140], a: [160, 168, 184] },
    hitamemas:    { nama: 'Hitam & Emas',       u: [26, 26, 32],  a: [196, 154, 56] },
    tealemas:     { nama: 'Teal & Emas',        u: [10, 92, 98],  a: [192, 150, 56] },
    cokelatemas:  { nama: 'Cokelat & Emas',     u: [92, 56, 28],  a: [196, 154, 60] },
    burgundyrose: { nama: 'Burgundy & Rose Gold', u: [100, 24, 56], a: [204, 142, 130] },
    emas:   { nama: 'Emas',    u: [122, 84, 10],  a: [190, 146, 40] },
    zamrud: { nama: 'Zamrud',  u: [14, 84, 58],   a: [200, 150, 36] },
    safir:  { nama: 'Safir',   u: [18, 52, 118],  a: [196, 150, 40] },
    rubi:   { nama: 'Rubi',    u: [120, 22, 38],  a: [196, 150, 46] },
    ametis: { nama: 'Ametis',  u: [72, 30, 132],  a: [210, 156, 24] },
    ambar:  { nama: 'Ambar',   u: [168, 70, 12],  a: [214, 152, 32] },
    tosca:  { nama: 'Tosca',   u: [8, 98, 104],   a: [200, 160, 60] },
    mawar:  { nama: 'Mawar',   u: [150, 40, 86],  a: [198, 134, 96] },
    perak:  { nama: 'Perak',   u: [52, 60, 76],   a: [150, 158, 172] },
    kopi:   { nama: 'Kopi',    u: [84, 52, 30],   a: [196, 150, 80] },
    nila:   { nama: 'Nila',    u: [40, 38, 120],  a: [200, 170, 80] },
    zaitun: { nama: 'Zaitun',  u: [70, 84, 28],   a: [196, 156, 50] },
    onyx:   { nama: 'Onyx',    u: [28, 28, 34],   a: [200, 160, 56] },
    laut:     { nama: 'Laut',      u: [10, 70, 96],   a: [214, 176, 84] },
    anggur:   { nama: 'Anggur',    u: [86, 20, 70],   a: [206, 160, 70] },
    giok:     { nama: 'Giok',      u: [20, 100, 76],  a: [222, 196, 120] },
    bara:     { nama: 'Bara',      u: [140, 34, 20],  a: [224, 160, 60] },
    senja:    { nama: 'Senja',     u: [120, 40, 110], a: [232, 150, 96] },
    samudra:  { nama: 'Samudra',   u: [8, 40, 88],    a: [120, 190, 210] },
    lavender: { nama: 'Lavender',  u: [84, 66, 140],  a: [190, 170, 214] },
    tembaga:  { nama: 'Tembaga',   u: [112, 56, 32],  a: [214, 132, 84] },
    arang:    { nama: 'Arang Rose',u: [46, 44, 50],   a: [216, 150, 140] },
    pasir:    { nama: 'Pasir',     u: [124, 96, 56],  a: [208, 176, 120] },
    fajar:    { nama: 'Fajar',     u: [176, 60, 70],  a: [236, 182, 110] },
    hutan:    { nama: 'Hutan',     u: [22, 66, 40],   a: [184, 160, 90] },
    terakota: { nama: 'Terakota',  u: [150, 70, 48],  a: [220, 170, 110] },
    mutiara:  { nama: 'Mutiara',   u: [100, 80, 96],  a: [214, 190, 196] },
    cendana:  { nama: 'Cendana',   u: [96, 66, 40],   a: [226, 196, 140] },
    biruangkasa: { nama: 'Angkasa', u: [26, 30, 84],  a: [150, 170, 240] },
    magenta:  { nama: 'Magenta',   u: [128, 24, 96],  a: [230, 150, 190] },
    perunggu: { nama: 'Perunggu',  u: [92, 70, 24],   a: [206, 166, 60] },
    batu:     { nama: 'Batu Safir',u: [34, 74, 110],  a: [200, 206, 216] }
  };
  // v43z188: palet acak tanpa batas. Id "x<angka>" (mis. x7, x1024) selalu menghasilkan warna yang sama untuk angka yang sama,
  // sehingga ada jutaan palet unik tanpa perlu disimpan satu per satu. Warna dijaga gelap-elegan agar teks tetap terbaca.
  const LOGAM = [[214, 168, 52], [206, 152, 120], [186, 192, 204], [196, 140, 70], [226, 196, 120]];
  function hslRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [Math.round(f(p, q, h + 1 / 3) * 255), Math.round(f(p, q, h) * 255), Math.round(f(p, q, h - 1 / 3) * 255)];
  }
  function paletAcak(id) {
    const n = Number(String(id).slice(1)) || 0;
    const hue = (n * 137.508 + 11) % 360, sat = .5 + ((n * 7) % 26) / 100, ter = .2 + ((n * 13) % 11) / 100;
    let u = hslRgb(hue, sat, ter), n2 = 0; while (lum(u) > 110 && n2++ < 12) u = gelap(u, .88);
    let a = LOGAM[n % LOGAM.length];
    if ((n % 5) === 4) a = hslRgb(hue + 35, .62, .6);                 // sesekali aksen berwarna selaras
    let n3 = 0; while (lum(a) > 165 && n3++ < 12) a = gelap(a, .92);   // aksen dijaga cukup gelap agar teks aksen terbaca di latar krem
    return { u, a };
  }
  const rgbHex = (c) => '#' + c.map(v => ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2)).join('');
  function warnaPalet(palet, kustom) {
    let u, a;
    if (palet === 'kustom') {
      u = hexRgb(kustom && kustom.u) || PALET.emas.u; a = hexRgb(kustom && kustom.a) || PALET.emas.a;
      let n = 0; while (lum(u) > 120 && n++ < 12) u = gelap(u, .86);     // warna utama dijaga cukup gelap agar teks terbaca
      n = 0; while (lum(a) > 205 && n++ < 12) a = gelap(a, .9);
    } else if (/^x\d{1,6}$/.test(String(palet))) { const q = paletAcak(palet); u = q.u; a = q.a; }
    else { const p = PALET[palet] || PALET.emas; u = p.u; a = p.a; }
    return { u, a, s: campur(u, .25), t: campur(u, .6), pucat: campur(u, .88), krem: campur(u, .955), ag: gelap(a, .84), at: campur(a, .55), nama: gelap(u, .78) };
  }
  function dasarTema(K, ext) {
    return Object.assign({
      cx: 148.5, sx: 232, xKiri: 30, judulY: 54, namaWarna: K.nama, judulWarna: K.u, aksen: K.ag, teks: [58, 56, 60],
      medal: { u: K.u, pita: K.s, pitaGelap: gelap(K.u, .75), tepi: K.a, tepiGelap: gelap(K.a, .62), isi: campur(K.a, .82), garis: K.a }
    }, ext);
  }
  const garisHias = (doc, K, y, x1, x2, xm) => { garis(doc, K.ag, .5); doc.line(x1, y, xm - 18.5, y); doc.line(xm + 18.5, y, x2, y); isi(doc, K.ag); belah(doc, xm, y, 2.1, 'F'); belah(doc, xm - 10, y, 1.1, 'F'); belah(doc, xm + 10, y, 1.1, 'F'); };

  const GAYA = {
    // 1. Klasik — bingkai ganda, cincin halus, ornamen sudut
    klasik: { nama: 'Klasik', ket: 'Bingkai ganda, cincin halus, ornamen sudut', buat(K) {
      return dasarTema(K, { latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        for (let r = 16; r <= 78; r += 4.4) { garis(doc, campur(K.a, r % 8.8 < 4.4 ? .62 : .78), 0.22); doc.circle(148.5, 108, r, 'S'); }
        for (let i = 0; i < 24; i++) { const a = i * 15 * RAD; garis(doc, campur(K.a, .8), 0.2); doc.line(148.5 + 16 * Math.cos(a), 108 + 16 * Math.sin(a), 148.5 + 78 * Math.cos(a), 108 + 78 * Math.sin(a)); }
        bingkaiGanda(doc, { a: K.ag, b: K.at }, 7, 7, W - 14, H - 14, 1.8, 0.4, 3.2);
        garis(doc, K.ag, 0.7); doc.rect(13, 13, W - 26, H - 26, 'S');
        [[13, 13, 1, 1], [W - 13, 13, -1, 1], [13, H - 13, 1, -1], [W - 13, H - 13, -1, -1]].forEach(([x, y, sx, sy]) => {
          garis(doc, K.ag, 0.6); isi(doc, K.ag);
          for (let k = 1; k <= 3; k++) { const r = k * 4.2, seg = 12; let px = x + sx * r, py = y; for (let s = 1; s <= seg; s++) { const a = (s / seg) * 90 * RAD, nx = x + sx * r * Math.cos(a), ny = y + sy * r * Math.sin(a); doc.line(px, py, nx, ny); px = nx; py = ny; } }
          doc.circle(x + sx * 2, y + sy * 2, 0.9, 'F'); belah(doc, x + sx * 9.5, y + sy * 9.5, 2.1, 'F');
        });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    // 2. Kerajaan — bingkai tebal berwarna, panel krem, manik emas, belah ketupat sudut
    kerajaan: { nama: 'Kerajaan', ket: 'Bingkai tebal, manik emas, hiasan sudut', buat(K) {
      return dasarTema(K, { xKiri: 32, latar(doc) {
        isi(doc, K.u); doc.rect(0, 0, W, H, 'F');
        isi(doc, K.krem); doc.rect(9, 9, W - 18, H - 18, 'F');
        garis(doc, K.a, 0.8); doc.rect(11.5, 11.5, W - 23, H - 23, 'S'); garis(doc, K.a, 0.3); doc.rect(13.2, 13.2, W - 26.4, H - 26.4, 'S');
        isi(doc, K.a);
        for (let x = 22; x < W - 20; x += 8) { doc.circle(x, 16.5, 0.95, 'F'); doc.circle(x, H - 16.5, 0.95, 'F'); }
        for (let y = 24; y < H - 20; y += 8) { doc.circle(16.5, y, 0.95, 'F'); doc.circle(W - 16.5, y, 0.95, 'F'); }
        [[12, 12], [W - 12, 12], [12, H - 12], [W - 12, H - 12]].forEach(([x, y]) => { isi(doc, K.u); belah(doc, x, y, 7.2, 'F'); isi(doc, K.a); belah(doc, x, y, 5.6, 'F'); isi(doc, K.u); belah(doc, x, y, 3.6, 'F'); isi(doc, K.a); doc.circle(x, y, 1.1, 'F'); });
        garis(doc, campur(K.u, .88), 0.25);
        for (let k = 1; k <= 6; k++) { const s = k * 13; poli(doc, [[148.5, 108 - s], [148.5 + s * 1.5, 108], [148.5, 108 + s], [148.5 - s * 1.5, 108]], 'S'); }
        garis(doc, K.a, 0.5); doc.line(92, 39, 205, 39); isi(doc, K.u); belah(doc, 148.5, 39, 2.2, 'F'); isi(doc, K.a); belah(doc, 148.5, 39, 1.1, 'F');
      } });
    } },
    // 3. Gelombang — gelombang berlapis di atas & bawah dengan garis emas
    gelombang: { nama: 'Gelombang', ket: 'Gelombang berlapis dengan lis emas', buat(K) {
      return dasarTema(K, { judulY: 57, latar(doc) {
        const nv = K.u, bl = campur(K.u, .4), em = K.a;
        isi(doc, campur(K.u, .985)); doc.rect(0, 0, W, H, 'F');
        isi(doc, em); doc.lines([[W, 0], [0, 18], [-70, 8, -150, -14, -W, 6]], 0, 0, [1, 1], 'F', true);
        isi(doc, bl); doc.lines([[W, 0], [0, 15], [-90, 10, -170, -16, -W, 4]], 0, 0, [1, 1], 'F', true);
        isi(doc, nv); doc.lines([[W, 0], [0, 10], [-100, 9, -190, -14, -W, 3]], 0, 0, [1, 1], 'F', true);
        isi(doc, em); doc.lines([[W, 0], [0, -14], [-90, -10, -170, 12, -W, -4]], 0, H, [1, 1], 'F', true);
        isi(doc, bl); doc.lines([[W, 0], [0, -12], [-95, -9, -175, 11, -W, -3.5]], 0, H, [1, 1], 'F', true);
        isi(doc, nv); doc.lines([[W, 0], [0, -10], [-100, -8, -180, 10, -W, -3]], 0, H, [1, 1], 'F', true);
        isi(doc, campur(K.a, .45));
        for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { doc.circle(14 + i * 5, 44 + j * 5, 0.6, 'F'); doc.circle(W - 14 - i * 5, H - 44 - j * 5, 0.6, 'F'); }
        garis(doc, campur(K.a, .5), 0.4); doc.line(14, 48, 14, 168); doc.line(W - 14, 42, W - 14, 162);
      } });
    } },
    // 4. Pita — pita samping bermotif, zig-zag bawah
    pita: { nama: 'Pita Samping', ket: 'Pita bermotif di sisi kiri, tepi bergerigi', buat(K) {
      return dasarTema(K, { cx: 163, sx: 238, xKiri: 42, judulY: 56, latar(doc) {
        const g1 = K.u, g2 = K.s, g3 = K.t, em = K.a;
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        isi(doc, g1); doc.rect(0, 0, 27, H, 'F');
        for (let y = 6; y < H; y += 12) for (let k = 0; k < 2; k++) { const yy = y + (k ? 6 : 0); if (yy > 16 && yy < 46) continue; isi(doc, k ? g3 : g2); belah(doc, 6.8 + k * 13.6, yy, 3.4, 'F'); }
        isi(doc, em); doc.rect(27, 0, 1.6, H, 'F');
        garis(doc, g2, 0.5); doc.line(31, 0, 31, H);
        isi(doc, K.krem); doc.circle(13.5, 31, 8.2, 'F'); isi(doc, g1); doc.circle(13.5, 31, 6.8, 'F'); isi(doc, K.krem); bintang(doc, 13.5, 31, 4.6, 1.9, 5, -90, 'F');
        for (let x = 32; x < W; x += 9) { isi(doc, g2); poli(doc, [[x, H], [x + 4.5, H - 6], [x + 9, H]], 'F'); isi(doc, g3); poli(doc, [[x + 2.2, H], [x + 4.5, H - 3], [x + 6.8, H]], 'F'); }
        isi(doc, g1); doc.rect(W - 6, 0, 6, H - 6, 'F');
        garis(doc, g2, 0.5); doc.rect(37, 9, W - 37 - 14, H - 24, 'S'); garis(doc, em, 0.25); doc.rect(38.8, 10.8, W - 37 - 14 - 3.6, H - 24 - 3.6, 'S');
      } });
    } },
    // 5. Surya — sinar matahari, panel membulat, pita judul
    surya: { nama: 'Surya', ket: 'Sinar matahari, panel membulat, pita judul', buat(K) {
      return dasarTema(K, { subOff: 15, judulWarna: [255, 255, 255], pita: true, latar(doc) {
        isi(doc, campur(K.u, .94)); doc.rect(0, 0, W, H, 'F');
        isi(doc, campur(K.u, .86));
        const N = 36, cx = 148.5, cy = 105;
        for (let i = 0; i < N; i += 2) { const a1 = (i * 360 / N) * RAD, a2 = ((i + 1) * 360 / N) * RAD; poli(doc, [[cx, cy], [cx + 260 * Math.cos(a1), cy + 260 * Math.sin(a1)], [cx + 260 * Math.cos(a2), cy + 260 * Math.sin(a2)]], 'F'); }
        isi(doc, K.krem); doc.roundedRect(15, 14, W - 30, H - 28, 7, 7, 'F');
        garis(doc, K.a, 1.6); doc.roundedRect(15, 14, W - 30, H - 28, 7, 7, 'S');
        garis(doc, campur(K.a, .45), 0.45); doc.roundedRect(18.5, 17.5, W - 37, H - 35, 5, 5, 'S');
        isi(doc, K.a);
        [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]].forEach(([x, y]) => { bintang(doc, x, y, 4.2, 1.7, 8, -90, 'F'); isi(doc, K.krem); doc.circle(x, y, 1.3, 'F'); isi(doc, K.a); });
        const py = 43, ph = 17;
        isi(doc, gelap(K.u, .78)); poli(doc, [[34, py + 5], [52, py + 5], [52, py + ph + 5], [34, py + ph + 5], [41, py + ph / 2 + 5]], 'F'); poli(doc, [[W - 34, py + 5], [W - 52, py + 5], [W - 52, py + ph + 5], [W - 34, py + ph + 5], [W - 41, py + ph / 2 + 5]], 'F');
        isi(doc, K.u); doc.rect(50, py, W - 100, ph, 'F');
        isi(doc, gelap(K.u, .55)); poli(doc, [[50, py + ph], [50, py + ph + 5], [57, py + ph]], 'F'); poli(doc, [[W - 50, py + ph], [W - 50, py + ph + 5], [W - 57, py + ph]], 'F');
        garis(doc, campur(K.a, .45), 0.4); doc.line(54, py + 2, W - 54, py + 2); doc.line(54, py + ph - 2, W - 54, py + ph - 2);
      } });
    } },
    // 6. Art Deco — sudut bersegi, kipas sinar emas, garis geometris
    artdeco: { nama: 'Art Deco', ket: 'Sudut bersegi, kipas sinar emas, garis geometris', buat(K) {
      const sudut = (ins, c) => [[ins + c, ins], [W - ins - c, ins], [W - ins, ins + c], [W - ins, H - ins - c], [W - ins - c, H - ins], [ins + c, H - ins], [ins, H - ins - c], [ins, ins + c]];
      return dasarTema(K, { latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        garis(doc, campur(K.a, .7), 0.25);
        for (let k = 1; k <= 6; k++) { const s = k * 12; poli(doc, [[148.5, 108 - s], [148.5 + s * 1.4, 108], [148.5, 108 + s], [148.5 - s * 1.4, 108]], 'S'); }
        garis(doc, K.ag, 1.6); poli(doc, sudut(8, 10), 'S');
        garis(doc, K.u, 0.5); poli(doc, sudut(12.5, 8), 'S');
        garis(doc, campur(K.a, .3), 0.25); poli(doc, sudut(15, 6), 'S');
        [[19, 19, 1, 1], [W - 19, 19, -1, 1], [19, H - 19, 1, -1], [W - 19, H - 19, -1, -1]].forEach(([x, y, sx, sy]) => {
          garis(doc, K.ag, 0.35);
          for (let i = 0; i <= 8; i++) { const a = (i / 8) * 90 * RAD; doc.line(x + sx * 5 * Math.cos(a), y + sy * 5 * Math.sin(a), x + sx * 11 * Math.cos(a), y + sy * 11 * Math.sin(a)); }
          isi(doc, K.u); doc.circle(x, y, 3.6, 'F'); isi(doc, K.a); doc.circle(x, y, 1.7, 'F');
        });
        isi(doc, K.u); [[148.5, 8], [148.5, H - 8], [8.8, 108], [W - 8.8, 108]].forEach(([x, y]) => { belah(doc, x, y, 3.4, 'F'); });
        isi(doc, K.a); [[148.5, 8], [148.5, H - 8], [8.8, 108], [W - 8.8, 108]].forEach(([x, y]) => { belah(doc, x, y, 1.7, 'F'); });
        garisHias(doc, K, 38.5, 90, 207, 148.5);
      } });
    } },
    // 7. Malam — pita atas & bawah berwarna pekat, medali bintang
    malam: { nama: 'Malam Mewah', ket: 'Pita pekat di atas & bawah, medali bintang', buat(K) {
      return dasarTema(K, { judulY: 60, latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        garis(doc, campur(K.a, .74), 0.22);
        for (let r = 18; r <= 74; r += 5.6) doc.circle(148.5, 112, r, 'S');
        isi(doc, K.u); doc.rect(0, 0, W, 24, 'F'); doc.rect(0, H - 12, W, 12, 'F');
        isi(doc, K.a); doc.rect(0, 24, W, 1.4, 'F'); doc.rect(0, H - 13.4, W, 1.4, 'F');
        garis(doc, campur(K.a, .5), 0.3); doc.line(0, 27.2, W, 27.2); doc.line(0, H - 15.6, W, H - 15.6);
        for (let x = 7; x < W; x += 12) { isi(doc, K.s); belah(doc, x, 12, 2.4, 'F'); isi(doc, K.a); doc.circle(x + 6, 12, 0.8, 'F'); belah(doc, x, H - 6, 2, 'F'); isi(doc, K.a); doc.circle(x + 6, H - 6, 0.7, 'F'); }
        isi(doc, K.u); doc.circle(148.5, 25, 9.6, 'F'); isi(doc, K.a); doc.circle(148.5, 25, 9.6, 'S');
        garis(doc, K.a, 0.7); doc.circle(148.5, 25, 8.2, 'S'); isi(doc, K.krem); bintang(doc, 148.5, 25, 5.8, 2.4, 5, -90, 'F');
        garis(doc, K.ag, 0.6); doc.line(10, 36, 10, H - 24); doc.line(W - 10, 36, W - 10, H - 24);
        isi(doc, K.ag); [[10, 36], [10, H - 24], [W - 10, 36], [W - 10, H - 24]].forEach(([x, y]) => belah(doc, x, y, 1.8, 'F'));
      } });
    } },
    // 8. Batik — pita bermotif kawung, latar kawung samar
    batik: { nama: 'Batik Kawung', ket: 'Bingkai bermotif batik, latar kawung samar', buat(K) {
      return dasarTema(K, { xKiri: 32, latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        garis(doc, campur(K.u, .88), 0.25);
        for (let y = 28; y < H - 8; y += 20) for (let x = 28; x < W - 8; x += 20) { const r = 4.6; doc.circle(x - r, y, r, 'S'); doc.circle(x + r, y, r, 'S'); doc.circle(x, y - r, r, 'S'); doc.circle(x, y + r, r, 'S'); }
        isi(doc, K.u); doc.rect(0, 0, W, 12, 'F'); doc.rect(0, H - 12, W, 12, 'F'); doc.rect(0, 0, 12, H, 'F'); doc.rect(W - 12, 0, 12, H, 'F');
        garis(doc, K.a, 0.9); doc.rect(12, 12, W - 24, H - 24, 'S'); garis(doc, K.at, 0.3); doc.rect(13.8, 13.8, W - 27.6, H - 27.6, 'S');
        garis(doc, K.a, 0.35); doc.rect(2.2, 2.2, W - 4.4, H - 4.4, 'S');
        isi(doc, K.a);
        for (let x = 20; x < W - 18; x += 8) { doc.circle(x, 6, 1.5, 'F'); doc.circle(x, H - 6, 1.5, 'F'); isi(doc, K.t); belah(doc, x + 4, 6, 1, 'F'); belah(doc, x + 4, H - 6, 1, 'F'); isi(doc, K.a); }
        for (let y = 20; y < H - 18; y += 8) { doc.circle(6, y, 1.5, 'F'); doc.circle(W - 6, y, 1.5, 'F'); isi(doc, K.t); belah(doc, 6, y + 4, 1, 'F'); belah(doc, W - 6, y + 4, 1, 'F'); isi(doc, K.a); }
        [[0, 0], [W - 12, 0], [0, H - 12], [W - 12, H - 12]].forEach(([x, y]) => { isi(doc, K.a); doc.rect(x, y, 12, 12, 'F'); isi(doc, K.u); bintang(doc, x + 6, y + 6, 4.4, 1.8, 8, -90, 'F'); isi(doc, K.a); doc.circle(x + 6, y + 6, 1, 'F'); });
        garisHias(doc, K, 38.5, 90, 207, 148.5);
      } });
    } }
  };

  // ============================================================================================
  // v43z188 — 8 GAYA BARU (total 16). Semua memakai alat gambar yang sama dengan gaya lama sehingga PDF & pratinjau tetap identik.
  // ============================================================================================
  const daunKecil = (doc, x, y, ang, p, l) => {
    const a = ang * RAD, ca = Math.cos(a), sa = Math.sin(a);
    const t = (u, v) => [x + u * ca - v * sa, y + u * sa + v * ca];
    poli(doc, [t(0, 0), t(p * .35, -l), t(p, 0), t(p * .35, l)], 'F');
  };
  const heksa = (doc, cx, cy, r, gaya) => { const pts = []; for (let i = 0; i < 6; i++) { const a = (60 * i - 30) * RAD; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } poli(doc, pts, gaya); };
  const GAYA_BARU = {
    // 9. Laurel — karangan daun di kedua sisi, bingkai ganda lembut
    daun: { nama: 'Laurel', ket: 'Karangan daun laurel di kedua sisi', buat(K) {
      return dasarTema(K, { xKiri: 34, latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        bingkaiGanda(doc, { a: K.ag, b: K.at }, 7, 7, W - 14, H - 14, 1.4, 0.35, 2.6);
        [[26, 1], [W - 26, -1]].forEach(([x0, s]) => {
          garis(doc, K.ag, 0.6); doc.line(x0, 26, x0, H - 24);
          for (let i = 0; i < 16; i++) {
            const y = H - 28 - i * 9.8, b = Math.sin(i / 15 * Math.PI) * 1.6 * s;
            isi(doc, i % 2 ? K.a : K.u); daunKecil(doc, x0 + b, y, -90 - 38, 11, 2.5);
            isi(doc, i % 2 ? K.u : K.a); daunKecil(doc, x0 + b, y, -90 + 38, 11, 2.5);
          }
          isi(doc, K.ag); belah(doc, x0, 24, 2.4, 'F');
        });
        garisHias(doc, K, 38.5, 78, 219, 148.5);
      } });
    } },
    // 10. Heksagon — latar sarang madu samar, bingkai bersudut potong
    geometri: { nama: 'Heksagon', ket: 'Sarang madu samar, bingkai bersudut potong', buat(K) {
      return dasarTema(K, { latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        garis(doc, campur(K.u, .84), 0.25);
        for (let r = 0; r < 12; r++) for (let c = 0; c < 15; c++) { const x = 8 + c * 21.6 + (r % 2 ? 10.8 : 0), y = 8 + r * 18.7; if (x < W && y < H) heksa(doc, x, y, 12.5, 'S'); }
        isi(doc, K.krem); doc.rect(16, 16, W - 32, H - 32, 'F');
        const cp = (i, c) => [[i + c, i], [W - i - c, i], [W - i, i + c], [W - i, H - i - c], [W - i - c, H - i], [i + c, H - i], [i, H - i - c], [i, i + c]];
        garis(doc, K.u, 2.2); poli(doc, cp(10, 9), 'S'); garis(doc, K.a, 0.7); poli(doc, cp(14, 7), 'S'); garis(doc, K.ag, 0.3); poli(doc, cp(17, 6), 'S');
        isi(doc, K.a); [[10, 19], [19, 10], [W - 10, 19], [W - 19, 10], [10, H - 19], [19, H - 10], [W - 10, H - 19], [W - 19, H - 10]].forEach(([x, y]) => doc.circle(x, y, 1.3, 'F'));
        isi(doc, K.u); [[148.5, 10], [148.5, H - 10]].forEach(([x, y]) => { heksa(doc, x, y, 5, 'F'); isi(doc, K.a); heksa(doc, x, y, 2.6, 'F'); isi(doc, K.u); });
        garisHias(doc, K, 38.5, 90, 207, 148.5);
      } });
    } },
    // 11. Modern — bilah vertikal bergaris, aksen segitiga, bersih
    modern: { nama: 'Modern Minimal', ket: 'Bilah vertikal, segitiga aksen, bersih & lega', buat(K) {
      return dasarTema(K, { cx: 160, sx: 238, xKiri: 40, judulY: 56, latar(doc) {
        isi(doc, [255, 255, 255]); doc.rect(0, 0, W, H, 'F');
        isi(doc, K.u); doc.rect(0, 0, 22, H, 'F');
        isi(doc, K.a); doc.rect(22, 0, 2.2, H, 'F');
        isi(doc, K.s); doc.rect(26.5, 0, 0.9, H, 'F');
        garis(doc, campur(K.u, .5), 0.25); for (let y = 12; y < H - 8; y += 9) doc.line(5, y, 17, y);
        isi(doc, K.u); poli(doc, [[W, 0], [W - 58, 0], [W, 58]], 'F');
        isi(doc, K.a); poli(doc, [[W, 0], [W - 40, 0], [W, 40]], 'F');
        isi(doc, K.krem); poli(doc, [[W, 0], [W - 22, 0], [W, 22]], 'F');
        isi(doc, K.u); poli(doc, [[W, H], [W - 30, H], [W, H - 30]], 'F'); isi(doc, K.a); poli(doc, [[W, H], [W - 16, H], [W, H - 16]], 'F');
        garis(doc, K.a, 0.5); doc.line(40, 38.5, W - 62, 38.5);
        isi(doc, K.u); belah(doc, 160, 38.5, 2.2, 'F');
      } });
    } },
    // 12. Mozaik — segitiga bertingkat di dua sudut
    mozaik: { nama: 'Mozaik', ket: 'Segitiga bertingkat di sudut, bingkai tipis', buat(K) {
      return dasarTema(K, { latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        const tint = [K.u, K.s, K.t, K.a, K.pucat];
        const blok = (ox, oy, sx, sy) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) {
          isi(doc, tint[(i * 2 + j * 3) % tint.length]); poli(doc, [[ox + sx * i * 8, oy + sy * j * 8], [ox + sx * (i + 1) * 8, oy + sy * j * 8], [ox + sx * i * 8, oy + sy * (j + 1) * 8]], 'F');
          if (i + j < 5) { isi(doc, tint[(i + j * 2 + 1) % tint.length]); poli(doc, [[ox + sx * (i + 1) * 8, oy + sy * j * 8], [ox + sx * (i + 1) * 8, oy + sy * (j + 1) * 8], [ox + sx * i * 8, oy + sy * (j + 1) * 8]], 'F'); }
        } };
        blok(0, 0, 1, 1); blok(W, H, -1, -1);
        garis(doc, K.ag, 0.8); doc.rect(11, 11, W - 22, H - 22, 'S'); garis(doc, K.at, 0.3); doc.rect(13, 13, W - 26, H - 26, 'S');
        isi(doc, K.krem); doc.rect(11.4, 11.4, 52, 52, 'F');
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    // 13. Bunga Rampai — kuntum di empat sudut, sulur manik
    bunga: { nama: 'Bunga Rampai', ket: 'Kuntum di empat sudut dan sulur manik', buat(K) {
      const kuntum = (doc, x, y, R) => {
        for (let i = 0; i < 8; i++) { const a = i * 45 * RAD; isi(doc, i % 2 ? K.a : K.t); doc.circle(x + R * .62 * Math.cos(a), y + R * .62 * Math.sin(a), R * .34, 'F'); }
        isi(doc, K.u); doc.circle(x, y, R * .46, 'F'); isi(doc, K.a); doc.circle(x, y, R * .26, 'F'); isi(doc, K.krem); doc.circle(x, y, R * .1, 'F');
      };
      return dasarTema(K, { latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        garis(doc, K.ag, 0.9); doc.rect(11, 11, W - 22, H - 22, 'S'); garis(doc, K.at, 0.3); doc.rect(13.5, 13.5, W - 27, H - 27, 'S');
        isi(doc, K.a); for (let x = 30; x < W - 24; x += 6) { doc.circle(x, 11, 0.8, 'F'); doc.circle(x, H - 11, 0.8, 'F'); }
        for (let y = 30; y < H - 24; y += 6) { doc.circle(11, y, 0.8, 'F'); doc.circle(W - 11, y, 0.8, 'F'); }
        isi(doc, K.krem); [[11, 11], [W - 11, 11], [11, H - 11], [W - 11, H - 11]].forEach(([x, y]) => doc.circle(x, y, 13, 'F'));
        [[11, 11], [W - 11, 11], [11, H - 11], [W - 11, H - 11]].forEach(([x, y]) => kuntum(doc, x, y, 12));
        isi(doc, K.u); [[148.5, 11], [148.5, H - 11], [11, 108], [W - 11, 108]].forEach(([x, y]) => { doc.circle(x, y, 2.6, 'F'); isi(doc, K.a); doc.circle(x, y, 1.2, 'F'); isi(doc, K.u); });
        garisHias(doc, K, 38.5, 90, 207, 148.5);
      } });
    } },
    // 14. Renda — tepi berombak (scallop) dan bingkai halus
    renda: { nama: 'Renda', ket: 'Tepi berombak seperti renda, bingkai halus', buat(K) {
      return dasarTema(K, { latar(doc) {
        isi(doc, K.u); doc.rect(0, 0, W, H, 'F');
        isi(doc, K.a); for (let x = 5; x < W; x += 10) { doc.circle(x, 3, 5.4, 'F'); doc.circle(x, H - 3, 5.4, 'F'); } for (let y = 5; y < H; y += 10) { doc.circle(3, y, 5.4, 'F'); doc.circle(W - 3, y, 5.4, 'F'); }
        isi(doc, K.u); for (let x = 5; x < W; x += 10) { doc.circle(x, 3, 4.4, 'F'); doc.circle(x, H - 3, 4.4, 'F'); } for (let y = 5; y < H; y += 10) { doc.circle(3, y, 4.4, 'F'); doc.circle(W - 3, y, 4.4, 'F'); }
        isi(doc, K.krem); doc.rect(9, 9, W - 18, H - 18, 'F');
        garis(doc, K.a, 0.7); doc.rect(11.5, 11.5, W - 23, H - 23, 'S'); garis(doc, K.at, 0.25); doc.rect(13.6, 13.6, W - 27.2, H - 27.2, 'S');
        garis(doc, campur(K.a, .6), 0.22); for (let r = 20; r <= 70; r += 5) doc.circle(148.5, 108, r, 'S');
        isi(doc, K.a); [[17, 17], [W - 17, 17], [17, H - 17], [W - 17, H - 17]].forEach(([x, y]) => { bintang(doc, x, y, 3.4, 1.4, 6, -90, 'F'); });
        garisHias(doc, K, 38.5, 90, 207, 148.5);
      } });
    } },
    // 15. Gerbang Lengkung — bingkai melengkung seperti gerbang
    lengkung: { nama: 'Gerbang Lengkung', ket: 'Bingkai melengkung bak gerbang istana', buat(K) {
      const gerbang = (ins, ry) => { const p = []; const rx = 148.5 - ins, cy = ins + ry; for (let i = 0; i <= 36; i++) { const a = Math.PI - i * Math.PI / 36; p.push([148.5 + rx * Math.cos(a), cy - ry * Math.sin(a)]); } p.push([W - ins, H - ins], [ins, H - ins]); return p; };
      return dasarTema(K, { judulY: 58, latar(doc) {
        isi(doc, K.u); doc.rect(0, 0, W, H, 'F');
        isi(doc, K.krem); poli(doc, gerbang(10, 58), 'F');
        garis(doc, K.a, 1.2); poli(doc, gerbang(10, 58), 'S');
        garis(doc, K.at, 0.35); poli(doc, gerbang(14, 56), 'S');
        garis(doc, campur(K.u, .8), 0.25); poli(doc, gerbang(18, 54), 'S');
        isi(doc, K.a); for (let i = 3; i < 36; i += 3) { const a = Math.PI - i * Math.PI / 36; doc.circle(148.5 + 138.5 * Math.cos(a), 68 - 58 * Math.sin(a), 0.9, 'F'); }
        isi(doc, K.a); belah(doc, 148.5, 10, 4, 'F'); isi(doc, K.u); belah(doc, 148.5, 10, 2.2, 'F');
        isi(doc, K.a); [[10, 100], [W - 10, 100], [10, 180], [W - 10, 180]].forEach(([x, y]) => belah(doc, x, y, 3, 'F'));
        garisHias(doc, K, 42, 90, 207, 148.5);
      } });
    } },
    // 16. Kristal — kisi berlian halus, bingkai berfaset
    kristal: { nama: 'Kristal', ket: 'Kisi berlian halus dan bingkai berfaset', buat(K) {
      return dasarTema(K, { latar(doc) {
        isi(doc, K.krem); doc.rect(0, 0, W, H, 'F');
        garis(doc, campur(K.a, .72), 0.2);
        for (let k = -12; k <= 26; k++) { doc.line(k * 12, 0, k * 12 + H, H); doc.line(k * 12 + H, 0, k * 12, H); }
        isi(doc, K.krem); doc.rect(15, 15, W - 30, H - 30, 'F');
        garis(doc, K.u, 1.8); doc.rect(8, 8, W - 16, H - 16, 'S');
        garis(doc, K.a, 0.6); doc.rect(11.4, 11.4, W - 22.8, H - 22.8, 'S');
        [[8, 8, 1, 1], [W - 8, 8, -1, 1], [8, H - 8, 1, -1], [W - 8, H - 8, -1, -1]].forEach(([x, y, sx, sy]) => {
          isi(doc, K.u); poli(doc, [[x, y], [x + sx * 16, y], [x, y + sy * 16]], 'F');
          isi(doc, K.a); poli(doc, [[x, y], [x + sx * 10, y], [x, y + sy * 10]], 'F');
          isi(doc, K.krem); belah(doc, x + sx * 4.2, y + sy * 4.2, 2.1, 'F');
        });
        isi(doc, K.u); for (let x = 40; x < W - 30; x += 20) { belah(doc, x, 8, 1.8, 'F'); belah(doc, x, H - 8, 1.8, 'F'); }
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } }
  };
  // ============================================================================================
  // v43z219 — BINGKAI TAMBAHAN: 30 gaya baru bertema Elegan, Minimalis, Mewah, Alam, Nusantara, Modern, Sekolah & Ceria
  // + gaya "Bingkai Unggahan" (gambar bingkai buatan sendiri, mis. dari Canva, menjadi latar sertifikat).
  // Gaya lama tidak disentuh. Semua gaya memakai palet warna yang sama (13+ palet, warna kustom, palet acak).
  // ============================================================================================
  const sdt4 = (m, f) => [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(a => f(a[0], a[1], a[2], a[3]));
  const quarto = (doc, x, y, sx, sy, r) => { let px = x + sx * r, py = y; for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI / 2, nx = x + sx * r * Math.cos(a), ny = y + sy * r * Math.sin(a); doc.line(px, py, nx, ny); px = nx; py = ny; } };
  const kotakIsi = (doc, c, x, y, w, h) => { isi(doc, c); doc.rect(x, y, w, h, 'F'); };
  const hamparan = (doc, c) => kotakIsi(doc, c, 0, 0, W, H);
  const lcg = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const polaGaris = (doc, pts) => { for (let i = 1; i < pts.length; i++) doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); };
  const gelombangGaris = (doc, y, amp, lamb, fase, x1, x2) => { const p = []; for (let x = x1; x <= x2; x += 2) p.push([x, y + amp * Math.sin((x / lamb + fase) * 2 * Math.PI)]); polaGaris(doc, p); };
  const GAYA_TAMBAHAN = {
    // ---------------- ELEGAN ----------------
    anggun: { nama: 'Anggun', ket: 'Garis ganda tipis, sudut melengkung ke dalam', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.ag, 1); doc.rect(8, 8, W - 16, H - 16, 'S'); garis(doc, K.at, 0.3); doc.rect(11, 11, W - 22, H - 22, 'S');
        sdt4(8, (x, y, sx, sy) => { kotakIsi(doc, K.krem, Math.min(x, x + sx * 10), Math.min(y, y + sy * 10), 10, 10); garis(doc, K.ag, 1); quarto(doc, x, y, sx, sy, 10); garis(doc, K.at, 0.3); quarto(doc, x, y, sx, sy, 7); isi(doc, K.ag); doc.circle(x, y, 1.1, 'F'); });
        [[148.5, 8], [148.5, H - 8], [8, 105], [W - 8, 105]].forEach(([x, y]) => { isi(doc, K.krem); belah(doc, x, y, 3.4, 'F'); isi(doc, K.ag); belah(doc, x, y, 2, 'F'); });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    tirai: { nama: 'Tirai', ket: 'Untaian tirai lengkung dengan rumbai emas', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.at, 0.35); doc.rect(8, 8, W - 16, H - 16, 'S');
        [[8, 1], [H - 8, -1]].forEach(([y0, sy]) => {
          const n = 12, lb = (W - 28) / n;
          for (let i = 0; i < n; i++) {
            const xa = 14 + i * lb, p = [], q = [];
            for (let s = 0; s <= 16; s++) { const t = s / 16, a = Math.PI * t; p.push([xa + lb * t, y0 + sy * 6 * Math.sin(a)]); q.push([xa + lb * t, y0 + sy * (6 * Math.sin(a) - 1.8 * Math.sin(a))]); }
            garis(doc, K.ag, 0.7); polaGaris(doc, p); garis(doc, K.at, 0.3); polaGaris(doc, q);
          }
          for (let i = 0; i <= n; i++) { const x = 14 + i * lb; isi(doc, K.ag); doc.circle(x, y0 + sy * 1.2, 1.2, 'F'); garis(doc, K.ag, 0.35); doc.line(x, y0 + sy * 1.2, x, y0 + sy * 3.6); isi(doc, K.u); doc.circle(x, y0 + sy * 4, 0.8, 'F'); }
        });
        garis(doc, K.at, 0.3); doc.line(8, 24, 8, H - 24); doc.line(W - 8, 24, W - 8, H - 24);
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    lis: { nama: 'Lis Emas', ket: 'Tiga lapis garis dengan kotak sudut', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.u, 1.6); doc.rect(7, 7, W - 14, H - 14, 'S'); garis(doc, K.a, 0.5); doc.rect(10, 10, W - 20, H - 20, 'S'); garis(doc, K.u, 0.3); doc.rect(12.2, 12.2, W - 24.4, H - 24.4, 'S');
        sdt4(7, (x, y, sx, sy) => { const cx = x + sx * 3.5, cy = y + sy * 3.5; isi(doc, K.krem); doc.rect(cx - 5, cy - 5, 10, 10, 'F'); isi(doc, K.u); doc.rect(cx - 4, cy - 4, 8, 8, 'F'); isi(doc, K.a); doc.rect(cx - 2.6, cy - 2.6, 5.2, 5.2, 'F'); isi(doc, K.u); doc.rect(cx - 1.2, cy - 1.2, 2.4, 2.4, 'F'); });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    tiket: { nama: 'Tiket Emas', ket: 'Panel krem bersudut cekung di atas pita warna', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.u);
        isi(doc, K.a); for (let x = 7; x < W - 5; x += 6.5) { doc.circle(x, 4.5, 0.7, 'F'); doc.circle(x, H - 4.5, 0.7, 'F'); } for (let y = 7; y < H - 5; y += 6.5) { doc.circle(4.5, y, 0.7, 'F'); doc.circle(W - 4.5, y, 0.7, 'F'); }
        kotakIsi(doc, K.krem, 10, 10, W - 20, H - 20);
        garis(doc, K.a, 0.5); doc.rect(13.5, 13.5, W - 27, H - 27, 'S');
        sdt4(10, (x, y, sx, sy) => { isi(doc, K.u); doc.circle(x, y, 8, 'F'); garis(doc, K.a, 0.8); quarto(doc, x, y, sx, sy, 8); });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    pigura: { nama: 'Pigura', ket: 'Pigura bersudut bulat dengan passe-partout krem', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.u);
        isi(doc, K.krem); doc.roundedRect(8, 8, W - 16, H - 16, 6, 6, 'F');
        garis(doc, K.a, 0.8); doc.roundedRect(10.5, 10.5, W - 21, H - 21, 4.5, 4.5, 'S'); garis(doc, K.at, 0.3); doc.roundedRect(13, 13, W - 26, H - 26, 3.2, 3.2, 'S');
        isi(doc, K.a); [[148.5, 4], [148.5, H - 4], [4, 105], [W - 4, 105]].forEach(([x, y]) => belah(doc, x, y, 2.2, 'F'));
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    sudutlengkung: { nama: 'Sudut Melengkung', ket: 'Bingkai ganda bersudut lengkung dengan titik emas', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        [[9, K.ag, 1.2], [12.2, K.at, 0.35]].forEach(([m, c, lw]) => {
          garis(doc, c, lw); const r = 14;
          doc.line(m + r, m, W - m - r, m); doc.line(m + r, H - m, W - m - r, H - m); doc.line(m, m + r, m, H - m - r); doc.line(W - m, m + r, W - m, H - m - r);
          sdt4(m, (x, y, sx, sy) => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; p.push([x + sx * r - sx * r * Math.sin(a) * 1, y + sy * r * (1 - Math.cos(a))]); } polaGaris(doc, p); });
        });
        isi(doc, K.ag); sdt4(9, (x, y, sx, sy) => doc.circle(x + sx * 1.2, y + sy * 1.2, 1.2, 'F'));
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    // ---------------- MINIMALIS ----------------
    garis: { nama: 'Garis Tipis', ket: 'Satu garis halus dengan dua aksen tebal', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        garis(doc, K.at, 0.35); doc.rect(10, 10, W - 20, H - 20, 'S');
        kotakIsi(doc, K.u, 10, 8.8, 34, 2.4); kotakIsi(doc, K.u, W - 44, H - 11.2, 34, 2.4);
        kotakIsi(doc, K.a, 10, 8.8, 8, 2.4); kotakIsi(doc, K.a, W - 18, H - 11.2, 8, 2.4);
      } });
    } },
    siku: { nama: 'Siku', ket: 'Hanya empat sudut siku bergaris ganda', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        sdt4(9, (x, y, sx, sy) => {
          const ax = Math.min(x, x + sx * 26), ay = Math.min(y, y + sy * 2.4), by = Math.min(y, y + sy * 26), bx = Math.min(x, x + sx * 2.4);
          kotakIsi(doc, K.u, ax, ay, 26, 2.4); kotakIsi(doc, K.u, bx, by, 2.4, 26);
          garis(doc, K.a, 0.6); doc.line(x + sx * 4.6, y + sy * 4.6, x + sx * 16, y + sy * 4.6); doc.line(x + sx * 4.6, y + sy * 4.6, x + sx * 4.6, y + sy * 16);
        });
      } });
    } },
    bilah: { nama: 'Bilah', ket: 'Bilah warna di atas dan bawah, lega di tengah', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        kotakIsi(doc, K.u, 0, 0, W, 11); kotakIsi(doc, K.a, 0, 11, W, 1.1); kotakIsi(doc, K.u, 0, H - 5, W, 5); kotakIsi(doc, K.a, 0, H - 6.1, W, 1.1);
        isi(doc, K.a); [-9, 0, 9].forEach(d => belah(doc, 148.5 + d, 5.5, d ? 1.5 : 2.4, 'F'));
      } });
    } },
    tepi: { nama: 'Tepi Warna', ket: 'Pita warna di tepi kiri, garis tipis di bawah', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        kotakIsi(doc, K.u, 0, 0, 8, H); kotakIsi(doc, K.a, 8, 0, 1.2, H); kotakIsi(doc, K.u, 9.2, H - 4, W - 9.2, 4);
        isi(doc, K.krem); for (let y = 14; y < H - 8; y += 12) belah(doc, 4, y, 1.6, 'F');
      } });
    } },
    bulat: { nama: 'Lingkaran Lembut', ket: 'Lingkaran pastel di dua sudut, bersih dan ringan', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        [[W - 6, 6, K.u], [6, H - 6, K.a]].forEach(([x, y, c]) => { [46, 36, 26, 17].forEach((r, i) => { isi(doc, campur(c, .93 - i * .05)); doc.circle(x, y, r, 'F'); }); });
        garis(doc, K.at, 0.3); doc.rect(9, 9, W - 18, H - 18, 'S');
      } });
    } },
    titik: { nama: 'Titik-titik', ket: 'Bingkai manik halus mengelilingi halaman', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        isi(doc, K.ag);
        const nx = Math.round((W - 24) / 5), ny = Math.round((H - 24) / 5);
        for (let i = 0; i <= nx; i++) { const x = 12 + i * (W - 24) / nx; doc.circle(x, 10, 0.55, 'F'); doc.circle(x, H - 10, 0.55, 'F'); }
        for (let j = 1; j < ny; j++) { const y = 10 + j * (H - 20) / ny; doc.circle(12, y, 0.55, 'F'); doc.circle(W - 12, y, 0.55, 'F'); }
        sdt4(10, (x, y) => { isi(doc, K.u); doc.circle(x + (x < 100 ? 1.4 : -1.4), y + (y < 100 ? 1.4 : -1.4), 1.6, 'F'); });
      } });
    } },
    dua: { nama: 'Dua Segitiga', ket: 'Segitiga warna di dua sudut berseberangan', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        isi(doc, K.u); poli(doc, [[0, 0], [46, 0], [0, 32]], 'F'); poli(doc, [[W, H], [W - 46, H], [W, H - 32]], 'F');
        isi(doc, K.a); poli(doc, [[0, 0], [30, 0], [0, 21]], 'F'); poli(doc, [[W, H], [W - 30, H], [W, H - 21]], 'F');
        garis(doc, K.at, 0.3); doc.line(56, 8, W - 14, 8); doc.line(14, H - 8, W - 56, H - 8);
      } });
    } },
    // ---------------- MEWAH ----------------
    ratu: { nama: 'Ratu', ket: 'Lima lapis garis dengan roset emas di sudut', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.u, 2.4); doc.rect(6, 6, W - 12, H - 12, 'S'); garis(doc, K.a, 0.8); doc.rect(9, 9, W - 18, H - 18, 'S'); garis(doc, K.u, 0.3); doc.rect(11, 11, W - 22, H - 22, 'S'); garis(doc, K.a, 0.5); doc.rect(13.4, 13.4, W - 26.8, H - 26.8, 'S');
        sdt4(10, (x, y, sx, sy) => { isi(doc, K.krem); doc.circle(x, y, 6, 'F'); isi(doc, K.a); doc.circle(x, y, 5, 'F'); isi(doc, K.u); doc.circle(x, y, 3.7, 'F'); isi(doc, K.krem); bintang(doc, x, y, 2.9, 1.2, 8, -90, 'F'); isi(doc, K.a); doc.circle(x, y, .7, 'F'); });
        [[148.5, 10], [148.5, H - 10], [10, 105], [W - 10, 105]].forEach(([x, y]) => { isi(doc, K.krem); belah(doc, x, y, 3.6, 'F'); isi(doc, K.a); belah(doc, x, y, 2.4, 'F'); isi(doc, K.u); belah(doc, x, y, 1, 'F'); });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    permata: { nama: 'Permata', ket: 'Untaian belah ketupat bak permata di tepi', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.u, 1.2); doc.rect(6, 6, W - 12, H - 12, 'S'); garis(doc, K.at, 0.35); doc.rect(14, 14, W - 28, H - 28, 'S');
        const nx = Math.round((W - 44) / 7.5), ny = Math.round((H - 44) / 7.5);
        for (let i = 0; i <= nx; i++) { const x = 22 + i * (W - 44) / nx; isi(doc, i % 2 ? K.u : K.a); belah(doc, x, 10, 2, 'F'); belah(doc, x, H - 10, 2, 'F'); }
        for (let j = 0; j <= ny; j++) { const y = 22 + j * (H - 44) / ny; isi(doc, j % 2 ? K.u : K.a); belah(doc, 10, y, 2, 'F'); belah(doc, W - 10, y, 2, 'F'); }
        sdt4(10, (x, y) => { isi(doc, K.a); belah(doc, x, y, 5.6, 'F'); isi(doc, K.u); belah(doc, x, y, 3.4, 'F'); isi(doc, K.krem); belah(doc, x, y, 1.3, 'F'); });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    ukiran: { nama: 'Ukiran', ket: 'Pita warna berukir lingkaran emas', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.u);
        kotakIsi(doc, K.krem, 11, 11, W - 22, H - 22);
        garis(doc, K.a, 0.8); doc.rect(11, 11, W - 22, H - 22, 'S'); garis(doc, K.at, 0.3); doc.rect(13.6, 13.6, W - 27.2, H - 27.2, 'S');
        const ring = (x, y, r) => { garis(doc, K.a, 0.5); doc.circle(x, y, r, 'S'); isi(doc, K.a); doc.circle(x, y, r * .3, 'F'); };
        const nx = Math.round((W - 30) / 7), ny = Math.round((H - 30) / 7);
        for (let i = 0; i <= nx; i++) { const x = 15 + i * (W - 30) / nx; ring(x, 5.5, 2.4); ring(x, H - 5.5, 2.4); }
        for (let j = 1; j < ny; j++) { const y = 15 + j * (H - 30) / ny; ring(5.5, y, 2.4); ring(W - 5.5, y, 2.4); }
        sdt4(5.5, (x, y) => ring(x, y, 4));
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    // ---------------- ALAM ----------------
    sulur: { nama: 'Sulur Daun', ket: 'Sulur berdaun melingkar di atas dan bawah', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.at, 0.35); doc.line(12, 26, 12, H - 26); doc.line(W - 12, 26, W - 12, H - 26);
        [[12.5, -1], [H - 12.5, 1]].forEach(([y0, sy]) => {
          const p = []; for (let x = 18; x <= W - 18; x += 2) p.push([x, y0 + 2.2 * Math.sin(x / 9)]);
          garis(doc, K.ag, 0.6); polaGaris(doc, p);
          for (let x = 24, k = 0; x <= W - 24; x += 8.5, k++) {
            const yv = y0 + 2.2 * Math.sin(x / 9);
            isi(doc, k % 2 ? K.a : K.u); daunKecil(doc, x, yv, sy < 0 ? -90 - 52 : 90 + 52, 7, 1.7);
            isi(doc, k % 2 ? K.u : K.a); daunKecil(doc, x + 2.6, yv, sy < 0 ? 52 : -52, 5.4, 1.3);
          }
        });
        isi(doc, K.ag); belah(doc, 12, 24, 2.2, 'F'); belah(doc, W - 12, 24, 2.2, 'F'); belah(doc, 12, H - 24, 2.2, 'F'); belah(doc, W - 12, H - 24, 2.2, 'F');
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    padi: { nama: 'Padi', ket: 'Tangkai padi merunduk di kiri dan kanan', buat(K) {
      return dasarTema(K, { xKiri: 38, latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.at, 0.3); doc.rect(8, 8, W - 16, H - 16, 'S');
        [[19, 1], [W - 19, -1]].forEach(([x0, s]) => {
          const pt = (t) => [x0 + s * t * t * 17, H - 16 - t * 128];
          const p = []; for (let i = 0; i <= 30; i++) p.push(pt(i / 30));
          garis(doc, K.ag, 0.7); polaGaris(doc, p);
          for (let i = 0; i < 6; i++) { const [x, y] = pt(.06 + i * .07); isi(doc, i % 2 ? K.a : K.u); daunKecil(doc, x, y, s > 0 ? -60 - i * 4 : -120 + i * 4, 12 - i * .8, 1.5); }
          for (let i = 0; i < 12; i++) {
            const t = .52 + i * .04, [x, y] = pt(t), [x2, y2] = pt(t + .01), tan = Math.atan2(y2 - y, x2 - x) / RAD;
            isi(doc, i % 2 ? K.a : K.u); daunKecil(doc, x, y, tan - 42 * s, 6, 1.5); daunKecil(doc, x, y, tan + 42 * s, 6, 1.5);
          }
        });
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    gunung: { nama: 'Pegunungan', ket: 'Lapisan pegunungan lembut di tepi bawah', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        kotakIsi(doc, K.u, 0, 0, W, 4); kotakIsi(doc, K.a, 0, 4, W, 1);
        const rk = lcg(17), gunung = (tinggi, warna, n, fase) => { const p = [[0, H]]; for (let i = 0; i <= n; i++) { const x = i * W / n, naik = i % 2 ? 1 : .35 + .3 * ((i * 7 + fase) % 3) / 2; p.push([x, H - tinggi * naik * (.85 + .3 * rk())]); } p.push([W, H]); isi(doc, warna); poli(doc, p, 'F'); };
        gunung(16, campur(K.u, .86), 9, 1); gunung(12, campur(K.u, .72), 12, 2); gunung(7, campur(K.a, .5), 16, 0); kotakIsi(doc, K.u, 0, H - 2.2, W, 2.2);
      } });
    } },
    ombak: { nama: 'Ombak', ket: 'Garis ombak berlapis di tepi atas dan bawah', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        [[H - 5, -1], [5, 1]].forEach(([y0, s]) => { for (let i = 0; i < 5; i++) { garis(doc, i % 2 ? K.a : campur(K.u, i * .12), i === 0 ? 0.9 : 0.5); gelombangGaris(doc, y0 + s * i * 2.6 * -1 * (s < 0 ? 1 : 1), 1.7, 26, i * .18, 0, W); } });
        garis(doc, K.at, 0.3); doc.line(14, 18, 14, H - 18); doc.line(W - 14, 18, W - 14, H - 18);
      } });
    } },
    bambu: { nama: 'Bambu', ket: 'Dua batang bambu beruas berdaun di sisi', buat(K) {
      return dasarTema(K, { xKiri: 36, latar(doc) {
        hamparan(doc, K.krem);
        [[10, 1], [W - 10, -1]].forEach(([x, s]) => {
          for (let y = 4, k = 0; y < H; y += 28, k++) {
            kotakIsi(doc, k % 2 ? K.u : campur(K.u, .12), x - 2.2, y, 4.4, 26); kotakIsi(doc, campur(K.u, .45), x - .8, y + 1, .8, 24);
            kotakIsi(doc, K.a, x - 3, y + 26, 6, 2);
            if (y > 16 && y < H - 30) { isi(doc, k % 2 ? K.a : K.u); daunKecil(doc, x + s * 2, y + 26, s > 0 ? -28 : 208, 15, 1.9); daunKecil(doc, x + s * 2, y + 26, s > 0 ? 12 : 168, 10, 1.6); }
          }
        });
        garisHias(doc, K, 38.5, 78, 219, 148.5);
      } });
    } },
    awan: { nama: 'Langit', ket: 'Awan pastel lembut di sudut, bingkai tipis', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        const awan = (x, y, sk, c) => { isi(doc, c); [[0, 0, 10], [11, -3, 12], [24, 0, 10], [12, 4, 11]].forEach(([dx, dy, r]) => doc.circle(x + dx * sk, y + dy * sk, r * sk, 'F')); };
        awan(10, 12, 1, campur(K.u, .93)); awan(36, 4, .6, campur(K.a, .9)); awan(W - 44, H - 12, 1, campur(K.u, .93)); awan(W - 72, H - 4, .6, campur(K.a, .9));
        garis(doc, K.at, 0.3); doc.rect(8, 8, W - 16, H - 16, 'S');
        isi(doc, K.ag); [[W - 18, 20], [18, H - 20]].forEach(([x, y]) => bintang(doc, x, y, 3.2, 1.3, 4, -90, 'F'));
      } });
    } },
    // ---------------- NUSANTARA ----------------
    tumpal: { nama: 'Tumpal', ket: 'Deretan segitiga tumpal khas kain Nusantara', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        kotakIsi(doc, K.u, 0, 0, W, 7); kotakIsi(doc, K.u, 0, H - 7, W, 7);
        const n = 33, lb = W / n;
        for (let i = 0; i < n; i++) { isi(doc, K.a); poli(doc, [[i * lb, 7], [(i + 1) * lb, 7], [(i + .5) * lb, 14]], 'F'); poli(doc, [[i * lb, H - 7], [(i + 1) * lb, H - 7], [(i + .5) * lb, H - 14]], 'F'); isi(doc, K.krem); poli(doc, [[i * lb + lb * .3, 7], [(i + .7) * lb, 7], [(i + .5) * lb, 10.4]], 'F'); poli(doc, [[i * lb + lb * .3, H - 7], [(i + .7) * lb, H - 7], [(i + .5) * lb, H - 10.4]], 'F'); }
        garis(doc, K.at, 0.3); doc.line(12, 18, 12, H - 18); doc.line(W - 12, 18, W - 12, H - 18);
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    poleng: { nama: 'Poleng', ket: 'Pita kotak-kotak poleng khas Bali', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        const cw = W / 60, ch = H / 42, gel = K.u, trg = campur(K.u, .93);
        const sel = (i, j) => { isi(doc, (i + j) % 2 ? gel : trg); doc.rect(i * cw, j * ch, cw, ch, 'F'); };
        for (let i = 0; i < 60; i++) for (let j = 0; j < 2; j++) { sel(i, j); sel(i, 40 + j); }
        for (let j = 2; j < 40; j++) for (let i = 0; i < 2; i++) { sel(i, j); sel(58 + i, j); }
        garis(doc, K.a, 0.7); doc.rect(2 * cw + 1.2, 2 * ch + 1.2, W - 4 * cw - 2.4, H - 4 * ch - 2.4, 'S');
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    mendung: { nama: 'Mendung', ket: 'Awan bergradasi di sudut ala motif mega mendung', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        [[0, 0], [W, 0], [0, H], [W, H]].forEach(([x, y]) => { [28, 23, 18, 13, 8].forEach((r, i) => { isi(doc, campur(K.u, .78 - i * .14)); doc.circle(x, y, r, 'F'); garis(doc, K.a, 0.3); doc.circle(x, y, r, 'S'); }); });
        garis(doc, K.at, 0.3); doc.rect(11, 11, W - 22, H - 22, 'S');
        garisHias(doc, K, 38.5, 88, 209, 148.5);
      } });
    } },
    // ---------------- SEKOLAH & CERIA ----------------
    buku: { nama: 'Buku Tulis', ket: 'Garis buku tulis, margin, dan lubang spiral', buat(K) {
      return dasarTema(K, { xKiri: 36, latar(doc) {
        hamparan(doc, [255, 255, 255]);
        garis(doc, campur(K.u, .82), 0.2); for (let y = 22; y < H - 10; y += 7) doc.line(0, y, W, y);
        garis(doc, K.a, 0.5); doc.line(24, 0, 24, H); garis(doc, K.at, 0.3); doc.line(25.6, 0, 25.6, H);
        for (let y = 16; y < H - 8; y += 14) { isi(doc, [255, 255, 255]); garis(doc, K.u, 0.5); doc.circle(10, y, 2.2, 'FD'); }
        kotakIsi(doc, K.u, W - 4, 0, 4, H);
      } });
    } },
    grafik: { nama: 'Kertas Grafik', ket: 'Kisi kertas grafik halus dengan bingkai tegas', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        garis(doc, campur(K.u, .9), 0.12); for (let x = 0; x <= W; x += 5) doc.line(x, 0, x, H); for (let y = 0; y <= H; y += 5) doc.line(0, y, W, y);
        garis(doc, campur(K.u, .78), 0.25); for (let x = 0; x <= W; x += 25) doc.line(x, 0, x, H); for (let y = 0; y <= H; y += 25) doc.line(0, y, W, y);
        garis(doc, K.u, 1.4); doc.rect(8, 8, W - 16, H - 16, 'S'); garis(doc, K.a, 0.5); doc.rect(10.5, 10.5, W - 21, H - 21, 'S');
        sdt4(8, (x, y, sx, sy) => { isi(doc, K.a); doc.rect(Math.min(x, x + sx * 5), Math.min(y, y + sy * 5), 5, 5, 'F'); });
      } });
    } },
    selempang: { nama: 'Selempang Sudut', ket: 'Pita diagonal di dua sudut berseberangan', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        const pita = (sx, sy, x, y) => { const P = (a, b) => [x + sx * a, y + sy * b]; isi(doc, K.u); poli(doc, [P(0, 22), P(0, 36), P(36, 0), P(22, 0)], 'F'); isi(doc, K.a); poli(doc, [P(0, 17), P(0, 21), P(21, 0), P(17, 0)], 'F'); poli(doc, [P(0, 37), P(0, 41), P(41, 0), P(37, 0)], 'F'); };
        pita(1, 1, 0, 0); pita(-1, -1, W, H);
        garis(doc, K.at, 0.3); doc.line(52, 8, W - 14, 8); doc.line(14, H - 8, W - 52, H - 8);
      } });
    } },
    bintang: { nama: 'Bintang Prestasi', ket: 'Untaian bintang kecil mengelilingi halaman', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, K.krem);
        garis(doc, K.at, 0.4); doc.rect(12.5, 12.5, W - 25, H - 25, 'S');
        const nx = 21, ny = 14;
        for (let i = 1; i < nx; i++) { const x = 8 + i * (W - 16) / nx; isi(doc, i % 2 ? K.a : K.u); bintang(doc, x, 8, i % 2 ? 2.3 : 1.8, i % 2 ? .9 : .7, 5, -90, 'F'); bintang(doc, x, H - 8, i % 2 ? 2.3 : 1.8, i % 2 ? .9 : .7, 5, -90, 'F'); }
        for (let j = 1; j < ny; j++) { const y = 8 + j * (H - 16) / ny; isi(doc, j % 2 ? K.a : K.u); bintang(doc, 8, y, j % 2 ? 2.3 : 1.8, j % 2 ? .9 : .7, 5, -90, 'F'); bintang(doc, W - 8, y, j % 2 ? 2.3 : 1.8, j % 2 ? .9 : .7, 5, -90, 'F'); }
        sdt4(8, (x, y) => { isi(doc, K.u); bintang(doc, x, y, 6, 2.6, 5, -90, 'F'); isi(doc, K.a); bintang(doc, x, y, 3.4, 1.4, 5, -90, 'F'); });
      } });
    } },
    konfeti: { nama: 'Konfeti', ket: 'Taburan konfeti warna-warni di tepi halaman', buat(K) {
      return dasarTema(K, { latar(doc) {
        hamparan(doc, [255, 255, 255]);
        const rk = lcg(2024), warna = [K.u, K.a, K.s, K.t, K.ag, campur(K.a, .3)];
        let n = 0, coba = 0;
        while (n < 150 && coba++ < 3000) {
          const x = 3 + rk() * (W - 6), y = 3 + rk() * (H - 6);
          if (Math.min(x, W - x, y, H - y) > 15) continue;
          const c = warna[Math.floor(rk() * warna.length)], r = .8 + rk() * 1.5, j = Math.floor(rk() * 3);
          isi(doc, c); if (j === 0) doc.circle(x, y, r, 'F'); else if (j === 1) belah(doc, x, y, r * 1.4, 'F'); else bintang(doc, x, y, r * 1.8, r * .8, 5, -90 + rk() * 72, 'F'); n++;
        }
        garis(doc, K.at, 0.3); doc.rect(17, 17, W - 34, H - 34, 'S');
      } });
    } },
    // ---------------- BINGKAI UNGGAHAN (gambar buatan sendiri, mis. dari Canva) ----------------
    unggah: { nama: 'Bingkai Unggahan', ket: 'Memakai gambar bingkai buatan sendiri (Canva dsb.)', buat(K) {
      return dasarTema(K, { premium: true, K, latar(doc, d) {
        hamparan(doc, [255, 255, 255]);
        const uri = d && d.bingkaiImg;
        if (uri) {
          try { doc.addImage(uri, /^data:image\/png/i.test(uri) ? 'PNG' : (/^data:image\/webp/i.test(uri) ? 'WEBP' : 'JPEG'), 0, 0, W, H); } catch (e) { /* gambar gagal dipasang: pakai bingkai polos */ }
          if (d.bingkaiPanel) panelPudar(doc, d.bingkaiTerang);
        } else {
          garis(doc, K.ag, 1.4); doc.rect(9, 9, W - 18, H - 18, 'S'); garis(doc, K.at, 0.4); doc.rect(12, 12, W - 24, H - 24, 'S');
          doc.setFont('helvetica', 'normal'); doc.setFontSize(8); tinta(doc, K.at); doc.text('(bingkai belum dipilih)', 148.5, H - 15.5, { align: 'center' });
        }
      } });
    } }
  };
  // ---------------- v43z219: BINGKAI PREMIUM (latar krem berpendar, tata letak Premium) ----------------
  const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
  const fondasi = (doc, K) => { const e = campur(K.a, .74), c = campur(K.a, .955); hamparan(doc, e); for (let i = 0; i < 18; i++) { const t = i / 17; isi(doc, mix(e, c, t)); doc.ellipse(148.5, 105, 215 * (1 - t) + 30, 150 * (1 - t) + 20, 'F'); } };
  const premiumTema = (K, latar) => dasarTema(K, { premium: true, K, latar });
  const GAYA_PREMIUM = {
    premiumsiku: { nama: 'Siku Emas Premium', ket: 'Garis tebal warna utama, siku emas tebal di sudut', buat(K) {
      return premiumTema(K, (doc) => {
        fondasi(doc, K);
        garis(doc, K.u, 1.6); doc.rect(5.5, 5.5, W - 11, H - 11, 'S'); garis(doc, K.a, .35); doc.rect(9.5, 9.5, W - 19, H - 19, 'S');
        sdt4(9.5, (x, y, sx, sy) => { const L = 27, t = 2.2; kotakIsi(doc, K.a, Math.min(x, x + sx * L), Math.min(y, y + sy * t), L, t); kotakIsi(doc, K.a, Math.min(x, x + sx * t), Math.min(y, y + sy * L), t, L); isi(doc, K.a); doc.circle(x + sx * (L + 5), y + sy * 1.1, .7, 'F'); doc.circle(x + sx * 1.1, y + sy * (L + 5), .7, 'F'); });
      });
    } },
    konsentris: { nama: 'Cincin Konsentris', ket: 'Bingkai tebal, garis titik emas, cincin melingkar di sudut', buat(K) {
      return premiumTema(K, (doc) => {
        fondasi(doc, K);
        garis(doc, K.u, 2.4); doc.rect(5, 5, W - 10, H - 10, 'S');
        isi(doc, K.a); for (let x = 12; x <= W - 12; x += 3.4) { doc.circle(x, 9.5, .3, 'F'); doc.circle(x, H - 9.5, .3, 'F'); } for (let y = 12; y <= H - 12; y += 3.4) { doc.circle(9.5, y, .3, 'F'); doc.circle(W - 9.5, y, .3, 'F'); }
        sdt4(9.5, (x, y, sx, sy) => { for (let r = 3.2, k = 0; r <= 24; r += 2.4, k++) { garis(doc, k % 2 ? K.at : K.a, k % 2 ? .25 : .4); quarto(doc, x, y, sx, sy, r); } });
      });
    } },
    ganda: { nama: 'Ganda Premium', ket: 'Tiga lapis garis warna utama dan emas, kotak sudut', buat(K) {
      return premiumTema(K, (doc) => {
        fondasi(doc, K);
        garis(doc, K.u, 3); doc.rect(5, 5, W - 10, H - 10, 'S'); garis(doc, K.a, .7); doc.rect(9, 9, W - 18, H - 18, 'S'); garis(doc, K.u, .25); doc.rect(11.2, 11.2, W - 22.4, H - 22.4, 'S');
        sdt4(9, (x, y) => { kotakIsi(doc, K.a, x - 2.6, y - 2.6, 5.2, 5.2); kotakIsi(doc, K.u, x - 1.7, y - 1.7, 3.4, 3.4); kotakIsi(doc, K.a, x - .7, y - .7, 1.4, 1.4); });
      });
    } },
    berlian: { nama: 'Berlian Sudut', ket: 'Berlian emas di sudut dengan garis emas memanjang', buat(K) {
      return premiumTema(K, (doc) => {
        fondasi(doc, K);
        garis(doc, K.u, 1.4); doc.rect(6, 6, W - 12, H - 12, 'S'); garis(doc, K.a, .5); doc.rect(9.5, 9.5, W - 19, H - 19, 'S');
        sdt4(9.5, (x, y, sx, sy) => { garis(doc, K.a, 1.2); doc.line(x + sx * 6, y, x + sx * 32, y); doc.line(x, y + sy * 6, x, y + sy * 32); isi(doc, K.a); belah(doc, x, y, 6.2, 'F'); isi(doc, K.u); belah(doc, x, y, 4, 'F'); isi(doc, K.a); belah(doc, x, y, 1.5, 'F'); });
      });
    } },
    pitaemas: { nama: 'Pita Emas', ket: 'Pita emas lebar di antara dua garis warna utama', buat(K) {
      return premiumTema(K, (doc) => {
        fondasi(doc, K);
        garis(doc, K.u, 1.2); doc.rect(5, 5, W - 10, H - 10, 'S'); garis(doc, K.a, 2.6); doc.rect(9.2, 9.2, W - 18.4, H - 18.4, 'S'); garis(doc, K.u, .3); doc.rect(12, 12, W - 24, H - 24, 'S');
        sdt4(9.2, (x, y) => { isi(doc, K.u); doc.circle(x, y, 2.8, 'F'); isi(doc, K.a); doc.circle(x, y, 1.4, 'F'); });
      });
    } }
  };
  Object.assign(GAYA_BARU, GAYA_PREMIUM);
  // panel pudar di belakang teks agar tulisan tetap terbaca di atas bingkai yang ramai
  function panelPudar(doc, terang) {
    const c = terang ? [20, 20, 28] : [255, 255, 255];
    try { if (doc.GState && doc.setGState) doc.setGState(new doc.GState({ opacity: 0.78 })); } catch (e) { /* abaikan */ }
    isi(doc, c); doc.roundedRect(24, 18, W - 48, H - 36, 5, 5, 'F');
    try { if (doc.GState && doc.setGState) doc.setGState(new doc.GState({ opacity: 1 })); } catch (e) { /* abaikan */ }
  }
  // pengelompokan tema untuk pemilih (semua gaya lama + baru)
  const TEMA_GAYA = {
    asli: 'Desain Asli', premium: 'Premium', elegan: 'Elegan', minimalis: 'Minimalis', mewah: 'Mewah', alam: 'Alam', nusantara: 'Nusantara', modern: 'Modern', sekolah: 'Sekolah & Ceria',
    kklasik: 'Koleksi Klasik', kflora: 'Koleksi Bunga & Daun', knusa: 'Koleksi Nusantara', kgeo: 'Koleksi Geometris', kmewah: 'Koleksi Mewah'
  };
  const GAYA_TEMA = {
    premiumsiku: 'premium', konsentris: 'premium', ganda: 'premium', berlian: 'premium', pitaemas: 'premium',
    klasik: 'elegan', anggun: 'elegan', tirai: 'elegan', lis: 'elegan', tiket: 'elegan', pigura: 'elegan', sudutlengkung: 'elegan', renda: 'elegan', lengkung: 'elegan',
    garis: 'minimalis', siku: 'minimalis', bilah: 'minimalis', tepi: 'minimalis', bulat: 'minimalis', titik: 'minimalis', dua: 'minimalis', modern: 'minimalis',
    kerajaan: 'mewah', artdeco: 'mewah', malam: 'mewah', ratu: 'mewah', permata: 'mewah', ukiran: 'mewah',
    daun: 'alam', bunga: 'alam', sulur: 'alam', padi: 'alam', gunung: 'alam', ombak: 'alam', bambu: 'alam', awan: 'alam',
    batik: 'nusantara', tumpal: 'nusantara', poleng: 'nusantara', mendung: 'nusantara',
    gelombang: 'modern', pita: 'modern', geometri: 'modern', mozaik: 'modern', kristal: 'modern', selempang: 'modern',
    surya: 'sekolah', buku: 'sekolah', grafik: 'sekolah', bintang: 'sekolah', konfeti: 'sekolah'
  };
  // ============================================================================================
  // v43z220 — KOLEKSI BINGKAI: 20 hiasan sudut x 15 lis tepi = 300 desain. Id: "q<sudut><tepi>". Memakai tata letak Premium.
  // Daftar id yang sama divalidasi di sertifikat-lokal.js dan supabase/functions/cbt-api/sertifikat.ts.
  // ============================================================================================
  // jalankan fn pada keempat sisi: s = jarak sepanjang sisi (mm), n = jarak dari tepi kertas ke dalam
  function empatSisi(jarak, awal, fn) {
    [[W, (s, n) => [s, n]], [W, (s, n) => [s, H - n]], [H, (s, n) => [n, s]], [H, (s, n) => [W - n, s]]].forEach(([L, P]) => {
      const bentang = L - 2 * awal, k = Math.max(1, Math.round(bentang / jarak)), d = bentang / k;
      for (let i = 0; i < k; i++) fn(P, awal + i * d, d, i);
    });
  }
  const kotakTepi = (doc, c, n, lw) => { garis(doc, c, lw); doc.rect(n, n, W - 2 * n, H - 2 * n, 'S'); };
  const ruas = (doc, a, b) => doc.line(a[0], a[1], b[0], b[1]);
  const TEPI_Q = {
    ganda(doc, K) { kotakTepi(doc, K.u, 7, 1.6); kotakTepi(doc, K.a, 10.5, .45); },
    lis(doc, K) { kotakTepi(doc, K.u, 6.5, 4.2); kotakTepi(doc, K.a, 10.6, .8); kotakTepi(doc, K.a, 3.4, .5); },
    trio(doc, K) { kotakTepi(doc, K.a, 6, .35); kotakTepi(doc, K.u, 8.6, 1.3); kotakTepi(doc, K.a, 11.2, .35); },
    manik(doc, K) { kotakTepi(doc, K.u, 6, .8); kotakTepi(doc, K.u, 12, .35); isi(doc, K.a); empatSisi(4.6, 9, (P, s, d) => { const p = P(s + d / 2, 9); doc.circle(p[0], p[1], 1.15, 'F'); }); },
    untai(doc, K) { kotakTepi(doc, K.a, 9, .4); empatSisi(7, 9, (P, s, d, i) => { isi(doc, i % 2 ? K.a : K.u); const p = P(s + d / 2, 9); belah(doc, p[0], p[1], i % 2 ? 1.5 : 2.6, 'F'); }); },
    jahit(doc, K) { kotakTepi(doc, K.u, 6, 1.1); garis(doc, K.a, .8); empatSisi(5.5, 10, (P, s, d) => ruas(doc, P(s + d * .18, 10), P(s + d * .82, 10))); },
    alun(doc, K) { empatSisi(8, 9, (P, s, d) => { [[0, K.u, .7], [2.6, K.a, .4]].forEach(([g, c, lw]) => { garis(doc, c, lw); for (let j = 0; j < 8; j++) ruas(doc, P(s + d * j / 8, 7.5 + g + 1.7 * Math.sin(j / 8 * 2 * Math.PI)), P(s + d * (j + 1) / 8, 7.5 + g + 1.7 * Math.sin((j + 1) / 8 * 2 * Math.PI))); }); }); },
    gerigi(doc, K) { kotakTepi(doc, K.a, 12.4, .45); isi(doc, K.u); doc.rect(0, 0, W, 5, 'F'); doc.rect(0, H - 5, W, 5, 'F'); doc.rect(0, 0, 5, H, 'F'); doc.rect(W - 5, 0, 5, H, 'F'); empatSisi(6, 5, (P, s, d) => poli(doc, [P(s, 4.9), P(s + d / 2, 9.4), P(s + d, 4.9)])); },
    dadu(doc, K) { kotakTepi(doc, K.u, 5, .5); kotakTepi(doc, K.u, 11.4, .5); empatSisi(3.2, 6.6, (P, s, d, i) => { isi(doc, i % 2 ? K.a : K.u); poli(doc, [P(s, 6.6), P(s + d, 6.6), P(s + d, 9.8), P(s, 9.8)]); }); },
    dedaunan(doc, K) { kotakTepi(doc, K.a, 9, .35); empatSisi(8.5, 11, (P, s, d) => { [[-1, K.u], [1, K.a]].forEach(([arah, c]) => { isi(doc, c); poli(doc, [P(s + 1, 9), P(s + d * .4, 9 + arah * 2.8), P(s + d * .85, 9 + arah * 3.2), P(s + d * .55, 9 + arah * .9)]); }); }); },
    rantai(doc, K) { empatSisi(5.2, 9, (P, s, d, i) => { garis(doc, i % 2 ? K.a : K.u, .65); const p = P(s + d / 2, 9); doc.circle(p[0], p[1], 3.1, 'S'); }); },
    pita(doc, K) { isi(doc, K.u); doc.rect(0, 0, W, 8, 'F'); doc.rect(0, H - 8, W, 8, 'F'); doc.rect(0, 0, 8, H, 'F'); doc.rect(W - 8, 0, 8, H, 'F'); kotakTepi(doc, K.a, 8.4, 1.1); kotakTepi(doc, K.at, 12, .35); },
    renda(doc, K) { isi(doc, K.u); empatSisi(6.4, 5, (P, s, d) => { const p = P(s + d / 2, 6.4); doc.circle(p[0], p[1], d / 2, 'F'); }); isi(doc, K.u); doc.rect(0, 0, W, 6.4, 'F'); doc.rect(0, H - 6.4, W, 6.4, 'F'); doc.rect(0, 0, 6.4, H, 'F'); doc.rect(W - 6.4, 0, 6.4, H, 'F'); isi(doc, K.a); empatSisi(6.4, 5, (P, s, d) => { const p = P(s + d / 2, 6.6); doc.circle(p[0], p[1], .9, 'F'); }); kotakTepi(doc, K.a, 12.2, .4); },
    sisir(doc, K) { kotakTepi(doc, K.u, 6, 1); garis(doc, K.a, .5); empatSisi(2.6, 7, (P, s, d, i) => ruas(doc, P(s + d / 2, 7), P(s + d / 2, i % 4 ? 9.8 : 12))); },
    rel(doc, K) { kotakTepi(doc, K.u, 6.5, .8); kotakTepi(doc, K.u, 11.5, .8); garis(doc, K.a, 1); empatSisi(7, 11.5, (P, s, d) => { ruas(doc, P(s, 6.5), P(s + d / 2, 11.5)); ruas(doc, P(s + d / 2, 11.5), P(s + d, 6.5)); }); }
  };
  // hiasan sudut: koordinat (a,b) diukur dari pojok kertas ke arah dalam; P memantulkannya ke keempat pojok
  const busurQ = (doc, P, ca, cb, r, a0, a1) => { for (let i = 0; i < 16; i++) { const t = (a0 + (a1 - a0) * i / 16) * RAD, t2 = (a0 + (a1 - a0) * (i + 1) / 16) * RAD; ruas(doc, P(ca + r * Math.cos(t), cb + r * Math.sin(t)), P(ca + r * Math.cos(t2), cb + r * Math.sin(t2))); } };
  const bulatQ = (doc, P, a, b, r, gaya) => { const p = P(a, b); doc.circle(p[0], p[1], r, gaya || 'F'); };
  const belahQ = (doc, P, a, b, s) => { const p = P(a, b); belah(doc, p[0], p[1], s, 'F'); };
  const daunQ = (doc, P, a, b, sdt, pj, lb) => { const c = Math.cos(sdt * RAD), s = Math.sin(sdt * RAD), t = (u, v) => P(a + u * c - v * s, b + u * s + v * c); poli(doc, [t(0, 0), t(pj * .3, lb * .5), t(pj * .65, lb * .45), t(pj, 0), t(pj * .65, -lb * .45), t(pj * .3, -lb * .5)]); };
  const SUDUT_Q = {
    busur(doc, K, P) { isi(doc, K.krem); poli(doc, [P(5, 5), P(24, 5), P(17, 17), P(5, 24)]); [[18, K.u, 1.4], [14.5, K.a, .6], [10, K.u, .9]].forEach(([r, c, lw]) => { garis(doc, c, lw); busurQ(doc, P, 6, 6, r, 0, 90); }); isi(doc, K.a); bulatQ(doc, P, 9.5, 9.5, 2.4); },
    siku(doc, K, P) { isi(doc, K.u); poli(doc, [P(4, 4), P(28, 4), P(28, 8), P(8, 8), P(8, 28), P(4, 28)]); garis(doc, K.a, .9); ruas(doc, P(11, 11), P(24, 11)); ruas(doc, P(11, 11), P(11, 24)); isi(doc, K.a); belahQ(doc, P, 15, 15, 2.8); },
    kipas(doc, K, P) { for (let i = 0; i < 9; i++) { isi(doc, i % 2 ? K.a : K.u); const t = i * 10 * RAD, t2 = (i + 1) * 10 * RAD; poli(doc, [P(4, 4), P(4 + 22 * Math.cos(t), 4 + 22 * Math.sin(t)), P(4 + 22 * Math.cos(t2), 4 + 22 * Math.sin(t2))]); } isi(doc, K.krem); bulatQ(doc, P, 8, 8, 3.2); isi(doc, K.a); bulatQ(doc, P, 8, 8, 1.8); },
    ikal(doc, K, P) { [[K.u, 1.1, false], [K.a, .65, true]].forEach(([c, lw, balik]) => { garis(doc, c, lw); const o = balik ? 3 : 0; let lalu = null; for (let i = 0; i <= 54; i++) { const t = i / 54 * 3 * Math.PI, r = 7.5 - i * .125, a = 20 - o + r * Math.cos(t), b = 10 + o + r * .7 * Math.sin(t); const kini = balik ? [b, a] : [a, b]; if (lalu) ruas(doc, P(lalu[0], lalu[1]), P(kini[0], kini[1])); lalu = kini; } }); isi(doc, K.u); belahQ(doc, P, 9, 9, 3.6); },
    kembang(doc, K, P) { isi(doc, K.a); daunQ(doc, P, 15, 12, -5, 15, 6); daunQ(doc, P, 12, 15, 95, 15, 6); isi(doc, K.u); for (let i = 0; i < 8; i++) { const t = i * 45 * RAD; bulatQ(doc, P, 13 + 5.4 * Math.cos(t), 13 + 5.4 * Math.sin(t), 2.8); } isi(doc, K.a); bulatQ(doc, P, 13, 13, 4); isi(doc, K.krem); bulatQ(doc, P, 13, 13, 1.5); },
    daunan(doc, K, P) { isi(doc, K.u); [10, 45, 80].forEach((s) => daunQ(doc, P, 7, 7, s, s === 45 ? 18 : 23, 7)); isi(doc, K.a); [27, 63].forEach((s) => daunQ(doc, P, 7, 7, s, 17, 5)); bulatQ(doc, P, 8, 8, 2.8); },
    rambat(doc, K, P) { garis(doc, K.u, .8); busurQ(doc, P, 30, 30, 23, 180, 270); isi(doc, K.a); for (let i = 0; i < 5; i++) { const t = (188 + i * 18) * RAD, a = 30 + 23 * Math.cos(t), b = 30 + 23 * Math.sin(t); daunQ(doc, P, a, b, 188 + i * 18 - 40, 6.5, 3.4); daunQ(doc, P, a, b, 188 + i * 18 + 150, 5, 2.6); } isi(doc, K.u); [[9, 28], [28, 9]].forEach(([a, b]) => bulatQ(doc, P, a, b, 1.6)); },
    teratai(doc, K, P) { isi(doc, K.a); [-8, 98].forEach((s) => daunQ(doc, P, 8, 8, s, 19, 6)); isi(doc, K.u); [17, 73].forEach((s) => daunQ(doc, P, 8, 8, s, 20, 7)); isi(doc, K.a); daunQ(doc, P, 8, 8, 45, 22, 9); isi(doc, K.krem); daunQ(doc, P, 12, 12, 45, 10, 3.4); isi(doc, K.u); bulatQ(doc, P, 8.5, 8.5, 3); },
    kawung(doc, K, P) { isi(doc, K.krem); poli(doc, [P(4, 4), P(25, 4), P(25, 25), P(4, 25)]); [[9.5, 9.5], [19.5, 9.5], [9.5, 19.5]].forEach(([a, b]) => { isi(doc, K.u); [45, 135, 225, 315].forEach((s) => daunQ(doc, P, a, b, s, 6.6, 4)); isi(doc, K.a); bulatQ(doc, P, a, b, 1.2); }); garis(doc, K.a, .6); ruas(doc, P(25, 4), P(25, 14.5)); ruas(doc, P(4, 25), P(14.5, 25)); },
    pucuk(doc, K, P) { for (let i = 0; i < 3; i++) { isi(doc, i % 2 ? K.a : K.u); const a = 4 + i * 8; poli(doc, [P(a, 4), P(a + 8, 4), P(a + 4, 17 - i * 3)]); poli(doc, [P(4, a), P(4, a + 8), P(17 - i * 3, a + 4)]); } isi(doc, K.a); belahQ(doc, P, 15, 15, 3.4); },
    parang(doc, K, P) { for (let i = 0; i < 4; i++) { isi(doc, i % 2 ? K.a : K.u); const r = 10 + i * 5.4; poli(doc, [P(r, 4), P(r + 3.4, 4), P(4, r + 3.4), P(4, r)]); } isi(doc, K.u); poli(doc, [P(4, 4), P(11, 4), P(4, 11)]); },
    catur(doc, K, P) { for (let i = 0; i < 5; i++) for (let j = 0; j < 5 - i; j++) { isi(doc, (i + j) % 2 ? K.krem : ((i % 2) ? K.a : K.u)); poli(doc, [P(4 + i * 4.4, 4 + j * 4.4), P(8.4 + i * 4.4, 4 + j * 4.4), P(8.4 + i * 4.4, 8.4 + j * 4.4), P(4 + i * 4.4, 8.4 + j * 4.4)]); } },
    prisma(doc, K, P) { isi(doc, K.u); poli(doc, [P(0, 0), P(34, 0), P(0, 24)]); isi(doc, K.a); poli(doc, [P(0, 24), P(34, 0), P(25, 0), P(0, 17)]); isi(doc, K.s); poli(doc, [P(0, 0), P(18, 0), P(0, 28)]); isi(doc, K.u); poli(doc, [P(0, 0), P(13, 0), P(0, 13)]); },
    persegi(doc, K, P) { [[K.u, 4, 15], [K.a, 10, 12], [K.u, 17, 9]].forEach(([c, a, s], i) => { garis(doc, c, i ? .8 : 1.4); [[0, 0], [s, 0], [s, s], [0, s]].forEach((q, j, arr) => { const r = arr[(j + 1) % 4]; ruas(doc, P(a + q[0], a + q[1]), P(a + r[0], a + r[1])); }); }); isi(doc, K.a); poli(doc, [P(7, 7), P(12, 7), P(12, 12), P(7, 12)]); },
    segienam(doc, K, P) { [[11, 11, 6.4, K.u], [22.4, 9.4, 4.4, K.a], [9.4, 22.4, 4.4, K.a], [19.6, 19.6, 3, K.u]].forEach(([a, b, r, c]) => { const t = (q) => { const p = []; for (let i = 0; i < 6; i++) p.push(P(a + q * Math.cos(i * 60 * RAD), b + q * Math.sin(i * 60 * RAD))); return p; }; isi(doc, c); poli(doc, t(r)); isi(doc, K.krem); poli(doc, t(r * .55)); isi(doc, c); poli(doc, t(r * .25)); }); },
    bintik(doc, K, P) { for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) { isi(doc, (i + j) % 2 ? K.a : K.u); bulatQ(doc, P, 7 + i * 4.3, 7 + j * 4.3, 1.8 - (i + j) * .18); } },
    intan(doc, K, P) { [[12, 12, 8], [23.5, 9, 3.6], [9, 23.5, 3.6]].forEach(([a, b, s]) => { isi(doc, K.u); belahQ(doc, P, a, b, s); isi(doc, K.a); belahQ(doc, P, a, b, s * .68); isi(doc, K.krem); belahQ(doc, P, a, b, s * .3); }); isi(doc, K.a); belahQ(doc, P, 30, 9, 1.4); belahQ(doc, P, 9, 30, 1.4); },
    sinar(doc, K, P) { for (let i = 0; i <= 8; i++) { const t = i * 11.25 * RAD, r = i % 2 ? 19 : 28; garis(doc, i % 2 ? K.a : K.u, i % 2 ? .6 : 1); ruas(doc, P(7, 7), P(7 + r * Math.cos(t), 7 + r * Math.sin(t))); } isi(doc, K.u); bulatQ(doc, P, 8, 8, 5); isi(doc, K.a); bulatQ(doc, P, 8, 8, 3.2); },
    medalion(doc, K, P) { isi(doc, K.krem); bulatQ(doc, P, 13, 13, 10); garis(doc, K.u, 1.3); bulatQ(doc, P, 13, 13, 10, 'S'); garis(doc, K.a, .5); bulatQ(doc, P, 13, 13, 7.6, 'S'); isi(doc, K.a); for (let i = 0; i < 12; i++) bulatQ(doc, P, 13 + 8.8 * Math.cos(i * 30 * RAD), 13 + 8.8 * Math.sin(i * 30 * RAD), .6); isi(doc, K.u); const p = P(13, 13); bintang(doc, p[0], p[1], 5.6, 2.4, 8, -90, 'F'); },
    gemintang(doc, K, P) { [[12, 12, 8, K.u], [25, 10, 4, K.a], [10, 25, 4, K.a], [22, 21, 2.4, K.u], [33, 8.5, 2, K.u], [8.5, 33, 2, K.u]].forEach(([a, b, r, c]) => { isi(doc, c); const p = P(a, b); bintang(doc, p[0], p[1], r, r * .42, 5, -90, 'F'); }); }
  };
  const NAMA_SUDUT_Q = { busur: ['Busur', 'kklasik'], siku: ['Siku', 'kklasik'], kipas: ['Kipas', 'kklasik'], ikal: ['Ikal', 'kklasik'], kembang: ['Kembang', 'kflora'], daunan: ['Daun', 'kflora'], rambat: ['Rambat', 'kflora'], teratai: ['Teratai', 'kflora'], kawung: ['Kawung', 'knusa'], pucuk: ['Pucuk Rebung', 'knusa'], parang: ['Parang', 'knusa'], catur: ['Poleng', 'knusa'], prisma: ['Segitiga', 'kgeo'], persegi: ['Persegi', 'kgeo'], segienam: ['Segi Enam', 'kgeo'], bintik: ['Bintik', 'kgeo'], intan: ['Intan', 'kmewah'], sinar: ['Sinar', 'kmewah'], medalion: ['Medalion', 'kmewah'], gemintang: ['Gemintang', 'kmewah'] };
  const NAMA_TEPI_Q = { ganda: 'Garis Ganda', lis: 'Lis Tebal', trio: 'Tiga Garis', manik: 'Manik', untai: 'Untai Intan', jahit: 'Jahitan', alun: 'Alun', gerigi: 'Gerigi', dadu: 'Kotak Selang', dedaunan: 'Rangkai Daun', rantai: 'Rantai', pita: 'Pita Warna', renda: 'Renda', sisir: 'Sisir', rel: 'Rel' };
  Object.keys(NAMA_SUDUT_Q).forEach((s) => Object.keys(NAMA_TEPI_Q).forEach((t) => {
    const id = 'q' + s + t, nm = NAMA_SUDUT_Q[s][0];
    GAYA_TAMBAHAN[id] = { nama: nm + ' · ' + NAMA_TEPI_Q[t], ket: 'Sudut ' + nm.toLowerCase() + ', tepi ' + NAMA_TEPI_Q[t].toLowerCase(), buat(K) {
      return dasarTema(K, { premium: true, K, latar(doc) {
        isi(doc, campur(K.a, .94)); doc.rect(0, 0, W, H, 'F');
        TEPI_Q[t](doc, K);
        [(a, b) => [a, b], (a, b) => [W - a, b], (a, b) => [a, H - b], (a, b) => [W - a, H - b]].forEach((P) => SUDUT_Q[s](doc, K, P));
      } });
    } };
    GAYA_TEMA[id] = NAMA_SUDUT_Q[s][1];
  }));
  Object.assign(GAYA_BARU, GAYA_TAMBAHAN);
  Object.assign(GAYA, GAYA_BARU);

  // ---------------- DESAIN ASLI: digambar oleh mesin kanvas sertifikat-gambar.js (tidak diubah) ----------------
  const ASLI = { aslikerajaan: 'kerajaan', aslideco: 'deco', aslicincin: 'cincin', asligelombang: 'gelombang', aslidamask: 'damask', aslisinar: 'sinar' };
  const NAMA_ASLI = { aslikerajaan: 'Kerajaan (ukiran sudut)', aslideco: 'Art Deco (kipas)', aslicincin: 'Cincin konsentris', asligelombang: 'Gelombang guilloche', aslidamask: 'Damask klasik', aslisinar: 'Sinar mewah' };
  Object.keys(ASLI).forEach((id) => { GAYA[id] = Object.assign({}, GAYA.klasik, { nama: NAMA_ASLI[id], ket: 'Desain asli' }); GAYA_TEMA[id] = 'asli'; });

  const _cacheTema = {};
  function uraiDesain(id) {
    const s = String(id || '');
    if (TEMA[s]) return { legacy: true, id: s };
    const m = /^([a-z]+)-([a-z]+|x\d{1,6})$/.exec(s);
    if (m && GAYA[m[1]] && (PALET[m[2]] || m[2] === 'kustom' || /^x\d{1,6}$/.test(m[2]))) return { legacy: false, gaya: m[1], palet: m[2], id: s };
    return null;
  }
  function ambilTema(id, warna) {
    if (TEMA[id]) return TEMA[id];
    const u = uraiDesain(id); if (!u) return TEMA.emas;
    const w = u.palet === 'kustom' ? { u: warna && warna.u, a: warna && warna.a } : null;
    const kunci = u.id + (w ? '|' + w.u + '|' + w.a : '');
    return _cacheTema[kunci] || (_cacheTema[kunci] = GAYA[u.gaya].buat(warnaPalet(u.palet, w)));
  }
  function namaDesain(id, warna) {
    const u = uraiDesain(id); if (!u) return String(id || '');
    if (u.legacy) return (DESAIN_INFO[u.id] || {}).nama || u.id;
    return GAYA[u.gaya].nama + ' · ' + (u.palet === 'kustom' ? 'Warna Kustom' : (PALET[u.palet] ? PALET[u.palet].nama : 'Acak #' + u.palet.slice(1)));
  }
  // v43z219: 'unggah' (Bingkai Unggahan) tidak ikut daftar gaya biasa; ia dipilih lewat daftar "Bingkai Unggahan Saya"
  const infoGaya = () => Object.keys(GAYA).filter(k => k !== 'unggah').map(k => ({ id: k, nama: GAYA[k].nama, ket: GAYA[k].ket, tema: GAYA_TEMA[k] || 'modern' }));
  const infoTema = () => Object.keys(TEMA_GAYA).map(k => ({ id: k, nama: TEMA_GAYA[k] }));
  const infoHuruf = () => Object.keys(HURUF).map(k => ({ id: k, nama: HURUF[k].nama, grup: 'bawaan' }))
    .concat(typeof SertifikatFont !== 'undefined' && SertifikatFont.KATALOG ? SertifikatFont.KATALOG.map(h => ({ id: h.id, nama: h.nama, grup: h.grup })) : []);
  const infoHiasan = () => Object.keys(HIASAN).map(k => ({ id: k, nama: HIASAN[k] }));
  const paletAcakInfo = (n) => { const q = paletAcak('x' + n); return { u: rgbHex(q.u), a: rgbHex(q.a) }; };
  const infoPalet = () => Object.keys(PALET).map(k => ({ id: k, nama: PALET[k].nama, u: rgbHex(PALET[k].u), a: rgbHex(PALET[k].a) }));

  // ---------------- isi sertifikat ----------------
  function bagi(doc, str, lebar) { return doc.splitTextToSize(str, lebar); }

  function gambarGambar(doc, uri, x, y, kotakW, kotakH, ratakanKiri) {
    if (!uri) return false;
    try {
      const fmt = /^data:image\/png/i.test(uri) ? 'PNG' : (/^data:image\/webp/i.test(uri) ? 'WEBP' : 'JPEG');
      let w = kotakW, h = kotakH;
      try { const ip = doc.getImageProperties(uri); const rasio = ip.width / ip.height; if (kotakW / kotakH > rasio) { h = kotakH; w = h * rasio; } else { w = kotakW; h = w / rasio; } } catch (e) { /* ukuran bawaan */ }
      doc.addImage(uri, fmt, ratakanKiri ? x : x + (kotakW - w) / 2, y + (kotakH - h) / 2, w, h);
      return true;
    } catch (e) { return false; }
  }

  // ---------------- v43z188: hiasan penghargaan (pengganti medali bawaan) ----------------
  function laurelDi(doc, cx, cy, R, C) {
    [1, -1].forEach((s) => {
      for (let i = 0; i < 9; i++) {
        const a = (s > 0 ? 70 - i * 15 : 110 + i * 15) * RAD, Rr = R * 1.42;
        const x = cx + Rr * Math.cos(a), y = cy + Rr * Math.sin(a), tan = (a / RAD) + (s > 0 ? 90 : -90);
        isi(doc, i % 2 ? C.tepi : C.tepiGelap); daunKecil(doc, x, y, tan - 28, R * .55, R * .16);
        isi(doc, i % 2 ? C.tepiGelap : C.tepi); daunKecil(doc, x, y, tan + 28, R * .55, R * .16);
      }
    });
  }
  function segelLilin(doc, cx, cy, R, C, peringkat) {
    isi(doc, C.pitaGelap);
    poli(doc, [[cx - .5 * R, cy + .4 * R], [cx - .15 * R, cy + .6 * R], [cx - .45 * R, cy + 1.9 * R], [cx - .7 * R, cy + 1.5 * R], [cx - 1 * R, cy + 1.7 * R]]);
    poli(doc, [[cx + .5 * R, cy + .4 * R], [cx + .15 * R, cy + .6 * R], [cx + .45 * R, cy + 1.9 * R], [cx + .7 * R, cy + 1.5 * R], [cx + 1 * R, cy + 1.7 * R]]);
    isi(doc, C.pita); for (let i = 0; i < 24; i++) { const a = i * 15 * RAD; doc.circle(cx + R * .93 * Math.cos(a), cy + R * .93 * Math.sin(a), R * .17, 'F'); }
    doc.circle(cx, cy, R * .93, 'F');
    garis(doc, C.tepi, 0.55); doc.circle(cx, cy, R * .74, 'S'); garis(doc, campur(C.tepi, .4), 0.25); doc.circle(cx, cy, R * .66, 'S');
    isi(doc, C.tepi);
    if (peringkat > 0) { doc.setFont('times', 'bold'); doc.setFontSize(R * 3.2); tinta(doc, C.tepi); doc.text(String(peringkat), cx, cy + R * .34, { align: 'center' }); }
    else bintang(doc, cx, cy, R * .5, R * .21, 5, -90, 'F');
  }
  function hiasan(doc, cx, cy, R, C, peringkat, jenis) {
    if (jenis === 'segel') { segelLilin(doc, cx, cy, R, C, peringkat); return; }
    if (jenis === 'tanpa') {
      garis(doc, C.garis, 0.5); doc.line(cx - 38, cy, cx - 6, cy); doc.line(cx + 6, cy, cx + 38, cy);
      isi(doc, C.tepi); belah(doc, cx, cy, 3.2, 'F'); isi(doc, C.pita); belah(doc, cx, cy, 1.6, 'F'); return;
    }
    if (jenis === 'laurel') { laurelDi(doc, cx, cy, R, C); medali(doc, cx, cy, R * .86, C, peringkat); return; }
    if (jenis === 'laurelpita') {   // v43z219: medali emas berisi warna utama, karangan laurel emas, pita warna utama
      const u = C.u || C.pitaGelap, C2 = Object.assign({}, C, { pita: u, pitaGelap: gelap(u, .7), isi: u, tepiGelap: [255, 244, 214] });
      laurelDi(doc, cx, cy, R, C); medali(doc, cx, cy, R * .9, C2, peringkat); return;
    }
    if (jenis === 'pita') {
      isi(doc, C.pitaGelap); poli(doc, [[cx - 37, cy + R * .45], [cx - 28, cy + R * .45], [cx - 28, cy + R * 1.35], [cx - 37, cy + R * 1.35], [cx - 32.5, cy + R * .9]]);
      poli(doc, [[cx + 37, cy + R * .45], [cx + 28, cy + R * .45], [cx + 28, cy + R * 1.35], [cx + 37, cy + R * 1.35], [cx + 32.5, cy + R * .9]]);
      isi(doc, C.pita); doc.rect(cx - 30, cy + R * .3, 60, R * 1.2, 'F');
      garis(doc, C.tepi, 0.35); doc.line(cx - 30, cy + R * .5, cx + 30, cy + R * .5); doc.line(cx - 30, cy + R * 1.3, cx + 30, cy + R * 1.3);
      medali(doc, cx, cy - 2, R * .9, C, peringkat); return;
    }
    if (jenis === 'bintang') {
      medali(doc, cx, cy, R, C, peringkat);
      isi(doc, C.tepi); [[-21, 4.8, -.05], [-29, 3.3, .2], [21, 4.8, -.05], [29, 3.3, .2]].forEach(([dx, r, dy]) => bintang(doc, cx + dx, cy + dy * R, r, r * .42, 5, -90, 'F'));
      return;
    }
    medali(doc, cx, cy, R, C, peringkat);
  }

  const HURUF = {
    klasik: { nama: 'Klasik (Times)', j: ['times', 'bold'], n: ['times', 'bolditalic'], u: ['times', 'normal'], d: ['times', 'italic'], jsp: 1.4, us: 14 },
    modern: { nama: 'Modern (Helvetica)', j: ['helvetica', 'bold'], n: ['helvetica', 'bolditalic'], u: ['helvetica', 'normal'], d: ['helvetica', 'normal'], jsp: 1.8, us: 12.5 },
    anggun: { nama: 'Anggun (Miring)', j: ['times', 'normal'], n: ['times', 'italic'], u: ['times', 'italic'], d: ['times', 'italic'], jsp: 2.6, us: 14 },
    // v43z219: huruf Premium (disematkan lewat sertifikat-font.js). ns = ukuran nama, pus = ukuran uraian pada tata letak Premium
    playfair: { nama: 'Klasik (Playfair Display)', j: ['playfair', 'bold'], n: ['playfair', 'bolditalic'], u: ['playfair', 'normal'], d: ['playfair', 'italic'], sub: ['playfair', 'bold'], lbl: ['playfair', 'normal'], lblB: ['playfair', 'bold'], jsp: 1.6, tsp: 1.6, us: 12.5, pus: 10.6, ns: 40 },
    montserrat: { nama: 'Modern (Montserrat)', j: ['montserrat', 'bold'], n: ['playfair', 'bolditalic'], u: ['montserrat', 'normal'], d: ['playfair', 'italic'], sub: ['montserrat', 'bold'], lbl: ['montserrat', 'normal'], lblB: ['montserrat', 'bold'], jsp: 1.3, tsp: 1.3, us: 11, pus: 9.4, ns: 40 },
    skrip: { nama: 'Klasik Skrip (Playfair + Great Vibes)', j: ['playfair', 'bold'], n: ['vibes', 'normal'], u: ['playfair', 'normal'], d: ['playfair', 'italic'], sub: ['playfair', 'bold'], lbl: ['playfair', 'normal'], lblB: ['playfair', 'bold'], jsp: 1.6, tsp: 1.6, us: 12.5, pus: 10.6, ns: 54 },
    skrip2: { nama: 'Klasik Skrip (Playfair + Sacramento)', j: ['playfair', 'bold'], n: ['sacramento', 'normal'], u: ['playfair', 'normal'], d: ['playfair', 'italic'], sub: ['playfair', 'bold'], lbl: ['playfair', 'normal'], lblB: ['playfair', 'bold'], jsp: 1.6, tsp: 1.6, us: 12.5, pus: 10.6, ns: 56 }
  };
  // bila berkas huruf sematan tidak termuat, pakai huruf bawaan PDF agar sertifikat tetap tercetak
  const HURUF_CADANGAN = { playfair: ['times', null], montserrat: ['helvetica', null], vibes: ['times', 'italic'], sacramento: ['times', 'italic'] };
  function hurufDari(id) {
    // v43z220: huruf tambahan "g-<nama>": dipakai untuk nama siswa (serif & dekoratif juga untuk judul); selama belum terunduh memakai Playfair
    const x = typeof SertifikatFont !== 'undefined' && SertifikatFont.info ? SertifikatFont.info(id) : null;
    if (x) {
      const P0 = HURUF.playfair;
      if (!SertifikatFont.termuat(id)) return P0;
      const f = [id, 'normal'], judul = x.grup === 'serif' || x.grup === 'dekoratif';
      return Object.assign({}, P0, { n: f, j: judul ? f : P0.j, ns: x.grup === 'skrip' ? 50 : 38 });
    }
    const h = HURUF[id] || HURUF.klasik;
    if (typeof SertifikatFont !== 'undefined' && SertifikatFont.siap) return h;
    const f = (a) => { if (!a) return a; const t = HURUF_CADANGAN[a[0]]; return t ? [t[0], t[1] || a[1]] : a; };
    return Object.assign({}, h, { j: f(h.j), n: f(h.n), u: f(h.u), d: f(h.d), sub: f(h.sub), lbl: f(h.lbl), lblB: f(h.lblB) });
  }
  const HIASAN = { medali: 'Medali + pita', segel: 'Segel lilin', laurel: 'Karangan laurel', pita: 'Pita spanduk', bintang: 'Medali + bintang', tanpa: 'Tanpa hiasan', laurelpita: 'Medali premium + laurel' };
  function isiSertifikat(doc, d, T) {
    const Hf = hurufDari(d.huruf);
    const cx = T.cx, C = T.medal;
    const teksD = T.teks;
    // baris sekolah
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); tinta(doc, T.aksen);
    const namaSekolah = aman((d.sekolah && d.sekolah.nama) || '').toUpperCase();
    teksSpasi(doc, namaSekolah, cx, T.judulY - 21, 1.3);
    // v43z211: baris kop program (di atas nama sekolah) + logo Tut Wuri Handayani & sekolah (bila dimuat)
    const kopTeks = aman(d.kop || (d.program ? 'Program ' + d.program + ' Kelas 9' : '')).trim();
    if (kopTeks && T.judulY < 60) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); tinta(doc, campur(T.aksen, .1)); teksSpasi(doc, kopTeks.toUpperCase(), cx, T.judulY - 28.2, 0.8); }
    if (d.logo && d.logoData) {
      let kopHalf = 0;
      if (kopTeks && T.judulY < 60) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); kopHalf = doc.getTextWidth(kopTeks.toUpperCase()) / 2 + kopTeks.length * 0.3 + 6; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      const lw = Math.min(104, Math.max(52, doc.getTextWidth(namaSekolah) / 2 + 16, kopHalf));
      if (d.logoData.tutwuri) gambarGambar(doc, d.logoData.tutwuri, cx - lw - 14, T.judulY - 35.5, 14, 14);
      if (d.logoData.sekolah) gambarGambar(doc, d.logoData.sekolah, cx + lw, T.judulY - 35.5, 14, 14);
    }
    // judul
    doc.setFont(Hf.j[0], Hf.j[1]); const judul = aman(d.judul || 'SERTIFIKAT');
    let uj = 36; doc.setFontSize(uj);
    const lebarJudul = (s) => Array.from(s).reduce((a, c) => a + doc.getTextWidth(c) + Hf.jsp, 0);
    while (lebarJudul(judul) > 200 && uj > 20) { uj -= 1; doc.setFontSize(uj); }
    tinta(doc, T.judulWarna); teksSpasi(doc, judul, cx, T.judulY, Hf.jsp);
    // kategori / peringkat
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); tinta(doc, T.aksen);
    const sub = (d.peringkat > 0 ? 'PERINGKAT ' + d.peringkat + '  -  ' : '') + aman(d.kategoriNama || '').toUpperCase();
    const ySub = T.judulY + (T.subOff || 9.5);
    teksSpasi(doc, sub, cx, ySub, 0.9);
    // diberikan kepada
    doc.setFont(Hf.d[0], Hf.d[1]); doc.setFontSize(13); tinta(doc, teksD);
    const yDib = ySub + 14.5; doc.text('Diberikan kepada:', cx, yDib, { align: 'center' });
    // nama siswa
    const nama = aman(d.nama || '').trim();
    doc.setFont(Hf.n[0], Hf.n[1]); const un = muatKan(doc, nama, 205, Hf.ns || 40, 22);
    tinta(doc, T.namaWarna); const yNama = yDib + 18;
    doc.text(nama, cx, yNama, { align: 'center' });
    const lebarNama = Math.min(215, Math.max(90, doc.getTextWidth(nama) + 24));
    garis(doc, T.aksen, 0.6); doc.line(cx - lebarNama / 2, yNama + 3.4, cx + lebarNama / 2, yNama + 3.4);
    garis(doc, campur(T.aksen, .55), 0.25); doc.line(cx - lebarNama / 2 + 12, yNama + 4.9, cx + lebarNama / 2 - 12, yNama + 4.9);
    // kelas
    const ket = [d.kelas ? 'Kelas ' + aman(d.kelas) : '', d.nisn ? 'NISN ' + aman(d.nisn) : ''].filter(Boolean).join('   |   ');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); tinta(doc, teksD);
    const yKet = yNama + 11; if (ket) doc.text(ket, cx, yKet, { align: 'center' });
    // uraian
    doc.setFont(Hf.u[0], Hf.u[1]); doc.setFontSize(Hf.us); tinta(doc, teksD);
    const baris = bagi(doc, aman(d.uraian || ''), 184), yU = yKet + 10.5;
    baris.slice(0, 4).forEach((b, i) => doc.text(b, cx, yU + i * 6.8, { align: 'center' }));

    // medali di tengah bawah
    hiasan(doc, cx, 168, 12.5, C, d.peringkat, d.hiasan);

    // blok tanda tangan
    const sx = T.sx, p = d.penandatangan || {}, kota = aman((d.sekolah && d.sekolah.kota) || '');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); tinta(doc, teksD);
    doc.text((kota ? kota + ', ' : '') + aman(d.tanggalTeks || ''), sx, 150.5, { align: 'center' });
    if (p.jabatan) { doc.setFontSize(10.5); doc.text(aman(p.jabatan), sx, 156, { align: 'center' }); }
    const adaTtd = gambarGambar(doc, d.ttd, sx - 25, 157.5, 50, 20);
    if (d.cap && d.cap.mode === 'unggah' && d.cap.img) gambarGambar(doc, d.cap.img, sx - 46, 154, 30, 30);
    else if (!d.cap || d.cap.mode !== 'tanpa') capOtomatis(doc, sx - 31, 169, 13.5, d);
    // ulangi gambar ttd di atas cap agar tinta ttd tetap terbaca
    if (adaTtd) gambarGambar(doc, d.ttd, sx - 25, 157.5, 50, 20);
    doc.setFont('helvetica', 'bold'); const namaP = aman(p.nama || '');
    muatKan(doc, namaP, 66, 11.5, 8); tinta(doc, [30, 34, 44]);
    doc.text(namaP, sx, 182.5, { align: 'center' });
    const lp = Math.min(70, doc.getTextWidth(namaP)); garis(doc, [30, 34, 44], 0.35); doc.line(sx - lp / 2, 183.8, sx + lp / 2, 183.8);
    if (p.nip) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); tinta(doc, teksD); doc.text(aman((p.labelNip || 'NIP') + '. ' + p.nip), sx, 188.6, { align: 'center' }); }

    // kiri bawah: nomor & tahun pelajaran
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.6); tinta(doc, campur(teksD, .15));
    if (d.tahunAjaran) doc.text('Tahun Pelajaran ' + aman(d.tahunAjaran), T.xKiri, 183);
    if (d.nomor) doc.text('No. ' + aman(d.nomor), T.xKiri, 188);
  }

  // ---------------- v43z219: tata letak PREMIUM (kop berlogo di sudut, judul emas timbul, nama besar, medali laurel, label peringkat) ----------------
  function isiPremium(doc, d, T) {
    const Hf = hurufDari(d.huruf), K = T.K, cx = 148.5, C = T.medal;
    const lbl = Hf.lbl || ['helvetica', 'normal'], lblB = Hf.lblB || ['helvetica', 'bold'], subF = Hf.sub || lblB;
    const set = (f, u, w) => { doc.setFont(f[0], f[1]); doc.setFontSize(u); tinta(doc, w); };
    const emas = gelap(K.a, .94), teksD = T.teks;
    const adaFont = typeof SertifikatFont !== 'undefined' && SertifikatFont.keluarga(lblB[0]);
    // kop: nama sekolah, program, garis hias, logo di sudut
    const sek = aman((d.sekolah && d.sekolah.nama) || '').toUpperCase();
    set(lblB, 12, T.namaWarna); teksSpasi(doc, sek, cx, 27.2, 1.5);
    const kop = aman(d.kop || (d.program ? 'Program ' + d.program + ' Kelas 9' : '')).trim();
    if (kop) { set(lbl, 7.2, campur(teksD, .1)); teksSpasi(doc, kop, cx, 32.8, 0.35); }
    garis(doc, K.ag, .4); doc.line(103, 38.6, 141, 38.6); doc.line(156, 38.6, 194, 38.6);
    isi(doc, K.ag); belah(doc, cx, 38.6, 1.7, 'F'); belah(doc, cx - 6, 38.6, .8, 'F'); belah(doc, cx + 6, 38.6, .8, 'F');
    if (d.logo && d.logoData) {
      if (d.logoData.tutwuri) gambarGambar(doc, d.logoData.tutwuri, 31, 22, 17, 17);
      if (d.logoData.sekolah) gambarGambar(doc, d.logoData.sekolah, 249, 22, 17, 17);
    }
    // judul emas timbul (bayangan + kilap + emas)
    const judul = aman(d.judul || 'SERTIFIKAT'), sp = Hf.tsp || 1.4, yJ = 61.5;
    doc.setFont(Hf.j[0], Hf.j[1]); let uj = 64; doc.setFontSize(uj);
    const lj = (t) => Array.from(t).reduce((a, c) => a + doc.getTextWidth(c) + sp, -sp);
    while (lj(judul) > 168 && uj > 26) { uj -= 1; doc.setFontSize(uj); }
    tinta(doc, gelap(K.a, .5)); teksSpasi(doc, judul, cx + .35, yJ + .55, sp);
    tinta(doc, campur(K.a, .62)); teksSpasi(doc, judul, cx - .2, yJ - .28, sp);
    tinta(doc, emas); teksSpasi(doc, judul, cx, yJ, sp);
    // kategori
    const kat = aman(d.kategoriNama || '').toUpperCase();
    set(subF, 12, T.namaWarna); let us = 12;
    while (Array.from(kat).reduce((a, c) => a + doc.getTextWidth(c) + 1.7, 0) > 190 && us > 8) { us -= .5; doc.setFontSize(us); }
    teksSpasi(doc, kat, cx, 71.3, 1.7);
    set(Hf.d, 9.5, teksD); doc.text('diberikan kepada', cx, 82, { align: 'center' });
    // nama + garis hias
    const nama = aman(d.nama || '').trim(), yN = 103;
    doc.setFont(Hf.n[0], Hf.n[1]); muatKan(doc, nama, 200, Hf.ns || 40, 22); tinta(doc, T.namaWarna);
    doc.text(nama, cx, yN, { align: 'center' });
    const lN = Math.min(150, Math.max(104, doc.getTextWidth(nama) + 16));
    garis(doc, K.ag, .5); doc.line(cx - lN / 2, yN + 6.6, cx - 3.4, yN + 6.6); doc.line(cx + 3.4, yN + 6.6, cx + lN / 2, yN + 6.6);
    isi(doc, K.ag); belah(doc, cx, yN + 6.6, 1.4, 'F');
    const ket = [d.nisn ? 'NISN ' + aman(d.nisn) : '', d.kelas ? 'Kelas ' + aman(d.kelas) : ''].filter(Boolean).join(adaFont ? '  \u2022  ' : '  |  ');
    if (ket) { set(lblB, 9, T.namaWarna); doc.text(ket, cx, 116.3, { align: 'center' }); }
    // uraian
    set(Hf.u, Hf.pus || 10.5, teksD);
    bagi(doc, aman(d.uraian || ''), 170).slice(0, 4).forEach((b, i) => doc.text(b, cx, 125.6 + i * 6.4, { align: 'center' }));
    // medali + label peringkat
    hiasan(doc, cx, 165.5, 11.2, C, d.peringkat, d.hiasan);
    if (d.peringkat > 0 && d.hiasan !== 'tanpa') { set(lblB, 6.6, K.ag); teksSpasi(doc, 'PERINGKAT ' + d.peringkat, cx, 191.2, .8); }
    // tanggal, tanda tangan, cap
    const sx = 233.5, p = d.penandatangan || {}, kota = aman((d.sekolah && d.sekolah.kota) || '');
    set(lbl, 8.4, teksD); doc.text((kota ? kota + ', ' : '') + aman(d.tanggalTeks || ''), sx, 150.8, { align: 'center' });
    if (p.jabatan) doc.text(aman(p.jabatan) + ',', sx, 155.6, { align: 'center' });
    const adaTtd = gambarGambar(doc, d.ttd, sx - 25, 157, 50, 20);
    if (d.cap && d.cap.mode === 'unggah' && d.cap.img) gambarGambar(doc, d.cap.img, sx - 44, 153, 30, 30);
    else if (!d.cap || d.cap.mode !== 'tanpa') capOtomatis(doc, sx - 27, 170.5, 13.2, d);
    if (adaTtd) gambarGambar(doc, d.ttd, sx - 25, 157, 50, 20);
    const namaP = aman(p.nama || ''); set(lblB, 11, [30, 34, 44]); muatKan(doc, namaP, 66, 11, 7.5);
    doc.text(namaP, sx, 184.4, { align: 'center' });
    const lp = Math.min(70, doc.getTextWidth(namaP) + 4); garis(doc, K.ag, .45); doc.line(sx - lp / 2, 185.8, sx + lp / 2, 185.8);
    if (p.nip) { set(lbl, 8, teksD); doc.text(aman((p.labelNip || 'NIP') + '. ' + p.nip), sx, 190.4, { align: 'center' }); }
    // kiri bawah: nomor sertifikat
    set(lbl, 6.6, T.aksen); doc.text('Nomor sertifikat', 40, 180.6);
    if (d.nomor) { set(lblB, 8, T.namaWarna); doc.text(aman(d.nomor), 40, 185.6); }
    if (d.tahunAjaran) { set(lbl, 6.6, campur(teksD, .15)); doc.text('Tahun Pelajaran ' + aman(d.tahunAjaran), 40, 190.4); }
  }

  function gambarHalaman(doc, d) {
    let T = ambilTema(d.desain, d.warna);
    // v43z219: bingkai unggahan bertulisan terang (untuk gambar bingkai yang gelap)
    if (d.bingkaiImg && d.bingkaiTerang && /^unggah-/.test(String(d.desain || ''))) T = Object.assign({}, T, { namaWarna: [255, 246, 222], judulWarna: [255, 236, 190], aksen: [244, 210, 130], teks: [244, 241, 234] });
    if (typeof SertifikatFont !== 'undefined') SertifikatFont.pasang(doc, d.huruf);   // v43z219: huruf sematan untuk PDF
    T.latar(doc, d);
    if (T.premium) isiPremium(doc, d, T); else isiSertifikat(doc, d, T);
  }


  // ============================================================================================
  // PRATINJAU SVG — objek "doc" tiruan yang menerima panggilan gambar yang sama dengan jsPDF, tetapi menghasilkan SVG.
  // Dipakai untuk pratinjau di layar (guru & siswa) tanpa memuat jsPDF / pembaca PDF (aman di HP).
  // ============================================================================================
  const PT = 0.3528;
  let _kanvas = null;
  const _dim = {};
  // v43z219: huruf sematan (Playfair, Montserrat, skrip) untuk pratinjau layar; selain itu huruf bawaan PDF
  const famCss = (f) => (typeof SertifikatFont !== 'undefined' && SertifikatFont.keluarga(f)) ? SertifikatFont.CSS[f] : (f === 'times' ? "'Times New Roman', Times, 'Liberation Serif', serif" : "Helvetica, Arial, 'Liberation Sans', sans-serif");
  function lebarHuruf(fam, sty, str, ukuranPt) {
    try {
      if (!_kanvas) _kanvas = document.createElement('canvas').getContext('2d');
      const w = /bold/.test(sty) ? 'bold ' : '', i = /italic/.test(sty) ? 'italic ' : '';
      _kanvas.font = i + w + ukuranPt + "px " + famCss(fam);
      return _kanvas.measureText(str).width * PT;
    } catch (e) { return String(str).length * ukuranPt * PT * 0.5; }
  }
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  class DocSvg {
    constructor(ukur) { this.op = 1; this.o = []; this.f = '0,0,0'; this.d = '0,0,0'; this.t = '0,0,0'; this.lw = 0.2; this.fam = 'helvetica'; this.sty = 'normal'; this.sz = 12; this.ukur = ukur || lebarHuruf; }
    setFillColor(r, g, b) { this.f = r + ',' + g + ',' + b; } setDrawColor(r, g, b) { this.d = r + ',' + g + ',' + b; } setTextColor(r, g, b) { this.t = r + ',' + g + ',' + b; }
    setLineWidth(w) { this.lw = w; } GState(o) { return o || {}; } setGState(g) { this.op = g && g.opacity != null ? g.opacity : 1; } setFont(f, s) { this.fam = f; this.sty = s || 'normal'; } setFontSize(s) { this.sz = s; }
    _a(style) { const s = style || 'S', fill = /F/i.test(s) ? 'rgb(' + this.f + ')' : 'none', st = /S|D/.test(s) ? 'rgb(' + this.d + ')' : 'none'; return 'fill="' + fill + '" stroke="' + st + '" stroke-width="' + this.lw + '" stroke-linejoin="round"' + (this.op < 1 ? ' fill-opacity="' + this.op + '"' : ''); }
    rect(x, y, w, h, s) { this.o.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" ' + this._a(s) + '/>'); }
    roundedRect(x, y, w, h, rx, ry, s) { this.o.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" ry="' + ry + '" ' + this._a(s) + '/>'); }
    circle(x, y, r, s) { this.o.push('<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + this._a(s) + '/>'); }
    ellipse(x, y, rx, ry, s) { this.o.push('<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" ' + this._a(s) + '/>'); }
    line(x1, y1, x2, y2) { this.o.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="rgb(' + this.d + ')" stroke-width="' + this.lw + '"/>'); }
    lines(ls, x, y, sc, style, closed) {
      let d = 'M' + x + ',' + y, cx = x, cy = y;
      ls.forEach(l => {
        if (l.length === 2) { cx += l[0] * sc[0]; cy += l[1] * sc[1]; d += 'L' + cx + ',' + cy; }
        else { const x1 = cx + l[0] * sc[0], y1 = cy + l[1] * sc[1], x2 = cx + l[2] * sc[0], y2 = cy + l[3] * sc[1], x3 = cx + l[4] * sc[0], y3 = cy + l[5] * sc[1]; d += 'C' + x1 + ',' + y1 + ' ' + x2 + ',' + y2 + ' ' + x3 + ',' + y3; cx = x3; cy = y3; }
      });
      if (closed) d += 'Z'; this.o.push('<path d="' + d + '" ' + this._a(style) + '/>');
    }
    getTextWidth(s) { return this.ukur(this.fam, this.sty, String(s), this.sz); }
    splitTextToSize(s, w) { const out = [], words = String(s).split(' '); let cur = ''; words.forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (this.getTextWidth(t) > w && cur) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); return out; }
    text(str, x, y, o) {
      o = o || {};
      (Array.isArray(str) ? str : [str]).forEach((s, i) => {
        const yy = y + i * this.sz * PT * 1.15, anchor = o.align === 'center' ? 'middle' : (o.align === 'right' ? 'end' : 'start');
        const fam = famCss(this.fam).replace(/"/g, "'");
        const tr = o.angle ? ' transform="rotate(' + (-o.angle) + ' ' + x + ' ' + yy + ')"' : '';
        this.o.push('<text x="' + x + '" y="' + yy + '" text-anchor="' + anchor + '" font-family="' + fam + '" font-weight="' + (/bold/.test(this.sty) ? 'bold' : 'normal') + '" font-style="' + (/italic/.test(this.sty) ? 'italic' : 'normal') + '" font-size="' + (this.sz * PT) + '" fill="rgb(' + this.t + ')"' + tr + '>' + esc(s) + '</text>');
      });
    }
    getImageProperties(uri) { return _dim[uri] || { width: 300, height: 120 }; }
    addImage(uri, fmt, x, y, w, h) { this.o.push('<image href="' + esc(uri) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid meet"/>'); }
    svg() { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" class="sr-svg" role="img" preserveAspectRatio="xMidYMid meet">' + this.o.join('') + '</svg>'; }
  }
  // muat ukuran gambar (ttd/cap) lebih dulu agar rasio tampil benar di pratinjau
  function siapkanGambar(daftarUri) {
    if (typeof SertifikatFont !== 'undefined' && SertifikatFont.muatDom) SertifikatFont.muatDom();
    return Promise.all((daftarUri || []).filter(u => u && !_dim[u]).map(u => new Promise(res => {
      const im = new Image(); im.onload = () => { _dim[u] = { width: im.naturalWidth || 300, height: im.naturalHeight || 120 }; res(); }; im.onerror = () => res(); im.src = u;
    })));
  }
  // ---------------- DESAIN ASLI: data, kanvas, pratinjau ----------------
  const PALET_ASLI = { navyemas: 'navy', zamrudemas: 'zamrud', unguroseg: 'ametis', safir: 'safir', anggur: 'rubi', hitamemas: 'malam' };
  const gayaAsli = (d) => { const u = uraiDesain(d.desain); return u && !u.legacy && ASLI[u.gaya] ? u : null; };
  async function kanvasAsli(d, skala) {
    const u = gayaAsli(d), p = d.penandatangan || {}, sek = d.sekolah || {}, cap = d.cap || {};
    let palet = PALET_ASLI[u.palet], kustom = null;
    if (!palet) {   // palet lain: warna utama & aksen dipakai sebagai warna sendiri
      const w = warnaPalet(u.palet, u.palet === 'kustom' ? d.warna : null);
      palet = 'kustom'; kustom = { utama: rgbHex(w.u), aksen: rgbHex(w.a) };
    }
    const c = document.createElement('canvas');
    await SertifikatGambar.render(c, {
      gaya: ASLI[u.gaya], palet, kustom, huruf: d.huruf === 'modern' || d.huruf === 'anggun' ? d.huruf : 'klasik',
      medali: d.hiasan === 'tanpa' || d.hiasan === 'segel' ? d.hiasan : 'medali', judul: d.judul, label: d.kategoriNama,
      siswa: { nama: d.nama, kelas: d.kelas, nisn: d.nisn }, peringkat: d.peringkat || 0, kalimat: d.uraian,
      sekolah: sek.nama, kop2: d.kop || (d.program ? 'Program ' + d.program + ' Kelas 9' : ''), nomor: d.nomor, kota: sek.kota, tanggal: d.tanggalTeks,
      jabatan: p.jabatan, guruNama: p.nama, guruNip: p.nip, labelNip: p.labelNip, ttd: d.ttd, logo: d.logo !== false,
      cap: { tampil: cap.mode !== 'tanpa' && !(cap.mode === 'unggah' && cap.img), bentuk: cap.bentuk, teksSekolah: String(sek.nama || '').toUpperCase() }
    }, { skala });
    if (cap.mode === 'unggah' && cap.img) {
      await new Promise((res) => {
        const im = new Image();
        im.onload = () => { const s = Math.min(300 / im.width, 300 / im.height), w = im.width * s, h = im.height * s; c.getContext('2d').drawImage(im, 1745 - w / 2, 1438 - h / 2, w, h); res(); };
        im.onerror = () => res(); im.src = cap.img;
      });
    }
    return c;
  }
  const _asli = new Map();
  let _urutAsli = 0;
  const svgAsli = (isi, atr) => '<svg ' + atr + 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" class="sr-svg" role="img" preserveAspectRatio="xMidYMid meet">' + isi + '</svg>';
  const gambarAsli = (url) => svgAsli('<image href="' + url + '" x="0" y="0" width="' + W + '" height="' + H + '"/>', '');
  function pratinjauAsli(d) {
    const kunci = JSON.stringify(d);
    if (_asli.has(kunci)) return gambarAsli(_asli.get(kunci));
    const n = ++_urutAsli;
    kanvasAsli(Object.assign({}, d), 0.5).then((c) => {
      const url = c.toDataURL('image/jpeg', 0.9);
      if (_asli.size > 40) _asli.delete(_asli.keys().next().value);
      _asli.set(kunci, url);
      setTimeout(() => document.querySelectorAll('svg[data-asli="' + n + '"]').forEach((el) => { el.outerHTML = gambarAsli(url); }), 0);
    }).catch((e) => console.error('Pratinjau desain asli gagal', e));
    return svgAsli('<rect width="' + W + '" height="' + H + '" fill="#f1ede3"/>', 'data-asli="' + n + '" ');
  }

  // v43z220: bila huruf tambahan belum terunduh, pratinjau tampil dulu lalu digambar ulang setelah huruf siap
  let _urutSvg = 0;
  function pratinjauSvg(d, ukur) {
    if (gayaAsli(d)) return pratinjauAsli(d);
    const doc = new DocSvg(ukur); gambarHalaman(doc, d); const hasil = doc.svg();
    const F = typeof SertifikatFont !== 'undefined' && SertifikatFont.info ? SertifikatFont : null;
    if (!F || !F.info(d.huruf) || F.termuat(d.huruf) || F.gagal(d.huruf) || typeof document === 'undefined') return hasil;
    const n = ++_urutSvg, salinan = Object.assign({}, d);
    F.muat(d.huruf).then((ok) => { if (ok) setTimeout(() => document.querySelectorAll('svg[data-sf="' + n + '"]').forEach((el) => { el.outerHTML = pratinjauSvg(salinan, ukur); }), 0); });
    return hasil.replace('<svg ', '<svg data-sf="' + n + '" ');
  }

  // ---------------- keluaran ----------------
  async function buatDokumen(daftar) {
    await muatPustaka_('jspdf');
    const { jsPDF } = window.jspdf;
    // v43z220: unduh dulu huruf tambahan yang dipakai; bila gagal, sertifikat tetap dicetak dengan Playfair dan pengguna diberi tahu
    if (typeof SertifikatFont !== 'undefined' && SertifikatFont.muat) {
      const perlu = Array.from(new Set(daftar.map((d) => d.huruf).filter((h) => SertifikatFont.info(h))));
      const ok = await Promise.all(perlu.map((h) => SertifikatFont.muat(h)));
      if (ok.indexOf(false) >= 0 && typeof toast === 'function') toast('Huruf pilihan gagal diunduh (periksa internet). Sementara memakai Playfair.', 'error');
    }
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
    for (let i = 0; i < daftar.length; i++) {
      const d = daftar[i];
      if (i > 0) doc.addPage('a4', 'landscape');
      if (gayaAsli(d)) doc.addImage((await kanvasAsli(d, 1)).toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, W, H);
      else gambarHalaman(doc, d);
    }
    return doc;
  }
  const namaBerkas = (s) => String(s || 'sertifikat').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 80) || 'sertifikat';
  async function unduh(daftar, berkas) {
    const doc = await buatDokumen(daftar);
    doc.save(namaBerkas(berkas) + '.pdf');
    return daftar.length;
  }
  // URL blob untuk pratinjau di <iframe>/<object>
  async function urlPratinjau(d) {
    const doc = await buatDokumen([d]);
    return URL.createObjectURL(doc.output('blob'));
  }

  const DESAIN_INFO = {
    emas: { nama: 'Emas Klasik', ket: 'Bingkai emas dengan rosette & cincin halus', warna: '#b07d1c' },
    hijau: { nama: 'Hijau Rimbun', ket: 'Pita samping bermotif dan dedaunan', warna: '#12603e' },
    biru: { nama: 'Biru Gelombang', ket: 'Gelombang biru modern yang bersih', warna: '#1a3c82' },
    merah: { nama: 'Merah Marun', ket: 'Bingkai marun berhias manik emas', warna: '#781626' },
    ungu: { nama: 'Ungu Mahkota', ket: 'Gradasi ungu dengan kilau emas', warna: '#562a9e' },
    jingga: { nama: 'Jingga Surya', ket: 'Sinar matahari dengan pita judul', warna: '#e06e14' }
  };

  return { gambarHalaman, buatDokumen, unduh, urlPratinjau, pratinjauSvg, siapkanGambar, DocSvg, tanggalIndo, angkaId, aman, tidakPersis, DESAIN: Object.keys(TEMA), DESAIN_INFO, _TEMA: TEMA, infoGaya, infoTema, infoPalet, infoHuruf, infoHiasan, paletAcakInfo, uraiDesain, namaDesain, ambilTema, warnaPalet, rgbHex, PALET_WARNA: PALET };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SertifikatPdf;
