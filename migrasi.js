/* ============================================================================
   PENGATURAN > MIGRASI DATA (GAS -> Supabase)  (v43z200)
   Mengunggah file migrasi (.json) hasil menu "Migrasi ke Supabase" di Google Spreadsheet, langsung dari aplikasi (tanpa CMD).
   - Boleh SEMUA data sekaligus atau satu-satu (mis. hanya Hasil Ujian & Analisis Materi); beberapa file sekaligus juga boleh.
   - Sebelum menulis, data diperiksa. Bila sudah ada di Supabase muncul pop up: ditimpa / dilewati / batal.
     Dikenali dari ID, dan juga dari kunci alami supaya tidak ganda walau ID beda: siswa = username (lalu nama+kelas), ujian = token,
     hasil ujian = siswa+ujian. Rujukan antar data (siswa, ujian, hasil) otomatis disesuaikan ke data yang sudah ada.
   - Data lama yang ditimpa otomatis diunduh sebagai file cadangan. Data ditulis bertahap (aman untuk ribuan baris).
   - Data yang sudah di Supabase tidak dihapus; ujian berikutnya tinggal menambah data baru.
   Aksi server: migrasi (op peta/cek/ada/impor) -> wajib deploy ulang cbt-api. Dimuat SETELAH app.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.Migrasi) return;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => (typeof escapeHtml_ === 'function' ? escapeHtml_(String(t == null ? '' : t)) : String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const tunda = (ms) => new Promise((r) => setTimeout(r, ms));
  let sibuk = false;

  // Urutan impor = urutan ketergantungan (induk dulu)
  const URUT = ['siswa', 'fotoProfil', 'bankSoal', 'paketSurvei', 'ujian', 'sesi', 'survei', 'buktiOrek', 'log', 'riwayatLatihan', 'saran', 'pengumuman', 'config'];
  const NAMA = { siswa: 'Siswa', fotoProfil: 'Foto profil', bankSoal: 'Soal', paketSurvei: 'Paket survei', ujian: 'Ujian', sesi: 'Hasil ujian', survei: 'Jawaban survei', buktiOrek: 'Bukti orak-orik', log: 'Log pelanggaran', riwayatLatihan: 'Riwayat latihan', saran: 'Saran', pengumuman: 'Pengumuman', config: 'Pengaturan' };
  const GRUP = [
    { id: 'siswa', judul: 'Data Siswa', ket: 'Akun siswa (nama, kelas, NISN, username, password) dan foto profil.', ent: ['siswa', 'fotoProfil'] },
    { id: 'soal', judul: 'Bank Soal & Paket Survei', ket: 'Soal, kunci jawaban, pembahasan, dan paket Survei Karakter / Sulingjar.', ent: ['bankSoal', 'paketSurvei'] },
    { id: 'ujian', judul: 'Data Ujian', ket: 'Pengaturan ujian: token, jadwal, durasi, dan daftar soal.', ent: ['ujian'] },
    { id: 'hasil', judul: 'Hasil Ujian & Analisis Materi', ket: 'Nilai dan jawaban siswa. Rekap Nilai, Leaderboard, Perkembangan Siswa, dan Analisis Materi dihitung dari data ini.', ent: ['sesi', 'survei', 'buktiOrek'] },
    { id: 'log', judul: 'Log Pelanggaran', ket: 'Catatan pelanggaran anti-curang.', ent: ['log'] },
    { id: 'latihan', judul: 'Riwayat Latihan', ket: 'Nilai tiap percobaan latihan siswa.', ent: ['riwayatLatihan'] },
    { id: 'lain', judul: 'Pengumuman & Saran', ket: 'Pengumuman guru dan saran dari siswa.', ent: ['pengumuman', 'saran'] },
    { id: 'config', judul: 'Pengaturan Aplikasi', ket: 'Nama/logo aplikasi dan pengaturan token siswa / kunci perangkat.', ent: ['config'] }
  ];

  // ---------------------------------------------------------------- gaya
  function pasangGaya() {
    if ($('gaya-migrasi')) return;
    const s = document.createElement('style'); s.id = 'gaya-migrasi';
    s.textContent = `
      .mig-kartu{max-width:560px}
      .mig-daftar{display:flex;flex-direction:column;gap:8px;margin:12px 0;max-height:46vh;overflow:auto;text-align:left}
      .mig-baris{display:flex;gap:10px;align-items:flex-start;border:1px solid rgba(140,140,140,.35);border-radius:12px;padding:10px 12px;cursor:pointer}
      .mig-baris input{margin-top:3px;flex:none;width:18px;height:18px}
      .mig-baris b{display:block;font-size:14px}
      .mig-baris small{display:block;opacity:.75;line-height:1.35;margin-top:2px}
      .mig-baris .mig-jml{font-size:12px;opacity:.9;margin-top:4px}
      .mig-baris.mig-mati{opacity:.45;cursor:not-allowed}
      .mig-alat{display:flex;gap:12px;justify-content:flex-end;font-size:13px;margin-top:-4px}
      .mig-alat button{background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;padding:0;font-size:13px}
      .mig-bar{height:10px;border-radius:99px;background:rgba(140,140,140,.3);overflow:hidden;margin:14px 0 8px}
      .mig-bar>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c9a227,#e9c75a);transition:width .25s}
      .mig-teks{font-size:13px;opacity:.85;min-height:2.6em}
    `;
    document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- pembantu umum
  async function panggil(payload) {
    let err = 'permintaan gagal';
    for (let i = 0; i < 3; i++) {
      try {
        const r = await api('migrasi', payload);
        if (r && r.ok) return r;
        err = (r && r.error) || err;
        if (r && (r.authExpired || /Akses ditolak|Sesi/.test(err))) break;
        if (r && /tidak dikenal|Aksi tidak dikenal/i.test(err)) { err = 'Server belum diperbarui. Deploy ulang Edge Function cbt-api (npx supabase functions deploy cbt-api).'; break; }
      } catch (e) { err = (e && e.message) || String(e); }
      await tunda(900 * (i + 1));
    }
    throw new Error(err);
  }

  function potong(list, maksN, maksByte) {
    const hasil = []; let cur = [], byte = 0;
    for (const r of list) {
      const b = JSON.stringify(r).length;
      if (cur.length && (cur.length >= maksN || byte + b > maksByte)) { hasil.push(cur); cur = []; byte = 0; }
      cur.push(r); byte += b;
    }
    if (cur.length) hasil.push(cur);
    return hasil;
  }
  const ukuranPotong = (e) => (e === 'sesi' ? 120 : e === 'bankSoal' || e === 'siswa' || e === 'survei' ? 250 : 400);

  function unduhJson(data, nama) {
    try {
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return true;
    } catch (e) { return false; }
  }

  function labelRekam(e, r) {
    const t = (v, n) => String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 60);
    if (e === 'siswa') return `${t(r.nama)} (${t(r.kelas) || '-'})`;
    if (e === 'ujian') return t(r.judul) || t(r.token);
    if (e === 'bankSoal') return t(r.pertanyaan, 60) || t(r.id);
    if (e === 'paketSurvei') return `${t(r.kategori)} · ${t(r.jenis)}`;
    if (e === 'pengumuman') return t(r.judul);
    if (e === 'config') return t(r.id);
    if (e === 'fotoProfil') return 'Foto siswa ' + t(r.id);
    return t(r.id);
  }

  // ---------------------------------------------------------------- baca file
  async function bacaBerkas(daftarFile) {
    const gabung = { data: {}, rujukan: { guru: [], siswa: [], ujian: [], sesi: [] }, nama: [], dibuat: [] };
    const lihat = { guru: new Set(), siswa: new Set(), ujian: new Set(), sesi: new Set() };
    let sah = 0;
    for (const f of Array.from(daftarFile)) {
      let j = null;
      try { j = JSON.parse(await f.text()); } catch (e) { j = null; }
      if (!j || j.format !== 'cbt-migrasi' || !j.data || typeof j.data !== 'object') { toast(`"${f.name}" bukan file migrasi yang valid (dilewati).`, 'error'); continue; }
      sah++; gabung.nama.push(f.name); if (j.dibuat) gabung.dibuat.push(j.dibuat);
      URUT.forEach((e) => { if (Array.isArray(j.data[e]) && j.data[e].length) gabung.data[e] = (gabung.data[e] || []).concat(j.data[e]); });
      const r = j.rujukan || {};
      Object.keys(lihat).forEach((k) => (Array.isArray(r[k]) ? r[k] : []).forEach((x) => { const id = String(x && x.id); if (id && !lihat[k].has(id)) { lihat[k].add(id); gabung.rujukan[k].push(x); } }));
    }
    if (!sah) return null;
    // Pengaturan: baris Config GAS berbentuk {key, value} -> {id, value}
    if (gabung.data.config) gabung.data.config = gabung.data.config.map((r) => ({ id: String(r.id != null ? r.id : r.key), value: r.value })).filter((r) => r.id && r.id !== 'undefined');
    // Lengkapi rujukan dari data yang ada di file (bila file lama tidak memuat rujukan)
    const tambah = (k, x) => { const id = String(x && x.id); if (id && !lihat[k].has(id)) { lihat[k].add(id); gabung.rujukan[k].push(x); } };
    (gabung.data.siswa || []).forEach((r) => tambah('siswa', { id: r.id, username: r.username, nama: r.nama, kelas: r.kelas }));
    (gabung.data.ujian || []).forEach((r) => tambah('ujian', { id: r.id, token: r.token }));
    (gabung.data.sesi || []).forEach((r) => tambah('sesi', { id: r.id, siswa_id: r.siswa_id, ujian_id: r.ujian_id }));
    return gabung;
  }

  // ---------------------------------------------------------------- tampilan modal
  function modal(isiHtml, kelas) {
    const wrap = document.createElement('div'); wrap.className = 'dlg-backdrop';
    wrap.innerHTML = `<div class="dlg-card dlg-info mig-kartu ${kelas || ''}" role="dialog" aria-modal="true">${isiHtml}</div>`;
    document.body.appendChild(wrap);
    return wrap;
  }

  function dialogPilih(berkas) {
    return new Promise((resolve) => {
      const ada = (g) => g.ent.filter((e) => (berkas.data[e] || []).length);
      const baris = GRUP.map((g) => {
        const ents = ada(g);
        const rinci = ents.map((e) => `${NAMA[e]}: <b>${berkas.data[e].length.toLocaleString('id-ID')}</b>`).join(' · ');
        return `<label class="mig-baris${ents.length ? '' : ' mig-mati'}"><input type="checkbox" data-g="${g.id}" ${ents.length ? 'checked' : 'disabled'}>
          <span><b>${esc(g.judul)}</b><small>${esc(g.ket || '')}</small><span class="mig-jml">${ents.length ? rinci : 'Tidak ada di file ini'}</span></span></label>`;
      }).join('');
      const w = modal(`
        <div class="dlg-ikon"><i class="fa-solid fa-file-import"></i></div>
        <h3 class="dlg-judul">Pilih Data yang Diimpor</h3>
        <p class="dlg-pesan">File: <b>${esc(berkas.nama.join(', '))}</b>.<br>Centang data yang ingin dimasukkan ke Supabase. Pilih semua atau satu-satu; data yang sudah ada akan ditanyakan lebih dulu sebelum ditimpa.</p>
        <div class="mig-alat"><button type="button" data-p="semua">Pilih semua</button><button type="button" data-p="kosong">Kosongkan</button></div>
        <div class="mig-daftar">${baris}</div>
        <div class="dlg-aksi"><button type="button" class="dlg-btn dlg-batal" data-a="batal">Batal</button><button type="button" class="dlg-btn dlg-ya" data-a="ya">Lanjut: Periksa Data</button></div>`);
      const tutup = (v) => { document.removeEventListener('keydown', esk, true); w.remove(); resolve(v); };
      const esk = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); tutup(null); } };
      document.addEventListener('keydown', esk, true);
      w.addEventListener('click', (ev) => {
        const p = ev.target.closest('[data-p]');
        if (p) { w.querySelectorAll('input[data-g]:not(:disabled)').forEach((c) => { c.checked = p.dataset.p === 'semua'; }); return; }
        const a = ev.target.closest('[data-a]'); if (!a) return;
        if (a.dataset.a === 'batal') return tutup(null);
        const pilih = []; w.querySelectorAll('input[data-g]:checked').forEach((c) => { const g = GRUP.find((x) => x.id === c.dataset.g); ada(g).forEach((e) => pilih.push(e)); });
        if (!pilih.length) { toast('Pilih minimal satu jenis data.', 'error'); return; }
        tutup(URUT.filter((e) => pilih.includes(e)));
      });
    });
  }

  function layarProses(judul) {
    const w = modal(`
      <div class="dlg-ikon"><i class="fa-solid fa-gear fa-spin"></i></div>
      <h3 class="dlg-judul">${esc(judul)}</h3>
      <div class="mig-bar"><i></i></div>
      <p class="mig-teks">Menyiapkan...</p>
      <div class="dlg-aksi satu"><button type="button" class="dlg-btn dlg-batal" data-a="stop">Hentikan</button></div>`);
    const bar = w.querySelector('.mig-bar>i'), teks = w.querySelector('.mig-teks'), tombol = w.querySelector('[data-a=stop]');
    const o = { henti: false, set(t, persen) { teks.textContent = t; if (persen != null) bar.style.width = Math.max(0, Math.min(100, persen)) + '%'; }, tutup() { w.remove(); } };
    tombol.addEventListener('click', () => { o.henti = true; tombol.disabled = true; tombol.textContent = 'Menghentikan...'; });
    return o;
  }

  // ---------------------------------------------------------------- peta rujukan
  const ganti = (peta, v) => (v != null && v !== '' && peta[String(v)]) || v;
  function terapkanPeta(e, rec, P) {
    const c = Object.assign({}, rec);
    if (['ujian', 'bankSoal', 'paketSurvei', 'pengumuman'].includes(e)) c.guru_id = ganti(P.guru, c.guru_id);
    else if (e === 'sesi') { c.siswa_id = ganti(P.siswa, c.siswa_id); c.ujian_id = ganti(P.ujian, c.ujian_id); }
    else if (['survei', 'buktiOrek', 'log'].includes(e)) { c.sesi_id = ganti(P.sesi, c.sesi_id); c.siswa_id = ganti(P.siswa, c.siswa_id); c.ujian_id = ganti(P.ujian, c.ujian_id); }
    else if (e === 'riwayatLatihan') { c.siswa_id = ganti(P.siswa, c.siswa_id); c.ujian_id = ganti(P.ujian, c.ujian_id); }
    else if (e === 'saran') c.siswa_id = ganti(P.siswa, c.siswa_id);
    else if (e === 'fotoProfil') { c.id = ganti(P.siswa, c.id); c.thumb = c.thumb || ''; }
    return c;
  }
  function ringkasCek(e, r) {
    if (e === 'siswa') return { id: r.id, username: r.username, nama: r.nama, kelas: r.kelas };
    if (e === 'ujian') return { id: r.id, token: r.token };
    if (e === 'paketSurvei') return { id: r.id, guru_id: r.guru_id, kategori: r.kategori, jenis: r.jenis };
    if (e === 'sesi') return { id: r.id, siswa_id: r.siswa_id, ujian_id: r.ujian_id };
    return { id: r.id };
  }
  const kirimImpor = (e, r) => (e === 'fotoProfil' ? { id: r.id, thumb: r.thumb, waktu: r.waktu } : r);

  // ---------------------------------------------------------------- alur utama
  async function jalankan(daftarFile) {
    if (sibuk) return;
    if (typeof modeServerAktif === 'function' && !modeServerAktif()) {
      await Dialog.info({ judul: 'Butuh Mode Server', tipe: 'warning', pesan: 'Migrasi data hanya bisa dipakai saat aplikasi terhubung ke server Supabase. Hubungkan dulu aplikasi ke server, lalu coba lagi.' });
      return;
    }
    sibuk = true; let prog = null;
    const cadanganLama = {}; let ringkasHasil = null;
    try {
      const berkas = await bacaBerkas(daftarFile);
      if (!berkas) { toast('Tidak ada file migrasi yang valid. Gunakan file .json hasil menu "Migrasi ke Supabase" di Google Spreadsheet.', 'error'); return; }
      if (!URUT.some((e) => (berkas.data[e] || []).length)) { toast('File migrasi kosong.', 'error'); return; }
      const pilih = await dialogPilih(berkas);
      if (!pilih) return;

      // ---------- 1) PERIKSA
      prog = layarProses('Memeriksa Data');
      prog.set('Mencocokkan siswa, ujian, dan hasil dengan data yang sudah ada...', 3);
      const pet = await panggil({ op: 'peta', rujukan: JSON.stringify(berkas.rujukan) });
      const P = Object.assign({ guru: {}, siswa: {}, ujian: {}, sesi: {} }, pet.peta || {});
      const terpetakan = {}; // data yang sudah diganti rujukannya
      pilih.forEach((e) => { terpetakan[e] = (berkas.data[e] || []).filter((r) => r && r.id != null && String(r.id) !== '').map((r) => terapkanPeta(e, r, P)); });
      const stat = {}; let selesaiCek = 0; const totalCek = pilih.reduce((a, e) => a + terpetakan[e].length, 0) || 1;
      for (const e of pilih) {
        stat[e] = { total: terpetakan[e].length, sama: 0, contoh: [] };
        for (let mulaiIdx = 0; mulaiIdx < terpetakan[e].length; mulaiIdx += 500) {
          if (prog.henti) throw new Error('__henti__');
          const b = terpetakan[e].slice(mulaiIdx, mulaiIdx + 500);
          prog.set(`Memeriksa ${NAMA[e]}... (${selesaiCek.toLocaleString('id-ID')} / ${totalCek.toLocaleString('id-ID')})`, 5 + (selesaiCek / totalCek) * 90);
          const hasil = await panggil({ op: 'cek', entity: e, records: JSON.stringify(b.map((r) => ringkasCek(e, r))) });
          hasil.status.forEach((st, k) => { if (st === 'sama') { stat[e].sama++; if (stat[e].contoh.length < 4) stat[e].contoh.push(labelRekam(e, b[k])); } });
          selesaiCek += b.length;
        }
      }
      // peringatan data yatim: hasil ujian yang mengacu ke siswa/ujian/soal yang tidak ada di Supabase
      const peringatan = await periksaYatim(pilih, terpetakan, prog);
      prog.tutup(); prog = null;

      // ---------- 2) TANYA
      const totalBaru = pilih.reduce((a, e) => a + (stat[e].total - stat[e].sama), 0);
      const totalSama = pilih.reduce((a, e) => a + stat[e].sama, 0);
      const rincian = pilih.map((e) => [NAMA[e], stat[e].sama ? `${stat[e].sama.toLocaleString('id-ID')} sudah ada · ${(stat[e].total - stat[e].sama).toLocaleString('id-ID')} baru` : `${stat[e].total.toLocaleString('id-ID')} baru`]);
      const catat = peringatan.length ? '\n\n⚠ ' + peringatan.join('\n⚠ ') : '';
      let mode = 'lewati';
      if (totalSama > 0) {
        const contoh = []; pilih.forEach((e) => stat[e].contoh.slice(0, 2).forEach((c) => contoh.push(`${NAMA[e]}: ${c}`)));
        const timpa = await Dialog.konfirmasi({
          judul: 'Data Sudah Ada di Supabase', tipe: 'warning', ikon: 'fa-database',
          pesan: `**${totalSama.toLocaleString('id-ID')} data** dari file ini ternyata sudah ada di Supabase (dikenali dari ID, username / nama+kelas untuk siswa, token untuk ujian). **Timpa dengan data dari file migrasi?**\n\nData lama yang ditimpa otomatis diunduh sebagai file cadangan.` + catat,
          rincian, daftar: contoh.slice(0, 8), teksYa: 'Ya, Timpa Data Lama', teksBatal: 'Tidak, Jangan Timpa'
        });
        if (timpa) mode = 'timpa';
        else {
          if (totalBaru === 0) { await Dialog.info({ judul: 'Tidak Ada Data Baru', tipe: 'info', pesan: 'Semua data di file ini sudah ada di Supabase, jadi tidak ada yang ditambahkan. Tidak ada yang diubah.' }); return; }
          const lanjut = await Dialog.konfirmasi({
            judul: 'Tambahkan Data Baru Saja?', tipe: 'info', ikon: 'fa-circle-plus',
            pesan: `Data yang sudah ada **tidak diubah**. Hanya **${totalBaru.toLocaleString('id-ID')} data baru** yang ditambahkan.`, teksYa: 'Ya, Tambah yang Baru Saja', teksBatal: 'Batalkan Migrasi'
          });
          if (!lanjut) return;
        }
      } else {
        const ok = await Dialog.konfirmasi({
          judul: 'Mulai Migrasi?', tipe: 'info', ikon: 'fa-file-import',
          pesan: `Semua data ini belum ada di Supabase dan akan **ditambahkan**.` + catat, rincian, teksYa: 'Ya, Mulai Migrasi', teksBatal: 'Batal'
        });
        if (!ok) return;
      }

      // ---------- 3) IMPOR
      prog = layarProses('Memindahkan Data');
      const hasilEnt = {}; let selesai = 0; const total = pilih.reduce((a, e) => a + terpetakan[e].length, 0) || 1;
      let dihentikan = false, galat = '';
      outer:
      for (const e of pilih) {
        hasilEnt[e] = { baru: 0, ditimpa: 0, dilewati: 0 };
        const bagian = potong(terpetakan[e], ukuranPotong(e), 700000);
        for (const b of bagian) {
          if (prog.henti) { dihentikan = true; break outer; }
          prog.set(`${NAMA[e]}... (${selesai.toLocaleString('id-ID')} / ${total.toLocaleString('id-ID')})`, 2 + (selesai / total) * 96);
          try {
            const r = await panggil({ op: 'impor', entity: e, mode, records: JSON.stringify(b.map((x) => kirimImpor(e, x))) });
            hasilEnt[e].baru += r.baru || 0; hasilEnt[e].ditimpa += r.ditimpa || 0; hasilEnt[e].dilewati += r.dilewati || 0;
            if (r.lama && r.lama.length) (cadanganLama[e] = cadanganLama[e] || []).push(...r.lama);
          } catch (er) { galat = `${NAMA[e]}: ${er.message}`; break outer; }
          selesai += b.length;
        }
      }
      prog.tutup(); prog = null;
      ringkasHasil = { hasilEnt, dihentikan, galat, mode, pilih };
    } catch (e) {
      if (prog) { prog.tutup(); prog = null; }
      if (!(e && e.message === '__henti__')) toast('Migrasi gagal: ' + ((e && e.message) || e), 'error');
      else toast('Pemeriksaan dihentikan. Tidak ada data yang diubah.', 'info');
    } finally {
      // cadangan data lama selalu diunduh (juga bila proses terhenti di tengah)
      if (Object.keys(cadanganLama).length) {
        const tgl = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
        unduhJson({ format: 'cbt-cadangan-timpa', dibuat: new Date().toISOString(), catatan: 'Data lama yang ditimpa oleh migrasi (v43z200).', data: cadanganLama }, `cadangan-sebelum-timpa-${tgl}.json`);
      }
      sibuk = false;
    }
    if (ringkasHasil) await tampilHasil(ringkasHasil, Object.keys(cadanganLama).length > 0);
  }

  async function periksaYatim(pilih, T, prog) {
    const peringatan = [];
    try {
      const punya = (e) => pilih.includes(e);
      const acuan = ['sesi', 'survei', 'buktiOrek', 'log', 'riwayatLatihan', 'saran'].filter(punya);
      const idSiswaImpor = new Set((T.siswa || []).map((r) => String(r.id))), idUjianImpor = new Set((T.ujian || []).map((r) => String(r.id))), idSoalImpor = new Set((T.bankSoal || []).map((r) => String(r.id)));
      if (acuan.length) {
        prog.set('Memeriksa kelengkapan data (siswa & ujian yang dirujuk)...', 97);
        const sSiswa = new Set(), sUjian = new Set();
        acuan.forEach((e) => T[e].forEach((r) => { if (r.siswa_id && !idSiswaImpor.has(String(r.siswa_id))) sSiswa.add(String(r.siswa_id)); if (r.ujian_id && !idUjianImpor.has(String(r.ujian_id))) sUjian.add(String(r.ujian_id)); }));
        const cari = async (entity, set) => { const arr = [...set], ada = new Set(); for (let i = 0; i < arr.length; i += 4000) { const r = await panggil({ op: 'ada', entity, ids: JSON.stringify(arr.slice(i, i + 4000)) }); (r.ada || []).forEach((x) => ada.add(x)); } return ada; };
        const adaSiswa = sSiswa.size ? await cari('siswa', sSiswa) : new Set(), adaUjian = sUjian.size ? await cari('ujian', sUjian) : new Set();
        const hilangS = [...sSiswa].filter((x) => !adaSiswa.has(x)), hilangU = [...sUjian].filter((x) => !adaUjian.has(x));
        if (hilangS.length) peringatan.push(`Data hasil mengacu ke ${hilangS.length} siswa yang belum ada di Supabase. Impor juga "Data Siswa", kalau tidak hasilnya tidak muncul di Rekap Nilai/Analisis.`);
        if (hilangU.length) peringatan.push(`Data hasil mengacu ke ${hilangU.length} ujian yang belum ada di Supabase. Impor juga "Data Ujian".`);
      }
      if (punya('ujian')) {
        const soal = new Set(); T.ujian.forEach((u) => String(u.soal_ids || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => { if (!idSoalImpor.has(x)) soal.add(x); }));
        if (soal.size) {
          const arr = [...soal], ada = new Set();
          for (let i = 0; i < arr.length; i += 4000) { const r = await panggil({ op: 'ada', entity: 'bankSoal', ids: JSON.stringify(arr.slice(i, i + 4000)) }); (r.ada || []).forEach((x) => ada.add(x)); }
          const hilang = arr.filter((x) => !ada.has(x)).length;
          if (hilang) peringatan.push(`Ujian mengacu ke ${hilang} soal yang belum ada di Bank Soal. Impor juga "Bank Soal & Paket Survei".`);
        }
      }
    } catch (e) { /* pemeriksaan tambahan gagal: tidak menghalangi migrasi */ }
    return peringatan;
  }

  async function tampilHasil(h, adaCadangan) {
    const rincian = h.pilih.map((e) => { const x = h.hasilEnt[e]; if (!x) return [NAMA[e], 'belum diproses']; const bagian = []; if (x.baru) bagian.push(`${x.baru.toLocaleString('id-ID')} baru`); if (x.ditimpa) bagian.push(`${x.ditimpa.toLocaleString('id-ID')} ditimpa`); if (x.dilewati) bagian.push(`${x.dilewati.toLocaleString('id-ID')} dilewati`); return [NAMA[e], bagian.join(' · ') || '0']; });
    let judul = 'Migrasi Selesai', tipe = 'success', pesan = 'Data sudah masuk ke Supabase. Untuk ujian berikutnya, data siswa yang mengerjakan tinggal ditambahkan ke data ini.';
    if (h.galat) { judul = 'Migrasi Terhenti'; tipe = 'danger'; pesan = `Proses berhenti karena galat: **${h.galat}**\n\nAman diulang: unggah file yang sama lalu pilih **"Tidak, Jangan Timpa"** supaya yang sudah masuk tidak ganda.`; }
    else if (h.dihentikan) { judul = 'Migrasi Dihentikan'; tipe = 'warning'; pesan = 'Proses dihentikan. Data yang sudah masuk tetap ada. Untuk melanjutkan, unggah file yang sama lalu pilih **"Tidak, Jangan Timpa"**.'; }
    if (adaCadangan) pesan += '\n\nFile cadangan data lama yang ditimpa sudah diunduh. Simpan baik-baik.';
    await Dialog.info({ judul, tipe, pesan, rincian });
    try { if (typeof Guru !== 'undefined') { Guru.muatDaftarSiswa && Guru.muatDaftarSiswa(); Guru.muatBankSoal && Guru.muatBankSoal(); Guru.muatDaftarUjian && Guru.muatDaftarUjian(); } } catch (e) { /* abaikan */ }
  }

  // ---------------------------------------------------------------- panel di Pengaturan
  function pasang() {
    const acuan = $('panel-cadangan-json');
    if (!acuan || $('panel-migrasi')) return;
    pasangGaya();
    const p = document.createElement('div'); p.className = 'panel pg-panel'; p.id = 'panel-migrasi';
    p.innerHTML = `
      <div class="pg-kepala">
        <span class="pg-ikon"><i class="fa-solid fa-database"></i></span>
        <div><h3>Migrasi Data <span class="pg-sub">GAS → Supabase</span></h3><p>Unggah file migrasi dari Google Spreadsheet langsung di sini, tanpa CMD. Semua data sekaligus atau satu-satu.</p></div>
      </div>
      <details class="pg-lipat">
        <summary><span class="pg-lipat-ikon"><i class="fa-solid fa-circle-info"></i></span>Penjelasan lengkap<span class="pg-lipat-hint">Klik untuk membuka</span></summary>
        <p><strong>Langkah:</strong> (1) Di Google Spreadsheet lama, buka menu <strong>Migrasi ke Supabase → Unduh data migrasi</strong>, centang data yang ingin dipindah, lalu unduh file .json. (2) Di sini klik <strong>Unggah File Migrasi</strong>, pilih file (boleh beberapa file sekaligus), lalu pilih data yang diimpor.</p>
        <p>Sebelum menulis, aplikasi memeriksa data. Bila sudah ada di Supabase, muncul pop up: <strong>timpa</strong>, <strong>lewati</strong> (hanya tambah yang baru), atau batal. Siswa dikenali dari username (lalu nama + kelas), ujian dari token, hasil ujian dari siswa + ujian, jadi tidak jadi ganda walau ID berbeda. Data lama yang ditimpa otomatis diunduh sebagai cadangan.</p>
        <p><strong>Hasil Ujian &amp; Analisis Materi</strong>: Analisis Materi, Rekap Nilai, Leaderboard, dan Perkembangan Siswa dihitung dari data hasil ujian, jadi cukup impor <em>Hasil Ujian</em> (siswa, ujian, dan soal-nya harus sudah ada). Akun guru tidak dipindah (sandi GAS dan Supabase berbeda format).</p>
      </details>
      <div class="pg-kartu-aksi">
        <div class="pg-aksi-kartu">
          <span class="pg-aksi-ikon"><i class="fa-solid fa-file-import"></i></span>
          <input type="file" id="input-migrasi" accept=".json,application/json" multiple class="hidden">
          <button type="button" class="accent" id="btn-migrasi"><i class="fa-solid fa-upload"></i> Unggah File Migrasi (.json)</button>
          <p>Data baru ditambahkan; data yang sudah ada ditanyakan dulu sebelum ditimpa. Tidak ada yang dihapus.</p>
        </div>
      </div>`;
    acuan.insertAdjacentElement('afterend', p);
    const input = $('input-migrasi');
    $('btn-migrasi').addEventListener('click', () => input.click());
    input.addEventListener('change', () => { const f = Array.from(input.files || []); input.value = ''; if (f.length) jalankan(f); });
  }

  window.Migrasi = { jalankan, _terapkanPeta: terapkanPeta, _potong: potong };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
