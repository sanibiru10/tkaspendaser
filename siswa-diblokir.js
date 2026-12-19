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

  // v43z316: keadaan jendela detail (daftar siswa per jenis blokir)
  const D = { jenis: '', cari: '', pilih: {}, buka: {}, batas: 100, el: null, overflowLama: '' };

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
      const r = await api('getDaftarSiswa', { tanpaFoto: true });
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
      else if (a === 'detail') SiswaDiblokir.bukaDetail(v);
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
        <button type="button" class="db-k-atas" data-db="detail" data-v="${j}" title="Klik untuk melihat daftar siswa pada jenis ini">
          <span class="db-ikon"><i class="fa-solid ${d.ikon}"></i></span>
          <span class="db-k-teks"><b>${esc(d.nama)}</b><small>${esc(d.ket)}</small></span>
          <span class="db-n">${tunggu ? '<i class="fa-solid fa-spinner fa-spin"></i>' : n}</span>
        </button>
        <div class="db-k-aksi"><button type="button" class="db-detail" data-db="detail" data-v="${j}" title="Lihat nama siswa, alasan, dan buka satu per satu"><i class="fa-solid fa-list-ul"></i> Detail</button>
        <button type="button" class="db-buka" data-db="buka-jenis" data-v="${j}"${n && !tunggu ? '' : ' disabled'} title="Buka blokir semua akun jenis ini${S.kelas ? ' di kelas ' + esc(S.kelas) : ''}"><i class="fa-solid fa-lock-open"></i> ${j === 'nonaktif' ? 'Aktifkan' : j === 'pelanggaran' ? 'Buka Kunci' : 'Buka Blokir'} ${esc(d.nama)}</button></div>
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
    if (D.el) isiDetail();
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


  // ------------------------------------------------------------ jendela detail per jenis (v43z316)
  const tglPenuh = (v) => { if (!v) return '-'; try { return new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' }) + ' WITA'; } catch (e) { return String(v); } };
  const teksAksi = (j) => j === 'nonaktif' ? 'Aktifkan' : j === 'pelanggaran' ? 'Buka Kunci' : 'Buka Blokir';
  const dampak = (r) => r.jenis === 'nonaktif' ? 'Akun diaktifkan kembali dan siswa bisa login lagi.'
    : r.jenis === 'pelanggaran' ? 'Pelanggaran direset ke 0 dan siswa melanjutkan dari soal terakhir.' + (r.waktuHabis ? ' Waktu ujiannya sudah habis, jadi sesinya langsung diselesaikan dengan jawaban yang tersimpan.' : '')
    : r.jenis === 'ujian' ? 'Blokir dibuka, tetapi siswa tetap wajib mengerjakan ujian yang disebut di atas lebih dulu.'
    : 'Blokir dibuka dan siswa bisa mengikuti ujian lagi.';
  const barisJenis = () => terkelas().filter(r => r.jenis === D.jenis);
  function barisDetail() {
    const q = D.cari.trim().toLowerCase();
    return barisJenis().filter(r => !q || String(r.s.nama || '').toLowerCase().includes(q) || String(r.s.username || '').toLowerCase().includes(q) || String(r.s.nisn || '').toLowerCase().includes(q) || String(r.alasan || '').toLowerCase().includes(q));
  }

  function barisHtml(r) {
    const buka = !!D.buka[r.kunci], cek = !!D.pilih[r.kunci], nama = r.s.nama || '(tanpa nama)';
    const sub = [r.s.username ? esc(r.s.username) : '', r.s.nisn ? 'NISN ' + esc(r.s.nisn) : '', r.sejak ? 'sejak ' + esc(ago(r.sejak)) : ''].filter(Boolean).join(' &middot; ');
    const ujianLabel = r.jenis === 'ujian' ? 'Wajib dikerjakan dulu' : 'Ujian';
    const rinci = buka ? `<dl class="dd-rinci">
        <dt>Jenis blokir</dt><dd>${esc(JENIS[r.jenis].nama)} &mdash; ${esc(JENIS[r.jenis].ket)}</dd>
        <dt>Alasan lengkap</dt><dd>${r.alasan ? esc(r.alasan) : '<i>Tidak ada alasan tercatat.</i>'}</dd>
        <dt>Waktu</dt><dd>${esc(tglPenuh(r.sejak))}${r.sejak ? ' (' + esc(ago(r.sejak)) + ')' : ''}</dd>
        ${r.ujianJudul ? `<dt>${ujianLabel}</dt><dd>${esc(r.ujianJudul)}</dd>` : ''}
        <dt>Kelas</dt><dd>${esc(r.kelas)}</dd>
        ${r.s.username ? `<dt>Username</dt><dd>${esc(r.s.username)}</dd>` : ''}${r.s.nisn ? `<dt>NISN</dt><dd>${esc(r.s.nisn)}</dd>` : ''}
        <dt>Jika dibuka</dt><dd>${esc(dampak(r))}</dd>
      </dl>` : '';
    return `<div class="dd-baris${cek ? ' dipilih' : ''}">
      <label class="dd-cek" title="Pilih siswa ini"><input type="checkbox" data-dd="pilih" data-v="${esc(r.kunci)}"${cek ? ' checked' : ''} aria-label="Pilih ${esc(nama)}"></label>
      <div class="dd-isi">
        <div class="dd-nama"><b>${esc(nama)}</b><span class="dd-kls">Kelas ${esc(r.kelas)}</span></div>
        ${sub ? `<small class="dd-sub">${sub}</small>` : ''}
        ${r.ujianJudul ? `<small class="dd-ujian"><i class="fa-solid fa-file-pen"></i> ${esc(r.ujianJudul)}</small>` : ''}
        <div class="dd-alasan${buka ? ' penuh' : ''}">${r.alasan ? esc(r.alasan) : '<i>Tidak ada alasan tercatat</i>'}</div>
        ${r.waktuHabis ? '<small class="dd-habis"><i class="fa-solid fa-hourglass-end"></i> Waktu ujian siswa ini sudah habis</small>' : ''}
        ${rinci}
      </div>
      <div class="dd-aksi">
        <button type="button" class="dd-btn dd-btn-buka" data-dd="satu" data-v="${esc(r.kunci)}" title="${esc(teksAksi(r.jenis))} siswa ini"><i class="fa-solid fa-lock-open"></i> ${teksAksi(r.jenis)}</button>
        <button type="button" class="dd-btn dd-btn-rinci" data-dd="rinci" data-v="${esc(r.kunci)}" aria-expanded="${buka}"><i class="fa-solid ${buka ? 'fa-chevron-up' : 'fa-circle-info'}"></i> ${buka ? 'Tutup detail' : 'Detail alasan'}</button>
      </div>
    </div>`;
  }

  function isiDetail() {
    const el = D.el; if (!el) return;
    const sem = barisJenis(), t = barisDetail(), ada = {};
    sem.forEach(r => { ada[r.kunci] = 1; });
    Object.keys(D.pilih).forEach(k => { if (!ada[k]) delete D.pilih[k]; });
    Object.keys(D.buka).forEach(k => { if (!ada[k]) delete D.buka[k]; });
    const nPilih = Object.keys(D.pilih).length, tampil = t.slice(0, D.batas);
    const set = (id, v) => { const x = el.querySelector(id); if (x) x.textContent = v; };
    set('#dd-n', String(sem.length)); set('#dd-n-pilih', String(nPilih)); set('#dd-n-semua', String(sem.length));
    const bp = el.querySelector('[data-dd="terpilih"]'); if (bp) bp.disabled = !nPilih || S.sibuk;
    const bs = el.querySelector('[data-dd="semua-jenis"]'); if (bs) bs.disabled = !sem.length || S.sibuk;
    const ps = el.querySelector('[data-dd="pilih-semua"]'); if (ps) { ps.disabled = !t.length; ps.checked = !!t.length && t.every(r => D.pilih[r.kunci]); }
    set('#dd-kls', S.kelas ? 'Kelas ' + S.kelas : 'Semua kelas');
    const dl = el.querySelector('#dd-daftar'); if (!dl) return;
    const gulir = dl.scrollTop;
    if ((S.memuat && !S.dimuat) || (D.jenis === 'pelanggaran' && S.pelMemuat && !sem.length)) dl.innerHTML = '<div class="db-kosong"><i class="fa-solid fa-spinner fa-spin"></i> Memuat…</div>';
    else if (S.galat) dl.innerHTML = `<div class="db-kosong db-galat"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(S.galat)}</div>`;
    else if (!sem.length) dl.innerHTML = '<div class="db-kosong"><i class="fa-solid fa-circle-check"></i> Tidak ada siswa pada jenis ini' + (S.kelas ? ' di kelas ' + esc(S.kelas) : '') + '.</div>';
    else if (!t.length) dl.innerHTML = '<div class="db-kosong">Tidak ada siswa yang cocok dengan pencarian.</div>';
    else dl.innerHTML = tampil.map(barisHtml).join('') + (tampil.length < t.length ? `<div class="dd-lagi"><button type="button" class="dd-btn dd-btn-rinci" data-dd="lagi"><i class="fa-solid fa-angles-down"></i> Tampilkan ${Math.min(100, t.length - tampil.length)} lagi (sisa ${t.length - tampil.length})</button></div>` : '');
    dl.scrollTop = gulir;
  }

  function tutupDetail() {
    if (!D.el) return;
    D.el.remove(); D.el = null; D.pilih = {}; D.buka = {}; D.cari = '';
    document.body.style.overflow = D.overflowLama;
  }

  function bukaDetail(jenis) {
    if (!JENIS[jenis]) return;
    tutupDetail();
    D.jenis = jenis; D.cari = ''; D.pilih = {}; D.buka = {}; D.batas = 100;
    const d = JENIS[jenis], el = document.createElement('div');
    el.className = 'dd-bg';
    el.innerHTML = `<div class="dd-kartu db-w-${d.warna}" role="dialog" aria-modal="true" aria-label="Daftar siswa: ${esc(d.nama)}">
      <div class="dd-kepala">
        <span class="dd-ikon"><i class="fa-solid ${d.ikon}"></i></span>
        <div class="dd-judul"><b>${esc(d.nama)}</b><small><span id="dd-kls"></span> &middot; <span id="dd-n">0</span> siswa</small></div>
        <button type="button" class="dd-x" data-dd="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <p class="dd-ket">${esc(d.ket)}</p>
      <div class="dd-bar">
        <span class="dd-cari"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="dd-cari" placeholder="Cari nama / username / NISN / alasan" autocomplete="off"></span>
        <label class="dd-semua"><input type="checkbox" data-dd="pilih-semua"> Pilih semua</label>
        <button type="button" class="dd-btn dd-btn-buka" data-dd="terpilih" disabled><i class="fa-solid fa-lock-open"></i> ${teksAksi(jenis)} Terpilih (<span id="dd-n-pilih">0</span>)</button>
        <button type="button" class="dd-btn dd-btn-sek" data-dd="semua-jenis" disabled><i class="fa-solid fa-lock-open"></i> ${teksAksi(jenis)} Semua (<span id="dd-n-semua">0</span>)</button>
      </div>
      <div class="dd-daftar" id="dd-daftar"></div>
    </div>`;
    el.addEventListener('click', (e) => {
      if (e.target === el) { tutupDetail(); return; }
      const b = e.target.closest('[data-dd]'); if (!b || !el.contains(b) || b.tagName === 'INPUT') return;
      const a = b.getAttribute('data-dd'), v = b.getAttribute('data-v') || '';
      if (a === 'tutup') tutupDetail();
      else if (a === 'satu') SiswaDiblokir.bukaSatu(v);
      else if (a === 'rinci') { if (D.buka[v]) delete D.buka[v]; else D.buka[v] = 1; isiDetail(); }
      else if (a === 'lagi') { D.batas += 100; isiDetail(); }
      else if (a === 'terpilih') SiswaDiblokir.bukaTerpilih();
      else if (a === 'semua-jenis') SiswaDiblokir.bukaKelompok(D.jenis);
    });
    el.addEventListener('change', (e) => {
      const b = e.target.closest('[data-dd]'); if (!b) return;
      const a = b.getAttribute('data-dd');
      if (a === 'pilih') { const v = b.getAttribute('data-v'); if (b.checked) D.pilih[v] = 1; else delete D.pilih[v]; isiDetail(); }
      else if (a === 'pilih-semua') { barisDetail().forEach(r => { if (b.checked) D.pilih[r.kunci] = 1; else delete D.pilih[r.kunci]; }); isiDetail(); }
    });
    el.querySelector('#dd-cari').addEventListener('input', (e) => { D.cari = e.target.value; D.batas = 100; isiDetail(); });
    D.overflowLama = document.body.style.overflow; document.body.style.overflow = 'hidden';
    document.body.appendChild(el); D.el = el;
    isiDetail();
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && D.el && !document.querySelector('.dlg-backdrop')) tutupDetail(); });

  async function bukaTerpilih() {
    if (S.sibuk || !D.el) return;
    const jenis = D.jenis;
    const target = barisJenis().filter(r => D.pilih[r.kunci]);
    if (!target.length) return;
    const lbl = S.kelas ? 'kelas ' + S.kelas : 'semua kelas';
    if (!(await Dialog.konfirmasi({
      judul: jenis === 'nonaktif' ? 'Aktifkan Akun Terpilih?' : jenis === 'pelanggaran' ? 'Buka Kunci Sesi Terpilih?' : 'Buka Blokir Siswa Terpilih?', tipe: 'success', ikon: 'fa-lock-open',
      pesan: `**${target.length} siswa** yang Anda pilih akan dibuka dan bisa mengikuti ujian lagi.` + (jenis === 'ujian' ? '\n\nSiswa yang diblokir karena belum mengerjakan suatu ujian tetap wajib mengerjakan ujian itu lebih dulu.' : '') + (jenis === 'pelanggaran' ? '\n\nPelanggaran siswa direset ke **0** dan siswa melanjutkan dari soal terakhir.' : ''),
      rincian: [['Jenis', JENIS[jenis].nama], ['Cakupan', lbl], ['Akan dibuka', target.length + ' siswa']],
      daftar: target.map(r => label(r) + (r.alasan && r.jenis !== 'pelanggaran' ? ' — ' + r.alasan.slice(0, 70) : '')),
      teksYa: `${teksAksi(jenis)} ${target.length} Siswa`
    }))) return;
    S.sibuk = true; isiDetail();
    try {
      const hasil = await antre(target, bukaApi, 'Membuka blokir siswa…');
      target.forEach(r => { if (r.ujianId) delete S.cacheUjian[r.ujianId]; });
      D.pilih = {};
      if (hasil.berhasil) toast(`${hasil.berhasil} siswa berhasil dibuka.`, 'success');
      if (hasil.gagal.length) await Dialog.info({
        judul: 'Sebagian Gagal Dibuka', tipe: 'warning',
        pesan: `**${hasil.gagal.length} siswa** gagal diproses. Coba lagi dengan menekan tombolnya sekali lagi.`,
        daftar: hasil.gagal.slice(0, 15).map(g => `${label(g.r)} — ${g.err}`)
      });
    } finally { S.sibuk = false; }
    await muat();
  }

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
  Object.assign(SiswaDiblokir, { bukaDetail, tutupDetail, bukaTerpilih });
  window.SiswaDiblokir = SiswaDiblokir;

  const _gantiTab = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) { _gantiTab.apply(UI, arguments); if (tabId === 'tab-diblokir') SiswaDiblokir.buka(); };
})();
