/* ============================================================================
   MATERI PEMBELAJARAN — v43z204
   GURU  : menu "Materi" di Portal Guru. Unggah Word / PDF / Excel / PowerPoint (disimpan di Google Drive, folder CBT_Materi,
           privat) atau simpan tautan (YouTube, Drive, dll.). Tiap materi diberi jenjang kelas 7, 8, dan/atau 9.
           Saklar "Akses Lintas Jenjang": bila aktif, siswa boleh melihat materi jenjang lain.
   SISWA : menu "Materi" di Portal Siswa. Siswa hanya melihat materi jenjang kelasnya (7/8/9) kecuali saklar di atas aktif.
           Berkas diunduh lewat server (aturan jenjang dijaga di server, bukan hanya di tampilan); tautan dibuka langsung.
   v43z374: jendela pembaca milik siswa diberi kelas mtv-siswa (hanya untuk gaya huruf).
   v43z221: terbitkan sekarang / jadwalkan / batalkan publikasi (setPublikasiMateri).
   Aksi server: getMateri, uploadMateri, ubahMateri, hapusMateri, setMateriLintas, unduhMateriGuru, getMateriSiswa, unduhMateri.
   Berkas maksimal sekitar 10 MB. Memerlukan Mode Server + rahasia Google Drive (sama dengan unggah gambar soal).
   Dimuat SETELAH app.js dan portal-siswa.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.Materi) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAKS_BYTE = 10 * 1024 * 1024;
  const FORMAT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp4,.webm';
  const JENJANG = ['7', '8', '9'];
  const IKON = {
    pdf: ['fa-file-pdf', '#d9363e'], doc: ['fa-file-word', '#2b6cd4'], docx: ['fa-file-word', '#2b6cd4'], xls: ['fa-file-excel', '#1e8e4e'], xlsx: ['fa-file-excel', '#1e8e4e'],
    ppt: ['fa-file-powerpoint', '#e0641c'], pptx: ['fa-file-powerpoint', '#e0641c'], mp4: ['fa-file-video', '#c026d3'], webm: ['fa-file-video', '#c026d3'], link: ['fa-link', '#7c3aed']
  };
  const ikonDari = (m) => IKON[m.tipe === 'link' ? 'link' : m.ekstensi] || ['fa-file', '#64748b'];
  const NAMA_FORMAT = { pdf: 'PDF', doc: 'Word', docx: 'Word', xls: 'Excel', xlsx: 'Excel', ppt: 'PowerPoint', pptx: 'PowerPoint', mp4: 'Video', webm: 'Video' };
  const jenisTeks = (m) => m.tipe === 'link' ? 'Tautan' : (NAMA_FORMAT[m.ekstensi] || 'Berkas');
  const ukuranTeks = (b) => !b ? '' : (b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const tglTeks = (iso) => { const t = iso ? new Date(iso) : null; return (t && !isNaN(t.getTime())) ? t.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  const pesanGalat = (r) => {
    const e = String((r && r.error) || 'Permintaan gagal.');
    return /Aksi tidak dikenal/i.test(e) ? 'Menu Materi memerlukan Mode Server dan server (cbt-api) yang sudah diperbarui. Deploy ulang server terlebih dahulu.' : e;
  };

  function bacaBase64(file) {
    return new Promise((ok, gagal) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ''));
      r.onerror = () => gagal(new Error('Berkas tidak bisa dibaca.'));
      r.readAsDataURL(file);
    });
  }
  function blobDari(r) {
    const bin = atob(r.base64), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: r.mime || 'application/octet-stream' });
  }
  // aksi: 'unduhMateri' (siswa) | 'unduhMateriGuru'; mode: 'unduh' | 'lihat' (PDF dibuka di tab baru)
  async function ambil(aksi, m, mode) {
    const w = mode === 'lihat' ? window.open('', '_blank') : null;
    toast('Menyiapkan berkas...');
    const r = await api(aksi, { id: m.id });
    if (!r || !r.ok) { if (w) w.close(); if (!(r && r.pemeliharaan)) toast(pesanGalat(r), 'error'); return; }
    const url = URL.createObjectURL(blobDari(r));
    if (aksi === 'unduhMateri' && window.JejakMateri) JejakMateri.catat(m, mode === 'lihat' ? 'lihat' : 'unduh');
    if (w) { w.location.href = url; toast('Berkas dibuka di tab baru.', 'success'); setTimeout(() => URL.revokeObjectURL(url), 120000); return; }
    const a = document.createElement('a'); a.href = url; a.download = r.namaFile || m.namaFile || 'materi'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast('Unduhan dimulai: ' + (r.namaFile || m.namaFile), 'success');
  }

  const lencanaJenjang = (j) => (j || []).map((x) => '<span class="mt-jen j' + esc(x) + '">Kelas ' + esc(x) + '</span>').join('');
  const kartuIkon = (m) => { const i = ikonDari(m); return '<span class="mt-ikon" style="--wr:' + i[1] + '"><i class="fa-solid ' + i[0] + '"></i></span>'; };

  // ======================================================================== PEMBACA (di dalam portal)
  // PDF -> pdf.js (kanvas; jalan juga di HP). Word -> mammoth. Excel -> SheetJS. PowerPoint -> teks & gambar tiap slide (JSZip).
  // Video mp4/webm -> pemutar bawaan. Tautan YouTube / Vimeo / Google Drive / Google Docs -> disematkan; tautan lain dibuka di tab baru.
  const PDFJS_VER = '4.10.38';
  // Utama: salinan di repositori sendiri (vendor/pdfjs). Cadangan: CDN jsDelivr bila berkas lokal tidak ada.
  const PDFJS_LOKAL = ['vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs'].map((p) => new URL(p, document.baseURI).href);
  const PDFJS_CDN = ['https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VER + '/legacy/build/pdf.min.mjs', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VER + '/legacy/build/pdf.worker.min.mjs'];
  const BISA_BACA = { pdf: 1, docx: 1, xls: 1, xlsx: 1, pptx: 1, mp4: 1, webm: 1 };
  const VIDEO_EKS = { mp4: 'video/mp4', webm: 'video/webm' };

  // Kembalikan {jenis:'iframe'|'video', src, video:boolean} atau null bila tautan tidak boleh/bisa disematkan.
  function sematDariUrl(url) {
    let u; try { u = new URL(String(url)); } catch (e) { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const h = u.hostname.replace(/^www\./, '').replace(/^m\./, ''), p = u.pathname;
    const id11 = (s) => /^[A-Za-z0-9_-]{6,20}$/.test(s || '') ? s : '';
    if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      const v = id11(u.searchParams.get('v')) || id11((p.match(/^\/(?:embed|shorts|live|v)\/([^/?]+)/) || [])[1]);
      return v ? { jenis: 'iframe', video: true, src: 'https://www.youtube-nocookie.com/embed/' + v + '?rel=0&modestbranding=1' } : null;
    }
    if (h === 'youtu.be') { const v = id11(p.slice(1).split('/')[0]); return v ? { jenis: 'iframe', video: true, src: 'https://www.youtube-nocookie.com/embed/' + v + '?rel=0&modestbranding=1' } : null; }
    if (h === 'vimeo.com' || h === 'player.vimeo.com') { const m = p.match(/(\d{5,})/); return m ? { jenis: 'iframe', video: true, src: 'https://player.vimeo.com/video/' + m[1] } : null; }
    if (h === 'drive.google.com') {
      const m = p.match(/\/file\/d\/([A-Za-z0-9_-]+)/) || (p === '/open' || p === '/uc' ? [0, u.searchParams.get('id')] : null);
      return m && /^[A-Za-z0-9_-]{10,}$/.test(m[1] || '') ? { jenis: 'iframe', video: false, src: 'https://drive.google.com/file/d/' + m[1] + '/preview' } : null;
    }
    if (h === 'docs.google.com') {
      const m = p.match(/^\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]+)/);
      if (!m) return null;
      return { jenis: 'iframe', video: false, src: 'https://docs.google.com/' + m[1] + '/d/' + m[2] + (m[1] === 'presentation' ? '/embed?start=false&loop=false' : '/preview') };
    }
    const eks = (p.split('.').pop() || '').toLowerCase();
    if (VIDEO_EKS[eks]) return { jenis: 'video', video: true, src: u.href };
    return null;
  }
  const bisaDibaca = (m) => m.tipe === 'link' ? !!sematDariUrl(m.url) : !!BISA_BACA[m.ekstensi];
  const apaVideo = (m) => m.tipe === 'link' ? !!(sematDariUrl(m.url) || {}).video : !!VIDEO_EKS[m.ekstensi];
  const labelBaca = (m) => apaVideo(m) ? '<i class="fa-solid fa-circle-play"></i> Tonton' : '<i class="fa-solid fa-book-open-reader"></i> Baca';

  function muatPdfjs() {
    if (muatPdfjs.p) return muatPdfjs.p;
    const coba = (u) => import(u[0]).then((m) => { m.GlobalWorkerOptions.workerSrc = u[1]; return m; });
    muatPdfjs.p = coba(PDFJS_LOKAL).catch(() => coba(PDFJS_CDN)).catch((e) => { muatPdfjs.p = null; throw e; });
    return muatPdfjs.p;
  }
  const pustaka = (n) => (typeof muatPustaka_ === 'function' ? muatPustaka_(n) : Promise.reject(new Error('Pemuat pustaka tidak tersedia.')));

  // Bersihkan HTML hasil konversi (mammoth) dari skrip / atribut berbahaya.
  function bersihkanHtml(html) {
    const t = document.createElement('template'); t.innerHTML = html;
    t.content.querySelectorAll('script,iframe,object,embed,style,link,meta,form,base').forEach((n) => n.remove());
    t.content.querySelectorAll('*').forEach((n) => {
      [...n.attributes].forEach((a) => {
        const k = a.name.toLowerCase(), v = a.value.trim().toLowerCase();
        if (k.startsWith('on') || ((k === 'href' || k === 'src' || k === 'xlink:href') && /^(javascript|vbscript|data:text|data:application)/.test(v) && !/^data:image\//.test(v))) n.removeAttribute(a.name);
      });
      if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
    });
    return t.innerHTML;
  }

  async function gambarPdf(box, buf, blob) {
    const pdfjs = await muatPdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    box.innerHTML = '<div class="mtv-halaman" id="mtv-pdf"></div>';
    const wadah = box.firstChild, lebar = Math.max(280, Math.min(960, box.clientWidth - 24)), dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (let i = 1; i <= doc.numPages; i++) {
      if (!box.isConnected) return;
      const pg = await doc.getPage(i), vp0 = pg.getViewport({ scale: 1 }), skala = lebar / vp0.width, vp = pg.getViewport({ scale: skala * dpr });
      const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.style.width = Math.floor(vp.width / dpr) + 'px'; c.style.height = Math.floor(vp.height / dpr) + 'px';
      c.className = 'mtv-kanvas'; c.setAttribute('aria-label', 'Halaman ' + i + ' dari ' + doc.numPages); wadah.appendChild(c);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (i === 1) box.scrollTop = 0;
    }
  }
  async function gambarDocx(box, buf) {
    await pustaka('jszip'); await pustaka('mammoth');
    const r = await mammoth.convertToHtml({ arrayBuffer: buf });
    box.innerHTML = '<article class="mtv-kertas">' + (bersihkanHtml(r.value) || '<p>(Dokumen kosong)</p>') + '</article>';
  }
  async function gambarXlsx(box, buf) {
    await pustaka('xlsx');
    const wb = XLSX.read(buf, { type: 'array' }), MAK_BARIS = 500, MAK_KOL = 40;
    const lembar = wb.SheetNames.map((n) => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false, raw: false });
      return { n, rows, ada: rows.length };
    });
    box.innerHTML = '<div class="mtv-xl"><div class="mtv-xl-tab" role="tablist"></div><div class="mtv-xl-isi"></div></div>';
    const tab = box.querySelector('.mtv-xl-tab'), isi = box.querySelector('.mtv-xl-isi');
    const tampil = (i) => {
      tab.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
      const l = lembar[i], baris = l.rows.slice(0, MAK_BARIS);
      isi.innerHTML = l.ada ? '<div class="mtv-xl-gulir"><table>' + baris.map((r, ri) => '<tr>' + r.slice(0, MAK_KOL).map((c) => (ri === 0 ? '<th>' : '<td>') + esc(c) + (ri === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</table></div>' +
        (l.ada > MAK_BARIS ? '<p class="mtv-cat">Menampilkan ' + MAK_BARIS + ' dari ' + l.ada + ' baris. Unduh berkas untuk melihat seluruhnya.</p>' : '') : '<p class="mtv-cat">Lembar ini kosong.</p>';
    };
    lembar.forEach((l, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l.n; b.addEventListener('click', () => tampil(i)); tab.appendChild(b); });
    tampil(0);
  }
  async function gambarPptx(box, buf) {
    await pustaka('jszip');
    const zip = await JSZip.loadAsync(buf);
    const nomor = (s) => parseInt((s.match(/slide(\d+)\.xml$/) || [0, 0])[1], 10);
    const nama = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => nomor(a) - nomor(b));
    if (!nama.length) throw new Error('Isi slide tidak ditemukan.');
    const urls = [], mimeGbr = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
    let html = '';
    for (let i = 0; i < nama.length; i++) {
      const xml = await zip.file(nama[i]).async('string'); const dom = new DOMParser().parseFromString(xml, 'application/xml');
      const paras = [...dom.getElementsByTagNameNS('*', 'p')].map((p) => [...p.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('')).map((s) => s.trim()).filter(Boolean);
      let gbr = '';
      const relF = zip.file(nama[i].replace('slides/', 'slides/_rels/') + '.rels');
      if (relF) {
        const rel = new DOMParser().parseFromString(await relF.async('string'), 'application/xml'), rid = {};
        [...rel.getElementsByTagName('Relationship')].forEach((r) => { rid[r.getAttribute('Id')] = r.getAttribute('Target'); });
        const dipakai = [...dom.getElementsByTagNameNS('*', 'blip')].map((b) => b.getAttribute('r:embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed')).filter(Boolean);
        for (const id of dipakai) {
          const tg = rid[id]; if (!tg) continue;
          const path = 'ppt/' + tg.replace(/^\.\.\//, ''), eks = (path.split('.').pop() || '').toLowerCase(), f = zip.file(path);
          if (!f || !mimeGbr[eks]) continue;
          const u = URL.createObjectURL(new Blob([await f.async('uint8array')], { type: mimeGbr[eks] })); urls.push(u);
          gbr += '<img src="' + u + '" alt="Gambar slide ' + (i + 1) + '" loading="lazy">';
        }
      }
      html += '<section class="mtv-slide"><div class="mtv-no">Slide ' + (i + 1) + ' <small>dari ' + nama.length + '</small></div>' +
        (paras.length ? '<div class="mtv-teks"><h4>' + esc(paras[0]) + '</h4>' + paras.slice(1).map((s) => '<p>' + esc(s) + '</p>').join('') + '</div>' : '') + (gbr ? '<div class="mtv-gbr">' + gbr + '</div>' : '') +
        (!paras.length && !gbr ? '<p class="mtv-cat">(Slide tanpa teks atau gambar yang bisa ditampilkan)</p>' : '') + '</section>';
    }
    box.innerHTML = '<div class="mtv-slides"><p class="mtv-cat">Tampilan teks dan gambar tiap slide. Unduh berkas untuk melihat tata letak, animasi, dan diagram aslinya.</p>' + html + '</div>';
    return urls;
  }

  let V = null;   // pembaca yang sedang terbuka
  function tutupBaca() {
    if (!V) return; const v = V; V = null;
    document.removeEventListener('keydown', v.esc, true);
    (v.urls || []).forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) { /* abaikan */ } });
    v.el.remove(); document.documentElement.classList.remove('mtv-kunci');
    if (v.fokus && v.fokus.focus) { try { v.fokus.focus(); } catch (e) { /* abaikan */ } }
  }
  // aksiUnduh: 'unduhMateri' (siswa) | 'unduhMateriGuru'
  async function baca(m, aksiUnduh) {
    tutupBaca();
    const el = document.createElement('div'); el.className = 'mtv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pembaca materi: ' + m.judul);
    if (aksiUnduh === 'unduhMateri') el.classList.add('mtv-siswa');   // v43z374: tulisan pembaca versi siswa memakai Poppins (guru tidak berubah)
    const eksT = m.tipe === 'link' ? '' : '<button type="button" class="mtv-tbl" data-a="unduh"><i class="fa-solid fa-download"></i><span>Unduh</span></button>';
    const tabT = m.tipe === 'link' ? '<a class="mtv-tbl" href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i><span>Tab baru</span></a>' : '';
    el.innerHTML = '<div class="mtv-kartu"><header class="mtv-kepala"><span class="mtv-ik">' + kartuIkon(m).replace('mt-ikon', 'mtv-ikon') + '</span><div class="mtv-jd"><h3>' + esc(m.judul) + '</h3><div class="mtv-sub">' + lencanaJenjang(m.jenjang) + '<span>' + esc(jenisTeks(m)) + (m.tipe === 'file' && m.ukuran ? ' · ' + esc(ukuranTeks(m.ukuran)) : '') + '</span></div></div>' +
      '<div class="mtv-alat">' + eksT + tabT + '<button type="button" class="mtv-tbl tutup" data-a="tutup" aria-label="Tutup pembaca"><i class="fa-solid fa-xmark"></i><span>Tutup</span></button></div></header>' +
      '<div class="mtv-badan" tabindex="0"><div class="mtv-muat"><i class="fa-solid fa-spinner fa-spin-pulse"></i><span>Menyiapkan materi…</span></div></div></div>';
    V = { el, urls: [], fokus: document.activeElement };
    V.esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); tutupBaca(); } };
    document.addEventListener('keydown', V.esc, true);
    document.documentElement.classList.add('mtv-kunci'); document.body.appendChild(el);
    const mine = V, badan = el.querySelector('.mtv-badan');
    const kosong = (pesan, unduh) => { badan.innerHTML = '<div class="mtv-muat galat"><i class="fa-solid fa-circle-info"></i><span>' + esc(pesan) + '</span>' + (unduh && m.tipe === 'file' ? '<button type="button" class="mtv-tbl solid" data-a="unduh"><i class="fa-solid fa-download"></i><span>Unduh berkas</span></button>' : '') + '</div>'; };
    el.addEventListener('click', (e) => {
      if (e.target === el) { tutupBaca(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'tutup') tutupBaca(); else if (b.dataset.a === 'unduh') ambil(aksiUnduh, m, 'unduh');
    });
    setTimeout(() => { const t = el.querySelector('.mtv-tbl.tutup'); if (t) t.focus(); }, 30);
    try {
      if (m.tipe === 'link') {
        const s = sematDariUrl(m.url);
        if (!s) { badan.innerHTML = '<div class="mtv-muat galat"><i class="fa-solid fa-circle-info"></i><span>Tautan ini tidak bisa ditampilkan di dalam portal. Buka di tab baru.</span><a class="mtv-tbl solid" href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i><span>Buka Tautan</span></a></div>'; return; }
        badan.classList.add('mtv-penuh');
        badan.innerHTML = s.jenis === 'video' ? '<video class="mtv-video" controls playsinline preload="metadata" controlsList="nodownload"></video>' : '<div class="mtv-rasio' + (s.video ? ' vid' : '') + '"><iframe title="' + esc(m.judul) + '" allow="fullscreen; picture-in-picture; autoplay; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"></iframe></div>';
        (badan.querySelector('video') || badan.querySelector('iframe')).src = s.src;
        if (aksiUnduh === 'unduhMateri' && window.JejakMateri) JejakMateri.catat(m, 'lihat');
        return;
      }
      const r = await api(aksiUnduh, { id: m.id });
      if (V !== mine) return;
      if (!r || !r.ok) { kosong(pesanGalat(r), false); return; }
      const blob = blobDari(r), eks = m.ekstensi;
      if (aksiUnduh === 'unduhMateri' && window.JejakMateri) JejakMateri.catat(m, 'lihat');
      if (VIDEO_EKS[eks]) {
        const u = URL.createObjectURL(blob); mine.urls.push(u); badan.classList.add('mtv-penuh');
        badan.innerHTML = '<video class="mtv-video" controls playsinline preload="metadata" controlsList="nodownload"></video>'; badan.firstChild.src = u; return;
      }
      if (!BISA_BACA[eks]) { kosong('Format .' + eks + ' (versi lama) belum bisa dibaca di dalam portal. Silakan unduh berkas.', true); return; }
      const buf = await blob.arrayBuffer(); if (V !== mine) return;
      if (eks === 'pdf') {
        try { await gambarPdf(badan, buf, blob); }
        catch (e) {   // pustaka PDF gagal dimuat: pakai pemutar PDF bawaan browser
          if (V !== mine) return; const u = URL.createObjectURL(blob); mine.urls.push(u); badan.classList.add('mtv-penuh');
          badan.innerHTML = '<iframe class="mtv-pdfbawaan" title="' + esc(m.judul) + '"></iframe>'; badan.firstChild.src = u;
        }
      } else if (eks === 'docx') await gambarDocx(badan, buf);
      else if (eks === 'xlsx' || eks === 'xls') await gambarXlsx(badan, buf);
      else if (eks === 'pptx') { const us = await gambarPptx(badan, buf); (us || []).forEach((u) => mine.urls.push(u)); }
    } catch (e) {
      if (V === mine) kosong('Materi tidak bisa ditampilkan di sini (' + String((e && e.message) || e).slice(0, 120) + '). Silakan unduh berkas.', true);
    }
  }

  // ======================================================================== GURU
  const G = { data: [], lintas: false, filter: 'semua', cari: '', edit: null, tipe: 'file', sibuk: false, memuat: false, galat: '', terpasang: false };

  function rangka() {
    return '' +
      '<div class="mt-panel"><div class="mt-kepala"><span class="mt-lb"><i class="fa-solid fa-layer-group"></i></span><div><h3>Akses Jenjang Kelas</h3><p>Secara bawaan siswa hanya melihat materi <strong>jenjang kelasnya sendiri</strong>: kelas 7 hanya materi kelas 7, kelas 8 hanya kelas 8, kelas 9 hanya kelas 9.</p></div></div>' +
        '<label class="mt-saklar"><input type="checkbox" id="mt-lintas"><span class="mt-trek"><i></i></span><span><strong>Izinkan siswa melihat materi jenjang lain</strong><small>Bila aktif, semua siswa bisa melihat dan mengunduh materi kelas 7, 8, dan 9.</small></span></label></div>' +
      '<div class="mt-panel" id="mt-formpanel"><div class="mt-kepala"><span class="mt-lb"><i class="fa-solid fa-cloud-arrow-up"></i></span><div><h3 id="mt-form-judul">Tambah Materi</h3><p id="mt-form-sub">Unggah berkas Word, PDF, Excel, PowerPoint, atau video MP4 (maks. 10 MB), atau simpan tautan (YouTube, Google Drive, dll.). Berkas tersimpan di Google Drive.</p></div></div>' +
        '<div class="mt-seg" id="mt-seg" role="tablist"><button type="button" data-tipe="file" class="on"><i class="fa-solid fa-file-arrow-up"></i> Berkas</button><button type="button" data-tipe="link"><i class="fa-solid fa-link"></i> Tautan</button></div>' +
        '<div class="mt-grid"><div class="mt-f"><label for="mt-judul">Judul materi</label><input type="text" id="mt-judul" maxlength="150" placeholder="Contoh: Pecahan dan Desimal"></div>' +
        '<div class="mt-f"><label>Untuk jenjang kelas</label><div class="mt-chips" id="mt-jenjang">' + JENJANG.map((j) => '<label class="mt-chip"><input type="checkbox" value="' + j + '"><span>Kelas ' + j + '</span></label>').join('') + '</div></div></div>' +
        '<div class="mt-f"><label for="mt-desk">Keterangan <small>(opsional)</small></label><textarea id="mt-desk" rows="2" maxlength="1000" placeholder="Ringkasan singkat atau petunjuk untuk siswa."></textarea></div>' +
        '<div class="mt-f" id="mt-f-file"><label for="mt-file">Berkas</label><label class="mt-drop" for="mt-file"><i class="fa-solid fa-cloud-arrow-up"></i><span id="mt-file-nama">Pilih berkas (PDF, Word, Excel, PowerPoint, video MP4)</span></label><input type="file" id="mt-file" accept="' + FORMAT + '" class="mt-hidden"></div>' +
        '<div class="mt-f mt-hidden" id="mt-f-link"><label for="mt-url">Tautan</label><input type="url" id="mt-url" maxlength="1000" placeholder="https://..."></div>' +
        '<div class="mt-f" id="mt-f-publikasi"><label>Publikasi</label><div class="mt-chips" id="mt-publikasi"><label class="mt-chip"><input type="radio" name="mt-pub" value="sekarang" checked><span><i class="fa-solid fa-paper-plane"></i> Terbitkan sekarang</span></label><label class="mt-chip"><input type="radio" name="mt-pub" value="jadwal"><span><i class="fa-regular fa-clock"></i> Jadwalkan</span></label></div>' +
          '<input type="datetime-local" id="mt-jadwal" class="mt-waktu mt-hidden" aria-label="Tanggal dan jam terbit"></div>' +
        '<div class="mt-aksi"><button type="button" class="mt-btn emas" id="mt-kirim"><i class="fa-solid fa-cloud-arrow-up"></i> Unggah Materi</button><button type="button" class="mt-btn" id="mt-batal" hidden>Batal</button></div></div>' +
      '<div class="mt-panel"><div class="mt-kepala"><span class="mt-lb"><i class="fa-solid fa-book-open"></i></span><div><h3>Daftar Materi <span class="mt-jml" id="mt-jml"></span></h3><p>Materi yang sudah diunggah. Siswa melihatnya sesuai jenjang di atas.</p></div></div>' +
        '<div class="mt-alat"><div class="mt-pil" id="mt-filter"></div><input type="search" id="mt-cari" class="mt-cari" placeholder="Cari judul materi..."></div><div id="mt-daftar"></div></div>';
  }

  // v43z221: publikasi (terbitkan sekarang / jadwalkan / batalkan)
  const waktuTeks = (iso) => { const t = new Date(iso); return isNaN(t.getTime()) ? '' : t.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' }); }; // v43z272: jam WITA
  const keInput = (iso) => { const t = iso ? Date.parse(iso) : Date.now() + 3600000; return msKeInputWita_(t); }; // v43z272: jam WITA (fungsi dari app.js)
  // nilai <input datetime-local> (jam WITA, v43z272) -> ISO; '' bila kosong / sudah lewat
  const jadwalSah = (v) => { const t = inputWitaKeMs_(v); return !isNaN(t) && t > Date.now() ? new Date(t).toISOString() : ''; };
  const lencanaTerbit = (m) => m.status === 'draf' ? '<span class="mt-status draf"><i class="fa-solid fa-eye-slash"></i> Belum terbit</span>'
    : (m.status === 'jadwal' ? '<span class="mt-status jadwal"><i class="fa-regular fa-clock"></i> Terjadwal ' + esc(waktuTeks(m.terbitPada)) + '</span>' : '<span class="mt-status terbit"><i class="fa-solid fa-circle-check"></i> Terbit</span>');
  const tombolPub = (aksi, ikon, teks, kelas) => '<button type="button" class="mt-btn kecil' + (kelas ? ' ' + kelas : '') + '" data-aksi="' + aksi + '"><i class="' + ikon + '"></i> ' + teks + '</button>';
  function barisPublikasi(m) {
    if (m.milik === false) return '';
    const t = m.status === 'draf' || m.status === 'jadwal';
    return '<div class="mt-pub">' + (t ? tombolPub('terbitkan', 'fa-solid fa-paper-plane', 'Terbitkan sekarang', 'emas') + tombolPub('jadwalkan', 'fa-regular fa-clock', m.status === 'jadwal' ? 'Ubah jadwal' : 'Jadwalkan') : '') +
      (m.status === 'draf' ? '' : tombolPub('batal-terbit', 'fa-solid fa-ban', m.status === 'jadwal' ? 'Batalkan jadwal' : 'Batalkan publish', 'bahaya')) +
      (G.jadwalkan === m.id ? '<span class="mt-pub-form"><input type="datetime-local" class="mt-waktu" value="' + keInput(m.status === 'jadwal' ? m.terbitPada : '') + '" aria-label="Tanggal dan jam terbit">' + tombolPub('simpan-jadwal', 'fa-solid fa-floppy-disk', 'Simpan jadwal', 'emas') + '</span>' : '') + '</div>';
  }
  async function setPublikasi(m, mode, jadwal) {
    const r = await api('setPublikasiMateri', { id: m.id, mode, jadwal });
    if (!r || !r.ok) { toast(pesanGalat(r), 'error'); return; }
    G.jadwalkan = null;
    toast(mode === 'batal' ? 'Publikasi dibatalkan. Siswa tidak lagi melihat materi ini.' : (mode === 'jadwal' ? 'Materi dijadwalkan.' : 'Materi diterbitkan.'), 'success');
    await muat(true);
  }

  function gambarDaftar() {
    const box = $('mt-daftar'); if (!box) return;
    const f = G.filter, q = G.cari.trim().toLowerCase();
    const hit = (j) => G.data.filter((m) => j === 'semua' || (m.jenjang || []).includes(j)).length;
    $('mt-filter').innerHTML = ['semua', ...JENJANG].map((j) => '<button type="button" data-f="' + j + '" class="' + (f === j ? 'on' : '') + '">' + (j === 'semua' ? 'Semua' : 'Kelas ' + j) + ' <b>' + hit(j) + '</b></button>').join('');
    $('mt-jml').textContent = G.data.length ? G.data.length + ' materi' : '';
    if (G.memuat) { box.innerHTML = '<div class="mt-kosong"><i class="fa-solid fa-spinner fa-spin-pulse"></i>Memuat materi…</div>'; return; }
    if (G.galat) { box.innerHTML = '<div class="mt-kosong galat"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(G.galat) + '<br><button type="button" class="mt-btn" data-aksi="ulang">Coba lagi</button></div>'; return; }
    const daftar = G.data.filter((m) => (f === 'semua' || (m.jenjang || []).includes(f)) && (!q || (m.judul + ' ' + m.deskripsi + ' ' + m.namaFile).toLowerCase().includes(q)));
    if (!daftar.length) { box.innerHTML = '<div class="mt-kosong"><i class="fa-regular fa-folder-open"></i>' + (G.data.length ? 'Tidak ada materi yang cocok.' : 'Belum ada materi. Unggah materi pertama Anda di atas.') + '</div>'; return; }
    box.innerHTML = '<div class="mt-list">' + daftar.map((m) => {
      const meta = [jenisTeks(m), m.tipe === 'file' ? ukuranTeks(m.ukuran) : '', tglTeks(m.waktu), m.guruNama].filter(Boolean).map(esc).join(' · ');
      return '<article class="mt-item" data-id="' + esc(m.id) + '">' + kartuIkon(m) + '<div class="mt-isi"><h4>' + esc(m.judul) + '</h4>' +
        (m.deskripsi ? '<p>' + esc(m.deskripsi) + '</p>' : '') + '<div class="mt-meta">' + lencanaTerbit(m) + lencanaJenjang(m.jenjang) + '<span>' + meta + '</span></div>' + (window.JejakMateri && (m.status !== 'draf' && m.status !== 'jadwal' || m.jumlahLihat) ? JejakMateri.lencana(m) : '') + barisPublikasi(m) + '</div>' +
        '<div class="mt-tombol">' + (m.tipe === 'link'
          ? (bisaDibaca(m) ? '<button type="button" class="mt-btn kecil" data-aksi="lihat">' + labelBaca(m) + '</button>' : '') + '<a class="mt-btn kecil" href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Buka</a>'
          : (bisaDibaca(m) ? '<button type="button" class="mt-btn kecil" data-aksi="lihat">' + labelBaca(m) + '</button>' : '') + '<button type="button" class="mt-btn kecil" data-aksi="unduh"><i class="fa-solid fa-download"></i> Unduh</button>') +
        (m.milik === false ? '<span class="mt-lain" title="Hanya pengunggah yang dapat mengubah atau menghapus"><i class="fa-solid fa-lock"></i> ' + esc(m.guruNama || 'Guru lain') + '</span>' : '<button type="button" class="mt-btn kecil" data-aksi="ubah" aria-label="Ubah"><i class="fa-solid fa-pen"></i></button><button type="button" class="mt-btn kecil bahaya" data-aksi="hapus" aria-label="Hapus"><i class="fa-solid fa-trash-can"></i></button>') + '</div></article>';
    }).join('') + '</div>';
  }

  function atur(tipe) {
    G.tipe = tipe;
    document.querySelectorAll('#mt-seg button').forEach((b) => b.classList.toggle('on', b.dataset.tipe === tipe));
    $('mt-f-file').classList.toggle('mt-hidden', tipe !== 'file' || !!G.edit);
    $('mt-f-link').classList.toggle('mt-hidden', tipe !== 'link');
    $('mt-kirim').innerHTML = G.edit ? '<i class="fa-solid fa-floppy-disk"></i> Simpan Perubahan' : (tipe === 'link' ? '<i class="fa-solid fa-floppy-disk"></i> Simpan Tautan' : '<i class="fa-solid fa-cloud-arrow-up"></i> Unggah Materi');
  }
  function kosongkanForm() {
    G.edit = null;
    document.querySelector('#mt-publikasi input[value="sekarang"]').checked = true; $('mt-jadwal').value = ''; $('mt-jadwal').classList.add('mt-hidden'); $('mt-f-publikasi').classList.remove('mt-hidden');
    $('mt-judul').value = ''; $('mt-desk').value = ''; $('mt-url').value = ''; $('mt-file').value = '';
    $('mt-file-nama').textContent = 'Pilih berkas (PDF, Word, Excel, PowerPoint, video MP4)';
    document.querySelectorAll('#mt-jenjang input').forEach((c) => { c.checked = false; });
    $('mt-form-judul').textContent = 'Tambah Materi'; $('mt-batal').hidden = true; $('mt-seg').classList.remove('mt-hidden');
    atur(G.tipe);
  }
  function mulaiUbah(m) {
    G.edit = m.id;
    $('mt-f-publikasi').classList.add('mt-hidden');   // publikasi materi lama diatur lewat tombol di daftar
    $('mt-judul').value = m.judul; $('mt-desk').value = m.deskripsi; $('mt-url').value = m.url || '';
    document.querySelectorAll('#mt-jenjang input').forEach((c) => { c.checked = (m.jenjang || []).includes(c.value); });
    $('mt-form-judul').textContent = 'Ubah Materi'; $('mt-batal').hidden = false; $('mt-seg').classList.add('mt-hidden');
    atur(m.tipe === 'link' ? 'link' : 'file');
    $('mt-formpanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function kirim() {
    if (G.sibuk) return;
    const judul = $('mt-judul').value.trim(), desk = $('mt-desk').value.trim();
    const jenjang = [...document.querySelectorAll('#mt-jenjang input:checked')].map((c) => c.value);
    if (!judul) { toast('Judul materi wajib diisi.', 'error'); $('mt-judul').focus(); return; }
    if (!jenjang.length) { toast('Pilih minimal satu jenjang kelas (7, 8, atau 9).', 'error'); return; }
    const link = G.tipe === 'link', url = $('mt-url').value.trim();
    if (link && !/^https?:\/\/\S{3,}$/i.test(url)) { toast('Tautan harus diawali http:// atau https://.', 'error'); $('mt-url').focus(); return; }
    let file = null;
    if (!G.edit && !link) {
      file = $('mt-file').files[0];
      if (!file) { toast('Pilih berkas materi terlebih dahulu.', 'error'); return; }
      if (!/\.(pdf|docx?|xlsx?|pptx?|mp4|webm)$/i.test(file.name)) { toast('Format berkas tidak didukung. Gunakan Word, PDF, Excel, PowerPoint, atau video MP4/WebM.', 'error'); return; }
      if (file.size > MAKS_BYTE) { toast('Ukuran berkas terlalu besar (maksimal 10 MB).', 'error'); return; }
    }
    const publikasi = document.querySelector('#mt-publikasi input:checked').value;
    let jadwal = '';
    if (!G.edit && publikasi === 'jadwal') {
      jadwal = jadwalSah($('mt-jadwal').value);
      if (!jadwal) { toast('Isi tanggal dan jam terbit yang belum lewat.', 'error'); $('mt-jadwal').focus(); return; }
    }
    G.sibuk = true; $('mt-kirim').disabled = true;
    try {
      let r;
      if (G.edit) r = await api('ubahMateri', { id: G.edit, judul, deskripsi: desk, jenjang, url });
      else if (link) r = await api('uploadMateri', { tipe: 'link', judul, deskripsi: desk, jenjang, url, publikasi, jadwal });
      else {
        toast('Mengunggah materi ke Google Drive...');
        r = await api('uploadMateri', { tipe: 'file', judul, deskripsi: desk, jenjang, filename: file.name, base64: await bacaBase64(file), publikasi, jadwal });
      }
      if (!r || !r.ok) { toast(pesanGalat(r), 'error'); return; }
      // Pastikan server benar-benar menjadwalkan. Server lama mengabaikan jadwal dan tidak mengirim "status".
      const status = !G.edit && publikasi === 'jadwal' ? String((r.materi && r.materi.status) || '') : '';
      const gagalJadwal = !G.edit && publikasi === 'jadwal' && status !== 'jadwal' && status !== 'terbit';
      if (!gagalJadwal) toast(G.edit ? 'Materi diperbarui.' : (status === 'jadwal' ? 'Materi tersimpan dan dijadwalkan.' : (status === 'terbit' ? 'Waktu jadwal sudah lewat selagi mengunggah. Materi langsung diterbitkan.' : 'Materi diterbitkan.')), 'success');
      kosongkanForm(); await muat(true);
      if (gagalJadwal) await Dialog.info({ judul: 'Materi TIDAK Terjadwal', tipe: 'danger', pesan: 'Materi **' + judul.replace(/(\S{12})/g, '$1\u200B') + '** tersimpan, tetapi **tidak dijadwalkan** dan **sudah bisa dilihat siswa sekarang**. Server (cbt-api) belum diperbarui.\n\nBila isinya belum boleh dilihat, **segera hapus** materi ini (tombol tempat sampah). Lalu jalankan "supabase functions deploy cbt-api" dan unggah ulang.' });
    } catch (e) { toast('Gagal: ' + String((e && e.message) || e), 'error'); }
    finally { G.sibuk = false; $('mt-kirim').disabled = false; }
  }

  async function aksiItem(aksi, m) {
    if (aksi === 'jejak') { if (window.JejakMateri) JejakMateri.buka(m); return; }
    if (aksi === 'unduh') return ambil('unduhMateriGuru', m, 'unduh');
    if (aksi === 'lihat') return baca(m, 'unduhMateriGuru');
    if (aksi === 'ubah') return mulaiUbah(m);
    if (aksi === 'terbitkan') return setPublikasi(m, 'sekarang');
    if (aksi === 'jadwalkan') { G.jadwalkan = G.jadwalkan === m.id ? null : m.id; gambarDaftar(); return; }
    if (aksi === 'simpan-jadwal') {
      const el = document.querySelector('.mt-item[data-id="' + CSS.escape(m.id) + '"] .mt-pub input'), j = jadwalSah(el && el.value);
      if (!j) { toast('Isi tanggal dan jam terbit yang belum lewat.', 'error'); return; }
      return setPublikasi(m, 'jadwal', j);
    }
    if (aksi === 'batal-terbit') {
      const ya = await Dialog.konfirmasi({ judul: 'Batalkan Publikasi?', tipe: 'danger', ikon: 'fa-eye-slash', teksYa: 'Ya, Batalkan', pesan: 'Materi **' + m.judul + '** tidak akan tampil di portal siswa. Berkasnya tetap tersimpan dan bisa diterbitkan lagi.' });
      if (ya) return setPublikasi(m, 'batal');
      return;
    }
    if (aksi === 'hapus') {
      const ya = await Dialog.konfirmasi({ judul: 'Hapus Materi?', tipe: 'danger', ikon: 'fa-trash-can', teksYa: 'Ya, Hapus', pesan: 'Materi **' + m.judul + '** akan dihapus dan tidak lagi tampil di portal siswa.' + (m.tipe === 'file' ? ' Berkasnya juga dibuang dari Google Drive.' : '') });
      if (!ya) return;
      const r = await api('hapusMateri', { id: m.id });
      if (!r || !r.ok) { toast(pesanGalat(r), 'error'); return; }
      toast('Materi dihapus.', 'success'); if (G.edit === m.id) kosongkanForm(); await muat(true);
    }
  }

  async function muat(senyap) {
    if (!senyap) { G.memuat = true; G.galat = ''; gambarDaftar(); }
    try {
      const r = await api('getMateri', {});
      if (!r || !r.ok) throw new Error(pesanGalat(r));
      G.data = r.data || []; G.lintas = !!r.lintas; G.galat = '';
      const c = $('mt-lintas'); if (c) c.checked = G.lintas;
    } catch (e) { G.galat = String((e && e.message) || e); G.data = []; }
    G.memuat = false; gambarDaftar();
  }

  function pasangGuru() {
    const root = $('mt-guru'); if (!root || G.terpasang) return;
    G.terpasang = true; root.innerHTML = rangka();
    $('mt-seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-tipe]'); if (b && !G.edit) atur(b.dataset.tipe); });
    $('mt-file').addEventListener('change', () => { const f = $('mt-file').files[0]; $('mt-file-nama').textContent = f ? f.name + ' (' + ukuranTeks(f.size) + ')' : 'Pilih berkas (PDF, Word, Excel, PowerPoint, video MP4)'; });
    $('mt-kirim').addEventListener('click', kirim);
    $('mt-publikasi').addEventListener('change', (e) => {
      const j = e.target.value === 'jadwal'; $('mt-jadwal').classList.toggle('mt-hidden', !j);
      if (j && !$('mt-jadwal').value) $('mt-jadwal').value = keInput('');
    });
    $('mt-batal').addEventListener('click', kosongkanForm);
    $('mt-cari').addEventListener('input', (e) => { G.cari = e.target.value; gambarDaftar(); });
    $('mt-filter').addEventListener('click', (e) => { const b = e.target.closest('button[data-f]'); if (b) { G.filter = b.dataset.f; gambarDaftar(); } });
    $('mt-lintas').addEventListener('change', async (e) => {
      const aktif = e.target.checked;
      const r = await api('setMateriLintas', { aktif });
      if (!r || !r.ok) { e.target.checked = !aktif; toast(pesanGalat(r), 'error'); return; }
      G.lintas = !!r.lintas;
      toast(G.lintas ? 'Siswa kini boleh melihat materi jenjang lain.' : 'Siswa kini hanya melihat materi jenjangnya sendiri.', 'success');
    });
    $('mt-daftar').addEventListener('click', (e) => {
      const b = e.target.closest('[data-aksi]'); if (!b) return;
      if (b.dataset.aksi === 'ulang') { muat(); return; }
      const it = b.closest('.mt-item'), m = it && G.data.find((x) => x.id === it.dataset.id); if (m) aksiItem(b.dataset.aksi, m);
    });
    atur('file');
  }

  const gantiTabAsli = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) {
    const r = gantiTabAsli.apply(UI, arguments);
    if (tabId === 'tab-materi') { pasangGuru(); muat(G.data.length > 0); }
    return r;
  };

  // ======================================================================== SISWA
  const S = { data: [], jenjang: '', lintas: false, filter: 'saya', cari: '', memuat: false, galat: '', box: null };

  function gambarSiswa() {
    const box = S.box; if (!box || !box.isConnected) return;
    const lain = S.data.filter((m) => m.lain).length, saya = S.data.length - lain;
    const q = S.cari.trim().toLowerCase();
    let daftar = S.data.filter((m) => S.filter === 'semua' || !m.lain);
    daftar = daftar.filter((m) => !q || (m.judul + ' ' + m.deskripsi).toLowerCase().includes(q));
    let isi;
    if (S.memuat) isi = '<div class="mts-kosong"><i class="fa-solid fa-spinner fa-spin-pulse"></i>Memuat materi…</div>';
    else if (S.galat) isi = '<div class="mts-kosong"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(S.galat) + '<br><button type="button" class="mts-btn" data-aksi="ulang">Coba lagi</button></div>';
    else if (!daftar.length) isi = '<div class="mts-kosong"><i class="fa-regular fa-folder-open"></i>' + (q ? 'Tidak ada materi yang cocok.' : 'Belum ada materi' + (S.jenjang && S.filter === 'saya' ? ' untuk kelas ' + esc(S.jenjang) : '') + '.') + '</div>';
    else isi = '<div class="mts-list">' + daftar.map((m) => {
      const meta = [jenisTeks(m), m.tipe === 'file' ? ukuranTeks(m.ukuran) : '', tglTeks(m.waktu), m.guruNama && 'oleh ' + m.guruNama].filter(Boolean).map(esc).join(' · ');
      return '<article class="mts-item" data-id="' + esc(m.id) + '">' + kartuIkon(m) + '<div class="mts-isi"><h4>' + esc(m.judul) + '</h4>' + (m.deskripsi ? '<p>' + esc(m.deskripsi) + '</p>' : '') +
        '<div class="mts-meta">' + lencanaJenjang(m.jenjang) + (m.lain ? '<span class="mts-lain">Jenjang lain</span>' : '') + '<span>' + meta + '</span></div>' + '</div><div class="mts-tombol">' +
        (m.tipe === 'link' ? (bisaDibaca(m) ? '<button type="button" class="mts-btn solid" data-aksi="lihat">' + labelBaca(m) + '</button>' : '') + '<a data-buka="1" class="mts-btn' + (bisaDibaca(m) ? '' : ' solid') + '" href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Buka Tautan</a>'
          : (bisaDibaca(m) ? '<button type="button" class="mts-btn solid" data-aksi="lihat">' + labelBaca(m) + '</button>' : '') + '<button type="button" class="mts-btn" data-aksi="unduh"><i class="fa-solid fa-download"></i> Unduh</button>') +
        '</div></article>';
    }).join('') + '</div>';
    box.innerHTML = '<div class="mts-alat">' +
      (S.lintas && lain ? '<div class="mts-pil"><button type="button" data-f="saya" class="' + (S.filter === 'saya' ? 'on' : '') + '">Kelas ' + esc(S.jenjang || '-') + ' <b>' + saya + '</b></button><button type="button" data-f="semua" class="' + (S.filter === 'semua' ? 'on' : '') + '">Semua jenjang <b>' + S.data.length + '</b></button></div>' : '<span></span>') +
      '<input type="search" class="mts-cari" placeholder="Cari materi..." value="' + esc(S.cari) + '"></div>' + isi;
    const c = box.querySelector('.mts-cari');
    if (c) c.addEventListener('input', (e) => { S.cari = e.target.value; const pos = e.target.selectionStart; gambarSiswa(); const n = S.box.querySelector('.mts-cari'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* abaikan */ } } });
  }
  async function muatSiswa() {
    S.memuat = true; S.galat = ''; gambarSiswa();
    try {
      const r = await api('getMateriSiswa', { siswaId: state.user && state.user.id });
      if (!r || !r.ok) throw new Error(r && r.pemeliharaan ? 'Aplikasi sedang dinonaktifkan sementara.' : pesanGalat(r));
      S.data = r.data || []; S.jenjang = r.jenjang || ''; S.lintas = !!r.lintas;
      if (!S.lintas) S.filter = 'saya';
    } catch (e) { S.galat = String((e && e.message) || e); S.data = []; }
    S.memuat = false; gambarSiswa();
  }
  function pasangSiswa(box) {
    S.box = box; S.cari = '';
    box.addEventListener('click', (e) => {
      const f = e.target.closest('button[data-f]'); if (f) { S.filter = f.dataset.f; gambarSiswa(); return; }
      const t = e.target.closest('a[data-buka]');
      if (t) { const x = S.data.find((y) => y.id === t.closest('.mts-item').dataset.id); if (x && window.JejakMateri) JejakMateri.catat(x, 'lihat'); return; }
      const b = e.target.closest('button[data-aksi]'); if (!b) return;
      if (b.dataset.aksi === 'ulang') { muatSiswa(); return; }
      const it = b.closest('.mts-item'), m = it && S.data.find((x) => x.id === it.dataset.id); if (!m) return;
      if (b.dataset.aksi === 'lihat') baca(m, 'unduhMateri'); else ambil('unduhMateri', m, 'unduh');
    });
    muatSiswa();
  }

  window.Materi = { baca, tutupBaca, sematDariUrl, pasangSiswa, muatGuru: () => { pasangGuru(); return muat(); } };
})();
