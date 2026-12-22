/* ============================================================================
   TOKEN SISWA TERPILIH (Kelola Ujian > tombol "Token Siswa")
   Mengaktifkan token ujian hanya untuk siswa yang dicentang -- mis. siswa A terlambat/susulan karena sakit.
   - Siswa tercentang boleh memasukkan token & mengerjakan walau jadwal ujian sudah lewat (atau belum dibuka)
     dan walau kelasnya tidak aktif di "Token Kelas". Token-nya juga tampil di layar siswa itu saja.
   - Opsi "Nonaktifkan token semua kelas": siswa lain langsung ditolak (token kelas dikunci); hanya yang tercentang bisa.
   - Ujian harus berstatus AKTIF. Siswa yang sudah mulai mengerjakan tetap bisa melanjutkan.
   v43z302: kotak "Buka susulan untuk semua siswa aktif yang belum mengerjakan" (penanda "~susulan:<batas>" di token_siswa): ujian terbuka untuk semua siswa berakun aktif & tidak terblokir sampai batas waktu; urutan simulasi tetap berlaku.
   v43z284: kotak "Nonaktifkan token semua kelas" otomatis tidak tercentang bila hanya ada siswa dikecualikan (tanpa siswa terpilih); teks konfirmasi disesuaikan.
   v43z283: bagian "Kecualikan siswa dari ujian ini" (penanda "~kecuali:<id>" di token_siswa): siswa dikecualikan tidak dihitung urutan, tidak melihat & ditolak mengikuti ujian ini.
   Penegakan ada di server (Code.gs: siswaDiaktifkanKhusus_) dan Mode Lokal (app.js). Dimuat SETELAH app.js.
   ============================================================================ */
'use strict';
const TokenSiswa = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  let T = null; // { id, judul, token, pilih:Set, daftar:[siswa], sibuk }
  // ms -> nilai input datetime-local (waktu setempat). null/kosong -> ''.
  // v43z272: jam selalu WITA (bukan zona perangkat) -- lihat msKeInputWita_ / inputWitaKeMs_ di app.js
  const lokal = (ms) => (ms == null ? '' : msKeInputWita_(ms));
  const labelSimpan = (t) => { const e = $('ts-simpan-t'); if (e) e.textContent = t; };   // v43z302: ikon tombol tidak ikut terhapus

  function gaya() {
    if ($('ts-style')) return;
    const st = document.createElement('style'); st.id = 'ts-style';
    st.textContent = `
      #modal-token-siswa.modal-backdrop { overflow: hidden; align-items: center; padding: 1.5rem 1rem; }
      #modal-token-siswa .modal { max-width: 640px; max-height: calc(100vh - 3rem); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #c9a24a #f1f4f9; padding: 0 0 1rem; border-radius: 22px; background: #fffdf8; border: 1.5px solid #d9b45a; box-shadow: 0 30px 70px -20px rgba(10, 24, 52, .55), 0 0 0 5px rgba(217, 180, 90, .16); }
      #modal-token-siswa .modal > * { margin-left: 1.5rem !important; margin-right: 1.5rem !important; }
      #modal-token-siswa .modal > h3 { margin-left: 0 !important; margin-right: 0 !important; position: sticky; top: 0; z-index: 4; margin: 0 0 1rem; padding: 1.15rem 1.5rem 1.05rem; font-size: 1.2rem; letter-spacing: .02em; color: #fff7de; background: linear-gradient(135deg, #0f2a52 0%, #1d4577 60%, #12335f 100%); border-bottom: 3px solid #c9a24a; border-radius: 20px 20px 0 0; display: flex; align-items: center; gap: .7rem; }
      #modal-token-siswa .modal > h3 { color: #fff7de !important; -webkit-text-fill-color: #fff7de !important; }
      #modal-token-siswa .ts-medali { flex: 0 0 auto; width: 36px; height: 36px; display: inline-flex; align-items: center; justify-content: center; border-radius: 11px; font-size: .95rem; color: #f7e3a1; background: rgba(255, 255, 255, .1); box-shadow: inset 0 0 0 1.5px rgba(217, 180, 90, .75); }
      #modal-token-siswa .modal > .subtitle { font-size: .86rem; line-height: 1.55; color: #4a5a72; }
      #modal-token-siswa .modal > .subtitle strong { color: #0f2a52; }
      #modal-token-siswa .ts-kunci { display: flex; gap: .7rem; align-items: flex-start; margin-top: .7rem; margin-bottom: .7rem; padding: .75rem .95rem; border: 1.5px solid #e4e9f1; border-radius: 14px; background: #fff; font-size: .85rem; line-height: 1.5; color: #1b2a44; cursor: pointer; font-weight: 400; transition: border-color .15s, background .15s; }
      #modal-token-siswa .ts-kunci:hover { border-color: #d9b45a; background: #fffaf0; }
      #modal-token-siswa .ts-kunci:has(input:checked) { border-color: #c9a24a; background: linear-gradient(135deg, #fffaf0, #fbf3dc); }
      #modal-token-siswa .ts-kunci input, #modal-token-siswa .ts-item input { width: 18px; height: 18px; flex: none; margin: .1rem 0 0; accent-color: #c9a24a; }
      #modal-token-siswa .ts-jadwal { margin-top: .7rem; margin-bottom: .9rem; padding: .85rem .95rem .8rem; border: 1.5px solid #e5cf93; border-radius: 16px; background: linear-gradient(160deg, #fffaf0, #fbf6e6); }
      #modal-token-siswa .ts-jadwal-judul { display: flex; align-items: center; gap: .6rem; margin-bottom: .7rem; padding-bottom: .55rem; border-bottom: 1px solid #e8d9ad; font-size: .76rem; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; color: #0f2a52; }
      #modal-token-siswa .ts-jadwal-judul .ts-medali { width: 28px; height: 28px; border-radius: 9px; font-size: .78rem; background: linear-gradient(145deg, #1d4577, #0f2a52); box-shadow: inset 0 0 0 1.5px rgba(217, 180, 90, .6); }
      #modal-token-siswa .ts-jadwal-judul small { margin-left: auto; font-size: .68rem; letter-spacing: .06em; font-weight: 700; color: #8a7a4a; text-transform: none; }
      #modal-token-siswa .ts-jadwal-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: .75rem; }
      #modal-token-siswa .ts-jadwal label { display: block; margin: 0; font-size: .72rem; font-weight: 700; letter-spacing: .05em; color: #4a5a72; }
      #modal-token-siswa .ts-jadwal input[type=datetime-local] { width: 100%; margin-top: .3rem; padding: .55rem .7rem; background: #fff; border: 1.5px solid #d9dfe8; border-radius: 12px; font-size: .9rem; color: #0f2a52; transition: border-color .15s, box-shadow .15s; }
      #modal-token-siswa input:focus, #modal-token-siswa select:focus { border-color: #c9a24a; box-shadow: 0 0 0 3px rgba(201, 162, 74, .22); outline: none; }
      #modal-token-siswa .ts-chip { display: flex; gap: .4rem; flex-wrap: wrap; align-items: center; margin-top: .7rem; font-size: .76rem; font-weight: 600; color: #6b5a22; }
      #modal-token-siswa .ts-chip button { padding: .28rem .8rem; font-size: .76rem; font-weight: 700; color: #7a5a10; background: #fff; border: 1.5px solid #d9b45a; border-radius: 999px; cursor: pointer; transition: background .12s, color .12s; }
      #modal-token-siswa .ts-chip button:hover { background: #0f2a52; border-color: #0f2a52; color: #f7e3a1; }
      #modal-token-siswa .ts-jadwal .ts-info { margin: .65rem 0 0; font-size: .78rem; line-height: 1.55; color: #5a5448; }
      #modal-token-siswa .ts-tools { display: flex; gap: .45rem; flex-wrap: wrap; align-items: center; margin-top: .2rem; margin-bottom: .6rem; }
      #modal-token-siswa .ts-tools input[type=search] { flex: 1 1 150px; min-width: 0; padding: .5rem .8rem; border: 1.5px solid #d9dfe8; border-radius: 12px; background: #fff; }
      #modal-token-siswa .ts-tools select { flex: 0 1 140px; min-width: 0; padding: .5rem .7rem; border: 1.5px solid #d9dfe8; border-radius: 12px; background: #fff; }
      #modal-token-siswa .ts-tools button { padding: .45rem .85rem; font-size: .8rem; font-weight: 700; color: #0f2a52; background: #f1f4f9; border: 1.5px solid #d9dfe8; border-radius: 12px; cursor: pointer; }
      #modal-token-siswa .ts-tools button:hover { border-color: #c9a24a; background: #fbf6e6; }
      #modal-token-siswa .ts-tools button.aktif { color: #fff7de; background: linear-gradient(135deg, #0f2a52, #1d4577); border-color: #c9a24a; }
      #modal-token-siswa .ts-list { max-height: 32vh; overflow-y: auto; border: 1.5px solid #d9dfe8; border-radius: 14px; background: #fff; scrollbar-width: thin; scrollbar-color: #c9a24a #f1f4f9; }
      #modal-token-siswa .ts-item { display: flex; align-items: center; gap: .65rem; padding: .5rem .8rem; min-height: 42px; border-bottom: 1px solid #eef1f6; cursor: pointer; margin: 0; font-weight: 400; color: #2d3a4f; transition: background .12s; }
      #modal-token-siswa .ts-item:last-child { border-bottom: 0; }
      #modal-token-siswa .ts-item:hover { background: #fbf6e6; }
      #modal-token-siswa .ts-item.on { background: linear-gradient(90deg, #fbf3dc, #fffaf0); }
      #modal-token-siswa .ts-item .n { flex: 1; min-width: 0; overflow-wrap: anywhere; font-weight: 600; }
      #modal-token-siswa .ts-item .m { font-size: .74rem; color: #7c8aa0; white-space: nowrap; }
      #modal-token-siswa .ts-info { font-size: .84rem; color: #5a6a82; margin: .55rem 1.5rem 0; }
      #modal-token-siswa .ts-kosong { padding: 1rem; text-align: center; color: #7c8aa0; font-size: .88rem; }
      #modal-token-siswa .modal-close-row { position: sticky; bottom: -1rem; z-index: 3; margin-top: 1rem; margin-bottom: -1rem; padding: .85rem 0 1rem; background: linear-gradient(to top, #fffdf8 70%, rgba(255, 253, 248, 0)); display: flex; justify-content: flex-end; gap: .6rem; }
      #modal-token-siswa .modal-close-row button { padding: .6rem 1.3rem; border-radius: 12px; font-weight: 700; }
      #modal-token-siswa .modal-close-row .accent { color: #fff7de; background: linear-gradient(135deg, #0f2a52, #1d4577); border: 1.5px solid #c9a24a; box-shadow: 0 6px 16px -6px rgba(15, 42, 82, .6); }
      #modal-token-siswa .modal-close-row .accent:hover { filter: brightness(1.12); }
      #modal-token-siswa .ts-kec { margin-top: .9rem; border: 1.5px solid #e6c4c4; border-radius: 16px; background: linear-gradient(160deg, #fff8f8, #fdf1f1); padding: .15rem .95rem .85rem; }
      #modal-token-siswa .ts-kec > summary { cursor: pointer; padding: .7rem 0; font-size: .76rem; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #8a2a2a; list-style: none; display: flex; align-items: center; gap: .5rem; }
      #modal-token-siswa .ts-kec > summary::-webkit-details-marker { display: none; }
      #modal-token-siswa .ts-kec > summary small { margin-left: auto; font-size: .7rem; letter-spacing: .03em; text-transform: none; font-weight: 700; color: #a05a5a; }
      #modal-token-siswa .ts-kec .ts-item.on { background: linear-gradient(90deg, #fde8e8, #fff5f5); }
      #modal-token-siswa .ts-kec .ts-item input { accent-color: #b33a3a; }
      #modal-token-siswa .ts-sus { margin-top: .7rem; margin-bottom: .2rem; border: 1.5px solid #b9d8c2; border-radius: 16px; background: linear-gradient(160deg, #f6fcf8, #ecf7f0); }
      #modal-token-siswa .ts-sus .ts-sus-ket { font-size: .8rem; line-height: 1.5; font-weight: 700; }
      /* v43z302 -- tombol & ikon mewah (ikon berwarna timbul), gaya yang sama dengan tombol Data Siswa (v43z292) */
      #modal-token-siswa .ts-biru:not(#_):not(#__):not(#___) { --m1: #3b82f6; --m2: #1747a8; --mt: #12356e; --mb: #cddcf7; }
      #modal-token-siswa .ts-teal:not(#_):not(#__):not(#___) { --m1: #14b8a6; --m2: #0b6e63; --mt: #0b5a51; --mb: #bfe3de; }
      #modal-token-siswa .ts-hijau:not(#_):not(#__):not(#___) { --m1: #34c07c; --m2: #11783f; --mt: #0d5a2f; --mb: #c4e8d3; }
      #modal-token-siswa .ts-indigo:not(#_):not(#__):not(#___) { --m1: #6366f1; --m2: #3730a3; --mt: #312e81; --mb: #d3d4fa; }
      #modal-token-siswa .ts-jingga:not(#_):not(#__):not(#___) { --m1: #fb923c; --m2: #c2410c; --mt: #9a3412; --mb: #f9d4b4; }
      #modal-token-siswa .ts-rose:not(#_):not(#__):not(#___) { --m1: #f0627a; --m2: #b3203d; --mt: #8f1a33; --mb: #f4c3cc; }
      #modal-token-siswa .ts-langit:not(#_):not(#__):not(#___) { --m1: #38bdf8; --m2: #0369a1; --mt: #075985; --mb: #bfe3f6; }
      #modal-token-siswa .ts-emas:not(#_):not(#__):not(#___) { --m1: #f5b83d; --m2: #a8650a; --mt: #7a4a05; --mb: #e8c978; }
      #modal-token-siswa i.ts-ikon, #modal-token-siswa button.ts-b > i:first-child { flex: 0 0 auto; display: grid; place-items: center; position: relative; color: #fff; border: 1.5px solid color-mix(in srgb, var(--m1) 55%, #fff);
        background: radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--m1) 50%, #fff) 0%, var(--m1) 40%, var(--m2) 100%);
        box-shadow: 0 7px 11px -5px color-mix(in srgb, var(--m2) 85%, transparent), 0 2px 0 color-mix(in srgb, var(--m2) 90%, #000), inset 0 2px 0 rgba(255, 255, 255, .6), inset 0 -3px 5px rgba(0, 0, 0, .22);
        text-shadow: 0 2px 3px rgba(0, 0, 0, .38); transition: transform .16s ease; }
      #modal-token-siswa i.ts-ikon { width: 36px; height: 36px; border-radius: 12px; font-size: .98rem; margin-top: .05rem; }
      #modal-token-siswa button.ts-b > i:first-child { width: 28px; height: 28px; border-radius: 9px; font-size: .8rem; }
      #modal-token-siswa button.ts-b:not(#_):not(#__) { --m1: #3b82f6; --m2: #1747a8; --mt: #12356e; --mb: #e3c377; position: relative; overflow: hidden; display: inline-flex; align-items: center; justify-content: center; gap: .55rem; min-height: 42px; padding: .3rem .95rem .3rem .4rem; border-radius: 14px;
        font-size: .82rem; font-weight: 800; letter-spacing: .005em; color: var(--mt); cursor: pointer; border: 1.5px solid var(--mb); background: linear-gradient(180deg, #ffffff 0%, #fffaf0 55%, #fcf0d2 100%);
        box-shadow: 0 10px 16px -12px rgba(122, 82, 0, .75), 0 1px 0 #fff inset, 0 -3px 0 rgba(217, 168, 60, .18) inset; transition: transform .16s ease, box-shadow .16s ease, filter .16s ease, border-color .16s ease; }
      #modal-token-siswa button.ts-b:not(#_):not(#__)::after { content: ""; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%; transform: skewX(-20deg); pointer-events: none; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .75), transparent); transition: left .55s ease; }
      #modal-token-siswa button.ts-b:not(#_):not(#__):hover:not(:disabled) { transform: translateY(-2px); border-color: var(--m1); box-shadow: 0 16px 22px -12px color-mix(in srgb, var(--m2) 55%, transparent), 0 0 0 3px color-mix(in srgb, var(--m1) 22%, transparent), 0 1px 0 #fff inset; background: linear-gradient(180deg, #ffffff 0%, #fffaf0 55%, #fcf0d2 100%); color: var(--mt); }
      #modal-token-siswa button.ts-b:not(#_):not(#__):hover:not(:disabled)::after { left: 120%; }
      #modal-token-siswa button.ts-b:not(#_):not(#__):hover:not(:disabled) > i:first-child { transform: translateY(-1px) scale(1.08); }
      #modal-token-siswa button.ts-b:not(#_):not(#__):active:not(:disabled) { transform: translateY(0); box-shadow: 0 5px 9px -7px rgba(122, 82, 0, .8), 0 3px 6px rgba(0, 0, 0, .12) inset; }
      #modal-token-siswa button.ts-b:not(#_):not(#__):focus-visible { outline: none; box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--m1); }
      #modal-token-siswa button.ts-b:not(#_):not(#__):disabled { opacity: .55; cursor: not-allowed; filter: grayscale(.4); transform: none; }
      #modal-token-siswa button.ts-b:not(#_):not(#__).aktif { color: #fff7de; border-color: #d9a83c; background: linear-gradient(135deg, #2a5db8 0%, #12356e 65%, #0c2452 100%); box-shadow: 0 12px 20px -12px rgba(18, 53, 110, .95), 0 1.5px 0 rgba(255, 255, 255, .35) inset, 0 -3px 0 rgba(0, 0, 0, .25) inset; }
      #modal-token-siswa button.ts-b:not(#_):not(#__).aktif > i:first-child { color: #7a4a05; text-shadow: 0 1px 0 rgba(255, 255, 255, .5); background: radial-gradient(circle at 30% 20%, #fff3c4 0%, #f5b83d 45%, #c98512 100%); border-color: #f1d98a; }
      #modal-token-siswa button.ts-b:not(#_):not(#__).aktif:hover:not(:disabled) { color: #fff7de; border-color: #f1d98a; background: linear-gradient(135deg, #2f67c4 0%, #163f82 65%, #0e2b60 100%); }
      #modal-token-siswa button.ts-b.ts-mini:not(#_):not(#__) { min-height: 36px; padding: .2rem .8rem .2rem .3rem; font-size: .76rem; border-radius: 999px; }
      #modal-token-siswa button.ts-b.ts-mini > i:first-child { width: 24px; height: 24px; border-radius: 50%; font-size: .68rem; }
      #modal-token-siswa .modal-close-row button.ts-b:not(#_):not(#__) { min-height: 48px; padding: .35rem 1.35rem .35rem .45rem; font-size: .9rem; border-radius: 15px; }
      #modal-token-siswa .modal-close-row button.ts-b > i:first-child { width: 34px; height: 34px; border-radius: 11px; font-size: .95rem; }
      #modal-token-siswa .modal-close-row button.ts-navy:not(#_):not(#__) { color: #fff7de; border-color: #d9a83c; background: linear-gradient(135deg, #2a5db8 0%, #12356e 65%, #0c2452 100%); box-shadow: 0 14px 22px -12px rgba(18, 53, 110, .95), 0 1.5px 0 rgba(255, 255, 255, .35) inset, 0 -3px 0 rgba(0, 0, 0, .25) inset; }
      #modal-token-siswa .modal-close-row button.ts-navy:not(#_):not(#__):hover:not(:disabled) { color: #fff7de; background: linear-gradient(135deg, #2f67c4 0%, #163f82 65%, #0e2b60 100%); filter: none; }
      #modal-token-siswa .modal-close-row button.ts-navy > i:first-child { color: #7a4a05; text-shadow: 0 1px 0 rgba(255, 255, 255, .5); background: radial-gradient(circle at 30% 20%, #fff3c4 0%, #f5b83d 45%, #c98512 100%); border-color: #f1d98a; }
      /* kartu pilihan: ikon timbul di kiri */
      #modal-token-siswa .ts-kunci > i.ts-ikon { margin-right: -.1rem; }
      #modal-token-siswa .ts-kunci { align-items: center; }
      #modal-token-siswa .ts-kec > summary > i.ts-ikon { width: 30px; height: 30px; border-radius: 10px; font-size: .82rem; color: #fff; }
      /* kartu susulan terbuka: kepala + sakelar */
      #modal-token-siswa .ts-sus { position: relative; padding: .9rem 1rem 1rem; border-color: #9fcfae; box-shadow: 0 14px 24px -20px rgba(17, 120, 63, .8), 0 1px 0 #fff inset; }
      #modal-token-siswa .ts-sus-kepala { display: flex; align-items: center; gap: .8rem; }
      #modal-token-siswa .ts-sus-kepala .ts-sus-judul { flex: 1 1 auto; min-width: 0; line-height: 1.3; }
      #modal-token-siswa .ts-sus-kepala .ts-sus-judul strong { display: block; font-size: .95rem; letter-spacing: .01em; color: #0d5a2f; }
      #modal-token-siswa .ts-sus-kepala .ts-sus-judul small { display: block; margin-top: .1rem; font-size: .76rem; font-weight: 600; color: #4f6f5c; }
      #modal-token-siswa .ts-sus-baru { display: inline-block; margin-left: .45rem; padding: .08rem .5rem; border-radius: 999px; font-size: .62rem; font-weight: 800; letter-spacing: .1em; vertical-align: middle; color: #7a4a05; background: linear-gradient(180deg, #fbe7a6, #f1c24f); border: 1px solid #d9a83c; box-shadow: 0 2px 4px -2px rgba(122, 82, 0, .6), 0 1px 0 rgba(255, 255, 255, .8) inset; }
      #modal-token-siswa .ts-sus .ts-sus-uraian { margin: .7rem 0 0; font-size: .82rem; line-height: 1.55; color: #33465f; }
      #modal-token-siswa .ts-sakelar { position: relative; flex: 0 0 auto; display: inline-block; width: 62px; height: 34px; margin: 0; cursor: pointer; }
      #modal-token-siswa .ts-sakelar input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; z-index: 2; }
      #modal-token-siswa .ts-sakelar .g { position: absolute; inset: 0; border-radius: 999px; background: linear-gradient(180deg, #cfd6e2, #e6eaf2); border: 1.5px solid #b9c3d3; box-shadow: inset 0 3px 6px rgba(0, 0, 0, .18), 0 1px 0 #fff; transition: background .2s ease, border-color .2s ease; }
      #modal-token-siswa .ts-sakelar .g::after { content: ""; position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%; background: radial-gradient(circle at 30% 25%, #fff 0%, #f3f5f9 55%, #cfd6e2 100%); box-shadow: 0 4px 7px -2px rgba(0, 0, 0, .4), 0 1px 0 #fff inset; transition: transform .2s cubic-bezier(.3, 1.4, .5, 1); }
      #modal-token-siswa .ts-sakelar input:checked + .g { background: linear-gradient(180deg, #11783f, #34c07c); border-color: #0d5a2f; }
      #modal-token-siswa .ts-sakelar input:checked + .g::after { transform: translateX(28px); background: radial-gradient(circle at 30% 25%, #fffbe8 0%, #fbe7a6 55%, #e1b447 100%); }
      #modal-token-siswa .ts-sakelar input:focus-visible + .g { box-shadow: 0 0 0 3px #fff, 0 0 0 5px #34c07c; }
      #modal-token-siswa .ts-sus .ts-sus-atur { padding: .75rem 0 0; }
      #modal-token-siswa .ts-sus .ts-sus-atur > label { font-size: .74rem; letter-spacing: .06em; text-transform: uppercase; }
      #modal-token-siswa .ts-sus .ts-sus-atur input[type=datetime-local] { width: 100%; max-width: 280px; padding: .55rem .7rem; background: #fff; border: 1.5px solid #b9d8c2; border-radius: 12px; font-size: .9rem; color: #0f2a52; }
      #modal-token-siswa .ts-sus .ts-chip { margin-top: .6rem; }
      #modal-token-siswa .ts-sus .ts-sus-ket { margin: .6rem 0 0; }
      @media (max-width: 520px) { #modal-token-siswa .ts-jadwal-judul small { display: none; } }`;
    document.head.appendChild(st);
  }

  async function buka(ujianId) {
    const u = (state.guru.ujianList || []).find(x => x.id === ujianId); if (!u) return;
    if (!(state.guru.daftarSiswa || []).length) {
      const r = await api('getDaftarSiswa', {});
      if (r && r.ok) state.guru.daftarSiswa = r.data;
    }
    const daftar = (state.guru.daftarSiswa || []).filter(s => s && s.id);
    if (!daftar.length) { toast('Belum ada data siswa. Impor atau tambahkan siswa dulu.', 'error'); return; }
    gaya();
    const lama = $('modal-token-siswa'); if (lama) lama.remove();
    daftar.sort((a, b) => String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) || String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    const ada = new Set(daftar.map(s => String(s.id)));
    T = { id: u.id, judul: u.judul, token: u.token, daftar, sibuk: false, pilih: new Set(siswaKhususUjian_(u).filter(id => ada.has(id))), kecuali: new Set(daftarDikecualikan_(u).filter(id => ada.has(id))), kunciManual: false };   // v43z283: kecuali = siswa dikecualikan
    const jw = jendelaKhususUjian_(u);
    const susAwal = (() => { const t = tokenSusulanSampai_(u); return (t !== null && t > Date.now()) ? t : null; })();   // v43z302: susulan yang sudah berakhir tampil tidak tercentang
    const kelas = Array.from(new Set(daftar.map(s => s.kelas || ''))).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
    const m = document.createElement('div'); m.id = 'modal-token-siswa'; m.className = 'modal-backdrop';
    m.innerHTML = `<div class="modal" style="max-width:600px"><h3><span class="ts-medali"><i class="fa-solid fa-user-clock"></i></span>Token Siswa Terpilih</h3>
      <p class="subtitle" style="margin:0">${esc(u.judul)} — token <strong>${esc(u.token)}</strong></p>
      <p class="subtitle" style="margin:.4rem 0">Centang siswa yang token-nya <strong>diaktifkan khusus</strong> (mis. siswa susulan karena sakit). Siswa tercentang boleh memasukkan token dan mengerjakan walau <strong>jadwal ujian sudah lewat</strong> dan walau kelasnya tidak aktif; tokennya juga tampil di layar siswa itu. Ujian harus berstatus <strong>aktif</strong>. Siswa yang sudah mulai mengerjakan tetap bisa melanjutkan.</p>
      <div class="ts-sus" id="ts-sus-box">
        <div class="ts-sus-kepala"><i class="ts-ikon ts-hijau fa-solid fa-door-open"></i>
          <div class="ts-sus-judul"><strong>Susulan Terbuka<span class="ts-sus-baru">BARU</span></strong><small>Untuk semua siswa aktif yang belum mengerjakan ujian ini</small></div>
          <label class="ts-sakelar" title="Nyalakan / matikan susulan terbuka"><input type="checkbox" id="ts-sus"${susAwal ? ' checked' : ''} aria-label="Buka susulan untuk semua siswa aktif yang belum mengerjakan"><span class="g"></span></label></div>
        <p class="ts-sus-uraian">Siswa yang akunnya <strong>aktif dan tidak terblokir</strong> bisa mengerjakan ujian ini walau jadwalnya sudah lewat atau kelasnya tidak dibuka, <strong>tanpa dicentang satu per satu</strong>. Urutan simulasi tetap berlaku (siswa wajib menyelesaikan ujian sebelumnya dulu). Siswa yang sudah mengerjakan tidak terpengaruh; siswa yang dikecualikan tetap ditolak. Ujian harus berstatus <strong>aktif</strong>.</p>
        <div class="ts-sus-atur" id="ts-sus-atur"><label for="ts-sus-sampai">Buka sampai (WITA) — wajib</label><input type="datetime-local" id="ts-sus-sampai" value="${lokal(susAwal)}">
          <div class="ts-chip"><span>Buka selama:</span>
            <button type="button" class="secondary ts-b ts-mini ts-hijau" data-sus-jam="24"><i class="fa-solid fa-calendar-day"></i>1 hari</button>
            <button type="button" class="secondary ts-b ts-mini ts-teal" data-sus-jam="72"><i class="fa-solid fa-calendar-week"></i>3 hari</button>
            <button type="button" class="secondary ts-b ts-mini ts-indigo" data-sus-jam="168"><i class="fa-solid fa-calendar-days"></i>7 hari</button></div></div>
        <div class="ts-sus-ket" id="ts-sus-ket"></div>
      </div>
      <label class="ts-kunci"><input type="checkbox" id="ts-otomatis"${String(u.susulan_otomatis || '') === '1' ? ' checked' : ''}><i class="ts-ikon ts-indigo fa-solid fa-clock-rotate-left"></i><span><strong>Susulan otomatis</strong> — setelah jadwal ujian ini lewat, siswa sasaran yang belum mengerjakan tetap bisa menyusul secara berurutan, tanpa batas waktu selama ujian Aktif. Bawaan: mati.</span></label>
      <label class="ts-kunci"><input type="checkbox" id="ts-kunci"${(T.kecuali.size && !T.pilih.size) ? '' : ' checked'}><i class="ts-ikon ts-rose fa-solid fa-lock"></i><span><strong>Nonaktifkan token semua kelas</strong> — siswa lain ditolak, hanya siswa yang dicentang yang bisa mengerjakan.<br><span style="color:var(--c-muted)">Saat ini: <span id="ts-kelas-kini"></span>. Untuk membuka kelas lagi nanti, pakai tombol Token Kelas.</span><span id="ts-kunci-ket" style="display:block;margin-top:.3rem;font-weight:700"></span></span></label>
      <label class="ts-kunci"><input type="checkbox" id="ts-bebas"${tokenBebasUrutan_(u) ? ' checked' : ''}><i class="ts-ikon ts-indigo fa-solid fa-forward-fast"></i><span><strong>Bebaskan siswa terpilih dari urutan simulasi</strong> — siswa tercentang boleh mengerjakan ujian ini tanpa menyelesaikan ujian aktif sebelumnya.<br><span style="color:var(--c-muted)">Biarkan kosong untuk siswa susulan: mereka tetap mengerjakan berurutan (Literasi 1, Numerasi 1, dst.).</span></span></label>
      <div class="ts-jadwal">
        <div class="ts-jadwal-judul"><span class="ts-medali"><i class="fa-solid fa-clock"></i></span>Jadwal aktif token siswa<small>opsional</small></div>
        <div class="ts-jadwal-grid">
          <label>Aktif mulai<input type="datetime-local" id="ts-dari" value="${lokal(jw.dari)}"></label>
          <label>Nonaktif otomatis pada<input type="datetime-local" id="ts-sampai" value="${lokal(jw.sampai)}"></label>
        </div>
        <div class="ts-chip"><span>Nonaktif otomatis dalam:</span>
          <button type="button" class="secondary ts-b ts-mini ts-langit" data-jam="1"><i class="fa-regular fa-clock"></i>1 jam</button><button type="button" class="secondary ts-b ts-mini ts-langit" data-jam="2"><i class="fa-regular fa-clock"></i>2 jam</button><button type="button" class="secondary ts-b ts-mini ts-langit" data-jam="3"><i class="fa-regular fa-clock"></i>3 jam</button><button type="button" class="secondary ts-b ts-mini ts-teal" data-jam="24"><i class="fa-solid fa-calendar-day"></i>1 hari</button><button type="button" class="secondary ts-b ts-mini ts-jingga" id="ts-hapus-jadwal"><i class="fa-solid fa-infinity"></i>Tanpa batas</button></div>
        <div class="ts-info">Kosongkan <strong>Aktif mulai</strong> = aktif begitu disimpan. Kosongkan <strong>Nonaktif otomatis</strong> = aktif sampai dimatikan manual. Setelah waktu nonaktif lewat, siswa terpilih diperlakukan seperti siswa biasa lagi; yang sudah mulai mengerjakan tetap bisa melanjutkan.</div>
      </div>
      <div class="ts-tools">
        <input type="search" id="ts-cari" placeholder="Cari nama / NISN..." autocomplete="off">
        <select id="ts-kelas"><option value="">Semua kelas</option>${kelas.map(k => `<option value="${esc(k)}">${esc(k || '(tanpa kelas)')}</option>`).join('')}</select>
        <button type="button" class="secondary ts-b ts-hijau" id="ts-semua"><i class="fa-solid fa-users"></i>Pilih semua</button>
        <button type="button" class="secondary ts-b ts-jingga" id="ts-kosong"><i class="fa-solid fa-eraser"></i>Kosongkan</button>
        <button type="button" class="secondary ts-b ts-indigo" id="ts-hanya" aria-pressed="false" title="Tampilkan hanya siswa yang dicentang, berurutan, tanpa perlu menggulir satu per satu"><i class="fa-solid fa-filter"></i> <span id="ts-hanya-t">Terpilih saja</span></button>
      </div>
      <div class="ts-list" id="ts-list"></div>
      <p class="ts-info" id="ts-info"></p>
      <details class="ts-kec" id="ts-kec-box"${T.kecuali.size ? ' open' : ''}>
        <summary><i class="ts-ikon ts-rose fa-solid fa-user-slash"></i> Kecualikan siswa dari ujian ini<small id="ts-kec-n"></small></summary>
        <p class="subtitle" style="margin:0 0 .6rem">Siswa yang dicentang di sini <strong>tidak dihitung dalam urutan simulasi</strong> (tidak menahan ujian berikutnya), <strong>tidak melihat ujian ini</strong> di layar token, dan <strong>ditolak</strong> saat memasukkan token. Cocok untuk siswa pindahan / sakit panjang. Siswa yang sudah punya sesi berjalan tetap bisa melanjutkan. Bawaan: kosong. Satu siswa tidak bisa sekaligus terpilih dan dikecualikan.</p>
        <div class="ts-tools">
          <input type="search" id="ts-kec-cari" placeholder="Cari nama / NISN..." autocomplete="off">
          <select id="ts-kec-kelas"><option value="">Semua kelas</option>${kelas.map(k => `<option value="${esc(k)}">${esc(k || '(tanpa kelas)')}</option>`).join('')}</select>
          <button type="button" class="secondary ts-b ts-jingga" id="ts-kec-kosong"><i class="fa-solid fa-eraser"></i>Kosongkan</button>
          <button type="button" class="secondary ts-b ts-rose" id="ts-kec-hanya" aria-pressed="false" title="Tampilkan hanya siswa yang dicentang, berurutan, tanpa perlu menggulir satu per satu"><i class="fa-solid fa-filter"></i> <span id="ts-kec-hanya-t">Terpilih saja</span></button>
        </div>
        <div class="ts-list" id="ts-kec-list"></div>
      </details>
      <div class="modal-close-row"><button type="button" class="secondary ts-b ts-rose" onclick="TokenSiswa.tutup()"><i class="fa-solid fa-xmark"></i><span>Batal</span></button><button type="button" class="accent ts-b ts-navy" id="ts-simpan" onclick="TokenSiswa.simpan()"><i class="fa-solid fa-floppy-disk"></i><span id="ts-simpan-t">Simpan</span></button></div></div>`;
    document.body.appendChild(m);
    $('ts-kelas-kini').innerHTML = ringkasTokenKelasSaja_(u);
    m.querySelectorAll('.ts-chip button[data-jam]').forEach(b => b.addEventListener('click', () => {
      const awal = !isNaN(inputWitaKeMs_($('ts-dari').value)) ? inputWitaKeMs_($('ts-dari').value) : Date.now();
      $('ts-sampai').value = lokal(awal + Number(b.getAttribute('data-jam')) * 3600000);
    }));
    $('ts-hapus-jadwal').addEventListener('click', () => { $('ts-sampai').value = ''; });
    $('ts-kunci').addEventListener('change', () => { T.kunciManual = true; ringkas(); });
    // v43z302: susulan terbuka
    const susAtur = () => {
      const on = !!$('ts-sus').checked, at = $('ts-sus-atur'); if (at) at.style.display = on ? '' : 'none';
      const inp = $('ts-sus-sampai'); if (on && inp && !inp.value) inp.value = lokal(Date.now() + 72 * 3600000);   // bawaan: 3 hari
      const ket = $('ts-sus-ket');
      if (ket) {
        if (on && u.status !== 'aktif') { ket.style.color = '#b33a3a'; ket.textContent = 'Perhatian: ujian ini berstatus NONAKTIF, jadi susulan belum berlaku. Aktifkan ujiannya dulu di daftar ujian.'; }
        else if (on) { ket.style.color = '#2d6a3f'; ket.textContent = 'Setelah batas waktu lewat, ujian ini kembali mengikuti jadwal & token kelas biasa. Siswa yang sedang mengerjakan tetap bisa melanjutkan.'; }
        else ket.textContent = '';
      }
      ringkas();
    };
    $('ts-sus').addEventListener('change', susAtur);
    $('ts-otomatis').addEventListener('change', () => ringkas());   // v43z523
    m.querySelectorAll('[data-sus-jam]').forEach(b => b.addEventListener('click', () => { $('ts-sus-sampai').value = lokal(Date.now() + Number(b.getAttribute('data-sus-jam')) * 3600000); }));   // v43z284: guru mengubah kotaknya sendiri -> tidak ditimpa otomatis

    const tampil = () => {
      const k = $('ts-kelas').value, q = $('ts-cari').value.trim().toLowerCase();
      return T.daftar.filter(s => (!T.hanya || T.pilih.has(String(s.id))) && (!k || (s.kelas || '') === k) && (!q || String(s.nama || '').toLowerCase().includes(q) || String(s.nisn || '').toLowerCase().includes(q)));
    };
    const ringkas = () => {
      const n = T.pilih.size;
      $('ts-info').textContent = n ? n + ' siswa dipilih — token aktif khusus untuk mereka.' : 'Belum ada siswa dipilih (tidak ada token khusus).';
      labelSimpan(n ? 'Simpan (' + n + ' siswa)' : 'Simpan');
      const bh = $('ts-hanya'); if (bh) { bh.classList.toggle('aktif', !!T.hanya); bh.setAttribute('aria-pressed', T.hanya ? 'true' : 'false'); $('ts-hanya-t').textContent = 'Terpilih saja' + (n ? ' (' + n + ')' : ''); }
      const nk = T.kecuali.size; $('ts-kec-n').textContent = nk ? nk + ' dikecualikan' : '';
      const bk = $('ts-kec-hanya'); if (bk) { bk.classList.toggle('aktif', !!T.hanyaK); bk.setAttribute('aria-pressed', T.hanyaK ? 'true' : 'false'); $('ts-kec-hanya-t').textContent = 'Terpilih saja' + (nk ? ' (' + nk + ')' : ''); }
      // v43z284: hanya ada siswa dikecualikan (tanpa siswa terpilih) -> kotak "Nonaktifkan token semua kelas" otomatis tidak tercentang,
      // supaya kelas tetap terbuka dan hanya siswa dikecualikan yang ditolak. Bila guru sudah mengubah kotaknya sendiri, pilihannya dihormati.
      const susOn = !!($('ts-sus') || {}).checked;   // v43z302: susulan tanpa siswa terpilih juga tidak boleh otomatis mengunci semua kelas
      const kk = $('ts-kunci'), hanyaKec = (nk > 0 || susOn || !!($('ts-otomatis') || {}).checked) && n === 0;
      if (kk && !T.kunciManual) kk.checked = !hanyaKec;
      const ket = $('ts-kunci-ket');
      if (ket) {
        if (hanyaKec && kk && kk.checked) { ket.style.color = '#b33a3a'; ket.textContent = 'Perhatian: dengan kotak ini tercentang, SEMUA kelas terkunci' + (nk ? ' (bukan hanya ' + nk + ' siswa yang dikecualikan)' : '') + '. Hapus centang bila kelas harus tetap terbuka.'; }
        else if (hanyaKec) { ket.style.color = '#2d6a3f'; ket.textContent = nk ? 'Kelas tetap terbuka; hanya ' + nk + ' siswa yang dikecualikan akan ditolak.' : 'Token kelas tidak diubah; susulan dibuka sementara untuk semua siswa aktif.'; }
        else ket.textContent = '';
      }
    };
    const tampilK = () => {
      const k = $('ts-kec-kelas').value, q = $('ts-kec-cari').value.trim().toLowerCase();
      return T.daftar.filter(s => (!T.hanyaK || T.kecuali.has(String(s.id))) && (!k || (s.kelas || '') === k) && (!q || String(s.nama || '').toLowerCase().includes(q) || String(s.nisn || '').toLowerCase().includes(q)));
    };
    const gambarK = () => {
      const t = tampilK();
      $('ts-kec-list').innerHTML = t.length ? t.map(s => `<label class="ts-item${T.kecuali.has(String(s.id)) ? ' on' : ''}"><input type="checkbox" data-id="${esc(s.id)}"${T.kecuali.has(String(s.id)) ? ' checked' : ''}><span class="n">${esc(s.nama || '(tanpa nama)')}</span><span class="m">${esc(s.kelas || '')}${s.nisn ? ' · ' + esc(s.nisn) : ''}</span></label>`).join('')
        : '<div class="ts-kosong">' + (T.hanyaK && !T.kecuali.size ? 'Belum ada siswa yang dicentang.' : 'Tidak ada siswa yang cocok.') + '</div>';
      ringkas();
    };
    const gambar = () => {
      const t = tampil();
      $('ts-list').innerHTML = t.length ? t.map(s => `<label class="ts-item${T.pilih.has(String(s.id)) ? ' on' : ''}"><input type="checkbox" data-id="${esc(s.id)}"${T.pilih.has(String(s.id)) ? ' checked' : ''}><span class="n">${esc(s.nama || '(tanpa nama)')}</span><span class="m">${esc(s.kelas || '')}${s.nisn ? ' · ' + esc(s.nisn) : ''}</span></label>`).join('')
        : '<div class="ts-kosong">' + (T.hanya && !T.pilih.size ? 'Belum ada siswa yang dicentang.' : 'Tidak ada siswa yang cocok.') + '</div>';
      ringkas();
    };
    $('ts-hanya').addEventListener('click', () => { T.hanya = !T.hanya; if (T.hanya) { $('ts-cari').value = ''; $('ts-kelas').value = ''; } gambar(); });   // v43z286: filter "Terpilih saja" (urutan daftar tidak diubah)
    $('ts-kelas').addEventListener('change', gambar);
    $('ts-cari').addEventListener('input', gambar);
    $('ts-semua').addEventListener('click', () => { tampil().forEach(s => { T.pilih.add(String(s.id)); T.kecuali.delete(String(s.id)); }); gambar(); gambarK(); });
    $('ts-kosong').addEventListener('click', () => { T.pilih = new Set(); gambar(); });
    $('ts-kec-hanya').addEventListener('click', () => { T.hanyaK = !T.hanyaK; if (T.hanyaK) { $('ts-kec-cari').value = ''; $('ts-kec-kelas').value = ''; } gambarK(); });   // v43z294
    $('ts-kec-kelas').addEventListener('change', gambarK);
    $('ts-kec-cari').addEventListener('input', gambarK);
    $('ts-kec-kosong').addEventListener('click', () => { T.kecuali = new Set(); gambarK(); });
    $('ts-kec-list').addEventListener('change', (e) => {
      const c = e.target; if (!c || c.type !== 'checkbox') return;
      const id = c.getAttribute('data-id');
      if (c.checked) { T.kecuali.add(id); T.pilih.delete(id); } else T.kecuali.delete(id);   // satu siswa tidak bisa terpilih sekaligus dikecualikan
      gambar(); gambarK();
    });
    $('ts-list').addEventListener('change', (e) => {
      const c = e.target; if (!c || c.type !== 'checkbox') return;
      const id = c.getAttribute('data-id'); if (c.checked) { T.pilih.add(id); T.kecuali.delete(id); } else T.pilih.delete(id);   // v43z283: mencentang di sini melepas dari daftar dikecualikan
      const baris = c.closest('.ts-item'); if (baris) baris.classList.toggle('on', c.checked);
      ringkas(); if (c.checked) gambarK();
    });
    gambar(); gambarK(); susAtur();
  }

  function tutup() { const m = $('modal-token-siswa'); if (m) m.remove(); T = null; }

  async function simpan() {
    if (!T || T.sibuk) return;
    const kunci = !!$('ts-kunci').checked, ids = Array.from(T.pilih);
    if (kunci && !ids.length) {
      const nKecK = T.kecuali.size;   // v43z284: teksnya membedakan "hanya mengecualikan siswa" dari "kunci semua kelas"
      const ya = await Dialog.konfirmasi(nKecK ? {
        judul: 'Seluruh kelas akan terkunci', tipe: 'warning', ikon: 'fa-user-lock',
        pesan: `Anda mengecualikan **${nKecK} siswa**, tetapi kotak **Nonaktifkan token semua kelas** masih tercentang. Akibatnya **SEMUA kelas terkunci** dan tidak ada siswa yang bisa mengerjakan **${T.judul}** — bukan hanya ${nKecK} siswa yang dikecualikan.\n\nBila hanya ingin menolak siswa yang dikecualikan, pilih **Periksa Lagi**, hapus centang kotak itu, lalu simpan.`,
        teksYa: 'Ya, Kunci Semua Kelas', teksBatal: 'Periksa Lagi'
      } : {
        judul: 'Tidak ada siswa dipilih', tipe: 'warning', ikon: 'fa-user-lock',
        pesan: `Tidak ada siswa yang dicentang, sedangkan token **semua kelas akan dinonaktifkan**. Akibatnya tidak ada siswa yang bisa mengerjakan **${T.judul}**.\n\nLanjutkan?`,
        teksYa: 'Ya, Lanjutkan'
      });
      if (!ya) return;
    }
    const vDari = $('ts-dari').value, vSampai = $('ts-sampai').value;
    const tDari = vDari ? inputWitaKeMs_(vDari) : NaN, tSampai = vSampai ? inputWitaKeMs_(vSampai) : NaN;
    if (ids.length && !isNaN(tDari) && !isNaN(tSampai) && tSampai <= tDari) { toast('Waktu nonaktif harus setelah waktu aktif.', 'error'); return; }
    if (ids.length && !isNaN(tSampai) && tSampai <= Date.now()) {
      const ya = await Dialog.konfirmasi({
        judul: 'Waktu nonaktif sudah lewat', tipe: 'warning', ikon: 'fa-clock',
        pesan: 'Waktu **nonaktif otomatis** sudah terlewat, sehingga token siswa terpilih langsung **tidak aktif**.\n\nLanjutkan?',
        teksYa: 'Ya, Lanjutkan'
      });
      if (!ya) return;
    }
    // v43z302: susulan terbuka (wajib berbatas waktu)
    const susOn = !!($('ts-sus') || {}).checked, vSus = ($('ts-sus-sampai') || {}).value, tSus = vSus ? inputWitaKeMs_(vSus) : NaN;
    if (susOn && isNaN(tSus)) { toast('Isi batas waktu "Buka sampai" untuk susulan.', 'error'); return; }
    if (susOn && tSus <= Date.now()) { toast('Batas waktu susulan harus setelah sekarang.', 'error'); return; }
    if (susOn && tSus > Date.now() + 90 * 86400000) { toast('Batas waktu susulan maksimal 90 hari dari sekarang.', 'error'); return; }
    T.sibuk = true; const btn = $('ts-simpan'); if (btn) { btn.disabled = true; labelSimpan('Menyimpan...'); }
    const otomatis = ($('ts-otomatis') || {}).checked ? '1' : '0';   // v43z523
    const res = await api('setTokenSiswa', { ujianId: T.id, siswa: JSON.stringify(ids), kunciKelas: kunci, kecuali: JSON.stringify(Array.from(T.kecuali)), bebas: !!($('ts-bebas') || {}).checked, susulanSampai: susOn ? new Date(tSus).toISOString() : '', susulanOtomatis: otomatis, dari: isNaN(tDari) ? '' : new Date(tDari).toISOString(), sampai: isNaN(tSampai) ? '' : new Date(tSampai).toISOString() });
    if (!res || !res.ok) {
      T.sibuk = false; if (btn) { btn.disabled = false; labelSimpan('Simpan'); }
      toast((res && res.error) || 'Gagal menyimpan token siswa.', 'error'); return;
    }
    const u = (state.guru.ujianList || []).find(x => x.id === T.id);
    if (u) {
      u.token_siswa = res.siswa !== undefined ? res.siswa : (ids.length && !T.kecuali.size ? JSON.stringify(ids.concat(isNaN(tDari) ? [] : ['~dari:' + new Date(tDari).toISOString()], isNaN(tSampai) ? [] : ['~sampai:' + new Date(tSampai).toISOString()])) : '');
      u.susulan_otomatis = otomatis;
      if (kunci) u.token_kelas = res.kelas !== undefined ? res.kelas : '[]';
      const el = $('tk-ringkas-' + T.id); if (el) el.innerHTML = ringkasTokenKelas_(u);
    }
    const judul = T.judul, nKec = T.kecuali.size; tutup();
    toast((susOn ? 'Susulan dibuka untuk semua siswa aktif sampai ' + new Date(tSus).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '. ' : '') + (nKec ? nKec + ' siswa dikecualikan dari "' + judul + '". ' : '') + (ids.length ? `Token "${judul}" diaktifkan untuk ${ids.length} siswa terpilih${kunci ? '; kelas lain dinonaktifkan' : ''}.` : ((susOn || otomatis === '1') && !kunci) ? '' : `Token siswa terpilih untuk "${judul}" dikosongkan${kunci ? '; token semua kelas dinonaktifkan' : ''}.`), 'success');
  }

  return { buka, tutup, simpan };
})();
window.TokenSiswa = TokenSiswa;
