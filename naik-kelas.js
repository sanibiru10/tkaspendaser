/* ============================================================================
   DATA SISWA > NAIK KELAS MASSAL  (v43z175)
   Satu alur: (0) arsipkan kelas 9 lama -> (1) 8 -> 9 -> (2) 7 -> 8, lalu pengaturan ujian/latihan
   yang dikunci per nama kelas ikut diperbarui. Ada tombol URUNGKAN (dari catatan terakhir atau CSV rencana).
   ATURAN
   * Nama kelas baru dibuat otomatis (angka/romawi jenjang dinaikkan, huruf rombel tetap) dan bisa diubah.
   * Dihitung dari data SAAT INI sekaligus (bukan berantai), jadi 7A -> 8A tidak ikut terbawa 8A -> 9A.
   * Urutan eksekusi: arsip kelas 9 -> 8 -> 9 -> 7 -> 8. Bila satu tahap ada yang gagal, tahap berikutnya
     TIDAK dijalankan (agar kelas tidak tercampur).
   * BENTROK ADALAH PENGHALANG: kelas tujuan yang sudah berisi siswa yang tidak ikut pindah/arsip
     membuat tombol Terapkan nonaktif (arsipkan kelas lama dulu atau ubah nama tujuan).
   * Pengaturan per nama kelas di ujian (token kelas) dan latihan (target kelas) diganti mengikuti
     perpindahan yang sama. Pengaturan per jenjang (7/8/9) tidak diubah.
   * Urungkan hanya memindahkan siswa yang kelasnya SAAT INI masih sama dengan kelas hasil naik kelas,
     dan ditolak bila kelas asal sudah ditempati siswa lain (mis. siswa baru kelas 7).
   * Memakai aksi server yang sudah ada. Code.gs TIDAK diubah.
   * v43z351: akun yang ada di SAMPAH ikut dipindah kelasnya (aksi server ubahKelasSampah, wajib deploy ulang cbt-api), dicatat untuk Urungkan.
     Dibatasi pada kelas yang masih punya siswa aktif (rencana dibuat dari siswa aktif); kelas yang isinya HANYA akun Sampah tidak tersentuh.
   Dimuat SEBELUM arsip-kelas.js (arsip dibaca saat dipakai, bukan saat dimuat).
   ============================================================================ */
(function () {
  'use strict';
  if (window.NaikKelas) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const PARALEL = 4;
  const KUNCI_RIWAYAT = 'nk_riwayat_v1';
  const MAKS_RIWAYAT = 5;
  const urut = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const AU = () => (window.ArsipKelas && window.ArsipKelas.util) || null;   // aturan arsip (arsip-kelas.js)
  const urutanTahap = () => (AU() ? ['9', '8', '7'] : ['8', '7']);
  const kunci = (k) => normKelas_(k);
  // v43z351: pindahkan kelas akun di Sampah (server). Mengembalikan { ok, count, data:[{id,nama,dari,ke}], error }.
  async function kelasSampah(perubahan) {
    if (!perubahan.length) return { ok: true, count: 0, data: [] };
    try { const r = await api('ubahKelasSampah', { perubahan: JSON.stringify(perubahan) }); return r && r.ok ? { ok: true, count: r.count || 0, data: r.data || [] } : { ok: false, error: (r && r.error) || 'Gagal memperbarui kelas akun di Sampah.' }; }
    catch (e) { return { ok: false, error: (e && e.message) || String(e) }; }
  }

  const M = { siswa: [], grup: {}, centang: { '9': true, '8': true, '7': true }, tahun: '', tak: [], sibuk: false, memuat: false, galat: '' };
  let modal = null, sebelumFokus = null;

  // ---------------------------------------------------------------- nama kelas
  // 8A -> 9A, 7 B -> 8 B, Kelas 8C -> Kelas 9C, VIII A -> IX A, VII-B -> VIII-B (huruf besar/kecil dipertahankan)
  function naikkan(kelas) {
    const t = String(kelas == null ? '' : kelas).trim();
    let m = t.match(/^((?:kelas\s*)?)([78])([\s\S]*)$/i);
    if (m) return m[1] + (parseInt(m[2], 10) + 1) + m[3];
    m = t.match(/^((?:kelas\s*)?)(VIII|VII)(?![IVX])([\s\S]*)$/i);
    if (m) {
      const kecil = m[2] === m[2].toLowerCase();
      const baru = m[2].toUpperCase() === 'VII' ? 'VIII' : 'IX';
      return m[1] + (kecil ? baru.toLowerCase() : baru) + m[3];
    }
    return '';
  }
  const tujuan = (r) => (r.jenjang === '9' ? (AU() ? AU().namaArsip(String(M.tahun).trim(), r.tampil) : '') : String(r.target == null ? '' : r.target).trim());

  // ---------------------------------------------------------------- data
  async function muat() {
    M.memuat = true; M.galat = '';
    try {
      const res = await api('getDaftarSiswa', { tanpaFoto: true });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal memuat daftar siswa.');
      M.siswa = res.data || [];
      bangunGrup();
      return true;
    } catch (e) { M.galat = (e && e.message) || 'Gagal memuat data.'; M.siswa = []; M.grup = { '9': [], '8': [], '7': [] }; return false; }
    finally { M.memuat = false; }
  }

  // Mengelompokkan siswa kelas 9, 8, dan 7 per kelas. Nama tujuan yang sudah diubah guru dipertahankan.
  function bangunGrup() {
    const lama = {};
    ['8', '7'].forEach(j => (M.grup[j] || []).forEach(r => { lama[r.key] = r.target; }));
    const peta = { '9': new Map(), '8': new Map(), '7': new Map() }, tak = new Map();
    M.siswa.forEach(s => {
      const raw = String(s.kelas == null ? '' : s.kelas).trim();
      if (AU() && AU().bacaArsip(raw)) return;                       // kelas arsip: tidak disentuh dan tidak perlu disebut
      const j = jenjangDariKelas_(raw), k = kunci(raw);
      if (j === '9' && !AU()) return;                                 // tanpa modul arsip: kelas 9 dibiarkan
      if (peta[j]) {
        if (!peta[j].has(k)) peta[j].set(k, { key: k, hitung: new Map(), ids: [] });
        const g = peta[j].get(k); g.hitung.set(raw, (g.hitung.get(raw) || 0) + 1); g.ids.push(s);
      } else {
        const nama = raw || '(tanpa kelas)';
        tak.set(nama, (tak.get(nama) || 0) + 1);
      }
    });
    M.grup = {};
    ['9', '8', '7'].forEach(j => {
      M.grup[j] = [...peta[j].values()].map(g => {
        const tampil = [...g.hitung.entries()].sort((a, b) => b[1] - a[1])[0][0];
        return { jenjang: j, key: g.key, tampil, siswa: g.ids, jumlah: g.ids.length, target: j === '9' ? '' : (lama[g.key] != null ? lama[g.key] : naikkan(tampil)) };
      }).sort((a, b) => urut(a.tampil, b.tampil));
    });
    M.tak = [...tak.entries()].sort((a, b) => urut(a[0], b[0]));
  }

  const baris = (j) => (M.centang[j] ? M.grup[j] || [] : []);
  const semuaDipindah = () => urutanTahap().reduce((a, j) => a.concat(baris(j)), []);

  // Menganalisis rencana: jumlah siswa dan galat isian. Bentrok dengan kelas yang tidak ikut pindah = galat (penghalang).
  function analisis() {
    const pindah = semuaDipindah();
    const kunciSumber = new Set(pindah.map(r => r.key));
    const jumlahPerKelas = new Map();
    M.siswa.forEach(s => { const k = kunci(s.kelas); jumlahPerKelas.set(k, (jumlahPerKelas.get(k) || 0) + 1); });
    const info = new Map(); let salah = 0, total = 0;
    pindah.forEach(r => {
      const t = tujuan(r); let galat = '';
      if (r.jenjang === '9') { if (!AU() || !AU().tahunValid(M.tahun)) galat = 'Isi tahun ajaran arsip (mis. 2026/2027).'; }
      else if (!t) galat = 'Isi nama kelas tujuan.';
      else if (t.length > 60) galat = 'Maksimal 60 karakter.';
      else if (kunci(t) === r.key) galat = 'Sama dengan kelas lama.';
      else if (!kunciSumber.has(kunci(t))) {
        const n = jumlahPerKelas.get(kunci(t)) || 0;
        if (n) galat = `Kelas ${t} sudah berisi ${n} siswa lain. Arsipkan kelas lama itu dulu atau ubah nama tujuan.`;
      }
      if (galat) salah++;
      total += r.jumlah;
      info.set(r.key, { galat });
    });
    return { pindah, info, salah, total };
  }

  // ---------------------------------------------------------------- riwayat (untuk Urungkan)
  function bacaRiwayat() { try { const a = JSON.parse(localStorage.getItem(KUNCI_RIWAYAT) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function tulisRiwayat(a) { try { localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(a.slice(-MAKS_RIWAYAT))); } catch (e) { } }
  function tambahRiwayat(run) { const a = bacaRiwayat(); a.push(run); tulisRiwayat(a); }
  function hapusRiwayat(waktu) { tulisRiwayat(bacaRiwayat().filter(x => x.waktu !== waktu)); }

  // ---------------------------------------------------------------- pengaturan ujian/latihan per nama kelas
  const unik = (arr) => { const lihat = new Set(), out = []; arr.forEach(k => { const n = kunci(k); if (n && !lihat.has(n)) { lihat.add(n); out.push(String(k)); } }); return out; };
  async function bacaUjian() {
    const r = await api('getDaftarUjian', {});
    if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal memuat daftar ujian.');
    return r.data || [];
  }
  // peta: Map(kunci kelas lama -> nama kelas baru). Hanya mengganti NAMA KELAS; jenjang tidak disentuh.
  function hitungUjian(ujian, peta) {
    const ganti = (k) => { const n = kunci(k); return peta.has(n) ? peta.get(n) : String(k); };
    const hasil = [];
    ujian.forEach(u => {
      const o = { id: u.id, judul: u.judul || u.id };
      const rawT = String(u.token_kelas == null ? '' : u.token_kelas).trim();
      if (rawT) {
        let arr = null; try { arr = JSON.parse(rawT); } catch (e) { }
        if (Array.isArray(arr)) { const lama = arr.map(String), baru = unik(lama.map(ganti)); if (JSON.stringify(lama) !== JSON.stringify(baru)) o.token = { dari: lama, ke: baru }; }
      }
      const rawL = String(u.latihan_target == null ? '' : u.latihan_target).trim();
      if (rawL) {
        try {
          const t = JSON.parse(rawL), lama = (Array.isArray(t.kelas) ? t.kelas : []).map(String), baru = unik(lama.map(ganti));
          if (lama.length && JSON.stringify(lama) !== JSON.stringify(baru)) o.latihan = { jenjang: Array.isArray(t.jenjang) ? t.jenjang : [], dari: lama, ke: baru };
        } catch (e) { }
      }
      if (o.token || o.latihan) hasil.push(o);
    });
    return hasil;
  }
  const ringkasUjian = (o) => o.judul + ': ' + [o.token ? 'token ' + o.token.dari.join(', ') + ' → ' + o.token.ke.join(', ') : '', o.latihan ? 'latihan ' + o.latihan.dari.join(', ') + ' → ' + o.latihan.ke.join(', ') : ''].filter(Boolean).join(' · ');
  async function terapkanUjian(daftar, p) {
    const tugas = [];
    daftar.forEach(o => { if (o.token) tugas.push({ o, jenis: 'token' }); if (o.latihan) tugas.push({ o, jenis: 'latihan' }); });
    return antre(tugas, (x) => x.jenis === 'token'
      ? api('setTokenKelas', { ujianId: x.o.id, kelas: JSON.stringify(x.o.token.ke) })
      : api('setTargetLatihan', { ujianId: x.o.id, jenjang: JSON.stringify(x.o.latihan.jenjang), kelas: JSON.stringify(x.o.latihan.ke) }), p, 'Pengaturan ujian');
  }
  function petaDariTugas(tugas, balik) {
    const peta = new Map();
    tugas.forEach(t => { const dari = balik ? t.ke : t.dari, ke = balik ? t.dari : t.ke; const k = kunci(dari); if (!peta.has(k)) peta.set(k, ke); });
    return peta;
  }
  const potong = (arr, n) => arr.length > n ? arr.slice(0, n).concat([`… dan ${arr.length - n} lainnya`]) : arr;

  // ---------------------------------------------------------------- proses
  function tampilProses(judul, satuan) {
    const el = document.createElement('div');
    el.className = 'nk-backdrop nk-proses';
    el.innerHTML = `<div class="nk-kartu nk-kecil" role="status" aria-live="polite">
      <span class="nk-medali"><i class="fa-solid fa-gear fa-spin"></i></span>
      <h3>${esc(judul)}</h3><p class="nk-sub" id="nk-p-teks">Mohon tunggu, jangan tutup halaman ini…</p>
      <div class="nk-bar"><i id="nk-p-bar" style="width:0%"></i></div></div>`;
    document.body.appendChild(el);
    return {
      set(n, total, ket) { const t = el.querySelector('#nk-p-teks'), b = el.querySelector('#nk-p-bar'); if (t) t.textContent = (ket ? ket + ' · ' : '') + n + ' dari ' + total + ' ' + (satuan || 'siswa'); if (b) b.style.width = Math.round(n / Math.max(total, 1) * 100) + '%'; },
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

  // Daftar tugas per siswa dari rencana saat ini, dikelompokkan per tahap (9 = arsip, lalu 8, lalu 7).
  function rencanaTahap() {
    return urutanTahap().filter(j => M.centang[j] && (M.grup[j] || []).length).map(j => ({
      jenjang: j,
      tugas: baris(j).reduce((a, r) => a.concat(r.siswa.map(s => ({ s, id: s.id, nama: s.nama, tahap: j, dari: String(s.kelas == null ? '' : s.kelas).trim(), ke: tujuan(r), kelasLama: r.tampil }))), [])
    }));
  }
  const labelTahap = (j) => j === '9' ? 'Arsip kelas 9 lama' : `Kelas ${j} → ${Number(j) + 1}`;
  // Pasangan kelas lama -> baru satu tahap, untuk akun di Sampah (kelas 9 lama juga membawa alasan blokir arsip, sama seperti akun aktif).
  function pasangSampah(t, tahun) {
    const lihat = new Set(), out = [];
    t.tugas.forEach(x => {
      const k = kunci(x.dari) + '|' + x.ke; if (lihat.has(k)) return; lihat.add(k);
      const o = { dari: x.dari, ke: x.ke };
      if (t.jenjang === '9' && AU()) o.arsip = `${AU().PENANDA} Kelas ${x.dari} diarsipkan (tahun ajaran ${tahun}).`;
      out.push(o);
    });
    return out;
  }

  // ---------------------------------------------------------------- jendela
  function bangun() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'nk-modal'; modal.className = 'nk-backdrop';
    modal.innerHTML = `
      <div class="nk-kartu" role="dialog" aria-modal="true" aria-labelledby="nk-judul">
        <header class="nk-kepala">
          <span class="nk-medali" aria-hidden="true"><i class="fa-solid fa-stairs"></i></span>
          <div class="nk-kepala-teks"><h3 id="nk-judul">Naik Kelas Massal</h3><p class="nk-sub">Arsipkan kelas 9 lama, naikkan kelas 8 ke 9 dan kelas 7 ke 8 dalam satu alur. Pengaturan ujian per kelas ikut diperbarui.</p></div>
          <button type="button" class="nk-tutup" data-nk="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="nk-badan" id="nk-badan"></div>
        <footer class="nk-kaki">
          <div class="nk-total" id="nk-total"></div>
          <div class="nk-kaki-aksi">
            <button type="button" class="nk-btn nk-ghost" data-nk="urungkan"><i class="fa-solid fa-rotate-left"></i> Urungkan…</button>
            <button type="button" class="nk-btn nk-ghost" data-nk="csv" id="nk-btn-csv"><i class="fa-solid fa-file-csv"></i> Unduh Rencana (CSV)</button>
            <button type="button" class="nk-btn nk-ghost" data-nk="tutup">Batal</button>
            <button type="button" class="nk-btn nk-emas" data-nk="terapkan" id="nk-btn-terapkan"><i class="fa-solid fa-circle-arrow-up"></i> <span>Terapkan Naik Kelas</span></button>
          </div>
        </footer>
      </div>`;
    document.body.appendChild(modal);

    let mulaiDiLatar = false;
    modal.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && mulaiDiLatar) { NaikKelas.tutup(); return; }
      const b = e.target.closest('[data-nk]'); if (!b || b.disabled) return;
      const a = b.dataset.nk;
      if (a === 'tutup') NaikKelas.tutup();
      else if (a === 'terapkan') NaikKelas.terapkan();
      else if (a === 'csv') NaikKelas.unduhCsv();
      else if (a === 'segarkan') NaikKelas.segarkan();
      else if (a === 'urungkan') NaikKelas.bukaUrungkan();
    });
    modal.addEventListener('change', (e) => {
      const t = e.target.closest('[data-nk-jenjang]');
      if (t) { M.centang[t.dataset.nkJenjang] = t.checked; gambar(); }
    });
    modal.addEventListener('input', (e) => {
      if (e.target.id === 'nk-tahun') { M.tahun = e.target.value; gambarRingkas(); return; }
      const i = e.target.closest('[data-nk-key]'); if (!i) return;
      const r = ['8', '7'].reduce((a, j) => a.concat(M.grup[j] || []), []).find(x => x.key === decodeURIComponent(i.dataset.nkKey));
      if (r) { r.target = i.value; gambarRingkas(); }
    });
  }

  const onKey = (e) => {
    if (e.key !== 'Escape' || !modal) return;
    if ((typeof Dialog !== 'undefined' && Dialog._aktif) || M.sibuk || document.querySelector('.nk-urung-bd')) return;
    e.preventDefault(); NaikKelas.tutup();
  };

  function kartuJenjang(j, an) {
    const arsip = j === '9', ke = String(Number(j) + 1);
    const rows = M.grup[j] || [];
    const jml = rows.reduce((a, r) => a + r.jumlah, 0);
    const aktif = !!M.centang[j];
    const isi = rows.length ? rows.map(r => {
      const x = an.info.get(r.key) || { galat: '' };
      const key = encodeURIComponent(r.key);
      const kolom = arsip
        ? `<span class="nk-tujuan nk-tetap" title="Nama arsip dibuat otomatis dari tahun ajaran">${esc(tujuan(r))}</span>`
        : `<label class="nk-tujuan"><span class="nk-sr">Kelas tujuan untuk ${esc(r.tampil)}</span>
          <input type="text" value="${esc(r.target)}" data-nk-key="${key}" maxlength="60" placeholder="Kelas tujuan" ${aktif ? '' : 'disabled'} autocomplete="off"></label>`;
      return `<div class="nk-baris">
        <span class="nk-lama"><b>${esc(r.tampil)}</b><small>${r.jumlah} siswa</small></span>
        <i class="fa-solid fa-arrow-right-long nk-panah" aria-hidden="true"></i>
        ${kolom}
        <span class="nk-cat" id="nk-cat-${key}" data-nk-cat="${key}">${aktif ? catatan(x, arsip) : ''}</span>
      </div>`;
    }).join('') : `<div class="nk-kosong-grup">Tidak ada siswa kelas ${j}.</div>`;
    const judul = arsip ? `Kelas 9 lama <i class="fa-solid fa-arrow-right-long"></i> Arsip` : `Kelas ${j} <i class="fa-solid fa-arrow-right-long"></i> Kelas ${ke}`;
    const tahun = arsip ? `<label class="nk-tahun"><span>Tahun ajaran arsip</span><input type="text" id="nk-tahun" value="${esc(M.tahun)}" maxlength="9" placeholder="2026/2027" autocomplete="off" ${aktif ? '' : 'disabled'}></label>
      <div class="nk-info nk-info-kecil"><i class="fa-solid fa-box-archive"></i><div>Kelas 9 lama diganti namanya menjadi <b>[Arsip tahun] nama kelas</b> dan akunnya diblokir. Nilai tetap tersimpan, dan bisa dikembalikan lewat <i>Arsip Kelas</i>.</div></div>` : '';
    return `<section class="nk-grup${aktif ? '' : ' nk-mati'}">
      <header class="nk-grup-kepala">
        <label class="nk-saklar"><input type="checkbox" data-nk-jenjang="${j}" ${aktif ? 'checked' : ''} ${rows.length ? '' : 'disabled'}><span class="nk-geser" aria-hidden="true"></span>
          <span class="nk-grup-judul">${judul}</span></label>
        <span class="nk-lencana">${rows.length} kelas · ${jml} siswa</span>
      </header>
      <div class="nk-grup-isi">${tahun}${isi}</div>
    </section>`;
  }
  function catatan(x, arsip) {
    if (x.galat) return `<span class="nk-b nk-b-galat" title="${esc(x.galat)}"><i class="fa-solid fa-circle-exclamation"></i> ${esc(x.galat)}</span>`;
    return `<span class="nk-b nk-b-ok"><i class="fa-solid fa-${arsip ? 'box-archive' : 'check'}"></i> ${arsip ? 'Diarsipkan' : 'Siap'}</span>`;
  }

  function gambar() {
    if (!modal) return;
    const badan = $('nk-badan');
    if (M.memuat) { badan.innerHTML = '<div class="nk-kosong"><i class="fa-solid fa-spinner fa-spin"></i><p>Memuat data siswa…</p></div>'; gambarRingkas(); return; }
    if (M.galat) { badan.innerHTML = `<div class="nk-kosong"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(M.galat)}</p><button type="button" class="nk-btn nk-ghost" data-nk="segarkan">Coba lagi</button></div>`; gambarRingkas(); return; }
    if (AU() && !M.tahun) M.tahun = AU().tahunAjaranDefault();
    const an = analisis();
    const tak = M.tak.length ? `<div class="nk-tak"><i class="fa-solid fa-circle-info"></i> Tidak diubah: kelas tanpa angka jenjang (${M.tak.map(t => esc(t[0]) + ' · ' + t[1]).join(', ')}).</div>` : '';
    const sembilan = AU() ? kartuJenjang('9', an) : '';
    badan.innerHTML = `
      <div class="nk-info"><i class="fa-solid fa-lightbulb"></i>
        <div>Urutan otomatis: <b>arsipkan kelas 9 lama</b> → kelas 8 naik ke 9 → kelas 7 naik ke 8. Perubahan dihitung dari data sekarang sekaligus, jadi siswa kelas 7 yang naik ke kelas 8 <b>tidak</b> ikut terbawa ke kelas 9. Bila kelas tujuan masih berisi siswa lain, tombol Terapkan dikunci sampai diselesaikan.</div></div>
      ${sembilan}${kartuJenjang('8', an)}${kartuJenjang('7', an)}${tak}`;
    gambarRingkas();
  }

  // Memperbarui bagian yang berubah saat mengetik, tanpa menggambar ulang kolom isian (fokus tidak hilang).
  function gambarRingkas() {
    if (!modal) return;
    const btn = $('nk-btn-terapkan'), tot = $('nk-total'), csv = $('nk-btn-csv');
    if (M.memuat || M.galat) { tot.textContent = ''; btn.disabled = true; csv.disabled = true; return; }
    const an = analisis(), sem = semuaDipindah();
    modal.querySelectorAll('[data-nk-cat]').forEach(el => {
      const r = sem.find(x => encodeURIComponent(x.key) === el.dataset.nkCat);
      el.innerHTML = r ? catatan(an.info.get(r.key) || { galat: '' }, r.jenjang === '9') : '';
    });
    const tetap = (M.grup['9'] || []);
    modal.querySelectorAll('.nk-baris').forEach(b => { const t = b.querySelector('.nk-tetap'); if (!t) return; const nama = b.querySelector('.nk-lama b'); const r = tetap.find(x => nama && x.tampil === nama.textContent); if (r) t.textContent = tujuan(r); });
    const per = urutanTahap().map(j => [j, baris(j).reduce((a, r) => a + r.jumlah, 0)]).filter(x => x[1]);
    tot.innerHTML = an.total
      ? `<strong>${an.total}</strong> siswa akan diproses` + per.map(([j, n]) => ` · <span>${j === '9' ? 'arsip' : j + ' → ' + (Number(j) + 1)}: ${n}</span>`).join('')
      : 'Aktifkan minimal satu perpindahan di atas.';
    btn.disabled = !an.total || an.salah > 0;
    btn.querySelector('span').textContent = an.total ? `Terapkan Naik Kelas (${an.total})` : 'Terapkan Naik Kelas';
    btn.title = an.salah ? 'Selesaikan isian atau bentrok yang bertanda merah.' : '';
    csv.disabled = !an.total || an.salah > 0;
  }

  // ---------------------------------------------------------------- CSV
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  function unduhTeksCsv(isi, nama) {
    const blob = new Blob(['\ufeff' + isi], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const csvTugas = (tugas) => ['id,nama,tahap,kelas_lama,kelas_baru'].concat(tugas.map(x => [q(x.id), q(x.nama), q(x.tahap), q(x.dari), q(x.ke)].join(','))).join('\r\n');
  function parseCsv(teks) {
    teks = String(teks).replace(/^\ufeff/, '');
    const rows = []; let r = [], c = '', dalam = false;
    for (let i = 0; i < teks.length; i++) {
      const ch = teks[i];
      if (dalam) { if (ch === '"') { if (teks[i + 1] === '"') { c += '"'; i++; } else dalam = false; } else c += ch; }
      else if (ch === '"') dalam = true;
      else if (ch === ',') { r.push(c); c = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && teks[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some(x => x !== '')) rows.push(r); r = []; }
      else c += ch;
    }
    r.push(c); if (r.some(x => x !== '')) rows.push(r);
    return rows;
  }
  function tugasDariCsv(teks) {
    const rows = parseCsv(teks); if (rows.length < 2) throw new Error('File CSV kosong.');
    const h = rows[0].map(x => String(x).trim().toLowerCase());
    const ix = { id: h.indexOf('id'), nama: h.indexOf('nama'), dari: h.indexOf('kelas_lama'), ke: h.indexOf('kelas_baru') };
    if (ix.id < 0 || ix.dari < 0 || ix.ke < 0) throw new Error('Format CSV tidak dikenali. Gunakan file "Unduh Rencana (CSV)" dari jendela ini (kolom id, kelas_lama, kelas_baru).');
    const tugas = rows.slice(1).map(r => ({ id: String(r[ix.id] || '').trim(), nama: ix.nama >= 0 ? r[ix.nama] : '', dari: String(r[ix.dari] || '').trim(), ke: String(r[ix.ke] || '').trim() })).filter(t => t.id && t.dari && t.ke);
    if (!tugas.length) throw new Error('Tidak ada baris valid di file CSV.');
    tugas.forEach(t => { t.tahap = jenjangDariKelas_(t.dari) || '?'; });
    return tugas;
  }

  // ---------------------------------------------------------------- urungkan
  function analisisUrungkan(tugas) {
    const peta = new Map(M.siswa.map(s => [String(s.id), s]));
    const ok = [], lewati = [];
    tugas.forEach(t => {
      const s = peta.get(String(t.id));
      if (!s) { lewati.push({ t, alasan: 'akun sudah tidak ada' }); return; }
      if (kunci(s.kelas) !== kunci(t.ke)) { lewati.push({ t, alasan: `kelasnya sekarang ${s.kelas}, bukan ${t.ke}` }); return; }
      ok.push({ t, s });
    });
    const ikut = new Set(ok.map(x => String(x.s.id))), asal = new Map();
    ok.forEach(x => asal.set(kunci(x.t.dari), x.t.dari));
    const bentrok = [];
    asal.forEach((raw, k) => { const n = M.siswa.filter(s => kunci(s.kelas) === k && !ikut.has(String(s.id))).length; if (n) bentrok.push({ kelas: raw, n }); });
    return { ok, lewati, bentrok };
  }

  async function jalankanUrungkan(tugas, sumber, waktuRiwayat, sampah) {
    sampah = Array.isArray(sampah) ? sampah.filter(m => m && m.id && m.dari && m.ke) : [];
    if (M.sibuk) return;
    M.sibuk = true;
    let an, ujianPerubahan = [], ujianGalat = '';
    try {
      const ok0 = await muat(); if (!ok0) throw new Error(M.galat || 'Gagal memuat data siswa.');
      an = analisisUrungkan(tugas);
      try { ujianPerubahan = hitungUjian(await bacaUjian(), petaDariTugas(an.ok.map(x => x.t), true)); } catch (e) { ujianGalat = (e && e.message) || 'gagal memeriksa'; }
    } catch (e) { M.sibuk = false; await Dialog.info({ judul: 'Tidak Bisa Memeriksa Data', tipe: 'danger', pesan: (e && e.message) || String(e) }); return; }
    M.sibuk = false;

    if (an.bentrok.length) {
      await Dialog.info({ judul: 'Urungkan Dikunci: Kelas Asal Sudah Terisi', tipe: 'warning',
        pesan: 'Kelas asal di bawah ini sekarang berisi siswa lain (mis. siswa baru), sehingga mengurungkan akan mencampur mereka. Pindahkan atau arsipkan siswa tersebut dulu, lalu coba lagi.',
        daftar: an.bentrok.map(b => `${b.kelas}: ${b.n} siswa lain`) });
      return;
    }
    if (!an.ok.length && !sampah.length) {
      await Dialog.info({ judul: 'Tidak Ada yang Bisa Diurungkan', tipe: 'info', pesan: 'Semua siswa di catatan ini sudah berpindah kelas atau akunnya tidak ada lagi.', daftar: potong(an.lewati.map(x => `${x.t.nama} — ${x.alasan}`), 10) });
      return;
    }
    const perTahap = {}; an.ok.forEach(x => { perTahap[x.t.tahap] = (perTahap[x.t.tahap] || 0) + 1; });
    const ringkas = ['7', '8', '9', '?'].filter(j => perTahap[j]).map(j => `${j === '9' ? 'arsip kelas 9' : j === '?' ? 'lainnya' : 'kelas ' + (Number(j) + 1) + ' → ' + j}: ${perTahap[j]}`).join(', ');
    const grupKelas = new Map(); an.ok.forEach(x => { const k = `${x.t.ke} → ${x.t.dari}`; grupKelas.set(k, (grupKelas.get(k) || 0) + 1); });
    const baris2 = [...grupKelas.entries()].map(([k, n]) => `${k} (${n} siswa)`);
    if (sampah.length) baris2.push(`Akun di Sampah: ${sampah.length} akun ikut dikembalikan ke kelas sebelumnya (bila kelasnya masih sama)`);
    if (ujianPerubahan.length) {
      baris2.push('— Pengaturan ujian/latihan yang ikut dikembalikan —');
      ujianPerubahan.slice(0, 8).forEach(o => baris2.push(ringkasUjian(o)));
      if (ujianPerubahan.length > 8) baris2.push(`… dan ${ujianPerubahan.length - 8} lainnya`);
    }
    const ya = await Dialog.konfirmasi({
      judul: 'Urungkan Naik Kelas?', tipe: 'warning', ikon: 'fa-rotate-left',
      pesan: `**${an.ok.length} siswa** dikembalikan ke kelas sebelumnya (${ringkas}).` + (an.lewati.length ? `\n\n**${an.lewati.length} siswa dilewati** karena kelasnya sudah berubah atau akunnya tidak ada.` : '') + (ujianGalat ? `\n\nPengaturan ujian per kelas tidak dapat diperiksa (${ujianGalat}); periksa manual.` : ''),
      daftar: baris2, teksYa: `Ya, Urungkan ${an.ok.length + sampah.length} Siswa`
    });
    if (!ya) return;

    M.sibuk = true; const p = tampilProses('Mengurungkan naik kelas…');
    let gagalTotal = [], selesai = [], galatSampah = '', sampahBalik = 0;
    try {
      // v43z351: akun di Sampah dikembalikan LEBIH DULU (per akun: hanya bila kelasnya sekarang masih sama dengan hasil naik kelas). Gagal = akun aktif belum disentuh.
      if (sampah.length) {
        const rs = await kelasSampah(sampah.map(m => ({ id: m.id, dari: m.ke, ke: m.dari, bukaArsip: !!(AU() && AU().bacaArsip(m.ke)) })));
        if (!rs.ok) galatSampah = rs.error; else sampahBalik = rs.count;
      }
      for (const j of (galatSampah ? [] : ['7', '8', '9', '?'])) {
        const bagian = an.ok.filter(x => x.t.tahap === j); if (!bagian.length) continue;
        const gagal = await antre(bagian, (x) => {
          const data = (AU() && AU().bacaArsip(x.t.ke)) ? AU().payloadKembali(x.s, x.t.dari) : { id: x.s.id, kelas: x.t.dari };
          return api('updateSiswa', { siswa: JSON.stringify(data) });
        }, p, j === '9' ? 'Kembalikan arsip' : j === '?' ? 'Kembalikan kelas' : `Kembali ${Number(j) + 1} → ${j}`);
        if (gagal.length) { gagalTotal = gagal; break; }
        selesai.push(j);
      }
      if (!gagalTotal.length && !galatSampah && ujianPerubahan.length) {
        const g = await terapkanUjian(ujianPerubahan, p);
        if (g.length) ujianGalat = `${g.length} pengaturan ujian gagal dikembalikan`;
      }
    } finally { p.tutup(); M.sibuk = false; }
    try { await Guru.muatDaftarSiswa(); } catch (e) { }
    await muat(); gambar();
    if (galatSampah) {
      await Dialog.info({ judul: 'Akun di Sampah Belum Bisa Dikembalikan', tipe: 'warning',
        pesan: `Kelas akun di **Sampah** gagal dikembalikan, sehingga akun aktif **belum disentuh**. Pastikan fungsi **cbt-api** sudah versi terbaru, lalu buka **Urungkan…** lagi.\n\nPenyebab: ${galatSampah}` });
      return;
    }
    if (!gagalTotal.length) {
      if (waktuRiwayat) hapusRiwayat(waktuRiwayat);
      toast(`${an.ok.length} siswa dikembalikan ke kelas sebelumnya.` + (sampahBalik ? ` ${sampahBalik} akun di Sampah ikut dikembalikan.` : '') + (ujianGalat ? ' Periksa pengaturan ujian per kelas.' : ''), ujianGalat ? 'warning' : 'success');
      return;
    }
    await Dialog.info({ judul: 'Sebagian Belum Berhasil', tipe: 'warning',
      pesan: `**${gagalTotal.length} siswa** gagal dikembalikan, sehingga tahap berikutnya **tidak dijalankan**. Buka **Urungkan…** lagi untuk mengulang sisanya (yang sudah kembali otomatis dilewati).`,
      daftar: gagalTotal.slice(0, 15).map(g => `${g.t.t.nama} (${g.t.t.ke}) — ${g.err}`) });
  }

  function bukaUrungkan() {
    if (document.querySelector('.nk-urung-bd')) return;
    const riw = bacaRiwayat(), akhir = riw[riw.length - 1];
    const bd = document.createElement('div');
    bd.className = 'nk-backdrop nk-urung-bd'; bd.style.zIndex = 9700;
    const tgl = akhir ? new Date(akhir.waktu).toLocaleString('id-ID') : '';
    bd.innerHTML = `<div class="nk-kartu nk-kecil nk-urung" role="dialog" aria-modal="true" aria-labelledby="nk-u-judul">
      <span class="nk-medali"><i class="fa-solid fa-rotate-left"></i></span>
      <h3 id="nk-u-judul">Urungkan Naik Kelas</h3>
      <p class="nk-sub">Siswa dikembalikan ke kelas sebelum naik kelas. Hanya siswa yang kelasnya masih sama dengan hasil naik kelas yang dipindahkan.</p>
      <div class="nk-u-blok">${akhir
        ? `<p><b>Naik kelas terakhir</b> · ${esc(tgl)}<br><small>${akhir.tugas.length} siswa${akhir.tahun ? ' · arsip ' + esc(akhir.tahun) : ''}${riw.length > 1 ? ` · ${riw.length} catatan tersimpan` : ''}</small></p>
           <button type="button" class="nk-btn nk-emas" data-u="terakhir"><i class="fa-solid fa-rotate-left"></i> Urungkan yang Terakhir</button>`
        : '<p><small>Belum ada catatan naik kelas di peramban ini.</small></p>'}</div>
      <div class="nk-u-blok"><p><b>Dari file CSV rencana</b><br><small>Pakai file “Unduh Rencana (CSV)” yang disimpan saat naik kelas (berguna di perangkat lain).</small></p>
        <input type="file" accept=".csv,text/csv" id="nk-u-file">
        <button type="button" class="nk-btn nk-ghost" data-u="csv"><i class="fa-solid fa-file-csv"></i> Urungkan dari CSV</button></div>
      <div class="nk-kaki-aksi nk-tengah"><button type="button" class="nk-btn nk-ghost" data-u="tutup">Tutup</button></div></div>`;
    document.body.appendChild(bd);
    const tutup = () => { document.removeEventListener('keydown', esc_, true); bd.remove(); };
    const esc_ = (e) => { if (e.key === 'Escape' && !M.sibuk && !(Dialog && Dialog._aktif)) { e.preventDefault(); e.stopPropagation(); tutup(); } };
    document.addEventListener('keydown', esc_, true);
    bd.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-u]'); if (!b || b.disabled) { if (e.target === bd) tutup(); return; }
      if (b.dataset.u === 'tutup') tutup();
      else if (b.dataset.u === 'terakhir') { tutup(); await jalankanUrungkan(akhir.tugas, 'riwayat', akhir.waktu, akhir.sampah); }
      else if (b.dataset.u === 'csv') {
        const f = bd.querySelector('#nk-u-file').files[0];
        if (!f) { toast('Pilih file CSV rencana dulu.', 'error'); return; }
        let tugas; try { tugas = tugasDariCsv(await f.text()); } catch (er) { await Dialog.info({ judul: 'File CSV Tidak Bisa Dipakai', tipe: 'danger', pesan: er.message }); return; }
        tutup(); await jalankanUrungkan(tugas, 'csv', null);
      }
    });
  }

  // ---------------------------------------------------------------- terapkan
  const NaikKelas = {
    async buka() {
      bangun();
      sebelumFokus = document.activeElement;
      M.centang = { '9': true, '8': true, '7': true };
      M.grup = { '9': [], '8': [], '7': [] };
      modal.classList.remove('keluar'); modal.classList.add('on');
      document.body.classList.add('nk-kunci');
      document.addEventListener('keydown', onKey, true);
      M.memuat = true; gambar();
      await muat(); gambar();
      const t = modal && modal.querySelector('.nk-tutup'); if (t) t.focus({ preventScroll: true });
    },
    tutup() {
      if (!modal || M.sibuk) return;
      document.removeEventListener('keydown', onKey, true);
      document.body.classList.remove('nk-kunci');
      const m = modal; modal = null;
      m.classList.add('keluar'); setTimeout(() => m.remove(), 170);
      try { if (sebelumFokus && document.contains(sebelumFokus)) sebelumFokus.focus({ preventScroll: true }); } catch (e) { }
    },
    async segarkan() { M.memuat = true; gambar(); await muat(); gambar(); },
    bukaUrungkan,

    unduhCsv() {
      const an = analisis(); if (!an.total || an.salah) return;
      const semua = rencanaTahap().reduce((a, t) => a.concat(t.tugas), []);
      unduhTeksCsv(csvTugas(semua), 'rencana-naik-kelas-' + new Date().toISOString().slice(0, 10) + '.csv');
    },

    async terapkan() {
      if (M.sibuk || M.memuat) return;
      const an = analisis(); if (!an.total || an.salah) return;
      const tahap = rencanaTahap();
      const semuaTugas = tahap.reduce((a, t) => a.concat(t.tugas), []);

      // pengaturan ujian/latihan yang dikunci per nama kelas
      let ujianPerubahan = [], ujianGalat = '';
      try { ujianPerubahan = hitungUjian(await bacaUjian(), petaDariTugas(semuaTugas, false)); } catch (e) { ujianGalat = (e && e.message) || 'gagal memeriksa'; }

      const ringkas = tahap.map(t => `${labelTahap(t.jenjang)}: ${t.tugas.length} siswa`).join(', ');
      const daftar = [];
      urutanTahap().forEach(j => baris(j).forEach(r => daftar.push(`${r.tampil} → ${tujuan(r)} (${r.jumlah} siswa)`)));
      if (ujianPerubahan.length) { daftar.push('— Pengaturan ujian/latihan yang ikut diperbarui —'); ujianPerubahan.slice(0, 8).forEach(o => daftar.push(ringkasUjian(o))); if (ujianPerubahan.length > 8) daftar.push(`… dan ${ujianPerubahan.length - 8} lainnya`); }
      const arsipTeks = tahap.some(t => t.jenjang === '9') ? `\n\nKelas 9 lama **diarsipkan** (nama diberi awalan [Arsip ${String(M.tahun).trim()}] dan akun diblokir), bukan dihapus.` : '';
      const ok = await Dialog.konfirmasi({
        judul: 'Naikkan Kelas Sekarang?', tipe: 'success', ikon: 'fa-stairs',
        pesan: `**${an.total} siswa** akan diproses (${ringkas}).` + arsipTeks + `\n\nIkut berubah: nama kelas di Data Siswa, Rekap Nilai, dan Leaderboard (termasuk nilai lama, karena kelas dibaca dari data siswa).` +
          (ujianPerubahan.length ? ` Pengaturan ujian/latihan per nama kelas ikut diperbarui.` : '') + (ujianGalat ? `\n\n**Perhatian:** pengaturan ujian per kelas tidak dapat diperiksa (${ujianGalat}); periksa manual sesudahnya.` : '') +
          `\n\nSaran: unduh rencana (CSV) dulu. Anda bisa mengurungkannya lewat tombol **Urungkan…**.`,
        daftar, teksYa: `Ya, Proses ${an.total} Siswa`
      });
      if (!ok) return;

      M.sibuk = true;
      const p = tampilProses('Menaikkan kelas siswa…');
      const waktu = new Date().toISOString(), tahun = String(M.tahun).trim();
      let gagalTotal = [], selesaiJ = [], galatSampah = ''; const berhasilTugas = [], berhasilSampah = [];
      let ujianGagal = 0;
      try {
        for (const t of tahap) {
          // v43z351: akun di Sampah dipindah LEBIH DULU (satu permintaan). Bila gagal, tahap ini belum menyentuh akun aktif dan tahap berikutnya tidak dijalankan.
          const rs = await kelasSampah(pasangSampah(t, tahun));
          if (!rs.ok) { galatSampah = rs.error; break; }
          rs.data.forEach(m => berhasilSampah.push({ id: m.id, nama: m.nama, tahap: t.jenjang, dari: m.dari, ke: m.ke }));
          const gagal = await antre(t.tugas, async (x) => {
            const data = t.jenjang === '9' ? AU().payloadArsip(x.s, x.dari, tahun, waktu) : { id: x.id, kelas: x.ke };
            const r = await api('updateSiswa', { siswa: JSON.stringify(data) });
            if (r && r.ok) berhasilTugas.push({ id: x.id, nama: x.nama, tahap: x.tahap, dari: x.dari, ke: x.ke });
            return r;
          }, p, labelTahap(t.jenjang));
          if (gagal.length) { gagalTotal = gagal; break; }   // berhenti: jangan lanjut ke tahap berikutnya
          selesaiJ.push(t.jenjang);
        }
        // pengaturan ujian mengikuti tahap yang sudah selesai saja
        const selesaiTugas = semuaTugas.filter(x => selesaiJ.indexOf(x.tahap) >= 0);
        if (selesaiTugas.length && ujianPerubahan.length) {
          const mp = petaDariTugas(selesaiTugas, false);
          const dipakai = ujianPerubahan.length && !gagalTotal.length ? ujianPerubahan : hitungUjian(await bacaUjian(), mp);
          ujianGagal = (await terapkanUjian(dipakai, p)).length;
        }
      } finally { p.tutup(); M.sibuk = false; }

      if (berhasilTugas.length || berhasilSampah.length) tambahRiwayat({ waktu, tahun, tugas: berhasilTugas, sampah: berhasilSampah });
      try { await Guru.muatDaftarSiswa(); } catch (e) { }
      const peringatUjian = ujianGagal ? ` ${ujianGagal} pengaturan ujian per kelas gagal diperbarui, mohon periksa.` : '';
      if (!gagalTotal.length && !galatSampah) {
        toast(`${berhasilTugas.length} siswa berhasil diproses.` + (berhasilSampah.length ? ` ${berhasilSampah.length} akun di Sampah ikut dipindah kelasnya.` : '') + peringatUjian, ujianGagal ? 'warning' : 'success');
        NaikKelas.tutup();
        return;
      }
      // sebagian gagal: segarkan data, matikan tahap yang sudah selesai agar tidak terulang
      selesaiJ.forEach(j => { M.centang[j] = false; });
      await muat(); gambar();
      if (galatSampah) {
        await Dialog.info({ judul: 'Akun di Sampah Belum Bisa Diperbarui', tipe: 'warning',
          pesan: `Kelas akun di **Sampah** gagal diperbarui, sehingga tahap ini dan tahap berikutnya **tidak dijalankan** (akun aktif pada tahap ini belum disentuh). Pastikan fungsi **cbt-api** sudah versi terbaru, lalu tekan Terapkan lagi.\n\nPenyebab: ${galatSampah}`
        });
        return;
      }
      await Dialog.info({
        judul: 'Sebagian Belum Berhasil', tipe: 'warning',
        pesan: `**${gagalTotal.length} siswa** gagal dipindahkan, sehingga tahap berikutnya **tidak dijalankan** agar kelas tidak tercampur. Tahap yang sudah selesai sudah dimatikan di jendela ini dan tercatat untuk **Urungkan…**. Tekan **Terapkan Naik Kelas** lagi untuk mengulang sisanya.` + peringatUjian,
        daftar: gagalTotal.slice(0, 15).map(g => `${g.t.nama} (${g.t.dari}) — ${g.err}`)
      });
    }
  };
  window.NaikKelas = NaikKelas;

  // ---------------------------------------------------------------- tombol di toolbar Data Siswa
  function pasang() {
    const bar = document.querySelector('#tab-siswa .toolbar-actions');
    if (!bar || $('btn-naik-kelas')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'btn-naik-kelas'; b.className = 'violet small';
    b.title = 'Naik kelas massal: arsipkan kelas 9 lama, kelas 8 → 9 dan kelas 7 → 8 sekaligus (bisa diurungkan)';
    b.innerHTML = '<i class="fa-solid fa-stairs"></i> Naik Kelas';
    b.addEventListener('click', () => NaikKelas.buka());
    const ref = $('btn-buka-blokir-tidak-ikut');
    if (ref && ref.parentNode === bar) ref.insertAdjacentElement('afterend', b); else bar.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
