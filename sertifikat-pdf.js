/* ============================================================================
   SERTIFIKAT PDF — v43z179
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
      medal: { pita: K.s, pitaGelap: gelap(K.u, .75), tepi: K.a, tepiGelap: gelap(K.a, .62), isi: campur(K.a, .82), garis: K.a }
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
  Object.assign(GAYA, GAYA_BARU);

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
  const infoGaya = () => Object.keys(GAYA).map(k => ({ id: k, nama: GAYA[k].nama, ket: GAYA[k].ket }));
  const infoHuruf = () => Object.keys(HURUF).map(k => ({ id: k, nama: HURUF[k].nama }));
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
    anggun: { nama: 'Anggun (Miring)', j: ['times', 'normal'], n: ['times', 'italic'], u: ['times', 'italic'], d: ['times', 'italic'], jsp: 2.6, us: 14 }
  };
  const HIASAN = { medali: 'Medali + pita', segel: 'Segel lilin', laurel: 'Karangan laurel', pita: 'Pita spanduk', bintang: 'Medali + bintang', tanpa: 'Tanpa hiasan' };
  function isiSertifikat(doc, d, T) {
    const Hf = HURUF[d.huruf] || HURUF.klasik;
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
    doc.setFont(Hf.n[0], Hf.n[1]); const un = muatKan(doc, nama, 205, 40, 22);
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

  function gambarHalaman(doc, d) {
    const T = ambilTema(d.desain, d.warna);
    T.latar(doc, d);
    isiSertifikat(doc, d, T);
  }


  // ============================================================================================
  // PRATINJAU SVG — objek "doc" tiruan yang menerima panggilan gambar yang sama dengan jsPDF, tetapi menghasilkan SVG.
  // Dipakai untuk pratinjau di layar (guru & siswa) tanpa memuat jsPDF / pembaca PDF (aman di HP).
  // ============================================================================================
  const PT = 0.3528;
  let _kanvas = null;
  const _dim = {};
  function lebarHuruf(fam, sty, str, ukuranPt) {
    try {
      if (!_kanvas) _kanvas = document.createElement('canvas').getContext('2d');
      const w = /bold/.test(sty) ? 'bold ' : '', i = /italic/.test(sty) ? 'italic ' : '';
      _kanvas.font = i + w + ukuranPt + "px " + (fam === 'times' ? "'Times New Roman', Times, 'Liberation Serif', serif" : "Helvetica, Arial, 'Liberation Sans', sans-serif");
      return _kanvas.measureText(str).width * PT;
    } catch (e) { return String(str).length * ukuranPt * PT * 0.5; }
  }
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  class DocSvg {
    constructor(ukur) { this.o = []; this.f = '0,0,0'; this.d = '0,0,0'; this.t = '0,0,0'; this.lw = 0.2; this.fam = 'helvetica'; this.sty = 'normal'; this.sz = 12; this.ukur = ukur || lebarHuruf; }
    setFillColor(r, g, b) { this.f = r + ',' + g + ',' + b; } setDrawColor(r, g, b) { this.d = r + ',' + g + ',' + b; } setTextColor(r, g, b) { this.t = r + ',' + g + ',' + b; }
    setLineWidth(w) { this.lw = w; } setFont(f, s) { this.fam = f; this.sty = s || 'normal'; } setFontSize(s) { this.sz = s; }
    _a(style) { const s = style || 'S', fill = /F/i.test(s) ? 'rgb(' + this.f + ')' : 'none', st = /S|D/.test(s) ? 'rgb(' + this.d + ')' : 'none'; return 'fill="' + fill + '" stroke="' + st + '" stroke-width="' + this.lw + '" stroke-linejoin="round"'; }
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
        const fam = this.fam === 'times' ? "'Times New Roman',Times,'Liberation Serif',serif" : "Helvetica,Arial,'Liberation Sans',sans-serif";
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
    return Promise.all((daftarUri || []).filter(u => u && !_dim[u]).map(u => new Promise(res => {
      const im = new Image(); im.onload = () => { _dim[u] = { width: im.naturalWidth || 300, height: im.naturalHeight || 120 }; res(); }; im.onerror = () => res(); im.src = u;
    })));
  }
  function pratinjauSvg(d, ukur) { const doc = new DocSvg(ukur); gambarHalaman(doc, d); return doc.svg(); }

  // ---------------- keluaran ----------------
  async function buatDokumen(daftar) {
    await muatPustaka_('jspdf');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
    daftar.forEach((d, i) => { if (i > 0) doc.addPage('a4', 'landscape'); gambarHalaman(doc, d); });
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

  return { gambarHalaman, buatDokumen, unduh, urlPratinjau, pratinjauSvg, siapkanGambar, DocSvg, tanggalIndo, angkaId, aman, tidakPersis, DESAIN: Object.keys(TEMA), DESAIN_INFO, _TEMA: TEMA, infoGaya, infoPalet, infoHuruf, infoHiasan, paletAcakInfo, uraiDesain, namaDesain, ambilTema, warnaPalet, rgbHex, PALET_WARNA: PALET };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SertifikatPdf;
