/* ============================================================================
   SERTIFIKAT KELAS 9 — v43z220 (koleksi 300 bingkai + galeri ratusan huruf) | v43z219 (46 gaya bingkai bertema + UNGGAH BINGKAI sendiri, mis. dari Canva) | v43z211 (nilai dari UJIAN ASLI + tombol terbit/tahan + tampilan mewah) | v43z179 (desain tanpa batas: v43z180; tampilan 4 tab + galeri tak terbatas: v43z188)
   Guru : menu baru "Sertifikat" (aktif/nonaktif, syarat, penandatangan + NIP PPPK, tanda tangan, cap, kategori & desain).
   Siswa: menu "Sertifikat" (hanya Kelas 9) — progres ujian asli dan unduh PDF bila sudah lulus semua ujian Literasi & Numerasi.
   Server (sertifikat.ts) yang menentukan kelayakan; berkas ini hanya menampilkan dan menggambar PDF (sertifikat-pdf.js).
   Dimuat SETELAH latihan-guru.js dan sertifikat-pdf.js. Gaya: sertifikat.css. Tidak mengubah modul lain.
   ============================================================================ */
'use strict';
const Sertifikat = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const P = SertifikatPdf;
  const TIPE = {
    semua_lulus: 'Semua siswa yang lulus semua ujian',
    peringkat_nilai: 'Peringkat rata-rata nilai tertinggi',
    peringkat_literasi: 'Peringkat nilai Literasi tertinggi',
    peringkat_numerasi: 'Peringkat nilai Numerasi tertinggi',
    peringkat_rajin: 'Peringkat terajin (BERBASIS LATIHAN — tidak berlaku)',
    ambang_nilai: 'Rata-rata nilai minimal',
    ambang_percobaan: 'Percobaan latihan minimal (BERBASIS LATIHAN — tidak berlaku)',
    tanpa_pelanggaran: 'Tanpa pelanggaran saat ujian',
    manual: 'Dipilih manual oleh guru'
  };
  const G = { dimuat: false, memuat: false, cfg: null, penerima: {}, ujian: [], ringkasan: {}, siswa: [], ubah: false, menyimpan: false, waktu: 0, menghitung: false, fStatus: '', fCari: '', fKat: '', pilih: {}, tahanKunci: [] };
  const isRank = (k) => k.tipe === 'peringkat_nilai' || k.tipe === 'peringkat_literasi' || k.tipe === 'peringkat_numerasi';
  const TIPE_LATIHAN = ['peringkat_rajin', 'ambang_percobaan'];   // sertifikat hanya dari nilai ujian asli: tipe ini tidak menghasilkan penerima
  const tipeBoleh = (cur) => Object.keys(TIPE).filter(t => TIPE_LATIHAN.indexOf(t) < 0 || t === cur);
  let E = null; // kategori yang sedang diedit di jendela
  let PV = null; // keadaan jendela pratinjau
  let tundaPv = 0, tundaWarna = 0;

  // ---------------- alat umum ----------------
  const salin = (o) => JSON.parse(JSON.stringify(o));
  function aturJalur(obj, jalur, nilai) { const k = jalur.split('.'); let o = obj; for (let i = 0; i < k.length - 1; i++) { o[k[i]] = o[k[i]] || {}; o = o[k[i]]; } o[k[k.length - 1]] = nilai; }
  function ambilJalur(obj, jalur) { return jalur.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  const ringkasAturan = (k) => {
    if (isRank(k)) return 'Peringkat 1–' + k.n + (k.skop === 'kelas' ? ' di setiap kelas' : ' di seluruh Kelas 9');
    if (k.tipe === 'ambang_nilai') return 'Rata-rata nilai ≥ ' + k.ambang;
    if (TIPE_LATIHAN.indexOf(k.tipe) >= 0) return 'Tidak berlaku — berbasis latihan. Ganti aturan penerima.';
    if (k.tipe === 'manual') return (k.siswaIds || []).length + ' siswa dipilih manual';
    return TIPE[k.tipe] || '';
  };
  function muatImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Gambar tidak dapat dibaca.')); im.src = src; }); }
  // perkecil, (opsional) hapus latar putih -> transparan, pangkas tepi kosong, hasil PNG
  async function olahGambar(sumber, maksW, maksH, hapusLatar) {
    const im = await muatImg(sumber);
    let skala = Math.min(1, maksW / im.naturalWidth, maksH / im.naturalHeight);
    for (let coba = 0; coba < 6; coba++) {
      const w = Math.max(1, Math.round(im.naturalWidth * skala)), h = Math.max(1, Math.round(im.naturalHeight * skala));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
      const img = x.getImageData(0, 0, w, h), d = img.data;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const i = (yy * w + xx) * 4;
        if (hapusLatar && d[i + 3] > 0) {
          const lum = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114;
          if (lum >= 232) d[i + 3] = 0; else if (lum >= 190) d[i + 3] = Math.round(d[i + 3] * (232 - lum) / 42);
        }
        if (d[i + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      }
      if (x1 < 0) throw new Error('Tidak ada goresan/gambar yang terdeteksi.');
      x.putImageData(img, 0, 0);
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2);
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      const uri = o.toDataURL('image/png');
      if (uri.length <= 230000) return uri;
      skala *= 0.72;
    }
    throw new Error('Gambar terlalu besar. Pakai gambar yang lebih sederhana.');
  }

  // ---------------- v43z219: bingkai unggahan (gambar buatan sendiri, mis. dari Canva) ----------------
  const MAKS_BINGKAI = 5, MAKS_BINGKAI_IMG = 520000;   // sama dengan server: 5 bingkai per guru, ± 380 KB per gambar
  const temaDariGaya = (g) => { const x = P.infoGaya().find(q => q.id === g); return x ? x.tema : ''; };
  // gambar dipangkas ke rasio A4 landscape (297:210) lalu dikecilkan sampai muat batas ukuran (PNG bila sumbernya PNG, lalu JPEG)
  async function olahBingkai(sumber) {
    const im = await muatImg(sumber), rasio = 297 / 210, iw = im.naturalWidth, ih = im.naturalHeight;
    if (!iw || !ih) throw new Error('Gambar tidak dapat dibaca.');
    let sw = iw, sh = ih; if (iw / ih > rasio) sw = Math.round(ih * rasio); else sh = Math.round(iw / rasio);
    const sx = Math.round((iw - sw) / 2), sy = Math.round((ih - sh) / 2), dipangkas = Math.abs(iw / ih - rasio) / rasio > 0.03;
    for (const lb of [1754, 1500, 1240, 1000, 800]) {
      const w = Math.min(lb, sw), h = Math.max(1, Math.round(w / rasio));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
      if (/^data:image\/png/i.test(sumber)) { const p = c.toDataURL('image/png'); if (p.length <= MAKS_BINGKAI_IMG) return { uri: p, dipangkas }; }
      for (const q of [0.9, 0.82, 0.74, 0.66, 0.58]) { const j = c.toDataURL('image/jpeg', q); if (j.length <= MAKS_BINGKAI_IMG) return { uri: j, dipangkas }; }
    }
    throw new Error('Gambar bingkai terlalu rumit/besar. Ekspor ulang dari Canva sebagai JPG atau PNG ukuran lebih kecil.');
  }
  // sasaran: { tipe: 'lib' } hanya tambah ke pustaka | { tipe: 'kat', i } pasang ke kartu kategori | { tipe: 'edit' } pasang ke kategori di jendela edit
  function unggahBingkai(sasaran) {
    const lib = (G.cfg.bingkaiUnggah = G.cfg.bingkaiUnggah || []);
    if (lib.length >= MAKS_BINGKAI) { toast('Pustaka bingkai penuh (maks. ' + MAKS_BINGKAI + '). Hapus salah satu dulu.', 'error'); return; }
    const el = document.createElement('input'); el.type = 'file'; el.accept = 'image/png,image/jpeg,image/webp'; el.style.display = 'none'; document.body.appendChild(el);
    el.onchange = async () => {
      const f = el.files && el.files[0]; el.remove(); if (!f) return;
      if (f.size > 15 * 1024 * 1024) { toast('Berkas terlalu besar (maks. 15 MB).', 'error'); return; }
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast('Gunakan gambar PNG, JPG, atau WebP (dari Canva: Bagikan → Unduh → PNG/JPG).', 'error'); return; }
      try {
        toast('Memproses gambar bingkai…', 'info');
        const hasil = await olahBingkai(await bacaBerkas(f));
        const id = 'b' + Math.random().toString(36).slice(2, 8) + (Date.now() % 100000).toString(36);
        const nama = String(f.name || '').replace(/\.[A-Za-z0-9]+$/, '').replace(/[_\-]+/g, ' ').trim().slice(0, 40) || 'Bingkai ' + (lib.length + 1);
        lib.push({ id, nama, img: hasil.uri, teks: 'gelap', panel: false });
        if (sasaran && sasaran.tipe === 'kat') { const k = G.cfg.kategori[sasaran.i]; if (k) { const u = uraiK(k); k.bingkai = id; k.desain = 'unggah-' + (u.legacy ? 'emas' : u.palet); } }
        if (sasaran && sasaran.tipe === 'edit' && E) { const u = uraiE(); E.k.bingkai = id; E.k.desain = 'unggah-' + (u.legacy ? 'emas' : u.palet); }
        tandaiUbah(); render();
        if (sasaran && sasaran.tipe === 'edit' && E) { const kt = $('sr-e-desain'); if (kt) kt.innerHTML = htmlDesain(); segarkanPvEdit(); }
        toast('Bingkai dipasang' + (hasil.dipangkas ? ' (dipangkas agar pas kertas A4 landscape)' : '') + '. Jangan lupa Simpan.', 'success');
      } catch (e) { toast((e && e.message) || 'Gambar bingkai gagal diproses.', 'error'); }
    };
    el.click();
  }
  const sampelBingkai = (k, b) => P.pratinjauSvg(rakit(Object.assign({}, k, { desain: 'unggah-' + (uraiK(k).legacy ? 'emas' : uraiK(k).palet), bingkai: b.id }), Object.assign({ peringkat: contohPeringkat(k) }, CONTOH), tampilGuru()));
  function htmlPustakaBingkai() {
    const lib = G.cfg.bingkaiUnggah || [], k0 = G.cfg.kategori[0] || {};
    const item = lib.map((b, i) => `<div class="sr-bk-i"><div class="sr-th">${sampelBingkai(k0, b)}</div>
      <input type="text" maxlength="40" data-bk="${i}" data-bf="nama" value="${esc(b.nama)}" aria-label="Nama bingkai">
      <div class="sr-bk-opsi"><label>Warna tulisan <select data-bk="${i}" data-bf="teks"><option value="gelap" ${b.teks !== 'terang' ? 'selected' : ''}>Gelap (untuk bingkai terang)</option><option value="terang" ${b.teks === 'terang' ? 'selected' : ''}>Terang (untuk bingkai gelap)</option></select></label>
        <label class="sr-bk-cek"><input type="checkbox" data-bk="${i}" data-bf="panel" ${b.panel ? 'checked' : ''}> Panel pudar di belakang tulisan</label></div>
      <button type="button" class="sr-btn kecil bahaya" data-act="bk-hapus" data-i="${i}"><i class="fa-solid fa-trash"></i> Hapus</button></div>`).join('');
    return `<div class="sr-bk" id="sr-bk"><div class="sr-lbl"><i class="fa-solid fa-image"></i> Bingkai unggahan saya <span class="sr-tag">${lib.length}/${MAKS_BINGKAI}</span></div>
      <p class="sr-sub" style="margin:.2rem 0 .6rem">Punya desain bingkai sendiri (mis. dari <b>Canva</b>)? Buat halaman <b>A4 landscape (297 × 210 mm)</b> dengan bagian tengah dibiarkan kosong, unduh sebagai <b>PNG/JPG</b>, lalu unggah di sini. Nama, nilai, tanda tangan, dan cap akan ditulis otomatis di atas gambar Anda. Sesudah diunggah, pilih bingkai itu pada <b>Gaya bingkai</b> tiap kategori (kelompok “Bingkai Unggahan Saya”).</p>
      ${lib.length ? `<div class="sr-bk-grid">${item}</div>` : '<div class="sr-kosong-g" style="padding:.6rem 0">Belum ada bingkai unggahan.</div>'}
      <div class="sr-baris" style="margin-top:.6rem"><button type="button" class="sr-btn emas" data-act="bk-unggah" data-i="-1" ${lib.length >= MAKS_BINGKAI ? 'disabled' : ''}><i class="fa-solid fa-upload"></i> Unggah bingkai baru</button></div></div>`;
  }
  function ubahBingkaiLib(t) {
    const i = Number(t.getAttribute('data-bk')), f = t.getAttribute('data-bf'), b = (G.cfg.bingkaiUnggah || [])[i]; if (!b) return;
    if (f === 'nama') b.nama = String(t.value || '').slice(0, 40) || 'Bingkai ' + (i + 1);
    else if (f === 'teks') b.teks = t.value === 'terang' ? 'terang' : 'gelap';
    else if (f === 'panel') b.panel = !!t.checked;
    tandaiUbah(); render();
  }
  async function hapusBingkai(i) {
    const b = (G.cfg.bingkaiUnggah || [])[i]; if (!b) return;
    const dipakai = G.cfg.kategori.filter(k => k.bingkai === b.id).length;
    const ya = await Dialog.konfirmasi({ judul: 'Hapus Bingkai?', tipe: 'peringkat', ikon: 'fa-trash', pesan: `Bingkai **${b.nama}** akan dihapus (berlaku setelah Anda menyimpan).` + (dipakai ? ` ${dipakai} kategori yang memakainya akan kembali ke bingkai Klasik.` : ''), teksYa: 'Ya, Hapus' });
    if (!ya) return;
    G.cfg.bingkaiUnggah.splice(i, 1);
    G.cfg.kategori.forEach(k => { if (k.bingkai === b.id) { k.bingkai = ''; if (/^unggah-/.test(String(k.desain))) k.desain = 'klasik-' + String(k.desain).slice(7); } });
    tandaiUbah(); render();
  }

  // v43z219: set desain Premium untuk kategori bawaan (tidak menyentuh kategori khusus buatan guru)
  const SET_PREMIUM = {
    nilai: { desain: 'premiumsiku-navyemas', huruf: 'montserrat', teks: 'atas prestasinya meraih Peringkat ke-{peringkat} dalam kategori {kategori}, dengan nilai rata-rata {rata} (Literasi {literasi} dan Numerasi {numerasi}) pada program {program} Tahun Pelajaran {tahun}.' },
    literasi: { desain: 'konsentris-zamrudemas', huruf: 'skrip', teks: 'atas prestasinya meraih Peringkat ke-{peringkat} dalam kategori {kategori}, dengan nilai Literasi {literasi} pada program {program} Tahun Pelajaran {tahun}.' },
    numerasi: { desain: 'konsentris-unguroseg', huruf: 'skrip2', teks: 'atas prestasinya meraih Peringkat ke-{peringkat} dalam kategori {kategori}, dengan nilai Numerasi {numerasi} pada program {program} Tahun Pelajaran {tahun}.' },
    peserta: { desain: 'ganda-marunemas', huruf: 'playfair', teks: 'atas partisipasi dan keberhasilannya menyelesaikan seluruh ujian pada program {program} Tahun Pelajaran {tahun}.' }
  };
  async function terapkanPremium() {
    const ya = await Dialog.konfirmasi({ judul: 'Terapkan Desain Premium?', tipe: 'peringkat', ikon: 'fa-gem', pesan: 'Desain, huruf, hiasan, judul, dan teks uraian kategori bawaan akan diganti ke set Premium (berlaku setelah Anda menyimpan). Kategori khusus buatan Anda tidak diubah.', teksYa: 'Ya, Terapkan' });
    if (!ya) return;
    let n = 0;
    G.cfg.kategori.forEach(k => { const st = SET_PREMIUM[k.id]; if (!k.bawaan || !st) return; k.bingkai = ''; k.desain = st.desain; k.huruf = st.huruf; k.hiasan = 'laurelpita'; k.judul = 'SERTIFIKAT'; k.teks = st.teks; n++; });
    if (!n) { toast('Tidak ada kategori bawaan yang dapat diubah.', 'info'); return; }
    tandaiUbah(); render(); toast('Desain Premium dipasang pada ' + n + ' kategori. Jangan lupa Simpan.', 'success');
  }
  // opsi <select> gaya bingkai: dikelompokkan per tema + kelompok bingkai unggahan
  function opsiGaya(cur) {
    const tema = P.infoTema(), semua = P.infoGaya();
    const grup = tema.map(t => `<optgroup label="${esc(t.nama)}">${semua.filter(g => g.tema === t.id).map(g => `<option value="${esc(g.id)}" ${g.id === cur ? 'selected' : ''}>${esc(g.nama)}</option>`).join('')}</optgroup>`).join('');
    const lib = (G.cfg.bingkaiUnggah || []);
    const unggah = lib.length ? `<optgroup label="Bingkai Unggahan Saya">${lib.map(b => `<option value="unggah:${esc(b.id)}" ${cur === 'unggah:' + b.id ? 'selected' : ''}>${esc(b.nama)}</option>`).join('')}</optgroup>` : '';
    return unggah + grup;
  }
  // v43z220: daftar huruf berkelompok + galeri huruf bercontoh (huruf diunduh hanya saat terlihat)
  const grupHuruf = () => Object.assign({ bawaan: 'Bawaan' }, (typeof SertifikatFont !== 'undefined' && SertifikatFont.GRUP) || {});
  function opsiHuruf(cur) {
    const semua = P.infoHuruf(), grup = grupHuruf();
    return Object.keys(grup).map(g => `<optgroup label="${esc(grup[g])}">${semua.filter(h => h.grup === g).map(h => `<option value="${esc(h.id)}" ${h.id === cur ? 'selected' : ''}>${esc(h.nama)}</option>`).join('')}</optgroup>`).join('');
  }
  let pantauHuruf = null;
  function tampilkanContoh(el) {
    const id = el.getAttribute('data-font');
    SertifikatFont.muat(id).then(ok => { if (ok) el.style.fontFamily = SertifikatFont.CSS[id]; else el.textContent = 'Gagal dimuat (periksa internet)'; });
  }
  function htmlIsiHuruf() {
    const cari = (E.cariHuruf || '').trim().toLowerCase(), grup = E.grupHuruf || 'skrip';
    const l = SertifikatFont.KATALOG.filter(h => cari ? h.nama.toLowerCase().indexOf(cari) >= 0 : h.grup === grup), n = E.batasHuruf || 24;
    return `<div class="sr-pilih sr-huruf">${l.slice(0, n).map(h => `<button type="button" class="${E.k.huruf === h.id ? 'on' : ''}" data-act="huruf" data-v="${h.id}"><span class="sr-contoh" data-font="${h.id}">Ni Putu Ayu Lestari</span><b>${esc(h.nama)}</b></button>`).join('') || '<div class="sr-kosong">Tidak ditemukan.</div>'}</div>`
      + (l.length > n ? `<div class="sr-baris" style="margin-top:.5rem"><button type="button" class="sr-btn" data-act="huruf-lagi">Tampilkan lebih banyak (${l.length - n} lagi)</button></div>` : '');
  }
  function segarkanHuruf() {
    const el = $('sr-e-huruf'); if (!el || !E) return;
    el.innerHTML = htmlIsiHuruf();
    if (pantauHuruf) pantauHuruf.disconnect();
    const semua = el.querySelectorAll('[data-font]');
    if (typeof IntersectionObserver === 'undefined') { semua.forEach(tampilkanContoh); return; }
    pantauHuruf = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { pantauHuruf.unobserve(x.target); tampilkanContoh(x.target); } }));
    semua.forEach(x => pantauHuruf.observe(x));
  }
  function htmlGaleriHuruf() {
    if (typeof SertifikatFont === 'undefined' || !SertifikatFont.KATALOG) return '';
    const g = SertifikatFont.GRUP, kini = E.grupHuruf || 'skrip';
    return `<details class="sr-lama" id="sr-e-huruf-wadah"><summary>Galeri huruf (${SertifikatFont.KATALOG.length} pilihan, perlu internet)</summary>
      <input type="search" id="sr-e-cari-huruf" class="sr-cari" placeholder="Cari nama huruf..." style="margin:.5rem 0">
      <div class="sr-warna" style="margin-bottom:.5rem">${Object.keys(g).map(k => `<button type="button" class="sr-chipw${k === kini ? ' on' : ''}" data-act="huruf-grup" data-v="${k}">${esc(g[k])} (${SertifikatFont.KATALOG.filter(h => h.grup === k).length})</button>`).join('')}</div>
      <div id="sr-e-huruf"></div></details>`;
  }
  function aksiHuruf(a, b, m) {
    if (a === 'huruf') { E.k.huruf = b.getAttribute('data-v'); const s = m.querySelector('select[data-e="huruf"]'); if (s) s.value = E.k.huruf; segarkanPvEdit(); }
    else if (a === 'huruf-lagi') E.batasHuruf = (E.batasHuruf || 24) + 24;
    else { E.grupHuruf = b.getAttribute('data-v'); E.batasHuruf = 24; E.cariHuruf = ''; const c = $('sr-e-cari-huruf'); if (c) c.value = ''; m.querySelectorAll('[data-act="huruf-grup"]').forEach(x => x.classList.toggle('on', x === b)); }
    segarkanHuruf();
  }
  function bacaBerkas(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Berkas tidak dapat dibaca.')); r.readAsDataURL(file); }); }
  const hariIni = () => P.tanggalIndo('');

  // ---------------- logo (Tut Wuri Handayani & sekolah) — diperkecil sekali, dipakai ulang ----------------
  const LOGO = { tutwuri: '', sekolah: '', p: null };
  function muatLogo() {
    if (LOGO.p) return LOGO.p;
    const ambil = async (url) => {
      try {
        const r = await fetch(url, { cache: 'force-cache' }); if (!r.ok) return '';
        const uri = await bacaBerkas(await r.blob()); const im = await muatImg(uri);
        const sk = Math.min(1, 200 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * sk)); c.height = Math.max(1, Math.round(im.naturalHeight * sk));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png');
      } catch (e) { return ''; }
    };
    LOGO.p = Promise.all([ambil('icons/tutwuri.png'), ambil('icons/smpn2.png')]).then(([a, b]) => { LOGO.tutwuri = a; LOGO.sekolah = b; return LOGO; });
    return LOGO.p;
  }
  muatLogo();

  // ---------------- merakit data untuk penggambar ----------------
  function isiUraian(teks, v) {
    let t = String(teks || '');
    t = t.replace(/Peringkat\s*\{peringkat\}/gi, v.peringkat > 0 ? 'Peringkat ' + v.peringkat : '');
    t = t.replace(/\{peringkat\}/gi, v.peringkat > 0 ? String(v.peringkat) : '')
      .replace(/\{rata\}/gi, P.angkaId(v.rata || 0)).replace(/\{literasi\}/gi, P.angkaId(v.lit || 0)).replace(/\{numerasi\}/gi, P.angkaId(v.num || 0)).replace(/\{program\}/gi, v.program || '').replace(/\{tahun\}/gi, v.tahun || '').replace(/\{percobaan\}/gi, String(v.percobaan || 0))
      .replace(/\{nama\}/gi, v.nama || '').replace(/\{kelas\}/gi, v.kelas || '').replace(/\{kategori\}/gi, v.kategori || '');
    return t.replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').trim();
  }
  function rakit(kat, s, tamp) {
    // v43z219: bingkai unggahan (siswa: kat.bingkaiData dari server; guru: dicari di pustaka pengaturan)
    const bu = /^unggah-/.test(String(kat.desain || '')) ? (kat.bingkaiData || (tamp.bingkaiUnggah || []).find(x => x.id === kat.bingkai) || null) : null;
    return {
      bingkaiImg: bu ? bu.img : '', bingkaiTerang: !!(bu && bu.teks === 'terang'), bingkaiPanel: !!(bu && bu.panel),
      desain: kat.desain, warna: kat.warna, huruf: kat.huruf || 'klasik', hiasan: kat.hiasan || 'medali', judul: kat.judul, kategoriNama: kat.nama, nama: s.nama, kelas: s.kelas, nisn: s.nisn || '',
      uraian: isiUraian(kat.teks, { peringkat: s.peringkat || 0, rata: s.rata, lit: s.lit, num: s.num, percobaan: s.percobaan, nama: s.nama, kelas: s.kelas, kategori: kat.nama, program: tamp.program, tahun: tamp.tahunAjaran }),
      program: tamp.program || '', kop: tamp.kop || '', logo: tamp.logo !== false, logoData: tamp.logo !== false ? LOGO : null,
      peringkat: s.peringkat || 0, sekolah: tamp.sekolah, tahunAjaran: tamp.tahunAjaran,
      tanggalTeks: tamp.tanggal ? P.tanggalIndo(tamp.tanggal) : hariIni(), nomor: s.nomor || '',
      penandatangan: tamp.penandatangan, ttd: tamp.ttd, cap: tamp.cap
    };
  }
  const CONTOH = { nama: 'Nama Siswa Contoh', kelas: '9A', nisn: '0123456789', rata: 92.5, lit: 94, num: 91, percobaan: 12, nomor: 'SERT-LITNUM/CTH/12345/' + new Date().getFullYear() };
  const tampilGuru = () => ({ sekolah: G.cfg.sekolah, tahunAjaran: G.cfg.tahunAjaran, tanggal: G.cfg.tanggal, penandatangan: G.cfg.penandatangan, ttd: G.cfg.ttd, cap: G.cfg.cap, program: G.cfg.program, kop: G.cfg.kop, logo: G.cfg.logo, bingkaiUnggah: G.cfg.bingkaiUnggah || [] });
  const contohPeringkat = (k) => (isRank(k) ? 1 : 0);
  async function svgDari(d) { await muatLogo(); await P.siapkanGambar([d.ttd, d.cap && d.cap.img, LOGO.tutwuri, LOGO.sekolah]); if (d.logo && !d.logoData) d.logoData = LOGO; return P.pratinjauSvg(d); }

  // ============================================================================================
  // GURU
  // ============================================================================================
  async function muat(btn) {
    if (G.memuat) return; G.memuat = true;
    if (btn) { btn.disabled = true; }
    const isi = $('sr-isi'); if (isi && !G.cfg) isi.innerHTML = '<div class="sr-kosong"><i class="fa-solid fa-circle-notch fa-spin"></i> Memuat pengaturan sertifikat...</div>';
    const rs = await api('getSertifikatGuru', { guruId: state.user && state.user.id });
    G.memuat = false; if (btn) btn.disabled = false;
    if (!rs || !rs.ok) {
      const galat = (rs && rs.error) || 'tidak ada respons';
      if (isi && !G.cfg) isi.innerHTML = '<div class="sr-kosong">Gagal memuat: ' + esc(galat) + (/tidak dikenal/i.test(galat) ? '<br>Deploy ulang fungsi <code>cbt-api</code> di Supabase agar aksi sertifikat dikenali.' : '') + '</div>';
      else toast('Gagal memuat: ' + galat, 'error');
      return;
    }
    if (!G.ubah || !G.cfg) G.cfg = rs.config;
    G.penerima = rs.penerima || {}; G.ujian = rs.ujian || []; G.ringkasan = rs.ringkasan || {}; G.siswa = rs.siswa || [];
    G.dimuat = true; G.waktu = Date.now(); render();
  }
  const buka = () => { if (!G.dimuat || Date.now() - G.waktu > 60000) muat(); else render(); };

  function swatch(k) {
    // thumbnail desain (SVG sama dengan PDF) — contoh data
    return P.pratinjauSvg(rakit(k, Object.assign({ peringkat: contohPeringkat(k) }, CONTOH), tampilGuru()));
  }
  // ============================================================================================
  // v43z188 — TAMPILAN 4 TAB (Penerima · Kategori & Desain · Penandatanganan · Syarat & Teks)
  // Logika simpan/ambil data/PDF tidak berubah; hanya cara menampilkan dan mengatur desain yang diperbarui.
  // ============================================================================================
  G.tab = 'penerima'; G.fKat = ''; G.fCari = '';
  let GAL = null, tundaSw = {};
  const TAB = [['penerima', 'fa-users', 'Penerima'], ['desain', 'fa-palette', 'Kategori & Desain'], ['ttd', 'fa-signature', 'Penandatanganan'], ['syarat', 'fa-sliders', 'Syarat & Teks']];
  const pilihan = (arr, cur) => arr.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const rand = (n) => Math.floor(Math.random() * n);
  const uraiK = (k) => { const u = P.uraiDesain(k.desain); return u && !u.legacy ? u : { legacy: true, gaya: '', palet: '' }; };
  const adaSeed = (u) => !u.legacy && /^x\d+$/.test(u.palet);
  const noSeed = (u) => Number(String(u.palet).slice(1)) || 0;
  function desainAcak() {
    const g = P.infoGaya(), p = P.infoPalet();
    const pal = rand(10) < 6 ? 'x' + (1 + rand(99999)) : p[rand(p.length)].id;
    const h = P.infoHiasan();
    return { id: g[rand(g.length)].id + '-' + pal, hiasan: h[rand(h.length)].id };
  }

  const fmtWaktu = (iso) => { try { return iso ? new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; } catch (e) { return ''; } };
  const jumlahSiap = () => (G.ringkasan && G.ringkasan.sertifikatTerbit) || 0;

  function htmlStat() {
    const r = G.ringkasan || {}, aktif = G.cfg.kategori.filter(k => k.aktif).length;
    const kt = (w, ikon, judul, nilai, ket) => `<div class="sr-st ${w}"><i class="fa-solid ${ikon} sr-st-ik"></i><span>${judul}</span><b>${nilai}</b><small>${ket}</small></div>`;
    return `<div class="sr-stat4" id="sr-stat-w">${
      kt('biru', 'fa-file-signature', 'Ujian asli dihitung', r.ujianDihitung || 0, (r.tesDihitung || 0) + ' tes · semua ujian Literasi &amp; Numerasi' + (r.ujianKecuali ? ' · ' + r.ujianKecuali + ' dikecualikan' : ''))}${
      kt('ungu', 'fa-user-graduate', 'Siswa kelas 9', r.siswaKelas9 || 0, 'akun aktif')}${
      kt('hijau', 'fa-circle-check', 'Lulus semua ujian', r.siswaLulus || 0, (r.siswaLulus || 0) + ' siswa mengikuti semua ujian')}${
      kt('jingga', 'fa-award', 'Sertifikat disiapkan', jumlahSiap(), 'dari ' + aktif + ' kategori aktif' + (r.sertifikatTahan ? ' · <em class="sr-merah">' + r.sertifikatTahan + ' ditahan</em>' : '') + '<br>terbit terakhir: ' + (fmtWaktu(r.terbitTerakhir) || 'Belum pernah'))}</div>`;
  }
  // peringatan: ujian yang belum dikerjakan siapa pun + siswa yang dikecualikan di Leaderboard
  function htmlPeringatan() {
    const r = G.ringkasan || {}, kosong = (G.ujian || []).filter(u => u.kosong);
    let h = '';
    if (kosong.length) {
      h += `<div class="sr-warn" role="alert"><div class="sr-warn-ik"><i class="fa-solid fa-triangle-exclamation"></i></div><div class="sr-warn-isi">
        <b>Periksa ujian yang dihitung.</b> Sertifikat hanya memakai nilai <b>ujian asli</b>, tetapi ${kosong.length} ujian berikut patut dicek:
        <ul>${kosong.map(u => `<li><b>${esc(u.judul)}</b>: belum ada siswa yang menyelesaikannya.</li>`).join('')}</ul>
        <span class="sr-warn-ket">Ujian yang belum dikerjakan siapa pun membuat <b>tidak ada siswa yang lulus semua ujian</b>. Bila ujian itu bukan bagian dari penilaian, kecualikan dari perhitungan.</span></div>
        <button type="button" class="sr-btn bahaya sr-warn-btn" data-act="kecualikan-kosong"><i class="fa-solid fa-ban"></i> Kecualikan ujian di atas</button></div>`;
    }
    if (r.siswaDikecualikanLb) {
      h += `<div class="sr-info merah"><i class="fa-solid fa-user-shield"></i><span><b>${r.siswaDikecualikanLb} siswa</b> dikecualikan di Leaderboard (terindikasi curang). ${G.cfg.kecualiLeaderboard !== false ? 'Sertifikat mereka <b>otomatis ditahan</b> — tidak terbit ke akun siswa. Anda dapat menerbitkannya manual di tab Penerima.' : 'Pengecualian Leaderboard <b>tidak</b> memengaruhi sertifikat (dimatikan di tab Syarat &amp; Teks).'}</span></div>`;
    }
    if (r.sudahTerbit && r.belumDiterbitkan) h += `<div class="sr-info biru"><i class="fa-solid fa-cloud-arrow-up"></i><span><b>${r.belumDiterbitkan} sertifikat</b> berbeda dari yang sudah diterbitkan ke siswa (baru atau nilainya berubah). Siswa masih melihat versi lama — tekan <b>Terbitkan ke Siswa</b> untuk memperbarui.</span></div>`;
    return `<div id="sr-warn-w">${h}</div>`;
  }
  function htmlKepala() {
    const c = G.cfg;
    return `<div class="sr-ctrl ${c.aktif ? 'aktif' : ''} ${G.ubah ? 'ubah' : ''}" id="sr-bar">
      <label class="sr-sakelar"><input type="checkbox" data-f="aktif" ${c.aktif ? 'checked' : ''}><span class="sr-rel"></span><span><b>Aktif untuk siswa</b><small id="sr-status-teks">${statusTeks()}</small></span></label>
      <div class="sr-aksi"><button type="button" class="sr-btn" data-act="segarkan"><i class="fa-solid fa-rotate"></i> Segarkan</button>
      <button type="button" class="sr-btn utama" data-act="terbitkan" ${G.menyimpan ? 'disabled' : ''}>${G.menyimpan ? '<i class="fa-solid fa-circle-notch fa-spin"></i> Menyimpan...' : '<i class="fa-solid fa-paper-plane"></i> Terbitkan ke Siswa'}</button></div></div>`;
  }
  function htmlTab() {
    return `<nav class="sr-tabs" role="tablist">${TAB.map(([id, ik, nm]) => `<button type="button" role="tab" aria-selected="${G.tab === id}" class="${G.tab === id ? 'on' : ''}" data-act="tab" data-v="${id}"><i class="fa-solid ${ik}"></i>${esc(nm)}</button>`).join('')}</nav>`;
  }
  const tombolSimpan = (teks) => `<button type="button" class="sr-btn utama" data-act="simpan"><i class="fa-solid fa-floppy-disk"></i> ${teks}</button>`;

  // ---------- tab Penerima ----------
  function daftarPenerima(hanyaTerbit) {
    const out = [];
    G.cfg.kategori.forEach((k, ki) => {
      if (!k.aktif || (G.fKat !== '' && G.fKat !== String(ki))) return;
      (G.penerima[k.id] || []).forEach((p, pj) => out.push({ k, ki, p, pj }));
    });
    const q = G.fCari.trim().toLowerCase();
    return out.filter(x => (!q || (x.p.nama + ' ' + x.p.kelas).toLowerCase().indexOf(q) >= 0)
      && (hanyaTerbit ? x.p.terbit : (G.fStatus === '' || (G.fStatus === 'terbit' ? x.p.terbit : !x.p.terbit))));
  }
  function lencanaStatus(p) {
    let h;
    if (p.terbit) h = `<span class="sr-lencana ok"><i class="fa-solid fa-circle-check"></i> Terbit${p.paksa ? ' <em>manual</em>' : (p.manual ? ' <em>manual</em>' : '')}</span>`;
    else if (p.sebab === 'curang') h = `<span class="sr-lencana bahaya" title="Dikecualikan di Leaderboard${p.alasanKecuali ? ': ' + esc(p.alasanKecuali) : ''}"><i class="fa-solid fa-user-slash"></i> Ditahan · dikecualikan Leaderboard</span>`;
    else h = '<span class="sr-lencana amber"><i class="fa-solid fa-hand"></i> Ditahan manual</span>';
    if (p.terbit && p.terbitan === 'baru') h += ' <span class="sr-lencana biru" title="Belum ada di sertifikat yang sudah diterbitkan ke siswa">Belum diterbitkan</span>';
    else if (p.terbit && p.terbitan === 'beda') h += ' <span class="sr-lencana biru" title="Nilai/peringkat berbeda dari yang sudah diterbitkan. Tekan Terbitkan ke Siswa untuk memperbarui">Berubah</span>';
    return h;
  }
  function aksiStatus(x) {
    const p = x.p, kunci = esc(p.kunci || (x.k.id + ':' + p.id));
    const tbl = p.terbit
      ? `<button type="button" class="sr-btn kecil tahan" data-act="status" data-key="${kunci}" data-v="tahan" title="Jangan terbitkan sertifikat ini"><i class="fa-solid fa-ban"></i> Tahan</button>`
      : `<button type="button" class="sr-btn kecil terbit" data-act="status" data-key="${kunci}" data-v="terbit" title="Terbitkan sertifikat ini ke siswa"><i class="fa-solid fa-paper-plane"></i> Terbitkan</button>`;
    const oto = (p.manual || p.paksa || p.sebab === 'manual') ? `<button type="button" class="sr-btn kecil" data-act="status" data-key="${kunci}" data-v="" title="Kembali ke aturan otomatis"><i class="fa-solid fa-rotate-left"></i></button>` : '';
    return tbl + oto;
  }
  const kunciBaris = (x) => x.p.kunci || (x.k.id + ':' + x.p.id);
  function htmlBulk(l) {
    const n = Object.keys(G.pilih).length; if (!n) return '';
    return `<div class="sr-bulk"><b>${n} dipilih</b><span class="sr-sp"></span>
      <button type="button" class="sr-btn kecil terbit" data-act="bulk" data-v="terbit"><i class="fa-solid fa-paper-plane"></i> Terbitkan</button>
      <button type="button" class="sr-btn kecil tahan" data-act="bulk" data-v="tahan"><i class="fa-solid fa-ban"></i> Tahan</button>
      <button type="button" class="sr-btn kecil" data-act="bulk" data-v=""><i class="fa-solid fa-rotate-left"></i> Otomatis</button>
      <button type="button" class="sr-btn kecil" data-act="bulk-batal"><i class="fa-solid fa-xmark"></i></button></div>`;
  }
  function htmlBarisPenerima() {
    const l = daftarPenerima(false);
    if (!l.length) return htmlBulk(l) + '<div class="sr-kosong"><i class="fa-regular fa-folder-open"></i><br>Belum ada siswa yang memenuhi syarat.</div>';
    const tampil = l.slice(0, 300), semua = tampil.length && tampil.every(x => G.pilih[kunciBaris(x)]);
    return htmlBulk(l) + `<div class="sr-tabel-w"><table class="sr-tabel sr-tabel-m"><thead><tr><th class="sr-pilih"><label class="sr-cek-mini"><input type="checkbox" data-pilih-semua ${semua ? 'checked' : ''} aria-label="Pilih semua"><span class="sr-cek"><i class="fa-solid fa-check"></i></span></label></th><th>Nama</th><th>Kelas</th><th>Kategori</th><th>Peringkat</th><th>Nilai</th><th>Status</th><th class="sr-aksi-th">Terbit / Tahan</th></tr></thead><tbody>${tampil.map(x => {
      const p = x.p, kb = kunciBaris(x), nilai = x.k.tipe === 'peringkat_literasi' ? p.lit : (x.k.tipe === 'peringkat_numerasi' ? p.num : p.rata);
      return `<tr class="${p.terbit ? '' : 'sr-tahan'}"><td class="sr-pilih"><label class="sr-cek-mini"><input type="checkbox" data-pilih="${esc(kb)}" ${G.pilih[kb] ? 'checked' : ''} aria-label="Pilih ${esc(p.nama)}"><span class="sr-cek"><i class="fa-solid fa-check"></i></span></label></td>
        <td class="sr-nm">${esc(p.nama)}${p.catatan ? `<small class="sr-catat"><i class="fa-regular fa-note-sticky"></i> ${esc(p.catatan)}</small>` : ''}</td><td>${esc(p.kelas)}</td><td>${esc(x.k.nama)}</td><td>${p.terbit && p.peringkat ? '<span class="sr-rank">#' + p.peringkat + '</span>' : '–'}</td>
        <td><b>${nilai == null ? '–' : P.angkaId(nilai)}</b><small class="sr-lit">L ${p.lit == null ? '–' : P.angkaId(p.lit)} · N ${p.num == null ? '–' : P.angkaId(p.num)}</small></td><td>${lencanaStatus(p)}</td>
        <td class="sr-aksi-td">${aksiStatus(x)}<button type="button" class="sr-btn kecil" data-act="pv-satu" data-ki="${x.ki}" data-pj="${x.pj}" title="Pratinjau sertifikat" aria-label="Pratinjau sertifikat ${esc(p.nama)}"><i class="fa-solid fa-eye"></i></button><button type="button" class="sr-btn kecil" data-act="unduh-satu" data-ki="${x.ki}" data-pj="${x.pj}" title="${p.terbit ? 'Unduh PDF' : 'Sertifikat ditahan'}" ${p.terbit ? '' : 'disabled'}><i class="fa-solid fa-file-pdf"></i></button></td></tr>`; }).join('')}</tbody></table></div>${l.length > 300 ? `<p class="sr-sub">Menampilkan 300 dari ${l.length} penerima. Gunakan pencarian untuk mempersempit.</p>` : ''}`;
  }
  // penerbitan manual untuk siswa yang belum memenuhi syarat / di luar peringkat
  function htmlManual() {
    const aktif = G.cfg.kategori.map((k, i) => [i, k]).filter(([i, k]) => k.aktif);
    if (!aktif.length || !(G.siswa || []).length) return '';
    return `<details class="sr-lama sr-manual"><summary><i class="fa-solid fa-user-plus"></i> Terbitkan manual untuk siswa lain (mis. sakit saat ujian)</summary>
      <div class="sr-saring" style="margin-top:.6rem"><select id="sr-man-siswa" aria-label="Siswa"><option value="">— pilih siswa —</option>${G.siswa.map(x => `<option value="${esc(x.id)}">${esc(x.nama)} · ${esc(x.kelas)} · ${x.lulusSemua ? 'memenuhi syarat' : x.lulus + '/' + (x.perlu || x.total) + ' ujian'}</option>`).join('')}</select>
      <select id="sr-man-kat" aria-label="Kategori">${aktif.map(([i, k]) => `<option value="${esc(k.id)}">${esc(k.nama)}</option>`).join('')}</select><span></span>
      <button type="button" class="sr-btn terbit kecil" data-act="manual-tambah"><i class="fa-solid fa-paper-plane"></i> Terbitkan</button></div>
      <small class="sr-sub">Sertifikat tampil tanpa peringkat. Siswa tetap harus sudah mengerjakan minimal satu ujian yang dihitung.</small></details>`;
  }
  function panelPenerima() {
    const r = G.ringkasan || {}, c = G.cfg, belum = Math.max(0, (r.siswaKelas9 || 0) - (r.siswaLulus || 0));
    return `<div class="sr-panel">
      <div class="sr-info emas"><i class="fa-solid fa-circle-info"></i><span>Berhak = siswa kelas 9 yang <b>lulus ${c.syaratUjian === 'sebagian' ? 'minimal ' + (c.minUjian || 1) + ' dari ' + (r.ujianDihitung || 0) : 'semua ' + (r.ujianDihitung || 0)} ujian asli</b> Literasi &amp; Numerasi (${c.pakaiKkm ? 'nilai ≥ KKM tiap ujian' : (c.minNilai > 0 ? 'nilai terbaik ≥ ' + c.minNilai : 'cukup menyelesaikan tiap ujian')}). <b>${belum}</b> siswa belum memenuhi syarat. Gunakan <b>Terbitkan / Tahan</b> pada tiap nama untuk mengatur manual; tekan <b>Terbitkan ke Siswa</b> agar perubahan terlihat oleh siswa.${G.ubah ? ' <b>Ada perubahan yang belum disimpan.</b>' : ''}</span></div>
      <div class="sr-saring"><select id="sr-saring" aria-label="Kategori"><option value="">Semua kategori</option>${pilihan(c.kategori.map((k, i) => [String(i), k.nama]), G.fKat)}</select>
        <select id="sr-saring-st" aria-label="Status">${pilihan([['', 'Semua status'], ['terbit', 'Terbit'], ['tahan', 'Ditahan']], G.fStatus)}</select>
        <input type="search" id="sr-cari-p" class="sr-cari" placeholder="Cari nama / kelas..." value="${esc(G.fCari)}">
        <button type="button" class="sr-btn emas" data-act="unduh-daftar"><i class="fa-solid fa-file-pdf"></i> Unduh PDF (yang terbit)</button></div>
      <div id="sr-daftar-p">${htmlBarisPenerima()}</div>${htmlManual()}</div>`;
  }

  // ---------- tab Kategori & Desain ----------
  function htmlKartu(k, i) {
    const u = uraiK(k), n = (G.penerima[k.id] || []).filter(p => p.terbit).length, rank = isRank(k);
    const gOpt = (u.legacy ? `<option value="" selected>Bawaan lama: ${esc(P.namaDesain(k.desain, k.warna))}</option>` : '') + opsiGaya(u.gaya === 'unggah' ? 'unggah:' + (k.bingkai || '') : u.gaya);
    const pNow = u.legacy ? '' : (adaSeed(u) ? 'xacak' : u.palet);
    const pOpt = (u.legacy ? '<option value="" selected>Pilih palet…</option>' : '') + pilihan(P.infoPalet().map(p => [p.id, p.nama]).concat([['kustom', 'Warna Kustom'], ['xacak', 'Palet Acak (tak terbatas)']]), pNow);
    const w = k.warna || WARNA_AWAL;
    const seed = adaSeed(u) ? `<div class="sr-seed"><span>Palet acak</span><button type="button" class="sr-btn kecil" data-act="seed" data-i="${i}" data-d="-1" aria-label="Sebelumnya"><i class="fa-solid fa-chevron-left"></i></button><b>#${noSeed(u)}</b><button type="button" class="sr-btn kecil" data-act="seed" data-i="${i}" data-d="1" aria-label="Berikutnya"><i class="fa-solid fa-chevron-right"></i></button><button type="button" class="sr-btn kecil" data-act="seed" data-i="${i}" data-d="0"><i class="fa-solid fa-shuffle"></i> Acak</button></div>` : '';
    const kus = (!u.legacy && u.palet === 'kustom') ? `<div class="sr-kustom on"><label>Warna utama <input type="color" data-kat="${i}" data-kf="wu" value="${esc(w.u)}"></label><label>Warna aksen <input type="color" data-kat="${i}" data-kf="wa" value="${esc(w.a)}"></label></div>` : '';
    const param = rank ? `<div class="sr-f"><label>Jumlah peringkat</label><input type="number" min="1" max="50" data-kat="${i}" data-kf="n" value="${k.n}"></div>`
      : ((k.tipe === 'ambang_nilai' || k.tipe === 'ambang_percobaan') ? `<div class="sr-f"><label>${k.tipe === 'ambang_nilai' ? 'Nilai minimal' : 'Percobaan minimal'}</label><input type="number" min="${k.tipe === 'ambang_nilai' ? 0 : 1}" data-kat="${i}" data-kf="ambang" value="${k.ambang}"></div>` : '');
    const tipeOpt = tipeBoleh(k.tipe).map(t => [t, TIPE[t]]);
    return `<article class="sr-kc${k.aktif ? '' : ' mati'}" data-i="${i}">
      <div class="sr-kc-sw" aria-hidden="true">${swatch(k)}</div>
      <div class="sr-kc-hd"><label class="sr-sakelar"><input type="checkbox" data-kat="${i}" data-kf="aktif" ${k.aktif ? 'checked' : ''}><span class="sr-rel"></span><span><b>${esc(k.nama)}</b></span></label><span class="sr-tag${k.bawaan ? ' bawaan' : ''}">${k.bawaan ? 'Bawaan' : 'Kustom'}</span></div>
      <p class="sr-kc-ket">${esc(ringkasAturan(k))} · <b>${k.aktif ? n + ' penerima' : 'nonaktif'}</b></p>
      <div class="sr-kc-des"><div class="sr-lbl"><i class="fa-solid fa-palette"></i> Desain sertifikat</div>
        <div class="sr-kc-grid">
          <div class="sr-f"><label>Gaya bingkai</label><select data-kat="${i}" data-kf="gaya">${gOpt}</select></div>
          <div class="sr-f"><label>Palet warna</label><select data-kat="${i}" data-kf="palet">${pOpt}</select></div>
          <div class="sr-f"><label>Huruf</label><select data-kat="${i}" data-kf="huruf">${opsiHuruf(k.huruf || 'klasik')}</select></div>
          <div class="sr-f"><label>Hiasan penghargaan</label><select data-kat="${i}" data-kf="hiasan">${pilihan(P.infoHiasan().map(h => [h.id, h.nama]), k.hiasan || 'medali')}</select></div>
          <div class="sr-f"><label>Judul</label><input type="text" maxlength="50" data-kat="${i}" data-kf="judul" value="${esc(k.judul)}"></div>
          <div class="sr-f"><label>Syarat penerima</label><select data-kat="${i}" data-kf="tipe" ${k.bawaan ? 'disabled' : ''}>${pilihan(tipeOpt, k.tipe)}</select></div>
        </div>${seed}${kus}${param ? `<div class="sr-kc-grid" style="margin-top:.6rem">${param}</div>` : ''}</div>
      <div class="sr-kc-aksi"><button type="button" class="sr-btn" data-act="pv" data-i="${i}"><i class="fa-solid fa-eye"></i> Pratinjau besar</button>
        <button type="button" class="sr-btn" data-act="acak-k" data-i="${i}"><i class="fa-solid fa-dice"></i> Acak desain</button>
        <button type="button" class="sr-btn emas" data-act="galeri" data-i="${i}"><i class="fa-solid fa-wand-magic-sparkles"></i> Galeri tak terbatas</button>
        <button type="button" class="sr-btn" data-act="bk-unggah" data-i="${i}"><i class="fa-solid fa-upload"></i> Unggah bingkai</button>
        <button type="button" class="sr-btn" data-act="gandakan" data-i="${i}"><i class="fa-solid fa-clone"></i> Gandakan</button>
        <button type="button" class="sr-btn" data-act="edit" data-i="${i}"><i class="fa-solid fa-pen"></i> Atur lanjutan</button>
        ${k.bawaan ? '' : `<button type="button" class="sr-btn bahaya" data-act="hapus-k" data-i="${i}"><i class="fa-solid fa-trash"></i> Hapus</button>`}</div></article>`;
  }
  // v43z225 — ENAM DESAIN ASLI tampil sebagai sertifikat di bagian paling atas tab Kategori & Desain (hanya tampilan; tidak menyimpan apa pun)
  const ENAM_ASLI = ['aslikerajaan-navyemas', 'aslideco-zamrudemas', 'aslicincin-unguroseg', 'asligelombang-safir', 'aslidamask-anggur', 'aslisinar-hitamemas'];
  function kAsli(id) {
    const dasar = (G.cfg.kategori && G.cfg.kategori[0]) || {};
    return Object.assign({}, dasar, { desain: id, bingkai: '', hiasan: 'medali', huruf: 'klasik', judul: 'SERTIFIKAT', warna: dasar.warna || WARNA_AWAL, tipe: 'semua_lulus', n: 3 });
  }
  function htmlEnamAsli() {
    let h = '';
    ENAM_ASLI.forEach((id, g) => {
      let svg = ''; try { svg = swatch(kAsli(id)); } catch (e) { svg = ''; }
      h += `<button type="button" class="sr-asli-i" data-act="asli-pv" data-g="${g}" title="Pratinjau besar"><div class="sr-kc-sw">${svg}</div><b>${esc(P.namaDesain(id, null))}</b></button>`;
    });
    return `<div class="sr-bk sr-asli"><div class="sr-lbl"><i class="fa-solid fa-award"></i> Enam desain sertifikat</div><div class="sr-asli-grid">${h}</div></div>`;
  }
  function pratinjauAsli(g) {
    const id = ENAM_ASLI[g]; if (!id) return;
    let svg = ''; try { svg = swatch(kAsli(id)); } catch (e) { svg = ''; }
    bukaModal({ lebar: true, ikon: 'fa-eye', judul: 'Desain: ' + P.namaDesain(id, null), sub: 'Contoh dengan nama siswa contoh.',
      body: `<div class="sr-kertas sr-kc-sw">${svg}</div>`,
      foot: '<span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Tutup</button>' });
  }
  function panelDesain() {
    const c = G.cfg, tot = P.infoGaya().length * (P.infoPalet().length + 1) * P.infoHiasan().length * P.infoHuruf().length;
    return `<div class="sr-panel">${htmlEnamAsli()}<p class="sr-sub">Tiap kategori punya desain sendiri. Tersedia <b>${P.infoGaya().length} gaya</b> × <b>${P.infoPalet().length} palet</b> × <b>${P.infoHiasan().length} hiasan</b> × <b>${P.infoHuruf().length} huruf</b> (± ${tot.toLocaleString('id-ID')} kombinasi) ditambah <b>palet acak tak terbatas</b> dan warna kustom bebas. Buka <b>Galeri tak terbatas</b> untuk menjelajah desain baru tanpa henti.</p>
      <div class="sr-kc-wrap">${c.kategori.map(htmlKartu).join('')}</div>
      ${htmlPustakaBingkai()}
      <div class="sr-bk sr-prem" style="margin-top:.8rem"><div class="sr-lbl"><i class="fa-solid fa-gem"></i> Desain Premium</div>
        <p class="sr-sub" style="margin:.2rem 0 .6rem">Pasang desain sertifikat <b>Premium</b> (judul emas timbul, huruf Playfair/Montserrat/skrip, bingkai bergaya siku emas &amp; cincin konsentris, medali berlaurel, nomor &amp; peringkat) ke kategori bawaan: Nilai → Navy &amp; Emas, Literasi → Zamrud &amp; Emas, Numerasi → Ungu &amp; Rose Gold, Peserta → Marun &amp; Emas. Teks uraian ikut disesuaikan. Tiap bagian tetap bisa diubah.</p>
        <div class="sr-baris"><button type="button" class="sr-btn emas" data-act="premium"><i class="fa-solid fa-gem"></i> Terapkan set desain Premium</button></div></div>
      <div class="sr-baris" style="justify-content:space-between"><button type="button" class="sr-btn" data-act="tambah" ${c.kategori.length >= 12 ? 'disabled' : ''}><i class="fa-solid fa-plus"></i> Tambah Kategori Khusus</button>${tombolSimpan('Simpan Kategori')}</div>
      ${G.ubah ? '<div class="sr-info emas"><i class="fa-solid fa-triangle-exclamation"></i><span>Ada perubahan yang belum disimpan.</span></div>' : ''}</div>`;
  }
  function segarkanKartu(i) {
    const isi = $('sr-isi'), el = isi && isi.querySelector('.sr-kc[data-i="' + i + '"]'), k = G.cfg.kategori[i]; if (!el || !k) return;
    const t = document.createElement('div'); t.innerHTML = htmlKartu(k, i); el.replaceWith(t.firstElementChild);
  }
  function swatchTunda(i) {
    clearTimeout(tundaSw[i]);
    tundaSw[i] = setTimeout(() => { const isi = $('sr-isi'), el = isi && isi.querySelector('.sr-kc[data-i="' + i + '"] .sr-kc-sw'), k = G.cfg.kategori[i]; if (el && k) el.innerHTML = swatch(k); }, 160);
  }
  function ubahKat(e) {
    const t = e.target, i = Number(t.getAttribute('data-kat')), kf = t.getAttribute('data-kf'), k = G.cfg.kategori[i]; if (!k) return;
    const nilai = t.type === 'checkbox' ? t.checked : t.value, u = uraiK(k);
    if (e.type === 'input' && (t.tagName === 'SELECT' || t.type === 'checkbox')) return;
    if (kf === 'gaya') {
      if (!nilai) return;
      if (/^unggah:/.test(nilai)) { k.bingkai = nilai.slice(7); k.desain = 'unggah-' + (u.legacy ? 'emas' : u.palet); }
      else { k.bingkai = ''; k.desain = nilai + '-' + (u.legacy ? 'emas' : u.palet); }
    }
    else if (kf === 'palet') {
      if (!nilai) return; let v = nilai; if (v === 'xacak') v = 'x' + (1 + rand(99999));
      if (v === 'kustom' && !k.warna) k.warna = Object.assign({}, WARNA_AWAL);
      k.desain = (u.legacy ? 'klasik' : u.gaya) + '-' + v;
    }
    else if (kf === 'wu' || kf === 'wa') { k.warna = Object.assign({}, k.warna || WARNA_AWAL, { [kf === 'wu' ? 'u' : 'a']: nilai }); if (u.legacy || u.palet !== 'kustom') k.desain = (u.legacy ? 'klasik' : u.gaya) + '-kustom'; }
    else if (kf === 'tipe') { k.tipe = nilai; if (nilai === 'ambang_nilai' && !(k.ambang > 0)) k.ambang = 85; if (nilai === 'ambang_percobaan' && !(k.ambang >= 1)) k.ambang = 5; }
    else if (kf === 'n' || kf === 'ambang') k[kf] = Number(nilai);
    else if (kf === 'aktif') k.aktif = !!nilai;
    else k[kf] = nilai;
    tandaiUbah();
    if (e.type === 'input' || kf === 'judul' || kf === 'teks') { swatchTunda(i); return; }
    segarkanKartu(i);
  }
  function acakKartu(i) { const k = G.cfg.kategori[i], a = desainAcak(); k.bingkai = ''; k.desain = a.id; k.hiasan = a.hiasan; tandaiUbah(); segarkanKartu(i); }
  function geserSeed(i, d) {
    const k = G.cfg.kategori[i], u = uraiK(k); if (!adaSeed(u)) return;
    const n = d === 0 ? 1 + rand(99999) : Math.max(0, Math.min(999999, noSeed(u) + d));
    k.desain = u.gaya + '-x' + n; tandaiUbah(); segarkanKartu(i);
  }
  function gandakan(i) {
    if (G.cfg.kategori.length >= 12) { toast('Maksimal 12 kategori.', 'info'); return; }
    const k = salin(G.cfg.kategori[i]); k.id = ''; k.bawaan = false; k.nama = (k.nama + ' (salinan)').slice(0, 60);
    G.cfg.kategori.splice(i + 1, 0, k); tandaiUbah(); render(); toast('Kategori digandakan. Ubah desainnya lalu simpan.', 'success');
  }
  async function hapusLangsung(i) {
    const k = G.cfg.kategori[i]; if (!k || k.bawaan) return;
    const ya = await Dialog.konfirmasi({ judul: 'Hapus Kategori?', tipe: 'peringkat', ikon: 'fa-trash', pesan: `Kategori **${k.nama}** akan dihapus dari pengaturan (berlaku setelah Anda menyimpan).`, teksYa: 'Ya, Hapus' });
    if (!ya) return; G.cfg.kategori.splice(i, 1); tandaiUbah(); render();
  }

  // ---------- galeri desain tak terbatas ----------
  function bukaGaleri(i) {
    GAL = { i, item: [] };
    bukaModal({ lebar: true, ikon: 'fa-wand-magic-sparkles', judul: 'Galeri Desain Tak Terbatas', sub: 'Setiap kali memuat, muncul desain baru yang berbeda. Ketuk desain untuk memakainya.',
      body: '<div class="sr-galeri" id="sr-gal"></div>',
      foot: '<button type="button" class="sr-btn" data-act="gal-acak"><i class="fa-solid fa-shuffle"></i> Mulai ulang</button><span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Tutup</button><button type="button" class="sr-btn utama" data-act="gal-lagi"><i class="fa-solid fa-plus"></i> Muat lebih banyak</button>' });
    tambahGaleri(12);
  }
  function tambahGaleri(n) {
    if (!GAL) return; const k = G.cfg.kategori[GAL.i], el = $('sr-gal'); if (!k || !el) return;
    let h = '';
    for (let j = 0; j < n; j++) {
      const a = desainAcak(), huruf = P.infoHuruf()[rand(3)].id, idx = GAL.item.length;
      GAL.item.push({ id: a.id, hiasan: a.hiasan, huruf });
      const svg = P.pratinjauSvg(rakit(Object.assign({}, k, { desain: a.id, hiasan: a.hiasan, huruf }), Object.assign({ peringkat: contohPeringkat(k) }, CONTOH), tampilGuru()));
      h += `<button type="button" class="sr-gal-i" data-act="gal-pilih" data-g="${idx}"><div class="sr-th">${svg}</div><small>${esc(P.namaDesain(a.id, k.warna))}</small></button>`;
    }
    el.insertAdjacentHTML('beforeend', h);
  }
  function pilihGaleri(g) {
    const it = GAL && GAL.item[g], i = GAL && GAL.i, k = G.cfg.kategori[i]; if (!it || !k) return;
    k.bingkai = ''; k.desain = it.id; k.hiasan = it.hiasan; k.huruf = it.huruf; tutupModal(); tandaiUbah(); segarkanKartu(i); toast('Desain dipakai. Jangan lupa simpan.', 'success');
  }

  // ---------- tab Penandatanganan ----------
  function panelTtd() {
    const c = G.cfg, p = c.penandatangan;
    return `<div class="sr-panel"><div class="sr-dua2">
      <div><div class="sr-lbl sr-judul-k">Data penandatangan</div><div class="sr-form">
        <div class="sr-f"><label>Nama guru (beserta gelar)</label><input type="text" maxlength="80" data-f="penandatangan.nama" value="${esc(p.nama)}" placeholder="Contoh: Ni Made Sulastri, S.Pd."></div>
        <div class="sr-f"><label>Label NIP</label><input type="text" list="sr-lbl-nip" maxlength="20" data-f="penandatangan.labelNip" value="${esc(p.labelNip)}"><datalist id="sr-lbl-nip"><option value="NIP PPPK"><option value="NIP"><option value="NIPPPK"><option value="NUPTK"></datalist></div>
        <div class="sr-f"><label>Nomor NIP</label><input type="text" maxlength="30" data-f="penandatangan.nip" value="${esc(p.nip)}" placeholder="mis. 198805122022211009"></div>
        <div class="sr-f"><label>Jabatan</label><input type="text" maxlength="60" data-f="penandatangan.jabatan" value="${esc(p.jabatan)}" placeholder="Guru Mata Pelajaran"></div>
        <div class="sr-f"><label>Kota penerbitan</label><input type="text" maxlength="40" data-f="sekolah.kota" value="${esc(c.sekolah.kota)}"></div>
        <div class="sr-f"><label>Tanggal terbit</label><input type="date" data-f="tanggal" value="${esc(c.tanggal)}"><small>Kosong = tanggal saat sertifikat diunduh.</small></div></div></div>
      <div><div class="sr-lbl sr-judul-k">Tanda tangan guru</div><div class="sr-kotak">${c.ttd ? `<img src="${esc(c.ttd)}" alt="Tanda tangan">` : '<span class="sr-kosong-g">Belum ada tanda tangan</span>'}</div>
        <div class="sr-baris"><button type="button" class="sr-btn kecil" data-act="ttd-unggah"><i class="fa-solid fa-upload"></i> Unggah</button><button type="button" class="sr-btn kecil" data-act="ttd-gambar"><i class="fa-solid fa-pen"></i> Gambar langsung</button>${c.ttd ? '<button type="button" class="sr-btn kecil bahaya" data-act="ttd-hapus"><i class="fa-solid fa-trash"></i> Hapus</button>' : ''}</div>
        <div class="sr-lbl sr-judul-k" style="margin-top:1rem">Cap guru</div>
        <div class="sr-seg" role="radiogroup"><label><input type="radio" name="sr-cap" data-f="cap.mode" value="otomatis" ${c.cap.mode === 'otomatis' ? 'checked' : ''}> Dibuat otomatis</label><label><input type="radio" name="sr-cap" data-f="cap.mode" value="unggah" ${c.cap.mode === 'unggah' ? 'checked' : ''}> Unggah cap sendiri</label><label><input type="radio" name="sr-cap" data-f="cap.mode" value="tanpa" ${c.cap.mode === 'tanpa' ? 'checked' : ''}> Tanpa cap</label></div>
        <div class="sr-kotak">${c.cap.mode === 'unggah' ? (c.cap.img ? `<img src="${esc(c.cap.img)}" alt="Cap">` : '<span class="sr-kosong-g">Belum ada gambar cap</span>') : (c.cap.mode === 'otomatis' ? '<span class="sr-kosong-g"><i class="fa-solid fa-stamp"></i> Cap bundar bertuliskan nama sekolah &amp; nama guru dibuat otomatis (lihat Pratinjau).</span>' : '<span class="sr-kosong-g">Sertifikat tanpa cap</span>')}</div>
        ${c.cap.mode === 'unggah' ? '<div class="sr-baris"><button type="button" class="sr-btn kecil" data-act="cap-unggah"><i class="fa-solid fa-upload"></i> Unggah cap</button></div>' : ''}
        <input type="file" id="sr-berkas" accept="image/png,image/jpeg,image/webp" class="hidden" style="display:none"></div></div>
      <div class="sr-baris" style="justify-content:flex-end;margin-top:1rem">${tombolSimpan('Simpan')}</div></div>`;
  }

  // ---------- tab Syarat & Teks ----------
  const JENIS_LB = { literasi: ['fa-book-open', 'Literasi'], numerasi: ['fa-calculator', 'Numerasi'] };
  function htmlUjian() {
    const l = G.ujian || [];
    if (!l.length) return '<div class="sr-kosong"><i class="fa-regular fa-folder-open"></i><br>Belum ada ujian Literasi / Numerasi untuk kelas ini. Buat ujian bertema Literasi atau Numerasi di menu Kelola Ujian.</div>';
    const grup = {}; l.forEach(u => { (grup[u.tes] = grup[u.tes] || []).push(u); });
    return Object.keys(grup).map(t => `<div class="sr-tes"><div class="sr-tes-h"><i class="fa-solid fa-layer-group"></i> ${esc(t)}</div>${grup[t].map(u => {
      const j = JENIS_LB[u.jenis] || JENIS_LB.literasi, pers = u.berlaku ? Math.round(u.selesai / u.berlaku * 100) : 0;
      return `<label class="sr-uj ${u.dikecualikan ? 'mati' : ''} ${u.kosong ? 'kosong' : ''}"><input type="checkbox" data-uj="${esc(u.id)}" ${u.dikecualikan ? '' : 'checked'}><span class="sr-cek"><i class="fa-solid fa-check"></i></span>
        <span class="sr-uj-jenis ${u.jenis}"><i class="fa-solid ${j[0]}"></i> ${j[1]}</span>
        <span class="sr-uj-nm"><b>${esc(u.judul)}</b><small>${u.dikecualikan ? 'Dikecualikan dari perhitungan' : (u.kosong ? 'Belum ada siswa yang menyelesaikan' : u.selesai + ' dari ' + u.berlaku + ' siswa selesai')}${u.latihan ? ' · juga dijadikan latihan (yang dipakai tetap nilai ujian aslinya)' : ''}</small>
          <i class="sr-bar-mini"><i style="width:${pers}%"></i></i></span></label>`; }).join('')}</div>`).join('');
  }
  function panelSyarat() {
    const c = G.cfg, r = G.ringkasan || {};
    const kat = c.kategori.map((k, i) => `<details class="sr-lama"><summary>${esc(k.nama)}</summary><div class="sr-form" style="margin-top:.5rem"><div class="sr-f"><label>Judul</label><input type="text" maxlength="50" data-kat="${i}" data-kf="judul" value="${esc(k.judul)}"></div><div class="sr-f"><label>Uraian</label><textarea maxlength="320" data-kat="${i}" data-kf="teks">${esc(k.teks)}</textarea><small>Data otomatis: {nama}, {kelas}, {peringkat}, {rata}, {literasi}, {numerasi}, {kategori}, {program}.</small></div>
      <div class="sr-baris" style="margin-top:.6rem"><button type="button" class="sr-btn kecil" data-act="edit" data-i="${i}"><i class="fa-solid fa-pen"></i> Atur lanjutan (nama, aturan, desain)</button>${k.bawaan ? '' : `<button type="button" class="sr-btn kecil bahaya" data-act="hapus-k" data-i="${i}"><i class="fa-solid fa-trash"></i> Hapus</button>`}</div></div></details>`).join('');
    return `<div class="sr-panel"><div class="sr-dua2">
      <div class="sr-kartu-s"><div class="sr-lbl sr-judul-k"><i class="fa-solid fa-scale-balanced"></i> Syarat penerima</div>
        <div class="sr-form">
          <div class="sr-f"><label for="sr-kls">Awalan kelas yang berhak (pisahkan koma)</label><input id="sr-kls" type="text" maxlength="60" data-f="kelasAwal" value="${esc(c.kelasAwal)}" placeholder="9"><small>Contoh: <b>9</b> = semua kelas 9; <b>9A, 9B</b> = hanya kelas tersebut.</small></div>
          <div class="sr-f"><label for="sr-min">Nilai lulus minimal tiap ujian</label><input id="sr-min" type="number" min="0" max="100" step="1" data-f="minNilai" data-num="1" value="${c.minNilai}"><small>0 = cukup menyelesaikan tiap ujian. Isi mis. 60 bila nilai terbaik tiap ujian harus ≥ 60.</small></div>
          <label class="sr-cek-baris"><input type="checkbox" data-f="pakaiKkm" ${c.pakaiKkm ? 'checked' : ''}><span class="sr-cek"><i class="fa-solid fa-check"></i></span><span>Pakai nilai lulus (KKM) yang diatur pada tiap ujian (bila ada); selain itu pakai nilai di atas.</span></label>
          <label class="sr-cek-baris sr-cek-merah"><input type="checkbox" data-f="kecualiLeaderboard" ${c.kecualiLeaderboard !== false ? 'checked' : ''}><span class="sr-cek"><i class="fa-solid fa-check"></i></span><span><b>Tahan sertifikat siswa yang dikecualikan di Leaderboard</b> (terdeteksi curang)${r.siswaDikecualikanLb ? ' — saat ini <b>' + r.siswaDikecualikanLb + ' siswa</b>' : ''}. Tetap bisa diterbitkan manual per nama.</span></label>
        </div>
        <div class="sr-f" style="margin-top:.8rem"><label for="sr-syu">Syarat jumlah ujian</label><div class="sr-baris" style="gap:.5rem;flex-wrap:nowrap"><select id="sr-syu" data-f="syaratUjian" style="flex:1 1 auto">${pilihan([['semua', 'Lulus semua ujian yang dihitung'], ['sebagian', 'Lulus minimal … ujian']], c.syaratUjian || 'semua')}</select><input type="number" min="1" max="50" data-f="minUjian" data-num="1" value="${c.minUjian || 1}" style="width:84px" aria-label="Minimal ujian" ${c.syaratUjian === 'sebagian' ? '' : 'disabled'}></div></div>
        <div class="sr-f" style="margin-top:.6rem"><label for="sr-ukl">Ujian wajib untuk</label><select id="sr-ukl" data-f="ujianKelas">${pilihan([['semua', 'Semua siswa yang berhak (disarankan)'], ['kelas', 'Hanya kelas yang diaktifkan pada ujian']], c.ujianKelas || 'semua')}</select><small>Pilih "semua" bila ujian diaktifkan bertahap per kelas, agar kelas yang belum mendapat ujian tidak lolos begitu saja.</small></div>
        <div class="sr-lbl" style="margin:1.1rem 0 .5rem"><i class="fa-solid fa-list-check"></i> Ujian Literasi &amp; Numerasi yang dihitung <button type="button" class="sr-btn kecil" data-act="samakan-lb" style="margin-left:.4rem" title="Ikuti pengaturan Atur Tes di menu Leaderboard"><i class="fa-solid fa-link"></i> Samakan dengan Atur Tes Leaderboard</button></div>
        <div id="sr-ujian">${htmlUjian()}</div>
        <p class="sr-sub" style="margin-top:.6rem">Hanya siswa yang lulus <b>${c.syaratUjian === 'sebagian' ? 'minimal ' + (c.minUjian || 1) + ' ujian dari yang dicentang' : 'semua ujian yang dicentang'}</b> yang mendapat sertifikat. Nilai diambil dari <b>hasil ujian asli</b>, bukan latihan.</p></div>
      <div class="sr-kartu-s"><div class="sr-lbl sr-judul-k"><i class="fa-solid fa-pen-fancy"></i> Teks pada sertifikat</div><div class="sr-form">
        <div class="sr-f"><label>Nama sekolah</label><input type="text" maxlength="80" data-f="sekolah.nama" value="${esc(c.sekolah.nama)}"></div>
        <div class="sr-f"><label>Baris kop (kosong = otomatis)</label><input type="text" maxlength="100" data-f="kop" value="${esc(c.kop)}" placeholder="Program ${esc(c.program || 'Ujian Literasi dan Numerasi')} Kelas 9"></div>
        <div class="sr-f"><label>Nama program</label><input type="text" maxlength="80" data-f="program" value="${esc(c.program)}"></div>
        <div class="sr-f"><label>Tahun pelajaran</label><input type="text" maxlength="20" data-f="tahunAjaran" value="${esc(c.tahunAjaran)}" placeholder="2026/2027"></div>
        <div class="sr-f"><label>Awalan nomor sertifikat</label><input type="text" maxlength="24" data-f="awalanNomor" value="${esc(c.awalanNomor)}"><small>Contoh hasil: ${esc(c.awalanNomor || 'SERT-LITNUM')}/NIL/12345/${new Date().getFullYear()}</small></div>
        <label class="sr-cek-baris"><input type="checkbox" data-f="logo" ${c.logo !== false ? 'checked' : ''}><span class="sr-cek"><i class="fa-solid fa-check"></i></span><span>Tampilkan logo Tut Wuri Handayani &amp; sekolah</span></label></div>
        <div class="sr-lbl" style="margin:1.1rem 0 .4rem"><i class="fa-solid fa-heading"></i> Judul &amp; uraian per kategori</div>${kat}
        <div class="sr-baris" style="margin-top:.8rem"><button type="button" class="sr-btn emas" data-act="tambah" ${c.kategori.length >= 12 ? 'disabled' : ''}><i class="fa-solid fa-plus"></i> Tambah Kategori Khusus</button></div></div></div>
      <div class="sr-baris" style="justify-content:flex-end;margin-top:1.1rem">${tombolSimpan('Simpan')}</div></div>`;
  }

  // ---------- hitung ulang (pratinjau dari pengaturan DRAFT, tanpa menyimpan) ----------
  let tundaHit = 0, urutHit = 0;
  function segarkanRingkas() {
    const t = (id, h) => { const el = $(id); if (el) el.outerHTML = h; };
    t('sr-stat-w', htmlStat()); t('sr-warn-w', htmlPeringatan());
    const u = $('sr-ujian'); if (u) u.innerHTML = htmlUjian();
    const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima();
    const b = $('sr-bar'); if (b) b.classList.toggle('hitung', !!G.menghitung);
  }
  function hitungUlang(segera) {
    clearTimeout(tundaHit); G.menghitung = true; const b = $('sr-bar'); if (b) b.classList.add('hitung');
    tundaHit = setTimeout(async () => {
      const n = ++urutHit, draft = salin(G.cfg); draft.ttd = ''; draft.cap = { mode: 'tanpa', img: '' }; draft.bingkaiUnggah = [];   // gambar tidak memengaruhi perhitungan
      let rs = null; try { rs = await api('getSertifikatGuru', { guruId: state.user && state.user.id, config: draft }); } catch (e) { rs = null; }
      if (n !== urutHit) return; G.menghitung = false;
      if (rs && rs.ok) { G.penerima = rs.penerima || {}; G.ujian = rs.ujian || []; G.ringkasan = rs.ringkasan || {}; G.siswa = rs.siswa || []; }
      else toast('Perhitungan ulang gagal: ' + ((rs && rs.error) || 'tidak ada respons'), 'error');
      segarkanRingkas();
    }, segera ? 0 : 450);
  }
  function ubahStatusBanyak(kunciList, nilai, catatan) {
    G.cfg.status = G.cfg.status || {}; G.cfg.catatan = G.cfg.catatan || {};
    const set = new Set(kunciList);
    kunciList.forEach(k => { if (nilai) G.cfg.status[k] = nilai; else delete G.cfg.status[k]; if (nilai === 'tahan' && catatan) G.cfg.catatan[k] = catatan; else delete G.cfg.catatan[k]; });
    // tampilan langsung (sebelum server menghitung ulang peringkat)
    G.cfg.kategori.forEach(k => (G.penerima[k.id] || []).forEach(p => { if (set.has(p.kunci || (k.id + ':' + p.id)) && nilai) { p.terbit = nilai === 'terbit'; p.sebab = nilai === 'tahan' ? 'manual' : ''; p.manual = nilai === 'terbit'; p.catatan = nilai === 'tahan' ? (catatan || '') : ''; } }));
    G.pilih = {}; tandaiUbah(); segarkanRingkas(); hitungUlang();
    const n = kunciList.length, t = n > 1 ? n + ' sertifikat' : 'Sertifikat';
    toast(nilai === 'terbit' ? t + ' akan diterbitkan (manual). Tekan Terbitkan ke Siswa.' : (nilai === 'tahan' ? t + ' ditahan (tidak terbit). Tekan Terbitkan ke Siswa untuk menerapkan.' : 'Kembali ke aturan otomatis.'), 'info');
  }
  function ubahStatus(kunci, nilai) { if (nilai === 'tahan') bukaAlasanTahan([kunci]); else ubahStatusBanyak([kunci], nilai, ''); }
  const ALASAN_TAHAN = ['Terindikasi curang saat ujian', 'Belum memenuhi syarat', 'Diminta wali kelas / sekolah', 'Data perlu diverifikasi'];
  function bukaAlasanTahan(kunciList) {
    G.tahanKunci = kunciList;
    bukaModal({ judul: 'Tahan sertifikat', sub: kunciList.length + ' sertifikat tidak akan terbit ke siswa', ikon: 'fa-ban',
      body: `<div class="sr-form"><div class="sr-f"><label for="sr-alasan-p">Alasan (catatan untuk guru, tidak terlihat siswa)</label><select id="sr-alasan-p">${ALASAN_TAHAN.map(a => `<option>${esc(a)}</option>`).join('')}<option value="">Lainnya (tulis sendiri)…</option></select></div>
        <div class="sr-f"><label for="sr-alasan-t">Catatan tambahan (opsional)</label><input id="sr-alasan-t" type="text" maxlength="100" placeholder="mis. dilaporkan pengawas ruang 3"></div></div>`,
      foot: '<span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Batal</button><button type="button" class="sr-btn bahaya" data-act="konfirmasi-tahan"><i class="fa-solid fa-ban"></i> Tahan</button>' });
  }
  function konfirmasiTahan() {
    const a = $('sr-alasan-p') ? $('sr-alasan-p').value : '', t = $('sr-alasan-t') ? $('sr-alasan-t').value.trim() : '';
    const cat = [a, t].filter(Boolean).join(' — ').slice(0, 120), keys = G.tahanKunci.slice(); tutupModal(); ubahStatusBanyak(keys, 'tahan', cat);
  }
  function manualTambah() {
    const sid = $('sr-man-siswa') && $('sr-man-siswa').value, kid = $('sr-man-kat') && $('sr-man-kat').value;
    if (!sid || !kid) { toast('Pilih siswa dan kategori terlebih dulu.', 'info'); return; }
    ubahStatusBanyak([kid + ':' + sid], 'terbit', '');
  }
  function aksiBulk(v) {
    const keys = Object.keys(G.pilih); if (!keys.length) return;
    if (v === 'tahan') bukaAlasanTahan(keys); else ubahStatusBanyak(keys, v, '');
  }
  // samakan dengan "Atur Tes" di Leaderboard (disimpan di browser guru ini): ujian yang diabaikan di sana ikut dikecualikan
  function samakanLeaderboard() {
    let atur = {}; try { atur = JSON.parse(localStorage.getItem('cbt_leaderboard_atur_v1:' + ((state.user && state.user.id) || '')) || '{}') || {}; } catch (e) { atur = {}; }
    const ids = Object.keys(atur).filter(id => atur[id] && atur[id].jenis === 'abaikan' && (G.ujian || []).some(u => u.id === id));
    if (!ids.length) { toast('Tidak ada ujian yang diabaikan di Atur Tes Leaderboard (pada browser ini).', 'info'); return; }
    G.cfg.ujianKecuali = [...new Set((G.cfg.ujianKecuali || []).concat(ids))]; tandaiUbah(); hitungUlang(true);
    toast(ids.length + ' ujian dikecualikan, sama dengan Atur Tes Leaderboard.', 'success');
  }
  function kecualikanKosong() {
    const k = (G.ujian || []).filter(u => u.kosong).map(u => u.id); if (!k.length) return;
    G.cfg.ujianKecuali = [...new Set((G.cfg.ujianKecuali || []).concat(k))];
    tandaiUbah(); hitungUlang(true); toast(k.length + ' ujian dikecualikan dari perhitungan. Tekan Terbitkan ke Siswa untuk menerapkan.', 'success');
  }
  function ubahUjian(id, ikut) {
    const a = new Set(G.cfg.ujianKecuali || []); if (ikut) a.delete(id); else a.add(id);
    G.cfg.ujianKecuali = [...a]; const u = (G.ujian || []).find(x => x.id === id); if (u) u.dikecualikan = !ikut;
    tandaiUbah(); segarkanRingkas(); hitungUlang();
  }

  function render() {
    const isi = $('sr-isi'); if (!isi || !G.cfg) return;
    const skrol = window.scrollY;
    const panel = G.tab === 'desain' ? panelDesain() : (G.tab === 'ttd' ? panelTtd() : (G.tab === 'syarat' ? panelSyarat() : panelPenerima()));
    isi.innerHTML = htmlKepala() + htmlStat() + htmlPeringatan() + htmlTab() + panel;
    try { const on = isi.querySelector('.sr-tabs button.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { }
    window.scrollTo(0, skrol);
  }
  async function terbitkan() {
    if (G.menyimpan) return;
    if (!G.cfg.aktif) { G.cfg.aktif = true; G.ubah = true; }
    await simpan(true);   // selalu menyimpan + mencatat waktu terbit, walau tidak ada perubahan
  }
  async function unduhDaftar(btn) {
    const l = daftarPenerima(true); if (!l.length) { toast('Belum ada sertifikat terbit untuk diunduh.', 'info'); return; }
    const teks = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Menyiapkan...';
    try {
      const tamp = tampilGuru(); await P.unduh(l.map(x => rakit(x.k, x.p, tamp)), 'Sertifikat_' + (G.fKat !== '' && G.cfg.kategori[Number(G.fKat)] ? G.cfg.kategori[Number(G.fKat)].nama : 'Semua_Kategori'));
      toast(l.length + ' sertifikat dimasukkan ke satu berkas PDF.', 'success');
    } catch (e) { toast((e && e.message) || 'PDF gagal dibuat.', 'error'); }
    btn.disabled = false; btn.innerHTML = teks;
  }
  async function unduhSatu(ki, pj) {
    const k = G.cfg.kategori[ki], p = k && (G.penerima[k.id] || [])[pj]; if (!p) return;
    try { await P.unduh([rakit(k, p, tampilGuru())], 'Sertifikat_' + k.nama + '_' + p.nama); toast('PDF diunduh.', 'success'); } catch (e) { toast((e && e.message) || 'PDF gagal dibuat.', 'error'); }
  }

  function statusTeks() {
    const c = G.cfg; if (!c) return '';
    return (c.aktif ? 'Aktif — siswa kelas 9 yang memenuhi syarat dapat mengunduh sertifikat.' : 'Nonaktif — menu Sertifikat siswa kosong sampai Anda mengaktifkan.') + (G.ubah ? ' <span style="color:#b26a00">· ada perubahan belum disimpan</span>' : '');
  }
  function tandaiUbah() {
    G.ubah = true;
    const b = $('sr-bar'); if (b) { b.classList.add('ubah'); b.classList.toggle('aktif', !!G.cfg.aktif); }
    const t = $('sr-status-teks'); if (t) t.innerHTML = statusTeks();
    const s = $('sr-simpan'); if (s && !G.menyimpan) s.disabled = false;
  }

  async function simpan(terbitkan) {
    if (G.menyimpan) return;
    if (!G.ubah && terbitkan !== true) { toast('Belum ada perubahan untuk disimpan.', 'info'); return; }
    G.menyimpan = true; render();
    const rs = await api('simpanSertifikatGuru', { guruId: state.user && state.user.id, config: G.cfg, terbitkan: terbitkan === true });
    G.menyimpan = false;
    if (!rs || !rs.ok) { render(); toast((rs && rs.error) || 'Gagal menyimpan pengaturan sertifikat.', 'error'); return; }
    G.cfg = rs.config; G.ubah = false; G.dimuat = false;
    toast(G.cfg.aktif ? (terbitkan === true ? 'Sertifikat diterbitkan ke siswa yang berhak.' : 'Pengaturan tersimpan. Sertifikat aktif untuk siswa Kelas 9.') : 'Pengaturan tersimpan (sertifikat belum diaktifkan).', 'success');
    await muat();
  }

  // ---------------- tanda tangan / cap ----------------
  function pilihBerkas(jenis) {
    const el = $('sr-berkas'); if (!el) return;
    el.value = ''; el.onchange = async () => {
      const f = el.files && el.files[0]; if (!f) return;
      try {
        const uri = await bacaBerkas(f);
        const hasil = await olahGambar(uri, jenis === 'ttd' ? 700 : 420, jenis === 'ttd' ? 280 : 420, true);
        if (jenis === 'ttd') G.cfg.ttd = hasil; else G.cfg.cap.img = hasil;
        tandaiUbah(); render(); toast(jenis === 'ttd' ? 'Tanda tangan dipasang. Jangan lupa simpan.' : 'Cap dipasang. Jangan lupa simpan.', 'success');
      } catch (e) { toast((e && e.message) || 'Gambar gagal diproses.', 'error'); }
    };
    el.click();
  }

  // ---------------- jendela umum ----------------
  function modal() {
    let m = $('sr-mb'); if (m) return m;
    m = document.createElement('div'); m.id = 'sr-mb'; m.className = 'sr-modal-bg hidden'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    document.body.appendChild(m);
    m.addEventListener('mousedown', (e) => { if (e.target === m) tutupModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !m.classList.contains('hidden')) tutupModal(); });
    return m;
  }
  function bukaModal(o) {
    const m = modal();
    m.innerHTML = `<div class="sr-modal${o.lebar ? ' lebar' : ''}"><header><span class="sr-medali"><i class="fa-solid ${o.ikon || 'fa-award'}"></i></span><div><h3>${esc(o.judul)}</h3><small>${esc(o.sub || '')}</small></div><button type="button" class="sr-x" data-act="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header><div class="sr-body" id="sr-mbody">${o.body}</div><footer>${o.foot || ''}</footer></div>`;
    m.classList.remove('hidden'); document.body.style.overflow = 'hidden';
  }
  function tutupModal() { const m = $('sr-mb'); if (m) m.classList.add('hidden'); document.body.style.overflow = ''; E = null; PV = null; GAL = null; }

  // ---------------- pratinjau ----------------
  async function pratinjau(i, pj) {   // pj = urutan penerima yang langsung ditampilkan
    const k = G.cfg.kategori[i]; if (!k) return;
    const pn = G.penerima[k.id] || [];
    PV = { i, pil: pn.length ? 0 : -1 };
    const opsi = pn.length ? pn.map((p, j) => `<option value="${j}">${esc(p.nama)} (${esc(p.kelas)})${p.peringkat ? ' — #' + p.peringkat : ''}</option>`).join('') : '';
    bukaModal({ lebar: true, ikon: 'fa-eye', judul: 'Pratinjau: ' + k.nama, sub: pn.length ? 'Tampilan persis seperti PDF yang diunduh siswa.' : 'Belum ada penerima — memakai nama contoh.',
      body: `${pn.length ? `<div class="sr-f"><label>Penerima</label><select id="sr-pv-pil" data-act="pv-ganti"><option value="-1">Nama contoh</option>${opsi}</select></div>` : ''}<div class="sr-kertas" id="sr-pv-kertas"></div>`,
      foot: '<span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Tutup</button><button type="button" class="sr-btn utama" data-act="pv-unduh"><i class="fa-solid fa-file-pdf"></i> Unduh PDF ini</button>' });
    if (pn.length) { const sl = $('sr-pv-pil'); sl.value = String(pn[pj] ? pj : 0); }
    await gambarPv();
  }
  function dataPv() {
    const k = G.cfg.kategori[PV.i], pn = G.penerima[k.id] || [], j = Number(($('sr-pv-pil') || { value: -1 }).value);
    const s = j >= 0 && pn[j] ? pn[j] : Object.assign({ peringkat: contohPeringkat(k) }, CONTOH);
    return { d: rakit(k, s, tampilGuru()), k, s };
  }
  async function gambarPv() { if (!PV) return; const { d } = dataPv(); const el = $('sr-pv-kertas'); if (!el) return; el.innerHTML = await svgDari(d); }
  async function unduhPv() {
    const { d, k } = dataPv();
    try { await P.unduh([d], 'Sertifikat_' + k.nama + '_' + d.nama); toast('PDF diunduh.', 'success'); } catch (e) { toast((e && e.message) || 'PDF gagal dibuat.', 'error'); }
  }
  async function unduhSemua(i, btn) {
    const k = G.cfg.kategori[i], pn = (G.penerima[k.id] || []).filter(p => p.terbit); if (!pn.length) return;
    if (G.ubah) toast('Ada perubahan belum disimpan; PDF memakai pengaturan di layar ini.', 'info');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Menyiapkan...'; }
    try {
      const tamp = tampilGuru();
      const daftar = pn.map(s => rakit(k, s, tamp));
      const aneh = pn.filter(s => P.tidakPersis(s.nama)).map(s => s.nama);
      if (aneh.length) toast('Perhatian: ' + aneh.length + ' nama berhuruf khusus dicetak dengan huruf dasar (mis. ā jadi a): ' + aneh.slice(0, 3).join(', ') + (aneh.length > 3 ? ', ...' : '') + '. Periksa hasilnya.', 'info');
      await P.unduh(daftar, 'Sertifikat_' + k.nama);
      toast(daftar.length + ' sertifikat dimasukkan ke satu berkas PDF.', 'success');
    } catch (e) { toast((e && e.message) || 'PDF gagal dibuat.', 'error'); }
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-file-pdf"></i> PDF Semua'; }
  }

  // ---------------- gambar tanda tangan ----------------
  function bukaPad() {
    bukaModal({ ikon: 'fa-pen-nib', judul: 'Gambar Tanda Tangan', sub: 'Gunakan jari (HP) atau mouse. Goresan akan dipangkas otomatis.',
      body: '<canvas id="sr-pad" class="sr-pad" width="900" height="320" aria-label="Area tanda tangan"></canvas>',
      foot: '<button type="button" class="sr-btn" data-act="pad-hapus"><i class="fa-solid fa-eraser"></i> Hapus</button><span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Batal</button><button type="button" class="sr-btn utama" data-act="pad-pakai"><i class="fa-solid fa-check"></i> Pakai</button>' });
    const c = $('sr-pad'), x = c.getContext('2d'); let gambar = false, terakhir = null; c.dataset.kosong = '1';
    const pos = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height }; };
    x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#0f1b3d';
    c.addEventListener('pointerdown', (e) => { gambar = true; terakhir = pos(e); c.setPointerCapture(e.pointerId); x.beginPath(); x.arc(terakhir.x, terakhir.y, 2.2, 0, 7); x.fillStyle = '#0f1b3d'; x.fill(); c.dataset.kosong = '0'; e.preventDefault(); });
    c.addEventListener('pointermove', (e) => { if (!gambar) return; const p = pos(e), t = { x: (p.x + terakhir.x) / 2, y: (p.y + terakhir.y) / 2 }; x.beginPath(); x.moveTo(terakhir.x, terakhir.y); x.quadraticCurveTo(terakhir.x, terakhir.y, t.x, t.y); x.stroke(); terakhir = p; });
    const stop = () => { gambar = false; }; c.addEventListener('pointerup', stop); c.addEventListener('pointercancel', stop);
  }
  async function pakaiPad() {
    const c = $('sr-pad'); if (!c || c.dataset.kosong === '1') { toast('Gambar tanda tangan terlebih dahulu.', 'info'); return; }
    try { G.cfg.ttd = await olahGambar(c.toDataURL('image/png'), 700, 280, false); tutupModal(); tandaiUbah(); render(); toast('Tanda tangan dipasang. Jangan lupa simpan.', 'success'); }
    catch (e) { toast((e && e.message) || 'Gagal memproses tanda tangan.', 'error'); }
  }

  // ---------------- edit kategori ----------------
  function kategoriBaru() { return { id: '', bawaan: false, aktif: true, nama: 'Kategori Baru', tipe: 'ambang_nilai', n: 3, ambang: 85, skop: 'jenjang', siswaIds: [], desain: 'artdeco-rubi', warna: { u: '#7a540a', a: '#be9228' }, huruf: 'klasik', hiasan: 'medali', judul: 'SERTIFIKAT PENGHARGAAN', teks: 'atas pencapaiannya dalam Ujian Literasi dan Numerasi Kelas IX.' }; }
  function bodyEdit() {
    const k = E.k, rank = isRank(k);
    const tipeSel = k.bawaan ? `<div class="sr-f"><label>Aturan penerima</label><input type="text" value="${esc(TIPE[k.tipe])}" disabled></div>`
      : `<div class="sr-f"><label>Aturan penerima</label><select data-e="tipe">${tipeBoleh(k.tipe).map(t => `<option value="${t}" ${t === k.tipe ? 'selected' : ''}>${esc(TIPE[t])}</option>`).join('')}</select></div>`;
    const param = rank ? `<div class="sr-f"><label>Jumlah peringkat</label><input type="number" min="1" max="50" data-e="n" data-num="1" value="${k.n}"><small>Peringkat 1 sampai ${k.n} mendapat sertifikat ini.</small></div>
        <div class="sr-f"><label>Ruang lingkup peringkat</label><select data-e="skop"><option value="jenjang" ${k.skop !== 'kelas' ? 'selected' : ''}>Seluruh Kelas 9</option><option value="kelas" ${k.skop === 'kelas' ? 'selected' : ''}>Per kelas (9A, 9B, ...)</option></select></div>`
      : (k.tipe === 'ambang_nilai' ? `<div class="sr-f"><label>Rata-rata nilai minimal</label><input type="number" min="0" max="100" data-e="ambang" data-num="1" value="${k.ambang}"></div>`
        : (k.tipe === 'ambang_percobaan' ? `<div class="sr-f"><label>Percobaan minimal</label><input type="number" min="1" max="1000" data-e="ambang" data-num="1" value="${k.ambang}"></div>` : ''));
    const manual = k.tipe === 'manual' ? `<div><div class="sr-lbl">Pilih siswa (hanya yang lulus semua ujian yang bisa dipilih)</div><input type="search" class="sr-cari" id="sr-cari" placeholder="Cari nama siswa..." style="margin:.4rem 0"><div class="sr-daftar" id="sr-daftar">${htmlDaftarSiswa('')}</div></div>` : '';
    return `<div class="sr-dua"><div style="display:grid;gap:.8rem">
        <div class="sr-f"><label>Nama kategori</label><input type="text" maxlength="60" data-e="nama" value="${esc(k.nama)}"></div>
        ${tipeSel}<div class="sr-grid">${param}</div>
        <label class="sr-sakelar"><input type="checkbox" data-e="aktif" ${k.aktif ? 'checked' : ''}><span class="sr-rel"></span><span><b>Kategori aktif</b></span></label>
        <div class="sr-f"><label>Judul sertifikat</label><input type="text" maxlength="50" data-e="judul" value="${esc(k.judul)}"></div>
        <div class="sr-grid"><div class="sr-f"><label>Huruf</label><select data-e="huruf">${opsiHuruf(k.huruf || 'klasik')}</select></div>
        <div class="sr-f"><label>Hiasan penghargaan</label><select data-e="hiasan">${P.infoHiasan().map(h => `<option value="${h.id}" ${(k.hiasan || 'medali') === h.id ? 'selected' : ''}>${esc(h.nama)}</option>`).join('')}</select></div></div>
        <div class="sr-f"><label>Teks uraian</label><textarea maxlength="320" data-e="teks">${esc(k.teks)}</textarea>
          <div class="sr-phs">${['{peringkat}', '{rata}', '{literasi}', '{numerasi}', '{kelas}', '{kategori}', '{program}', '{tahun}'].map(h => `<button type="button" data-act="ph" data-v="${h}">${h}</button>`).join('')}</div><small>Ketuk untuk menyisipkan data otomatis ke teks.</small></div>
      </div><div style="display:grid;gap:.6rem"><div class="sr-lbl">Pratinjau</div><div class="sr-kertas" id="sr-e-kertas"></div></div></div>
      <div id="sr-e-desain">${htmlDesain()}</div>${htmlGaleriHuruf()}${manual}`;
  }
  // ---------------- pemilih desain (v43z180): gaya x warna + warna kustom + desain bawaan lama ----------------
  const WARNA_AWAL = { u: '#7a540a', a: '#be9228' };
  function uraiE() { const u = P.uraiDesain(E.k.desain); return u && !u.legacy ? u : { legacy: true, gaya: '', palet: '' }; }
  function thumbDesain(id, k) { return P.pratinjauSvg(rakit(Object.assign({}, E.k, { desain: id }), Object.assign({ peringkat: contohPeringkat(E.k) }, CONTOH), tampilGuru())); }
  function htmlTema() {
    const u = uraiE(), cur = E.tema || 'semua';
    return [{ id: 'semua', nama: 'Semua (' + P.infoGaya().length + ')' }].concat(P.infoTema().map(t => ({ id: t.id, nama: t.nama + ' (' + P.infoGaya().filter(g => g.tema === t.id).length + ')' })))
      .map(t => `<button type="button" class="sr-chipw${cur === t.id ? ' on' : ''}" data-act="tema" data-v="${t.id}">${esc(t.nama)}</button>`).join('');
  }
  function htmlGaya() {
    const u = uraiE(), palet = u.legacy ? 'emas' : u.palet;
    if (!E.tema) E.tema = (!u.legacy && u.gaya !== 'unggah' && temaDariGaya(u.gaya)) || 'semua';
    // v43z220: ratusan bingkai ditampilkan bertahap (24 per halaman) agar HP tidak berat
    const daftar = P.infoGaya().filter(g => E.tema === 'semua' || g.tema === E.tema), batas = E.batas || 24;
    const lagi = daftar.length > batas ? `<button type="button" data-act="gaya-lagi"><b>Tampilkan lebih banyak</b><small>${daftar.length - batas} bingkai lagi</small></button>` : '';
    return daftar.slice(0, batas).map(g => {
      const id = g.id + '-' + palet;
      return `<button type="button" class="${!u.legacy && u.gaya === g.id ? 'on' : ''}" data-act="gaya" data-v="${g.id}"><div class="sr-th">${thumbDesain(id)}</div><b>${esc(g.nama)}</b><small>${esc(g.ket)}</small></button>`;
    }).join('') + lagi;
  }
  function htmlGayaUnggah() {
    const u = uraiE(), lib = G.cfg.bingkaiUnggah || [], palet = u.legacy ? 'emas' : u.palet;
    const kartu = lib.map(b => `<button type="button" class="${!u.legacy && u.gaya === 'unggah' && E.k.bingkai === b.id ? 'on' : ''}" data-act="gaya" data-v="unggah:${esc(b.id)}"><div class="sr-th">${sampelBingkai(E.k, b)}</div><b>${esc(b.nama)}</b><small>Bingkai unggahan</small></button>`).join('');
    return (kartu ? `<div class="sr-pilih" style="margin-top:.5rem">${kartu}</div>` : '')
      + `<div class="sr-baris" style="margin-top:.5rem"><button type="button" class="sr-btn emas" data-act="bk-unggah-e" ${lib.length >= MAKS_BINGKAI ? 'disabled' : ''}><i class="fa-solid fa-upload"></i> Unggah bingkai sendiri (Canva, dll.)</button><small class="sr-sub" style="margin:0">${lib.length}/${MAKS_BINGKAI} bingkai tersimpan</small></div>`;
  }
  function htmlWarna() {
    const u = uraiE(), w = E.k.warna || WARNA_AWAL;
    const chip = (id, nama, u1, a1) => `<button type="button" class="sr-chipw${!u.legacy && u.palet === id ? ' on' : ''}" data-act="palet" data-v="${id}" title="${esc(nama)}"><span class="sr-swc" style="background:linear-gradient(135deg, ${u1} 0 58%, ${a1} 58% 100%)"></span>${esc(nama)}</button>`;
    return P.infoPalet().map(p => chip(p.id, p.nama, p.u, p.a)).join('')
      + chip('kustom', 'Warna Kustom', w.u, w.a)
      + `<button type="button" class="sr-chipw${!u.legacy && /^x\d+$/.test(u.palet) ? ' on' : ''}" data-act="palet" data-v="xacak" title="Palet acak tak terbatas"><span class="sr-swc" style="background:conic-gradient(#d9a83c,#12356e,#16a34a,#d6455d,#7c3aed,#d9a83c)"></span>Palet Acak ∞</button>`
      + `<span class="sr-kustom${!u.legacy && u.palet === 'kustom' ? ' on' : ''}"><label>Warna utama <input type="color" data-warna="u" value="${esc(w.u)}"></label><label>Warna aksen <input type="color" data-warna="a" value="${esc(w.a)}"></label></span>`;
  }
  function htmlLama() {
    return P.DESAIN.map(d => { const info = P.DESAIN_INFO[d] || {};
      return `<button type="button" class="${E.k.desain === d ? 'on' : ''}" data-act="desain" data-v="${d}"><div class="sr-th">${thumbDesain(d)}</div><b>${esc(info.nama || d)}</b><small>${esc(info.ket || '')}</small></button>`; }).join('');
  }
  function htmlDesain() {
    return `<div class="sr-lbl" style="margin-bottom:.4rem">Desain sertifikat <span class="sr-desain-nama" id="sr-desain-nama">${esc(P.namaDesain(E.k.desain, E.k.warna))}</span></div>
      <p class="sr-sub" style="margin:.1rem 0 .6rem">Pilih <b>gaya bingkai</b> (elegan, minimalis, mewah, alam, dan lainnya) lalu <b>warna</b>, atau <b>unggah bingkai sendiri</b>. ${P.infoGaya().length} gaya × ${P.infoPalet().length} warna + warna kustom + palet acak = desain tak terbatas. Tiap kategori boleh memakai desain berbeda.</p>
      <div class="sr-langkah"><span>1</span> Gaya bingkai</div><div class="sr-warna" id="sr-e-tema" style="margin-bottom:.5rem">${htmlTema()}</div><div class="sr-pilih" id="sr-e-gaya">${htmlGaya()}</div>
      <div class="sr-langkah"><span>+</span> Bingkai unggahan saya</div><div id="sr-e-unggah">${htmlGayaUnggah()}</div>
      <div class="sr-langkah"><span>2</span> Warna <button type="button" class="sr-btn kecil" data-act="acak" style="margin-left:auto"><i class="fa-solid fa-shuffle"></i> Acak desain</button></div><div class="sr-warna" id="sr-e-warna">${htmlWarna()}</div>
      <details class="sr-lama"><summary>Desain bawaan lama (${P.DESAIN.length})</summary><div class="sr-pilih" id="sr-e-lama">${htmlLama()}</div></details>`;
  }
  function segarkanDesain(penuh) {
    const set = (id, h) => { const el = $(id); if (el) el.innerHTML = h; };
    set('sr-e-tema', htmlTema()); set('sr-e-gaya', htmlGaya()); set('sr-e-unggah', htmlGayaUnggah());
    if (penuh) set('sr-e-warna', htmlWarna());
    set('sr-e-lama', htmlLama());
    const n = $('sr-desain-nama'); if (n) n.textContent = P.namaDesain(E.k.desain, E.k.warna);
    segarkanPvEdit();
  }
  function pilihDesain(aksi, v) {
    const u = uraiE();
    if (aksi === 'gaya') {
      if (/^unggah:/.test(v)) { E.k.bingkai = v.slice(7); E.k.desain = 'unggah-' + (u.legacy ? 'emas' : u.palet); }
      else { E.k.bingkai = ''; E.k.desain = v + '-' + (u.legacy ? 'emas' : u.palet); }
    }
    else if (aksi === 'palet') { if (v === 'xacak') v = 'x' + (1 + rand(99999)); if (v === 'kustom' && !E.k.warna) E.k.warna = Object.assign({}, WARNA_AWAL); E.k.desain = (u.legacy ? 'klasik' : u.gaya) + '-' + v; }
    else if (aksi === 'desain') { E.k.bingkai = ''; E.k.desain = v; }
    else if (aksi === 'acak') {
      const a = desainAcak(); E.k.bingkai = ''; E.k.desain = a.id; E.k.hiasan = a.hiasan;
    }
    segarkanDesain(true);
  }
  function htmlDaftarSiswa(cari) {
    const q = String(cari || '').trim().toLowerCase();
    const l = G.siswa.filter(s => !q || (s.nama + ' ' + s.kelas).toLowerCase().indexOf(q) >= 0);
    if (!l.length) return '<div class="sr-kosong">Tidak ada siswa.</div>';
    return l.map(s => { const on = E.k.siswaIds.indexOf(s.id) >= 0; return `<label class="${s.lulusSemua ? '' : 'mati'}"><input type="checkbox" data-act="pilih-siswa" data-id="${esc(s.id)}" ${on ? 'checked' : ''} ${s.lulusSemua ? '' : 'disabled'}> ${esc(s.nama)} <small>${esc(s.kelas)} · ${s.lulusSemua ? 'lulus' : s.selesai + '/' + s.total + ' ujian'}</small></label>`; }).join('');
  }
  function bukaEdit(i) {
    E = { i, k: i >= 0 ? salin(G.cfg.kategori[i]) : kategoriBaru() };
    bukaModal({ lebar: true, ikon: 'fa-award', judul: i >= 0 ? 'Atur Kategori' : 'Tambah Kategori', sub: 'Atur aturan penerima, teks, dan desain sertifikat.', body: bodyEdit(),
      foot: (i >= 0 && !E.k.bawaan ? '<button type="button" class="sr-btn bahaya" data-act="hapus-kat"><i class="fa-solid fa-trash"></i> Hapus</button>' : '') + '<span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Batal</button><button type="button" class="sr-btn utama" data-act="simpan-kat"><i class="fa-solid fa-check"></i> Terapkan</button>' });
    segarkanPvEdit();
  }
  function segarkanPvEdit() {
    clearTimeout(tundaPv);
    tundaPv = setTimeout(async () => {
      if (!E) return; const el = $('sr-e-kertas'); if (!el) return;
      const d = rakit(E.k, Object.assign({ peringkat: contohPeringkat(E.k) }, CONTOH), tampilGuru());
      el.innerHTML = await svgDari(d);
    }, 120);
  }
  function terapkanKat() {
    const k = E.k; if (!String(k.nama).trim()) { toast('Nama kategori wajib diisi.', 'error'); return; }
    if (k.tipe === 'manual' && !(k.siswaIds || []).length) { toast('Pilih minimal satu siswa untuk kategori manual.', 'error'); return; }
    if (E.i >= 0) G.cfg.kategori[E.i] = k; else G.cfg.kategori.push(k);
    tutupModal(); tandaiUbah(); render();
  }
  async function hapusKat() {
    const k = E.k, idx = E.i;
    const ya = await Dialog.konfirmasi({ judul: 'Hapus Kategori?', tipe: 'peringkat', ikon: 'fa-trash', pesan: `Kategori **${k.nama}** akan dihapus dari pengaturan (berlaku setelah Anda menyimpan).`, teksYa: 'Ya, Hapus' });
    if (!ya) return; G.cfg.kategori.splice(idx, 1); tutupModal(); tandaiUbah(); render();
  }

  // ---------------- pasang peristiwa guru ----------------
  function pasangPeristiwa() {
    const isi = $('sr-isi'); if (!isi || isi.dataset.sr) return; isi.dataset.sr = '1';
    isi.addEventListener('input', (e) => {
      if (e.target.id === 'sr-cari-p') { G.fCari = e.target.value; const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-kf')) { ubahKat(e); return; }
      const f = e.target.getAttribute && e.target.getAttribute('data-f'); if (!f || e.target.type === 'checkbox' || e.target.type === 'radio') return;
      aturJalur(G.cfg, f, e.target.getAttribute('data-num') ? Number(e.target.value) : e.target.value); tandaiUbah();
      if (f === 'syaratUjian') { const mu = isi.querySelector('[data-f=minUjian]'); if (mu) mu.disabled = e.target.value !== 'sebagian'; }
      if (f === 'minNilai' || f === 'kelasAwal' || f === 'minUjian' || f === 'syaratUjian' || f === 'ujianKelas') hitungUlang();
    });
    isi.addEventListener('change', (e) => {
      if (e.target.id === 'sr-saring') { G.fKat = e.target.value; const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); return; }
      if (e.target.id === 'sr-saring-st') { G.fStatus = e.target.value; const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); return; }
      if (e.target.hasAttribute && e.target.hasAttribute('data-pilih-semua')) { daftarPenerima(false).slice(0, 300).forEach(x => { if (e.target.checked) G.pilih[kunciBaris(x)] = 1; else delete G.pilih[kunciBaris(x)]; }); const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-pilih')) { const kb = e.target.getAttribute('data-pilih'); if (e.target.checked) G.pilih[kb] = 1; else delete G.pilih[kb]; const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-uj')) { ubahUjian(e.target.getAttribute('data-uj'), e.target.checked); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-bf')) { ubahBingkaiLib(e.target); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-kf')) { ubahKat(e); return; }
      const f = e.target.getAttribute && e.target.getAttribute('data-f'); if (!f) return;
      if (e.target.type === 'checkbox') aturJalur(G.cfg, f, e.target.checked);
      else if (e.target.type === 'radio') { if (e.target.checked) aturJalur(G.cfg, f, e.target.value); }
      else return;
      tandaiUbah(); if (f === 'cap.mode' || f === 'aktif') render();
      if (f === 'pakaiKkm' || f === 'kecualiLeaderboard') hitungUlang();
    });
    isi.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b || !isi.contains(b)) return;
      const a = b.getAttribute('data-act'), i = Number(b.getAttribute('data-i'));
      if (a === 'simpan') simpan();
      else if (a === 'tab') { G.tab = b.getAttribute('data-v'); render(); }
      else if (a === 'terbitkan') terbitkan();
      else if (a === 'seed') geserSeed(i, Number(b.getAttribute('data-d')));
      else if (a === 'acak-k') acakKartu(i);
      else if (a === 'galeri') bukaGaleri(i);
      else if (a === 'gandakan') gandakan(i);
      else if (a === 'hapus-k') hapusLangsung(i);
      else if (a === 'unduh-daftar') unduhDaftar(b);
      else if (a === 'status') ubahStatus(b.getAttribute('data-key'), b.getAttribute('data-v'));
      else if (a === 'kecualikan-kosong') kecualikanKosong();
      else if (a === 'bulk') aksiBulk(b.getAttribute('data-v'));
      else if (a === 'bulk-batal') { G.pilih = {}; const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); }
      else if (a === 'manual-tambah') manualTambah();
      else if (a === 'samakan-lb') samakanLeaderboard();
      else if (a === 'pv-satu') pratinjau(Number(b.getAttribute('data-ki')), Number(b.getAttribute('data-pj')));
      else if (a === 'unduh-satu') unduhSatu(Number(b.getAttribute('data-ki')), Number(b.getAttribute('data-pj')));
      else if (a === 'segarkan') { if (G.ubah) { const ya = await Dialog.konfirmasi({ judul: 'Muat Ulang?', tipe: 'peringkat', ikon: 'fa-rotate', pesan: 'Perubahan yang belum disimpan akan hilang.', teksYa: 'Ya, Muat Ulang' }); if (!ya) return; G.ubah = false; G.cfg = null; } muat(b); }
      else if (a === 'ttd-unggah') pilihBerkas('ttd');
      else if (a === 'cap-unggah') pilihBerkas('cap');
      else if (a === 'ttd-gambar') bukaPad();
      else if (a === 'ttd-hapus') { G.cfg.ttd = ''; tandaiUbah(); render(); }
      else if (a === 'pv') pratinjau(i);
      else if (a === 'asli-pv') pratinjauAsli(Number(b.getAttribute('data-g')));
      else if (a === 'edit') bukaEdit(i);
      else if (a === 'tambah') bukaEdit(-1);
      else if (a === 'unduh') unduhSemua(i, b);
      else if (a === 'bk-unggah') unggahBingkai(i >= 0 ? { tipe: 'kat', i } : { tipe: 'lib' });
      else if (a === 'bk-hapus') hapusBingkai(i);
      else if (a === 'premium') terapkanPremium();
    });
    const m = modal();
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b || !m.contains(b)) return;
      const a = b.getAttribute('data-act');
      if (a === 'tutup') tutupModal();
      else if (a === 'konfirmasi-tahan') konfirmasiTahan();
      else if (a === 'gal-lagi') tambahGaleri(12);
      else if (a === 'gal-acak') { const el = $('sr-gal'); if (el && GAL) { el.innerHTML = ''; GAL.item = []; tambahGaleri(12); } }
      else if (a === 'gal-pilih') pilihGaleri(Number(b.getAttribute('data-g')));
      else if (a === 'pv-unduh') unduhPv();
      else if (a === 'pad-hapus') { const c = $('sr-pad'); if (c) { c.getContext('2d').clearRect(0, 0, c.width, c.height); c.dataset.kosong = '1'; } }
      else if (a === 'pad-pakai') pakaiPad();
      else if (a === 'tema' && E) { E.tema = b.getAttribute('data-v'); E.batas = 24; segarkanDesain(false); }
      else if (a === 'gaya-lagi' && E) { E.batas = (E.batas || 24) + 24; const el = $('sr-e-gaya'); if (el) el.innerHTML = htmlGaya(); }
      else if ((a === 'huruf' || a === 'huruf-grup' || a === 'huruf-lagi') && E) aksiHuruf(a, b, m);
      else if (a === 'bk-unggah-e' && E) unggahBingkai({ tipe: 'edit' });
      else if (a === 'simpan-kat') terapkanKat();
      else if (a === 'hapus-kat') hapusKat();
      else if ((a === 'desain' || a === 'gaya' || a === 'palet' || a === 'acak') && E) pilihDesain(a, b.getAttribute('data-v'));
      else if (a === 'ph' && E) { const t = m.querySelector('[data-e="teks"]'); if (t) { const s = t.selectionStart == null ? t.value.length : t.selectionStart; t.value = (t.value.slice(0, s) + b.getAttribute('data-v') + t.value.slice(t.selectionEnd == null ? s : t.selectionEnd)).slice(0, 320); E.k.teks = t.value; segarkanPvEdit(); } }
    });
    m.addEventListener('toggle', (e) => { if (e.target.id === 'sr-e-huruf-wadah' && e.target.open) segarkanHuruf(); }, true);
    m.addEventListener('input', (e) => {
      if (e.target.id === 'sr-e-cari-huruf' && E) { E.cariHuruf = e.target.value; E.batasHuruf = 24; segarkanHuruf(); return; }
      const t = e.target;
      if (t.getAttribute && t.getAttribute('data-warna') && E) {
        E.k.warna = Object.assign({}, E.k.warna || WARNA_AWAL, { [t.getAttribute('data-warna')]: t.value });
        const u = uraiE(); if (u.legacy || u.palet !== 'kustom') E.k.desain = (u.legacy ? 'klasik' : u.gaya) + '-kustom';
        const w = E.k.warna, ck = m.querySelector('.sr-chipw[data-v="kustom"]');
        m.querySelectorAll('.sr-chipw').forEach(x => x.classList.toggle('on', x === ck));
        if (ck) { const sw = ck.querySelector('.sr-swc'); if (sw) sw.style.background = 'linear-gradient(135deg, ' + w.u + ' 0 58%, ' + w.a + ' 58% 100%)'; }
        const kk = m.querySelector('.sr-kustom'); if (kk) kk.classList.add('on');
        clearTimeout(tundaWarna); tundaWarna = setTimeout(() => { if (E) segarkanDesain(false); }, 160); return;
      }
      if (t.id === 'sr-cari' && E) { $('sr-daftar').innerHTML = htmlDaftarSiswa(t.value); return; }
      const f = t.getAttribute && t.getAttribute('data-e'); if (!f || !E || t.type === 'checkbox') return;
      E.k[f] = t.getAttribute('data-num') ? Number(t.value) : t.value;
      if (f === 'n') { const kecil = t.parentNode.querySelector('small'); if (kecil) kecil.textContent = 'Peringkat 1 sampai ' + (E.k.n || 0) + ' mendapat sertifikat ini.'; }
      segarkanPvEdit();
    });
    m.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'sr-pv-pil') { gambarPv(); return; }
      if (t.getAttribute && t.getAttribute('data-act') === 'pilih-siswa' && E) { const id = t.getAttribute('data-id'), ix = E.k.siswaIds.indexOf(id); if (t.checked && ix < 0) E.k.siswaIds.push(id); else if (!t.checked && ix >= 0) E.k.siswaIds.splice(ix, 1); return; }
      const f = t.getAttribute && t.getAttribute('data-e'); if (!f || !E) return;
      if (t.type === 'checkbox') { E.k[f] = t.checked; return; }
      E.k[f] = t.value;
      if (f === 'tipe') { if (t.value === 'ambang_nilai' && !(E.k.ambang > 0)) E.k.ambang = 85; if (t.value === 'ambang_percobaan' && !(E.k.ambang >= 1)) E.k.ambang = 5; $('sr-mbody').innerHTML = bodyEdit(); segarkanPvEdit(); }
      else if (f === 'skop' || f === 'huruf' || f === 'hiasan') segarkanPvEdit();
    });
  }
  pasangPeristiwa();

  // buka tab guru
  const _gantiTab = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) { _gantiTab.call(UI, tabId); if (tabId === 'tab-sertifikat') { pasangPeristiwa(); buka(); } };

  // ============================================================================================
  // SISWA
  // ============================================================================================
  const menuSiswaTampil = () => { try { return typeof state !== 'undefined' && state.user && state.user.role === 'siswa' && jenjangDariKelas_(state.user.kelas) === '9'; } catch (e) { return false; } };
  const ALASAN = {
    belum_aktif: ['fa-hourglass-half', 'Sertifikat belum diaktifkan', 'Gurumu belum menerbitkan sertifikat. Sertifikat akan muncul di sini setelah diterbitkan dan semua ujian Literasi & Numerasi selesai kamu kerjakan.'],
    bukan_kelas9: ['fa-lock', 'Khusus Kelas 9', 'Sertifikat Ujian Literasi & Numerasi hanya tersedia untuk siswa Kelas 9.'],
    nonaktif: ['fa-user-slash', 'Akun nonaktif', 'Hubungi gurumu untuk mengaktifkan kembali akunmu.']
  };
  async function pasangSiswa(el) {
    if (!el) return;
    el.innerHTML = '<div class="sw-card sw-kosong"><i class="fa-solid fa-circle-notch fa-spin"></i> Memuat sertifikat...</div>';
    const rs = await api('getSertifikatSiswa', { siswaId: state.user && state.user.id });
    if (!$('sw-sertifikat') || $('sw-sertifikat') !== el) return;
    if (!rs || !rs.ok) { el.innerHTML = `<div class="sw-card sw-kosong"><i class="fa-solid fa-triangle-exclamation"></i>${esc((rs && rs.error) || 'Gagal memuat sertifikat.')}</div>`; return; }
    if (!rs.tersedia) { const a = ALASAN[rs.alasan] || ALASAN.belum_aktif; el.innerHTML = `<div class="sw-card sw-kosong"><i class="fa-solid ${a[0]}"></i><b>${a[1]}</b><p style="margin:.4rem 0 0">${a[2]}</p></div>`; return; }
    S.rs = rs; S.d = {};
    let html = '';
    for (const g of rs.daftar) {
      const pr = g.progres, persen = pr.total ? Math.round(pr.lulus / pr.total * 100) : 0;
      const lbJ = { literasi: 'Literasi', numerasi: 'Numerasi' };
      html += `<div class="sr-s-kartu"><h3>Ujian Literasi &amp; Numerasi — ${esc(g.guruNama || 'Guru')}</h3><p>${g.lulusSemua ? 'Semua syarat ujian sudah kamu penuhi. Selamat!' : (pr.perlu < pr.total ? 'Selesaikan minimal ' + pr.perlu + ' dari ' + pr.total + ' ujian di bawah ini' : 'Selesaikan semua ujian di bawah ini') + (pr.minNilai > 0 ? ' dengan nilai terbaik minimal ' + pr.minNilai : '') + ' untuk membuka sertifikatmu.'}</p>
        <div class="sr-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${persen}"><i style="width:${persen}%"></i></div>
        <ul class="sr-paket">${pr.paket.map(p => `<li class="${p.lulus ? 'ok' : (p.selesai ? 'kurang' : 'belum')}"><i class="fa-solid ${p.lulus ? 'fa-circle-check' : (p.selesai ? 'fa-circle-exclamation' : 'fa-circle')}"></i>${esc(p.judul)}<span>${p.terbaik == null ? 'Belum dikerjakan' : 'Nilai ' + P.angkaId(p.terbaik)}</span></li>`).join('')}</ul></div>`;
      if (g.menunggu) html += `<div class="sr-tinjau"><i class="fa-solid fa-hourglass-start"></i><div><b>Menunggu diterbitkan guru</b>Kamu sudah memenuhi syarat. Sertifikatmu akan muncul di sini setelah gurumu menerbitkannya.</div></div>`;
      if (g.ditahan) html += `<div class="sr-tinjau"><i class="fa-solid fa-hourglass-half"></i><div><b>Sertifikat sedang ditinjau</b>Sertifikatmu belum dapat diterbitkan saat ini. Silakan hubungi gurumu untuk keterangan lebih lanjut.</div></div>`;
      if (g.lulusSemua && g.sertifikat.length) {
        html += `<div class="sr-selamat"><i class="fa-solid fa-award"></i><div><b>Kamu mendapat ${g.sertifikat.length} sertifikat!</b>Unduh dalam format PDF, siap dicetak.</div></div><div class="sr-s-grid">`;
        g.sertifikat.forEach((c, j) => {
          const d = rakit(c.kategori, { nama: rs.siswa.nama, kelas: rs.siswa.kelas, nisn: rs.siswa.nisn, peringkat: c.peringkat, rata: c.rata, lit: c.lit, num: c.num, percobaan: c.percobaan, nomor: c.nomor }, g.tampilan);
          const kunci = g.guruId + '|' + j; S.d[kunci] = d;
          html += `<div class="sr-s-sert"><div class="sr-kertas" data-sr-kunci="${esc(kunci)}"></div><div><h4>${esc(c.kategori.nama)}</h4><p>${c.peringkat ? 'Peringkat ' + c.peringkat + ' · ' : ''}${esc(c.kategori.judul)}</p></div><button type="button" class="sr-btn emas" onclick="Sertifikat.unduhSiswa('${esc(kunci)}', this)"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button></div>`;
        });
        html += '</div>';
      }
    }
    el.innerHTML = html;
    catatDilihat(rs);
    el.querySelectorAll('[data-sr-kunci]').forEach(async (k) => { const d = S.d[k.getAttribute('data-sr-kunci')]; if (d) { try { k.innerHTML = await svgDari(d); } catch (e) { /* abaikan */ } } });
  }
  const S = { rs: null, d: {} };
  async function unduhSiswa(kunci, btn) {
    const d = S.d[kunci]; if (!d) return;
    const teks = btn ? btn.innerHTML : ''; if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Menyiapkan...'; }
    try { await P.unduh([d], 'Sertifikat_' + d.kategoriNama + '_' + d.nama); toast('Sertifikat berhasil diunduh.', 'success'); }
    catch (e) { toast((e && e.message) || 'Sertifikat gagal dibuat. Periksa koneksi internet lalu coba lagi.', 'error'); }
    if (btn) { btn.disabled = false; btn.innerHTML = teks; }
  }

  // ---------------- tanda "baru" untuk siswa (sekali per sesi; hilang setelah menu Sertifikat dibuka) ----------------
  const SB = { cek: false, baru: false, kunci: '' };
  const kunciLihat = () => 'sr_dilihat_' + ((state.user && state.user.id) || '');
  const catatDilihat = (rs) => { try { const k = []; (rs.daftar || []).forEach(g => (g.sertifikat || []).forEach(c => k.push(c.nomor + ':' + (c.waktu || '')))); localStorage.setItem(kunciLihat(), k.join('|')); } catch (e) { } SB.baru = false; const b = document.querySelector('#sw-screen .sw-nav button[data-v="sertifikat"]'); if (b) b.classList.remove('sr-baru'); };
  function tandaBaru() { const b = document.querySelector('#sw-screen .sw-nav button[data-v="sertifikat"]'); if (b) b.classList.toggle('sr-baru', SB.baru); }
  async function cekBaru() {
    if (!menuSiswaTampil()) return;
    if (SB.cek) { tandaBaru(); return; } SB.cek = true;
    try {
      const rs = await api('getSertifikatSiswa', { siswaId: state.user.id }); if (!rs || !rs.ok || !rs.tersedia) return;
      const k = []; (rs.daftar || []).forEach(g => (g.sertifikat || []).forEach(c => k.push(c.nomor + ':' + (c.waktu || ''))));
      if (!k.length) return; let lihat = ''; try { lihat = localStorage.getItem(kunciLihat()) || ''; } catch (e) { }
      if (lihat !== k.join('|')) { SB.baru = true; tandaBaru(); toast('Sertifikatmu sudah terbit! Buka menu Sertifikat untuk mengunduhnya.', 'success'); }
    } catch (e) { SB.cek = false; }
  }
  return { muat, buka, render, menuSiswaTampil, pasangSiswa, unduhSiswa, cekBaru };
})();
