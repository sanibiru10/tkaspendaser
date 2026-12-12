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
   v43z368: di menu Analisis tiap simulasi mendapat tombol "Lihat Detail" (di atas Unduh PDF) untuk membaca detail jawaban &
   pembahasan langsung di layar HP tanpa mengunduh. Memakai layar Detail Jawaban yang sudah ada (PortalSiswa.detail), jadi isi,
   rumus, gambar, dan aturan guru sama persis. Tombol Kembali di layar itu membawa siswa kembali ke menu Analisis.
   Pilihan "Semua Soal / Yang Salah" ikut menentukan soal yang tampil. Beranda TIDAK berubah.
   v43z372: Unduh PDF ditahan selama Lihat Detail masih membuka layar (data detail dipakai bersama).
   v43z371: pilihan tab & label diterapkan saat render pertama (tanpa kedipan di simulasi + survei); gulir dipulihkan lagi bila panel baru tiba lambat.
   v43z370: label Kembali menjadi "Kembali ke Analisis"; gulir dipulihkan saat panel tampil (bukan jeda tetap).
   v43z369: tanda "kembali ke Analisis" dibersihkan bila layar detail dibuka dari pintu lain / sudah ditinggalkan; galat jaringan diberi pesan.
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
  let membuka = false;       // v43z368: satu layar detail dibuka pada satu waktu
  let sedangLihat = false;   // v43z369: true hanya selama tombol Lihat Detail membuka layar detail
  let galatLihat = null;     // v43z369: galat jaringan/server yang ditelan PortalSiswa.detail, dicatat supaya siswa diberi tahu
  let kembaliKe = null;      // v43z368: {view, y} bila detail dibuka dari tombol "Lihat Detail" (tombol Kembali -> menu asal)

  // ---------- ikon vektor (tanpa Font Awesome) ----------
  const SVG_PDF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="currentColor"/><path d="M14 2v5h5" fill="#fff" opacity=".55"/><path d="M8 12.5h8M8 15.5h8M8 18.5h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>';
  const SVG_UNDUH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SVG_MATA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/><circle cx="13.3" cy="10.7" r="1.1" fill="#fff" opacity=".85"/></svg>';
  const SVG_PANAH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0l-6-6m6 6l-6 6" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SVG_GRAFIK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V11M12 20V4M19 20v-6" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linecap="round"/></svg>';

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
  function htmlLihat(r, i) {
    return `<button type="button" class="upp-dt" data-no-ikon data-upp-detail="${esc(r.id)}" style="--upp-d:${((i % 4) * 0.35 + 0.5).toFixed(2)}s" title="Lihat detail jawaban &amp; pembahasan langsung di layar, tanpa mengunduh: ${esc(r.judul)}" aria-label="Lihat detail pembahasan ${esc(r.judul)}">
      <span class="upp-ik">${SVG_MATA}</span>
      <span class="upp-tk"><b>Lihat Detail</b><small>${labelMode()}</small></span>
      <span class="upp-pn">${SVG_PANAH}</span></button>`;
  }
  function htmlBaris(r, i, tempat) {
    const j = jenisDari(r);
    const aksi = tempat === 'analisis' ? `<div class="upp-aksi">${htmlLihat(r, i)}${htmlTombol(r, i)}</div>` : htmlTombol(r, i);
    return `<div class="upp-row"><span class="upp-ri" style="--c:${WARNA_JENIS[j]}"><i class="fa-solid ${IKON_JENIS[j]}"></i></span>
      <div class="upp-rt"><b>${esc(r.judul)}</b><small><span>${esc(tglTeks(r.selesai))}</span><span>${NAMA_JENIS[j]}</span><span class="upp-nilai">Nilai ${fmtNilai(r.nilai)}</span></small></div>${aksi}</div>`;
  }
  function htmlSeg() {
    return `<div class="upp-seg" role="group" aria-label="Isi PDF"><button type="button" data-upp-mode="semua" class="${mode === 'semua' ? 'on' : ''}" aria-pressed="${mode === 'semua'}">Semua Soal</button><button type="button" data-upp-mode="salah" class="${mode === 'salah' ? 'on' : ''}" aria-pressed="${mode === 'salah'}">Yang Salah</button></div>`;
  }
  function buatPanel(daftarTampil, total, tempat) {
    const el = document.createElement('section');
    el.className = 'sw-card sw-panel upp-panel'; el.setAttribute('data-upp', tempat);
    const sub = tempat === 'beranda'
      ? 'Lupa mengunduh setelah mengerjakan? Simpan PDF detail jawaban &amp; pembahasan di sini.'
      : 'Semua simulasi yang sudah kamu selesaikan. Lihat detail jawaban &amp; pembahasannya langsung di layar, atau unduh PDF-nya untuk belajar kapan saja.';
    let isi;
    if (!daftarTampil.length) isi = '<div class="upp-kosong">Belum ada simulasi yang pembahasannya bisa diunduh.<br>Selesaikan simulasi Literasi atau Numerasi, atau tunggu guru membuka pembahasannya.</div>';
    else isi = `<div class="upp-list">${daftarTampil.map((r, i) => htmlBaris(r, i, tempat)).join('')}</div>`;
    const kaki = (tempat === 'beranda' && total > daftarTampil.length)
      ? `<div class="upp-kaki"><button type="button" class="upp-lihat" data-upp-lihat="1">Lihat semua simulasi (${total})${SVG_PANAH}</button></div>`
      : (tempat === 'beranda' && daftarTampil.length ? '<div class="upp-kaki"><button type="button" class="upp-lihat upp-analisis" data-upp-lihat="1"><span class="upp-an-ik" aria-hidden="true">' + SVG_GRAFIK + '</span><span class="upp-an-tx"><b>Buka menu Analisis</b><i>Lihat nilai &amp; pembahasan lengkap</i></span><span class="upp-an-pn" aria-hidden="true">' + SVG_PANAH + '</span>' + '</button></div>' : '');
    const cat = daftarTampil.length ? '<p class="upp-ket">Isi PDF dan soal yang tampil di Lihat Detail mengikuti pilihan di atas. Jika guru mematikan unduhan untuk sebuah simulasi, hanya tombol Unduh PDF yang tidak aktif.</p>' : '';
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
    if (!membuka) document.querySelectorAll('.upp-dt:not(.sibuk) .upp-tk small').forEach((s) => { s.textContent = labelMode(); });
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
    if (membuka) { toast('Tunggu sebentar, detail sedang dibuka.', 'info'); return; }   // v43z372: data detail dipakai bersama; satu proses pada satu waktu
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

  // ---------- lihat detail di layar (v43z368) ----------
  // v43z370: label tombol Kembali di layar detail menjadi "Kembali ke Analisis" selama dibuka dari Lihat Detail; dipulihkan sesudahnya.
  function labelKembali(analisis) {
    try {
      const b = document.querySelector('#detail-screen .detail-top button'); if (!b) return;
      const tn = Array.from(b.childNodes).find((n) => n.nodeType === 3 && n.nodeValue.trim()); if (!tn) return;
      if (b.getAttribute('data-upp-asli') == null) b.setAttribute('data-upp-asli', tn.nodeValue);
      tn.nodeValue = analisis ? ' Kembali ke Analisis' : b.getAttribute('data-upp-asli');
    } catch (e) { /* abaikan */ }
  }
  function hapusTanda() { kembaliKe = null; labelKembali(false); }
  // v43z370/371: posisi gulir dipulihkan begitu panel Analisis digambar ulang. Bila halaman belum digambar ulang setelah 400 ms (data masih segar atau
  // jaringan lambat), gulir dipulihkan lebih dulu; bila kemudian digambar ulang, gulir dipulihkan lagi. Berhenti bila siswa menyentuh/menggulir sendiri
  // atau setelah 4 detik.
  function pulihkanGulir(y) {
    const isi = $('sw-isi'); let selesai = false, mo = null, t1 = null, t2 = null;
    let sudah = false;
    const gulir = () => { sudah = true; requestAnimationFrame(() => { try { window.scrollTo(0, y); } catch (e) { /* abaikan */ } }); };
    const EV = ['touchstart', 'wheel', 'keydown', 'mousedown'];
    const akhir = () => { selesai = true; if (mo) mo.disconnect(); clearTimeout(t1); clearTimeout(t2); EV.forEach((e) => document.removeEventListener(e, akhir, true)); };
    if (!isi) { gulir(); return; }
    let panelTerakhir = isi.querySelector('.upp-panel');
    EV.forEach((e) => document.addEventListener(e, akhir, { capture: true, passive: true, once: true }));
    mo = new MutationObserver(() => {
      const p = isi.querySelector('.upp-panel');
      if (!selesai && p && p !== panelTerakhir) { panelTerakhir = p; gulir(); }
    });
    mo.observe(isi, { childList: true, subtree: true });
    t1 = setTimeout(() => { if (!selesai && !sudah) gulir(); }, 400);
    t2 = setTimeout(() => { if (!selesai) akhir(); }, 4000);
  }
  // Membuka layar Detail Jawaban yang sudah ada (PortalSiswa.detail), lalu menyesuaikan soal yang tampil dengan pilihan Semua Soal / Yang Salah.
  async function lihat(id, tombol) {
    if (membuka || !id) return;
    if (sibuk) { toast('Tunggu sebentar, PDF sedang dibuat.', 'info'); return; }
    if (typeof ExamEngine === 'undefined' || typeof PortalSiswa === 'undefined' || typeof PortalSiswa.detail !== 'function') { toast('Fitur belum siap. Muat ulang halaman.', 'error'); return; }
    const P = PS(); const asal = (P && P.view) || 'analisis'; const y = window.scrollY || 0;
    const kecil = tombol ? tombol.querySelector('.upp-tk small') : null;
    membuka = true; hapusTanda(); galatLihat = null; sedangLihat = true;
    if (tombol) { tombol.classList.add('sibuk'); if (kecil) kecil.textContent = 'Membuka detail…'; }
    try {
      await detailAsli(id);
      const ds = $('detail-screen');
      if (galatLihat) toast('Detail belum bisa dibuka. Periksa koneksi internet, lalu coba lagi.', 'error');
      else if (ds && !ds.classList.contains('hidden')) {
        if (P) P.dariDetail = false;          // tombol Kembali ditangani di bawah: kembali ke menu asal, bukan Riwayat
        kembaliKe = { view: asal, y }; labelKembali(true);
        const adaSalah = (ExamEngine.detailItems || []).some((it) => it.status !== 'benar');
        const f = (mode === 'salah' && adaSalah) ? 'salah' : 'semua';
        if (ExamEngine.detailFilter !== f && typeof ExamEngine.gantiFilterDetail === 'function') ExamEngine.gantiFilterDetail(f);
        if (mode === 'salah' && !adaSalah) toast('Semua jawabanmu benar, jadi semua soal ditampilkan.', 'info');
        window.scrollTo(0, 0);
      }
    } catch (e) {
      console.error(e);
      toast('Detail gagal dibuka: ' + ((e && e.message) || e), 'error');
    } finally {
      membuka = false; sedangLihat = false; galatLihat = null;
      if (!kembaliKe) labelKembali(false);   // gagal membuka: label kembali seperti semula
      document.querySelectorAll('.upp-dt').forEach((b) => { b.classList.remove('sibuk'); const s = b.querySelector('.upp-tk small'); if (s) s.textContent = labelMode(); });
    }
  }
  // Pintu lain ke layar Detail Jawaban (Riwayat) tetap kembali ke Riwayat: tanda kembali dibersihkan lebih dulu.
  const detailAsli = (typeof PortalSiswa !== 'undefined' && typeof PortalSiswa.detail === 'function') ? PortalSiswa.detail.bind(PortalSiswa) : null;
  if (detailAsli) PortalSiswa.detail = function () { hapusTanda(); return detailAsli.apply(PortalSiswa, arguments); };
  // v43z369: pintu lain ke layar detail (layar hasil ujian) tidak boleh mewarisi tanda "kembali ke Analisis"; galat yang ditelan portal dicatat.
  if (typeof ExamEngine !== 'undefined' && typeof ExamEngine.bukaDetailJawaban === 'function') {
    const bukaAwal = ExamEngine.bukaDetailJawaban;
    ExamEngine.bukaDetailJawaban = async function () {
      if (!sedangLihat) hapusTanda();
      try { return await bukaAwal.apply(ExamEngine, arguments); } catch (e) { if (sedangLihat) galatLihat = e; throw e; }
    };
  }
  // v43z371: pilihan tab (Semua Soal / Yang Salah) dan label Kembali diterapkan saat layar detail DIGAMBAR PERTAMA KALI, jadi tidak ada kedipan
  // walau survei.js masih memuat data tambahan sesudahnya.
  if (typeof ExamEngine !== 'undefined' && typeof ExamEngine.renderDetailJawaban === 'function') {
    const renderAwal = ExamEngine.renderDetailJawaban;
    ExamEngine.renderDetailJawaban = function () {
      if (sedangLihat) {
        try {
          const adaSalah = (ExamEngine.detailItems || []).some((it) => it.status !== 'benar');
          ExamEngine.detailFilter = (mode === 'salah' && adaSalah) ? 'salah' : 'semua';
          labelKembali(true);
        } catch (e) { /* abaikan */ }
      }
      return renderAwal.apply(ExamEngine, arguments);
    };
  }
  if (typeof ExamEngine !== 'undefined' && typeof ExamEngine.tutupDetailJawaban === 'function') {
    const tutupAwal = ExamEngine.tutupDetailJawaban;
    ExamEngine.tutupDetailJawaban = function () {
      const k = kembaliKe; hapusTanda();
      const ds = $('detail-screen');
      if (!k || (ds && ds.classList.contains('hidden'))) return tutupAwal.apply(ExamEngine, arguments);   // tanda basi (layar detail sudah ditinggalkan) diabaikan
      try {
        const P = PS(); if (P) P.dariDetail = false;
        PortalSiswa.buka(k.view);
        pulihkanGulir(k.y);
      } catch (e) { return tutupAwal.apply(ExamEngine, arguments); }
    };
  }

  // ---------- klik (satu pendengar untuk semua tombol panel) ----------
  document.addEventListener('click', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-upp-id], [data-upp-mode], [data-upp-lihat], [data-upp-detail]') : null;
    if (!t) return;
    if (t.hasAttribute('data-upp-id')) { if (!t.disabled) unduh(t.getAttribute('data-upp-id'), t); }
    else if (t.hasAttribute('data-upp-detail')) lihat(t.getAttribute('data-upp-detail'), t);
    else if (t.hasAttribute('data-upp-mode')) setMode(t.getAttribute('data-upp-mode'));
    else if (t.hasAttribute('data-upp-lihat')) { try { PortalSiswa.buka('analisis'); } catch (e) { /* abaikan */ } }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulaiPantau); else mulaiPantau();
  return { unduh, lihat, setMode, pasang };
})();
