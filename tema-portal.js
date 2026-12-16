/* ============================================================================
   v43z423 — PORTAL SISWA mengikuti tema pilihan guru
   - Yang ikut berubah: Portal Siswa (#sw-screen): header, dashboard, sidebar, bilah bawah,
     tombol "Menu" beserta laci menunya, dan halaman-halaman menu.
   - Yang TIDAK berubah (tetap biru asli TKA): login, konfirmasi data & token, soal, survei.
   - Cara: warna BIRU pada aturan CSS portal diganti ke warna tema dengan tingkat terang
     (luminans) yang sama, sehingga keterbacaan tulisan tidak berubah. Warna lain
     (emas, hijau, oranye, ikon warna-warni) dibiarkan.
   - Tema "TKA Pusmendik" = semua warna dikembalikan persis seperti aslinya.
   v43z424 — tiga area yang tampil DI LUAR #sw-screen kini ikut tema, hanya bila dibuka dari Portal Siswa:
     1. dialog "Keluar dari Aplikasi" (kelas .dlg-keluar, hanya dibuat oleh PortalSiswa.keluar);
     2. jendela "Foto & Karakter Profil" (#fp-overlay dari foto-profil.js): diberi kelas .fp-portal
        hanya bila Portal Siswa sedang tampil; dibuka dari layar konfirmasi/guru tetap seperti asli;
     3. ikon kamera kecil (.fp-cam) pada foto profil di sidebar dan banner dashboard.
   ============================================================================ */
(function () {
  'use strict';
  if (window.TemaPortal || typeof Warna === 'undefined' || typeof Tampilan === 'undefined') return;
  const W = Warna;
  const PORTAL = /#sw-screen|#sw-side|#sw-isi|\.sw-(?!entry)|\.ms-|\.lat-root|\.dlg-keluar/;
  const BUKAN = /#siswa-portal|#ujian-screen|#survei-screen|#login-screen|#guru|\.sw-entry|\.anbk-konf/;
  const RE_WARNA = /#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{3,4}\b|rgba?\([^()]*\)/gi;
  // variabel warna milik anbk.css yang ditimpa khusus di #sw-screen (nilai asli TKA)
  const VAR_ANBK = {
    '--a-hdr': '#326698', '--a-hdr-l': '#2773b2', '--a-hdr-p': '#3379b6', '--a-blue': '#0d6efd', '--a-blue-d': '#0b5ed7', '--a-bg': '#f0f4f8',
    '--c-primary': '#0d6efd', '--c-primary-dark': '#0b5ed7', '--c-secondary': '#0d6efd', '--c-accent': '#0d6efd',
    '--c-bg': '#f0f4f8', '--c-hover': '#f3f7fe', '--ui-btn-bg': '#0d6efd'
  };
  // variabel dialog berisi tiga angka RGB telanjang (dipakai sebagai rgba(var(--dlg-glow), .x)), bukan token warna
  const VAR_TIGA = /^--dlg-(?:btn-)?glow$/;
  const asli = new Map();   // aturan CSS -> teks asli
  let dasar = null, gaya = null, gayaFp = null, jadwal = 0;

  function temaDasar() {
    const t = Tampilan.aktif;
    if (!t || (t.ui && t.ui.skin === 'anbk') || String(t.primary).toLowerCase() === '#0d6efd') return null;
    const sb = getComputedStyle(document.documentElement).getPropertyValue('--c-sidebar').trim();
    const hs = W.valid(sb) ? W.hsl(sb) : null;
    const terang = W.hsl(t.primary);
    return { terang, gelap: (hs && hs[1] > 25 && hs[2] < 45) ? hs : terang };
  }

  // warna biru -> warna tema dengan luminans sama
  function ubahRgb(r, g, b) {
    const hex = '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    const [h, s] = W.hsl(hex);
    if (h < 190 || h > 250 || s < 18) return null;
    const lum = W.lum(hex);
    const d = lum < .12 ? dasar.gelap : dasar.terang;
    const sat = s * Math.min(1, d[1] / 75);
    let a = 0, z = 100, out = hex;
    for (let i = 0; i < 18; i++) {
      const l = (a + z) / 2; out = W.dariHsl(d[0], sat, l);
      if (W.lum(out) < lum) a = l; else z = l;
    }
    return W.hex2rgb(out);
  }
  function ubahWarna(token) {
    let r, g, b, al = null;
    if (token[0] === '#') {
      let x = token.slice(1);
      if (x.length < 6) x = x.split('').map(c => c + c).join('');
      [r, g, b] = [0, 2, 4].map(i => parseInt(x.substr(i, 2), 16));
      if (x.length === 8) al = +(parseInt(x.substr(6), 16) / 255).toFixed(3);
    } else {
      const p = token.slice(token.indexOf('(') + 1, -1).split(/[\s,\/]+/).filter(Boolean);
      if (p.length < 3 || p.slice(0, 3).some(v => !/^[\d.]+$/.test(v))) return token;
      [r, g, b] = p.map(Number); if (p.length > 3) al = p[3];
    }
    const c = ubahRgb(r, g, b);
    if (!c) return token;
    return al === null ? `rgb(${c.join(', ')})` : `rgba(${c.join(', ')}, ${al})`;
  }
  const ubahTeks = (css) => css.replace(RE_WARNA, ubahWarna);
  function ubahNilai(nama, nilai) {
    if (VAR_TIGA.test(nama)) {
      const m = nilai.match(/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*$/);
      const c = m && ubahRgb(+m[1], +m[2], +m[3]);
      return c ? c.join(', ') : nilai;
    }
    return ubahTeks(nilai);
  }

  function milikPortal(sel) { return sel.split(',').every(s => PORTAL.test(s) && !BUKAN.test(s)); }

  // Hanya deklarasi yang berisi warna biru yang disentuh. Menulis ulang seluruh cssText tidak dipakai karena
  // bisa menghilangkan "background-clip: text" (nama di header menjadi kotak polos).
  function catat(st) {
    const dek = [];
    for (const d of st.cssText.split(/;(?=\s|$)/)) {
      const i = d.indexOf(':'); if (i < 0) continue;
      const nama = d.slice(0, i).trim(); let nilai = d.slice(i + 1).trim(), prio = '';
      if (/!\s*important$/.test(nilai)) { prio = 'important'; nilai = nilai.replace(/\s*!\s*important$/, ''); }
      // --ic1/--ic2 = warna ikon menu yang memang sengaja berwarna-warni: jangan diubah
      if (/^--ic\d/.test(nama)) continue;
      RE_WARNA.lastIndex = 0;
      if (RE_WARNA.test(nilai) || (VAR_TIGA.test(nama) && /^\s*\d+\s*,/.test(nilai))) dek.push([nama, nilai, prio]);
    }
    const klip = ['-webkit-background-clip', 'background-clip']
      .map(n => [n, st.getPropertyValue(n), st.getPropertyPriority(n)]).filter(k => k[1] === 'text');
    return { dek, klip, diubah: false };
  }
  function pasang(st, a) {
    let tulis = false;
    for (const [nama, nilai, prio] of a.dek) {
      const baru = dasar ? ubahNilai(nama, nilai) : nilai;
      if (baru === nilai && !a.diubah) continue;
      st.setProperty(nama, baru, prio); tulis = true;
    }
    if (tulis) { for (const [n, v, p] of a.klip) st.setProperty(n, v, p); a.diubah = !!dasar; }
  }

  function telusuri(rules) {
    for (const r of rules) {
      if (r.selectorText) {
        if (!milikPortal(r.selectorText)) continue;
        if (!asli.has(r)) { if (!dasar) continue; asli.set(r, catat(r.style)); }
        pasang(r.style, asli.get(r));
      } else if (r.cssRules) telusuri(r.cssRules);
    }
  }

  function varLayar() {
    if (!dasar) { if (gaya) gaya.textContent = ''; return; }
    if (!gaya) { gaya = document.createElement('style'); gaya.id = 'tema-portal-var'; document.head.appendChild(gaya); }
    const isi = Object.keys(VAR_ANBK).map(k => `${k}:${ubahTeks(VAR_ANBK[k])}`).join(';');
    gaya.textContent = `#sw-screen.anbk-page{${isi}}`;
  }

  // ---- v43z424: jendela Foto & Karakter + ikon kamera (gaya foto-profil.js tidak berselektor portal) ----
  // Aturan di <style id="foto-profil-css"> disalin ke <style id="tema-portal-fp"> dengan warna biru diganti dan
  // selektor dipersempit: .fp-overlay.fp-portal (jendela yang dibuka dari Portal Siswa) dan #sw-screen (ikon kamera).
  // Aturan aslinya tidak disentuh, sehingga jendela yang dibuka dari layar lain tetap biru TKA.
  function bagiSelektor(t) {
    const hasil = []; let dalam = 0, awal = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '(' || c === '[') dalam++; else if (c === ')' || c === ']') dalam--;
      else if (c === ',' && !dalam) { hasil.push(t.slice(awal, i).trim()); awal = i + 1; }
    }
    hasil.push(t.slice(awal).trim());
    return hasil.filter(Boolean);
  }
  function salinFp() {
    if (!gayaFp) { gayaFp = document.createElement('style'); gayaFp.id = 'tema-portal-fp'; document.head.appendChild(gayaFp); }
    const sumber = document.getElementById('foto-profil-css');
    if (!dasar || !sumber || !sumber.sheet) { gayaFp.textContent = ''; return; }
    let teks = '';
    for (const r of sumber.sheet.cssRules) {
      if (!r.selectorText) continue;   // @keyframes / @media tidak berisi warna biru yang perlu diubah
      const bagian = bagiSelektor(r.selectorText).filter(s => !/^#sw-screen/.test(s));   // yang berawalan #sw-screen sudah ditangani telusuri()
      if (!bagian.length) continue;
      const a = catat(r.style); if (!a.dek.length) continue;
      const isi = a.dek.map(([n, v, p]) => `${n}:${ubahNilai(n, v)}${p ? ' !important' : ''}`).join(';');
      const sel = [];
      for (const s of bagian) {
        if (/^\.fp-overlay(?![\w-])/.test(s)) sel.push(s.replace(/^\.fp-overlay/, '.fp-overlay.fp-portal'));
        else sel.push('.fp-overlay.fp-portal ' + s, '#sw-screen ' + s);
      }
      teks += `${sel.join(',')}{${isi}}\n`;
    }
    // bingkai pop up Keluar: cincin gradien (ada bagian biru muda) dan bayangan berasal dari kartu dialog bersama,
    // jadi hanya kartu ber-kelas .dlg-keluar yang diberi salinan berwarna tema (dialog lain tidak berubah)
    for (const sh of document.styleSheets) {
      if (sh.ownerNode === gaya || sh.ownerNode === gayaFp) continue;
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of rules) {
        if (!r.selectorText || r.selectorText.trim() !== '.dlg-backdrop .dlg-card') continue;
        const a = catat(r.style);
        const isi = a.dek.filter(d => !d[0].startsWith('--')).map(([n, v, p]) => `${n}:${ubahNilai(n, v)}${p ? ' !important' : ''}`).join(';');
        if (isi) teks += `.dlg-backdrop .dlg-card.dlg-keluar{${isi}}\n`;
      }
    }
    if (gayaFp.textContent !== teks) gayaFp.textContent = teks;
  }
  const portalTampil = () => { const e = document.getElementById('sw-screen'); return !!e && !e.classList.contains('hidden'); };
  // jendela dibuat foto-profil.js lalu ditempel ke <body>; tandai sebelum sempat tergambar (callback MutationObserver = microtask)
  new MutationObserver((ms) => {
    if (!portalTampil()) return;
    for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('fp-overlay')) n.classList.add('fp-portal');
  }).observe(document.body, { childList: true });

  // bilah status HP: halaman yang dikunci asli TKA memakai biru TKA
  function bilahStatus() {
    const mt = document.querySelector('meta[name="theme-color"]');
    if (!mt) return;
    const tampil = (id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); };
    let warna = null;
    if (['login-screen', 'siswa-portal', 'ujian-screen', 'survei-screen'].some(tampil)) warna = '#326698';
    else if (tampil('sw-screen')) warna = dasar ? ubahTeks('#326698') : '#326698';
    else warna = getComputedStyle(document.documentElement).getPropertyValue('--c-sidebar').trim();
    if (warna && mt.getAttribute('content') !== warna) mt.setAttribute('content', warna);
  }

  function terapkan() {
    jadwal = 0;
    dasar = temaDasar();
    for (const s of document.styleSheets) {
      if (s.ownerNode === gaya || s.ownerNode === gayaFp) continue;
      let rules; try { rules = s.cssRules; } catch (e) { continue; } // CSS dari CDN dilewati
      telusuri(rules);
    }
    varLayar();
    salinFp();
    bilahStatus();
  }
  function minta() { if (!jadwal) jadwal = requestAnimationFrame(terapkan); }

  new MutationObserver(minta).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-skin', 'data-mode', 'data-depth'] });
  // berkas CSS / <style> yang datang belakangan ikut diwarnai
  new MutationObserver((ms) => {
    if (ms.some(m => [...m.addedNodes].some(n => /^(STYLE|LINK)$/.test(n.nodeName) && n !== gaya && n !== gayaFp))) minta();
  }).observe(document.head, { childList: true });
  document.addEventListener('load', (e) => { if (e.target && e.target.nodeName === 'LINK') minta(); }, true);
  // pindah layar -> warna bilah status disesuaikan
  const layar = new MutationObserver(bilahStatus);
  ['login-screen', 'siswa-portal', 'sw-screen', 'ujian-screen', 'survei-screen', 'guru-screen'].forEach((id) => {
    const e = document.getElementById(id); if (e) layar.observe(e, { attributes: true, attributeFilter: ['class'] });
  });

  window.TemaPortal = { terapkan };
  terapkan();
})();
