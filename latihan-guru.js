/* ============================================================================
   LATIHAN SISWA (portal guru) — v43z152
   (v43z170: tiap paket punya sasaran jenjang/kelas -> tombol Atur Akses, lihat latihan-akses.js; "berhak" hanya siswa dalam sasaran.)
   Memantau paket latihan (ujian yang dijadikan latihan lewat Kelola Ujian > "Jadikan Latihan Siswa"):
   - Ringkasan: paket aktif, total percobaan, siswa yang sudah berlatih, rata-rata kenaikan nilai, siswa perlu perhatian.
   - Kartu per paket: partisipasi, percobaan, rata-rata nilai, tren siswa (naik / turun / naik-turun / stabil), tombol Lihat Siswa & Cabut.
   - Detail paket: tabel siswa (percobaan, nilai pertama/terakhir/terbaik, tren, terakhir berlatih, pelanggaran, penanda perhatian),
     daftar siswa yang BELUM berlatih, filter kelas + cari nama, unduh PDF dan Excel.
   ATURAN
   * "Berhak" = siswa yang sudah menyelesaikan ujian itu (hanya mereka yang melihat latihan di portal siswa).
   * Nilai latihan dihitung di perangkat siswa -> INDIKATIF untuk pembinaan, bukan nilai resmi; tidak masuk Rekap Nilai/Leaderboard.
   * Penanda perhatian: tren turun, naik-turun, nilai terakhir di bawah nilai lulus ujian (bawaan 60), pelanggaran anti-curang >= 5
     (total), atau >= 5 percobaan tanpa kenaikan berarti.
   * Memakai aksi server getRekapLatihan (baru) + getDaftarSiswa. Dimuat SETELAH latihan.js dan rekap-ikut.js.
   ============================================================================ */
'use strict';
const LatihanGuru = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const norm = (t) => String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' ');
  const kelasDari = (s) => String(s.kelas == null || String(s.kelas).trim() === '' ? '-' : s.kelas).trim();
  const urutKelas = (a, b) => a.localeCompare(b, 'id', { numeric: true });
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const rata = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const bersihJudul = (j) => (typeof Latihan !== 'undefined' && Latihan.judulBersih) ? Latihan.judulBersih(j) : String(j || '');
  const trenDari = (v) => (typeof Latihan !== 'undefined' && Latihan.tren) ? Latihan.tren(v) : { kode: 'stabil', label: 'Stabil', warna: '#2563eb' };
  const AMBANG = () => (typeof Perkembangan !== 'undefined' && Number(Perkembangan.AMBANG_TREN)) || 3;
  const BATAS_PELANGGARAN = 5, BATAS_BANYAK_COBA = 5, NILAI_RENDAH_BAWAAN = 60;
  const IKON = { literasi: 'fa-book-open', numerasi: 'fa-calculator', lainnya: 'fa-layer-group' };
  const WARNA = { literasi: '#2563eb', numerasi: '#ea580c', lainnya: '#7c3aed' };
  const KODE_TREN = { naik: 'Naik', turun: 'Turun', fluktuatif: 'Naik-turun', stabil: 'Stabil', baru: '1 percobaan' };
  const R = { guruId: null, ujian: [], siswa: [], riwayat: [], berhak: {}, dimuat: false, memuat: false, waktu: 0, kelas: '', paketId: '', tampil: 'sudah' };

  // ---------------- gaya ----------------
  (function () {
    if (document.getElementById('latihan-guru-css')) return;
    const st = document.createElement('style'); st.id = 'latihan-guru-css';
    st.textContent = `
#guru-portal #sidebar-guru .nav-tab[data-tab="tab-latihan-guru"] { --ic1: #2dd4bf; --ic2: #0f766e; }
#tab-latihan-guru .lg-label { display: flex; align-items: center; gap: .55rem; margin: .2rem 0 .45rem; font-size: .72rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #5b7396; }
#tab-latihan-guru .lg-label::before { content: ''; width: 18px; height: 3px; border-radius: 3px; background: linear-gradient(90deg, #e2b44a, rgba(226,180,74,.2)); }
#tab-latihan-guru .lg-chips { display: flex; flex-wrap: wrap; gap: .55rem; margin: 0 0 .9rem; }
#tab-latihan-guru .lg-chip { border: 1px solid #d5deec; background: #fff; color: #1d3557; border-radius: 999px; padding: .42rem 1rem; font-size: .82rem; font-weight: 700; cursor: pointer; box-shadow: 0 1px 2px rgba(18,42,82,.08); }
#tab-latihan-guru .lg-chip:hover:not(.on) { border-color: #1f5fa8; }
#tab-latihan-guru .lg-chip.on { background: linear-gradient(135deg, #14284b, #1f5fa8); color: #fff; border-color: transparent; box-shadow: 0 8px 16px -8px rgba(20,40,75,.7); }
#tab-latihan-guru .lg-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: .75rem; margin: 0 0 1rem; }
#tab-latihan-guru .lg-stat { position: relative; overflow: hidden; background: var(--c-surface, #fff); border: 1px solid var(--c-line, #e3e8ef); border-radius: 16px; padding: .85rem 1rem; box-shadow: var(--shadow, 0 4px 14px -8px rgba(18,42,82,.25)); }
#tab-latihan-guru .lg-stat::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 5px; background: var(--st, #2563eb); }
#tab-latihan-guru .lg-stat b { display: block; font-size: 1.7rem; line-height: 1.2; font-weight: 800; color: #0f2a52; letter-spacing: -.02em; }
#tab-latihan-guru .lg-stat span { font-size: .68rem; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #5b7396; }
#tab-latihan-guru .lg-stat small { display: block; margin-top: .15rem; color: #6c757d; font-size: .74rem; }
#tab-latihan-guru .lg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1rem; }
#tab-latihan-guru .lg-kartu { position: relative; background: var(--c-surface, #fff); border: 1px solid var(--c-line, #e3e8ef); border-radius: 18px; padding: 1rem 1.05rem; box-shadow: var(--shadow, 0 4px 14px -8px rgba(18,42,82,.25)); border-top: 5px solid var(--c, #2563eb); display: grid; gap: .65rem; }
#tab-latihan-guru .lg-kh { display: flex; align-items: center; gap: .75rem; }
#tab-latihan-guru .lg-ik { width: 42px; height: 42px; flex: 0 0 auto; border-radius: 12px; display: grid; place-items: center; color: #fff; background: var(--c, #2563eb); font-size: 1.05rem; }
#tab-latihan-guru .lg-kh b { display: block; font-size: 1.02rem; color: #0f2a52; line-height: 1.25; word-break: break-word; }
#tab-latihan-guru .lg-kh small { color: #6c757d; font-size: .76rem; }
#tab-latihan-guru .lg-bar { height: 10px; border-radius: 99px; background: #e8edf5; overflow: hidden; }
#tab-latihan-guru .lg-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #17874f, #34c079); }
#tab-latihan-guru .lg-bt { font-size: .84rem; color: #33445f; }
#tab-latihan-guru .lg-mini { display: grid; grid-template-columns: repeat(3, 1fr); gap: .5rem; }
#tab-latihan-guru .lg-mini div { background: #f4f7fc; border-radius: 12px; padding: .5rem .6rem; text-align: center; }
#tab-latihan-guru .lg-mini b { display: block; font-size: 1.05rem; color: #0f2a52; }
#tab-latihan-guru .lg-mini span { font-size: .66rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6c7f9c; }
#tab-latihan-guru .lg-tren { display: flex; flex-wrap: wrap; gap: .35rem; }
#tab-latihan-guru .lg-tg { display: inline-block; padding: .14rem .6rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: color-mix(in srgb, var(--t) 14%, #fff); color: var(--t); }
#tab-latihan-guru .lg-perh { font-size: .8rem; font-weight: 700; color: #c0334a; }
#tab-latihan-guru .lg-perh.ok { color: #1b7f53; }
#tab-latihan-guru .lg-aksi { display: flex; gap: .5rem; flex-wrap: wrap; }
#tab-latihan-guru .lg-aksi button { flex: 1 1 130px; }
#tab-latihan-guru .lg-kembali { margin: 0 0 .8rem; }
#tab-latihan-guru .lg-hd { display: flex; align-items: baseline; gap: .6rem; flex-wrap: wrap; margin: 0 0 .7rem; }
#tab-latihan-guru .lg-hd h3 { margin: 0; font-size: 1.12rem; color: #0f2a52; } #tab-latihan-guru .lg-hd small { color: #6c757d; }
#tab-latihan-guru .lg-scroll { overflow: auto; max-height: 70vh; border: 1px solid var(--c-line, #e3e8ef); border-radius: 14px; }
#tab-latihan-guru table.lg-tabel { width: 100%; border-collapse: separate; border-spacing: 0; font-size: .85rem; min-width: 860px; }
#tab-latihan-guru table.lg-tabel th { position: sticky; top: 0; z-index: 2; background: #f1f5fb; text-align: left; padding: .6rem .6rem; font-size: .7rem; letter-spacing: .05em; text-transform: uppercase; color: #3d5278; border-bottom: 1px solid #dbe4f1; }
#tab-latihan-guru table.lg-tabel td { padding: .55rem .6rem; border-bottom: 1px solid #e6ecf5; vertical-align: middle; color: #22344f; }
#tab-latihan-guru table.lg-tabel tbody tr:hover td { background: #fff8e3; }
#tab-latihan-guru .lg-c { text-align: center; font-variant-numeric: tabular-nums; }
#tab-latihan-guru .lg-nama { font-weight: 700; color: #12284a; min-width: 150px; }
#tab-latihan-guru .lg-pel { color: #c0334a; font-weight: 800; }
#tab-latihan-guru .lg-flag { display: inline-block; margin: .1rem .25rem .1rem 0; padding: .1rem .55rem; border-radius: 999px; font-size: .7rem; font-weight: 700; background: #fde8ec; color: #c0334a; white-space: nowrap; }
#tab-latihan-guru .lg-kosong { text-align: center; padding: 1.6rem 1rem; color: #5b7396; font-weight: 600; }
#tab-latihan-guru .lg-catatan { margin: .8rem 0 0; padding: .7rem .9rem; border-radius: 12px; background: #fff7e0; border: 1px solid #f0dca0; color: #6b5200; font-size: .8rem; line-height: 1.55; }
#tab-latihan-guru .lg-filter { margin-bottom: 0; }
/* pengalih bagian di halaman Latihan Siswa (Data Latihan | Soal Sering Salah) — v43z210 */
#guru-portal .lg-sub { display: inline-flex; gap: .3rem; margin: 0 0 1rem; padding: .3rem; border-radius: 999px; background: #eef2f8; border: 1px solid #e0e7f2; max-width: 100%; }
#guru-portal .lg-sub .lg-sub-btn:not(#_) { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 38px; padding: 0 1.15rem; border-radius: 999px; font: 700 .82rem/1 inherit; font-family: inherit; color: #3d5278; white-space: nowrap; transition: background .18s ease, color .18s ease, box-shadow .18s ease; }
#guru-portal .lg-sub .lg-sub-btn:hover:not(.on):not(#_) { color: #14284b; background: rgba(255,255,255,.7); }
#guru-portal .lg-sub .lg-sub-btn.on:not(#_) { color: #fff; background: linear-gradient(135deg, #14284b, #1f5fa8); box-shadow: 0 8px 16px -8px rgba(20,40,75,.7); }
#guru-portal .lg-sub .lg-sub-btn:focus-visible:not(#_) { outline: 2px solid #e2b44a; outline-offset: 2px; }
@media (max-width: 560px) { #guru-portal .lg-sub { display: flex; } #guru-portal .lg-sub .lg-sub-btn:not(#_) { flex: 1 1 0; padding: 0 .6rem; font-size: .78rem; } }
@media (max-width: 560px) { #tab-latihan-guru .lg-grid { grid-template-columns: minmax(0, 1fr); } #tab-latihan-guru .lg-filter select, #tab-latihan-guru .lg-filter input[type="search"] { width: 100%; flex: 1 1 100%; } }`;
    document.head.appendChild(st);
  })();

  // ---------------- data ----------------
  async function muatDasar() {
    const [rr, rs] = await Promise.all([api('getRekapLatihan', { guruId: state.user.id }), api('getDaftarSiswa', { tanpaFoto: true })]);
    if (!rr || !rr.ok) throw new Error((rr && /tidak dikenal/i.test(rr.error || '')) ? 'Menu Latihan Siswa belum aktif di server. Hubungi admin untuk men-deploy ulang fungsi cbt-api.' : ((rr && rr.error) || 'Gagal memuat data latihan.'));
    if (!rs || !rs.ok) throw new Error((rs && rs.error) || 'Gagal memuat daftar siswa.');
    R.ujian = (rr.ujian || []).slice().sort((a, b) => (parseFloat((String(a.grup).match(/\d+/) || [1e9])[0]) - parseFloat((String(b.grup).match(/\d+/) || [1e9])[0])) || String(a.judul).localeCompare(String(b.judul), 'id', { numeric: true }));
    R.riwayat = rr.riwayat || []; R.berhak = rr.berhak || {}; R.siswa = rs.data || [];
    if (R.paketId && !R.ujian.some(u => u.id === R.paketId)) R.paketId = '';
  }
  async function muat(tombol) {
    if (R.memuat) return false;
    if (typeof state === 'undefined' || !state.user || state.user.role === 'siswa') return false;
    R.memuat = true;
    const btn = (tombol && tombol.classList) ? tombol : $('lg-segarkan');
    if (btn) { btn.classList.add('sedang'); btn.setAttribute('aria-busy', 'true'); }
    let ok = true;
    try {
      if (R.guruId !== state.user.id) { R.guruId = state.user.id; R.dimuat = false; R.kelas = ''; R.paketId = ''; }
      await muatDasar();
      R.dimuat = true; R.waktu = Date.now();
      render();
    } catch (e) {
      ok = false;
      if (!R.dimuat) { const c = $('lg-isi'); if (c) c.innerHTML = `<div class="lg-kosong">${esc((e && e.message) || 'Gagal memuat.')}</div>`; }
      else toast('Gagal memperbarui Latihan Siswa. Data sebelumnya tetap ditampilkan.', 'error');
    } finally { R.memuat = false; if (btn) { btn.classList.remove('sedang'); btn.removeAttribute('aria-busy'); } }
    try { Guru.tandaiDiperbarui_('tab-latihan-guru', !ok); } catch (e) { /* abaikan */ }
    return ok;
  }

  // ---------------- hitung ----------------
  function olah() {
    const peta = new Map(R.siswa.map(s => [String(s.id), s]));
    return R.ujian.map(u => {
      const batas = Number(u.nilaiLulus) > 0 ? Number(u.nilaiLulus) : NILAI_RENDAH_BAWAAN;
      const per = new Map();
      R.riwayat.forEach(r => { if (r.ujianId !== u.id) return; const k = String(r.siswaId); if (!per.has(k)) per.set(k, []); per.get(k).push(r); });
      const ids = new Set((R.berhak[u.id] || []).map(String)); per.forEach((_, k) => ids.add(k));
      const baris = [];
      ids.forEach(id => {
        const s = peta.get(id); if (!s) return;
        if (R.kelas && kelasDari(s) !== R.kelas) return;
        const rows = (per.get(id) || []).slice().sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
        const v = rows.map(r => Number(r.nilai) || 0), n = v.length;
        const pel = rows.reduce((a, r) => a + (Number(r.pelanggaran) || 0), 0);
        const t = n >= 2 ? trenDari(v) : null, flags = [];
        if (n) {
          if (t && t.kode === 'turun') flags.push('Tren turun');
          if (t && t.kode === 'fluktuatif') flags.push('Naik-turun');
          if (v[n - 1] < batas) flags.push('Nilai terakhir rendah');
          if (pel >= BATAS_PELANGGARAN) flags.push('Banyak pelanggaran');
          if (n >= BATAS_BANYAK_COBA && (!t || t.kode !== 'naik') && v[n - 1] - v[0] < AMBANG()) flags.push('Belum membaik');
        }
        baris.push({ s, id, kelas: kelasDari(s), n, pertama: n ? v[0] : null, terakhir: n ? v[n - 1] : null, terbaik: n ? Math.max.apply(null, v) : null, v, tren: t, kode: n ? (t ? t.kode : 'baru') : '', waktuAkhir: n ? rows[n - 1].waktu : '', pel, flags });
      });
      const cmp = (a, b) => urutKelas(a.kelas, b.kelas) || String(a.s.nama || '').localeCompare(String(b.s.nama || ''), 'id');
      baris.sort(cmp);
      const aktif = baris.filter(b => b.n > 0);
      const semuaNilai = aktif.reduce((a, b) => a.concat(b.v), []);
      const naikAda = aktif.filter(b => b.n >= 2).map(b => b.terakhir - b.pertama);
      const hitungKode = (k) => aktif.filter(b => b.kode === k).length;
      return { u, baris, berhak: baris.length, berlatih: aktif.length, percobaan: aktif.reduce((a, b) => a + b.n, 0), rataNilai: rata(semuaNilai), rataNaik: naikAda.length ? rata(naikAda) : null,
        naik: hitungKode('naik'), turun: hitungKode('turun'), fluktuatif: hitungKode('fluktuatif'), stabil: hitungKode('stabil'), perhatian: baris.filter(b => b.flags.length).length };
    });
  }
  const fmt = (n) => (n == null || isNaN(n)) ? '-' : fmtNilai_(Math.round(n * 10) / 10);
  const fmtSel = (n) => (n == null || isNaN(n)) ? '-' : ((n > 0 ? '+' : '') + fmt(n));
  const fmtWaktu = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };

  // ---------------- tampilan ----------------
  function chipsKelas() {
    const w = $('lg-chips-kelas'); if (!w) return;
    const ks = [...new Set(R.siswa.map(kelasDari))].sort(urutKelas);
    w.innerHTML = [['', 'Semua Kelas']].concat(ks.map(k => [k, k])).map(([v, t]) => `<button type="button" class="lg-chip${R.kelas === v ? ' on' : ''}" data-v="${esc(v)}" onclick="LatihanGuru.pilihKelas(this.dataset.v)">${esc(t)}</button>`).join('');
  }
  const kartuStat = (warna, n, t, ket) => `<div class="lg-stat" style="--st:${warna}"><b>${n}</b><span>${esc(t)}</span>${ket ? `<small>${esc(ket)}</small>` : ''}</div>`;
  function render() {
    if (!$('lg-isi')) return;
    chipsKelas();
    const hasil = olah(), detail = R.paketId ? hasil.find(h => h.u.id === R.paketId) : null;
    const f = $('lg-filter'); if (f) f.classList.toggle('hidden', !detail);
    if (!hasil.length) { $('lg-stats').innerHTML = ''; $('lg-isi').innerHTML = '<div class="lg-kosong">Belum ada paket latihan.<br><small>Buka menu Kelola Ujian, lalu tekan <b>Jadikan Latihan Siswa</b> pada ujian yang sudah selesai.</small></div>'; return; }
    const berhakSemua = new Set(), berlatihSemua = new Set(), perhatianSemua = new Set(); let totalCoba = 0; const naikSemua = [];
    hasil.forEach(h => h.baris.forEach(b => { berhakSemua.add(b.id); if (b.n) { berlatihSemua.add(b.id); if (b.n >= 2) naikSemua.push(b.terakhir - b.pertama); } if (b.flags.length) perhatianSemua.add(b.id); }));
    hasil.forEach(h => { totalCoba += h.percobaan; });
    $('lg-stats').innerHTML = kartuStat('#2563eb', hasil.length, 'Paket Latihan Aktif') + kartuStat('#7c3aed', totalCoba, 'Total Percobaan') +
      kartuStat('#198754', berlatihSemua.size + ' / ' + berhakSemua.size, 'Siswa Berlatih', pct(berlatihSemua.size, berhakSemua.size) + '% dari yang berhak') +
      kartuStat('#dc8f12', naikSemua.length ? fmtSel(rata(naikSemua)) : '-', 'Rata-rata Kenaikan', 'nilai terakhir vs pertama') + kartuStat('#d6455d', perhatianSemua.size, 'Perlu Perhatian', 'siswa dengan penanda');
    const info = $('lg-info'); if (info) info.textContent = detail ? '' : hasil.length + ' paket latihan';
    $('lg-isi').innerHTML = (detail ? htmlDetail(detail) : htmlDaftar(hasil)) + '<div class="lg-catatan"><b>Catatan:</b> nilai latihan dihitung di HP siswa, jadi bersifat <b>indikatif untuk pembinaan</b>, bukan nilai resmi, dan tidak masuk Rekap Nilai maupun Leaderboard. Tidak ada peringkat latihan.</div>';
  }
  function htmlDaftar(hasil) {
    return `<div class="lg-grid">${hasil.map(h => {
      const j = IKON[h.u.jenis] ? h.u.jenis : 'lainnya', p = pct(h.berlatih, h.berhak);
      const tg = (kode, n, warna) => n ? `<span class="lg-tg" style="--t:${warna}">${n} ${KODE_TREN[kode]}</span>` : '';
      return `<div class="lg-kartu" style="--c:${WARNA[j]}"><div class="lg-kh"><span class="lg-ik"><i class="fa-solid ${IKON[j]}"></i></span><div><b>${esc(bersihJudul(h.u.judul))}</b><small>${esc(h.u.grup)} · ${h.u.jumlahSoal} soal${h.u.durasiMenit ? ' · ' + h.u.durasiMenit + ' menit' : ''}</small><span class="la-sasaran" title="Sasaran latihan: siswa yang boleh mengakses"><i class="fa-solid fa-bullseye"></i> ${esc(ringkasLatihanTarget_({ latihan_target: h.u.target }))}</span></div></div>
        <div><div class="lg-bar" title="${p}%"><i style="width:${p}%"></i></div><div class="lg-bt" style="margin-top:.3rem"><b>${h.berlatih}</b> dari ${h.berhak} siswa sudah berlatih (${p}%)</div></div>
        <div class="lg-mini"><div><b>${h.percobaan}</b><span>Percobaan</span></div><div><b>${h.berlatih ? fmt(h.rataNilai) : '-'}</b><span>Rata-rata</span></div><div><b>${fmtSel(h.rataNaik)}</b><span>Kenaikan</span></div></div>
        <div class="lg-tren">${tg('naik', h.naik, '#198754')}${tg('stabil', h.stabil, '#2563eb')}${tg('fluktuatif', h.fluktuatif, '#dc8f12')}${tg('turun', h.turun, '#d6455d')}${h.berlatih ? '' : '<span class="lg-tg" style="--t:#6c757d">Belum ada yang berlatih</span>'}</div>
        <div class="lg-perh${h.perhatian ? '' : ' ok'}">${h.perhatian ? '⚠ ' + h.perhatian + ' siswa perlu perhatian' : '✓ Tidak ada siswa dengan penanda'}</div>
        <div class="lg-aksi"><button type="button" onclick="LatihanGuru.lihat('${esc(h.u.id)}')"><i class="fa-solid fa-users"></i> Lihat Siswa</button><button type="button" class="info" onclick="LatihanGuru.aturAkses('${esc(h.u.id)}')"><i class="fa-solid fa-sliders"></i> Atur Akses</button><button type="button" class="secondary" onclick="LatihanGuru.cabut('${esc(h.u.id)}')"><i class="fa-solid fa-ban"></i> Cabut dari Latihan</button></div></div>`;
    }).join('')}</div>`;
  }
  function barisTampil(h) {
    const q = norm(($('lg-cari') || {}).value);
    return h.baris.filter(b => (!q || norm(b.s.nama).indexOf(q) >= 0) && (R.tampil === 'semua' || (R.tampil === 'sudah' ? b.n > 0 : R.tampil === 'belum' ? b.n === 0 : b.flags.length > 0)));
  }
  function htmlDetail(h) {
    const tSel = $('lg-tampil'); if (tSel) tSel.value = R.tampil;
    const rows = barisTampil(h), info = $('lg-info'); if (info) info.textContent = rows.length + ' dari ' + h.berhak + ' siswa ditampilkan';
    const kepala = `<div class="lg-kembali"><button type="button" class="secondary" onclick="LatihanGuru.lihat('')"><i class="fa-solid fa-arrow-left"></i> Semua Paket Latihan</button></div><div class="lg-hd"><h3>${esc(bersihJudul(h.u.judul))}</h3><small>${esc(h.u.grup)} · ${h.berlatih} dari ${h.berhak} siswa berlatih · ${h.percobaan} percobaan · rata-rata ${h.berlatih ? fmt(h.rataNilai) : '-'} · ${R.kelas || 'Seluruh kelas'}</small><span class="la-sasaran"><i class="fa-solid fa-bullseye"></i> ${esc(ringkasLatihanTarget_({ latihan_target: h.u.target }))}</span></div>`;
    if (!rows.length) return kepala + `<div class="lg-kosong">${R.tampil === 'belum' ? '🎉 Semua siswa yang berhak sudah berlatih.' : R.tampil === 'perhatian' ? '✓ Tidak ada siswa dengan penanda perhatian.' : 'Tidak ada siswa pada pilihan ini.'}</div>`;
    const tr = rows.map((b, i) => `<tr><td class="lg-c">${i + 1}</td><td class="lg-nama">${esc(b.s.nama)}</td><td>${esc(b.kelas)}</td><td class="lg-c">${b.n || '<span style="color:#c0334a;font-weight:700">0</span>'}</td><td class="lg-c">${fmt(b.pertama)}</td><td class="lg-c"><b>${fmt(b.terakhir)}</b></td><td class="lg-c">${fmt(b.terbaik)}</td><td>${b.n ? (b.tren ? `<span class="lg-tg" style="--t:${b.tren.warna}">${esc(b.tren.label)}</span>` : '<span style="color:#6c757d">1 percobaan</span>') : '<span style="color:#c0334a;font-weight:700">Belum berlatih</span>'}</td><td>${b.n ? esc(fmtWaktu(b.waktuAkhir)) : '-'}</td><td class="lg-c">${b.pel ? `<span class="lg-pel">${b.pel}</span>` : '0'}</td><td>${b.flags.map(x => `<span class="lg-flag">${esc(x)}</span>`).join('') || '<span style="color:#9aa7ba">-</span>'}</td></tr>`).join('');
    return kepala + `<div class="lg-scroll"><table class="lg-tabel"><thead><tr><th class="lg-c">No</th><th>Nama Siswa</th><th>Kelas</th><th class="lg-c">Percobaan</th><th class="lg-c">Pertama</th><th class="lg-c">Terakhir</th><th class="lg-c">Terbaik</th><th>Tren</th><th>Terakhir Berlatih</th><th class="lg-c">Pelanggaran</th><th>Perhatian</th></tr></thead><tbody>${tr}</tbody></table></div>`;
  }
  function lihat(id) { R.paketId = String(id || ''); render(); const s = $('tab-latihan-guru'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'start' }); }
  function pilihKelas(v) { R.kelas = String(v || ''); render(); }
  function pilihTampil(v) { R.tampil = v; render(); }
  async function cabut(id) {
    const u = R.ujian.find(x => x.id === id); if (!u) return;
    const ya = await Dialog.konfirmasi({ judul: 'Cabut dari Latihan?', tipe: 'peringatan', ikon: 'fa-ban', pesan: `Paket **${bersihJudul(u.judul)}** tidak akan tampil lagi di menu Latihan siswa.\n\nRiwayat percobaan siswa tetap tersimpan, dan paket bisa dijadikan latihan lagi kapan saja lewat Kelola Ujian.`, teksYa: 'Ya, Cabut' });
    if (!ya) return;
    // Pop up proses (proses-mewah.js) menggantikan tulisan hijau kecil di pojok kanan.
    const P = window.Proses, nama = bersihJudul(u.judul), judulP = 'Mencabut dari Latihan Siswa';
    const tahap = (pesan) => { try { if (P) P.perbarui({ judul: judulP, ikon: 'fa-graduation-cap', pesan }); } catch (e) { /* abaikan */ } };
    try { if (P) P.mulai({ judul: judulP, ikon: 'fa-graduation-cap', pesan: 'Tahap 1 dari 3: Mencabut paket \"' + nama + '\" dari menu Latihan siswa' }); } catch (e) { /* abaikan */ }
    const res = await api('setLatihanUjian', { ujianId: id, aktif: false });
    if (!res || !res.ok) {
      const galat = 'Gagal mencabut latihan: ' + ((res && res.error) || 'tidak ada respons');
      try { if (P && P.aktif()) { P.gagal(galat, 'Gagal Mencabut'); return; } } catch (e) { /* abaikan */ }
      toast(galat, 'error'); return;
    }
    tahap('Tahap 2 dari 3: Pengaturan tersimpan, memperbarui daftar ujian');
    try { await Guru.muatDaftarUjian(); } catch (e) { /* abaikan */ }
    tahap('Tahap 3 dari 3: Menyegarkan menu Latihan Siswa');
    R.paketId = '';
    try { await muat(); } catch (e) { /* abaikan */ }
    const pesanOk = 'Paket \"' + nama + '\" sudah dicabut dari menu Latihan siswa. Riwayat percobaan siswa tetap tersimpan.';
    try { if (P && P.aktif()) { P.sukses(pesanOk, 'Latihan Dicabut'); return; } } catch (e) { /* abaikan */ }
    toast('Paket dicabut dari menu Latihan siswa.', 'success');
  }

  // ---------------- ekspor ----------------
  const bersihNama = (t) => String(t).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').trim().slice(0, 40);
  const pdfTeks = (s) => String(s == null ? '' : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '?');
  // Susunan tabel untuk tampilan yang sedang dibuka (daftar paket atau detail satu paket).
  function susunan() {
    const hasil = olah(), detail = R.paketId ? hasil.find(h => h.u.id === R.paketId) : null;
    if (!hasil.length) return null;
    if (detail) {
      const rows = barisTampil(detail);
      return {
        judul: 'Latihan Siswa - ' + bersihJudul(detail.u.judul), nama: 'latihan-' + bersihNama(bersihJudul(detail.u.judul)) + (R.kelas ? '-kelas-' + bersihNama(R.kelas) : ''), landscape: true,
        info: [['Paket latihan', detail.u.grup + ' - ' + bersihJudul(detail.u.judul)], ['Kelas', R.kelas || 'Seluruh kelas'], ['Ditampilkan', rows.length + ' dari ' + detail.berhak + ' siswa  |  ' + detail.berlatih + ' sudah berlatih  |  ' + detail.percobaan + ' percobaan'], ['Catatan', 'Nilai latihan dihitung di HP siswa (indikatif), bukan nilai resmi.']],
        cols: [['No', 9, 'c'], ['Nama Siswa', 58], ['Kelas', 16], ['Percobaan', 18, 'c'], ['Pertama', 16, 'c'], ['Terakhir', 16, 'c'], ['Terbaik', 16, 'c'], ['Tren', 24], ['Terakhir Berlatih', 36], ['Pelanggaran', 20, 'c'], ['Perhatian', 44]],
        baris: rows.map((b, i) => [String(i + 1), b.s.nama, b.kelas, String(b.n), fmt(b.pertama), fmt(b.terakhir), fmt(b.terbaik), b.n ? (b.tren ? b.tren.label : '1 percobaan') : 'Belum berlatih', b.n ? fmtWaktu(b.waktuAkhir) : '-', String(b.pel), b.flags.join(', ') || '-']),
        lebarExcel: [5, 30, 9, 11, 10, 10, 10, 14, 22, 12, 40],
        excelHead: ['No', 'Nama Siswa', 'Kelas', 'Percobaan', 'Nilai Pertama', 'Nilai Terakhir', 'Nilai Terbaik', 'Tren', 'Terakhir Berlatih', 'Total Pelanggaran', 'Perhatian']
      };
    }
    return {
      judul: 'Latihan Siswa - Ringkasan Paket', nama: 'latihan-ringkasan-paket' + (R.kelas ? '-kelas-' + bersihNama(R.kelas) : ''), landscape: true,
      info: [['Kelas', R.kelas || 'Seluruh kelas'], ['Jumlah paket', String(hasil.length)], ['Catatan', 'Nilai latihan dihitung di HP siswa (indikatif), bukan nilai resmi.']],
      cols: [['No', 9, 'c'], ['Paket Latihan', 72], ['Soal', 14, 'c'], ['Berhak', 17, 'c'], ['Berlatih', 17, 'c'], ['Partisipasi', 20, 'c'], ['Percobaan', 19, 'c'], ['Rata-rata', 18, 'c'], ['Kenaikan', 18, 'c'], ['Naik/Turun/Naik-turun', 38, 'c'], ['Perhatian', 21, 'c']],
      baris: hasil.map((h, i) => [String(i + 1), bersihJudul(h.u.judul) + ' (' + h.u.grup + ')', String(h.u.jumlahSoal), String(h.berhak), String(h.berlatih), pct(h.berlatih, h.berhak) + '%', String(h.percobaan), h.berlatih ? fmt(h.rataNilai) : '-', fmtSel(h.rataNaik), h.naik + ' / ' + h.turun + ' / ' + h.fluktuatif, String(h.perhatian)]),
      lebarExcel: [5, 40, 8, 9, 9, 12, 11, 11, 11, 24, 11],
      excelHead: ['No', 'Paket Latihan', 'Soal', 'Siswa Berhak', 'Sudah Berlatih', 'Partisipasi', 'Percobaan', 'Rata-rata Nilai', 'Rata-rata Kenaikan', 'Naik / Turun / Naik-turun', 'Perlu Perhatian']
    };
  }
  async function unduhExcel() {
    const t = susunan(); if (!t) { toast('Belum ada data latihan untuk diunduh.', 'error'); return; }
    if (!t.baris.length) { toast('Tidak ada baris pada pilihan ini untuk diunduh.', 'error'); return; }
    const ok = await unduhXlsxRapi_(t.nama + '.xlsx', 'Latihan Siswa', t.excelHead, t.baris, t.lebarExcel);
    if (ok) toast('Excel berhasil diunduh (' + t.baris.length + ' baris).', 'success');
  }
  async function unduhPdf() {
    const t = susunan(); if (!t) { toast('Belum ada data latihan untuk diunduh.', 'error'); return; }
    if (!t.baris.length) { toast('Tidak ada baris pada pilihan ini untuk diunduh.', 'error'); return; }
    try { await muatPustaka_('jspdf'); } catch (e) { toast('Pustaka PDF tidak dapat dimuat. Memakai jendela cetak: pilih "Simpan sebagai PDF".', 'info'); cetakCadangan(t); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    const W = 297, H = 210, M = 12, ISI = W - 2 * M, LH = 4.2, PAD = 1.5;
    const { namaSekolah } = Guru._identitasSekolah_();
    const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const teks = (s, x, y, o) => doc.text(pdfTeks(s), x, y, o);
    let y = M;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(31, 42, 55); teks(namaSekolah, M, y + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(108, 117, 125); teks('Sistem Ujian Online (CBT)', M, y + 9);
    doc.setDrawColor(29, 79, 140); doc.setLineWidth(0.6); doc.line(M, y + 12, W - M, y + 12); y += 19;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(31, 42, 55); teks(t.judul, M, y); y += 6; doc.setFontSize(9);
    t.info.forEach(([k, v]) => { doc.setFont('helvetica', 'bold'); teks(k, M, y); doc.setFont('helvetica', 'normal'); const ls = doc.splitTextToSize(pdfTeks(': ' + v), ISI - 32); doc.text(ls, M + 32, y); y += LH * ls.length; });
    y += 3;
    const tot = t.cols.reduce((a, c) => a + c[1], 0), k = ISI / tot, cols = t.cols.map(c => ({ t: c[0], w: c[1] * k, a: c[2] }));
    const kepala = () => { doc.setFillColor(29, 79, 140); doc.rect(M, y, ISI, 7, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(255, 255, 255); let x = M; cols.forEach(c => { c.x = x; teks(c.t, c.a === 'c' ? x + c.w / 2 : x + PAD, y + 4.7, { align: c.a === 'c' ? 'center' : 'left' }); x += c.w; }); y += 7; };
    kepala();
    t.baris.forEach((b, i) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      const lines = b.map((v, ci) => doc.splitTextToSize(pdfTeks(v), cols[ci].w - 2 * PAD)), n = Math.max.apply(null, lines.map(l => l.length)), tinggi = n * LH + 2 * PAD - 0.6;
      if (y + tinggi > H - 14) { doc.addPage(); y = M; kepala(); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); }
      if (i % 2) { doc.setFillColor(249, 250, 252); doc.rect(M, y, ISI, tinggi, 'F'); }
      doc.setDrawColor(222, 226, 230); doc.setLineWidth(0.15); doc.line(M, y + tinggi, M + ISI, y + tinggi);
      doc.setTextColor(31, 42, 55);
      lines.forEach((ls, ci) => { const c = cols[ci]; ls.forEach((ln, li) => doc.text(ln, c.a === 'c' ? c.x + c.w / 2 : c.x + PAD, y + PAD + 2.8 + li * LH, { align: c.a === 'c' ? 'center' : 'left' })); });
      y += tinggi;
    });
    const hal = doc.getNumberOfPages();
    for (let i = 1; i <= hal; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(108, 117, 125); teks('Dicetak dari ' + namaSekolah + ' - ' + waktu, M, H - 7); teks('Halaman ' + i + ' dari ' + hal, W - M, H - 7, { align: 'right' }); }
    doc.save(t.nama + '.pdf');
    toast('PDF berhasil diunduh (' + t.baris.length + ' baris).', 'success');
  }
  function cetakCadangan(t) {
    const { namaSekolah, kop } = Guru._identitasSekolah_();
    const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const html = `${kop}<h2 class="cp-judul">${esc(t.judul)}</h2><p>${t.info.map(([a, b]) => `<b>${esc(a)}</b>: ${esc(b)}`).join('<br>')}</p><table class="pg-print"><thead><tr>${t.cols.map(c => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${t.baris.map(b => '<tr>' + b.map(v => `<td>${esc(v)}</td>`).join('') + '</tr>').join('')}</tbody></table><footer class="cp-foot"><span>Dicetak dari ${esc(namaSekolah)}</span><span>${esc(waktu)}</span></footer>`;
    Guru._cetakArea_(html, t.judul);
  }

  const buka = () => { if (!R.dimuat || Date.now() - R.waktu > 60000) muat(); else render(); };
  const _gantiTab = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) { _gantiTab.call(UI, tabId); if (tabId === 'tab-latihan-guru') buka(); };

  const kedaluwarsa = () => { R.waktu = 0; };
  function aturAkses(id) { const u = R.ujian.find(x => x.id === id); if (!u || typeof LatihanAkses === 'undefined') return; LatihanAkses.buka(id, { id: u.id, judul: u.judul, latihan: '1', latihan_target: u.target || '' }); }

  return { buka, muat, render, lihat, pilihKelas, pilihTampil, cabut, aturAkses, kedaluwarsa, unduhPdf, unduhExcel };
})();
