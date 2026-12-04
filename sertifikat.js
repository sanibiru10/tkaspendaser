/* ============================================================================
   SERTIFIKAT KELAS 9 — v43z179 (desain tanpa batas: v43z180; tampilan 4 tab + galeri tak terbatas: v43z188)
   Guru : menu baru "Sertifikat" (aktif/nonaktif, syarat, penandatangan + NIP PPPK, tanda tangan, cap, kategori & desain).
   Siswa: menu "Sertifikat" (hanya Kelas 9) — progres latihan dan unduh PDF bila sudah lulus semua latihan.
   Server (sertifikat.ts) yang menentukan kelayakan; berkas ini hanya menampilkan dan menggambar PDF (sertifikat-pdf.js).
   Dimuat SETELAH latihan-guru.js dan sertifikat-pdf.js. Gaya: sertifikat.css. Tidak mengubah modul lain.
   ============================================================================ */
'use strict';
const Sertifikat = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const P = SertifikatPdf;
  const TIPE = {
    semua_lulus: 'Semua siswa yang lulus semua latihan',
    peringkat_nilai: 'Peringkat rata-rata nilai tertinggi',
    peringkat_rajin: 'Peringkat terajin (jumlah percobaan)',
    ambang_nilai: 'Rata-rata nilai minimal',
    ambang_percobaan: 'Jumlah percobaan minimal',
    tanpa_pelanggaran: 'Tanpa pelanggaran saat latihan',
    manual: 'Dipilih manual oleh guru'
  };
  const G = { dimuat: false, memuat: false, cfg: null, penerima: {}, paket: [], ringkasan: {}, siswa: [], ubah: false, menyimpan: false, waktu: 0 };
  let E = null; // kategori yang sedang diedit di jendela
  let PV = null; // keadaan jendela pratinjau
  let tundaPv = 0, tundaWarna = 0;

  // ---------------- alat umum ----------------
  const salin = (o) => JSON.parse(JSON.stringify(o));
  function aturJalur(obj, jalur, nilai) { const k = jalur.split('.'); let o = obj; for (let i = 0; i < k.length - 1; i++) { o[k[i]] = o[k[i]] || {}; o = o[k[i]]; } o[k[k.length - 1]] = nilai; }
  function ambilJalur(obj, jalur) { return jalur.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  const ringkasAturan = (k) => {
    if (k.tipe === 'peringkat_nilai' || k.tipe === 'peringkat_rajin') return 'Peringkat 1–' + k.n + (k.skop === 'kelas' ? ' di setiap kelas' : ' di seluruh Kelas 9');
    if (k.tipe === 'ambang_nilai') return 'Rata-rata nilai ≥ ' + k.ambang;
    if (k.tipe === 'ambang_percobaan') return 'Minimal ' + k.ambang + ' kali percobaan';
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
  function bacaBerkas(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Berkas tidak dapat dibaca.')); r.readAsDataURL(file); }); }
  const hariIni = () => P.tanggalIndo('');

  // ---------------- merakit data untuk penggambar ----------------
  function isiUraian(teks, v) {
    let t = String(teks || '');
    t = t.replace(/Peringkat\s*\{peringkat\}/gi, v.peringkat > 0 ? 'Peringkat ' + v.peringkat : '');
    t = t.replace(/\{peringkat\}/gi, v.peringkat > 0 ? String(v.peringkat) : '')
      .replace(/\{rata\}/gi, P.angkaId(v.rata || 0)).replace(/\{percobaan\}/gi, String(v.percobaan || 0))
      .replace(/\{nama\}/gi, v.nama || '').replace(/\{kelas\}/gi, v.kelas || '').replace(/\{kategori\}/gi, v.kategori || '');
    return t.replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').trim();
  }
  function rakit(kat, s, tamp) {
    return {
      desain: kat.desain, warna: kat.warna, huruf: kat.huruf || 'klasik', hiasan: kat.hiasan || 'medali', judul: kat.judul, kategoriNama: kat.nama, nama: s.nama, kelas: s.kelas, nisn: s.nisn || '',
      uraian: isiUraian(kat.teks, { peringkat: s.peringkat || 0, rata: s.rata, percobaan: s.percobaan, nama: s.nama, kelas: s.kelas, kategori: kat.nama }),
      peringkat: s.peringkat || 0, sekolah: tamp.sekolah, tahunAjaran: tamp.tahunAjaran,
      tanggalTeks: tamp.tanggal ? P.tanggalIndo(tamp.tanggal) : hariIni(), nomor: s.nomor || '',
      penandatangan: tamp.penandatangan, ttd: tamp.ttd, cap: tamp.cap
    };
  }
  const CONTOH = { nama: 'Nama Siswa Contoh', kelas: '9A', nisn: '0123456789', rata: 92.5, percobaan: 12, nomor: '12345/SRT-LAT/CTH/IX/' + new Date().getFullYear() };
  const tampilGuru = () => ({ sekolah: G.cfg.sekolah, tahunAjaran: G.cfg.tahunAjaran, tanggal: G.cfg.tanggal, penandatangan: G.cfg.penandatangan, ttd: G.cfg.ttd, cap: G.cfg.cap });
  const contohPeringkat = (k) => ((k.tipe === 'peringkat_nilai' || k.tipe === 'peringkat_rajin') ? 1 : 0);
  async function svgDari(d) { await P.siapkanGambar([d.ttd, d.cap && d.cap.img]); return P.pratinjauSvg(d); }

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
    G.penerima = rs.penerima || {}; G.paket = rs.paket || []; G.ringkasan = rs.ringkasan || {}; G.siswa = rs.siswa || [];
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
  const jumlahSiap = () => G.cfg.kategori.reduce((a, k) => a + (k.aktif ? (G.penerima[k.id] || []).length : 0), 0);
  const uraiK = (k) => { const u = P.uraiDesain(k.desain); return u && !u.legacy ? u : { legacy: true, gaya: '', palet: '' }; };
  const adaSeed = (u) => !u.legacy && /^x\d+$/.test(u.palet);
  const noSeed = (u) => Number(String(u.palet).slice(1)) || 0;
  function desainAcak() {
    const g = P.infoGaya(), p = P.infoPalet();
    const pal = rand(10) < 6 ? 'x' + (1 + rand(99999)) : p[rand(p.length)].id;
    const h = P.infoHiasan();
    return { id: g[rand(g.length)].id + '-' + pal, hiasan: h[rand(h.length)].id };
  }

  function htmlStat() {
    const r = G.ringkasan, aktif = G.cfg.kategori.filter(k => k.aktif).length;
    const kt = (w, judul, nilai, ket) => `<div class="sr-st ${w}"><span>${judul}</span><b>${nilai}</b><small>${ket}</small></div>`;
    return `<div class="sr-stat4">${kt('biru', 'Paket latihan dihitung', r.jumlahPaket || 0, 'semua paket latihan Anda')}${kt('ungu', 'Siswa kelas 9', r.siswaKelas9 || 0, 'akun aktif')}${kt('hijau', 'Lulus semua latihan', r.siswaLulus || 0, (r.siswaLulus || 0) + ' siswa menyelesaikan semua paket')}${kt('jingga', 'Sertifikat disiapkan', jumlahSiap(), 'dari ' + aktif + ' kategori aktif')}</div>`;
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
  function daftarPenerima() {
    const out = [];
    G.cfg.kategori.forEach((k, ki) => {
      if (!k.aktif || (G.fKat !== '' && G.fKat !== String(ki))) return;
      (G.penerima[k.id] || []).forEach((p, pj) => out.push({ k, ki, p, pj }));
    });
    const q = G.fCari.trim().toLowerCase();
    return q ? out.filter(x => (x.p.nama + ' ' + x.p.kelas).toLowerCase().indexOf(q) >= 0) : out;
  }
  function htmlBarisPenerima() {
    const l = daftarPenerima();
    if (!l.length) return '<div class="sr-kosong">Belum ada siswa yang memenuhi syarat.</div>';
    return `<div class="sr-tabel-w"><table class="sr-tabel"><thead><tr><th>Nama</th><th>Kelas</th><th>Kategori</th><th>Peringkat</th><th>Rata-rata</th><th>Percobaan</th><th></th></tr></thead><tbody>${l.slice(0, 300).map(x => `<tr><td>${esc(x.p.nama)}</td><td>${esc(x.p.kelas)}</td><td>${esc(x.k.nama)}</td><td>${x.p.peringkat ? '#' + x.p.peringkat : '–'}</td><td>${P.angkaId(x.p.rata)}</td><td>${x.p.percobaan}</td><td><button type="button" class="sr-btn kecil" data-act="unduh-satu" data-ki="${x.ki}" data-pj="${x.pj}" title="Unduh PDF"><i class="fa-solid fa-file-pdf"></i></button></td></tr>`).join('')}</tbody></table></div>${l.length > 300 ? `<p class="sr-sub">Menampilkan 300 dari ${l.length} penerima. Gunakan pencarian untuk mempersempit.</p>` : ''}`;
  }
  function panelPenerima() {
    const r = G.ringkasan, c = G.cfg, belum = Math.max(0, (r.siswaKelas9 || 0) - (r.siswaLulus || 0));
    return `<div class="sr-panel">
      <div class="sr-info emas"><i class="fa-solid fa-circle-info"></i><span>Berhak = siswa kelas 9 yang <b>lulus semua ${r.jumlahPaket || 0} paket latihan</b> (${c.minNilai > 0 ? 'nilai terbaik ≥ ' + c.minNilai : 'cukup menyelesaikan tiap paket'}). <b>${belum}</b> siswa belum lulus semua paket. Daftar dihitung dari pengaturan <b>tersimpan</b>; tekan <b>Terbitkan ke Siswa</b> agar siswa melihat hasilnya.${G.ubah ? ' <b>Ada perubahan yang belum disimpan.</b>' : ''}</span></div>
      <div class="sr-saring"><select id="sr-saring" aria-label="Kategori"><option value="">Semua kategori</option>${pilihan(c.kategori.map((k, i) => [String(i), k.nama]), G.fKat)}</select>
        <input type="search" id="sr-cari-p" class="sr-cari" placeholder="Cari nama / kelas..." value="${esc(G.fCari)}">
        <button type="button" class="sr-btn emas" data-act="unduh-daftar"><i class="fa-solid fa-file-pdf"></i> Unduh PDF (semua)</button></div>
      <div id="sr-daftar-p">${htmlBarisPenerima()}</div></div>`;
  }

  // ---------- tab Kategori & Desain ----------
  function htmlKartu(k, i) {
    const u = uraiK(k), n = (G.penerima[k.id] || []).length, rank = k.tipe === 'peringkat_nilai' || k.tipe === 'peringkat_rajin';
    const gOpt = (u.legacy ? `<option value="" selected>Bawaan lama: ${esc(P.namaDesain(k.desain, k.warna))}</option>` : '') + pilihan(P.infoGaya().map(g => [g.id, g.nama]), u.gaya);
    const pNow = u.legacy ? '' : (adaSeed(u) ? 'xacak' : u.palet);
    const pOpt = (u.legacy ? '<option value="" selected>Pilih palet…</option>' : '') + pilihan(P.infoPalet().map(p => [p.id, p.nama]).concat([['kustom', 'Warna Kustom'], ['xacak', 'Palet Acak (tak terbatas)']]), pNow);
    const w = k.warna || WARNA_AWAL;
    const seed = adaSeed(u) ? `<div class="sr-seed"><span>Palet acak</span><button type="button" class="sr-btn kecil" data-act="seed" data-i="${i}" data-d="-1" aria-label="Sebelumnya"><i class="fa-solid fa-chevron-left"></i></button><b>#${noSeed(u)}</b><button type="button" class="sr-btn kecil" data-act="seed" data-i="${i}" data-d="1" aria-label="Berikutnya"><i class="fa-solid fa-chevron-right"></i></button><button type="button" class="sr-btn kecil" data-act="seed" data-i="${i}" data-d="0"><i class="fa-solid fa-shuffle"></i> Acak</button></div>` : '';
    const kus = (!u.legacy && u.palet === 'kustom') ? `<div class="sr-kustom on"><label>Warna utama <input type="color" data-kat="${i}" data-kf="wu" value="${esc(w.u)}"></label><label>Warna aksen <input type="color" data-kat="${i}" data-kf="wa" value="${esc(w.a)}"></label></div>` : '';
    const param = rank ? `<div class="sr-f"><label>Jumlah peringkat</label><input type="number" min="1" max="50" data-kat="${i}" data-kf="n" value="${k.n}"></div>`
      : ((k.tipe === 'ambang_nilai' || k.tipe === 'ambang_percobaan') ? `<div class="sr-f"><label>${k.tipe === 'ambang_nilai' ? 'Nilai minimal' : 'Percobaan minimal'}</label><input type="number" min="${k.tipe === 'ambang_nilai' ? 0 : 1}" data-kat="${i}" data-kf="ambang" value="${k.ambang}"></div>` : '');
    const tipeOpt = Object.keys(TIPE).map(t => [t, TIPE[t]]);
    return `<article class="sr-kc${k.aktif ? '' : ' mati'}" data-i="${i}">
      <div class="sr-kc-sw" aria-hidden="true">${swatch(k)}</div>
      <div class="sr-kc-hd"><label class="sr-sakelar"><input type="checkbox" data-kat="${i}" data-kf="aktif" ${k.aktif ? 'checked' : ''}><span class="sr-rel"></span><span><b>${esc(k.nama)}</b></span></label><span class="sr-tag${k.bawaan ? ' bawaan' : ''}">${k.bawaan ? 'Bawaan' : 'Kustom'}</span></div>
      <p class="sr-kc-ket">${esc(ringkasAturan(k))} · <b>${k.aktif ? n + ' penerima' : 'nonaktif'}</b></p>
      <div class="sr-kc-des"><div class="sr-lbl"><i class="fa-solid fa-palette"></i> Desain sertifikat</div>
        <div class="sr-kc-grid">
          <div class="sr-f"><label>Gaya bingkai</label><select data-kat="${i}" data-kf="gaya">${gOpt}</select></div>
          <div class="sr-f"><label>Palet warna</label><select data-kat="${i}" data-kf="palet">${pOpt}</select></div>
          <div class="sr-f"><label>Huruf</label><select data-kat="${i}" data-kf="huruf">${pilihan(P.infoHuruf().map(h => [h.id, h.nama]), k.huruf || 'klasik')}</select></div>
          <div class="sr-f"><label>Hiasan penghargaan</label><select data-kat="${i}" data-kf="hiasan">${pilihan(P.infoHiasan().map(h => [h.id, h.nama]), k.hiasan || 'medali')}</select></div>
          <div class="sr-f"><label>Judul</label><input type="text" maxlength="50" data-kat="${i}" data-kf="judul" value="${esc(k.judul)}"></div>
          <div class="sr-f"><label>Syarat penerima</label><select data-kat="${i}" data-kf="tipe" ${k.bawaan ? 'disabled' : ''}>${pilihan(tipeOpt, k.tipe)}</select></div>
        </div>${seed}${kus}${param ? `<div class="sr-kc-grid" style="margin-top:.6rem">${param}</div>` : ''}</div>
      <div class="sr-kc-aksi"><button type="button" class="sr-btn" data-act="pv" data-i="${i}"><i class="fa-solid fa-eye"></i> Pratinjau besar</button>
        <button type="button" class="sr-btn" data-act="acak-k" data-i="${i}"><i class="fa-solid fa-dice"></i> Acak desain</button>
        <button type="button" class="sr-btn emas" data-act="galeri" data-i="${i}"><i class="fa-solid fa-wand-magic-sparkles"></i> Galeri tak terbatas</button>
        <button type="button" class="sr-btn" data-act="gandakan" data-i="${i}"><i class="fa-solid fa-clone"></i> Gandakan</button>
        <button type="button" class="sr-btn" data-act="edit" data-i="${i}"><i class="fa-solid fa-pen"></i> Atur lanjutan</button>
        ${k.bawaan ? '' : `<button type="button" class="sr-btn bahaya" data-act="hapus-k" data-i="${i}"><i class="fa-solid fa-trash"></i> Hapus</button>`}</div></article>`;
  }
  function panelDesain() {
    const c = G.cfg, tot = P.infoGaya().length * (P.infoPalet().length + 1) * P.infoHiasan().length * P.infoHuruf().length;
    return `<div class="sr-panel"><p class="sr-sub">Tiap kategori punya desain sendiri. Tersedia <b>${P.infoGaya().length} gaya</b> × <b>${P.infoPalet().length} palet</b> × <b>${P.infoHiasan().length} hiasan</b> × <b>${P.infoHuruf().length} huruf</b> (± ${tot.toLocaleString('id-ID')} kombinasi) ditambah <b>palet acak tak terbatas</b> dan warna kustom bebas. Buka <b>Galeri tak terbatas</b> untuk menjelajah desain baru tanpa henti.</p>
      <div class="sr-kc-wrap">${c.kategori.map(htmlKartu).join('')}</div>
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
    if (kf === 'gaya') { if (!nilai) return; k.desain = nilai + '-' + (u.legacy ? 'emas' : u.palet); }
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
  function acakKartu(i) { const k = G.cfg.kategori[i], a = desainAcak(); k.desain = a.id; k.hiasan = a.hiasan; tandaiUbah(); segarkanKartu(i); }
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
    k.desain = it.id; k.hiasan = it.hiasan; k.huruf = it.huruf; tutupModal(); tandaiUbah(); segarkanKartu(i); toast('Desain dipakai. Jangan lupa simpan.', 'success');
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
  function panelSyarat() {
    const c = G.cfg;
    return `<div class="sr-panel"><div class="sr-dua2">
      <div><div class="sr-lbl sr-judul-k">Syarat penerima</div>
        <div class="sr-f"><label for="sr-min">Nilai lulus minimal tiap paket</label><input id="sr-min" type="number" min="0" max="100" step="1" data-f="minNilai" data-num="1" value="${c.minNilai}"><small>0 = cukup menyelesaikan (mencoba) tiap paket. Isi mis. 60 bila nilai terbaik tiap paket harus ≥ 60.</small></div>
        <div class="sr-lbl" style="margin:1rem 0 .4rem">Paket latihan yang dihitung</div>
        <div class="sr-chips">${G.paket.length ? G.paket.map(x => `<span class="sr-chip"><i class="fa-solid fa-graduation-cap"></i>${esc(x.judul)}</span>`).join('') : '<span class="sr-sub" style="margin:0">Belum ada paket latihan. Jadikan ujian sebagai latihan lewat menu Kelola Ujian atau Latihan Siswa.</span>'}</div>
        <p class="sr-sub" style="margin-top:.7rem">Hanya siswa yang lulus <b>semua paket yang dicentang</b> yang mendapat sertifikat.</p></div>
      <div><div class="sr-lbl sr-judul-k">Teks pada sertifikat</div><div class="sr-form">
        <div class="sr-f"><label>Nama sekolah</label><input type="text" maxlength="80" data-f="sekolah.nama" value="${esc(c.sekolah.nama)}"></div>
        <div class="sr-f"><label>Tahun pelajaran</label><input type="text" maxlength="20" data-f="tahunAjaran" value="${esc(c.tahunAjaran)}" placeholder="2026/2027"></div></div>
        <div class="sr-lbl" style="margin:1rem 0 .4rem">Judul &amp; uraian per kategori</div>
        ${c.kategori.map((k, i) => `<details class="sr-lama"><summary>${esc(k.nama)}</summary><div class="sr-form" style="margin-top:.5rem"><div class="sr-f"><label>Judul</label><input type="text" maxlength="50" data-kat="${i}" data-kf="judul" value="${esc(k.judul)}"></div><div class="sr-f"><label>Uraian</label><textarea maxlength="320" data-kat="${i}" data-kf="teks">${esc(k.teks)}</textarea><small>Gunakan {nama}, {kelas}, {peringkat}, {rata}, {percobaan}, {kategori} untuk data otomatis.</small></div></div></details>`).join('')}</div></div>
      <div class="sr-baris" style="justify-content:flex-end;margin-top:1rem">${tombolSimpan('Simpan')}</div></div>`;
  }

  function render() {
    const isi = $('sr-isi'); if (!isi || !G.cfg) return;
    const skrol = window.scrollY;
    const panel = G.tab === 'desain' ? panelDesain() : (G.tab === 'ttd' ? panelTtd() : (G.tab === 'syarat' ? panelSyarat() : panelPenerima()));
    isi.innerHTML = htmlKepala() + htmlStat() + htmlTab() + panel;
    window.scrollTo(0, skrol);
  }
  async function terbitkan() {
    if (G.menyimpan) return;
    if (!G.cfg.aktif) { G.cfg.aktif = true; G.ubah = true; }
    if (!G.ubah) { toast('Semua pengaturan sudah tersimpan dan terbit untuk siswa.', 'success'); return; }
    await simpan();
  }
  async function unduhDaftar(btn) {
    const l = daftarPenerima(); if (!l.length) { toast('Belum ada penerima untuk diunduh.', 'info'); return; }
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

  async function simpan() {
    if (G.menyimpan) return;
    if (!G.ubah) { toast('Belum ada perubahan untuk disimpan.', 'info'); return; }
    G.menyimpan = true; render();
    const rs = await api('simpanSertifikatGuru', { guruId: state.user && state.user.id, config: G.cfg });
    G.menyimpan = false;
    if (!rs || !rs.ok) { render(); toast((rs && rs.error) || 'Gagal menyimpan pengaturan sertifikat.', 'error'); return; }
    G.cfg = rs.config; G.ubah = false; G.dimuat = false;
    toast(G.cfg.aktif ? 'Pengaturan tersimpan. Sertifikat kini aktif untuk siswa Kelas 9.' : 'Pengaturan tersimpan (sertifikat belum diaktifkan).', 'success');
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
  async function pratinjau(i) {
    const k = G.cfg.kategori[i]; if (!k) return;
    const pn = G.penerima[k.id] || [];
    PV = { i, pil: pn.length ? 0 : -1 };
    const opsi = pn.length ? pn.map((p, j) => `<option value="${j}">${esc(p.nama)} (${esc(p.kelas)})${p.peringkat ? ' — #' + p.peringkat : ''}</option>`).join('') : '';
    bukaModal({ lebar: true, ikon: 'fa-eye', judul: 'Pratinjau: ' + k.nama, sub: pn.length ? 'Tampilan persis seperti PDF yang diunduh siswa.' : 'Belum ada penerima — memakai nama contoh.',
      body: `${pn.length ? `<div class="sr-f"><label>Penerima</label><select id="sr-pv-pil" data-act="pv-ganti"><option value="-1">Nama contoh</option>${opsi}</select></div>` : ''}<div class="sr-kertas" id="sr-pv-kertas"></div>`,
      foot: '<span class="sr-sp"></span><button type="button" class="sr-btn" data-act="tutup">Tutup</button><button type="button" class="sr-btn utama" data-act="pv-unduh"><i class="fa-solid fa-file-pdf"></i> Unduh PDF ini</button>' });
    if (pn.length) { const sl = $('sr-pv-pil'); sl.value = '0'; }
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
    const k = G.cfg.kategori[i], pn = G.penerima[k.id] || []; if (!pn.length) return;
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
  function kategoriBaru() { return { id: '', bawaan: false, aktif: true, nama: 'Kategori Baru', tipe: 'ambang_nilai', n: 3, ambang: 85, skop: 'jenjang', siswaIds: [], desain: 'artdeco-rubi', warna: { u: '#7a540a', a: '#be9228' }, huruf: 'klasik', hiasan: 'medali', judul: 'SERTIFIKAT PENGHARGAAN', teks: 'atas pencapaiannya dalam kegiatan latihan soal Kelas IX.' }; }
  function bodyEdit() {
    const k = E.k, rank = k.tipe === 'peringkat_nilai' || k.tipe === 'peringkat_rajin';
    const tipeSel = k.bawaan ? `<div class="sr-f"><label>Aturan penerima</label><input type="text" value="${esc(TIPE[k.tipe])}" disabled></div>`
      : `<div class="sr-f"><label>Aturan penerima</label><select data-e="tipe">${Object.keys(TIPE).map(t => `<option value="${t}" ${t === k.tipe ? 'selected' : ''}>${esc(TIPE[t])}</option>`).join('')}</select></div>`;
    const param = rank ? `<div class="sr-f"><label>Jumlah peringkat</label><input type="number" min="1" max="50" data-e="n" data-num="1" value="${k.n}"><small>Peringkat 1 sampai ${k.n} mendapat sertifikat ini.</small></div>
        <div class="sr-f"><label>Ruang lingkup peringkat</label><select data-e="skop"><option value="jenjang" ${k.skop !== 'kelas' ? 'selected' : ''}>Seluruh Kelas 9</option><option value="kelas" ${k.skop === 'kelas' ? 'selected' : ''}>Per kelas (9A, 9B, ...)</option></select></div>`
      : (k.tipe === 'ambang_nilai' ? `<div class="sr-f"><label>Rata-rata nilai minimal</label><input type="number" min="0" max="100" data-e="ambang" data-num="1" value="${k.ambang}"></div>`
        : (k.tipe === 'ambang_percobaan' ? `<div class="sr-f"><label>Percobaan minimal</label><input type="number" min="1" max="1000" data-e="ambang" data-num="1" value="${k.ambang}"></div>` : ''));
    const manual = k.tipe === 'manual' ? `<div><div class="sr-lbl">Pilih siswa (hanya yang lulus semua latihan yang bisa dipilih)</div><input type="search" class="sr-cari" id="sr-cari" placeholder="Cari nama siswa..." style="margin:.4rem 0"><div class="sr-daftar" id="sr-daftar">${htmlDaftarSiswa('')}</div></div>` : '';
    return `<div class="sr-dua"><div style="display:grid;gap:.8rem">
        <div class="sr-f"><label>Nama kategori</label><input type="text" maxlength="60" data-e="nama" value="${esc(k.nama)}"></div>
        ${tipeSel}<div class="sr-grid">${param}</div>
        <label class="sr-sakelar"><input type="checkbox" data-e="aktif" ${k.aktif ? 'checked' : ''}><span class="sr-rel"></span><span><b>Kategori aktif</b></span></label>
        <div class="sr-f"><label>Judul sertifikat</label><input type="text" maxlength="50" data-e="judul" value="${esc(k.judul)}"></div>
        <div class="sr-grid"><div class="sr-f"><label>Huruf</label><select data-e="huruf">${P.infoHuruf().map(h => `<option value="${h.id}" ${(k.huruf || 'klasik') === h.id ? 'selected' : ''}>${esc(h.nama)}</option>`).join('')}</select></div>
        <div class="sr-f"><label>Hiasan penghargaan</label><select data-e="hiasan">${P.infoHiasan().map(h => `<option value="${h.id}" ${(k.hiasan || 'medali') === h.id ? 'selected' : ''}>${esc(h.nama)}</option>`).join('')}</select></div></div>
        <div class="sr-f"><label>Teks uraian</label><textarea maxlength="320" data-e="teks">${esc(k.teks)}</textarea>
          <div class="sr-phs">${['{peringkat}', '{rata}', '{percobaan}', '{kelas}', '{kategori}'].map(h => `<button type="button" data-act="ph" data-v="${h}">${h}</button>`).join('')}</div><small>Ketuk untuk menyisipkan data otomatis ke teks.</small></div>
      </div><div style="display:grid;gap:.6rem"><div class="sr-lbl">Pratinjau</div><div class="sr-kertas" id="sr-e-kertas"></div></div></div>
      <div id="sr-e-desain">${htmlDesain()}</div>${manual}`;
  }
  // ---------------- pemilih desain (v43z180): gaya x warna + warna kustom + desain bawaan lama ----------------
  const WARNA_AWAL = { u: '#7a540a', a: '#be9228' };
  function uraiE() { const u = P.uraiDesain(E.k.desain); return u && !u.legacy ? u : { legacy: true, gaya: '', palet: '' }; }
  function thumbDesain(id, k) { return P.pratinjauSvg(rakit(Object.assign({}, E.k, { desain: id }), Object.assign({ peringkat: contohPeringkat(E.k) }, CONTOH), tampilGuru())); }
  function htmlGaya() {
    const u = uraiE(), palet = u.legacy ? 'emas' : u.palet;
    return P.infoGaya().map(g => {
      const id = g.id + '-' + palet;
      return `<button type="button" class="${!u.legacy && u.gaya === g.id ? 'on' : ''}" data-act="gaya" data-v="${g.id}"><div class="sr-th">${thumbDesain(id)}</div><b>${esc(g.nama)}</b><small>${esc(g.ket)}</small></button>`;
    }).join('');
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
      <p class="sr-sub" style="margin:.1rem 0 .6rem">Pilih <b>gaya</b>, lalu <b>warna</b>. ${P.infoGaya().length} gaya × ${P.infoPalet().length} warna + warna kustom buatan sendiri = ratusan desain, semuanya mewah dan elegan. Tiap kategori boleh memakai desain berbeda.</p>
      <div class="sr-langkah"><span>1</span> Gaya</div><div class="sr-pilih" id="sr-e-gaya">${htmlGaya()}</div>
      <div class="sr-langkah"><span>2</span> Warna <button type="button" class="sr-btn kecil" data-act="acak" style="margin-left:auto"><i class="fa-solid fa-shuffle"></i> Acak desain</button></div><div class="sr-warna" id="sr-e-warna">${htmlWarna()}</div>
      <details class="sr-lama"><summary>Desain bawaan lama (${P.DESAIN.length})</summary><div class="sr-pilih" id="sr-e-lama">${htmlLama()}</div></details>`;
  }
  function segarkanDesain(penuh) {
    const set = (id, h) => { const el = $(id); if (el) el.innerHTML = h; };
    set('sr-e-gaya', htmlGaya());
    if (penuh) set('sr-e-warna', htmlWarna());
    set('sr-e-lama', htmlLama());
    const n = $('sr-desain-nama'); if (n) n.textContent = P.namaDesain(E.k.desain, E.k.warna);
    segarkanPvEdit();
  }
  function pilihDesain(aksi, v) {
    const u = uraiE();
    if (aksi === 'gaya') E.k.desain = v + '-' + (u.legacy ? 'emas' : u.palet);
    else if (aksi === 'palet') { if (v === 'xacak') v = 'x' + (1 + rand(99999)); if (v === 'kustom' && !E.k.warna) E.k.warna = Object.assign({}, WARNA_AWAL); E.k.desain = (u.legacy ? 'klasik' : u.gaya) + '-' + v; }
    else if (aksi === 'desain') E.k.desain = v;
    else if (aksi === 'acak') {
      const a = desainAcak(); E.k.desain = a.id; E.k.hiasan = a.hiasan;
    }
    segarkanDesain(true);
  }
  function htmlDaftarSiswa(cari) {
    const q = String(cari || '').trim().toLowerCase();
    const l = G.siswa.filter(s => !q || (s.nama + ' ' + s.kelas).toLowerCase().indexOf(q) >= 0);
    if (!l.length) return '<div class="sr-kosong">Tidak ada siswa.</div>';
    return l.map(s => { const on = E.k.siswaIds.indexOf(s.id) >= 0; return `<label class="${s.lulusSemua ? '' : 'mati'}"><input type="checkbox" data-act="pilih-siswa" data-id="${esc(s.id)}" ${on ? 'checked' : ''} ${s.lulusSemua ? '' : 'disabled'}> ${esc(s.nama)} <small>${esc(s.kelas)} · ${s.lulusSemua ? 'lulus' : s.selesai + '/' + s.total + ' latihan'}</small></label>`; }).join('');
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
    });
    isi.addEventListener('change', (e) => {
      if (e.target.id === 'sr-saring') { G.fKat = e.target.value; const d = $('sr-daftar-p'); if (d) d.innerHTML = htmlBarisPenerima(); return; }
      if (e.target.getAttribute && e.target.getAttribute('data-kf')) { ubahKat(e); return; }
      const f = e.target.getAttribute && e.target.getAttribute('data-f'); if (!f) return;
      if (e.target.type === 'checkbox') aturJalur(G.cfg, f, e.target.checked);
      else if (e.target.type === 'radio') { if (e.target.checked) aturJalur(G.cfg, f, e.target.value); }
      else return;
      tandaiUbah(); if (f === 'cap.mode' || f === 'aktif') render();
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
      else if (a === 'unduh-satu') unduhSatu(Number(b.getAttribute('data-ki')), Number(b.getAttribute('data-pj')));
      else if (a === 'segarkan') { if (G.ubah) { const ya = await Dialog.konfirmasi({ judul: 'Muat Ulang?', tipe: 'peringkat', ikon: 'fa-rotate', pesan: 'Perubahan yang belum disimpan akan hilang.', teksYa: 'Ya, Muat Ulang' }); if (!ya) return; G.ubah = false; G.cfg = null; } muat(b); }
      else if (a === 'ttd-unggah') pilihBerkas('ttd');
      else if (a === 'cap-unggah') pilihBerkas('cap');
      else if (a === 'ttd-gambar') bukaPad();
      else if (a === 'ttd-hapus') { G.cfg.ttd = ''; tandaiUbah(); render(); }
      else if (a === 'pv') pratinjau(i);
      else if (a === 'edit') bukaEdit(i);
      else if (a === 'tambah') bukaEdit(-1);
      else if (a === 'unduh') unduhSemua(i, b);
    });
    const m = modal();
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b || !m.contains(b)) return;
      const a = b.getAttribute('data-act');
      if (a === 'tutup') tutupModal();
      else if (a === 'gal-lagi') tambahGaleri(12);
      else if (a === 'gal-acak') { const el = $('sr-gal'); if (el && GAL) { el.innerHTML = ''; GAL.item = []; tambahGaleri(12); } }
      else if (a === 'gal-pilih') pilihGaleri(Number(b.getAttribute('data-g')));
      else if (a === 'pv-unduh') unduhPv();
      else if (a === 'pad-hapus') { const c = $('sr-pad'); if (c) { c.getContext('2d').clearRect(0, 0, c.width, c.height); c.dataset.kosong = '1'; } }
      else if (a === 'pad-pakai') pakaiPad();
      else if (a === 'simpan-kat') terapkanKat();
      else if (a === 'hapus-kat') hapusKat();
      else if ((a === 'desain' || a === 'gaya' || a === 'palet' || a === 'acak') && E) pilihDesain(a, b.getAttribute('data-v'));
      else if (a === 'ph' && E) { const t = m.querySelector('[data-e="teks"]'); if (t) { const s = t.selectionStart == null ? t.value.length : t.selectionStart; t.value = (t.value.slice(0, s) + b.getAttribute('data-v') + t.value.slice(t.selectionEnd == null ? s : t.selectionEnd)).slice(0, 320); E.k.teks = t.value; segarkanPvEdit(); } }
    });
    m.addEventListener('input', (e) => {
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
    belum_aktif: ['fa-hourglass-half', 'Sertifikat belum diaktifkan', 'Gurumu belum mengaktifkan sertifikat. Terus kerjakan menu Latihan; sertifikat akan muncul di sini setelah diaktifkan dan syaratnya terpenuhi.'],
    bukan_kelas9: ['fa-lock', 'Khusus Kelas 9', 'Sertifikat latihan hanya tersedia untuk siswa Kelas 9.'],
    nonaktif: ['fa-user-slash', 'Akun nonaktif', 'Hubungi gurumu untuk mengaktifkan kembali akunmu.']
  };
  async function pasangSiswa(el) {
    if (!el) return;
    el.innerHTML = '<div class="sw-card sw-kosong"><i class="fa-solid fa-circle-notch fa-spin"></i> Memuat sertifikat...</div>';
    const rs = await api('getSertifikatSiswa', {});
    if (!$('sw-sertifikat') || $('sw-sertifikat') !== el) return;
    if (!rs || !rs.ok) { el.innerHTML = `<div class="sw-card sw-kosong"><i class="fa-solid fa-triangle-exclamation"></i>${esc((rs && rs.error) || 'Gagal memuat sertifikat.')}</div>`; return; }
    if (!rs.tersedia) { const a = ALASAN[rs.alasan] || ALASAN.belum_aktif; el.innerHTML = `<div class="sw-card sw-kosong"><i class="fa-solid ${a[0]}"></i><b>${a[1]}</b><p style="margin:.4rem 0 0">${a[2]}</p></div>`; return; }
    S.rs = rs; S.d = {};
    let html = '';
    for (const g of rs.daftar) {
      const pr = g.progres, persen = pr.total ? Math.round(pr.lulus / pr.total * 100) : 0;
      html += `<div class="sr-s-kartu"><h3>Latihan dari ${esc(g.guruNama || 'Guru')}</h3><p>${g.lulusSemua ? 'Semua latihan sudah kamu selesaikan. Selamat!' : 'Selesaikan semua paket latihan di bawah ini' + (pr.minNilai > 0 ? ' dengan nilai terbaik minimal ' + pr.minNilai : '') + ' untuk membuka sertifikatmu.'}</p>
        <div class="sr-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${persen}"><i style="width:${persen}%"></i></div>
        <ul class="sr-paket">${pr.paket.map(p => `<li class="${p.lulus ? 'ok' : (p.selesai ? 'kurang' : 'belum')}"><i class="fa-solid ${p.lulus ? 'fa-circle-check' : (p.selesai ? 'fa-circle-exclamation' : 'fa-circle')}"></i>${esc(p.judul)}<span>${p.terbaik == null ? 'Belum dicoba' : 'Terbaik ' + P.angkaId(p.terbaik)}</span></li>`).join('')}</ul>
        ${g.lulusSemua ? '' : '<div class="sr-baris"><button type="button" class="sr-btn utama" onclick="PortalSiswa.buka(\'latihan\')"><i class="fa-solid fa-graduation-cap"></i> Ke menu Latihan</button></div>'}</div>`;
      if (g.lulusSemua && g.sertifikat.length) {
        html += `<div class="sr-selamat"><i class="fa-solid fa-award"></i><div><b>Kamu mendapat ${g.sertifikat.length} sertifikat!</b>Unduh dalam format PDF, siap dicetak.</div></div><div class="sr-s-grid">`;
        g.sertifikat.forEach((c, j) => {
          const d = rakit(c.kategori, { nama: rs.siswa.nama, kelas: rs.siswa.kelas, nisn: rs.siswa.nisn, peringkat: c.peringkat, rata: c.rata, percobaan: c.percobaan, nomor: c.nomor }, g.tampilan);
          const kunci = g.guruId + '|' + j; S.d[kunci] = d;
          html += `<div class="sr-s-sert"><div class="sr-kertas" data-sr-kunci="${esc(kunci)}"></div><div><h4>${esc(c.kategori.nama)}</h4><p>${c.peringkat ? 'Peringkat ' + c.peringkat + ' · ' : ''}${esc(c.kategori.judul)}</p></div><button type="button" class="sr-btn emas" onclick="Sertifikat.unduhSiswa('${esc(kunci)}', this)"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button></div>`;
        });
        html += '</div>';
      }
    }
    el.innerHTML = html;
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

  return { muat, buka, render, menuSiswaTampil, pasangSiswa, unduhSiswa };
})();
