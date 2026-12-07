/* ============================================================================
   v43z238 — UNDUH DETAIL JAWABAN & PEMBAHASAN DARI PORTAL SISWA (Beranda + menu Analisis)
   Masalah: siswa yang lupa mengunduh PDF pembahasan setelah mengerjakan harus membuka Riwayat > Detail Jawaban dulu.
   Sekarang: panel "Unduh Pembahasan" muncul di
     - Beranda (Dashboard): 3 simulasi terbaru + tautan "Lihat semua";
     - menu Analisis: SEMUA simulasi selesai yang pembahasannya dibuka guru.
   Siswa memilih isi PDF (Semua Soal / Yang Salah) lalu menekan tombol; PDF dibuat langsung tanpa membuka layar detail.
   Cara kerja: data diambil dengan aksi lama getDetailJawaban, lalu dibuat PDF oleh UnduhPembahasan.unduh() (tidak diubah),
   jadi isi PDF, gambar soal, rumus, dan aturan guru ("Izinkan siswa mengunduh PDF") sama persis dengan tombol di layar Detail Jawaban.
   Berkas ini hanya MENAMBAH panel; tidak mengubah berkas lain (portal-siswa.js, unduh-pembahasan.js, server).
   ============================================================================ */
const UnduhPembahasanPortal = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMA_JENIS = { literasi: 'Literasi', numerasi: 'Numerasi' };
  const IKON_JENIS = { literasi: 'fa-book-open', numerasi: 'fa-calculator' };
  const WARNA_JENIS = { literasi: '#2563eb', numerasi: '#ea580c' };
  const MAKS_BERANDA = 3;
  const MAKS_DAFTAR = 40;

  let mode = 'semua';        // isi PDF: 'semua' | 'salah'
  let sibuk = false;         // satu PDF dibuat pada satu waktu
  const tidakBisa = {};      // id sesi -> true bila guru mematikan unduh PDF untuk ujian itu

  // ---------- ikon vektor (tanpa Font Awesome) ----------
  const SVG_PDF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="currentColor"/><path d="M14 2v5h5" fill="#fff" opacity=".55"/><path d="M8 12.5h8M8 15.5h8M8 18.5h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>';
  const SVG_UNDUH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SVG_PANAH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0l-6-6m6 6l-6 6" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------- data ----------
  const PS = () => { try { return (typeof PortalSiswa !== 'undefined' && PortalSiswa._PS) || null; } catch (e) { return null; } };
  function jenisDari(r) {
    try { if (typeof Perkembangan !== 'undefined' && typeof Perkembangan.jenisItem === 'function') return Perkembangan.jenisItem(r); } catch (e) { /* pakai cadangan */ }
    const t = String(r.judul || '') + ' ' + String(r.kategori || '');
    return /literasi/i.test(t) ? 'literasi' : (/numerasi/i.test(t) ? 'numerasi' : 'lainnya');
  }
  // Simulasi yang boleh diunduh: selesai, pembahasan dibuka guru, dan Literasi/Numerasi (sama dengan aturan tombol di layar Detail Jawaban).
  function daftar() {
    const P = PS(); const rw = (P && P.data && P.data.riwayat) || [];
    return rw.filter((r) => r && r.id && r.status === 'selesai' && r.detail && NAMA_JENIS[jenisDari(r)]).slice(0, MAKS_DAFTAR);
  }
  function tglTeks(iso) {
    const d = new Date(iso); if (isNaN(d)) return '';
    try { return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  }
  const fmtNilai = (v) => { const n = Number(v); return isNaN(n) || v == null ? '–' : (Math.round(n * 100) / 100).toString().replace('.', ','); };
  const labelMode = () => (mode === 'salah' ? 'Soal yang salah' : 'Semua soal');

  // ---------- tampilan ----------
  function htmlTombol(r, i) {
    const mati = !!tidakBisa[r.id];
    return `<button type="button" class="upp-btn" data-no-ikon data-upp-id="${esc(r.id)}" style="--upp-d:${((i % 4) * 0.35).toFixed(2)}s"${mati ? ' disabled title="Guru tidak mengizinkan unduh PDF untuk simulasi ini."' : ` title="Unduh PDF detail jawaban &amp; pembahasan: ${esc(r.judul)}"`} aria-label="Unduh PDF pembahasan ${esc(r.judul)}">
      <span class="upp-ik">${SVG_PDF}</span>
      <span class="upp-tk"><b>${mati ? 'Tidak tersedia' : 'Unduh PDF'}</b><small>${mati ? 'Dinonaktifkan guru' : labelMode()}</small></span>
      <span class="upp-pn">${SVG_UNDUH}</span></button>`;
  }
  function htmlBaris(r, i) {
    const j = jenisDari(r);
    return `<div class="upp-row"><span class="upp-ri" style="--c:${WARNA_JENIS[j]}"><i class="fa-solid ${IKON_JENIS[j]}"></i></span>
      <div class="upp-rt"><b>${esc(r.judul)}</b><small><span>${esc(tglTeks(r.selesai))}</span><span>${NAMA_JENIS[j]}</span><span class="upp-nilai">Nilai ${fmtNilai(r.nilai)}</span></small></div>${htmlTombol(r, i)}</div>`;
  }
  function htmlSeg() {
    return `<div class="upp-seg" role="group" aria-label="Isi PDF"><button type="button" data-upp-mode="semua" class="${mode === 'semua' ? 'on' : ''}" aria-pressed="${mode === 'semua'}">Semua Soal</button><button type="button" data-upp-mode="salah" class="${mode === 'salah' ? 'on' : ''}" aria-pressed="${mode === 'salah'}">Yang Salah</button></div>`;
  }
  function buatPanel(daftarTampil, total, tempat) {
    const el = document.createElement('section');
    el.className = 'sw-card sw-panel upp-panel'; el.setAttribute('data-upp', tempat);
    const sub = tempat === 'beranda'
      ? 'Lupa mengunduh setelah mengerjakan? Simpan PDF detail jawaban &amp; pembahasan di sini.'
      : 'Semua simulasi yang sudah kamu selesaikan. Unduh PDF detail jawaban &amp; pembahasannya untuk belajar, kapan saja.';
    let isi;
    if (!daftarTampil.length) isi = '<div class="upp-kosong">Belum ada simulasi yang pembahasannya bisa diunduh.<br>Selesaikan simulasi Literasi atau Numerasi, atau tunggu guru membuka pembahasannya.</div>';
    else isi = `<div class="upp-list">${daftarTampil.map(htmlBaris).join('')}</div>`;
    const kaki = (tempat === 'beranda' && total > daftarTampil.length)
      ? `<div class="upp-kaki"><button type="button" class="upp-lihat" data-upp-lihat="1">Lihat semua simulasi (${total})${SVG_PANAH}</button></div>`
      : (tempat === 'beranda' && daftarTampil.length ? '<div class="upp-kaki"><button type="button" class="upp-lihat" data-upp-lihat="1">Buka menu Analisis' + SVG_PANAH + '</button></div>' : '');
    const cat = daftarTampil.length ? '<p class="upp-ket">Isi PDF mengikuti pilihan di atas. Jika guru mematikan unduhan untuk sebuah simulasi, tombolnya tidak aktif.</p>' : '';
    el.innerHTML = `<div class="upp-head"><div class="upp-head-t"><h3>${SVG_PDF} Unduh Detail Jawaban &amp; Pembahasan</h3><p>${sub}</p></div>${daftarTampil.length ? htmlSeg() : ''}</div>${isi}${kaki}${tempat === 'analisis' ? cat : ''}`;
    return el;
  }

  // ---------- pemasangan ke halaman portal ----------
  function pasang() {
    const isi = $('sw-isi'), P = PS(); if (!isi || !P || !P.data) return;
    try {
      if (P.view === 'dashboard') {
        const dash = isi.querySelector('.sw-dash'); if (!dash || dash.querySelector('.upp-panel')) return;
        const hero = dash.querySelector('.sw-hero'); const ada = daftar(); if (!hero || !ada.length) return;
        hero.insertAdjacentElement('afterend', buatPanel(ada.slice(0, MAKS_BERANDA), ada.length, 'beranda'));
      } else if (P.view === 'analisis') {
        const k = isi.querySelector('.sw-konten'); if (!k || k.querySelector('.upp-panel') || !isi.querySelector('#am-s-menu')) return;
        const kepala = k.querySelector('.sw-head'); const el = buatPanel(daftar(), daftar().length, 'analisis');
        if (kepala) kepala.insertAdjacentElement('afterend', el); else k.insertBefore(el, k.firstChild);
      }
    } catch (e) { console.warn('Panel unduh pembahasan gagal dipasang:', e); }
  }
  let jadwal = 0;
  const jadwalkan = () => { if (jadwal) return; jadwal = requestAnimationFrame(() => { jadwal = 0; pasang(); }); };
  function mulaiPantau() {
    const isi = $('sw-isi'); if (!isi) { setTimeout(mulaiPantau, 600); return; }
    new MutationObserver(jadwalkan).observe(isi, { childList: true });   // halaman portal diganti seluruhnya lewat innerHTML
    jadwalkan();
  }

  // ---------- pilihan isi PDF ----------
  function setMode(m) {
    mode = m === 'salah' ? 'salah' : 'semua';
    document.querySelectorAll('.upp-seg button').forEach((b) => { const on = b.getAttribute('data-upp-mode') === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    if (!sibuk) document.querySelectorAll('.upp-btn:not(:disabled) .upp-tk small').forEach((s) => { s.textContent = labelMode(); });
  }

  // ---------- unduh ----------
  function tandaiTidakBisa(id) {
    tidakBisa[id] = true;
    document.querySelectorAll('.upp-btn').forEach((b) => {
      if (b.getAttribute('data-upp-id') !== id) return;
      b.disabled = true; b.title = 'Guru tidak mengizinkan unduh PDF untuk simulasi ini.';
      const t = b.querySelector('.upp-tk b'), s = b.querySelector('.upp-tk small'); if (t) t.textContent = 'Tidak tersedia'; if (s) s.textContent = 'Dinonaktifkan guru';
    });
  }
  async function unduh(id, tombol) {
    if (sibuk || !id) return;
    if (typeof ExamEngine === 'undefined' || typeof UnduhPembahasan === 'undefined' || typeof api !== 'function') { toast('Fitur unduh belum siap. Muat ulang halaman.', 'error'); return; }
    sibuk = true;
    const semuaTombol = Array.from(document.querySelectorAll('.upp-btn'));
    const kecil = (b) => b.querySelector('.upp-tk small');
    const teksAwal = new Map(semuaTombol.map((b) => [b, kecil(b) ? kecil(b).textContent : '']));
    semuaTombol.forEach((b) => { b.disabled = true; });
    if (tombol) { tombol.classList.add('sibuk'); if (kecil(tombol)) kecil(tombol).textContent = 'Mengambil data soal...'; }
    // teruskan progres dari UnduhPembahasan (teks "Memuat gambar soal (x/y)...") ke tombol ini
    const sub = $('dj-pdf-sub'); let pantau = null;
    if (sub && tombol && typeof MutationObserver === 'function') {
      pantau = new MutationObserver(() => {   // teks dipendekkan supaya muat di tombol
        const t = sub.textContent || ''; if (!t || t.length > 48 || !kecil(tombol)) return;
        const g = /^Memuat gambar soal \((\d+\/\d+)\)/.exec(t);
        kecil(tombol).textContent = g ? 'Memuat gambar (' + g[1] + ')…' : (/^Menyiapkan/.test(t) ? 'Menyiapkan PDF…' : t.replace(/\.\.\.$/, '…'));
      });
      pantau.observe(sub, { childList: true, characterData: true, subtree: true });
    }
    try {
      const u = (typeof state !== 'undefined' && state.user) || {};
      const res = await api('getDetailJawaban', { sesiId: id, siswaId: u.id || '' });
      if (!res || !res.ok) { toast((res && res.error) || 'Gagal memuat detail jawaban.', 'error'); return; }
      if (res.unduhPdf === false) { tandaiTidakBisa(id); toast('Guru tidak mengizinkan unduh PDF untuk simulasi ini.', 'info'); return; }
      const items = res.items || [];
      if (!items.length) { toast('Belum ada soal yang bisa dibahas untuk simulasi ini.', 'info'); return; }
      const adaSalah = items.some((it) => it.status !== 'benar');
      ExamEngine.detailItems = items;
      ExamEngine.detailMeta = { judul: res.judulUjian || '', kategori: res.kategori || '', unduhPdf: true, nilai: res.nilai, lulus: res.lulus };
      ExamEngine.detailFilter = (mode === 'salah' && adaSalah) ? 'salah' : 'semua';
      if (mode === 'salah' && !adaSalah) toast('Semua jawabanmu benar, jadi PDF memuat semua soal.', 'info');
      await UnduhPembahasan.unduh();
    } catch (e) {
      console.error(e);
      toast('PDF gagal dibuat: ' + ((e && e.message) || e), 'error');
    } finally {
      if (pantau) pantau.disconnect();
      sibuk = false;
      document.querySelectorAll('.upp-btn').forEach((b) => {
        b.classList.remove('sibuk');
        if (!tidakBisa[b.getAttribute('data-upp-id')]) b.disabled = false;
        const s = kecil(b); if (s && !tidakBisa[b.getAttribute('data-upp-id')]) s.textContent = labelMode();
      });
      teksAwal.clear();
    }
  }

  // ---------- klik (satu pendengar untuk semua tombol panel) ----------
  document.addEventListener('click', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-upp-id], [data-upp-mode], [data-upp-lihat]') : null;
    if (!t) return;
    if (t.hasAttribute('data-upp-id')) { if (!t.disabled) unduh(t.getAttribute('data-upp-id'), t); }
    else if (t.hasAttribute('data-upp-mode')) setMode(t.getAttribute('data-upp-mode'));
    else if (t.hasAttribute('data-upp-lihat')) { try { PortalSiswa.buka('analisis'); } catch (e) { /* abaikan */ } }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulaiPantau); else mulaiPantau();
  return { unduh, setMode, pasang };
})();
