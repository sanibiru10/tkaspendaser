/* ============================================================================
   MENU SISWA HP/TABLET (v43z158) — bilah bawah satu baris + sidebar geser (laci)
   Cara kerja (tidak mengubah portal-siswa.js):
   - Bilah bawah hanya menampilkan menu UTAMA (daftar di bawah) + tombol "Menu".
     Menu lain tetap ada di halaman tetapi disembunyikan dari bilah (kelas ms-sek) dan muncul di sidebar.
   - Tombol "Menu" membuka sidebar dari kiri: profil, semua menu, Profil Saya, dan Mulai Simulasi.
   - Isi sidebar dibaca dari tombol menu yang sudah ada, jadi menu baru otomatis ikut.
   - Tertutup bila: ketuk tirai gelap, tombol X, Esc, geser ke kiri, pindah halaman, tombol Kembali HP.
   Mau mengganti menu yang tampil di bilah bawah? Ubah UTAMA di bawah ini (maks. 4 agar tetap satu baris).
   ============================================================================ */
(function () {
  'use strict';
  if (window.MenuSiswa) return;

  const UTAMA = ['dashboard', 'latihan', 'analisis', 'leaderboard'];
  const MQ = window.matchMedia ? window.matchMedia('(max-width: 960px)') : null;
  const $ = (id) => document.getElementById(id);

  let laci = null, tirai = null, terbuka = false, pemicu = null, htmlOverflow = '';

  function el(tag, cls, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k]));
    return e;
  }

  // ---------------- bilah bawah ----------------
  function sinkron() {
    const nav = document.querySelector('#sw-side .sw-nav');
    if (!nav) return;
    let adaSekunderAktif = false;
    nav.querySelectorAll('button[data-v]').forEach((b) => {
      const sek = UTAMA.indexOf(b.dataset.v) < 0;
      if (b.classList.contains('ms-sek') !== sek) b.classList.toggle('ms-sek', sek);
      if (sek && b.classList.contains('on')) adaSekunderAktif = true;
    });
    const pl = document.querySelector('#sw-side .sw-profil-link');
    if (pl && pl.classList.contains('on')) adaSekunderAktif = true;

    let m = nav.querySelector(':scope > .ms-btn');
    if (!m) {
      m = el('button', 'ms-btn', { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'ms-laci', 'aria-label': 'Buka menu lengkap' });
      m.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i><span>Menu</span>';
      nav.appendChild(m);
    } else if (m !== nav.lastElementChild) nav.appendChild(m);
    const aktif = terbuka || adaSekunderAktif;
    if (m.classList.contains('on') !== aktif) m.classList.toggle('on', aktif);
    const ex = terbuka ? 'true' : 'false';
    if (m.getAttribute('aria-expanded') !== ex) m.setAttribute('aria-expanded', ex);
  }

  // ---------------- laci ----------------
  function bangun() {
    if (laci) return;
    tirai = el('div', 'ms-tirai', { 'aria-hidden': 'true' });
    laci = el('aside', 'ms-laci', { id: 'ms-laci', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu siswa', 'aria-hidden': 'true' });
    document.body.appendChild(tirai);
    document.body.appendChild(laci);
    tirai.addEventListener('click', tutup);
    laci.addEventListener('click', (e) => {
      const t = e.target.closest ? e.target.closest('[data-ms]') : null;
      if (!t) return;
      const aksi = t.getAttribute('data-ms');
      if (aksi === 'tutup') { tutup(); return; }
      if (aksi === 'keluar') { tutup(true); try { PortalSiswa.keluar(); } catch (x) { /* abaikan */ } return; }
      if (aksi === 'mulai') { tutup(true); try { PortalSiswa.mulaiSimulasi(); } catch (x) { /* abaikan */ } return; }
      if (aksi === 'buka') { const v = t.getAttribute('data-v'); tutup(true); try { PortalSiswa.buka(v); } catch (x) { /* abaikan */ } }
    });
    // geser ke kiri = tutup
    let x0 = 0, y0 = 0, geser = false;
    laci.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; geser = true; }, { passive: true });
    laci.addEventListener('touchmove', (e) => {
      if (!geser) return; const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.6) { geser = false; tutup(); }
    }, { passive: true });
    laci.addEventListener('touchend', () => { geser = false; }, { passive: true });
  }

  function isi() {
    const side = $('sw-side'); if (!side) return false;
    laci.textContent = '';

    // kepala: profil
    const kepala = el('div', 'ms-kepala');
    const av = side.querySelector('.sw-prof .sw-av');
    if (av) kepala.appendChild(av.cloneNode(true));
    const nama = el('div', 'ms-nama');
    const b = el('b'); b.textContent = (side.querySelector('.sw-prof b') || {}).textContent || 'Siswa';
    const sm = el('small'); sm.textContent = (side.querySelector('.sw-prof small') || {}).textContent || '';
    nama.appendChild(b); if (sm.textContent) nama.appendChild(sm);
    kepala.appendChild(nama);
    const x = el('button', 'ms-tutup', { type: 'button', 'data-ms': 'tutup', 'aria-label': 'Tutup menu' });
    x.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
    kepala.appendChild(x);
    laci.appendChild(kepala);

    // daftar menu
    const body = el('nav', 'ms-isi', { 'aria-label': 'Menu siswa' });
    const lb = el('div', 'ms-label'); lb.textContent = 'Menu'; body.appendChild(lb);
    side.querySelectorAll('.sw-nav button[data-v]').forEach((t) => {
      const ik = t.querySelector('i');
      body.appendChild(butir(t.dataset.v, ik ? ik.className : 'fa-solid fa-circle', t.getAttribute('aria-label') || (t.textContent || '').trim(), t.classList.contains('on')));
    });
    const pl = side.querySelector('.sw-profil-link');
    if (pl) {
      body.appendChild(el('div', 'ms-pemisah'));
      body.appendChild(butir('profil', 'fa-solid fa-id-card', 'Profil Saya', pl.classList.contains('on')));
    }
    laci.appendChild(body);

    // kaki: Mulai Simulasi
    const kaki = el('div', 'ms-kaki');
    const cta = el('button', 'ms-cta', { type: 'button', 'data-ms': 'mulai' });
    cta.innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Mulai Simulasi';
    kaki.appendChild(cta);
    const kel = el('button', 'ms-keluar', { type: 'button', 'data-ms': 'keluar' });   // v43z216
    kel.innerHTML = '<i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Keluar';
    kaki.appendChild(kel);
    laci.appendChild(kaki);
    return true;
  }

  function butir(v, ikon, label, aktif) {
    const t = el('button', 'ms-item' + (aktif ? ' on' : ''), { type: 'button', 'data-ms': 'buka', 'data-v': v });
    if (aktif) t.setAttribute('aria-current', 'page');
    const i = el('i', ikon); i.setAttribute('aria-hidden', 'true');
    const s = el('span'); s.textContent = label;
    t.appendChild(i); t.appendChild(s);
    return t;
  }

  function buka() {
    if (terbuka || (MQ && !MQ.matches)) return;
    const sw = $('sw-screen'); if (!sw || sw.classList.contains('hidden')) return;
    bangun();
    if (!isi()) return;
    pemicu = document.activeElement;
    terbuka = true;
    htmlOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    laci.setAttribute('aria-hidden', 'false');
    // dua frame supaya transisi geser terpicu
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!terbuka) return;
      tirai.classList.add('on'); laci.classList.add('on');
      const f = laci.querySelector('.ms-item.on') || laci.querySelector('.ms-item');
      try { f && f.focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
    }));
    sinkron();
  }

  function tutup(tanpaFokus) {
    if (!terbuka) return;
    terbuka = false;
    document.documentElement.style.overflow = htmlOverflow;
    if (tirai) tirai.classList.remove('on');
    if (laci) { laci.classList.remove('on'); laci.setAttribute('aria-hidden', 'true'); }
    if (tanpaFokus !== true) {
      const m = document.querySelector('#sw-side .ms-btn');
      try { (m && m.isConnected ? m : pemicu) && (m && m.isConnected ? m : pemicu).focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
    }
    pemicu = null;
    sinkron();
  }

  // ---------------- pemantau ----------------
  document.addEventListener('click', (e) => {
    const m = e.target.closest ? e.target.closest('#sw-side .ms-btn') : null;
    if (!m) return;
    e.preventDefault(); e.stopPropagation();
    if (terbuka) tutup(); else buka();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && terbuka) { e.preventDefault(); tutup(); } });
  if (MQ) { const f = () => { if (!MQ.matches) tutup(true); }; if (MQ.addEventListener) MQ.addEventListener('change', f); else if (MQ.addListener) MQ.addListener(f); }

  function mulai() {
    const side = $('sw-side');
    if (side) {
      try { new MutationObserver(sinkron).observe(side, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } catch (e) { /* abaikan */ }
      sinkron();
    }
    const sw = $('sw-screen');
    if (sw) {
      try { new MutationObserver(() => { if (terbuka && sw.classList.contains('hidden')) tutup(true); }).observe(sw, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* abaikan */ }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();

  window.MenuSiswa = { buka, tutup, terbuka: () => terbuka, sinkron };
})();
