/* ============================================================================
   IKON INFO (v43z157) — mengubah teks keterangan panjang di menu Portal Guru & Portal Siswa
   menjadi ikon "i" kecil. Isi tampil sebagai kartu saat ikon disorot / diketuk.

   Cara kerja: elemen keterangan yang cocok dengan ATURAN di bawah disembunyikan (teksnya tetap utuh di
   halaman, tidak diubah) dan ikon dipasang di samping judulnya (atau sebagai penanda kecil bila tidak
   ada judul). Menu yang dirender ulang oleh skrip lain ikut diproses otomatis (MutationObserver).
   Tidak menyentuh: pesan galat, status "memuat/kosong", isi soal, isi pengumuman, layar ujian, layar login,
   dialog (modal), panduan lipat (<details>), dan dokumen cetak/PDF.
   ============================================================================ */
(function () {
  'use strict';
  if (window.InfoIkon) return;

  const G = '#guru-portal .main > section';
  const S = '#sw-isi';
  const judulDi = (sel) => (el) => { const p = el.closest(sel); return p ? p : null; };
  // ATURAN: sel = elemen teks panjang; min = panjang teks minimum (karakter); jangkar = elemen judul tempat ikon dipasang
  // (bila kosong/tidak ada -> penanda kecil "i + label" menggantikan teks di tempatnya); label = tulisan di penanda kecil.
  const ATURAN = [
    // judul menu guru: subjudul banner
    { sel: G + ' .menu-hero p.subtitle', min: 40, jangkar: (el) => { const t = el.closest('.menu-hero-teks, .menu-hero'); return t && t.querySelector('h2'); } },
    // menu guru tanpa banner (Leaderboard, Leaderboard Survei): subjudul tepat di bawah judul
    { sel: G + ' > p.subtitle', min: 40, jangkar: (el) => { const h = el.previousElementSibling; return h && /^H[1-4]$/.test(h.tagName) ? h : null; } },
    // kepala halaman siswa: subjudul
    { sel: S + ' .sw-head > div > p', min: 40, jangkar: (el) => el.parentNode && el.parentNode.querySelector('h2') },
    // Pengaturan: keterangan di bawah judul kartu
    { sel: G + ' .pg-kepala > div > p', min: 90, jangkar: (el) => el.parentNode && el.parentNode.querySelector('h3') },
    // Status Login: penjelasan mode kunci perangkat
    { sel: G + ' .sl-mode p', min: 40, jangkar: (el) => el.parentNode && el.parentNode.querySelector('b') },
    // Pengaturan > Tampilan & Tema: petunjuk tiap bagian
    { sel: G + ' .tm-hint', min: 90, label: 'Petunjuk', jangkar: (el) => { const s = el.closest('.tm-sec'); return s && s.querySelector('h4'); } },
    // catatan di bawah tabel/daftar (guru)
    { sel: G + ' .ls-catatan, ' + G + ' .lg-catatan, ' + G + ' .al-catatan, ' + G + ' .am-catatan', min: 90, label: 'Catatan' },
    // Pengaturan: keterangan di bawah tombol aksi (cadangan, sinkronisasi)
    { sel: G + ' .pg-aksi-kartu > p', min: 90, label: 'Keterangan' },
    // keterangan langsung di dalam panel (guru)
    { sel: G + ' .panel > p.subtitle', min: 90, label: 'Keterangan' },
    // catatan di bawah tabel/grafik (siswa): ikon di judul panelnya
    { sel: S + ' .sw-note', min: 90, label: 'Catatan', jangkar: (el) => { const k = el.closest('.sw-card'); return k && k.querySelector('.sw-ph h3'); } },
    // Profil Saya (siswa)
    { sel: S + ' .sw-pf-info', min: 90, label: 'Informasi' }
  ];
  const SEL_SEMUA = ATURAN.map((a) => a.sel).join(', ');
  const LEWATI = 'details, .modal, .modal-backdrop, #cetak-area, #login-screen, #ujian-screen, .sw-galat, .sw-kosong, .lat-root, #sw-latihan, [data-ii-skip]';

  // Menu Latihan siswa sudah punya ikon sendiri (latihan.js) untuk kepala halamannya
  function dilewati(el) {
    if (el.closest(LEWATI)) return true;
    if (el.closest('.sw-head')) { const k = el.closest('.sw-konten'); if (k && k.querySelector('#sw-latihan')) return true; }
    return false;
  }
  const teksPanjang = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().length;
  const ikonAda = (jangkar) => !!(jangkar && jangkar.querySelector(':scope > .ii-i'));

  function buatTombol(sumber, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ii-i' + (label ? ' ii-chip' : '');
    b.setAttribute('aria-label', 'Lihat informasi' + (label ? ': ' + label : ''));
    b.setAttribute('aria-expanded', 'false');
    if (label) { const s = document.createElement('span'); s.className = 'ii-lb'; s.textContent = label; b.appendChild(s); }
    b.__sumber = sumber;
    return b;
  }

  function pasang(el, aturan) {
    el.setAttribute('data-ii', '1');
    let jangkar = null;
    try { jangkar = aturan.jangkar ? aturan.jangkar(el) : null; } catch (e) { jangkar = null; }
    if (jangkar && ikonAda(jangkar)) jangkar = null; // satu judul hanya satu ikon; sisanya jadi penanda kecil
    let tombol;
    if (jangkar) {
      tombol = buatTombol(el, '');
      jangkar.appendChild(tombol);
    } else {
      tombol = buatTombol(el, aturan.label || 'Keterangan');
      const w = document.createElement('div'); w.className = 'ii-baris';
      w.appendChild(tombol); tombol.__pembungkus = w;
      el.parentNode.insertBefore(w, el);
    }
    el.classList.add('ii-sumber');
  }

  function pindai() {
    // bersihkan ikon yatim (teks aslinya sudah dihapus dari halaman oleh render ulang)
    document.querySelectorAll('.ii-i').forEach((b) => {
      const s = b.__sumber;
      if (!s || !s.isConnected) { if (b.__pembungkus) b.__pembungkus.remove(); else b.remove(); if (aktif === b) tutup(); }
      else b.hidden = teksPanjang(s) < 1;
    });
    ATURAN.forEach((a) => {
      let daftar; try { daftar = document.querySelectorAll(a.sel); } catch (e) { return; }
      daftar.forEach((el) => {
        if (el.getAttribute('data-ii') || dilewati(el)) return;
        if (teksPanjang(el) < a.min) return;
        pasang(el, a);
      });
    });
  }

  // ---------------- kartu isi ----------------
  let tip = null, aktif = null, tTutup = 0;
  const bisaHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  function kartu() {
    if (tip) return tip;
    tip = document.createElement('div'); tip.id = 'ii-tip'; tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    tip.addEventListener('mouseenter', () => clearTimeout(tTutup));
    tip.addEventListener('mouseleave', () => { if (bisaHover) jadwalTutup(); });
    return tip;
  }
  function isiHtml(btn) {
    const s = btn.__sumber; if (!s || !s.isConnected) return '';
    const c = s.cloneNode(true);
    c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    c.removeAttribute('id');
    return c.innerHTML;
  }
  function tutup() {
    clearTimeout(tTutup);
    if (tip) tip.classList.remove('on');
    if (aktif) { aktif.setAttribute('aria-expanded', 'false'); aktif = null; }
  }
  function jadwalTutup() { clearTimeout(tTutup); tTutup = setTimeout(tutup, 140); }
  function buka(btn) {
    clearTimeout(tTutup);
    const html = isiHtml(btn); if (!html) return;
    if (aktif && aktif !== btn) aktif.setAttribute('aria-expanded', 'false');
    const t = kartu(); aktif = btn; btn.setAttribute('aria-expanded', 'true');
    t.innerHTML = html;
    const lebar = Math.min(340, window.innerWidth - 24);
    t.style.width = lebar + 'px'; t.style.left = '0px'; t.style.top = '0px'; t.classList.add('on'); t.scrollTop = 0;
    const r = btn.getBoundingClientRect(), tinggi = t.offsetHeight;
    const kiri = Math.max(12, Math.min(r.left + r.width / 2 - lebar / 2, window.innerWidth - lebar - 12));
    let atas = r.bottom + 8;
    if (atas + tinggi > window.innerHeight - 12 && r.top - 8 - tinggi > 12) atas = r.top - 8 - tinggi;
    t.style.left = kiri + 'px'; t.style.top = Math.max(12, atas) + 'px';
  }
  const tombolDari = (e) => (e.target && e.target.closest ? e.target.closest('.ii-i') : null);

  document.addEventListener('click', (e) => {
    const b = tombolDari(e);
    if (b) { e.preventDefault(); e.stopPropagation(); if (bisaHover || aktif !== b) buka(b); else tutup(); return; }
    if (!(e.target && e.target.closest && e.target.closest('#ii-tip'))) tutup();
  }, true);
  if (bisaHover) {
    document.addEventListener('mouseover', (e) => { const b = tombolDari(e); if (b) buka(b); });
    document.addEventListener('mouseout', (e) => { const b = tombolDari(e); if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) jadwalTutup(); });
  }
  document.addEventListener('focusout', (e) => { const b = tombolDari(e); if (b && b === aktif) jadwalTutup(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
  window.addEventListener('scroll', (e) => { if (tip && e.target && e.target.nodeType === 1 && tip.contains(e.target)) return; tutup(); }, true);
  window.addEventListener('resize', tutup);

  // ---------------- pantau halaman: menu yang dirender ulang ikut diproses ----------------
  let tPindai = 0;
  function jadwalkan() { clearTimeout(tPindai); tPindai = setTimeout(pindai, 60); }
  function mulai() {
    pindai();
    try {
      new MutationObserver((muts) => {
        for (const m of muts) {
          const n = m.target && (m.target.nodeType === 1 ? m.target : m.target.parentElement);
          if (n && n.closest && n.closest('#ii-tip, #ujian-screen, #login-screen')) continue;
          jadwalkan(); return;
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) { /* abaikan */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();

  window.InfoIkon = { pindai, tutup };
})();
