/* ============================================================================
   MENU "SISWA DIBLOKIR" (v43z289) -- semua akun siswa yang sedang diblokir, dikelompokkan per jenis blokir:
     Tidak Ikut Ujian  | Belum Mengerjakan (terikat satu ujian) | Terlalu Cepat (otomatis) | Manual & Lainnya
   Tombol: Buka Semua Blokir, Buka Blokir per jenis, dan Buka per siswa. Semua mengikuti Filter Kelas menu ini.
   Hanya memakai aksi server yang sudah ada: getDaftarSiswa dan blokirSiswa (aktif:false). Server TIDAK berubah.
   Membuka blokir persis seperti tombol "Buka Blokir" di Data Siswa (blokir terikat ujian tetap mewajibkan ujiannya).
   Dimuat SETELAH app.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.SiswaDiblokir) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const PARALEL = 4;

  // penanda tak terlihat di akhir teks alasan (blokir buatan jendela "Belum Mengerjakan" pada server lama) -- sama dengan rekap-belum.js
  const SIM = ['\u200B', '\u200C', '\u200D', '\u2060'];
  const RE_TANDA = /\u2063([\u200B\u200C\u200D\u2060]+)\u2062$/;
  const TANDA_LAMA = '\u2063\u2062\u2063';
  const dekode = (a) => {
    const m = RE_TANDA.exec(String(a == null ? '' : a)); if (!m || m[1].length % 4) return null;
    const by = [];
    for (let i = 0; i < m[1].length; i += 4) { let v = 0; for (let j = 0; j < 4; j++) v = (v << 2) | SIM.indexOf(m[1][i + j]); by.push(v); }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(by)); } catch (e) { return null; }
  };
  const bersih = (a) => { a = String(a == null ? '' : a); const m = RE_TANDA.exec(a); if (m) return a.slice(0, m.index); return a.slice(-TANDA_LAMA.length) === TANDA_LAMA ? a.slice(0, -TANDA_LAMA.length) : a; };

  const JENIS = {
    'tidak-ikut': { nama: 'Tidak Ikut Ujian', ikon: 'fa-user-xmark', warna: 'ungu', ket: 'Diblokir massal karena belum pernah mengikuti ujian apa pun.' },
    'ujian':      { nama: 'Belum Mengerjakan', ikon: 'fa-user-clock', warna: 'biru', ket: 'Diblokir dari jendela Belum Mengerjakan; terikat pada satu ujian tertentu.' },
    'cepat':      { nama: 'Terlalu Cepat', ikon: 'fa-bolt', warna: 'jingga', ket: 'Diblokir otomatis karena ujian dikumpulkan di bawah batas waktu minimal.' },
    'manual':     { nama: 'Manual & Lainnya', ikon: 'fa-hand', warna: 'hijau', ket: 'Diblokir satuan oleh guru (Data Siswa) atau karena sebab lain.' },
    'pelanggaran': { nama: 'Pelanggaran Ujian', ikon: 'fa-shield-halved', warna: 'emas', ket: 'Sesi ujian terkunci karena pelanggaran melebihi batas (anti-curang).' },
    'nonaktif':   { nama: 'Akun Nonaktif', ikon: 'fa-user-slash', warna: 'merah', ket: 'Akun dinonaktifkan sementara, tidak bisa login sampai diaktifkan kembali.' }
  };
  const URUT = ['tidak-ikut', 'ujian', 'cepat', 'manual', 'pelanggaran', 'nonaktif'];
  const AKUN = ['tidak-ikut', 'ujian', 'cepat', 'manual'];   // jenis yang dicakup tombol "Buka Semua" (blokir akun)
  const TTL = 120000;      // data pelanggaran per ujian dipakai ulang selama 2 menit (Segarkan = ambil baru)
  const BATAS = 200;       // baris tabel yang digambar sekaligus

  const S = { baris: [], akun: [], pel: [], cacheUjian: {}, janji: null, pelMemuat: false, batas: BATAS, catatan: '', dimuat: false, memuat: false, galat: '', kelas: '', jenis: '', cari: '', sibuk: false, kerangka: false };

  function jenisDari(s) {
    const a = bersih(s.blokirAlasan).trim();
    if (s.blokirJenis === 'cepat' || a.indexOf('Terdeteksi mengerjakan soal tidak serius') === 0) return 'cepat';   // penanda dari server (v43z295); awalan teks = cadangan untuk data lama / server lama
    if ((s.blokirUjian ? String(s.blokirUjian) : dekode(s.blokirAlasan))) return 'ujian';
    if (s.blokirMassal) return 'tidak-ikut';
    return 'manual';
  }
  const kelasDari = (s) => (String(s.kelas == null ? '' : s.kelas).trim() || '-');
  const urutKelas = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const ago = (v) => { try { return v ? formatSudahBerapaLama(v) : ''; } catch (e) { return ''; } };
  const label = (r) => `${r.s.nama || '(tanpa nama)'} (${r.kelas})` + (r.jenis === 'pelanggaran' && r.ujianJudul ? ' — ' + r.ujianJudul : '');

  // ------------------------------------------------------------ data
  const gabung = () => { S.baris = S.akun.concat(S.pel).sort((a, b) => urutKelas(a.kelas, b.kelas) || String(a.s.nama || '').localeCompare(String(b.s.nama || ''), 'id')); };

  // satu pemuatan pada satu waktu; pemanggil lain ikut menunggu hasil yang sama
  function muat(tombol, paksa) {
    if (S.janji) return S.janji;
    S.janji = muatIsi(tombol, paksa).then(() => { S.janji = null; }, () => { S.janji = null; });
    return S.janji;
  }
  async function muatIsi(tombol, paksa) {
    S.galat = '';
    if (tombol && tombol.classList) tombol.classList.add('db-putar');
    S.memuat = true; gambarSemua();
    try {
      const r = await api('getDaftarSiswa', {});
      if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal memuat daftar siswa.');
      const akun = [];
      (r.data || []).forEach(s => {
        const kelas = kelasDari(s);
        if (s.blokir) akun.push({ s, jenis: jenisDari(s), kelas, kunci: 'b|' + s.id, alasan: bersih(s.blokirAlasan).trim(), sejak: s.blokirSejak, ujianJudul: s.blokirUjianJudul || '' });
        if (s.nonaktif) akun.push({ s, jenis: 'nonaktif', kelas, kunci: 'n|' + s.id, alasan: String(s.nonaktifAlasan || '').trim(), sejak: s.nonaktifSejak, ujianJudul: '' });
      });
      S.akun = akun; gabung(); S.dimuat = true;
    } catch (e) { S.galat = (e && e.message) || 'Gagal memuat data.'; }
    S.memuat = false; gambarSemua();          // kartu blokir akun & nonaktif langsung tampil
    if (!S.galat) await muatPelanggaran(!!paksa);
    if (tombol && tombol.classList) tombol.classList.remove('db-putar');
  }

  // sesi ujian yang terkunci karena pelanggaran: dibaca per ujian (Pemantauan Ujian), dengan cache per ujian
  async function muatPelanggaran(paksa) {
    S.pelMemuat = true; S.catatan = ''; gambarKartu();
    try {
      const ru = await api('getDaftarUjian', { guruId: (state && state.user) ? state.user.id : '' });
      if (!ru || !ru.ok || !Array.isArray(ru.data)) throw new Error('daftar ujian');
      const rows = [], perlu = []; let gagal = 0, i = 0; const kini = Date.now();
      ru.data.forEach(u => {
        const c = S.cacheUjian[u.id];
        if (!paksa && c && kini - c.waktu < TTL) rows.push.apply(rows, c.rows); else perlu.push(u);
      });
      const pekerja = async () => {
        while (i < perlu.length) {
          const u = perlu[i++];
          try {
            const rp = await api('getPemantauanUjian', { ujianId: u.id });
            if (!rp || !rp.ok) { gagal++; continue; }
            const durMs = (Number(u.durasi_menit) || 0) * 60000;
            const ru2 = (rp.data || []).filter(x => x.status === 'diblokir').map(x => ({
              s: { id: x.siswaId, nama: x.nama, username: '', nisn: '' }, jenis: 'pelanggaran', kelas: String(x.kelas || '').trim() || '-', kunci: 'p|' + x.sesiId, sesiId: x.sesiId, ujianId: u.id,
              alasan: 'Pelanggaran ' + (Number(x.pelanggaran) || 0) + '× — sesi ujian terkunci', sejak: x.selesai || '', ujianJudul: u.judul || '',
              waktuHabis: !!(durMs && x.mulai && (new Date(x.mulai).getTime() + durMs + (Number(x.tambahanDetik) || 0) * 1000) < Date.now())
            }));
            S.cacheUjian[u.id] = { waktu: Date.now(), rows: ru2 }; rows.push.apply(rows, ru2);
          } catch (e) { gagal++; }
        }
      };
      await Promise.all(Array.from({ length: Math.min(PARALEL, perlu.length) }, pekerja));
      S.pel = rows;
      if (gagal) S.catatan = `Data pelanggaran dari ${gagal} ujian gagal dimuat; jumlah di kartu Pelanggaran Ujian mungkin belum lengkap. Klik Segarkan untuk mencoba lagi.`;
    } catch (e) { S.catatan = 'Data pelanggaran ujian belum bisa dimuat; kartu Pelanggaran Ujian mungkin kosong. Klik Segarkan untuk mencoba lagi.'; }
    finally { S.pelMemuat = false; gabung(); gambarSemua(); }
  }

  const terkelas = () => S.baris.filter(r => !S.kelas || r.kelas === S.kelas);
  function terlihat() {
    const q = S.cari.trim().toLowerCase();
    return terkelas().filter(r => (!S.jenis || r.jenis === S.jenis) &&
      (!q || String(r.s.nama || '').toLowerCase().includes(q) || String(r.s.username || '').toLowerCase().includes(q) || String(r.s.nisn || '').toLowerCase().includes(q)));
  }

  // ------------------------------------------------------------ tampilan
  function kerangka() {
    const isi = $('db-isi'); if (!isi) return;
    isi.innerHTML = `
      <div class="panel db-panel">
        <div class="db-bar">
          <button type="button" class="secondary btn-segarkan" id="db-segarkan" data-db="segarkan" title="Ambil data terbaru"><i class="fa-solid fa-rotate"></i> Segarkan</button>
          <div class="db-kelas"><span>Filter Kelas</span><span class="fs-pilih"><i class="fs-ik fs-ik-emas fa-solid fa-school" aria-hidden="true"></i><select id="db-kelas" aria-label="Filter Kelas"><option value="">Semua Kelas</option></select></span></div>
          <span class="db-cari"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="db-cari" placeholder="Cari nama / username / NISN" autocomplete="off"></span>
          <button type="button" class="db-semua" id="db-semua" data-db="buka-semua" title="Buka blokir 4 jenis blokir akun sekaligus (mengikuti Filter Kelas). Pelanggaran Ujian dan Akun Nonaktif lewat kartunya sendiri."><i class="fa-solid fa-lock-open"></i><span>Buka Semua</span><b id="db-semua-n"></b></button>
        </div>
        <p class="db-petunjuk"><i class="fa-solid fa-circle-info"></i> <b>Buka Semua</b> mencakup empat jenis blokir akun (Tidak Ikut Ujian, Belum Mengerjakan, Terlalu Cepat, Manual). <b>Pelanggaran Ujian</b> dan <b>Akun Nonaktif</b> dibuka lewat tombol di kartunya masing-masing.</p>
        <div class="db-kartu" id="db-kartu"></div>
        <div class="db-catatan" id="db-catatan" hidden></div>
        <div id="db-daftar"></div>
      </div>`;
    S.kerangka = true;
    $('db-kelas').addEventListener('change', (e) => { S.kelas = e.target.value; S.batas = BATAS; gambarKartu(); gambarDaftar(); });
    $('db-cari').addEventListener('input', (e) => { S.cari = e.target.value; S.batas = BATAS; gambarDaftar(); });
    isi.addEventListener('click', (e) => {
      const b = e.target.closest('[data-db]'); if (!b || !isi.contains(b)) return;
      const a = b.getAttribute('data-db'), v = b.getAttribute('data-v') || '';
      if (a === 'segarkan') muat(b, true);
      else if (a === 'saring') { S.jenis = (S.jenis === v ? '' : v); S.batas = BATAS; gambarKartu(); gambarDaftar(); }
      else if (a === 'lagi') { S.batas += BATAS; gambarDaftar(); }
      else if (a === 'buka-jenis') SiswaDiblokir.bukaKelompok(v);
      else if (a === 'buka-semua') SiswaDiblokir.bukaKelompok('');
      else if (a === 'buka-satu') SiswaDiblokir.bukaSatu(v);
    });
  }

  function gambarKartu() {
    const el = $('db-kartu'); if (!el) return;
    const tk = terkelas(), tkAkun = tk.filter(r => AKUN.indexOf(r.jenis) > -1);
    el.innerHTML = URUT.map(j => {
      const d = JENIS[j], n = tk.filter(r => r.jenis === j).length, aktif = S.jenis === j, tunggu = j === 'pelanggaran' && S.pelMemuat;
      return `<div class="db-k db-w-${d.warna}${aktif ? ' aktif' : ''}">
        <button type="button" class="db-k-atas" data-db="saring" data-v="${j}" title="Klik untuk menampilkan hanya jenis ini (klik lagi untuk semua)" aria-pressed="${aktif}">
          <span class="db-ikon"><i class="fa-solid ${d.ikon}"></i></span>
          <span class="db-k-teks"><b>${esc(d.nama)}</b><small>${esc(d.ket)}</small></span>
          <span class="db-n">${tunggu ? '<i class="fa-solid fa-spinner fa-spin"></i>' : n}</span>
        </button>
        <button type="button" class="db-buka" data-db="buka-jenis" data-v="${j}"${n && !tunggu ? '' : ' disabled'} title="Buka blokir semua akun jenis ini${S.kelas ? ' di kelas ' + esc(S.kelas) : ''}"><i class="fa-solid fa-lock-open"></i> ${j === 'nonaktif' ? 'Aktifkan' : j === 'pelanggaran' ? 'Buka Kunci' : 'Buka Blokir'} ${esc(d.nama)}</button>
      </div>`;
    }).join('');
    const sn = $('db-semua-n'), sb = $('db-semua');
    const ct = $('db-catatan'); if (ct) { ct.textContent = S.catatan; ct.hidden = !S.catatan; }
    if (sn) sn.textContent = tkAkun.length ? String(tkAkun.length) : '';
    if (sb) sb.disabled = !tkAkun.length;
  }

  function gambarDaftar() {
    const el = $('db-daftar'); if (!el) return;
    if (S.memuat && !S.dimuat) { el.innerHTML = '<div class="db-kosong"><i class="fa-solid fa-spinner fa-spin"></i> Memuat siswa diblokir…</div>'; return; }
    if (S.galat) { el.innerHTML = `<div class="db-kosong db-galat"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(S.galat)}</div>`; return; }
    const t = terlihat();
    if (!S.baris.length) { el.innerHTML = '<div class="db-kosong"><i class="fa-solid fa-circle-check"></i> Tidak ada akun siswa yang sedang diblokir.</div>'; return; }
    if (!t.length) { el.innerHTML = '<div class="db-kosong">Tidak ada akun yang cocok dengan filter.</div>'; return; }
    const tampil = t.slice(0, S.batas);
    el.innerHTML = `<div class="db-judul-daftar"><b>${t.length}</b> data${tampil.length < t.length ? ' (menampilkan ' + tampil.length + ' pertama)' : ''}${S.jenis ? ' &middot; ' + esc(JENIS[S.jenis].nama) : ''}${S.kelas ? ' &middot; kelas ' + esc(S.kelas) : ''}</div>
      <div class="db-scroll"><table class="db-tabel"><thead><tr><th>Nama</th><th>Kelas</th><th>Jenis</th><th>Alasan</th><th>Sejak</th><th></th></tr></thead><tbody>${
        tampil.map(r => {
          const d = JENIS[r.jenis], alasan = r.alasan;
          return `<tr><td class="db-nama">${esc(r.s.nama || '(tanpa nama)')}<small>${esc(r.s.username || '')}</small></td>
            <td class="db-c">${esc(r.kelas)}</td>
            <td><span class="db-badge db-w-${d.warna}"><i class="fa-solid ${d.ikon}"></i> ${esc(d.nama)}</span>${r.ujianJudul ? `<small class="db-ujian">${esc(r.ujianJudul)}</small>` : ''}</td>
            <td class="db-alasan">${alasan ? esc(alasan) : '<i>-</i>'}${r.waktuHabis ? '<small class="db-habis"><i class="fa-solid fa-hourglass-end"></i> Waktu ujian siswa ini sudah habis</small>' : ''}</td>
            <td class="db-sejak">${esc(ago(r.sejak))}</td>
            <td class="db-aksi"><button type="button" class="db-buka db-kecil" data-db="buka-satu" data-v="${esc(r.kunci)}" title="${r.jenis === 'nonaktif' ? 'Aktifkan kembali akun ini' : r.jenis === 'pelanggaran' ? 'Buka kunci sesi ujian ini' : 'Buka blokir akun ini'}"><i class="fa-solid fa-lock-open"></i> Buka</button></td></tr>`;
        }).join('')}</tbody></table></div>` + (tampil.length < t.length ? `<div class="db-lagi"><button type="button" class="db-buka db-kecil" data-db="lagi"><i class="fa-solid fa-angles-down"></i> Tampilkan ${Math.min(BATAS, t.length - tampil.length)} lagi (sisa ${t.length - tampil.length})</button></div>` : '');
  }

  function gambarKelasPilihan() {
    const sel = $('db-kelas'); if (!sel) return;
    const daftar = Array.from(new Set(S.baris.map(r => r.kelas))).sort(urutKelas);
    if (S.kelas && daftar.indexOf(S.kelas) < 0) S.kelas = '';
    sel.innerHTML = '<option value="">Semua Kelas</option>' + daftar.map(k => `<option value="${esc(k)}"${k === S.kelas ? ' selected' : ''}>${esc(k)}</option>`).join('');
  }
  function gambarSemua() {
    if (!S.kerangka) kerangka();
    gambarKelasPilihan(); gambarKartu(); gambarDaftar();
  }

  // ------------------------------------------------------------ proses massal
  function tampilProses(judul) {
    const el = document.createElement('div');
    el.className = 'rb-backdrop rb-proses';
    el.innerHTML = `<div class="rb-kartu rb-kartu-kecil" role="status" aria-live="polite">
      <span class="rb-medali"><i class="fa-solid fa-gear fa-spin"></i></span>
      <h3>${esc(judul)}</h3><p class="rb-sub" id="db-p-teks">Mohon tunggu…</p>
      <div class="rb-bar"><i id="db-p-bar" style="width:0%"></i></div></div>`;
    document.body.appendChild(el);
    return {
      set(n, total) { const t = el.querySelector('#db-p-teks'), b = el.querySelector('#db-p-bar'); if (t) t.textContent = n + ' dari ' + total + ' akun'; if (b) b.style.width = Math.round(n / Math.max(total, 1) * 100) + '%'; },
      tutup() { el.remove(); }
    };
  }
  async function antre(daftar, kerja, judul) {
    const p = tampilProses(judul); let i = 0, selesai = 0; const gagal = [];
    p.set(0, daftar.length);
    const pekerja = async () => {
      while (i < daftar.length) {
        const r = daftar[i++];
        try { const res = await kerja(r); if (!res || !res.ok) gagal.push({ r, err: (res && res.error) || 'Gagal' }); }
        catch (e) { gagal.push({ r, err: (e && e.message) || String(e) }); }
        selesai++; p.set(selesai, daftar.length);
      }
    };
    try { await Promise.all(Array.from({ length: Math.min(PARALEL, daftar.length) }, pekerja)); }
    finally { p.tutup(); }
    return { berhasil: daftar.length - gagal.length, gagal };
  }
  const bukaApi = (r) => r.jenis === 'nonaktif' ? api('nonaktifkanSiswa', { siswaIds: JSON.stringify([r.s.id]), aktif: false, alasan: '' })
    : r.jenis === 'pelanggaran' ? api('pemantauanHapusPelanggaran', { sesiId: r.sesiId })
    : api('blokirSiswa', { siswaId: r.s.id, aktif: false });

  const SiswaDiblokir = {
    muat,
    async buka() { if (!S.kerangka) gambarSemua(); await muat(); },

    // jenis '' = semua jenis. Selalu mengikuti Filter Kelas menu ini.
    async bukaKelompok(jenis) {
      if (S.sibuk) return; jenis = jenis || '';
      S.sibuk = true;
      try {
        await muat(null, jenis === 'pelanggaran');   // data terbaru dulu, supaya yang dibuka benar-benar yang masih diblokir
        if (S.galat) { toast('Gagal memuat data: ' + S.galat, 'error'); return; }
        const target = terkelas().filter(r => jenis ? r.jenis === jenis : AKUN.indexOf(r.jenis) > -1);
        const lbl = S.kelas ? 'kelas ' + S.kelas : 'semua kelas';
        const nama = jenis ? JENIS[jenis].nama : 'blokir akun';
        if (!target.length) { await Dialog.info({ judul: 'Tidak Ada Blokir untuk Dibuka', tipe: 'info', pesan: `Di **${lbl}** tidak ada data pada **${nama}**.` }); return; }
        const rincian = [['Jenis', jenis ? JENIS[jenis].nama : 'Semua blokir akun (4 jenis)'], ['Cakupan', lbl], ['Akan dibuka', target.length + ' data']];
        if (!jenis) AKUN.forEach(j => { const n = target.filter(r => r.jenis === j).length; if (n) rincian.push([JENIS[j].nama, n + ' data']); });
        const adaUjian = target.some(r => r.jenis === 'ujian'), adaPel = target.some(r => r.jenis === 'pelanggaran'), adaNon = target.some(r => r.jenis === 'nonaktif');
        if (!(await Dialog.konfirmasi({
          judul: jenis === 'nonaktif' ? 'Aktifkan Semua Akun Nonaktif?' : jenis === 'pelanggaran' ? 'Buka Kunci Semua Sesi Pelanggaran?' : jenis ? `Buka Blokir ${JENIS[jenis].nama}?` : 'Buka Semua Blokir Akun?', tipe: 'success', ikon: 'fa-lock-open',
          pesan: `**${target.length} data** di ${lbl} akan dibuka dan siswanya bisa mengikuti ujian lagi.` + (adaUjian ? '\n\nAkun yang diblokir karena belum mengerjakan suatu ujian tetap wajib mengerjakan ujian itu lebih dulu (sama seperti tombol Buka Blokir di Data Siswa).' : '') + (adaPel ? '\n\nSesi ujian yang terkunci karena pelanggaran dibuka: pelanggarannya direset ke 0 dan siswa melanjutkan dari soal terakhir.' + (target.some(r => r.waktuHabis) ? ` **${target.filter(r => r.waktuHabis).length} siswa** waktu ujiannya sudah habis: begitu masuk, sesinya langsung diselesaikan dengan jawaban yang tersimpan (tanpa waktu tambahan).` : '') : '') + (adaNon ? '\n\nAkun nonaktif diaktifkan kembali sehingga bisa login lagi.' : ''),
          rincian,
          daftar: target.map(r => label(r) + (r.alasan && r.jenis !== 'pelanggaran' ? ' — ' + r.alasan.slice(0, 70) : '')),
          teksYa: `Buka ${target.length} ${jenis === 'nonaktif' ? 'Akun' : 'Blokir'}`
        }))) return;
        const hasil = await antre(target, bukaApi, 'Membuka blokir siswa…');
        target.forEach(r => { if (r.ujianId) delete S.cacheUjian[r.ujianId]; });
        if (hasil.berhasil) toast(`${hasil.berhasil} data berhasil dibuka.`, 'success');
        if (hasil.gagal.length) await Dialog.info({
          judul: 'Sebagian Gagal Dibuka', tipe: 'warning',
          pesan: `**${hasil.gagal.length} akun** gagal diproses. Coba lagi dengan menekan tombolnya sekali lagi.`,
          daftar: hasil.gagal.slice(0, 15).map(g => `${label(g.r)} — ${g.err}`)
        });
      } finally { S.sibuk = false; }
      await muat();
    },

    async bukaSatu(kunci) {
      if (S.sibuk) return;
      const r = S.baris.find(x => x.kunci === String(kunci)); if (!r) return;
      const pesan = r.jenis === 'nonaktif' ? `Akun **${r.s.nama}** akan diaktifkan kembali dan bisa login lagi.`
        : r.jenis === 'pelanggaran' ? `Sesi ujian **${r.s.nama}** akan dibuka: pelanggaran direset ke **0** dan siswa melanjutkan dari soal terakhir.` + (r.waktuHabis ? '\n\n**Waktu ujiannya sudah habis**, jadi begitu masuk sesinya langsung diselesaikan dengan jawaban yang tersimpan. Tambah waktu lebih dulu di Pemantauan Ujian bila siswa perlu melanjutkan mengerjakan.' : '')
        : `Blokir akun **${r.s.nama}** akan dibuka. Siswa ini bisa mengikuti ujian lagi.`;
      if (!(await Dialog.konfirmasi({
        judul: r.jenis === 'nonaktif' ? 'Aktifkan Akun?' : r.jenis === 'pelanggaran' ? 'Buka Kunci Sesi Ujian?' : 'Buka Blokir Akun?', tipe: 'success', ikon: 'fa-lock-open', pesan,
        rincian: [['Siswa', r.s.nama], ['Kelas', r.kelas], ['Jenis', JENIS[r.jenis].nama], ['Alasan', r.alasan], ['Sejak', ago(r.sejak)]].concat(r.ujianJudul ? [[r.jenis === 'ujian' ? 'Wajib dikerjakan dulu' : 'Ujian', r.ujianJudul]] : []),
        teksYa: r.jenis === 'nonaktif' ? 'Ya, Aktifkan' : 'Ya, Buka'
      }))) return;
      S.sibuk = true;
      try {
        const res = await bukaApi(r);
        if (r.ujianId) delete S.cacheUjian[r.ujianId];
        if (res && res.ok) toast(`${r.s.nama}: berhasil dibuka.`, 'success'); else toast('Gagal membuka: ' + ((res && res.error) || ''), 'error');
      } finally { S.sibuk = false; }
      await muat();
    }
  };
  window.SiswaDiblokir = SiswaDiblokir;

  const _gantiTab = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) { _gantiTab.apply(UI, arguments); if (tabId === 'tab-diblokir') SiswaDiblokir.buka(); };
})();
