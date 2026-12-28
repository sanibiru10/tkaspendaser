/* ============================================================================
   SARAN & MASUKAN (v43z99s)
   SISWA : menu profil pojok kanan atas -> "Saran & Masukan" (tepat SEBELUM "Pengembang Aplikasi").
           Siswa menulis pesan/saran tentang Guru, Soal, Aplikasi, atau hal lain untuk pengembang.
   GURU  : Portal Guru > "Saran & Masukan" -> rekap pesan siswa:
           * Dilihat per kelas atau seluruh siswa (chip kelas), filter kategori, pencarian.
           * Filter waktu (dropdown): Pesan Terbaru | Hari Ini | 7 Hari Terakhir | 30 Hari Terakhir | 365 Hari Terakhir.
           * Unduh PDF (sesuai pilihan yang tampil), Hapus satu pesan, atau Hapus Semua.
   DATA  : Server  -> sheet "Saran" (aksi kirimSaran, getSaran, hapusSaran, hapusSemuaSaran di Code.gs).
           Lokal   -> localStorage 'cbt_saran_v1' (dipasang sebagai tambahan LocalBackend; app.js tidak diubah).
   Berdiri sendiri; tidak mengubah menu/aksi lain. Dimuat SETELAH siswa-mewah.js.
   ============================================================================ */
'use strict';
const Saran = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const MIN = 10; // tanpa batas maksimum karakter
  const KATEGORI = {
    guru:     { label: 'Guru',     ikon: 'fa-chalkboard-user',      warna: '#2563eb', hint: 'Cara mengajar, penjelasan materi, sikap, atau hal lain tentang guru.' },
    soal:     { label: 'Soal',     ikon: 'fa-file-circle-question', warna: '#d97706', hint: 'Soal terlalu sulit/mudah, kalimat kurang jelas, gambar tidak muncul, kunci jawaban meragukan.' },
    aplikasi: { label: 'Aplikasi', ikon: 'fa-mobile-screen-button', warna: '#7c3aed', hint: 'Tampilan, kecepatan, error, fitur yang kamu harapkan, atau kendala saat memakai aplikasi.' },
    lainnya:  { label: 'Lainnya',  ikon: 'fa-lightbulb',            warna: '#0d9488', hint: 'Ide, kritik, atau pesan lain yang ingin kamu sampaikan.' }
  };
  const URUT_KAT = ['guru', 'soal', 'aplikasi', 'lainnya'];
  const FILTER_WAKTU = [
    { v: 'terbaru', t: 'Pesan Terbaru' }, { v: 'hari', t: 'Hari Ini' }, { v: 'minggu', t: '7 Hari Terakhir' },
    { v: 'bulan', t: '30 Hari Terakhir' }, { v: 'tahun', t: '365 Hari Terakhir' }
  ];
  const kat = (k) => KATEGORI[k] || KATEGORI.lainnya;
  const urutKelas = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const tglPanjang = (ms) => new Date(ms).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const tglPendek = (ms) => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const awalHari = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const adaServer = () => { try { return typeof modeServerAktif === 'function' && modeServerAktif(); } catch (e) { return false; } };
  function relatif(ms) {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return 'baru saja';
    if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
    if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    if (s < 86400 * 30) return Math.floor(s / 86400) + ' hari lalu';
    if (s < 86400 * 365) return Math.floor(s / 86400 / 30) + ' bulan lalu';
    return Math.floor(s / 86400 / 365) + ' tahun lalu';
  }
  function inisial(nama) {
    const p = String(nama || '?').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }

  // =========================================================================
  // MODE LOKAL — tambahan untuk LocalBackend (dipakai bila URL server kosong)
  // =========================================================================
  const KEY_LOKAL = 'cbt_saran_v1';
  const bacaLokal = () => { try { const a = JSON.parse(localStorage.getItem(KEY_LOKAL) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const tulisLokal = (a) => { try { localStorage.setItem(KEY_LOKAL, JSON.stringify(a)); } catch (e) { /* abaikan */ } };
  const lokalId = () => 'SR_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
  function bersihPesan(t) { return String(t == null ? '' : t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\r\n?/g, '\n').trim(); }
  function rutLokal(action, d) {
    const semua = bacaLokal();
    if (action === 'kirimSaran') {
      const k = String(d.kategori || '').toLowerCase();
      if (!KATEGORI[k]) return { ok: false, error: 'Pilih kategori saran terlebih dulu.' };
      const pesan = bersihPesan(d.pesan);
      if (pesan.length < MIN) return { ok: false, error: 'Pesan terlalu pendek (minimal ' + MIN + ' karakter).' };
      if (!d.siswaId) return { ok: false, error: 'Sesi tidak valid. Silakan login ulang.' };
      const mine = semua.filter((x) => String(x.siswa_id) === String(d.siswaId));
      const terakhir = mine.reduce((m, x) => Math.max(m, Date.parse(x.waktu) || 0), 0);
      if (Date.now() - terakhir < 20000) return { ok: false, error: 'Tunggu beberapa detik sebelum mengirim pesan lagi.' };
      if (mine.filter((x) => (Date.parse(x.waktu) || 0) >= awalHari(Date.now())).length >= 10) return { ok: false, error: 'Batas pengiriman hari ini tercapai (10 pesan). Silakan coba lagi besok.' };
      semua.push({ id: lokalId(), siswa_id: String(d.siswaId), nama: String(d.nama || 'Siswa').slice(0, 80), kelas: String(d.kelas || '-').slice(0, 30), kategori: k, pesan, waktu: new Date().toISOString() });
      tulisLokal(semua);
      return { ok: true };
    }
    if (action === 'getSaran') return { ok: true, data: semua };
    if (action === 'hapusSaran') {
      let ids = d.ids; try { if (typeof ids === 'string') ids = JSON.parse(ids); } catch (e) { ids = []; }
      const set = new Set((Array.isArray(ids) ? ids : []).map(String));
      tulisLokal(semua.filter((x) => !set.has(String(x.id))));
      return { ok: true, terhapus: set.size };
    }
    if (action === 'hapusSemuaSaran') { tulisLokal([]); return { ok: true, terhapus: semua.length }; }
    return null;
  }
  (function pasangLokal() {
    try {
      if (typeof LocalBackend === 'undefined' || !LocalBackend || typeof LocalBackend.route !== 'function' || LocalBackend.__saran) return;
      const asli = LocalBackend.route;
      LocalBackend.route = async function (action, data) {
        if (action === 'kirimSaran' && data && data.sumber === 'survei') {
          const r = rutLokal(action, data);
          if (r.ok) { const f = await asli.call(LocalBackend, 'fbLokal', data); if (f && f.ujian) { const a = bacaLokal(); Object.assign(a[a.length - 1], { sumber: 'survei', ujianJudul: f.ujian.judul }); tulisLokal(a); } }
          return r;
        }
        if (action === 'kirimSaran' || action === 'getSaran' || action === 'hapusSaran' || action === 'hapusSemuaSaran') return rutLokal(action, data || {});
        return asli.call(LocalBackend, action, data);
      };
      LocalBackend.__saran = true;
    } catch (e) { /* abaikan */ }
  })();

  function pesanGalat(res, bawaan) {
    const e = String((res && res.error) || '');
    if (/Aksi tidak dikenal/i.test(e)) return 'Server belum diperbarui. Minta guru/pengembang memasang Code.gs terbaru lalu Deploy ulang (New version).';
    return e || bawaan;
  }

  // =========================================================================
  // SISI SISWA — menu + jendela kirim saran
  // =========================================================================
  let modal = null, pilihan = '', terkirim = false, sedangKirim = false;

  async function tutupModal(paksa) {
    if (!modal) return;
    const ta = modal.querySelector('.sr-ta');
    if (!paksa && !terkirim && ta && ta.value.trim().length > 0 && !sedangKirim) {
      const ok = await Dialog.konfirmasi({ judul: 'Buang Tulisan Ini?', tipe: 'warning', ikon: 'fa-pen-to-square', pesan: 'Pesanmu **belum dikirim**. Jika ditutup, tulisan akan hilang.', teksYa: 'Ya, Buang', teksBatal: 'Lanjut Menulis' });
      if (!ok || !modal) return;
    }
    const e = modal; modal = null;
    document.removeEventListener('keydown', onKeyModal, true);
    e.classList.add('sr-keluar'); setTimeout(() => e.remove(), 220);
  }
  // Esc menutup jendela saran, kecuali sedang ada dialog konfirmasi (dialog itu menangani Esc sendiri)
  function onKeyModal(ev) { if (ev.key === 'Escape' && !document.querySelector('.dlg-backdrop')) { ev.preventDefault(); tutupModal(false); } }

  function htmlForm() {
    const tiles = URUT_KAT.map((k) => {
      const c = kat(k);
      return `<button type="button" class="sr-tile" data-k="${k}" style="--kw:${c.warna}" aria-pressed="false"><i class="fa-solid ${c.ikon}" aria-hidden="true"></i><span>${c.label}</span></button>`;
    }).join('');
    return `
      <div class="sr-label sr-label-kat">Tentang apa saranmu?<span class="sr-wajib" aria-hidden="true">*</span><span class="sr-wajib-t">wajib dipilih</span></div>
      <div class="sr-tiles perlu" role="group" aria-label="Kategori saran">${tiles}</div>
      <div class="sr-label">Tulis pesanmu</div>
      <div class="sr-ta-wrap">
        <textarea class="sr-ta" rows="5" placeholder="Pilih kategori di atas, lalu tulis saran atau masukanmu di sini..." aria-label="Isi saran dan masukan"></textarea>
        <div class="sr-ta-foot"><span class="sr-hint" aria-live="polite">Minimal ${MIN} karakter.</span><span class="sr-count"><b>0</b> karakter</span></div>
      </div>
      <p class="sr-privasi"><i class="fa-solid fa-user-shield" aria-hidden="true"></i><span>Pesan dikirim <b>beserta nama dan kelasmu</b> dan hanya dibaca guru &amp; pengembang. Sampaikan dengan sopan dan jujur ya.</span></p>
      <div class="sr-galat hidden" role="alert"></div>
      <div class="sr-aksi">
        <button type="button" class="sr-btn sr-batal">Batal</button>
        <button type="button" class="sr-btn sr-kirim" disabled><i class="fa-solid fa-paper-plane" aria-hidden="true"></i><span>Kirim Saran</span></button>
      </div>`;
  }

  function bukaSiswa() {
    document.querySelectorAll('.anbk-usermenu').forEach((m) => m.classList.add('hidden'));
    if (modal) modal.remove();
    pilihan = ''; terkirim = false; sedangKirim = false;
    modal = document.createElement('div');
    modal.className = 'sr-backdrop';
    modal.innerHTML = `
      <div class="sr-card" role="dialog" aria-modal="true" aria-labelledby="sr-judul">
        <div class="sr-head">
          <span class="sr-medali" aria-hidden="true"><i class="fa-solid fa-comments"></i></span>
          <div class="sr-head-t"><span class="sr-lencana">Kotak Masukan</span><h2 id="sr-judul">Saran &amp; Masukan</h2><p>Suaramu membantu kami jadi lebih baik.</p></div>
          <button type="button" class="sr-x" aria-label="Tutup"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div class="sr-body">${htmlForm()}</div>
      </div>`;
    document.body.appendChild(modal);
    document.addEventListener('keydown', onKeyModal, true);
    modal.addEventListener('click', (e) => { if (e.target === modal) tutupModal(false); });
    modal.querySelector('.sr-x').addEventListener('click', () => tutupModal(false));
    pasangForm();
  }

  function pasangForm() {
    const ta = modal.querySelector('.sr-ta'), btn = modal.querySelector('.sr-kirim'), cnt = modal.querySelector('.sr-count b');
    const hint = modal.querySelector('.sr-hint'), galat = modal.querySelector('.sr-galat');
    const perbarui = () => {
      const n = ta.value.trim().length;
      cnt.textContent = ta.value.length;
      // tombol tetap bisa diklik; bila belum lengkap, klik akan menjelaskan apa yang kurang (lihat kirim())
      btn.disabled = sedangKirim;
      btn.classList.toggle('belum', !(pilihan && n >= MIN));
      hint.textContent = !pilihan ? 'Pilih kategori terlebih dulu.' : (n < MIN ? 'Minimal ' + MIN + ' karakter (kurang ' + (MIN - n) + ').' : 'Siap dikirim.');
      hint.classList.toggle('siap', !!pilihan && n >= MIN);
    };
    modal.querySelectorAll('.sr-tile').forEach((t) => t.addEventListener('click', () => {
      pilihan = t.dataset.k;
      modal.querySelectorAll('.sr-tile').forEach((x) => { const on = x === t; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      modal.querySelector('.sr-tiles').classList.remove('perlu', 'salah', 'getar');
      modal.querySelector('.sr-label-kat').classList.remove('salah');
      galat.classList.add('hidden');
      ta.placeholder = kat(pilihan).hint; ta.focus(); perbarui();
    }));
    ta.addEventListener('input', () => { galat.classList.add('hidden'); perbarui(); });
    modal.querySelector('.sr-batal').addEventListener('click', () => tutupModal(false));
    modal.querySelector('.sr-tiles').addEventListener('animationend', (e) => { if (e.animationName === 'sr-getar') e.currentTarget.classList.remove('getar'); });
    btn.addEventListener('click', kirim);
    perbarui();
    setTimeout(() => { const t = modal && modal.querySelector('.sr-tile'); if (t) t.focus(); }, 80);
  }

  async function kirim() {
    if (!modal || sedangKirim) return;
    const ta = modal.querySelector('.sr-ta'), btn = modal.querySelector('.sr-kirim'), galat = modal.querySelector('.sr-galat');
    const pesan = ta.value.trim();
    if (!pilihan) {
      // kategori belum dipilih: kartu bergetar + pesan jelas, kartu digulir ke tengah layar
      const tiles = modal.querySelector('.sr-tiles');
      tiles.classList.add('salah'); modal.querySelector('.sr-label-kat').classList.add('salah');
      tiles.classList.remove('getar'); void tiles.offsetWidth; tiles.classList.add('getar');
      galat.textContent = 'Pilih dulu tentang apa saranmu: Guru, Soal, Aplikasi, atau Lainnya.';
      galat.classList.remove('hidden');
      try { tiles.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      return;
    }
    if (pesan.length < MIN) {
      galat.textContent = 'Pesanmu masih kurang ' + (MIN - pesan.length) + ' karakter (minimal ' + MIN + ' karakter).';
      galat.classList.remove('hidden'); ta.focus();
      return;
    }
    const u = (typeof state !== 'undefined' && state.user) || {};
    sedangKirim = true; btn.disabled = true; btn.classList.add('memuat');
    btn.querySelector('span').textContent = 'Mengirim...';
    let res;
    try {
      res = await api('kirimSaran', { siswaId: u.id, deviceId: (typeof state !== 'undefined' && state.deviceId) || '', nama: u.nama || '', kelas: u.kelas || '', kategori: pilihan, pesan });
    } catch (e) { res = { ok: false, error: String(e && e.message || e) }; }
    sedangKirim = false;
    if (!modal) return;
    if (res && res.ok) { terkirim = true; tampilSukses(u); return; }
    btn.classList.remove('memuat'); btn.querySelector('span').textContent = 'Kirim Saran'; btn.disabled = false;
    galat.textContent = pesanGalat(res, 'Gagal mengirim saran. Periksa koneksi lalu coba lagi.');
    galat.classList.remove('hidden');
  }

  function tampilSukses(u) {
    const body = modal.querySelector('.sr-body');
    const nama = String((u && u.nama) || '').trim().split(/\s+/)[0] || 'Sahabat';
    body.innerHTML = `
      <div class="sr-sukses">
        <div class="sr-centang" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="none"/><path fill="none" d="M14 27l8 8 16-17"/></svg></div>
        <h3>Terima kasih, ${esc(nama)}!</h3>
        <p>Saran dan masukanmu sudah terkirim.<br>Kami akan membacanya dengan penuh perhatian.</p>
        <div class="sr-aksi sr-aksi-tengah">
          <button type="button" class="sr-btn sr-lagi"><i class="fa-solid fa-pen" aria-hidden="true"></i><span>Tulis Lagi</span></button>
          <button type="button" class="sr-btn sr-kirim sr-tutup"><span>Selesai</span></button>
        </div>
      </div>`;
    body.querySelector('.sr-tutup').addEventListener('click', () => tutupModal(true));
    body.querySelector('.sr-lagi').addEventListener('click', () => { pilihan = ''; terkirim = false; body.innerHTML = htmlForm(); pasangForm(); });
    setTimeout(() => { const b = body.querySelector('.sr-tutup'); if (b) b.focus(); }, 60);
  }

  function pasangMenuSiswa() {
    document.querySelectorAll('.anbk-usermenu').forEach((m) => {
      if (m.querySelector('.sm-saran')) return;
      const dev = m.querySelector('.sm-dev');
      const keluar = [...m.querySelectorAll('button')].find((b) => /Auth\.logout/.test(b.getAttribute('onclick') || ''));
      if (!dev && !keluar) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sm-saran'; b.setAttribute('data-aksi', 'saran');
      b.innerHTML = '<i class="fa-solid fa-comment-dots" aria-hidden="true"></i><span class="sm-saran-t"><b>Saran &amp; Masukan</b><small>Untuk guru, soal &amp; aplikasi</small></span><i class="fa-solid fa-chevron-right sm-go" aria-hidden="true"></i>';
      b.addEventListener('click', bukaSiswa);
      if (dev) m.insertBefore(b, dev);
      else m.insertBefore(b, keluar);
    });
  }
  // menu dipastikan lengkap setiap kali lencana akun diketuk (sebelum menu terbuka)
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.anbk-user')) pasangMenuSiswa(); }, true);
  pasangMenuSiswa();

  // =========================================================================
  // SISI GURU — tab rekap saran
  // =========================================================================
  const G = { data: [], dimuat: false, memuat: false, waktuMuat: 0, kelas: '', kat: '', waktu: 'terbaru', cari: '', angkatan: '', ujian: '', ajaran: '' };
  // v43z616: tahun ajaran Juli-Juni, supaya "Kelas 9" tahun ini tidak tercampur tahun lalu.
  const ajaranDari = (ms) => { if (!ms) return ''; const d = new Date(ms), y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; return y + '/' + (y + 1); };
  const cocokAjaran = (r) => !G.ajaran || ajaranDari(r.ms) === G.ajaran;
  const LAIN = 'lain';   // kelas yang angkatannya tidak dikenali
  // v43z615: angkatan dibaca dari nama kelas pada pesan (9A, 8 B, VII-C).
  const angkatanDari = (k) => { const m = /^\s*(?:kelas\s*)?(IX|VIII|VII|9|8|7)(?![0-9IVX])/i.exec(String(k)); return m ? ({ IX: '9', VIII: '8', VII: '7' }[m[1].toUpperCase()] || m[1]) : ''; };
  const TANPA_UJIAN = '-';   // pesan yang tidak membawa nama ujian
  const cocokAngkatan = (r) => !G.angkatan || (angkatanDari(r.kelas) || LAIN) === G.angkatan;
  const cocokUjian = (r) => !G.ujian || (G.ujian === TANPA_UJIAN ? !r.ujian : r.ujian === G.ujian);
  const labelUjian = () => !G.ujian ? 'Semua ujian' : (G.ujian === TANPA_UJIAN ? 'Tanpa nama ujian' : G.ujian);

  function normalisasi(r) {
    const w = Date.parse(r.waktu);
    return { id: String(r.id), siswa_id: String(r.siswa_id || ''), nama: String(r.nama || 'Siswa'), kelas: String(r.kelas == null || String(r.kelas).trim() === '' ? '-' : r.kelas).trim(), kategori: KATEGORI[r.kategori] ? r.kategori : 'lainnya', pesan: String(r.pesan || ''), ms: isNaN(w) ? 0 : w, survei: r.sumber === 'survei', ujian: String(r.ujianJudul || r.ujian_judul || '') };
  }
  function batasWaktu(v) {
    const sekarang = Date.now(), h0 = awalHari(sekarang), H = 86400000;
    if (v === 'hari') return { dari: h0, label: 'Hari ini, ' + tglPendek(sekarang) };
    if (v === 'minggu') return { dari: h0 - 6 * H, label: tglPendek(h0 - 6 * H) + ' - ' + tglPendek(sekarang) };
    if (v === 'bulan') return { dari: h0 - 29 * H, label: tglPendek(h0 - 29 * H) + ' - ' + tglPendek(sekarang) };
    if (v === 'tahun') return { dari: h0 - 364 * H, label: tglPendek(h0 - 364 * H) + ' - ' + tglPendek(sekarang) };
    return { dari: 0, label: 'Semua pesan, urut dari yang terbaru' };
  }
  function saring(abaikanKelas, abaikanAngkatan) {
    const b = batasWaktu(G.waktu), q = G.cari.trim().toLowerCase();
    return G.data.filter((r) =>
      r.ms >= b.dari && cocokUjian(r) && cocokAjaran(r) && (abaikanAngkatan || cocokAngkatan(r)) && (!G.kat || r.kategori === G.kat) && (abaikanKelas || !G.kelas || r.kelas === G.kelas) &&
      (!q || (r.nama + ' ' + r.pesan + ' ' + r.kelas + ' ' + (r.survei ? 'survei ' + r.ujian : '')).toLowerCase().includes(q))
    ).sort((a, c) => c.ms - a.ms);
  }

  async function muat(btn, diam) {
    if (G.memuat) return;
    G.memuat = true;
    const info = $('sr-info');
    if (btn) btn.disabled = true;
    if (info && !diam) info.textContent = 'Memuat...';
    try {
      const res = await api('getSaran', { guruId: state.user.id });
      if (!res || !res.ok) throw new Error(pesanGalat(res, 'Gagal memuat saran.'));
      G.data = (res.data || []).filter((r) => r && r.id).map(normalisasi);
      G.dimuat = true; G.waktuMuat = Date.now();
      rapikanFilter();
      if (info) info.textContent = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      if (info) info.textContent = '';
      toast(String(e && e.message || e), 'error');
      const l = $('sr-daftar'); if (l && !G.dimuat) l.innerHTML = `<div class="sr-kosong"><i class="fa-solid fa-triangle-exclamation"></i><b>Data belum bisa dimuat</b><span>${esc(e && e.message || e)}</span></div>`;
    } finally { G.memuat = false; if (btn) btn.disabled = false; }
    if (G.dimuat) render();
  }

  // v43z624: daftar filter yang sedang aktif (untuk lencana, ringkasan, dan tombol Reset)
  function filterAktif() {
    const a = [];
    if (G.angkatan) a.push(G.angkatan === LAIN ? 'Kelas lain' : 'Angkatan ' + G.angkatan);
    if (G.kelas) a.push('Kelas ' + G.kelas);
    if (G.kat) a.push(kat(G.kat).label);
    if (G.waktu !== 'terbaru') a.push((FILTER_WAKTU.find((o) => o.v === G.waktu) || {}).t || G.waktu);
    if (G.ujian) a.push(labelUjian());
    if (G.ajaran) a.push('TA ' + G.ajaran);
    if (G.cari.trim()) a.push('Cari "' + G.cari.trim() + '"');
    return a;
  }
  function perbaruiBarFilter() {
    const a = filterAktif();
    const jml = $('sr-jml-filter'), rs = $('sr-btn-reset'), ak = $('sr-aktif'), bar = $('sr-bar-filter');
    if (jml) { jml.textContent = a.length; jml.hidden = !a.length; }
    if (rs) rs.hidden = !a.length;
    if (ak) { ak.textContent = a.length ? 'Aktif: ' + a.join(' \u00B7 ') : ''; ak.hidden = !a.length; }
    if (bar) bar.classList.toggle('ada', !!a.length);
  }
  // Dropdown buatan (filter-siswa-mewah.js) tidak tahu bila nilai <select> diubah lewat kode: samakan tulisannya.
  function samakanPilihan(sel) {
    const w = sel && sel.closest && sel.closest('.fs-pilih'); if (!w) return;
    const l = w.querySelector('.fs-label'), o = sel.options[sel.selectedIndex];
    if (l) l.textContent = o ? o.text : '';
    w.classList.toggle('fs-aktif', !!sel.value);
  }
  // v43z626: sesudah hapus/segarkan, filter yang datanya sudah tidak ada dikembalikan ke "Semua" (waktu & pencarian dibiarkan).
  function rapikanFilter() {
    const sebelum = filterAktif().length;
    if (G.angkatan && !G.data.some(cocokAngkatan)) G.angkatan = '';
    if (G.kelas && !G.data.some((r) => r.kelas === G.kelas)) G.kelas = '';
    if (G.ujian && !G.data.some((r) => cocokUjian(r) && cocokAngkatan(r))) G.ujian = '';
    if (G.ajaran && !G.data.some(cocokAjaran)) G.ajaran = '';
    if (G.kat && !G.data.some((r) => r.kategori === G.kat)) G.kat = '';
    return filterAktif().length < sebelum;
  }
  const INFO_RAPI = ' Filter yang sudah kosong dikembalikan ke "Semua".';
  function lipat() {
    const b = $('sr-btn-filter'), p = b && b.closest('.panel'); if (!p) return;
    b.setAttribute('aria-expanded', p.classList.toggle('sr-buka') ? 'true' : 'false');
  }
  function reset() {
    Object.assign(G, { kelas: '', kat: '', waktu: 'terbaru', cari: '', angkatan: '', ujian: '', ajaran: '' });
    const c = $('sr-cari'); if (c) c.value = '';
    render();
    // tombol Reset tersembunyi setelah dipakai: fokus dipindah agar tidak hilang (pengguna papan ketik)
    const b = $('sr-btn-filter'); if (b && b.offsetParent) b.focus({ preventScroll: true });
  }

  function render() {
    if (!$('sr-daftar')) return;
    // --- kontrol ---
    const wsel = $('sr-waktu'); if (wsel && !wsel.options.length) wsel.innerHTML = FILTER_WAKTU.map((o) => `<option value="${o.v}">${o.t}</option>`).join(''); if (wsel) wsel.value = G.waktu;
    const dasar = saring(true);   // tanpa filter kelas -> untuk hitungan chip kelas
    const daftarKelas = [...new Set(G.data.filter(cocokAngkatan).map((r) => r.kelas))].sort(urutKelas);
    const usel = $('sr-ujian');
    if (usel) {
      const nama = [...new Set(G.data.filter(cocokAngkatan).map((r) => r.ujian).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
      const opsi = '<option value="">Semua Ujian</option>' + nama.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('') + `<option value="${TANPA_UJIAN}">Tanpa nama ujian</option>`;
      if (usel._opsi !== opsi) { usel.innerHTML = opsi; usel._opsi = opsi; }
      if (usel.value !== G.ujian) usel.value = G.ujian;
    }
    const asel = $('sr-ajaran');
    if (asel) {
      const th = [...new Set(G.data.map((r) => ajaranDari(r.ms)).filter(Boolean))].sort().reverse();
      const opsiA = '<option value="">Semua Tahun Ajaran</option>' + th.map((t) => `<option value="${t}">Tahun Ajaran ${t}</option>`).join('');
      if (asel._opsi !== opsiA) { asel.innerHTML = opsiA; asel._opsi = opsiA; }
      if (asel.value !== G.ajaran) asel.value = G.ajaran;
    }
    [wsel, usel, asel].forEach(samakanPilihan);
    perbaruiBarFilter();
    const semuaAngkatan = saring(true, true);
    const elA = $('sr-chips-angkatan');
    if (elA) elA.innerHTML = ['', '9', '8', '7', ...(G.data.some((r) => !angkatanDari(r.kelas)) ? [LAIN] : [])].map((a) => `<button type="button" class="am-chip${G.angkatan === a ? ' on' : ''}" data-angkatan="${a}">${a === LAIN ? 'Kelas Lain' : a ? 'Kelas ' + a : 'Semua Angkatan'}<em>${a ? semuaAngkatan.filter((r) => (angkatanDari(r.kelas) || LAIN) === a).length : semuaAngkatan.length}</em></button>`).join('');
    const hit = {}; dasar.forEach((r) => { hit[r.kelas] = (hit[r.kelas] || 0) + 1; });
    $('sr-chips-kelas').innerHTML =
      `<button type="button" class="am-chip${G.kelas ? '' : ' on'}" data-kelas="">Semua Kelas<em>${dasar.length}</em></button>` +
      daftarKelas.map((k) => `<button type="button" class="am-chip${G.kelas === k ? ' on' : ''}" data-kelas="${esc(k)}">${esc(k)}<em>${hit[k] || 0}</em></button>`).join('');
    $('sr-chips-kat').innerHTML =
      `<button type="button" class="am-chip${G.kat ? '' : ' on'}" data-kat="">Semua</button>` +
      URUT_KAT.map((k) => `<button type="button" class="am-chip${G.kat === k ? ' on' : ''}" data-kat="${k}"><i class="fa-solid ${kat(k).ikon}"></i>${kat(k).label}</button>`).join('');

    const tampil = saring(false);
    const b = batasWaktu(G.waktu);
    // --- statistik ---
    const cKat = { guru: 0, soal: 0, aplikasi: 0, lainnya: 0 }; tampil.forEach((r) => { cKat[r.kategori]++; });
    const pengirim = new Set(tampil.map((r) => r.siswa_id || r.nama)).size;
    const stat = (n, t, w, ik) => `<div class="sr-stat" style="--kw:${w}"><i class="fa-solid ${ik}"></i><div><b>${n}</b><span>${t}</span></div></div>`;
    $('sr-stats').innerHTML = stat(tampil.length, 'Pesan Tampil', '#1d4f8c', 'fa-inbox') + stat(pengirim, 'Siswa Pengirim', '#0e7490', 'fa-user-group') +
      URUT_KAT.map((k) => stat(cKat[k], kat(k).label, kat(k).warna, kat(k).ikon)).join('');
    $('sr-info-hasil').innerHTML = `<i class="fa-regular fa-calendar"></i> ${esc(b.label)} &nbsp;•&nbsp; <b>${tampil.length}</b> dari ${G.data.length} pesan`;

    // --- daftar ---
    const l = $('sr-daftar');
    if (!G.data.length) { l.innerHTML = `<div class="sr-kosong"><i class="fa-regular fa-comments"></i><b>Belum ada pesan masuk</b><span>Saran dan masukan yang dikirim siswa dari menu profil akan muncul di sini.</span></div>`; }
    else if (!tampil.length) { l.innerHTML = `<div class="sr-kosong"><i class="fa-solid fa-filter-circle-xmark"></i><b>Tidak ada pesan pada pilihan ini</b><span>Ubah filter angkatan, kelas, kategori, ujian, atau waktu.</span></div>`; }
    else {
      l.innerHTML = tampil.map((r, i) => {
        const c = kat(r.kategori);
        return `<article class="sr-item" style="--kw:${c.warna};animation-delay:${Math.min(i, 12) * 28}ms" data-id="${esc(r.id)}">
          <div class="sr-av" aria-hidden="true">${esc(inisial(r.nama))}</div>
          <div class="sr-isi">
            <header class="sr-meta">
              <b class="sr-nama">${esc(r.nama)}</b>
              <span class="sr-kls"><i class="fa-solid fa-people-roof"></i>Kelas ${esc(r.kelas)}</span>
              <span class="sr-kat"><i class="fa-solid ${c.ikon}"></i>${c.label}</span>
              ${r.survei ? `<span class="sr-kat"><i class="fa-solid fa-square-poll-vertical"></i>Dari survei${r.ujian ? ' · ' + esc(r.ujian) : ''}</span>` : ''}
            </header>
            <p class="sr-pesan">${esc(r.pesan)}</p>
            <footer class="sr-waktu"><i class="fa-regular fa-clock"></i> ${r.ms ? esc(tglPanjang(r.ms)) + ' &middot; ' + esc(relatif(r.ms)) : '-'}</footer>
          </div>
          <button type="button" class="sr-hapus" data-hapus="${esc(r.id)}" title="Hapus pesan ini" aria-label="Hapus pesan dari ${esc(r.nama)}"><i class="fa-regular fa-trash-can"></i></button>
        </article>`;
      }).join('');
    }
    const tampilBtn = $('sr-btn-hapus-tampil'); if (tampilBtn) tampilBtn.disabled = !tampil.length;
    const semuaBtn = $('sr-btn-hapus-semua'); if (semuaBtn) semuaBtn.disabled = !G.data.length;
    const pdfBtn = $('sr-btn-pdf'); if (pdfBtn) pdfBtn.disabled = !tampil.length;
  }

  function pilihAngkatan(a) { G.angkatan = a || ''; if (G.kelas && G.angkatan && (angkatanDari(G.kelas) || LAIN) !== G.angkatan) G.kelas = ''; if (G.ujian && !G.data.some((r) => cocokUjian(r) && cocokAngkatan(r))) G.ujian = ''; render(); }
  function pilihAjaran(v) { G.ajaran = v || ''; render(); }
  function pilihUjian(v) { G.ujian = v || ''; render(); }
  function pilihKelas(k) { G.kelas = k || ''; render(); }
  function pilihKat(k) { G.kat = k || ''; render(); }
  function pilihWaktu(v) { G.waktu = v || 'terbaru'; render(); }
  function cari(v) { G.cari = String(v || ''); render(); }

  async function hapusSatu(id) {
    const r = G.data.find((x) => x.id === String(id)); if (!r) return;
    const ok = await Dialog.konfirmasi({
      judul: 'Hapus Pesan Ini?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `Pesan dari **${r.nama}** (Kelas ${r.kelas}) akan dihapus permanen dan tidak bisa dikembalikan.`, teksYa: 'Ya, Hapus'
    });
    if (!ok) return;
    const res = await api('hapusSaran', { guruId: state.user.id, ids: JSON.stringify([r.id]) });
    if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menghapus pesan.'), 'error'); return; }
    G.data = G.data.filter((x) => x.id !== r.id);
    toast('Pesan dihapus.' + (rapikanFilter() ? INFO_RAPI : ''), 'success'); render();
  }
  // v43z616: hanya pesan yang lolos filter saat ini.
  async function hapusTampil() {
    const rows = saring(false); if (!rows.length) return;
    const h = ringkasan(), w = FILTER_WAKTU.find((o) => o.v === G.waktu);
    const ok = await Dialog.konfirmasi({
      judul: 'Hapus Pesan yang Tampil?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `**${rows.length} dari ${G.data.length} pesan** akan dihapus permanen dan tidak bisa dikembalikan.\n\nFilter: ${h.kelasLabel}, ${h.katLabel}, ${h.ujianLabel}, ${w.t}${G.ajaran ? ', ' + G.ajaran : ''}${G.cari.trim() ? ', pencarian "' + G.cari.trim() + '"' : ''}.\n\nUnduh PDF terlebih dulu bila masih diperlukan.`,
      ketik: 'HAPUS', teksYa: 'Hapus yang Tampil'
    });
    if (!ok) return;
    const ids = rows.map((r) => r.id);
    const res = await api('hapusSaran', { guruId: state.user.id, ids: JSON.stringify(ids) });
    if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menghapus pesan.'), 'error'); return; }
    G.data = G.data.filter((x) => !ids.includes(x.id));
    toast(ids.length + ' pesan dihapus.' + (rapikanFilter() ? INFO_RAPI : ''), 'success'); render();
  }
  async function hapusSemua() {
    if (!G.data.length) return;
    const ok = await Dialog.konfirmasi({
      judul: 'Hapus Semua Pesan?', tipe: 'danger', ikon: 'fa-trash-can-arrow-up',
      pesan: `**Seluruh ${G.data.length} pesan** saran & masukan dari semua kelas akan dihapus permanen dan tidak bisa dikembalikan.\n\nUnduh PDF terlebih dulu bila rekapnya masih diperlukan.`,
      ketik: 'HAPUS', teksYa: 'Hapus Semua'
    });
    if (!ok) return;
    const res = await api('hapusSemuaSaran', { guruId: state.user.id });
    if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menghapus semua pesan.'), 'error'); return; }
    G.data = []; rapikanFilter();
    toast('Semua pesan telah dihapus.', 'success'); render();
  }

  // ---------------- PDF ----------------
  const pdfTeks = (s) => String(s == null ? '' : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '?');
  const bersihNama = (t) => String(t).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').trim().slice(0, 40);
  function ringkasan() {
    const tampil = saring(false), b = batasWaktu(G.waktu);
    const w = FILTER_WAKTU.find((o) => o.v === G.waktu);
    return {
      rows: tampil, periode: w.t + ' (' + b.label + ')' + (G.ajaran ? ', tahun ajaran ' + G.ajaran : ''), kelasLabel: G.kelas ? 'Kelas ' + G.kelas : (G.angkatan ? (G.angkatan === LAIN ? 'Kelas lain' : 'Semua kelas ' + G.angkatan) : 'Semua kelas'), ujianLabel: labelUjian(),
      katLabel: G.kat ? kat(G.kat).label : 'Semua kategori',
      perKelas: [...new Set(tampil.map((r) => r.kelas))].sort(urutKelas).map((k) => ({ kelas: k, n: tampil.filter((r) => r.kelas === k).length }))
    };
  }
  async function unduhPdf() {
    const h = ringkasan();
    if (!G.dimuat) { toast('Data belum selesai dimuat. Tunggu sebentar lalu coba lagi.', 'error'); return; }
    if (!h.rows.length) { toast('Tidak ada pesan pada pilihan ini untuk diunduh.', 'error'); return; }
    try { await muatPustaka_('jspdf'); } catch (e) { toast('Pustaka PDF tidak dapat dimuat. Memakai jendela cetak: pilih "Simpan sebagai PDF".', 'info'); cetakCadangan(h); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const W = 210, H = 297, M = 14, ISI = W - 2 * M, LH = 4.4;
    const { namaSekolah } = Guru._identitasSekolah_();
    const waktuCetak = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const T = (s, x, y, o) => doc.text(pdfTeks(s), x, y, o);
    const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    let y = M;

    // kop
    doc.setFillColor(20, 40, 75); doc.rect(0, 0, W, 4, 'F'); doc.setFillColor(226, 180, 74); doc.rect(0, 4, W, 1, 'F');
    y = M + 4;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(20, 40, 75); T(namaSekolah, M, y + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(108, 117, 125); T('Sistem Ujian Online (CBT)', M, y + 9);
    doc.setDrawColor(29, 79, 140); doc.setLineWidth(0.6); doc.line(M, y + 12, W - M, y + 12);
    y += 20;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(31, 42, 55); T('Rekap Saran & Masukan Siswa', M, y); y += 6.5;
    const info = [['Kelas', h.kelasLabel], ['Kategori', h.katLabel], ['Ujian', h.ujianLabel], ['Periode', h.periode], ['Jumlah pesan', h.rows.length + ' dari ' + G.data.length + ' pesan'], ['Tanggal cetak', waktuCetak]];
    doc.setFontSize(9);
    info.forEach(([k, v]) => {
      doc.setFont('helvetica', 'bold'); doc.setTextColor(31, 42, 55); T(k, M, y);
      doc.setFont('helvetica', 'normal'); const ls = doc.splitTextToSize(pdfTeks(': ' + v), ISI - 30); doc.text(ls, M + 30, y); y += LH * ls.length;
    });
    y += 2;

    // ringkasan per kelas (hanya bila semua kelas & > 1 kelas)
    if (!G.kelas && h.perKelas.length > 1) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(31, 42, 55); T('Ringkasan per Kelas', M, y); y += 3;
      doc.setFillColor(29, 79, 140); doc.rect(M, y, ISI, 6.5, 'F');
      doc.setFontSize(8.5); doc.setTextColor(255, 255, 255); T('Kelas', M + 3, y + 4.5); T('Jumlah Pesan', M + ISI - 3, y + 4.5, { align: 'right' }); y += 6.5;
      h.perKelas.forEach((k, i) => {
        if (y > H - 24) { doc.addPage(); y = M; }
        if (i % 2 === 0) { doc.setFillColor(243, 247, 253); doc.rect(M, y, ISI, 6, 'F'); }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(31, 42, 55);
        T('Kelas ' + k.kelas, M + 3, y + 4.2); T(String(k.n), M + ISI - 3, y + 4.2, { align: 'right' }); y += 6;
      });
      y += 5;
    }

    // daftar pesan, dikelompokkan per kelas
    const kelasUrut = [...new Set(h.rows.map((r) => r.kelas))].sort(urutKelas);
    let no = 0;
    const pastikan = (butuh) => { if (y + butuh > H - 16) { doc.addPage(); y = M; return true; } return false; };
    kelasUrut.forEach((k) => {
      const grup = h.rows.filter((r) => r.kelas === k);
      pastikan(30);
      doc.setFillColor(20, 40, 75); doc.roundedRect(M, y, ISI, 7.5, 1.2, 1.2, 'F');
      doc.setFillColor(226, 180, 74); doc.rect(M, y + 1.2, 1.4, 5.1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(255, 255, 255); T('Kelas ' + k, M + 5, y + 5.1);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(255, 224, 138); T(grup.length + ' pesan', M + ISI - 3, y + 5.1, { align: 'right' });
      y += 10.5;
      grup.forEach((r) => {
        no++;
        const c = kat(r.kategori), rgb = hex(c.warna);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.2);
        const baris = doc.splitTextToSize(pdfTeks(r.pesan), ISI - 12);
        const tinggiKartu = 6.2 + 5.2 + baris.length * LH + 2.2;
        pastikan(Math.min(tinggiKartu, 60));
        let sisa = baris.slice(), mulai = true;
        while (sisa.length) {
          const ruang = Math.max(1, Math.floor((H - 16 - y - (mulai ? 11.4 : 4)) / LH));
          const potong = sisa.slice(0, ruang); sisa = sisa.slice(ruang);
          const tinggi = (mulai ? 11.4 : 4) + potong.length * LH + 2.2;
          doc.setFillColor(251, 252, 254); doc.setDrawColor(222, 226, 230); doc.setLineWidth(0.2); doc.roundedRect(M, y, ISI, tinggi, 1.4, 1.4, 'FD');
          doc.setFillColor(rgb[0], rgb[1], rgb[2]); doc.rect(M, y + 0.6, 1.3, tinggi - 1.2, 'F');
          let yy = y + 4.6;
          if (mulai) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(20, 40, 75); T(no + '. ' + r.nama, M + 5, yy);
            // v43z622: asal feedback di samping nama; bila tidak muat, pindah ke baris kelas/tanggal
            const asal = r.survei ? pdfTeks('Dari survei' + (r.ujian ? ': ' + r.ujian : '')) : '';
            const xAsal = M + 5 + doc.getTextWidth(pdfTeks(no + '. ' + r.nama)) + 3;
            doc.setFontSize(8); const lebarKat = doc.getTextWidth(c.label.toUpperCase());
            doc.setFont('helvetica', 'normal'); doc.setFontSize(7.6);
            const lebarAsal = asal ? doc.getTextWidth(asal) + 4 : 0;
            const disamping = asal && xAsal + lebarAsal <= M + ISI - 3 - lebarKat - 3;
            if (disamping) {
              doc.setFillColor(232, 238, 248); doc.roundedRect(xAsal, yy - 3.1, lebarAsal, 4.2, 1, 1, 'F');
              doc.setTextColor(29, 79, 140); doc.text(asal, xAsal + 2, yy - 0.1);
            }
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(rgb[0], rgb[1], rgb[2]); T(c.label.toUpperCase(), M + ISI - 3, yy, { align: 'right' });
            yy += 4.6; doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(108, 117, 125);
            doc.text(doc.splitTextToSize(pdfTeks('Kelas ' + r.kelas + '  |  ' + (r.ms ? tglPanjang(r.ms) : '-') + (asal && !disamping ? '  |  ' + asal : '')), ISI - 12)[0], M + 5, yy); yy += 4.2;
          } else { yy += 0.6; }
          doc.setFont('helvetica', 'normal'); doc.setFontSize(9.2); doc.setTextColor(31, 42, 55);
          potong.forEach((ln, i) => { doc.text(ln, M + 5, yy + i * LH); });
          y += tinggi + 2.4; mulai = false;
          if (sisa.length) { doc.addPage(); y = M; }
        }
      });
      y += 3;
    });

    const hal = doc.getNumberOfPages();
    for (let i = 1; i <= hal; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(108, 117, 125);
      T('Dicetak dari ' + namaSekolah + ' - ' + waktuCetak, M, H - 8); T('Halaman ' + i + ' dari ' + hal, W - M, H - 8, { align: 'right' });
    }
    const nm = ['saran-masukan', G.kelas ? 'kelas-' + bersihNama(G.kelas) : (G.angkatan ? 'angkatan-' + G.angkatan : 'semua-kelas'), ...(G.ujian ? [bersihNama(labelUjian())] : []), ...(G.ajaran ? [bersihNama(G.ajaran)] : []), G.kat || 'semua-kategori', G.waktu].join('-');
    doc.save(nm + '.pdf');
    toast('PDF ' + h.rows.length + ' pesan berhasil diunduh.', 'success');
  }
  // v43z624: tata letak sama dengan PDF - dikelompokkan per kelas, asal feedback di samping nama, isi di bawahnya.
  function cetakCadangan(h) {
    const { namaSekolah, kop } = Guru._identitasSekolah_();
    const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const info = [['Kelas', h.kelasLabel], ['Kategori', h.katLabel], ['Ujian', h.ujianLabel], ['Periode', h.periode], ['Jumlah pesan', h.rows.length + ' dari ' + G.data.length + ' pesan'], ['Tanggal cetak', waktu]]
      .map(([k, v]) => `<tr><th>${k}</th><td>: ${esc(v)}</td></tr>`).join('');
    const ringkas = !G.kelas && h.perKelas.length > 1
      ? `<h3 class="sr-cp-sub">Ringkasan per Kelas</h3><table class="sr-cp-ringkas"><thead><tr><th>Kelas</th><th>Jumlah Pesan</th></tr></thead><tbody>${h.perKelas.map((k) => `<tr><td>Kelas ${esc(k.kelas)}</td><td>${k.n}</td></tr>`).join('')}</tbody></table>` : '';
    let no = 0;
    const kartu = (r) => {
      const c = kat(r.kategori);
      const asal = r.survei ? `<span class="sr-cp-asal">Dari survei${r.ujian ? ': ' + esc(r.ujian) : ''}</span>` : '';
      const panjang = r.pesan.length > 900 || r.pesan.split('\n').length > 16;   // pesan sangat panjang boleh terpotong halaman
      return `<article class="sr-cp-kartu${panjang ? ' panjang' : ''}" style="--kw:${c.warna}">
        <div class="sr-cp-atas"><div class="sr-cp-siapa"><b>${++no}. ${esc(r.nama)}</b>${asal}</div><span class="sr-cp-kat">${esc(c.label)}</span></div>
        <div class="sr-cp-meta">Kelas ${esc(r.kelas)} &nbsp;|&nbsp; ${esc(r.ms ? tglPanjang(r.ms) : '-')}</div>
        <p class="sr-cp-pesan">${esc(r.pesan)}</p></article>`;
    };
    const grup = h.perKelas.map((k) => {
      const [satu, ...lain] = h.rows.filter((r) => r.kelas === k.kelas);
      // judul kelas diikat dengan pesan pertamanya supaya tidak tertinggal sendirian di bawah halaman
      return `<section><div class="sr-cp-awal"><h3 class="sr-cp-kelas"><span>Kelas ${esc(k.kelas)}</span><small>${k.n} pesan</small></h3>${kartu(satu)}</div>${lain.map(kartu).join('')}</section>`;
    }).join('');
    const html = `${kop}<h2 class="cp-judul">Rekap Saran &amp; Masukan Siswa</h2>
      <table class="cp-info sr-cp-info"><tbody>${info}</tbody></table>${ringkas}${grup}
      <footer class="cp-foot"><span>Dicetak dari ${esc(namaSekolah)}</span><span>${esc(waktu)}</span></footer>`;
    Guru._cetakArea_(html, ['Saran dan Masukan', h.kelasLabel].join(' - '));
  }

  // ---------------- pemasangan tab guru ----------------
  function pasangGuru() {
    const ang = $('sr-chips-angkatan');
    if (ang) ang.addEventListener('click', (e) => { const b = e.target.closest('[data-angkatan]'); if (b) pilihAngkatan(b.dataset.angkatan); });
    const kls = $('sr-chips-kelas'), kt = $('sr-chips-kat'), ls = $('sr-daftar');
    if (kls) kls.addEventListener('click', (e) => { const b = e.target.closest('[data-kelas]'); if (b) pilihKelas(b.dataset.kelas); });
    if (kt) kt.addEventListener('click', (e) => { const b = e.target.closest('[data-kat]'); if (b) pilihKat(b.dataset.kat); });
    if (ls) ls.addEventListener('click', (e) => { const b = e.target.closest('[data-hapus]'); if (b) hapusSatu(b.dataset.hapus); });
  }
  pasangGuru();

  const buka = () => { if (!G.dimuat || Date.now() - G.waktuMuat > 45000) muat(null, G.dimuat); else render(); };
  if (typeof UI !== 'undefined' && UI && typeof UI.gantiTabGuru === 'function') {
    const _ganti = UI.gantiTabGuru;
    UI.gantiTabGuru = function (tabId) { _ganti.call(UI, tabId); if (tabId === 'tab-saran') buka(); };
  }

  return { bukaSiswa, tutupModal, buka, muat, render, pilihKelas, pilihAngkatan, pilihUjian, pilihAjaran, hapusTampil, lipat, reset, pilihKat, pilihWaktu, cari, unduhPdf, hapusSemua, hapusSatu };
})();
