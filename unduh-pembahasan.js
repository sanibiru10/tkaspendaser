/* ============================================================================
   UNDUH PDF PEMBAHASAN (akun siswa)
   - Tombol "Unduh PDF Pembahasan" di layar Detail Jawaban siswa (tab Pembahasan Soal).
   - Hanya tes LITERASI & NUMERASI. Tab Pembahasan Survei tidak mendapat tombol ini.
   - Guru dapat mematikannya per ujian (kotak "Izinkan siswa mengunduh PDF detail & pembahasan"
     di form ujian; kolom Ujian.unduh_pdf, kosong = aktif). Cocok dimatikan untuk ulangan/ujian.
   - PDF mengikuti tab yang sedang dibuka: "Yang Salah" atau "Semua Soal".
   - PDF dibuat di browser (html2pdf dari cdnjs, dimuat saat pertama dipakai) dari data yang sama
     dengan layar Detail Jawaban, jadi rumus (KaTeX) dan gambar soal ikut tampil.
   File ini hanya menambah; tidak mengubah alur Detail Jawaban yang sudah ada.
   ============================================================================ */
const UnduhPembahasan = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const URL_H2P = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
  const NAMA_JENIS = { literasi: 'Literasi', numerasi: 'Numerasi' };
  let sibuk = false;

  // ---------- jenis tes: Literasi / Numerasi (sama seperti pengelompokan di Portal Siswa) ----------
  function jenisTes(meta) {
    if (!meta) return '';
    try { if (typeof PG !== 'undefined' && PG && typeof PG.jenisItem === 'function') return PG.jenisItem({ judul: meta.judul, kategori: meta.kategori }) || ''; } catch (e) { /* pakai cadangan */ }
    const t = String(meta.judul || '') + ' ' + String(meta.kategori || '');
    return /literasi/i.test(t) ? 'literasi' : (/numerasi/i.test(t) ? 'numerasi' : '');
  }
  function diizinkan() {
    const m = ExamEngine.detailMeta;
    return !!(m && m.unduhPdf !== false && NAMA_JENIS[jenisTes(m)]);
  }

  // ---------- tombol di layar Detail Jawaban ----------
  function segarkan() {
    const bar = $('dj-pdf-bar'); if (!bar) return;
    bar.classList.toggle('hidden', !diizinkan());
    const sub = $('dj-pdf-sub'); if (!sub) return;
    const items = ExamEngine.detailItems || [];
    const semua = ExamEngine.detailFilter === 'semua';
    const n = semua ? items.length : items.filter((it) => it.status !== 'benar').length;
    sub.innerHTML = '<span class="dj-pdf-ket">' + (semua ? 'Semua soal' : 'Soal yang salah / belum benar') + '</span><span class="dj-pdf-chip">' + n + ' soal</span><strong class="dj-pdf-ajak">Simpan untuk belajar</strong>';
  }

  // ---------- pemuat pustaka ----------
  let _p = null;
  function muatH2P() {
    if (window.html2pdf) return Promise.resolve();
    if (_p) return _p;
    return (_p = new Promise((ok, gagal) => {
      const el = document.createElement('script'); el.src = URL_H2P;
      el.onload = () => (window.html2pdf ? ok() : gagal(new Error('Pustaka PDF tidak termuat.')));
      el.onerror = () => { _p = null; gagal(new Error('Pustaka PDF tidak dapat dimuat. Periksa koneksi internet.')); };
      document.head.appendChild(el);
    }));
  }

  // ---------- isi dokumen ----------
  function namaSekolah() {
    try { if (typeof Guru !== 'undefined' && Guru._identitasSekolah_) { const n = Guru._identitasSekolah_().namaSekolah; if (n) return n; } } catch (e) { /* abaikan */ }
    return 'SMP Negeri 2 Seririt';
  }
  const fmtNilai = (v) => { const n = Number(v); return isNaN(n) ? '-' : (Math.round(n * 100) / 100).toString().replace('.', ','); };

  function htmlDokumen(meta, items, filter) {
    const u = (typeof state !== 'undefined' && state.user) || {};
    const jenis = NAMA_JENIS[jenisTes(meta)] || '';
    const total = items.length, salah = items.filter((it) => it.status !== 'benar').length, benar = total - salah;
    const tampil = [];
    items.forEach((it, i) => { if (filter === 'semua' || it.status !== 'benar') tampil.push({ it, no: i + 1 }); });
    const tgl = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const sekolah = namaSekolah();
    const kartu = tampil.length
      ? tampil.map((x) => ExamEngine.htmlItemDetail_(x.it, x.no)).join('')
      : '<div class="up-kosong">Semua jawaban benar. Tidak ada soal yang perlu dibahas.</div>';
    return `<div id="up-isi">
      <header class="up-cover">
        <div class="up-cover-baris">
          <img class="up-logo" src="icons/tutwuri.png" alt=""><img class="up-logo" src="icons/smpn2.png" alt="">
          <div class="up-cover-t">
            <span class="up-eyebrow">Detail &amp; Pembahasan Hasil Ujian</span>
            <h1>${esc(meta.judul || '-')}</h1>
            <p class="up-sekolah">${esc(sekolah)}</p>
            ${jenis ? `<span class="up-jenis">${esc(jenis)}</span>` : ''}
          </div>
        </div>
      </header>
      <section class="up-peserta">
        <div class="up-kotak"><span>Nama</span><b>${esc(u.nama || '-')}</b></div>
        <div class="up-kotak"><span>Kelas</span><b>${esc(u.kelas || '-')}</b></div>
        <div class="up-kotak up-nilai"><span>Nilai</span><b>${esc(fmtNilai(meta.nilai))}</b></div>
      </section>
      <div class="up-ringkas">
        <span class="up-chip">${total} soal</span>
        <span class="up-chip ok">${benar} benar</span>
        <span class="up-chip no">${salah} perlu diperiksa</span>
        <span class="up-chip info">Memuat: ${filter === 'semua' ? 'semua soal' : 'soal yang salah / belum benar'}</span>
      </div>
      <div class="up-sekat">Soal &amp; Pembahasan</div>
      ${kartu}
      <div class="up-foot">Dicetak ${esc(tgl)} · ${esc(sekolah)}</div>
    </div>`;
  }

  const namaBerkas = (t) => String(t || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Pembahasan';

  // ---------- unduh ----------
  async function unduh() {
    if (sibuk) return;
    const meta = ExamEngine.detailMeta, items = ExamEngine.detailItems || [];
    if (!diizinkan() || !meta) { toast('Unduh PDF tidak tersedia untuk ujian ini.', 'info'); return; }
    sibuk = true;
    const btn = $('btn-unduh-pdf-detail'), sub = $('dj-pdf-sub'), teksAwal = sub ? sub.textContent : '';
    if (btn) { btn.disabled = true; btn.classList.add('sibuk'); }
    if (sub) sub.textContent = 'Menyiapkan PDF, mohon tunggu...';
    let penampung = null;
    try {
      await muatH2P();
      const u = (typeof state !== 'undefined' && state.user) || {};
      penampung = document.createElement('div');
      penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
      const area = document.createElement('div'); area.id = 'up-area'; area.innerHTML = htmlDokumen(meta, items, ExamEngine.detailFilter);
      penampung.appendChild(area); document.body.appendChild(penampung);
      // letakkan label (Jawaban Anda / Kunci) sebelum teks opsi, sama seperti cetak detail guru
      area.querySelectorAll('.opsi-item').forEach((it) => { const tag = it.querySelector('.dj-tag'), isi = it.querySelector('.opsi-konten'); if (tag && isi) it.insertBefore(tag, isi); });
      renderMatika(area);
      const gambar = Array.from(area.querySelectorAll('img')).filter((im) => !im.complete).map((im) => new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); }));
      await Promise.race([Promise.all(gambar), new Promise((r) => setTimeout(r, 6000))]);
      const opt = {
        margin: [13, 14, 18, 14], image: { type: 'jpeg', quality: 0.88 },
        html2canvas: { scale: 1.7, useCORS: true, backgroundColor: '#ffffff', logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['.dj-card', '.up-cover', '.up-peserta', '.up-sekat'] }
      };
      const sekolah = namaSekolah();
      const kerja = window.html2pdf().set(opt).from(area).toPdf();
      await kerja.get('pdf').then((pdf) => {
        const n = pdf.internal.getNumberOfPages(), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
        for (let i = 1; i <= n; i++) {
          pdf.setPage(i);
          pdf.setDrawColor(201, 162, 74); pdf.setLineWidth(0.3); pdf.line(14, H - 12, W - 14, H - 12);
          pdf.setFontSize(8); pdf.setTextColor(107, 118, 134);
          pdf.text(String(sekolah + ' · ' + (u.nama || '')).slice(0, 80), 14, H - 8);
          pdf.text('Halaman ' + i + ' dari ' + n, W - 14, H - 8, { align: 'right' });
        }
        try { pdf.setProperties({ title: 'Pembahasan ' + (meta.judul || ''), author: sekolah, creator: sekolah }); } catch (e) { /* abaikan */ }
      });
      const blob = await kerja.outputPdf('blob');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = namaBerkas('Pembahasan - ' + (meta.judul || '') + (u.nama ? ' - ' + u.nama : '')) + '.pdf';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast('PDF pembahasan berhasil dibuat.', 'success');
    } catch (e) {
      console.error(e);
      toast('PDF gagal dibuat: ' + ((e && e.message) || e), 'error');
    } finally {
      if (penampung) penampung.remove();
      sibuk = false;
      if (btn) { btn.disabled = false; btn.classList.remove('sibuk'); }
      segarkan();
      if (sub && !sub.textContent) sub.textContent = teksAwal;
    }
  }

  // ---------- pasang ke alur detail jawaban siswa (membungkus, tidak mengganti isi) ----------
  const _buka = ExamEngine.bukaDetailJawaban;
  ExamEngine.bukaDetailJawaban = async function () {
    ExamEngine.detailMeta = null; // jangan memakai data ujian sebelumnya bila pemuatan gagal
    const hasil = await _buka.apply(ExamEngine, arguments);
    try { segarkan(); } catch (e) { /* abaikan */ }
    return hasil;
  };
  const _render = ExamEngine.renderDetailJawaban;
  ExamEngine.renderDetailJawaban = function () {
    const hasil = _render.apply(ExamEngine, arguments);
    try { segarkan(); } catch (e) { /* abaikan */ }
    return hasil;
  };

  return { unduh, segarkan };
})();
