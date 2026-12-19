/* ============================================================================
   DATA SISWA > ARSIP KELAS  (v43z174)
   Tiga fitur dalam satu jendela (tombol "Arsip Kelas" di toolbar Data Siswa):
   1. ARSIPKAN KELAS  : kelas diganti nama menjadi "[Arsip 2026/2027] 9A", akun diblokir otomatis,
                        dan ada tombol Kembalikan. Nilai tetap tersimpan dan bisa ditelusuri.
   2. PAKET ARSIP     : ZIP per kelas atau per angkatan (tahun arsip): daftar siswa TANPA password,
                        nilai semua ujian (Excel + CSV), dan rekap PDF.
   3. HAPUS PERMANEN  : hanya untuk kelas arsip. Syarat: paket arsip sudah diunduh, mengetik nama kelas
                        dan HAPUS, serta memilih "akun saja" atau "akun beserta nilai".
   ATURAN
   * Memakai aksi server yang sudah ada (getDaftarSiswa, updateSiswa, getDaftarUjian,
     getRekapNilai, hapusNilaiSiswa, hapusKelas). Code.gs TIDAK diubah.
   * v43z351: Arsipkan dan Kembalikan juga memindahkan kelas akun yang ada di SAMPAH (aksi server ubahKelasSampah, wajib deploy ulang cbt-api).
     Dibatasi pada kelas yang masih punya siswa aktif (daftar kelas dibuat dari siswa aktif).
   * v43z352: Hapus Permanen kelas arsip juga menghapus akun di SAMPAH yang kelasnya sama (aksi hapusKelas; wajib deploy ulang cbt-api). Jumlahnya ditampilkan di jendela konfirmasi.
   * Tombol lama "Hapus Kelas Ini" kini hanya berlaku untuk kelas arsip.
   * Siswa yang SUDAH diblokir sebelum diarsipkan tidak diubah blokirnya, sehingga saat Kembalikan
     mereka tetap diblokir seperti semula. Hanya blokir buatan arsip (alasan diawali "[ARSIP]") yang dibuka.
   * Kembalikan ditolak bila kelas asalnya sekarang sudah berisi siswa (tidak ada pencampuran diam-diam).
   Dimuat SETELAH app.js dan naik-kelas.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.ArsipKelas) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const PARALEL = 4;
  const PENANDA = '[ARSIP]';
  const KUNCI_PAKET = 'ak_paket_v1';
  const urut = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const RE_ARSIP = /^\[Arsip\s+([^\]]+?)\]\s*(.*)$/i;
  // v43z351: pindahkan kelas akun di Sampah (server). Mengembalikan { ok, count, error }.
  async function kelasSampah(perubahan) {
    if (!perubahan.length) return { ok: true, count: 0 };
    try { const r = await api('ubahKelasSampah', { perubahan: JSON.stringify(perubahan) }); return r && r.ok ? { ok: true, count: r.count || 0 } : { ok: false, error: (r && r.error) || 'Gagal memperbarui kelas akun di Sampah.' }; }
    catch (e) { return { ok: false, error: (e && e.message) || String(e) }; }
  }

  const M = { siswa: [], aktif: [], arsip: [], centang: new Set(), tahun: '', sibuk: false, memuat: false, galat: '' };
  let modal = null, sebelumFokus = null;

  // ---------------------------------------------------------------- nama kelas arsip
  function tahunAjaranDefault() {
    const d = new Date(), y = d.getFullYear();
    return d.getMonth() >= 8 ? `${y}/${y + 1}` : `${y - 1}/${y}`; // Jan-Agu: tahun ajaran yang baru berakhir; Sep-Des: yang sedang berjalan
  }
  const bacaArsip = (kelas) => { const m = String(kelas == null ? '' : kelas).trim().match(RE_ARSIP); return m ? { label: m[1].trim(), asal: m[2].trim() } : null; };
  const namaArsip = (label, asal) => `[Arsip ${label}] ${asal}`;
  const tahunValid = (t) => /^\d{4}\/\d{4}$/.test(String(t).trim()) && Number(String(t).split('/')[1]) === Number(String(t).split('/')[0]) + 1;
  const kunciKelas = (k) => normKelas_(k);
  const amanBerkas = (t) => String(t).replace(/[\\/:*?"<>|\[\]]+/g, '-').replace(/\s+/g, '_').replace(/^-+|-+$/g, '') || 'kelas';
  const tgl = () => new Date().toISOString().slice(0, 10);

  // Catatan "paket sudah diunduh" disimpan di peramban ini (per nama kelas arsip + jumlah siswa saat diunduh).
  function bacaPaket() { try { return JSON.parse(localStorage.getItem(KUNCI_PAKET) || '{}') || {}; } catch (e) { return {}; } }
  function catatPaket(kelasArr, jumlahPer) {
    try { const o = bacaPaket(); kelasArr.forEach(k => { o[kunciKelas(k)] = { waktu: new Date().toISOString(), jumlah: jumlahPer[k] || 0 }; }); localStorage.setItem(KUNCI_PAKET, JSON.stringify(o)); } catch (e) { }
  }
  function paketSiap(raw, jumlah) { const c = bacaPaket()[kunciKelas(raw)]; return !!c && Number(c.jumlah) === Number(jumlah); }

  // ---------------------------------------------------------------- data
  async function muat() {
    M.memuat = true; M.galat = '';
    try {
      const res = await api('getDaftarSiswa', { tanpaFoto: true });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal memuat daftar siswa.');
      M.siswa = res.data || [];
      bangunGrup();
      return true;
    } catch (e) { M.galat = (e && e.message) || 'Gagal memuat data.'; M.siswa = []; M.aktif = []; M.arsip = []; return false; }
    finally { M.memuat = false; }
  }
  function bangunGrup() {
    const aktif = new Map(), arsip = new Map();
    M.siswa.forEach(s => {
      const raw = String(s.kelas == null ? '' : s.kelas).trim();
      const a = bacaArsip(raw);
      if (a) {
        if (!arsip.has(raw)) arsip.set(raw, { raw, label: a.label, asal: a.asal, siswa: [] });
        arsip.get(raw).siswa.push(s);
      } else {
        const k = kunciKelas(raw);
        if (!aktif.has(k)) aktif.set(k, { key: k, hitung: new Map(), siswa: [] });
        const g = aktif.get(k); g.hitung.set(raw, (g.hitung.get(raw) || 0) + 1); g.siswa.push(s);
      }
    });
    M.aktif = [...aktif.values()].map(g => ({ key: g.key, tampil: [...g.hitung.entries()].sort((x, y) => y[1] - x[1])[0][0], siswa: g.siswa, jumlah: g.siswa.length }))
      .filter(g => g.tampil && g.key !== 'tanpa kelas').sort((a, b) => urut(a.tampil, b.tampil));
    M.arsip = [...arsip.values()].map(g => Object.assign(g, { jumlah: g.siswa.length })).sort((a, b) => urut(b.label, a.label) || urut(a.asal, b.asal));
    [...M.centang].forEach(k => { if (!M.aktif.some(g => g.key === k)) M.centang.delete(k); });
  }

  // ---------------------------------------------------------------- bantu
  function tampilProses(judul, satuan) {
    const el = document.createElement('div');
    el.className = 'nk-backdrop nk-proses ak-proses';
    el.innerHTML = `<div class="nk-kartu nk-kecil" role="status" aria-live="polite">
      <span class="nk-medali"><i class="fa-solid fa-gear fa-spin"></i></span>
      <h3>${esc(judul)}</h3><p class="nk-sub" id="ak-p-teks">Mohon tunggu, jangan tutup halaman ini…</p>
      <div class="nk-bar"><i id="ak-p-bar" style="width:0%"></i></div></div>`;
    document.body.appendChild(el);
    return {
      set(n, total, ket) { const t = el.querySelector('#ak-p-teks'), b = el.querySelector('#ak-p-bar'); if (t) t.textContent = (ket ? ket + ' · ' : '') + n + ' dari ' + total + ' ' + (satuan || 'item'); if (b) b.style.width = Math.round(n / Math.max(total, 1) * 100) + '%'; },
      teks(x) { const t = el.querySelector('#ak-p-teks'); if (t) t.textContent = x; },
      tutup() { el.remove(); }
    };
  }
  async function antre(daftar, kerja, p, ket) {
    let i = 0, selesai = 0; const gagal = [];
    if (p) p.set(0, daftar.length, ket);
    const pekerja = async () => {
      while (i < daftar.length) {
        const t = daftar[i++];
        try { const r = await kerja(t); if (!r || !r.ok) gagal.push({ t, err: (r && r.error) || 'Gagal' }); }
        catch (e) { gagal.push({ t, err: (e && e.message) || String(e) }); }
        selesai++; if (p) p.set(selesai, daftar.length, ket);
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALEL, daftar.length) }, pekerja));
    return gagal;
  }
  const segarkanTabel = async () => { try { await Guru.muatDaftarSiswa(); } catch (e) { } };

  // ---------------------------------------------------------------- jendela utama
  function bangun() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'ak-modal'; modal.className = 'nk-backdrop';
    modal.innerHTML = `
      <div class="nk-kartu" role="dialog" aria-modal="true" aria-labelledby="ak-judul">
        <header class="nk-kepala">
          <span class="nk-medali" aria-hidden="true"><i class="fa-solid fa-box-archive"></i></span>
          <div class="nk-kepala-teks"><h3 id="ak-judul">Arsip Kelas</h3><p class="nk-sub">Simpan kelas lama sebagai arsip (nama dan nilai tetap bisa ditelusuri), unduh Paket Arsip, lalu hapus permanen bila sudah aman.</p></div>
          <button type="button" class="nk-tutup" data-ak="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="nk-badan" id="ak-badan"></div>
        <footer class="nk-kaki"><div class="nk-total" id="ak-total"></div>
          <div class="nk-kaki-aksi"><button type="button" class="nk-btn nk-ghost" data-ak="tutup">Tutup</button></div></footer>
      </div>`;
    document.body.appendChild(modal);
    let mulaiDiLatar = false;
    modal.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && mulaiDiLatar) { ArsipKelas.tutup(); return; }
      const b = e.target.closest('[data-ak]'); if (!b || b.disabled) return;
      const a = b.dataset.ak, v = b.dataset.akVal != null ? decodeURIComponent(b.dataset.akVal) : '';
      if (a === 'tutup') ArsipKelas.tutup();
      else if (a === 'arsipkan') ArsipKelas.arsipkan();
      else if (a === 'paket-kelas') ArsipKelas.unduhPaket([v]);
      else if (a === 'paket-tahun') ArsipKelas.unduhPaket(M.arsip.filter(g => g.label === v).map(g => g.raw));
      else if (a === 'kembalikan') ArsipKelas.kembalikan(v);
      else if (a === 'hapus') ArsipKelas.bukaHapus(v);
      else if (a === 'segarkan') ArsipKelas.segarkan();
    });
    modal.addEventListener('change', (e) => {
      const c = e.target.closest('[data-ak-cek]'); if (!c) return;
      const k = decodeURIComponent(c.dataset.akCek);
      if (c.checked) M.centang.add(k); else M.centang.delete(k);
      gambarRingkas();
    });
    modal.addEventListener('input', (e) => {
      if (e.target.id === 'ak-tahun') { M.tahun = e.target.value; gambarRingkas(); }
    });
  }
  const onKey = (e) => {
    if (e.key !== 'Escape' || !modal) return;
    if ((typeof Dialog !== 'undefined' && Dialog._aktif) || M.sibuk || document.querySelector('.ak-hapus-bd')) return;
    e.preventDefault(); ArsipKelas.tutup();
  };

  function gambar() {
    if (!modal) return;
    const badan = $('ak-badan');
    if (M.memuat) { badan.innerHTML = '<div class="nk-kosong"><i class="fa-solid fa-spinner fa-spin"></i><p>Memuat data siswa…</p></div>'; gambarRingkas(); return; }
    if (M.galat) { badan.innerHTML = `<div class="nk-kosong"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(M.galat)}</p><button type="button" class="nk-btn nk-ghost" data-ak="segarkan">Coba lagi</button></div>`; gambarRingkas(); return; }
    const paket = bacaPaket();
    const aktif = M.aktif.length ? M.aktif.map(g => {
      const k = encodeURIComponent(g.key);
      return `<label class="ak-baris ak-pilih"><input type="checkbox" data-ak-cek="${k}" ${M.centang.has(g.key) ? 'checked' : ''}>
        <span class="ak-nama"><b>${esc(g.tampil)}</b><small>${g.jumlah} siswa</small></span></label>`;
    }).join('') : '<div class="nk-kosong-grup">Tidak ada kelas aktif.</div>';

    const tahunList = [...new Set(M.arsip.map(g => g.label))];
    const arsip = M.arsip.length ? tahunList.map(t => {
      const grup = M.arsip.filter(g => g.label === t), jml = grup.reduce((a, g) => a + g.jumlah, 0);
      return `<div class="ak-angkatan">
        <div class="ak-angkatan-kepala"><span><i class="fa-solid fa-layer-group"></i> Arsip ${esc(t)} <small>· ${grup.length} kelas · ${jml} siswa</small></span>
          <button type="button" class="nk-btn nk-ghost ak-kecil" data-ak="paket-tahun" data-ak-val="${encodeURIComponent(t)}"><i class="fa-solid fa-file-zipper"></i> Paket Angkatan</button></div>
        ${grup.map(g => {
          const v = encodeURIComponent(g.raw), ok = paketSiap(g.raw, g.jumlah);
          return `<div class="ak-baris">
            <span class="ak-nama"><b>${esc(g.asal || g.raw)}</b><small>${g.jumlah} siswa · ${ok ? '<span class="ak-ok"><i class="fa-solid fa-check"></i> paket sudah diunduh</span>' : '<span class="ak-belum">paket belum diunduh</span>'}</small></span>
            <span class="ak-aksi">
              <button type="button" class="nk-btn nk-ghost ak-kecil" data-ak="paket-kelas" data-ak-val="${v}"><i class="fa-solid fa-file-zipper"></i> Paket Arsip</button>
              <button type="button" class="nk-btn nk-ghost ak-kecil" data-ak="kembalikan" data-ak-val="${v}"><i class="fa-solid fa-rotate-left"></i> Kembalikan</button>
              <button type="button" class="nk-btn ak-kecil ak-bahaya" data-ak="hapus" data-ak-val="${v}"><i class="fa-solid fa-trash-can"></i> Hapus Permanen</button>
            </span></div>`;
        }).join('')}</div>`;
    }).join('') : '<div class="nk-kosong-grup">Belum ada kelas arsip.</div>';

    if (!M.tahun) M.tahun = tahunAjaranDefault();
    badan.innerHTML = `
      <section class="nk-grup"><header class="nk-grup-kepala"><span class="nk-grup-judul"><i class="fa-solid fa-box-archive"></i> 1. Arsipkan Kelas</span><span class="nk-lencana">${M.aktif.length} kelas aktif</span></header>
        <div class="nk-grup-isi">
          <div class="nk-info"><i class="fa-solid fa-lightbulb"></i><div>Kelas yang dicentang diganti namanya menjadi <b>[Arsip tahun] nama kelas</b> dan akunnya <b>diblokir otomatis</b>. Nilai ujian tidak berubah. Urutan yang disarankan saat pergantian tahun: arsipkan kelas 9 lama dulu, baru <b>Naik Kelas</b>.</div></div>
          <label class="ak-tahun"><span>Tahun ajaran arsip</span><input type="text" id="ak-tahun" value="${esc(M.tahun)}" maxlength="9" placeholder="2026/2027" autocomplete="off"></label>
          ${aktif}
          <div class="ak-kanan"><button type="button" class="nk-btn nk-emas" id="ak-btn-arsip" data-ak="arsipkan"><i class="fa-solid fa-box-archive"></i> <span>Arsipkan</span></button></div>
        </div></section>
      <section class="nk-grup"><header class="nk-grup-kepala"><span class="nk-grup-judul"><i class="fa-solid fa-folder-closed"></i> 2. Kelas Arsip</span><span class="nk-lencana">${M.arsip.length} kelas</span></header>
        <div class="nk-grup-isi">${arsip}
          <div class="nk-info"><i class="fa-solid fa-circle-info"></i><div><b>Hapus Permanen</b> baru terbuka setelah Paket Arsip kelas itu diunduh di peramban ini. Password siswa <b>tidak</b> dimasukkan ke paket.</div></div></div></section>`;
    gambarRingkas();
  }
  function gambarRingkas() {
    if (!modal) return;
    const tot = $('ak-total'), btn = $('ak-btn-arsip');
    if (M.memuat || M.galat) { tot.textContent = ''; return; }
    const n = M.aktif.filter(g => M.centang.has(g.key)).reduce((a, g) => a + g.jumlah, 0);
    const tOk = tahunValid(M.tahun);
    tot.innerHTML = n ? `<strong>${n}</strong> siswa akan diarsipkan` : 'Centang kelas aktif yang akan diarsipkan.';
    if (btn) {
      btn.disabled = !n || !tOk;
      btn.title = !tOk ? 'Isi tahun ajaran dengan format 2026/2027.' : '';
      btn.querySelector('span').textContent = n ? `Arsipkan (${n} siswa)` : 'Arsipkan';
    }
  }

  // ---------------------------------------------------------------- 1. arsipkan / kembalikan
  async function arsipkan() {
    if (M.sibuk || M.memuat) return;
    const t = String(M.tahun).trim();
    if (!tahunValid(t)) { toast('Tahun ajaran harus berformat 2026/2027.', 'error'); return; }
    const pilih = M.aktif.filter(g => M.centang.has(g.key)); if (!pilih.length) return;
    const total = pilih.reduce((a, g) => a + g.jumlah, 0);
    const ok = await Dialog.konfirmasi({
      judul: 'Arsipkan Kelas Ini?', tipe: 'warning', ikon: 'fa-box-archive',
      pesan: `**${total} siswa** dari **${pilih.length} kelas** akan diarsipkan untuk tahun ajaran **${t}**.\n\nNama kelas menjadi **[Arsip ${t}] nama kelas** dan akun siswa **diblokir otomatis** (tidak bisa login). Nilai tidak dihapus. Anda bisa mengembalikannya kapan saja lewat tombol **Kembalikan**.`,
      daftar: pilih.map(g => `${g.tampil} → ${namaArsip(t, g.tampil)} (${g.jumlah} siswa)`), teksYa: `Ya, Arsipkan ${total} Siswa`
    });
    if (!ok) return;
    const sekarang = new Date().toISOString();
    const tugas = [];
    pilih.forEach(g => g.siswa.forEach(s => {
      const data = { id: s.id, kelas: namaArsip(t, g.tampil) };
      if (!s.blokir) { data.blokir = 'ya'; data.blokir_alasan = `${PENANDA} Kelas ${g.tampil} diarsipkan (tahun ajaran ${t}).`; data.blokir_sejak = sekarang; data.blokir_massal = ''; }
      tugas.push({ s, data, dari: g.tampil });
    }));
    M.sibuk = true; const p = tampilProses('Mengarsipkan kelas…', 'siswa'); let gagal = [], rs = { ok: true, count: 0 };
    try {
      // v43z351: akun di Sampah pada kelas yang sama dipindah LEBIH DULU (satu permintaan). Gagal = akun aktif belum disentuh.
      rs = await kelasSampah(pilih.map(g => ({ dari: g.tampil, ke: namaArsip(t, g.tampil), arsip: `${PENANDA} Kelas ${g.tampil} diarsipkan (tahun ajaran ${t}).` })));
      if (rs.ok) gagal = await antre(tugas, (x) => api('updateSiswa', { siswa: JSON.stringify(x.data) }), p);
    }
    finally { p.tutup(); M.sibuk = false; }
    await segarkanTabel(); await muat(); gambar();
    if (!rs.ok) { await Dialog.info({ judul: 'Akun di Sampah Belum Bisa Diperbarui', tipe: 'warning', pesan: `Kelas akun di **Sampah** gagal diperbarui, sehingga **tidak ada akun aktif yang diarsipkan**. Pastikan fungsi **cbt-api** sudah versi terbaru, lalu coba lagi.\n\nPenyebab: ${rs.error}` }); return; }
    if (!gagal.length) { M.centang.clear(); gambar(); toast(`${tugas.length} siswa berhasil diarsipkan.` + (rs.count ? ` ${rs.count} akun di Sampah ikut diarsipkan.` : ''), 'success'); return; }
    await Dialog.info({ judul: 'Sebagian Belum Berhasil', tipe: 'warning', pesan: `**${gagal.length} siswa** gagal diarsipkan. Yang sudah berhasil tetap aman. Centang lagi kelas yang masih tersisa lalu ulangi.`, daftar: gagal.slice(0, 15).map(g => `${g.t.s.nama} (${g.t.dari}) — ${g.err}`) });
  }

  async function kembalikan(raw) {
    if (M.sibuk || M.memuat) return;
    const g = M.arsip.find(x => x.raw === raw); if (!g) return;
    const asal = g.asal; if (!asal) { toast('Nama kelas asal tidak terbaca dari nama arsip.', 'error'); return; }
    const bentrok = M.aktif.find(x => x.key === kunciKelas(asal));
    if (bentrok) {
      await Dialog.info({ judul: 'Kelas Asal Sudah Berisi Siswa', tipe: 'warning', pesan: `Kelas **${asal}** sekarang sudah berisi **${bentrok.jumlah} siswa**, sehingga arsip ini tidak dikembalikan agar tidak tercampur.\n\nArsipkan atau pindahkan kelas **${asal}** yang sekarang lebih dulu, lalu coba lagi.` });
      return;
    }
    const ok = await Dialog.konfirmasi({ judul: 'Kembalikan Kelas?', tipe: 'success', ikon: 'fa-rotate-left',
      pesan: `**${g.jumlah} siswa** dikembalikan ke kelas **${asal}**. Akun yang diblokir oleh arsip akan **dibuka**; akun yang sudah diblokir sebelum diarsipkan tetap diblokir.`, teksYa: 'Ya, Kembalikan' });
    if (!ok) return;
    M.sibuk = true; const p = tampilProses('Mengembalikan kelas…', 'siswa'); let gagal = [], rs = { ok: true, count: 0 };
    try {
      rs = await kelasSampah([{ dari: g.raw, ke: asal, bukaArsip: true }]);   // v43z351: akun di Sampah dengan kelas arsip yang sama ikut kembali (blokir buatan arsip dibuka)
      if (rs.ok) gagal = await antre(g.siswa, (s) => {
        const data = { id: s.id, kelas: asal };
        if (s.blokir && String(s.blokirAlasan || '').indexOf(PENANDA) === 0) { data.blokir = ''; data.blokir_alasan = ''; data.blokir_sejak = ''; data.blokir_massal = ''; }
        return api('updateSiswa', { siswa: JSON.stringify(data) });
      }, p);
    } finally { p.tutup(); M.sibuk = false; }
    await segarkanTabel(); await muat(); gambar();
    if (!rs.ok) { await Dialog.info({ judul: 'Akun di Sampah Belum Bisa Dikembalikan', tipe: 'warning', pesan: `Kelas akun di **Sampah** gagal dikembalikan, sehingga **tidak ada akun aktif yang dikembalikan**. Pastikan fungsi **cbt-api** sudah versi terbaru, lalu coba lagi.\n\nPenyebab: ${rs.error}` }); return; }
    if (!gagal.length) toast(`Kelas ${asal} dikembalikan (${g.jumlah} siswa).` + (rs.count ? ` ${rs.count} akun di Sampah ikut dikembalikan.` : ''), 'success');
    else await Dialog.info({ judul: 'Sebagian Belum Berhasil', tipe: 'warning', pesan: `**${gagal.length} siswa** gagal dikembalikan. Tekan **Kembalikan** lagi untuk mengulang sisanya.`, daftar: gagal.slice(0, 15).map(x => `${x.t.nama} — ${x.err}`) });
  }

  // ---------------------------------------------------------------- 2. paket arsip
  async function kumpulData(kelasArr, p) {
    const set = new Set(kelasArr);
    const siswa = M.siswa.filter(s => set.has(String(s.kelas == null ? '' : s.kelas).trim()));
    const ids = new Set(siswa.map(s => String(s.id)));
    const peta = new Map(siswa.map(s => [String(s.id), s]));
    const ru = await api('getDaftarUjian', {});
    if (!ru || !ru.ok) throw new Error((ru && ru.error) || 'Gagal memuat daftar ujian.');
    const ujian = ru.data || [], nilai = [];
    const gagal = await antre(ujian, async (u) => {
      const r = await api('getRekapNilai', { ujianId: u.id });
      if (!r || !r.ok) return r;
      (r.data || []).filter(x => ids.has(String(x.siswaId))).forEach(x => {
        const s = peta.get(String(x.siswaId)); const a = bacaArsip(s.kelas) || { label: '', asal: s.kelas };
        nilai.push({ sesiId: x.sesiId, siswaId: x.siswaId, tahun: a.label, kelas: a.asal, nama: s.nama, nisn: s.nisn || '', username: s.username, ujianId: u.id, ujian: u.judul || '', kategori: u.kategori || '',
          nilai: x.nilai === '' || x.nilai == null ? '' : Number(x.nilai), lulus: x.lulus, pelanggaran: x.pelanggaran, status: x.status, mulai: x.mulai || '', selesai: x.selesai || '' });
      });
      return { ok: true };
    }, p, 'Membaca nilai');
    // Arsip yang tidak lengkap lebih berbahaya daripada tidak ada arsip: batalkan bila ada ujian yang gagal dibaca.
    if (gagal.length) throw new Error(`Nilai dari ${gagal.length} ujian gagal dibaca (${gagal[0].t.judul || gagal[0].t.id}: ${gagal[0].err}). Paket tidak dibuat agar arsip tidak kurang.`);
    nilai.sort((a, b) => urut(a.kelas, b.kelas) || urut(a.nama, b.nama) || urut(a.ujian, b.ujian));
    return { siswa, nilai, ujian };
  }

  function csvSel(v) {
    if (v == null) return '""';
    let t = String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; // cegah rumus tersembunyi bila dibuka di Excel
    return '"' + t.replace(/"/g, '""') + '"';
  }
  const bikinCsv = (kepala, baris) => '\ufeff' + [kepala.map(csvSel).join(',')].concat(baris.map(r => r.map(csvSel).join(','))).join('\r\n');
  const fmtNilai = (n) => (n === '' || n == null) ? '' : (Math.round(Number(n) * 100) / 100);

  function susunTabel(D) {
    const siswaKepala = ['Tahun Arsip', 'Kelas Asal', 'Nama', 'NISN', 'Username', 'Jenis Kelamin', 'Tempat Lahir', 'Tanggal Lahir'];
    const siswaBaris = D.siswa.map(s => { const a = bacaArsip(s.kelas) || { label: '', asal: s.kelas }; return [a.label, a.asal, s.nama, s.nisn || '', s.username, s.jenis_kelamin || '', s.tempat_lahir || '', (typeof Anbk !== 'undefined' && s.tanggal_lahir) ? Anbk.isoTgl(s.tanggal_lahir) : (s.tanggal_lahir || '')]; })
      .sort((a, b) => urut(a[1], b[1]) || urut(a[2], b[2]));
    const nilaiKepala = ['Tahun Arsip', 'Kelas Asal', 'Nama', 'NISN', 'Username', 'Ujian', 'Kategori', 'Nilai', 'Lulus', 'Pelanggaran', 'Status', 'Mulai', 'Selesai'];
    const nilaiBaris = D.nilai.map(x => [x.tahun, x.kelas, x.nama, x.nisn, x.username, x.ujian, x.kategori, fmtNilai(x.nilai), x.lulus, x.pelanggaran, x.status, x.mulai, x.selesai]);
    // rekap per ujian
    const per = new Map();
    D.nilai.forEach(x => { const k = x.kelas + '\u0001' + x.ujian; if (!per.has(k)) per.set(k, { kelas: x.kelas, ujian: x.ujian, n: 0, jml: 0, min: null, maks: null, lulus: 0 });
      const o = per.get(k); o.n++; if (x.nilai !== '') { o.jml += x.nilai; o.min = o.min == null ? x.nilai : Math.min(o.min, x.nilai); o.maks = o.maks == null ? x.nilai : Math.max(o.maks, x.nilai); } if (String(x.lulus).toLowerCase() === 'true' || x.lulus === 'Lulus' || x.lulus === true) o.lulus++; });
    const rekapKepala = ['Kelas Asal', 'Ujian', 'Peserta', 'Rata-rata', 'Terendah', 'Tertinggi'];
    const rekapBaris = [...per.values()].sort((a, b) => urut(a.kelas, b.kelas) || urut(a.ujian, b.ujian)).map(o => [o.kelas, o.ujian, o.n, o.n ? fmtNilai(o.jml / o.n) : '', fmtNilai(o.min), fmtNilai(o.maks)]);
    return { siswaKepala, siswaBaris, nilaiKepala, nilaiBaris, rekapKepala, rekapBaris };
  }

  async function bikinPdf(D, T, judul) {
    await muatPustaka_('jspdf');
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    const L = 14, R = 196, H = 285; let y = 18;
    const baru = () => { doc.addPage(); y = 16; };
    const cek = (h) => { if (y + h > H) baru(); };
    const tulis = (t, ukuran, tebal) => { doc.setFont('helvetica', tebal ? 'bold' : 'normal'); doc.setFontSize(ukuran); cek(ukuran * 0.5); doc.text(String(t), L, y); y += ukuran * 0.5 + 1.5; };
    const pangkas = (t, lebar) => { t = String(t == null ? '' : t); while (t.length > 1 && doc.getTextWidth(t) > lebar - 1.5) t = t.slice(0, -1); return t; };
    const tabel = (kepala, baris, lebar, rata) => {
      const gambarBaris = (r, tebal) => { doc.setFont('helvetica', tebal ? 'bold' : 'normal'); doc.setFontSize(8.5); let x = L; r.forEach((c, i) => { const t = pangkas(c, lebar[i]); if (rata && rata[i] === 'r') doc.text(t, x + lebar[i] - 1, y, { align: 'right' }); else doc.text(t, x + 1, y); x += lebar[i]; }); y += 5; };
      cek(12); doc.setFillColor(238, 242, 250); doc.rect(L, y - 4, R - L, 6, 'F'); gambarBaris(kepala, true);
      baris.forEach(r => { if (y + 5 > H) { baru(); doc.setFillColor(238, 242, 250); doc.rect(L, y - 4, R - L, 6, 'F'); gambarBaris(kepala, true); } gambarBaris(r, false); });
      y += 3;
    };
    tulis('REKAP ARSIP KELAS', 16, true); tulis(judul, 11, false);
    tulis(`Dibuat: ${new Date().toLocaleString('id-ID')} · ${D.siswa.length} siswa · ${D.nilai.length} catatan nilai`, 9, false); y += 2;
    const kelasUnik = [...new Set(T.siswaBaris.map(r => r[1]))];
    kelasUnik.forEach(k => {
      cek(30); tulis(`Kelas ${k}`, 12, true);
      const rows = T.siswaBaris.filter(r => r[1] === k).map((r, i) => {
        const n = D.nilai.filter(x => x.kelas === k && x.nama === r[2] && x.username === r[4] && x.nilai !== '');
        const rata = n.length ? n.reduce((a, x) => a + x.nilai, 0) / n.length : '';
        return [String(i + 1), r[2], r[3], String(n.length), fmtNilai(rata) === '' ? '-' : String(fmtNilai(rata))];
      });
      tabel(['No', 'Nama', 'NISN', 'Ujian', 'Rata-rata'], rows, [10, 90, 36, 20, 26], ['l', 'l', 'l', 'r', 'r']);
    });
    cek(30); tulis('Ringkasan per ujian', 12, true);
    tabel(['Kelas', 'Ujian', 'Peserta', 'Rata-rata', 'Min', 'Maks'], T.rekapBaris.map(r => r.map(c => c === '' ? '-' : String(c))), [22, 82, 20, 22, 18, 18], ['l', 'l', 'r', 'r', 'r', 'r']);
    return doc.output('arraybuffer');
  }

  async function unduhPaket(kelasArr, tanpaUnduh) {
    if (M.sibuk || M.memuat) return false;
    kelasArr = (kelasArr || []).filter(Boolean); if (!kelasArr.length) return false;
    M.sibuk = true; const p = tampilProses('Menyiapkan Paket Arsip…', 'ujian'); let ok = false;
    try {
      await Promise.all([muatPustaka_('xlsx'), muatPustaka_('jszip')]);
      const D = await kumpulData(kelasArr, p);
      p.teks('Menyusun berkas…');
      const T = susunTabel(D);
      const labels = [...new Set(kelasArr.map(k => (bacaArsip(k) || {}).label).filter(Boolean))];
      const judul = kelasArr.length === 1 ? kelasArr[0] : `Angkatan ${labels.join(', ')} (${kelasArr.length} kelas)`;
      const wb = XLSX.utils.book_new();
      [['Siswa', T.siswaKepala, T.siswaBaris], ['Nilai', T.nilaiKepala, T.nilaiBaris], ['Rekap Ujian', T.rekapKepala, T.rekapBaris]].forEach(([n, k, b]) => {
        const ws = XLSX.utils.aoa_to_sheet([k].concat(b)); ws['!cols'] = k.map(h => ({ wch: Math.max(10, h.length + 2) })); XLSX.utils.book_append_sheet(wb, ws, n);
      });
      const xlsx = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const pdf = await bikinPdf(D, T, judul);
      const zip = new JSZip();
      zip.file('daftar-siswa.csv', bikinCsv(T.siswaKepala, T.siswaBaris));
      zip.file('nilai-semua-ujian.csv', bikinCsv(T.nilaiKepala, T.nilaiBaris));
      zip.file('paket-arsip.xlsx', xlsx);
      zip.file('rekap-arsip.pdf', pdf);
      zip.file('BACA-SAYA.txt', ['PAKET ARSIP KELAS', 'Isi: ' + judul, 'Dibuat: ' + new Date().toLocaleString('id-ID'), `Jumlah siswa: ${D.siswa.length}`, `Catatan nilai: ${D.nilai.length}`, `Ujian dibaca: ${D.ujian.length}`, '',
        'Password siswa SENGAJA tidak disertakan.', 'Hanya sesi ujian yang sudah selesai yang tercatat (sesi yang masih berlangsung tidak ikut).', 'Simpan berkas ini di tempat aman (mis. Drive sekolah) sebelum menghapus kelas.'].join('\r\n'));
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const jumlahPer = {}; kelasArr.forEach(k => { jumlahPer[k] = D.siswa.filter(s => String(s.kelas).trim() === k).length; });
      unduhBlobBerkas_(blob, `paket-arsip-${amanBerkas(kelasArr.length === 1 ? ((bacaArsip(kelasArr[0]) || {}).label || '') + '_' + ((bacaArsip(kelasArr[0]) || {}).asal || kelasArr[0]) : labels.join('_') + '-angkatan')}-${tgl()}.zip`);
      catatPaket(kelasArr, jumlahPer);
      toast(`Paket Arsip siap (${D.siswa.length} siswa, ${D.nilai.length} catatan nilai).`, 'success');
      ok = true;
    } catch (e) {
      await Dialog.info({ judul: 'Paket Arsip Gagal Dibuat', tipe: 'danger', pesan: (e && e.message) || String(e) });
    } finally { p.tutup(); M.sibuk = false; }
    if (modal) gambar();
    return ok;
  }

  // ---------------------------------------------------------------- 3. hapus permanen
  async function bukaHapus(raw) {
    if (!bacaArsip(raw)) { toast('Hapus Permanen hanya untuk kelas arsip. Arsipkan kelas ini lebih dulu.', 'error'); return; }
    if (!M.siswa.length || !M.arsip.length) await muat();
    const g = M.arsip.find(x => x.raw === raw);
    if (!g) { toast('Kelas arsip tidak ditemukan (mungkin sudah dihapus).', 'error'); return; }
    const bd = document.createElement('div');
    bd.className = 'nk-backdrop ak-hapus-bd'; bd.style.zIndex = 9700;
    bd.innerHTML = `<div class="nk-kartu nk-kecil ak-hapus" role="dialog" aria-modal="true" aria-labelledby="ak-h-judul">
      <span class="nk-medali ak-merah"><i class="fa-solid fa-trash-can"></i></span>
      <h3 id="ak-h-judul">Hapus Permanen Kelas Arsip</h3>
      <p class="nk-sub"><b>${esc(g.raw)}</b> · ${g.jumlah} siswa. Tindakan ini <b>tidak bisa dibatalkan</b>.</p>
      <div class="ak-syarat" id="ak-h-paket"></div>
      <div class="ak-syarat" id="ak-h-sampah"></div>
      <fieldset class="ak-opsi"><legend>Yang dihapus</legend>
        <label><input type="radio" name="ak-mode" value="akun" checked> <span><b>Akun saja</b><small>Nilai lama tetap tersimpan dan tampil sebagai “(tidak dikenal)”.</small></span></label>
        <label><input type="radio" name="ak-mode" value="nilai"> <span><b>Akun beserta nilai</b><small>Semua sesi ujian, bukti, dan hasil survei siswa ini ikut dihapus.</small></span></label>
      </fieldset>
      <label class="ak-isi"><span>Ketik nama kelas persis: <b>${esc(g.raw)}</b></span><input type="text" id="ak-h-nama" autocomplete="off" spellcheck="false" placeholder="${esc(g.raw)}"></label>
      <label class="ak-isi"><span>Lalu ketik <b>HAPUS</b></span><input type="text" id="ak-h-kata" autocomplete="off" spellcheck="false" placeholder="HAPUS"></label>
      <div class="nk-kaki-aksi ak-tengah">
        <button type="button" class="nk-btn nk-ghost" data-h="batal">Batal</button>
        <button type="button" class="nk-btn nk-ghost" data-h="paket"><i class="fa-solid fa-file-zipper"></i> Unduh Paket Arsip</button>
        <button type="button" class="nk-btn ak-bahaya" data-h="hapus" disabled><i class="fa-solid fa-trash-can"></i> Hapus Permanen</button>
      </div></div>`;
    document.body.appendChild(bd);
    const tutup = () => { document.removeEventListener('keydown', esc_, true); bd.remove(); };
    const esc_ = (e) => { if (e.key === 'Escape' && !M.sibuk) { e.preventDefault(); e.stopPropagation(); tutup(); } };
    document.addEventListener('keydown', esc_, true);
    const btnHapus = bd.querySelector('[data-h="hapus"]');
    const perbarui = () => {
      const ok = paketSiap(g.raw, g.jumlah);
      bd.querySelector('#ak-h-paket').innerHTML = ok
        ? '<span class="ak-ok"><i class="fa-solid fa-circle-check"></i> Paket Arsip sudah diunduh.</span>'
        : '<span class="ak-belum"><i class="fa-solid fa-circle-exclamation"></i> Paket Arsip belum diunduh (wajib sebelum menghapus).</span>';
      const nm = bd.querySelector('#ak-h-nama').value.trim().toLowerCase() === g.raw.toLowerCase();
      const kt = bd.querySelector('#ak-h-kata').value.trim().toUpperCase() === 'HAPUS';
      btnHapus.disabled = !(ok && nm && kt);
    };
    bd.addEventListener('input', perbarui);
    bd.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-h]'); if (!b || b.disabled) return;
      if (b.dataset.h === 'batal') tutup();
      else if (b.dataset.h === 'paket') { await unduhPaket([g.raw]); perbarui(); }
      else if (b.dataset.h === 'hapus') {
        const mode = (bd.querySelector('input[name="ak-mode"]:checked') || {}).value || 'akun';
        tutup(); await eksekusiHapus(g, mode);
      }
    });
    perbarui(); setTimeout(() => { const i = bd.querySelector('#ak-h-nama'); if (i) i.focus(); }, 30);
    // v43z352: akun di Sampah yang kelasnya sama ikut terhapus permanen; jumlahnya diberitahukan sebelum guru menyetujui.
    api('getSampahSiswa', {}).then((r) => {
      const el = bd.querySelector('#ak-h-sampah'); if (!el || !r || !r.ok) return;
      const n = (r.data || []).filter(s => s.kelas === g.raw).length;
      if (n) el.innerHTML = `<span class="ak-belum"><i class="fa-solid fa-triangle-exclamation"></i> ${n} akun di <b>Sampah</b> yang kelasnya sama ikut dihapus permanen (tidak ada di Paket Arsip).</span>`;
    }).catch(() => { });
  }

  async function eksekusiHapus(g, mode) {
    if (M.sibuk) return;
    M.sibuk = true; const p = tampilProses('Menghapus kelas arsip…', 'item');
    try {
      await muat();
      const sekarang = M.arsip.find(x => x.raw === g.raw);
      if (!sekarang) throw new Error('Kelas arsip sudah tidak ada.');
      if (!paketSiap(g.raw, sekarang.jumlah)) throw new Error('Jumlah siswa berubah sejak Paket Arsip diunduh. Unduh Paket Arsip lagi lalu ulangi.');
      let nHapusNilai = 0;
      if (mode === 'nilai') {
        const ids = new Set(sekarang.siswa.map(s => String(s.id)));
        const ru = await api('getDaftarUjian', {}); if (!ru || !ru.ok) throw new Error('Gagal memuat daftar ujian.');
        const sesi = [];
        const gagalBaca = await antre(ru.data || [], async (u) => { const r = await api('getRekapNilai', { ujianId: u.id }); if (!r || !r.ok) return r; (r.data || []).forEach(x => { if (ids.has(String(x.siswaId))) sesi.push(String(x.sesiId)); }); return { ok: true }; }, p, 'Mencari nilai');
        if (gagalBaca.length) throw new Error('Sebagian nilai gagal dibaca, penghapusan dibatalkan. Akun belum dihapus.');
        const potong = []; for (let i = 0; i < sesi.length; i += 200) potong.push(sesi.slice(i, i + 200));
        const gagalHapus = await antre(potong, (c) => api('hapusNilaiSiswa', { sesiIds: JSON.stringify(c) }), p, 'Menghapus nilai');
        if (gagalHapus.length) throw new Error('Sebagian nilai gagal dihapus. Akun belum dihapus; Anda bisa mengulang dengan aman.');
        nHapusNilai = sesi.length;
      }
      p.teks('Menghapus akun…');
      const r = await api('hapusKelas', { kelas: g.raw });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal menghapus akun.');
      try { const o = bacaPaket(); delete o[kunciKelas(g.raw)]; localStorage.setItem(KUNCI_PAKET, JSON.stringify(o)); } catch (e) { }
      toast(`Kelas arsip dihapus: ${r.count} akun` + (r.countSampah ? `, ${r.countSampah} akun di Sampah` : '') + (mode === 'nilai' ? `, ${nHapusNilai} catatan nilai.` : '.'), 'success');
    } catch (e) {
      p.tutup(); M.sibuk = false;
      await Dialog.info({ judul: 'Penghapusan Tidak Selesai', tipe: 'danger', pesan: (e && e.message) || String(e) });
      await segarkanTabel(); await muat(); if (modal) gambar(); return;
    }
    p.tutup(); M.sibuk = false;
    await segarkanTabel(); await muat(); if (modal) gambar();
  }

  // ---------------------------------------------------------------- publik
  const ArsipKelas = {
    async buka() {
      bangun(); sebelumFokus = document.activeElement;
      M.centang.clear(); M.tahun = M.tahun || tahunAjaranDefault();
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
    async segarkan() { M.memuat = true; gambar(); await muat(); gambar(); },
    arsipkan, kembalikan, bukaHapus, unduhPaket,
    adalahArsip: (k) => !!bacaArsip(k),
    // Dipakai Naik Kelas agar aturan arsip hanya ada di satu tempat.
    util: {
      PENANDA, bacaArsip, namaArsip, tahunValid, tahunAjaranDefault,
      payloadArsip(s, dari, tahun, waktu) {
        const d = { id: s.id, kelas: namaArsip(tahun, dari) };
        if (!s.blokir) { d.blokir = 'ya'; d.blokir_alasan = `${PENANDA} Kelas ${dari} diarsipkan (tahun ajaran ${tahun}).`; d.blokir_sejak = waktu || new Date().toISOString(); d.blokir_massal = ''; }
        return d;
      },
      payloadKembali(s, asal) {
        const d = { id: s.id, kelas: asal };
        if (s.blokir && String(s.blokirAlasan || '').indexOf(PENANDA) === 0) { d.blokir = ''; d.blokir_alasan = ''; d.blokir_sejak = ''; d.blokir_massal = ''; }
        return d;
      }
    }
  };
  window.ArsipKelas = ArsipKelas;

  // ---------------------------------------------------------------- pemasangan di toolbar Data Siswa
  function pasang() {
    const bar = document.querySelector('#tab-siswa .toolbar-actions');
    if (!bar || $('btn-arsip-kelas')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'btn-arsip-kelas'; b.className = 'violet small';
    b.title = 'Arsipkan kelas lama, unduh Paket Arsip, dan hapus permanen kelas arsip';
    b.innerHTML = '<i class="fa-solid fa-box-archive"></i> Arsip Kelas';
    b.addEventListener('click', () => ArsipKelas.buka());
    const ref = $('btn-naik-kelas');
    if (ref && ref.parentNode === bar) ref.insertAdjacentElement('afterend', b); else bar.appendChild(b);

    // "Hapus Kelas Ini" lama: kini hanya untuk kelas arsip.
    const lama = bar.querySelector('[onclick="Guru.hapusKelas()"]');
    if (lama) { lama.innerHTML = '<i class="fa-solid fa-trash-can"></i> Hapus Kelas Arsip'; lama.title = 'Hapus permanen kelas ARSIP yang dipilih di Filter Kelas (kelas aktif harus diarsipkan dulu)'; }
  }
  if (typeof Guru !== 'undefined') {
    Guru.hapusKelas = async function () {
      const sel = $('filter-kelas-siswa'), kelas = sel ? sel.value : '';
      if (!kelas) { toast('Pilih dulu kelas arsip yang mau dihapus lewat dropdown Filter Kelas.', 'error'); return; }
      if (!bacaArsip(kelas)) {
        await Dialog.info({ judul: 'Kelas Aktif Tidak Bisa Dihapus Langsung', tipe: 'warning', pesan: `Kelas **${kelas}** masih aktif. Agar nama dan nilai tetap bisa ditelusuri, **arsipkan** dulu lewat tombol **Arsip Kelas**, unduh Paket Arsip, lalu hapus permanen.` });
        return;
      }
      await ArsipKelas.bukaHapus(kelas);
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
