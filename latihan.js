/* ============================================================================
   MENU LATIHAN SISWA (v43z150; tampilan HP dirapikan v43z155; ikon info v43z156; berlaku di semua ukuran layar v43z157)
   - Guru menandai ujian yang sudah selesai sebagai latihan (Kelola Ujian > "Jadikan Latihan Siswa").
   - Siswa yang pernah menyelesaikan ujian itu melihatnya di Portal Siswa > Latihan, TANPA survei (Sulingjar / Survei Karakter),
     dan boleh mengerjakannya berulang kali. Layar soal, penilaian, dan pembahasan sama dengan ujian.
   - Latihan dikerjakan dan dinilai DI PERANGKAT SISWA (mesin: LocalBackend.latihanRoute di app.js). Anti-curang aktif, tetapi
     pelanggaran tidak memblokir. Setelah selesai, RINGKASAN percobaan (nilai, benar/salah, durasi, pelanggaran) disimpan di
     sheet RiwayatLatihan (v43z151) lewat antrean latar belakang yang dicoba ulang bila gagal. Riwayat ini hanya untuk evaluasi
     siswa: tidak masuk Rekap Nilai, Leaderboard, Riwayat Simulasi, maupun Grafik Perkembangan ujian.
   - Dimuat SETELAH portal-siswa.js dan survei.js.
   ============================================================================ */
'use strict';
const Latihan = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const NAMA = { literasi: 'Literasi', numerasi: 'Numerasi', lainnya: 'Mapel Lain' };
  const IKON = { literasi: 'fa-book-open', numerasi: 'fa-calculator', lainnya: 'fa-layer-group' };
  const WARNA = { literasi: '#2563eb', numerasi: '#ea580c', lainnya: '#7c3aed' };
  const URUT_JENIS = { literasi: 0, numerasi: 1, lainnya: 2 };
  let daftar = null, galat = '', muatBerjalan = false, mulaiBerjalan = false, wadah = null, terakhirId = '', pemilik = '', tab = 'paket', riwayat = null, tRiwayat = 0, riwayatBerjalan = false, kirimBerjalan = false;
  const KUNCI_ANTREAN = 'cbt_lat_antrean';
  const WARNA_SERI = ['#2563eb', '#ea580c', '#198754', '#7c3aed', '#d6455d', '#0891b2', '#b45309', '#475569'];

  // ---------------- gaya ----------------
  (function () {
    if (document.getElementById('latihan-css')) return;
    const st = document.createElement('style'); st.id = 'latihan-css';
    st.textContent = `
#sw-screen.am-scope .sw-nav button[data-v="latihan"]:not(#_) { --ic1: #2dd4bf; --ic2: #0f766e; }

#lat-tip { position: fixed; z-index: 2147483000; box-sizing: border-box; padding: .8rem .95rem; border-radius: 14px; background: #fffdf8; border: 1px solid #e3d3a4; box-shadow: 0 18px 38px -14px rgba(11,47,95,.45), 0 2px 8px rgba(11,47,95,.08); color: #3b4a63; font: 400 12.5px/1.65 'Poppins', sans-serif; opacity: 0; visibility: hidden; transform: translateY(-4px); transition: opacity .16s ease, transform .16s ease, visibility .16s; pointer-events: none; }
#lat-tip.on { opacity: 1; visibility: visible; transform: none; pointer-events: auto; }
#lat-tip b, #lat-tip strong { color: #14284b; font-weight: 600; }
#sw-screen .lat-ib, #sw-screen .lat-info-r { display: none; }
#sw-screen .lat-i { all: unset; box-sizing: border-box; cursor: pointer; flex: 0 0 auto; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; border: 1px solid #d4af5a; background: #fffdf8; color: #a8842c; font: italic 700 13px/1 'Playfair Display', Georgia, serif; -webkit-tap-highlight-color: transparent; transition: background .15s, color .15s; }
#sw-screen .lat-i:hover, #sw-screen .lat-i[aria-expanded="true"] { background: #14284b; color: #f1d58a; border-color: #14284b; }
#sw-screen .lat-i:focus-visible { outline: 2px solid rgba(201,162,74,.6); outline-offset: 2px; }
#sw-screen .lat-info { display: flex; gap: .7rem; align-items: flex-start; padding: .8rem 1rem; border-radius: 12px; background: #ecfdf5; border: 1px solid #b7ebd0; color: #14532d; font-size: 13px; line-height: 1.55; }
#sw-screen .lat-info i { margin-top: .15rem; color: #198754; }
#sw-screen .lat-grup { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 1rem; }
#sw-screen .lat-kartu { overflow: hidden; }
#sw-screen .lat-kartu .sw-tc-h b { font-size: 1rem; }
#sw-screen .lat-bd { display: grid; gap: .65rem; padding: .8rem 1rem 1rem; }
#sw-screen .lat-baris { display: flex; align-items: center; gap: .75rem; padding: .65rem .75rem; border: 1px solid #e8ecf1; border-radius: 12px; background: #fff; }
#sw-screen .lat-baris .lat-ri { width: 38px; height: 38px; flex: 0 0 auto; border-radius: 10px; display: grid; place-items: center; color: #fff; background: var(--c, #326698); font-size: .95rem; }
#sw-screen .lat-baris .lat-rt { flex: 1 1 auto; min-width: 0; }
#sw-screen .lat-baris .lat-rt b { display: block; font-size: .88rem; line-height: 1.3; color: #1f2a37; word-break: break-word; }
#sw-screen .lat-baris .lat-rt small { display: block; color: #6c757d; font-size: .74rem; line-height: 1.45; }
#sw-screen .lat-baris .sw-btn { flex: 0 0 auto; }
#sw-screen .lat-muat { padding: 1.6rem 1rem; text-align: center; color: #6c757d; font-size: 13px; }
#sw-screen .lat-muat i { display: block; font-size: 1.6rem; margin-bottom: .5rem; opacity: .5; }
@media (max-width: 520px) {
  #sw-screen .lat-grup { grid-template-columns: minmax(0, 1fr); }
  #sw-screen .lat-baris { flex-wrap: wrap; }
  #sw-screen .lat-baris .sw-btn { width: 100%; justify-content: center; }
}
#sw-screen .lat-tab { margin: 0; }
#sw-screen .lat-trow { display: flex; align-items: center; gap: .7rem; flex-wrap: wrap; padding: .6rem .8rem; border: 1px solid #e8ecf1; border-radius: 12px; background: #fff; border-left: 4px solid var(--c, #326698); }
#sw-screen .lat-trow b { font-size: .88rem; color: #1f2a37; flex: 1 1 160px; min-width: 0; word-break: break-word; }
#sw-screen .lat-trow small { color: #6c757d; font-size: .75rem; flex: 1 1 100%; }
#sw-screen .lat-grafik svg { display: block; width: 100%; height: auto; max-width: 100%; }
#sw-screen .lat-legend { display: flex; flex-wrap: wrap; gap: .4rem .9rem; margin: .6rem 0 0; font-size: 12.5px; color: #44505e; }
#sw-screen .lat-legend i { display: inline-block; width: 18px; height: 4px; border-radius: 2px; margin-right: .35rem; vertical-align: middle; background: var(--c); }
#sw-screen .lat-tunda { display: inline-block; margin-left: .35rem; padding: .05rem .5rem; border-radius: 999px; font-size: .68rem; font-weight: 700; background: #fff4de; color: #9a6a00; }
#sw-screen .lat-pel { color: #c0334a; font-weight: 700; }
#lat-hasil-extra { margin: 0 0 .9rem; padding: .85rem 1rem; border-radius: 14px; background: #ecfdf5; border: 1px solid #b7ebd0; color: #14532d; text-align: left; font-size: 13px; line-height: 1.55; }
#lat-hasil-extra b { display: block; margin-bottom: .15rem; }
#lat-hasil-extra .lat-aksi { display: grid; gap: .5rem; margin-top: .7rem; }
#lat-hasil-extra .lat-aksi button { width: 100%; margin: 0; }

/* ===== TAMPILAN HP: rapi, elegan, mewah, minimalis (v43z155) — hanya menu Latihan siswa, hanya layar <= 640px ===== */
@media (max-width: 640px) {
#sw-screen.am-scope .sw-konten:has(#sw-latihan) .sw-head:not(#_):not(#__) { padding: 14px 16px 16px; }
#sw-screen.am-scope .sw-konten:has(#sw-latihan) .sw-head p:not(#_):not(#__) { margin-top: .4rem; font-size: 12px; line-height: 1.6; color: rgba(255,255,255,.76); }
#sw-screen.am-scope .lat-root { --lt-navy: #14284b; --lt-gold: #c9a24a; --lt-line: #ece4d0; --lt-mut: #6b7d99; }
/* tab: kontrol segmen */
#sw-screen.am-scope .lat-root .lat-tab:not(#_):not(#__) { display: grid; grid-template-columns: 1fr 1fr; gap: 0; padding: 4px; margin: 0 0 1rem; border-radius: 999px; background: #f3f5f9; border: 1px solid #e6ebf3; }
#sw-screen.am-scope .lat-root .lat-tab .sw-chip:not(#_):not(#__) { display: flex; align-items: center; justify-content: center; text-align: center; min-height: 38px; padding: .4rem .5rem; border-radius: 999px; border: 1px solid transparent; background: transparent; box-shadow: none; transform: none; color: #5a6b86; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
#sw-screen.am-scope .lat-root .lat-tab .sw-chip > i:not(#_):not(#__) { color: #b08a2e; }
#sw-screen.am-scope .lat-root .lat-tab .sw-chip.on:not(#_):not(#__) { background: var(--lt-navy); border-color: var(--lt-navy); color: #fff; box-shadow: 0 8px 16px -10px rgba(11,47,95,.8); }
#sw-screen.am-scope .lat-root .lat-tab .sw-chip.on > i:not(#_):not(#__) { color: #e8c46a; }
/* catatan */
#sw-screen.am-scope .lat-root .lat-info:not(#_):not(#__) { display: block; padding: .8rem .95rem; border-radius: 14px; background: #fcfaf4; border: 1px solid #efe6cf; border-left: 3px solid #d4af5a; color: #4a5870; font-size: 12.5px; line-height: 1.7; }
#sw-screen.am-scope .lat-root .lat-info > i:not(#_) { display: none; }
#sw-screen.am-scope .lat-root .lat-info b:not(#_) { color: var(--lt-navy); font-weight: 600; }
/* kartu paket */
#sw-screen.am-scope .lat-root .lat-grup:not(#_) { gap: .9rem; }
#sw-screen.am-scope .lat-root .lat-kartu:not(#_):not(#__) { border: 1px solid var(--lt-line); border-radius: 20px; background: #fff; box-shadow: 0 16px 30px -24px rgba(11,47,95,.5); }
#sw-screen.am-scope .lat-root .lat-kartu .sw-tc-h:not(#_):not(#__) { padding: 1rem 1.1rem .8rem; background: #fff; border: 0; border-bottom: 1px solid #f1ead8; }
#sw-screen.am-scope .lat-root .lat-kartu .sw-tc-h::before, #sw-screen.am-scope .lat-root .lat-kartu .sw-tc-h::after { display: none; }
#sw-screen.am-scope .lat-root .lat-kartu .sw-tc-h b:not(#_):not(#__) { font-family: 'Playfair Display', Georgia, serif; font-size: 1.1rem; font-weight: 700; letter-spacing: 0; color: var(--lt-navy); background: none; -webkit-text-fill-color: var(--lt-navy); text-shadow: none; }
#sw-screen.am-scope .lat-root .lat-kartu .sw-tc-h small:not(#_):not(#__) { display: block; margin-top: .15rem; font-size: 10.5px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; color: #a8842c; }
#sw-screen.am-scope .lat-root .lat-bd:not(#_) { gap: 0; padding: .1rem 1.1rem .45rem; }
#sw-screen.am-scope .lat-root .lat-baris:not(#_):not(#__) { display: grid; grid-template-columns: 38px minmax(0, 1fr); column-gap: .85rem; row-gap: .7rem; align-items: center; padding: .95rem 0; border: 0; border-bottom: 1px solid #f3eee0; border-radius: 0; background: transparent; }
#sw-screen.am-scope .lat-root .lat-baris:last-child:not(#_):not(#__) { border-bottom: 0; }
#sw-screen.am-scope .lat-root .lat-baris .lat-ri:not(#_):not(#__) { width: 38px; height: 38px; border-radius: 50%; color: var(--c); background: color-mix(in srgb, var(--c) 8%, #fff); border: 1px solid color-mix(in srgb, var(--c) 24%, #fff); font-size: .86rem; }
#sw-screen.am-scope .lat-root .lat-baris .lat-rt b:not(#_) { font-size: .92rem; font-weight: 600; color: var(--lt-navy); }
#sw-screen.am-scope .lat-root .lat-baris .lat-rt small:not(#_) { margin-top: .1rem; font-size: .74rem; color: #7a879b; }
#sw-screen.am-scope .lat-root .lat-baris .sw-btn:not(#_):not(#__) { grid-column: 1 / -1; width: 100%; min-height: 42px; justify-content: center; border-radius: 999px; background: #fff; border: 1px solid #d4af5a; color: var(--lt-navy); font-size: 12.5px; font-weight: 600; letter-spacing: .04em; box-shadow: none; transform: none; }
#sw-screen.am-scope .lat-root .lat-baris .sw-btn:active:not(#_):not(#__) { background: #fbf6e6; }
#sw-screen.am-scope .lat-root .lat-baris .sw-btn > i:not(#_):not(#__) { color: #b08a2e; }
/* status kosong / memuat */
#sw-screen.am-scope .lat-root .sw-kosong:not(#_):not(#__), #sw-screen.am-scope .lat-root .lat-muat:not(#_):not(#__) { border: 1px dashed #e3d9bc; background: #fffdf8; box-shadow: none; border-radius: 18px; }
/* riwayat: ringkasan */
#sw-screen.am-scope .lat-root .sw-kpis:not(#_) { gap: .6rem; }
#sw-screen.am-scope .lat-root .sw-kpi:not(#_):not(#__) { flex-direction: column; align-items: flex-start; gap: .15rem; padding: .95rem 1rem .9rem; border-radius: 16px; border: 1px solid var(--lt-line); background: #fff; box-shadow: none; }
#sw-screen.am-scope .lat-root .sw-kpi:last-child:nth-child(odd):not(#_):not(#__) { grid-column: 1 / -1; }
#sw-screen.am-scope .lat-root .sw-kpi:not(#_):not(#__)::before { left: 1rem; right: auto; width: 26px; height: 2px; background: #d4af5a; border-radius: 0 0 2px 2px; }
#sw-screen.am-scope .lat-root .sw-kpi::after { display: none; }
#sw-screen.am-scope .lat-root .sw-kpi .sw-ki:not(#_):not(#__) { display: none; }
#sw-screen.am-scope .lat-root .sw-kpi small:not(#_):not(#__) { font-size: 10px; font-weight: 600; letter-spacing: .13em; text-transform: uppercase; color: #8a7a52; }
#sw-screen.am-scope .lat-root .sw-kpi b:not(#_):not(#__) { font-family: 'Playfair Display', Georgia, serif; font-size: 1.5rem; font-weight: 700; color: var(--lt-navy); }
#sw-screen.am-scope .lat-root .sw-kpi em:not(#_) { font-style: normal; font-size: .72rem; color: #7a879b; }
/* riwayat: panel */
#sw-screen.am-scope .lat-root .sw-panel:not(#_):not(#__) { padding: 1.05rem 1rem 1.1rem; border-radius: 18px; border: 1px solid var(--lt-line); background: #fff; box-shadow: 0 16px 30px -26px rgba(11,47,95,.5); }
#sw-screen.am-scope .lat-root .sw-panel::before { display: none; }
#sw-screen.am-scope .lat-root .sw-panel > .sw-ph:not(#_) { margin-bottom: .7rem; padding-bottom: .65rem; border-bottom: 1px solid #f3eee0; }
#sw-screen.am-scope .lat-root .sw-panel > .sw-ph h3:not(#_):not(#__) { font-family: 'Playfair Display', Georgia, serif; font-size: 1rem; font-weight: 700; color: var(--lt-navy); }
#sw-screen.am-scope .lat-root .sw-panel > .sw-ph h3:not(#_):not(#__)::before { display: none; }
#sw-screen.am-scope .lat-root .lat-legend:not(#_) { gap: .3rem .9rem; font-size: 11.5px; color: #5a6b86; }
#sw-screen.am-scope .lat-root .lat-trow:not(#_):not(#__) { display: block; padding: .8rem 0; border: 0; border-bottom: 1px solid #f3eee0; border-radius: 0; background: transparent; }
#sw-screen.am-scope .lat-root .lat-trow:last-child:not(#_):not(#__) { border-bottom: 0; }
#sw-screen.am-scope .lat-root .lat-trow b:not(#_) { display: inline; font-size: .9rem; font-weight: 600; color: var(--lt-navy); }
#sw-screen.am-scope .lat-root .lat-trow b::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: .55rem; border-radius: 50%; background: var(--c); vertical-align: 1px; }
#sw-screen.am-scope .lat-root .lat-trow .sw-st:not(#_) { float: right; font-size: .68rem; padding: .12rem .6rem; }
#sw-screen.am-scope .lat-root .lat-trow small:not(#_) { display: block; clear: both; margin-top: .35rem; padding-left: 1.05rem; font-size: .74rem; line-height: 1.6; color: var(--lt-mut); }
#sw-screen.am-scope .lat-root .sw-note:not(#_) { font-size: 11.5px; line-height: 1.65; color: #7a879b; }
/* riwayat: baris percobaan jadi kartu ringkas */
#sw-screen.am-scope .lat-root table.sw-r tr:not(#_):not(#__) { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: .6rem; row-gap: .15rem; padding: .85rem .95rem; margin-bottom: .6rem; border: 1px solid #efe8d6; border-radius: 14px; background: #fff; box-shadow: none; }
#sw-screen.am-scope .lat-root table.sw-r td:not(#_):not(#__) { display: block; width: auto; padding: 0; text-align: left; white-space: normal; background: transparent; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Paket"]::before, #sw-screen.am-scope .lat-root table.sw-r td[data-l="Tanggal"]::before, #sw-screen.am-scope .lat-root table.sw-r td[data-l="Nilai"]::before { display: none; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Paket"]:not(#_):not(#__) { grid-column: 1 / 4; grid-row: 1; font-size: .9rem; color: var(--lt-navy); }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Tanggal"]:not(#_):not(#__) { grid-column: 1 / 4; grid-row: 2; font-size: .72rem; color: #8a96a8; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Tanggal"] b:not(#_) { font-weight: 500; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Nilai"]:not(#_):not(#__) { grid-column: 4; grid-row: 1 / 3; align-self: center; text-align: right; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Nilai"] .sw-num:not(#_):not(#__) { font-family: 'Playfair Display', Georgia, serif; font-size: 1.45rem; font-weight: 700; color: var(--lt-navy); background: none; padding: 0; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Percobaan"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Benar / Salah"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Durasi"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Pelanggaran"] { margin-top: .55rem; font-size: .78rem; color: #3b4a63; line-height: 1.4; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Percobaan"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Benar / Salah"] { grid-row: 3; padding-top: .6rem; border-top: 1px solid #f3eee0; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Durasi"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Pelanggaran"] { grid-row: 4; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Percobaan"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Durasi"] { grid-column: 1 / 3; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Benar / Salah"], #sw-screen.am-scope .lat-root table.sw-r td[data-l="Pelanggaran"] { grid-column: 3 / 5; }
#sw-screen.am-scope .lat-root table.sw-r td[data-l="Percobaan"]::before, #sw-screen.am-scope .lat-root table.sw-r td[data-l="Benar / Salah"]::before, #sw-screen.am-scope .lat-root table.sw-r td[data-l="Durasi"]::before, #sw-screen.am-scope .lat-root table.sw-r td[data-l="Pelanggaran"]::before { content: attr(data-l); display: block; margin-bottom: .15rem; font-size: 9px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: #a8842c; }

}

/* ikon info menggantikan teks panjang (semua ukuran layar, v43z157) */
#sw-screen.am-scope .lat-root { --lt-navy: #14284b; }
#sw-screen.am-scope .lat-root .lat-ib:not(#_):not(#__) { display: inline-flex; }
#sw-screen.am-scope .lat-root .lat-info:not(#_):not(#__), #sw-screen.am-scope .lat-root .lat-note-d:not(#_):not(#__) { display: none; }
#sw-screen.am-scope .lat-root .lat-info-r:not(#_):not(#__) { display: flex; align-items: center; justify-content: space-between; gap: .7rem; padding: .7rem .6rem .7rem .95rem; border-radius: 14px; background: #fcfaf4; border: 1px solid #efe6cf; border-left: 3px solid #d4af5a; }
#sw-screen.am-scope .lat-root .lat-info-r b:not(#_) { color: var(--lt-navy); font-size: 12.5px; font-weight: 600; line-height: 1.4; }
#sw-screen.am-scope .lat-root .sw-panel > .sw-ph:not(#_):not(#__) { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
#sw-screen.am-scope .sw-konten:has(#sw-latihan) .sw-head p:not(#_):not(#__) { display: none; }
#sw-screen.am-scope .sw-konten:has(#sw-latihan) .sw-head .lat-ib-kepala:not(#_):not(#__) { display: inline-flex; margin-left: .55rem; vertical-align: middle; }
#sw-screen.am-scope .sw-konten:has(#sw-latihan) .sw-head .lat-i:not(#_):not(#__) { border-color: rgba(255,214,102,.7); background: rgba(255,255,255,.1); color: #ffe08a; }
#sw-screen.am-scope .sw-konten:has(#sw-latihan) .sw-head h2.lat-h2:not(#_):not(#__) { display: inline-block; vertical-align: middle; }
`;
    document.head.appendChild(st);
  })();

  // "Literasi + Sulingjar (1)" -> "Literasi (1)"; "Numerasi + Survei Karakter (1)" -> "Numerasi (1)". Soal survei memang tidak ikut latihan.
  function judulBersih(judul) {
    let t = String(judul || '');
    t = t.replace(/\s*[+&]\s*(survei\s+karakter|survei|sulingjar)\b/gi, '').replace(/\b(survei\s+karakter|survei|sulingjar)\b/gi, '');
    t = t.replace(/\s+/g, ' ').replace(/[\s+&\-–—:|\/,_.]+$/, '').replace(/^[\s+&\-–—:|\/,_.]+/, '').trim();
    return t || String(judul || '');
  }
  const angkaGrup = (g) => { const m = String(g).match(/\d+/); return m ? parseFloat(m[0]) : Infinity; };


  // ---------------- ikon info (v43z156): teks panjang tampil sebagai popover saat ikon "i" disorot / diketuk ----------------
  const info = (html, cls) => `<span class="lat-ib${cls ? ' ' + cls : ''}"><button type="button" class="lat-i" aria-label="Lihat informasi" aria-expanded="false">i</button><span class="lat-tipisi" hidden>${html}</span></span>`;
  (function () {
    if (window.__latTipPasang) return; window.__latTipPasang = true;
    let tip = null, sumber = null;
    const bisaHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    function tutup() { if (tip) tip.classList.remove('on'); if (sumber) { sumber.setAttribute('aria-expanded', 'false'); sumber = null; } }
    function buka(btn) {
      const isi = btn.parentNode && btn.parentNode.querySelector('.lat-tipisi'); if (!isi) return;
      if (sumber && sumber !== btn) sumber.setAttribute('aria-expanded', 'false');
      if (!tip) { tip = document.createElement('div'); tip.id = 'lat-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
      tip.innerHTML = isi.innerHTML; sumber = btn; btn.setAttribute('aria-expanded', 'true');
      const lebar = Math.min(300, window.innerWidth - 24);
      tip.style.width = lebar + 'px'; tip.style.left = '0px'; tip.style.top = '0px'; tip.classList.add('on');
      const r = btn.getBoundingClientRect(), tinggi = tip.offsetHeight;
      let kiri = Math.max(12, Math.min(r.left + r.width / 2 - lebar / 2, window.innerWidth - lebar - 12));
      let atas = r.bottom + 8; if (atas + tinggi > window.innerHeight - 12 && r.top - 8 - tinggi > 12) atas = r.top - 8 - tinggi;
      tip.style.left = kiri + 'px'; tip.style.top = Math.max(12, atas) + 'px';
    }
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('.lat-i') : null;
      if (b) { e.preventDefault(); e.stopPropagation(); if (bisaHover || sumber !== b) buka(b); else tutup(); return; }
      if (!(e.target && e.target.closest && e.target.closest('#lat-tip'))) tutup();
    }, true);
    if (bisaHover) {
      document.addEventListener('mouseover', (e) => { const b = e.target && e.target.closest ? e.target.closest('.lat-i') : null; if (b) buka(b); });
      document.addEventListener('mouseout', (e) => { const b = e.target && e.target.closest ? e.target.closest('.lat-i') : null; if (b && document.activeElement !== b) tutup(); });
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
    window.addEventListener('scroll', tutup, true); window.addEventListener('resize', tutup);
  })();

  // ---------------- data ----------------
  async function muat(paksa) {
    if (muatBerjalan) return;
    if (daftar !== null && !paksa) return;
    muatBerjalan = true; galat = '';
    try {
      const res = await api('getDaftarLatihan', { siswaId: state.user && state.user.id });
      if (res && res.ok) daftar = Array.isArray(res.data) ? res.data : [];
      else galat = (res && /tidak dikenal/i.test(res.error || '')) ? 'Menu Latihan belum aktif di server. Minta guru menempel ulang Code.gs di Apps Script lalu men-deploy versi baru.' : ((res && res.error) || 'Gagal memuat daftar latihan.');
    } catch (e) { galat = 'Gagal memuat daftar latihan. Periksa koneksi internet.'; }
    muatBerjalan = false;
    if (wadah && document.body.contains(wadah) && tab === 'paket') gambar();
  }

  // ---------------- tampilan ----------------
  function kosong(ikon, teks, tombol) {
    return `<div class="sw-card sw-kosong"><i class="fa-solid ${ikon}"></i>${teks}${tombol ? `<br><br><button type="button" class="sw-btn solid" onclick="Latihan.segarkan()"><i class="fa-solid fa-rotate"></i> Muat Ulang</button>` : ''}</div>`;
  }
  function htmlPaket() {
    if (daftar === null && !galat) return `<div class="sw-card lat-muat"><i class="fa-solid fa-spinner fa-spin"></i>Memuat daftar latihan...</div>`;
    if (galat) return kosong('fa-triangle-exclamation', esc(galat), true);
    if (!daftar.length) return kosong('fa-graduation-cap', 'Belum ada latihan.<br><small>Latihan muncul setelah guru membuka soal ujian yang sudah kamu kerjakan sebagai bahan belajar.</small>', false);
    const grup = {};
    daftar.forEach(d => { (grup[d.grup || 'Latihan'] = grup[d.grup || 'Latihan'] || []).push(d); });
    const kunci = Object.keys(grup).sort((a, b) => (angkaGrup(a) - angkaGrup(b)) || a.localeCompare(b));
    const kartu = kunci.map(k => {
      const baris = grup[k].slice().sort((a, b) => ((URUT_JENIS[a.jenis] == null ? 9 : URUT_JENIS[a.jenis]) - (URUT_JENIS[b.jenis] == null ? 9 : URUT_JENIS[b.jenis])) || (a.urut - b.urut)).map(d => {
        const j = NAMA[d.jenis] ? d.jenis : 'lainnya';
        return `<div class="lat-baris"><span class="lat-ri" style="--c:${WARNA[j]}"><i class="fa-solid ${IKON[j]}"></i></span>
          <div class="lat-rt"><b>${esc(judulBersih(d.judul))}</b><small>${d.jumlahSoal} soal${d.durasiMenit ? ' · ' + d.durasiMenit + ' menit' : ''}${d.nilaiAsli != null ? ' · nilai ujianmu ' + esc(fmtNilai_(d.nilaiAsli)) : ''}</small></div>
          <button type="button" class="sw-btn solid mini" data-id="${esc(d.id)}" onclick="Latihan.mulai(this.dataset.id)"><i class="fa-solid fa-play"></i> Mulai Latihan</button></div>`;
      }).join('');
      return `<div class="sw-card sw-tc lat-kartu"><div class="sw-tc-h"><div><b>${esc(k)}</b><small>${grup[k].length} paket soal</small></div></div><div class="lat-bd">${baris}</div></div>`;
    }).join('');
    const teksInfo = `<b>Latihan ini hanya untuk belajar.</b> Boleh dikerjakan berulang kali, ada nilai dan pembahasan di akhir. Anti-curang aktif seperti ujian (tetapi tidak memblokir akun). Nilai tiap percobaan tersimpan di tab <b>Riwayat &amp; Grafik</b> supaya kamu bisa melihat naik-turunnya, dan <b>dapat dilihat gurumu</b> untuk membantu belajarmu. Nilai ini <b>tidak masuk</b> rekap nilai, leaderboard, maupun grafik perkembangan ujian.`;
    return `<div class="lat-info"><i class="fa-solid fa-circle-info"></i><div><b>Latihan ini hanya untuk belajar.</b> Boleh dikerjakan berulang kali, ada nilai dan pembahasan di akhir. Anti-curang aktif seperti ujian (tetapi tidak memblokir akun). Nilai tiap percobaan tersimpan di tab <b>Riwayat &amp; Grafik</b> supaya kamu bisa melihat naik-turunnya, dan <b>dapat dilihat gurumu</b> untuk membantu belajarmu. Nilai ini <b>tidak masuk</b> rekap nilai, leaderboard, maupun grafik perkembangan ujian.</div></div><div class="lat-info-r"><b>Latihan ini hanya untuk belajar</b>${info(teksInfo)}</div><div class="lat-grup">${kartu}</div>`;
  }

  // ================= RIWAYAT & GRAFIK (v43z151) =================
  const simpanAntrean = (a) => { try { localStorage.setItem(KUNCI_ANTREAN, JSON.stringify(a.slice(-100))); } catch (e) { /* abaikan */ } };
  function antrean() { try { const a = JSON.parse(localStorage.getItem(KUNCI_ANTREAN) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  const antreanSaya = () => antrean().filter(x => String(x.siswaId) === String(state.user && state.user.id));
  // Dipanggil mesin latihan (app.js) tepat setelah siswa mengumpulkan latihan. Diantrekan dulu di perangkat, lalu dikirim di
  // latar belakang; bila gagal (sinyal putus) dicoba lagi sampai berhasil, sehingga riwayat tidak hilang.
  function catat(r) {
    if (!r || !r.id || !state.user) return;
    const a = antrean(); if (!a.some(x => x.id === r.id)) a.push(Object.assign({}, r, { siswaId: state.user.id }));
    simpanAntrean(a); riwayat = null;
    kirimAntrean(0);
  }
  async function kirimAntrean(percobaan) {
    if (kirimBerjalan) return;
    kirimBerjalan = true;
    try {
      for (let g = 0; g < 30; g++) {
        const uid = state.user && state.user.id; if (!uid) break;
        const r = antreanSaya()[0]; if (!r) break;
        let res = null; try { res = await api('simpanRiwayatLatihan', Object.assign({}, r, { siswaId: uid })); } catch (e) { res = null; }
        if (res && (res.ok || res.permanen)) { simpanAntrean(antrean().filter(x => x.id !== r.id)); riwayat = null; }
        else break; // gagal sementara: dicoba lagi nanti
      }
    } finally { kirimBerjalan = false; }
    if (antreanSaya().length && (percobaan || 0) < 6) setTimeout(() => kirimAntrean((percobaan || 0) + 1), 15000 * ((percobaan || 0) + 1));
    else if (tab === 'riwayat' && wadah && document.body.contains(wadah)) muatRiwayat(true);
  }
  async function muatRiwayat(paksa) {
    if (riwayatBerjalan) return;
    if (riwayat !== null && !paksa && Date.now() - tRiwayat < 180000) return; // disimpan 3 menit di perangkat
    riwayatBerjalan = true;
    try {
      const res = await api('getRiwayatLatihan', { siswaId: state.user && state.user.id });
      if (res && res.ok) { riwayat = Array.isArray(res.data) ? res.data : []; tRiwayat = Date.now(); galat = ''; }
      else galat = (res && /tidak dikenal/i.test(res.error || '')) ? 'Riwayat latihan belum aktif di server. Minta guru menempel ulang Code.gs di Apps Script lalu men-deploy versi baru.' : ((res && res.error) || 'Gagal memuat riwayat latihan.');
    } catch (e) { galat = 'Gagal memuat riwayat latihan. Periksa koneksi internet.'; }
    riwayatBerjalan = false;
    if (wadah && document.body.contains(wadah) && tab === 'riwayat') gambar();
  }
  const AMBANG = () => (typeof Perkembangan !== 'undefined' && Number(Perkembangan.AMBANG_TREN)) || 3;
  // Tren satu paket dari deret nilai berurutan: naik / turun / naik-turun / stabil.
  function tren(v) {
    if (v.length < 2) return { kode: 'baru', label: 'Baru 1 percobaan', ket: 'Kerjakan sekali lagi untuk melihat tren.', warna: '#6c757d' };
    const T = AMBANG(); let naik = 0, turun = 0;
    for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1]; if (d >= T) naik++; else if (d <= -T) turun++; }
    const total = v[v.length - 1] - v[0];
    if (naik && turun) return { kode: 'fluktuatif', label: 'Naik-turun', ket: 'Nilaimu naik dan turun. Baca pembahasan soal yang salah, lalu ulangi.', warna: '#dc8f12' };
    if (total >= T) return { kode: 'naik', label: 'Naik', ket: 'Bagus, nilaimu terus membaik.', warna: '#198754' };
    if (total <= -T) return { kode: 'turun', label: 'Turun', ket: 'Nilaimu menurun. Pelajari lagi pembahasannya sebelum mengulang.', warna: '#d6455d' };
    return { kode: 'stabil', label: 'Stabil', ket: 'Nilaimu cenderung tetap.', warna: '#2563eb' };
  }
  const fmtWaktu = (iso) => { const d = new Date(iso); if (isNaN(d.getTime())) return '-'; return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  const fmtDurasi = (dt) => { dt = Math.max(0, Math.round(Number(dt) || 0)); const m = Math.floor(dt / 60), d = dt % 60; return m + ' mnt ' + String(d).padStart(2, '0') + ' dtk'; };
  function semuaRiwayat() { // riwayat server + percobaan yang masih menunggu terkirim
    const ada = {}; const daftarR = (riwayat || []).map(x => { ada[x.id] = 1; return x; });
    antreanSaya().forEach(x => { if (!ada[x.id]) daftarR.push(Object.assign({}, x, { tertunda: true })); });
    return daftarR.sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
  }
  function svgGrafik(seri) {
    const W = 640, H = 300, L = 40, R = 16, T = 16, B = 34, maks = Math.max(2, ...seri.map(s => s.v.length));
    const x = (i) => L + i * (W - L - R) / (maks - 1), y = (v) => T + (100 - Math.max(0, Math.min(100, v))) * (H - T - B) / 100;
    let g = '';
    [0, 25, 50, 75, 100].forEach(k => { g += `<line x1="${L}" x2="${W - R}" y1="${y(k)}" y2="${y(k)}" stroke="#e3e8ef" stroke-width="1"/><text x="${L - 6}" y="${y(k) + 4}" text-anchor="end" font-size="11" fill="#6c757d">${k}</text>`; });
    const langkah = maks > 14 ? Math.ceil(maks / 14) : 1;
    for (let i = 0; i < maks; i += langkah) g += `<text x="${x(i)}" y="${H - 14}" text-anchor="middle" font-size="11" fill="#6c757d">${i + 1}</text>`;
    g += `<text x="${(L + W - R) / 2}" y="${H - 1}" text-anchor="middle" font-size="10.5" fill="#8a96a5">Percobaan ke-</text>`;
    seri.forEach(s => {
      if (s.v.length > 1) g += `<polyline fill="none" stroke="${s.warna}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${s.v.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>`;
      s.v.forEach((v, i) => { g += `<circle cx="${x(i)}" cy="${y(v)}" r="4.2" fill="#fff" stroke="${s.warna}" stroke-width="2.4"><title>${esc(s.nama)} · percobaan ${i + 1}: ${esc(fmtNilai_(v))}</title></circle>`; });
    });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik nilai latihan per percobaan">${g}</svg>`;
  }
  const kpi = (ikon, warna, judul, nilai, ket) => `<div class="sw-card sw-kpi"><span class="sw-ki" style="--k:${warna}"><i class="fa-solid ${ikon}"></i></span><div><small>${judul}</small><b>${nilai}</b><em>${ket || ''}</em></div></div>`;
  function htmlRiwayat() {
    if (riwayat === null && !galat) return `<div class="sw-card lat-muat"><i class="fa-solid fa-spinner fa-spin"></i>Memuat riwayat latihan...</div>`;
    if (galat && riwayat === null) return kosong('fa-triangle-exclamation', esc(galat), true);
    const semua = semuaRiwayat();
    if (!semua.length) return kosong('fa-chart-line', 'Belum ada riwayat latihan.<br><small>Selesaikan satu latihan, nilainya akan muncul di sini beserta grafiknya.</small>', false);
    const paket = {}, urut = [];
    semua.forEach(r => { if (!paket[r.ujianId]) { paket[r.ujianId] = { id: r.ujianId, nama: judulBersih(r.judul), baris: [] }; urut.push(paket[r.ujianId]); } paket[r.ujianId].baris.push(r); });
    urut.sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }));
    urut.forEach((p, i) => { p.warna = WARNA_SERI[i % WARNA_SERI.length]; p.v = p.baris.map(r => Number(r.nilai) || 0); p.tren = tren(p.v); });
    const nilaiSemua = semua.map(r => Number(r.nilai) || 0);
    const terbaik = semua.reduce((a, b) => (Number(b.nilai) > Number(a.nilai) ? b : a));
    const rata = nilaiSemua.reduce((a, b) => a + b, 0) / nilaiSemua.length;
    const ringkas = `<div class="sw-kpis">${kpi('fa-rotate-right', '#2563eb', 'Total Percobaan', semua.length, urut.length + ' paket latihan')}${kpi('fa-medal', '#dc8f12', 'Nilai Terbaik', esc(fmtNilai_(terbaik.nilai)), esc(judulBersih(terbaik.judul)))}${kpi('fa-chart-simple', '#7c3aed', 'Rata-rata Nilai', esc(fmtNilai_(rata)), 'dari semua percobaan')}</div>`;
    const barisTren = urut.map(p => `<div class="lat-trow" style="--c:${p.warna}"><b>${esc(p.nama)}</b><span class="sw-st" style="background:${p.tren.warna}1f;color:${p.tren.warna}">${p.tren.label}</span><small>${p.v.length} percobaan · ${esc(fmtNilai_(p.v[0]))} → ${esc(fmtNilai_(p.v[p.v.length - 1]))} (terbaik ${esc(fmtNilai_(Math.max.apply(null, p.v)))}). ${esc(p.tren.ket)}</small></div>`).join('');
    const legenda = urut.map(p => `<span><i style="--c:${p.warna}"></i>${esc(p.nama)}</span>`).join('');
    const tampilTabel = []; urut.forEach(p => p.baris.forEach((r, i) => tampilTabel.push({ r, ke: i + 1, p })));
    tampilTabel.sort((a, b) => String(b.r.waktu).localeCompare(String(a.r.waktu)));
    const baris = tampilTabel.slice(0, 80).map(({ r, ke, p }) => `<tr><td data-l="Tanggal"><b>${esc(fmtWaktu(r.waktu))}</b></td><td data-l="Paket"><b>${esc(p.nama)}</b>${r.tertunda ? '<span class="lat-tunda">menunggu terkirim</span>' : ''}</td><td data-l="Percobaan" class="sw-c">${ke}</td><td data-l="Nilai" class="sw-c"><span class="sw-num">${esc(fmtNilai_(r.nilai))}</span></td><td data-l="Benar / Salah" class="sw-c">${r.benar} / ${r.salah}${r.kosong ? ' (' + r.kosong + ' kosong)' : ''}</td><td data-l="Durasi">${esc(fmtDurasi(r.durasiDetik))}</td><td data-l="Pelanggaran" class="sw-c">${Number(r.pelanggaran) ? '<span class="lat-pel">' + r.pelanggaran + '</span>' : '0'}</td></tr>`).join('');
    const teksTren = `Tren membandingkan nilai percobaan pertama dan terakhir; naik/turun bila selisihnya sedikitnya ${AMBANG()} poin. Bila ada naik dan turun, tren disebut naik-turun.`;
    const teksTabel = `Menampilkan ${Math.min(80, tampilTabel.length)} percobaan terbaru. Tiap paket menyimpan maksimal 50 percobaan terakhir. Nilai latihan untuk evaluasi belajarmu dan dapat dilihat gurumu; tidak masuk rekap nilai ujian.`;
    return `${ringkas}
      <div class="sw-card sw-panel"><div class="sw-ph"><h3>Grafik Nilai per Percobaan</h3></div><div class="lat-grafik sw-wrapt">${svgGrafik(urut.map(p => ({ nama: p.nama, warna: p.warna, v: p.v })))}</div><div class="lat-legend">${legenda}</div></div>
      <div class="sw-card sw-panel"><div class="sw-ph"><h3>Tren per Paket Latihan</h3>${info(teksTren)}</div><div class="sw-list">${barisTren}</div><p class="sw-note lat-note-d">${teksTren}</p></div>
      <div class="sw-card sw-panel"><div class="sw-ph"><h3>Riwayat Percobaan</h3>${info(teksTabel)}</div><div class="sw-wrapt"><table class="sw-t sw-r"><thead><tr><th>Tanggal</th><th>Paket</th><th class="sw-c">Percobaan</th><th class="sw-c">Nilai</th><th class="sw-c">Benar / Salah</th><th>Durasi</th><th class="sw-c">Pelanggaran</th></tr></thead><tbody>${baris}</tbody></table></div><p class="sw-note lat-note-d">${teksTabel}</p></div>`;
  }
  function gantiTab(t) { tab = t === 'riwayat' ? 'riwayat' : 'paket'; galat = ''; gambar(); if (tab === 'riwayat') muatRiwayat(false); else muat(false); }
  function gambar() {
    if (!wadah) return;
    wadah.classList.add('lat-root');
    const tabs = `<div class="sw-chips lat-tab"><button type="button" class="sw-chip${tab === 'paket' ? ' on' : ''}" onclick="Latihan.gantiTab('paket')"><i class="fa-solid fa-graduation-cap"></i> Paket Latihan</button><button type="button" class="sw-chip${tab === 'riwayat' ? ' on' : ''}" onclick="Latihan.gantiTab('riwayat')"><i class="fa-solid fa-chart-line"></i> Riwayat &amp; Grafik</button></div>`;
    wadah.innerHTML = tabs + `<div style="display:grid;gap:1rem">${tab === 'riwayat' ? htmlRiwayat() : htmlPaket()}</div>`;
  }

  // Subjudul panjang di kepala halaman ("Kerjakan ulang soal ...") diringkas menjadi ikon info di samping judul (aktif di HP lewat CSS).
  function infoKepala() {
    try {
      const k = wadah && wadah.closest ? wadah.closest('.sw-konten') : null, h = k && k.querySelector('.sw-head');
      const p = h && h.querySelector('p'), h2 = h && h.querySelector('h2');
      if (!p || !h2 || h.querySelector('.lat-ib')) return;
      h2.classList.add('lat-h2'); h2.insertAdjacentHTML('afterend', info(p.innerHTML, 'lat-ib-kepala'));
      const wrap = h2.parentNode; if (wrap) wrap.classList.add('lat-kepala');
    } catch (e) { /* abaikan */ }
  }
  // Dipanggil portal-siswa.js (vLatihan) setelah kerangka halaman dibuat.
  function pasang(el) {
    wadah = el; infoKepala();
    const uid = String((state.user && state.user.id) || '');
    if (uid !== pemilik) { pemilik = uid; daftar = null; riwayat = null; galat = ''; terakhirId = ''; tab = 'paket'; } // akun berganti: daftar lama dibuang
    gambar(); if (tab === 'riwayat') muatRiwayat(false); else muat(false);
    if (antreanSaya().length) kirimAntrean(0); // kirim ulang percobaan yang tertunda
  }
  function segarkan() { galat = ''; if (tab === 'riwayat') { riwayat = null; gambar(); muatRiwayat(true); } else { daftar = null; gambar(); muat(true); } }

  // ---------------- mulai latihan ----------------
  async function mulai(id) {
    if (mulaiBerjalan) return;
    const d = (daftar || []).find(x => String(x.id) === String(id));
    mulaiBerjalan = true;
    try {
      if (d) {
        const ya = await Dialog.konfirmasi({
          judul: 'Mulai Latihan?', tipe: 'info', ikon: 'fa-graduation-cap',
          pesan: `**${judulBersih(d.judul)}** · ${d.jumlahSoal} soal${d.durasiMenit ? ' · ' + d.durasiMenit + ' menit' : ''}.\n\nAnti-curang aktif seperti ujian (layar penuh, tidak boleh pindah aplikasi), tetapi tidak memblokir akunmu. Nilai tersimpan di riwayat latihanmu dan dapat dilihat gurumu untuk membantu belajarmu, tetapi **tidak masuk nilai ujian**.`,
          teksYa: 'Ya, Mulai'
        });
        if (!ya) return;
      }
      const res = await api('mulaiLatihan', { ujianId: id, siswaId: state.user && state.user.id });
      if (!res || !res.ok) { toast((res && res.error) || 'Gagal memuat latihan.', 'error'); return; }
      LocalBackend.latihanSimpanPaket({ ujian: res.ujian, soal: res.soal });
      try { Object.keys(localStorage).filter(k => k.indexOf('cbt_cache_LAT_') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* abaikan */ }
      terakhirId = String(res.ujian.id);
      state.ujian = { id: 'LAT:' + res.ujian.id, judul: 'Latihan · ' + judulBersih(res.ujian.judul), kategori: res.ujian.kategori, durasiMenit: Number(res.ujian.durasi_menit) || 0, latihan: true };
      await Siswa.mulaiUjian();
    } finally { mulaiBerjalan = false; }
  }
  function kembaliKeMenu() { tab = 'paket'; if (typeof PortalSiswa !== 'undefined') PortalSiswa.buka('latihan'); }
  function lihatRiwayat() { tab = 'riwayat'; if (typeof PortalSiswa !== 'undefined') PortalSiswa.buka('latihan'); }
  function ulangi() { if (terakhirId) mulai(terakhirId); }

  // ---------------- layar hasil: penanda latihan + tombol kembali/ulangi ----------------
  function sesuaikanHasil() {
    const lama = $('lat-hasil-extra');
    const latihan = !!(state.ujian && state.ujian.latihan);
    const eyebrow = document.querySelector('#hasil-card .hasil-eyebrow'); if (eyebrow) eyebrow.textContent = latihan ? 'Hasil Latihan' : 'Hasil Ujian';
    if (!latihan) { if (lama) lama.remove(); return; }
    const sisip = $('btn-detail-jawaban'); if (!sisip || !sisip.parentNode) return;
    let kotak = lama;
    if (!kotak) {
      kotak = document.createElement('div'); kotak.id = 'lat-hasil-extra';
      kotak.innerHTML = `<b><i class="fa-solid fa-graduation-cap"></i> Mode Latihan</b>Nilai ini tersimpan di riwayat latihanmu dan dapat dilihat gurumu, tetapi tidak masuk rekap nilai ujian. Buka detail jawaban untuk membaca pembahasan, lalu ulangi sampai paham.<div class="lat-aksi"><button type="button" class="accent" onclick="Latihan.kembaliKeMenu()"><i class="fa-solid fa-graduation-cap"></i> Kembali ke Menu Latihan</button><button type="button" class="secondary" onclick="Latihan.ulangi()"><i class="fa-solid fa-rotate-right"></i> Ulangi Latihan Ini</button><button type="button" class="secondary" onclick="Latihan.lihatRiwayat()"><i class="fa-solid fa-chart-line"></i> Lihat Riwayat &amp; Grafik</button></div>`;
    }
    sisip.parentNode.insertBefore(kotak, sisip);
  }
  if (typeof ExamEngine !== 'undefined') {
    const _tampilHasil = ExamEngine.tampilkanHasil;
    ExamEngine.tampilkanHasil = async function (nilai, lulus, judul) {
      const r = await _tampilHasil.call(ExamEngine, nilai, lulus, judul);
      try { sesuaikanHasil(); } catch (e) { /* abaikan */ }
      return r;
    };
  }
  // daftar disegarkan bila akun berganti (login ulang)
  function reset() { daftar = null; riwayat = null; galat = ''; terakhirId = ''; tab = 'paket'; }

  return { pasang, segarkan, mulai, kembaliKeMenu, ulangi, lihatRiwayat, gantiTab, catat, reset, judulBersih, tren };
})();
