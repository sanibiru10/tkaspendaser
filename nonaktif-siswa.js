/* ============================================================================
   DATA SISWA > NONAKTIFKAN AKUN SEMENTARA  (v43z178)
   Untuk siswa yang SAMA SEKALI belum pernah mengikuti ujian (tidak punya satu pun sesi).
   - Akun nonaktif tidak bisa login: pop up "Akun Anda Dinonaktifkan" tampil di halaman login beserta ALASAN
     yang bisa diedit guru (bawaan: "Akun dinonaktifkan sementara karena tidak pernah mengikuti ujian.").
   - Akun nonaktif TIDAK dihitung di Rekap Keikutsertaan maupun jendela Belum Mengerjakan.
   - Bisa diaktifkan kembali kapan saja; alasan bisa diubah tanpa menggeser tanggal nonaktif.
   - Server menolak menonaktifkan siswa yang sudah pernah punya sesi ujian (aturan dijaga di server, bukan hanya tampilan).
   Aksi server: nonaktifkanSiswa (baru, wajib deploy ulang cbt-api). Dimuat SETELAH app.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.NonaktifSiswa) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const BAWAAN = 'Akun dinonaktifkan sementara karena tidak pernah mengikuti ujian.';
  const CHIPS = [BAWAAN, 'Tidak pernah login selama masa ujian', 'Siswa tidak aktif / pindah sekolah (menunggu konfirmasi)'];
  const urut = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const kelasDari = (s) => String(s.kelas == null ? '' : s.kelas).trim() || '-';
  const arsip = (k) => !!(window.ArsipKelas && window.ArsipKelas.adalahArsip(k));

  const M = { siswa: [], kelas: '', cari: '', pilih: new Set(), alasan: BAWAAN, sibuk: false, memuat: false, galat: '' };
  let modal = null, sebelumFokus = null;

  async function api_(aksi, data) {
    const r = await api(aksi, data);
    if (!r || !r.ok) throw new Error((r && r.error) || 'Permintaan gagal.');
    return r;
  }
  const segarkanTabel = async () => { try { await Guru.muatDaftarSiswa(); } catch (e) { } };
  const kirim = (ids, aktif, alasan) => api_('nonaktifkanSiswa', { siswaIds: JSON.stringify(ids), aktif, alasan: alasan || '' });
  async function cariSiswa(id) {
    let s = (state.guru.daftarSiswa || []).find(x => String(x.id) === String(id));
    if (!s) { try { const r = await api_('getDaftarSiswa', { tanpaFoto: true }); s = (r.data || []).find(x => String(x.id) === String(id)); } catch (e) { } }
    return s || null;
  }
  const laporTolak = (res) => (res.ditolak && res.ditolak.length)
    ? Dialog.info({ judul: 'Sebagian Tidak Diproses', tipe: 'warning', pesan: `**${res.ditolak.length} siswa** tidak dinonaktifkan karena sudah pernah mengikuti ujian.`, daftar: res.ditolak.slice(0, 15).map(d => `${d.nama} — ${d.alasan}`) })
    : Promise.resolve();

  // ---------------------------------------------------------------- aksi per siswa (tombol di tabel Data Siswa)
  async function inputAlasan(judul, s, nilai, teksYa) {
    return Dialog.input({
      judul, tipe: 'warning', ikon: 'fa-user-slash',
      pesan: 'Alasan ini tampil di pop up siswa saat mencoba login. Anda boleh mengubahnya.',
      rincian: [['Siswa', s.nama], ['Kelas', kelasDari(s)]],
      label: 'Alasan (pilih salah satu atau ketik sendiri)', nilai, multiline: true, wajib: true, pesanWajib: 'Alasan wajib diisi.', maksimal: 500, chips: CHIPS, teksYa
    });
  }
  const NonaktifSiswa = {
    async nonaktifkan(id) {
      if (M.sibuk) return; const s = await cariSiswa(id); if (!s) return;
      if (s.pernahIkut) { toast('Siswa ini sudah pernah mengikuti ujian, tidak bisa dinonaktifkan.', 'error'); return; }
      const alasan = await inputAlasan('Nonaktifkan Akun?', s, BAWAAN, 'Nonaktifkan Akun'); if (alasan === null) return;
      M.sibuk = true;
      try { const r = await kirim([s.id], true, alasan); await laporTolak(r); if (r.count) toast(`Akun ${s.nama} dinonaktifkan.`, 'success'); }
      catch (e) { toast('Gagal menonaktifkan: ' + e.message, 'error'); } finally { M.sibuk = false; }
      await segarkanTabel(); if (modal) await muat().then(gambar);
    },
    async ubahAlasan(id) {
      if (M.sibuk) return; const s = await cariSiswa(id); if (!s || !s.nonaktif) return;
      const alasan = await inputAlasan('Ubah Alasan Nonaktif', s, s.nonaktifAlasan || BAWAAN, 'Simpan Alasan'); if (alasan === null) return;
      M.sibuk = true;
      try { await kirim([s.id], true, alasan); toast('Alasan diperbarui.', 'success'); }
      catch (e) { toast('Gagal menyimpan: ' + e.message, 'error'); } finally { M.sibuk = false; }
      await segarkanTabel(); if (modal) await muat().then(gambar);
    },
    async aktifkan(id) {
      if (M.sibuk) return; const s = await cariSiswa(id); if (!s) return;
      if (!(await Dialog.konfirmasi({ judul: 'Aktifkan Kembali Akun?', tipe: 'success', ikon: 'fa-user-check', pesan: `Akun **${s.nama}** (${kelasDari(s)}) bisa login lagi dan kembali dihitung di rekap keikutsertaan.`, teksYa: 'Ya, Aktifkan' }))) return;
      M.sibuk = true;
      try { await kirim([s.id], false); toast(`Akun ${s.nama} diaktifkan kembali.`, 'success'); }
      catch (e) { toast('Gagal mengaktifkan: ' + e.message, 'error'); } finally { M.sibuk = false; }
      await segarkanTabel(); if (modal) await muat().then(gambar);
    },

    // ------------------------------------------------------------ jendela massal
    async buka() {
      bangun(); sebelumFokus = document.activeElement;
      M.pilih.clear(); M.kelas = ''; M.cari = ''; M.alasan = BAWAAN;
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
    async nonaktifkanTerpilih() {
      if (M.sibuk) return;
      const alasan = String(M.alasan || '').trim();
      if (!alasan) { toast('Alasan wajib diisi.', 'error'); return; }
      const ids = [...M.pilih]; if (!ids.length) return;
      const nama = M.siswa.filter(s => M.pilih.has(String(s.id))).map(s => `${s.nama} (${kelasDari(s)})`);
      const ok = await Dialog.konfirmasi({ judul: 'Nonaktifkan Akun?', tipe: 'warning', ikon: 'fa-user-slash',
        pesan: `**${ids.length} akun** yang belum pernah mengikuti ujian dinonaktifkan sementara. Mereka tidak bisa login, dan tidak dihitung di Rekap Keikutsertaan.\n\nAlasan di pop up siswa: “${alasan}”`,
        daftar: nama.slice(0, 12).concat(nama.length > 12 ? [`… dan ${nama.length - 12} lainnya`] : []), teksYa: `Ya, Nonaktifkan ${ids.length} Akun` });
      if (!ok) return;
      M.sibuk = true; let hasil = null;
      try { hasil = await kirim(ids, true, alasan); }
      catch (e) { M.sibuk = false; await Dialog.info({ judul: 'Gagal Menonaktifkan', tipe: 'danger', pesan: e.message }); return; }
      M.sibuk = false; M.pilih.clear();
      await laporTolak(hasil); toast(`${hasil.count} akun dinonaktifkan.`, 'success');
      await segarkanTabel(); await muat(); gambar();
    },
    async aktifkanTampil() {
      if (M.sibuk) return;
      const tampil = nonaktifTampil(); if (!tampil.length) return;
      if (!(await Dialog.konfirmasi({ judul: 'Aktifkan Kembali?', tipe: 'success', ikon: 'fa-user-check', pesan: `**${tampil.length} akun** diaktifkan kembali dan bisa login lagi.`, daftar: tampil.slice(0, 12).map(s => `${s.nama} (${kelasDari(s)})`), teksYa: `Ya, Aktifkan ${tampil.length} Akun` }))) return;
      M.sibuk = true;
      try { await kirim(tampil.map(s => s.id), false); toast(`${tampil.length} akun diaktifkan kembali.`, 'success'); }
      catch (e) { toast('Gagal mengaktifkan: ' + e.message, 'error'); } finally { M.sibuk = false; }
      await segarkanTabel(); await muat(); gambar();
    }
  };

  // ---------------------------------------------------------------- data & tampilan jendela
  async function muat() {
    M.memuat = true; M.galat = '';
    try { const r = await api_('getDaftarSiswa', { tanpaFoto: true }); M.siswa = (r.data || []).filter(s => !arsip(s.kelas)); }
    catch (e) { M.galat = e.message; M.siswa = []; } finally { M.memuat = false; }
    const ada = new Set(M.siswa.map(s => String(s.id))); [...M.pilih].forEach(i => { if (!ada.has(i)) M.pilih.delete(i); });
  }
  const cocok = (s) => (!M.kelas || kelasDari(s) === M.kelas) && (!M.cari || (String(s.nama) + ' ' + String(s.username) + ' ' + kelasDari(s)).toLowerCase().indexOf(M.cari.toLowerCase()) >= 0);
  const kandidatTampil = () => M.siswa.filter(s => !s.nonaktif && !s.pernahIkut && cocok(s)).sort((a, b) => urut(kelasDari(a), kelasDari(b)) || urut(a.nama, b.nama));
  const nonaktifTampil = () => M.siswa.filter(s => s.nonaktif && cocok(s)).sort((a, b) => urut(kelasDari(a), kelasDari(b)) || urut(a.nama, b.nama));

  function bangun() {
    if (modal) return;
    modal = document.createElement('div'); modal.id = 'nn-modal'; modal.className = 'nk-backdrop';
    modal.innerHTML = `<div class="nk-kartu" role="dialog" aria-modal="true" aria-labelledby="nn-judul">
      <header class="nk-kepala"><span class="nk-medali" aria-hidden="true"><i class="fa-solid fa-user-slash"></i></span>
        <div class="nk-kepala-teks"><h3 id="nn-judul">Nonaktifkan Akun Sementara</h3><p class="nk-sub">Untuk siswa yang sama sekali belum pernah mengikuti ujian. Mereka tidak dihitung di Rekap Keikutsertaan dan melihat pop up pemberitahuan saat mencoba login.</p></div>
        <button type="button" class="nk-tutup" data-nn="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="nk-badan" id="nn-badan"></div>
      <footer class="nk-kaki"><div class="nk-total" id="nn-total"></div><div class="nk-kaki-aksi"><button type="button" class="nk-btn nk-ghost" data-nn="tutup">Tutup</button></div></footer></div>`;
    document.body.appendChild(modal);
    let mulai = false;
    modal.addEventListener('mousedown', (e) => { mulai = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && mulai) { NonaktifSiswa.tutup(); return; }
      const b = e.target.closest('[data-nn]'); if (!b || b.disabled) return;
      const a = b.dataset.nn, v = b.dataset.nnVal != null ? decodeURIComponent(b.dataset.nnVal) : '';
      if (a === 'tutup') NonaktifSiswa.tutup();
      else if (a === 'nonaktifkan') NonaktifSiswa.nonaktifkanTerpilih();
      else if (a === 'aktifkan-tampil') NonaktifSiswa.aktifkanTampil();
      else if (a === 'aktifkan') NonaktifSiswa.aktifkan(v);
      else if (a === 'alasan') NonaktifSiswa.ubahAlasan(v);
      else if (a === 'chip') { M.alasan = v; const t = $('nn-alasan'); if (t) t.value = v; ringkas(); }
      else if (a === 'semua') { const k = kandidatTampil(); const penuh = k.length && k.every(s => M.pilih.has(String(s.id))); k.forEach(s => penuh ? M.pilih.delete(String(s.id)) : M.pilih.add(String(s.id))); gambar(); }
      else if (a === 'segarkan') { M.memuat = true; gambar(); muat().then(gambar); }
    });
    modal.addEventListener('change', (e) => {
      if (e.target.id === 'nn-kelas') { M.kelas = e.target.value; gambar(); return; }
      const c = e.target.closest('[data-nn-cek]'); if (!c) return;
      const id = decodeURIComponent(c.dataset.nnCek); if (c.checked) M.pilih.add(id); else M.pilih.delete(id); ringkas();
    });
    modal.addEventListener('input', (e) => {
      if (e.target.id === 'nn-cari') { M.cari = e.target.value; clearTimeout(bangun._t); bangun._t = setTimeout(() => { gambar(); const i = $('nn-cari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); }
      else if (e.target.id === 'nn-alasan') { M.alasan = e.target.value; ringkas(); }
    });
  }
  const onKey = (e) => {
    if (e.key !== 'Escape' || !modal) return;
    if ((typeof Dialog !== 'undefined' && Dialog._aktif) || M.sibuk) return;
    e.preventDefault(); NonaktifSiswa.tutup();
  };

  function gambar() {
    if (!modal) return;
    const badan = $('nn-badan');
    if (M.memuat) { badan.innerHTML = '<div class="nk-kosong"><i class="fa-solid fa-spinner fa-spin"></i><p>Memuat data siswa…</p></div>'; ringkas(); return; }
    if (M.galat) { badan.innerHTML = `<div class="nk-kosong"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(M.galat)}</p><button type="button" class="nk-btn nk-ghost" data-nn="segarkan">Coba lagi</button></div>`; ringkas(); return; }
    const kelasList = [...new Set(M.siswa.filter(s => (!s.pernahIkut) || s.nonaktif).map(kelasDari))].sort(urut);
    if (M.kelas && kelasList.indexOf(M.kelas) < 0) M.kelas = '';
    const kand = kandidatTampil(), non = nonaktifTampil();
    const barisKand = kand.length ? kand.map(s => `<label class="nn-baris"><input type="checkbox" data-nn-cek="${encodeURIComponent(s.id)}" ${M.pilih.has(String(s.id)) ? 'checked' : ''}>
        <span class="nn-nama"><b>${esc(s.nama)}</b><small>${esc(kelasDari(s))} · ${esc(s.username)}</small></span></label>`).join('')
      : '<div class="nk-kosong-grup">Tidak ada siswa yang belum pernah ikut ujian pada pilihan ini.</div>';
    const barisNon = non.length ? non.map(s => { const v = encodeURIComponent(s.id); return `<div class="nn-baris nn-nonaktif">
        <span class="nn-nama"><b>${esc(s.nama)}</b><small>${esc(kelasDari(s))} · ${esc(s.nonaktifAlasan || BAWAAN)}</small></span>
        <span class="nn-aksi"><button type="button" class="nk-btn nk-ghost nn-kecil" data-nn="alasan" data-nn-val="${v}"><i class="fa-solid fa-pen-to-square"></i> Alasan</button>
        <button type="button" class="nk-btn nk-ghost nn-kecil" data-nn="aktifkan" data-nn-val="${v}"><i class="fa-solid fa-user-check"></i> Aktifkan</button></span></div>`; }).join('')
      : '<div class="nk-kosong-grup">Belum ada akun nonaktif pada pilihan ini.</div>';
    const penuh = kand.length && kand.every(s => M.pilih.has(String(s.id)));
    badan.innerHTML = `
      <div class="nn-filter"><label>Kelas <select id="nn-kelas"><option value="">Semua kelas</option>${kelasList.map(k => `<option value="${esc(k)}" ${k === M.kelas ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
        <label class="nn-cari">Cari <input type="search" id="nn-cari" value="${esc(M.cari)}" placeholder="Nama / username" autocomplete="off"></label></div>
      <section class="nk-grup"><header class="nk-grup-kepala"><span class="nk-grup-judul"><i class="fa-solid fa-user-clock"></i> 1. Belum pernah ikut ujian</span><span class="nk-lencana">${kand.length} siswa</span></header>
        <div class="nk-grup-isi">
          <div class="nk-info"><i class="fa-solid fa-lightbulb"></i><div>Hanya siswa yang <b>belum punya satu pun sesi ujian</b> yang muncul di sini. Server juga menolak menonaktifkan siswa yang sudah pernah ikut.</div></div>
          ${kand.length ? `<div class="nn-semua"><button type="button" class="nk-btn nk-ghost nn-kecil" data-nn="semua"><i class="fa-solid fa-check-double"></i> ${penuh ? 'Batal pilih semua' : 'Pilih semua yang tampil'}</button></div>` : ''}
          <div class="nn-daftar">${barisKand}</div>
          <label class="nn-alasan-isi"><span>Alasan (tampil di pop up siswa saat login)</span><textarea id="nn-alasan" rows="2" maxlength="500">${esc(M.alasan)}</textarea></label>
          <div class="nn-chips">${CHIPS.map(c => `<button type="button" class="nn-chip" data-nn="chip" data-nn-val="${encodeURIComponent(c)}">${esc(c)}</button>`).join('')}</div>
          <div class="nn-kanan"><button type="button" class="nk-btn nk-emas" id="nn-btn" data-nn="nonaktifkan"><i class="fa-solid fa-user-slash"></i> <span>Nonaktifkan</span></button></div>
        </div></section>
      <section class="nk-grup"><header class="nk-grup-kepala"><span class="nk-grup-judul"><i class="fa-solid fa-user-slash"></i> 2. Akun nonaktif</span><span class="nk-lencana">${non.length} akun</span></header>
        <div class="nk-grup-isi">${non.length ? `<div class="nn-semua"><button type="button" class="nk-btn nk-ghost nn-kecil" data-nn="aktifkan-tampil"><i class="fa-solid fa-user-check"></i> Aktifkan semua yang tampil (${non.length})</button></div>` : ''}<div class="nn-daftar">${barisNon}</div></div></section>`;
    ringkas();
  }
  function ringkas() {
    if (!modal) return;
    const btn = $('nn-btn'), tot = $('nn-total'); if (M.memuat || M.galat) { tot.textContent = ''; return; }
    const n = M.pilih.size, ok = n > 0 && String(M.alasan).trim().length > 0;
    tot.innerHTML = n ? `<strong>${n}</strong> akun dipilih` : 'Centang siswa yang akan dinonaktifkan.';
    if (btn) { btn.disabled = !ok; btn.querySelector('span').textContent = n ? `Nonaktifkan (${n})` : 'Nonaktifkan'; btn.title = n && !ok ? 'Isi alasan terlebih dahulu.' : ''; }
  }
  window.NonaktifSiswa = NonaktifSiswa;

  // ---------------------------------------------------------------- tombol di toolbar Data Siswa
  function pasang() {
    const bar = document.querySelector('#tab-siswa .toolbar-actions');
    if (!bar || $('btn-nonaktif-siswa')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'btn-nonaktif-siswa'; b.className = 'violet small';
    b.title = 'Nonaktifkan sementara akun siswa yang belum pernah ikut ujian (tidak dihitung di rekap keikutsertaan)';
    b.innerHTML = '<i class="fa-solid fa-user-slash"></i> Nonaktifkan Akun';
    b.addEventListener('click', () => NonaktifSiswa.buka());
    const ref = $('btn-arsip-kelas') || $('btn-naik-kelas');
    if (ref && ref.parentNode === bar) ref.insertAdjacentElement('afterend', b); else bar.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
