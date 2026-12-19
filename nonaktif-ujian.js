/* ============================================================================
   DATA SISWA > NONAKTIFKAN TIDAK IKUT UJIAN  (v43z192)
   Tombol baru "Nonaktifkan Tidak Ikut Ujian" di toolbar Data Siswa. Dua mode:
     1. TIDAK IKUT SEMUA UJIAN  : siswa yang sama sekali belum punya sesi ujian (aturan sama dengan tombol "Nonaktifkan Akun").
     2. TIDAK IKUT SALAH SATU   : guru memilih satu atau beberapa ujian; siswa yang menjadi SASARAN ujian itu tetapi belum
                                  mengerjakannya (walau sudah ikut ujian lain) menjadi calon. Siswa di luar sasaran
                                  (token dikunci per kelas) tidak dianggap bolos, dan yang SEDANG mengerjakan tidak ikut.
   - Akun nonaktif tidak bisa login, tidak dihitung di Rekap Keikutsertaan / Belum Mengerjakan; data tidak dihapus.
   - Alasan tampil di pop up siswa saat login; bisa diedit (isi otomatis menyebut judul ujian).
   - Mengikuti "Filter Kelas" Data Siswa saat jendela dibuka. Untuk MENGAKTIFKAN kembali / mengubah alasan: tombol
     "Nonaktifkan Akun" (jendela bagian 2) atau tombol Aktifkan/Alasan di tabel, tidak diubah sama sekali.
   - Aturan dijaga di server: aksi nonaktifkanSiswa (parameter baru ujianIds) -> wajib deploy ulang cbt-api.
   Memakai gaya jendela naik-kelas.css (nk-*) dan nonaktif-siswa.css (nn-*). Dimuat SETELAH app.js dan nonaktif-siswa.js.
   Tidak mengubah/menghapus fitur lain.
   ============================================================================ */
(function () {
  'use strict';
  if (window.NonaktifUjian) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const urut = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const kelasDari = (s) => String(s.kelas == null ? '' : s.kelas).trim() || '-';
  const arsip = (k) => !!(window.ArsipKelas && window.ArsipKelas.adalahArsip(k));
  const BAWAAN_SEMUA = 'Akun dinonaktifkan sementara karena tidak pernah mengikuti ujian.';
  const CHIPS_TAMBAHAN = ['Tidak mengikuti ujian yang telah dijadwalkan', 'Tidak hadir pada pelaksanaan ujian'];
  const PARALEL = 4;
  const LABEL_ST = { selesai: ['Selesai', 'ok'], nonaktif: ['Nonaktif', 'mute'], berlangsung: ['Berlangsung', 'warn'], terjadwal: ['Terjadwal', 'mute'] };
  const alasanUjian = (judul) => { const t = 'Akun dinonaktifkan sementara karena tidak mengikuti ujian: ' + judul.join(', ') + '.'; return t.length > 500 ? t.slice(0, 497) + '…' : t; };

  const M = {
    mode: 'semua', siswa: [], ujian: [], sesi: new Map(),   // sesi: ujianId -> Map(siswaId -> 'sudah' | 'sedang')
    pilihUjian: new Set(), pilih: new Set(), kelas: '', cari: '', alasan: BAWAAN_SEMUA, alasanManual: false,
    memuat: false, memuatSesi: false, sibuk: false, galat: '', seq: 0
  };
  let modal = null, sebelumFokus = null;

  async function api_(aksi, data) {
    const r = await api(aksi, data);
    if (!r || !r.ok) throw new Error((r && r.error) || 'Permintaan gagal.');
    return r;
  }
  const statusUj = (u) => { try { return typeof statusUjian_ === 'function' ? statusUjian_(u) : 'selesai'; } catch (e) { return 'selesai'; } };
  const judulUj = (u) => String((u && u.judul) || 'Ujian tanpa judul');
  const ujianDipilih = () => M.ujian.filter(u => M.pilihUjian.has(String(u.id)));

  // ---------------------------------------------------------------- data
  async function muat() {
    M.memuat = true; M.galat = ''; const seq = ++M.seq;
    try {
      const guruId = (typeof state !== 'undefined' && state && state.user) ? state.user.id : '';
      const [rs, ru] = await Promise.all([api_('getDaftarSiswa', { tanpaFoto: true }), api('getDaftarUjian', { guruId })]);
      if (seq !== M.seq) return;
      M.siswa = (rs.data || []).filter(s => !arsip(s.kelas));
      const daftar = (ru && ru.ok && Array.isArray(ru.data)) ? ru.data : ((typeof state !== 'undefined' && state.guru && state.guru.ujianList) || []);
      M.ujian = daftar.slice().sort((a, b) => String(b.mulai || b.dibuat || '').localeCompare(String(a.mulai || a.dibuat || '')) || urut(judulUj(a), judulUj(b)));
      const ada = new Set(M.ujian.map(u => String(u.id)));
      [...M.pilihUjian].forEach(i => { if (!ada.has(i)) M.pilihUjian.delete(i); });
      M.sesi.clear();
    } catch (e) { if (seq === M.seq) { M.galat = e.message; M.siswa = []; M.ujian = []; } }
    finally { if (seq === M.seq) M.memuat = false; }
    pangkasPilihan();
  }
  // Mengambil siapa yang sudah / sedang mengerjakan tiap ujian terpilih (disimpan sementara selama jendela terbuka).
  async function muatSesi() {
    const perlu = ujianDipilih().filter(u => !M.sesi.has(String(u.id)));
    if (!perlu.length) return;
    const seq = M.seq; M.memuatSesi = true; M.galat = '';
    try {
      for (let i = 0; i < perlu.length; i += PARALEL) {
        await Promise.all(perlu.slice(i, i + PARALEL).map(async (u) => {
          const r = await api_('getPemantauanUjian', { ujianId: u.id });
          if (seq !== M.seq) return;
          const peta = new Map();
          (r.data || []).forEach(x => { const id = String(x.siswaId); if (peta.get(id) !== 'sudah') peta.set(id, x.status === 'berlangsung' ? 'sedang' : 'sudah'); });
          M.sesi.set(String(u.id), peta);
        }));
      }
    } catch (e) { M.galat = 'Gagal memuat status pengerjaan ujian: ' + e.message; }
    finally { M.memuatSesi = false; }
  }
  function sasaran(u, s) {
    if (siswaDikecualikan_(u, s.id)) return false;   // v43z285: siswa dikecualikan dari ujian itu = bukan sasaran (selaras dengan server)
    const aktif = kelasAktifUjian_(u);   // null = semua kelas
    return aktif === null || aktif.indexOf(normKelas_(s.kelas)) >= 0 || siswaTerdaftarKhusus_(u, s.id) || (typeof tokenSusulanBuka_ === 'function' && tokenSusulanBuka_(u));   // v43z302: susulan terbuka = sasaran
  }
  const cocok = (s) => (!M.kelas || kelasDari(s) === M.kelas) && (!M.cari || (String(s.nama) + ' ' + String(s.username) + ' ' + kelasDari(s)).toLowerCase().indexOf(M.cari.toLowerCase()) >= 0);
  // Calon penonaktifan sesuai mode. Setiap calon: { s, luput: [judul ujian yang tidak diikuti] }
  function kandidat() {
    if (M.mode === 'semua') return M.siswa.filter(s => !s.nonaktif && !s.pernahIkut && cocok(s)).map(s => ({ s, luput: [] }));
    const pilihan = ujianDipilih(); if (!pilihan.length) return [];
    const out = [];
    M.siswa.forEach(s => {
      if (s.nonaktif || !cocok(s)) return;
      const luput = []; let sedang = false;
      pilihan.forEach(u => {
        const st = (M.sesi.get(String(u.id)) || new Map()).get(String(s.id));
        if (st === 'sedang') { sedang = true; return; }
        if (!st && sasaran(u, s)) luput.push(judulUj(u));
      });
      if (!sedang && luput.length) out.push({ s, luput });
    });
    return out;
  }
  function pangkasPilihan() {   // buang centang siswa yang tidak lagi menjadi calon
    const ada = new Set(M.siswa.filter(s => !s.nonaktif).map(s => String(s.id)));
    [...M.pilih].forEach(i => { if (!ada.has(i)) M.pilih.delete(i); });
  }
  function selaraskanAlasan() {   // isi otomatis alasan selama guru belum mengetik sendiri
    if (M.alasanManual) return;
    M.alasan = (M.mode === 'salah' && M.pilihUjian.size) ? alasanUjian(ujianDipilih().map(judulUj)) : BAWAAN_SEMUA;
  }

  // ---------------------------------------------------------------- aksi
  const NonaktifUjian = {
    async buka() {
      bangun(); sebelumFokus = document.activeElement;
      M.pilih.clear(); M.pilihUjian.clear(); M.cari = ''; M.mode = 'semua'; M.alasan = BAWAAN_SEMUA; M.alasanManual = false;
      M.kelas = (($('filter-kelas-siswa') || {}).value || '').trim();   // mengikuti Filter Kelas di Data Siswa
      modal.classList.remove('keluar'); modal.classList.add('on'); document.body.classList.add('nk-kunci');
      document.addEventListener('keydown', onKey, true);
      M.memuat = true; gambar(); await muat(); gambar();
      const t = modal && modal.querySelector('.nk-tutup'); if (t) t.focus({ preventScroll: true });
    },
    tutup() {
      if (!modal || M.sibuk) return;
      document.removeEventListener('keydown', onKey, true); document.body.classList.remove('nk-kunci');
      const m = modal; modal = null; m.classList.add('keluar'); setTimeout(() => m.remove(), 170);
      try { if (sebelumFokus && document.contains(sebelumFokus)) sebelumFokus.focus({ preventScroll: true }); } catch (e) { }
    },
    async setMode(mode) {
      if (M.sibuk || M.mode === mode) return;
      M.mode = mode; M.pilih.clear(); selaraskanAlasan(); gambar();
      if (mode === 'salah') { await muatSesi(); gambar(); }
    },
    async togelUjian(id) {
      if (M.sibuk) return;
      if (M.pilihUjian.has(id)) M.pilihUjian.delete(id); else M.pilihUjian.add(id);
      M.pilih.clear(); selaraskanAlasan(); M.memuatSesi = true; gambar();
      await muatSesi(); M.memuatSesi = false; gambar();
    },
    async pilihSemuaUjian() {
      if (M.sibuk) return;
      const bisa = M.ujian.filter(u => statusUj(u) !== 'terjadwal').map(u => String(u.id));
      const penuh = bisa.length && bisa.every(i => M.pilihUjian.has(i));
      bisa.forEach(i => penuh ? M.pilihUjian.delete(i) : M.pilihUjian.add(i));
      M.pilih.clear(); selaraskanAlasan(); M.memuatSesi = true; gambar();
      await muatSesi(); M.memuatSesi = false; gambar();
    },
    async nonaktifkan() {
      if (M.sibuk) return;
      const alasan = String(M.alasan || '').trim();
      if (!alasan) { toast('Alasan wajib diisi.', 'error'); return; }
      const peta = new Map(kandidat().map(k => [String(k.s.id), k]));
      const terpilih = [...M.pilih].filter(i => peta.has(i)); if (!terpilih.length) return;
      const salah = M.mode === 'salah', pilihan = ujianDipilih();
      const daftar = terpilih.map(i => peta.get(i)).sort((a, b) => urut(kelasDari(a.s), kelasDari(b.s)) || urut(a.s.nama, b.s.nama))
        .map(k => `${k.s.nama} (${kelasDari(k.s)})` + (salah ? ' — tidak ikut: ' + k.luput.join(', ') : ''));
      const berjalan = salah && pilihan.some(u => statusUj(u) === 'berlangsung');
      const pesan = (salah
        ? `**${terpilih.length} akun** yang tidak mengikuti ujian terpilih dinonaktifkan sementara. Akun ini **tidak bisa login sama sekali** (termasuk untuk ujian lain) dan tidak dihitung di Rekap Keikutsertaan, sampai diaktifkan kembali. Data dan nilai siswa tidak dihapus.`
        : `**${terpilih.length} akun** yang belum pernah mengikuti ujian dinonaktifkan sementara. Mereka tidak bisa login dan tidak dihitung di Rekap Keikutsertaan. Data siswa tidak dihapus.`)
        + (berjalan ? '\n\n⚠ Ada ujian terpilih yang **masih berlangsung**: siswa yang belum mulai masih bisa mengikutinya bila akunnya tidak dinonaktifkan.' : '')
        + `\n\nAlasan di pop up siswa: “${alasan}”`;
      const ok = await Dialog.konfirmasi({ judul: 'Nonaktifkan Akun?', tipe: salah ? 'danger' : 'warning', ikon: 'fa-user-slash', pesan,
        daftar: daftar.slice(0, 15).concat(daftar.length > 15 ? [`… dan ${daftar.length - 15} lainnya`] : []), teksYa: `Ya, Nonaktifkan ${terpilih.length} Akun` });
      if (!ok) return;
      M.sibuk = true; let hasil = null;
      try {
        const kirim = { siswaIds: JSON.stringify(terpilih), aktif: true, alasan };
        if (salah) kirim.ujianIds = JSON.stringify(pilihan.map(u => String(u.id)));
        hasil = await api_('nonaktifkanSiswa', kirim);
      } catch (e) { M.sibuk = false; await Dialog.info({ judul: 'Gagal Menonaktifkan', tipe: 'danger', pesan: e.message }); return; }
      M.sibuk = false; M.pilih.clear();
      if (hasil.ditolak && hasil.ditolak.length) await Dialog.info({ judul: 'Sebagian Tidak Diproses', tipe: 'warning', pesan: `**${hasil.ditolak.length} siswa** tidak dinonaktifkan karena aturan server.`, daftar: hasil.ditolak.slice(0, 15).map(d => `${d.nama} — ${d.alasan}`) });
      if (hasil.count) toast(`${hasil.count} akun dinonaktifkan.`, 'success');
      try { await Guru.muatDaftarSiswa(); } catch (e) { }
      if (modal) { M.memuat = true; gambar(); await muat(); if (M.mode === 'salah') await muatSesi(); gambar(); }
    },
    kelolaNonaktif() { if (window.NonaktifSiswa) { NonaktifUjian.tutup(); setTimeout(() => window.NonaktifSiswa.buka(), 200); } }
  };

  // ---------------------------------------------------------------- tampilan
  function bangun() {
    if (modal) return;
    modal = document.createElement('div'); modal.id = 'nu-modal'; modal.className = 'nk-backdrop';
    modal.innerHTML = `<div class="nk-kartu" role="dialog" aria-modal="true" aria-labelledby="nu-judul">
      <header class="nk-kepala"><span class="nk-medali" aria-hidden="true"><i class="fa-solid fa-user-clock"></i></span>
        <div class="nk-kepala-teks"><h3 id="nu-judul">Nonaktifkan Tidak Ikut Ujian</h3><p class="nk-sub">Nonaktifkan sementara akun siswa yang tidak ikut semua ujian, atau tidak ikut salah satu ujian yang Anda pilih. Data siswa tidak dihapus.</p></div>
        <button type="button" class="nk-tutup" data-nu="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="nk-badan" id="nu-badan"></div>
      <footer class="nk-kaki"><div class="nk-total" id="nu-total"></div><div class="nk-kaki-aksi">
        ${window.NonaktifSiswa ? '<button type="button" class="nk-btn nk-ghost" data-nu="kelola"><i class="fa-solid fa-user-check"></i> Akun nonaktif</button>' : ''}
        <button type="button" class="nk-btn nk-ghost" data-nu="tutup">Tutup</button></div></footer></div>`;
    document.body.appendChild(modal);
    let mulai = false;
    modal.addEventListener('mousedown', (e) => { mulai = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && mulai) { NonaktifUjian.tutup(); return; }
      const b = e.target.closest('[data-nu]'); if (!b || b.disabled) return;
      const a = b.dataset.nu, v = b.dataset.nuVal != null ? decodeURIComponent(b.dataset.nuVal) : '';
      if (a === 'tutup') NonaktifUjian.tutup();
      else if (a === 'kelola') NonaktifUjian.kelolaNonaktif();
      else if (a === 'mode') NonaktifUjian.setMode(v);
      else if (a === 'semua-ujian') NonaktifUjian.pilihSemuaUjian();
      else if (a === 'nonaktifkan') NonaktifUjian.nonaktifkan();
      else if (a === 'chip') { M.alasan = v; M.alasanManual = true; const t = $('nu-alasan'); if (t) t.value = v; ringkas(); }
      else if (a === 'semua') { const k = kandidat(); const penuh = k.length && k.every(x => M.pilih.has(String(x.s.id))); k.forEach(x => penuh ? M.pilih.delete(String(x.s.id)) : M.pilih.add(String(x.s.id))); gambar(); }
      else if (a === 'segarkan') { M.memuat = true; gambar(); muat().then(() => (M.mode === 'salah' ? muatSesi() : null)).then(gambar); }
    });
    modal.addEventListener('change', (e) => {
      if (e.target.id === 'nu-kelas') { M.kelas = e.target.value; M.pilih.clear(); gambar(); return; }
      const u = e.target.closest('[data-nu-ujian]'); if (u) { NonaktifUjian.togelUjian(decodeURIComponent(u.dataset.nuUjian)); return; }
      const c = e.target.closest('[data-nu-cek]'); if (!c) return;
      const id = decodeURIComponent(c.dataset.nuCek); if (c.checked) M.pilih.add(id); else M.pilih.delete(id); ringkas();
    });
    modal.addEventListener('input', (e) => {
      if (e.target.id === 'nu-cari') { M.cari = e.target.value; clearTimeout(bangun._t); bangun._t = setTimeout(() => { gambar(); const i = $('nu-cari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); }
      else if (e.target.id === 'nu-alasan') { M.alasan = e.target.value; M.alasanManual = true; ringkas(); }
    });
  }
  const onKey = (e) => {
    if (e.key !== 'Escape' || !modal) return;
    if ((typeof Dialog !== 'undefined' && Dialog._aktif) || M.sibuk) return;
    e.preventDefault(); NonaktifUjian.tutup();
  };

  function gambar() {
    if (!modal) return;
    const badan = $('nu-badan'); if (!badan) return;
    if (M.memuat) { badan.innerHTML = '<div class="nk-kosong"><i class="fa-solid fa-spinner fa-spin"></i><p>Memuat data siswa dan ujian…</p></div>'; ringkas(); return; }
    if (M.galat && !M.siswa.length) { badan.innerHTML = `<div class="nk-kosong"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(M.galat)}</p><button type="button" class="nk-btn nk-ghost" data-nu="segarkan">Coba lagi</button></div>`; ringkas(); return; }
    const salah = M.mode === 'salah';
    const kelasList = [...new Set(M.siswa.filter(s => !s.nonaktif).map(kelasDari))].sort(urut);
    if (M.kelas && kelasList.indexOf(M.kelas) < 0) M.kelas = '';
    const kand = kandidat();
    const ada = new Set(kand.map(k => String(k.s.id))); [...M.pilih].forEach(i => { if (!ada.has(i)) M.pilih.delete(i); });
    const penuh = kand.length && kand.every(k => M.pilih.has(String(k.s.id)));

    const bagianUjian = !salah ? '' : `<div class="nu-ujian-kepala"><b>Pilih ujian yang tidak diikuti</b>
        <button type="button" class="nk-btn nk-ghost nn-kecil" data-nu="semua-ujian"><i class="fa-solid fa-check-double"></i> Pilih / batal semua</button></div>
      <div class="nn-daftar nu-ujian">${M.ujian.length ? M.ujian.map(u => {
        const id = String(u.id), st = statusUj(u), lb = LABEL_ST[st] || LABEL_ST.selesai, mati = st === 'terjadwal';
        return `<label class="nn-baris nu-uj ${mati ? 'nu-mati' : ''}" ${mati ? 'title="Ujian ini belum dibuka, belum ada siswa yang bisa dianggap tidak ikut."' : ''}><input type="checkbox" data-nu-ujian="${encodeURIComponent(id)}" ${M.pilihUjian.has(id) ? 'checked' : ''} ${mati ? 'disabled' : ''}>
          <span class="nn-nama"><b>${esc(judulUj(u))}</b><small>${esc(u.kategori || '')}${u.token ? ' · token ' + esc(u.token) : ''}</small></span>
          <span class="nu-st nu-st-${lb[1]}">${lb[0]}</span></label>`; }).join('') : '<div class="nk-kosong-grup">Belum ada ujian.</div>'}</div>
      ${ujianDipilih().some(u => statusUj(u) === 'berlangsung') ? '<div class="nk-info nu-awas"><i class="fa-solid fa-triangle-exclamation"></i><div>Ada ujian terpilih yang <b>masih berlangsung</b>. Siswa yang belum mulai masih bisa mengerjakannya, tetapi bila dinonaktifkan mereka tidak bisa lagi.</div></div>' : ''}`;

    let isiKand;
    if (salah && !M.pilihUjian.size) isiKand = '<div class="nk-kosong-grup">Pilih minimal satu ujian di atas untuk melihat siswa yang tidak mengikutinya.</div>';
    else if (salah && M.memuatSesi) isiKand = '<div class="nk-kosong-grup"><i class="fa-solid fa-spinner fa-spin"></i> Memeriksa siapa yang sudah mengerjakan…</div>';
    else if (salah && M.galat) isiKand = `<div class="nk-kosong-grup">${esc(M.galat)} <button type="button" class="nk-btn nk-ghost nn-kecil" data-nu="segarkan">Coba lagi</button></div>`;
    else isiKand = kand.length ? kand.sort((a, b) => urut(kelasDari(a.s), kelasDari(b.s)) || urut(a.s.nama, b.s.nama)).map(k => `<label class="nn-baris"><input type="checkbox" data-nu-cek="${encodeURIComponent(k.s.id)}" ${M.pilih.has(String(k.s.id)) ? 'checked' : ''}>
        <span class="nn-nama"><b>${esc(k.s.nama)}</b><small>${esc(kelasDari(k.s))} · ${esc(k.s.username)}${k.luput.length ? ' · tidak ikut: ' + esc(k.luput.join(', ')) : ''}</small></span></label>`).join('')
      : `<div class="nk-kosong-grup">${salah ? 'Tidak ada siswa yang melewatkan ujian terpilih pada pilihan kelas ini.' : 'Tidak ada siswa yang belum pernah ikut ujian pada pilihan ini.'}</div>`;

    badan.innerHTML = `
      <div class="nu-mode" role="tablist" aria-label="Jenis ketidakikutan">
        <button type="button" role="tab" aria-selected="${!salah}" class="${!salah ? 'on' : ''}" data-nu="mode" data-nu-val="semua"><i class="fa-solid fa-user-xmark"></i> Tidak ikut semua ujian</button>
        <button type="button" role="tab" aria-selected="${salah}" class="${salah ? 'on' : ''}" data-nu="mode" data-nu-val="salah"><i class="fa-solid fa-user-minus"></i> Tidak ikut salah satu ujian</button></div>
      <div class="nk-info"><i class="fa-solid fa-lightbulb"></i><div>${salah
        ? 'Calon = siswa yang <b>menjadi sasaran</b> ujian terpilih tetapi <b>belum mengerjakannya</b>, walau sudah ikut ujian lain. Siswa di luar sasaran dan yang <b>sedang mengerjakan</b> tidak ikut dihitung. Akun nonaktif <b>tidak bisa login sama sekali</b> sampai diaktifkan kembali.'
        : 'Calon = siswa yang <b>belum punya satu pun sesi ujian</b>. Server juga menolak menonaktifkan siswa yang sudah pernah ikut.'}</div></div>
      ${bagianUjian}
      <div class="nn-filter"><label>Kelas <select id="nu-kelas"><option value="">Semua kelas</option>${kelasList.map(k => `<option value="${esc(k)}" ${k === M.kelas ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
        <label class="nn-cari">Cari <input type="search" id="nu-cari" value="${esc(M.cari)}" placeholder="Nama / username" autocomplete="off"></label></div>
      <section class="nk-grup"><header class="nk-grup-kepala"><span class="nk-grup-judul"><i class="fa-solid fa-user-clock"></i> Calon dinonaktifkan</span><span class="nk-lencana">${(salah && (!M.pilihUjian.size || M.memuatSesi)) ? '–' : kand.length + ' siswa'}</span></header>
        <div class="nk-grup-isi">
          ${kand.length && !(salah && M.memuatSesi) ? `<div class="nn-semua"><button type="button" class="nk-btn nk-ghost nn-kecil" data-nu="semua"><i class="fa-solid fa-check-double"></i> ${penuh ? 'Batal pilih semua' : 'Pilih semua yang tampil'}</button></div>` : ''}
          <div class="nn-daftar">${isiKand}</div>
          <label class="nn-alasan-isi"><span>Alasan (tampil di pop up siswa saat login)</span><textarea id="nu-alasan" rows="2" maxlength="500">${esc(M.alasan)}</textarea></label>
          <div class="nn-chips">${[BAWAAN_SEMUA].concat(CHIPS_TAMBAHAN).map(c => `<button type="button" class="nn-chip" data-nu="chip" data-nu-val="${encodeURIComponent(c)}">${esc(c)}</button>`).join('')}</div>
          <div class="nn-kanan"><button type="button" class="nk-btn nk-emas" id="nu-btn" data-nu="nonaktifkan"><i class="fa-solid fa-user-slash"></i> <span>Nonaktifkan</span></button></div>
        </div></section>`;
    ringkas();
  }
  function ringkas() {
    if (!modal) return;
    const btn = $('nu-btn'), tot = $('nu-total'); if (!tot) return;
    if (M.memuat || (M.galat && !M.siswa.length)) { tot.textContent = ''; return; }
    const n = M.pilih.size, ok = n > 0 && String(M.alasan).trim().length > 0 && !M.memuatSesi && !M.sibuk;
    tot.innerHTML = n ? `<strong>${n}</strong> akun dipilih` : 'Centang siswa yang akan dinonaktifkan.';
    if (btn) { btn.disabled = !ok; btn.querySelector('span').textContent = n ? `Nonaktifkan (${n})` : 'Nonaktifkan'; btn.title = n && !String(M.alasan).trim() ? 'Isi alasan terlebih dahulu.' : ''; }
  }
  window.NonaktifUjian = NonaktifUjian;

  // ---------------------------------------------------------------- tombol di toolbar Data Siswa
  function pasang() {
    const bar = document.querySelector('#tab-siswa .toolbar-actions');
    if (!bar || $('btn-nonaktif-ujian')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'btn-nonaktif-ujian'; b.className = 'violet small';
    b.title = 'Nonaktifkan sementara akun siswa yang tidak ikut semua ujian, atau tidak ikut salah satu ujian yang dipilih';
    b.innerHTML = '<i class="fa-solid fa-user-clock"></i> Nonaktifkan Tidak Ikut Ujian';
    b.addEventListener('click', () => NonaktifUjian.buka());
    const ref = $('btn-nonaktif-siswa') || $('btn-arsip-kelas') || $('btn-naik-kelas');
    if (ref && ref.parentNode === bar) ref.insertAdjacentElement('afterend', b); else bar.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
