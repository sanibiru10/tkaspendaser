/* ============================================================================
   SOAL SERING SALAH — ANALISIS LATIHAN (portal guru) — v43z154 (tahap 2)
   Bagian dari halaman Latihan Siswa di Portal Guru (sejak v43z210 tidak lagi menu sendiri; dibuka lewat pengalih di halaman itu). Menampilkan, untuk satu paket latihan, soal mana yang paling sering salah:
   - Ringkasan: percobaan dianalisis, siswa terlibat, jumlah soal sangat sering / sering salah, rata-rata % belum benar.
   - Tabel soal: benar / sebagian / salah / kosong, % belum benar, kategori, siswa yang MASIH salah di percobaan terakhirnya,
     klik baris untuk melihat teks soal lengkap dan nama siswa tersebut.
   - Topik paling sering salah (bila soal punya Topik di Bank Soal).
   - Filter: paket, kelas, "semua percobaan" atau "percobaan terakhir tiap siswa", hanya soal sering salah, urutan. Unduh PDF dan Excel.
   ATURAN
   * Sumber data: rincian per soal tiap percobaan latihan (kolom status_soal di sheet RiwayatLatihan, mulai v43z153). Percobaan yang
     dikerjakan sebelum versi ini tidak punya rincian dan tidak ikut dihitung (jumlahnya ditampilkan di catatan).
   * "Belum benar" = salah + sebagian benar + kosong, dibagi percobaan yang dinilai. Soal uraian tanpa kunci (manual) tidak dihitung.
   * Kategori: >= 60% sangat sering salah, 30-59% sering salah, < 30% cukup aman (selaras batas sulit/mudah di Analisis Soal ujian).
   * Nilai latihan dinilai di HP siswa -> INDIKATIF untuk pembinaan/remedial, bukan nilai resmi. Tidak ada peringkat siswa.
   * Memakai aksi server getAnalisisLatihan (baru) + getDaftarSiswa. Dimuat SETELAH latihan-guru.js.
   ============================================================================ */
'use strict';
const AnalisisLatihan = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const kelasDari = (s) => String(s.kelas == null || String(s.kelas).trim() === '' ? '-' : s.kelas).trim();
  const urutKelas = (a, b) => a.localeCompare(b, 'id', { numeric: true });
  const bersihJudul = (j) => (typeof Latihan !== 'undefined' && Latihan.judulBersih) ? Latihan.judulBersih(j) : String(j || '');
  const BATAS_SANGAT = 60, BATAS_SERING = 30, DATA_SEDIKIT = 5, MAKS_NAMA_LAYAR = 60, MAKS_NAMA_EKSPOR = 25;
  const KAT = { sangat: { t: 'Sangat sering salah', w: '#b83b4f' }, sering: { t: 'Sering salah', w: '#b7791f' }, aman: { t: 'Cukup aman', w: '#2f855a' }, kosong: { t: 'Belum ada data', w: '#8a96a8' } };
  const TIPE = { pilihan_ganda: 'Pilihan Ganda', checkbox: 'Pilihan Ganda Kompleks', benar_salah: 'Benar / Salah', menjodohkan: 'Menjodohkan', uraian: 'Uraian', isian: 'Isian Singkat', isian_singkat: 'Isian Singkat' };
  const R = { guruId: null, ujian: [], siswa: [], coba: [], dimuat: false, memuat: false, waktu: 0, kelas: '', paketId: '', mode: 'semua', tampil: 'semua', urut: 'salah', buka: new Set() };

  // ---------------- gaya ----------------
  (function () {
    if (document.getElementById('analisis-latihan-css')) return;
    const st = document.createElement('style'); st.id = 'analisis-latihan-css';
    st.textContent = `
#guru-portal #sidebar-guru .nav-tab[data-tab="tab-analisis-latihan"] { --ic1: #fb7185; --ic2: #be123c; }
#guru-portal .main #tab-analisis-latihan .menu-hero .subtitle { max-width: none; width: 100%; }
#guru-portal .main #tab-analisis-latihan .menu-hero-teks { flex: 1 1 0; }
#guru-portal #tab-analisis-latihan { --al-gold: #e2b44a; --al-navy: #14284b; --al-line: #e7ecf4; --al-mut: #6b7d99; }

/* label & chip kelas */
#guru-portal #tab-analisis-latihan .al-label:not(#_) { display: flex; align-items: center; gap: .55rem; margin: .3rem 0 .55rem; font-size: .66rem; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: var(--al-mut); }
#guru-portal #tab-analisis-latihan .al-label:not(#_)::before { content: ''; width: 16px; height: 2px; border-radius: 2px; background: var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-chips:not(#_) { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 1rem; }
#guru-portal #tab-analisis-latihan .al-chip:not(#_):not(#__) {
  all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; min-height: 36px; padding: 0 1.05rem;
  border-radius: 999px; font: 600 .8rem/1 inherit; font-family: inherit; letter-spacing: .01em; color: #3d5278; background: #fff; border: 1px solid var(--al-line);
  transition: border-color .18s ease, color .18s ease, background .18s ease, box-shadow .18s ease;
}
#guru-portal #tab-analisis-latihan .al-chip:hover:not(.on):not(#_):not(#__) { color: var(--al-navy); border-color: var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-chip.on:not(#_):not(#__), #guru-portal #tab-analisis-latihan .al-chip.on:hover:not(#_):not(#__) { color: #fff; background: var(--al-navy); border-color: var(--al-navy); box-shadow: 0 8px 16px -10px rgba(20,40,75,.75); }
#guru-portal #tab-analisis-latihan .al-chip:focus-visible:not(#_):not(#__) { outline: 2px solid var(--al-gold); outline-offset: 2px; }

/* dropdown */
#guru-portal #tab-analisis-latihan .al-filter select:not(#_) {
  -webkit-appearance: none; appearance: none; cursor: pointer; min-height: 42px; max-width: 100%; padding: 0 2.4rem 0 1rem; border-radius: 12px;
  font-size: .84rem; font-weight: 600; color: var(--al-navy); background-color: #fff;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%238a99b3' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right .9rem center; background-size: 14px 14px;
  border: 1px solid var(--al-line); box-shadow: none; transition: border-color .18s ease, box-shadow .18s ease;
}
#guru-portal #tab-analisis-latihan .al-filter select:hover:not(#_) { border-color: var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-filter select:focus:not(#_) { outline: none; border-color: var(--al-navy); box-shadow: 0 0 0 3px rgba(20,40,75,.08); }
#guru-portal #tab-analisis-latihan .al-filter select option { font-weight: 500; color: var(--al-navy); background: #fff; }
#guru-portal #tab-analisis-latihan .filter-info { font-size: .78rem; font-weight: 600; color: var(--al-mut); padding: 0; background: none; }
#guru-portal #tab-analisis-latihan .filter-info:empty { display: none; }

/* kartu ringkasan */
#guru-portal #tab-analisis-latihan .al-stats:not(#_) { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 1rem; margin: 0 0 1.2rem; }
#guru-portal #tab-analisis-latihan .al-stat:not(#_) { position: relative; overflow: hidden; padding: 1.1rem 1.25rem; border-radius: 16px; background: #fff; border: 1px solid var(--al-line); box-shadow: 0 1px 2px rgba(18,42,82,.04), 0 16px 28px -24px rgba(18,42,82,.4); }
#guru-portal #tab-analisis-latihan .al-stat::before { content: none; }
#guru-portal #tab-analisis-latihan .al-stat b:not(#_) { display: block; font-family: var(--font-display, 'Poppins', sans-serif); font-size: 1.8rem; line-height: 1.15; font-weight: 700; letter-spacing: -.02em; color: var(--al-navy); }
#guru-portal #tab-analisis-latihan .al-stat span:not(#_) { display: inline-flex; align-items: center; gap: .45rem; margin-top: .35rem; font-size: .64rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--al-mut); }
#guru-portal #tab-analisis-latihan .al-stat span::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--st, var(--al-gold)); }
#guru-portal #tab-analisis-latihan .al-stat small { display: block; margin-top: .2rem; font-size: .74rem; color: #8a99b3; }

/* judul paket */
#guru-portal #tab-analisis-latihan .al-hd:not(#_) { display: flex; align-items: baseline; gap: .7rem; flex-wrap: wrap; margin: 0 0 1.1rem; }
#guru-portal #tab-analisis-latihan .al-hd h3:not(#_) { position: relative; margin: 0; padding-bottom: .55rem; font-size: 1.2rem; font-weight: 700; color: var(--al-navy); }
#guru-portal #tab-analisis-latihan .al-hd h3::after { content: ''; position: absolute; left: 0; bottom: 0; width: 36px; height: 2px; border-radius: 2px; background: var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-hd small { font-size: .78rem; color: var(--al-mut); }

/* topik */
#guru-portal #tab-analisis-latihan .al-topik:not(#_) { display: grid; gap: .7rem; margin: 0 0 1.2rem; padding: 1.1rem 1.25rem; border: 1px solid var(--al-line); border-radius: 16px; background: #fff; }
#guru-portal #tab-analisis-latihan .al-topik h4 { margin: 0 0 .1rem; font-size: .66rem; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: var(--al-mut); }
#guru-portal #tab-analisis-latihan .al-tr { display: grid; grid-template-columns: minmax(120px, 1.2fr) 3fr 56px; align-items: center; gap: .8rem; font-size: .82rem; color: #22344f; }
#guru-portal #tab-analisis-latihan .al-tr .nm { font-weight: 600; word-break: break-word; }
#guru-portal #tab-analisis-latihan .al-tr .nm small { margin-left: .3rem; font-weight: 500; color: #8a99b3; }
#guru-portal #tab-analisis-latihan .al-tr .pc { text-align: right; font-weight: 700; color: var(--al-navy); font-variant-numeric: tabular-nums; }
#guru-portal #tab-analisis-latihan .al-bar { height: 6px; border-radius: 99px; background: #edf1f7; overflow: hidden; }
#guru-portal #tab-analisis-latihan .al-bar i { display: block; height: 100%; border-radius: 99px; background: var(--b, #b83b4f); }

/* tabel */
#guru-portal #tab-analisis-latihan .al-scroll:not(#_) { overflow: auto; max-height: 72vh; border: 1px solid var(--al-line); border-radius: 18px; background: #fff; box-shadow: 0 1px 2px rgba(18,42,82,.04), 0 22px 38px -30px rgba(18,42,82,.45); scrollbar-width: thin; scrollbar-color: #d9c48a #f1f4f9; }
#guru-portal #tab-analisis-latihan table.al-tabel { width: 100%; border-collapse: separate; border-spacing: 0; font-size: .85rem; min-width: 920px; }
#guru-portal #tab-analisis-latihan table.al-tabel th:not(#_) { position: sticky; top: 0; z-index: 2; padding: .95rem .75rem; text-align: left; font-size: .64rem; font-weight: 700; letter-spacing: .13em; text-transform: uppercase; color: #5b6f8f; background: #fbfcfe; border-bottom: 2px solid var(--al-gold); }
#guru-portal #tab-analisis-latihan table.al-tabel td:not(#_) { padding: .85rem .75rem; vertical-align: middle; color: #22344f; background: #fff; border-bottom: 1px solid #eef2f7; transition: background .15s ease; }
#guru-portal #tab-analisis-latihan table.al-tabel tbody tr:last-child td:not(#_) { border-bottom: 0; }
#guru-portal #tab-analisis-latihan table.al-tabel tbody tr.al-baris { cursor: pointer; }
#guru-portal #tab-analisis-latihan table.al-tabel tbody tr.al-baris:hover td:not(#_) { background: #fffbf1; }
#guru-portal #tab-analisis-latihan table.al-tabel tbody tr.al-baris:hover td:first-child:not(#_) { box-shadow: inset 3px 0 0 var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-c { text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
#guru-portal #tab-analisis-latihan .al-nol { color: #c3cddb; font-weight: 400; }
#guru-portal #tab-analisis-latihan .al-no { color: var(--al-navy); font-weight: 700; }
#guru-portal #tab-analisis-latihan .al-soal { min-width: 280px; max-width: 460px; line-height: 1.5; font-weight: 500; }
#guru-portal #tab-analisis-latihan .al-soal .ket { display: flex; align-items: center; gap: .4rem; margin-top: .25rem; font-size: .72rem; font-weight: 500; color: #8a99b3; }
#guru-portal #tab-analisis-latihan .al-soal .ket i { font-size: .62rem; color: var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-pc { min-width: 120px; }
#guru-portal #tab-analisis-latihan .al-pc b { display: block; margin-bottom: .35rem; font-variant-numeric: tabular-nums; }
#guru-portal #tab-analisis-latihan .al-kat { display: inline-flex; align-items: center; gap: .45rem; font-size: .78rem; font-weight: 600; color: var(--t); white-space: nowrap; }
#guru-portal #tab-analisis-latihan .al-kat::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--t); }
#guru-portal #tab-analisis-latihan .al-sdk { display: block; margin-top: .2rem; font-size: .68rem; color: #9aa7ba; }

/* detail soal */
#guru-portal #tab-analisis-latihan tr.al-det td:not(#_) { padding: 1rem 1.2rem 1.2rem; background: #fffdf7; box-shadow: inset 3px 0 0 var(--al-gold); }
#guru-portal #tab-analisis-latihan .al-det-isi { display: grid; gap: .9rem; font-size: .86rem; line-height: 1.6; color: #22344f; }
#guru-portal #tab-analisis-latihan .al-dl { margin-bottom: .25rem; font-size: .64rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--al-mut); }
#guru-portal #tab-analisis-latihan .al-nama { display: inline-block; margin: .15rem .35rem .15rem 0; padding: .2rem .7rem; border-radius: 999px; font-size: .76rem; font-weight: 600; color: var(--al-navy); background: #f1f4f9; border: 1px solid #e3e9f2; }
#guru-portal #tab-analisis-latihan .al-nama em { font-style: normal; font-weight: 500; color: #8a99b3; }

/* kosong & catatan */
#guru-portal #tab-analisis-latihan .al-kosong { text-align: center; padding: 2rem 1rem; font-weight: 500; line-height: 1.7; color: var(--al-mut); }
#guru-portal #tab-analisis-latihan .al-catatan:not(#_) { margin: 1.1rem 0 0; padding: .1rem 0 .1rem .9rem; border: 0; border-left: 2px solid var(--al-gold); border-radius: 0; background: none; font-size: .78rem; line-height: 1.65; color: var(--al-mut); }
#guru-portal #tab-analisis-latihan .al-catatan b { color: #3d5278; font-weight: 700; }
#guru-portal #tab-analisis-latihan .al-filter { margin-bottom: 0; }
@media (max-width: 560px) { #guru-portal #tab-analisis-latihan .al-filter select:not(#_) { width: 100%; flex: 1 1 100%; } #tab-analisis-latihan .al-tr { grid-template-columns: 1fr 56px; } #tab-analisis-latihan .al-tr .al-bar { grid-column: 1 / -1; order: 3; } }`;
    document.head.appendChild(st);
  })();

  // ---------------- data ----------------
  async function muatDasar() {
    const [ra, rs] = await Promise.all([api('getAnalisisLatihan', { guruId: state.user.id }), api('getDaftarSiswa', { tanpaFoto: true })]);
    if (!ra || !ra.ok) throw new Error((ra && /tidak dikenal/i.test(ra.error || '')) ? 'Menu Soal Sering Salah belum aktif di server. Hubungi admin untuk men-deploy ulang fungsi cbt-api.' : ((ra && ra.error) || 'Gagal memuat data analisis latihan.'));
    if (!rs || !rs.ok) throw new Error((rs && rs.error) || 'Gagal memuat daftar siswa.');
    const angka = (u) => parseFloat((String(u.grup).match(/\d+/) || [1e9])[0]);
    R.ujian = (ra.ujian || []).slice().sort((a, b) => (angka(a) - angka(b)) || String(a.judul).localeCompare(String(b.judul), 'id', { numeric: true }));
    R.coba = ra.percobaan || []; R.siswa = rs.data || [];
    if (R.paketId && !R.ujian.some(u => u.id === R.paketId)) R.paketId = '';
    if (!R.paketId && R.ujian.length) R.paketId = R.ujian[0].id;
  }
  async function muat(tombol) {
    if (R.memuat) return false;
    if (typeof state === 'undefined' || !state.user || state.user.role === 'siswa') return false;
    R.memuat = true;
    const btn = (tombol && tombol.classList) ? tombol : $('al-segarkan');
    if (btn) { btn.classList.add('sedang'); btn.setAttribute('aria-busy', 'true'); }
    let ok = true;
    try {
      if (R.guruId !== state.user.id) { R.guruId = state.user.id; R.dimuat = false; R.kelas = ''; R.paketId = ''; R.buka = new Set(); }
      await muatDasar();
      R.dimuat = true; R.waktu = Date.now();
      render();
    } catch (e) {
      ok = false;
      if (!R.dimuat) { const c = $('al-isi'); if (c) c.innerHTML = `<div class="al-kosong">${esc((e && e.message) || 'Gagal memuat.')}</div>`; }
      else toast('Gagal memperbarui Soal Sering Salah. Data sebelumnya tetap ditampilkan.', 'error');
    } finally { R.memuat = false; if (btn) { btn.classList.remove('sedang'); btn.removeAttribute('aria-busy'); } }
    try { Guru.tandaiDiperbarui_('tab-analisis-latihan', !ok); } catch (e) { /* abaikan */ }
    return ok;
  }

  // ---------------- hitung ----------------
  const teksPolos = (html) => {
    let t = '';
    try { t = (new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent || ''); } catch (e) { t = String(html || '').replace(/<[^>]*>/g, ' '); }
    t = t.replace(/\s+/g, ' ').trim();
    if (/<img/i.test(String(html || ''))) t = (t ? t + ' ' : '') + '[gambar]';
    return t || '(soal tanpa teks)';
  };
  const potong = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  const katDari = (pct, dinilai) => (!dinilai ? 'kosong' : pct >= BATAS_SANGAT ? 'sangat' : pct >= BATAS_SERING ? 'sering' : 'aman');
  function olah() {
    const u = R.ujian.find(x => x.id === R.paketId); if (!u) return null;
    const peta = new Map(R.siswa.map(s => [String(s.id), s]));
    const per = new Map();
    R.coba.forEach(c => {
      if (c.u !== u.id) return; const s = peta.get(String(c.s)); if (!s) return;
      if (R.kelas && kelasDari(s) !== R.kelas) return;
      if (!per.has(c.s)) per.set(c.s, []); per.get(c.s).push(c);
    });
    const terakhir = [], semua = [];
    per.forEach(rows => { rows.sort((a, b) => String(a.w).localeCompare(String(b.w))); terakhir.push(rows[rows.length - 1]); rows.forEach(r => semua.push(r)); });
    const dipakai = R.mode === 'terakhir' ? terakhir : semua;
    const soal = u.soal.map((q, i) => {
      const h = { b: 0, p: 0, s: 0, k: 0, m: 0 };
      dipakai.forEach(c => { const k = c.c.charAt(i); if (h[k] !== undefined) h[k]++; });
      const masih = [];
      terakhir.forEach(c => { const k = c.c.charAt(i); if (k === 's' || k === 'p' || k === 'k') masih.push(peta.get(String(c.s))); });
      masih.sort((a, b) => urutKelas(kelasDari(a), kelasDari(b)) || String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
      const dinilai = h.b + h.p + h.s + h.k, belum = h.p + h.s + h.k, pct = dinilai ? belum / dinilai * 100 : null;
      return Object.assign({ q, i, dinilai, belum, pct, kat: katDari(pct, dinilai), masih }, h);
    });
    let tampil = soal.slice();
    if (R.tampil === 'sering') tampil = tampil.filter(x => x.pct !== null && x.pct >= BATAS_SERING);
    tampil.sort(R.urut === 'nomor' ? ((a, b) => a.q.nomor - b.q.nomor) : ((a, b) => ((b.pct == null ? -1 : b.pct) - (a.pct == null ? -1 : a.pct)) || (b.dinilai - a.dinilai) || (a.q.nomor - b.q.nomor)));
    const totD = soal.reduce((a, x) => a + x.dinilai, 0), totB = soal.reduce((a, x) => a + x.belum, 0);
    const topik = new Map();
    soal.forEach(x => { const t = x.q.topik; if (!t || !x.dinilai) return; const o = topik.get(t) || { t, dinilai: 0, belum: 0, n: 0 }; o.dinilai += x.dinilai; o.belum += x.belum; o.n++; topik.set(t, o); });
    return { u, soal, tampil, percobaan: dipakai.length, siswa: per.size, sangat: soal.filter(x => x.kat === 'sangat').length, sering: soal.filter(x => x.kat === 'sering').length,
      rataBelum: totD ? totB / totD * 100 : null, topik: [...topik.values()].map(o => Object.assign(o, { pct: o.dinilai ? o.belum / o.dinilai * 100 : 0 })).sort((a, b) => b.pct - a.pct) };
  }
  const fmtPct = (n) => (n == null || isNaN(n)) ? '-' : (Math.round(n * 10) / 10).toLocaleString('id-ID') + '%';
  const namaDaftar = (arr, maks) => { const t = arr.slice(0, maks).map(s => String(s.nama || '-') + ' (' + kelasDari(s) + ')'); return t.join(', ') + (arr.length > maks ? ' dan ' + (arr.length - maks) + ' lainnya' : ''); };

  // ---------------- tampilan ----------------
  function isiFilter() {
    const w = $('al-chips-kelas'); if (w) {
      const ks = [...new Set(R.siswa.map(kelasDari))].sort(urutKelas);
      w.innerHTML = [['', 'Semua Kelas']].concat(ks.map(k => [k, k])).map(([v, t]) => `<button type="button" class="al-chip${R.kelas === v ? ' on' : ''}" data-v="${esc(v)}" onclick="AnalisisLatihan.pilihKelas(this.dataset.v)">${esc(t)}</button>`).join('');
    }
    const sp = $('al-paket'); if (sp) { sp.innerHTML = R.ujian.map(u => `<option value="${esc(u.id)}">${esc(u.grup)} · ${esc(bersihJudul(u.judul))}</option>`).join(''); sp.value = R.paketId; }
    const m = $('al-mode'); if (m) m.value = R.mode; const t = $('al-tampil'); if (t) t.value = R.tampil; const o = $('al-urut'); if (o) o.value = R.urut;
  }
  const kartuStat = (warna, n, t, ket) => `<div class="al-stat" style="--st:${warna}"><b>${n}</b><span>${esc(t)}</span>${ket ? `<small>${esc(ket)}</small>` : ''}</div>`;
  function render() {
    if (!$('al-isi')) return;
    isiFilter();
    const f = $('al-filter'); if (f) f.classList.toggle('hidden', !R.ujian.length);
    if (!R.ujian.length) { $('al-stats').innerHTML = ''; $('al-isi').innerHTML = '<div class="al-kosong">Belum ada paket latihan.<br><small>Buka menu Kelola Ujian, lalu tekan <b>Jadikan Latihan Siswa</b> pada ujian yang sudah selesai.</small></div>'; const i0 = $('al-info'); if (i0) i0.textContent = ''; return; }
    const h = olah(); if (!h) return;
    const info = $('al-info'); if (info) info.textContent = h.tampil.length + ' dari ' + h.soal.length + ' soal ditampilkan';
    $('al-stats').innerHTML = kartuStat('#1f5fa8', h.percobaan, 'Percobaan Dianalisis', h.siswa + ' siswa · ' + (R.mode === 'terakhir' ? 'percobaan terakhir' : 'semua percobaan')) +
      kartuStat('#b83b4f', h.sangat, 'Sangat Sering Salah', '≥ ' + BATAS_SANGAT + '% belum benar') + kartuStat('#b7791f', h.sering, 'Sering Salah', BATAS_SERING + '–' + (BATAS_SANGAT - 1) + '% belum benar') +
      kartuStat('#e2b44a', fmtPct(h.rataBelum), 'Rata-rata Belum Benar', 'seluruh soal paket');
    const tanpa = h.u.tanpaRincian || 0, dengan = h.u.denganRincian || 0;
    let isi = `<div class="al-hd"><h3>${esc(bersihJudul(h.u.judul))}</h3><small>${esc(h.u.grup)} · ${h.u.soal.length} soal · ${R.kelas || 'Seluruh kelas'}</small></div>`;
    if (!h.percobaan) {
      isi += `<div class="al-kosong">${dengan || tanpa ? 'Belum ada percobaan dengan rincian per soal' + (R.kelas ? ' untuk kelas ini' : '') + '.' : 'Belum ada siswa yang berlatih pada paket ini.'}<br><small>Rincian per soal baru tercatat sejak versi ini, jadi percobaan lama tidak ikut dihitung. Rincian muncul setelah siswa mengerjakan latihan ini lagi.</small></div>`;
    } else {
      isi += htmlTopik(h) + htmlTabel(h);
    }
    isi += `<div class="al-catatan"><b>Catatan:</b> rincian per soal tersedia untuk <b>${dengan}</b> percobaan${tanpa ? `, sedangkan <b>${tanpa}</b> percobaan lama (sebelum menu ini ada) tidak punya rincian sehingga tidak dihitung` : ''}. <b>Belum benar</b> = salah + sebagian benar + kosong. Nilai latihan dihitung di HP siswa, jadi hasil ini <b>indikatif untuk pembinaan dan remedial</b>, bukan nilai resmi.</div>`;
    $('al-isi').innerHTML = isi;
  }
  function htmlTopik(h) {
    if (!h.topik.length) return '';
    const bar = (x) => { const k = x.pct >= BATAS_SANGAT ? KAT.sangat.w : x.pct >= BATAS_SERING ? KAT.sering.w : KAT.aman.w; return `<div class="al-tr"><span class="nm">${esc(x.t)}<small>${x.n} soal</small></span><div class="al-bar"><i style="width:${Math.min(100, x.pct)}%;--b:${k}"></i></div><span class="pc">${fmtPct(x.pct)}</span></div>`; };
    return `<div class="al-topik"><h4>Topik paling sering salah</h4>${h.topik.slice(0, 6).map(bar).join('')}</div>`;
  }
  const sel = (n) => `<td class="al-c${n ? '' : ' al-nol'}">${n}</td>`;
  function htmlTabel(h) {
    if (!h.tampil.length) return '<div class="al-kosong">✓ Tidak ada soal yang sering salah pada pilihan ini.</div>';
    const tr = h.tampil.map(x => {
      const k = KAT[x.kat], buka = R.buka.has(x.q.id), teks = teksPolos(x.q.pertanyaan), warna = x.pct == null ? '#9aa7ba' : k.w;
      const baris = `<tr class="al-baris" data-id="${esc(x.q.id)}" onclick="AnalisisLatihan.ganti(this.dataset.id)" title="Klik untuk melihat detail soal"><td class="al-c al-no">${x.q.nomor}</td><td class="al-soal">${esc(potong(teks, 150))}<span class="ket"><i class="fa-solid ${buka ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>${esc(TIPE[x.q.tipe] || String(x.q.tipe).replace(/_/g, ' '))}${x.q.topik ? ' · ' + esc(x.q.topik) : ''}</span></td>` +
        `${sel(x.dinilai)}${sel(x.b)}${sel(x.p)}${sel(x.s)}${sel(x.k)}` +
        `<td class="al-pc"><b style="color:${warna}">${fmtPct(x.pct)}</b><div class="al-bar"><i style="width:${x.pct == null ? 0 : Math.min(100, x.pct)}%;--b:${warna}"></i></div></td>` +
        `${sel(x.masih.length)}<td><span class="al-kat" style="--t:${k.w}">${k.t}</span>${x.dinilai > 0 && x.dinilai < DATA_SEDIKIT ? '<span class="al-sdk">data masih sedikit</span>' : ''}</td></tr>`;
      const det = buka ? `<tr class="al-det"><td colspan="10"><div class="al-det-isi"><div><div class="al-dl">Soal no. ${x.q.nomor} · bobot ${esc(x.q.bobot)}</div>${esc(potong(teks, 900))}</div><div><div class="al-dl">Masih salah di percobaan terakhir (${x.masih.length} siswa)</div>${x.masih.length ? x.masih.slice(0, MAKS_NAMA_LAYAR).map(s => `<span class="al-nama">${esc(s.nama || '-')} <em>${esc(kelasDari(s))}</em></span>`).join('') + (x.masih.length > MAKS_NAMA_LAYAR ? `<span class="al-nama"><em>+${x.masih.length - MAKS_NAMA_LAYAR} lainnya</em></span>` : '') : '<span style="color:#2f855a;font-weight:600">Tidak ada, semua siswa yang berlatih sudah benar di percobaan terakhir.</span>'}</div></div></td></tr>` : '';
      return baris + det;
    }).join('');
    return `<div class="al-scroll"><table class="al-tabel"><thead><tr><th class="al-c">No</th><th>Soal</th><th class="al-c">Dinilai</th><th class="al-c">Benar</th><th class="al-c">Sebagian</th><th class="al-c">Salah</th><th class="al-c">Kosong</th><th>Belum Benar</th><th class="al-c">Masih Salah</th><th>Kategori</th></tr></thead><tbody>${tr}</tbody></table></div>`;
  }
  function ganti(id) { id = String(id || ''); if (R.buka.has(id)) R.buka.delete(id); else R.buka.add(id); const sc = document.querySelector('#tab-analisis-latihan .al-scroll'), y = sc ? sc.scrollTop : 0; render(); const sc2 = document.querySelector('#tab-analisis-latihan .al-scroll'); if (sc2) sc2.scrollTop = y; }
  function pilihPaket(v) { R.paketId = String(v || ''); R.buka = new Set(); render(); }
  function pilihKelas(v) { R.kelas = String(v || ''); render(); }
  function pilihMode(v) { R.mode = v === 'terakhir' ? 'terakhir' : 'semua'; render(); }
  function pilihTampil(v) { R.tampil = v === 'sering' ? 'sering' : 'semua'; render(); }
  function pilihUrut(v) { R.urut = v === 'nomor' ? 'nomor' : 'salah'; render(); }

  // ---------------- ekspor ----------------
  const bersihNama = (t) => String(t).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').trim().slice(0, 40);
  const pdfTeks = (s) => String(s == null ? '' : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '?');
  function susunan() {
    const h = olah(); if (!h) return null;
    const baris = h.tampil.map(x => [String(x.q.nomor), potong(teksPolos(x.q.pertanyaan), 220), x.q.topik || '-', String(x.dinilai), String(x.b), String(x.p), String(x.s), String(x.k), fmtPct(x.pct), String(x.masih.length), KAT[x.kat].t, x.masih.length ? namaDaftar(x.masih, MAKS_NAMA_EKSPOR) : '-']);
    return {
      judul: 'Soal Sering Salah - ' + bersihJudul(h.u.judul), nama: 'soal-sering-salah-' + bersihNama(bersihJudul(h.u.judul)) + (R.kelas ? '-kelas-' + bersihNama(R.kelas) : ''),
      info: [['Paket latihan', h.u.grup + ' - ' + bersihJudul(h.u.judul)], ['Kelas', R.kelas || 'Seluruh kelas'], ['Dasar hitung', (R.mode === 'terakhir' ? 'Percobaan terakhir tiap siswa' : 'Semua percobaan') + '  |  ' + h.percobaan + ' percobaan, ' + h.siswa + ' siswa'], ['Ditampilkan', h.tampil.length + ' dari ' + h.soal.length + ' soal'], ['Catatan', 'Belum benar = salah + sebagian + kosong. Nilai latihan dihitung di HP siswa (indikatif), bukan nilai resmi.']],
      cols: [['No', 9, 'c'], ['Soal', 80], ['Topik', 24], ['Dinilai', 15, 'c'], ['Benar', 14, 'c'], ['Sebagian', 16, 'c'], ['Salah', 14, 'c'], ['Kosong', 15, 'c'], ['Belum Benar', 20, 'c'], ['Masih Salah', 17, 'c'], ['Kategori', 26], ['Siswa Masih Salah', 56]],
      baris, lebarExcel: [5, 60, 18, 9, 8, 10, 8, 9, 13, 12, 20, 60],
      excelHead: ['No', 'Soal', 'Topik', 'Dinilai', 'Benar', 'Sebagian Benar', 'Salah', 'Kosong', '% Belum Benar', 'Siswa Masih Salah (jumlah)', 'Kategori', 'Siswa Masih Salah (nama)']
    };
  }
  async function unduhExcel() {
    const t = susunan(); if (!t) { toast('Belum ada data latihan untuk diunduh.', 'error'); return; }
    if (!t.baris.length) { toast('Tidak ada baris pada pilihan ini untuk diunduh.', 'error'); return; }
    const ok = await unduhXlsxRapi_(t.nama + '.xlsx', 'Soal Sering Salah', t.excelHead, t.baris, t.lebarExcel);
    if (ok) toast('Excel berhasil diunduh (' + t.baris.length + ' soal).', 'success');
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
    const kepala = () => { doc.setFillColor(29, 79, 140); doc.rect(M, y, ISI, 7, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(255, 255, 255); let x = M; cols.forEach(c => { c.x = x; teks(c.t, c.a === 'c' ? x + c.w / 2 : x + PAD, y + 4.7, { align: c.a === 'c' ? 'center' : 'left' }); x += c.w; }); y += 7; };
    kepala();
    t.baris.forEach((b, i) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      const lines = b.map((v, ci) => doc.splitTextToSize(pdfTeks(v), cols[ci].w - 2 * PAD)), n = Math.max.apply(null, lines.map(l => l.length)), tinggi = n * LH + 2 * PAD - 0.6;
      if (y + tinggi > H - 14) { doc.addPage(); y = M; kepala(); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); }
      if (i % 2) { doc.setFillColor(249, 250, 252); doc.rect(M, y, ISI, tinggi, 'F'); }
      doc.setDrawColor(222, 226, 230); doc.setLineWidth(0.15); doc.line(M, y + tinggi, M + ISI, y + tinggi);
      doc.setTextColor(31, 42, 55);
      lines.forEach((ls, ci) => { const c = cols[ci]; ls.forEach((ln, li) => doc.text(ln, c.a === 'c' ? c.x + c.w / 2 : c.x + PAD, y + PAD + 2.8 + li * LH, { align: c.a === 'c' ? 'center' : 'left' })); });
      y += tinggi;
    });
    const hal = doc.getNumberOfPages();
    for (let i = 1; i <= hal; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(108, 117, 125); teks('Dicetak dari ' + namaSekolah + ' - ' + waktu, M, H - 7); teks('Halaman ' + i + ' dari ' + hal, W - M, H - 7, { align: 'right' }); }
    doc.save(t.nama + '.pdf');
    toast('PDF berhasil diunduh (' + t.baris.length + ' soal).', 'success');
  }
  function cetakCadangan(t) {
    const { namaSekolah, kop } = Guru._identitasSekolah_();
    const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const html = `${kop}<h2 class="cp-judul">${esc(t.judul)}</h2><p>${t.info.map(([a, b]) => `<b>${esc(a)}</b>: ${esc(b)}`).join('<br>')}</p><table class="pg-print"><thead><tr>${t.cols.map(c => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${t.baris.map(b => '<tr>' + b.map(v => `<td>${esc(v)}</td>`).join('') + '</tr>').join('')}</tbody></table><footer class="cp-foot"><span>Dicetak dari ${esc(namaSekolah)}</span><span>${esc(waktu)}</span></footer>`;
    Guru._cetakArea_(html, t.judul);
  }

  const buka = () => { if (!R.dimuat || Date.now() - R.waktu > 60000) muat(); else render(); };
  const _gantiTab = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) {
    _gantiTab.call(UI, tabId);
    if (tabId === 'tab-analisis-latihan') {
      // v43z210: menu ini kini bagian dari halaman Latihan Siswa (tombol menu samping sudah dihapus),
      // jadi yang disorot di menu samping dan judul top bar HP adalah "Latihan Siswa".
      document.querySelectorAll('#guru-portal .nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'tab-latihan-guru'));
      const jd = document.getElementById('mobile-title-guru'); if (jd) jd.textContent = 'Latihan Siswa';
      buka();
    }
  };

  return { buka, muat, render, ganti, pilihPaket, pilihKelas, pilihMode, pilihTampil, pilihUrut, unduhPdf, unduhExcel };
})();
