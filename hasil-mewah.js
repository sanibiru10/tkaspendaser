/* ============================================================================
   v43z99p — Efek Hasil Ujian & Hasil Survei (ikon ekspresi bergerak, konfeti, angka naik)
   Murni kosmetik: tidak mengubah nilai, kategori, pesan guru, atau alur aplikasi.
   Cara kerja: MutationObserver memantau #hasil-screen (muncul/hilang) dan #sv-body (isi hasil survei),
   sehingga app.js dan survei.js tidak perlu diubah.
   ============================================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let uid = 0;

  // ---------- kategori (sama dengan kategoriNilai_ di app.js) ----------
  function kodeDari(n) {
    n = Number(n) || 0;
    if (typeof kategoriNilai_ === 'function') { try { return kategoriNilai_(n).kode; } catch (e) { /* pakai bawaan */ } }
    return n >= 95 ? 'istimewa' : n >= 76.67 ? 'baik' : n >= 50 ? 'memadai' : 'kurang';
  }
  const WARNA = {
    istimewa: { c: '#7c3aed', c2: '#c4a1ff' },
    baik: { c: '#16a34a', c2: '#6ee7a0' },
    memadai: { c: '#d97706', c2: '#fbbf24' },
    kurang: { c: '#dc3545', c2: '#fda4af' }
  };
  const KONFETI = {
    istimewa: ['#ffd24d', '#fff3bf', '#7c3aed', '#c4a1ff', '#ff6fae', '#ffffff', '#3fb6ff', '#ffb02e'],
    baik: ['#ffd24d', '#fff3bf', '#16a34a', '#4ade80', '#3b82f6', '#ff6fae', '#ffffff', '#ffb02e'],
    memadai: ['#fbbf24', '#fde68a', '#f59e0b', '#fff7d6']
  };

  // ---------- ikon ekspresi (SVG sebaris, tanpa gambar eksternal) ----------
  // v43z109: tiap kategori kini punya 4 ekspresi yang tampil bergantian (siklus CSS murni, tanpa timer JS).
  // Ekspresi pertama = tampilan lama. Dipakai bersama oleh Hasil Ujian (Literasi/Numerasi) dan Hasil Survei.
  function moodSvg(kode) {
    const u = 'hm' + (++uid);
    const T = '#3a2410';
    const bintang = (cx, cy, r, fill, stroke) => { let d = ''; for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z" fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`; };
    const garis = (d, w) => `<path d="${d}" fill="none" stroke="${T}" stroke-width="${w || 3.4}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const pipi = (y, a) => `<circle cx="26" cy="${y}" r="5.5" fill="#ff6b6b" opacity="${a}"/><circle cx="74" cy="${y}" r="5.5" fill="#ff6b6b" opacity="${a}"/>`;
    const keringat = (x, y) => `<path class="hm-sweat" d="M${x} ${y}Q${x - 3.6} ${y + 6} ${x} ${y + 9}Q${x + 3.6} ${y + 6} ${x} ${y}Z" fill="#6cc4ff" stroke="#2c8fd6" stroke-width=".8"/>`;
    const tetes = (x, cls) => `<path class="hm-tear ${cls}" d="M${x} 54Q${x - 3.4} 60 ${x} 64Q${x + 3.4} 60 ${x} 54Z" fill="#6cc4ff" stroke="#2c8fd6" stroke-width=".8"/>`;
    const kuning = `<radialGradient id="${u}f" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#fff2a8"/><stop offset=".55" stop-color="#ffd23f"/><stop offset="1" stop-color="#f0a500"/></radialGradient>`;
    const biru = `<radialGradient id="${u}f" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#f1f6ff"/><stop offset=".55" stop-color="#bcd1f3"/><stop offset="1" stop-color="#8aa9de"/></radialGradient>`;
    const dasar = `<circle cx="50" cy="50" r="40" fill="url(#${u}f)" stroke="rgba(120,70,0,.3)" stroke-width="1.5"/><ellipse cx="37" cy="29" rx="16" ry="8.5" fill="#fff" opacity=".4" transform="rotate(-20 37 29)"/>`;
    const mata = (y, rx, ry) => `<g class="hm-eyes"><ellipse cx="37" cy="${y}" rx="${rx}" ry="${ry}" fill="${T}"/><ellipse cx="63" cy="${y}" rx="${rx}" ry="${ry}" fill="${T}"/><circle cx="38.6" cy="${y - 2.4}" r="1.6" fill="#fff"/><circle cx="64.6" cy="${y - 2.4}" r="1.6" fill="#fff"/></g>`;
    const hati = (cx, cy) => `<path class="hm-hb" d="M${cx} ${cy + 8}C${cx - 9} ${cy + 2} ${cx - 9} ${cy - 7} ${cx - 4} ${cy - 7}C${cx - 1.6} ${cy - 7} ${cx} ${cy - 5} ${cx} ${cy - 4}C${cx} ${cy - 5} ${cx + 1.6} ${cy - 7} ${cx + 4} ${cy - 7}C${cx + 9} ${cy - 7} ${cx + 9} ${cy + 2} ${cx} ${cy + 8}Z" fill="#ff3b6b" stroke="#c4143f" stroke-width=".9"/>`;
    const pk = (x, y, cls) => `<g transform="translate(${x} ${y})"><path class="hm-tw ${cls}" d="M0 -8Q1 -1 8 0Q1 1 0 8Q-1 1 -8 0Q-1 -1 0 -8Z" fill="#ffe27a" stroke="#e0a100" stroke-width=".6"/></g>`;
    const bungkus = (defs, faces) => `<svg class="hm-mood hm-m-${kode}" viewBox="0 0 100 100" aria-hidden="true"><defs>${defs}</defs>${faces.map((f, i) => `<g class="hm-v v${i}">${f}</g>`).join('')}</svg>`;

    if (kode === 'istimewa') {
      const spark = pk;
      const emas = `<linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="#ffd24d"/><stop offset="1" stop-color="#c98a00"/></linearGradient>`;
      const cincin = `<circle cx="50" cy="50" r="44" fill="none" stroke="#ffd24d" stroke-width="2" opacity=".75"/>`;
      const piala = `${spark(14, 24, 'a')}${spark(87, 18, 'b')}${spark(90, 62, 'c')}${spark(10, 66, 'd')}
        <g class="hm-body">
          <path d="M33 27H23Q21 47 38 51" fill="none" stroke="url(#${u}g)" stroke-width="5" stroke-linecap="round"/>
          <path d="M67 27H77Q79 47 62 51" fill="none" stroke="url(#${u}g)" stroke-width="5" stroke-linecap="round"/>
          <path d="M31 17H69V42Q69 63 50 66Q31 63 31 42Z" fill="url(#${u}g)" stroke="#b27a00" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M37 24V42Q37 54 45 58" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>
          <path d="M50 27L53.2 34.4L61 35.2L55.2 40.4L56.9 48L50 44L43.1 48L44.8 40.4L39 35.2L46.8 34.4Z" fill="#fff8d6" stroke="#d9a21b" stroke-width=".9" stroke-linejoin="round"/>
          <rect x="45" y="66" width="10" height="9" fill="url(#${u}g)"/>
          <rect x="31" y="75" width="38" height="10" rx="3" fill="url(#${u}g)" stroke="#b27a00" stroke-width="1.2"/>
          <rect x="38" y="78.5" width="24" height="3" rx="1.5" fill="#8a5a00" opacity=".35"/>
          <ellipse class="hm-shine" cx="50" cy="40" rx="20" ry="22" fill="#fff" opacity=".2"/>
        </g>`;
      const mulutBesar = `<path d="M31 58Q50 88 69 58Z" fill="#5b2a14" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/><path d="M40 71Q50 65 60 71Q50 78 40 71Z" fill="#ff8b98"/>`;
      const bintangMata = `<g class="hm-body">${cincin}${dasar}${bintang(37, 42, 10.5, '#ff9f1c', '#b45f00')}${bintang(63, 42, 10.5, '#ff9f1c', '#b45f00')}${pipi(58, .3)}${mulutBesar}</g>${spark(10, 20, 'a')}${spark(90, 22, 'c')}`;
      const kacamata = `<g class="hm-body">${cincin}${dasar}
        <path d="M23 36H48V47Q48 56 40 56H31Q23 56 23 47Z" fill="#1b1b24" stroke="#000" stroke-width="1.2"/><path d="M52 36H77V47Q77 56 69 56H60Q52 56 52 47Z" fill="#1b1b24" stroke="#000" stroke-width="1.2"/>
        <path d="M48 41Q50 39 52 41" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M27 40L36 40M56 40L65 40" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
        ${pipi(62, .28)}<path d="M30 63Q50 82 70 63Q50 69 30 63Z" fill="#5b2a14" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/></g>${spark(88, 20, 'b')}${spark(11, 64, 'd')}`;
      const pesta = `<g class="hm-body">${cincin}${dasar}${mata(47, 4.4, 5.6)}${pipi(60, .3)}${mulutBesar.replace(/M31 58Q50 88 69 58Z/, 'M32 60Q50 86 68 60Z')}
        <path d="M50 -9L33 24L67 24Z" fill="#ff5fa2" stroke="#b3185f" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M43 6L57 6M39 15L61 15" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>
        <circle cx="50" cy="-10" r="4.6" fill="#ffd24d" stroke="#c98a00" stroke-width="1"/></g>
        <circle cx="12" cy="36" r="2.6" fill="#3fb6ff"/><circle cx="90" cy="40" r="2.6" fill="#ff6fae"/><circle cx="84" cy="74" r="2.2" fill="#7c3aed"/><circle cx="16" cy="76" r="2.2" fill="#16a34a"/>${spark(90, 14, 'b')}`;
      return bungkus(emas + kuning, [piala, bintangMata, kacamata, pesta]);
    }
    if (kode === 'baik') {
      const grin = `<g class="hm-body">${dasar}${mata(43, 4.6, 6.2)}${pipi(56, .32)}
        <path d="M30 57Q50 85 70 57Q50 63 30 57Z" fill="#5b2a14" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M41 70Q50 64 59 70Q50 77 41 70Z" fill="#ff8b98"/></g>`;
      const senyum = `<g class="hm-body">${dasar}<g class="hm-eyes">${garis('M29 46Q37 36 45 46', 3.8)}${garis('M55 46Q63 36 71 46', 3.8)}</g>${pipi(57, .42)}${garis('M32 60Q50 80 68 60', 3.8)}</g>`;
      const cinta = `<g class="hm-body">${dasar}${hati(37, 44)}${hati(63, 44)}${pipi(58, .32)}${garis('M34 62Q50 80 66 62Q50 68 34 62Z', 3)}</g>`;
      const ngakak = `<g class="hm-body">${dasar}${garis('M31 37L44 44L31 51', 3.8)}${garis('M69 37L56 44L69 51', 3.8)}${pipi(58, .38)}
        <path d="M29 56Q50 92 71 56Z" fill="#5b2a14" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/><path d="M39 72Q50 64 61 72Q50 80 39 72Z" fill="#ff8b98"/></g>`;
      return bungkus(kuning, [grin, senyum, cinta, ngakak]);
    }
    if (kode === 'memadai') {
      const datar = `<g class="hm-body">${dasar}${mata(46, 4.4, 5.6)}${garis('M28 35L44 39')}${garis('M72 35L56 39')}${pipi(58, .25)}${garis('M36 64Q50 72 64 64', 3.6)}</g>`;
      const senyum = `<g class="hm-body">${dasar}${mata(44, 4.4, 5.8)}${pipi(58, .3)}${garis('M34 62Q50 77 66 62', 3.6)}</g>`;
      const lega = `<g class="hm-body">${dasar}<g class="hm-eyes">${garis('M29 46Q37 53 45 46', 3.6)}${garis('M55 46Q63 53 71 46', 3.6)}</g>${garis('M29 38Q37 34 45 38', 2.6)}${garis('M55 38Q63 34 71 38', 2.6)}${pipi(58, .3)}${garis('M38 64Q50 72 62 64', 3.6)}</g>`;
      const canggung = `<g class="hm-body">${dasar}${mata(46, 4.4, 5.6)}${garis('M28 38L44 33')}${garis('M72 38L56 33')}${pipi(58, .25)}
        <path d="M34 62Q50 76 66 62Q50 66 34 62Z" fill="#5b2a14" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/>${keringat(78, 22)}</g>`;
      return bungkus(kuning, [datar, senyum, lega, canggung]);
    }
    // kurang: empat gaya sedih/menangis
    const sedih = `<g class="hm-body">${dasar}${mata(47, 4.4, 5.6)}${garis('M27 40L43 33')}${garis('M73 40L57 33')}${tetes(32, 'a')}${tetes(68, 'b')}${garis('M36 70Q50 58 64 70', 3.6)}</g>`;
    const sedu = `<g class="hm-body">${dasar}${garis('M30 40L44 46L30 52', 3.8)}${garis('M70 40L56 46L70 52', 3.8)}
      <path d="M33 53Q28 65 31 78M67 53Q72 65 69 78" fill="none" stroke="#6cc4ff" stroke-width="4.4" stroke-linecap="round" opacity=".8"/>${tetes(30, 'a')}${tetes(70, 'b')}
      <path d="M34 76Q50 56 66 76Z" fill="#5b2a14" stroke="${T}" stroke-width="1.6" stroke-linejoin="round"/></g>`;
    const memelas = `<g class="hm-body">${dasar}
      <ellipse cx="37" cy="46" rx="7.6" ry="8.8" fill="${T}"/><ellipse cx="63" cy="46" rx="7.6" ry="8.8" fill="${T}"/>
      <circle cx="39.6" cy="42" r="3.2" fill="#fff"/><circle cx="65.6" cy="42" r="3.2" fill="#fff"/><circle cx="34" cy="49.5" r="1.6" fill="#fff"/><circle cx="60" cy="49.5" r="1.6" fill="#fff"/>
      <path d="M29 55Q37 60 45 55M55 55Q63 60 71 55" fill="none" stroke="#6cc4ff" stroke-width="2.6" stroke-linecap="round"/>
      ${garis('M27 36L43 29')}${garis('M73 36L57 29')}${tetes(33, 'a')}${garis('M40 70Q50 64 60 70', 3.4)}</g>`;
    const kecewa = `<g class="hm-body">${dasar}<g class="hm-eyes">${garis('M29 46Q37 53 45 46', 3.8)}${garis('M55 46Q63 53 71 46', 3.8)}</g>${garis('M28 38L44 40')}${garis('M72 38L56 40')}${garis('M37 71Q50 62 63 71', 3.6)}${keringat(79, 24)}</g>`;
    return bungkus(biru, [sedih, sedu, memelas, kecewa]);
  }

  // ---------- angka naik ----------
  let rafAngka = [];
  function hitungNaik(el, ke, fmt, durasi) {
    if (!el) return;
    if (reduce()) { el.textContent = fmt(ke); return; }
    const t0 = performance.now();
    el.textContent = fmt(0);
    const langkah = (t) => {
      const p = Math.min(1, (t - t0) / durasi), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(ke * e);
      if (p < 1) rafAngka.push(requestAnimationFrame(langkah)); else el.textContent = fmt(ke);
    };
    rafAngka.push(requestAnimationFrame(langkah));
  }
  function batalAngka() { rafAngka.forEach(cancelAnimationFrame); rafAngka = []; }

  // ---------- konfeti ----------
  const Konfeti = (function () {
    let cv = null, ctx = null, W = 0, H = 0, dpr = 1, p = [], raf = 0, last = 0, timers = [], pemancar = [], hidup = null;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pilih = (arr) => arr[(Math.random() * arr.length) | 0];

    function ukuran() {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function siapkan() {
      if (cv) return;
      cv = document.createElement('canvas'); cv.className = 'hm-confetti'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv); ctx = cv.getContext('2d'); ukuran();
      window.addEventListener('resize', ukuran);
    }
    function berhenti() {
      timers.forEach(clearTimeout); timers = []; pemancar = []; p = []; hidup = null;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      if (cv) { window.removeEventListener('resize', ukuran); cv.remove(); cv = null; ctx = null; }
    }
    // ledakan: n partikel dari titik (x,y) ke arah "sudut" dengan sebaran "sebar" (derajat)
    function ledak(o) {
      const rad = Math.PI / 180, skala = Math.max(.7, Math.min(1.25, H / 800));
      for (let i = 0; i < o.n && p.length < 900; i++) {
        const a = (o.sudut + rnd(-o.sebar / 2, o.sebar / 2)) * rad, v = o.kec * skala * rnd(.4, 1.15);
        p.push({
          x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g || 1000, drag: o.drag || 1.5,
          rot: rnd(0, 6.28), vr: rnd(-9, 9), wob: rnd(0, 6.28), wv: rnd(5, 11),
          w: rnd(7, 13) * (o.ukuran || 1), h: rnd(4, 8) * (o.ukuran || 1), warna: pilih(o.warna), bentuk: pilih(o.bentuk || [0, 0, 0, 1, 2, 3]),
          umur: 0, maks: rnd(3.4, 5.2), tipe: 'k'
        });
      }
    }
    function hujanKonfeti(n, warna) {
      for (let i = 0; i < n && p.length < 900; i++) {
        p.push({
          x: rnd(0, W), y: rnd(-30, -6), vx: rnd(-40, 40), vy: rnd(60, 170), g: 160, drag: .6,
          rot: rnd(0, 6.28), vr: rnd(-5, 5), wob: rnd(0, 6.28), wv: rnd(3, 8),
          w: rnd(7, 12), h: rnd(4, 7), warna: pilih(warna), bentuk: pilih([0, 0, 1, 2, 3]), umur: 0, maks: 7, tipe: 'k'
        });
      }
    }
    function hujanBintang(n, warna) {
      for (let i = 0; i < n && p.length < 900; i++) {
        p.push({
          x: rnd(0, W), y: rnd(-30, -6), vx: rnd(-14, 14), vy: rnd(45, 95), g: 70, drag: .5,
          rot: rnd(0, 6.28), vr: rnd(-1.6, 1.6), wob: rnd(0, 6.28), wv: rnd(1.5, 3.5),
          w: rnd(9, 15), h: 8, warna: pilih(warna), bentuk: 2, umur: 0, maks: 5.2, tipe: 'k'
        });
      }
    }
    function gerimis(n) {
      const nada = ['#5f8fd4', '#7fa6dd', '#a3c0ee'];
      for (let i = 0; i < n && p.length < 600; i++) {
        p.push({ x: rnd(-20, W + 40), y: rnd(-60, -5), vx: rnd(-46, -18), vy: rnd(430, 640), g: 0, drag: 0, len: rnd(16, 30), lw: rnd(1.5, 2.3), warna: pilih(nada), umur: 0, maks: 3.4, tipe: 'd', a: rnd(.5, .85) });
      }
    }
    function gambarBintang(r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
    function bingkai(t) {
      if (!cv) return;
      if (hidup && !hidup()) { berhenti(); return; }
      const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
      // pemancar kontinu (hujan konfeti / gerimis)
      const now = performance.now();
      pemancar = pemancar.filter(e => now < e.akhir);
      pemancar.forEach(e => { e.sisa += e.laju * dt; const k = e.sisa | 0; if (k > 0) { e.sisa -= k; e.fn(k); } });
      ctx.clearRect(0, 0, W, H);
      for (let i = p.length - 1; i >= 0; i--) {
        const q = p[i]; q.umur += dt;
        q.vy += q.g * dt; q.vx *= 1 - Math.min(.9, q.drag * dt); if (q.tipe === 'k') q.vy *= 1 - Math.min(.5, q.drag * dt * .5);
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.y > H + 40 || q.x < -60 || q.x > W + 60 || q.umur > q.maks) { p.splice(i, 1); continue; }
        const sisa = q.maks - q.umur, alfa = sisa < .7 ? Math.max(0, sisa / .7) : 1;
        if (q.tipe === 'd') {
          const ex = q.x + q.vx * .035, ey = q.y - q.len, gr = ctx.createLinearGradient(q.x, q.y, ex, ey);
          gr.addColorStop(0, q.warna); gr.addColorStop(1, 'rgba(127,166,221,0)');
          ctx.globalAlpha = q.a * alfa; ctx.strokeStyle = gr; ctx.lineWidth = q.lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(ex, ey); ctx.stroke();
          continue;
        }
        q.rot += q.vr * dt; q.wob += q.wv * dt;
        ctx.save(); ctx.globalAlpha = alfa; ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(1, Math.cos(q.wob)); ctx.fillStyle = q.warna;
        if (q.bentuk === 1) { ctx.beginPath(); ctx.arc(0, 0, q.w * .4, 0, 6.2832); ctx.fill(); }
        else if (q.bentuk === 2) gambarBintang(q.w * .62);
        else if (q.bentuk === 3) ctx.fillRect(-q.w * .9, -1.6, q.w * 1.8, 3.2);
        else ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (p.length || pemancar.length || timers.length) raf = requestAnimationFrame(bingkai); else berhenti();
    }
    function jalan() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(bingkai); } }
    function nanti(ms, fn) { timers.push(setTimeout(() => { if (!cv || (hidup && !hidup())) return; fn(); jalan(); }, ms)); }
    function pancar(durasi, laju, fn) { pemancar.push({ akhir: performance.now() + durasi, laju, sisa: 0, fn }); }

    function meriah(kode, masihAda) {
      berhenti(); if (reduce()) return;
      siapkan(); hidup = masihAda;
      const w = KONFETI[kode];
      const meriam = (n, kec) => {
        ledak({ x: W * .03, y: H + 10, n, sudut: -62, sebar: 38, kec: kec, warna: w });
        ledak({ x: W * .97, y: H + 10, n, sudut: -118, sebar: 38, kec: kec, warna: w });
      };
      if (kode === 'istimewa') {
        nanti(0, () => meriam(120, 1250));
        nanti(380, () => ledak({ x: W / 2, y: H * .36, n: 150, sudut: 0, sebar: 360, kec: 560, g: 850, warna: w, bentuk: [0, 1, 2, 2, 3] }));
        nanti(900, () => meriam(80, 1100));
        nanti(1500, () => { ledak({ x: W * .12, y: H * .38, n: 70, sudut: 0, sebar: 360, kec: 430, g: 800, warna: w, bentuk: [1, 2, 2] }); ledak({ x: W * .88, y: H * .32, n: 70, sudut: 0, sebar: 360, kec: 430, g: 800, warna: w, bentuk: [1, 2, 2] }); });
        nanti(2300, () => meriam(70, 1050));
        nanti(500, () => pancar(4200, 46, (k) => hujanKonfeti(k, w)));
      } else if (kode === 'baik') {
        nanti(0, () => meriam(75, 1050));
        nanti(350, () => ledak({ x: W / 2, y: H * .4, n: 55, sudut: -90, sebar: 100, kec: 620, g: 1000, warna: w }));
        nanti(900, () => meriam(45, 950));
        nanti(900, () => pancar(2200, 18, (k) => hujanKonfeti(k, w)));
      } else if (kode === 'memadai') {
        // hujan bintang emas lembut: satu letupan kecil dari tengah, lalu bintang emas/krem turun pelan
        nanti(300, () => ledak({ x: W / 2, y: H * .5, n: 26, sudut: -90, sebar: 110, kec: 400, g: 700, warna: w, bentuk: [2], ukuran: .95 }));
        nanti(700, () => pancar(2600, 9, (k) => hujanBintang(k, w)));
      } else {
        nanti(300, () => gerimis(34));
        nanti(400, () => pancar(6500, 42, (k) => gerimis(k)));
      }
      jalan();
    }
    return { meriah, berhenti };
  })();

  // ---------- helper ----------
  const angka = (t) => parseFloat(String(t || '').replace(/\./g, '').replace(',', '.'));
  const desimal = (t) => { const m = String(t || '').split(','); return m.length > 1 ? m[1].replace(/\D/g, '').length : 0; };
  const fmtAngka = (d) => (v) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ',');

  // ---------- HASIL UJIAN ----------
  let hasilTampak = false, tundaHasil = 0;
  function pasangCincin(kode) {
    const svg = document.querySelector('#hasil-screen .skor-ring-svg'), ring = document.querySelector('#hasil-screen .skor-ring');
    if (!svg || !ring) return;
    const w = WARNA[kode] || WARNA.baik;
    let defs = $('hm-defs-h');
    if (!defs) {
      svg.insertAdjacentHTML('afterbegin', `<defs id="hm-defs-h"><linearGradient id="hm-grad-h" x1="0" y1="0" x2="1" y2="1"><stop id="hm-s1" offset="0" stop-color="${w.c2}"/><stop id="hm-s2" offset="1" stop-color="${w.c}"/></linearGradient>
        <linearGradient id="hm-gold-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".5" stop-color="#e0a100"/><stop offset="1" stop-color="#ffd24d"/></linearGradient></defs>`);
      svg.insertAdjacentHTML('beforeend', '<circle class="hm-bezel" cx="60" cy="60" r="58"/>');
    }
    const s1 = $('hm-s1'), s2 = $('hm-s2');
    if (s1) s1.setAttribute('stop-color', w.c2);
    if (s2) s2.setAttribute('stop-color', w.c);
    ring.classList.add('hm-on');
  }
  function hasilMuncul() {
    const card = $('hasil-card'), wrap = $('hasil-icon-wrap'), el = $('hasil-nilai');
    if (!card || !wrap || !el) return;
    const teks = el.textContent, nilai = angka(teks);
    if (isNaN(nilai)) return;
    const kode = card.dataset.kategori || kodeDari(nilai);
    batalAngka(); clearTimeout(tundaHasil);
    wrap.querySelectorAll('.hm-mood').forEach(n => n.remove());
    wrap.classList.add('hm-orb', 'hm-has');
    wrap.insertAdjacentHTML('beforeend', moodSvg(kode));
    pasangCincin(kode);
    el.classList.toggle('hm-panjang', teks.length >= 6);
    hitungNaik(el, nilai, fmtAngka(desimal(teks)), 1700);
    const masihAda = () => { const s = $('hasil-screen'); return !!s && !s.classList.contains('hidden'); };
    tundaHasil = setTimeout(() => { if (masihAda()) Konfeti.meriah(kode, masihAda); }, 650);
  }
  function hasilHilang() { clearTimeout(tundaHasil); batalAngka(); Konfeti.berhenti(); }

  function pantauHasil() {
    const s = $('hasil-screen'); if (!s) return;
    hasilTampak = !s.classList.contains('hidden');
    new MutationObserver(() => {
      const tampak = !s.classList.contains('hidden');
      if (tampak === hasilTampak) return;
      hasilTampak = tampak;
      if (tampak) hasilMuncul(); else hasilHilang();
    }).observe(s, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- HASIL SURVEI ----------
  function surveiHasil(box) {
    if (!box || box.dataset.hm) return;
    box.dataset.hm = '1';
    const tot = box.querySelector('.sv-total b'), kes = box.querySelector('.sv-kes-n'), sumber = tot || kes;
    if (!sumber) return;
    const nilai = angka(sumber.textContent);
    if (isNaN(nilai)) return;
    const kode = kodeDari(nilai);
    box.dataset.hmKat = kode;
    const medal = document.createElement('div');
    medal.className = 'hm-medal';
    medal.innerHTML = `<div class="hm-orb">${moodSvg(kode)}</div>`;
    box.insertBefore(medal, box.firstChild);
    [tot, kes].forEach(e => { if (e) { const t = e.textContent; hitungNaik(e, angka(t), fmtAngka(desimal(t)), 1500); } });
    const masihAda = () => { const s = $('survei-screen'); return box.isConnected && !!s && !s.classList.contains('hidden'); };
    setTimeout(() => { if (masihAda()) Konfeti.meriah(kode, masihAda); }, 500);
  }
  function pantauSurvei() {
    const body = $('sv-body'); if (!body) return;
    new MutationObserver(() => {
      const box = body.querySelector('.sv-hasil');
      if (box) surveiHasil(box);
    }).observe(body, { childList: true });
  }

  function mulai() { pantauHasil(); pantauSurvei(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
