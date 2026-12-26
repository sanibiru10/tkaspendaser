// v43z581 — Esc, panel setengah layar di HP, foto asli teratas di daftar pilihan.
// v43z580 — Pilih tema: tampilan mewah, tema foto asli paling atas, tombol Keluar.
// v43z537 — Ganti tema halaman Leaderboard & Leaderboard Survei (hanya Portal Guru, tersimpan di perangkat ini).
// Hanya CSS: tidak memanggil server.
(function () {
  const KUNCI = 'lbTema.v1';
  // [nama, warna utama, warna tua]
  const WARNA = [['Bawaan'], ['Samudra', '#0369a1', '#0c3b5e'], ['Zamrud', '#047857', '#064033'], ['Ungu Royal', '#6d28d9', '#35126e'],
    ['Merah Marun', '#9f1239', '#4c0519'], ['Senja', '#ea580c', '#7c2d12'], ['Merah Muda', '#db2777', '#701a45'], ['Toska', '#0d9488', '#0f3f3b'],
    ['Emas', '#a16207', '#422006'], ['Grafit', '#475569', '#0f172a'], ['Indigo', '#4338ca', '#1e1b4b'], ['Hutan', '#4d7c0f', '#1a2e05'],
    ['Safir', '#1e40af', '#0b1b4a'], ['Anggur', '#86198f', '#3b0764'], ['Tembaga', '#9a4a1f', '#3f1d0b'], ['Laut Dalam', '#155e75', '#082f3a'],
    ['Zaitun', '#657224', '#2b300f'], ['Burgundi', '#7f1d3d', '#2e0715'], ['Malam Biru', '#27406e', '#0a1224'], ['Kopi', '#6f4e37', '#2a1a10']];
  const KARTU = [['', 'Bawaan'], ['kaca', 'Kaca bening'], ['garis', 'Garis tebal'], ['neon', 'Cahaya neon'], ['kotak', 'Kotak tegas'], ['bulat', 'Bingkai lembut'], ['pita', 'Pita atas'], ['pekat', 'Warna pekat'], ['piagam', 'Piagam'], ['marmer', 'Marmer'], ['beludru', 'Beludru & emas'], ['sampanye', 'Sampanye'], ['porselen', 'Porselen'], ['bingkai', 'Bingkai ganda'], ['lengkung', 'Sutra emas'], ['perisai', 'Platinum'], ['kristal', 'Kristal'], ['panggung', 'Panggung bernomor'], ['zamrud', 'Zamrud istana'], ['tirai', 'Tirai merah'], ['mutiara', 'Mutiara'], ['onyx', 'Onyx emas']];
  const LETAK = [['', 'Bawaan'], ['tangga', 'Tangga juara'], ['sejajar', 'Sejajar 1-2-3'], ['mahkota', 'Juara 1 di atas'], ['daftar', 'Daftar ke bawah'], ['miring', 'Kipas miring']];
  const TABEL = [['', 'Bawaan'], ['zebra', 'Belang'], ['kartu', 'Baris kartu'], ['kisi', 'Kisi'], ['pekat', 'Judul berwarna'], ['halus', 'Garis halus'], ['elegan', 'Elegan']];
  const LATAR = [['', 'Bawaan'], ['lembut', 'Gradasi lembut'], ['titik', 'Titik-titik'], ['garis', 'Garis serong'], ['sorot', 'Sorot panggung'], ['linen', 'Linen'], ['aura', 'Aura dua sudut']];
  const HURUF = [['', 'Bawaan'], ['poppins', 'Modern (Poppins)'], ['playfair', 'Klasik (Playfair)'], ['cormorant', 'Anggun (Cormorant)'], ['serif', 'Buku (Georgia)']];
  const SIAP = [['👑 Sutra', [8, 14, 0, 6, 5, 2]], ['🥇 Platinum', [12, 15, 0, 6, 1, 2]], ['💎 Kristal', [1, 16, 0, 5, 6, 1]], ['🏆 Panggung', [19, 17, 2, 6, 4, 2]],
    ['🌿 Zamrud', [2, 18, 1, 6, 5, 3]], ['🎭 Tirai', [17, 19, 0, 6, 4, 2]], ['🤍 Mutiara', [9, 20, 0, 5, 6, 3]], ['🖤 Onyx', [9, 21, 1, 6, 1, 2]]];
  // v43z549: tema alam. Hiasan memakai emoji di dalam CSS (tidak mengunduh gambar).
  // [kunci, nama, warna, gelap?, gradasi atas, gradasi bawah, lambang juara 1, 2, 3]
  const ALAM = [['satwa', '🦁 Satwa Rimba', 14, false, '#fff8e8', '#f0d9a8', '🦁', '🦅', '🐯'],
    ['bunga', '🌹 Taman Bunga', 6, false, '#fff7fa', '#f9d5e2', '🌹', '🌺', '🌼'],
    ['sakura', '🌸 Sakura', 6, false, '#ffffff', '#fbe3ec', '🌸', '💮', '🏵️'],
    ['rimba', '🌳 Hutan', 11, true, '#1f4d2b', '#0c2413', '🌳', '🌲', '🌿'],
    ['air', '💧 Air Jernih', 7, false, '#f4feff', '#c3ecf4', '💎', '💧', '🫧'],
    ['laut', '🐬 Samudra', 15, true, '#0d5c7d', '#04233a', '🐬', '🐠', '🐚'],
    ['kupu', '🦋 Kupu-kupu', 3, false, '#fbf8ff', '#e6dbfa', '🦋', '🌷', '🍀'],
    ['malam', '🌙 Langit Malam', 18, true, '#232c5c', '#0a0e24', '🌟', '🌙', '✨'],
    ['gunung', '🌋 Gunung Fajar', 14], ['sawah', '🌾 Sawah', 16], ['aurora', '🌌 Aurora', 7], ['pantai', '🌅 Pantai Senja', 5],
    ['salju', '❄️ Salju', 1], ['pesta', '🎆 Kembang Api', 18], ['granit', '🖤 Marmer Emas', 8], ['ukiran', '🏵️ Ukiran Emas', 19],
    ['deco', '💠 Safir Deco', 12], ['rosegold', '🌷 Rose Gold', 4], ['sutera', '🔮 Sutera Ungu', 3], ['istana', '💚 Sutera Zamrud', 2],
    ['bokeh', '✨ Kilau Emas', 8], ['prisma', '💎 Prisma', 10], ['parang', '🥮 Batik Parang', 14], ['teratai', '🪷 Teratai', 7],
    ['terjun', '🏞️ Air Terjun', 2], ['danau', '🏔️ Danau', 1], ['gugur', '🍁 Musim Gugur', 14], ['bambu', '🎋 Bambu', 11],
    ['lavender', '🪻 Lavender', 3], ['daun', '🍃 Daun Tropis', 2], ['gurun', '🏜️ Gurun', 5], ['matahari', '🌻 Bunga Matahari', 8],
    ['pelangi', '🌈 Pelangi', 1], ['ombak', '🌊 Ombak', 15], ['hujan', '🌧️ Hujan', 9], ['kunang', '✨ Kunang-kunang', 11],
    ['koi', '🎏 Kolam Koi', 7], ['merak', '🦚 Bulu Merak', 2], ['tulip', '🌷 Kebun Tulip', 6], ['teh', '🍵 Kebun Teh', 16],
    ['purnama', '🌕 Purnama Laut', 18], ['kota', '🌃 Kota Malam', 10], ['bimasakti', '🌌 Bima Sakti', 3], ['lentera', '🏮 Lentera', 4],
    ['pura', '🛕 Pura Purnama', 13], ['kemah', '⛺ Kemah', 7], ['meteor', '☄️ Meteor', 12], ['sabit', '🌙 Bulan Sabit', 10]];
  ALAM.forEach(a => {
    SIAP.push([a[1], [a[2], KARTU.length, 0, 6, LATAR.length, 2]]);
    KARTU.push([a[0], a[1]]); LATAR.push([a[0], a[1]]);
  });

  // v43z558: tema minimalis elegan (hanya CSS). Ditambahkan di akhir daftar supaya pilihan tersimpan tidak bergeser.
  // [kunci, nama, warna, gelap?, kartu, aksen, latar]
  const MINIM = [['mputih', '⚪ Putih Bersih', 9, false, '#ffffff', '#111827', '#f7f7f8'],
    ['mgading', '🤎 Gading', 19, false, '#fdfaf3', '#a88a52', '#f6f1e6'],
    ['mbatu', '🩶 Abu Batu', 9, false, '#f4f4f2', '#57534e', '#ebebe8'],
    ['marang', '⚫ Arang', 9, true, '#1f2125', '#c9a96a', '#f3f3f2'],
    ['mdongker', '🔵 Dongker', 18, true, '#16233f', '#d6b978', '#f1f3f8'],
    ['msage', '🟢 Sage', 16, false, '#f5f8f3', '#64785a', '#eaf0e6'],
    ['mblush', '🌸 Blush', 6, false, '#fff8f8', '#a8626e', '#f9eeef'],
    ['memas', '🟡 Garis Emas', 8, false, '#ffffff', '#b8912f', '#fbf9f4']];
  const AWAL_MINIM = SIAP.length;
  MINIM.forEach(m => {
    SIAP.push([m[1], [m[2], KARTU.length, 0, 5, LATAR.length, 1]]);
    KARTU.push([m[0], m[1]]); LATAR.push([m[0], m[1]]);
  });

  // v43z559: angkasa, hutan, laut dalam. Ditambahkan di akhir supaya pilihan tersimpan tidak bergeser.
  const BARU = [['saturnus', '🪐 Saturnus', 18], ['bumi', '🌍 Orbit Bumi', 12], ['nebula', '🌠 Nebula', 3], ['rembulan', '🌑 Permukaan Bulan', 9],
    ['fajarrimba', '🌲 Rimba Fajar', 11], ['tropis', '🌴 Hutan Tropis', 2], ['rimbasalju', '🌨️ Rimba Salju', 1], ['ubur', '🪼 Laut Dalam', 15]];
  const AWAL_BARU = SIAP.length;
  BARU.forEach(a => {
    ALAM.push(a); SIAP.push([a[1], [a[2], KARTU.length, 0, 6, LATAR.length, 2]]);
    KARTU.push([a[0], a[1]]); LATAR.push([a[0], a[1]]);
  });

  // v43z560: planet. Ditambahkan di akhir supaya pilihan tersimpan tidak bergeser.
  const PLANET = [['pbumi', '🌍 Planet Bumi', 12], ['mars', '🔴 Mars', 14], ['jupiter', '🟠 Jupiter', 19], ['neptunus', '🔵 Neptunus', 12],
    ['suryaku', '☀️ Tata Surya', 8], ['galaksi', '🌀 Galaksi Spiral', 3], ['gerhana', '🌘 Gerhana', 9], ['roket', '🚀 Roket', 10]];
  const AWAL_PLANET = SIAP.length;
  PLANET.forEach(a => {
    ALAM.push(a); SIAP.push([a[1], [a[2], KARTU.length, 0, 6, LATAR.length, 2]]);
    KARTU.push([a[0], a[1]]); LATAR.push([a[0], a[1]]);
  });

  // v43z571: koleksi 100 bunga (tema-bunga.js). Ditambahkan di akhir supaya pilihan tersimpan tidak bergeser.
  const AWAL_BUNGA = SIAP.length, BUNGA = window.TemaBunga?.DAFTAR || [];
  BUNGA.forEach(([k, nama, warna]) => {
    ALAM.push([k, nama]); SIAP.push([nama, [warna, KARTU.length, 0, 6, LATAR.length, 2]]);
    KARTU.push([k, nama]); LATAR.push([k, nama]);
  });
  // 100 bunga memakai satu aturan CSS bersama ([data-tk^="f-"]) supaya halaman tetap ringan
  const GAYA = ALAM.filter(a => !a[0].startsWith('f-')).concat(BUNGA.length ? [['f-']] : []);
  const bersama = t => t.replace(/\[(data-t[kb])="f-"\]/g, '[$1^="f-"]');

  const BAGIAN = [['Warna', WARNA.map(w => w[0])], ['Kartu juara', KARTU.map(x => x[1])], ['Tata letak juara', LETAK.map(x => x[1])], ['Tabel', TABEL.map(x => x[1])], ['Latar', LATAR.map(x => x[1])], ['Huruf', HURUF.map(x => x[1])]];
  const AWAL = [0, 0, 0, 0, 0, 0];

  let riwayat = [AWAL], posisi = 0;
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI));
    if (s) s.r = s.r.map(t => t.length === 5 ? t.concat(0) : t);
    if (s && s.r.every(t => t.length === AWAL.length && t.every((n, i) => n >= 0 && n < BAGIAN[i][1].length)) && s.r[s.p]) { riwayat = s.r; posisi = s.p; }
  } catch (e) { }

  const P = '#guru-portal .lb-root', K = k => `${P}[data-tk="${k}"] .lb-podium .lb-pod.lb-pod`, L = l => `${P}[data-tl="${l}"] .lb-podium`;
  const T = t => `${P}[data-tt="${t}"] table.lb-table`, B = b => `${P}[data-tb="${b}"] > .panel`;
  const css = `
${P} .lb-pod.g1{--m:#d99a00;--mm:#fff4c2} ${P} .lb-pod.g2{--m:#64748b;--mm:#e8edf4} ${P} .lb-pod.g3{--m:#b4632a;--mm:#fbe3d0}
${K('kaca')}{background:color-mix(in srgb,var(--mm) 55%,transparent);backdrop-filter:blur(8px);border:1px solid var(--m);color:#14213d}
${K('garis')}{background:#fff;border:5px solid var(--m);box-shadow:6px 6px 0 var(--m);color:#14213d}
${K('neon')}{background:#111827;color:#fff;border:2px solid var(--m);box-shadow:0 0 8px var(--m),0 0 26px var(--m)}
${K('kotak')}{border-radius:4px;background:var(--mm);border:2px solid var(--m);box-shadow:none;color:#14213d}
${K('bulat')}{border-radius:14px;padding-left:.8rem;padding-right:.8rem;box-shadow:inset 0 0 0 4px rgba(255,255,255,.7),0 16px 28px -18px var(--m)}
${K('pita')}{background:#fff;border:1px solid var(--mm);border-top:14px solid var(--m);color:#14213d}
${K('pekat')}{background:var(--m);border-color:var(--m);color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.4)}
${K('piagam')}{background:#fffaf0;border:8px double var(--m);border-radius:8px;color:#3b2a14}
${K('neon')} .lb-pod-mini span,${K('pekat')} .lb-pod-mini span{background:rgba(0,0,0,.35);color:#fff}
${K('neon')} .lb-pod-nilai,${K('pekat')} .lb-pod-nilai{text-shadow:none;color:#fff}
${K('neon')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${K('neon')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *,${K('pekat')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${K('pekat')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *,\n${K('beludru')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${K('beludru')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *,${K('zamrud')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${K('zamrud')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *,${K('tirai')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${K('tirai')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *,${K('onyx')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${K('onyx')} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *{color:#fff!important;-webkit-text-fill-color:#fff!important}\n${K('beludru')} .lb-pod-mini span,${K('zamrud')} .lb-pod-mini span,${K('tirai')} .lb-pod-mini span,${K('onyx')} .lb-pod-mini span{background:rgba(255,255,255,.1)}
${P}[data-tk] .lb-pod :is(.lb-pod-nama,.lb-pod-kelas,.lb-pod-nilai,.lb-pod-mini span){min-width:0;max-width:100%;overflow-wrap:anywhere}
${P}[data-tk] .lb-pod .lb-pod-mini{align-self:stretch}
${K('marmer')}{background:linear-gradient(115deg,#fff 0 32%,#eceef2 34%,#fff 38% 63%,#e7e9ee 65%,#fff 70%);border:1px solid #cfd3da;border-bottom:6px solid var(--m);color:#1f2937}
${K('beludru')}{background:radial-gradient(circle at 50% 0,#3d2352,#190d26 75%);border:2px solid #d4af37;box-shadow:inset 0 0 0 4px #190d26,inset 0 0 0 5px rgba(212,175,55,.55),0 16px 30px -16px #000}
${K('sampanye')}{background:linear-gradient(170deg,#fffaf0,#f1dfbc);border:1px solid #b9975b;box-shadow:inset 0 0 0 3px rgba(255,255,255,.8),0 14px 28px -18px #7a5c24;color:#3f2f14}
${K('porselen')}{background:#fff;border:1px solid #e5e7eb;border-radius:28px;box-shadow:0 22px 34px -22px rgba(15,23,42,.45);color:#111827}
${K('bingkai')}{background:var(--mm);border:2px solid var(--m);outline:1px solid var(--m);outline-offset:-8px;border-radius:14px;color:#1f2937}
${T('halus')} td,${T('halus')} th{border-bottom:1px solid color-mix(in srgb,var(--lb-acc) 22%,transparent)}
${T('elegan')} thead th{background:var(--c-surface);color:var(--lb-acc);border-bottom:3px double var(--lb-acc);letter-spacing:.08em;text-transform:uppercase}
${B('linen')}{background:repeating-linear-gradient(0deg,rgba(120,100,70,.05) 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,rgba(120,100,70,.05) 0 1px,transparent 1px 4px),#fbf8f1}
${B('aura')}{background:radial-gradient(circle at 0 0,color-mix(in srgb,var(--lb-acc) 24%,transparent),transparent 45%),radial-gradient(circle at 100% 100%,rgba(212,160,40,.22),transparent 45%),var(--c-surface)}
${P}[data-th="poppins"] :is(h2,h3,.lb-pod-nama,.lb-pod-nilai,table.lb-table .lb-nama){font-family:Poppins,sans-serif}
${P}[data-th="playfair"] :is(h2,h3,.lb-pod-nama,.lb-pod-nilai,table.lb-table .lb-nama){font-family:'Playfair Display',Georgia,serif}
${P}[data-th="cormorant"] :is(h2,h3,.lb-pod-nama,.lb-pod-nilai,table.lb-table .lb-nama){font-family:'Cormorant Garamond',Georgia,serif}
${P}[data-th="serif"] :is(h2,h3,.lb-pod-nama,.lb-pod-nilai,table.lb-table .lb-nama){font-family:Georgia,serif}
${L('tangga')}{align-items:flex-end} ${L('tangga')} .lb-pod.g1{padding-bottom:4.5rem} ${L('tangga')} .lb-pod.g2{padding-bottom:2.2rem}
${L('sejajar')}{align-items:stretch} ${L('sejajar')} .lb-pod.g1{order:1} ${L('sejajar')} .lb-pod.g2{order:2} ${L('sejajar')} .lb-pod.g3{order:3}
${L('mahkota')}{flex-wrap:wrap} ${L('mahkota')} .lb-pod.g1{order:-1;flex:0 0 100%;max-width:100%} ${L('mahkota')} .lb-pod.g1>.lb-pod-medal{margin-left:auto;margin-right:auto}
${L('daftar')}.lb-podium{flex-direction:column;align-items:center;gap:1.6rem}
${L('daftar')} .lb-pod.lb-pod{width:100%;max-width:560px;flex:0 0 auto;min-height:0;margin:0}
${L('daftar')} .g1{order:1} ${L('daftar')} .g2{order:2} ${L('daftar')} .g3{order:3}
${L('miring')} .lb-pod.g2{rotate:-2.5deg} ${L('miring')} .lb-pod.g3{rotate:2.5deg} ${L('miring')}.lb-podium{gap:1.4rem;padding-left:22px;padding-right:22px}
${T('zebra')} tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--lb-acc) 11%,var(--c-surface))}
${T('kartu')}{border-collapse:separate;border-spacing:0 2px} ${T('kartu')} tbody td{border-top:1px solid var(--lb-acc);border-bottom:1px solid var(--lb-acc)}
${T('kisi')} td,${T('kisi')} th{border:1px solid color-mix(in srgb,var(--lb-acc) 45%,transparent)}
${T('pekat')} thead th{background:var(--lb-acc);color:#fff}
${B('lembut')}{background:linear-gradient(160deg,color-mix(in srgb,var(--lb-acc) 16%,var(--c-surface)),var(--c-surface) 70%)}
${B('titik')}{background:radial-gradient(color-mix(in srgb,var(--lb-acc) 28%,transparent) 1.5px,transparent 2px) 0 0/18px 18px,var(--c-surface)}
${B('garis')}{background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--lb-acc) 7%,var(--c-surface)) 0 14px,var(--c-surface) 14px 28px)}
${B('sorot')}{background:radial-gradient(ellipse at 50% 0,color-mix(in srgb,var(--lb-acc) 34%,var(--c-surface)),var(--c-surface) 65%)}
${K('neon')} .lb-pod-kelas,${K('pekat')} .lb-pod-kelas,${K('beludru')} .lb-pod-kelas,${K('zamrud')} .lb-pod-kelas,${K('tirai')} .lb-pod-kelas,${K('onyx')} .lb-pod-kelas{background:#111827!important;border:1px solid rgba(255,255,255,.55)}
${K('neon')}::before,${K('pekat')}::before,${K('beludru')}::before,${K('zamrud')}::before,${K('tirai')}::before,${K('onyx')}::before,${K('perisai')}::before,${K('kristal')}::before,${K('panggung')}::before,${K('mutiara')}::before,${K('lengkung')}::before{display:none}
#guru-portal .lbt .lbt-buka{background:var(--lb-acc,#1f4e79)!important;border-radius:50%!important;width:36px!important;height:36px!important}
#guru-portal .lb-root.lbt-penuh{position:fixed!important;inset:0;z-index:9000;overflow:auto;margin:0;max-width:none;padding:14px 16px;background:var(--c-surface,#fff);transform:none!important;animation:none!important}
#guru-portal .lb-root.lbt-penuh > :not([id$="-podium"]):not(.panel:has([id$="-tabel"])):not(.lbt-tutup):not(.lbt-kepala){display:none!important}
#guru-portal .lb-root.lbt-penuh > .panel{margin:8px 0 0}
#guru-portal .lb-root.lbt-penuh table.lb-table tbody td{background-image:linear-gradient(rgba(255,255,255,.94),rgba(255,255,255,.94))!important;background-color:#fff!important;color:#1f2937!important}
#guru-portal .lb-root.lbt-penuh table.lb-table tbody td :is(.lb-nama,.lb-ang,small){color:#1f2937!important;-webkit-text-fill-color:#1f2937!important}
#guru-portal .lb-root.lbt-penuh .lb-podium{margin-bottom:0}
#guru-portal .lb-root.lbt-penuh [id$="-tabel"] > :not(.lb-scroll){display:none}
#guru-portal .lb-root.lbt-penuh .lb-scroll{max-height:none;overflow:visible}
#guru-portal .lb-root.lbt-penuh tr.lbt-lewat,#guru-portal .lb-root.lbt-penuh th.lbt-lewat,#guru-portal .lb-root.lbt-penuh .lbk-th,#guru-portal .lb-root.lbt-penuh .lbk-td,#guru-portal .lb-root.lbt-penuh :is(th,td):has(.lbk-tombol-baris),#guru-portal .lb-root.lbt-penuh table.lb-table thead th:last-child:empty{display:none}
#guru-portal .lb-root.lbt-penuh .lbt-tutup{position:fixed;top:10px;right:14px;z-index:10;padding:6px 14px;border:0;border-radius:999px;background:rgba(15,23,42,.75)!important;color:#fff!important;cursor:pointer;width:auto}
${K('lengkung')}{border-radius:18px;background:linear-gradient(135deg,#fffdf6,var(--mm) 45%,#fffdf6 60%,var(--mm));border:2px solid var(--m);box-shadow:inset 0 0 0 5px #fffdf7,inset 0 0 0 6px var(--m),0 20px 34px -20px var(--m);color:#2b2112}
${K('perisai')}{border-radius:16px;border:0;background:linear-gradient(180deg,#fff,var(--mm) 55%,var(--m) 150%);box-shadow:inset 0 8px 0 var(--m),0 20px 34px -20px var(--m);color:#1c2333}
${K('kristal')}{border-radius:14px;border:0;background:linear-gradient(135deg,#fff 0 22%,var(--mm) 22% 40%,#fff 40% 58%,var(--mm) 100%);box-shadow:inset 0 0 0 2px var(--m),0 20px 34px -20px var(--m);color:#14213d}
${K('panggung')}{border-radius:16px 16px 4px 4px;background:#fffdf8;border:1px solid var(--m);border-bottom:62px solid var(--m);box-shadow:0 8px 0 -2px rgba(60,40,10,.35),0 26px 34px -20px #000;color:#2b2112}
${K('panggung')}::after{content:attr(data-p);position:absolute;left:0;right:0;bottom:-57px;text-align:center;font:700 44px/52px 'Playfair Display',Georgia,serif;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.35)}
${K('zamrud')}{background:radial-gradient(circle at 50% 0,#14684f,#05291f 75%);border:3px solid #d9bb63;border-radius:14px 48px 14px 48px;box-shadow:0 22px 34px -20px #000}
${K('tirai')}{background:repeating-linear-gradient(90deg,#5a0c1c 0 22px,#7a1427 34px,#5a0c1c 46px);border:0;border-top:10px solid #d9bb63;border-bottom:10px solid #d9bb63;border-radius:10px;box-shadow:0 22px 34px -20px #000}
${K('mutiara')}{background:linear-gradient(145deg,#fff,#f6f1ea 45%,#fbeef2 70%,#eef4fb);border:1px solid #d8c9a3;border-radius:44px;padding-bottom:1.5rem;box-shadow:inset 0 0 0 6px #fff,inset 0 0 0 7px #e4d6b0,0 22px 36px -22px #6b5a2e;color:#3a3227}
${K('onyx')}{background:linear-gradient(160deg,#2b2b30,#09090b 70%);border:1px solid #e2c26a;border-radius:6px;outline:1px solid #e2c26a;outline-offset:-9px;box-shadow:0 0 0 4px #09090b,0 0 0 5px #e2c26a,0 24px 34px -20px #000}
${[14,15,16,17,18,19,20,21].map(i => {
  const a = K(KARTU[i][0]), bingkai = `${a}.g1{outline:3px solid #d9ab2e;outline-offset:4px} ${a}.g2{outline:1.5px solid #8b9bb0;outline-offset:4px} ${a}.g3{outline:1.5px solid #bd7436;outline-offset:4px}`;
  if (KARTU[i][0] === 'panggung') return bingkai;
  return (KARTU[i][0] === 'onyx' ? '' : bingkai) + `
${a}{padding-bottom:3rem}
${a}::after{display:block;position:absolute;left:0;right:0;bottom:14px;height:auto;background:none;text-align:center;white-space:nowrap;font:700 clamp(10px,1.1vw,14px)/1.4 'Playfair Display',Georgia,serif;letter-spacing:.1em}
${a}.g1::after{content:'★★★ JUARA 1'} ${a}.g2::after{content:'★★ JUARA 2'} ${a}.g3::after{content:'★ JUARA 3'}`;
}).join('\n')}
${K('zamrud')}.g1::after,${K('zamrud')}.g2::after,${K('zamrud')}.g3::after,${K('tirai')}.g1::after,${K('tirai')}.g2::after,${K('tirai')}.g3::after{color:#f3d77e!important;-webkit-text-fill-color:#f3d77e!important}
${K('onyx')}.g1::after,${K('onyx')}.g2::after,${K('onyx')}.g3::after{color:#f3d77e!important;-webkit-text-fill-color:#f3d77e!important}
#guru-portal .lbt{position:fixed;right:16px;bottom:88px;z-index:60;display:flex;flex-direction:column;align-items:flex-end;gap:8px}
#guru-portal .lbt-buka{display:grid;place-items:center;padding:0;min-width:0;min-height:0;width:36px;height:36px;border-radius:50%;border:1.5px solid #e6c875;background:var(--lb-acc,#1f4e79);color:#fff;font-size:16px;line-height:1;cursor:pointer}
#guru-portal .lbt .lbt-buka{margin:0!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 2px rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.3)!important}
#guru-portal .lbt .lbt-buka svg{width:17px;height:17px}
#guru-portal .lbt .lbt-buka:hover,#guru-portal .lbt .lbt-buka:focus-visible{filter:brightness(1.15)}
#guru-portal .lbt-panel{width:min(290px,calc(100vw - 32px));max-height:65vh;overflow:auto;background:#fff;color:#14213d;border:1px solid #cbd5e1;border-radius:16px;padding:12px;box-shadow:0 16px 40px rgba(0,0,0,.25);font-size:14px}
#guru-portal .lbt-panel[hidden]{display:none}
#guru-portal .lbt-panel label{display:block;margin-top:8px;font-weight:600}
#guru-portal .lbt-panel select{width:100%;padding:6px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#14213d}
#guru-portal .lbt-bunga{margin-top:8px}
#guru-portal .lbt-bunga summary{cursor:pointer;font-weight:700;padding:8px;border-radius:10px;background:#fde7f0;color:#9d174d}
#guru-portal .lbt-bunga input{width:100%;box-sizing:border-box;margin:6px 0;padding:7px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#14213d}
#guru-portal .lbt-aksi{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#guru-portal .lbt-aksi span{padding:8px;border-radius:10px;background:#eef2f7;text-align:center;cursor:pointer;font-weight:600;user-select:none}
#guru-portal .lbt-aksi span[aria-disabled="true"]{opacity:.4;cursor:default}
/* v43z580: panel pilih tema */
#guru-portal .lbt .lbt-tema:not([hidden]){display:flex;flex-direction:column;overflow:hidden;width:min(400px,calc(100vw - 24px));max-height:min(720px,calc(100vh - 120px));max-height:min(720px,calc(100dvh - 120px));padding:0;border:1px solid #e6c875;border-radius:20px;background:#141a33;color:#f8f1de;box-shadow:0 24px 60px rgba(5,8,24,.55),inset 0 0 0 3px #141a33,inset 0 0 0 4px rgba(230,200,117,.35)}
#guru-portal .lbt:has(.lbt-tema:not([hidden])){right:12px;bottom:16px;z-index:9001}
#guru-portal .lbt:has(.lbt-tema:not([hidden])) .lbt-buka{display:none}
#guru-portal .lbt .lbt-tema .lbt-atas{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:16px 16px 12px;border-bottom:1px solid rgba(230,200,117,.35)}
#guru-portal .lbt .lbt-tema .lbt-atas b{font:700 22px/1.2 'Playfair Display',Georgia,serif;color:#f6dc94}
#guru-portal .lbt .lbt-tema .lbt-silang{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:1px solid #e6c875;color:#f6dc94;cursor:pointer}
#guru-portal .lbt .lbt-tema .lbt-atas input{grid-column:1/-1;width:100%;box-sizing:border-box;margin:0;padding:9px 14px;border-radius:999px;border:1px solid rgba(230,200,117,.45);background:#0d1226!important;color:#f8f1de!important}
#guru-portal .lbt .lbt-tema .lbt-atas input::placeholder{color:#b9b4c9}
#guru-portal .lbt .lbt-tema .lbt-isi{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 14px 16px}
#guru-portal .lbt .lbt-tema label{display:block;margin:16px 0 8px;font:600 16px/1.3 'Playfair Display',Georgia,serif;color:#f6dc94!important}
#guru-portal .lbt .lbt-tema .lbt-aksi{gap:8px}
#guru-portal .lbt .lbt-tema .lbt-aksi span{display:flex;align-items:center;gap:8px;min-width:0;padding:10px;border:1px solid rgba(230,200,117,.22);border-radius:12px;background:#1f2748;color:#f8f1de;text-align:left;line-height:1.25;font-weight:600}
#guru-portal .lbt .lbt-tema .lbt-isi .lbt-aksi span::before{content:"";flex:0 0 14px;height:14px;border-radius:50%;background:linear-gradient(135deg,var(--w1,#1f4e79),var(--w2,#0f2942));box-shadow:0 0 0 1.5px #e6c875}
#guru-portal .lbt .lbt-tema .lbt-aksi span:hover,#guru-portal .lbt .lbt-tema [role="button"]:focus-visible{border-color:#e6c875;outline:2px solid #f6dc94;outline-offset:1px}
#guru-portal .lbt .lbt-tema .lbt-aksi span[aria-pressed="true"]{border-color:#f6dc94;background:#3a3458;box-shadow:0 0 0 2px #f6dc94}
#guru-portal .lbt .lbt-tema .lbt-asli .lbt-aksi span{display:block;position:relative;padding:0;aspect-ratio:4/3;overflow:hidden;background:#1f2748}
#guru-portal .lbt .lbt-tema .lbt-asli .lbt-aksi span::before{content:none}
#guru-portal .lbt .lbt-tema .lbt-asli img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#guru-portal .lbt .lbt-tema .lbt-asli em{position:absolute;left:0;right:0;bottom:0;padding:22px 9px 7px;background:linear-gradient(transparent,rgba(8,10,24,.92));color:#fff;font-style:normal;font-size:12.5px}
#guru-portal .lbt .lbt-tema .lbt-asli span[aria-pressed="true"]::after{content:"✓";position:absolute;top:6px;right:6px;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#f6dc94;color:#141a33;font-weight:800}
#guru-portal .lbt .lbt-tema .lbt-bunga{margin-top:16px}
#guru-portal .lbt .lbt-tema .lbt-bunga summary{padding:11px 12px;border:1px solid rgba(230,200,117,.45);border-radius:12px;background:#1f2748;color:#f6dc94}
#guru-portal .lbt .lbt-tema .lbt-bunga[open] summary{margin-bottom:8px}
#guru-portal .lbt .lbt-tema select{margin-top:4px;padding:8px;border-radius:10px;border:1px solid rgba(230,200,117,.35);background:#0d1226!important;color:#f8f1de!important;font-family:Poppins,sans-serif;font-size:14px}
#guru-portal .lbt .lbt-tema .lbt-bawah{padding:10px 14px 14px;border-top:1px solid rgba(230,200,117,.35);background:#10152b}
#guru-portal .lbt .lbt-tema .lbt-nav{grid-template-columns:44px 44px 1fr 1fr}
#guru-portal .lbt .lbt-tema .lbt-nav span{justify-content:center;padding:8px 4px}
#guru-portal .lbt .lbt-tema .lbt-bawah p{margin:8px 0;font-size:12.5px;color:#cfc9de;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#guru-portal .lbt .lbt-tema .lbt-bawah p strong{color:#f6dc94}
#guru-portal .lbt .lbt-tema .lbt-selesai{display:block;padding:12px;border-radius:999px;background:linear-gradient(180deg,#f8e3a3,#cfa84a);color:#1b1530;text-align:center;font-weight:800;cursor:pointer;user-select:none}
/* v43z581: di HP panel setengah layar agar hasil tema terlihat */
@media (max-width:700px){
#guru-portal .lbt:has(.lbt-tema:not([hidden])){right:8px;bottom:8px}
#guru-portal .lbt .lbt-tema:not([hidden]){width:calc(100vw - 16px);height:55vh;height:55dvh;min-height:330px;max-height:calc(100dvh - 16px)}
#guru-portal .lbt .lbt-tema .lbt-atas{padding:8px 10px}
#guru-portal .lbt .lbt-tema .lbt-atas b,#guru-portal .lbt .lbt-tema .lbt-bawah p{display:none}
#guru-portal .lbt .lbt-tema .lbt-atas input{grid-column:1;grid-row:1}
#guru-portal .lbt .lbt-tema .lbt-silang{grid-column:2;grid-row:1}
#guru-portal .lbt .lbt-tema label{margin:10px 0 6px}
#guru-portal .lbt .lbt-tema .lbt-isi{padding:2px 10px 10px}
#guru-portal .lbt .lbt-tema .lbt-asli .lbt-aksi{grid-template-columns:repeat(3,1fr);gap:6px}
#guru-portal .lbt .lbt-tema .lbt-asli em{padding:14px 5px 4px;font-size:10.5px}
#guru-portal .lbt .lbt-tema .lbt-bawah{padding:6px 10px 8px}
#guru-portal .lbt .lbt-tema .lbt-nav{margin-bottom:6px}
#guru-portal .lbt .lbt-tema .lbt-nav span{padding:6px 4px}
#guru-portal .lbt .lbt-tema .lbt-selesai{padding:8px}
}
#guru-portal .lb-root.lbt-penuh.lbt-poster{right:auto;bottom:auto;height:100vh;box-sizing:border-box;padding:0 16px 16px}
#guru-portal .lb-root.lbt-penuh.lbt-lebar{width:1600px;display:grid!important;grid-template-columns:620px minmax(0,1fr);gap:14px;align-content:start;align-items:stretch}
#guru-portal .lb-root.lbt-penuh.lbt-tegak{width:760px}
#guru-portal .lb-root.lbt-penuh.lbt-poster > .panel{margin:0;min-width:0}
#guru-portal .lb-root.lbt-penuh.lbt-tegak > .panel{margin-top:12px}
#guru-portal .lb-root.lbt-penuh.lbt-poster .lb-podium{margin:0;min-width:0;align-self:stretch;gap:.8rem;padding-top:2.2rem}
#guru-portal .lb-root.lbt-penuh.lbt-lebar .lb-podium{align-items:center;padding-left:14px;padding-right:14px}
#guru-portal .lb-root.lbt-penuh.lbt-poster table.lb-table{font-size:.95rem}
#guru-portal .lb-root.lbt-penuh.lbt-poster table.lb-table :is(th,td){min-width:0!important;position:static;box-shadow:none}
#guru-portal .lb-root.lbt-penuh.lbt-poster .lbt-lewat-kolom{display:none}
/* v43z568: gambar Status WA 9:16 (1080x1920) — huruf besar, daftar tanpa kolom melebar */
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status{width:540px;height:auto;min-height:0;overflow:hidden;display:flex!important;flex-direction:column;justify-content:space-between;gap:8px;padding:0 12px 10px}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status > *{flex:0 0 auto;margin:0!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status > .lbt-kepala{margin:0 -12px!important;padding:12px 14px}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status > .lbt-kepala b{font-size:22px;line-height:1.2}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status > .lbt-kepala span{font-size:14px;font-weight:600}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status > .lbt-kaki{padding:6px}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-podium{flex-direction:row!important;flex-wrap:nowrap!important;align-items:flex-end!important;gap:8px!important;padding:24px 6px 8px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod{flex:1 1 0!important;width:auto!important;max-width:none!important;min-width:0!important;min-height:0!important;height:auto!important;padding-top:16px!important;padding-left:5px!important;padding-right:5px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod[data-p="1"]{padding-top:22px!important;margin-bottom:6px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-av{width:46px!important;height:46px!important;margin:2px auto 4px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-nama{font-size:17px!important;line-height:1.2!important;min-height:2.4em;overflow-wrap:anywhere}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-kelas{display:block!important;width:fit-content!important;font-size:12px!important;letter-spacing:0!important;margin:3px auto!important;padding:2px 8px!important;white-space:nowrap}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-nilai,#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod[data-p="1"] .lb-pod-nilai{font-size:28px!important;margin:0!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-nilai small{font-size:10px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-mini{display:none!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod-rank{margin:2px auto!important;gap:4px!important;padding:2px 3px 2px 8px!important;transform:none!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status:not(#_):not(#__) .lb-pod .lb-pod-nama{margin-bottom:4px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status > .panel{padding:6px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status .lb-scroll{border:0;overflow:hidden}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table{display:block;width:100%!important;min-width:0!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table thead{display:none}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody{display:block}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody tr:not(.lbt-lewat){display:grid;grid-template-columns:38px auto auto minmax(0,1fr) auto;column-gap:10px;align-items:center;padding:4px 8px;border-bottom:1px solid #e5e7eb;background:#fff}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody tr td{display:none!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody tr td:is(.lbt-rk,.lbt-nm,.lbt-kl,.lbt-n1,.lbt-n2,.lbt-ak){display:block!important;width:auto!important;padding:0!important;border:0!important;background:transparent!important;text-align:left;white-space:nowrap}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-rk{grid-area:1/1/3/2;text-align:center}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-nm{grid-area:1/2/2/5;font-size:17px!important;font-weight:700;line-height:1.25;overflow:hidden;text-overflow:ellipsis}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-nm .badge{display:none}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-kl{grid-area:2/2}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-n1{grid-area:2/3}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-n2{grid-area:2/4}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td:is(.lbt-kl,.lbt-n1,.lbt-n2),#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td:is(.lbt-n1,.lbt-n2) *{font-size:13px!important;font-weight:600}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td[data-l]::before{content:attr(data-l) " ";color:#4b5563}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-ak{grid-area:1/5/3/6;text-align:right}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td.lbt-ak *{font-size:22px!important}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td :is(.lb-ang,.lb-akhir){display:inline}
#guru-portal .lb-root.lbt-penuh.lbt-poster.lbt-status table.lb-table tbody td:is(.lbt-n1,.lbt-n2,.lbt-ak) > :not(.lb-ang,.lb-akhir,.lb-kosong){display:none!important}
/* v43z569: "Persis layar (HD)" dirapatkan — podium dan tabel memenuhi bidang 720px */
#guru-portal .lb-root.lbt-penuh.lbt-rapat{right:auto;bottom:auto;width:640px;height:auto;min-height:0;box-sizing:border-box;padding:8px}
#guru-portal .lb-root.lbt-penuh.lbt-rapat > .panel{margin:8px 0 0!important;padding:4px!important;min-width:0}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-podium{flex-direction:row!important;flex-wrap:nowrap!important;align-items:flex-end!important;gap:10px!important;margin:0!important;padding:26px 8px 10px!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod{flex:1 1 0!important;width:auto!important;max-width:none!important;min-width:0!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod-nama{font-size:19px!important;line-height:1.2!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod-kelas{font-size:14px!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod-mini b{font-size:18px!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod-mini span{font-size:12px!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat .lb-scroll{border:0}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table{width:100%!important;min-width:0!important;table-layout:auto}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table :is(th,td){min-width:0!important;width:auto!important;padding:7px 5px!important;position:static;box-shadow:none}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table th{font-size:11px!important;letter-spacing:0!important;white-space:normal;line-height:1.2;vertical-align:bottom}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table td{font-size:16px!important;line-height:1.25}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table td :is(.lb-ang,.lb-akhir){font-size:17px!important;white-space:nowrap}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table td .badge{font-size:13px!important;padding:2px 8px!important;white-space:nowrap}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) table.lb-table .lb-bar{width:100%!important;min-width:0!important}
/* v43z569: kotak Literasi/Numerasi berdampingan, nilai akhir lebih besar */
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod-mini{display:grid!important;grid-template-columns:1fr 1fr!important;gap:6px!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod .lb-pod-nilai{font-size:36px!important}
/* v43z570: ruang kosong di bawah kartu podium dibuang */
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod{min-height:0!important;height:auto!important;padding-bottom:2.7rem!important}
#guru-portal .lb-root.lbt-penuh.lbt-rapat:not(#_):not(#__) .lb-pod[data-p="1"]{margin-bottom:8px!important}
#guru-portal .lb-root .lbt-kepala{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;margin:0 -16px 14px;padding:22px 24px 18px;border-bottom:5px solid #e8c463;background:linear-gradient(110deg,rgba(0,0,0,.55),rgba(0,0,0,.1)),var(--lbt-kepala);color:#fff}
#guru-portal .lb-root.lbt-lebar .lbt-kepala{margin-bottom:0}
#guru-portal .lb-root .lbt-kepala small{font:600 18px Poppins,sans-serif;color:#f6dc94}
#guru-portal .lb-root .lbt-kepala b{font:700 34px/1.2 'Playfair Display',Georgia,serif;color:#fff}
#guru-portal .lb-root .lbt-kepala span{font:400 17px Poppins,sans-serif;color:#fff}
#guru-portal .lb-root .lbt-kepala.lbt-kaki{margin:12px 0 0;padding:0;border:0;background:none}
#guru-portal .lb-root .lbt-kepala.lbt-kaki span{font-size:13px;color:#4b5563;background:rgba(255,255,255,.85);padding:2px 12px;border-radius:999px}
@media print{#guru-portal .lbt{display:none}}`;
  const cssAlam = GAYA.map(([k]) => {
    const a = K(k), isi = `${a} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av)`;
    return `${a}{border-radius:20px;border:2px solid #e6c875;padding-bottom:6rem;color:#fff;box-shadow:inset 0 0 0 4px rgba(255,255,255,.18),0 24px 40px -20px rgba(0,0,0,.75)}
${a}::before{display:none}
${a}::after{display:block;position:absolute;left:50%;right:auto;translate:-50% 0;bottom:14px;width:max-content;height:auto;padding:3px 12px;border-radius:999px;background:rgba(8,10,18,.68);border:1px solid rgba(246,220,138,.7);color:#f8df92;white-space:nowrap;font:700 clamp(9px,1vw,13px)/1.5 'Playfair Display',Georgia,serif;letter-spacing:.08em}
${a}.g1{outline:3px solid #d9ab2e;outline-offset:4px} ${a}.g2{outline:1.5px solid #b9c6d8;outline-offset:4px} ${a}.g3{outline:1.5px solid #cf8a50;outline-offset:4px}`
      + [1, 2, 3].map(i => `\n${a}.g${i}{background:linear-gradient(180deg,rgba(6,8,16,.12),rgba(6,8,16,.5) 34%,rgba(6,8,16,.46) 68%,rgba(6,8,16,0) 86%),var(--alam${i}) center/cover #1b2233}\n${a}.g${i}::after{content:'${'★'.repeat(4 - i)} JUARA ${i}'}`).join('')
      + `\n${isi},${isi} *{color:#fff!important;-webkit-text-fill-color:#fff!important;text-shadow:0 1px 4px rgba(0,0,0,.75)}\n${a} .lb-pod-mini span{background:rgba(8,10,18,.5);border-color:rgba(255,255,255,.25)}\n${a} .lb-pod-kelas{background:rgba(8,10,18,.6)!important}`
      + `\n${B(k)}{background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,.72)),var(--alamP) center/cover}`;
  }).join('\n');

  // v43z556: latar tema juga tampil di belakang podium juara (sebelumnya hanya di panel). Pilihan Latar "Bawaan" tidak berubah.
  const BP = b => `${P}[data-tb="${b}"] .lb-podium`;
  const cssPodium = LATAR.slice(1).filter(l => !l[0].startsWith('f-')).concat(BUNGA.length ? [['f-']] : []).map(l => GAYA.some(a => a[0] === l[0])
    ? `${BP(l[0])}{background:var(--alamL) center/cover}`
    : css.split('\n').filter(r => r.startsWith(B(l[0]) + '{')).map(r => BP(l[0]) + r.slice(B(l[0]).length)).join('')
  ).join('\n') + `\n${P}[data-tb]:not([data-tb=""]) .lb-podium{padding-bottom:1.2rem}`;

  const cssMinim = MINIM.map(([k, , , gelap, kartu, aksen, latar]) => {
    const a = K(k), isi = `${a} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av)`, teks = gelap ? '#f8f7f3' : '#1f2937';
    return `${a}{background:${kartu};border:1px solid color-mix(in srgb,${aksen} 35%,transparent);border-radius:14px;box-shadow:0 14px 30px -24px rgba(15,23,42,.55);padding-bottom:3rem;color:${teks}}
${a}.g1{border:1.5px solid ${aksen}}
${a}::before{display:none}
${isi},${isi} *{color:${teks}!important;-webkit-text-fill-color:${teks}!important;text-shadow:none!important;filter:none}
${a} .lb-pod-kelas{background:transparent!important;border:1px solid color-mix(in srgb,${aksen} 45%,transparent)}
${a} .lb-pod-mini span{background:transparent;border:0;border-top:1px solid color-mix(in srgb,${aksen} 35%,transparent);border-radius:0;box-shadow:none}
${a}::after{display:block;position:absolute;left:0;right:0;bottom:14px;height:auto;background:none;text-align:center;white-space:nowrap;color:${aksen};-webkit-text-fill-color:${aksen};font:600 clamp(10px,1vw,13px)/1.5 Poppins,sans-serif;letter-spacing:.14em}
${a}.g1::after{content:'JUARA 1'} ${a}.g2::after{content:'JUARA 2'} ${a}.g3::after{content:'JUARA 3'}
${B(k)}{background:${latar}}
${P}[data-tb="${k}"] .lb-podium{background:${latar};border-color:color-mix(in srgb,${aksen} 20%,transparent)}`;
  }).join('\n');

  // v43z585: kartu berfoto asli lebih terang; tulisan dijaga dengan bayangan yang lebih pekat
  const fotoKartu = `${P}[data-foto][data-tk^="f-"] .lb-podium .lb-pod.lb-pod`;
  const cssFoto = [1, 2, 3].map(i => `\n${fotoKartu}.g${i}{background:linear-gradient(180deg,rgba(6,8,16,0),rgba(6,8,16,.24) 34%,rgba(6,8,16,.28) 68%,rgba(6,8,16,0) 86%),var(--alam${i}) center/cover #1b2233}`).join('')
    + `\n${fotoKartu} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${fotoKartu} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *{text-shadow:0 0 3px rgba(0,0,0,.95),0 1px 8px rgba(0,0,0,.9)}`;
  // v43z591: tanpa kotak; selubung gelap memudar halus, aksen emas (tampilan v43z589, nama juara 1 dirapikan)
  const emas = 'rgba(246,220,138,.6)';
  const cssJelas = [1, 2, 3].map(i => `\n${fotoKartu}.g${i}{background:linear-gradient(180deg,rgba(8,10,20,0) 8%,rgba(8,10,20,.42) 27%,rgba(8,10,20,.66) 48%,rgba(8,10,20,.68) 80%,rgba(8,10,20,.18) 100%),var(--alam${i}) center/cover #1b2233}`).join('') + `
${fotoKartu} .lb-pod-nama{font-family:'Lora',Georgia,serif!important;font-weight:700!important;letter-spacing:.005em}
${fotoKartu} .lb-pod-nama,${fotoKartu} .lb-pod-nilai{background:none!important;filter:none!important}
${fotoKartu} .lb-pod-nama{color:#fffaf0!important;-webkit-text-fill-color:#fffaf0!important}
${fotoKartu} .lb-pod-nilai{color:#fbe6a6!important;-webkit-text-fill-color:#fbe6a6!important}
${fotoKartu} .lb-pod-nilai small{color:#fff!important;-webkit-text-fill-color:#fff!important;opacity:1;font-size:.72rem}
${fotoKartu} .lb-pod-kelas{background:transparent!important;border:1px solid ${emas}}
${fotoKartu} .lb-pod-mini{gap:0;border-top:1px solid ${emas};padding-top:6px}
${fotoKartu} .lb-pod-mini span{background:transparent;border:0;border-radius:0!important;box-shadow:none!important;font-size:.76rem}
${fotoKartu} .lb-pod-mini span+span{border-left:1px solid ${emas}}
${fotoKartu} .lb-pod-mini b{font-size:1.1rem}
${fotoKartu} .lb-pod-nama{font-size:1.45rem!important;line-height:1.22!important}
${fotoKartu}[data-p="1"] .lb-pod-nama{font-size:1.4rem!important}
${fotoKartu} .lb-pod-nilai{font-size:2.6rem}
${fotoKartu}[data-p="1"] .lb-pod-nilai{font-size:3rem}
${fotoKartu}::after{font-size:clamp(11px,1.1vw,14px)}
${fotoKartu} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av),${fotoKartu} > :not(.lb-pod-medal,.lb-pod-rank,.lb-pod-av) *{text-shadow:0 1px 3px rgba(0,0,0,.9)}`;
  // v43z592: huruf Lora tebal untuk nama di kartu berfoto (dipasang lewat <link> agar ikut di unduhan HD)
  document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Lora:wght@700&display=swap' }));
  // v43z585: ikon sembunyikan tema dan daftar pemulihannya
  const R = '#guru-portal .lbt .lbt-tema';
  const cssBuang = `
${R} .lbt-isi .lbt-aksi span[data-d]{position:relative;padding-right:36px}
${R} .lbt-isi .lbt-asli .lbt-aksi span[data-d]{padding-right:0}
${R} .lbt-buang{position:absolute;top:50%;right:6px;translate:0 -50%;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;border:1px solid rgba(246,220,138,.75);background:rgba(12,15,32,.82);color:#f6dc94;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.45);z-index:1}
${R} .lbt-asli .lbt-buang{top:5px;left:5px;right:auto;translate:none}
${R} .lbt-buang:hover{background:linear-gradient(180deg,#f8e3a3,#cfa84a);color:#1b1530}
${R} .lbt-buang svg{width:14px;height:14px}
${R} .lbt-isi .lbt-tersembunyi{display:none!important}
${R} .lbt-urung,${R} .lbt-pulih{margin-top:12px;padding:10px 12px;border:1px solid rgba(230,200,117,.45);border-radius:14px;background:linear-gradient(180deg,#232b50,#171d38);color:#f8f1de}
${R} .lbt-urung{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0;border-radius:0;border-width:1px 0 0;font-size:12.5px}
${R} .lbt-urung[hidden],${R} .lbt-pulih[hidden]{display:none}
${R} .lbt-pulih summary{cursor:pointer;color:#f6dc94;font-weight:700}
${R} .lbt-emas{flex:0 0 auto;padding:6px 12px;border:0;border-radius:999px;background:linear-gradient(180deg,#f8e3a3,#cfa84a);color:#1b1530;font:800 12.5px Poppins,sans-serif;cursor:pointer}
${R} .lbt-baris{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid rgba(230,200,117,.18);font-size:13px}`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css + bersama(cssAlam + '\n' + cssPodium) + '\n' + cssMinim + cssFoto + cssJelas + cssBuang }));

  // v43z550: pemandangan alam dilukis di canvas (tidak mengunduh gambar); dibuat hanya saat temanya dipakai.
  function lukis(kunci, w, h, benih, samar, m = 1) {
    const c = document.createElement('canvas'); c.width = w * m; c.height = h * m;
    const x = c.getContext('2d'), T = Math.PI * 2; x.scale(m, m);
    let n = benih * 7919 + kunci.length * 131;
    const R = (a = 1, b = 0) => { n = (n * 16807) % 2147483647; return b + (n / 2147483647) * (a - b); };
    const grad = (arah, ...s) => { const g = x.createLinearGradient(0, 0, 0, arah); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
    const latar = (...s) => { x.fillStyle = grad(h, ...s); x.fillRect(0, 0, w, h); };
    const bulat = (px, py, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(px, py, r, 0, T); x.fill(); };
    const cahaya = (px, py, r, warna) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${warna},.9)`); g.addColorStop(1, `rgba(${warna},0)`); bulat(px, py, r, g); };
    const oval = (px, py, rx, ry, put, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(px, py, rx, ry, put, 0, T); x.fill(); };
    const bukit = (y, amp, warna) => {
      x.fillStyle = warna; x.beginPath(); x.moveTo(0, h); let py = y;
      for (let i = 0; i <= w + 24; i += 24) { py += R(amp, -amp); py += (y - py) * .25; x.lineTo(i, py); }
      x.lineTo(w, h); x.fill();
    };
    const sinar = (jml, warna) => { for (let i = 0; i < jml; i++) { const a = R(w), l = R(w * .12, w * .03); x.fillStyle = grad(h, `rgba(${warna},.28)`, `rgba(${warna},0)`); x.beginPath(); x.moveTo(a, 0); x.lineTo(a + l, 0); x.lineTo(a + l * 3 - w * .25, h); x.lineTo(a - w * .25, h); x.fill(); } };
    const bunga = (px, py, r, luar, dalam, kelopak) => {
      for (let lapis = 0; lapis < 3; lapis++) for (let i = 0; i < kelopak; i++) {
        const a = i / kelopak * T + lapis * .4, q = r * (1 - lapis * .26), g = x.createRadialGradient(px, py, 0, px, py, q);
        g.addColorStop(0, dalam); g.addColorStop(1, luar);
        oval(px + Math.cos(a) * q * .5, py + Math.sin(a) * q * .5, q * .55, q * .34, a, g);
      }
      bulat(px, py, r * .16, '#f4c542');
    };
    const s = Math.min(w, h) / 500;
    if (kunci === 'satwa') {
      latar('#3b1f4a', '#c2502f', '#f3a43b', '#f8d27a'); cahaya(w * .7, h * .6, w * .4, '255,232,160'); bulat(w * .7, h * .62, 46 * s, '#fff0c2');
      bukit(h * .72, 10, '#8a3f22'); bukit(h * .8, 8, '#4d2314');
      [[.16, .84, 1], [.86, .88, .7]].forEach(([a, b, u]) => {
        const px = w * a, py = h * b, k = 120 * s * u; x.strokeStyle = '#1d0d07'; x.lineCap = 'round';
        x.lineWidth = 9 * s * u; x.beginPath(); x.moveTo(px, py + 20); x.quadraticCurveTo(px + 8, py - k * .5, px - k * .25, py - k); x.moveTo(px + 2, py - k * .45); x.lineTo(px + k * .35, py - k * .95); x.stroke();
        for (let i = 0; i < 26; i++) oval(px + R(k * .75, -k * .75), py - k + R(10, -14) * s, R(38, 16) * s * u, R(11, 6) * s * u, 0, '#1d0d07');
      });
      x.strokeStyle = '#2b130c'; x.lineWidth = 2.5 * s;
      for (let i = 0; i < 9; i++) { const px = R(w * .8, w * .1), py = R(h * .42, h * .18), l = R(16, 7) * s; x.beginPath(); x.moveTo(px - l, py); x.quadraticCurveTo(px - l / 2, py - l * .7, px, py); x.quadraticCurveTo(px + l / 2, py - l * .7, px + l, py); x.stroke(); }
      bukit(h * .93, 6, '#200e07');
      const F = '#160a04', garis = (tebal, ...p) => { x.strokeStyle = F; x.lineWidth = tebal; x.lineCap = 'round'; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[2], p[3], p[4], p[5]); x.stroke(); };
      const di = (px, py, u, gambar) => { x.save(); x.translate(px, py); x.scale(u, u); gambar(); x.restore(); };
      di(w * .3, h * .935, s * 1.15, () => { // gajah
        oval(0, -62, 56, 40, 0, F); [-38, -14, 18, 40].forEach(a => garis(17, a, -50, a, -25, a, 0));
        oval(58, -82, 29, 30, 0, F); oval(44, -80, 20, 32, -.25, '#2e170b'); garis(15, 76, -78, 100, -55, 88, -14); garis(9, 88, -16, 90, -6, 102, -12); garis(4, -54, -68, -72, -50, -68, -26);
        x.strokeStyle = '#f1dfb8'; x.lineWidth = 4; x.beginPath(); x.moveTo(74, -62); x.quadraticCurveTo(86, -42, 106, -50); x.stroke();
      });
      di(w * .72, h * .945, s * 1.1, () => { // jerapah
        oval(0, -90, 34, 22, -.2, F); [-22, -10, 12, 24].forEach(a => garis(6, a, -86, a + 2, -45, a, 0));
        garis(17, 20, -100, 40, -145, 52, -186); oval(62, -188, 19, 9, .35, F); garis(3, 50, -194, 48, -204, 47, -208); garis(3, 58, -194, 60, -204, 62, -208); garis(3, -32, -92, -48, -76, -46, -52);
      });
    } else if (kunci === 'bunga') {
      latar('#7fa7c9', '#d9b8c4', '#5f7f45', '#1f3a1c');
      for (let i = 0; i < 70; i++) cahaya(R(w), R(h), R(34, 8) * s, i % 2 ? '255,240,245' : '255,200,220');
      const w3 = [['#b4123c', '#ff8aa6'], ['#e2557f', '#ffd3df'], ['#e8e4f0', '#ffffff'], ['#d9731b', '#ffd27a'], ['#6c3fa8', '#c9a6f0']];
      for (let i = 0; i < 46; i++) { const k = w3[Math.floor(R(5))], py = h * .76 + i / 46 * h * .26; bunga(R(w), py, R(36, 18) * s, k[0], k[1], 7 + Math.floor(R(4))); }
      for (let i = 0; i < 5; i++) bunga(i % 2 ? w - R(50) : R(50), R(h * .2), R(44, 22) * s, w3[i % 2][0], w3[i % 2][1], 9);
    } else if (kunci === 'sakura') {
      latar('#6d86b8', '#c9b4d4', '#f3cdd8', '#8d5a73'); cahaya(w * .2, h * .18, w * .5, '255,246,230');
      const dahan = (px, py, a, l, t) => {
        const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.strokeStyle = '#3b1f22'; x.lineWidth = t; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke();
        if (t > 2.2) { dahan(qx, qy, a + R(.6, .1), l * .76, t * .66); dahan(qx, qy, a - R(.6, .1), l * .72, t * .62); }
        for (let i = 0; i < (t < 8 ? 7 : 2); i++) bunga(qx + R(24, -24) * s, qy + R(24, -24) * s, R(13, 6) * s, '#f29bb8', '#fff0f5', 5);
      };
      dahan(-10, h * .08, .12, 120 * s, 15 * s); dahan(w + 10, h * .02, 2.65, 105 * s, 13 * s); dahan(w + 10, h * .95, 3.6, 95 * s, 11 * s);
      for (let i = 0; i < 90; i++) oval(R(w), R(h), R(7, 3) * s, R(4, 2) * s, R(T), `rgba(255,214,228,${R(.95, .45)})`);
    } else if (kunci === 'rimba') {
      latar('#cfe3c4', '#6f9a73', '#173a27', '#06170e'); cahaya(w * .6, h * .1, w * .6, '255,250,210');
      const pinus = (px, py, t, f) => { x.fillStyle = f; x.fillRect(px - t * .02, py - t * .2, t * .04, t * .25); for (let i = 0; i < 9; i++) { const y = py - t + i * t * .095, l = t * (.05 + i * .024); x.beginPath(); x.moveTo(px, y - t * .07); x.lineTo(px + l, y + t * .09); x.quadraticCurveTo(px, y + t * .05, px - l, y + t * .09); x.fill(); } };
      ['#7fa486', '#4d7a5b', '#26503a', '#10301f', '#05170d'].forEach((f, k) => {
        const y = h * (.55 + k * .115); for (let i = 0; i < 16; i++) pinus(R(w + 40, -20), y + R(26, -10), R(150, 80) * s * (.7 + k * .18), f);
        x.fillStyle = grad(h, 'rgba(220,240,225,0)', 'rgba(220,240,225,.13)'); x.fillRect(0, y - 40, w, 70);
      });
      sinar(7, '255,248,200');
    } else if (kunci === 'air') {
      latar('#bfeaf5', '#43b4d0', '#0f6f93', '#063d5c'); sinar(8, '255,255,255');
      for (let i = 0; i < 90; i++) { const py = R(h, h * .12), k = py / h; x.strokeStyle = `rgba(225,252,255,${R(.45, .08)})`; x.lineWidth = R(3, 1) * s; x.beginPath(); x.ellipse(R(w), py, R(90, 20) * s * (.5 + k), R(12, 3) * s, 0, R(2), R(5, 2.4)); x.stroke(); }
      for (let i = 0; i < 46; i++) { const px = R(w), py = R(h), r = R(13, 3) * s, g = x.createRadialGradient(px - r * .3, py - r * .35, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(190,240,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,.7)'); bulat(px, py, r, g); }
    } else if (kunci === 'laut') {
      latar('#2fa7c9', '#0d678a', '#06395a', '#02182b'); sinar(10, '190,245,255');
      const ikan = (px, py, l, f, arah) => { oval(px, py, l, l * .42, 0, f); x.fillStyle = f; x.beginPath(); x.moveTo(px - arah * l * .85, py); x.lineTo(px - arah * l * 1.6, py - l * .48); x.lineTo(px - arah * l * 1.6, py + l * .48); x.fill(); bulat(px + arah * l * .6, py - l * .08, l * .08, '#fff'); };
      for (let i = 0; i < 16; i++) ikan(R(w), R(h * .5, h * .08), R(17, 6) * s, `rgba(${i % 3 ? '255,184,77' : '190,235,255'},${R(.95, .5)})`, i % 2 ? 1 : -1);
      bukit(h * .9, 9, '#b9a06b'); bukit(h * .945, 7, '#6f5c3c');
      const karang = (px, py, a, l, t, f) => { const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.strokeStyle = f; x.lineWidth = t; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + R(10, -10), (py + qy) / 2, qx, qy); x.stroke(); if (t > 3) { karang(qx, qy, a - R(.7, .2), l * .75, t * .68, f); karang(qx, qy, a + R(.7, .2), l * .75, t * .68, f); } };
      ['#e2566b', '#f08a3c', '#8d5bd0', '#e2566b', '#2fbf9a'].forEach((f, i) => karang(w * (.06 + i * .22) + R(20, -20), h * .97, -T / 4 + R(.3, -.3), R(48, 30) * s, 11 * s, f));
      for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(220,250,255,.65)'; x.lineWidth = 1.4; x.beginPath(); x.arc(R(w), R(h), R(7, 2) * s, 0, T); x.stroke(); }
    } else if (kunci === 'kupu') {
      latar('#8f7fd1', '#c9a9dd', '#6b8f6a', '#213f2c');
      for (let i = 0; i < 80; i++) cahaya(R(w), R(h), R(30, 5) * s, i % 3 ? '255,240,200' : '235,210,255');
      const kupu = (px, py, r, a, f1, f2) => {
        x.save(); x.translate(px, py); x.rotate(a);
        [1, -1].forEach(d => { const g = x.createRadialGradient(0, 0, r * .1, d * r * .5, 0, r * 1.2); g.addColorStop(0, f2); g.addColorStop(.75, f1); g.addColorStop(1, '#1a0f1f');
          x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(d * r * .3, -r * 1.2, d * r * 1.5, -r, d * r, -r * .05); x.bezierCurveTo(d * r * 1.2, r * .5, d * r * .5, r * 1.05, 0, r * .12); x.fill();
          for (let i = 0; i < 4; i++) bulat(d * r * (.95 - i * .08), -r * (.58 - i * .24), r * .045, 'rgba(255,255,255,.9)'); });
        oval(0, 0, r * .07, r * .48, 0, '#1a0f1f'); x.restore();
      };
      for (let i = 0; i < 36; i++) bunga(R(w), R(h * 1.02, h * .84), R(20, 9) * s, '#a65bc4', '#f3d4ff', 6);
      [[.14, .1, 46], [.86, .17, 34], [.88, .86, 52], [.1, .8, 30], [.52, .95, 24]].forEach(([a, b, r], i) => kupu(w * a, h * b, r * s, R(.6, -.6), i % 2 ? '#2b7bd6' : '#e8791c', i % 2 ? '#a8e6ff' : '#ffe08a'));
    } else if (kunci === 'gunung') {
      latar('#2b2a5e', '#8d5a86', '#f0946a', '#ffd59a'); cahaya(w * .5, h * .7, w * .6, '255,224,160'); bulat(w * .5, h * .7, 40 * s, '#fff1c8');
      const puncak = (px, py, l, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(px - l, h); x.quadraticCurveTo(px - l * .35, h * .86, px - l * .1, py); x.lineTo(px + l * .1, py + 6); x.quadraticCurveTo(px + l * .35, h * .86, px + l, h); x.fill(); };
      puncak(w * .22, h * .72, w * .55, '#6d4a72'); puncak(w * .72, h * .62, w * .66, '#46305a');
      for (let i = 0; i < 26; i++) cahaya(R(w), R(h * .93, h * .84), R(60, 24) * s, '255,225,215');
      bukit(h * .93, 8, '#1f1630');
    } else if (kunci === 'sawah') {
      latar('#5d8fc0', '#bfdcd4', '#e9e3a8', '#86a84a'); cahaya(w * .78, h * .14, w * .45, '255,246,205'); bukit(h * .62, 12, '#3f6b4a');
      ['#a9c55a', '#7fa83f', '#c4cf63', '#5f8f36', '#94b848', '#3f6f2a'].forEach((f, i) => { const y = h * (.69 + i * .055); x.fillStyle = f; x.beginPath(); x.moveTo(0, y + R(20, -20)); x.bezierCurveTo(w * .3, y - R(34, 8), w * .65, y + R(34, 8), w, y + R(20, -20)); x.lineTo(w, h); x.lineTo(0, h); x.fill(); x.strokeStyle = 'rgba(220,245,255,.7)'; x.lineWidth = 3 * s; x.stroke(); });
      [.1, .9].forEach(a => { const px = w * a, py = h * .84; x.strokeStyle = '#2a1c10'; x.lineWidth = 7 * s; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 14 * s, py - 70 * s, px - 2, py - 135 * s); x.stroke(); for (let i = 0; i < 9; i++) { const g = i / 9 * T; oval(px - 2 + Math.cos(g) * 30 * s, py - 135 * s + Math.sin(g) * 22 * s, 36 * s, 7 * s, g * .7, '#1f4d22'); } });
    } else if (kunci === 'aurora') {
      latar('#020817', '#08243a', '#0c3b47', '#0a1a26');
      for (let i = 0; i < 260; i++) bulat(R(w), R(h * .8), R(1.5, .3) * s, `rgba(255,255,255,${R(1, .3)})`);
      [['80,255,170', .2], ['90,200,255', .34], ['190,120,255', .12]].forEach(([f, y], k) => { for (let i = 0; i <= w; i += 4) { const t = h * y + Math.sin(i / w * 7 + k * 2) * h * .07; const g = x.createLinearGradient(0, t - h * .12, 0, t + h * .2); g.addColorStop(0, `rgba(${f},0)`); g.addColorStop(.45, `rgba(${f},${R(.34, .12)})`); g.addColorStop(1, `rgba(${f},0)`); x.fillStyle = g; x.fillRect(i, t - h * .12, 4, h * .32); } });
      bukit(h * .84, 24, '#0b1c2b'); bukit(h * .93, 10, '#030a12');
    } else if (kunci === 'pantai') {
      latar('#43295c', '#c9527a', '#ff9d5c', '#ffd88a'); bulat(w * .5, h * .66, 50 * s, '#fff0bd'); cahaya(w * .5, h * .66, w * .55, '255,215,140');
      x.fillStyle = grad(h, '#2a5f85', '#123a5c'); x.fillRect(0, h * .7, w, h * .3);
      for (let i = 0; i < 90; i++) { const py = R(h * .9, h * .71), l = R(70, 10) * s; x.fillStyle = `rgba(255,210,140,${R(.6, .1)})`; x.fillRect(w * .5 + R(w * .3, -w * .3) - l / 2, py, l, 2 * s); }
      bukit(h * .91, 5, '#d9a86a'); bukit(h * .96, 4, '#8b5e38');
      [[.08, 1], [.93, -1]].forEach(([a, d]) => { const px = w * a, py = h * .95, qx = px + d * 34 * s, qy = py - 210 * s; x.strokeStyle = '#1c0f12'; x.lineCap = 'round'; x.lineWidth = 10 * s; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px - d * 6, py - 120 * s, qx, qy); x.stroke(); x.lineWidth = 6 * s; for (let i = 0; i < 8; i++) { const g = i / 8 * T; x.beginPath(); x.moveTo(qx, qy); x.quadraticCurveTo(qx + Math.cos(g) * 45 * s, qy + Math.sin(g) * 30 * s - 24 * s, qx + Math.cos(g) * 82 * s, qy + Math.sin(g) * 48 * s); x.stroke(); } });
    } else if (kunci === 'salju') {
      latar('#294a78', '#6f97c4', '#c5dcee', '#eef6fc');
      [['#7f9cc0', .66, 90], ['#54749c', .76, 70]].forEach(([f, y, a]) => { x.fillStyle = f; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 6; i++) x.lineTo(i * w / 6, h * y + (i % 2 ? -R(a, a * .5) : R(a * .4)) * s); x.lineTo(w, h); x.fill(); });
      bukit(h * .88, 8, '#dbeaf6'); bukit(h * .94, 6, '#ffffff');
      for (let i = 0; i < 190; i++) bulat(R(w), R(h), R(3.4, .8) * s, `rgba(255,255,255,${R(1, .45)})`);
    } else if (kunci === 'pesta') {
      latar('#070a22', '#151a48', '#35245e', '#14102c');
      [[.2, .12, '255,200,80'], [.82, .2, '255,110,170'], [.5, .06, '120,210,255'], [.14, .8, '150,255,170'], [.86, .84, '255,200,80'], [.5, .93, '210,150,255']].forEach(([a, b, f]) => { const px = w * a, py = h * b, r = R(95, 55) * s; cahaya(px, py, r, f); for (let i = 0; i < 44; i++) { const g = i / 44 * T, q = r * R(1.1, .65); x.strokeStyle = `rgba(${f},.85)`; x.lineWidth = 1.6 * s; x.beginPath(); x.moveTo(px + Math.cos(g) * q * .4, py + Math.sin(g) * q * .4); x.lineTo(px + Math.cos(g) * q, py + Math.sin(g) * q); x.stroke(); bulat(px + Math.cos(g) * q, py + Math.sin(g) * q, 2.2 * s, '#fff'); } });
    } else if (kunci === 'granit') {
      latar('#141417', '#232328', '#0d0d10');
      for (let i = 0; i < 16; i++) { let px = R(w), py = -20; x.strokeStyle = i % 3 ? `rgba(225,190,105,${R(.75, .25)})` : 'rgba(255,255,255,.18)'; x.lineWidth = R(3, .5) * s; x.beginPath(); x.moveTo(px, py); while (py < h) { px += R(60, -50); py += R(60, 18); x.lineTo(px, py); } x.stroke(); }
      for (let i = 0; i < 150; i++) bulat(R(w), R(h), R(1.8, .4) * s, 'rgba(245,215,130,.75)');
    } else if (kunci === 'ukiran') {
      latar('#4a1620', '#6e2230', '#2c0b12');
      const daun = (px, py, r, a) => { x.strokeStyle = '#e0b552'; x.lineWidth = 2 * s; for (let i = 0; i < 4; i++) { const g = a + i * T / 4; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + Math.cos(g - .7) * r, py + Math.sin(g - .7) * r, px + Math.cos(g) * r * 1.35, py + Math.sin(g) * r * 1.35, px + Math.cos(g + .5) * r * .55, py + Math.sin(g + .5) * r * .55); x.stroke(); } bulat(px, py, r * .14, '#f5d27a'); };
      for (let j = 0; j * 92 * s < h + 80; j++) for (let i = 0; i * 92 * s < w + 80; i++) { x.globalAlpha = .28; daun(i * 92 * s + (j % 2) * 46 * s, j * 92 * s, 36 * s, T / 8); }
      x.globalAlpha = 1; [[0, 0], [w, 0], [0, h], [w, h]].forEach(([a, b]) => { daun(a, b, 120 * s, T / 8); daun(a, b, 75 * s, 0); });
    } else if (kunci === 'deco') {
      latar('#0c1f4a', '#12306b', '#081535'); x.strokeStyle = 'rgba(232,196,106,.7)'; x.lineWidth = 1.6 * s;
      [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h]].forEach(([a, b]) => { for (let r = 30; r <= 170; r += 20) { x.globalAlpha = 1 - r / 210; x.beginPath(); x.arc(a, b, r * s, 0, T); x.stroke(); } for (let i = 0; i < 24; i++) { const g = i / 24 * T; x.globalAlpha = .35; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(g) * 170 * s, b + Math.sin(g) * 170 * s); x.stroke(); } }); x.globalAlpha = 1;
    } else if (kunci === 'rosegold') {
      latar('#8d4f55', '#c98d86', '#7a3f4b', '#4c2431'); sinar(6, '255,220,205');
      for (let i = 0; i < 70; i++) cahaya(R(w), R(h), R(26, 4) * s, '255,214,196');
      for (let i = 0; i < 260; i++) bulat(R(w), i % 2 ? R(h * .24) : R(h, h * .8), R(2.4, .5) * s, `rgba(255,228,210,${R(1, .35)})`);
    } else if (kunci === 'sutera' || kunci === 'istana') {
      const hijau = kunci === 'istana';
      latar(hijau ? '#063b33' : '#2a1245', hijau ? '#0a5546' : '#4b2170', hijau ? '#02211d' : '#160826');
      for (let i = 0; i < 46; i++) { const y = i / 46 * h * 1.2 - h * .1; x.strokeStyle = i % 6 ? `rgba(${hijau ? '150,235,200' : '220,180,255'},${R(.2, .05)})` : 'rgba(240,205,115,.7)'; x.lineWidth = R(7, 1) * s; x.beginPath(); x.moveTo(-20, y); x.bezierCurveTo(w * .3, y - h * .12, w * .65, y + h * .16, w + 20, y - h * .04); x.stroke(); }
    } else if (kunci === 'bokeh') {
      latar('#1c1406', '#3a2a0c', '#0f0a03');
      for (let i = 0; i < 90; i++) { const px = R(w), py = R(h), r = R(34, 6) * s; bulat(px, py, r, `rgba(245,200,90,${R(.22, .05)})`); x.strokeStyle = 'rgba(255,225,140,.25)'; x.lineWidth = 1; x.stroke(); }
      for (let i = 0; i < 220; i++) bulat(R(w), R(h), R(2, .4) * s, `rgba(255,232,160,${R(1, .3)})`);
    } else if (kunci === 'prisma') {
      latar('#13203f', '#1d2f5c', '#0d1530');
      for (let i = 0; i < 70; i++) { const px = R(w), py = i % 2 ? R(h * .28, -30) : R(h + 30, h * .76), r = R(80, 25) * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px + R(r, -r), py + R(r, -r)); x.lineTo(px + R(r, -r), py + R(r, -r)); x.closePath(); x.fillStyle = `hsla(${Math.floor(R(340, 170))},80%,70%,${R(.4, .1)})`; x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.stroke(); }
    } else if (kunci === 'parang') {
      latar('#3b2410', '#5a3818', '#24150a'); x.save(); x.translate(w / 2, h / 2); x.rotate(-T / 8);
      for (let i = -9; i <= 9; i++) { const px = i * 74 * s; x.strokeStyle = 'rgba(232,192,110,.5)'; x.lineWidth = 3 * s; for (const d of [-24, 24]) { x.beginPath(); for (let y = -h; y <= h; y += 6) x.lineTo(px + d * s + Math.sin(y / (26 * s)) * 9 * s, y); x.stroke(); } for (let y = -h; y <= h; y += 56 * s) { oval(px, y, 7 * s, 17 * s, .7, 'rgba(240,206,130,.55)'); bulat(px + 9 * s, y + 25 * s, 3 * s, 'rgba(255,230,170,.7)'); } }
      x.restore();
    } else if (kunci === 'teratai') {
      latar('#173f4a', '#1f5a5c', '#0c2e35', '#062027'); sinar(5, '210,255,240');
      for (let i = 0; i < 30; i++) { x.strokeStyle = `rgba(200,255,240,${R(.3, .08)})`; x.lineWidth = 1.5 * s; x.beginPath(); x.ellipse(R(w), R(h, h * .74), R(90, 20) * s, R(12, 4) * s, 0, 0, T); x.stroke(); }
      const teratai = (px, py, r) => { oval(px, py + r * .35, r * 1.5, r * .5, 0, '#2f7a4a'); [[-1.25, .72], [1.25, .72], [-.75, .92], [.75, .92], [-.3, 1], [.3, 1], [0, 1.08]].forEach(([a, u]) => { const g = x.createLinearGradient(px, py - r * u, px, py + r * .3); g.addColorStop(0, '#e8518a'); g.addColorStop(1, '#fff0f6'); oval(px + Math.sin(a) * r * .48, py - Math.cos(a) * r * .48 * u, r * .2, r * .58 * u, a, g); }); oval(px, py + r * .08, r * .24, r * .12, 0, '#f6c844'); };
      [[.14, .91, 58], [.84, .93, 66], [.5, .98, 40], [.34, .83, 26], [.68, .84, 30]].forEach(([a, b, r]) => teratai(w * a, h * b, r * s));
    } else if (kunci === 'terjun') {
      latar('#a9d8e6', '#4f8a6a', '#1d4a35', '#0c2a22'); bukit(h * .18, 26, '#2f6248');
      const tebing = (a, b, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(a, h * .18); for (let y = h * .2; y <= h; y += 28) x.lineTo(b + R(18, -18) * s, y); x.lineTo(a, h); x.fill(); };
      for (let i = 0; i < 150; i++) { x.strokeStyle = `rgba(240,252,255,${R(.6, .15)})`; x.lineWidth = R(5, 1) * s; const px = w * .5 + R(w * .14, -w * .14), py = R(h * .7, h * .16); x.beginPath(); x.moveTo(px, py); x.lineTo(px + R(5, -5), py + R(150, 40) * s); x.stroke(); }
      tebing(0, w * .32, '#1f3f33'); tebing(w, w * .68, '#17352b');
      for (let i = 0; i < 260; i++) oval(i % 2 ? R(w * .34) : R(w, w * .66), R(h, h * .18), R(14, 5) * s, R(8, 3) * s, R(T), `rgba(${Math.floor(R(110, 40))},${Math.floor(R(170, 110))},80,.75)`);
      for (let i = 0; i < 44; i++) cahaya(w * .5 + R(w * .25, -w * .25), R(h * .94, h * .8), R(46, 14) * s, '235,250,255');
    } else if (kunci === 'danau') {
      const air = h * .66; latar('#3f6fb0', '#9cc4e0', '#f6d9b8', '#2e5f86');
      const gunung = (f, t, balik) => { x.fillStyle = f; x.beginPath(); x.moveTo(0, air); [[.18, .8], [.34, .35], [.52, 1], [.7, .45], [.84, .72]].forEach(([a, u]) => x.lineTo(w * a, air - balik * t * u)); x.lineTo(w, air); x.fill(); };
      gunung('#3d5a80', h * .24, 1); x.fillStyle = grad(h, '#6f9cc4', '#163a5c'); x.fillRect(0, air, w, h - air); x.globalAlpha = .45; gunung('#1c3555', h * .2, -1); x.globalAlpha = 1;
      for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(255,235,210,${R(.5, .1)})`; x.fillRect(R(w), R(h, air), R(60, 10) * s, 1.6 * s); }
      for (let i = 0; i < 26; i++) { const px = i % 2 ? R(w * .24) : R(w, w * .76), t = R(70, 30) * s; x.fillStyle = '#0d2a26'; x.beginPath(); x.moveTo(px, air - t); x.lineTo(px + t * .24, air + 4); x.lineTo(px - t * .24, air + 4); x.fill(); }
    } else if (kunci === 'gugur') {
      latar('#e7b66b', '#b8562a', '#6b2c17', '#33140b'); sinar(5, '255,224,160');
      const daunGugur = (px, py, r) => oval(px, py, r, r * .5, R(T), ['#e8741e', '#c4361b', '#f0a92b', '#8f2f14'][Math.floor(R(4))]);
      [.08, .93].forEach(a => { x.strokeStyle = '#2a130a'; x.lineWidth = 14 * s; x.beginPath(); x.moveTo(w * a, h); x.quadraticCurveTo(w * a + 8, h * .5, w * a, 0); x.stroke(); });
      for (let i = 0; i < 300; i++) daunGugur(i % 2 ? R(w * .3, -20) : R(w + 20, w * .7), R(h * .22, -10), R(13, 6) * s);
      for (let i = 0; i < 70; i++) daunGugur(R(w), R(h), R(11, 5) * s);
      for (let i = 0; i < 280; i++) daunGugur(R(w), R(h + 10, h * .9), R(14, 7) * s);
    } else if (kunci === 'bambu') {
      latar('#d8edc4', '#7fae6a', '#2c5a35', '#10301c'); sinar(6, '255,255,220');
      for (let i = 0; i < 22; i++) { const tepi = i % 2, px = tepi ? R(w * .3) : R(w, w * .7), tebal = R(18, 8) * s; x.fillStyle = `hsl(${Math.floor(R(105, 75))},45%,${Math.floor(R(40, 20))}%)`; x.fillRect(px, 0, tebal, h); x.fillStyle = 'rgba(230,255,200,.35)'; x.fillRect(px + tebal * .2, 0, tebal * .18, h); for (let y = R(90); y < h; y += R(130, 80) * s) { x.fillStyle = '#173a1f'; x.fillRect(px - 2, y, tebal + 4, 4 * s); for (let k = 0; k < 3; k++) oval(px + R(40, -30) * s, y - R(24, -8) * s, R(28, 14) * s, 4.5 * s, R(.9, -.9), '#3f7d33'); } }
    } else if (kunci === 'lavender') {
      latar('#5b4a8f', '#c58fb4', '#f5c39a', '#4a3570'); cahaya(w * .5, h * .5, w * .5, '255,225,170'); bukit(h * .66, 12, '#4b4a72'); bukit(h * .72, 6, '#3d5a3c');
      for (let j = 0; j < 9; j++) { const y = h * (.75 + j * .032); for (let i = 0; i < 46; i++) { const px = R(w + 10, -10), t = (14 + j * 3) * s; x.strokeStyle = '#3f6b3a'; x.lineWidth = 1.5 * s; x.beginPath(); x.moveTo(px, y + t); x.lineTo(px, y - t); x.stroke(); for (let k = 0; k < 6; k++) oval(px + (k % 2 ? 2.5 : -2.5) * s, y - t + k * 4 * s, 3.4 * s, 4.6 * s, 0, k % 3 ? '#8d5cc4' : '#b78ae6'); } }
    } else if (kunci === 'daun') {
      latar('#0f3d2a', '#175238', '#06241a');
      const lebar = (px, py, l, a) => { x.save(); x.translate(px, py); x.rotate(a); const g = x.createLinearGradient(0, -l * .4, 0, l * .4); g.addColorStop(0, '#4fae5c'); g.addColorStop(1, '#14522c'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -l * .48, l, 0); x.quadraticCurveTo(l * .5, l * .48, 0, 0); x.fill(); x.strokeStyle = 'rgba(210,255,200,.45)'; x.lineWidth = 1.4 * s; x.beginPath(); x.moveTo(0, 0); x.lineTo(l * .93, 0); for (let i = 1; i < 6; i++) for (const d of [-1, 1]) { x.moveTo(l * i * .15, 0); x.lineTo(l * (i * .15 + .1), d * l * .16); } x.stroke(); x.restore(); };
      [[0, 0, .6], [w, 0, 2.5], [0, h, -.7], [w, h, -2.45]].forEach(([a, b, g]) => { for (let i = -2; i <= 2; i++) lebar(a, b, R(210, 130) * s, g + i * .36); });
      for (let i = 0; i < 40; i++) { const px = R(w), py = i % 2 ? R(h * .2) : R(h, h * .8), r = R(7, 2.5) * s; bulat(px, py, r, 'rgba(200,245,255,.45)'); bulat(px - r * .3, py - r * .3, r * .3, '#fff'); }
    } else if (kunci === 'gurun') {
      latar('#2c3f7a', '#b9668a', '#f2a65e', '#f7cf8b'); cahaya(w * .28, h * .58, w * .4, '255,226,170'); bulat(w * .28, h * .6, 36 * s, '#fff2cf');
      ['#d58a4b', '#b96a35', '#8f4a26', '#5f2d18'].forEach((f, i) => { const y = h * (.7 + i * .08); x.fillStyle = f; x.beginPath(); x.moveTo(0, y + R(34, -34)); x.bezierCurveTo(w * .3, y - R(70, 20), w * .6, y + R(60, 10), w, y + R(34, -34)); x.lineTo(w, h); x.lineTo(0, h); x.fill(); });
      for (let i = 0; i < 90; i++) bulat(R(w), R(h * .3), R(1.3, .3) * s, `rgba(255,255,255,${R(.9, .2)})`);
    } else if (kunci === 'matahari') {
      latar('#3f86d0', '#a9d4ef', '#e8d97a', '#4f7a26'); cahaya(w * .82, h * .1, w * .45, '255,248,200');
      for (let i = 0; i < 40; i++) cahaya(R(w), R(h * .5, h * .2), R(50, 20) * s, '255,255,255');
      const mekar = (px, py, r) => { x.strokeStyle = '#2f5d1c'; x.lineWidth = r * .16; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + r * 3); x.stroke(); for (const [n2, u, f] of [[16, 1, '#f2a900'], [13, .76, '#ffd21f']]) for (let i = 0; i < n2; i++) { const g = i / n2 * T + u; oval(px + Math.cos(g) * r * u * .7, py + Math.sin(g) * r * u * .7, r * u * .42, r * u * .16, g, f); } bulat(px, py, r * .38, '#4a2a0c'); for (let i = 0; i < 26; i++) bulat(px + R(r * .28, -r * .28), py + R(r * .28, -r * .28), r * .035, '#b97a1e'); };
      for (let i = 0; i < 30; i++) mekar(R(w), h * (.77 + i / 30 * .23), (14 + i * .9) * s);
    } else if (kunci === 'pelangi') {
      latar('#3f7fc4', '#8fc3ea', '#dcefd8', '#4f8a3a');
      ['#ff5a5a', '#ff9f43', '#ffd93d', '#6bcb77', '#4d96ff', '#6a5acd', '#a66cff'].forEach((f, i) => { x.strokeStyle = f; x.globalAlpha = .75; x.lineWidth = 11 * s; x.beginPath(); x.arc(w / 2, h * .86, w * .7 - i * 11 * s, Math.PI, T); x.stroke(); }); x.globalAlpha = 1;
      for (let i = 0; i < 46; i++) cahaya(i % 2 ? R(w * .34) : R(w, w * .66), R(h * .8, h * .68), R(60, 24) * s, '255,255,255');
      bukit(h * .84, 14, '#5f9e3f'); bukit(h * .92, 10, '#2f6a2a');
    } else if (kunci === 'ombak') {
      latar('#f3c58a', '#7fb9cf', '#1d6f99', '#062a47'); cahaya(w * .5, h * .12, w * .5, '255,236,190');
      ['#3f9dbd', '#2a86ab', '#1c6d97', '#12567f', '#0a3f65', '#062c4c'].forEach((f, i) => { const y = h * (.6 + i * .075), p = R(T); x.fillStyle = f; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w + 8; px += 8) x.lineTo(px, y + Math.sin(px / (52 * s) + p) * 15 * s); x.lineTo(w, h); x.fill(); for (let px = 0; px <= w; px += 7) bulat(px + R(4, -4), y + Math.sin(px / (52 * s) + p) * 15 * s + R(5), R(3.2, .6) * s, 'rgba(255,255,255,.75)'); });
    } else if (kunci === 'hujan') {
      latar('#3c4a5e', '#566a7f', '#2b3b4c', '#141f2b');
      for (let i = 0; i < 60; i++) cahaya(R(w), R(h * .28), R(80, 30) * s, i % 2 ? '150,165,185' : '95,110,130');
      for (let i = 0; i < 260; i++) { const px = R(w + 60), py = R(h), l = R(34, 10) * s; x.strokeStyle = `rgba(210,232,255,${R(.55, .15)})`; x.lineWidth = R(1.8, .6) * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px - l * .25, py + l); x.stroke(); }
      for (let i = 0; i < 24; i++) { x.strokeStyle = `rgba(220,240,255,${R(.45, .12)})`; x.lineWidth = 1.3; x.beginPath(); x.ellipse(R(w), R(h, h * .84), R(40, 8) * s, R(9, 2) * s, 0, 0, T); x.stroke(); }
    } else if (kunci === 'kunang') {
      latar('#0b1b3a', '#10302f', '#0a1f17', '#030b07'); bulat(w * .18, h * .1, 26 * s, '#f4efd2'); cahaya(w * .18, h * .1, 90 * s, '255,248,210');
      for (let i = 0; i < 420; i++) { const px = R(w), t = R(h * .2, h * .04); x.strokeStyle = i % 3 ? '#04120a' : '#0c2a17'; x.lineWidth = R(3, 1) * s; x.beginPath(); x.moveTo(px, h); x.quadraticCurveTo(px + R(16, -16), h - t * .6, px + R(30, -30), h - t); x.stroke(); }
      for (let i = 0; i < 70; i++) { const px = R(w), py = R(h, h * .12); cahaya(px, py, R(14, 5) * s, '210,255,110'); bulat(px, py, R(2.4, 1) * s, '#fbffd0'); }
    } else if (kunci === 'koi') {
      latar('#155e63', '#0d474f', '#072f38');
      for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(190,245,240,${R(.22, .06)})`; x.lineWidth = 1.5 * s; x.beginPath(); x.ellipse(R(w), R(h), R(80, 20) * s, R(30, 8) * s, 0, 0, T); x.stroke(); }
      const koi = (px, py, l, a) => { x.save(); x.translate(px, py); x.rotate(a); oval(0, 0, l, l * .34, 0, '#fff6ee'); oval(l * .35, -l * .04, l * .3, l * .22, .2, '#e8552b'); oval(-l * .3, l * .06, l * .25, l * .2, -.3, '#e8552b'); x.fillStyle = 'rgba(255,190,160,.85)'; x.beginPath(); x.moveTo(-l * .9, 0); x.quadraticCurveTo(-l * 1.5, -l * .55, -l * 1.7, -l * .3); x.quadraticCurveTo(-l * 1.3, 0, -l * 1.7, l * .3); x.quadraticCurveTo(-l * 1.5, l * .55, -l * .9, 0); x.fill(); for (const d of [-1, 1]) oval(l * .2, d * l * .4, l * .26, l * .1, d * .7, 'rgba(255,205,180,.8)'); bulat(l * .78, -l * .12, l * .05, '#111'); x.restore(); };
      [[.2, .1, 44, .4], [.86, .2, 30, 2.6], [.16, .87, 52, -.5], [.8, .9, 46, 3.5], [.55, .79, 28, .9]].forEach(([a, b, l, g]) => koi(w * a, h * b, l * s, g));
      [[.92, .06, 42], [.08, .7, 34], [.5, .96, 46]].forEach(([a, b, r]) => { x.fillStyle = '#2f8a55'; x.beginPath(); x.moveTo(w * a, h * b); x.arc(w * a, h * b, r * s, .35, T - .15); x.fill(); });
    } else if (kunci === 'merak') {
      latar('#08363f', '#0b4a4a', '#05222b');
      const bulu = (px, py, a, l) => { const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.strokeStyle = 'rgba(160,215,150,.55)'; x.lineWidth = 1.4 * s; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); for (let i = 3; i < 16; i++) for (const d of [-1, 1]) { const bx = px + (qx - px) * i / 16, by = py + (qy - py) * i / 16; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(a + d * .8) * 24 * s, by + Math.sin(a + d * .8) * 24 * s); x.stroke(); }
        [[30, 24, '#3f9a52'], [23, 18, '#d8a93a'], [17, 13, '#0fa6a6'], [10, 8, '#17246b']].forEach(([u, v, f]) => oval(qx, qy, u * s, v * s, a, f)); };
      for (let i = 0; i < 9; i++) bulu(w / 2, h * 1.2, -Math.PI / 2 + (i - 4) * .2, h * (.34 + (i % 2) * .08));
      [[0, -.04, .9], [1, -.04, 2.25]].forEach(([a, b, g]) => { for (let i = -1; i <= 1; i++) bulu(w * a, h * b, g + i * .3, 120 * s); });
    } else if (kunci === 'tulip') {
      latar('#6fa8dc', '#f7d3c4', '#8fb45a', '#2f5a24'); cahaya(w * .5, h * .42, w * .55, '255,236,200');
      const warna = ['#e0335a', '#ff8a3d', '#ffd23f', '#d6469a', '#f4f1f6'];
      for (let i = 0; i < 90; i++) { const px = R(w), py = h * (.76 + i / 90 * .24), u = (6 + i * .09) * s; x.strokeStyle = '#2f6b2a'; x.lineWidth = u * .28; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + u * 4); x.stroke(); oval(px + u * .7, py + u * 2.4, u * .25, u * 1.2, .5, '#3f8a34'); const f = warna[Math.floor(R(5))]; x.fillStyle = f; x.beginPath(); x.moveTo(px - u, py - u * 1.4); x.lineTo(px - u * .4, py - u * .6); x.lineTo(px, py - u * 1.6); x.lineTo(px + u * .4, py - u * .6); x.lineTo(px + u, py - u * 1.4); x.bezierCurveTo(px + u * 1.2, py + u * .5, px - u * 1.2, py + u * .5, px - u, py - u * 1.4); x.fill(); }
    } else if (kunci === 'teh') {
      latar('#7fa9c9', '#d5e6dc', '#8db36a', '#24502a'); cahaya(w * .75, h * .12, w * .5, '255,246,210'); bukit(h * .6, 18, '#6f9a86'); bukit(h * .66, 12, '#4f7f5a');
      for (let i = 0; i < 20; i++) cahaya(R(w), R(h * .72, h * .6), R(80, 36) * s, '235,245,240');
      for (let j = 0; j < 8; j++) { const y = h * (.73 + j * .04), p = R(T); for (let px = -10; px <= w + 10; px += 13 * s) { const py = y + Math.sin(px / (120 * s) + p) * 14 * s; bulat(px, py, (11 + j) * s, `hsl(${100 + (j % 2) * 12},${45 + j * 2}%,${38 - j * 3}%)`); bulat(px - 3 * s, py - 5 * s, 4 * s, 'rgba(190,230,110,.6)'); } }
    } else if (['purnama', 'kota', 'bimasakti', 'lentera', 'pura', 'kemah', 'meteor', 'sabit'].includes(kunci)) {
      const bintang = (jml, batas) => { for (let i = 0; i < jml; i++) bulat(R(w), R(h * batas), R(1.6, .25) * s, `rgba(255,255,255,${R(1, .25)})`); };
      const bulan = (px, py, r) => { cahaya(px, py, r * 3.2, '255,244,210'); bulat(px, py, r, '#fbf2d2'); for (let i = 0; i < 7; i++) bulat(px + R(r * .55, -r * .55), py + R(r * .55, -r * .55), R(r * .18, r * .05), 'rgba(180,165,128,.35)'); };
      const kotak = (px, py, l, t, f) => { x.fillStyle = f; x.fillRect(px, py, l, t); };
      if (kunci === 'purnama') {
        latar('#050b22', '#122455', '#27407a', '#06122c'); bintang(240, .6); bulan(w * .17, h * .11, 36 * s);
        kotak(0, h * .72, w, h * .28, grad(h, '#1a3566', '#040c1f'));
        for (let i = 0; i < 130; i++) { const py = R(h, h * .73), l = R(60, 8) * s; kotak(w * .25 + R(w * .2, -w * .2) - l / 2, py, l, 2 * s, `rgba(255,236,180,${R(.6, .1)})`); }
      } else if (kunci === 'kota') {
        latar('#070a1f', '#1b1d4d', '#5a3470', '#c0607a'); bintang(160, .45); bulan(w * .82, h * .09, 24 * s);
        [['#2a2455', .66], ['#161334', .76], ['#0a0819', .86]].forEach(([f, y]) => { for (let px = -10; px < w;) { const l = R(62, 28) * s, t = h * y - R(70, -40) * s; kotak(px, t, l, h - t, f); for (let j = t + 8 * s; j < h; j += 14 * s) for (let i = px + 6 * s; i < px + l - 6 * s; i += 12 * s) if (R() > .68) kotak(i, j, 4 * s, 6 * s, 'rgba(255,214,120,.85)'); px += l + 3 * s; } });
      } else if (kunci === 'bimasakti') {
        latar('#02030d', '#0b0f2b', '#171540', '#0a0818');
        for (let i = 0; i < 110; i++) { const t = i / 110; cahaya(w * (.95 - t * .9) + R(50, -50), h * t * .85 + R(50, -50), R(60, 16) * s, ['150,120,220', '90,150,230', '220,160,190'][i % 3]); }
        bintang(700, .9); for (let i = 0; i < 500; i++) { const t = R(1); bulat(w * (.95 - t * .9) + R(55, -55), h * t * .85 + R(55, -55), R(1.2, .2) * s, 'rgba(255,245,230,.85)'); }
        bukit(h * .9, 18, '#05040d');
      } else if (kunci === 'lentera') {
        latar('#0a0d2a', '#2a1c4a', '#6b2f4c', '#1a0e24'); bintang(180, .7);
        const lampion = (px, py, r) => { cahaya(px, py, r * 3, '255,170,70'); const g = x.createLinearGradient(px, py - r * 1.3, px, py + r * 1.3); g.addColorStop(0, '#ffdf8a'); g.addColorStop(1, '#e2602a'); x.fillStyle = g; x.beginPath(); x.moveTo(px - r * .8, py - r); x.quadraticCurveTo(px, py - r * 1.5, px + r * .8, py - r); x.lineTo(px + r * .55, py + r); x.lineTo(px - r * .55, py + r); x.fill(); kotak(px - r * .55, py + r, r * 1.1, r * .18, '#8a2e16'); };
        [[.12, .08, 17], [.86, .12, 22], [.7, .04, 9], [.28, .02, 8], [.06, .42, 10], [.94, .5, 12], [.14, .86, 24], [.84, .9, 28], [.5, .94, 14], [.33, .8, 9], [.66, .82, 11]].forEach(([a, b, r]) => lampion(w * a, h * b, r * s));
      } else if (kunci === 'pura') {
        latar('#0b1236', '#3a2a66', '#a4507a', '#f09a62'); bintang(190, .4); bulan(w * .2, h * .12, 32 * s); bukit(h * .84, 14, '#2a1838');
        const meru = (px, dasar, l, tingkat) => { kotak(px - l * .2, dasar - l * .5, l * .4, l * .5, '#0d0713'); for (let i = 0; i < tingkat; i++) { const y = dasar - l * .5 - i * l * .25, q = l * (.62 - i * .055); x.fillStyle = '#0d0713'; x.beginPath(); x.moveTo(px - q, y); x.quadraticCurveTo(px, y - l * .16, px + q, y); x.lineTo(px + q * .4, y - l * .2); x.lineTo(px - q * .4, y - l * .2); x.fill(); } };
        meru(w * .16, h * .93, 92 * s, 7); meru(w * .85, h * .93, 78 * s, 5);
        for (const d of [-1, 1]) { x.fillStyle = '#0d0713'; x.beginPath(); x.moveTo(w / 2 + d * 14 * s, h * .93); x.lineTo(w / 2 + d * 14 * s, h * .76); x.lineTo(w / 2 + d * 30 * s, h * .8); x.lineTo(w / 2 + d * 34 * s, h * .85); x.lineTo(w / 2 + d * 52 * s, h * .88); x.lineTo(w / 2 + d * 58 * s, h * .93); x.fill(); }
        kotak(0, h * .925, w, h * .08, '#0d0713');
      } else if (kunci === 'kemah') {
        latar('#040a1c', '#10294a', '#1c4a55', '#0a1c1a'); bintang(360, .68); bukit(h * .76, 22, '#0d2630'); bukit(h * .88, 8, '#06130f');
        for (let i = 0; i < 28; i++) { const px = i % 2 ? R(w * .26) : R(w, w * .74), t = R(110, 45) * s, y = R(h * .9, h * .82); x.fillStyle = '#04100c'; x.beginPath(); x.moveTo(px, y - t); x.lineTo(px + t * .26, y); x.lineTo(px - t * .26, y); x.fill(); }
        const px = w * .34, py = h * .935; cahaya(px, py - 24 * s, 90 * s, '255,180,80'); x.fillStyle = '#e8913a'; x.beginPath(); x.moveTo(px - 52 * s, py); x.lineTo(px, py - 66 * s); x.lineTo(px + 52 * s, py); x.fill(); x.fillStyle = '#ffd98a'; x.beginPath(); x.moveTo(px - 16 * s, py); x.lineTo(px, py - 44 * s); x.lineTo(px + 16 * s, py); x.fill();
        const ax = w * .72; cahaya(ax, py - 8 * s, 60 * s, '255,140,50'); [['#ff6a1f', 17, 40], ['#ffc43d', 9, 25]].forEach(([f, l, t]) => { x.fillStyle = f; x.beginPath(); x.moveTo(ax - l * s, py); x.quadraticCurveTo(ax - l * s, py - t * s * .5, ax, py - t * s); x.quadraticCurveTo(ax + l * s, py - t * s * .5, ax + l * s, py); x.fill(); });
      } else if (kunci === 'meteor') {
        latar('#030616', '#0e1a44', '#1d2a5e', '#0b0f26'); bintang(480, .9);
        for (let i = 0; i < 12; i++) { const px = R(w * 1.15, w * .1), py = i % 2 ? R(h * .26) : R(h * .9, h * .7), l = R(150, 60) * s; const g = x.createLinearGradient(px, py, px + l, py - l * .55); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(150,190,255,0)'); x.strokeStyle = g; x.lineWidth = R(3, 1.2) * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py - l * .55); x.stroke(); cahaya(px, py, 9 * s, '210,230,255'); }
        bukit(h * .92, 20, '#050717');
      } else {
        latar('#0b0b2e', '#1f1b5a', '#453a86', '#171236'); bintang(260, .85);
        const px = w * .8, py = h * .12, r = 40 * s; cahaya(px, py, r * 3, '255,226,150'); x.fillStyle = '#ffe6a3'; x.beginPath(); x.arc(px, py, r, .35 * Math.PI, 1.65 * Math.PI); x.quadraticCurveTo(px - r * .25, py, px + r * Math.cos(.35 * Math.PI), py + r * Math.sin(.35 * Math.PI)); x.fill();
        for (let i = 0; i < 16; i++) { const bx = R(w), by = i % 2 ? R(h * .3) : R(h, h * .74), q = R(9, 4) * s; x.fillStyle = '#ffe6a3'; x.beginPath(); for (let k = 0; k < 8; k++) { const g = k * T / 8, u = k % 2 ? q * .28 : q; x.lineTo(bx + Math.cos(g) * u, by + Math.sin(g) * u); } x.fill(); }
        for (let i = 0; i < 44; i++) cahaya(R(w), R(h, h * .9), R(62, 26) * s, '190,180,240');
      }
    } else if (kunci.startsWith('f-')) { // v43z571: koleksi 100 bunga
      window.TemaBunga.lukis(x, w, h, R, kunci);
    } else {
      latar('#05071a', '#141a44', '#3a2f66', '#6b4a78');
      for (let i = 0; i < 70; i++) cahaya(w * .1 + i / 70 * w * .8 + R(70, -70), h * .65 - i / 70 * h * .55 + R(60, -60), R(55, 14) * s, i % 2 ? '170,140,230' : '110,170,235');
      for (let i = 0; i < 520; i++) bulat(R(w), R(h * .85), R(1.7, .25) * s, `rgba(255,255,255,${R(1, .3)})`);
      const bx = w * .8, by = h * .14, r = 36 * s; cahaya(bx, by, r * 3, '255,246,214'); bulat(bx, by, r, '#f7efd4');
      for (let i = 0; i < 8; i++) bulat(bx + R(r * .6, -r * .6), by + R(r * .6, -r * .6), R(r * .2, r * .05), 'rgba(175,160,125,.4)');
      bukit(h * .83, 22, '#1b1838'); bukit(h * .91, 12, '#07070f');
    }
    // v43z559: pemandangan baru (melukis penuh di atas kanvas)
    const s2 = Math.min(w, h) / 520;
    const taburan = (jml, batas) => { for (let i = 0; i < jml; i++) bulat(R(w), R(h * batas), R(1.6, .3) * s2, `rgba(255,255,255,${R(.95, .25)})`); };
    const tanah = (y, amp, warna) => { x.fillStyle = warna; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 8; i++) x.lineTo(i * w / 8, y + R(amp, -amp) * s2); x.lineTo(w, h); x.fill(); };
    const pinus = (px, py, t, warna) => { x.fillStyle = warna; for (let i = 0; i < 4; i++) { const yy = py - t + i * t * .2, l = t * (.1 + i * .055); x.beginPath(); x.moveTo(px, yy); x.lineTo(px + l, yy + t * .34); x.lineTo(px - l, yy + t * .34); x.fill(); } x.fillRect(px - t * .02, py - t * .12, t * .04, t * .14); };
    const deret = (y, jml, t, warna) => { for (let i = 0; i <= jml; i++) pinus(i * w / jml + R(14, -14) * s2, y + R(14, -6) * s2, R(1.25, .7) * t * s2, warna); };
    const daun = (px, py, sudut, pj, warna) => { x.save(); x.translate(px, py); x.rotate(sudut); x.fillStyle = warna; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(pj * .5, -pj * .2, pj, 0); x.quadraticCurveTo(pj * .5, pj * .2, 0, 0); x.fill(); x.restore(); };
    if (kunci === 'saturnus') {
      latar('#03040f', '#0d1030', '#1b1440'); taburan(300, 1); cahaya(w * .7, h * .28, w * .4, '120,100,210');
      const px = w * .68, py = h * .3, r = 92 * s2, g = x.createLinearGradient(px - r, py - r, px + r, py + r);
      g.addColorStop(0, '#f7e3b0'); g.addColorStop(.5, '#c99b62'); g.addColorStop(1, '#3a2614'); bulat(px, py, r, g);
      x.strokeStyle = 'rgba(232,208,160,.75)'; [1.45, 1.65, 1.82].forEach((k, i) => { x.lineWidth = (9 - i * 2.5) * s2; x.beginPath(); x.ellipse(px, py, r * k, r * k * .28, -.35, -.25, Math.PI + .25); x.stroke(); });
    } else if (kunci === 'bumi') {
      latar('#01020a', '#061233', '#0b2a55'); taburan(320, .7);
      const r = w * 1.1, py = h * .7 + r; cahaya(w / 2, h * .72, w * .7, '80,170,255'); bulat(w / 2, py, r + 8 * s2, 'rgba(140,210,255,.55)'); bulat(w / 2, py, r, '#0e4f8c');
      for (let i = 0; i < 46; i++) bulat(R(w), R(h, h * .76), R(34, 8) * s2, i % 3 ? 'rgba(52,130,80,.55)' : 'rgba(255,255,255,.3)');
    } else if (kunci === 'nebula') {
      latar('#07041a', '#150a30', '#06101f');
      for (let i = 0; i < 90; i++) cahaya(R(w), h * .25 + R(h * .5), R(90, 25) * s2, ['220,80,170', '90,120,240', '60,200,210', '150,80,220'][i % 4]);
      taburan(420, 1);
    } else if (kunci === 'rembulan') {
      latar('#02030a', '#0a0d1c', '#1a1f2e'); taburan(300, .7); bulat(w * .24, h * .18, 40 * s2, '#2f74c0'); cahaya(w * .24, h * .18, 90 * s2, '90,160,255');
      tanah(h * .72, 18, '#8d8f96'); tanah(h * .84, 14, '#63656d');
      for (let i = 0; i < 24; i++) { x.fillStyle = 'rgba(35,36,44,.45)'; x.beginPath(); x.ellipse(R(w), R(h, h * .77), R(30, 6) * s2, R(9, 2) * s2, 0, 0, T); x.fill(); }
    } else if (kunci === 'fajarrimba') {
      latar('#f6c98a', '#b9a878', '#3f6b4f', '#0d2a1e'); cahaya(w * .5, h * .3, w * .6, '255,236,180');
      deret(h * .66, 16, 130, '#54785e'); cahaya(w * .5, h * .66, w * .7, '235,240,215'); deret(h * .84, 12, 190, '#23493a'); deret(h * 1.02, 8, 260, '#0b231a');
    } else if (kunci === 'tropis') {
      latar('#9fd8b0', '#2f7d55', '#0c3a26', '#051c12'); cahaya(w * .55, h * .18, w * .55, '235,255,200');
      for (let i = 0; i < 260; i++) { const kiri = i % 2, tepi = R(1); daun(kiri ? R(w * .25) : w - R(w * .25), tepi * h, (kiri ? 0 : Math.PI) + R(1, -1), R(110, 45) * s2, ['#14603a', '#1f7a45', '#0c4429', '#3b8f4c'][i % 4]); }
      for (let i = 0; i < 70; i++) daun(R(w), h - R(40) * s2, -Math.PI / 2 + R(1.1, -1.1), R(150, 60) * s2, i % 2 ? '#0b3d24' : '#165c35');
    } else if (kunci === 'rimbasalju') {
      latar('#33476e', '#7f9cc4', '#dbe7f5'); cahaya(w * .75, h * .16, w * .35, '255,250,230');
      deret(h * .7, 14, 140, '#6c86a8'); tanah(h * .74, 10, '#c9d8ec'); deret(h * .9, 9, 220, '#27435f'); tanah(h * .92, 8, '#f4f8fd'); taburan(240, 1);
    } else if (kunci === 'ubur') {
      latar('#0a4a66', '#052842', '#020c1c'); cahaya(w * .5, 0, w * .6, '130,220,240');
      for (let i = 0; i < 11; i++) {
        const px = R(w), py = R(h * .8, h * .12), r = R(46, 14) * s2, warna = i % 2 ? '255,150,220' : '130,220,255';
        cahaya(px, py, r * 2, warna); x.fillStyle = `rgba(${warna},.75)`; x.beginPath(); x.arc(px, py, r, Math.PI, T); x.fill();
        x.strokeStyle = `rgba(${warna},.55)`; x.lineWidth = 2 * s2; for (let j = -3; j <= 3; j++) { x.beginPath(); x.moveTo(px + j * r * .27, py); x.bezierCurveTo(px + j * r * .5, py + r, px + j * r * .1, py + r * 1.6, px + j * r * .35, py + r * R(2.8, 1.8)); x.stroke(); }
      }
      taburan(130, 1);
    }
    // v43z560: planet
    if (PLANET.some(a => a[0] === kunci)) {
      latar('#02030c', '#090d26', '#14123a'); taburan(360, 1);
      const lebar = w > h, px = lebar ? w * .11 : w * .5, py = lebar ? h * .45 : h * .8, r = (lebar ? 120 : 150) * s2;
      const bola = (bx, by, br, terang, sedang, pola) => {
        const g = x.createRadialGradient(bx - br * .4, by - br * .4, br * .1, bx, by, br * 1.15);
        g.addColorStop(0, terang); g.addColorStop(.6, sedang); g.addColorStop(1, '#05060f'); bulat(bx, by, br, g);
        if (pola) { x.save(); x.beginPath(); x.arc(bx, by, br, 0, T); x.clip(); pola(bx, by, br); x.restore(); }
      };
      const bercak = warna => (bx, by, br) => { for (let i = 0; i < 26; i++) { x.fillStyle = warna[i % warna.length]; x.beginPath(); x.ellipse(bx + R(br, -br), by + R(br, -br), R(br * .28, br * .05), R(br * .16, br * .03), R(3), 0, T); x.fill(); } };
      const sabuk = warna => (bx, by, br) => { for (let i = 0; i < 14; i++) { x.fillStyle = warna[i % warna.length]; x.fillRect(bx - br, by - br + i * br / 7 + R(5, -5) * s2, br * 2, br * R(.1, .04)); } };
      const orbit = w * (lebar ? .9 : .78), atas = lebar ? h * .25 : h * .1;
      if (kunci === 'pbumi') { cahaya(px, py, r * 1.5, '90,170,255'); bola(px, py, r, '#8fd0ff', '#1565b0', bercak(['rgba(55,145,80,.85)', 'rgba(150,125,75,.6)', 'rgba(255,255,255,.4)'])); bola(orbit, atas, r * .22, '#f1f1ee', '#9a9a9c'); }
      else if (kunci === 'mars') { cahaya(px, py, r * 1.4, '255,120,70'); bola(px, py, r, '#ffb27a', '#b4471f', bercak(['rgba(110,35,15,.55)', 'rgba(255,190,140,.3)'])); bola(orbit, atas, r * .13, '#d8c0a8', '#7a6252'); }
      else if (kunci === 'jupiter') { cahaya(px, py, r * 1.4, '230,190,130'); bola(px, py, r, '#fff0d0', '#c08a58', sabuk(['rgba(150,85,45,.6)', 'rgba(255,240,215,.55)', 'rgba(190,120,70,.5)'])); x.fillStyle = 'rgba(180,70,40,.85)'; x.beginPath(); x.ellipse(px + r * .3, py + r * .25, r * .2, r * .11, 0, 0, T); x.fill(); }
      else if (kunci === 'neptunus') { cahaya(px, py, r * 1.5, '80,150,255'); bola(px, py, r, '#a8e0ff', '#2a5fd0', sabuk(['rgba(255,255,255,.14)', 'rgba(20,40,140,.25)'])); bola(orbit, atas, r * .18, '#e8e4ee', '#8c86a0'); }
      else if (kunci === 'suryaku') {
        const sx = lebar ? 0 : w / 2, sy = lebar ? h / 2 : h; cahaya(sx, sy, r * 2.4, '255,190,70'); bulat(sx, sy, r * .75, '#ffd978');
        ['#c9b29a', '#e9b35f', '#4a9be8', '#d9603a', '#d9b382', '#e8d29a'].forEach((c2, i) => { const jr = r * (1.3 + i * (lebar ? 1.35 : .5)), sd = lebar ? R(.3, -.3) : -Math.PI / 2 + R(.7, -.7); x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = s2; x.beginPath(); x.arc(sx, sy, jr, 0, T); x.stroke(); bola(sx + Math.cos(sd) * jr, sy + Math.sin(sd) * jr, r * [.08, .12, .13, .1, .24, .2][i], '#fff', c2); });
      } else if (kunci === 'galaksi') {
        cahaya(px, py, r * .9, '255,230,190');
        for (let i = 0; i < 900; i++) { const t = R(1), sd = t * 9 + (i % 3) * T / 3 + R(.35, -.35), jr = t * r * 2; bulat(px + Math.cos(sd) * jr, py + Math.sin(sd) * jr * .55, R(2.4, .5) * s2, ['rgba(255,235,205,.9)', 'rgba(150,180,255,.85)', 'rgba(215,150,255,.8)'][i % 3]); }
      } else if (kunci === 'gerhana') { cahaya(px, py, r * 1.9, '255,210,150'); bulat(px, py, r * 1.02, '#ffe6bd'); bulat(px - r * .05, py - r * .03, r, '#04040a'); }
      else {
        bola(orbit, atas, r * .35, '#ffd9a0', '#b4622c');
        x.save(); x.translate(px, py); x.rotate(.45); const u = r / 100; cahaya(0, 110 * u, 80 * u, '255,150,50');
        x.fillStyle = '#ffb347'; x.beginPath(); x.moveTo(-22 * u, 60 * u); x.lineTo(0, 150 * u); x.lineTo(22 * u, 60 * u); x.fill();
        x.fillStyle = '#d23f3f'; x.beginPath(); x.moveTo(-32 * u, 10 * u); x.lineTo(-62 * u, 75 * u); x.lineTo(-20 * u, 60 * u); x.moveTo(32 * u, 10 * u); x.lineTo(62 * u, 75 * u); x.lineTo(20 * u, 60 * u); x.fill();
        x.fillStyle = '#eef1f7'; x.beginPath(); x.moveTo(0, -110 * u); x.bezierCurveTo(48 * u, -55 * u, 38 * u, 30 * u, 24 * u, 65 * u); x.lineTo(-24 * u, 65 * u); x.bezierCurveTo(-38 * u, 30 * u, -48 * u, -55 * u, 0, -110 * u); x.fill();
        bulat(0, -35 * u, 17 * u, '#2a6fd0'); x.restore();
      }
    }
    // v43z557: versi samar untuk latar podium — dikecilkan lalu dibesarkan (halus), diberi selubung agar kartu juara menonjol.
    if (samar) {
      const kecil = (asal, lw, lh) => { const k = document.createElement('canvas'); k.width = lw; k.height = lh; k.getContext('2d').drawImage(asal, 0, 0, lw, lh); return k; };
      const k = kecil(kecil(c, w >> 2, h >> 2), w >> 3, h >> 3), d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data;
      let terang = 0; for (let i = 0; i < d.length; i += 4) terang += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
      x.setTransform(m, 0, 0, m, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.imageSmoothingQuality = 'high';
      x.drawImage(kecil(k, w >> 2, h >> 2), 0, 0, w, h);
      x.fillStyle = terang / (d.length / 4) > 115 ? 'rgba(255,255,255,.55)' : 'rgba(226,232,244,.3)'; x.fillRect(0, 0, w, h);
    }
    return c.toDataURL('image/jpeg', .86);
  }
  const simpanan = {};
  const pemandangan = (k, w, h, b, samar) => simpanan[k + w + b + !!samar] || (simpanan[k + w + b + !!samar] = `url(${lukis(k, w, h, b, samar)})`);
  // v43z573: foto bunga selesai dimuat → buang lukisan sementara lalu pasang fotonya
  window.addEventListener('foto-bunga', e => {
    Object.keys(simpanan).filter(k => k.startsWith(e.detail) && /^\d/.test(k.slice(e.detail.length))).forEach(k => delete simpanan[k]);
    terapkan();
  });

  function terapkan() {
    // v43z578: tema hanya untuk Portal Guru; selama portal itu tersembunyi tidak ada lukisan atau foto yang dimuat
    if (document.getElementById('guru-portal')?.classList.contains('hidden')) return;
    const t = riwayat[posisi], w = WARNA[t[0]];
    document.querySelectorAll(P).forEach(s => {
      ['--lb-acc', '--c-primary'].forEach(v => w[1] ? s.style.setProperty(v, w[1]) : s.style.removeProperty(v));
      w[2] ? s.style.setProperty('--lb-acc2', w[2]) : s.style.removeProperty('--lb-acc2');
      s.dataset.tk = KARTU[t[1]][0]; s.dataset.tl = LETAK[t[2]][0]; s.dataset.tt = TABEL[t[3]][0]; s.dataset.tb = LATAR[t[4]][0]; s.dataset.th = HURUF[t[5]][0];
      s.toggleAttribute('data-foto', KARTU[t[1]][1].includes('📷 foto'));
      // pemandangan hanya dilukis untuk tema alam yang sedang dipakai
      if (ALAM.some(a => a[0] === s.dataset.tk)) [1, 2, 3].forEach(i => s.style.setProperty('--alam' + i, pemandangan(s.dataset.tk, 520, 760, i)));
      if (ALAM.some(a => a[0] === s.dataset.tb)) { s.style.setProperty('--alamP', pemandangan(s.dataset.tb, 1200, 620, 4)); s.style.setProperty('--alamL', pemandangan(s.dataset.tb, 1200, 620, 4, true)); }
      s.querySelectorAll('.lbt select').forEach((el, i) => { el.value = t[i]; });
      // v43z580: ubin tema yang sedang dipakai diberi tanda, namanya ditulis di kaki panel
      let dipakai = 'Racikan sendiri';
      s.querySelectorAll('.lbt [data-d]').forEach(u => {
        const sama = String(SIAP[u.dataset.d][1]) === String(t);
        u.setAttribute('aria-pressed', sama);
        if (sama) dipakai = SIAP[u.dataset.d][0].replace(' · 📷 foto', '');
      });
      if (String(t) === String(AWAL)) dipakai = 'Bawaan';
      const nama = s.querySelector('.lbt-dipakai'); if (nama) nama.textContent = dipakai;
      s.querySelector('[data-a="mundur"]')?.setAttribute('aria-disabled', posisi === 0);
      s.querySelector('[data-a="maju"]')?.setAttribute('aria-disabled', posisi === riwayat.length - 1);
    });
    try { localStorage.setItem(KUNCI, JSON.stringify({ r: riwayat, p: posisi })); } catch (e) { }
  }
  function pilih(t) {
    if (String(t) === String(riwayat[posisi])) return;
    riwayat = riwayat.slice(0, posisi + 1).concat([t]).slice(-100);
    posisi = riwayat.length - 1; terapkan();
  }
  // v43z585: tema yang tidak disukai disembunyikan di perangkat ini (tidak ada berkas yang dihapus)
  const KUNCI_SEMBUNYI = 'lb-tema-sembunyi';
  const namaTema = n => n.replace(' · 📷 foto', '');
  let sembunyi = new Set();
  try { sembunyi = new Set(JSON.parse(localStorage.getItem(KUNCI_SEMBUNYI)) || []); } catch (e) { }

  const terbuang = t => sembunyi.has(namaTema(KARTU[t[1]][1])) || sembunyi.has(namaTema(LATAR[t[4]][1]));
  // v43z586: ◀ ▶ melewati tema yang disembunyikan
  function langkah(arah) {
    let i = posisi + arah;
    while (riwayat[i] && terbuang(riwayat[i])) i += arah;
    if (riwayat[i]) { posisi = i; terapkan(); }
  }

  const AKSI = {
    mundur: () => langkah(-1),
    maju: () => langkah(1),
    acak: () => {
      const undi = () => BAGIAN.map((b, i) => (riwayat[posisi][i] + 1 + Math.floor(Math.random() * (b[1].length - 1))) % b[1].length);
      let t = undi();
      for (let i = 0; i < 100 && terbuang(t); i++) t = undi();
      pilih(t);
    },
    awal: () => pilih(AWAL.slice())
  };

  // v43z545: tampilan asli satu layar — podium tetap di atas, papan 10 besar di bawahnya (tutup: tombol atau Esc)
  function satuLayar(sec) {
    const M = sec.id === 'tab-lb-survei' ? window.LeaderboardSurvei : window.Leaderboard, h = M?._S?.hasil;
    const pod = sec.querySelector('[id$="-podium"]'), tab = sec.querySelector('[id$="-tabel"]');
    if (!h || !h.rows.length || !tab) { toast('Belum ada data peringkat untuk ditampilkan.', 'error'); return; }
    const batas = h.rows[Math.min(10, h.rows.length) - 1].rank;
    tab.querySelectorAll('table.lb-table tbody tr').forEach((tr, i) => tr.classList.toggle('lbt-lewat', i >= 10 && h.rows[i]?.rank > batas));
    tab.querySelectorAll('table.lb-table th').forEach(th => th.classList.toggle('lbt-lewat', th.textContent.trim() === 'Aksi'));
    const isi = [pod, tab.closest('.panel')], tutup = document.createElement('button');
    tutup.type = 'button'; tutup.className = 'lbt-tutup'; tutup.textContent = 'Tutup (Esc)';
    sec.classList.add('lbt-penuh'); sec.appendChild(tutup);
    const pas = () => {
      if (sedangPotret && sec.classList.contains('lbt-potret')) return;
      isi.forEach(e => { e.style.zoom = 1; });
      const tinggi = isi.reduce((n, e) => n + e.getBoundingClientRect().height, 0) + 40;
      isi.forEach(e => { e.style.zoom = Math.min(1, window.innerHeight / tinggi); });
      sec.scrollTop = 0;
    };
    const selesai = paksa => {
      if (sedangPotret && paksa !== true) return;
      sec.classList.remove('lbt-penuh'); tutup.remove(); isi.forEach(e => { e.style.zoom = ''; });
      document.removeEventListener('keydown', esc); window.removeEventListener('resize', pas);
    };
    const esc = e => { if (e.key === 'Escape') selesai(); };
    tutup.onclick = () => selesai(); sec._tutupLayar = selesai; document.addEventListener('keydown', esc); window.addEventListener('resize', pas);
    pas(); tutup.focus();
  }

  // v43z561: unduh persis seperti di layar (podium + 10 besar), dirender ulang oleh peramban pada resolusi tinggi.
  const muatPemotret = () => window.modernScreenshot ? Promise.resolve() : new Promise((ok, gagal) => {
    const sk = Object.assign(document.createElement('script'), { src: 'vendor/lib/modern-screenshot.js?v=466', onload: ok, onerror: () => { sk.remove(); gagal(new Error('pustaka gambar gagal dimuat')); } });
    document.head.appendChild(sk);
  });
  // v43z564: pustaka gambar tidak menanam huruf & ikon dari Google Fonts / cdnjs (beda asal), jadi ditanam sendiri sebagai data.
  async function cssHuruf(sec) {
    const nama = f => f.split(',')[0].replace(/["']/g, '').trim().toLowerCase(), dipakai = new Set();
    [sec, ...sec.querySelectorAll('*')].forEach(e => ['', '::before', '::after'].forEach(p => dipakai.add(nama(getComputedStyle(e, p).fontFamily))));
    // v43z593: sw.js bisa menyimpan salinan tanpa CORS yang tidak bisa dibaca; salinan itu dibuang lalu diambil ulang
    let gagalHuruf = false;
    const ambil = async u => {
      try { const r = await fetch(u); if (r.ok) return r; } catch (e) { }
      // saat offline salinan cache jangan dibuang
      if (navigator.onLine) try { for (const k of await caches.keys()) await (await caches.open(k)).delete(u); } catch (e) { }
      const r = await fetch(u);
      if (!r.ok) throw new Error('huruf tidak terambil');
      return r;
    };
    const keData = async u => { const b = await (await ambil(u)).blob(); return new Promise((ok, gagal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = gagal; r.readAsDataURL(b); }); };
    // lembar gaya yang dipasang lewat <link> maupun @import (style.css)
    const impor = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].filter(r => r.href).map(r => r.href); } catch (e) { return []; } });
    const alamat = [...new Set([...[...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href), ...impor].filter(h => /fonts\.googleapis\.com|font-awesome/.test(h)))];
    const blok = await Promise.all(alamat.map(async h => {
      try {
        const semua = (await (await ambil(h)).text()).match(/@font-face\s*{[^}]*}/g) || [];
        return Promise.all(semua.filter(b => dipakai.has(nama((/font-family:\s*([^;}]+)/.exec(b) || ['', ''])[1])) && !/unicode-range:(?!\s*U\+0(000|100)\b)/i.test(b)).map(async b => {
          const u = /url\((['"]?)([^'")]+)\1\)/.exec(b);
          try { return u ? b.replace(/src:[^;}]+(;\s*src:[^;}]+)*/, `src:url("${await keData(new URL(u[2], h).href)}")`) : ''; } catch (e) { gagalHuruf = true; return ''; }
        }));
      } catch (e) { gagalHuruf = true; return []; }
    }));
    return { css: [...new Set(blok.flat())].join('\n'), gagal: gagalHuruf };
  }
  let sedangPotret = false;
  // v43z593: pop up proses unduh, menutup layar supaya tampilan tidak tersentuh selagi gambar dibuat
  function popupUnduh() {
    const el = document.createElement('div');
    el.className = 'lbt-proses';
    el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Proses unduh gambar');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,10,24,.96)';
    el.innerHTML = `<div tabindex="-1" style="width:min(380px,100%);box-sizing:border-box;padding:28px 24px;text-align:center;border-radius:22px;border:1px solid #e6c875;background:#141a33;color:#f8f1de;box-shadow:0 24px 60px rgba(0,0,0,.6),inset 0 0 0 4px #141a33,inset 0 0 0 5px rgba(230,200,117,.35);font-family:Poppins,sans-serif">
      <div aria-hidden="true" style="font-size:42px;line-height:1">🏆</div>
      <b style="display:block;margin:12px 0 6px;font:700 22px/1.3 'Playfair Display',Georgia,serif;color:#f6dc94">Mengunduh gambar</b>
      <div role="status" style="min-height:3em;font-size:14px;line-height:1.5"></div>
      <div style="height:8px;margin:14px 0;border-radius:99px;background:#2a335c;overflow:hidden"><i style="display:block;width:40%;height:100%;border-radius:99px;background:linear-gradient(90deg,#cfa84a,#f8e3a3)"></i></div>
      <small style="display:block;font-size:12px;color:#cfc9de">Mohon tunggu, jangan tutup halaman ini.</small>
      <button type="button" style="margin:14px auto 0;width:auto;padding:8px 26px;border-radius:999px;border:1px solid #e6c875;background:transparent;color:#f6dc94;font:600 13px Poppins,sans-serif;cursor:pointer">Batal</button></div>`;
    const batang = el.querySelector('i'), teks = el.querySelector('[role="status"]'), kecil = el.querySelector('small');
    const tombolBatal = el.querySelector('button');
    let gagalkan, dibatalkan = null;
    const batal = new Promise((_, tolak) => { gagalkan = alasan => { dibatalkan = dibatalkan || alasan; tolak(new Error(alasan)); }; });
    batal.catch(() => { });
    tombolBatal.onclick = () => gagalkan('batal');
    const batasWaktu = setTimeout(() => gagalkan('lama'), 180000);
    const blok = e => {
      if (!['Escape', 'Enter', ' ', 'Tab'].includes(e.key) || (e.target === tombolBatal && (e.key === 'Enter' || e.key === ' '))) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Tab') tombolBatal.focus();
    };
    window.addEventListener('keydown', blok, true);
    document.body.appendChild(el);
    el.firstElementChild.focus();
    // gerak memakai transform supaya tetap berjalan walau peramban sedang sibuk menggambar
    const gerak = batang.animate?.([{ transform: 'translateX(-100%)' }, { transform: 'translateX(250%)' }], { duration: 1200, iterations: Infinity });
    const tutup = () => { clearTimeout(batasWaktu); window.removeEventListener('keydown', blok, true); el.remove(); };
    return {
      // setiap pekerjaan ditunggu lewat sini, sehingga Batal / batas waktu langsung menghentikan alurnya
      tunggu: p => Promise.race([p, batal]),
      get dibatalkan() { return dibatalkan; },
      // jeda singkat agar tulisan sempat tampil sebelum pekerjaan berat dimulai
      tahap: t => { teks.textContent = t; return new Promise(r => setTimeout(r, 120)); },
      selesai: (t, lama) => { clearTimeout(batasWaktu); tombolBatal.remove(); gerak?.cancel(); batang.style.width = '100%'; teks.textContent = t; kecil.textContent = ''; setTimeout(tutup, lama); },
      tutup
    };
  }
  // v43z566: bentuk '' = persis layar, 'lebar' / 'tegak' / 'status' (v43z568) = poster 10 besar dengan tema yang sama seperti di layar.
  function pasangPoster(sec, bentuk, warna) {
    const survei = sec.id === 'tab-lb-survei', M = survei ? window.LeaderboardSurvei : window.Leaderboard, h = M._S.hasil;
    const batas = h.rows[Math.min(10, h.rows.length) - 1].rank, seri = h.rows.filter((r, i) => i < 10 || r.rank <= batas).length;
    // v43z567: paling banyak 30 nama; sisa yang seri cukup disebut jumlahnya
    // v43z568: Status WA paling banyak 12 nama supaya hurufnya tetap besar
    const maks = bentuk === 'status' ? 12 : 30;
    sec.querySelectorAll('[id$="-tabel"] table.lb-table tbody tr').forEach((tr, i) => { if (i >= maks) tr.classList.add('lbt-lewat'); });
    // v43z567: di poster melebar, tata letak yang menumpuk ke bawah diganti berjajar
    const letak = sec.dataset.tl;
    if (bentuk === 'status' || (bentuk === 'lebar' && ['daftar', 'mahkota'].includes(letak))) sec.dataset.tl = '';
    let sekolah = ''; try { sekolah = Guru._identitasSekolah_().namaSekolah || ''; } catch (e) { }
    const buat = (kelas, baris) => { const d = document.createElement('div'); d.className = kelas; baris.forEach(([tag, t]) => d.appendChild(Object.assign(document.createElement(tag), { textContent: t }))); return d; };
    const kepala = buat('lbt-kepala', [['small', sekolah.toUpperCase()], ['b', survei ? 'Leaderboard Survei Karakter & Sulingjar' : 'Leaderboard Literasi & Numerasi'],
      ['span', `${h.labelTes}  ·  ${M._S.kelas ? 'Kelas ' + M._S.kelas : 'Seluruh Kelas'}  ·  ${Math.min(seri, maks)} Siswa Terbaik`]]);
    kepala.style.setProperty('--lbt-kepala', warna);
    const kaki = buat('lbt-kepala lbt-kaki', [['span', (seri > maks ? `+${seri - maks} siswa lain seri di peringkat ${batas}  ·  ` : '') + 'Dicetak ' + new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })]]);
    // hanya 6 kolom pertama (peringkat, nama, kelas, dua nilai, nilai akhir) supaya terbaca
    sec.querySelectorAll('[id$="-tabel"] table.lb-table tr').forEach(tr => [...tr.children].filter(c => !c.matches('.lbk-th, .lbk-td')).forEach((c, i) => c.classList.toggle('lbt-lewat-kolom', i >= 6)));
    // v43z568: Status WA menyusun tiap baris jadi dua baris; sel diberi nama dan judul kolom nilainya
    const NAMA_SEL = ['lbt-rk', 'lbt-nm', 'lbt-kl', 'lbt-n1', 'lbt-n2', 'lbt-ak'], diberi = [];
    if (bentuk === 'status') {
      const judul = [...sec.querySelectorAll('[id$="-tabel"] table.lb-table thead th:not(.lbk-th)')].map(th => (th.firstChild?.textContent || '').trim());
      sec.querySelectorAll('[id$="-tabel"] table.lb-table tbody tr').forEach(tr => [...tr.children].filter(c => !c.matches('.lbk-td')).slice(0, 6).forEach((c, i) => {
        c.classList.add(NAMA_SEL[i]); diberi.push(c);
        if (i === 3 || i === 4) c.dataset.l = judul[i] || '';
      }));
    }
    sec.classList.add('lbt-poster', 'lbt-' + bentuk); sec.prepend(kepala); sec.appendChild(kaki);
    return () => { diberi.forEach(c => { c.classList.remove(...NAMA_SEL); delete c.dataset.l; }); if (letak !== undefined) sec.dataset.tl = letak; sec.classList.remove('lbt-poster', 'lbt-' + bentuk); kepala.remove(); kaki.remove(); sec.querySelectorAll('.lbt-lewat-kolom').forEach(c => c.classList.remove('lbt-lewat-kolom')); };
  }
  // v43z569: unduhan "Persis layar (HD)" dirapatkan: bidang sempit, semua kolom tetap ada, huruf tampak besar di HP
  function rapatkan(sec) {
    const letak = sec.dataset.tl;
    sec.dataset.tl = ''; sec.classList.add('lbt-rapat');
    // tabel dengan kolom lebih banyak (mis. survei) melebarkan bidang seperlunya saja
    const tabel = sec.querySelector('[id$="-tabel"] table.lb-table');
    const perlu = tabel ? tabel.offsetWidth + 40 : 0;
    if (perlu > sec.clientWidth) sec.style.setProperty('width', Math.ceil(perlu) + 'px', 'important');
    return () => { if (letak !== undefined) sec.dataset.tl = letak; sec.classList.remove('lbt-rapat'); };
  }
  async function potretLayar(sec, bentuk, tombol) {
    if (sedangPotret) return;
    sedangPotret = true;
    let lepas = null, hasil = null;
    const popup = popupUnduh();
    // poster selalu berisi 10 besar, walau kotak cari sedang terisi
    const M = sec.id === 'tab-lb-survei' ? window.LeaderboardSurvei : window.Leaderboard;
    const cari = bentuk ? sec.querySelector('input[type="search"]') : null, kata = cari ? cari.value : '';
    if (kata) { cari.value = ''; M.render(); }
    sec.dataset.lbtKunci = '1'; // gambar ulang tabel (mis. foto baru termuat) ditunda sampai selesai
    const diam = document.createElement('style');
    diam.textContent = '.lbt-potret, .lbt-potret *, .lbt-potret *::before, .lbt-potret *::after{animation:none!important;transition:none!important}.lbt-potret .lb-pod-kelas{white-space:nowrap!important}';
    try {
      await popup.tunggu(popup.tahap('Menata tampilan…'));
      await popup.tunggu(muatPemotret());
      satuLayar(sec);
      if (!sec.classList.contains('lbt-penuh')) return;
      if (bentuk) lepas = pasangPoster(sec, bentuk, getComputedStyle(tombol).backgroundColor);
      else lepas = rapatkan(sec);
      document.head.appendChild(diam); sec.classList.add('lbt-potret');
      // pemandangan dilukis ulang 3x lebih tajam khusus untuk gambar
      const d = sec.dataset, url = (...a) => `url(${lukis(...a)})`;
      if (ALAM.some(a => a[0] === d.tk)) [1, 2, 3].forEach(i => sec.style.setProperty('--alam' + i, url(d.tk, 520, 760, i, false, 3)));
      if (ALAM.some(a => a[0] === d.tb)) { sec.style.setProperty('--alamP', url(d.tb, 1200, 620, 4, false, 3)); sec.style.setProperty('--alamL', url(d.tb, 1200, 620, 4, true, 3)); }
      const isi = [...sec.children].filter(e => e.offsetParent !== null && !e.matches('.lbt, .lbt-tutup') && getComputedStyle(e).position !== 'fixed');
      isi.forEach(e => { e.style.zoom = 1; });
      await popup.tunggu(document.fonts.ready);
      await popup.tunggu(new Promise(r => setTimeout(r, 150)));
      // v43z568: Status WA harus tepat 9:16. Bila isinya lebih tinggi, bidangnya dilebarkan sebanding.
      const status = bentuk === 'status';
      if (status) for (let i = 0; i < 4; i++) {
        const perlu = Math.ceil(sec.getBoundingClientRect().height * 9 / 16);
        if (perlu <= sec.clientWidth) break;
        sec.style.setProperty('width', Math.ceil(perlu / 9) * 9 + 'px', 'important');
      }
      if (status) sec.style.setProperty('height', sec.clientWidth * 16 / 9 + 'px', 'important');
      const lebar = sec.clientWidth, tinggi = status ? Math.round(lebar * 16 / 9) : Math.ceil(Math.max(...isi.map(e => e.getBoundingClientRect().bottom)) - sec.getBoundingClientRect().top + sec.scrollTop) + 14;
      const skala = status ? 1080 / lebar : !bentuk ? Math.min(2160 / lebar, Math.sqrt(16e6 / (lebar * tinggi))) : Math.min(6, (bentuk === 'tegak' ? 2400 : 3840) / lebar, Math.sqrt(16e6 / (lebar * tinggi)));
      const latar = getComputedStyle(sec).backgroundColor;
      await popup.tunggu(popup.tahap('Memuat huruf dan ikon…'));
      const huruf = await popup.tunggu(cssHuruf(sec));
      await popup.tunggu(popup.tahap('Membuat gambar HD… bisa memakan waktu beberapa puluh detik.'));
      const blob = await popup.tunggu(window.modernScreenshot.domToBlob(sec, {
        font: huruf.css ? { cssText: huruf.css } : {},
        // variabel CSS (--alam1 dst. berisi gambar pemandangan beberapa MB) tidak disalin ke tiap elemen: memori habis, tab mati
        includeStyleProperties: [...getComputedStyle(sec)].filter(n => !n.startsWith('--')),
        width: lebar, height: tinggi, scale: skala, backgroundColor: /, 0\)$/.test(latar) ? '#ffffff' : latar,
        style: { position: 'static', inset: 'auto', width: lebar + 'px', height: tinggi + 'px', overflow: 'hidden', margin: '0' },
        filter: n => !(n.classList && ['lbt', 'lbt-tutup', 'lbt-lewat', 'lbt-lewat-kolom'].some(k => n.classList.contains(k)))
      }));
      if (popup.dibatalkan) throw new Error(popup.dibatalkan);
      // jangan menyimpan gambar bila papan peringkat sempat berpindah halaman
      if (!sec.getClientRects().length) throw new Error('tampilan berubah');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: (sec.id === 'tab-lb-survei' ? 'leaderboard-survei' : 'leaderboard') + (bentuk === 'status' ? `-status-WA-${new Date().toLocaleDateString('en-CA')}.png` : bentuk ? `-10-besar-${bentuk === 'lebar' ? 'laptop-' : ''}${new Date().toLocaleDateString('en-CA')}.png` : '-layar-HD.png') });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      hasil = huruf.gagal ? ['Gambar tersimpan, tetapi sebagian huruf atau ikon tidak termuat. Periksa internet lalu unduh ulang.', 6000] : ['Gambar tersimpan di folder Unduhan.', 1600];
    } catch (e) {
      console.error(e);
      hasil = popup.dibatalkan === 'batal' ? ['Unduhan dibatalkan.', 900]
        : popup.dibatalkan === 'lama' ? ['Terlalu lama (lebih dari 3 menit), dihentikan. Muat ulang halaman lalu coba lagi.', 6000]
          : ['Gambar gagal dibuat. Muat ulang halaman lalu coba lagi.', 5000];
    } finally {
      sec.classList.remove('lbt-potret'); diam.remove();
      sec.style.removeProperty('width'); sec.style.removeProperty('height');
      if (lepas) lepas();
      sec._tutupLayar?.(true);
      const tertunda = sec.dataset.lbtTunda;
      delete sec.dataset.lbtKunci; delete sec.dataset.lbtTunda;
      if (kata) cari.value = kata;
      if (kata || tertunda) M.render();
      terapkan(); sedangPotret = false;
      if (hasil) popup.selesai(...hasil); else popup.tutup();
    }
  }

  // v43z581: pilihan berfoto asli dikelompokkan paling atas; value tetap nomor aslinya
  const daftarPilihan = o => {
    const semua = o.map((x, i) => [x, `<option value="${i}">${x.replace(' · 📷 foto', '')}</option>`]);
    const foto = semua.filter(a => a[0].includes('📷 foto')).map(a => a[1]).join('');
    const lain = semua.filter(a => !a[0].includes('📷 foto')).map(a => a[1]).join('');
    return foto ? `<optgroup label="Foto asli">${foto}</optgroup><optgroup label="Lainnya">${lain}</optgroup>` : lain;
  };
  const IKON_BUANG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
  function segarkanSembunyi() {
    document.querySelectorAll('.lbt').forEach(el => {
      el.querySelectorAll('.lbt-isi [data-d]').forEach(u => u.classList.toggle('lbt-tersembunyi', sembunyi.has(namaTema(SIAP[u.dataset.d][0]))));
      el.querySelectorAll('.lbt-isi select').forEach((sel, i) => {
        if (i === 1 || i === 4) [...sel.options].forEach(o => { o.hidden = o.disabled = sembunyi.has(o.textContent); });
      });
      // kelompok yang semua temanya disembunyikan tidak menyisakan judul kosong
      el.querySelectorAll('.lbt-isi .lbt-aksi').forEach(g => {
        const habis = !g.querySelector('[data-d]:not(.lbt-tersembunyi)');
        const kotak = g.closest('.lbt-asli, .lbt-bunga');
        if (kotak) kotak.classList.toggle('lbt-tersembunyi', habis);
        else { g.classList.toggle('lbt-tersembunyi', habis); g.previousElementSibling?.classList.toggle('lbt-tersembunyi', habis); }
      });
      const judul = el.querySelector('.lbt-bunga summary');
      if (judul) judul.textContent = `🌸 Koleksi ${el.querySelectorAll('.lbt-bunga [data-d]:not(.lbt-tersembunyi)').length} bunga lukisan`;
      const pulih = el.querySelector('.lbt-pulih');
      pulih.hidden = !sembunyi.size;
      pulih.replaceChildren(Object.assign(document.createElement('summary'), { textContent: `Tema tersembunyi (${sembunyi.size})` }));
      const tombol = (nama, teks) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: 'lbt-emas', textContent: teks });
        b.dataset.pulih = nama; return b;
      };
      sembunyi.forEach(nama => {
        const baris = Object.assign(document.createElement('div'), { className: 'lbt-baris' });
        baris.append(Object.assign(document.createElement('span'), { textContent: nama }), tombol(nama, 'Pulihkan'));
        pulih.appendChild(baris);
      });
      if (sembunyi.size > 1) pulih.appendChild(tombol('*', 'Pulihkan semua'));
    });
  }
  function simpanSembunyi() {
    try { localStorage.setItem(KUNCI_SEMBUNYI, JSON.stringify([...sembunyi])); } catch (e) { }
    segarkanSembunyi();
    // v43z586: hasil pencarian yang sedang tampil ikut dihitung ulang
    document.querySelectorAll('.lbt-atas input').forEach(i => { if (i.value.trim()) i.dispatchEvent(new Event('input')); });
  }
  function buang(i, urung) {
    const nama = namaTema(SIAP[i][0]), dipakai = String(SIAP[i][1]) === String(riwayat[posisi]);
    sembunyi.add(nama); simpanSembunyi();
    // tema yang sedang tampil ikut diganti ke Bawaan
    if (dipakai) pilih(AWAL.slice());
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'lbt-emas', textContent: 'Urungkan' });
    b.dataset.pulih = nama;
    urung.replaceChildren(Object.assign(document.createElement('span'), { textContent: nama + ' disembunyikan.' }), b);
    urung.hidden = false;
  }
  function kembalikan(nama) {
    if (nama === '*') sembunyi.clear(); else sembunyi.delete(nama);
    document.querySelectorAll('.lbt-urung').forEach(u => { u.hidden = true; });
    simpanSembunyi();
  }
  const NOMOR_BUNGA = SIAP.map((d, i) => i).slice(AWAL_BUNGA);
  const FOTO_ASLI = NOMOR_BUNGA.filter(i => SIAP[i][0].includes('📷 foto'));
  const LUKISAN = NOMOR_BUNGA.filter(i => !SIAP[i][0].includes('📷 foto'));
  document.querySelectorAll(P).forEach(s => {
    const el = document.createElement('div');
    el.className = 'lbt';
    el.innerHTML = `<div class="lbt-panel lbt-gambar" hidden><div class="lbt-aksi"><span role="button" tabindex="0" data-g="2" style="grid-column:1/-1">📸 Persis layar (HD)</span><span role="button" tabindex="0" data-g="1">🖥 Melebar (laptop)</span><span role="button" tabindex="0" data-g="0">📱 Tegak (HP)</span><span role="button" tabindex="0" data-g="3" style="grid-column:1/-1">🟢 Status WA (9:16)</span></div></div><div class="lbt-panel lbt-tema" hidden><div class="lbt-atas"><b>Pilih tema</b><span role="button" tabindex="0" class="lbt-keluar lbt-silang" title="Keluar (Esc)" aria-label="Keluar dari pilihan tema">✕</span><input type="search" class="fs-abaikan" placeholder="Cari bunga, mis. mawar" aria-label="Cari bunga"></div><div class="lbt-isi">`
      // v43z580: tema berfoto asli paling atas; nomor data-d tetap, jadi pilihan tersimpan tidak bergeser
      + (FOTO_ASLI.length ? `<div class="lbt-asli"><label>Foto asli</label><div class="lbt-aksi">` + FOTO_ASLI.map(i => `<span role="button" tabindex="0" data-d="${i}"><img src="foto-bunga/kecil/${KARTU[SIAP[i][1][1]][0].slice(2)}.jpg" alt="" loading="lazy" decoding="async"><em>${SIAP[i][0].replace(' · 📷 foto', '')}</em></span>`).join('') + `</div></div>` : '')
      + `<details class="lbt-bunga"><summary>🌸 Koleksi ${LUKISAN.length} bunga lukisan</summary><div class="lbt-aksi">`
      + LUKISAN.map(i => `<span role="button" tabindex="0" data-d="${i}">${SIAP[i][0]}</span>`).join('') + `</div></details><label>Desain mewah siap pakai</label><div class="lbt-aksi">`
      + SIAP.slice(0, 8).map((d, i) => `<span role="button" tabindex="0" data-d="${i}">${d[0]}</span>`).join('') + `</div><label>Tema alam</label><div class="lbt-aksi">`
      + SIAP.slice(8, 16).map((d, i) => `<span role="button" tabindex="0" data-d="${i + 8}">${d[0]}</span>`).join('') + `</div><label>Tema istimewa</label><div class="lbt-aksi">`
      + SIAP.slice(16, 24).map((d, i) => `<span role="button" tabindex="0" data-d="${i + 16}">${d[0]}</span>`).join('') + `</div><label>Koleksi premium</label><div class="lbt-aksi">`
      + SIAP.slice(24, 32).map((d, i) => `<span role="button" tabindex="0" data-d="${i + 24}">${d[0]}</span>`).join('') + `</div><label>Nature</label><div class="lbt-aksi">`
      + SIAP.slice(32, 48).map((d, i) => `<span role="button" tabindex="0" data-d="${i + 32}">${d[0]}</span>`).join('') + `</div><label>Malam</label><div class="lbt-aksi">`
      + SIAP.slice(48, 56).map((d, i) => `<span role="button" tabindex="0" data-d="${i + 48}">${d[0]}</span>`).join('') + `</div><label>Minimalis elegan</label><div class="lbt-aksi">`
      + SIAP.slice(AWAL_MINIM, AWAL_MINIM + 8).map((d, i) => `<span role="button" tabindex="0" data-d="${i + AWAL_MINIM}">${d[0]}</span>`).join('') + `</div><label>Angkasa &amp; rimba</label><div class="lbt-aksi">`
      + SIAP.slice(AWAL_BARU, AWAL_PLANET).map((d, i) => `<span role="button" tabindex="0" data-d="${i + AWAL_BARU}">${d[0]}</span>`).join('') + `</div><label>Planet</label><div class="lbt-aksi">`
      + SIAP.slice(AWAL_PLANET, AWAL_BUNGA).map((d, i) => `<span role="button" tabindex="0" data-d="${i + AWAL_PLANET}">${d[0]}</span>`).join('') + `</div>`
      + BAGIAN.map(([n, o]) => `<label>${n}<select class="fs-abaikan" data-fs="0">${daftarPilihan(o)}</select></label>`).join('')
      + `</div><div class="lbt-bawah"><div class="lbt-aksi lbt-nav"><span role="button" tabindex="0" data-a="mundur" title="Sebelumnya" aria-label="Sebelumnya">◀</span><span role="button" tabindex="0" data-a="maju" title="Berikutnya" aria-label="Berikutnya">▶</span><span role="button" tabindex="0" data-a="acak">🎲 Acak</span><span role="button" tabindex="0" data-a="awal">↺ Bawaan</span></div><p>Dipakai: <strong class="lbt-dipakai"></strong></p><span role="button" tabindex="0" class="lbt-keluar lbt-selesai">Keluar</span></div></div><button type="button" class="lbt-buka lbt-lihat" title="Lihat papan peringkat (satu layar)" aria-label="Lihat papan peringkat"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin:auto"><path d="M3 4h18v12H3zM8 20h8M12 16v4"/></svg></button><button type="button" class="lbt-buka lbt-unduh" title="Unduh gambar 10 besar (HD), termasuk yang seri" aria-label="Unduh gambar 10 besar"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin:auto"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></button><button type="button" class="lbt-buka" title="Ganti tema" aria-label="Ganti tema">🎨</button>`;
    const tema = el.querySelector('.lbt-tema'), gambar = el.querySelector('.lbt-gambar'), unduh = el.querySelector('.lbt-unduh');
    el.querySelector('.lbt-lihat').onclick = () => { tema.hidden = true; gambar.hidden = true; satuLayar(s); };
    unduh.onclick = () => { tema.hidden = true; gambar.hidden = !gambar.hidden; };
    el.querySelector('[title="Ganti tema"]').onclick = () => { gambar.hidden = true; tema.hidden = !tema.hidden; };
    el.querySelectorAll('.lbt-isi [data-d]').forEach(u => {
      const nama = namaTema(SIAP[u.dataset.d][0]);
      const x = Object.assign(document.createElement('i'), { className: 'lbt-buang', tabIndex: 0, title: 'Sembunyikan tema ini', innerHTML: IKON_BUANG });
      x.setAttribute('role', 'button'); x.setAttribute('aria-label', 'Sembunyikan tema ' + nama);
      u.appendChild(x);
    });
    const urung = Object.assign(document.createElement('div'), { className: 'lbt-urung', hidden: true });
    const pulih = Object.assign(document.createElement('details'), { className: 'lbt-pulih', hidden: true });
    urung.setAttribute('role', 'status');
    el.querySelector('.lbt-isi').appendChild(pulih);
    el.querySelector('.lbt-bawah').before(urung);
    const jalankan = e => {
      const x = e.target.closest('.lbt-buang');
      if (x) { e.preventDefault(); buang(Number(x.parentElement.dataset.d), urung); return; }
      const k = e.target.closest('[data-pulih]');
      if (k) { e.preventDefault(); kembalikan(k.dataset.pulih); return; }
      const a = e.target.closest('[data-a]'); if (a) AKSI[a.dataset.a]();
      const d = e.target.closest('[data-d]'); if (d) pilih(SIAP[d.dataset.d][1].slice());
      const u = e.target.closest('[data-g]'); if (u) { gambar.hidden = true; potretLayar(s, u.dataset.g === '3' ? 'status' : u.dataset.g === '2' ? '' : u.dataset.g === '1' ? 'lebar' : 'tegak', unduh); } };
    el.addEventListener('click', jalankan);
    el.addEventListener('keydown', e => { if (e.key === 'Enter') jalankan(e); });
    el.querySelectorAll('.lbt-tema [data-d]').forEach(u => {
      const w = WARNA[SIAP[u.dataset.d][1][0]];
      if (w[1]) { u.style.setProperty('--w1', w[1]); u.style.setProperty('--w2', w[2]); }
    });
    // v43z580: tombol keluar (pilihan tema tetap tersimpan)
    const buka = el.querySelector('[title="Ganti tema"]');
    const keluar = () => { tema.hidden = true; buka.focus({ preventScroll: true }); };
    el.querySelectorAll('.lbt-keluar').forEach(k => k.addEventListener('click', keluar));
    el.addEventListener('keydown', e => {
      if (e.key === ' ' && e.target.matches('.lbt-tema [role="button"]')) { e.preventDefault(); e.target.click(); }
    });
    // v43z581: didengar di dokumen, sebab tombol palet disembunyikan saat panel terbuka sehingga fokus lepas
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !tema.hidden) keluar(); });
    const kosong = Object.assign(document.createElement('p'), { className: 'lbt-kosong', hidden: true, textContent: 'Bunga tidak ditemukan.' });
    kosong.setAttribute('role', 'status');
    kosong.style.cssText = 'color:#f3e3b0;font-weight:600;text-align:center;margin:14px 0';
    el.querySelector('.lbt-isi').prepend(kosong);
    // v43z584: bila foto kecil belum ada (mis. foto baru ditambahkan), pakai foto penuhnya
    el.addEventListener('error', e => {
      if (e.target.tagName === 'IMG' && e.target.src.includes('foto-bunga/kecil/')) e.target.src = e.target.src.replace('/kecil/', '/');
    }, true);
    el.querySelector('.lbt-atas input').oninput = e => {
      const k = e.target.value.trim().toLowerCase();
      el.querySelectorAll('.lbt-asli [data-d], .lbt-bunga [data-d]').forEach(t => { t.style.display = SIAP[t.dataset.d][0].toLowerCase().includes(k) ? '' : 'none'; });
      if (k) el.querySelector('.lbt-bunga').open = true;
      // v43z584: kelompok tanpa hasil disembunyikan, dan diberi keterangan bila tidak ada yang cocok
      let cocok = 0;
      ['.lbt-asli', '.lbt-bunga'].forEach(g => {
        const kotak = el.querySelector(g);
        if (!kotak) return;
        const n = [...kotak.querySelectorAll('[data-d]')].filter(t => t.style.display !== 'none' && !t.classList.contains('lbt-tersembunyi')).length;
        kotak.style.display = n ? '' : 'none'; cocok += n;
      });
      kosong.hidden = !k || cocok > 0;
      el.querySelector('.lbt-isi').scrollTop = 0;
    };
    el.addEventListener('change', e => e.target.tagName === 'SELECT' && pilih([...el.querySelectorAll('select')].map(x => Number(x.value))));
    s.appendChild(el);
  });
  segarkanSembunyi();
  terapkan();
  const guru = document.getElementById('guru-portal');
  if (guru) {
    let sembunyi = guru.classList.contains('hidden');
    new MutationObserver(() => {
      const kini = guru.classList.contains('hidden');
      if (kini !== sembunyi) { sembunyi = kini; if (!kini) terapkan(); }
    }).observe(guru, { attributes: true, attributeFilter: ['class'] });
  }
})();
