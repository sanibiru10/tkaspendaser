/* ============================================================================
   DATA SISWA > SAMPAH SISWA & BERSIHKAN AKUN TIDAK AKTIF  (v43z349)
   1) "Bersihkan Akun" : daftar akun yang TIDAK PERNAH AKTIF (belum pernah login, belum pernah ikut ujian, tanpa foto profil).
      Bisa dipindahkan ke Sampah (aman, bisa dikembalikan) atau dihapus permanen (server memeriksa ulang syaratnya).
   2) "Sampah"          : akun yang dibuang. Tidak tampil di Data Siswa, Rekap Keikutsertaan, Pemantauan, Leaderboard, dll. sampai dikembalikan.
                          Kembalikan per akun atau masal; hapus permanen per akun atau kosongkan Sampah.
   Aksi server (BARU, wajib deploy ulang cbt-api): sampahSiswa, getSampahSiswa, kembalikanSiswa, hapusPermanenSiswa, hapusSiswaTidakAktif.
   Dimuat SETELAH app.js. Menghapus <link> sampah-siswa.css + <script> ini = tombolnya hilang (aksi server tidak terpakai).
   ============================================================================ */
(function () {
  'use strict';
  if (window.SampahSiswa) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const urut = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const kelasDari = (s) => String(s.kelas == null ? '' : s.kelas).trim() || '-';
  const arsip = (k) => !!(window.ArsipKelas && window.ArsipKelas.adalahArsip(k));
  const tgl = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const WARNA = ['#3b82f6', '#8b5cf6', '#14b8a6', '#f59e0b', '#ef4444', '#6366f1', '#10b981', '#ec4899'];
  const warnaKelas = (k) => { let h = 0; String(k).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return WARNA[h % WARNA.length]; };

  const M = { mode: 'bersih', siswa: [], kelas: '', cari: '', saring: 'semua', pilih: new Set(), sibuk: false, memuat: false, galat: '' };
  let modal = null, sebelumFokus = null;

  async function api_(aksi, data) {
    const r = await api(aksi, data || {});
    if (!r || !r.ok) throw new Error((r && r.error) || 'Permintaan gagal.');
    return r;
  }
  const segarkanTabel = async () => { try { await Guru.muatDaftarSiswa(); } catch (e) { } };
  const laporTolak = (res, kata) => (res.ditolak && res.ditolak.length)
    ? Dialog.info({ judul: 'Sebagian Tidak Diproses', tipe: 'warning', pesan: `**${res.ditolak.length} akun** tidak ${kata}.`, daftar: res.ditolak.slice(0, 15).map(d => `${d.nama} — ${d.alasan}`) })
    : Promise.resolve();
  const daftarNama = (arr) => arr.slice(0, 12).map(s => `${s.nama} (${kelasDari(s)})`).concat(arr.length > 12 ? [`… dan ${arr.length - 12} lainnya`] : []);

  // ---------------------------------------------------------------- lencana jumlah Sampah di tombol toolbar
  let jumlahSampah = 0;
  function lencana(n) {
    jumlahSampah = Number(n) || 0;
    const b = $('btn-sampah-siswa'); if (!b) return;
    let l = b.querySelector('.ss-lencana');
    if (!jumlahSampah) { if (l) l.remove(); return; }
    if (!l) { l = document.createElement('span'); l.className = 'ss-lencana'; b.appendChild(l); }
    l.textContent = jumlahSampah > 999 ? '999+' : String(jumlahSampah);
    b.title = `Sampah: ${jumlahSampah} akun siswa yang disembunyikan. Klik untuk melihat, mengembalikan, atau menghapus permanen.`;
  }

  // ---------------------------------------------------------------- satu akun dari tabel Data Siswa
  async function satu(id) {
    if (M.sibuk) return;
    const s = (state.guru.daftarSiswa || []).find(x => String(x.id) === String(id)); if (!s) return;
    if (s.pernahIkut) { toast('Siswa ini sudah punya riwayat ujian, tidak bisa dipindahkan ke Sampah.', 'error'); return; }
    const alasan = await Dialog.input({
      judul: 'Pindahkan ke Sampah?', tipe: 'warning', ikon: 'fa-trash-can-arrow-up',
      pesan: 'Akun disembunyikan dari Data Siswa, Rekap Keikutsertaan, dan semua menu lain. Anda bisa mengembalikannya kapan saja dari tombol Sampah.',
      rincian: [['Siswa', s.nama], ['Kelas', kelasDari(s)], ['Username', s.username]],
      label: 'Catatan (boleh dikosongkan)', nilai: '', multiline: false, wajib: false, maksimal: 300, teksYa: 'Pindahkan ke Sampah'
    });
    if (alasan === null) return;
    M.sibuk = true;
    try {
      const r = await api_('sampahSiswa', { siswaIds: JSON.stringify([s.id]), alasan: String(alasan || '').trim() });
      await laporTolak(r, 'dipindahkan ke Sampah');
      if (r.count) toast(`Akun ${s.nama} dipindahkan ke Sampah.`, 'success');
    } catch (e) { toast('Gagal memindahkan: ' + e.message, 'error'); } finally { M.sibuk = false; }
    await segarkanTabel();
  }

  // ---------------------------------------------------------------- jendela
  const adaBersih = () => M.mode === 'bersih';
  const kandidat = (s) => !s.pernahIkut && !s.pernahLogin && !arsip(s.kelas);
  async function muat() {
    M.memuat = true; M.galat = '';
    try {
      if (adaBersih()) { const r = await api_('getDaftarSiswa', { tanpaFoto: true }); M.siswa = (r.data || []).filter(kandidat); lencana(r.sampah); M.semua = r.data || []; }
      else { const r = await api_('getSampahSiswa', {}); M.siswa = r.data || []; lencana(M.siswa.length); }
    } catch (e) { M.galat = e.message; M.siswa = []; } finally { M.memuat = false; }
    const ada = new Set(M.siswa.map(s => String(s.id))); [...M.pilih].forEach(i => { if (!ada.has(i)) M.pilih.delete(i); });
  }
  const cocok = (s) => (!M.kelas || kelasDari(s) === M.kelas)
    && (!M.cari || (String(s.nama) + ' ' + String(s.username) + ' ' + kelasDari(s)).toLowerCase().indexOf(M.cari.toLowerCase()) >= 0)
    && (M.saring === 'semua' || (M.saring === 'nonaktif' ? !!s.nonaktif : !s.nonaktif));
  const tampil = () => M.siswa.filter(cocok).sort((a, b) => urut(kelasDari(a), kelasDari(b)) || urut(a.nama, b.nama));

  async function buka(mode) {
    M.mode = mode; M.pilih.clear(); M.kelas = ''; M.cari = ''; M.saring = 'semua';
    if (modal) { modal.remove(); modal = null; document.removeEventListener('keydown', onKey, true); }
    bangun(); sebelumFokus = document.activeElement;
    modal.classList.remove('keluar'); modal.classList.add('on'); document.body.classList.add('nk-kunci');
    document.addEventListener('keydown', onKey, true);
    M.memuat = true; gambar(); await muat(); gambar();
    const t = modal && modal.querySelector('.nk-tutup'); if (t) t.focus({ preventScroll: true });
  }
  function tutup() {
    if (!modal || M.sibuk) return;
    document.removeEventListener('keydown', onKey, true); document.body.classList.remove('nk-kunci');
    const m = modal; modal = null; m.classList.add('keluar'); setTimeout(() => m.remove(), 170);
    try { if (sebelumFokus && document.contains(sebelumFokus)) sebelumFokus.focus({ preventScroll: true }); } catch (e) { }
  }
  const onKey = (e) => {
    if (e.key !== 'Escape' || !modal) return;
    if ((typeof Dialog !== 'undefined' && Dialog._aktif) || M.sibuk) return;
    e.preventDefault(); tutup();
  };

  function bangun() {
    modal = document.createElement('div'); modal.id = 'ss-modal'; modal.className = 'nk-backdrop ss-' + M.mode;
    const b = adaBersih();
    modal.innerHTML = `<div class="nk-kartu ss-kartu" role="dialog" aria-modal="true" aria-labelledby="ss-judul">
      <header class="nk-kepala"><span class="nk-medali ss-medali" aria-hidden="true"><i class="fa-solid ${b ? 'fa-broom' : 'fa-trash-can-arrow-up'}"></i></span>
        <div class="nk-kepala-teks"><h3 id="ss-judul">${b ? 'Bersihkan Akun Tidak Aktif' : 'Sampah Siswa'}</h3>
          <p class="nk-sub">${b ? 'Akun yang <b>belum pernah login</b>, belum pernah ikut ujian, dan tanpa foto profil. Pindahkan ke Sampah (bisa dikembalikan) atau hapus permanen.'
            : 'Akun di sini disembunyikan dari Data Siswa, Rekap Keikutsertaan, dan semua menu lain. Kembalikan satu per satu atau sekaligus.'}</p></div>
        <button type="button" class="nk-tutup" data-ss="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="nk-badan ss-badan" id="ss-badan"></div>
      <footer class="nk-kaki ss-kaki"><div class="nk-total" id="ss-total"></div><div class="nk-kaki-aksi" id="ss-aksi"></div></footer></div>`;
    document.body.appendChild(modal);
    let mulai = false;
    modal.addEventListener('mousedown', (e) => { mulai = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && mulai) { tutup(); return; }
      const t = e.target.closest('[data-ss]'); if (!t || t.disabled) return;
      const a = t.dataset.ss, v = t.dataset.ssVal != null ? decodeURIComponent(t.dataset.ssVal) : '';
      if (a === 'tutup') tutup();
      else if (a === 'segarkan') { M.memuat = true; gambar(); muat().then(gambar); }
      else if (a === 'semua') { const k = tampil(); const penuh = k.length && k.every(s => M.pilih.has(String(s.id))); k.forEach(s => penuh ? M.pilih.delete(String(s.id)) : M.pilih.add(String(s.id))); gambar(); }
      else if (a === 'saring') { M.saring = v; gambar(); }
      else if (a === 'sampahkan') sampahkanTerpilih();
      else if (a === 'hapus-terpilih') hapusTerpilih();
      else if (a === 'kembalikan') kembalikan([v]);
      else if (a === 'kembalikan-terpilih') kembalikan([...M.pilih]);
      else if (a === 'kembalikan-semua') kembalikan(tampil().map(s => String(s.id)), M.siswa.length === tampil().length);
      else if (a === 'hapus-satu') hapusPermanen([v]);
      else if (a === 'kosongkan') kosongkan();
    });
    modal.addEventListener('change', (e) => {
      if (e.target.id === 'ss-kelas') { M.kelas = e.target.value; gambar(); return; }
      const c = e.target.closest('[data-ss-cek]'); if (!c) return;
      const id = decodeURIComponent(c.dataset.ssCek); if (c.checked) M.pilih.add(id); else M.pilih.delete(id);
      const baris = c.closest('.ss-baris'); if (baris) baris.classList.toggle('dipilih', c.checked);
      ringkas();
    });
    modal.addEventListener('input', (e) => {
      if (e.target.id === 'ss-cari') { M.cari = e.target.value; clearTimeout(bangun._t); bangun._t = setTimeout(() => { gambar(); const i = $('ss-cari'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); }
    });
  }

  // v43z358: tanggal catatan login pertama paling awal ('' bila belum ada siswa yang login sejak pencatatan berjalan).
  const mulaiCatatan = () => (M.semua || []).map(s => s.loginPertama).filter(Boolean).sort()[0] || '';
  function catatanLogin() {
    const ada = (M.semua || []).map(s => s.loginPertama).filter(Boolean).sort();
    return ada.length
      ? `Pencatatan login pertama berjalan sejak <b>${esc(tgl(ada[0]))}</b>. Siswa yang login sebelum tanggal itu dan belum pernah ikut ujian tidak punya catatan, jadi <b>masih muncul di daftar ini</b>. Periksa nama sebelum menghapus permanen.`
      : 'Pencatatan login pertama baru dimulai pada versi ini dan belum ada siswa yang login sesudahnya. Siswa yang pernah login sebelumnya tanpa ikut ujian <b>belum bisa dibedakan</b> dari yang tidak pernah login. Gunakan <b>Pindahkan ke Sampah</b> (bisa dikembalikan), bukan hapus permanen, sampai siswa mulai login.';
  }

  function gambar() {
    if (!modal) return;
    const badan = $('ss-badan');
    if (M.memuat) { badan.innerHTML = '<div class="nk-kosong"><i class="fa-solid fa-spinner fa-spin"></i><p>Memuat data siswa…</p></div>'; ringkas(); return; }
    if (M.galat) { badan.innerHTML = `<div class="nk-kosong"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(M.galat)}</p><button type="button" class="nk-btn nk-ghost" data-ss="segarkan">Coba lagi</button></div>`; ringkas(); return; }
    const b = adaBersih();
    const kelasList = [...new Set(M.siswa.map(kelasDari))].sort(urut);
    if (M.kelas && kelasList.indexOf(M.kelas) < 0) M.kelas = '';
    const daftar = tampil(), nNon = M.siswa.filter(s => s.nonaktif).length;
    const penuh = daftar.length && daftar.every(s => M.pilih.has(String(s.id)));
    const baris = daftar.length ? daftar.map(s => {
      const v = encodeURIComponent(s.id), w = warnaKelas(kelasDari(s));
      const lencanaAkun = (s.nonaktif ? '<span class="ss-pil ss-pil-rose"><i class="fa-solid fa-user-slash"></i> Nonaktif</span>' : '') + (s.blokir ? '<span class="ss-pil ss-pil-merah"><i class="fa-solid fa-ban"></i> Diblokir</span>' : '')
        + (b ? '<span class="ss-pil ss-pil-abu"><i class="fa-solid fa-ghost"></i> Belum pernah login</span>' : (s.sampahSejak ? `<span class="ss-pil ss-pil-amber"><i class="fa-regular fa-clock"></i> ${esc(tgl(s.sampahSejak))}</span>` : ''));
      const aksi = b ? '' : `<span class="ss-aksi"><button type="button" class="ss-mini ss-mini-hijau" data-ss="kembalikan" data-ss-val="${v}" title="Kembalikan akun ini ke Data Siswa"><i class="fa-solid fa-rotate-left"></i> Kembalikan</button>
          <button type="button" class="ss-mini ss-mini-merah" data-ss="hapus-satu" data-ss-val="${v}" title="Hapus permanen akun ini"><i class="fa-solid fa-trash-can"></i></button></span>`;
      return `<label class="ss-baris ${M.pilih.has(String(s.id)) ? 'dipilih' : ''}"><input type="checkbox" data-ss-cek="${v}" ${M.pilih.has(String(s.id)) ? 'checked' : ''}>
        <span class="ss-avatar" style="--w:${w}" aria-hidden="true">${esc((String(s.nama || '?').trim()[0] || '?').toUpperCase())}</span>
        <span class="ss-nama"><b>${esc(s.nama)}</b><small>${esc(kelasDari(s))} · ${esc(s.username)}${s.sampahAlasan ? ' · “' + esc(s.sampahAlasan) + '”' : ''}</small></span>
        <span class="ss-lencana-baris">${lencanaAkun}</span>${aksi}</label>`;
    }).join('') : `<div class="nk-kosong-grup ss-kosong"><i class="fa-solid ${b ? 'fa-circle-check' : 'fa-trash-can'}"></i>${M.siswa.length ? 'Tidak ada akun yang cocok dengan pencarian / filter.' : (b ? 'Tidak ada akun yang tidak pernah aktif. Semua akun sudah pernah dipakai.' : 'Sampah kosong.')}</div>`;
    const kartu = (ikon, tema, angka, ket) => `<div class="ss-stat"><span class="ss-stat-ikon ss-t-${tema}"><i class="fa-solid ${ikon}"></i></span><span class="ss-stat-teks"><b>${angka}</b><small>${ket}</small></span></div>`;
    const seg = (k, teks) => `<button type="button" class="ss-seg ${M.saring === k ? 'on' : ''}" data-ss="saring" data-ss-val="${k}">${teks}</button>`;
    badan.innerHTML = `
      <div class="ss-statbar">${kartu(b ? 'fa-ghost' : 'fa-trash-can', b ? 'biru' : 'amber', M.siswa.length, b ? 'akun tidak pernah aktif' : 'akun di Sampah')}${kartu('fa-user-slash', 'rose', nNon, 'akun nonaktif')}${kartu('fa-school', 'hijau', kelasList.length, 'kelas terlibat')}</div>
      ${b ? `<div class="nk-info ss-catatan"><i class="fa-solid fa-circle-info"></i><div>${catatanLogin()}</div></div>` : ''}
      <div class="ss-filter"><label>Kelas <select id="ss-kelas"><option value="">Semua kelas</option>${kelasList.map(k => `<option value="${esc(k)}" ${k === M.kelas ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
        <label class="ss-cari">Cari <input type="search" id="ss-cari" value="${esc(M.cari)}" placeholder="Nama / username" autocomplete="off"></label>
        <div class="ss-segmen" role="group" aria-label="Saring status akun">${seg('semua', 'Semua')}${seg('nonaktif', 'Nonaktif')}${seg('aktif', 'Belum nonaktif')}</div></div>
      <div class="ss-semua">${daftar.length ? `<button type="button" class="nk-btn nk-ghost ss-kecil" data-ss="semua"><i class="fa-solid fa-check-double"></i> ${penuh ? 'Batal pilih semua' : `Pilih semua yang tampil (${daftar.length})`}</button>` : ''}<button type="button" class="nk-btn nk-ghost ss-kecil" data-ss="segarkan"><i class="fa-solid fa-arrows-rotate"></i> Segarkan</button></div>
      <div class="ss-daftar">${baris}</div>`;
    ringkas();
  }

  function ringkas() {
    if (!modal) return;
    const tot = $('ss-total'), aksi = $('ss-aksi'); if (!tot || !aksi) return;
    if (M.memuat || M.galat) { tot.textContent = ''; aksi.innerHTML = '<button type="button" class="nk-btn nk-ghost" data-ss="tutup">Tutup</button>'; return; }
    const n = M.pilih.size, b = adaBersih();
    tot.innerHTML = n ? `<strong>${n}</strong> akun dipilih` : (b ? 'Centang akun yang akan dibersihkan.' : 'Centang akun yang akan dikembalikan.');
    const tombol = (a, kelas, ikon, teks, aktif, judul) => `<button type="button" class="nk-btn ${kelas}" data-ss="${a}" ${judul ? 'title="' + judul + '" ' : ''}${aktif ? '' : 'disabled'}><i class="fa-solid ${ikon}"></i> <span>${teks}</span></button>`;
    aksi.innerHTML = b
      ? tombol('tutup', 'nk-ghost', 'fa-xmark', 'Tutup', true) + tombol('hapus-terpilih', 'ss-bahaya', 'fa-trash-can', n ? `Hapus Permanen (${n})` : 'Hapus Permanen', n > 0 && !!mulaiCatatan(), mulaiCatatan() ? '' : 'Belum bisa: belum ada siswa yang login sejak pencatatan login berjalan, jadi akun lama yang pernah login belum bisa dibedakan. Gunakan Pindahkan ke Sampah.') + tombol('sampahkan', 'ss-utama', 'fa-trash-can-arrow-up', n ? `Pindahkan ke Sampah (${n})` : 'Pindahkan ke Sampah', n > 0)
      : tombol('tutup', 'nk-ghost', 'fa-xmark', 'Tutup', true) + tombol('kosongkan', 'ss-bahaya', 'fa-fire', 'Kosongkan Sampah', M.siswa.length > 0) + tombol('kembalikan-semua', 'ss-hijau', 'fa-clock-rotate-left', 'Kembalikan Semua', tampil().length > 0)
        + tombol('kembalikan-terpilih', 'ss-utama', 'fa-rotate-left', n ? `Kembalikan Terpilih (${n})` : 'Kembalikan Terpilih', n > 0);
  }

  // ---------------------------------------------------------------- aksi massal
  const terpilih = () => M.siswa.filter(s => M.pilih.has(String(s.id)));
  async function sampahkanTerpilih() {
    if (M.sibuk) return; const arr = terpilih(); if (!arr.length) return;
    if (!(await Dialog.konfirmasi({ judul: 'Pindahkan ke Sampah?', tipe: 'warning', ikon: 'fa-trash-can-arrow-up',
      pesan: `**${arr.length} akun** disembunyikan dari Data Siswa dan semua menu lain. Mereka tidak bisa login. Anda bisa mengembalikannya dari tombol Sampah.`, daftar: daftarNama(arr), teksYa: `Ya, Pindahkan ${arr.length} Akun` }))) return;
    M.sibuk = true; let r = null;
    try { r = await api_('sampahSiswa', { siswaIds: JSON.stringify(arr.map(s => s.id)), alasan: 'Akun tidak pernah aktif' }); }
    catch (e) { M.sibuk = false; await Dialog.info({ judul: 'Gagal Memindahkan', tipe: 'danger', pesan: e.message }); return; }
    M.sibuk = false; M.pilih.clear(); await laporTolak(r, 'dipindahkan ke Sampah'); toast(`${r.count} akun dipindahkan ke Sampah.`, 'success');
    await segarkanTabel(); await muat(); gambar();
  }
  async function hapusTerpilih() {
    if (M.sibuk) return; const arr = terpilih(); if (!arr.length) return;
    if (!mulaiCatatan()) { await Dialog.info({ judul: 'Hapus Permanen Belum Bisa', tipe: 'warning', pesan: 'Belum ada siswa yang login sejak pencatatan login berjalan, sehingga akun lama yang pernah login belum bisa dibedakan dari yang tidak pernah. Gunakan **Pindahkan ke Sampah** (bisa dikembalikan).' }); return; }
    if (!(await Dialog.konfirmasi({ judul: 'Hapus Permanen?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `**${arr.length} akun** dihapus PERMANEN dan tidak bisa dikembalikan. Server akan menolak akun yang ternyata sudah pernah login, punya foto, atau pernah ikut ujian.\n\nPencatatan login baru berjalan sejak **${tgl(mulaiCatatan())}**: siswa yang login sebelum tanggal itu tanpa ikut ujian tidak punya catatan, jadi bisa ikut terhapus. Pastikan nama-nama di bawah memang tidak dipakai.\n\nTidak yakin? Pilih "Pindahkan ke Sampah" saja.`, daftar: daftarNama(arr), ketik: 'HAPUS', teksYa: `Hapus Permanen ${arr.length} Akun` }))) return;
    M.sibuk = true; let r = null;
    try { r = await api_('hapusSiswaTidakAktif', { siswaIds: JSON.stringify(arr.map(s => s.id)) }); }
    catch (e) { M.sibuk = false; await Dialog.info({ judul: 'Gagal Menghapus', tipe: 'danger', pesan: e.message }); return; }
    M.sibuk = false; M.pilih.clear(); await laporTolak(r, 'dihapus'); toast(`${r.count} akun dihapus permanen.`, 'success');
    await segarkanTabel(); await muat(); gambar();
  }
  async function kembalikan(ids, semuaTanpaFilter) {
    if (M.sibuk || !ids.length) return;
    const arr = M.siswa.filter(s => ids.indexOf(String(s.id)) >= 0);
    if (!(await Dialog.konfirmasi({ judul: 'Kembalikan Akun?', tipe: 'success', ikon: 'fa-rotate-left',
      pesan: arr.length === 1 ? `Akun **${arr[0].nama}** (${kelasDari(arr[0])}) kembali tampil di Data Siswa dan semua menu, dengan data yang sama seperti sebelum dibuang.`
        : `**${arr.length} akun** kembali tampil di Data Siswa dan semua menu, dengan data yang sama seperti sebelum dibuang.`, daftar: arr.length > 1 ? daftarNama(arr) : [], teksYa: arr.length === 1 ? 'Ya, Kembalikan' : `Ya, Kembalikan ${arr.length} Akun` }))) return;
    M.sibuk = true; let r = null;
    try { r = await api_('kembalikanSiswa', semuaTanpaFilter ? { semua: true } : { siswaIds: JSON.stringify(ids) }); }
    catch (e) { M.sibuk = false; await Dialog.info({ judul: 'Gagal Mengembalikan', tipe: 'danger', pesan: e.message }); return; }
    M.sibuk = false; ids.forEach(i => M.pilih.delete(i)); await laporTolak(r, 'dikembalikan');
    if (r.count) toast(`${r.count} akun dikembalikan.`, 'success');
    await segarkanTabel(); await muat(); gambar();
  }
  async function hapusPermanen(ids) {
    if (M.sibuk || !ids.length) return;
    const arr = M.siswa.filter(s => ids.indexOf(String(s.id)) >= 0);
    if (!(await Dialog.konfirmasi({ judul: 'Hapus Permanen?', tipe: 'danger', ikon: 'fa-trash-can', pesan: `Akun **${arr[0] ? arr[0].nama : ''}** dihapus PERMANEN dari Sampah dan tidak bisa dikembalikan.`, teksYa: 'Hapus Permanen' }))) return;
    M.sibuk = true;
    try { const r = await api_('hapusPermanenSiswa', { siswaIds: JSON.stringify(ids) }); toast(`${r.count} akun dihapus permanen.`, 'success'); }
    catch (e) { toast('Gagal menghapus: ' + e.message, 'error'); } finally { M.sibuk = false; }
    ids.forEach(i => M.pilih.delete(i)); await muat(); gambar();
  }
  async function kosongkan() {
    if (M.sibuk || !M.siswa.length) return;
    if (!(await Dialog.konfirmasi({ judul: 'Kosongkan Sampah?', tipe: 'danger', ikon: 'fa-fire',
      pesan: `Seluruh **${M.siswa.length} akun** di Sampah dihapus PERMANEN dan tidak bisa dikembalikan.`, ketik: 'KOSONGKAN', teksYa: 'Kosongkan Sampah' }))) return;
    M.sibuk = true;
    try { const r = await api_('hapusPermanenSiswa', { semua: true }); toast(`${r.count} akun dihapus permanen.`, 'success'); }
    catch (e) { toast('Gagal mengosongkan: ' + e.message, 'error'); } finally { M.sibuk = false; }
    M.pilih.clear(); await muat(); gambar();
  }

  window.SampahSiswa = { satu, lencana, bukaBersih: () => buka('bersih'), bukaSampah: () => buka('sampah'), tutup };

  // ---------------------------------------------------------------- tombol di toolbar Data Siswa (ikut gaya tombol mewah berikon berwarna)
  function pasang() {
    // Dipasang di toolbar panel "Daftar Siswa" (selalu terlihat), tepat setelah tombol Buka Blokir Tidak Ikut.
    const ref = $('btn-buka-blokir-tidak-ikut') || $('btn-blokir-tidak-ikut');
    const bar = ref ? ref.parentNode : document.querySelector('#daftar-siswa') && document.querySelector('#tab-siswa .sw-panel:last-of-type .toolbar-actions');
    if (!bar) return;
    const buat = (id, tema, ikon, teks, judul, fn) => {
      if ($(id)) return null;
      const b = document.createElement('button');
      b.type = 'button'; b.id = id; b.className = 'secondary small mw mw-' + tema; b.dataset.mw = '1'; b.title = judul;
      b.innerHTML = `<i class="fa-solid ${ikon}"></i> ${teks}`; b.addEventListener('click', fn); return b;
    };
    const a = buat('btn-bersih-siswa', 'bersih', 'fa-broom', 'Bersihkan Akun', 'Temukan akun yang tidak pernah aktif (belum pernah login & ikut ujian), lalu pindahkan ke Sampah atau hapus permanen.', () => buka('bersih'));
    const s = buat('btn-sampah-siswa', 'sampah', 'fa-trash-can-arrow-up', 'Sampah', 'Akun siswa yang disembunyikan. Kembalikan satu per satu atau masal.', () => buka('sampah'));
    [a, s].filter(Boolean).reverse().forEach(el => { if (ref && ref.parentNode === bar) ref.insertAdjacentElement('afterend', el); else bar.appendChild(el); });
    lencana(jumlahSampah || (window.state && state.guru && state.guru.jumlahSampah) || 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
