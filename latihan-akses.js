/* ============================================================================
   ATUR AKSES LATIHAN — v43z170
   Guru menentukan paket latihan tampil untuk siapa di menu Latihan siswa:
     1) Semua Jenjang  -> seluruh siswa yang sudah menyelesaikan ujian itu (perilaku lama, bawaan).
     2) Per Jenjang    -> mis. khusus Kelas 7, atau Kelas 8 & 9.
     3) Per Kelas      -> mis. hanya 8A dan 8C.
   Disimpan di ujian.latihan_target ('' = semua, atau JSON {"jenjang":["7"],"kelas":["8A"]}).
   Penyaringan DITEGAKKAN DI SERVER (getDaftarLatihan, mulaiLatihan), bukan sekadar disembunyikan di layar siswa.
   Pintu masuk: tombol latihan di Kelola Ujian dan tombol "Atur Akses" di menu Latihan Siswa.
   Dimuat SETELAH latihan-guru.js. Gaya: latihan-akses.css.
   ============================================================================ */
'use strict';
const LatihanAkses = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const JENJANG = ['7', '8', '9'];
  const MODE = {
    semua: { ikon: 'fa-globe', judul: 'Semua Jenjang', ket: 'Kelas 7, 8, dan 9 sekaligus' },
    jenjang: { ikon: 'fa-layer-group', judul: 'Per Jenjang', ket: 'Pilih Kelas 7, 8, atau 9' },
    kelas: { ikon: 'fa-people-group', judul: 'Per Kelas', ket: 'Pilih kelas tertentu saja' }
  };
  const S = { id: '', judul: '', aktif: false, mode: 'semua', jenjang: new Set(), kelas: new Set(), kelasList: [], siswa: [], memuat: false, menyimpan: false, pembuka: null, anim: false };

  // ---------------- data siswa -> kelas & jenjang ----------------
  async function ambilSiswa() {
    let list = (state.guru && state.guru.daftarSiswa) || [];
    if (!list.length) {
      const rs = await api('getDaftarSiswa', { guruId: state.user.id });
      if (!rs || !rs.ok) throw new Error((rs && rs.error) || 'Gagal memuat daftar siswa.');
      list = rs.data || [];
      if (state.guru) state.guru.daftarSiswa = list;
    }
    return list;
  }
  function susunKelas(siswa, target) {
    const peta = {};
    siswa.forEach(s => {
      const nama = String(s.kelas == null ? '' : s.kelas).trim() || 'Tanpa Kelas', k = normKelas_(nama);
      (peta[k] = peta[k] || { key: k, nama, n: 0, j: jenjangDariKelas_(nama) }).n++;
    });
    // kelas yang tercantum di pengaturan lama tetapi kini tanpa siswa tetap ditampilkan agar tidak hilang diam-diam
    target.kelas.forEach(nm => { const k = normKelas_(nm); if (!peta[k]) peta[k] = { key: k, nama: String(nm), n: 0, j: jenjangDariKelas_(nm) }; });
    return Object.keys(peta).map(k => peta[k]).sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }));
  }
  const kelasDi = (j) => S.kelasList.filter(k => k.j === j);
  const jumlah = (list) => list.reduce((a, k) => a + k.n, 0);

  // ---------------- hitung ringkasan ----------------
  function terpilih() {
    if (S.mode === 'semua') return S.kelasList;
    if (S.mode === 'jenjang') return S.kelasList.filter(k => S.jenjang.has(k.j));
    return S.kelasList.filter(k => S.kelas.has(k.key));
  }
  const sah = () => S.mode === 'semua' || (S.mode === 'jenjang' ? S.jenjang.size > 0 : S.kelas.size > 0);
  function labelSasaran() {
    if (S.mode === 'semua') return 'Semua Jenjang';
    if (S.mode === 'jenjang') return 'Kelas ' + JENJANG.filter(j => S.jenjang.has(j)).join(' & ');
    const nm = S.kelasList.filter(k => S.kelas.has(k.key)).map(k => k.nama);
    return nm.length <= 4 ? nm.join(', ') : nm.slice(0, 3).join(', ') + ' + ' + (nm.length - 3) + ' kelas lain';
  }
  function muatan() {
    if (S.mode === 'semua') return { jenjang: [], kelas: [] };
    if (S.mode === 'jenjang') return { jenjang: JENJANG.filter(j => S.jenjang.has(j)), kelas: [] };
    return { jenjang: [], kelas: S.kelasList.filter(k => S.kelas.has(k.key)).map(k => k.nama) };
  }

  // ---------------- tampilan ----------------
  function htmlMode() {
    return `<div class="la-seg" role="radiogroup" aria-label="Sasaran latihan">${Object.keys(MODE).map(k => {
      const m = MODE[k], on = S.mode === k;
      return `<button type="button" class="la-mode${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="mode" data-v="${k}"><span class="la-mi"><i class="fa-solid ${m.ikon}"></i></span><span class="la-mt"><b>${m.judul}</b><small>${m.ket}</small></span><i class="fa-solid fa-circle-check la-cek" aria-hidden="true"></i></button>`;
    }).join('')}</div>`;
  }
  function htmlPanel() {
    if (S.memuat) return '<div class="la-skel" aria-busy="true"><i></i><i></i></div>';
    if (!S.siswa.length && S.mode !== 'semua') return '<div class="la-kosong">Belum ada data siswa. Impor siswa terlebih dulu di menu Data Siswa.</div>';
    if (S.mode === 'semua') {
      const pill = JENJANG.map(j => { const ks = kelasDi(j); return `<span class="la-pill">Kelas ${j} <em>${jumlah(ks)} siswa</em></span>`; }).join('');
      const lain = jumlah(kelasDi(''));
      return `<div class="la-semua"><p><b>Terbuka untuk seluruh jenjang.</b> Setiap siswa yang sudah menyelesaikan ujian ini dapat melihat dan mengerjakan latihannya di menu Latihan, tanpa melihat kelasnya.</p><div class="la-pil">${pill}${lain ? `<span class="la-pill">Lainnya <em>${lain} siswa</em></span>` : ''}</div></div>`;
    }
    if (S.mode === 'jenjang') {
      return `<div class="la-jgrid">${JENJANG.map(j => {
        const ks = kelasDi(j), on = S.jenjang.has(j);
        return `<button type="button" class="la-jk${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-act="jenjang" data-v="${j}"><i class="fa-solid fa-check la-tik" aria-hidden="true"></i><span class="la-ang">${j}</span><b>Kelas ${j}</b><small>${ks.length ? ks.length + ' kelas · ' + jumlah(ks) + ' siswa' : 'Belum ada siswa'}</small></button>`;
      }).join('')}</div>`;
    }
    const grup = JENJANG.concat(['']).map(j => {
      const ks = kelasDi(j); if (!ks.length) return '';
      const n = ks.filter(k => S.kelas.has(k.key)).length;
      return `<div class="la-grup"><div class="la-gh"><span class="la-ang2">${j || '·'}</span><div><b>${j ? 'Kelas ' + j : 'Kelas Lainnya'}</b><small>${n} dari ${ks.length} kelas dipilih</small></div>
        <div class="la-aksi"><button type="button" class="la-mini" data-act="grup-semua" data-v="${j}">Pilih semua</button><button type="button" class="la-mini" data-act="grup-kosong" data-v="${j}">Kosongkan</button></div></div>
        <div class="la-chips">${ks.map(k => { const i = S.kelasList.indexOf(k), on = S.kelas.has(k.key); return `<button type="button" class="la-chip${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-act="kelas" data-i="${i}"><i class="fa-solid fa-check la-tik" aria-hidden="true"></i><b>${esc(k.nama)}</b><small>${k.n} siswa</small></button>`; }).join('')}</div></div>`;
    }).join('');
    return grup || '<div class="la-kosong">Belum ada data kelas.</div>';
  }
  function htmlRingkas() {
    if (S.memuat) return '';
    if (!sah()) return `<div class="la-ringkas la-bahaya" role="status"><span class="la-ri"><i class="fa-solid fa-triangle-exclamation"></i></span><div><small>Belum ada pilihan</small><b>${S.mode === 'jenjang' ? 'Pilih minimal satu jenjang' : 'Pilih minimal satu kelas'}</b><span>Latihan belum bisa disimpan sebelum ada sasaran yang dipilih.</span></div></div>`;
    const t = terpilih();
    return `<div class="la-ringkas" role="status"><span class="la-ri"><i class="fa-solid fa-users"></i></span><div><small>Ringkasan akses</small><b>${esc(labelSasaran())}</b><span>${jumlah(t)} siswa terdaftar · ${t.length} kelas</span></div></div>`;
  }
  function render() {
    const m = $('la-modal'); if (!m) return;
    const body = m.querySelector('.la-body'), skrol = body ? body.scrollTop : 0;
    const fk = document.activeElement, fokus = (fk && body.contains(fk) && fk.getAttribute('data-act')) ? { a: fk.getAttribute('data-act'), v: fk.getAttribute('data-v'), i: fk.getAttribute('data-i') } : null;
    $('la-paket').textContent = S.judul;
    $('la-eyebrow').textContent = S.aktif ? 'Latihan Siswa · Sedang Aktif' : 'Latihan Siswa · Aktivasi Baru';
    $('la-judul').textContent = S.aktif ? 'Atur Akses Latihan' : 'Jadikan Latihan Siswa';
    body.innerHTML = `<div><div class="la-label">Sasaran latihan</div>${htmlMode()}</div>
      <div><div class="la-label">${S.mode === 'semua' ? 'Cakupan' : S.mode === 'jenjang' ? 'Pilih jenjang' : 'Pilih kelas'}</div><div class="la-panel${S.anim ? ' la-anim' : ''}" id="la-panel">${htmlPanel()}</div></div>
      ${htmlRingkas()}
      ${S.aktif ? '' : '<p class="la-catatan la-emas"><i class="fa-solid fa-triangle-exclamation"></i><span>Kunci jawaban dan pembahasan akan terbaca oleh siswa sasaran. Pastikan ujian ini sudah selesai untuk semua kelas tersebut.</span></p>'}
      <p class="la-catatan"><i class="fa-solid fa-circle-info"></i><span>Hanya siswa yang <b>sudah menyelesaikan ujian ini</b> dan berada dalam sasaran di atas yang melihat latihannya. Nilai ujian asli, rekap, dan leaderboard tidak berubah. Riwayat percobaan siswa tetap tersimpan bila sasaran diubah.</span></p>`;
    S.anim = false; body.scrollTop = skrol;
    if (fokus) { const sel = '[data-act="' + fokus.a + '"]' + (fokus.v != null ? '[data-v="' + fokus.v + '"]' : '') + (fokus.i != null ? '[data-i="' + fokus.i + '"]' : ''); const el2 = body.querySelector(sel); if (el2) el2.focus({ preventScroll: true }); }
    const simpan = $('la-simpan');
    simpan.disabled = S.memuat || !sah() || S.menyimpan;
    simpan.innerHTML = S.menyimpan ? '<i class="fa-solid fa-circle-notch"></i> Menyimpan...' : (S.aktif ? '<i class="fa-solid fa-floppy-disk"></i> Simpan Pengaturan' : '<i class="fa-solid fa-check"></i> Aktifkan Latihan');
    simpan.classList.toggle('sedang', S.menyimpan);
    const cabut = $('la-cabut'); cabut.classList.toggle('hidden', !S.aktif); cabut.disabled = S.menyimpan;
  }

  // ---------------- kerangka (dibuat sekali) ----------------
  function pastikanModal() {
    if ($('la-modal')) return $('la-modal');
    const el = document.createElement('div');
    el.id = 'la-modal'; el.className = 'modal-backdrop hidden'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'la-judul');
    el.innerHTML = `<div class="modal la-modal">
      <header class="la-head"><span class="la-medal"><i class="fa-solid fa-graduation-cap"></i></span>
        <div class="la-judul-wrap"><span class="la-eyebrow" id="la-eyebrow"></span><h3 class="la-judul" id="la-judul"></h3><p class="la-paket" id="la-paket"></p></div>
        <button type="button" class="la-x" data-act="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="la-body"></div>
      <footer class="la-foot"><button type="button" class="la-btn la-cabut hidden" id="la-cabut" data-act="cabut"><i class="fa-solid fa-ban"></i> Cabut dari Latihan</button><span class="la-sp"></span>
        <button type="button" class="la-btn la-batal" data-act="tutup">Batal</button><button type="button" class="la-btn la-utama" id="la-simpan" data-act="simpan"></button></footer></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target === el) { tutup(); return; }
      const b = e.target.closest('[data-act]'); if (!b || !el.contains(b) || S.menyimpan) return;
      const a = b.getAttribute('data-act'), v = b.getAttribute('data-v');
      if (a === 'tutup') tutup();
      else if (a === 'simpan') simpan();
      else if (a === 'cabut') cabut();
      else if (a === 'mode') { if (S.mode !== v) { S.mode = v; S.anim = true; } render(); }
      else if (a === 'jenjang') { S.jenjang.has(v) ? S.jenjang.delete(v) : S.jenjang.add(v); render(); }
      else if (a === 'kelas') { const k = S.kelasList[Number(b.getAttribute('data-i'))]; if (k) { S.kelas.has(k.key) ? S.kelas.delete(k.key) : S.kelas.add(k.key); render(); } }
      else if (a === 'grup-semua') { kelasDi(v).forEach(k => S.kelas.add(k.key)); render(); }
      else if (a === 'grup-kosong') { kelasDi(v).forEach(k => S.kelas.delete(k.key)); render(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.classList.contains('hidden') && !S.menyimpan) tutup(); });
    return el;
  }

  // ---------------- buka / tutup ----------------
  // info (opsional): { judul, latihan, latihan_target } dipakai bila ujian belum ada di state.guru.ujianList (mis. dibuka dari menu Latihan Siswa).
  async function buka(id, info) {
    if (typeof state === 'undefined' || !state.user || state.user.role === 'siswa') return;
    const u = ((state.guru && state.guru.ujianList) || []).find(x => x.id === id) || info;
    if (!u) { toast('Ujian tidak ditemukan. Segarkan halaman lalu coba lagi.', 'error'); return; }
    const m = pastikanModal();
    const t = latihanTarget_(u);
    S.id = id; S.judul = String(u.judul || ''); S.aktif = latihanUjianAktif_(u); S.menyimpan = false; S.memuat = true;
    S.mode = t.kelas.length ? 'kelas' : (t.jenjang.length ? 'jenjang' : 'semua');
    S.jenjang = new Set(t.kelas.length ? [] : t.jenjang); S.kelas = new Set();
    S.siswa = []; S.kelasList = []; S.pembuka = document.activeElement;
    m.classList.remove('hidden'); document.body.style.overflow = 'hidden';
    render();
    try {
      S.siswa = await ambilSiswa();
      S.kelasList = susunKelas(S.siswa, t);
      // gabungan lama (jenjang + kelas) disatukan ke mode Per Kelas agar tidak ada yang hilang
      const kunci = new Set(t.kelas.map(normKelas_));
      if (t.kelas.length) { t.jenjang.forEach(j => kelasDi(j).forEach(k => kunci.add(k.key))); S.kelas = kunci; }
    } catch (e) {
      tutup(); toast((e && e.message) || 'Gagal memuat data kelas.', 'error'); return;
    }
    S.memuat = false; render();
    const aktifBtn = m.querySelector('.la-mode.on'); if (aktifBtn) aktifBtn.focus({ preventScroll: true });
  }
  function tutup() {
    const m = $('la-modal'); if (!m) return;
    m.classList.add('hidden'); document.body.style.overflow = '';
    try { if (S.pembuka && S.pembuka.focus && document.contains(S.pembuka)) S.pembuka.focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
    S.pembuka = null;
  }

  // ---------------- simpan / cabut ----------------
  async function segarkan() {
    try { await Guru.muatDaftarUjian(); } catch (e) { /* abaikan */ }
    try {
      if (typeof LatihanGuru !== 'undefined') {
        if (LatihanGuru.kedaluwarsa) LatihanGuru.kedaluwarsa();
        const tab = $('tab-latihan-guru');
        if (tab && !tab.classList.contains('hidden')) await LatihanGuru.muat();
      }
    } catch (e) { /* abaikan */ }
  }
  async function simpan() {
    if (S.menyimpan || S.memuat || !sah()) return;
    const mu = muatan(), label = labelSasaran(), nama = S.judul, baruAktif = !S.aktif, id = S.id;
    S.menyimpan = true; render();
    const P = window.Proses, judulP = baruAktif ? 'Menjadikan Latihan Siswa' : 'Menyimpan Akses Latihan';
    const tahap = (pesan) => { try { if (P) P.perbarui({ judul: judulP, ikon: 'fa-graduation-cap', pesan }); } catch (e) { /* abaikan */ } };
    tutup();
    try { if (P) P.mulai({ judul: judulP, ikon: 'fa-graduation-cap', pesan: 'Tahap 1 dari 3: ' + (baruAktif ? 'Mengaktifkan latihan "' + nama + '" untuk ' + label : 'Menyimpan sasaran latihan "' + nama + '": ' + label) }); } catch (e) { /* abaikan */ }
    const res = baruAktif ? await api('setLatihanUjian', { ujianId: id, aktif: true, jenjang: mu.jenjang, kelas: mu.kelas }) : await api('setTargetLatihan', { ujianId: id, jenjang: mu.jenjang, kelas: mu.kelas });
    S.menyimpan = false;
    if (!res || !res.ok) {
      const galat = 'Gagal menyimpan akses latihan: ' + ((res && res.error) || 'tidak ada respons') + (res && /tidak dikenal/i.test(res.error || '') ? ' (deploy ulang fungsi cbt-api di Supabase agar aksi baru dikenali)' : '');
      try { if (P && P.aktif()) { P.gagal(galat, 'Gagal Menyimpan'); return; } } catch (e) { /* abaikan */ }
      toast(galat, 'error'); return;
    }
    tahap('Tahap 2 dari 3: Pengaturan tersimpan, memperbarui daftar ujian');
    await segarkan();
    tahap('Tahap 3 dari 3: Menyelesaikan');
    const pesanOk = baruAktif ? `Latihan "${nama}" kini tampil di menu Latihan untuk: ${label}. Hanya siswa yang sudah menyelesaikan ujiannya yang melihatnya.` : `Akses latihan "${nama}" diperbarui: ${label}.`;
    try { if (P && P.aktif()) { P.sukses(pesanOk, baruAktif ? 'Latihan Siswa Aktif' : 'Akses Latihan Tersimpan'); return; } } catch (e) { /* abaikan */ }
    toast(pesanOk, 'success');
  }
  async function cabut() {
    if (S.menyimpan || !S.aktif) return;
    const nama = S.judul, id = S.id;
    const ya = await Dialog.konfirmasi({ judul: 'Cabut dari Latihan?', tipe: 'peringatan', ikon: 'fa-ban', pesan: `Paket **${nama}** tidak akan tampil lagi di menu Latihan siswa.\n\nRiwayat percobaan siswa dan pengaturan sasaran tetap tersimpan, dan paket bisa dijadikan latihan lagi kapan saja.`, teksYa: 'Ya, Cabut' });
    if (!ya) return;
    S.menyimpan = true; render(); tutup();
    const P = window.Proses, judulP = 'Mencabut dari Latihan Siswa';
    try { if (P) P.mulai({ judul: judulP, ikon: 'fa-graduation-cap', pesan: 'Tahap 1 dari 2: Mencabut "' + nama + '" dari menu Latihan siswa' }); } catch (e) { /* abaikan */ }
    const res = await api('setLatihanUjian', { ujianId: id, aktif: false });
    S.menyimpan = false;
    if (!res || !res.ok) {
      const galat = 'Gagal mencabut latihan: ' + ((res && res.error) || 'tidak ada respons');
      try { if (P && P.aktif()) { P.gagal(galat, 'Gagal Mencabut'); return; } } catch (e) { /* abaikan */ }
      toast(galat, 'error'); return;
    }
    try { if (P) P.perbarui({ judul: judulP, ikon: 'fa-graduation-cap', pesan: 'Tahap 2 dari 2: Memperbarui daftar' }); } catch (e) { /* abaikan */ }
    await segarkan();
    const pesanOk = `Paket "${nama}" sudah dicabut dari menu Latihan siswa. Riwayat percobaan siswa tetap tersimpan.`;
    try { if (P && P.aktif()) { P.sukses(pesanOk, 'Latihan Dicabut'); return; } } catch (e) { /* abaikan */ }
    toast(pesanOk, 'success');
  }

  return { buka, tutup };
})();
