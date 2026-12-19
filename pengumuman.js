/* ============================================================================
   PENGUMUMAN (v43z99x)
   GURU  : Portal Guru > "Pengumuman": tulis, pilih penerima (semua / kelas tertentu), jadwal mulai tayang (tanggal + jam,
           opsional), batas tanggal + jam berakhir tayang (opsional), ubah, hapus, aktifkan/nonaktifkan, tayangkan sekarang, duplikat,
           pratinjau, simpan nonaktif (draf), saring menurut status, dan hapus semua yang sudah berakhir.
   SISWA : kartu di Beranda + pop-up sekali untuk pengumuman baru / yang diubah. Hanya tampil di portal
           siswa (#sw-screen), tidak pernah di layar ujian.
   DATA  : Server -> sheet "Pengumuman" (aksi getPengumuman, simpanPengumuman, hapusPengumuman,
           aturPengumuman, getPengumumanSiswa di Code.gs). Lokal -> localStorage 'cbt_pengumuman_v1'.
   Berdiri sendiri; dimuat SETELAH saran.js.
   ============================================================================ */
'use strict';
const Pengumuman = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const MAKS_JUDUL = 120, MAKS_ISI = 5000;
  const AKSI = ['getPengumuman', 'simpanPengumuman', 'hapusPengumuman', 'aturPengumuman', 'getPengumumanSiswa'];
  const urutKelas = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  // v43z272: "hari ini" dan "sekarang" memakai WITA (UTC+8), bukan zona perangkat, agar sama dengan server
  const witaSkrg = () => new Date(Date.now() + 8 * 3600000);
  const hariIni = () => { const d = witaSkrg(); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  const tgl = (v) => { const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00:00' : v); return isNaN(d) ? '-' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const pesanGalat = (res, bawaan) => /Aksi tidak dikenal/i.test(String(res && res.error)) ? 'Server belum diperbarui. Pasang Code.gs terbaru lalu Deploy ulang (New version).' : ((res && res.error) || bawaan);

  // ---------------- mode lokal (URL server kosong) ----------------
  const KEY = 'cbt_pengumuman_v1';
  const bacaLokal = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const tulisLokal = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* abaikan */ } };
  const dua = (n) => String(n).padStart(2, '0');
  // "yyyy-MM-dd HH:mm" waktu perangkat; bisa dibandingkan sebagai teks dengan p.mulai (sama seperti di Code.gs)
  const sekarangStr = () => { const d = witaSkrg(); return hariIni() + ' ' + dua(d.getUTCHours()) + ':' + dua(d.getUTCMinutes()); };
  // 'nonaktif' | 'berakhir' | 'terjadwal' | 'tayang' -- harus sama dengan statusPengumuman_() di Code.gs
  const statusDari = (p, now) => {
    if (p.aktif === false) return 'nonaktif';
    if (p.sampai && p.sampai < now.slice(0, 10)) return 'berakhir';
    if (p.sampai && p.sampaiJam && p.sampai + ' ' + p.sampaiJam <= now) return 'berakhir'; // jam berakhir tayang (opsional)
    if (p.mulai && p.mulai > now) return 'terjadwal';
    return 'tayang';
  };
  const statusP = (p) => p.status || statusDari(p, sekarangStr());
  const tglJam = (v) => tgl(String(v).slice(0, 10)) + ' pukul ' + String(v).slice(11, 16).replace(':', '.');

  function rutLokal(action, d) {
    const semua = bacaLokal();
    const now = sekarangStr();
    if (action === 'getPengumuman') return { ok: true, data: semua.map((p) => { const n = Object.assign({}, p, { aktif: p.aktif !== false, mulai: p.mulai || '' }); n.status = statusDari(n, now); return n; }) };
    if (action === 'getPengumumanSiswa') {
      const kelas = String((state.user && state.user.kelas) || '').trim();
      return { ok: true, data: semua.filter((p) => statusDari(p, now) === 'tayang' && (!p.kelas.length || p.kelas.includes(kelas))) };
    }
    if (action === 'hapusPengumuman') { tulisLokal(semua.filter((p) => p.id !== d.id)); return { ok: true }; }
    if (action === 'aturPengumuman') {
      const p = semua.find((x) => x.id === d.id);
      if (!p) return { ok: false, error: 'Pengumuman tidak ditemukan.' };
      if (d.aktif === 'ya' || d.aktif === 'tidak') p.aktif = d.aktif === 'ya';
      if (String(d.langsung) === '1') p.mulai = '';
      tulisLokal(semua);
      return { ok: true };
    }
    const isi = { judul: String(d.judul || '').trim().slice(0, MAKS_JUDUL), isi: String(d.isi || '').trim().slice(0, MAKS_ISI), kelas: JSON.parse(d.kelas || '[]'), sampai: d.sampai || '', sampaiJam: d.sampai ? String(d.sampaiJam || '') : '', mulai: d.mulai || '', diubah: new Date().toISOString() };
    if (!isi.judul || !isi.isi) return { ok: false, error: 'Judul dan isi pengumuman wajib diisi.' };
    if (isi.mulai && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(isi.mulai)) return { ok: false, error: 'Waktu mulai tayang tidak sah.' };
    if (isi.mulai && isi.sampai && isi.sampai < isi.mulai.slice(0, 10)) return { ok: false, error: 'Tanggal berakhir tidak boleh sebelum tanggal mulai tayang.' };
    if (isi.sampaiJam && !/^\d{2}:\d{2}$/.test(isi.sampaiJam)) return { ok: false, error: 'Jam berakhir tayang tidak sah.' };
    if (isi.mulai && isi.sampai && isi.sampaiJam && isi.sampai + ' ' + isi.sampaiJam <= isi.mulai) return { ok: false, error: 'Jam berakhir tayang harus setelah waktu mulai tayang.' };
    if (d.id) {
      const p = semua.find((x) => x.id === d.id);
      if (!p) return { ok: false, error: 'Pengumuman tidak ditemukan.' };
      Object.assign(p, isi); // status aktif/nonaktif tidak disentuh
    } else semua.push(Object.assign({ id: 'PG_' + Date.now().toString(36), guruNama: (state.user && state.user.nama) || '', dibuat: isi.diubah, aktif: String(d.aktif) !== 'tidak' }, isi));
    tulisLokal(semua);
    return { ok: true };
  }
  if (typeof LocalBackend !== 'undefined' && LocalBackend && typeof LocalBackend.route === 'function') {
    const asli = LocalBackend.route;
    LocalBackend.route = async function (action, data) {
      return AKSI.includes(action) ? rutLokal(action, data || {}) : asli.call(LocalBackend, action, data);
    };
  }

  // =========================================================================
  // SISI GURU
  // =========================================================================
  // ---------------- pemilih tanggal (kalender; tanggal dipilih, bukan diketik) ----------------
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const isoDari = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dariIso = (v) => new Date(v + 'T00:00:00');
  // Satu pemilih tanggal. c = { nilai, wadah, tombol, teks, x, kal (id elemen), kosong (teks bila belum dipilih),
  //   min() -> tanggal ISO paling awal yang boleh dipilih, cepat: [[label, tambahHari (0 = kosongkan), hapus?]], saatUbah() }
  function buatKal(c) {
    const e = (k) => $(c[k]);
    return {
      bulan: null, // tanggal 1 pada bulan yang sedang ditampilkan
      buka() {
        const v = e('nilai').value, mn = c.min();
        const awal = v && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= mn ? dariIso(v) : dariIso(mn);
        this.bulan = new Date(awal.getFullYear(), awal.getMonth(), 1);
        this.gambar();
        e('kal').classList.remove('hidden');
        e('tombol').setAttribute('aria-expanded', 'true');
        e('wadah').classList.add('terbuka');
      },
      tutup(fokus) {
        e('kal').classList.add('hidden');
        e('tombol').setAttribute('aria-expanded', 'false');
        e('wadah').classList.remove('terbuka');
        if (fokus) e('tombol').focus();
      },
      terbuka() { return !e('kal').classList.contains('hidden'); },
      atur(v) { e('nilai').value = v || ''; this.segar(); if (c.saatUbah) c.saatUbah(); },
      segar() {
        const v = e('nilai').value, ada = /^\d{4}-\d{2}-\d{2}$/.test(v);
        const t = e('teks');
        if (ada) { const d = dariIso(v); t.textContent = NAMA_HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); } else t.textContent = c.kosong;
        t.classList.toggle('kosong', !ada);
        e('x').classList.toggle('hidden', !ada);
      },
      gambar() {
        const T = this.bulan, y = T.getFullYear(), m = T.getMonth(), ini = hariIni(), mn = c.min(), pilih = e('nilai').value;
        const kosongAwal = new Date(y, m, 1).getDay(), jml = new Date(y, m + 1, 0).getDate();
        const bulanMin = dariIso(mn), mundurBoleh = y > bulanMin.getFullYear() || (y === bulanMin.getFullYear() && m > bulanMin.getMonth());
        let sel = '';
        for (let i = 0; i < kosongAwal; i++) sel += '<span class="pm-kal-kosong"></span>';
        for (let d = 1; d <= jml; d++) {
          const v = isoDari(new Date(y, m, d)), lalu = v < mn;
          sel += `<button type="button" class="pm-kal-hr${v === ini ? ' ini' : ''}${v === pilih ? ' pilih' : ''}" data-tgl="${v}"${lalu ? ' disabled' : ''} aria-label="${d} ${BULAN[m]} ${y}"${v === pilih ? ' aria-pressed="true"' : ''}>${d}</button>`;
        }
        e('kal').innerHTML = `
        <div class="pm-kal-kepala">
          <button type="button" class="pm-kal-nav" data-geser="-1" aria-label="Bulan sebelumnya"${mundurBoleh ? '' : ' disabled'}><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
          <b class="pm-kal-judul">${BULAN[m]} ${y}</b>
          <button type="button" class="pm-kal-nav" data-geser="1" aria-label="Bulan berikutnya"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
        </div>
        <div class="pm-kal-pekan">${HARI.map((h) => '<span>' + h + '</span>').join('')}</div>
        <div class="pm-kal-grid">${sel}</div>
        <div class="pm-kal-cepat">${c.cepat.map((q) => `<button type="button"${q[2] ? ' class="hapus"' : ''} data-tambah="${q[1]}">${q[0]}</button>`).join('')}</div>`;
      },
      pasang() {
        e('tombol').addEventListener('click', () => (this.terbuka() ? this.tutup() : this.buka()));
        e('x').addEventListener('click', () => { this.atur(''); this.tutup(); });
        e('kal').addEventListener('click', (ev) => {
          const hr = ev.target.closest('[data-tgl]'), gs = ev.target.closest('[data-geser]'), cp = ev.target.closest('[data-tambah]');
          if (hr && !hr.disabled) { this.atur(hr.dataset.tgl); this.tutup(true); return; }
          if (gs && !gs.disabled) { this.bulan = new Date(this.bulan.getFullYear(), this.bulan.getMonth() + Number(gs.dataset.geser), 1); this.gambar(); return; }
          if (cp) {
            const n = Number(cp.dataset.tambah);
            if (!n) this.atur(''); else { const d = dariIso(c.min()); d.setDate(d.getDate() + n); this.atur(isoDari(d)); }
            this.tutup(true);
          }
        });
        // composedPath dihitung saat klik terjadi, jadi tetap benar walau tombol yang diklik sudah diganti saat kalender digambar ulang
        document.addEventListener('click', (ev) => { if (this.terbuka() && !ev.composedPath().includes(e('wadah'))) this.tutup(); });
        e('wadah').addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && this.terbuka()) { ev.stopPropagation(); this.tutup(true); } });
        this.segar();
      }
    };
  }
  // "Tayang sampai": paling awal hari ini, atau tanggal mulai tayang bila jadwalnya masih di depan
  const Kal = buatKal({
    nilai: 'pm-sampai', wadah: 'pm-tgl', tombol: 'pm-tgl-btn', teks: 'pm-tgl-teks', x: 'pm-tgl-x', kal: 'pm-kal', kosong: 'Pilih tanggal',
    min: () => { const m = $('pm-mulai').value; return m && m > hariIni() ? m : hariIni(); },
    cepat: [['Besok', 1], ['7 hari', 7], ['30 hari', 30], ['Tanpa batas', 0, true]],
    saatUbah: () => { aturJamAkhir(); ringkas(); }
  });
  // "Jadwalkan mulai tayang": kosong = langsung tayang
  const KalMulai = buatKal({
    nilai: 'pm-mulai', wadah: 'pm-mulai-tgl', tombol: 'pm-mulai-btn', teks: 'pm-mulai-teks', x: 'pm-mulai-x', kal: 'pm-mulai-kal', kosong: 'Langsung tayang',
    min: hariIni,
    cepat: [['Besok', 1], ['3 hari', 3], ['Pekan depan', 7], ['Langsung', 0, true]],
    saatUbah: () => { aturJam(); ringkas(); }
  });

  const G = { data: [], kelas: [], editId: '', mulaiAsal: '', filter: 'semua', sibuk: false };
  const terbaruDulu = (a, b) => String(b.dibuat).localeCompare(String(a.dibuat));
  const FILTER = [['semua', 'Semua'], ['tayang', 'Sedang tayang'], ['terjadwal', 'Terjadwal'], ['nonaktif', 'Nonaktif'], ['berakhir', 'Sudah berakhir']];
  const LABEL = { tayang: 'Sedang tayang', terjadwal: 'Terjadwal', nonaktif: 'Nonaktif', berakhir: 'Sudah berakhir' };

  function kelasTerpilih() { return [...document.querySelectorAll('#pm-daftar-kelas input:checked')].map((c) => c.value); }
  function gambarKelas(terpilih) {
    // kelas yang tersimpan di pengumuman tetapi sudah tidak ada siswanya tetap ditampilkan
    const semua = [...new Set(G.kelas.concat(terpilih))].sort(urutKelas);
    $('pm-daftar-kelas').innerHTML = semua.length
      ? semua.map((k) => `<label class="pm-cek"><input type="checkbox" value="${esc(k)}"${terpilih.includes(k) ? ' checked' : ''}> <span>${esc(k)}</span></label>`).join('')
      : '<span class="pm-info">Belum ada kelas di Data Siswa.</span>';
  }
  function pilihPenerima() { $('pm-daftar-kelas').classList.toggle('hidden', $('pm-penerima').value !== 'kelas'); }

  // jam hanya bisa diisi bila tanggal mulai dipilih; bawaan 07.00
  function aturJam() {
    const ada = !!$('pm-mulai').value, j = $('pm-jam');
    j.disabled = !ada;
    if (!ada) j.value = ''; else if (!j.value) j.value = '07:00';
  }
  // jam berakhir hanya bisa diisi bila "Tayang sampai tanggal" dipilih; kosong = tayang sampai akhir hari itu
  function aturJamAkhir() {
    const ada = !!$('pm-sampai').value, j = $('pm-jam-akhir');
    j.disabled = !ada;
    if (!ada) j.value = '';
  }
  const akhirGabung = () => { const d = $('pm-sampai').value, j = $('pm-jam-akhir').value; return d && j ? d + ' ' + j : ''; };
  const jamTeks = (j) => String(j).replace(':', '.');
  const mulaiGabung = () => { const d = $('pm-mulai').value; return d ? d + ' ' + ($('pm-jam').value || '00:00') : ''; };

  // ringkasan jadwal di bawah formulir + teks tombol kirim yang menyesuaikan
  function ringkas() {
    const el = $('pm-ringkas');
    if (!el) return;
    const mulai = mulaiGabung(), sampai = $('pm-sampai').value, akhir = akhirGabung();
    let t, galat = false;
    if (mulai && sampai && sampai < mulai.slice(0, 10)) { t = 'Tanggal berakhir lebih awal dari tanggal mulai tayang. Ubah salah satunya.'; galat = true; }
    else if (mulai && akhir && akhir <= mulai) { t = 'Jam berakhir tayang harus setelah waktu mulai tayang. Ubah salah satunya.'; galat = true; }
    else if (akhir && akhir <= sekarangStr()) { t = 'Jam berakhir tayang sudah lewat. Pilih jam yang akan datang.'; galat = true; }
    else {
      const awal = mulai ? (mulai <= sekarangStr() ? 'Mulai tayang ' + tglJam(mulai) + ' (sudah lewat, jadi langsung tayang)' : 'Dijadwalkan tayang ' + tglJam(mulai)) : 'Langsung tayang setelah dikirim';
      t = awal + (sampai ? ' sampai ' + tgl(sampai) + ($('pm-jam-akhir').value ? ' pukul ' + jamTeks($('pm-jam-akhir').value) + '.' : ' (hari itu masih tayang).') : ' tanpa batas tanggal.');
    }
    el.textContent = t;
    el.classList.toggle('galat', galat);
    const jadwal = !!mulai && !G.editId;
    $('pm-kirim').querySelector('span').textContent = G.editId ? 'Simpan Perubahan' : (jadwal ? 'Jadwalkan Pengumuman' : 'Kirim Pengumuman');
    $('pm-kirim').querySelector('i').className = jadwal ? 'fa-regular fa-calendar-check' : 'fa-solid fa-paper-plane';
  }

  // p = pengumuman yang diisikan; salin = true -> jadi pengumuman BARU (tanpa id, tanpa jadwal/batas lama)
  function isiForm(p, salin) {
    G.editId = p && !salin ? p.id : '';
    G.mulaiAsal = p && !salin ? (p.mulai || '') : '';
    $('pm-judul').value = p ? p.judul : '';
    $('pm-isi').value = p ? p.isi : '';
    Kal.atur(p && !salin ? p.sampai : '');
    if (p && !salin && p.sampai && p.sampaiJam) $('pm-jam-akhir').value = p.sampaiJam;
    KalMulai.atur(p && !salin && p.mulai ? p.mulai.slice(0, 10) : '');
    if (p && !salin && p.mulai) $('pm-jam').value = p.mulai.slice(11, 16);
    Kal.tutup(); KalMulai.tutup();
    $('pm-penerima').value = p && p.kelas.length ? 'kelas' : 'semua';
    gambarKelas(p ? p.kelas : []);
    pilihPenerima();
    $('pm-judul-form').textContent = !p ? 'Tulis Pengumuman' : (salin ? 'Duplikat Pengumuman' : 'Ubah Pengumuman');
    $('pm-batal').querySelector('span').textContent = salin ? 'Batal Salin' : 'Batal Ubah';
    $('pm-batal').classList.toggle('hidden', !p);
    $('pm-draf').classList.toggle('hidden', !!G.editId);
    ringkas();
  }

  function renderFilter() {
    const el = $('pm-filter'), n = { semua: G.data.length };
    FILTER.slice(1).forEach((f) => { n[f[0]] = G.data.filter((p) => statusP(p) === f[0]).length; });
    if (G.filter !== 'semua' && !n[G.filter]) G.filter = 'semua'; // kategori yang dipilih sudah kosong
    el.classList.toggle('hidden', !G.data.length);
    el.innerHTML = FILTER.map((f) => `<button type="button" class="pm-chip${G.filter === f[0] ? ' aktif' : ''}" data-filter="${f[0]}" aria-pressed="${G.filter === f[0]}">${f[1]} <span class="pm-chip-n">${n[f[0]]}</span></button>`).join('');
    $('pm-bersih').classList.toggle('hidden', !n.berakhir);
    $('pm-bersih').querySelector('span').textContent = 'Hapus yang Berakhir (' + n.berakhir + ')';
  }

  function render() {
    const l = $('pm-daftar');
    renderFilter();
    if (!G.data.length) { l.innerHTML = '<div class="pm-kosong"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i><b>Belum ada pengumuman</b><span>Pengumuman yang kamu kirim akan tampil di sini.</span></div>'; return; }
    const tampil = G.data.filter((p) => G.filter === 'semua' || statusP(p) === G.filter).sort(terbaruDulu);
    if (!tampil.length) { l.innerHTML = '<div class="pm-kosong"><b>Tidak ada pengumuman pada kategori ini</b></div>'; return; }
    l.innerHTML = tampil.map((p) => {
      const st = statusP(p), id = esc(p.id);
      const toggle = st === 'berakhir' ? ''
        : (st === 'nonaktif'
          ? `<button type="button" class="secondary small" data-aktif="${id}" data-ke="ya" title="Tayangkan kembali ke siswa"><i class="fa-solid fa-eye"></i> Aktifkan</button>`
          : `<button type="button" class="secondary small" data-aktif="${id}" data-ke="tidak" title="Sembunyikan dari siswa tanpa menghapus"><i class="fa-solid fa-eye-slash"></i> Nonaktifkan</button>`);
      const sekarang = st === 'terjadwal' ? `<button type="button" class="secondary small" data-sekarang="${id}" title="Lewati jadwal, tayang sekarang"><i class="fa-solid fa-bolt"></i> Tayangkan Sekarang</button>` : '';
      return `<article class="pm-item ${st}">
        <header><b>${esc(p.judul)}</b><span class="pm-status">${LABEL[st]}</span></header>
        <p class="pm-teks">${esc(p.isi)}</p>
        <footer>
          <span class="pm-meta">
            <span><i class="fa-solid fa-users" aria-hidden="true"></i> ${p.kelas.length ? 'Kelas ' + esc(p.kelas.join(', ')) : 'Semua siswa'}</span>
            ${p.mulai ? `<span><i class="fa-regular fa-clock" aria-hidden="true"></i> Mulai tayang ${esc(tglJam(p.mulai))}</span>` : ''}
            <span><i class="fa-regular fa-hourglass-half" aria-hidden="true"></i> ${p.sampai ? 'Sampai ' + esc(tgl(p.sampai)) + (p.sampaiJam ? ' pukul ' + esc(jamTeks(p.sampaiJam)) : '') : 'Tanpa batas tanggal'}</span>
            <span><i class="fa-regular fa-calendar" aria-hidden="true"></i> Dibuat ${esc(tgl(p.dibuat))}${p.guruNama ? ' oleh ' + esc(p.guruNama) : ''}</span>
          </span>
          <span class="pm-aksi">
            ${sekarang}${toggle}
            <button type="button" class="secondary small" data-salin="${id}" title="Buat pengumuman baru dari isi ini"><i class="fa-regular fa-copy"></i> Duplikat</button>
            <button type="button" class="secondary small" data-ubah="${id}"><i class="fa-solid fa-pen"></i> Ubah</button>
            <button type="button" class="danger small" data-hapus="${id}"><i class="fa-solid fa-trash-can"></i> Hapus</button>
          </span>
        </footer>
      </article>`;
    }).join('');
  }

  async function muat() {
    const [rp, rs] = await Promise.all([api('getPengumuman', {}), api('getDaftarSiswa', { tanpaFoto: true })]);
    if (rs && rs.ok) G.kelas = [...new Set((rs.data || []).map((s) => String(s.kelas || '').trim()).filter(Boolean))].sort(urutKelas);
    if (!G.editId) gambarKelas(kelasTerpilih());
    if (!rp || !rp.ok) { $('pm-daftar').innerHTML = `<p class="pm-kosong">${esc(pesanGalat(rp, 'Gagal memuat pengumuman.'))}</p>`; return; }
    G.data = rp.data || [];
    render();
  }

  // sebagaiDraf = true -> pengumuman baru disimpan NONAKTIF (belum tayang sampai diaktifkan dari daftar)
  async function kirim(sebagaiDraf) {
    if (G.sibuk) return;
    const judul = $('pm-judul').value.trim(), isi = $('pm-isi').value.trim(), sampai = $('pm-sampai').value, mulai = mulaiGabung();
    const keKelas = $('pm-penerima').value === 'kelas', kelas = keKelas ? kelasTerpilih() : [];
    if (!judul || !isi) { toast('Judul dan isi pengumuman wajib diisi.', 'error'); return; }
    if (keKelas && !kelas.length) { toast('Pilih minimal satu kelas.', 'error'); return; }
    const sampaiJam = sampai ? $('pm-jam-akhir').value : '';
    if (sampai && sampai < hariIni()) { toast('Batas tanggal tayang sudah lewat.', 'error'); return; }
    if (sampaiJam && sampai + ' ' + sampaiJam <= sekarangStr()) { toast('Jam berakhir tayang sudah lewat. Pilih jam yang akan datang.', 'error'); return; }
    if (mulai && sampaiJam && sampai + ' ' + sampaiJam <= mulai) { toast('Jam berakhir tayang harus setelah waktu mulai tayang.', 'error'); return; }
    if (mulai && sampai && sampai < mulai.slice(0, 10)) { toast('Tanggal berakhir tidak boleh sebelum tanggal mulai tayang.', 'error'); return; }
    if (mulai && mulai !== G.mulaiAsal && mulai < sekarangStr()) { toast('Waktu mulai tayang sudah lewat. Kosongkan jadwal agar langsung tayang, atau pilih waktu yang akan datang.', 'error'); return; }
    G.sibuk = true;
    const tombol = [$('pm-kirim'), $('pm-draf')];
    tombol.forEach((b) => { b.disabled = true; });
    try {
      const res = await api('simpanPengumuman', { id: G.editId, judul, isi, kelas: JSON.stringify(kelas), sampai, sampaiJam, mulai, aktif: sebagaiDraf ? 'tidak' : 'ya' });
      if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menyimpan pengumuman.'), 'error'); return; }
      toast(G.editId ? 'Pengumuman diperbarui.' : (sebagaiDraf ? 'Disimpan sebagai nonaktif. Aktifkan dari daftar bila sudah siap tayang.' : (mulai && mulai > sekarangStr() ? 'Pengumuman dijadwalkan.' : 'Pengumuman dikirim.')), 'success');
      isiForm(null);
      await muat();
    } finally { G.sibuk = false; tombol.forEach((b) => { b.disabled = false; }); }
  }

  async function hapus(id) {
    const p = G.data.find((x) => x.id === id);
    if (!p) return;
    if (!(await Dialog.konfirmasi({ judul: 'Hapus Pengumuman?', tipe: 'danger', ikon: 'fa-trash-can', pesan: `**${p.judul}** akan dihapus dan tidak lagi tampil di akun siswa.`, teksYa: 'Ya, Hapus' }))) return;
    const res = await api('hapusPengumuman', { id });
    if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menghapus pengumuman.'), 'error'); return; }
    if (G.editId === id) isiForm(null);
    toast('Pengumuman dihapus.', 'success');
    await muat();
  }

  // aktifkan / nonaktifkan tanpa menghapus
  async function aturAktif(id, ke, btn) {
    if (btn) btn.disabled = true;
    const res = await api('aturPengumuman', { id, aktif: ke });
    if (!res || !res.ok) { if (btn) btn.disabled = false; toast(pesanGalat(res, 'Gagal mengubah status pengumuman.'), 'error'); return; }
    await muat();
    const p = G.data.find((x) => x.id === id), st = p ? statusP(p) : '';
    toast(ke === 'tidak' ? 'Pengumuman dinonaktifkan. Siswa tidak lagi melihatnya.'
      : st === 'berakhir' ? 'Pengumuman diaktifkan, tetapi batas tanggal tayangnya sudah lewat. Ubah tanggalnya agar tampil di siswa.'
      : st === 'terjadwal' ? 'Pengumuman diaktifkan dan akan tayang sesuai jadwal.' : 'Pengumuman diaktifkan dan tayang ke siswa.', 'success');
  }

  async function tayangSekarang(id) {
    const p = G.data.find((x) => x.id === id);
    if (!p) return;
    if (!(await Dialog.konfirmasi({ judul: 'Tayangkan Sekarang?', ikon: 'fa-bolt', pesan: `**${p.judul}** dijadwalkan ${p.mulai ? 'tayang ' + tglJam(p.mulai) : ''}. Jadwal akan dilewati dan pengumuman langsung tayang ke siswa.`, teksYa: 'Ya, Tayangkan' }))) return;
    const res = await api('aturPengumuman', { id, langsung: '1' });
    if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menayangkan pengumuman.'), 'error'); return; }
    if (G.editId === id) isiForm(null);
    toast('Pengumuman langsung tayang.', 'success');
    await muat();
  }

  async function bersihBerakhir() {
    const ids = G.data.filter((p) => statusP(p) === 'berakhir').map((p) => p.id);
    if (!ids.length) return;
    if (!(await Dialog.konfirmasi({ judul: 'Hapus Pengumuman yang Berakhir?', tipe: 'danger', ikon: 'fa-trash-can', pesan: `**${ids.length} pengumuman** yang batas tayangnya sudah lewat akan dihapus permanen. Pengumuman yang sedang tayang, terjadwal, atau nonaktif tidak ikut terhapus.`, teksYa: 'Ya, Hapus' }))) return;
    let gagal = 0, pesan = '';
    for (const id of ids) {
      const r = await api('hapusPengumuman', { id });
      if (!r || !r.ok) { gagal++; pesan = pesan || pesanGalat(r, ''); }
    }
    if (G.editId && ids.includes(G.editId)) isiForm(null);
    await muat();
    toast(gagal ? (ids.length - gagal) + ' dihapus, ' + gagal + ' gagal. ' + pesan : ids.length + ' pengumuman dihapus.', gagal ? 'error' : 'success');
  }

  // pratinjau: tampilan pop-up di akun siswa dengan isi formulir saat ini (tidak menyimpan apa pun)
  function tutupPratinjau() { const m = document.querySelector('.pm-prev'); if (m) m.remove(); document.removeEventListener('keydown', escPratinjau, true); }
  function escPratinjau(e) { if (e.key === 'Escape') { e.stopPropagation(); tutupPratinjau(); } }
  function pratinjau() {
    const judul = $('pm-judul').value.trim(), isi = $('pm-isi').value.trim();
    if (!judul && !isi) { toast('Isi judul atau isi pengumuman dulu untuk melihat pratinjau.', 'error'); return; }
    tutupPratinjau();
    const m = document.createElement('div');
    m.className = 'pm-prev';
    m.innerHTML = `<div class="pm-popup" role="dialog" aria-modal="true" aria-labelledby="pm-prev-judul">
      <h2 id="pm-prev-judul"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Pratinjau Tampilan Siswa</h2>
      <div class="pm-popup-isi">${butir({ judul: judul || '(Tanpa judul)', isi: isi || '(Belum ada isi)', dibuat: new Date().toISOString(), guruNama: (state.user && state.user.nama) || '' })}</div>
      <button type="button" class="pm-mengerti">Tutup Pratinjau</button></div>`;
    document.body.appendChild(m);
    m.addEventListener('click', (e) => { if (e.target === m) tutupPratinjau(); });
    m.querySelector('.pm-mengerti').addEventListener('click', tutupPratinjau);
    document.addEventListener('keydown', escPratinjau, true);
    m.querySelector('.pm-mengerti').focus();
  }

  if ($('tab-pengumuman')) {
    Kal.pasang();
    KalMulai.pasang();
    $('pm-penerima').addEventListener('change', pilihPenerima);
    $('pm-jam').addEventListener('input', ringkas);
    $('pm-jam-akhir').addEventListener('input', ringkas);
    $('pm-kirim').addEventListener('click', () => kirim(false));
    $('pm-draf').addEventListener('click', () => kirim(true));
    $('pm-pratinjau').addEventListener('click', pratinjau);
    $('pm-batal').addEventListener('click', () => isiForm(null));
    $('pm-segarkan').addEventListener('click', muat);
    $('pm-bersih').addEventListener('click', bersihBerakhir);
    $('pm-filter').addEventListener('click', (e) => {
      const f = e.target.closest('[data-filter]');
      if (f) { G.filter = f.dataset.filter; render(); }
    });
    $('pm-daftar').addEventListener('click', (e) => {
      const u = e.target.closest('[data-ubah]'), h = e.target.closest('[data-hapus]'), a = e.target.closest('[data-aktif]'),
        s = e.target.closest('[data-sekarang]'), c = e.target.closest('[data-salin]');
      const ke = (p, salin) => { isiForm(p, salin); $('pm-judul').scrollIntoView({ block: 'center' }); $('pm-judul').focus(); };
      if (u) { const p = G.data.find((x) => x.id === u.dataset.ubah); if (p) ke(p, false); }
      if (c) { const p = G.data.find((x) => x.id === c.dataset.salin); if (p) { ke(p, true); toast('Isi disalin ke formulir. Atur penerima dan jadwal, lalu kirim.', 'success'); } }
      if (h) hapus(h.dataset.hapus);
      if (a) aturAktif(a.dataset.aktif, a.dataset.ke, a);
      if (s) tayangSekarang(s.dataset.sekarang);
    });
    ringkas();
    const _ganti = UI.gantiTabGuru;
    UI.gantiTabGuru = function (tabId) { _ganti.call(UI, tabId); if (tabId === 'tab-pengumuman') muat(); };
  }

  // =========================================================================
  // SISI SISWA
  // =========================================================================
  const S = { siswaId: '', data: [], waktu: 0, memuat: false };
  const kunciDibaca = () => 'cbt_pengumuman_dibaca_' + S.siswaId;
  const tanda = (p) => p.id + '@' + p.diubah;
  const dibaca = () => { try { const a = JSON.parse(localStorage.getItem(kunciDibaca()) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return S.dibaca || []; } };
  const tandaiDibaca = (daftar) => {
    S.dibaca = [...new Set(dibaca().concat(daftar.map(tanda)))].slice(-200);
    try { localStorage.setItem(kunciDibaca(), JSON.stringify(S.dibaca)); } catch (e) { /* penyimpanan penuh/dimatikan */ }
  };
  const portalTampil = () => { const el = $('sw-screen'); return !!el && !el.classList.contains('hidden') && el.offsetParent !== null; };
  const butir = (p) => `<div class="pm-butir"><b class="pm-judul">${esc(p.judul)}</b><p class="pm-teks">${esc(p.isi)}</p><small class="pm-meta"><span><i class="fa-regular fa-calendar" aria-hidden="true"></i> ${esc(tgl(p.dibuat))}</span>${p.guruNama ? '<span><i class="fa-regular fa-user" aria-hidden="true"></i> ' + esc(p.guruNama) + '</span>' : ''}</small></div>`;

  const tutupPopup = () => { const m = document.querySelector('.pm-backdrop'); if (m) m.remove(); };
  function popup() {
    if (!portalTampil() || document.querySelector('.pm-backdrop, .dlg-backdrop')) return;
    const sudah = new Set(dibaca().concat(S.dibaca || []));
    const baru = S.data.filter((p) => !sudah.has(tanda(p)));
    if (!baru.length) return;
    const m = document.createElement('div');
    m.className = 'pm-backdrop';
    m.innerHTML = `<div class="pm-popup" role="dialog" aria-modal="true" aria-labelledby="pm-pop-judul">
      <h2 id="pm-pop-judul"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Pengumuman Baru</h2>
      <div class="pm-popup-isi">${baru.map(butir).join('')}</div>
      <button type="button" class="pm-mengerti">Mengerti</button></div>`;
    document.body.appendChild(m);
    m.querySelector('.pm-mengerti').addEventListener('click', () => { tandaiDibaca(baru); m.remove(); });
    m.querySelector('.pm-mengerti').focus();
  }

  function pasangKartu() {
    const dash = document.querySelector('#sw-screen .sw-dash');
    if (!dash) return;
    const lama = dash.querySelector(':scope > .pm-kartu');
    if (!S.data.length) { if (lama) lama.remove(); return; }
    const isi = `<h3><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Pengumuman</h3>${S.data.map(butir).join('')}`;
    if (lama) { if (lama._isi !== isi) { lama.innerHTML = lama._isi = isi; } return; }
    const kartu = document.createElement('div');
    kartu.className = 'sw-card pm-kartu';
    kartu.innerHTML = kartu._isi = isi;
    dash.insertBefore(kartu, dash.firstChild);
  }

  async function periksaSiswa() {
    const u = (typeof state !== 'undefined' && state.user) || null;
    if (!portalTampil()) { tutupPopup(); return; }
    if (!u || u.role !== 'siswa' || !document.querySelector('#sw-screen .sw-dash')) return;
    if (u.blokir && u.blokir.aktif) { tutupPopup(); return; } // akun diblokir: tidak ada pengumuman, hanya pop up blokir -> login
    if (S.siswaId !== u.id) { S.siswaId = u.id; S.data = []; S.dibaca = []; S.waktu = 0; tutupPopup(); }
    pasangKartu();
    if (S.memuat || Date.now() - S.waktu < 30000) return;
    S.memuat = true;
    try {
      const res = await api('getPengumumanSiswa', { siswaId: u.id });
      if (res && res.ok && state.user && state.user.id === u.id) {
        S.data = (res.data || []).slice().sort(terbaruDulu);
        pasangKartu();
        popup();
      }
    } catch (e) { /* tanpa pengumuman; portal tetap berjalan */ } finally { S.memuat = false; S.waktu = Date.now(); }
  }

  // dipicu setiap kali portal siswa digambar ulang atau ditampilkan / disembunyikan
  if ($('sw-screen')) {
    let jadwal = null;
    const minta = () => { if (!jadwal) jadwal = setTimeout(() => { jadwal = null; periksaSiswa(); }, 150); };
    new MutationObserver(minta).observe($('sw-screen'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    minta();
  }

  return { muat, periksaSiswa };
})();
