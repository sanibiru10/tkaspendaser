/* ============================================================================
   CBT APP — FRONTEND LOGIC
   Mode LOKAL (default): semua data (soal, siswa, ujian, sesi) disimpan di
   localStorage browser ini — TIDAK perlu setup apa pun, langsung bisa dipakai.
   Cocok untuk uji coba atau ujian yang dikerjakan di satu perangkat/komputer.

   Mode SERVER (opsional, untuk ujian banyak siswa di banyak perangkat/HP):
   isi CONFIG.API_URL dengan URL Web App Google Apps Script (lihat Code.gs +
   README). Begitu diisi, aplikasi otomatis pindah ke mode server — semua
   fungsi (tambah/impor/lihat/ubah soal, data siswa, dll) memakai kontrak API
   yang sama sehingga tidak perlu ubah kode lain.
   ============================================================================ */

const CONFIG = {
  // URL server sekarang diisi lewat config.js (window.CBT_API_URL) supaya tidak hilang saat
  // app.js diganti. Mengisi langsung di sini tetap bisa dan dipakai kalau config.js kosong.
  API_URL: (typeof window !== 'undefined' && window.CBT_API_URL) || '', // contoh: https://script.google.com/macros/s/xxxx/exec — kosongkan untuk mode lokal
  AUTOSAVE_INTERVAL_MS: 20000,   // sinkron jawaban ke server tiap 20 detik (throttle)
  SIMPAN_SETELAH_UBAH_MS: 3000,  // v43z445: jawaban yang berubah dikirim ke server 3 detik setelah perubahan terakhir (dulu menunggu putaran 20 detik)
  DETAK_SIMPAN_MS: 45000,        // v43z445: tanpa perubahan, putaran 20 detik tetap mengirim paling jarang tiap 45 detik (tanda "masih hidup" untuk server)
  PING_INTERVAL_MS: 90000,       // v43z466: heartbeat device-lock tiap 90 detik (dulu 60)
  PING_JEDA_TERSEMBUNYI_MS: 300000, // v43z484: tab tersembunyi > 5 menit (di luar ujian) -> ping dijeda sampai tab terlihat lagi
  REALTIME_POLL_MS: 60000,       // v43z464: bawaan tarik ulang otomatis panel guru tiap 60 detik (dulu 8 detik; boros kuota Supabase)
  REALTIME_POLL_TAB: {           // v43z464: jeda per tab (ms); 0 = tanpa tarik otomatis, gunakan tombol Segarkan
    'tab-pemantauan': 90000,     // v43z596: pantau ujian berlangsung: 90 dtk (sebelumnya 60); bila tak ada siswa yang sedang mengerjakan, lihat PEMANTAUAN_SEPI_MS
    'tab-pelanggaran': 60000,
    'tab-bank-soal': 0, 'tab-ujian': 0, 'tab-analisis': 0,
    'tab-dashboard': 0, 'tab-siswa': 180000, 'tab-login': 180000      // v43z491: hemat egress
  },
  PEMANTAUAN_SEPI_MS: 180000,    // v43z470: Pemantauan Ujian yang TIDAK punya siswa berstatus 'berlangsung' ditarik ulang paling sering tiap 3 menit (tombol Segarkan tetap langsung)
  REALTIME_IDLE_MS: 600000,      // v43z464: tanpa gerak mouse/ketik/sentuh 10 menit -> tarik otomatis berhenti (lanjut saat ada aktivitas)
  TIMER_LOW_THRESHOLD_SEC: 120,  // timer jadi merah & berdenyut saat sisa < 2 menit
  // Watermark kecil di layar ujian siswa (nama guru pengajar). Bisa diganti TANPA mengedit app.js:
  // tambahkan di config.js  ->  window.CBT_WATERMARK = 'Nama Guru, S.Pd.';   (isi '' untuk menyembunyikan)
  WATERMARK_GURU: (typeof window !== 'undefined' && typeof window.CBT_WATERMARK === 'string')
    ? window.CBT_WATERMARK : 'Komang Edi Suastrawan, S.Pd., M.Pd.'
};

// URL Web App bisa diisi langsung di CONFIG.API_URL di atas (berlaku untuk semua
// orang yang membuka situs ini), ATAU ditempel lewat menu "⚙ Pengaturan Server"
// di layar login (tersimpan per-perangkat di localStorage). Yang tersimpan di
// perangkat selalu diprioritaskan, supaya guru/siswa bisa mengaktifkan Mode
// Server tanpa perlu mengedit kode sama sekali.
function getUrlServerTersimpan() {
  try { return (localStorage.getItem('cbt_api_url_override') || '').trim(); } catch (e) { return ''; }
}
function setUrlServerTersimpan(url) {
  try {
    if (url) localStorage.setItem('cbt_api_url_override', url);
    else localStorage.removeItem('cbt_api_url_override');
  } catch (e) { /* localStorage tidak tersedia */ }
}
function efektifApiUrl() {
  const override = getUrlServerTersimpan();
  if (override) return override;
  if (CONFIG.API_URL && CONFIG.API_URL.trim() && CONFIG.API_URL.indexOf('GANTI_DENGAN') !== 0) return CONFIG.API_URL.trim();
  return '';
}

function modeServerAktif() {
  return !!efektifApiUrl();
}

// Toggle ikon mata di samping field password (login, ganti password akun, dst).
function toggleLihatSandi(idInput, tombol) {
  const el = document.getElementById(idInput);
  if (!el) return;
  const sedangTersembunyi = el.type === 'password';
  el.type = sedangTersembunyi ? 'text' : 'password';
  tombol.textContent = sedangTersembunyi ? '🙈' : '👁️';
  tombol.title = sedangTersembunyi ? 'Sembunyikan sandi' : 'Lihat sandi';
}

// ---------------- Pemuat pustaka berat (lazy) ----------------
// SheetJS (.xlsx) & Mammoth (.docx) hanya dipakai guru. Dimuat saat pertama dibutuhkan
// (atau di latar belakang setelah guru login), bukan di <head>, supaya halaman login &
// layar ujian siswa tidak menunggu ~1,5 MB skrip yang tidak mereka pakai.
const PUSTAKA_EKSTERNAL = {
  xlsx: { url: 'vendor/lib/xlsx.full.min.js', cadangan: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', siap: () => typeof XLSX !== 'undefined' },
  mammoth: { url: 'vendor/lib/mammoth.browser.min.js', cadangan: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', siap: () => typeof mammoth !== 'undefined' },
  // JSZip: dipakai untuk membuka .docx & mengubah rumus Word (OMML) -> LaTeX sebelum dibaca mammoth
  jszip: { url: 'vendor/lib/jszip.min.js', cadangan: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', siap: () => typeof JSZip !== 'undefined' },
  // jsPDF: membuat laporan PDF per siswa (menu Analisis Materi > Laporan PDF). Digambar langsung (vektor), bukan tangkapan layar.
  jspdf: { url: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', cadangan: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', siap: () => !!(window.jspdf && window.jspdf.jsPDF) },
  // heic2any: mengonversi foto HEIC/HEIF (iPhone) -> JPEG di browser yang belum bisa membacanya (Chrome/Firefox/Android).
  // Hanya dimuat bila siswa benar-benar memilih foto HEIC. 'cadangan' dipakai bila CDN utama gagal.
  heic2any: { url: 'https://cdnjs.cloudflare.com/ajax/libs/heic2any/0.0.4/heic2any.min.js', cadangan: 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js', siap: () => typeof heic2any !== 'undefined' }
};
const _janjiPustaka = {};
function muatPustaka_(nama) {
  const info = PUSTAKA_EKSTERNAL[nama];
  if (!info) return Promise.reject(new Error('Pustaka tidak dikenal: ' + nama));
  if (info.siap()) return Promise.resolve();
  if (_janjiPustaka[nama]) return _janjiPustaka[nama];
  _janjiPustaka[nama] = new Promise((resolve, reject) => {
    const coba = (url, cadangan) => {
      const el = document.createElement('script');
      el.src = url;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => {
        el.remove();
        if (cadangan) { coba(cadangan, null); return; } // CDN utama gagal -> coba CDN cadangan
        delete _janjiPustaka[nama]; // boleh dicoba lagi nanti
        reject(new Error('Gagal memuat pustaka ' + nama + '. Periksa koneksi internet lalu coba lagi.'));
      };
      document.head.appendChild(el);
    };
    coba(info.url, info.cadangan || null);
  });
  return _janjiPustaka[nama];
}
// Pemanasan di latar belakang (tidak mengganggu): dipanggil setelah guru login.
function pemanasanPustakaGuru_() {
  const jalan = () => { muatPustaka_('xlsx').catch(() => {}); };
  if (window.requestIdleCallback) requestIdleCallback(jalan, { timeout: 4000 }); else setTimeout(jalan, 1500);
}

// ---------------- Bar loading global (dipanggil dari api(), lihat di bawah) ----------------
let jumlahRequestBerjalan = 0;
function mulaiLoading() {
  jumlahRequestBerjalan++;
  const bar = document.getElementById('top-loading-bar');
  if (bar) bar.classList.add('active');
}
function selesaiLoading() {
  jumlahRequestBerjalan = Math.max(0, jumlahRequestBerjalan - 1);
  if (jumlahRequestBerjalan === 0) {
    const bar = document.getElementById('top-loading-bar');
    if (bar) bar.classList.remove('active');
  }
}

// Menonaktifkan sebuah tombol "Simpan" selagi aksinya berjalan (mengganti teksnya
// jadi "Menyimpan...") lalu mengembalikannya seperti semula setelah selesai —
// mencegah orang mengetuk tombol yang sama berkali-kali saat responsnya terasa
// lambat (tiap klik ganda hanya menambah antrean permintaan ke server, membuatnya
// terasa makin lambat).
async function jalankanDenganTombolSibuk(idTombol, teksSibuk, fn) {
  const tombol = document.getElementById(idTombol);
  if (!tombol || tombol.disabled) return; // sudah berjalan, abaikan klik susulan
  const teksAsli = tombol.textContent;
  tombol.disabled = true;
  tombol.textContent = teksSibuk;
  try {
    await fn();
  } finally {
    tombol.disabled = false;
    tombol.textContent = teksAsli;
  }
}

function tampilkanBadgeMode() {
  const aktif = modeServerAktif();
  const teksBadge = aktif
    ? '☁️ Mode: Server (Google Sheets) — tersinkron ke semua perangkat (tiap ' + Math.round(CONFIG.REALTIME_POLL_MS / 1000) + ' dtk). Ketuk untuk ubah/lepas.'
    : '⚙ Mode: Lokal (perangkat ini) — data belum tersinkron. Ketuk untuk aktifkan Google Sheets.';
  // Sengaja HANYA ditampilkan di Portal Guru (mode-badge-guru) — status koneksi
  // Google Sheets bukan urusan siswa, dan tidak ditampilkan di layar login supaya
  // halaman awal tetap sederhana. Guru mengatur/memantau koneksi lewat tab
  // Pengaturan setelah masuk ke Portal Guru.
  // Tombol "Kirim ke Spreadsheet" / "Tarik Data Terbaru" hanya relevan di Mode
  // Server (Mode Lokal tidak punya spreadsheet terpisah untuk disinkron).
  const sync = document.getElementById('pengaturan-sync-guru');
  if (sync) sync.classList.toggle('hidden', !aktif);
  const statusPengaturan = document.getElementById('pengaturan-status-server');
  if (statusPengaturan) {
    statusPengaturan.textContent = aktif
      ? '☁️ Status saat ini: Mode Server (Google Sheets) — data tersinkron ke semua perangkat (tiap ' + Math.round(CONFIG.REALTIME_POLL_MS / 1000) + ' dtk).'
      : '⚙ Status saat ini: Mode Lokal — data hanya tersimpan di perangkat ini.';
  }
}

// Versi lebih rapi dari unduhXlsx: lebar kolom bebas, baris judul dibekukan,
// ada filter, dan nama file/sheet disesuaikan. Dipakai unduhan analisis.
// v43z330: parameter ke-6 (opsional) = daftar catatan; ditaruh di bawah data (di luar filter) setelah satu baris kosong.
function catatanCepatExcel_(n, abaikan) {
  n = Number(n) || 0; if (!n) return [];
  return ['Catatan: ' + n + ' hasil tes yang ditinjau guru (diblokir karena terlalu cepat, belum disahkan) ' + (abaikan ? 'TIDAK diikutkan' : 'diikutkan') + ' dalam data ini.'];
}
async function unduhXlsxRapi_(namaFile, namaSheet, headers, rows, lebarKolom, catatan) {
  try { await muatPustaka_('xlsx'); } catch (e) { toast(e.message, 'error'); return false; }
  const ws = zNilai_(XLSX.utils.aoa_to_sheet([headers, ...rows, ...(catatan && catatan.length ? [[], ...catatan.map(t => [t])] : [])]));
  ws['!cols'] = headers.map((_, i) => ({ wch: (lebarKolom && lebarKolom[i]) || 14 }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } }) };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, String(namaSheet).replace(/[\[\]*?\/\\:]/g, '-').slice(0, 31));
  XLSX.writeFile(wb, namaFile);
  return true;
}

// Nama ujian terpilih pada sebuah <select>, aman dipakai untuk nama file.
function namaUjianUntukFile_(selectId) {
  const sel = document.getElementById(selectId);
  const t = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : '';
  return (t && t !== 'Pilih ujian...' ? t : 'ujian').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 60);
}


// ----------------------------------------------------------------------------
// PENCARIAN SISWA + FILTER KELAS (dipakai Rekap Nilai, Pemantauan, Log Pelanggaran,
// Analisis Jawaban, Data Siswa & Status Login)
// ----------------------------------------------------------------------------
function normCari_(s) { return String(s === null || s === undefined ? '' : s).toLowerCase().trim(); }

// Daftar kelas unik (urut natural: 7A, 7B, 8A, ... 10A).
// ---- Token per kelas (lihat Code.gs): '' = semua kelas; JSON array = hanya kelas tercantum ----
function normKelas_(k) { const t = String(k == null ? '' : k).trim().toLowerCase().replace(/\s+/g, ' '); return (t === '' || t === '-') ? 'tanpa kelas' : t; }
function kelasAktifUjian_(u) {
  const raw = String((u && u.token_kelas) == null ? '' : u.token_kelas).trim();
  if (raw === '') return null; // semua kelas
  try { const arr = JSON.parse(raw); if (Array.isArray(arr)) return arr.map(normKelas_); } catch (e) { }
  return null;
}
// Anti-curang per ujian. '' / '1' / true = AKTIF (bawaan); '0' / 'false' = nonaktif.
function antiCurangUjian_(u) {
  const v = String((u && u.anti_curang) == null ? '' : u.anti_curang).trim().toLowerCase();
  return !(v === '0' || v === 'false');
}
// Menu Latihan siswa (v43z150): '1' / 'true' / 'ya' = ujian ini dijadikan latihan; selain itu bukan.
function latihanUjianAktif_(u) {
  const v = String((u && u.latihan) == null ? '' : u.latihan).trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'ya';
}
// Akses latihan per jenjang / kelas (v43z170). latihan_target: '' = semua; selain itu JSON {"jenjang":["7"],"kelas":["8A"]}.
function jenjangDariKelas_(k) {
  const t = String(k == null ? '' : k).trim().replace(/^kelas\s*/i, '');
  let m = t.match(/^([789])/); if (m) return m[1];
  m = t.match(/^(VIII|VII|IX)(?:[^A-Za-z]|[A-Za-z]?$)/i); if (!m) return '';
  const r = m[1].toUpperCase(); return r === 'VII' ? '7' : r === 'VIII' ? '8' : '9';
}
function latihanTarget_(u) {
  const raw = String((u && u.latihan_target) == null ? '' : u.latihan_target).trim();
  if (!raw) return { jenjang: [], kelas: [] };
  try {
    const o = JSON.parse(raw);
    const j = (Array.isArray(o.jenjang) ? o.jenjang : []).map(String).filter(x => ['7', '8', '9'].indexOf(x) >= 0);
    return { jenjang: j.filter((x, i) => j.indexOf(x) === i), kelas: (Array.isArray(o.kelas) ? o.kelas : []).map(String).filter(Boolean) };
  } catch (e) { return { jenjang: [], kelas: [] }; }
}
function normTargetLatihan_(jenjang, kelas) {
  const baca = (v) => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = []; } } return Array.isArray(v) ? v : []; };
  const j = baca(jenjang).map(String).filter(x => ['7', '8', '9'].indexOf(x) >= 0).filter((x, i, a) => a.indexOf(x) === i).sort();
  const lihat = {}, k = [];
  baca(kelas).forEach(x => { const t = String(x == null ? '' : x).trim().slice(0, 60), n = normKelas_(t); if (t && !lihat[n]) { lihat[n] = 1; k.push(t); } });
  if (k.length > 300) k.length = 300;
  return (!j.length && !k.length) ? '' : JSON.stringify({ jenjang: j, kelas: k });
}
function latihanUntukSiswa_(u, siswa) {
  const t = latihanTarget_(u);
  if (!t.jenjang.length && !t.kelas.length) return true;
  if (!siswa) return false;
  if (t.jenjang.indexOf(jenjangDariKelas_(siswa.kelas)) >= 0) return true;
  const nk = normKelas_(siswa.kelas);
  return t.kelas.some(x => normKelas_(x) === nk);
}
// Ringkasan singkat sasaran latihan untuk label tombol/kartu: "Semua jenjang", "Kelas 7 & 9", "3 kelas", dst.
function ringkasLatihanTarget_(u) {
  const t = latihanTarget_(u);
  if (!t.jenjang.length && !t.kelas.length) return 'Semua jenjang';
  const bagian = [];
  if (t.jenjang.length) bagian.push('Kelas ' + t.jenjang.slice().sort().join(' & '));
  if (t.kelas.length) bagian.push(t.kelas.length <= 2 ? t.kelas.join(', ') : t.kelas.length + ' kelas');
  return bagian.join(' + ');
}
// Tampil/sembunyikan token di layar peserta -- per ujian. '' = belum diatur: ikut pengaturan lama (default tampil).
function tokenTampilUjian_(u, bawaan) {
  const v = String((u && u.tampil_token) == null ? '' : u.tampil_token).trim().toLowerCase();
  if (v === '') return bawaan !== false;
  return !(v === '0' || v === 'false');
}
// Status ujian untuk guru: 'nonaktif' (dimatikan guru) | 'terjadwal' (belum dibuka) | 'selesai' (lewat batas) | 'berlangsung'.
// Aturannya sama dengan pengecekan token siswa (jadwal + toleransi keterlambatan).
function statusUjian_(u) {
  if (!u || u.status !== 'aktif') return 'nonaktif';
  const now = new Date();
  if (u.mulai && now < new Date(u.mulai)) return 'terjadwal';
  const batas = u.selesai ? new Date(new Date(u.selesai).getTime() + (Number(u.toleransi_menit) || 0) * 60000) : null;
  if (batas && now > batas) return 'selesai';
  return 'berlangsung';
}
// Bila ada beberapa ujian bertoken sama (mis. data tersalin), pilih yang aktif & sedang dibuka lebih dulu,
// bukan sekadar yang pertama ditemukan.
function pilihUjianByToken_(list, token) {
  const t = String(token || '').toUpperCase();
  const cocok = (list || []).filter(u => String(u.token) === t);
  if (cocok.length < 2) return cocok[0];
  return cocok.find(u => statusUjian_(u) === 'berlangsung') || cocok.find(u => u.status === 'aktif') || cocok[0];
}
// Dua ujian "bentrok" bila kelas yang boleh mengerjakannya beririsan (null = semua kelas).
function kelasBeririsan_(a, b) {
  const ka = kelasAktifUjian_(a), kb = kelasAktifUjian_(b);
  if ((ka && !ka.length) || (kb && !kb.length)) return false; // salah satu terkunci untuk semua kelas
  if (!ka || !kb) return true;
  return ka.some(k => kb.includes(k));
}
// ---- Token siswa terpilih (lihat Code.gs "TOKEN SISWA TERPILIH"): JSON array id siswa yang token-nya diaktifkan khusus ----
// Waktu tersimpan berupa ISO UTC (mis. "2026-12-01T00:00:00.000Z"); input datetime-local butuh waktu SETEMPAT.
// Tanpa konversi, jam yang tampil saat Ubah Ujian bergeser (WITA = UTC+8) dan ikut bergeser lagi bila disimpan ulang.
function isoKeInputLokal_(v) {
  if (v === null || v === undefined || v === '') return '';
  const s = String(v).trim();
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) return s.slice(0, 16); // tanpa zona waktu: dianggap sudah WITA
  const t = Date.parse(s); if (isNaN(t)) return '';
  return msKeInputWita_(t);
}
// v43z272: jam pada kolom jadwal (ujian & token siswa) SELALU WITA (Asia/Makassar, UTC+8, tanpa DST),
// apa pun zona waktu perangkat guru. Nilai tersimpan tetap ISO UTC (waktu absolut), jadi pembandingan di server tidak berubah.
const WITA_MENIT_ = 480;
// ms -> nilai input datetime-local ("yyyy-mm-ddThh:mm") dalam WITA
function msKeInputWita_(ms) {
  if (ms === null || ms === undefined || ms === '' || isNaN(Number(ms))) return '';
  const d = new Date(Number(ms) + WITA_MENIT_ * 60000), p = (x) => String(x).padStart(2, '0');
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
}
// nilai input datetime-local (dianggap jam WITA) -> ms; NaN bila kosong/tidak sah
function inputWitaKeMs_(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(v || '').trim());
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - WITA_MENIT_ * 60000;
}
// nilai input datetime-local (jam WITA) -> ISO UTC; '' bila kosong/tidak sah
function inputWitaKeIso_(v) { const t = inputWitaKeMs_(v); return isNaN(t) ? '' : new Date(t).toISOString(); }
// true bila zona waktu perangkat bukan WITA (dipakai untuk catatan "Jam dalam WITA" di Ubah Ujian)
function zonaPerangkatBukanWita_() { return -new Date().getTimezoneOffset() !== WITA_MENIT_; }
// Jadwal aktif (opsional) disimpan sbg dua elemen teks di array yg sama: "~dari:<ISO>" & "~sampai:<ISO>" (bukan id siswa).
function bacaTokenSiswaRaw_(u) {
  const raw = String((u && u.token_siswa) == null ? '' : u.token_siswa).trim();
  if (raw === '') return [];
  try { const a = JSON.parse(raw); if (Array.isArray(a)) return a.map(String); } catch (e) { }
  return [];
}
function siswaKhususUjian_(u) { return bacaTokenSiswaRaw_(u).filter(x => x.charAt(0) !== '~'); }
function jendelaKhususUjian_(u) {
  const j = { dari: null, sampai: null };
  bacaTokenSiswaRaw_(u).forEach(x => { const m = /^~(dari|sampai):(.+)$/.exec(x); if (m) { const t = Date.parse(m[2]); if (!isNaN(t)) j[m[1]] = t; } });
  return j;
}
function siswaTerdaftarKhusus_(u, siswaId) { return !!siswaId && siswaKhususUjian_(u).indexOf(String(siswaId)) >= 0; }
// v43z281: siswa terpilih yang ditandai "bebas urutan simulasi" di dialog Token Siswa (penanda "~bebas:1"); hanya berlaku selama token siswa aktif.
function tokenBebasUrutan_(u) { return bacaTokenSiswaRaw_(u).indexOf('~bebas:1') >= 0; }
function siswaBebasUrutan_(u, siswaId) { return tokenBebasUrutan_(u) && siswaDiaktifkanKhusus_(u, siswaId); }
// v43z283: siswa DIKECUALIKAN dari ujian ini (penanda "~kecuali:<id>" di token_siswa).
function daftarDikecualikan_(u) { return bacaTokenSiswaRaw_(u).filter(x => x.indexOf('~kecuali:') === 0).map(x => x.slice(9)); }
function siswaDikecualikan_(u, siswaId) { return !!siswaId && daftarDikecualikan_(u).indexOf(String(siswaId)) >= 0; }
// v43z302: SUSULAN TERBUKA — penanda "~susulan:<ISO batas>" di token_siswa. Mengembalikan ms batas atau null.
function tokenSusulanSampai_(u) { const a = bacaTokenSiswaRaw_(u); for (let i = 0; i < a.length; i++) { const m = /^~susulan:(.+)$/.exec(a[i]); if (m) { const t = Date.parse(m[1]); return isNaN(t) ? null : t; } } return null; }
function siswaDiaktifkanKhusus_(u, siswaId) {
  if (!siswaTerdaftarKhusus_(u, siswaId)) return false;
  const j = jendelaKhususUjian_(u), now = Date.now();
  if (j.dari !== null && now < j.dari) return false;
  if (j.sampai !== null && now > j.sampai) return false;
  return true;
}
// v43z302: true bila susulan terbuka SAAT INI (ujian aktif & batas belum lewat) — dipakai rekap/penonaktifan agar selaras dengan server.
function tokenSusulanBuka_(u) { const t = tokenSusulanSampai_(u); return !!u && u.status === 'aktif' && t !== null && Date.now() <= t; }
// v43z302: lencana "susulan terbuka" di bawah ringkasan token (hanya tampil bila penanda ada)
function ringkasTokenKelas_(u) {
  // v43z525: lencana susulan otomatis (sakelar di dialog Token Siswa)
  const otomatis = String((u && u.susulan_otomatis) || '') !== '1' ? '' : '<br><span class="badge ' + (u.status === 'aktif' ? 'ok' : 'no') + '" title="Setelah jadwal lewat, siswa sasaran yang belum mengerjakan tetap bisa menyusul (lihat tombol Token Siswa)">susulan otomatis ' + (u.status === 'aktif' ? 'menyala' : 'menyala, ujian nonaktif') + '</span>';
  const dasar = ringkasTokenKelasDasar_(u) + otomatis, t = tokenSusulanSampai_(u);
  if (t === null) return dasar;
  const f = new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return dasar + '<br><span class="badge ' + (Date.now() > t ? 'no' : 'ok') + '" title="Terbuka untuk semua siswa aktif & tidak terblokir yang belum mengerjakan (lihat tombol Token Siswa)">' + (Date.now() > t ? 'susulan berakhir ' : 'susulan terbuka s.d. ') + f + '</span>';
}
function ringkasTokenKelasDasar_(u) {
  const n = siswaKhususUjian_(u).length, nk = daftarDikecualikan_(u).length;   // v43z283: nk = siswa dikecualikan
  if (!n && nk) return ringkasTokenKelasSaja_(u) + '<br><span class="badge no" title="Siswa ini dikecualikan dari ujian (lihat tombol Token Siswa)">' + nk + ' siswa dikecualikan</span>';
  if (!n) return ringkasTokenKelasSaja_(u);
  const j = jendelaKhususUjian_(u), now = Date.now();
  const f = (ms) => new Date(ms).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let kls = 'ok', info = '';
  if (j.sampai !== null && now > j.sampai) { kls = 'no'; info = ' · berakhir ' + f(j.sampai); }
  else if (j.dari !== null && now < j.dari) info = ' · mulai ' + f(j.dari);
  else if (j.sampai !== null) info = ' · sampai ' + f(j.sampai);
  return ringkasTokenKelasSaja_(u) + '<br><span class="badge ' + kls + '" title="Token diaktifkan khusus untuk siswa terpilih (lihat tombol Token Siswa)">+ ' + n + ' siswa terpilih' + info + (tokenBebasUrutan_(u) ? ' · bebas urutan' : '') + (nk ? ' · ' + nk + ' dikecualikan' : '') + '</span>';
}
function ringkasTokenKelasSaja_(u) {
  const raw = String((u && u.token_kelas) == null ? '' : u.token_kelas).trim();
  if (raw === '') return '<span class="badge ok">Semua kelas</span>';
  let arr = []; try { arr = JSON.parse(raw); } catch (e) { arr = []; }
  if (!Array.isArray(arr) || !arr.length) return '<span class="badge no">Terkunci (tidak ada kelas)</span>';
  const tampil = arr.slice(0, 4).map(k => escapeHtml_(k)).join(', ');
  return '<span class="badge ok">' + tampil + (arr.length > 4 ? ' +' + (arr.length - 4) : '') + '</span>';
}
// survei.js dimuat terpisah: pastikan fungsi yang dipanggil ada (file lama / cache bisa belum punya) supaya
// bagian survei yang bermasalah TIDAK menghentikan pemuatan Bank Soal, Kelola Ujian, dll.
function surveiAda_(fn) { return typeof Survei !== 'undefined' && Survei && typeof Survei[fn] === 'function'; }
function kelasUnikDari_(list) {
  return [...new Set((list || []).map(x => String(x.kelas || '').trim()).filter(k => k && k !== '-'))]
    .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
}

// Isi <select> filter kelas, pertahankan pilihan lama kalau masih ada.
// Gagal memuat ulang: bila tabel sebelumnya masih tampil, biarkan (jangan dikosongkan) dan beri tahu lewat toast.
function gagalMuat_(cont, pesan) {
  if (cont && cont.querySelector('table')) toast(pesan + ' Data sebelumnya tetap ditampilkan.', 'error');
  else if (cont) cont.textContent = pesan;
  return false;
}

function isiOpsiKelas_(selectId, daftarKelas) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const lama = sel.value;
  sel.innerHTML = '<option value="">Semua Kelas</option>' + daftarKelas.map(k => `<option value="${escapeHtml_(k)}">${escapeHtml_(k)}</option>`).join('');
  sel.value = daftarKelas.includes(lama) ? lama : '';
}

// true kalau item lolos Filter Kelas (kelasId) & kotak cari (cariId). Pencarian
// cocok ke nama, username, dan kelas (tidak peka huruf besar/kecil).
function cocokFilterSiswa_(item, kelasId, cariId) {
  const kelas = kelasId ? (document.getElementById(kelasId)?.value || '') : '';
  const q = normCari_(cariId ? document.getElementById(cariId)?.value : '');
  if (kelas && String(item.kelas || '').trim() !== kelas) return false;
  if (q && !(normCari_(item.nama).includes(q) || normCari_(item.username).includes(q) || normCari_(item.kelas).includes(q))) return false;
  return true;
}

// Checkbox "Diblokir saja": true bila dicentang. Juga memperbarui angka jumlah di labelnya.
function hanyaBlokir_(idCek, jumlah) {
  const cek = document.getElementById(idCek);
  const jml = document.getElementById(idCek + '-jml');
  if (jml && jumlah !== undefined) jml.textContent = '(' + jumlah + ')';
  const lbl = document.getElementById('lbl-' + idCek);
  if (lbl && jumlah !== undefined) lbl.classList.toggle('ada', jumlah > 0);
  return !!(cek && cek.checked);
}

function filterAktif_(kelasId, cariId) {
  return !!((kelasId && document.getElementById(kelasId)?.value) || (cariId && document.getElementById(cariId)?.value.trim()));
}

function tampilkanInfoFilter_(infoId, tampil, total, tambahan) {
  const el = document.getElementById(infoId);
  if (!el) return;
  el.textContent = `Menampilkan ${tampil} dari ${total} siswa` + (tambahan ? ' • ' + tambahan : '');
}

// Nama sheet Excel: maks 31 karakter, tanpa []:*?/\ dan unik.
function namaSheetUnik_(nama, terpakai) {
  const dasar = String(nama || 'Sheet').replace(/[\[\]:*?\/\\]/g, '-').trim().slice(0, 31) || 'Sheet';
  let calon = dasar, n = 2;
  while (terpakai.has(calon.toLowerCase())) calon = dasar.slice(0, 28) + '-' + (n++);
  terpakai.add(calon.toLowerCase());
  return calon;
}

// ----------------------------------------------------------------------------
// PALET WARNA SIAP PAKAI + PEMBUAT PALET ACAK
// ----------------------------------------------------------------------------
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = x => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

// ============================================================================
// MESIN TAMPILAN — (1) warna turunan dari warna utama, (2) gaya UI tak terbatas
// Semua tampilan memakai variabel CSS (--c-* dan --ui-*) yang dihitung di sini,
// jadi mengganti SATU warna utama atau satu parameter gaya mengubah seluruh app.
// ============================================================================
const Warna = (() => {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const hex2rgb = (h) => {
    h = String(h || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return (isNaN(n) || h.length !== 6) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const rgb2hsl = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (d) {
      s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  };
  const hsl = (hex) => rgb2hsl(...hex2rgb(hex));
  const dariHsl = (h, s, l) => hslToHex(((h % 360) + 360) % 360, clamp(s, 0, 100), clamp(l, 0, 100));
  const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  const lum = (hex) => { const c = hex2rgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const kontras = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const teksDi = (bg) => kontras('#ffffff', bg) >= kontras('#14161a', bg) ? '#ffffff' : '#14161a';
  const geser = (hex, dl, ds = 0) => { const [h, s, l] = hsl(hex); return dariHsl(h, s + ds, l + dl); };
  const rgba = (hex, a) => { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${+(+a).toFixed(3)})`; };
  const valid = (h) => /^#[0-9a-f]{6}$/i.test(h || '');
  return { clamp, hex2rgb, hsl, dariHsl, mix, lum, kontras, teksDi, geser, rgba, valid };
})();

// ---- Palet siap pakai + harmoni warna ---------------------------------------
const PALET_PRESET = [
  { nama: 'Soft Clay', primary: '#e58a72', secondary: '#6f9f94', accent: '#e9b44c', bg: '#faf6f1', text: '#2d2a26' },
  { nama: 'Violet Neon', primary: '#7c3aed', secondary: '#ec4899', accent: '#eab308', bg: '#faf7ff', text: '#211334' },
  { nama: 'Gold Elegan', primary: '#8a5a00', secondary: '#4b3621', accent: '#d4af37', bg: '#fffdf6', text: '#2b2210' },
  { nama: 'Ocean Teal', primary: '#0f766e', secondary: '#0369a1', accent: '#facc15', bg: '#f2fbfa', text: '#0b2a27' },
  { nama: 'Sunset Ceria', primary: '#c2410c', secondary: '#db2777', accent: '#facc15', bg: '#fff8f2', text: '#3a1607' },
  { nama: 'Emerald Segar', primary: '#15803d', secondary: '#0d9488', accent: '#eab308', bg: '#f3fdf6', text: '#0c2a17' },
  { nama: 'Midnight Neon', primary: '#151a3d', secondary: '#3b82f6', accent: '#ec4899', bg: '#f5f6ff', text: '#12142b' },
  { nama: 'Putih Klasik', primary: '#1d3557', secondary: '#457b9d', accent: '#e76f51', bg: '#ffffff', text: '#1b1f24' },
  { nama: 'Sakura', primary: '#d6336c', secondary: '#9775fa', accent: '#fcc419', bg: '#fff5f8', text: '#3b1020' },
  { nama: 'Mint Fresh', primary: '#12b886', secondary: '#339af0', accent: '#ff922b', bg: '#f1fcf8', text: '#0b2e24' },
  { nama: 'Cokelat Hangat', primary: '#8d5a3b', secondary: '#c08552', accent: '#e0a458', bg: '#fbf6f0', text: '#2e1d12' },
  { nama: 'Grafit Biru', primary: '#3b5bdb', secondary: '#495057', accent: '#fab005', bg: '#f6f7fb', text: '#14161f' }
];

const HARMONI = {
  klasik: { nama: 'Klasik (aksen emas)' },
  analog: { nama: 'Analog (warna bertetangga)' },
  komplementer: { nama: 'Komplementer (berlawanan)' },
  triad: { nama: 'Triad (3 warna seimbang)' },
  split: { nama: 'Split-komplementer' },
  tetrad: { nama: 'Tetrad (4 warna)' },
  mono: { nama: 'Monokrom (satu warna)' }
};

// Dari SATU warna utama -> seluruh palet (sekunder, aksen, latar, teks).
function turunkanPalet(primary, harmoni) {
  const W = Warna, [h, s] = W.hsl(primary);
  const sat = Math.max(45, Math.min(s, 88));
  const H = (off, ss, ll) => W.dariHsl(h + off, ss, ll);
  let sec, acc;
  switch (harmoni) {
    case 'analog': sec = H(32, sat * .85, 46); acc = H(-34, 85, 56); break;
    case 'komplementer': sec = H(180, sat * .7, 44); acc = H(28, 88, 57); break;
    case 'triad': sec = H(120, sat * .8, 44); acc = H(240, sat * .85, 55); break;
    case 'split': sec = H(150, sat * .75, 45); acc = H(210, sat * .8, 55); break;
    case 'tetrad': sec = H(90, sat * .75, 45); acc = H(180, sat * .8, 52); break;
    case 'mono': sec = H(0, Math.min(sat, 45) * .8, 42); acc = H(0, sat, 64); break;
    default: sec = H(38, sat * .45, 52); acc = W.dariHsl(42, 80, 58);
  }
  return { primary, secondary: sec, accent: acc, bg: W.dariHsl(h, Math.min(sat, 40) * .85, 96.5), text: W.dariHsl(h, 28, 14) };
}

function buatPaletAcak(rnd) {
  rnd = rnd || Math.random;
  const ks = Object.keys(HARMONI);
  return turunkanPalet(hslToHex(Math.floor(rnd() * 360), 60 + rnd() * 25, 38 + rnd() * 12), ks[Math.floor(rnd() * ks.length)]);
}

// ---- Font -------------------------------------------------------------------
const FALLBACK_SANS = ", system-ui, -apple-system, 'Segoe UI', sans-serif";
const GAYA_FONT = {
  jakarta: { nama: 'Plus Jakarta Sans', d: "'Plus Jakarta Sans'", b: "'Inter'" },
  inter: { nama: 'Inter', d: "'Inter'", b: "'Inter'" },
  system: { nama: 'Sistem (tercepat)', d: 'system-ui', b: 'system-ui' },
  poppins: { nama: 'Poppins', d: "'Poppins'", b: "'Poppins'", q: 'Poppins:wght@400;500;600;700;800' },
  nunito: { nama: 'Nunito (bulat)', d: "'Nunito'", b: "'Nunito'", q: 'Nunito:wght@400;600;700;800;900' },
  baloo: { nama: 'Baloo 2 (gemuk ceria)', d: "'Baloo 2'", b: "'Nunito'", q: 'Baloo+2:wght@500;600;700;800&family=Nunito:wght@400;600;700' },
  space: { nama: 'Space Grotesk', d: "'Space Grotesk'", b: "'Inter'", q: 'Space+Grotesk:wght@500;600;700' },
  sora: { nama: 'Sora', d: "'Sora'", b: "'Inter'", q: 'Sora:wght@500;600;700;800' },
  outfit: { nama: 'Outfit', d: "'Outfit'", b: "'Outfit'", q: 'Outfit:wght@400;500;600;700;800' },
  lexend: { nama: 'Lexend', d: "'Lexend'", b: "'Lexend'", q: 'Lexend:wght@400;500;600;700' },
  fraunces: { nama: 'Fraunces (serif)', d: "'Fraunces', Georgia, serif", b: "'Inter'", q: 'Fraunces:wght@500;600;700;800' },
  mono: { nama: 'JetBrains Mono (kode)', d: "'JetBrains Mono', ui-monospace, monospace", b: "'Inter'", q: 'JetBrains+Mono:wght@500;600;700;800' },
  doodle: { nama: 'Patrick Hand (tulisan tangan)', d: "'Patrick Hand', cursive", b: "'Nunito'", q: 'Patrick+Hand&family=Nunito:wght@400;600;700' }
};
function muatFont(key) {
  const f = GAYA_FONT[key];
  if (!f || !f.q) return;
  const id = 'font-' + key;
  if (document.getElementById(id)) return;
  const l = document.createElement('link');
  l.id = id; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + f.q + '&display=swap';
  document.head.appendChild(l);
}

// ---- Parameter gaya & preset ------------------------------------------------
const DEF_UI = { r: 14, pill: 0, depth: 'soft', elev: 50, bw: 0, ink: 0, glass: 0, grad: 0, pat: 'blobs', side: 'tint', float: 1, font: 'jakarta', hw: 800, caps: 0, dens: 100, neon: 0, skin: '' };
const OPSI_DEPTH = { flat: 'Rata (tanpa bayangan)', line: 'Garis tipis', soft: 'Lembut', layer: 'Berlapis (material)', clay: 'Clay (empuk 3D)', neu: 'Neumorphism (timbul)', hard: 'Keras (brutalis)', pop: 'Pop 3D (tombol tebal)', glow: 'Cahaya (glow)' };
const OPSI_POLA = { none: 'Polos', blobs: 'Gumpalan lembut', aurora: 'Aurora', mesh: 'Mesh gradien', waves: 'Gelombang', dots: 'Titik-titik', grid: 'Kotak-kotak', lines: 'Buku bergaris', checker: 'Papan catur' };
const OPSI_SIDE = { tint: 'Warna pastel', light: 'Putih bersih', solid: 'Warna utama', dark: 'Gelap pekat', glass: 'Kaca transparan', navy: 'Gelap navy (ikut warna sekunder)' };

const GAYA_PRESET = [
  { id: 'anbk', nama: 'TKA Pusmendik', pal: { primary: '#0d6efd', secondary: '#326698', accent: '#ffc107', bg: '#f0f4f8', text: '#212529' }, info: 'Persis aplikasi TKA: header biru bertingkat, kartu putih, tombol kapsul, font Poppins', u: { r: 14, pill: 1, depth: 'soft', elev: 35, bw: 0, pat: 'none', side: 'navy', float: 0, font: 'poppins', hw: 600, skin: 'anbk' } },
  { id: 'softclay', nama: 'Soft Pastel', info: 'Bawaan, lembut & hangat', u: { r: 14, depth: 'soft', elev: 50, pat: 'blobs', side: 'tint', float: 1, font: 'jakarta', hw: 800 } },
  { id: 'clay', nama: 'Claymorphism', info: 'Empuk seperti tanah liat', u: { r: 26, depth: 'clay', elev: 60, grad: 25, pat: 'blobs', side: 'tint', float: 1, font: 'baloo', hw: 700 } },
  { id: 'glass', nama: 'Glassmorphism', info: 'Kaca buram di atas aurora', u: { r: 20, depth: 'soft', elev: 40, bw: 1, glass: 70, pat: 'aurora', side: 'glass', float: 1, font: 'outfit', hw: 600 } },
  { id: 'neu', nama: 'Neumorphism', info: 'Timbul & tenggelam satu warna', u: { r: 22, depth: 'neu', elev: 55, pat: 'none', side: 'light', float: 1, font: 'nunito', hw: 800 } },
  { id: 'brutal', nama: 'Neo-Brutalism', info: 'Garis tebal, bayangan keras', u: { r: 4, depth: 'hard', elev: 55, bw: 3, ink: 1, pat: 'dots', side: 'solid', float: 0, font: 'space', hw: 700 } },
  { id: 'flat', nama: 'Flat Minimal', info: 'Datar, bersih, fokus', u: { r: 8, depth: 'flat', bw: 1, pat: 'none', side: 'light', float: 0, font: 'inter', hw: 700 } },
  { id: 'material', nama: 'Material Elevated', info: 'Bayangan berlapis halus', u: { r: 10, depth: 'layer', elev: 55, pat: 'none', side: 'light', float: 0, font: 'inter', hw: 600 } },
  { id: 'aurora', nama: 'Aurora Gradient', info: 'Gradien cerah berpendar', u: { r: 22, depth: 'glow', elev: 35, grad: 85, glass: 25, pat: 'aurora', side: 'tint', float: 1, font: 'sora', hw: 700 } },
  { id: 'neon', nama: 'Cyber Neon', mode: 'dark', info: 'Gelap, garis kisi, menyala', u: { r: 6, depth: 'glow', elev: 75, bw: 1, grad: 30, pat: 'grid', side: 'dark', float: 0, font: 'mono', hw: 700, neon: 1, caps: 1 } },
  { id: 'paper', nama: 'Buku Tulis', info: 'Kertas bergaris, nuansa klasik', u: { r: 3, depth: 'soft', elev: 25, bw: 1, pat: 'lines', side: 'light', float: 0, font: 'fraunces', hw: 700 } },
  { id: 'retro', nama: 'Retro Terminal', info: 'Kotak tajam ala komputer lama', u: { r: 0, depth: 'hard', elev: 30, bw: 2, ink: 1, pat: 'checker', side: 'dark', float: 0, font: 'mono', hw: 700, caps: 1 } },
  { id: 'pop', nama: 'Candy Pop 3D', info: 'Tombol tebal bisa "ditekan"', u: { r: 18, pill: 1, depth: 'pop', elev: 60, bw: 2, pat: 'dots', side: 'tint', float: 1, font: 'baloo', hw: 800 } },
  { id: 'corporate', nama: 'Corporate Clean', info: 'Formal, sidebar gelap', u: { r: 10, depth: 'soft', elev: 25, bw: 1, pat: 'none', side: 'dark', float: 0, font: 'inter', hw: 700 } },
  { id: 'ocean', nama: 'Ocean Glass Gelap', mode: 'dark', info: 'Kaca di mode gelap', u: { r: 22, depth: 'soft', elev: 50, bw: 1, glass: 60, pat: 'aurora', side: 'glass', float: 1, font: 'lexend', hw: 600 } },
  { id: 'doodle', nama: 'Doodle Sketsa', info: 'Seperti digambar tangan', u: { r: 14, depth: 'hard', elev: 25, bw: 2, ink: 1, pat: 'dots', side: 'tint', float: 1, font: 'doodle', hw: 400 } },
  { id: 'bento', nama: 'Bento Lapang', info: 'Kartu besar, ruang lega', u: { r: 28, depth: 'line', bw: 1, pat: 'none', side: 'light', float: 1, font: 'jakarta', hw: 800, dens: 110 } },
  { id: 'mono', nama: 'Mono Ink Elegan', info: 'Garis tinta tipis, serif', u: { r: 2, depth: 'flat', bw: 1, ink: 1, pat: 'none', side: 'light', float: 0, font: 'fraunces', hw: 700 } },
  { id: 'gloss', nama: 'Glossy Skeuomorphic', info: 'Tombol mengkilap', u: { r: 12, depth: 'clay', elev: 45, grad: 75, bw: 1, pat: 'waves', side: 'dark', float: 0, font: 'poppins', hw: 700 } },
  { id: 'vapor', nama: 'Vaporwave Gelap', mode: 'dark', info: 'Gelap, gradien, neon lembut', u: { r: 16, depth: 'glow', elev: 65, grad: 90, glass: 30, pat: 'mesh', side: 'glass', float: 1, font: 'outfit', hw: 700, neon: 1 } },
  { id: 'dream', nama: 'Pastel Dream', info: 'Mesh pastel berkaca', u: { r: 26, depth: 'soft', elev: 45, glass: 35, grad: 20, pat: 'mesh', side: 'glass', float: 1, font: 'nunito', hw: 800 } },
  { id: 'portal', nama: 'Portal Navy Magenta', pal: { primary: '#d6249f', secondary: '#1b2559', accent: '#f5a524', bg: '#ffffff', text: '#161a33' }, info: 'Sidebar navy, menu aktif magenta, kartu putih bergaris', u: { r: 12, depth: 'line', bw: 1, pat: 'none', side: 'navy', float: 0, font: 'inter', hw: 800 } },
  { id: 'sunset', nama: 'Senja Hangat', pal: { primary: '#f2562b', secondary: '#c2255c', accent: '#fbbf24', bg: '#fff6ef', text: '#3b1d12' }, info: 'Gradien jingga-merah, sidebar berwarna', u: { r: 24, depth: 'soft', elev: 55, grad: 70, pat: 'waves', side: 'solid', float: 1, font: 'poppins', hw: 700 } },
  { id: 'forest', nama: 'Hutan Tenang', pal: { primary: '#2f7d4f', secondary: '#8a5a2b', accent: '#e0a526', bg: '#f1f5ee', text: '#1d2b21' }, info: 'Hijau tua, serif, sidebar gelap', u: { r: 12, depth: 'layer', elev: 40, pat: 'none', side: 'dark', float: 0, font: 'fraunces', hw: 700 } },
  { id: 'koran', nama: 'Koran Klasik', pal: { primary: '#222222', secondary: '#7a1f1f', accent: '#b8860b', bg: '#f4efe4', text: '#1a1a1a' }, info: 'Kertas krem, huruf kapital, tinta hitam', u: { r: 0, depth: 'line', bw: 1, ink: 1, pat: 'lines', side: 'light', float: 0, font: 'fraunces', hw: 800, caps: 1 } },
  { id: 'midnight', nama: 'Midnight Slate', mode: 'dark', pal: { primary: '#7c8cff', secondary: '#4cc9f0', accent: '#ffb86b', bg: '#0e1020', text: '#e8eaf6' }, info: 'Gelap elegan dengan kisi halus', u: { r: 14, depth: 'layer', elev: 60, pat: 'grid', side: 'dark', float: 0, font: 'inter', hw: 700 } },
  { id: 'sakura', nama: 'Sakura Lembut', pal: { primary: '#ec5f9a', secondary: '#9b7fe6', accent: '#ffc15e', bg: '#fff3f8', text: '#3d1f31' }, info: 'Merah muda bulat, tombol kapsul empuk', u: { r: 30, pill: 1, depth: 'clay', elev: 55, grad: 30, pat: 'dots', side: 'tint', float: 1, font: 'nunito', hw: 800 } },
  { id: 'mint', nama: 'Mint Segar', pal: { primary: '#0f9d8a', secondary: '#2b6cb0', accent: '#f6ad55', bg: '#f2fbf9', text: '#12302c' }, info: 'Datar, hijau toska, ruang lega', u: { r: 16, depth: 'flat', bw: 1, pat: 'none', side: 'light', float: 1, font: 'lexend', hw: 600, dens: 105 } },
  { id: 'blueprint', nama: 'Blueprint Teknik', mode: 'dark', pal: { primary: '#4fc3f7', secondary: '#81d4fa', accent: '#ffd54f', bg: '#0b2545', text: '#e3f2fd' }, info: 'Biru malam, kisi gambar teknik, huruf kode', u: { r: 2, depth: 'line', bw: 1, pat: 'grid', side: 'dark', float: 0, font: 'mono', hw: 600, caps: 1 } },
  { id: 'kuning', nama: 'Kuning Kontras', pal: { primary: '#ffd400', secondary: '#111111', accent: '#ff4d4d', bg: '#fffbe0', text: '#111111' }, info: 'Kuning-hitam, garis tebal, sangat jelas', u: { r: 6, depth: 'hard', elev: 60, bw: 3, ink: 1, pat: 'checker', side: 'solid', float: 0, font: 'space', hw: 800, caps: 1 } },
  { id: 'lavender', nama: 'Lavender Kaca', pal: { primary: '#8b5cf6', secondary: '#ec4899', accent: '#38bdf8', bg: '#f5f0ff', text: '#2a1f4d' }, info: 'Ungu berkaca di atas aurora', u: { r: 24, depth: 'soft', elev: 45, glass: 55, grad: 40, pat: 'aurora', side: 'glass', float: 1, font: 'outfit', hw: 600 } },
  { id: 'sporty', nama: 'Sporty Bold', pal: { primary: '#e11d48', secondary: '#0f172a', accent: '#facc15', bg: '#f8fafc', text: '#0f172a' }, info: 'Merah tegas, sidebar navy, tombol 3D', u: { r: 6, depth: 'pop', elev: 50, bw: 2, pat: 'none', side: 'navy', float: 0, font: 'sora', hw: 800, caps: 1 } },
  { id: 'zen', nama: 'Zen Putih', pal: { primary: '#475569', secondary: '#94a3b8', accent: '#f59e0b', bg: '#fafaf9', text: '#1c1917' }, info: 'Sangat minimalis, abu-abu tenang', u: { r: 14, depth: 'line', bw: 1, pat: 'none', side: 'light', float: 0, font: 'sora', hw: 600, dens: 110 } },
  { id: 'royal', nama: 'Royal Gold', mode: 'dark', pal: { primary: '#e0b04c', secondary: '#6d5bd0', accent: '#f08a5d', bg: '#14112b', text: '#f3efe2' }, info: 'Gelap ungu tua dengan aksen emas', u: { r: 8, depth: 'glow', elev: 40, bw: 1, pat: 'mesh', side: 'dark', float: 0, font: 'fraunces', hw: 700 } },
  { id: 'pantai', nama: 'Pantai Biru', pal: { primary: '#0891b2', secondary: '#f59e0b', accent: '#fb7185', bg: '#effcff', text: '#083344' }, info: 'Biru laut, gelombang, sidebar pastel', u: { r: 20, depth: 'soft', elev: 50, grad: 55, pat: 'waves', side: 'tint', float: 1, font: 'baloo', hw: 700 } },
  { id: 'burgundi', nama: 'Burgundi Mewah', pal: { primary: '#7a1f3d', secondary: '#4a1024', accent: '#c9a24b', bg: '#fbf5f0', text: '#2b1218' }, info: 'Merah anggur pekat, sidebar burgundi, aksen emas, huruf serif', u: { r: 12, depth: 'layer', elev: 48, bw: 1, grad: 30, pat: 'mesh', side: 'solid', float: 0, font: 'fraunces', hw: 700 } },
];
const GAYA_BY_ID = Object.fromEntries(GAYA_PRESET.map(g => [g.id, g]));

function normalisasiUI(u) {
  const o = Object.assign({}, DEF_UI, u || {});
  const n = (v, a, b) => Warna.clamp(Number(v) || 0, a, b);
  o.r = n(o.r, 0, 40); o.elev = n(o.elev, 0, 100); o.bw = n(o.bw, 0, 4); o.glass = n(o.glass, 0, 100);
  o.grad = n(o.grad, 0, 100); o.dens = n(o.dens, 80, 125); o.hw = n(o.hw, 400, 900);
  ['pill', 'ink', 'float', 'caps', 'neon'].forEach(k => o[k] = o[k] ? 1 : 0);
  if (!OPSI_DEPTH[o.depth]) o.depth = 'soft';
  if (!OPSI_POLA[o.pat]) o.pat = 'none';
  if (!OPSI_SIDE[o.side]) o.side = 'tint';
  if (!GAYA_FONT[o.font]) o.font = 'jakarta';
  o.skin = o.skin === 'anbk' ? 'anbk' : ''; // kulit khusus: 'anbk' = tampilan persis aplikasi ANBK (Pusmendik)
  return o;
}

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Gaya acak: ambil preset sebagai dasar lalu acak banyak parameter -> kombinasi tak terbatas.
function buatGayaAcak(rnd) {
  rnd = rnd || Math.random;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const base = pick(GAYA_PRESET.filter(g => g.u.skin !== 'anbk'));
  const u = Object.assign({}, DEF_UI, base.u);
  u.r = Math.round(Warna.clamp(u.r + (rnd() - .5) * 14, 0, 36));
  u.elev = Math.round(Warna.clamp(u.elev + (rnd() - .5) * 40, 10, 95));
  u.dens = Math.round(95 + rnd() * 20);
  if (rnd() < .3) u.depth = pick(Object.keys(OPSI_DEPTH));
  if (rnd() < .4) u.pat = pick(Object.keys(OPSI_POLA));
  if (rnd() < .35) u.side = pick(Object.keys(OPSI_SIDE));
  if (rnd() < .45) u.font = pick(Object.keys(GAYA_FONT));
  if (rnd() < .3) u.grad = Math.round(rnd() * 90);
  if (rnd() < .25) u.glass = Math.round(rnd() * 75);
  if (rnd() < .2) u.pill = u.pill ? 0 : 1;
  if (rnd() < .2) u.float = u.float ? 0 : 1;
  if (u.depth === 'neu') { u.bw = 0; u.glass = 0; }
  if (u.depth === 'hard') { u.bw = Math.max(u.bw, 2); u.ink = 1; }
  if (u.glass > 20 && (u.pat === 'none' || u.pat === 'lines')) u.pat = 'aurora';
  return { u, mode: base.mode || (rnd() < .12 ? 'dark' : 'light') };
}

// ---- Perhitungan palet lengkap ---------------------------------------------
function hitungPalet(t, u, gelap) {
  const W = Warna;
  let { primary, secondary, accent, bg, text } = t;
  if (u.neon) {
    const boost = (c) => { const [h, s, l] = W.hsl(c); return W.dariHsl(h, Math.max(s, 88), gelap ? Math.max(l, 60) : Math.min(Math.max(l, 48), 56)); };
    primary = boost(primary); secondary = boost(secondary); accent = boost(accent);
  }
  let surface, line;
  const [hp] = W.hsl(primary);
  if (gelap) {
    bg = W.dariHsl(hp, 16, 9); surface = W.dariHsl(hp, 15, 13.5); text = W.dariHsl(hp, 10, 93); line = W.dariHsl(hp, 13, 23);
    const angkat = (c) => { const [h, s, l] = W.hsl(c); return l < 58 ? W.dariHsl(h, s, 62) : c; };
    primary = angkat(primary); secondary = angkat(secondary); accent = angkat(accent);
  } else {
    if (W.kontras(text, bg) < 4.5) text = W.lum(bg) > .4 ? '#1b1b1f' : '#f5f5f5';
    surface = W.lum(bg) < .35 ? W.geser(bg, 6) : W.mix(bg, '#ffffff', .7);
    line = W.mix(bg, text, .11);
  }
  if (u.depth === 'neu') surface = bg;
  let muted = W.mix(text, bg, .45);
  if (W.kontras(muted, surface) < 3.6) muted = W.mix(text, bg, .32);
  const primaryDark = W.geser(primary, gelap ? 6 : -9);
  const [hs] = W.hsl(secondary), [ht] = W.hsl(text);
  const sh = gelap ? '#000000' : W.dariHsl(ht, 28, 30);
  const ink = gelap ? W.dariHsl(hp, 10, 86) : text;
  // sidebar
  let sidebar, onSb = text, sideBg;
  switch (t._side || u.side) {
    case 'solid': sidebar = gelap ? W.dariHsl(hp, 45, 25) : W.geser(primary, -8); onSb = W.teksDi(sidebar); break;
    case 'navy': { const ss = W.hsl(secondary)[1]; sidebar = gelap ? W.dariHsl(hs, Math.min(ss, 55) * .8, 7) : W.dariHsl(hs, Math.min(Math.max(ss, 35), 60), 13); onSb = W.teksDi(sidebar); break; }
    case 'dark': sidebar = gelap ? W.dariHsl(hp, 30, 6) : W.dariHsl(hp, 32, 13); onSb = W.teksDi(sidebar); break;
    case 'light': sidebar = surface; break;
    case 'glass': sidebar = W.mix(surface, bg, .2); break;
    default: sidebar = gelap ? W.dariHsl(hs, 22, 15) : W.mix(secondary, bg, .8);
  }
  sideBg = u.side === 'glass' ? W.rgba(surface, gelap ? .5 : .5) : sidebar;
  return {
    gelap, primary, secondary, accent, bg, text, surface, line, muted, primaryDark, sh, ink, sidebar, onSb, sideBg,
    onPrimary: W.teksDi(primary), onSecondary: W.teksDi(secondary), onAccent: W.teksDi(accent),
    success: gelap ? '#5cc79a' : '#4f9a78', danger: gelap ? '#ff7b72' : '#d9534f', warn: gelap ? '#f0b84a' : '#d98e04',
    warnInk: gelap ? '#f0c566' : W.mix(W.dariHsl(40, 90, 36), text, .25),
    neuD: gelap ? W.geser(bg, -5) : W.mix(bg, '#000000', .13), neuL: gelap ? W.geser(bg, 6) : W.mix(bg, '#ffffff', .85),
    inputLine: W.mix(bg, text, gelap ? .2 : .17)
  };
}

function polaLatar(pat, P) {
  const W = Warna, a = (c, x) => W.rgba(c, x), p = P.primary, s = P.secondary, c = P.accent, tx = P.text;
  switch (pat) {
    case 'blobs': return [`radial-gradient(circle at 12% 8%, ${a(p, .20)}, transparent 42%), radial-gradient(circle at 90% 92%, ${a(s, .20)}, transparent 46%), radial-gradient(circle at 82% 10%, ${a(c, .12)}, transparent 35%)`, 'auto'];
    case 'aurora': return [`radial-gradient(60% 50% at 15% 10%, ${a(p, .42)}, transparent 70%), radial-gradient(55% 45% at 85% 20%, ${a(s, .38)}, transparent 70%), radial-gradient(60% 55% at 60% 95%, ${a(c, .34)}, transparent 70%)`, 'auto'];
    case 'mesh': return [`radial-gradient(at 0% 0%, ${a(p, .38)} 0, transparent 50%), radial-gradient(at 100% 0%, ${a(s, .36)} 0, transparent 50%), radial-gradient(at 100% 100%, ${a(c, .34)} 0, transparent 50%), radial-gradient(at 0% 100%, ${a(W.mix(p, s, .5), .34)} 0, transparent 50%)`, 'auto'];
    case 'waves': return [`radial-gradient(120% 55% at 50% 108%, ${a(p, .30)}, transparent 62%), radial-gradient(90% 40% at 18% 112%, ${a(s, .26)}, transparent 60%), radial-gradient(70% 35% at 88% 115%, ${a(c, .24)}, transparent 60%)`, 'auto'];
    case 'dots': return [`radial-gradient(${a(tx, .17)} 1.3px, transparent 1.7px)`, '20px 20px'];
    case 'grid': return [`linear-gradient(${a(tx, .07)} 1px, transparent 1px), linear-gradient(90deg, ${a(tx, .07)} 1px, transparent 1px)`, '26px 26px'];
    case 'lines': return [`repeating-linear-gradient(0deg, transparent 0 27px, ${a(p, .20)} 27px 28px)`, 'auto'];
    case 'checker': return [`conic-gradient(${a(tx, .05)} 25%, transparent 0 50%, ${a(tx, .05)} 0 75%, transparent 0)`, '30px 30px'];
    default: return ['none', 'auto'];
  }
}

function bayangan(u, P, jenis) {
  const e = u.elev / 100, W = Warna, A = (x) => W.rgba(P.sh, x), R = Math.round;
  const hi = P.gelap ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.85)';
  const bc = 'var(--btn-c)';
  switch (u.depth) {
    case 'soft':
      if (jenis === 'card') return `0 1px 2px ${A(.04 + .03 * e)}, 0 ${R(3 + 9 * e)}px ${R(10 + 20 * e)}px ${A(.05 + .09 * e)}`;
      if (jenis === 'btn') return `0 ${R(2 + 5 * e)}px ${R(6 + 10 * e)}px -${R(1 + 3 * e)}px color-mix(in srgb, ${bc} ${R(40 + 25 * e)}%, transparent)`;
      return 'none';
    case 'layer':
      if (jenis === 'card') { const k = .5 + e; return `0 1px 1px ${A(.06)}, 0 2px 2px ${A(.06)}, 0 4px 4px ${A(.06)}, 0 ${R(8 * k)}px ${R(8 * k)}px ${A(.05)}, 0 ${R(16 * k)}px ${R(16 * k)}px ${A(.04)}`; }
      if (jenis === 'btn') return `0 1px 1px ${A(.12)}, 0 2px 3px ${A(.12)}, 0 ${R(3 + 3 * e)}px ${R(6 + 6 * e)}px -1px color-mix(in srgb, ${bc} 35%, transparent)`;
      return 'none';
    case 'clay':
      if (jenis === 'card') return `0 ${R(10 + 14 * e)}px ${R(24 + 22 * e)}px -${R(6 + 4 * e)}px ${A(.14 + .16 * e)}, inset 0 ${R(4 + 2 * e)}px ${R(6 + 6 * e)}px ${hi}, inset 0 -${R(5 + 4 * e)}px ${R(10 + 8 * e)}px ${A(.06 + .06 * e)}`;
      if (jenis === 'btn') return `0 ${R(6 + 6 * e)}px ${R(12 + 8 * e)}px -4px color-mix(in srgb, ${bc} 60%, transparent), inset 0 3px 6px rgba(255,255,255,.35), inset 0 -4px 8px rgba(0,0,0,.14)`;
      return `inset 0 ${R(2 + 2 * e)}px ${R(4 + 4 * e)}px ${A(.10 + .08 * e)}, inset 0 -2px 4px ${hi}`;
    case 'neu': {
      const d = R(4 + 9 * e), d2 = Math.max(2, R(d * .55));
      if (jenis === 'card') return `${d}px ${d}px ${d * 2}px ${P.neuD}, -${d}px -${d}px ${d * 2}px ${P.neuL}`;
      if (jenis === 'btn') return `${d2}px ${d2}px ${d2 * 2}px ${P.neuD}, -${d2}px -${d2}px ${d2 * 2}px ${P.neuL}`;
      if (jenis === 'pressed') return `inset ${d2}px ${d2}px ${d2 * 2}px ${P.neuD}, inset -${d2}px -${d2}px ${d2 * 2}px ${P.neuL}`;
      return `inset ${d2}px ${d2}px ${d2 * 2}px ${P.neuD}, inset -${d2}px -${d2}px ${d2 * 2}px ${P.neuL}`;
    }
    case 'hard': {
      const o = R(2 + 5 * e);
      if (jenis === 'card') return `${o}px ${o}px 0 0 ${P.ink}`;
      if (jenis === 'btn') return `${Math.max(2, o - 1)}px ${Math.max(2, o - 1)}px 0 0 ${P.ink}`;
      if (jenis === 'btn-h') return `${o + 1}px ${o + 1}px 0 0 ${P.ink}`;
      if (jenis === 'btn-a') return `0 0 0 0 ${P.ink}`;
      return `2px 2px 0 0 ${P.ink}`;
    }
    case 'pop':
      if (jenis === 'card') return `0 ${R(3 + 4 * e)}px 0 0 ${W.mix(P.line, P.text, .14)}`;
      if (jenis === 'btn') return `0 ${R(3 + 3 * e)}px 0 0 color-mix(in srgb, ${bc} 65%, #000)`;
      return 'none';
    case 'glow':
      if (jenis === 'card') return `0 0 0 1px ${W.rgba(P.primary, .25)}, 0 0 ${R(14 + 26 * e)}px ${W.rgba(P.primary, .12 + .18 * e)}`;
      if (jenis === 'btn') return `0 0 ${R(8 + 16 * e)}px color-mix(in srgb, ${bc} ${R(35 + 30 * e)}%, transparent)`;
      return 'none';
    default: return 'none';
  }
}

// Peta variabel CSS lengkap (dipakai <html> dan juga kartu pratinjau gaya).
function petaVar(t, u, P) {
  const W = Warna, R = Math.round, m = {};
  const f = GAYA_FONT[u.font];
  m['--c-primary'] = P.primary; m['--c-secondary'] = P.secondary; m['--c-accent'] = P.accent;
  m['--c-bg'] = P.bg; m['--c-surface'] = P.surface; m['--c-text'] = P.text; m['--c-muted'] = P.muted; m['--c-line'] = P.line;
  m['--c-success'] = P.success; m['--c-danger'] = P.danger; m['--c-warn-ink'] = P.warnInk;
  m['--c-primary-dark'] = P.primaryDark;
  m['--c-on-primary'] = P.onPrimary; m['--c-on-secondary'] = P.onSecondary; m['--c-on-accent'] = P.onAccent;
  m['--c-sidebar'] = P.sidebar; m['--c-on-sidebar'] = P.onSb;
  m['--c-shadow'] = W.hex2rgb(P.sh).join(',');
  m['--font-display'] = f.d + FALLBACK_SANS; m['--font-body'] = f.b + FALLBACK_SANS;
  m['--ui-hw'] = String(u.hw); m['--ui-caps'] = u.caps ? 'uppercase' : 'none'; m['--ui-hls'] = u.caps ? '.04em' : '-.01em';
  m['--ui-d'] = String(u.dens / 100);
  // radius
  const r = u.r;
  m['--radius'] = r + 'px'; m['--radius-lg'] = R(r * 1.7) + 'px'; m['--r-xl'] = R(r * 2) + 'px';
  m['--ui-r-btn'] = u.pill ? '999px' : r + 'px';
  m['--ui-r-in'] = (u.pill ? Math.min(R(r * 1.6), 26) : r) + 'px';
  m['--ui-r-nav'] = (u.pill ? 999 : R(r * .85)) + 'px';
  m['--ui-r-sm'] = Math.min(8, r) + 'px';
  m['--ui-r-badge'] = (r >= 12 ? 999 : R(r * .5)) + 'px';
  // permukaan kartu
  const g = u.glass / 100, kaca = g > 0;
  const bw = u.depth === 'neu' ? 0 : (u.bw || (kaca ? 1 : 0));
  const bcol = u.ink ? P.ink : (kaca ? (P.gelap ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.55)') : P.line);
  m['--ui-card-bd'] = bw ? `${bw}px solid ${bcol}` : '0 solid transparent';
  m['--ui-card-bg'] = kaca ? W.rgba(P.surface, Math.max(.4, 1 - .62 * g)) : P.surface;
  m['--ui-modal-bg'] = kaca ? W.rgba(P.surface, .94) : P.surface;
  m['--ui-bf'] = kaca ? `blur(${R(4 + 20 * g)}px) saturate(1.4)` : 'none';
  m['--clay'] = bayangan(u, P, 'card'); m['--shadow'] = m['--clay'];
  // tombol
  m['--ui-btn-bw'] = Math.max(u.bw, 1) + 'px';
  if (u.ink) m['--ui-btn-bc'] = P.ink;
  m['--ui-btn-shadow'] = bayangan(u, P, 'btn');
  m['--ui-btn-shadow-h'] = u.depth === 'hard' ? bayangan(u, P, 'btn-h') : m['--ui-btn-shadow'];
  m['--ui-btn-shadow-a'] = u.depth === 'hard' ? bayangan(u, P, 'btn-a') : (u.depth === 'neu' ? bayangan(u, P, 'pressed') : m['--ui-btn-shadow']);
  m['--ui-neu-pressed'] = bayangan(u, P, 'pressed');
  m['--ui-btn-bg'] = u.grad > 0 ? `linear-gradient(135deg, ${P.primary}, ${W.mix(P.primary, P.secondary, Math.min(.85, u.grad / 100 * .9))})` : P.primary;
  if (u.depth === 'hard') { m['--ui-lift'] = 'translate(-1px,-1px)'; m['--ui-press'] = 'translate(2px,2px)'; }
  else if (u.depth === 'flat' || u.depth === 'line') { m['--ui-lift'] = 'none'; m['--ui-press'] = 'none'; }
  // input
  const inClay = u.depth === 'clay' || u.depth === 'neu';
  m['--ui-in-bg'] = u.depth === 'neu' ? P.bg : (kaca ? W.rgba(P.surface, .6) : P.surface);
  m['--ui-in-bd'] = inClay ? '0 solid transparent' : `${Math.max(u.bw, 1)}px solid ${u.ink ? P.ink : P.inputLine}`;
  m['--ui-in-shadow'] = bayangan(u, P, 'input');
  m['--ui-in-focus'] = `0 0 0 3px ${W.rgba(P.primary, .28)}`;
  // latar halaman
  const [img, size] = polaLatar(u.pat, P);
  m['--ui-page-img'] = img; m['--ui-page-size'] = size;
  m['--ui-login-img'] = u.pat === 'none' ? polaLatar('blobs', P)[0] : img;
  // sidebar
  m['--ui-shell-gap'] = u.float ? '12px' : '0px';
  m['--ui-side-r'] = u.float ? Math.min(R(r * 2.2), 40) + 'px' : '0px';
  m['--ui-side-bg'] = P.sideBg;
  m['--ui-side-bd'] = bw && u.side !== 'glass' ? `${bw}px solid ${u.ink ? P.ink : P.line}` : (u.side === 'light' && !u.float && u.depth !== 'neu' ? `1px solid ${P.line}` : '0');
  m['--ui-side-shadow'] = (u.float || u.depth === 'neu') ? bayangan(u, P, 'card') : 'none';
  const terang = u.side === 'tint' || u.side === 'light' || u.side === 'glass';
  if (terang) {
    m['--ui-nav-act-bg'] = u.depth === 'neu' ? P.bg : P.surface; m['--ui-nav-act-fg'] = P.text;
    m['--ui-nav-ico-bg'] = W.rgba(P.surface, .6); m['--ui-nav-ico-fg'] = P.secondary;
    m['--ui-nav-ico-act-bg'] = W.mix(P.primary, P.surface, .84); m['--ui-nav-ico-act-fg'] = P.primary;
  } else if (u.side === 'solid') {
    m['--ui-nav-act-bg'] = W.rgba(P.onSb, .2); m['--ui-nav-act-fg'] = P.onSb;
    m['--ui-nav-ico-bg'] = W.rgba(P.onSb, .12); m['--ui-nav-ico-fg'] = P.onSb;
    m['--ui-nav-ico-act-bg'] = W.rgba(P.onSb, .2); m['--ui-nav-ico-act-fg'] = P.onSb;
  } else {
    m['--ui-nav-act-bg'] = P.primary; m['--ui-nav-act-fg'] = P.onPrimary;
    m['--ui-nav-ico-bg'] = W.rgba(P.onSb, .1); m['--ui-nav-ico-fg'] = P.onSb;
    m['--ui-nav-ico-act-bg'] = W.rgba(P.onPrimary, .18); m['--ui-nav-ico-act-fg'] = P.onPrimary;
  }
  if (u.depth === 'hard') { m['--ui-nav-act-sh'] = '3px 3px 0 0 ' + P.ink; m['--ui-nav-ol'] = `2px solid ${P.ink}`; }
  else if (u.depth === 'neu') { m['--ui-nav-act-sh'] = bayangan(u, P, 'pressed'); m['--ui-nav-ol'] = 'none'; }
  else if (u.depth === 'flat' || u.depth === 'line') { m['--ui-nav-act-sh'] = 'none'; m['--ui-nav-ol'] = 'none'; }
  else { m['--ui-nav-act-sh'] = `0 8px 20px -8px ${W.rgba(P.sh, .38)}`; m['--ui-nav-ol'] = 'none'; }
  // hero dashboard
  if (u.grad >= 35) {
    m['--ui-hero-bg'] = `linear-gradient(120deg, ${P.primary}, ${W.mix(P.primary, P.secondary, .7)})`;
    m['--c-hero-fg'] = P.onPrimary; m['--c-hero-fg-soft'] = W.rgba(P.onPrimary, .86);
  } else {
    m['--ui-hero-bg'] = `linear-gradient(120deg, ${W.mix(P.primary, P.surface, .8)}, ${W.mix(P.primary, P.surface, .66)})`;
    m['--c-hero-fg'] = P.text; m['--c-hero-fg-soft'] = W.rgba(P.text, .72);
  }
  return m;
}

// ---- Pengendali tema aktif --------------------------------------------------
const Tampilan = (() => {
  const CACHE = 'cbt_tema_v2';
  let terpasang = [];
  let aktif = null;     // tema (yang sedang tampil)
  let tersimpan = null; // tema yang terakhir disimpan/dimuat (untuk Batalkan)
  const mqGelap = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function normalisasiTema(t) {
    t = t || {};
    const D = PALET_PRESET[0], W = Warna;
    return {
      primary: W.valid(t.primary) ? t.primary : D.primary,
      secondary: W.valid(t.secondary) ? t.secondary : D.secondary,
      accent: W.valid(t.accent) ? t.accent : D.accent,
      bg: W.valid(t.bg) ? t.bg : D.bg,
      text: W.valid(t.text) ? t.text : D.text,
      mode: ['light', 'dark', 'auto'].includes(t.mode) ? t.mode : 'light',
      rot: ['tetap', 'harian', 'harian-total'].includes(t.rot) ? t.rot : 'tetap',
      ui: normalisasiUI(t.ui || GAYA_BY_ID.softclay.u)
    };
  }
  function efektif(t, tanpaRotasi) {
    if (tanpaRotasi || t.rot === 'tetap') return t;
    const d = new Date(), seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    const rnd = mulberry32(seed * 7 + 13);
    const g = buatGayaAcak(rnd);
    const r = Object.assign({}, t, { ui: normalisasiUI(g.u), mode: t.mode === 'auto' ? 'auto' : g.mode });
    if (t.rot === 'harian-total') Object.assign(r, buatPaletAcak(rnd));
    return r;
  }
  // Mode "Otomatis" mengikuti pengaturan gelap HP hanya untuk guru. Siswa selalu melihat tema sesuai pilihan guru
  // (tema "Otomatis" tampil terang), meskipun HP siswa memakai mode gelap.
  function ikutPerangkat() { try { return (state.user ? state.user.role : state.role) === 'guru'; } catch (e) { return false; } }
  function gelapEfektif(mode) { return mode === 'dark' || (mode === 'auto' && ikutPerangkat() && !!(mqGelap && mqGelap.matches)); }

  function setVars(map) {
    const st = document.documentElement.style;
    terpasang.forEach(k => { if (!(k in map)) st.removeProperty(k); });
    terpasang = Object.keys(map);
    for (const k in map) st.setProperty(k, map[k]);
  }
  function petaUntuk(t, u) {
    const P = hitungPalet(t, u, gelapEfektif(t.mode));
    return { P, map: petaVar(t, u, P) };
  }
  function terapkan(tema, opsi) {
    opsi = opsi || {};
    const t = efektif(normalisasiTema(tema), opsi.tanpaRotasi);
    aktif = t;
    muatFont(t.ui.font);
    const { P, map } = petaUntuk(t, t.ui);
    setVars(map);
    const el = document.documentElement;
    el.style.colorScheme = P.gelap ? 'dark' : 'only light'; // 'only light' = tolak mode gelap paksaan dari browser HP
    el.dataset.skin = t.ui.skin || ''; el.dataset.depth = t.ui.depth; el.dataset.glass = t.ui.glass > 0 ? '1' : '0'; el.dataset.mode = P.gelap ? 'dark' : 'light';
    const mt = document.querySelector('meta[name="theme-color"]');
    if (mt) mt.setAttribute('content', P.sidebar);
    return t;
  }
  function pasangVarPada(el, tema, u) {
    const t = normalisasiTema(tema);
    const { map } = petaUntuk(t, normalisasiUI(u));
    el.style.cssText = Object.keys(map).map(k => `${k}:${map[k]}`).join(';');
  }
  function muatCache() {
    try { const raw = localStorage.getItem(CACHE); if (raw) { const t = JSON.parse(raw); tersimpan = normalisasiTema(t); terapkan(t); return true; } } catch (e) {}
    return false;
  }
  function simpanCache(t) { try { localStorage.setItem(CACHE, JSON.stringify(t)); } catch (e) {} }
  function tandaiTersimpan(t) { tersimpan = normalisasiTema(t); simpanCache(tersimpan); }
  function kode(t) { t = normalisasiTema(t); return btoa(unescape(encodeURIComponent(JSON.stringify({ v: 2, c: [t.primary, t.secondary, t.accent, t.bg, t.text], m: t.mode, u: t.ui })))); }
  function dariKode(s) {
    const o = JSON.parse(decodeURIComponent(escape(atob(String(s).trim()))));
    if (!o || !o.c || o.c.length < 5) throw new Error('Kode tidak valid');
    return normalisasiTema({ primary: o.c[0], secondary: o.c[1], accent: o.c[2], bg: o.c[3], text: o.c[4], mode: o.m, ui: o.u });
  }
  if (mqGelap && mqGelap.addEventListener) mqGelap.addEventListener('change', () => { if (aktif && aktif.mode === 'auto') terapkan(tersimpan || aktif, {}); });
  return { terapkan, normalisasiTema, pasangVarPada, muatCache, tandaiTersimpan, kode, dariKode, get tersimpan() { return tersimpan; }, get aktif() { return aktif; } };
})();
Tampilan.muatCache();

function terapkanTema(tema) { if (tema) { Tampilan.tandaiTersimpan(tema); Tampilan.terapkan(tema); } }
async function muatTemaGlobal() {
  const res = await api('getTema', {});
  if (res.ok) terapkanTema(res.tema);
}

// Memicu unduhan berkas dari Blob. Di HP (Chrome Android, Firefox, Safari iOS, PWA) tautan yang tidak dipasang di
// dokumen sering diabaikan, dan URL yang dicabut terlalu cepat membuat berkas gagal/0 byte -> pasang dulu, cabut belakangan.
function unduhBlobBerkas_(blob, namaBerkas) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = namaBerkas;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (e) { /* abaikan */ } a.remove(); }, 30000);
}

function unduhTeks(teks, filename) {
  const blob = new Blob(['\uFEFF' + teks], { type: 'text/csv;charset=utf-8;' });
  unduhBlobBerkas_(blob, filename);
}

// Bikin file .xlsx sungguhan (bukan teks koma) supaya saat dibuka di Excel/Google
// Sheets datanya langsung rapi per kolom, tidak numpuk di satu kolom seperti CSV
// kadang bermasalah di beberapa pengaturan region (koma vs titik koma).
async function unduhXlsx(filename, headers, rows) {
  try { await muatPustaka_('xlsx'); } catch (e) { toast(e.message, 'error'); return; }
  const ws = zNilai_(XLSX.utils.aoa_to_sheet([headers, ...rows]));
  ws['!cols'] = headers.map(() => ({ wch: 22 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, filename);
}

// ----------------------------------------------------------------------------
// MINI-ZIP / .DOCX (tulis saja, tanpa pustaka pihak ketiga) — dipakai HANYA untuk
// membuat file "Unduh Template (.docx)" di Bank Soal. Zip ditulis metode STORE
// (tanpa kompresi) karena kita yang membuat isinya sendiri (bukan membaca file
// pihak lain), jadi tidak perlu implementasi DEFLATE. Untuk MEMBACA .docx yang
// diunggah guru (hasil edit di Microsoft Word, biasanya terkompresi), dipakai
// pustaka mammoth.js (lihat DocxImport & tag <script> mammoth di index.html) --
// menulis file jauh lebih sederhana daripada membaca file sembarang dari luar.
// ----------------------------------------------------------------------------
const CRC32_TABLE_ = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32_(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC32_TABLE_[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zU16_(n) { return [n & 0xFF, (n >>> 8) & 0xFF]; }
function zU32_(n) { return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; }

function buatZipSederhana_(files) {
  const enc = new TextEncoder();
  const localParts = [], centralParts = [];
  let offset = 0;
  const time = 0, date = 0x21; // tanggal tetap (tidak penting untuk validitas file)
  files.forEach(f => {
    const nameBytes = enc.encode(f.name);
    const content = f.content;
    const crc = crc32_(content);
    const size = content.length;
    const localHeader = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, 20, 0, 0, 0, 0, 0,
      ...zU16_(time), ...zU16_(date), ...zU32_(crc), ...zU32_(size), ...zU32_(size),
      ...zU16_(nameBytes.length), ...zU16_(0)
    ]);
    localParts.push(localHeader, nameBytes, content);
    const centralHeader = new Uint8Array([
      0x50, 0x4b, 0x01, 0x02, 20, 0, 20, 0, 0, 0, 0, 0,
      ...zU16_(time), ...zU16_(date), ...zU32_(crc), ...zU32_(size), ...zU32_(size),
      ...zU16_(nameBytes.length), ...zU16_(0), ...zU16_(0), ...zU16_(0), ...zU16_(0),
      ...zU32_(0), ...zU32_(offset)
    ]);
    centralParts.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + content.length;
  });
  const centralStart = offset;
  let centralSize = 0; centralParts.forEach(p => centralSize += p.length);
  const eocd = new Uint8Array([
    0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, ...zU16_(files.length), ...zU16_(files.length),
    ...zU32_(centralSize), ...zU32_(centralStart), 0, 0
  ]);
  const all = [...localParts, ...centralParts, eocd];
  let total = 0; all.forEach(p => total += p.length);
  const out = new Uint8Array(total);
  let pos = 0; all.forEach(p => { out.set(p, pos); pos += p.length; });
  return out;
}

function xmlEscape_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Tabel OOXML sederhana (dipakai buatDocxSederhana_ utk item {table:{headers,rows}}).
function buildTableXml_(headers, rows, widths) {
  const wDef = Math.floor(9500 / headers.length);
  const lebar = (i) => (widths && widths[i]) ? widths[i] : wDef;
  const grid = headers.map((_, i) => `<w:gridCol w:w="${lebar(i)}"/>`).join('');
  const cell = (text, bold, i) => `<w:tc><w:tcPr><w:tcW w:w="${lebar(i)}" w:type="dxa"/></w:tcPr><w:p>${text ? `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xmlEscape_(text)}</w:t></w:r>` : ''}</w:p></w:tc>`;
  const headerRow = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${headers.map((h, i) => cell(h, true, i)).join('')}</w:tr>`;
  const bodyRows = rows.map(r => `<w:tr>${r.map((c, i) => cell(c, false, i)).join('')}</w:tr>`).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="999999"/><w:left w:val="single" w:sz="4" w:color="999999"/><w:bottom w:val="single" w:sz="4" w:color="999999"/><w:right w:val="single" w:sz="4" w:color="999999"/><w:insideH w:val="single" w:sz="4" w:color="999999"/><w:insideV w:val="single" w:sz="4" w:color="999999"/></w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${headerRow}${bodyRows}</w:tbl>`;
}

// items: [{text, heading?, bold?} | {table:{headers,rows}}]. Halaman dibuat
// landscape (lebar) supaya tabel dgn banyak kolom (Opsi A..E dst) tidak terlalu
// sempit saat dibuka & diisi guru di Microsoft Word/WPS/LibreOffice.
function buatDocxSederhana_(items) {
  const enc = new TextEncoder();
  const body = items.map(p => {
    if (p.table) return buildTableXml_(p.table.headers, p.table.rows, p.table.widths);
    if (p.heading) {
      return `<w:p><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${xmlEscape_(p.text)}</w:t></w:r></w:p>`;
    }
    const runs = String(p.text || '').length
      ? `<w:r>${p.bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xmlEscape_(p.text)}</w:t></w:r>`
      : '';
    return `<w:p>${runs}</w:p>`;
  }).join('');
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${body}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr></w:body>
</w:document>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  const files = [
    { name: '[Content_Types].xml', content: enc.encode(contentTypes) },
    { name: '_rels/.rels', content: enc.encode(rels) },
    { name: 'word/document.xml', content: enc.encode(documentXml) }
  ];
  return buatZipSederhana_(files);
}

// v43z425: Word (.docx) berisi kop sekolah, keterangan, dan satu tabel landscape (font kecil, kepala tabel berwarna, nomor halaman).
// Dipakai tombol "Unduh Word" di Soal Paling Sering Salah. Memakai buatZipSederhana_ yang sudah ada; tidak mengubah buatDocxSederhana_.
function buatDocxTabelLaporan_(o) {
  const enc = new TextEncoder();
  const bersih = (x) => xmlEscape_(String(x == null ? '' : x).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ''));
  const LEBAR = 15138; // A4 landscape 16838 - margin 2 x 850
  const tot = o.cols.reduce((a, c) => a + c[1], 0);
  const lebar = o.cols.map((c) => Math.floor(c[1] / tot * LEBAR));
  const run = (teks, rpr) => `<w:r>${rpr ? '<w:rPr>' + rpr + '</w:rPr>' : ''}<w:t xml:space="preserve">${bersih(teks)}</w:t></w:r>`;
  const para = (isi, ppr) => `<w:p>${ppr ? '<w:pPr>' + ppr + '</w:pPr>' : ''}${isi}</w:p>`;
  const sel = (teks, i, kepala, loreng) => {
    const jc = o.cols[i][2] === 'c' ? '<w:jc w:val="center"/>' : '';
    const shd = kepala ? '<w:shd w:val="clear" w:color="auto" w:fill="1D4F8C"/>' : (loreng ? '<w:shd w:val="clear" w:color="auto" w:fill="F5F7FA"/>' : '');
    let rpr = kepala ? '<w:b/><w:color w:val="FFFFFF"/>' : '';
    if (!kepala && i === o.cols.length - 1) { const pr = parseFloat(teks) || 0; rpr = '<w:b/><w:color w:val="' + (pr >= 60 ? 'C0504D' : pr >= 30 ? 'B7791F' : '2F855A') + '"/>'; }
    return `<w:tc><w:tcPr><w:tcW w:w="${lebar[i]}" w:type="dxa"/>${shd}<w:vAlign w:val="${kepala ? 'center' : 'top'}"/></w:tcPr>${para(run(teks, rpr), jc)}</w:tc>`;
  };
  const kepalaTabel = `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${o.cols.map((c, i) => sel(c[0], i, true, false)).join('')}</w:tr>`;
  const isiTabel = o.baris.map((b, r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${b.map((v, i) => sel(v, i, false, r % 2 === 1)).join('')}</w:tr>`).join('');
  const bd = (n) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="C9D0DA"/>`;
  const tabel = `<w:tbl><w:tblPr><w:tblW w:w="${LEBAR}" w:type="dxa"/><w:tblBorders>${bd('top')}${bd('left')}${bd('bottom')}${bd('right')}${bd('insideH')}${bd('insideV')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${lebar.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${kepalaTabel}${isiTabel}</w:tbl>`;
  const info = o.info.map(([k, v]) => para(run(k, '<w:b/>') + run(': ' + v), '<w:spacing w:after="20"/>')).join('');
  const body = para(run(o.sekolah, '<w:b/><w:sz w:val="28"/>'), '<w:spacing w:after="0"/>')
    + para(run('Sistem Ujian Online (CBT)', '<w:color w:val="6C757D"/>'), '<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="1D4F8C"/></w:pBdr><w:spacing w:after="160"/>')
    + para(run(o.judul, '<w:b/><w:sz w:val="26"/>'), '<w:spacing w:after="80"/>') + info + para('', '<w:spacing w:after="80"/>') + tabel;
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const dok = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const gaya = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  const kaki = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr ${NS}><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="${LEBAR}"/></w:tabs></w:pPr>${run(o.kakiKiri || '', '<w:color w:val="6C757D"/><w:sz w:val="16"/>')}<w:r><w:tab/></w:r>${run('Halaman ', '<w:color w:val="6C757D"/><w:sz w:val="16"/>')}<w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:color w:val="6C757D"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>${run(' dari ', '<w:color w:val="6C757D"/><w:sz w:val="16"/>')}<w:fldSimple w:instr=" NUMPAGES "><w:r><w:rPr><w:color w:val="6C757D"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`;
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const relsDok = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`;
  return buatZipSederhana_([
    { name: '[Content_Types].xml', content: enc.encode(ct) }, { name: '_rels/.rels', content: enc.encode(rels) },
    { name: 'word/document.xml', content: enc.encode(dok) }, { name: 'word/styles.xml', content: enc.encode(gaya) },
    { name: 'word/footer1.xml', content: enc.encode(kaki) }, { name: 'word/_rels/document.xml.rels', content: enc.encode(relsDok) }
  ]);
}

function unduhDocx_(filename, items) {
  const bytes = buatDocxSederhana_(items);
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  unduhBlobBerkas_(blob, filename);
}

// ----------------------------------------------------------------------------
// FORMAT TABEL IMPOR SOAL (dipakai bersama oleh Excel & Word) — satu baris tabel
// = satu soal. Kolom (nama header BEBAS URUTANNYA, dicocokkan lewat nama, tidak
// peka besar/kecil huruf): Kategori, Topik, Tipe, Pertanyaan, Gambar, Opsi A,
// Opsi B, Opsi C, Opsi D, Opsi E, Kunci, Bobot, Kesulitan.
//   • Tipe: PG (pilihan ganda), PGK (pilihan ganda kompleks/lebih dari satu
//     kunci), BS (benar/salah), Kategori (pernyataan | Benar/Salah), Essay. Boleh juga nama panjangnya.
//   • Kunci: cukup HURUF opsi yang benar, mis. "C". Untuk PGK boleh lebih dari
//     satu dipisah koma, mis. "A,C". Untuk BS isi "Benar" atau "Salah". Untuk
//     Essay isi kata kunci penilaian otomatis dipisah koma.
//   • Gambar: KOSONGKAN jika tidak ada gambar, atau cukup ketik NAMA FILE
//     gambarnya saja (mis. "soal1.jpg") — lalu saat mengimpor, pilih juga
//     file-file gambar itu sekaligus lewat tombol "Pilih Gambar Pendukung"
//     (boleh pilih banyak file sekaligus), sistem otomatis mencocokkan nama
//     file ke soal yang sesuai. Boleh juga isi link gambar publik langsung.
// ----------------------------------------------------------------------------
const TIPE_SINONIM_ = {
  pg: 'pilihan_ganda', 'pilihanganda': 'pilihan_ganda', pilihan_ganda: 'pilihan_ganda', single: 'pilihan_ganda',
  pgk: 'checkbox', 'pilihangandakompleks': 'checkbox', checkbox: 'checkbox', kompleks: 'checkbox', multi: 'checkbox',
  bs: 'benar_salah', 'benarsalah': 'benar_salah', benar_salah: 'benar_salah',
  essay: 'uraian', uraian: 'uraian', isian: 'uraian'
};
// Deteksi tipe dari teks kolom Tipe. Toleran: abaikan tag HTML, huruf besar/kecil,
// spasi & tanda baca. Mengembalikan '' kalau tidak dikenali sama sekali.
function tipeDariTeks_(s) {
  const k = String(s || '').replace(/<[^>]*>/g, ' ').toLowerCase().replace(/[^a-z]/g, '');
  if (!k) return '';
  if (TIPE_SINONIM_[k]) return TIPE_SINONIM_[k];
  if (/kategori|pernyataan|^bsk$|^pgkk/.test(k)) return 'menjodohkan'; // PGK Kategori (Benar/Salah per pernyataan)
  if (/kompleks|checkbox|multi|pgk|jamak|lebihdarisatu/.test(k)) return 'checkbox';
  if (/jodoh|cocok|match|pasang|menjodohkan/.test(k)) return 'menjodohkan';
  if (/benarsalah|truefalse|^bs$|^tf$|^bsalah$/.test(k) || (k.includes('benar') && k.includes('salah'))) return 'benar_salah';
  if (/essay|esai|uraian|isian|isiansingkat|jawabansingkat/.test(k)) return 'uraian';
  if (/pilihanganda|^pg|single|biasa|opsi/.test(k)) return 'pilihan_ganda';
  return '';
}
function normalisasiTipeSoal_(s) {
  return tipeDariTeks_(s) || 'pilihan_ganda';
}
// "C" -> 2, "3" -> 2 (angka dianggap 1-based spy konsisten dgn huruf), "benar" -> 0, "salah" -> 1.
// `opsi` (opsional): daftar teks opsi soal ini -- dipakai sbg JARING PENGAMAN
// kalau guru mengisi kolom Kunci dengan TEKS JAWABANNYA LANGSUNG (mis. "Sel")
// alih-alih huruf opsi (mis. "A"), yang tanpa ini akan diam-diam dianggap "0"
// (opsi A) oleh Number("Sel") -> NaN -> 0, sehingga soal jadi SELALU disalahkan
// walau siswa memilih jawaban yang sebenarnya benar. Kembalikan -1 kalau kunci
// benar-benar tidak bisa dikenali sama sekali (dipakai pemanggil utk memberi
// peringatan ke guru, BUKAN didiamkan begitu saja).
function hurufKunciKeIndeks_(s, opsi) {
  const t = String(s || '').trim();
  const tUpper = t.toUpperCase();
  if (tUpper === 'BENAR') return 0;
  if (tUpper === 'SALAH') return 1;
  if (/^[A-H]$/.test(tUpper)) return tUpper.charCodeAt(0) - 65;
  if (opsi && opsi.length) {
    const norm = (x) => String(x || '').replace(/<[^>]*>/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
    const tNorm = norm(t);
    if (tNorm) {
      const idxPersis = opsi.findIndex(o => norm(o) === tNorm);
      if (idxPersis !== -1) return idxPersis;
      // Jaring pengaman kedua: cocok sebagian (mis. kunci "sel" vs opsi teks
      // kaya "Sel (unit terkecil)") -- hanya dipakai kalau hasilnya unik.
      const idxSebagian = opsi.map(o => norm(o)).reduce((acc, o, i) => (o.includes(tNorm) || tNorm.includes(o)) ? acc.concat(i) : acc, []);
      if (idxSebagian.length === 1) return idxSebagian[0];
    }
  }
  if (/^[A-H]$/i.test(tUpper)) return tUpper.charCodeAt(0) - 65; // (jaga-jaga, sudah tercakup di atas)
  if (t === '') return -1;
  const n = Number(t);
  if (!isNaN(n)) return Math.max(0, Math.round(n) - 1);
  return -1; // tidak dikenali sama sekali -> jangan diam-diam anggap opsi A
}

// ----------------------------------------------------------------------------
// KUNCI JAWABAN: pembacaan aman + status "sudah/belum ditetapkan".
// BUG LAMA: kunci_json disimpan "0" (opsi A) -> Google Sheets mengubahnya jadi
// ANGKA 0 -> saat dibaca `soal.kunci_json || 'null'` angka 0 dianggap kosong
// sehingga kunci A selalu "tidak terdeteksi" (dan skor soal itu selalu 0).
// Sekarang semua pembacaan lewat parseKunciJson_ yang paham angka 0.
// ----------------------------------------------------------------------------
function parseKunciJson_(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return isNaN(raw) ? null : raw;
  if (typeof raw === 'object') return raw;
  const t = String(raw).trim();
  if (t === '') return null;
  try { return JSON.parse(t); } catch (e) { return null; }
}
// Hasil: { ada, manual, label, indeks[] }.
//  ada    = kunci valid sudah ditetapkan
//  manual = soal Essay tanpa kata kunci (dikoreksi manual, bukan "belum")
function statusKunciSoal_(soal) {
  let opsi = null;
  try { opsi = JSON.parse(soal.opsi_json || 'null'); } catch (e) { opsi = null; }
  const k = parseKunciJson_(soal.kunci_json);
  const tipe = soal.tipe || 'pilihan_ganda';
  const huruf = (i) => String.fromCharCode(65 + i);
  const valid = (v, n) => v !== null && v !== undefined && v !== '' && !isNaN(Number(v)) && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < n;
  if (tipe === 'pilihan_ganda' || tipe === 'benar_salah') {
    const n = Array.isArray(opsi) ? opsi.length : 0;
    if (valid(k, n)) return { ada: true, manual: false, label: huruf(Number(k)), indeks: [Number(k)] };
    return { ada: false, manual: false, label: '', indeks: [] };
  }
  if (tipe === 'checkbox') {
    const n = Array.isArray(opsi) ? opsi.length : 0;
    const idx = Array.isArray(k) ? k.filter(v => valid(v, n)).map(Number) : [];
    if (idx.length) return { ada: true, manual: false, label: idx.map(huruf).join(', '), indeks: idx };
    return { ada: false, manual: false, label: '', indeks: [] };
  }
  if (tipe === 'menjodohkan') {
    const nKiri = opsi && Array.isArray(opsi.kiri) ? opsi.kiri.length : 0;
    const vals = (k && typeof k === 'object' && !Array.isArray(k)) ? Object.values(k) : [];
    const ok = nKiri > 0 && vals.length === nKiri && vals.every(v => v !== '' && v !== null && !isNaN(Number(v)));
    return { ada: ok, manual: false, label: ok ? 'pasangan lengkap' : '', indeks: [] };
  }
  const kata = (k && Array.isArray(k.kataKunci)) ? k.kataKunci.filter(x => String(x).trim()) : [];
  if (kata.length) return { ada: true, manual: false, label: kata.length + ' kata kunci', indeks: [] };
  return { ada: false, manual: true, label: '', indeks: [] };
}
// Baris Bank Soal (opsi_json = teks JSON) -> bentuk yang dipakai renderKontenSoal (soal.opsi).
function soalDenganOpsi_(soal) {
  if (soal && soal.opsi !== undefined && soal.opsi !== null && soal.opsi !== '') return soal;
  let opsi = null;
  try { opsi = JSON.parse(soal.opsi_json || 'null'); } catch (e) { opsi = null; }
  return Object.assign({}, soal, { opsi: opsi === null ? [] : opsi });
}

// Token ujian 6 karakter yang mudah dibaca siswa: TIDAK memakai angka 0 & huruf O
// (juga 1 & I) karena sulit dibedakan. Sisa: huruf A-Z (tanpa I, O) + angka 2-9.
const KARAKTER_TOKEN_ = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function buatTokenAman_(panjang) {
  panjang = panjang || 6;
  let hasil = '';
  const acak = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto.getRandomValues(new Uint32Array(panjang)) : null;
  for (let i = 0; i < panjang; i++) {
    const r = acak ? acak[i] : Math.floor(Math.random() * 4294967296);
    hasil += KARAKTER_TOKEN_.charAt(r % KARAKTER_TOKEN_.length);
  }
  return hasil;
}

// Normalisasi header kolom: lowercase, buang spasi -> dipakai sbg key peta.
function kunciHeader_(h) { return String(h || '').trim().toLowerCase().replace(/[\s._-]+/g, ''); }

// Satu baris tabel (array nilai kolom, SEJAJAR dgn `headers`) -> objek soal siap
// dikirim ke action 'importSoal'. `petaGambar`: Map nama-file(lowercase) -> URL
// gambar yg sudah diunggah (lihat Guru.unggahBatchGambarImpor). kategoriDefault
// dipakai kalau kolom Kategori kosong (mis. mapel yg sedang dibuka di Kelola Soal).
// `peringatan` (opsional, array): kalau diisi, baris dgn kunci jawaban yang tidak
// bisa dikenali (bukan huruf opsi A-H, bukan Benar/Salah, dan tidak cocok dgn
// teks opsi mana pun) akan DITULIS PESANNYA ke sini alih-alih diam-diam
// dianggap opsi A -- supaya guru pasti tahu & bisa memperbaikinya sebelum
// dipakai siswa (lihat catatan panjang di hurufKunciKeIndeks_ di atas).
function barisTabelJadiSoal_(headerIdx, nilai, guruId, kategoriDefault, petaGambar, peringatan) {
  const ambil = (nama) => { const i = headerIdx[nama]; return i == null ? '' : String(nilai[i] == null ? '' : nilai[i]).trim(); };
  const pertanyaan = ambil('pertanyaan');
  if (!pertanyaan) return null;
  // Baris petunjuk bawaan template ("(tambahkan baris baru di bawah sini...)") bukan soal.
  if (/^\(\s*tambahkan baris/i.test(pertanyaan.replace(/<[^>]*>/g, '').trim())) return null;
  const tipeTeks = ambil('tipe');
  let tipe = tipeDariTeks_(tipeTeks);
  if (!tipe) {
    // Kolom Tipe kosong / tak dikenali -> tebak otomatis dari isi baris.
    const opsiTebak = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(h => ambil('opsi' + h)).filter(Boolean);
    const kunciTebak = (ambil('kunci') || ambil('kuncijawaban')).replace(/<[^>]*>/g, '').trim();
    if (/^[A-H](\s*[,|;]\s*[A-H])+$/i.test(kunciTebak)) tipe = 'checkbox';
    else if (/^(benar|salah)$/i.test(kunciTebak) && opsiTebak.length <= 2) tipe = 'benar_salah';
    else if (opsiTebak.length >= 2 && opsiTebak.every(o => /\s(=|->|→|\|)\s|=|→/.test(o))) tipe = 'menjodohkan';
    else if (opsiTebak.length === 0) tipe = 'uraian';
    else tipe = 'pilihan_ganda';
    if (tipeTeks && peringatan) peringatan.push(`"${String(pertanyaan).replace(/<[^>]*>/g, '').trim().slice(0, 60)}": Tipe "${tipeTeks.replace(/<[^>]*>/g, '').trim()}" tidak dikenali — ditebak otomatis sebagai ${tipe}. Mohon periksa.`);
  }
  const gambarRaw = ambil('gambar');
  let gambar = '';
  if (gambarRaw) {
    if (/^(https?:|data:)/i.test(gambarRaw)) gambar = normalisasiUrlGambar(gambarRaw);
    else if (petaGambar && petaGambar.has(gambarRaw.trim().toLowerCase())) gambar = petaGambar.get(gambarRaw.trim().toLowerCase());
  }
  const item = {
    guru_id: guruId,
    // Impor dilakukan dari dalam halaman Kelola Soal 1 mapel -> SEMUA baris masuk
    // ke mapel yang sedang dibuka (persis seperti ejaan namanya), tidak peduli isi
    // kolom Kategori di file (template lama berisi "Simulasi"/"IPA", yang dulu
    // membuat soal menumpuk di kategori lama). Kolom Kategori di file hanya dipakai
    // bila tidak ada mapel yang sedang dibuka.
    kategori: kategoriDefault ? String(kategoriDefault).trim() : normalisasiKategoriSoal_(ambil('kategori') || 'Kuis'),
    subkategori: ambil('subkategori') || ambil('sub-kategori'),
    topik: ambil('topik'),
    tipe,
    pertanyaan,
    gambar,
    bobot: Number(ambil('bobot')) || 10,
    tingkat_kesulitan: (ambil('kesulitan') || ambil('tingkatkesulitan') || 'sedang').toLowerCase(),
    pembahasan: ambil('pembahasan')
  };
  const potonganPertanyaan = (s) => { const teks = String(s).replace(/<[^>]*>/g, '').trim(); return teks.length > 60 ? teks.slice(0, 60) + '…' : teks; };
  if (tipe === 'menjodohkan') {
    // Tiap kolom Opsi berisi satu pasangan "Item kiri = Pasangan kanan"
    // (pemisah boleh = , -> , → atau |). Sisi kanan diacak otomatis, kunci dihitung.
    const pasangan = [];
    const tidakDasar_ = kumpulDasarTidak_(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(h => ambil('opsi' + h).replace(/<[^>]*>/g, '').trim()));
    let jumlahKat_ = 0;
    ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].forEach(h => {
      const teks = ambil('opsi' + h).replace(/<[^>]*>/g, '').trim();
      if (!teks) return;
      // Format KATEGORI (Benar/Salah, Sesuai/Tidak Sesuai, Tepat/Tidak Tepat, Setuju/Tidak Setuju, Ya/Tidak, Fakta/Opini): teks diakhiri kata
      // kategori setelah pemisah, mis. \"x + y = 7 | Benar\" atau \"x - y = 2. Salah\". Pernyataan boleh
      // memuat tanda \"=\" sendiri; yang dipisah hanya kata kategori di ujung.
      const kat = uraiKategori_(teks, tidakDasar_); // v43z363: kata kategori umum + pola "X"/"Tidak X"
      if (kat) { jumlahKat_++; pasangan.push(kat); return; }
      // Pasangan biasa \"kiri = kanan\": pemisah | -> → diutamakan; \"=\" dipakai bila tak ada yang lain.
      const m = /\||->|→/.test(teks) ? teks.split(/\s*(?:->|→|\|)\s*/) : teks.split(/\s*=\s*/);
      if (m.length >= 2 && m[0] && m[1]) pasangan.push([m[0].trim(), m.slice(1).join(' ').trim()]);
      else if (peringatan) peringatan.push(`"${potonganPertanyaan(pertanyaan)}": opsi "${teks}" bukan pasangan (tulis dengan format "kiri = kanan" atau "pernyataan | Benar") — dilewati.`);
    });
    if (pasangan.length < 2 && peringatan) peringatan.push(`"${potonganPertanyaan(pertanyaan)}": soal Jodohkan butuh minimal 2 pasangan ("kiri = kanan" pada kolom Opsi A, B, ...).`);
    const kiri = pasangan.map(x => x[0]);
    // Sisi kanan DIRINGKAS ke nilai unik (mis. Benar & Salah saja, bukan Benar/Salah/Benar/Salah),
    // supaya soal kategori (Benar-Salah, Sesuai-Tidak Sesuai, Tepat-Tidak Tepat, Setuju-Tidak Setuju, Ya-Tidak, Fakta-Opini) tampil 2 kolom
    // dan penilaiannya bersih. Pasangan kata positif ditaruh lebih dulu.
    const normK = (t) => String(t).trim().toLowerCase();
    let unik = [];
    pasangan.forEach(p => { if (!unik.some(u => normK(u) === normK(p[1]))) unik.push(p[1]); });
    if (jumlahKat_ > 0 && jumlahKat_ === pasangan.length) unik = lengkapiKolomKategori_(unik); // v43z361: semua kunci sama (mis. Benar semua) -> kolom pasangan (Salah) tetap dibuat
    if (unik.length === 2 && kolomNegatif_(unik[0]) && !kolomNegatif_(unik[1])) unik = [unik[1], unik[0]]; // kata positif (Benar/Sesuai/Valid...) di kolom pertama
    else if (unik.length > 2 && unik.length === pasangan.length) unik = unik.slice(1).concat(unik.slice(0, 1)); // putar 1 posisi: tidak sejajar dgn kiri
    const kanan = unik;
    const kunci = {};
    kiri.forEach((_, i) => { kunci[i] = unik.findIndex(u => normK(u) === normK(pasangan[i][1])); });
    item.opsi_json = JSON.stringify({ kiri, kanan });
    item.kunci_json = JSON.stringify(kunci);
    return item;
  }
  if (tipe === 'pilihan_ganda' || tipe === 'checkbox' || tipe === 'benar_salah') {
    const opsi = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(h => ambil('opsi' + h)).filter(Boolean);
    item.opsi_json = JSON.stringify(opsi.length ? opsi : ['Benar', 'Salah']);
    const opsiUntukCocok = opsi.length ? opsi : ['Benar', 'Salah'];
    const kunciStr = ambil('kunci') || ambil('kuncijawaban');
    if (tipe === 'checkbox') {
      const idx = kunciStr.split(/[,|]/).map(s => hurufKunciKeIndeks_(s, opsiUntukCocok)).filter(i => i !== -1);
      if (idx.length === 0 && kunciStr && peringatan) {
        peringatan.push(`"${potonganPertanyaan(pertanyaan)}": kunci "${kunciStr}" tidak dikenali (bukan huruf opsi A-H atau teks opsi yang cocok) — TIDAK ADA jawaban yang ditandai benar, mohon perbaiki manual di Bank Soal.`);
      }
      item.kunci_json = JSON.stringify(idx);
    } else {
      const idxTunggal = hurufKunciKeIndeks_(kunciStr, opsiUntukCocok);
      if (idxTunggal === -1 && peringatan) {
        peringatan.push(`"${potonganPertanyaan(pertanyaan)}": kunci "${kunciStr}" tidak dikenali (bukan huruf opsi A-H, Benar/Salah, atau teks opsi yang cocok) — soal ini DIIMPOR TANPA KUNCI (ditandai ⚠ Belum ada kunci di Kelola Soal), mohon tetapkan manual lewat tombol Ubah.`);
      }
      item.kunci_json = idxTunggal === -1 ? '' : JSON.stringify(idxTunggal);
    }
  } else {
    item.tipe = 'uraian';
    item.opsi_json = '';
    const kataKunci = (ambil('kunci') || ambil('kuncijawaban')).split(',').map(s => s.trim()).filter(Boolean);
    item.kunci_json = JSON.stringify({ kataKunci });
  }
  return item;
}

// Ubah baris array-of-array (header di baris pertama) jadi daftar objek soal,
// dipakai untuk hasil XLSX.utils.sheet_to_json({header:1}) MAUPUN hasil parse
// <table> HTML dari dokumen Word (lihat Guru.importSoalDariDocx). `peringatan`
// (opsional, array): diteruskan ke barisTabelJadiSoal_ -- lihat penjelasan di sana.
function barisTabelKeSoalList_(rows, guruId, kategoriDefault, petaGambar, peringatan) {
  if (!rows.length) return [];
  const headerIdx = {};
  rows[0].forEach((h, i) => { headerIdx[kunciHeader_(h)] = i; });
  return rows.slice(1)
    .map(r => barisTabelJadiSoal_(headerIdx, r, guruId, kategoriDefault, petaGambar, peringatan))
    .filter(Boolean);
}


// Password otomatis meniru Kartu Login TKA asli: 6 angka + tanda bintang (contoh "187377*").
function buatPasswordAcak() {
  let angka = '';
  for (let i = 0; i < 6; i++) angka += Math.floor(Math.random() * 10);
  return angka + '*';
}

// Username otomatis meniru Kartu Login TKA asli: awalan "TP" + 13 angka (contoh "TP2206005700018").
// Parameter `nama` tidak dipakai (dipertahankan supaya pemanggil lama tetap jalan). `sudahDipakai`
// = daftar username yang ada; hasil dijamin tidak kembar (tanpa membedakan huruf besar/kecil).
function buatUsernameDariNama(nama, sudahDipakai) {
  const terpakai = new Set((sudahDipakai || []).filter(Boolean).map(u => String(u).toLowerCase()));
  let kandidat;
  do {
    let angka = '';
    for (let i = 0; i < 13; i++) angka += Math.floor(Math.random() * 10);
    kandidat = 'TP' + angka;
  } while (terpakai.has(kandidat.toLowerCase()));
  return kandidat;
}

// Google Drive share link (https://drive.google.com/file/d/XXXX/view?usp=sharing)
// tidak bisa langsung dipakai sebagai <img src>. Fungsi ini mengubahnya otomatis jadi
// link tampilan langsung. Link gambar lain (imgur, hosting sekolah, dll) dibiarkan apa
// adanya. Dipakai saat impor massal soal bergambar lewat kolom "gambar" di template.
//
// PENTING: sejak awal 2024 Google MEMATIKAN pola lama "drive.google.com/uc?export=view&id=..."
// untuk hotlink <img src> lintas domain (lihat https://issuetracker.google.com/issues/319531488) --
// pola itu sekarang tampil sebagai ikon "gambar rusak". Pola pengganti resmi yang masih berfungsi
// adalah "drive.google.com/thumbnail?id=...&sz=...". Fungsi ini dipakai baik saat menyimpan URL
// baru maupun (lewat urlGambarAman_ di bawah) saat MENAMPILKAN URL lama yang sudah kadung
// tersimpan dengan pola lama, supaya logo/gambar soal yang sudah pernah diunggah ikut otomatis
// terperbaiki tanpa guru perlu upload ulang.
function idFileDrive_(url) {
  const u = String(url || '').trim();
  if (!u || u.indexOf('drive.google.com') === -1) return null;
  const cocokFile = u.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  const cocokId = u.match(/[?&]id=([^&]+)/);
  return cocokFile ? cocokFile[1] : (cocokId ? cocokId[1] : null);
}
// Beberapa pola hotlink Drive kadang tetap ditolak Google tergantung akun/wilayah/jaringan
// (mis. "thumbnail?id=" bisa kena rate-limit, "uc?export=view" makin sering diblokir).
// Daftar berurutan dari yang paling andal -> paling lawas, dipakai sebagai rantai
// cadangan otomatis oleh listener "error" global di bawah supaya logo/gambar TIDAK
// langsung tampil sebagai ikon "gambar rusak" begitu satu pola gagal.
function kandidatUrlDrive_(fileId) {
  return [
    `https://lh3.googleusercontent.com/d/${fileId}=w1000`,
    `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    `https://drive.google.com/uc?export=view&id=${fileId}`
  ];
}
function normalisasiUrlGambar(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  const fileId = idFileDrive_(u);
  return fileId ? kandidatUrlDrive_(fileId)[0] : u;
}
// Dipakai di SEMUA tempat yang menampilkan gambar (src="...") -- termasuk data lama yang
// mungkin masih tersimpan dengan pola "uc?export=view" dari sebelum perbaikan ini.
function urlGambarAman_(url) {
  return normalisasiUrlGambar(url);
}
// Versi <img ...> siap-pakai (dipasang lewat innerHTML) yang membawa penanda
// data-drive-id/data-drive-tahap supaya listener "error" global bisa otomatis
// mencoba pola URL Drive berikutnya kalau pola pertama gagal dimuat, dan baru
// menyerah (tampil rapi, bukan ikon "gambar rusak") setelah semua pola dicoba.
function tagGambarAman_(url, kelas, altText) {
  const u = String(url || '').trim();
  if (!u) return '';
  const kelasAttr = kelas ? ` class="${escapeHtml_(kelas)}"` : '';
  const altAttr = ` alt="${escapeHtml_(altText || '')}"`;
  const fileId = idFileDrive_(u);
  if (!fileId) return `<img${kelasAttr}${altAttr} src="${escapeHtml_(u)}" decoding="async">`;
  const src = kandidatUrlDrive_(fileId)[0];
  return `<img${kelasAttr}${altAttr} src="${escapeHtml_(src)}" data-drive-id="${escapeHtml_(fileId)}" data-drive-tahap="1" decoding="async">`;
}
// Versi untuk kasus yang mengisi <img>.src lewat JS langsung (preview upload, dsb.)
// alih-alih lewat innerHTML -- tetap dipasangi penanda fallback yang sama.
function pasangSrcGambarAman_(imgEl, url) {
  const u = String(url || '').trim();
  if (!u) { imgEl.removeAttribute('src'); imgEl.removeAttribute('data-drive-id'); return; }
  const fileId = idFileDrive_(u);
  if (!fileId) { imgEl.src = u; imgEl.removeAttribute('data-drive-id'); return; }
  imgEl.dataset.driveId = fileId;
  imgEl.dataset.driveTahap = '1';
  imgEl.src = kandidatUrlDrive_(fileId)[0];
}
// Listener global (capture phase, supaya kepicu untuk <img> di mana saja termasuk yang
// baru disisipkan lewat innerHTML): begitu sebuah <img> gagal dimuat, coba pola Drive
// berikutnya di rantai kandidatUrlDrive_. Kalau logo (di dalam .app-logo-slot) habis
// semua kandidat, kembalikan ke ikon bawaan. Untuk gambar lain, ganti jadi kotak
// placeholder rapi ("Gambar tidak dapat dimuat") alih-alih ikon "gambar rusak" bawaan browser.
document.addEventListener('error', function (ev) {
  const img = ev.target;
  if (!img || img.tagName !== 'IMG' || !img.dataset) return;
  // v43z407: <img> inline di teks Pertanyaan (mis. galeri >=2 gambar / impor Word) tak membawa penanda data-drive-id;
  // bila src-nya pola Drive yang dikenal, pasang rantai cadangan yang sama supaya tidak langsung tampil rusak.
  if (!img.dataset.driveId) {
    const sumber = img.getAttribute('src') || '';
    const id = idFileDrive_(sumber) || ((/googleusercontent\.com\/d\/([^=/?&]+)/.exec(sumber) || [])[1] || null);
    if (!id) return;
    img.dataset.driveId = id;
    const posisi = kandidatUrlDrive_(id).findIndex(k => k === sumber);
    img.dataset.driveTahap = String(posisi >= 0 ? posisi + 1 : 0);
  }
  const fileId = img.dataset.driveId;
  const tahap = Number(img.dataset.driveTahap || '1');
  const kandidat = kandidatUrlDrive_(fileId);
  if (tahap < kandidat.length) {
    img.dataset.driveTahap = String(tahap + 1);
    img.src = kandidat[tahap];
    return;
  }
  const slotLogo = img.closest('.app-logo-slot');
  if (slotLogo) {
    slotLogo.innerHTML = '<i class="fa-solid fa-graduation-cap"></i>';
    return;
  }
  const placeholder = document.createElement('div');
  placeholder.className = 'gambar-gagal-muat' + (img.className ? ' ' + img.className : '');
  placeholder.textContent = '🖼 Gambar tidak dapat dimuat';
  if (img.parentNode) img.parentNode.replaceChild(placeholder, img);
}, true);

// ----------------------------------------------------------------------------
// RUMUS WORD (OMML) -> LaTeX untuk IMPOR .docx
//
// MASALAH LAMA: rumus yang dibuat lewat Insert > Equation di Word (pecahan,
// pangkat, akar, tanda coret, dst) disimpan Word sbg elemen OMML <m:oMath>.
// mammoth.js TIDAK mengenal OMML, jadi seluruh rumus DIBUANG diam-diam saat
// import (mis. "1 cm = 1/100 m" hanya tersisa "1 cm = , maka:").
//
// SOLUSI: sebelum dokumen diberikan ke mammoth, setiap <m:oMath> diganti dgn
// sebuah run teks biasa berisi "$...LaTeX...$" (format yang sudah dirender
// KaTeX di seluruh aplikasi: pertanyaan, opsi, pembahasan). Jadi tampilan rumus
// di aplikasi = rumus di Word.
// ----------------------------------------------------------------------------
const NS_OMML_ = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const NS_WORD_ = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS_XML_ = 'http://www.w3.org/XML/1998/namespace';

function ommlAnak_(el, nama) {
  for (const c of Array.from(el.children)) if (c.namespaceURI === NS_OMML_ && c.localName === nama) return c;
  return null;
}
// Atribut m:val; elemen flag tanpa val (mis. <m:nor/>) dianggap BENAR.
function ommlFlag_(el) {
  if (!el) return false;
  const v = el.getAttributeNS(NS_OMML_, 'val');
  return v === null || v === '' ? true : !/^(0|false|off)$/i.test(v);
}
function ommlVal_(el) { return el ? el.getAttributeNS(NS_OMML_, 'val') : null; }

const OMML_SIMBOL_ = {
  '×': '\\times ', '÷': '\\div ', '−': '-', '–': '-', '—': '-', '·': '\\cdot ', '⋅': '\\cdot ', '°': '^\\circ ',
  '≈': '\\approx ', '≠': '\\neq ', '≤': '\\leq ', '≥': '\\geq ', '±': '\\pm ', '∓': '\\mp ', '→': '\\rightarrow ',
  '←': '\\leftarrow ', '↔': '\\leftrightarrow ', '⇒': '\\Rightarrow ', '⇌': '\\rightleftharpoons ', '∞': '\\infty ',
  '∝': '\\propto ', '√': '\\surd ', '∑': '\\sum ', '∏': '\\prod ', '∫': '\\int ', '∆': '\\Delta ', 'µ': '\\mu ',
  '∥': '\\parallel ', '⊥': '\\perp ', '∠': '\\angle ', '∴': '\\therefore ', '…': '\\ldots ', '′': "'", '″': "''",
  '%': '\\%', '#': '\\#', '&': '\\&', '$': '\\$', '_': '\\_', '{': '\\{', '}': '\\}', '\\': '\\backslash ', '^': '\\^{}', '~': '\\sim ',
  ' ': ' ', '\u00a0': ' ', '\u2009': ' ', '\u202f': ' '
};
const OMML_SUPER_ = { '⁰': '^{0}', '¹': '^{1}', '²': '^{2}', '³': '^{3}', '⁴': '^{4}', '⁵': '^{5}', '⁶': '^{6}', '⁷': '^{7}', '⁸': '^{8}', '⁹': '^{9}', '⁻': '^{-}', '⁺': '^{+}',
  '₀': '_{0}', '₁': '_{1}', '₂': '_{2}', '₃': '_{3}', '₄': '_{4}', '₅': '_{5}', '₆': '_{6}', '₇': '_{7}', '₈': '_{8}', '₉': '_{9}' };
const OMML_ESC_TEKS_ = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '$': '\\$', '&': '\\&', '#': '\\#', '%': '\\%', '_': '\\_', '^': '\\^{}', '~': '\\~{}', '<': '\\textless{}', '>': '\\textgreater{}', '|': '\\textbar{}', '"': '\\textquotedbl{}' };
function ommlTeksBiasa_(s) {
  // Teks "normal" (m:nor) -> \text{...} (spasi persis seperti di Word). Karakter di luar ASCII
  // (×, −, ρ, ², dst) tidak punya huruf di mode teks KaTeX, jadi diselipkan sbg simbol matematika.
  let out = '', buf = '';
  const kosongkan = () => { if (buf) { out += '\\text{' + buf + '}'; buf = ''; } };
  for (const ch of String(s)) {
    if (/[\u00a0\u2009\u202f]/.test(ch)) { buf += ' '; continue; }
    if (Object.prototype.hasOwnProperty.call(OMML_ESC_TEKS_, ch)) { buf += OMML_ESC_TEKS_[ch]; continue; }
    if (/^[\x20-\x7e]$/.test(ch)) { buf += ch; continue; }
    kosongkan();
    if (Object.prototype.hasOwnProperty.call(OMML_SUPER_, ch)) out += OMML_SUPER_[ch];
    else if (Object.prototype.hasOwnProperty.call(OMML_SIMBOL_, ch)) out += OMML_SIMBOL_[ch];
    else out += ch;
  }
  kosongkan();
  return out;
}
function ommlTeksMatematika_(s) {
  // Teks "matematika" (italik Word): spasi diabaikan kecuali di antara huruf/angka.
  s = String(s).replace(/(\d),(?=\d)/g, '$1{,}');
  let out = '';
  const arr = Array.from(s);
  arr.forEach((ch, i) => {
    if (ch === ' ' || ch === '\u00a0' || ch === '\u2009' || ch === '\u202f') {
      const kiri = arr[i - 1], kanan = arr[i + 1];
      if (kiri && kanan && /[\p{L}\p{N}]/u.test(kiri) && /[\p{L}\p{N}]/u.test(kanan)) out += '\\ ';
      return;
    }
    out += Object.prototype.hasOwnProperty.call(OMML_SUPER_, ch) ? OMML_SUPER_[ch] : (Object.prototype.hasOwnProperty.call(OMML_SIMBOL_, ch) ? OMML_SIMBOL_[ch] : ch);
  });
  return out;
}

const OMML_NARY_ = { '∑': '\\sum', '∏': '\\prod', '∐': '\\coprod', '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint', '⋃': '\\bigcup', '⋂': '\\bigcap', '⋁': '\\bigvee', '⋀': '\\bigwedge' };
const OMML_AKSEN_ = { '\u0302': '\\hat', '\u0303': '\\tilde', '\u0304': '\\bar', '\u0305': '\\overline', '\u0307': '\\dot', '\u0308': '\\ddot', '\u20d7': '\\vec', '\u0301': '\\acute', '\u0300': '\\grave', '\u030c': '\\check', '\u0306': '\\breve', '^': '\\hat', '~': '\\tilde', '¯': '\\bar', 'ˉ': '\\bar', '→': '\\vec', '⃗': '\\vec' };
const OMML_KURUNG_ = { '': '.', '{': '\\{', '}': '\\}', '⟨': '\\langle', '⟩': '\\rangle', '〈': '\\langle', '〉': '\\rangle', '⌊': '\\lfloor', '⌋': '\\rfloor', '⌈': '\\lceil', '⌉': '\\rceil', '‖': '\\|', '∥': '\\|', '|': '|', '(': '(', ')': ')', '[': '[', ']': ']' };

function ommlAnakKeLatex_(el) {
  return Array.from(el.children).map(ommlKeLatex_).join('');
}
function ommlBungkus_(s) { return '{' + s + '}'; }

function ommlKeLatex_(el) {
  if (!el || el.namespaceURI !== NS_OMML_) return '';
  const n = el.localName;
  const sub = (nama) => { const c = ommlAnak_(el, nama); return c ? ommlAnakKeLatex_(c) : ''; };
  switch (n) {
    case 'r': {
      const pr = ommlAnak_(el, 'rPr');
      const nor = pr && ommlFlag_(ommlAnak_(pr, 'nor'));
      const sty = pr ? ommlVal_(ommlAnak_(pr, 'sty')) : null;
      const teks = Array.from(el.children).filter(c => c.namespaceURI === NS_OMML_ && c.localName === 't').map(c => c.textContent).join('');
      if (!teks) return '';
      if (nor) return ommlTeksBiasa_(teks);
      const m = ommlTeksMatematika_(teks);
      // Kata multi-huruf (mis. "Ph", "kg") dibuat tegak bila gaya Word = plain (p/b)
      if ((sty === 'p' || sty === 'b') && /^[A-Za-z]{2,}$/.test(teks)) return '\\mathrm{' + teks + '}';
      if (sty === 'b' || sty === 'bi') return '\\boldsymbol{' + m + '}';
      return m;
    }
    case 'f': {
      const tipe = ommlVal_(ommlAnak_(ommlAnak_(el, 'fPr') || el, 'type'));
      const a = sub('num'), b = sub('den');
      if (tipe === 'noBar') return '{' + a + '\\atop ' + b + '}';
      if (tipe === 'lin') return ommlBungkus_(a) + '/' + ommlBungkus_(b);
      return '\\frac' + ommlBungkus_(a) + ommlBungkus_(b);
    }
    case 'sSup': return ommlBungkus_(sub('e')) + '^' + ommlBungkus_(sub('sup'));
    case 'sSub': return ommlBungkus_(sub('e')) + '_' + ommlBungkus_(sub('sub'));
    case 'sSubSup': return ommlBungkus_(sub('e')) + '_' + ommlBungkus_(sub('sub')) + '^' + ommlBungkus_(sub('sup'));
    case 'sPre': return '{}_' + ommlBungkus_(sub('sub')) + '^' + ommlBungkus_(sub('sup')) + ommlBungkus_(sub('e'));
    case 'rad': {
      const pr = ommlAnak_(el, 'radPr');
      const hide = pr && ommlFlag_(ommlAnak_(pr, 'degHide'));
      const deg = sub('deg');
      return hide || !deg.trim() ? '\\sqrt' + ommlBungkus_(sub('e')) : '\\sqrt[' + deg + ']' + ommlBungkus_(sub('e'));
    }
    case 'd': {
      const pr = ommlAnak_(el, 'dPr');
      const ambilChr = (nama, def) => { const c = pr && ommlAnak_(pr, nama); if (!c) return def; const v = c.getAttributeNS(NS_OMML_, 'val'); return v === null ? def : v; };
      const beg = ambilChr('begChr', '('), end = ambilChr('endChr', ')'), sep = ambilChr('sepChr', '|');
      const isi = Array.from(el.children).filter(c => c.namespaceURI === NS_OMML_ && c.localName === 'e').map(ommlAnakKeLatex_);
      const k = (c) => Object.prototype.hasOwnProperty.call(OMML_KURUNG_, c) ? OMML_KURUNG_[c] : c;
      return '\\left' + k(beg) + ' ' + isi.join(sep === '|' ? '\\mid ' : (sep || '')) + ' \\right' + k(end);
    }
    case 'nary': {
      const pr = ommlAnak_(el, 'naryPr');
      const chrEl = pr && ommlAnak_(pr, 'chr');
      const chr = chrEl ? (chrEl.getAttributeNS(NS_OMML_, 'val') || '') : '∫';
      const op = OMML_NARY_[chr] || (chr ? chr : '');
      const subHide = pr && ommlFlag_(ommlAnak_(pr, 'subHide'));
      const supHide = pr && ommlFlag_(ommlAnak_(pr, 'supHide'));
      const b = subHide ? '' : sub('sub'), a = supHide ? '' : sub('sup');
      return op + (b ? '_' + ommlBungkus_(b) : '') + (a ? '^' + ommlBungkus_(a) : '') + ' ' + ommlBungkus_(sub('e'));
    }
    case 'func': {
      const nama = sub('fName').trim();
      const fn = /^[A-Za-z]+$/.test(nama) ? '\\operatorname{' + nama + '}' : nama;
      return fn + '\\,' + ommlBungkus_(sub('e'));
    }
    case 'acc': {
      const pr = ommlAnak_(el, 'accPr');
      const chrEl = pr && ommlAnak_(pr, 'chr');
      const chr = chrEl ? (chrEl.getAttributeNS(NS_OMML_, 'val') || '\u0302') : '\u0302';
      return (OMML_AKSEN_[chr] || '\\hat') + ommlBungkus_(sub('e'));
    }
    case 'bar': {
      const pr = ommlAnak_(el, 'barPr');
      const pos = pr ? ommlVal_(ommlAnak_(pr, 'pos')) : null;
      return (pos === 'bot' ? '\\underline' : '\\overline') + ommlBungkus_(sub('e'));
    }
    case 'borderBox': {
      const pr = ommlAnak_(el, 'borderBoxPr');
      const isi = sub('e');
      const f = (nama) => pr && ommlFlag_(ommlAnak_(pr, nama));
      // Tanda coret (mis. mencoret angka nol saat menyederhanakan pecahan)
      if (f('strikeH') || f('strikeV') || f('strikeBLTR') || f('strikeTLBR')) return '\\cancel' + ommlBungkus_(isi);
      if (f('hideTop') && f('hideBot') && f('hideLeft') && f('hideRight')) return isi;
      return '\\boxed' + ommlBungkus_(isi);
    }
    case 'groupChr': {
      const pr = ommlAnak_(el, 'groupChrPr');
      const pos = pr ? ommlVal_(ommlAnak_(pr, 'pos')) : null;
      return (pos === 'top' ? '\\overbrace' : '\\underbrace') + ommlBungkus_(sub('e'));
    }
    case 'limLow': return '\\underset' + ommlBungkus_(sub('lim')) + ommlBungkus_(sub('e'));
    case 'limUpp': return '\\overset' + ommlBungkus_(sub('lim')) + ommlBungkus_(sub('e'));
    case 'eqArr': {
      const baris = Array.from(el.children).filter(c => c.namespaceURI === NS_OMML_ && c.localName === 'e').map(ommlAnakKeLatex_);
      return '\\begin{aligned}' + baris.join(' \\\\ ') + '\\end{aligned}';
    }
    case 'm': {
      const baris = Array.from(el.children).filter(c => c.namespaceURI === NS_OMML_ && c.localName === 'mr').map(mr =>
        Array.from(mr.children).filter(c => c.namespaceURI === NS_OMML_ && c.localName === 'e').map(ommlAnakKeLatex_).join(' & '));
      return '\\begin{matrix}' + baris.join(' \\\\ ') + '\\end{matrix}';
    }
    case 'box': case 'phant': case 'e': case 'num': case 'den': case 'sub': case 'sup': case 'deg': case 'lim': case 'fName': case 'oMath': case 'oMathPara':
      return ommlAnakKeLatex_(el);
    default:
      return ''; // properti (…Pr, ctrlPr) dan elemen lain: dilewati
  }
}

// Ganti semua <m:oMath> di dokumen XML dgn run teks "$latex$". Mengembalikan jumlah yg diganti.
function ganti_omml_dalam_xml_(doc) {
  let jumlah = 0;
  const buatRun = (teks) => {
    const r = doc.createElementNS(NS_WORD_, 'w:r');
    const t = doc.createElementNS(NS_WORD_, 'w:t');
    t.setAttributeNS(NS_XML_, 'xml:space', 'preserve');
    t.textContent = teks;
    r.appendChild(t);
    return r;
  };
  const gantiSatu = (node, daftarOMath) => {
    const induk = node.parentNode;
    if (!induk) return;
    daftarOMath.forEach((om, i) => {
      const latex = ommlKeLatex_(om).replace(/\s+/g, ' ').trim();
      if (!latex) return;
      if (i > 0) { const br = doc.createElementNS(NS_WORD_, 'w:r'); br.appendChild(doc.createElementNS(NS_WORD_, 'w:br')); induk.insertBefore(br, node); }
      induk.insertBefore(buatRun('$' + latex + '$'), node);
      jumlah++;
    });
    induk.removeChild(node);
  };
  Array.from(doc.getElementsByTagNameNS(NS_OMML_, 'oMathPara')).forEach(p =>
    gantiSatu(p, Array.from(p.children).filter(c => c.namespaceURI === NS_OMML_ && c.localName === 'oMath')));
  Array.from(doc.getElementsByTagNameNS(NS_OMML_, 'oMath')).forEach(om => { if (om.parentNode) gantiSatu(om, [om]); });
  return jumlah;
}

// Buka .docx (zip), ubah rumus OMML -> "$LaTeX$", kembalikan ArrayBuffer .docx baru
// yang siap dibaca mammoth. Bila gagal/tak ada rumus, dokumen asli dikembalikan apa adanya.
async function siapkanDocxUntukMammoth_(arrayBuffer) {
  const hasil = { buffer: arrayBuffer, jumlahRumus: 0, gagal: false };
  try {
    await muatPustaka_('jszip');
    const zip = await JSZip.loadAsync(arrayBuffer);
    const berkas = Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n));
    for (const nama of berkas) {
      const xml = await zip.file(nama).async('string');
      if (xml.indexOf('oMath') === -1) continue;
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) continue;
      const n = ganti_omml_dalam_xml_(doc);
      if (!n) continue;
      zip.file(nama, new XMLSerializer().serializeToString(doc));
      hasil.jumlahRumus += n;
    }
    if (hasil.jumlahRumus > 0) hasil.buffer = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
  } catch (err) {
    console.error('Konversi rumus Word gagal:', err);
    hasil.gagal = true;
    hasil.buffer = arrayBuffer;
  }
  return hasil;
}

// Sel tabel Word -> teks kaya untuk Pertanyaan/Opsi/Pembahasan. Satu paragraf polos
// -> teks polos (sama seperti data lama); beberapa paragraf / ada format (tebal, miring,
// pangkat, gambar) -> HTML, supaya baris baru, tebal, dst. TIDAK hilang seperti textContent.
function htmlSelKaya_(td) {
  const html = td.innerHTML.trim();
  if (!html) return '';
  if (!td.querySelector('img') && !td.textContent.trim()) return '';
  const anak = Array.from(td.children);
  if (anak.length === 1 && anak[0].tagName === 'P' && !anak[0].children.length && !td.querySelector('img')) return td.textContent.trim();
  return html;
}

// v43z406: pisahkan paragraf-paragraf di AKHIR html yang HANYA berisi gambar (urutan dipertahankan) dari teks lainnya.
// Mengembalikan {teks, gambar:[url...]}. Bila tak ada teks lain / tak ada gambar akhir, html dibiarkan apa adanya.
function pisahGambarAkhirEditor_(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html || '');
  const adaTeks = (n) => !!n.textContent.replace(/[\s\u00a0\u200b]/g, '');
  const hanyaGambar = (n) => n.nodeType === 1 && (n.tagName === 'IMG' || (/^(P|DIV)$/.test(n.tagName) && n.querySelector('img') && !adaTeks(n)));
  const urls = [];
  let n = tpl.content.lastChild;
  while (n) {
    const sebelum = n.previousSibling;
    if (n.nodeType === 3 && !adaTeks(n)) n.remove();
    else if (n.nodeType === 1 && n.tagName === 'BR') n.remove();
    else if (hanyaGambar(n)) {
      const daftar = n.tagName === 'IMG' ? [n] : Array.from(n.querySelectorAll('img'));
      urls.unshift(...daftar.map(i => i.getAttribute('src')).filter(Boolean));
      n.remove();
    } else break;
    n = sebelum;
  }
  if (!urls.length || !adaTeks(tpl.content)) return { teks: String(html || ''), gambar: [] };
  return { teks: tpl.innerHTML, gambar: urls };
}

// v43z403: kolom "Gambar" di template Word boleh berisi LEBIH DARI SATU gambar (mis. diagram garis +
// diagram lingkaran dalam satu soal). Field soal.gambar hanya menampung SATU alamat, dan dulu hanya
// gambar pertama yang diambil -> gambar kedua hilang setelah impor. Bila ada >=2 gambar, semuanya
// disisipkan di akhir teks Pertanyaan sebagai <img> sisipan (jalur yang sudah didukung layar siswa,
// pratinjau & PDF) dengan urutan sama seperti di Word. Pertanyaan teks polos di-escape dulu supaya
// tidak salah dibaca sebagai HTML. Pertanyaan kosong dibiarkan kosong (baris itu bukan soal).
function sisipkanGambarKePertanyaan_(pertanyaan, daftarUrl) {
  const p = String(pertanyaan == null ? '' : pertanyaan);
  if (!p.trim() || !daftarUrl || !daftarUrl.length) return p;
  const attr = (u) => String(u).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const dasar = /<[a-z][\s\S]*>/i.test(p) ? p : teksSoalHtml(p);
  return dasar + daftarUrl.map(u => `<p><img src="${attr(u)}"></p>`).join('');
}

// Uraikan data URI (dihasilkan mammoth.images.dataUri saat membaca gambar yang ditempel
// langsung di dokumen Word) jadi bagian-bagian siap kirim ke action 'uploadGambar':
// {mimeType, base64, ekstensi}. Mengembalikan null kalau bukan data URI gambar yang valid.
function dataUriKeBagian_(dataUri) {
  const cocok = /^data:([^;]+);base64,(.+)$/i.exec(String(dataUri || ''));
  if (!cocok) return null;
  const mimeType = cocok[1];
  const base64 = cocok[2];
  const ekstensi = (mimeType.split('/')[1] || 'png').split('+')[0]; // mis. "svg+xml" -> "svg"
  return { mimeType, base64, ekstensi };
}

// PERF IMPOR: jalankan `tugas(item, indeks)` untuk semua item dgn paling banyak
// `batas` yang berjalan bersamaan (kumpulan pekerja). Dipakai utk unggah gambar
// paralel -- sebelumnya satu per satu (1 gambar = 1 round-trip Drive ~2-5 detik).
async function jalankanParalel_(items, batas, tugas) {
  const hasil = new Array(items.length);
  let berikut = 0;
  async function pekerja() {
    while (true) {
      const i = berikut++;
      if (i >= items.length) return;
      hasil[i] = await tugas(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(batas, items.length) }, pekerja));
  return hasil;
}

// PERF IMPOR: perkecil gambar sebelum diunggah. Foto dari kamera/Word sering 2-6 MB,
// v43z365: batas sisi terpanjang dinaikkan 1000 -> 1600 px supaya teks di dalam gambar (infografis, teks bacaan) tetap terbaca di PDF;
// tampilan layar tetap memakai thumbnail w1000.
// Gambar kecil dibiarkan apa adanya. Gagal memperkecil -> pakai gambar asli.
async function perkecilGambar_(bagian, opsi) {
  // v43z408: opsi {maks, kualitas, ambang} opsional; tanpa opsi perilaku sama seperti sebelumnya (impor massal tidak berubah).
  const o = opsi || {};
  try {
    if (!/^image\/(jpeg|png|webp|bmp)$/i.test(bagian.mimeType)) return bagian;
    if (bagian.base64.length < (o.ambang || 150000)) return bagian; // < ~110 KB: tidak perlu
    const biner = Uint8Array.from(atob(bagian.base64), c => c.charCodeAt(0));
    const blob = new Blob([biner], { type: bagian.mimeType });
    const bmp = await createImageBitmap(blob);
    const MAKS = o.maks || 1600;
    const skala = Math.min(1, MAKS / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * skala));
    const h = Math.max(1, Math.round(bmp.height * skala));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    const dataUrl = canvas.toDataURL('image/jpeg', o.kualitas || 0.85);
    const baru = dataUrl.split(',')[1];
    if (!baru || baru.length >= bagian.base64.length) return bagian; // tidak lebih kecil
    return { mimeType: 'image/jpeg', base64: baru, ekstensi: 'jpg' };
  } catch (e) {
    return bagian;
  }
}

// ---------------- Akses mentah ke database Mode Lokal (dipakai tombol paksa
// kirim/tarik data di Pengaturan, lihat Guru.kirimDataLokalKeSheet/tarikDataDariSheet) ----------------
const LOCAL_DB_KEY = 'cbt_local_db_v1';
function bacaDbLokalMentah() {
  try { LocalBackend.flush(); } catch (e) { /* belum ada penulisan tertunda */ }
  const kosong = () => ({ guru: [], siswa: [], bankSoal: [], ujian: [], sesi: [], log: [] });
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    const db = raw ? JSON.parse(raw) : null;
    if (!db || typeof db !== 'object') return kosong();
    return Object.assign(kosong(), db);
  } catch (e) { return kosong(); }
}
function tulisDbLokalMentah(db) {
  try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db)); return true; }
  catch (e) { toast('Gagal menulis ke penyimpanan lokal (mungkin penuh).', 'error'); return false; }
}

// ---------------- Meta tampilan tiap "Mapel" (kartu di grid Bank Soal) ----------------
// Hanya menyimpan warna kartu Mapel (kosmetik) + penanda Mapel buatan guru. Token
// ujian sungguhan ada di kolom "token" sheet Ujian (tab Kelola Ujian); kartu Bank Soal
// TIDAK lagi menampilkan token. Disimpan per-perangkat di localStorage.
const MAPEL_META_KEY = 'cbt_mapel_meta_v1';
const MAPEL_WARNA_LIST = ['#16a97e', '#4a5cf0', '#f5a524', '#e0433d', '#7b5cf5', '#0ea5b7'];
function bacaSemuaMetaMapel_() {
  try { return JSON.parse(localStorage.getItem(MAPEL_META_KEY) || '{}'); } catch (e) { return {}; }
}
function ambilMetaMapel_(kategori, tandaiBuatan) {
  const semua = bacaSemuaMetaMapel_();
  const kunci = String(kategori || '').toLowerCase();
  let berubah = false;
  if (!semua[kunci]) {
    semua[kunci] = {
      warna: MAPEL_WARNA_LIST[Object.keys(semua).length % MAPEL_WARNA_LIST.length]
    };
    berubah = true;
  }
  // Mapel yang dibuat lewat "Tambah Mapel Baru" (nama asli disimpan) tetap muncul
  // sebagai kartu walau belum punya soal, supaya tidak hilang sebelum diisi.
  if (tandaiBuatan && !semua[kunci].buatan) { semua[kunci].buatan = String(kategori).trim(); berubah = true; }
  if (berubah) { try { localStorage.setItem(MAPEL_META_KEY, JSON.stringify(semua)); } catch (e) {} }
  return semua[kunci];
}
// Mapel diganti namanya: warna kartu ikut dipindah ke nama baru (tidak berubah).
function pindahMetaMapel_(dari, ke) {
  const semua = bacaSemuaMetaMapel_();
  const kd = String(dari || '').toLowerCase(), kk = String(ke || '').toLowerCase();
  if (!semua[kd]) return;
  const m = semua[kd];
  if (kd !== kk) delete semua[kd];
  if (m.buatan) m.buatan = String(ke).trim();
  semua[kk] = m;
  try { localStorage.setItem(MAPEL_META_KEY, JSON.stringify(semua)); } catch (e) {}
}
// Gaya tombol "Ubah Nama" pada kartu Mapel (disisipkan dari sini supaya tampil walau style.css lama masih di cache).
(function () {
  if (document.getElementById('mapel-ubah-css')) return;
  const st = document.createElement('style'); st.id = 'mapel-ubah-css';
  st.textContent = '.mapel-card-ubah { right: 2.9rem !important; } .mapel-card-ubah:hover { background: color-mix(in srgb, var(--c-primary) 16%, var(--c-surface)) !important; color: var(--c-primary) !important; }';
  document.head.appendChild(st);
})();
function hapusMapelBuatan_(kategori) {
  const semua = bacaSemuaMetaMapel_();
  const kunci = String(kategori || '').toLowerCase();
  if (semua[kunci]) { delete semua[kunci].buatan; try { localStorage.setItem(MAPEL_META_KEY, JSON.stringify(semua)); } catch (e) {} }
}

// ----------------------------------------------------------------------------
// STATE GLOBAL
// ----------------------------------------------------------------------------
const state = {
  user: null,          // { id, nama, role, kelas? }
  deviceId: null,
  role: 'siswa',        // role yg dipilih di layar login
  guru: {
    bankSoal: [], ujianList: [], daftarSiswa: [], tema: null, kategoriTerpilihUjian: [],
    // viewBankSoal: 'grid' (kartu per Mapel/kategori), 'kelola' (daftar soal 1 kategori,
    // dgn tab tipe soal), 'arsip' (grid kartu per kategori arsip), atau 'arsip-kategori'
    // (daftar soal 1 kategori arsip) — lihat Guru.bukaKelolaSoal/kembaliKeGridMapel/
    // bukaArsipSoal/bukaArsipKategori.
    viewBankSoal: 'grid', kategoriKelola: '', kategoriArsipKelola: '', tipeTabKelola: 'pilihan_ganda'
  },
  ujian: null,          // ujian aktif yg dipilih siswa (dari cekToken)
  sesiId: null,
  soal: [],
  jawaban: {},
  ragu: [],
  idxSoal: 0,
  sisaDetik: 0,
  maxPelanggaran: 999,
  antiCurang: true, // dari pengaturan per ujian (Kelola Ujian); false = tanpa layar penuh/alarm/hitungan pelanggaran
  pelanggaran: 0,
  timerHandle: null,
  autosaveHandle: null,
  pingHandle: null,
  autoRefreshHandle: null,
  submitting: false
};

// ----------------------------------------------------------------------------
// UTIL: device id, toast, api call
// ----------------------------------------------------------------------------
function getDeviceId() {
  let id = localStorage.getItem('cbt_device_id');
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('cbt_device_id', id);
  }
  return id;
}

// ---- Salin token ujian ke clipboard (dipakai tombol 📋 di dashboard & Kelola Ujian) ----
function salinTeksAman_(teks) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(teks);
  return new Promise((ok, gagal) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = teks; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-100px;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, 99999);
      const berhasil = document.execCommand('copy'); document.body.removeChild(ta);
      berhasil ? ok() : gagal(new Error('copy gagal'));
    } catch (e) { gagal(e); }
  });
}
function salinNilai(btn, label) {
  const teks = btn && btn.dataset ? btn.dataset.salin : '';
  if (!teks) return;
  salinTeksAman_(teks).then(() => {
    toast((label || 'Teks') + ' disalin: ' + teks, 'success');
    const lama = btn.innerHTML; btn.innerHTML = '✔'; btn.classList.add('tersalin');
    setTimeout(() => { btn.innerHTML = lama; btn.classList.remove('tersalin'); }, 1200);
  }).catch(() => toast('Gagal menyalin otomatis. Blok teksnya lalu salin manual (Ctrl+C).', 'error'));
}
function salinToken(token, btn) {
  salinTeksAman_(String(token)).then(() => {
    toast('Token ' + token + ' disalin.', 'success');
    if (btn) { const lama = btn.innerHTML; btn.innerHTML = '✔'; btn.classList.add('tersalin'); setTimeout(() => { btn.innerHTML = lama; btn.classList.remove('tersalin'); }, 1200); }
  }).catch(() => toast('Gagal menyalin otomatis. Blok token lalu salin manual (Ctrl+C).', 'error'));
}

function toast(msg, jenis) {
  const box = document.getElementById('toast');
  const el = document.createElement('div');
  el.className = 'toast-item' + (jenis ? ' ' + jenis : '');
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

// ----------------------------------------------------------------------------
// DIALOG PROFESIONAL (pengganti confirm() / prompt() / alert() bawaan browser)
//   await Dialog.konfirmasi({ judul, pesan, tipe, ikon, rincian, ketik, teksYa, teksBatal }) -> true / false
//   await Dialog.input({ judul, pesan, label, nilai, chips, validasi, ... })                 -> teks / null (batal)
//   await Dialog.info({ judul, pesan, daftar, tipe })                                        -> true
// tipe: 'danger' (merah) | 'warning' (kuning) | 'info' (biru/tema) | 'success' (hijau)
// Di dalam pesan, **teks** ditebalkan; "\n" jadi baris baru; semua teks otomatis di-escape (aman dari HTML).
// Papan ketik: Esc = batal, Enter = lanjut, Tab terkunci di dalam dialog.
// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// GAYA DIALOG disuntikkan dari JS (bukan hanya style.css): browser/GitHub Pages sering menyimpan style.css lama di
// cache, sehingga dialog konfirmasi tampil TANPA gaya (jatuh ke bawah halaman, tombol di belakangnya masih bisa
// diklik, dialog menumpuk). Dengan disuntik dari app.js, dialog dijamin tampil di tengah layar & menutupi halaman.
// ----------------------------------------------------------------------------
const VERSI_APLIKASI = '43';
const CSS_SEGAR = `
/* Tombol "Segarkan" di halaman portal guru (Rekap Nilai, Log Pelanggaran, dll.) */
.btn-segarkan { display: inline-flex; align-items: center; gap: .45rem; white-space: nowrap; }
.btn-segarkan.sedang { pointer-events: none; opacity: .8; }
.btn-segarkan.sedang i { animation: segar-putar .8s linear infinite; }
@keyframes segar-putar { to { transform: rotate(360deg); } }
.segar-info { font-size: .78rem; color: var(--c-muted); white-space: nowrap; }
.segar-info.gagal { color: var(--c-danger); font-weight: 600; }
.filter-cek { display: inline-flex; align-items: center; gap: .4rem; padding: .4rem .8rem; border: 1px solid var(--c-line); border-radius: 999px; font-size: .85rem; white-space: nowrap; cursor: pointer; user-select: none; }
.filter-cek input { width: auto; margin: 0; }
.filter-cek.ada { color: var(--c-danger); font-weight: 600; border-color: var(--c-danger); }
`;
const CSS_FSBUKTI = `
/* Penutup "wajib layar penuh" di halaman unggah bukti orak-orik */
#bukti-fs-overlay { position: fixed; inset: 0; z-index: 8900; display: flex; align-items: center; justify-content: center; padding: 1.2rem; background: rgba(14, 18, 40, .92); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
#bukti-fs-overlay.hidden { display: none; }
#bukti-fs-overlay .fs-kartu { width: min(440px, 100%); box-sizing: border-box; padding: 1.8rem 1.4rem 1.4rem; text-align: center; background: var(--c-surface); color: var(--c-text); border-radius: 22px; box-shadow: 0 24px 60px rgba(0, 0, 0, .45); }
#bukti-fs-overlay .fs-ikon { width: 64px; height: 64px; margin: 0 auto .9rem; display: flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 1.7rem; color: #fff; background: var(--c-accent, #f5a524); }
#bukti-fs-overlay h3 { margin: 0 0 .5rem; font-size: 1.2rem; }
#bukti-fs-overlay p { margin: 0 0 1.2rem; color: var(--c-muted); line-height: 1.55; font-size: .92rem; }
#bukti-fs-overlay button { width: 100%; }
`;
const CSS_SHEET = `
/* Lembar pilihan sumber foto (tombol "+" di halaman unggah bukti orak-orik) */
.bk-sheet-backdrop { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(14, 18, 40, .5); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: dlg-fade .15s ease-out; }
.bk-sheet { width: min(400px, 100%); box-sizing: border-box; padding: 1.3rem 1.2rem 1.1rem; background: var(--c-surface); color: var(--c-text); border-radius: 20px; box-shadow: 0 24px 60px rgba(10, 15, 40, .4); animation: dlg-pop .2s cubic-bezier(.2, .9, .3, 1.15); }
.bk-sheet .bk-sheet-judul { font-weight: 700; font-size: 1.1rem; text-align: center; }
.bk-sheet .bk-sheet-sub { margin: .25rem 0 1rem; font-size: .82rem; text-align: center; color: var(--c-muted); }
.bk-sheet .bk-sheet-opsi, .bk-sheet .bk-sheet-opsi:active {
  display: flex; align-items: center; gap: .9rem; width: 100%; box-sizing: border-box; margin-bottom: .65rem; padding: .85rem 1rem; text-align: left; cursor: pointer;
  color: var(--c-text); background: var(--c-surface); border: 1.5px solid var(--c-line); border-radius: 14px; box-shadow: 0 3px 10px rgba(10, 15, 40, .08); transform: none; filter: none;
}
.bk-sheet .bk-sheet-opsi:hover { background: color-mix(in srgb, var(--c-primary) 7%, var(--c-surface)); border-color: var(--c-primary); box-shadow: 0 8px 18px color-mix(in srgb, var(--c-primary) 22%, transparent); transform: translateY(-1px); filter: none; }
.bk-sheet .bk-sheet-ikon { flex-shrink: 0; width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; font-size: 1.3rem; border-radius: 14px; color: var(--c-on-primary); background: var(--c-primary); }
.bk-sheet .bk-sheet-teks { flex: 1; display: flex; flex-direction: column; gap: .1rem; }
.bk-sheet .bk-sheet-teks b { font-size: .95rem; }
.bk-sheet .bk-sheet-teks small { font-size: .75rem; line-height: 1.35; color: var(--c-muted); }
.bk-sheet .bk-sheet-panah { font-size: .8rem; color: var(--c-muted); }
.bk-sheet .bk-sheet-batal, .bk-sheet .bk-sheet-batal:hover, .bk-sheet .bk-sheet-batal:active { width: 100%; padding: .7rem; font-weight: 600; cursor: pointer; color: var(--c-muted); background: transparent; border: 0; box-shadow: none; transform: none; filter: none; }
.bk-sheet .bk-sheet-batal:hover { color: var(--c-text); }
`;
const CSS_KAMERA = `
/* Modal kamera web (laptop/PC): pratinjau langsung + tombol jepret */
.kc-backdrop { position: fixed; inset: 0; z-index: 9100; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(10, 12, 28, .72); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: dlg-fade .15s ease-out; }
.kc-panel { width: min(760px, 100%); max-height: calc(100vh - 2rem); box-sizing: border-box; display: flex; flex-direction: column; gap: .8rem; padding: 1rem 1.1rem 1.1rem; overflow-y: auto; background: var(--c-surface); color: var(--c-text); border-radius: 20px; box-shadow: 0 28px 70px rgba(0, 0, 0, .45); animation: dlg-pop .2s cubic-bezier(.2, .9, .3, 1.15); }
.kc-panel .kc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.kc-panel .kc-judul { font-weight: 700; font-size: 1.05rem; }
.kc-panel .kc-sub { margin-top: .15rem; font-size: .78rem; color: var(--c-muted); }
.kc-panel .kc-tutup, .kc-panel .kc-tutup:active { flex-shrink: 0; width: 36px; height: 36px; padding: 0; border-radius: 50%; cursor: pointer; color: var(--c-text); background: var(--c-bg); border: 1px solid var(--c-line); box-shadow: none; transform: none; filter: none; }
.kc-panel .kc-tutup:hover { color: #fff; background: var(--c-danger); border-color: var(--c-danger); }
.kc-stage { position: relative; aspect-ratio: 16 / 9; max-height: 60vh; width: 100%; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #000; border-radius: 14px; }
.kc-stage video, .kc-stage img { width: 100%; height: 100%; object-fit: contain; display: block; background: #000; }
.kc-stage .kc-info { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .7rem; padding: 1.2rem; text-align: center; font-size: .9rem; line-height: 1.55; color: #fff; background: rgba(0, 0, 0, .6); }
.kc-stage .kc-info i { font-size: 1.6rem; }
.kc-stage .kc-info.galat i { color: #fca5a5; }
.kc-aksi { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: .7rem; min-height: 56px; }
.kc-panel .kc-btn, .kc-panel .kc-btn:active { display: inline-flex; align-items: center; gap: .45rem; padding: .65rem 1.1rem; font-size: .88rem; font-weight: 700; cursor: pointer; border-radius: 12px; color: var(--c-text); background: var(--c-surface); border: 1.5px solid var(--c-line); box-shadow: 0 3px 10px rgba(10, 15, 40, .1); transform: none; filter: none; }
.kc-panel .kc-btn:hover { border-color: var(--c-primary); color: var(--c-primary); transform: translateY(-1px); }
.kc-panel .kc-btn.utama, .kc-panel .kc-btn.utama:active { color: var(--c-on-primary); background: var(--c-primary); border-color: var(--c-primary); box-shadow: 0 6px 14px color-mix(in srgb, var(--c-primary) 40%, transparent); }
.kc-panel .kc-btn.utama:hover { color: var(--c-on-primary); transform: translateY(-1px); }
.kc-panel .kc-rana, .kc-panel .kc-rana:active { position: relative; width: 68px; height: 68px; padding: 0; cursor: pointer; border-radius: 50%; background: #fff; border: 5px solid var(--c-primary); box-shadow: 0 6px 18px rgba(0, 0, 0, .3); transform: none; filter: none; }
.kc-panel .kc-rana::after { content: ""; position: absolute; inset: 6px; border-radius: 50%; background: var(--c-primary); transition: transform .1s ease; }
.kc-panel .kc-rana:hover { transform: scale(1.05); background: #fff; border-color: var(--c-primary); }
.kc-panel .kc-rana:active::after { transform: scale(.85); }
.kc-panel .kc-rana:disabled { opacity: .45; cursor: not-allowed; }
`;
const CSS_GALERI = `
/* Penampil gambar galeri bukti (guru): kanvas + alat perbesar/perkecil/putar */
.bg-panel .bg-stage { position: relative; flex: 1; min-width: 0; height: min(64vh, 620px); min-height: 300px; overflow: hidden; background: #1a1e2c; border: 1px solid var(--c-line); border-radius: 12px; touch-action: none; user-select: none; -webkit-user-select: none; cursor: zoom-in; }
.bg-panel .bg-stage.geser { cursor: grab; }
.bg-panel .bg-stage.menggeser { cursor: grabbing; }
.bg-panel .bg-stage img { position: absolute; left: 50%; top: 50%; max-width: none; max-height: none; transform-origin: center center; will-change: transform; pointer-events: none; opacity: 0; transition: opacity .15s ease; }
.bg-panel .bg-stage img.siap { opacity: 1; }
.bg-panel .bg-stage .bg-galat { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 1.5rem; text-align: center; font-size: .88rem; color: #cbd5e1; }
.bg-panel .bg-stage .bg-galat.hidden { display: none; }
.bg-panel .bg-tools { position: absolute; left: 50%; bottom: .8rem; transform: translateX(-50%); z-index: 2; display: flex; align-items: center; gap: .2rem; padding: .3rem .45rem; background: rgba(18, 22, 38, .86); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); border-radius: 14px; box-shadow: 0 8px 22px rgba(0, 0, 0, .45); cursor: default; }
.bg-panel .bg-tools button, .bg-panel .bg-tools button:active { display: inline-flex; align-items: center; gap: .4rem; padding: .5rem .7rem; font-size: .78rem; font-weight: 600; white-space: nowrap; cursor: pointer; color: #fff; background: transparent; border: 0; border-radius: 10px; box-shadow: none; transform: none; filter: none; }
.bg-panel .bg-tools button:hover { background: rgba(255, 255, 255, .18); }
.bg-panel .bg-tools button:disabled { opacity: .35; cursor: not-allowed; background: transparent; }
.bg-panel .bg-tools .bg-zoom { min-width: 3.4rem; text-align: center; font-size: .78rem; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; }
.bg-panel .bg-tools .bg-sekat { width: 1px; height: 22px; margin: 0 .25rem; background: rgba(255, 255, 255, .28); }
.bg-panel .bg-bar { flex-wrap: wrap; }
.bg-panel .bg-petunjuk { flex: 1; text-align: center; font-size: .72rem; opacity: .85; }
@media (max-width: 640px) { .bg-panel .bg-tools .bg-lbl { display: none; } .bg-panel .bg-tools button { padding: .5rem .6rem; } .bg-panel .bg-petunjuk { display: none; } .bg-panel .bg-stage { height: 56vh; } }
`;
const CSS_KUNCI = `
/* Penjaga halaman unggah bukti: banner kunci + cegah tarik-untuk-muat-ulang di HP */
.bukti-kunci { display: flex; align-items: center; gap: .6rem; margin: 0 0 1rem; padding: .65rem .9rem; text-align: left; font-size: .82rem; font-weight: 600; line-height: 1.4; color: var(--c-text); background: color-mix(in srgb, #f59e0b 15%, var(--c-surface)); border: 1px solid color-mix(in srgb, #f59e0b 55%, transparent); border-radius: 12px; }
.bukti-kunci i { font-size: 1.05rem; color: #d97706; }
.bukti-kunci.terbuka { background: color-mix(in srgb, var(--c-success) 13%, var(--c-surface)); border-color: color-mix(in srgb, var(--c-success) 45%, transparent); }
.bukti-kunci.terbuka i { color: var(--c-success); }
.bukti-kunci.hidden { display: none; }
html.bukti-terkunci, body.bukti-terkunci { overscroll-behavior-y: contain; }
`;
const CSS_DIALOG = `/* ============================================================================
   DIALOG PROFESIONAL v24 — pengganti confirm()/prompt()/alert() bawaan browser
   Dipakai di seluruh Portal Guru. Warna ikut variabel tema (33 gaya & mode gelap).
   ============================================================================ */
.dlg-backdrop {
  position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 1rem;
  background: rgba(14, 18, 40, .55); -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px);
  animation: dlg-fade .16s ease-out;
}
.dlg-backdrop.keluar { animation: dlg-fade-out .17s ease-in forwards; }
.dlg-card {
  --dlg-tone: var(--c-primary); --dlg-on: var(--c-on-primary);
  width: min(450px, 100%); max-height: calc(100vh - 2rem); overflow-y: auto; box-sizing: border-box;
  background: var(--c-surface); color: var(--c-text); text-align: center;
  padding: 1.9rem 1.6rem 1.4rem; border-radius: 20px;
  box-shadow: 0 28px 70px rgba(10, 15, 40, .38), 0 0 0 1px color-mix(in srgb, var(--c-text) 7%, transparent);
  animation: dlg-pop .22s cubic-bezier(.2, .9, .3, 1.15);
}
.dlg-card.dlg-danger  { --dlg-tone: var(--c-danger);  --dlg-on: #fff; }
.dlg-card.dlg-warning { --dlg-tone: #dd8f0b;          --dlg-on: #fff; }
.dlg-card.dlg-success { --dlg-tone: var(--c-success); --dlg-on: #fff; }
.dlg-ikon {
  width: 64px; height: 64px; margin: 0 auto 1.1rem; border-radius: 50%; font-size: 1.7rem;
  display: flex; align-items: center; justify-content: center; color: var(--dlg-tone);
  background: color-mix(in srgb, var(--dlg-tone) 13%, var(--c-surface));
  box-shadow: 0 0 0 8px color-mix(in srgb, var(--dlg-tone) 7%, transparent);
}
.dlg-judul { margin: 0 0 .55rem; font-size: 1.2rem; font-weight: 700; line-height: 1.3; color: var(--c-text); }
.dlg-pesan { margin: 0; font-size: .93rem; line-height: 1.65; color: var(--c-muted); }
.dlg-pesan strong, .dlg-rincian strong, .dlg-daftar strong { color: var(--c-text); font-weight: 700; }

.dlg-rincian {
  margin: 1.1rem 0 0; padding: .3rem .95rem; text-align: left; font-size: .85rem;
  background: var(--c-bg); border: 1px solid var(--c-line); border-radius: 12px;
}
.dlg-rincian > div { display: flex; justify-content: space-between; gap: 1rem; padding: .5rem 0; }
.dlg-rincian > div + div { border-top: 1px dashed var(--c-line); }
.dlg-rincian dt { color: var(--c-muted); flex-shrink: 0; }
.dlg-rincian dd { margin: 0; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
.dlg-daftar {
  margin: 1rem 0 0; padding: .6rem .9rem .6rem 1.9rem; max-height: 220px; overflow-y: auto; text-align: left;
  font-size: .82rem; line-height: 1.55; color: var(--c-text);
  background: var(--c-bg); border: 1px solid var(--c-line); border-radius: 12px;
}
.dlg-daftar li { padding: .2rem 0; }

.dlg-field { margin-top: 1.1rem; text-align: left; }
.dlg-field label { display: block; margin-bottom: .4rem; font-size: .8rem; font-weight: 600; color: var(--c-text); }
.dlg-input {
  width: 100%; box-sizing: border-box; padding: .72rem .85rem; font: inherit; font-size: .92rem; resize: vertical;
  color: var(--c-text); background: var(--c-surface); border: 1.5px solid var(--c-line); border-radius: 12px;
  transition: border-color .12s ease, box-shadow .12s ease;
}
.dlg-input:focus { outline: none; border-color: var(--dlg-tone); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dlg-tone) 20%, transparent); }
.dlg-input.dlg-salah { border-color: var(--c-danger); }
.dlg-ketik { text-align: center; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.dlg-error { margin-top: .4rem; font-size: .78rem; color: var(--c-danger); }
.dlg-error:empty { display: none; }
.dlg-chips { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .6rem; }
.dlg-chip {
  padding: .3rem .75rem; font-size: .76rem; font-weight: 500; cursor: pointer; border-radius: 99px; transform: none; box-shadow: none;
  color: var(--c-text); background: var(--c-bg); border: 1px solid var(--c-line);
}
.dlg-chip:hover { color: var(--dlg-tone); border-color: var(--dlg-tone); background: color-mix(in srgb, var(--dlg-tone) 7%, var(--c-bg)); }

.dlg-aksi { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; margin-top: 1.5rem; }
.dlg-aksi.satu { grid-template-columns: 1fr; }
.dlg-btn {
  padding: .82rem 1rem; font-size: .92rem; font-weight: 700; cursor: pointer; border-radius: 12px;
  border: 1.5px solid transparent; transform: none; transition: filter .12s ease, background .12s ease;
}
.dlg-batal { color: var(--c-text); background: var(--c-surface); border-color: var(--c-line); box-shadow: none; }
.dlg-batal:hover { background: var(--c-bg); }
.dlg-ya { color: var(--dlg-on); background: var(--dlg-tone); box-shadow: 0 6px 16px color-mix(in srgb, var(--dlg-tone) 34%, transparent); }
.dlg-ya:hover:not(:disabled) { filter: brightness(1.07); }
.dlg-ya:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
.dlg-btn:focus-visible { outline: 3px solid color-mix(in srgb, var(--dlg-tone) 45%, transparent); outline-offset: 2px; }

@keyframes dlg-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes dlg-fade-out { to { opacity: 0; } }
@keyframes dlg-pop { from { opacity: 0; transform: translateY(12px) scale(.94); } to { opacity: 1; transform: none; } }
@media (max-width: 480px) {
  .dlg-card { padding: 1.5rem 1.15rem 1.15rem; }
  .dlg-aksi { grid-template-columns: 1fr; }
  .dlg-ya { order: -1; }
}

`;
function injectGayaDialog_() {
  if (document.getElementById('dlg-gaya')) return;
  const el = document.createElement('style');
  el.id = 'dlg-gaya';
  el.textContent = CSS_DIALOG + CSS_SEGAR + CSS_FSBUKTI + CSS_SHEET + CSS_KAMERA + CSS_GALERI + CSS_KUNCI;
  document.head.appendChild(el);
}
injectGayaDialog_();

// Bila style.css yang dimuat browser bukan versi terbaru (cache usang), tampilkan peringatan + tombol perbarui.
function periksaVersiTampilan_() {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--versi-css').replace(/["'\s]/g, '');
    if (v === VERSI_APLIKASI || document.getElementById('banner-versi')) return;
    const b = document.createElement('div');
    b.id = 'banner-versi';
    b.setAttribute('role', 'alert');
    b.setAttribute('style', 'position:fixed;left:0;right:0;top:0;z-index:20000;display:flex;gap:.8rem;align-items:center;justify-content:center;flex-wrap:wrap;padding:.65rem 1rem;background:#b45309;color:#fff;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)');
    const t = document.createElement('span');
    t.textContent = 'Tampilan aplikasi belum diperbarui (masih tersimpan di cache browser). Klik tombol di samping agar semua tampilan benar.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Muat Ulang Tampilan';
    btn.setAttribute('style', 'padding:.4rem .9rem;border:0;border-radius:99px;background:#fff;color:#92400e;font:700 13px system-ui,sans-serif;cursor:pointer');
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = 'Memperbarui...';
      const alamat = [location.href.split('#')[0]];
      const css = document.querySelector('link[rel="stylesheet"][href*="style.css"]'), js = document.querySelector('script[src*="app.js"]');
      if (css) alamat.push(css.href); if (js) alamat.push(js.src);
      try { await Promise.all(alamat.map(u => fetch(u, { cache: 'reload' }))); } catch (e) { /* tetap muat ulang */ }
      location.reload();
    };
    b.appendChild(t); b.appendChild(btn);
    document.body.appendChild(b);
  } catch (e) { /* abaikan */ }
}
if (document.readyState === 'complete') periksaVersiTampilan_(); else window.addEventListener('load', periksaVersiTampilan_);

const Dialog = {
  _aktif: null, _antrean: [],
  _ikon: { danger: 'fa-triangle-exclamation', warning: 'fa-circle-exclamation', info: 'fa-circle-info', success: 'fa-circle-check' },

  _fmt(teks) {
    return escapeHtml_(String(teks == null ? '' : teks))
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  },

  konfirmasi(o) { return Dialog._tampil(o || {}); },
  input(o) { return Dialog._tampil(Object.assign({}, o, { input: o })); },
  info(o) { return Dialog._tampil(Object.assign({ tanpaBatal: true, teksYa: 'Mengerti' }, o)); },

  _tampil(o) {
    // Hanya SATU dialog pada satu waktu. Klik ganda / tombol yang ditekan lagi saat dialog terbuka diabaikan
    // (dianggap batal), jadi dialog tidak menumpuk. Dialog "info" (hanya informasi) diantre, bukan dibuang.
    if (Dialog._aktif) {
      if (o.tanpaAntre) return Promise.resolve(true); // peringatan berulang (mis. tombol Back ditekan berkali-kali): abaikan
      if (o.tanpaBatal) return new Promise(res => { Dialog._antrean.push(() => Dialog._tampil(o).then(res)); });
      return Promise.resolve(o.input ? null : false);
    }
    return new Promise(resolve => {
      const tipe = o.tipe || 'info';
      const ikon = o.ikon || Dialog._ikon[tipe] || Dialog._ikon.info;
      const uid = 'dlg' + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
      const sebelumnya = document.activeElement;

      const rincianHtml = (o.rincian && o.rincian.length)
        ? '<dl class="dlg-rincian">' + o.rincian.filter(r => r && r[1] !== '' && r[1] != null)
            .map(r => `<div><dt>${escapeHtml_(r[0])}</dt><dd>${Dialog._fmt(r[1])}</dd></div>`).join('') + '</dl>'
        : '';
      const daftarHtml = (o.daftar && o.daftar.length)
        ? '<ul class="dlg-daftar">' + o.daftar.map(t => `<li>${Dialog._fmt(t)}</li>`).join('') + '</ul>'
        : '';

      let fieldHtml = '';
      const i = o.input;
      if (i) {
        const attr = `id="${uid}-in" class="dlg-input" placeholder="${escapeHtml_(i.placeholder || '')}" autocomplete="off" spellcheck="false"` +
          (i.maksimal ? ` maxlength="${i.maksimal}"` : '');
        const kontrol = i.multiline
          ? `<textarea ${attr} rows="3">${escapeHtml_(i.nilai || '')}</textarea>`
          : `<input ${attr} type="${i.jenisInput || 'text'}" value="${escapeHtml_(i.nilai || '')}"${i.jenisInput === 'number' ? ' step="any"' : ''}>`;
        const chips = (i.chips || []).map((c, n) =>
          `<button type="button" class="dlg-chip" data-chip="${n}">${escapeHtml_(typeof c === 'object' ? c.label : c)}</button>`).join('');
        fieldHtml = `<div class="dlg-field"><label for="${uid}-in">${escapeHtml_(i.label || '')}</label>${kontrol}` +
          (chips ? `<div class="dlg-chips">${chips}</div>` : '') + `<div class="dlg-error" role="alert"></div></div>`;
      }
      if (o.ketik) {
        fieldHtml += `<div class="dlg-field"><label for="${uid}-kt">Ketik <strong>${escapeHtml_(o.ketik)}</strong> untuk melanjutkan</label>` +
          `<input id="${uid}-kt" class="dlg-input dlg-ketik" autocomplete="off" spellcheck="false" placeholder="${escapeHtml_(o.ketik)}"></div>`;
      }

      const wrap = document.createElement('div');
      wrap.className = 'dlg-backdrop';
      wrap.innerHTML = `<div class="dlg-card dlg-${tipe}" role="alertdialog" aria-modal="true" aria-labelledby="${uid}-j"${o.pesan ? ` aria-describedby="${uid}-p"` : ''}>
        <div class="dlg-ikon"><i class="fa-solid ${ikon}"></i></div>
        <h3 class="dlg-judul" id="${uid}-j">${escapeHtml_(o.judul || '')}</h3>
        ${o.pesan ? `<p class="dlg-pesan" id="${uid}-p">${Dialog._fmt(o.pesan)}</p>` : ''}
        ${rincianHtml}${daftarHtml}${fieldHtml}
        <div class="dlg-aksi${o.tanpaBatal ? ' satu' : ''}">
          ${o.tanpaBatal ? '' : `<button type="button" class="dlg-btn dlg-batal" data-aksi="batal">${escapeHtml_(o.teksBatal || 'Batal')}</button>`}
          <button type="button" class="dlg-btn dlg-ya" data-aksi="ya">${escapeHtml_(o.teksYa || 'Ya, Lanjutkan')}</button>
        </div></div>`;
      document.body.appendChild(wrap);
      Dialog._aktif = wrap;
      // Kunci halaman di belakang dialog: tidak bisa diklik, difokus (Tab), atau dibaca pembaca layar.
      const dikunci = [];
      Array.from(document.body.children).forEach(el => {
        if (el !== wrap && el.tagName !== 'SCRIPT' && !el.inert) { el.inert = true; dikunci.push(el); }
      });

      const kartu = wrap.firstElementChild;
      const elIn = kartu.querySelector('.dlg-input:not(.dlg-ketik)');
      const elKetik = kartu.querySelector('.dlg-ketik');
      const btnYa = kartu.querySelector('.dlg-ya');
      const elErr = kartu.querySelector('.dlg-error');
      let selesai = false;

      const tutup = (hasil) => {
        if (selesai) return;
        selesai = true;
        document.removeEventListener('keydown', onKey, true);
        dikunci.forEach(el => { el.inert = false; });
        Dialog._aktif = null;
        wrap.classList.add('keluar');
        setTimeout(() => wrap.remove(), 170);
        const berikut = Dialog._antrean.shift();
        if (berikut) setTimeout(berikut, 200);
        try { if (sebelumnya && sebelumnya.focus && document.contains(sebelumnya)) sebelumnya.focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
        resolve(hasil);
      };
      const batal = () => tutup(i ? null : false);
      const lanjut = () => {
        if (btnYa.disabled) return;
        if (elIn) {
          const v = elIn.value;
          let err = '';
          if (i.wajib && !v.trim()) err = i.pesanWajib || 'Kolom ini wajib diisi.';
          else if (i.validasi) err = i.validasi(v) || '';
          if (err) { elErr.textContent = err; elIn.classList.add('dlg-salah'); elIn.focus(); return; }
          tutup(v);
        } else {
          tutup(true);
        }
      };

      const perbaruiKetik = () => { if (elKetik) btnYa.disabled = elKetik.value.trim().toUpperCase() !== String(o.ketik).toUpperCase(); };
      perbaruiKetik();
      if (elKetik) elKetik.addEventListener('input', perbaruiKetik);
      if (elIn) elIn.addEventListener('input', () => { elErr.textContent = ''; elIn.classList.remove('dlg-salah'); });

      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); o.tanpaBatal ? lanjut() : batal(); return; }
        if (e.key === 'Enter' && !e.shiftKey) {
          const t = e.target;
          if (t && t.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
          if (t && t.closest && t.closest('.dlg-batal, .dlg-chip')) return; // biarkan tombolnya bekerja sendiri
          e.preventDefault(); e.stopPropagation(); lanjut(); return;
        }
        if (e.key === 'Tab') {
          const fok = Array.from(kartu.querySelectorAll('input, textarea, button')).filter(el => !el.disabled && el.offsetParent !== null);
          if (!fok.length) return;
          const awal = fok[0], akhir = fok[fok.length - 1];
          if (!kartu.contains(document.activeElement)) { e.preventDefault(); awal.focus(); }
          else if (e.shiftKey && document.activeElement === awal) { e.preventDefault(); akhir.focus(); }
          else if (!e.shiftKey && document.activeElement === akhir) { e.preventDefault(); awal.focus(); }
        }
      };
      document.addEventListener('keydown', onKey, true);

      let mulaiDiLatar = false;
      wrap.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === wrap; });
      wrap.addEventListener('click', (e) => {
        if (e.target === wrap && mulaiDiLatar) { o.tanpaBatal ? lanjut() : batal(); return; }
        const chip = e.target.closest('[data-chip]');
        if (chip && elIn) {
          const c = i.chips[Number(chip.dataset.chip)];
          const nilai = typeof c === 'object' ? (c.nilai != null ? c.nilai : c.label) : c;
          if (typeof c === 'object' && c.sisip) {
            const a = elIn.selectionStart != null ? elIn.selectionStart : elIn.value.length;
            const b = elIn.selectionEnd != null ? elIn.selectionEnd : a;
            elIn.value = elIn.value.slice(0, a) + nilai + elIn.value.slice(b);
            try { elIn.setSelectionRange(a + nilai.length, a + nilai.length); } catch (err) { /* tipe number */ }
          } else {
            elIn.value = nilai;
          }
          elErr.textContent = ''; elIn.classList.remove('dlg-salah'); elIn.focus();
          return;
        }
        const aksi = e.target.closest('[data-aksi]');
        if (!aksi) return;
        aksi.dataset.aksi === 'ya' ? lanjut() : batal();
      });

      requestAnimationFrame(() => {
        const fokus = elIn || elKetik || (tipe === 'danger' && kartu.querySelector('.dlg-batal')) || btnYa;
        fokus.focus();
        if (elIn && elIn.select) elIn.select();
      });
    });
  }
};

// ----------------------------------------------------------------------------
// PESAN HASIL BERDASARKAN RENTANG NILAI
// Guru bisa mengisi pesan berbeda untuk tiap nilai (0, 1, 2, ..., 100) — manual atau lewat import Word.
// Default di bawah masih berupa rentang (diperluas otomatis ke tiap nilai di editor).
// Jika guru tidak mengubah apa pun (kolom pesan_nilai kosong) atau mengosongkan
// satu pesan, otomatis dipakai pesan DEFAULT di bawah ini.
// ----------------------------------------------------------------------------
const DEFAULT_PESAN_NILAI = [
  { min: 0, max: 0, pesan: "Nilai Anda 0. Jangan berkecil hati, ini bisa diperbaiki. Segera temui guru mata pelajaran untuk jadwal remedial dan pelajari kembali materinya dari awal." },
  { min: 1, max: 5, pesan: "Nilai Anda masih sangat rendah. Mulailah belajar lagi dari konsep paling dasar dan segera hubungi guru untuk jadwal remedial." },
  { min: 6, max: 10, pesan: "Nilai Anda masih sangat rendah. Pelajari kembali materi dengan tenang dan bertahap, lalu temui guru untuk bimbingan remedial." },
  { min: 11, max: 15, pesan: "Anda baru menguasai sebagian kecil materi. Ulangi catatan dan contoh soal, lalu hubungi guru untuk jadwal remedial." },
  { min: 16, max: 20, pesan: "Nilai Anda masih rendah. Fokus pada materi yang belum dipahami dan minta bimbingan guru pada sesi remedial." },
  { min: 21, max: 25, pesan: "Ada sedikit kemajuan, tetapi pemahaman Anda masih perlu ditingkatkan. Latihan soal secara rutin dan ikuti remedial." },
  { min: 26, max: 30, pesan: "Nilai Anda masih di bawah harapan. Perbanyak latihan soal dan jangan ragu bertanya kepada guru saat remedial." },
  { min: 31, max: 35, pesan: "Anda sudah memahami sebagian materi. Lengkapi bagian yang masih lemah dan hubungi guru untuk informasi remedial." },
  { min: 36, max: 40, pesan: "Terus semangat! Masih banyak bagian yang bisa diperbaiki. Pelajari kembali materi yang keliru dan ikuti remedial." },
  { min: 41, max: 45, pesan: "Pemahaman Anda mulai terbentuk. Tingkatkan lagi dengan membahas soal-soal yang salah bersama guru atau teman." },
  { min: 46, max: 50, pesan: "Anda sudah di tengah jalan. Dengan belajar lebih giat, nilai Anda bisa naik. Hubungi guru untuk jadwal remedial." },
  { min: 51, max: 55, pesan: "Hasil Anda sudah cukup lumayan, tetapi belum mencapai target. Periksa kembali jawaban yang keliru dan ikuti remedial." },
  { min: 56, max: 60, pesan: "Anda sudah cukup memahami materi. Sedikit usaha lagi untuk mencapai target, jadi pelajari bagian yang masih salah." },
  { min: 61, max: 65, pesan: "Hasil yang cukup baik, hanya perlu sedikit peningkatan. Pelajari kembali soal yang salah dan konsultasikan dengan guru." },
  { min: 66, max: 70, pesan: "Anda hampir mencapai target. Teliti lagi bagian yang keliru, lalu hubungi guru bila perlu mengikuti remedial." },
  { min: 71, max: 75, pesan: "Anda sudah sangat dekat dengan target. Jika nilai belum mencapai KKM, ikuti remedial dan perbaiki bagian yang masih keliru." },
  { min: 76, max: 80, pesan: "Hasil yang baik! Anda sudah menguasai sebagian besar materi. Tetap rajin berlatih." },
  { min: 81, max: 85, pesan: "Hasil yang bagus! Pemahaman Anda sudah kuat. Pertahankan dan terus asah kemampuan Anda." },
  { min: 86, max: 90, pesan: "Hasil yang sangat bagus! Anda menguasai materi dengan baik. Terus pertahankan semangat belajar Anda." },
  { min: 91, max: 95, pesan: "Luar biasa! Anda menguasai hampir seluruh materi. Pertahankan prestasi ini." },
  { min: 96, max: 99, pesan: "Hebat sekali! Nilai Anda nyaris sempurna. Tinggal sedikit lagi menuju nilai tertinggi." },
  { min: 100, max: 100, pesan: "Sempurna! Nilai 100. Selamat atas hasil yang luar biasa dan terima kasih atas kerja keras Anda!" }
];

function parsePesanNilai_(raw) {
  if (!raw) return [];
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

// Mengembalikan teks pesan untuk sebuah nilai. Urutan prioritas:
// (1) pesan buatan guru yang rentangnya cocok & tidak kosong,
// (2) pesan default yang rentangnya cocok.
// Kategori hasil yang ditampilkan ke siswa (menggantikan Lulus / Perlu Remedial):
// Kurang < 50 | Memadai 50 s.d. < 76,67 | Baik >= 76,67 | Istimewa >= 95,00. Tiap kategori punya warna sendiri.
function kategoriNilai_(nilai) {
  const n = Number(nilai) || 0;
  if (n >= 95) return { kode: 'istimewa', label: 'ISTIMEWA', warna: '#7c3aed', latar: 'rgba(124,58,237,.12)', ikon: 'fa-solid fa-award' };
  if (n >= 76.67) return { kode: 'baik', label: 'BAIK', warna: '#16a34a', latar: 'rgba(22,163,74,.12)', ikon: 'fa-solid fa-thumbs-up' };
  if (n >= 50) return { kode: 'memadai', label: 'MEMADAI', warna: '#d97706', latar: 'rgba(245,158,11,.16)', ikon: 'fa-solid fa-circle-half-stroke' };
  return { kode: 'kurang', label: 'KURANG', warna: '#dc3545', latar: 'rgba(220,53,69,.12)', ikon: 'fa-solid fa-triangle-exclamation' };
}
// Badge kategori (Kurang/Memadai/Baik/Istimewa) untuk sisi guru — memakai kategoriNilai_ yang sama dengan layar siswa.
function badgeKategori_(nilai) {
  const k = kategoriNilai_(nilai);
  return `<span class="badge kat-badge" style="background:${k.latar};color:${k.warna};border:1px solid ${k.warna}">${k.label.charAt(0) + k.label.slice(1).toLowerCase()}</span>`;
}
// Format nilai gaya Indonesia: maks. 2 desimal, koma sebagai pemisah (83.33 -> 83,33; 80 -> 80)
function fmtNilai_(n) { if (n === '' || n == null || isNaN(Number(n))) return '-'; return (Math.round(Number(n) * 100) / 100).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
// Excel: sel angka pada kolom bernama nilai/rata-rata/akhir/literasi/numerasi diberi format 0.00 (tampil 2 desimal)
function zNilai_(ws) { try { if (!ws || !ws['!ref'] || typeof XLSX === 'undefined') return ws; const rg = XLSX.utils.decode_range(ws['!ref']); for (let c = rg.s.c; c <= rg.e.c; c++) { const h = ws[XLSX.utils.encode_cell({ r: rg.s.r, c })]; if (!h || !/nilai|rata|akhir|literasi|numerasi/i.test(String(h.v))) continue; for (let r = rg.s.r + 1; r <= rg.e.r; r++) { const sel = ws[XLSX.utils.encode_cell({ r, c })]; if (sel && sel.t === 'n') sel.z = '0.00'; } } } catch (e) { /* abaikan */ } return ws; }
function labelKategori_(nilai) { const l = kategoriNilai_(nilai).label; return l.charAt(0) + l.slice(1).toLowerCase(); }
// v43z603: KKM nonaktif -> pesan BAWAAN tidak menyebut remedial/KKM. Pesan yang ditulis guru sendiri tidak diubah.
function pesanTanpaKkm_(teks) {
  if (!DEFAULT_PESAN_NILAI.some(d => d.pesan === teks)) return teks;
  return teks.replace('Jika nilai belum mencapai KKM, ikuti remedial dan perbaiki', 'Terus berlatih dan perbaiki')
    .replace(/bimbingan remedial/g, 'bimbingan').replace(/sesi remedial/g, 'sesi belajar').replace(/remedial/g, 'bimbingan');
}
function pesanUntukNilai_(nilai, pesanNilaiRaw) {
  // Pesan khusus nilai TKA (0,00 / 3,33 / 6,67 / ... / 100,00): diutamakan bila nilai siswa persis sama & pesannya terisi.
  const nTka = Math.round((Number(nilai) || 0) * 100) / 100;
  const khususTka = parsePesanNilai_(pesanNilaiRaw).find(r => r && r.tka != null && Math.abs(Number(r.tka) - nTka) < 0.005 && String(r.pesan || '').trim());
  if (khususTka) return String(khususTka.pesan).trim();
  const n = Math.round(Number(nilai) || 0);
  const cocok = r => n >= Number(r.min) && n <= Number(r.max);
  const buatanGuru = parsePesanNilai_(pesanNilaiRaw).find(r => cocok(r) && String(r.pesan || '').trim());
  if (buatanGuru) return String(buatanGuru.pesan).trim();
  const bawaan = DEFAULT_PESAN_NILAI.find(cocok);
  return bawaan ? bawaan.pesan : '';
}

function escapeHtml_(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function teksSoalHtml(str) { return escapeHtml_(str).replace(/\n/g, '<br>'); }

// ----------------------------------------------------------------------------
// RICH TEXT: dipakai pada kotak Pertanyaan & Opsi Jawaban di form soal supaya
// guru bisa mengatur bold/underline/warna dst (lihat UI.rtExec, UI.rtSaveSelection
// & elemen ber-class "rich-editable"). Semua HTML hasil kotak ini dibersihkan
// (sanitasi) sebelum disimpan maupun ditampilkan, hanya tag/atribut pemformatan
// teks dasar yang diizinkan — supaya aman dari HTML/skrip yang tidak diinginkan.
// ----------------------------------------------------------------------------
const RT_TAG_DIIZINKAN = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, SPAN: 1, BR: 1, DIV: 1, P: 1, FONT: 1, SUB: 1, SUP: 1, IMG: 1, UL: 1, OL: 1, LI: 1 };
const RT_STYLE_DIIZINKAN = /^(color|background-color|text-decoration|font-weight|font-style|font-family|font-size)\s*:/i;
// src gambar inline (disisipkan lewat tombol 🖼 di toolbar) boleh berupa data:
// URL (Mode Lokal) atau http(s) URL (Mode Server/Drive) -- selain itu dibuang.
const RT_IMG_SRC_AMAN = /^(https?:|data:image\/)/i;

function sanitasiHtmlKaya_(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html == null ? '' : html);
  (function bersihkan(node) {
    Array.from(node.childNodes).forEach(anak => {
      if (anak.nodeType === 1) { // element node
        // v43z511: pembungkus tampilan "sumber-soal" tidak ikut disimpan
        if (anak.tagName === 'SPAN' && anak.classList.contains('sumber-soal')) {
          bersihkan(anak);
          while (anak.firstChild) node.insertBefore(anak.firstChild, anak);
          node.removeChild(anak);
          return;
        }
        if (!RT_TAG_DIIZINKAN[anak.tagName]) {
          // tag tak dikenal (mis. <script>, <img> nyasar, dsb) -> buang tag-nya,
          // tapi pertahankan isinya (teks/anak-anaknya) supaya konten tidak hilang
          bersihkan(anak); // v43z512: isinya WAJIB dibersihkan dulu sebelum dikeluarkan dari tag
          while (anak.firstChild) node.insertBefore(anak.firstChild, anak);
          node.removeChild(anak);
          return;
        }
        Array.from(anak.attributes).forEach(attr => {
          if (attr.name === 'style') {
            const aman = attr.value.split(';').map(s => s.trim())
              .filter(s => RT_STYLE_DIIZINKAN.test(s)).join('; ');
            if (aman) anak.setAttribute('style', aman); else anak.removeAttribute('style');
          } else if (attr.name === 'color' && anak.tagName === 'FONT') {
            // biarkan atribut color pada <font> (dihasilkan execCommand foreColor di sebagian browser)
          } else if (attr.name === 'src' && anak.tagName === 'IMG') {
            // PENTING: sebelumnya atribut src ikut dibuang di baris "else" bawah ini --
            // akibatnya SEMUA <img> di teks kaya (soal/opsi) tampil kosong/hilang meski
            // gambarnya berhasil diunggah. Sekarang src dipertahankan selama URL-nya aman
            // (http/https atau data:image/...), selain itu dibuang.
            if (!RT_IMG_SRC_AMAN.test(attr.value)) anak.removeAttribute('src');
          } else {
            anak.removeAttribute(attr.name);
          }
        });
        bersihkan(anak);
      } else if (anak.nodeType !== 3) {
        node.removeChild(anak); // buang comment dsb, teks (nodeType 3) dibiarkan
      }
    });
  })(tpl.content);
  return tpl.innerHTML;
}

function isiKayaOtomatis_(str) { return /<[a-z][\s\S]*>/i.test(String(str || '')); }

// Dipakai untuk menampilkan konten yang BISA berupa teks polos lama (sebelum
// fitur format kaya ada) ATAU HTML hasil kotak rich text baru — supaya data
// lama tetap tampil benar tanpa perlu migrasi.
function kontenSoalDasar_(str) {
  const s = String(str == null ? '' : str);
  if (!s) return '';
  if (isiKayaOtomatis_(s)) return rapikanKontenKaya_(sanitasiHtmlKaya_(s));
  // teks polos: buang baris kosong di awal/akhir & ringkas >2 baris kosong beruntun
  return teksSoalHtml(s.replace(/\r\n?/g, '\n').replace(/^\s*\n+/, '').replace(/\s+$/, '').replace(/\n{3,}/g, '\n\n'));
}
// v43z508: baris sumber/rujukan ditandai supaya tampil kecil & miring. Teks soal di database tidak berubah.
function tandaiSumber_(html) {
  const bagian = String(html).split(/(<\/?(?:p|div|br|table|thead|tbody|tr|td|th|ul|ol|li|h\d|img|pre|blockquote)\b[^>]*>|\n)/i);
  const JUDUL = /^\(?\s*(?:sumber(?:\s+(?:bacaan|informasi|referensi|ilustrasi|gambar|cerita|teks|data|rujukan|foto|tabel|grafik|infografik|puisi)(?:\s+[a-z]+){0,3})?\s*:|(?:cerita |teks )?(?:dikembangkan|diadaptasi|disadur|dikutip) dari\s*:)/i;
  const RUJUKAN = /https?:\/\/|www\.|\(\s*(?:19|20)\d\d[a-z]?\s*\)|penerbit|diakses|^situs /i;
  // v43z511: "Dikutip dari ..." tanpa titik dua dikenali bila memuat alamat/tahun; kalimat perintah tidak pernah dianggap lanjutan sumber
  const DARI = /^\(?\s*(?:(?:cerita |teks )?(?:dikembangkan|diadaptasi|disadur|dikutip) dari)\b/i;
  const DOMAIN = /\b[a-z0-9-]+\.(?:com|id|org|net|edu)\b/i;
  const PERINTAH = /^\(?\s*(?:apa(?:kah)?|siapa(?:kah)?|kapan(?:kah)?|di ?mana(?:kah)?|mengapa|kenapa|bagaimana(?:kah)?|berapa(?:kah)?|manakah|berdasarkan|tentukan(?:lah)?|perhatikan(?:lah)?|cermati(?:lah)?|bacalah|pilih(?:lah)?|jelaskan|tuliskan|sebutkan|urutkan|pasangkan|jodohkan|simpulkan|lengkapi(?:lah)?|isilah|pernyataan|setelah membaca)\b/i;
  let dalamSumber = false, baruJudul = false, akhir = -1;
  const sembunyikan = j => { if (/^<br\b/i.test(bagian[j] || '')) bagian[j] = '<br class="sumber-jeda">'; };
  // v43z510: baris sumber TERAKHIR diberi jarak ke teks berikutnya; baris kosong bawaan disembunyikan (bukan dibuang) supaya jaraknya seragam
  const beriJarak = () => {
    if (akhir < 0) return;
    bagian[akhir] = bagian[akhir].replace('class="sumber-soal"', 'class="sumber-soal sumber-akhir"');
    for (let j = akhir + 1; j < bagian.length; j++) {
      if (j % 2 === 0) { if (bagian[j].replace(/<[^>]*>|&nbsp;/gi, '').trim()) break; }
      else if (/^<br/i.test(bagian[j])) bagian[j] = '<br class="sumber-jeda">';
      else if (/^<(img|table)/i.test(bagian[j])) break;
    }
    akhir = -1;
  };
  for (let i = 0; i < bagian.length; i += 2) {
    const t = bagian[i].replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').replace(/[*_]/g, '').trim();
    if (!t) continue;
    const judul = (JUDUL.test(t) && t.length <= 400) || (DARI.test(t) && t.length <= 200 && !/\?$/.test(t) && (RUJUKAN.test(t) || DOMAIN.test(t)));
    const alamat = /^\(?https?:\/\/\S+(?:\s.{0,40})?$/i.test(t);
    const lanjutan = dalamSumber && t.length <= 400 && !/\?$/.test(t) && !PERINTAH.test(t) && (RUJUKAN.test(t) || (baruJudul && t.length <= 150));
    if (judul || alamat || lanjutan) {
      bagian[i] = '<span class="sumber-soal">' + bagian[i] + '</span>';
      // v43z511: ganti baris di antara dan sesudah sumber hanya disembunyikan (tidak dibuang), supaya tidak hilang saat soal disimpan
      if (dalamSumber && akhir >= 0) for (let j = akhir + 1; j < i; j++) sembunyikan(j);
      sembunyikan(i + 1);
      akhir = i;
      dalamSumber = true; baruJudul = judul && /:\s*$/.test(t);
    } else { beriJarak(); dalamSumber = false; baruJudul = false; }
  }
  beriJarak();
  return bagian.join('');
}
function kontenSoalHtml(str) { return tandaiSumber_(kontenSoalDasar_(str)); }

// Merapikan HTML teks kaya: membuang elemen/baris kosong di awal & akhir serta meringkas
// <br> / <div> / <p> kosong beruntun. Tanpa ini, pembahasan hasil impor/tempel dari Word
// yang berekor banyak baris kosong membuat kartu detail jawaban "bisa di-scroll tapi kosong".
function rapikanKontenKaya_(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html == null ? '' : html);
  const teksKosong = t => !String(t).replace(/[\s\u00a0\u200b]/g, '');
  const kosong = n => n.nodeType === 3 ? teksKosong(n.textContent)
    : (n.nodeType === 1 && n.tagName !== 'IMG' && !n.querySelector('img') && (n.tagName === 'BR' || teksKosong(n.textContent)));
  const pangkas = node => {
    while (node.lastChild && kosong(node.lastChild)) node.removeChild(node.lastChild);
    while (node.firstChild && kosong(node.firstChild)) node.removeChild(node.firstChild);
    if (node.lastChild && node.lastChild.nodeType === 1) pangkas(node.lastChild);
  };
  pangkas(tpl.content);
  const sebelumnya = n => { let p = n.previousSibling; while (p && p.nodeType === 3 && teksKosong(p.textContent)) p = p.previousSibling; return p; };
  Array.from(tpl.content.querySelectorAll('br')).forEach(br => {
    const p1 = sebelumnya(br);
    if (p1 && p1.nodeType === 1 && p1.tagName === 'BR') {
      const p2 = sebelumnya(p1);
      if (p2 && p2.nodeType === 1 && p2.tagName === 'BR') br.remove();
    }
  });
  Array.from(tpl.content.querySelectorAll('div, p')).forEach(el => {
    const prev = el.previousElementSibling;
    if (prev && (prev.tagName === 'DIV' || prev.tagName === 'P') && kosong(el) && kosong(prev)) el.remove();
  });
  return tpl.innerHTML;
}

function richTeksKosong_(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html == null ? '' : html);
  return !tpl.content.textContent.trim();
}

function renderMatika(el) {
  if (window.renderMathInElement) {
    try {
      renderMathInElement(el, { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false });
    } catch (e) { /* abaikan error render */ }
  }
}

// v43z361/363: soal KATEGORI (satu kolom jawaban per pernyataan: Benar/Salah, Sesuai/Tidak Sesuai, Tepat/Tidak Tepat,
// Setuju/Tidak Setuju, Ya/Tidak, Fakta/Opini, Fakta/Hoaks, Pro/Kontra, Positif/Negatif, Benar/Keliru, dan pasangan apa pun
// berbentuk "X" / "Tidak X", mis. Valid/Tidak Valid, Layak/Tidak Layak).
// Kolom dibuat dari nilai UNIK kunci; bila semua pernyataan kuncinya sama, hanya 1 kolom terbentuk dan pasangannya hilang.
// Fungsi ini melengkapi kolom pasangan di BELAKANG (indeks kolom lama tidak bergeser, kunci tetap sah).
const KATA_KATEGORI_ = ['benar', 'salah', 'keliru', 'sesuai', 'tepat', 'setuju', 'ya', 'tidak', 'fakta', 'opini', 'hoaks', 'pro', 'kontra', 'positif', 'negatif',
  'fungsi', 'prima', 'linear', 'genap', 'ganjil', 'rasional', 'irasional', 'naik', 'turun', 'untung', 'rugi']; // v43z599
const KATA_KATEGORI_NEGATIF_ = ['salah', 'keliru', 'opini', 'hoaks', 'kontra', 'negatif', 'tidak', 'ganjil', 'irasional', 'turun', 'rugi'];
function lengkapiKolomKategori_(kol) {
  const a = Array.isArray(kol) ? kol.slice() : [];
  if (a.length !== 1) return a;
  const asli = String(a[0] == null ? '' : a[0]).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const n = asli.toLowerCase();
  if (!n || n.split(' ').length > 3) return a;
  const kap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const tetap = { benar: 'Salah', salah: 'Benar', keliru: 'Benar', ya: 'Tidak', tidak: 'Ya', fakta: 'Opini', opini: 'Fakta', hoaks: 'Fakta', pro: 'Kontra', kontra: 'Pro', positif: 'Negatif', negatif: 'Positif',
    fungsi: 'Bukan Fungsi', prima: 'Bukan Prima', linear: 'Bukan Linear', genap: 'Ganjil', ganjil: 'Genap', rasional: 'Irasional', irasional: 'Rasional', naik: 'Turun', turun: 'Naik', untung: 'Rugi', rugi: 'Untung' }; // v43z599
  let lain;
  if (tetap[n]) lain = tetap[n];
  else if (/^(tidak|bukan)\s+/.test(n)) lain = kap(asli.replace(/^(tidak|bukan)\s+/i, '')); // v43z598: juga "Bukan X"
  else lain = 'Tidak ' + asli;
  a.push(lain);
  return a;
}
// kata kategori di UJUNG teks opsi (setelah pemisah | -> → = : . , ;). Mengembalikan { awal, ekor } atau null.
function ekorKategori_(teks) {
  const m = String(teks || '').match(/^(.*)(?:\||->|→|=|:|\.|,|;)\s*([^|=:.,;→]+?)\s*$/);
  if (!m || !m[1].trim()) return null;
  const ekor = m[2].replace(/\s+/g, ' ').trim();
  if (!ekor || ekor.split(' ').length > 3) return null;
  return { awal: m[1].trim(), ekor };
}
// dasar "Tidak X" yang muncul di antara opsi (mis. "Valid" bila ada baris "... | Tidak Valid"), supaya baris "... | Valid" ikut dikenali
function kumpulDasarTidak_(daftarTeks) {
  const dasar = new Set();
  (daftarTeks || []).forEach(t => {
    const e = ekorKategori_(t); if (!e) return;
    const m = e.ekor.toLowerCase().match(/^(?:tidak|bukan)\s+(.+)$/); if (m) dasar.add(m[1].trim());
  });
  return dasar;
}
// Bila teks opsi berformat "pernyataan | kategori", kembalikan [pernyataan, kategori]; selain itu null.
function uraiKategori_(teks, dasarTidak) {
  const e = ekorKategori_(teks); if (!e) return null;
  const n = e.ekor.toLowerCase();
  const kata = n.split(' ');
  const dikenal = KATA_KATEGORI_.indexOf(n) !== -1
    || ((kata[0] === 'tidak' || kata[0] === 'bukan') && kata.length >= 2 && kata.length <= 3)
    || (dasarTidak && dasarTidak.has(n));
  if (!dikenal) return null;
  return [e.awal, kata.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')]; // "tidak tepat" -> "Tidak Tepat"
}
function kolomNegatif_(t) {
  const n = String(t == null ? '' : t).replace(/\s+/g, ' ').trim().toLowerCase();
  return /^(tidak|bukan)(\s|$)/.test(n) || KATA_KATEGORI_NEGATIF_.indexOf(n) !== -1;
}
window.lengkapiKolomKategori_ = lengkapiKolomKategori_;

// PRATINJAU GURU: soal menjodohkan / benar-salah / setuju-tidak setuju ditampilkan sebagai TABEL
// (pernyataan x pilihan) dengan sel jawaban yang benar DITANDAI ✔ -- supaya kunci langsung terlihat.
// Dipakai hanya oleh pratinjau (interaktif:false); layar ujian siswa tidak berubah.
function tabelKunciJodoh_(soal, kunci) {
  const kiri = (soal.opsi && soal.opsi.kiri) || [], kol = lengkapiKolomKategori_((soal.opsi && soal.opsi.kanan) || []);
  const kn = (kunci && typeof kunci === 'object' && !Array.isArray(kunci)) ? kunci : {};
  const idx = (r) => { const v = kn[r]; return (v === undefined || v === null || v === '' || isNaN(Number(v))) ? -1 : Number(v); };
  const legenda = '<div class="pj-legenda"><span class="pj-tanda">✔</span> = jawaban yang benar (kunci)</div>';
  if (kol.length > 4) { // banyak pilihan (menjodohkan biasa): tampil Pernyataan -> Pasangan benar
    return '<div class="pj-wrap"><table class="pj-tbl"><thead><tr><th>Pernyataan</th><th>Pasangan yang benar</th></tr></thead><tbody>' +
      kiri.map((t, r) => `<tr><td>${escapeHtml_(t)}</td><td>${idx(r) >= 0 && kol[idx(r)] !== undefined ? '<span class="pj-tanda">✔</span> ' + escapeHtml_(kol[idx(r)]) : '<span class="pj-belum">belum ditetapkan</span>'}</td></tr>`).join('') +
      '</tbody></table></div>' + legenda;
  }
  return '<div class="pj-wrap"><table class="pj-tbl"><thead><tr><th>Pernyataan</th>' + kol.map(k => `<th class="pj-kol">${escapeHtml_(k)}</th>`).join('') + '</tr></thead><tbody>' +
    kiri.map((t, r) => `<tr><td>${escapeHtml_(t)}</td>` + kol.map((k, c) => idx(r) === c
      ? '<td class="pj-kol pj-benar"><span class="pj-tanda">✔</span></td>'
      : '<td class="pj-kol"><span class="pj-kosong"></span></td>').join('') + '</tr>').join('') +
    '</tbody></table></div>' + legenda;
}

// Membangun HTML 1 soal (pertanyaan + gambar + opsi/kotak jawaban sesuai
// tipe). Dipakai OLEH DUA TEMPAT: ExamEngine.renderSoal (layar ujian siswa
// sungguhan, interaktif = true) dan Pratinjau Soal di Portal Guru (Guru.
// pratinjauSatuSoal/pratinjauKategoriSoal, interaktif = false). Sengaja 1
// fungsi yang sama supaya pratinjau di Portal Guru dijamin SAMA PERSIS
// dengan yang dilihat siswa -- tidak ada kode render terpisah yang bisa
// menyimpang seiring waktu. opts.jawaban dipakai untuk menandai opsi yang
// sudah dipilih (kosong/diabaikan saat pratinjau, karena pratinjau tidak
// mewakili jawaban siswa mana pun).
// v43z506: pisahkan kalimat pengantar stimulus di AWAL teks soal (mis. "Cermati stimulus berikut ...!",
// "Perhatikan gambar/wacana ...", "Bacalah ...") supaya bisa ditampilkan di atas gambar. Teks soal tidak diubah di database.
function soalBergambar_(pertanyaan, tagImg) { // v43z507: pengantar -> gambar -> teks, dalam satu kotak (PDF/Word tetap membaca satu blok)
  const a = tagImg && !/\[\[PISAH\]\]|---/.test(String(pertanyaan || '')) ? pisahPengantar_(pertanyaan) : null;
  if (!a || !a.pengantar) return { teks: kontenSoalHtml(pertanyaan), luar: tagImg || '' };
  return { teks: kontenSoalHtml(a.pengantar) + '<p>' + tagImg + '</p>' + (a.sisa ? kontenSoalHtml(a.sisa) : ''), luar: '' };
}
function pisahPengantar_(raw) {
  const asli = String(raw || ''), tidak = { pengantar: '', sisa: asli };
  const polos = (h) => h.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
  const RE = /^(?:untuk (?:menjawab )?(?:soal|pertanyaan)[^,.!?]{0,60},\s*)?(?:cermati|perhatikan|baca|simak|amati|lihat|pelajari|telaah|teliti)(?:lah)?(?![a-z])/i;
  const cocok = (t) => t.length <= 220 && RE.test(t) && !/\?/.test(t) && !(/pernyataan/i.test(t) && !/gambar|stimulus/i.test(t));
  // blok pertama: paragraf HTML, atau baris pertama teks biasa (paragraf kosong di awal dilewati)
  const m = /^((?:\s|<br\s*\/?>|<(p|div)\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/\2>)*)(?:(<(p|div)\b[^>]*>)([\s\S]*?)(<\/\4>)|([\s\S]*?)(?=<br\s*\/?>|\n|<(?:p|div|table|ul|ol|img)\b|$))/i.exec(asli);
  if (!m) return tidak;
  const buka = m[3] || '', tutup = m[6] || '', isi = buka ? m[5] : (m[7] || ''), ekor = asli.slice(m[0].length);
  if (/<(img|table|div|p)\b/i.test(isi)) return tidak;
  const baris = isi.split(/<br\s*\/?>/i)[0];
  if (cocok(polos(baris)) && baris.length < isi.length) return { pengantar: buka + baris + tutup, sisa: buka + isi.slice(baris.length).replace(/^<br\s*\/?>/i, '') + tutup + ekor };
  // pengantar + pertanyaan dalam satu paragraf: ambil kalimat pertama saja (bila tag di dalamnya utuh)
  const k = /^(?:<[^>]*>|[^<])*?[!.:](?=(?:<\/[^>]*>)*(?:\s|&nbsp;|$))/.exec(isi);
  if (k && k[0].length < isi.length) {
    const depan = k[0] + (/^(?:<\/[^>]*>)*/.exec(isi.slice(k[0].length))[0]), belakang = isi.slice(depan.length);
    const utuh = (h) => (h.match(/<(?!br|\/)[a-z][^>]*>/gi) || []).length === (h.match(/<\/[a-z]+>/gi) || []).length;
    if (cocok(polos(depan)) && utuh(depan) && polos(belakang)) return { pengantar: buka + depan + tutup, sisa: buka + belakang.replace(/^(?:\s|&nbsp;)+/, '') + tutup + ekor };
  }
  if (cocok(polos(isi))) return { pengantar: buka + isi + tutup, sisa: ekor.replace(/^(?:\s|<br\s*\/?>)+/i, '') };
  return tidak;
}

function renderKontenSoal(soal, opts) {
  opts = opts || {};
  if (opts.anbk && window.Anbk) return Anbk.renderSoal(soal, opts);
  const interaktif = opts.interaktif !== false;
  const jawaban = opts.jawaban || {};
  const tandaiKunci = Array.isArray(opts.tandaiKunci) ? opts.tandaiKunci : [];
  const tagKunci = (i) => tandaiKunci.includes(i) ? '<span class="opsi-kunci-tag">✔ Kunci</span>' : '';
  let html = '';
  if (opts.nomor && opts.total) html += `<div class="no">Soal ${opts.nomor} dari ${opts.total}</div>`;
  // opts.pecah (hanya layar ujian siswa): bagian soal (teks + gambar) dibungkus .soal-kiri dan pilihan jawaban
  // .soal-kanan, supaya pada layar lebar bisa tampil dua kolom -- soal di kiri, jawaban selalu terlihat di kanan.
  if (opts.pecah) html += '<div class="soal-kiri">';
  const awal = soal.gambar ? pisahPengantar_(soal.pertanyaan) : { pengantar: '', sisa: soal.pertanyaan }; // v43z506
  if (awal.pengantar) html += `<div class="pertanyaan">${kontenSoalHtml(awal.pengantar)}</div>` + tagGambarAman_(soal.gambar, 'gambar-soal', 'Gambar soal');
  if (awal.sisa) html += `<div class="pertanyaan">${kontenSoalHtml(awal.sisa)}</div>`;
  if (soal.gambar && !awal.pengantar) html += tagGambarAman_(soal.gambar, 'gambar-soal', 'Gambar soal');
  if (opts.pecah) html += '</div><div class="soal-kanan">';

  // Setiap item opsi bisa berupa string polos (data lama) atau objek
  // { teks, gambar } (format baru yang mendukung teks berformat & gambar opsi).
  const opsiObj = (o) => (o && typeof o === 'object') ? o : { teks: o || '', gambar: '' };

  if (soal.tipe === 'pilihan_ganda' || soal.tipe === 'benar_salah') {
    html += '<div class="opsi-list">' + (soal.opsi || []).map((o, i) => {
      const item = opsiObj(o);
      const selected = jawaban[soal.id] === i;
      const onclick = interaktif ? ` onclick="ExamEngine.pilihJawabanTunggal('${soal.id}', ${i})"` : '';
      return `<label class="opsi-item ${selected ? 'selected' : ''}${interaktif ? '' : ' opsi-readonly'}${tandaiKunci.includes(i) ? ' opsi-kunci' : ''}"${onclick}>
        <span class="opsi-huruf">${String.fromCharCode(65 + i)}</span>
        <span class="opsi-konten">${kontenSoalHtml(item.teks)}${item.gambar ? tagGambarAman_(item.gambar, 'opsi-gambar-tampil', 'Gambar opsi') : ''}</span>${tagKunci(i)}
      </label>`;
    }).join('') + '</div>';
  } else if (soal.tipe === 'checkbox') {
    const dipilih = jawaban[soal.id] || [];
    html += '<div class="opsi-list">' + (soal.opsi || []).map((o, i) => {
      const item = opsiObj(o);
      const selected = dipilih.includes(i);
      const onclick = interaktif ? ` onclick="ExamEngine.toggleJawabanGanda('${soal.id}', ${i})"` : '';
      return `<label class="opsi-item ${selected ? 'selected' : ''}${interaktif ? '' : ' opsi-readonly'}${tandaiKunci.includes(i) ? ' opsi-kunci' : ''}"${onclick}>
        <span class="opsi-huruf">${selected ? '&#10003;' : String.fromCharCode(65 + i)}</span>
        <span class="opsi-konten">${kontenSoalHtml(item.teks)}${item.gambar ? tagGambarAman_(item.gambar, 'opsi-gambar-tampil', 'Gambar opsi') : ''}</span>${tagKunci(i)}
      </label>`;
    }).join('') + '</div>';
  } else if (soal.tipe === 'menjodohkan') {
    const jwb = jawaban[soal.id] || {};
    if (!interaktif && opts.kunciJodoh !== undefined) html += tabelKunciJodoh_(soal, opts.kunciJodoh);
    else html += (soal.opsi.kiri || []).map((teksKiri, i) => `
      <div class="match-row">
        <div class="kiri">${escapeHtml_(teksKiri)}</div>
        <select ${interaktif ? `onchange="ExamEngine.pilihJodoh('${soal.id}', ${i}, this.value)"` : 'disabled'}>
          <option value="">— pilih pasangan —</option>
          ${lengkapiKolomKategori_(soal.opsi.kanan || []).map((teksKanan, j) => `<option value="${j}" ${String(jwb[i]) === String(j) ? 'selected' : ''}>${escapeHtml_(teksKanan)}</option>`).join('')}
        </select>
      </div>`).join('');
  } else { // uraian
    const isi = jawaban[soal.id] || '';
    html += `<textarea rows="8" placeholder="Tulis jawaban Anda di sini..." ${interaktif ? `oninput="ExamEngine.isiJawabanUraian('${soal.id}', this.value)"` : 'readonly'}>${escapeHtml_(isi)}</textarea>`;
  }
  if (opts.pecah) html += '</div>';
  return html;
}

// Jika CONFIG.API_URL diisi -> kirim ke backend Google Apps Script (POST,
// Content-Type text/plain agar tidak memicu CORS preflight yang tidak
// didukung baik oleh Apps Script Web App). Jika tidak -> pakai LocalBackend
// (localStorage) sehingga aplikasi tetap berfungsi penuh tanpa setup apa pun.
//
// Otomatis mencoba ulang (retry) beberapa kali dengan jeda kalau terjadi
// kegagalan JARINGAN (bukan kegagalan logika seperti password salah) —
// berguna saat banyak siswa online bersamaan dan sesekali ada koneksi yang
// lambat/putus sesaat. Backend sendiri (lihat Code.gs) sudah dirancang
// supaya operasi paling sering (autosave dsb.) TIDAK memerlukan retry ini
// dalam kondisi normal karena tidak lagi berebut kunci server.
const MAKS_PERCOBAAN_API = 3;
// ---- inti Portal Siswa (salinan dari Code.gs agar Mode Lokal sama persis) ----
// ----------------------------------------------------------------------------
// PORTAL SISWA — riwayat simulasi + leaderboard (dipakai Dashboard, Simulasi Selesai, Grafik
// Perkembangan, Riwayat, Leaderboard di Portal Siswa).
// Kirim siswaId. Hasil: { riwayat:[...sesi milik siswa...], lb:{ tes, kelas, data } }.
// * riwayat : semua sesi SELESAI/DIBLOKIR milik siswa + rata-rata kelas untuk ujian itu (rataKelas).
// * lb      : Leaderboard TOP 10 + peringkat siswa itu sendiri (nilai siswa lain TIDAK dikirim
//             selain top 10), per "Tes 1/2/..." dan "Rata-rata Seluruh Tes", untuk "kelas" & "semua".
// Aturan pengelompokan tes sama dengan menu Leaderboard guru (judul memuat Literasi/Numerasi).
// Nilai dipakai = nilai TERTINGGI bila satu ujian dikerjakan beberapa kali; siswa diblokir tak ikut.
// ----------------------------------------------------------------------------
function ptNorm_(t) { return String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' '); }
function ptJenisTeks_(txt) {
  var t = ptNorm_(txt), a = t.indexOf('literasi'), b = t.indexOf('numerasi');
  if (a < 0 && b < 0) return '';
  if (a >= 0 && b >= 0) return a < b ? 'literasi' : 'numerasi';
  return a >= 0 ? 'literasi' : 'numerasi';
}
function ptJenisUjian_(u) { return ptJenisTeks_(u.judul) || ptJenisTeks_(u.kategori); }
// Label tes otomatis (sama dengan labelTesOto di leaderboard.js guru). Judul "Literasi + Sulingjar (1)" dan
// "Numerasi + Survei Karakter (1)" harus jatuh ke kelompok yang SAMA: kata Literasi/Numerasi dan penanda survei
// (+ Sulingjar / + Survei Karakter / + Survei) dibuang; sisa yang hanya berupa nomor "(1)" diberi nama "Rerata Litnum 1".
function ptLabelTes_(judul) {
  var t = String(judul || '').replace(/literasi|numerasi/gi, ' ');
  t = t.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^[\s\-–—:|\/,_.]+|[\s\-–—:|\/,_.]+$/g, '').trim();
  t = t.replace(/[+&]?\s*\b(survei\s+karakter|survei|sulingjar)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^[\s+&\-–—:|\/,_.]+|[\s+&\-–—:|\/,_.]+$/g, '').trim();
  var m = t.match(/^\(?\s*(\d+)\s*\)?$/);
  if (m) return 'Rerata Litnum ' + m[1];
  return t || 'Tes';
}
function ptUrutTes_(list) {
  var semuaAngka = list.every(function (t) { return /\d/.test(t.label); });
  var angka = function (t) { var m = String(t.label).match(/\d+/); return m ? parseFloat(m[0]) : 0; };
  list.sort(function (a, b) {
    if (semuaAngka) return (angka(a) - angka(b)) || String(a.label).localeCompare(String(b.label));
    return (a.waktu - b.waktu) || String(a.label).localeCompare(String(b.label));
  });
  return list;
}
function ptRata_(arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : null; }
function ptR2_(n) { return Math.round(Number(n) * 100) / 100; }

// sesiFinal: sesi selesai (bukan diblokir) bernilai angka; hasil: { tes:[{key,label}], data:{scope:{mode:{total,saya,top}}} }
function ptHitungLeaderboard_(sesiFinal, ujianMap, siswaMap, sayaId) {
  var terbaik = {}; // siswaId|ujianId -> nilai tertinggi
  sesiFinal.forEach(function (s) {
    var k = s.siswa_id + '|' + s.ujian_id, n = Number(s.nilai);
    if (terbaik[k] === undefined || n > terbaik[k]) terbaik[k] = n;
  });
  var tesPeta = {}, skor = {}; // skor[siswaId][tesKey] = {literasi, numerasi}
  Object.keys(terbaik).forEach(function (k) {
    var p = k.split('|'), u = ujianMap[p[1]]; if (!u) return;
    var jenis = ptJenisUjian_(u); if (!jenis) return;
    var label = ptLabelTes_(u.judul), key = 'a:' + ptNorm_(label);
    var waktu = Date.parse(u.mulai) || 0;
    if (!tesPeta[key]) tesPeta[key] = { key: key, label: label, waktu: waktu };
    else if (waktu && (!tesPeta[key].waktu || waktu < tesPeta[key].waktu)) tesPeta[key].waktu = waktu;
    var sw = skor[p[0]] = skor[p[0]] || {}, slot = sw[key] = sw[key] || {};
    if (slot[jenis] === undefined || terbaik[k] > slot[jenis]) slot[jenis] = terbaik[k];
  });
  var tesList = ptUrutTes_(Object.keys(tesPeta).map(function (k) { return tesPeta[k]; }));
  var saya = siswaMap[sayaId] || {};
  var kelasSaya = ptNorm_(saya.kelas);
  var hasil = { tes: tesList.map(function (t) { return { key: t.key, label: t.label }; }), kelas: saya.kelas || '', data: {} };
  var mode = ['semua'].concat(tesList.map(function (t) { return t.key; }));

  var barisUntuk = function (m) {
    var rows = [];
    Object.keys(skor).forEach(function (sid) {
      var info = siswaMap[sid]; if (!info) return;
      var lit = null, num = null;
      if (m === 'semua') {
        var L = [], N = [];
        tesList.forEach(function (t) { var x = skor[sid][t.key]; if (!x) return; if (x.literasi !== undefined) L.push(x.literasi); if (x.numerasi !== undefined) N.push(x.numerasi); });
        lit = ptRata_(L); num = ptRata_(N);
      } else {
        var x = skor[sid][m] || {};
        lit = x.literasi !== undefined ? x.literasi : null; num = x.numerasi !== undefined ? x.numerasi : null;
      }
      if (lit === null && num === null) return;
      var ada = []; if (lit !== null) ada.push(lit); if (num !== null) ada.push(num);
      rows.push({ id: sid, nama: info.nama || '-', kelas: info.kelas || '-', lit: lit, num: num, akhir: ptRata_(ada), lengkap: lit !== null && num !== null });
    });
    rows.sort(function (a, b) {
      return (Number(b.lengkap) - Number(a.lengkap)) || (ptR2_(b.akhir) - ptR2_(a.akhir)) || String(a.nama).localeCompare(String(b.nama));
    });
    var prev = null;
    rows.forEach(function (r, i) { r.rank = (prev && prev.lengkap === r.lengkap && ptR2_(prev.akhir) === ptR2_(r.akhir)) ? prev.rank : i + 1; prev = r; });
    return rows;
  };
  var ringkas = function (r) { return { rank: r.rank, nama: r.nama, kelas: r.kelas, lit: r.lit === null ? null : ptR2_(r.lit), num: r.num === null ? null : ptR2_(r.num), akhir: ptR2_(r.akhir), lengkap: r.lengkap, saya: String(r.id) === String(sayaId), _id: r.id }; };
  ['kelas', 'semua'].forEach(function (scope) {
    hasil.data[scope] = {};
    mode.forEach(function (m) {
      var rows = barisUntuk(m);
      if (scope === 'kelas') rows = rows.filter(function (r) { return ptNorm_(r.kelas) === kelasSaya; }).map(function (r) { return r; });
      if (scope === 'kelas') { // peringkat ulang di dalam kelas
        var prev = null; rows.forEach(function (r, i) { r.rank = (prev && prev.lengkap === r.lengkap && ptR2_(prev.akhir) === ptR2_(r.akhir)) ? prev.rank : i + 1; prev = r; });
      }
      var me = rows.filter(function (r) { return String(r.id) === String(sayaId); })[0];
      hasil.data[scope][m] = { total: rows.length, saya: me ? ringkas(me) : null, top: rows.slice(0, 10).map(ringkas) };
    });
  });
  return hasil;
}

// v43z217: baris peringkat diberi kunci 'fk' (= id siswa) agar foto/karakternya bisa dimuat belakangan lewat aksi
// getFotoLeaderboard (foto TIDAK ikut dikirim bersama data peringkat, jadi portal tetap ringan). _id sementara dibuang.
function ptTambahFotoLb_(lb, siswaMap) {
  Object.keys(lb.data || {}).forEach(function (sc) {
    Object.keys(lb.data[sc]).forEach(function (m) {
      var blok = lb.data[sc][m];
      [blok.saya].concat(blok.top || []).forEach(function (r) {
        if (!r) return;
        if (r._id !== undefined && r._id !== null) r.fk = String(r._id);
        delete r._id;
      });
    });
  });
  return lb;
}

// Susun riwayat milik siswa + rata-rata kelas per ujian. `sesiSemua` = semua sesi (sudah digabung dg cache).
function ptSusunRiwayat_(sesiSemua, ujianMap, siswaMap, sayaId) {
  var saya = siswaMap[sayaId] || {}, kelasSaya = ptNorm_(saya.kelas);
  var terbaik = {}; // ujianId -> { siswaId -> nilai tertinggi } untuk teman sekelas
  sesiSemua.forEach(function (s) {
    if (s.status !== 'selesai' || s.nilai === '' || s.nilai === null || s.nilai === undefined || isNaN(Number(s.nilai))) return;
    var si = siswaMap[s.siswa_id]; if (!si || ptNorm_(si.kelas) !== kelasSaya) return;
    var m = terbaik[s.ujian_id] = terbaik[s.ujian_id] || {}, n = Number(s.nilai);
    if (m[s.siswa_id] === undefined || n > m[s.siswa_id]) m[s.siswa_id] = n;
  });
  var rataKelas = function (uid) {
    var m = terbaik[uid]; if (!m) return null;
    var arr = Object.keys(m).map(function (k) { return m[k]; });
    return arr.length ? ptR2_(ptRata_(arr)) : null;
  };
  var out = [];
  sesiSemua.forEach(function (s) {
    if (String(s.siswa_id) !== String(sayaId) || s.status === 'berlangsung') return;
    var u = ujianMap[s.ujian_id]; if (!u) return;
    var nl = (s.nilai === '' || s.nilai === null || s.nilai === undefined || isNaN(Number(s.nilai))) ? null : Number(s.nilai);
    out.push({
      id: s.id, u: u.id, judul: u.judul, kategori: u.kategori || '', mulai: s.mulai, selesai: s.selesai, status: s.status,
      nilai: nl, ...(String(u.kkm_aktif)==='false'?{lulus:'',kkm:0,kkmMati:true}:{lulus:s.lulus,kkm:Number(u.nilai_lulus)||0}), pelanggaran: Number(s.pelanggaran) || 0,
      detail: String(u.tampil_detail).toLowerCase() !== 'false', rataKelas: rataKelas(u.id), waktuUjian: u.mulai || ''
    });
  });
  out.sort(function (a, b) { return (Date.parse(b.selesai) || 0) - (Date.parse(a.selesai) || 0); });
  return out;
}


// Server mewajibkan token pada aksi guru (lihat Code.gs "OTORISASI GURU"). Token dikirim otomatis oleh api().
function sesiGuruBerakhir_(hasil) {
  if (!hasil || hasil.authExpired !== true || sesiGuruBerakhir_.sudah) return;
  sesiGuruBerakhir_.sudah = true;
  try { toast((state && state.user && state.user.role === 'siswa') ? 'Sesi Anda berakhir. Silakan login ulang.' : 'Sesi guru berakhir. Silakan login ulang.', 'error'); } catch (e) { /* abaikan */ }
  setTimeout(() => { try { sessionStorage.removeItem('cbt_user'); } catch (e) { /* abaikan */ } location.reload(); }, 1500);
}

// v43z203: setiap jawaban server diperiksa oleh modul pemeliharaan.js (pop up "Layanan Dinonaktifkan Sementara" untuk siswa).
function pengaitPemeliharaan_(action, hasil) {
  try { if (hasil && window.Pemeliharaan) window.Pemeliharaan.dariRespons(action, hasil); } catch (e) { /* abaikan */ }
  return hasil;
}

// v43z597 — Bank Soal disimpan sementara di perangkat guru (5 menit) agar tidak diunduh ulang setiap kali tab dibuka.
// Aksi apa pun selain baca (simpan, hapus, impor, login, keluar, dll.) membuang simpanan; tombol Segarkan selalu mengambil dari server.
const BANK_SOAL_SIMPAN_MS = 300000;
let bankSoalSimpan_ = null, bankSoalUrutan_ = 0;
function lupakanBankSoal_(action) {
  if (/^(get|cek|ping|ambil|unduh)/.test(action)) return;
  bankSoalSimpan_ = null; bankSoalUrutan_++;
}
async function ambilBankSoal_(paksa) {
  const kunci = String(state.user.id) + '|' + String(state.user.tokenGuru || '');
  const s = bankSoalSimpan_;
  if (!paksa && s && s.kunci === kunci && Date.now() - s.t < BANK_SOAL_SIMPAN_MS) return { ok: true, data: JSON.parse(s.teks) };
  const urutan = bankSoalUrutan_;
  const res = await api('getBankSoal', { guruId: state.user.id });
  // ada perubahan selagi mengunduh -> jangan disimpan
  if (res && res.ok && Array.isArray(res.data) && urutan === bankSoalUrutan_ && modeServerAktif()) bankSoalSimpan_ = { kunci, t: Date.now(), teks: JSON.stringify(res.data) };
  return res;
}

async function api(action, payload) {
  if (typeof lupakanBankSoal_ === 'function') lupakanBankSoal_(action);
  const body = Object.assign({ action }, payload || {});
  const senyap = body._senyap === true || (state && state._pollAktif === true && /^get/.test(action)); delete body._senyap;
  const keepalive = body._keepalive === true; delete body._keepalive;   // v43z445: permintaan yang harus selesai walau halaman ditutup / HP dikunci (batas 64 KB dari peramban) // penarikan otomatis (termasuk polling 8 dtk, v43z310): tanpa garis loading, penanda tidak dikirim ke server
  // MODE LATIHAN (v43z150): permintaan milik latihan (ujianId 'LAT:...' / sesiId 'LAT_...') dikerjakan di perangkat, tidak dikirim ke server.
  // Ping tetap dikirim (tanpa ujianId) supaya kunci perangkat/blokir akun tetap berjalan seperti biasa.
  if (action === 'ping' && String(body.ujianId || '').indexOf('LAT:') === 0) body.ujianId = '';
  else if (LocalBackend.latihanCocok(action, body)) return LocalBackend.latihanRoute(action, body);
  try { if (!body.tokenGuru && state && state.user && state.user.role === 'guru' && state.user.tokenGuru) body.tokenGuru = state.user.tokenGuru; } catch (e) { /* abaikan */ }
  try { if (!body.tokenSiswa && state && state.user && state.user.role === 'siswa' && state.user.tokenSiswa) body.tokenSiswa = state.user.tokenSiswa; } catch (e) { /* abaikan */ }
  if (!senyap) mulaiLoading();
  try {
    if (!modeServerAktif()) {
      try {
        return pengaitPemeliharaan_(action, await LocalBackend.route(action, body));
      } catch (err) {
        console.error(err);
        return { ok: false, error: 'Kesalahan lokal: ' + (err && err.message ? err.message : String(err)) };
      }
    }
    // v43z462: batas waktu per percobaan untuk aksi BACA/cek (aman diulang). Tanpa ini, server yang macet membuat layar menggantung puluhan detik
    // ("Memeriksa Token... berjalan 64 dtk"). Aksi tulis tidak diberi batas waktu (menghindari tersimpan ganda). Ulangan diberi jeda acak
    // supaya ratusan siswa yang gagal bersamaan tidak menyerbu server di detik yang sama.
    const aksiBaca = /^(get|cek|ping|login|ambil)/.test(action);
    const batasMs = (action === 'login' || action === 'cekToken') ? 20000 : (aksiBaca ? 35000 : (/^(simpanJawaban|simpanDrafSurvei)$/.test(action) ? 25000 : 0));   // v43z630: simpan otomatis yang macet dihentikan lalu dicoba lagi
    const maksCoba = aksiBaca ? 4 : MAKS_PERCOBAAN_API;
    let errTerakhir = null;
    for (let percobaan = 1; percobaan <= maksCoba; percobaan++) {
      let pewaktu = null;
      try {
        const badanKirim = JSON.stringify(body);
        const ac = (batasMs && typeof AbortController !== 'undefined') ? new AbortController() : null;
        if (ac) pewaktu = setTimeout(() => { try { ac.abort(); } catch (e) { /* abaikan */ } }, batasMs);
        const res = await fetch(efektifApiUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: badanKirim,
          keepalive: keepalive && badanKirim.length < 60000,
          signal: ac ? ac.signal : undefined
        });
        const hasilJson = await res.json();
        if (pewaktu) clearTimeout(pewaktu);
        sesiGuruBerakhir_(hasilJson);
        return pengaitPemeliharaan_(action, hasilJson);
      } catch (err) {
        if (pewaktu) clearTimeout(pewaktu);
        errTerakhir = (err && err.name === 'AbortError') ? new Error('server terlalu lama menjawab') : err;
        if (percobaan < maksCoba) {
          await new Promise(r => setTimeout(r, 600 * percobaan + Math.floor(Math.random() * 900)));
        }
      }
    }
    if (/failed to fetch|load failed|networkerror/i.test(String(errTerakhir && errTerakhir.message))) errTerakhir = new Error('koneksi terputus atau server sedang sibuk. Coba lagi beberapa saat');
    toast('Gagal terhubung ke server: ' + errTerakhir.message, 'error');
    return { ok: false, error: String(errTerakhir) };
  } finally {
    if (typeof lupakanBankSoal_ === 'function') lupakanBankSoal_(action);
    if (!senyap) selesaiLoading();
  }
}

// ============================================================================
// LOCAL BACKEND — implementasi API yang sama persis kontraknya dengan Code.gs,
// tapi menyimpan semua data di localStorage browser ini. Dipakai otomatis
// kapan pun CONFIG.API_URL kosong, supaya aplikasi "siap pakai" tanpa
// perlu deploy Google Apps Script terlebih dahulu.
// ============================================================================
// Alasan bawaan blokir massal (harus sama dengan ALASAN_TIDAK_IKUT di Code.gs); guru boleh menggantinya saat memblokir.
const ALASAN_TIDAK_IKUT = 'Belum pernah mengikuti ujian';
function pesanGagalMassal_(error) {
  return /Aksi tidak dikenal/i.test(String(error)) ? 'Server belum diperbarui. Deploy ulang fungsi cbt-api dulu.' : 'Gagal: ' + error;
}

const LocalBackend = (function () {
  const DB_KEY = 'cbt_local_db_v1';
  let db = null;

  function defaultTemaLocal() {
    return { primary: '#e58a72', secondary: '#6f9f94', accent: '#e9b44c', bg: '#faf6f1', text: '#2d2a26' };
  }

  function muat() {
    if (db) return db;
    let raw = null;
    try { raw = localStorage.getItem(DB_KEY); } catch (e) {}
    try { db = raw ? JSON.parse(raw) : null; } catch (e) { db = null; }
    if (!db || typeof db !== 'object') db = {};
    db.guru = db.guru || [];
    db.siswa = db.siswa || [];
    db.bankSoal = db.bankSoal || [];
    db.ujian = db.ujian || [];
    db.sesi = db.sesi || [];
    db.log = db.log || [];
    db.buktiOrek = db.buktiOrek || [];
    db.survei = db.survei || [];
    db.paketSurvei = db.paketSurvei || [];
    db.riwayatLatihan = db.riwayatLatihan || [];
    db.config = db.config || {};
    if (db.guru.length === 0) {
      db.guru.push({ id: 'G001', username: 'admin', password: 'admin123', nama: 'Administrator', tema_json: JSON.stringify(defaultTemaLocal()) });
    }
    return db;
  }

  // PERFORMA (Mode Lokal): JSON.stringify seluruh database (bisa berisi banyak gambar)
  // lalu menulisnya ke localStorage di SETIAP aksi -- termasuk tiap jawaban & ping --
  // membuat aplikasi tersendat. Sekarang penulisan digabung (maks. 1x per 400 ms) dan
  // dipaksa tuntas saat halaman ditutup/disembunyikan, jadi data tetap aman.
  let _simpanTimer = null;
  function tulisSekarang() {
    clearTimeout(_simpanTimer); _simpanTimer = null;
    if (!db) return true;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      toast('Penyimpanan lokal penuh/gagal — coba hapus gambar soal berukuran besar, atau gunakan mode Server.', 'error');
      return false;
    }
  }
  function simpan() {
    if (_simpanTimer === null) _simpanTimer = setTimeout(tulisSekarang, 400);
    return true;
  }
  window.addEventListener('pagehide', () => { if (_simpanTimer !== null) tulisSekarang(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && _simpanTimer !== null) tulisSekarang(); });

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function genId(prefix) { return prefix + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5); }
  function cariIdx(list, id) { return list.findIndex(x => String(x.id) === String(id)); }

  function shuffleSeeded(arr, seedStr) {
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    const a = arr.slice();
    function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (let j = a.length - 1; j > 0; j--) {
      const k = Math.floor(rand() * (j + 1));
      const tmp = a[j]; a[j] = a[k]; a[k] = tmp;
    }
    return a;
  }

  // Membandingkan pilihan siswa dengan kunci pada soal menjodohkan / kategori
  // (Benar-Salah per pernyataan). Dibandingkan lewat TEKS sisi kanan (bukan hanya
  // nomor indeks) karena sisi kanan boleh memuat teks yang sama lebih dari sekali
  // (mis. \"Benar\", \"Salah\", \"Benar\", \"Salah\" dari hasil impor) -- sebelumnya
  // jawaban \"Benar\" yang tepat bisa dianggap salah karena nomor indeksnya berbeda.
  function samaPilihanJodoh_(soal, jawab, kunciVal) {
    if (jawab === undefined || jawab === null || jawab === '') return false;
    if (kunciVal === undefined || kunciVal === null || kunciVal === '') return false;
    if (String(jawab) === String(kunciVal)) return true;
    let kanan = [];
    try { const o = JSON.parse(soal.opsi_json || '{}'); kanan = Array.isArray(o.kanan) ? o.kanan : []; } catch (e) { kanan = []; }
    const norm = (v) => String(v == null ? '' : v).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const a = kanan[Number(jawab)], b = kanan[Number(kunciVal)];
    if (a === undefined || b === undefined) return false;
    return norm(a) !== '' && norm(a) === norm(b);
  }

  // `idxOrder` (opsional): peta posisi-tampil -> indeks-opsi-asli, KHUSUS untuk
  // soal yang opsinya diacak per siswa (lihat opsiAcakMap di action 'mulaiUjian').
  // PENTING: siswa memilih & menjawab berdasarkan POSISI YANG TAMPIL di layarnya
  // (yang sudah diacak), sedangkan `kunci` di bawah selalu memakai INDEKS OPSI
  // ASLI (urutan sebelum diacak, sesuai saat guru membuat soal). Tanpa
  // menerjemahkan lewat idxOrder di sini, soal dengan opsi teracak akan
  // dianggap salah setiap kali posisi jawaban yang benar bergeser dari indeks
  // aslinya -- walau kunci jawaban yang diisi guru sudah 100% benar. Ini
  // sebelumnya adalah BUG: skorSoal() membandingkan posisi-tampil langsung ke
  // kunci tanpa penerjemahan ini.
  function skorSoal(soal, jwb, idxOrder) {
    const bobot = Number(soal.bobot) || 0;
    if (jwb === undefined || jwb === null || jwb === '') return 0;
    let kunci;
    kunci = parseKunciJson_(soal.kunci_json);
    if (kunci === null) return 0;
    const keIndeksAsli = (posisiTampil) => {
      const p = Number(posisiTampil);
      return (Array.isArray(idxOrder) && idxOrder[p] !== undefined) ? Number(idxOrder[p]) : p;
    };
    switch (soal.tipe) {
      case 'pilihan_ganda':
      case 'benar_salah':
        return keIndeksAsli(jwb) === Number(kunci) ? bobot : 0;
      case 'checkbox': {
        // DIKOTOMIS / ALL-OR-NOTHING (PGK MCMA TKA): benar penuh HANYA bila himpunan
        // pilihan siswa SAMA PERSIS dengan kunci (tidak kurang, tidak lebih). Selain itu 0.
        const benar = Array.isArray(kunci) ? Array.from(new Set(kunci.map(Number))) : [];
        if (benar.length === 0) return 0;
        const pilihan = Array.isArray(jwb) ? Array.from(new Set(jwb.map(p => keIndeksAsli(p)))) : [];
        const persis = pilihan.length === benar.length && benar.every(b => pilihan.indexOf(b) !== -1);
        return persis ? bobot : 0;
      }
      case 'menjodohkan': {
        // DIKOTOMIS / ALL-OR-NOTHING (PGK Kategori TKA: Benar/Salah, Sesuai/Tidak Sesuai,
        // Tepat/Tidak Tepat per pernyataan): benar penuh HANYA bila SEMUA pernyataan
        // sesuai kunci. Satu saja keliru/kosong -> 0.
        const kunciKeys = Object.keys(kunci);
        if (kunciKeys.length === 0 || !jwb || typeof jwb !== 'object') return 0;
        const semuaCocok = kunciKeys.every(k => samaPilihanJodoh_(soal, jwb[k], kunci[k]));
        return semuaCocok ? bobot : 0;
      }
      case 'uraian': {
        const kataKunci = (kunci.kataKunci || []).map(k => String(k).toLowerCase().trim()).filter(Boolean);
        if (kataKunci.length === 0) return 0;
        const teks = String(jwb).toLowerCase();
        const ditemukan = kataKunci.filter(k => teks.indexOf(k) !== -1).length;
        return Math.round((ditemukan / kataKunci.length) * bobot * 100) / 100;
      }
      default: return 0;
    }
  }

  // Bagian PERHITUNGAN MURNI (tanpa efek samping) dipisah dari
  // hitungDanSelesaikanSesi supaya bisa dipakai ULANG oleh action
  // 'hitungUlangNilaiUjian' (Guru.hitungUlangNilai) untuk menghitung ulang
  // nilai sesi yang SUDAH SELESAI -- tanpa ikut mengubah status/tanggal
  // selesai/jawaban tersimpan, hanya nilai & status lulusnya saja.
  function hitungNilaiDariJawaban_(D, sesi, jawaban) {
    const urutan = JSON.parse(sesi.urutan_json || '{}');
    const opsiAcakMap = urutan.opsiAcak || {};
    const ujian = D.ujian.find(u => u.id === sesi.ujian_id);
    const soalMap = {}; D.bankSoal.forEach(s => soalMap[s.id] = s);
    // Tes Literasi/Numerasi: tiap soal bernilai SAMA (nilai = benar / jumlah soal x 100, mis. 25 dari 30 = 83,33),
    // tidak terpengaruh perbedaan bobot antarsoal. Ujian lain tetap memakai bobot.
    const samaBobot = ujian ? !!ptJenisUjian_(ujian) : false;
    let totalBobot = 0, totalDapat = 0, detail = [];
    (urutan.order || []).forEach(sid => {
      const soal = soalMap[sid];
      if (!soal) return;
      const bobot = Number(soal.bobot) || 0;
      const skor = skorSoal(soal, jawaban[sid], opsiAcakMap[sid]);
      if (samaBobot) { if (bobot > 0) { totalBobot += 1; totalDapat += Math.min(1, skor / bobot); } }
      else { totalBobot += bobot; totalDapat += skor; }
      detail.push({ id: sid, tipe: soal.tipe, bobot, skor });
    });
    const nilaiAkhir = totalBobot > 0 ? Math.round((totalDapat / totalBobot) * 10000) / 100 : 0;
    const nilaiLulus = ujian ? Number(ujian.nilai_lulus) || 0 : 0;
    const lulus = nilaiAkhir >= nilaiLulus;
    return { nilai: nilaiAkhir, lulus, detail };
  }

  // Detail jawaban per soal untuk ditampilkan ke SISWA setelah ujian selesai
  // (soal yang dijawab salah/benar, jawaban siswa, kunci, pembahasan), supaya
  // siswa & guru bisa sama-sama memeriksa jika ada kunci yang keliru.
  // Semua posisi opsi dikembalikan dalam urutan TAMPIL milik siswa tsb (setelah
  // diacak), sehingga kunci & jawaban bisa dibandingkan langsung di layar.
  function bangunDetailJawaban_(D, sesi) {
    const urutan = JSON.parse(sesi.urutan_json || '{}');
    const opsiAcakMap = urutan.opsiAcak || {};
    let jawaban = {}; try { jawaban = JSON.parse(sesi.jawaban_json || '{}'); } catch (e) { jawaban = {}; }
    const soalMap = {}; D.bankSoal.forEach(s => soalMap[s.id] = s);
    const items = [];
    (urutan.order || []).forEach(sid => {
      const soal = soalMap[sid];
      if (!soal) return;
      const bobot = Number(soal.bobot) || 0;
      const idxOrder = opsiAcakMap[sid];
      const jwb = jawaban[sid];
      const skor = skorSoal(soal, jwb, idxOrder);
      let kunci = null; kunci = parseKunciJson_(soal.kunci_json);
      let opsi = null, kunciTampil = null;
      if (soal.tipe === 'pilihan_ganda' || soal.tipe === 'checkbox' || soal.tipe === 'benar_salah') {
        const opsiAsli = JSON.parse(soal.opsi_json || '[]');
        const order = Array.isArray(idxOrder) ? idxOrder : opsiAsli.map((_, i) => i);
        opsi = order.map(i => opsiAsli[i]);
        const daftarKunci = soal.tipe === 'checkbox' ? (Array.isArray(kunci) ? kunci : []) : (kunci === null || kunci === undefined || kunci === '' ? [] : [kunci]);
        kunciTampil = daftarKunci.map(k => order.indexOf(Number(k))).filter(i => i >= 0);
      } else if (soal.tipe === 'menjodohkan') {
        opsi = JSON.parse(soal.opsi_json || '{}');
        kunciTampil = kunci && typeof kunci === 'object' ? kunci : {};
      } else {
        kunciTampil = { kataKunci: (kunci && Array.isArray(kunci.kataKunci)) ? kunci.kataKunci : [] };
      }
      const kosong = jwb === undefined || jwb === null || jwb === '' ||
        (Array.isArray(jwb) && jwb.length === 0) ||
        (soal.tipe === 'menjodohkan' && (typeof jwb !== 'object' || Object.keys(jwb).filter(k => jwb[k] !== '' && jwb[k] !== null && jwb[k] !== undefined).length === 0));
      const uraianTanpaRubrik = soal.tipe === 'uraian' && kunciTampil.kataKunci.filter(k => String(k).trim()).length === 0;
      let status;
      if (kosong) status = 'kosong';
      else if (uraianTanpaRubrik) status = 'manual';
      else if (bobot > 0 && skor >= bobot) status = 'benar';
      else if (skor > 0) status = 'sebagian';
      else status = 'salah';
      items.push({ id: sid, tipe: soal.tipe, pertanyaan: soal.pertanyaan, gambar: soal.gambar || '', opsi, jawaban: kosong ? null : jwb, kunciTampil, bobot, skor, status, pembahasan: soal.pembahasan || '' });
    });
    return items;
  }

  function hitungDanSelesaikanSesi(D, sesi, jawaban, statusAkhir) {
    const hasil = hitungNilaiDariJawaban_(D, sesi, jawaban);
    sesi.status = statusAkhir;
    sesi.selesai = new Date().toISOString();
    sesi.jawaban_json = JSON.stringify(jawaban);
    sesi.nilai = hasil.nilai;
    sesi.lulus = hasil.lulus;
    fbTandaiKirim_(D, sesi);
    simpan();
    return hasil;
  }

  // Status Blokir Akun Siswa (setara statusBlokirSiswa_ di Code.gs)
  // Mode bukti orak-orik per ujian: '' | 'wajib' | 'opsional'
  function modeBuktiLokal(u) {
    const m = u ? String(u.bukti_orek || '').toLowerCase() : '';
    return (m === 'wajib' || m === 'opsional') ? m : '';
  }
  function fotoBuktiLokal(b) { return { id: b.id, nama: b.nama, bytes: b.bytes, waktu: b.waktu, url: b.url, urlAsli: b.url }; }
    function izinKelasLokal_(ujian, siswaId) {
      if (siswaDiaktifkanKhusus_(ujian, siswaId)) return { ok: true }; // siswa terpilih selalu boleh
      const aktif = kelasAktifUjian_(ujian); if (aktif === null) return { ok: true };
      // (variabel D hanya ada di dalam route(); fungsi ini berada di luarnya, jadi data dibaca ulang lewat muat())
      const sw = muat().siswa.find(x => x.id === siswaId); const kelas = sw ? String(sw.kelas || '') : '';
      if (aktif.indexOf(normKelas_(kelas)) >= 0) return { ok: true };
      return { ok: false, error: 'Token ujian ini belum diaktifkan untuk kelas ' + (kelas.trim() || 'Anda') + '. Tunggu jadwal dari guru/pengawas.' };
    }
  function infoBlokirLokal(s) {
    return { aktif: !!s && String(s.blokir || '').toLowerCase() === 'ya', alasan: (s && s.blokir_alasan) || '', sejak: (s && s.blokir_sejak) || '' };
  }
  // v43z449: RIWAYAT blokir akun (maks. 10 catatan terakhir) pada baris siswa: kapan, aksi (blokir/buka), alasan, oleh siapa, jenis.
  function catatBlokir_(s, aksi, alasan, oleh, jenis) {
    if (!s) return;
    let r = []; try { r = JSON.parse(s.blokir_riwayat || '[]'); if (!Array.isArray(r)) r = []; } catch (e) { r = []; }
    r.push({ t: new Date().toISOString(), a: aksi, al: String(alasan || '').slice(0, 200), o: String(oleh || '').slice(0, 80), j: jenis || '' });
    s.blokir_riwayat = JSON.stringify(r.slice(-10));
  }
  function namaGuru_(D, id) { const g = id ? (D.guru || []).find(x => String(x.id) === String(id)) : null; return g ? String(g.nama || '') : ''; }
  // v43z450: akun diblokir MANUAL saat ujiannya masih berjalan (tanpa "Hentikan"), lalu ujian itu selesai: nilainya DITAHAN otomatis
  // (mekanisme yang sama dengan "Tahan nilai"; guru memutuskan Anggap Sah / Tidak Dihitung). Sesi yang sudah ditahan oleh sebab lain tidak disentuh.
  function tahanBilaBlokirManual_(D, sesi) {
    if (!sesi || sesi.status !== 'selesai') return false;
    const sw = (D.siswa || []).find(x => String(x.id) === String(sesi.siswa_id));
    if (!sw || !infoBlokirLokal(sw).aktif || String(sw.blokir_massal || '') !== 'manual') return false;
    let oc = null; try { oc = sesi.cepat_json ? JSON.parse(sesi.cepat_json) : null; } catch (e) { oc = null; }
    if (oc && typeof oc === 'object' && oc.b) return false;
    if (!oc || typeof oc !== 'object') oc = { v: 1, w: 0, t: 0, r: 0, n: 0, k: 0, m: 0, d: 0, a: [], no: [], nd: 1 };
    let oleh = ''; try { const rw = JSON.parse(sw.blokir_riwayat || '[]'); const akhir = (Array.isArray(rw) ? rw : []).filter(z => z && z.a === 'blokir').pop(); oleh = akhir ? String(akhir.o || '') : ''; } catch (e) { oleh = ''; }
    const waktu = sw.blokir_sejak || new Date().toISOString();
    oc.b = 1; oc.man = 1; oc.ma = String(sw.blokir_alasan || '').slice(0, 500); oc.mw = waktu; oc.mo = oleh.slice(0, 80); delete oc.kp;
    sesi.cepat_json = JSON.stringify(oc);
    const pk = Object.assign({}, D.config.lbKecuali || {});
    if (!pk[String(sw.id)]) { pk[String(sw.id)] = { alasan: 'Terdeteksi curang', catatan: 'Diblokir manual oleh guru (menunggu keputusan guru)', waktu, nama: sw.nama || '', kelas: sw.kelas || '', otomatis: true }; D.config.lbKecuali = pk; }
    return true;
  }
  // v43z277: DAFTAR ujian tertunda per siswa (kolom wajib_ujian berisi ID dipisah koma; nilai lama berisi satu ID, tetap terbaca).
  function ujianTertundaDaftar_(siswaId) {
    const Dm = muat();
    const sw = (Dm.siswa || []).find(x => x.id === siswaId);
    const ids = sw ? String(sw.wajib_ujian || '').split(',').map(x => x.trim()).filter(Boolean) : [];
    const hasil = [];
    ids.forEach(wid => {
      const u = (Dm.ujian || []).find(x => String(x.id) === wid);
      if (!u) return;   // ujian sudah dihapus guru
      if (siswaDikecualikan_(u, siswaId)) return;   // v43z283: siswa dikecualikan dari ujian itu -> tidak menahan ujian berikutnya
      if ((Dm.sesi || []).some(x => x.ujian_id === wid && x.siswa_id === siswaId && (x.status === 'selesai' || x.status === 'diblokir'))) return;   // sudah dikerjakan
      if (!hasil.some(h => h.id === u.id)) hasil.push(u);
    });
    return hasil;
  }
  // true bila ujian tertunda tidak bisa dibuka siswa itu lagi (nonaktif / jadwal sudah lewat dan siswa bukan peserta khusus)
  function ujianTertundaTerkunci_(u, siswaId) {
    if (!u) return false;
    if (u.status !== 'aktif') return true;
    if (siswaDiaktifkanKhusus_(u, siswaId)) return false;
    const batas = u.selesai ? new Date(u.selesai).getTime() + (Number(u.toleransi_menit) || 0) * 60000 : NaN;
    return isFinite(batas) && Date.now() > batas;
  }
  // v43z275/277: siswa yang blokirnya dibuka guru, tetapi ujian penyebab blokirnya BELUM dikerjakan, tidak boleh mengikuti ujian yang lebih baru.
  function ujianTertundaLokal_(ujian, siswaId) {
    if (!ujian || !siswaId) return { ok: true };
    const daftar = (muat().ujian || []);
    const iu = daftar.findIndex(u => String(u.id) === String(ujian.id));
    const tu = Date.parse(ujian.mulai);
    const penghalang = ujianTertundaDaftar_(siswaId).filter(w => {
      if (String(w.id) === String(ujian.id)) return false;
      const tw = Date.parse(w.mulai), iw = daftar.findIndex(u => String(u.id) === String(w.id));
      return (isFinite(tw) && isFinite(tu) && tw !== tu) ? tu > tw : iu > iw;
    });
    if (!penghalang.length) return { ok: true };
    const judul = penghalang.map(w => String(w.judul || 'tanpa judul')).join(', ');
    return { ok: false, error: 'Anda belum bisa mengikuti ujian ini karena ujian sebelumnya (' + judul + ') belum dikerjakan. Kerjakan terlebih dahulu ' + 'ujian tersebut' + ', baru coba ujian ini.' };
  }
  // v43z283 — siswa dikecualikan
  const PESAN_DIKECUALIKAN_ = 'Anda dikecualikan dari ujian ini. Hubungi guru.';   // v43z283
  function sesiBerjalanLokal_(Dm, u, siswaId) { return (Dm.sesi || []).some(x => String(x.ujian_id) === String(u.id) && String(x.siswa_id) === String(siswaId) && x.status !== 'selesai' && x.status !== 'diblokir'); }
  // v43z281 — URUTAN SIMULASI (BEGIN)
  // Ujian aktif yang boleh diikuti siswa ini, diurutkan menurut jadwal mulai (terlama dulu), tanpa yang sudah selesai/diblokir.
  // giliran = ujian "bebas urutan" (Token Siswa) + SATU ujian biasa pertama yang belum dikerjakan.
  function giliranSimulasiLokal_(siswaId) {
    const Dm = muat(), now = new Date();
    const aktifU = (Dm.ujian || []).filter(u => {
      if (u.status !== 'aktif') return false;
      if (siswaDiaktifkanKhusus_(u, siswaId)) return true;   // siswa terpilih: tampil walau di luar jadwal
      if (u.mulai && now < new Date(u.mulai)) return false;
      const batas = u.selesai ? new Date(new Date(u.selesai).getTime() + (Number(u.toleransi_menit) || 0) * 60000) : null;
      return !(batas && now > batas);
    }).filter(u => izinKelasLokal_(u, siswaId).ok).filter(u => !siswaDikecualikan_(u, siswaId) || sesiBerjalanLokal_(Dm, u, siswaId));   // v43z283: dikecualikan = tidak dihitung/tidak tampil (kecuali sesinya sedang berjalan)
    const selesai = {};
    (Dm.sesi || []).forEach(x => { if (String(x.siswa_id) === String(siswaId) && (x.status === 'selesai' || x.status === 'diblokir')) selesai[String(x.ujian_id)] = 1; });
    const belum = aktifU.filter(u => !selesai[String(u.id)]);
    const urut = (a, b) => ((new Date(a.mulai || 0).getTime() || 0) - (new Date(b.mulai || 0).getTime() || 0)) || String(a.judul || '').localeCompare(String(b.judul || ''), 'id', { numeric: true });
    const bebas = belum.filter(u => siswaBebasUrutan_(u, siswaId) || siswaDikecualikan_(u, siswaId)).sort(urut);
    const biasa = belum.filter(u => !(siswaBebasUrutan_(u, siswaId) || siswaDikecualikan_(u, siswaId))).sort(urut);
    return { bebas, biasa, giliran: bebas.concat(biasa.slice(0, 1)), semua: aktifU.length };
  }
  // Tolak ujian biasa yang belum gilirannya (ada ujian aktif sebelumnya yang belum dikerjakan). Hanya dipanggil untuk sesi BARU.
  function urutanSimulasiLokal_(ujian, siswaId) {
    if (!ujian || !siswaId) return { ok: true };
    const g = giliranSimulasiLokal_(siswaId);
    const ix = g.biasa.findIndex(u => String(u.id) === String(ujian.id));
    if (ix <= 0) return { ok: true };   // bukan ujian biasa yang belum dikerjakan, atau memang gilirannya, atau bebas urutan
    const judul = g.biasa.slice(0, ix).map(w => String(w.judul || 'tanpa judul')).join(', ');
    return { ok: false, error: 'Anda belum bisa mengikuti ujian ini karena ujian sebelumnya (' + judul + ') belum dikerjakan. Kerjakan terlebih dahulu ujian tersebut, baru coba ujian ini.' };
  }
  // v43z281 — URUTAN SIMULASI (END)
  // ---- Akun NONAKTIF sementara (siswa yang sama sekali belum pernah mengikuti ujian) ----
  // Berbeda dari blokir: tidak dihitung di rekap keikutsertaan, dan hanya boleh untuk siswa tanpa satu pun sesi ujian.
  const ALASAN_NONAKTIF_BAWAAN = 'Akun dinonaktifkan sementara karena tidak pernah mengikuti ujian.';
  function infoNonaktifLokal(s) {
    return { aktif: !!s && String(s.nonaktif || '').toLowerCase() === 'ya', alasan: (s && s.nonaktif_alasan) || '', sejak: (s && s.nonaktif_sejak) || '' };
  }
  function infoNonaktifTampil_(s) {   // bentuk yang sama dengan info blokir, supaya pop up yang sama bisa dipakai
    const n = infoNonaktifLokal(s);
    return { aktif: n.aktif, alasan: String(n.alasan || '').trim() || ALASAN_NONAKTIF_BAWAAN, sejak: n.sejak, jenis: 'nonaktif' };
  }
  function pesanNonaktifLokal(n) {
    const a = String(n.alasan || '').trim().replace(/[.\s]+$/, ''), bawaan = ALASAN_NONAKTIF_BAWAAN.replace(/[.\s]+$/, '');
    return 'Akun Anda dinonaktifkan sementara karena tidak mengikuti ujian.' + (a && a !== bawaan ? ' Alasan: ' + a + '.' : '') + ' Silakan hubungi guru untuk mengaktifkan kembali.';
  }
  // ---- v43z349 — SAMPAH SISWA & BERSIHKAN AKUN TIDAK AKTIF ----
  // Akun yang disampahkan DIPINDAHKAN keluar dari D.siswa ke config.sampahSiswa (lengkap dengan seluruh datanya), sehingga otomatis tidak tampil
  // di Data Siswa, Rekap Keikutsertaan, Pemantauan, Leaderboard, dan menu lain (semuanya hanya membaca D.siswa). Mengembalikan = memindahkan balik
  // dengan id yang sama. Hanya akun yang belum punya sesi ujian yang boleh disampahkan, supaya nilai di Rekap Nilai tidak kehilangan nama.
  function idsSampah_(v, maks) {
    let a = null; try { a = JSON.parse(String(v == null ? '[]' : v)); } catch (e) { a = null; }
    if (!Array.isArray(a) || !a.length || a.length > (maks || 3000)) return null;
    return a.map(x => String(x));
  }
  function daftarSampah_(D) { const c = D.config.sampahSiswa; return Array.isArray(c) ? c : []; }
  // "Tidak pernah aktif": tanpa sesi ujian, tanpa catatan login pertama, tanpa foto profil, dan tidak sedang tercatat login.
  function tidakPernahAktif_(s, sudahIkut) { return !sudahIkut.has(String(s.id)) && !String(s.login_pertama || '').trim() && !String(s.login_ditolak || '').trim() && !s.foto && !s.foto_file_id && !s.device_id && !s.last_ping; }
  // ---- v43z203 — NONAKTIFKAN APLIKASI SEMENTARA (mode pemeliharaan) -- sama dengan core.ts ----
// v43z439: feedback wajib setelah survei — status disimpan di server (baris survei: fb = 'tunggu' | 'ok'), berlaku lintas perangkat
function fbHari_() { return new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10); } // tanggal WITA
// v43z441: nilai ditahan SEJAK ujian dikirim (sesi.fb_tahan = '1') sampai survei DAN feedback selesai; 'bebas' = dibebaskan guru.
function fbWajib_(D, sesi) {
  const u = D.ujian.find((x) => x.id === sesi.ujian_id);
  return !!u && String(u.survei_feedback) === '1' && !!Survei.jenisUntukUjian(u, D.paketSurvei);
}
function fbTandaiKirim_(D, sesi) { // dipanggil setiap kali sesi ujian diselesaikan
  if (sesi.fb_tahan === 'bebas') return;
  if (fbWajib_(D, sesi)) sesi.fb_tahan = '1'; else if (sesi.fb_tahan) sesi.fb_tahan = '';
}
function fbTunggu_(D, sesi, peta) {
  const u = D.ujian.find((x) => x.id === sesi.ujian_id);
  if (!u || String(u.survei_feedback) !== '1') return false;
  const r = peta ? peta.get(sesi.id) : (D.survei || []).find((x) => x.sesi_id === sesi.id);
  if (r) return r.fb === 'tunggu';
  return sesi.fb_tahan === '1' && sesi.status !== 'berlangsung' && !!Survei.jenisUntukUjian(u, D.paketSurvei);
}
function fbAdaSurvei_(D, sesi) { return (D.survei || []).some((x) => x.sesi_id === sesi.id); }
function fbBalas_(D, sesi, o) { // balasan ke siswa: nilai tidak ikut dikirim selama ditahan
  if (fbTunggu_(D, sesi)) { delete o.nilai; delete o.lulus; delete o.detail; o.ditahan = true; }
  return o;
}
function fbSesi_(D, siswaId) { // v43z440: tampilan siswa tanpa sesi miliknya yang belum dibayar feedback
  return !siswaId ? D.sesi : D.sesi.filter((s) => !(String(s.siswa_id) === String(siswaId) && fbTunggu_(D, s)));
}
function fbBermutu_(p) {
  const s = String(p || '').toLowerCase();
  const kata = s.match(/[a-z\u00e0-\u00ff]{2,}/g) || [];
  return new Set(kata).size >= 3 && new Set(kata.join('')).size >= 5 && !/(.{1,3})\1{5,}/.test(s);
}
function fbTandai_(D, sesi) { // dipanggil saat survei baru tersimpan; paling banyak sekali per hari per siswa
  const u = D.ujian.find((x) => x.id === sesi.ujian_id), sw = D.siswa.find((x) => String(x.id) === String(sesi.siswa_id));
  return u && String(u.survei_feedback) === '1' && sesi.fb_tahan !== 'bebas' && !(sw && sw.fb_hari === fbHari_()) ? 'tunggu' : '';
}
function fbSelesai_(D, siswaId) {
  (D.survei || []).forEach((x) => { if (String(x.siswa_id) === String(siswaId) && x.fb === 'tunggu') x.fb = 'ok'; });
  const sw = D.siswa.find((x) => String(x.id) === String(siswaId)); if (sw) sw.fb_hari = fbHari_();
}
  const AKSI_SISWA_DITUTUP = new Set(['getPortalSiswa', 'getPengumumanSiswa', 'getDaftarLatihan', 'mulaiLatihan', 'getRiwayatLatihan', 'getSertifikatSiswa', 'getMateriSiswa', 'unduhMateri', 'kirimSaran', 'uploadFotoProfil', 'simpanKarakterProfil', 'hapusFotoProfil']);
  const PESAN_PEMELIHARAAN = 'Aplikasi sedang dinonaktifkan sementara untuk pembaruan sistem. Silakan coba lagi beberapa saat lagi.';
  function infoPemeliharaan_() {
    const c = muat().config.aplikasiNonaktif;
    if (!c || c.aktif !== true) return null;
    return { aktif: true, catatan: String(c.catatan || '').slice(0, 300), sejak: String(c.sejak || ''), paksa: c.paksa === true };
  }
  function tolakPemeliharaan_(info) {
    return { ok: false, error: PESAN_PEMELIHARAAN + (info.catatan ? ' Catatan dari guru: ' + info.catatan : ''), pemeliharaan: info };
  }
  function pesanBlokirLokal(b) {
    return 'Akun Anda sedang diblokir oleh guru, jadi belum bisa mengikuti ujian.' + (b.alasan ? ' Alasan: ' + b.alasan + '.' : '') + ' Hubungi guru untuk membuka blokir.';
  }

  // ==========================================================================
  // MODE LATIHAN SISWA (v43z150)
  // Latihan = ujian yang sudah selesai dan ditandai guru, dikerjakan ulang siswa dengan layar & alur ujian yang sama,
  // tetapi SELURUHNYA di perangkat siswa: soal beserta kunci/pembahasan diambil sekali lewat aksi 'mulaiLatihan',
  // jawaban dinilai di sini dengan rumus yang sama persis dengan ujian. Yang dikirim ke server HANYA ringkasan tiap percobaan
  // (nilai, jumlah benar/salah, durasi, pelanggaran) untuk riwayat latihan siswa (latihan.js: Latihan.catat); tidak masuk rekap/leaderboard. Dikenali dari awalan: ujianId 'LAT:<id ujian>' dan sesiId 'LAT_<acak>'
  // (id ujian/sesi asli tidak pernah memakai awalan itu), sehingga tidak mungkin mengganggu ujian yang sebenarnya.
  // ==========================================================================
  const latihanPaket = {};  // id ujian asli -> { ujian, soal[] } (hasil 'mulaiLatihan')
  const latihanSesi = {};   // sesiId latihan -> { D, sesi }
  function latihanCocok(action, data) {
    const u = String((data && data.ujianId) || ''), si = String((data && data.sesiId) || '');
    return (action === 'mulaiUjian' && u.indexOf('LAT:') === 0) || si.indexOf('LAT_') === 0;
  }
  function latihanSimpanPaket(paket) { if (paket && paket.ujian && Array.isArray(paket.soal)) latihanPaket[paket.ujian.id] = paket; }
  function latihanAktif_(u) { const v = String((u && u.latihan) == null ? '' : u.latihan).trim().toLowerCase(); return v === '1' || v === 'true' || v === 'ya'; }
  function latihanPilihan_(tipe) { return tipe === 'pilihan_ganda' || tipe === 'checkbox' || tipe === 'benar_salah'; }
  function latihanRoute(action, data) {
    if (action === 'mulaiUjian') {
      const paket = latihanPaket[String(data.ujianId).slice(4)];
      if (!paket) return { ok: false, error: 'Data latihan belum dimuat. Kembali ke menu Latihan lalu pilih latihannya lagi.' };
      const u = paket.ujian;
      const D = { ujian: [Object.assign({}, u, { tampil_pembahasan: 'true', tampil_detail: 'true', unduh_pdf: 'true' })], bankSoal: paket.soal };
      const seed = String(data.siswaId || '') + u.id + Date.now() + Math.random(); // acak BARU di setiap percobaan latihan
      let order = paket.soal.map(x => x.id);
      if (String(u.acak_soal) === 'true' || u.acak_soal === true) order = shuffleSeeded(order, seed);
      const opsiAcak = {};
      paket.soal.forEach(x => {
        if (!latihanPilihan_(x.tipe)) return;
        let idx = JSON.parse(x.opsi_json || '[]').map((_, i) => i);
        if (String(u.acak_opsi) === 'true' || u.acak_opsi === true) idx = shuffleSeeded(idx, seed + x.id);
        opsiAcak[x.id] = idx;
      });
      const sesi = { id: genId('LAT'), ujian_id: u.id, siswa_id: String(data.siswaId || ''), mulai: new Date().toISOString(), selesai: '', status: 'berlangsung', urutan_json: JSON.stringify({ order, opsiAcak }), jawaban_json: '{}', ragu_json: '[]', nilai: '', lulus: '' };
      latihanSesi[sesi.id] = { D, sesi };
      const peta = {}; paket.soal.forEach(x => { peta[x.id] = x; });
      const soal = order.map(id => {
        const x = peta[id]; if (!x) return null;
        let opsi = null;
        if (latihanPilihan_(x.tipe)) { const asli = JSON.parse(x.opsi_json || '[]'); opsi = (opsiAcak[id] || asli.map((_, i) => i)).map(i => asli[i]); }
        else if (x.tipe === 'menjodohkan') opsi = JSON.parse(x.opsi_json || '{}');
        return { id: x.id, tipe: x.tipe, pertanyaan: x.pertanyaan, gambar: x.gambar, opsi, bobot: x.bobot };
      }).filter(Boolean);
      const durasi = Number(u.durasi_menit) || 0;
      return { ok: true, latihan: true, sesiId: sesi.id, soal, jawabanTersimpan: {}, raguTersimpan: [], sisaDetik: (durasi > 0 ? durasi : 60) * 60, maxPelanggaran: 999, antiCurang: true, pelanggaranSaatIni: 0, minMenit: 0, pakaiDetik: 0 };
    }
    const L = latihanSesi[String(data.sesiId || '')];
    const hilang = { ok: false, error: 'Sesi latihan tidak ditemukan. Silakan mulai latihan lagi dari menu Latihan.' };
    switch (action) {
      case 'simpanJawaban': if (L && L.sesi.status === 'berlangsung') { L.sesi.jawaban_json = data.jawaban || '{}'; L.sesi.ragu_json = data.ragu || '[]'; } return { ok: true };
      case 'submitUjian': {
        if (!L) return hilang;
        if (L.sesi.status === 'selesai') return { ok: true, nilai: L.sesi.nilai, lulus: L.sesi.lulus, sudahSelesai: true, buktiOrek: '' };
        let jawaban = {}; try { jawaban = JSON.parse(data.jawaban || '{}'); } catch (e) { jawaban = {}; }
        const h = hitungNilaiDariJawaban_(L.D, L.sesi, jawaban);
        Object.assign(L.sesi, { status: 'selesai', selesai: new Date().toISOString(), jawaban_json: JSON.stringify(jawaban), nilai: h.nilai, lulus: h.lulus });
        try { // ringkasan percobaan -> riwayat latihan (dikirim di latar belakang oleh latihan.js; gagal kirim tidak mengganggu siswa)
          const it = bangunDetailJawaban_(L.D, L.sesi), u0 = L.D.ujian[0];
          const benar = it.filter(x => x.status === 'benar').length, kosong = it.filter(x => x.status === 'kosong').length;
          const lb = ptLabelTes_(u0.judul), mg = String(lb).match(/^Rerata Litnum (\d+)$/);
          if (typeof Latihan !== 'undefined') Latihan.catat({ id: L.sesi.id, ujianId: u0.id, judul: String(u0.judul || ''), jenis: ptJenisUjian_(u0) || 'lainnya', grup: mg ? 'Latihan ' + mg[1] : lb, nilai: h.nilai, jumlahSoal: it.length, benar, salah: it.length - benar - kosong, kosong, durasiDetik: Math.max(0, Math.round((Date.now() - new Date(L.sesi.mulai).getTime()) / 1000)), pelanggaran: Number(L.sesi.pelanggaran) || 0, waktu: L.sesi.selesai,
            statusSoal: it.map(x => x.id + ':' + ({ benar: 'b', sebagian: 'p', salah: 's', kosong: 'k', manual: 'm' }[x.status] || 's')).join(',') }); // rincian per soal (v43z153) untuk menu guru Soal Sering Salah
        } catch (e) { /* riwayat gagal dicatat: latihan tetap berjalan */ }
        return { ok: true, nilai: h.nilai, lulus: h.lulus, detail: h.detail, buktiOrek: '' };
      }
      case 'getDetailJawaban': {
        if (!L) return hilang;
        if (L.sesi.status === 'berlangsung') return { ok: false, error: 'Detail jawaban baru bisa dilihat setelah latihan selesai.' };
        const u = L.D.ujian[0];
        return { ok: true, judulUjian: u.judul, kategori: u.kategori || '', unduhPdf: true, nilai: L.sesi.nilai, lulus: L.sesi.lulus, items: bangunDetailJawaban_(L.D, L.sesi), tampilPembahasan: true };
      }
      case 'getHasil':
        if (!L) return hilang;
        return { ok: true, selesai: L.sesi.status !== 'berlangsung', nilai: L.sesi.nilai, lulus: L.sesi.lulus, pelanggaran: Number(L.sesi.pelanggaran) || 0, judulUjian: L.D.ujian[0].judul, pesanNilai: '', tampilDetail: true, instruksiRemedial: '' };
      case 'getSurveiSesi': return { ok: true, jenis: '', set: null, sudah: false, tampilHasil: false, durasiMenit: 0 };
      case 'getBuktiOrek': return { ok: true, mode: '', data: [] };
      case 'lapor': // anti-curang aktif saat latihan: pelanggaran HANYA dihitung untuk riwayat siswa; tidak pernah memblokir dan tidak dicatat ke server
        if (L && L.sesi.status === 'berlangsung') L.sesi.pelanggaran = (Number(L.sesi.pelanggaran) || 0) + 1;
        return { ok: true, blokir: false, pelanggaran: L ? (Number(L.sesi.pelanggaran) || 0) : 0 };
      default: return { ok: true }; // catatAktivitas, laporSurvei, dst.: tidak dicatat untuk latihan
    }
  }

  async function route(action, data) {
    const D = muat();
    if (AKSI_SISWA_DITUTUP.has(action)) { const mtTutup = infoPemeliharaan_(); if (mtTutup) return tolakPemeliharaan_(mtTutup); }
    switch (action) {
      case 'login': {
        const role = data.role;
        const username = String(data.username || '').trim();
        const password = String(data.password || '');
        const deviceId = String(data.deviceId || '');
        if (role === 'guru') {
          const guru = D.guru.find(g => g.username === username);
          if (!guru || String(guru.password) !== password) return { ok: false, error: 'Username atau password guru salah.' };
          return { ok: true, user: { id: guru.id, nama: guru.nama, username: guru.username, role: 'guru' } };
        }
        if (role === 'siswa') {
          const mtLogin = infoPemeliharaan_(); if (mtLogin) return tolakPemeliharaan_(mtLogin);   // aplikasi dinonaktifkan: siswa tidak bisa login (guru tetap bisa)
          const siswa = D.siswa.find(s => String(s.username).trim().toLowerCase() === username.toLowerCase() && String(s.password).trim() === password.trim());
          if (!siswa) return { ok: false, error: 'Username atau password siswa salah.' };
          // v43z355: login ditolak karena akun nonaktif/diblokir (kata sandi benar) dicatat SEKALI di login_ditolak, supaya siswa yang hanya melihat pop up
          // tidak dianggap "tidak pernah login" (Bersihkan Akun / Sampah). Catatan ini ikut disimpan walau login ditolak (index.ts).
          if ((infoNonaktifLokal(siswa).aktif || infoBlokirLokal(siswa).aktif) && !siswa.login_ditolak) { siswa.login_ditolak = new Date().toISOString(); simpan(); }
          // Akun nonaktif: login ditolak; pop up yang sama dengan blokir menampilkan alasan guru.
          if (infoNonaktifLokal(siswa).aktif) return { ok: false, blokir: true, blokirInfo: infoNonaktifTampil_(siswa), nama: siswa.nama, error: pesanNonaktifLokal(infoNonaktifTampil_(siswa)) };
          // Akun diblokir: tolak saat login (sama seperti server), alasan guru ditampilkan di form login.
          const blokirLogin = infoBlokirLokal(siswa);
          if (blokirLogin.aktif) return { ok: false, blokir: true, blokirInfo: blokirLogin, nama: siswa.nama, error: 'Akun Anda sedang diblokir oleh guru, sehingga tidak dapat masuk.' + (String(blokirLogin.alasan || '').trim() ? ' Alasan: ' + String(blokirLogin.alasan).trim() + '.' : '') + ' Silakan hubungi guru untuk membuka blokir.' };
          const lockAktif = D.config.deviceLockAktif !== false; // default Aktif (perilaku lama) kecuali sudah pernah dimatikan
          const now = new Date();
          const lastPing = siswa.last_ping ? new Date(siswa.last_ping) : null;
          const staleMs = 15 * 60 * 1000;
          const deviceLocked = lockAktif && siswa.device_id && lastPing && (now - lastPing) < staleMs && siswa.device_id !== deviceId;
          if (deviceLocked) return { ok: false, error: 'Akun ini sedang aktif di perangkat lain. Tutup sesi di perangkat tersebut atau tunggu beberapa menit, lalu coba lagi.' };
          siswa.device_id = deviceId; siswa.last_ping = now.toISOString(); if (!siswa.login_pertama) siswa.login_pertama = now.toISOString();   // v43z349: catatan login pertama
          simpan();
          return { ok: true, user: { id: siswa.id, nama: siswa.nama, username: siswa.username, kelas: siswa.kelas, role: 'siswa', deviceId, blokir: infoBlokirLokal(siswa), nisn: String(siswa.nisn || ''), jenis_kelamin: siswa.jenis_kelamin || '', tempat_lahir: siswa.tempat_lahir || '', tanggal_lahir: siswa.tanggal_lahir || '', foto: siswa.foto || '' } };
        }
        return { ok: false, error: 'Role tidak valid.' };
      }
      case 'logout': {
        if (data.role === 'siswa' && data.siswaId) {
          const s = D.siswa.find(x => x.id === data.siswaId);
          if (s) { s.device_id = ''; s.last_ping = ''; simpan(); }
        }
        return { ok: true };
      }
      case 'ping': {
        let blokirPing = null;
        if (data.role === 'siswa' && data.siswaId) {
          const s = D.siswa.find(x => x.id === data.siswaId);
          if (s) {
            const lockAktif = D.config.deviceLockAktif !== false;
            if (lockAktif && s.device_id && data.deviceId && s.device_id !== data.deviceId) return { ok: false, error: 'Sesi diambil alih oleh perangkat lain.' };
            s.last_ping = new Date().toISOString();
            simpan();
            blokirPing = infoBlokirLokal(s);
            if (!blokirPing.aktif && infoNonaktifLokal(s).aktif) blokirPing = infoNonaktifTampil_(s);   // sesi yang masih terbuka ikut dikeluarkan
          }
        }
        const ujPing = data.ujianId ? D.ujian.find(u => u.id === data.ujianId) : null;
        return { ok: true, blokir: blokirPing, antiCurang: ujPing ? antiCurangUjian_(ujPing) : null, pemeliharaan: data.role === 'siswa' ? infoPemeliharaan_() : null };
      }
      // v43z189 — LEADERBOARD: kecualikan siswa terindikasi curang. Hanya peringkat yang berubah; nilai di Rekap Nilai tidak disentuh.
      // v43z212 — SERTIFIKAT (mode lokal): logika yang sama dengan server, dari sertifikat-lokal.js (alih bahasa sertifikat.ts)
      case 'getSertifikatGuru': case 'simpanSertifikatGuru': case 'getSertifikatSiswa':
        if (!window.SertifikatLokal) return { ok: false, error: 'Modul sertifikat lokal belum termuat. Muat ulang halaman.' };
        return window.SertifikatLokal.aksi(action, data, action === 'getSertifikatSiswa' ? { ...D, sesi: fbSesi_(D, data.siswaId) } : D, simpan);
      case 'setKeputusanCepat': {
        // v43z267: keputusan guru untuk sesi yang diblokir karena terlalu cepat. keputusan: 'sah' | 'tolak' | '' (kembali menunggu).
        const sesiK = D.sesi.find(s => String(s.id) === String(data.sesiId));
        if (!sesiK) return { ok: false, error: 'Sesi tidak ditemukan.' };
        const kp = ['sah', 'tolak'].includes(String(data.keputusan)) ? String(data.keputusan) : '';
        let oc = null; try { oc = sesiK.cepat_json ? JSON.parse(sesiK.cepat_json) : null; } catch (e) { oc = null; }
        if (!oc || !oc.b) return { ok: false, error: 'Sesi ini tidak diblokir karena terlalu cepat.' };
        if (kp) oc.kp = kp; else delete oc.kp;
        sesiK.cepat_json = JSON.stringify(oc);
        const sidK = String(sesiK.siswa_id), swK = D.siswa.find(x => String(x.id) === sidK);
        const petaK = Object.assign({}, D.config.lbKecuali || {});
        const masihTertahan = D.sesi.some(x => { if (String(x.siswa_id) !== sidK) return false; let c = null; try { c = x.cepat_json ? JSON.parse(x.cepat_json) : null; } catch (e) { c = null; } return !!(c && c.b && c.kp !== 'sah'); });
        let blokirDibuka = false;
        if (kp === 'sah') {
          if (swK && String(swK.blokir) === 'ya' && (String(swK.blokir_alasan || '').indexOf('Terdeteksi mengerjakan soal tidak serius') === 0 || (oc.man && String(swK.blokir_massal || '') === 'manual'))) { swK.blokir = ''; swK.blokir_alasan = ''; swK.blokir_sejak = ''; swK.blokir_massal = ''; swK.blokir_ujian = ''; blokirDibuka = true; }
          if (!masihTertahan && petaK[sidK] && (petaK[sidK].otomatis || (oc.man && /blokir manual/.test(String(petaK[sidK].catatan || ''))))) delete petaK[sidK];   // v43z448: pengecualian peringkat karena blokir manual ikut dicabut saat guru menganggap sah (juga setelah sempat "Tidak Dihitung")
        } else if (swK) {
          const ada = petaK[sidK] || { alasan: 'Lainnya', waktu: new Date().toISOString(), nama: swK.nama || '', kelas: swK.kelas || '' };
          ada.otomatis = kp !== 'tolak';
          ada.catatan = oc.man ? (kp === 'tolak' ? 'Nilai tidak dihitung: diblokir manual oleh guru (keputusan guru)' : 'Diblokir manual oleh guru (menunggu keputusan guru)') : (kp === 'tolak' ? 'Nilai tidak dihitung: mengerjakan terlalu cepat (keputusan guru)' : 'Mengerjakan terlalu cepat (otomatis, menunggu keputusan guru)');
          petaK[sidK] = ada;
        }
        D.config.lbKecuali = petaK;
        simpan();
        return { ok: true, keputusan: kp, blokirDibuka, manual: !!oc.man };
      }
      case 'getLbKecuali': return { ok: true, data: clone(D.config.lbKecuali || {}) };
      case 'setLbKecuali': {
        const ids = Array.isArray(data.siswaIds) ? [...new Set(data.siswaIds.map(String))].slice(0, 500) : [];
        if (!ids.length) return { ok: false, error: 'Pilih minimal satu siswa.' };
        const DAFTAR_ALASAN = ['Terdeteksi curang', 'Tidak jujur / dikerjakan orang lain', 'Menggunakan alat bantu terlarang', 'Pelanggaran tata tertib ujian', 'Lainnya'];
        const alasan = DAFTAR_ALASAN.includes(String(data.alasan)) ? String(data.alasan) : 'Lainnya';
        const catatan = String(data.catatan || '').slice(0, 300);
        const peta = Object.assign({}, D.config.lbKecuali || {});
        const sMap = {}; D.siswa.forEach(x => { sMap[String(x.id)] = x; });
        let jumlah = 0;
        ids.forEach(id => {
          const sw = sMap[id]; if (!sw) return;
          peta[id] = { alasan, catatan, waktu: new Date().toISOString(), nama: sw.nama || '', kelas: sw.kelas || '' };
          jumlah++;
        });
        if (!jumlah) return { ok: false, error: 'Siswa tidak ditemukan.' };
        D.config.lbKecuali = peta;
        simpan();
        return { ok: true, jumlah, data: clone(peta) };
      }
      case 'batalLbKecuali': {
        const ids = Array.isArray(data.siswaIds) ? data.siswaIds.map(String) : [];
        const peta = Object.assign({}, D.config.lbKecuali || {});
        let jumlah = 0;
        ids.forEach(id => { if (peta[id]) { delete peta[id]; jumlah++; } });
        D.config.lbKecuali = peta;
        simpan();
        return { ok: true, jumlah, data: clone(peta) };
      }
      case 'getPengaturanTokenSiswa': return { ok: true, aktif: D.config.tampilTokenSiswa !== false };
      case 'simpanPengaturanTokenSiswa': {
        D.config.tampilTokenSiswa = data.aktif === true || String(data.aktif).toLowerCase() === 'true';
        simpan();
        return { ok: true, aktif: D.config.tampilTokenSiswa };
      }
      case 'getTokenAktif': {
        const bawaan = D.config.tampilTokenSiswa !== false;
        const now = new Date();
        // v43z280/281 — URUTAN SIMULASI: siswa mengerjakan ujian aktif berurutan (jadwal mulai terlama dulu); yang selesai dilewati.
        // Ujian yang ditandai "bebas urutan" di Token Siswa tampil lebih dulu. Tanpa siswaId (pratinjau guru): perilaku lama.
        const gilir_ = data.siswaId ? giliranSimulasiLokal_(data.siswaId) : null;   // v43z282
        const aktifU = gilir_ ? gilir_.giliran : D.ujian.filter(u => {
          if (u.status !== 'aktif') return false;
          if (u.mulai && now < new Date(u.mulai)) return false;
          const batas = u.selesai ? new Date(new Date(u.selesai).getTime() + (Number(u.toleransi_menit) || 0) * 60000) : null;
          return !(batas && now > batas);
        });
        const list = aktifU.map(u => { const t = tokenTampilUjian_(u, bawaan); return { judul: u.judul, token: t ? u.token : '', tampil: t }; });
        return { ok: true, tampil: list.length ? list[0].tampil : bawaan, ujian: list, semuaSelesai: !!(gilir_ && !list.length && gilir_.semua > 0) };
      }
      case 'setAntiCurangUjian': {
        const ix = cariIdx(D.ujian, data.ujianId);
        if (ix < 0) return { ok: false, error: 'Ujian tidak ditemukan.' };
        const aktif = data.aktif === true || String(data.aktif).toLowerCase() === 'true' || String(data.aktif) === '1';
        D.ujian[ix].anti_curang = aktif ? '1' : '0'; simpan();
        return { ok: true, aktif };
      }
      case 'fbLokal': { // v43z439: dipakai saran.js di Mode Lokal
        const x = D.sesi.find(z => z.id === data.sesiId && String(z.siswa_id) === String(data.siswaId));
        if (!x || !fbTunggu_(D, x)) return { ok: true, ujian: null };
        const u = D.ujian.find(z => z.id === x.ujian_id); fbSelesai_(D, data.siswaId); simpan();
        return { ok: true, ujian: { id: u.id, judul: u.judul } };
      }
      case 'getFeedbackBelum': { // v43z440; v43z441: termasuk yang belum mengisi survei
        const petaFb = new Map((D.survei || []).map(x => [x.sesi_id, x]));
        const data_ = D.sesi.map(x => {
          const u = D.ujian.find(z => z.id === x.ujian_id); if (!u || String(u.guru_id) !== String(data.guruId) || !fbTunggu_(D, x, petaFb)) return null;
          const w = D.siswa.find(z => String(z.id) === String(x.siswa_id)) || {};
          return { sesiId: x.id, nama: w.nama || '(tidak dikenal)', kelas: w.kelas || '-', ujian: u.judul, tahap: petaFb.has(x.id) ? 'Belum feedback' : 'Belum survei' };
        }).filter(Boolean);
        return { ok: true, data: data_ };
      }
      case 'bebaskanFeedback': {
        const x = D.sesi.find(z => z.id === data.sesiId);
        const u = x && D.ujian.find(z => z.id === x.ujian_id);
        if (!u || String(u.guru_id) !== String(data.guruId) || !fbTunggu_(D, x)) return { ok: false, error: 'Data tidak ditemukan atau sudah dibebaskan.' };
        const r = (D.survei || []).find(z => z.sesi_id === x.id); if (r) r.fb = 'bebas';
        x.fb_tahan = 'bebas'; simpan(); return { ok: true };
      }
      case 'aturFeedbackSemua': { // v43z439
        const nilai = String(data.aktif) === '1' ? '1' : '0'; let n = 0;
        D.ujian.forEach(u => { if (String(u.guru_id) === String(data.guruId)) { u.survei_feedback = nilai; n++; } });
        simpan(); return { ok: true, jumlah: n };
      }
      case 'setLatihanUjian': {
        const ix = cariIdx(D.ujian, data.ujianId);
        if (ix < 0) return { ok: false, error: 'Ujian tidak ditemukan.' };
        const aktif = data.aktif === true || String(data.aktif).toLowerCase() === 'true' || String(data.aktif) === '1';
        D.ujian[ix].latihan = aktif ? '1' : '0';
        if (data.jenjang !== undefined || data.kelas !== undefined) D.ujian[ix].latihan_target = normTargetLatihan_(data.jenjang, data.kelas);
        simpan();
        return { ok: true, aktif, target: String(D.ujian[ix].latihan_target || '') };
      }
      case 'setTargetLatihan': {
        const ix = cariIdx(D.ujian, data.ujianId);
        if (ix < 0) return { ok: false, error: 'Ujian tidak ditemukan.' };
        D.ujian[ix].latihan_target = normTargetLatihan_(data.jenjang, data.kelas); simpan();
        return { ok: true, target: String(D.ujian[ix].latihan_target || '') };
      }
      case 'getDaftarLatihan': {
        if (!data.siswaId) return { ok: false, error: 'Akun siswa tidak dikenali.' };
        const nilaiMax = {};
        fbSesi_(D, data.siswaId).forEach(x => {
          if (String(x.siswa_id) !== String(data.siswaId) || x.status !== 'selesai') return;
          const n = (x.nilai === '' || x.nilai == null || isNaN(Number(x.nilai))) ? null : Number(x.nilai);
          if (nilaiMax[x.ujian_id] === undefined || (n !== null && (nilaiMax[x.ujian_id] === null || n > nilaiMax[x.ujian_id]))) nilaiMax[x.ujian_id] = n;
        });
        const bankAda = {}; D.bankSoal.forEach(b => { bankAda[b.id] = 1; });
        const siswaIni = D.siswa.find(x => String(x.id) === String(data.siswaId));
        const out = [];
        D.ujian.forEach(u => {
          if (!latihanAktif_(u) || nilaiMax[u.id] === undefined) return;
          if (!latihanUntukSiswa_(u, siswaIni)) return; // dibatasi guru untuk jenjang/kelas tertentu
          const n = String(u.soal_ids || '').split(',').filter(id => id && bankAda[id]).length;
          if (!n) return;
          const label = ptLabelTes_(u.judul), m = String(label).match(/^Rerata Litnum (\d+)$/);
          out.push({ id: u.id, judul: String(u.judul || ''), kategori: String(u.kategori || ''), jenis: ptJenisUjian_(u) || 'lainnya', grup: m ? 'Latihan ' + m[1] : label, durasiMenit: Number(u.durasi_menit) || 0, jumlahSoal: n, nilaiAsli: nilaiMax[u.id], urut: new Date(u.mulai || 0).getTime() || 0 });
        });
        return { ok: true, data: out };
      }
      case 'getRekapLatihan': {
        const daftar = D.ujian.filter(u => latihanAktif_(u) && String(u.soal_ids || '').trim() !== '' && (!data.guruId || u.guru_id === data.guruId));
        const peta = {}; daftar.forEach(u => { peta[u.id] = 1; });
        const bankAda = {}; D.bankSoal.forEach(b => { bankAda[b.id] = 1; });
        const berhak = {}, sudah = {};
        const petaSiswa = {}; D.siswa.forEach(x => { petaSiswa[String(x.id)] = x; });
        const petaUjian = {}; daftar.forEach(u => { petaUjian[u.id] = u; });
        D.sesi.forEach(x => {
          if (!peta[x.ujian_id] || x.status !== 'selesai') return;
          if (!latihanUntukSiswa_(petaUjian[x.ujian_id], petaSiswa[String(x.siswa_id)])) return; // di luar sasaran latihan
          const k = x.ujian_id + '|' + x.siswa_id; if (sudah[k]) return; sudah[k] = 1;
          (berhak[x.ujian_id] = berhak[x.ujian_id] || []).push(String(x.siswa_id));
        });
        const riwayat = D.riwayatLatihan.filter(r => peta[r.ujian_id]).map(r => ({ id: r.id, siswaId: String(r.siswa_id), ujianId: r.ujian_id, waktu: r.waktu, nilai: Number(r.nilai) || 0, jumlahSoal: r.jumlah_soal, benar: r.benar, salah: r.salah, kosong: r.kosong, durasiDetik: r.durasi_detik, pelanggaran: r.pelanggaran }));
        const ujian = daftar.map(u => { const lb = ptLabelTes_(u.judul), mg = String(lb).match(/^Rerata Litnum (\d+)$/); return { id: u.id, judul: String(u.judul || ''), kategori: String(u.kategori || ''), jenis: ptJenisUjian_(u) || 'lainnya', grup: mg ? 'Latihan ' + mg[1] : lb, jumlahSoal: String(u.soal_ids).split(',').filter(id => id && bankAda[id]).length, durasiMenit: Number(u.durasi_menit) || 0, nilaiLulus: Number(u.nilai_lulus) || 0, mulai: String(u.mulai || ''), target: String(u.latihan_target || '') }; });
        return { ok: true, ujian, riwayat, berhak };
      }
      case 'simpanRiwayatLatihan': {
        const id = String(data.id || '');
        if (!/^LAT_[A-Za-z0-9]{6,24}$/.test(id)) return { ok: false, permanen: true, error: 'Data riwayat tidak sah.' };
        const u = D.ujian.find(x => x.id === data.ujianId);
        if (!u || !latihanAktif_(u)) return { ok: false, permanen: true, error: 'Latihan ini sudah tidak tersedia.' };
        const nilai = Number(data.nilai); if (isNaN(nilai)) return { ok: false, permanen: true, error: 'Nilai tidak sah.' };
        const bulat = (v, m) => { v = Math.floor(Number(v)); return (isNaN(v) || v < 0) ? 0 : Math.min(v, m); };
        let w = new Date(String(data.waktu || '')); if (isNaN(w.getTime()) || w.getTime() > Date.now() + 300000) w = new Date();
        const lb = ptLabelTes_(u.judul), mg = String(lb).match(/^Rerata Litnum (\d+)$/);
        const baris = { id, siswa_id: String(data.siswaId || ''), ujian_id: u.id, judul: String(u.judul || ''), jenis: ptJenisUjian_(u) || 'lainnya', grup: mg ? 'Latihan ' + mg[1] : lb, waktu: w.toISOString(), nilai: Math.round(Math.max(0, Math.min(100, nilai)) * 100) / 100, jumlah_soal: bulat(data.jumlahSoal, 1000), benar: bulat(data.benar, 1000), salah: bulat(data.salah, 1000), kosong: bulat(data.kosong, 1000), durasi_detik: bulat(data.durasiDetik, 86400), pelanggaran: bulat(data.pelanggaran, 1000) };
        const milik = D.riwayatLatihan.filter(r => String(r.siswa_id) === baris.siswa_id);
        if (milik.some(r => r.id === id)) return { ok: true, duplikat: true };
        const sama = milik.filter(r => r.ujian_id === baris.ujian_id).sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
        if (sama.length >= 50) { const ix = D.riwayatLatihan.indexOf(sama[0]); D.riwayatLatihan[ix] = baris; } else D.riwayatLatihan.push(baris);
        simpan();
        return { ok: true };
      }
      case 'getRiwayatLatihan': {
        if (!data.siswaId) return { ok: false, error: 'Akun siswa tidak dikenali.' };
        const list = D.riwayatLatihan.filter(r => String(r.siswa_id) === String(data.siswaId)).sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
        return { ok: true, data: list.map(r => ({ id: r.id, ujianId: r.ujian_id, judul: r.judul, jenis: r.jenis, grup: r.grup, waktu: r.waktu, nilai: Number(r.nilai) || 0, jumlahSoal: r.jumlah_soal, benar: r.benar, salah: r.salah, kosong: r.kosong, durasiDetik: r.durasi_detik, pelanggaran: r.pelanggaran })) };
      }
      case 'mulaiLatihan': {
        const u = D.ujian.find(x => x.id === data.ujianId);
        if (!u || !latihanAktif_(u)) return { ok: false, error: 'Latihan ini tidak tersedia.' };
        const sudah = fbSesi_(D, data.siswaId).some(x => String(x.siswa_id) === String(data.siswaId) && x.ujian_id === u.id && x.status === 'selesai');
        if (!sudah) return { ok: false, error: 'Latihan ini hanya untuk siswa yang sudah menyelesaikan ujiannya.' };
        if (!latihanUntukSiswa_(u, D.siswa.find(x => String(x.id) === String(data.siswaId)))) return { ok: false, error: 'Latihan ini tidak tersedia untuk kelas Anda.' };
        const peta = {}; D.bankSoal.forEach(b => { peta[b.id] = b; });
        const soal = String(u.soal_ids || '').split(',').filter(Boolean).map(id => peta[id]).filter(Boolean).map(b => ({ id: b.id, tipe: b.tipe, pertanyaan: b.pertanyaan, gambar: b.gambar || '', opsi_json: b.opsi_json || '', kunci_json: b.kunci_json || '', bobot: b.bobot, pembahasan: b.pembahasan || '' }));
        if (!soal.length) return { ok: false, error: 'Soal latihan tidak ditemukan.' };
        return { ok: true, ujian: { id: u.id, judul: u.judul, kategori: u.kategori, durasi_menit: Number(u.durasi_menit) || 0, nilai_lulus: Number(u.nilai_lulus) || 0, acak_soal: u.acak_soal, acak_opsi: u.acak_opsi }, soal };
      }
      case 'setTampilTokenUjian': {
        const ix = cariIdx(D.ujian, data.ujianId);
        if (ix < 0) return { ok: false, error: 'Ujian tidak ditemukan.' };
        const tampil = data.tampil === true || String(data.tampil).toLowerCase() === 'true' || String(data.tampil) === '1';
        D.ujian[ix].tampil_token = tampil ? '1' : '0'; simpan();
        return { ok: true, tampil };
      }
      case 'getPemeliharaan': {
        const c = D.config.aplikasiNonaktif || {};
        return { ok: true, aktif: c.aktif === true, catatan: String(c.catatan || ''), sejak: String(c.sejak || ''), oleh: String(c.oleh || ''), paksa: c.aktif === true && c.paksa === true };
      }
      case 'simpanPemeliharaan': {
        const aktif = data.aktif === true || String(data.aktif).toLowerCase() === 'true' || String(data.aktif) === '1';
        const catatan = String(data.catatan || '').replace(/\r/g, '').trim().slice(0, 300);
        const paksa = aktif && (data.paksa === true || String(data.paksa).toLowerCase() === 'true' || String(data.paksa) === '1');   // true = siswa yang sedang ujian ikut dikeluarkan
        const lama = D.config.aplikasiNonaktif || {};
        const guru = data.guruId ? D.guru.find(g => g.id === data.guruId) : null;
        D.config.aplikasiNonaktif = aktif
          ? { aktif: true, catatan, paksa, sejak: (lama.aktif === true && lama.sejak) ? String(lama.sejak) : new Date().toISOString(), oleh: guru ? String(guru.nama || guru.username || '') : String(lama.oleh || '') }
          : { aktif: false, catatan: '', paksa: false, sejak: '', oleh: '' };
        simpan();
        const c = D.config.aplikasiNonaktif;
        return { ok: true, aktif: c.aktif, catatan: c.catatan, sejak: c.sejak, oleh: c.oleh, paksa: c.paksa };
      }
      case 'getPengaturanLock': {
        return { ok: true, aktif: D.config.deviceLockAktif !== false };
      }
      case 'simpanPengaturanLock': {
        D.config.deviceLockAktif = !!data.aktif;
        simpan();
        return { ok: true, aktif: D.config.deviceLockAktif };
      }
      case 'simpanSoal': {
        const soal = JSON.parse(data.soal);
        if (soal.id) {
          const idx = cariIdx(D.bankSoal, soal.id);
          if (idx > -1) { D.bankSoal[idx] = Object.assign({}, D.bankSoal[idx], soal); simpan(); return { ok: true, id: soal.id }; }
        }
        soal.id = genId('S');
        soal.dibuat = new Date().toISOString();
        soal.status = soal.status || 'aktif';
        D.bankSoal.push(soal);
        simpan();
        return { ok: true, id: soal.id };
      }
      case 'importSoal': {
        const list = JSON.parse(data.soalList);
        const ids = [];
        list.forEach(soal => {
          soal.id = genId('S');
          soal.dibuat = new Date().toISOString();
          soal.status = soal.status || 'aktif';
          D.bankSoal.push(soal);
          ids.push(soal.id);
        });
        simpan();
        return { ok: true, count: ids.length, ids };
      }
      case 'hapusSoal': {
        const idx = cariIdx(D.bankSoal, data.id);
        if (idx > -1) D.bankSoal.splice(idx, 1);
        simpan();
        return { ok: true };
      }
      case 'hapusSoalBanyak': {
        const ids = new Set(JSON.parse(data.ids || '[]').map(String));
        const sebelum = D.bankSoal.length;
        D.bankSoal = D.bankSoal.filter(s => !ids.has(String(s.id)));
        simpan();
        return { ok: true, count: sebelum - D.bankSoal.length };
      }
      case 'ubahStatusSoalBanyak': {
        const ids = new Set(JSON.parse(data.ids || '[]').map(String));
        let n = 0;
        D.bankSoal.forEach(s => { if (ids.has(String(s.id))) { s.status = data.status || 'aktif'; n++; } });
        simpan();
        return { ok: true, count: n };
      }
      case 'ubahNamaKategori': {
        const dari = String(data.dari == null ? '' : data.dari).trim(), ke = String(data.ke == null ? '' : data.ke).trim();
        if (!dari || !ke) return { ok: false, error: 'Nama kategori tidak boleh kosong.' };
        if (ke.length > 60) return { ok: false, error: 'Nama kategori maksimal 60 karakter.' };
        const milik = x => !data.guruId || String(x.guru_id) === String(data.guruId);
        if (!samaTeks_(dari, ke) && D.bankSoal.some(s => milik(s) && samaTeks_(s.kategori, ke))) return { ok: false, error: 'Sudah ada kategori bernama "' + ke + '".' };
        let nSoal = 0, nUjian = 0, nPaket = 0;
        D.bankSoal.forEach(s => { if (milik(s) && samaTeks_(s.kategori, dari)) { s.kategori = ke; nSoal++; } });
        D.ujian.forEach(u => { if (milik(u) && samaTeks_(u.kategori, dari)) { u.kategori = ke; nUjian++; } });
        (D.paketSurvei || []).forEach(p => { if (milik(p) && samaTeks_(p.kategori, dari)) { p.kategori = ke; nPaket++; } });
        simpan();
        return { ok: true, soal: nSoal, ujian: nUjian, paket: nPaket };
      }
      case 'getBankSoal': {
        let list = clone(D.bankSoal);
        if (data.guruId) list = list.filter(s => s.guru_id === data.guruId);
        if (data.kategori) list = list.filter(s => samaTeks_(s.kategori, data.kategori));
        if (data.subkategori) list = list.filter(s => samaTeks_(s.subkategori, data.subkategori));
        return { ok: true, data: list };
      }
      case 'simpanUjian': {
        const ujian = JSON.parse(data.ujian);
        if (ujian.id) {
          const idx = cariIdx(D.ujian, ujian.id);
          if (idx > -1) { D.ujian[idx] = Object.assign({}, D.ujian[idx], ujian); simpan(); return { ok: true, id: ujian.id }; }
        }
        ujian.id = genId('U');
        if (!ujian.token) { do { ujian.token = buatTokenAman_(); } while (D.ujian.some(x => x.token === ujian.token)); }
        ujian.status = ujian.status || 'aktif';
        D.ujian.push(ujian);
        simpan();
        return { ok: true, id: ujian.id, token: ujian.token };
      }
      case 'setTokenKelas': {
        const ix = cariIdx(D.ujian, data.ujianId);
        if (ix < 0) return { ok: false, error: 'Ujian tidak ditemukan.' };
        let nilai = String(data.kelas == null ? '' : data.kelas).trim();
        if (nilai !== '') {
          let arr = null; try { arr = JSON.parse(nilai); } catch (e) { arr = null; }
          if (!Array.isArray(arr) || arr.length > 300) return { ok: false, error: 'Daftar kelas tidak valid.' };
          const lihat = {}; const unik = [];
          arr.forEach(k => { const t = String(k == null ? '' : k).trim().slice(0, 60); const n = normKelas_(t); if (t && !lihat[n]) { lihat[n] = 1; unik.push(t); } });
          nilai = JSON.stringify(unik);
        }
        D.ujian[ix].token_kelas = nilai; simpan();
        return { ok: true, kelas: nilai };
      }
      case 'setTokenSiswa': {
        const ix = cariIdx(D.ujian, data.ujianId);
        if (ix < 0) return { ok: false, error: 'Ujian tidak ditemukan.' };
        let arr = null; try { arr = JSON.parse(String(data.siswa == null ? '[]' : data.siswa)); } catch (e) { arr = null; }
        if (!Array.isArray(arr) || arr.length > 3000) return { ok: false, error: 'Daftar siswa tidak valid.' };
        const lihat = {}; const unik = [];
        arr.forEach(x => { const t = String(x == null ? '' : x).trim().slice(0, 80); if (t && !lihat[t]) { lihat[t] = 1; unik.push(t); } });
        const tDari = Date.parse(String(data.dari == null ? '' : data.dari)), tSampai = Date.parse(String(data.sampai == null ? '' : data.sampai));
        if (!isNaN(tDari) && !isNaN(tSampai) && tSampai <= tDari) return { ok: false, error: 'Waktu nonaktif harus setelah waktu aktif.' };
        const simpanDaftar = unik.slice();
        if (unik.length) {
          if (!isNaN(tDari)) simpanDaftar.push('~dari:' + new Date(tDari).toISOString());
          if (!isNaN(tSampai)) simpanDaftar.push('~sampai:' + new Date(tSampai).toISOString());
          if (data.bebas === true || String(data.bebas).toLowerCase() === 'true' || String(data.bebas) === '1') simpanDaftar.push('~bebas:1');   // v43z281: bebas dari urutan simulasi
        }
        // v43z283: siswa dikecualikan ("~kecuali:<id>"). Klien lama (tanpa isian kecuali) -> pengecualian yang sudah ada dipertahankan.
        let kec = [];
        if (data.kecuali === undefined) kec = (typeof daftarDikecualikan_ === 'function') ? daftarDikecualikan_(D.ujian[ix]) : [];
        else {
          let ak = null; try { ak = JSON.parse(String(data.kecuali == null ? '[]' : data.kecuali)); } catch (e) { ak = null; }
          if (!Array.isArray(ak) || ak.length > 3000) return { ok: false, error: 'Daftar siswa dikecualikan tidak valid.' };
          kec = ak.map(x => String(x == null ? '' : x).trim().slice(0, 80)).filter(Boolean);
        }
        const dipilih_ = {}; unik.forEach(x => { dipilih_[x] = 1; });
        const kecUnik = []; kec.forEach(x => { if (!dipilih_[x] && kecUnik.indexOf(x) < 0) kecUnik.push(x); });   // satu siswa tidak bisa terpilih sekaligus dikecualikan
        kecUnik.forEach(x => simpanDaftar.push('~kecuali:' + x));
        D.ujian[ix].token_siswa = simpanDaftar.length ? JSON.stringify(simpanDaftar) : '';
        const kunci = data.kunciKelas === true || String(data.kunciKelas).toLowerCase() === 'true' || String(data.kunciKelas) === '1';
        if (kunci) D.ujian[ix].token_kelas = '[]';
        simpan();
        return { ok: true, siswa: D.ujian[ix].token_siswa, kelas: kunci ? '[]' : undefined };
      }
      case 'hapusUjian': {
        const idx = cariIdx(D.ujian, data.id);
        if (idx > -1) D.ujian.splice(idx, 1);
        simpan();
        return { ok: true };
      }
      case 'getDaftarUjian': {
        let list = clone(D.ujian);
        if (data.guruId) list = list.filter(u => u.guru_id === data.guruId);
        return { ok: true, data: list };
      }
      case 'getRekapNilai': {
        const sesiList = D.sesi.filter(s => s.ujian_id === data.ujianId && s.status !== 'berlangsung');
        const siswaMap = {}; D.siswa.forEach(s => siswaMap[s.id] = s);
        const rekap = sesiList.map(s => {
          const siswa = siswaMap[s.siswa_id] || {};
          return { sesiId: s.id, siswaId: s.siswa_id, nama: siswa.nama || '(tidak dikenal)', kelas: siswa.kelas || '-', nilai: s.nilai, ...(u => u && String(u.kkm_aktif) === 'false' ? { lulus: '', kkmMati: true } : { lulus: s.lulus })(D.ujian.find(u => u.id === s.ujian_id)), pelanggaran: s.pelanggaran, mulai: s.mulai, selesai: s.selesai, status: s.status, cepat: (() => { try { return s.cepat_json ? JSON.parse(s.cepat_json) : null; } catch (e) { return null; } })(), blokirAkun: (() => { const ibR = infoBlokirLokal(siswa); return ibR.aktif ? { a: String(ibR.alasan || '').slice(0, 500), t: ibR.sejak || '', j: siswa.blokir_massal === 'manual' ? 'manual' : (siswa.blokir_massal === 'cepat' ? 'cepat' : '') } : undefined; })(), riwayatBlokir: (() => { let rb = []; try { rb = JSON.parse(siswa.blokir_riwayat || '[]'); } catch (e) { rb = []; } rb = Array.isArray(rb) ? rb.filter(z => z && z.a === 'blokir') : []; return rb.length ? { n: rb.length, t: rb[rb.length - 1].t || '' } : undefined; })() };
        });
        rekap.forEach(r => { r.bukti = (D.buktiOrek || []).filter(b => b.sesi_id === r.sesiId).map(fotoBuktiLokal); });
        return { ok: true, data: rekap, buktiMode: modeBuktiLokal(D.ujian.find(u => u.id === data.ujianId)) };
      }
      // Menghitung ULANG nilai SEMUA sesi yang sudah selesai/diblokir di satu
      // ujian, memakai jawaban yang SUDAH TERSIMPAN (tidak diubah) tapi lewat
      // logika penilaian TERBARU (mis. setelah perbaikan bug opsi teracak).
      // Guru dari Portal Guru -> Rekap Nilai -> tombol "Hitung Ulang Nilai".
      // Hanya menulis ulang kolom nilai/lulus kalau memang BERUBAH, supaya
      // tetap aman dipanggil berkali-kali tanpa efek samping tambahan.
      case 'hitungUlangNilaiUjian': {
        const sesiList = D.sesi.filter(s => s.ujian_id === data.ujianId && s.status !== 'berlangsung');
        let totalBerubah = 0;
        sesiList.forEach(sesi => {
          let jawaban = {}; try { jawaban = JSON.parse(sesi.jawaban_json || '{}'); } catch (e) {}
          const hasil = hitungNilaiDariJawaban_(D, sesi, jawaban);
          if (Number(sesi.nilai) !== Number(hasil.nilai) || String(sesi.lulus) !== String(hasil.lulus)) {
            sesi.nilai = hasil.nilai;
            sesi.lulus = hasil.lulus;
            totalBerubah++;
          }
        });
        simpan();
        return { ok: true, totalDiperiksa: sesiList.length, totalBerubah };
      }
      case 'getPortalSiswa': {
        const siswaMap = {}; D.siswa.forEach(x => { siswaMap[x.id] = x; });
        if (!data.siswaId || !siswaMap[data.siswaId]) return { ok: false, error: 'Akun siswa tidak dikenali.' };
        const ujianMap = {}; D.ujian.forEach(x => { ujianMap[x.id] = x; });
        // v43z189: siswa yang dikecualikan guru tidak ikut peringkat (riwayat & nilai asli tetap).
        const lbKecualiPS = D.config.lbKecuali || {};
        const petaFb = new Map((D.survei || []).map(x => [x.sesi_id, x]));
        const sesiFinal = D.sesi.filter(s => !(data.siswaId && fbTunggu_(D, s, petaFb)) && s.status === 'selesai' && s.nilai !== '' && s.nilai !== null && s.nilai !== undefined && !isNaN(Number(s.nilai)) && !lbKecualiPS[String(s.siswa_id)]);
        return clone({ ok: true, feedbackTertunda: D.sesi.filter(s => String(s.siswa_id) === String(data.siswaId) && fbTunggu_(D, s) && fbAdaSurvei_(D, s)).map(s => s.id), surveiTertunda: D.sesi.filter(s => String(s.siswa_id) === String(data.siswaId) && fbTunggu_(D, s) && !fbAdaSurvei_(D, s)).map(s => { const u = ujianMap[s.ujian_id]; return { sesiId: s.id, ujianId: s.ujian_id, judul: u.judul, antiCurang: antiCurangUjian_(u) }; }), riwayat: ptSusunRiwayat_(D.sesi.filter(s => !(String(s.siswa_id) === String(data.siswaId) && fbTunggu_(D, s))), ujianMap, siswaMap, data.siswaId), lb: ptTambahFotoLb_(ptHitungLeaderboard_(sesiFinal, ujianMap, siswaMap, data.siswaId), siswaMap), kecuali: lbKecualiPS[String(data.siswaId)] ? { waktu: lbKecualiPS[String(data.siswaId)].waktu || '' } : null });
      }
      // v43z217: foto/karakter siswa untuk leaderboard (maks. 12 id per permintaan; hanya thumbnail kecil)
      case 'getFotoLeaderboard': {
        const ids = Array.isArray(data.ids) ? data.ids.slice(0, 12).map(String) : [];
        const peta = {}; D.siswa.forEach(x => { peta[String(x.id)] = x; });
        const foto = {}; ids.forEach(id => { const s = peta[id]; if (s) foto[id] = { f: s.foto ? String(s.foto) : '' }; });
        return { ok: true, foto: foto };
      }
      // ANALISIS MATERI (per topik) -- setara actionGetAnalisisMateri_ di Code.gs (bentuk data sama persis).
      case 'getAnalisisMateri': {
        const modeSiswa = !!data.siswaId;
        const ujianPeta = {};
        if (modeSiswa) D.ujian.forEach(u => { ujianPeta[u.id] = u; });
        else {
          if (!data.guruId || !D.guru.some(g => String(g.id) === String(data.guruId))) return { ok: false, error: 'Akun guru tidak dikenali.' };
          D.ujian.forEach(u => {
            if (String(u.guru_id) !== String(data.guruId)) return;
            if (data.ujianId && String(u.id) !== String(data.ujianId)) return;
            ujianPeta[u.id] = u;
          });
        }
        const soalMap = {}; D.bankSoal.forEach(x => { soalMap[x.id] = x; });
        const siswaMap = {}; D.siswa.forEach(x => { siswaMap[x.id] = x; });
        const kode = (so, jwb, idxOrder) => {
          const bobot = Number(so.bobot) || 0;
          const kosong = jwb === undefined || jwb === null || jwb === '' || (Array.isArray(jwb) && jwb.length === 0) ||
            (so.tipe === 'menjodohkan' && (typeof jwb !== 'object' || Object.keys(jwb).filter(k => jwb[k] !== '' && jwb[k] !== null && jwb[k] !== undefined).length === 0));
          if (kosong) return 'k';
          if (so.tipe === 'uraian') {
            const kc = parseKunciJson_(so.kunci_json);
            const kk = (kc && Array.isArray(kc.kataKunci)) ? kc.kataKunci.filter(x => String(x).trim()) : [];
            if (!kk.length) return 'm';
          }
          const skor = skorSoal(so, jwb, idxOrder);
          if (bobot > 0 && skor >= bobot - 0.001) return 'b';
          if (skor > 0) return 'p';
          return 's';
        };
        const ujianKeluar = {}, disembunyikan = {}, sesiKeluar = [];
        fbSesi_(D, data.siswaId).forEach(sesi => {
          if (modeSiswa ? String(sesi.siswa_id) !== String(data.siswaId) : !ujianPeta[sesi.ujian_id]) return;
          if (sesi.status === 'berlangsung' || sesi.status === 'diblokir') return;
          const u = ujianPeta[sesi.ujian_id]; if (!u) return;
          if (modeSiswa && String(u.tampil_detail).toLowerCase() === 'false') { disembunyikan[u.id] = { judul: u.judul, kategori: u.kategori || '' }; return; }
          if (!ujianKeluar[u.id]) {
            const ids = String(u.soal_ids || '').split(',').filter(Boolean);
            ujianKeluar[u.id] = { id: u.id, judul: u.judul, kategori: u.kategori || '', subkategori: u.subkategori || '', _ids: ids,
              soal: ids.map(sid => { const so = soalMap[sid]; return so ? { id: sid, t: String(so.topik || '').trim(), s: String(so.subkategori || '').trim(), w: Number(so.bobot) || 0 } : { id: sid, t: '', s: '', w: 0, x: 1 }; }) };
          }
          const uk = ujianKeluar[u.id];
          let jawaban = {}; try { jawaban = JSON.parse(sesi.jawaban_json || '{}'); } catch (e) {}
          let urutan = {}; try { urutan = JSON.parse(sesi.urutan_json || '{}'); } catch (e) {}
          const opsiAcakMap = urutan.opsiAcak || {};
          let diberikan = null;
          if (Array.isArray(urutan.order) && urutan.order.length) { diberikan = {}; urutan.order.forEach(sid => { diberikan[sid] = true; }); }
          let r = '';
          uk._ids.forEach(sid => {
            const so = soalMap[sid];
            if (!so || (diberikan && !diberikan[sid])) { r += 'n'; return; }
            r += kode(so, jawaban[sid], opsiAcakMap[sid]);
          });
          const siswa = siswaMap[sesi.siswa_id] || {};
          const item = { id: sesi.id, u: u.id, si: sesi.siswa_id, nm: siswa.nama || '(tidak dikenal)', kl: siswa.kelas || '-', sl: sesi.selesai, nl: sesi.nilai, r };
          // v43z324: penanda untuk guru — sesi diblokir otomatis karena terlalu cepat yang belum disahkan (menunggu/ditolak)
          if (!modeSiswa) { try { const oc = sesi.cepat_json ? JSON.parse(sesi.cepat_json) : null; if (oc && oc.b && oc.kp !== 'sah') item.cp = oc.kp === 'tolak' ? 2 : 1; } catch (e) { /* abaikan */ } }
          if (modeSiswa) {
            const o = [];
            (Array.isArray(urutan.order) && urutan.order.length ? urutan.order : uk._ids).forEach(sid => { const ix = uk._ids.indexOf(sid); if (ix >= 0) o.push(ix); });
            item.o = o;
          }
          sesiKeluar.push(item);
        });
        return { ok: true, ujian: Object.keys(ujianKeluar).map(k => { const x = ujianKeluar[k]; delete x._ids; return x; }), sesi: sesiKeluar, tersembunyi: Object.keys(disembunyikan).map(k => disembunyikan[k]), cpDidukung: !modeSiswa /* v43z330: penanda bahwa server memahami penanda cp (v43z324+) */ };
      }
      case 'getAnalisisSoal': {
        const ujian = D.ujian.find(u => u.id === data.ujianId);
        if (!ujian) return { ok: false, error: 'Ujian tidak ditemukan.' };
        const soalIds = String(ujian.soal_ids || '').split(',').filter(Boolean);
        const soalMap = {}; D.bankSoal.forEach(s => soalMap[s.id] = s);
        const siswaMap = {}; D.siswa.forEach(s => siswaMap[s.id] = s);
        // v43z327: guru dapat mengabaikan sesi yang ditinjau (diblokir terlalu cepat & belum disahkan) lewat data.abaikanCepat
        const cpAS_ = (s) => { try { const oc = s.cepat_json ? JSON.parse(s.cepat_json) : null; return (oc && oc.b && oc.kp !== 'sah') ? (oc.kp === 'tolak' ? 2 : 1) : 0; } catch (e) { return 0; } };
        const sesiSemuaAS = D.sesi.filter(s => s.ujian_id === data.ujianId && s.status !== 'berlangsung');
        const abaikanAS = !data.siswaId && (data.abaikanCepat === true || data.abaikanCepat === 'true' || data.abaikanCepat === 1 || data.abaikanCepat === '1');
        const nCepatAS = data.siswaId ? 0 : sesiSemuaAS.filter(s => cpAS_(s)).length;
        const sesiList = abaikanAS ? sesiSemuaAS.filter(s => !cpAS_(s)) : sesiSemuaAS;
        const totalPeserta = sesiList.length;

        const agregat = {};
        soalIds.forEach(sid => { agregat[sid] = { benar: 0, sebagian: 0, salah: 0, kosong: 0 }; });

        const jawabanSiswa = sesiList.map(sesi => {
          const siswa = siswaMap[sesi.siswa_id] || {};
          let jawaban = {}; try { jawaban = JSON.parse(sesi.jawaban_json || '{}'); } catch (e) {}
          let urutanSesi = {}; try { urutanSesi = JSON.parse(sesi.urutan_json || '{}'); } catch (e) {}
          const opsiAcakMap = urutanSesi.opsiAcak || {};
          const detail = {};
          soalIds.forEach(sid => {
            const soal = soalMap[sid];
            if (!soal) { detail[sid] = 'na'; return; }
            const jwb = jawaban[sid];
            const kosong = (jwb === undefined || jwb === null || jwb === '' || (Array.isArray(jwb) && jwb.length === 0));
            if (kosong) { detail[sid] = 'kosong'; agregat[sid].kosong++; return; }
            const bobot = Number(soal.bobot) || 0;
            const skor = skorSoal(soal, jwb, opsiAcakMap[sid]);
            let status;
            if (bobot > 0 && skor >= bobot - 0.001) { status = 'benar'; agregat[sid].benar++; }
            else if (skor > 0) { status = 'sebagian'; agregat[sid].sebagian++; }
            else { status = 'salah'; agregat[sid].salah++; }
            detail[sid] = status;
          });
          return { siswaId: sesi.siswa_id, nama: siswa.nama || '(tidak dikenal)', kelas: siswa.kelas || '-', nilai: sesi.nilai, lulus: sesi.lulus, jawabanDetail: detail, cp: (!data.siswaId && cpAS_(sesi)) || undefined };
        });

        const analisisSoal = soalIds.map((sid, i) => {
          const soal = soalMap[sid];
          const agg = agregat[sid];
          const persenBenar = totalPeserta > 0 ? Math.round((agg.benar / totalPeserta) * 1000) / 10 : 0;
          let kesulitanOtomatis;
          if (totalPeserta === 0) kesulitanOtomatis = '-';
          else if (persenBenar >= 70) kesulitanOtomatis = 'mudah';
          else if (persenBenar >= 40) kesulitanOtomatis = 'sedang';
          else kesulitanOtomatis = 'sulit';
          return {
            soalId: sid, nomor: i + 1,
            pertanyaan: soal ? soal.pertanyaan : '(soal ini sudah dihapus dari Bank Soal)',
            tipe: soal ? soal.tipe : '-',
            tingkatKesulitanGuru: soal ? (soal.tingkat_kesulitan || 'sedang') : '-',
            bobot: soal ? (Number(soal.bobot) || 0) : 0,
            jumlahBenar: agg.benar, jumlahSebagianBenar: agg.sebagian, jumlahSalah: agg.salah, jumlahKosong: agg.kosong,
            persenBenar, kesulitanOtomatis
          };
        });

        return { ok: true, totalPeserta, soal: analisisSoal, siswa: jawabanSiswa, nCepat: nCepatAS, abaikanCepat: abaikanAS };
      }
      case 'getLogPelanggaran': {
        let logs = clone(D.log);
        if (data.sesiId) { // kronologi satu siswa (Detail Pelanggaran)
          logs = logs.filter(l => String(l.sesi_id) === String(data.sesiId)).sort((a, b) => new Date(a.waktu) - new Date(b.waktu));
          return { ok: true, data: logs.map(l => ({ waktu: l.waktu, jenis: l.jenis, detail: l.detail || '' })) };
        }
        if (data.ujianId) logs = logs.filter(l => l.ujian_id === data.ujianId);
        return { ok: true, data: logs };
      }
      case 'resetDevice': {
        const s = D.siswa.find(x => x.id === data.siswaId);
        if (s) { s.device_id = ''; s.last_ping = ''; simpan(); }
        return { ok: true };
      }
      case 'resetDeviceKelas': {
        const kelas = String(data.kelas || '').trim();
        let count = 0;
        D.siswa.forEach(s => {
          if (kelas && String(s.kelas || '').trim() !== kelas) return;
          if (s.device_id) count++;
          s.device_id = ''; s.last_ping = '';
        });
        simpan();
        return { ok: true, count };
      }
      case 'getPemantauanUjian': {
        const ujian = D.ujian.find(u => u.id === data.ujianId);
        if (!ujian) return { ok: false, error: 'Ujian tidak ditemukan.' };
        const siswaMap = {}; D.siswa.forEach(s => siswaMap[s.id] = s);
        const durasiMs = (Number(ujian.durasi_menit) || 0) * 60000;
        const now = new Date();
        const hasil = D.sesi.filter(s => s.ujian_id === data.ujianId).map(s => {
          const siswa = siswaMap[s.siswa_id] || {};
          let urutan = {}; try { urutan = JSON.parse(s.urutan_json || '{}'); } catch (e) {}
          const totalSoal = (urutan.order || []).length;
          let jawaban = {}; try { jawaban = JSON.parse(s.jawaban_json || '{}'); } catch (e) {}
          const terjawab = Object.keys(jawaban).filter(k => {
            const v = jawaban[k];
            return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);
          }).length;
          let sisaDetik = null;
          if (s.status === 'berlangsung' && s.mulai) {
            const tambahanMs = (Number(s.tambahan_detik) || 0) * 1000;
            const sisaMs = durasiMs + tambahanMs - (now - new Date(s.mulai));
            sisaDetik = Math.max(Math.floor(sisaMs / 1000), 0);
          }
          return {
            sesiId: s.id, siswaId: s.siswa_id, nama: siswa.nama || '(tidak dikenal)', kelas: siswa.kelas || '-',
            status: s.status, pelanggaran: Number(s.pelanggaran) || 0,
            terjawab, totalSoal, sisaDetik, tambahanDetik: Number(s.tambahan_detik) || 0,
            mulai: s.mulai, selesai: s.selesai, nilai: s.nilai, lulus: s.lulus
          };
        });
        return { ok: true, data: hasil, maxPelanggaran: Number(ujian.max_pelanggaran) || 999 };
      }
      case 'pemantauanTambahWaktu': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        sesi.tambahan_detik = (Number(sesi.tambahan_detik) || 0) + (Number(data.menit) || 0) * 60;
        simpan();
        return { ok: true, tambahanDetik: sesi.tambahan_detik };
      }
      case 'pemantauanForceFinish': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (sesi.status === 'selesai') return { ok: true, sudahSelesai: true, nilai: sesi.nilai, lulus: sesi.lulus };
        const jawaban = JSON.parse(sesi.jawaban_json || '{}');
        const hasil = hitungDanSelesaikanSesi(D, sesi, jawaban, 'selesai');
        return { ok: true, nilai: hasil.nilai, lulus: hasil.lulus };
      }
      case 'pemantauanHapusPelanggaran': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        sesi.pelanggaran = 0;
        if (sesi.status === 'diblokir') { sesi.status = 'berlangsung'; sesi.selesai = ''; sesi.nilai = ''; sesi.lulus = ''; }
        simpan();
        return { ok: true, status: sesi.status };
      }
      case 'hapusNilaiSiswa': {
        const ids = new Set(JSON.parse(data.sesiIds || '[]').map(String));
        D.sesi = D.sesi.filter(x => !ids.has(String(x.id)));
        D.buktiOrek = (D.buktiOrek || []).filter(b => !ids.has(String(b.sesi_id))); // foto bukti ikut dibersihkan
        D.survei = (D.survei || []).filter(x => !ids.has(String(x.sesi_id))); // hasil survei ikut dibersihkan
        if (Array.isArray(D.log)) D.log = D.log.filter(l => !ids.has(String(l.sesi_id)));
        simpan();
        return { ok: true, count: ids.size };
      }
      case 'pemantauanReset': {
        const idx = cariIdx(D.sesi, data.sesiId);
        if (idx > -1) D.sesi.splice(idx, 1);
        D.survei = (D.survei || []).filter(x => String(x.sesi_id) !== String(data.sesiId));
        simpan();
        return { ok: true };
      }
      case 'importSiswa': {
        const list = JSON.parse(data.siswaList);
        list.forEach(s => { s.id = genId('SW'); s.device_id = ''; s.last_ping = ''; D.siswa.push(s); });
        simpan();
        return { ok: true, count: list.length };
      }
      case 'getDaftarSiswa': {
        const sudahIkutSet = new Set(D.sesi.map(x => String(x.siswa_id)));
        // v43z276: judul ujian tertunda (penyebab blokir / wajib dikerjakan dulu) untuk label di daftar siswa
        const judulUjianById_ = id => { const u = id ? D.ujian.find(x => String(x.id) === String(id)) : null; return u ? String(u.judul || 'tanpa judul') : ''; };
        const wajibSiswa_ = s => ujianTertundaDaftar_(s.id);
        let list = D.siswa.map(s => ({
          id: s.id, username: s.username, password: s.password, nama: s.nama, kelas: s.kelas,
          nisn: String(s.nisn || ''), jenis_kelamin: s.jenis_kelamin || '', tempat_lahir: s.tempat_lahir || '', tanggal_lahir: s.tanggal_lahir || '',
          online: !!s.device_id, deviceId: s.device_id || '', lastPing: s.last_ping || '',
          blokir: infoBlokirLokal(s).aktif, blokirAlasan: s.blokir_alasan || '', blokirSejak: s.blokir_sejak || '',
          blokirMassal: infoBlokirLokal(s).aktif && (s.blokir_massal === 'ya' || s.blokir_alasan === ALASAN_TIDAK_IKUT),
          blokirJenis: infoBlokirLokal(s).aktif && s.blokir_massal === 'cepat' ? 'cepat' : '',   // v43z295
          nonaktif: infoNonaktifLokal(s).aktif, nonaktifAlasan: s.nonaktif_alasan || '', nonaktifSejak: s.nonaktif_sejak || '', pernahIkut: sudahIkutSet.has(String(s.id)),
          blokirUjian: infoBlokirLokal(s).aktif ? String(s.blokir_ujian || '') : '', // ID ujian penyebab blokir (diisi jendela Belum Mengerjakan)
          blokirUjianJudul: infoBlokirLokal(s).aktif ? judulUjianById_(s.blokir_ujian) : '',
          wajibUjianJudul: infoBlokirLokal(s).aktif ? '' : wajibSiswa_(s).map(u => String(u.judul || 'tanpa judul')).join(', '),
          wajibUjianTerkunci: infoBlokirLokal(s).aktif ? false : wajibSiswa_(s).some(u => ujianTertundaTerkunci_(u, s.id)),
          foto: s.foto || '', fotoUrl: '', fotoWaktu: s.foto_waktu || '',
          loginPertama: s.login_pertama || '', pernahLogin: !!(s.login_pertama || s.login_ditolak || s.device_id || s.last_ping || s.foto || s.foto_file_id || sudahIkutSet.has(String(s.id)))   // v43z349
        }));
        if (data.kelas) list = list.filter(s => s.kelas === data.kelas);
        return { ok: true, data: list, sampah: daftarSampah_(D).length };
      }
      case 'blokirSiswa': {
        const s = D.siswa.find(x => x.id === data.siswaId);
        if (!s) return { ok: false, error: 'Siswa tidak ditemukan.' };
        const aktif = data.aktif === true || String(data.aktif).toLowerCase() === 'true';
        if (!aktif && String(s.blokir_ujian || '').trim()) { const dft = String(s.wajib_ujian || '').split(',').map(x => x.trim()).filter(Boolean); const baru = String(s.blokir_ujian).trim(); if (dft.indexOf(baru) < 0) dft.push(baru); s.wajib_ujian = dft.join(','); }   // v43z275: ujian penyebab blokir wajib dikerjakan dulu sebelum ujian yang lebih baru
        s.blokir = aktif ? 'ya' : '';
        s.blokir_alasan = aktif ? String(data.alasan || '').trim().slice(0, 5000) : '';
        s.blokir_sejak = aktif ? new Date().toISOString() : '';
        s.blokir_massal = '';
        s.blokir_ujian = aktif ? String(data.ujianId || '').trim().slice(0, 100) : '';
        catatBlokir_(s, aktif ? 'blokir' : 'buka', s.blokir_alasan, namaGuru_(D, data.guruId), 'umum');   // v43z449
        if (!aktif) {   // v43z449: membuka blokir akun juga mencabut PENAHANAN nilai karena blokir manual yang masih menunggu keputusan (keputusan "Tidak Dihitung" tetap dihormati)
          let adaTahan = false;
          D.sesi.forEach(x => { if (String(x.siswa_id) !== String(s.id)) return; let c = null; try { c = x.cepat_json ? JSON.parse(x.cepat_json) : null; } catch (e) { c = null; } if (c && c.b && c.man && c.kp !== 'sah' && c.kp !== 'tolak') { c.kp = 'sah'; x.cepat_json = JSON.stringify(c); adaTahan = true; } });
          if (adaTahan) {
            const masihT = D.sesi.some(x => { if (String(x.siswa_id) !== String(s.id)) return false; let c = null; try { c = x.cepat_json ? JSON.parse(x.cepat_json) : null; } catch (e) { c = null; } return !!(c && c.b && c.kp !== 'sah'); });
            const pkU = Object.assign({}, D.config.lbKecuali || {}), eU = pkU[String(s.id)];
            if (!masihT && eU && (eU.otomatis || /blokir manual/.test(String(eU.catatan || '')))) { delete pkU[String(s.id)]; D.config.lbKecuali = pkU; }
          }
        }
        simpan();
        return { ok: true, aktif };
      }
      case 'getUjianTertunda': {   // v43z277: siswa melihat ujian yang wajib dikerjakan dulu (peringatan di layar token)
        if (!data.siswaId || !D.siswa.find(x => x.id === data.siswaId)) return { ok: false, error: 'Akun siswa tidak dikenali.' };
        return { ok: true, daftar: ujianTertundaDaftar_(data.siswaId).map(u => String(u.judul || 'tanpa judul')) };
      }
      case 'blokirManual': {   // v43z448: guru memblokir akun siswa yang dicurigai curang. Alasan WAJIB (dicek server); nilai bisa ditahan sampai guru memutuskan.
        const swM = D.siswa.find(x => String(x.id) === String(data.siswaId));
        if (!swM) return { ok: false, error: 'Siswa tidak ditemukan.' };
        const alasanM = String(data.alasan == null ? '' : data.alasan).trim().slice(0, 500);
        if (alasanM.length < 3) return { ok: false, error: 'Alasan blokir wajib diisi.' };
        const ibM = infoBlokirLokal(swM);
        if (ibM.aktif) return { ok: false, sudahDiblokir: true, alasan: ibM.alasan, sejak: ibM.sejak, error: 'Akun siswa ini sudah diblokir.' };
        const sesiM = data.sesiId ? D.sesi.find(x => String(x.id) === String(data.sesiId) && String(x.siswa_id) === String(swM.id)) : null;
        if (data.sesiId && !sesiM) return { ok: false, error: 'Sesi siswa tidak ditemukan.' };
        const guruM = data.guruId ? D.guru.find(g => String(g.id) === String(data.guruId)) : null;
        const sekarangM = new Date().toISOString();
        const benar_ = (v) => v === true || String(v).toLowerCase() === 'true';
        // v43z449: blokir saja TIDAK menghentikan ujian yang sedang berjalan (siswa tetap bisa menyelesaikannya). Opsi "hentikan": sesi dikumpulkan sekarang dengan jawaban terakhir yang tersimpan.
        let hentikanM = false, hentikanGagal = '';
        if (sesiM && sesiM.status === 'berlangsung' && benar_(data.hentikan)) {
          if (isiSesiRusak_(sesiM)) hentikanGagal = 'Data jawaban sesi ini rusak sehingga ujian tidak bisa dihentikan otomatis. Akun tetap diblokir.';
          else { hitungDanSelesaikanSesi(D, sesiM, bacaObjek_(sesiM.jawaban_json), 'selesai'); hentikanM = true; }
        }
        const tahanM = !!sesiM && sesiM.status !== 'berlangsung' && benar_(data.tahanNilai);
        swM.blokir = 'ya'; swM.blokir_alasan = alasanM; swM.blokir_sejak = sekarangM; swM.blokir_massal = 'manual'; swM.blokir_ujian = '';
        catatBlokir_(swM, 'blokir', alasanM, guruM ? String(guruM.nama || '') : '', 'manual');   // v43z449
        if (tahanM) {   // nilai tetap tersimpan; tidak dihitung di rata-rata/peringkat sampai guru memutuskan (mekanisme yang sama dengan blokir terlalu cepat)
          let ocM = null; try { ocM = sesiM.cepat_json ? JSON.parse(sesiM.cepat_json) : null; } catch (e) { ocM = null; }
          if (!ocM || typeof ocM !== 'object') ocM = { v: 1, w: 0, t: 0, r: 0, n: 0, k: 0, m: 0, d: 0, a: [], no: [], nd: 1 };
          ocM.b = 1; ocM.man = 1; ocM.ma = alasanM; ocM.mw = sekarangM; ocM.mo = guruM ? String(guruM.nama || '').slice(0, 80) : '';
          delete ocM.kp;
          sesiM.cepat_json = JSON.stringify(ocM);
          const pkM = Object.assign({}, D.config.lbKecuali || {});
          if (!pkM[String(swM.id)]) { pkM[String(swM.id)] = { alasan: 'Terdeteksi curang', catatan: 'Diblokir manual oleh guru (menunggu keputusan guru)', waktu: sekarangM, nama: swM.nama || '', kelas: swM.kelas || '', otomatis: true }; D.config.lbKecuali = pkM; }
        }
        simpan();
        return { ok: true, tahan: tahanM, hentikan: hentikanM, hentikanGagal };
      }
      case 'lepasWajibUjian': {   // v43z276: guru melepas kewajiban "kerjakan ujian tertunda dulu" untuk satu siswa
        const s = D.siswa.find(x => x.id === data.siswaId);
        if (!s) return { ok: false, error: 'Siswa tidak ditemukan.' };
        s.wajib_ujian = '';
        simpan();
        return { ok: true };
      }
      case 'nonaktifkanSiswa': {
        // Nonaktifkan / aktifkan kembali / ubah alasan. Menonaktifkan HANYA untuk siswa yang belum punya sesi ujian sama sekali.
        const aktifkan = data.aktif === false || String(data.aktif).toLowerCase() === 'false';
        let ids = null; try { ids = JSON.parse(String(data.siswaIds == null ? '[]' : data.siswaIds)); } catch (e) { ids = null; }
        if (!Array.isArray(ids) || !ids.length || ids.length > 3000) return { ok: false, error: 'Daftar siswa tidak valid.' };
        const pilih = new Set(ids.map(String));
        const pernah = new Set(D.sesi.map(x => String(x.siswa_id)));
        const alasan = String(data.alasan == null ? '' : data.alasan).trim().slice(0, 500);
        const sekarang = new Date().toISOString();
        const ditolak = []; let count = 0;
        // v43z192: mode "tidak ikut salah satu ujian". Bila `ujianIds` (JSON array id ujian) dikirim, siswa boleh dinonaktifkan jika di SALAH SATU
        // ujian itu ia termasuk sasaran tetapi belum punya sesi, dan ia TIDAK sedang mengerjakan ujian apa pun. Tanpa `ujianIds`: aturan lama
        // (hanya siswa yang sama sekali belum punya sesi) tetap berlaku persis seperti sebelumnya.
        let ujianPilih = null;
        if (!aktifkan && data.ujianIds != null && String(data.ujianIds).trim() !== '') {
          let arr = null; try { arr = JSON.parse(String(data.ujianIds)); } catch (e) { arr = null; }
          if (!Array.isArray(arr) || !arr.length || arr.length > 200) return { ok: false, error: 'Daftar ujian tidak valid.' };
          const idUjian = new Set(arr.map(String));
          ujianPilih = D.ujian.filter(u => idUjian.has(String(u.id)));
          if (!ujianPilih.length) return { ok: false, error: 'Ujian yang dipilih tidak ditemukan.' };
        }
        const tolakUjian_ = (s) => {
          const sesiS = D.sesi.filter(x => String(x.siswa_id) === String(s.id));
          if (sesiS.some(x => x.status === 'berlangsung')) return 'sedang mengerjakan ujian';
          const sudah = new Set(sesiS.map(x => String(x.ujian_id)));
          const luput = ujianPilih.some(u => {
            if (sudah.has(String(u.id))) return false;
            if (siswaDikecualikan_(u, s.id)) return false;   // v43z283: dikecualikan = bukan sasaran ujian itu
            const aktifK = kelasAktifUjian_(u);   // null = semua kelas
            return aktifK === null || aktifK.indexOf(normKelas_(s.kelas)) >= 0 || siswaTerdaftarKhusus_(u, s.id);
          });
          return luput ? '' : 'sudah mengikuti semua ujian yang dipilih (atau bukan sasaran ujian itu)';
        };
        D.siswa.forEach(s => {
          if (!pilih.has(String(s.id))) return;
          if (aktifkan) { s.nonaktif = ''; s.nonaktif_alasan = ''; s.nonaktif_sejak = ''; count++; return; }
          if (ujianPilih) { const tolak = tolakUjian_(s); if (tolak) { ditolak.push({ id: s.id, nama: s.nama, alasan: tolak }); return; } }
          else if (pernah.has(String(s.id)) && String(s.nonaktif || '').toLowerCase() !== 'ya') { ditolak.push({ id: s.id, nama: s.nama, alasan: 'sudah pernah mengikuti ujian' }); return; }   // v43z192: akun yang SUDAH nonaktif boleh ubah alasan
          if (String(s.nonaktif || '').toLowerCase() !== 'ya') s.nonaktif_sejak = sekarang;   // mengubah alasan tidak menggeser tanggal
          s.nonaktif = 'ya'; s.nonaktif_alasan = alasan || ALASAN_NONAKTIF_BAWAAN;
          s.device_id = ''; s.last_ping = '';                                                  // lepas sesi login yang mungkin masih tersisa
          count++;
        });
        simpan();
        return { ok: true, count, ditolak };
      }
      // ---- v43z349 — SAMPAH SISWA ----
      case 'getSampahSiswa': {
        const lst = daftarSampah_(D);
        return { ok: true, data: lst.map(s => ({
          id: s.id, username: s.username, nama: s.nama, kelas: s.kelas, nisn: String(s.nisn || ''),
          nonaktif: infoNonaktifLokal(s).aktif, blokir: infoBlokirLokal(s).aktif,
          sampahSejak: s.sampah_sejak || '', sampahAlasan: s.sampah_alasan || ''
        })) };
      }
      case 'sampahSiswa': {
        const ids = idsSampah_(data.siswaIds); if (!ids) return { ok: false, error: 'Daftar siswa tidak valid.' };
        const pilih = new Set(ids), pernah = new Set(D.sesi.map(x => String(x.siswa_id)));
        const alasan = String(data.alasan == null ? '' : data.alasan).trim().slice(0, 300), sekarang = new Date().toISOString();
        const ditolak = [], pindah = [];
        D.siswa.forEach(s => {
          if (!pilih.has(String(s.id))) return;
          if (pernah.has(String(s.id))) { ditolak.push({ id: s.id, nama: s.nama, alasan: 'sudah punya riwayat ujian (nilainya masih tampil di Rekap Nilai)' }); return; }
          pindah.push(s);
        });
        if (pindah.length) {
          const idPindah = new Set(pindah.map(s => String(s.id)));
          const baru = pindah.map(s => Object.assign({}, s, { device_id: '', last_ping: '', sampah_sejak: sekarang, sampah_alasan: alasan }));
          D.siswa = D.siswa.filter(s => !idPindah.has(String(s.id)));
          D.config.sampahSiswa = daftarSampah_(D).filter(x => !idPindah.has(String(x.id))).concat(baru);
          simpan();
        }
        return { ok: true, count: pindah.length, ditolak };
      }
      case 'kembalikanSiswa': {
        const lst = daftarSampah_(D);
        const semua = data.semua === true || String(data.semua).toLowerCase() === 'true';
        let pilih = null;
        if (!semua) { const ids = idsSampah_(data.siswaIds); if (!ids) return { ok: false, error: 'Daftar siswa tidak valid.' }; pilih = new Set(ids); }
        const norm = (v) => String(v == null ? '' : v).trim().toLowerCase();
        const dipakai = new Set(D.siswa.map(s => norm(s.username))), idAda = new Set(D.siswa.map(s => String(s.id)));
        const ditolak = [], pulih = [], sisa = [];
        lst.forEach(s => {
          if (pilih && !pilih.has(String(s.id))) { sisa.push(s); return; }
          if (idAda.has(String(s.id))) { ditolak.push({ id: s.id, nama: s.nama, alasan: 'akun dengan ID yang sama sudah ada' }); sisa.push(s); return; }
          if (dipakai.has(norm(s.username))) { ditolak.push({ id: s.id, nama: s.nama, alasan: 'username "' + s.username + '" sudah dipakai akun lain' }); sisa.push(s); return; }
          dipakai.add(norm(s.username)); idAda.add(String(s.id));
          const b = Object.assign({}, s); delete b.sampah_sejak; delete b.sampah_alasan; pulih.push(b);
        });
        if (pulih.length) { pulih.forEach(s => D.siswa.push(s)); D.config.sampahSiswa = sisa; simpan(); }
        return { ok: true, count: pulih.length, ditolak };
      }
      case 'hapusPermanenSiswa': {   // hanya untuk akun yang SUDAH ada di Sampah
        const lst = daftarSampah_(D);
        const semua = data.semua === true || String(data.semua).toLowerCase() === 'true';
        let pilih = null;
        if (!semua) { const ids = idsSampah_(data.siswaIds); if (!ids) return { ok: false, error: 'Daftar siswa tidak valid.' }; pilih = new Set(ids); }
        const sisa = lst.filter(s => pilih && !pilih.has(String(s.id)));
        const count = lst.length - sisa.length;
        if (count) { D.config.sampahSiswa = sisa; simpan(); }
        return { ok: true, count };
      }
      // ---- v43z351 — Naik Kelas / Arsip Kelas ikut memperbarui kelas akun di SAMPAH ----
      // perubahan = JSON [{dari, ke, id?, arsip?, bukaArsip?}]. Tanpa id: semua akun Sampah yang kelasnya = dari (dibandingkan dengan normKelas_) pindah ke "ke".
      // Dengan id: hanya akun itu dan hanya bila kelasnya SEKARANG = dari (dipakai Urungkan). Dihitung dari kelas saat ini sekaligus (tidak berantai).
      // arsip (teks alasan): akun yang belum diblokir ikut diblokir seperti akun aktif yang diarsipkan; bukaArsip: blokir buatan arsip ("[ARSIP]...") dibuka.
      case 'ubahKelasSampah': {
        let arr = null; try { arr = JSON.parse(String(data.perubahan == null ? '[]' : data.perubahan)); } catch (e) { arr = null; }
        if (!Array.isArray(arr) || !arr.length || arr.length > 3000) return { ok: false, error: 'Daftar perubahan kelas tidak valid.' };
        const butir = [];
        for (const x of arr) {
          const dari = String(x && x.dari != null ? x.dari : '').trim(), ke = String(x && x.ke != null ? x.ke : '').trim();
          if (!dari || !ke || ke.length > 60) return { ok: false, error: 'Nama kelas pada daftar perubahan tidak valid.' };
          butir.push({ dari: normKelas_(dari), ke, id: x.id == null ? '' : String(x.id), arsip: String(x.arsip == null ? '' : x.arsip).trim().slice(0, 300), buka: x.bukaArsip === true || x.bukaArsip === 'true' });
        }
        const sekarang = new Date().toISOString(), pindah = [];   // Mode Lokal: Sampah tetap di config.sampahSiswa (satu peramban, tanpa permintaan bersamaan)
        daftarSampah_(D).forEach(r => {
          const k = normKelas_(r.kelas);
          const b = butir.find(x => x.id && x.id === String(r.id) && x.dari === k) || butir.find(x => !x.id && x.dari === k);
          if (!b || normKelas_(b.ke) === k) return;
          pindah.push({ id: r.id, nama: r.nama, dari: String(r.kelas == null ? '' : r.kelas), ke: b.ke });
          r.kelas = b.ke;
          if (b.arsip && !infoBlokirLokal(r).aktif) { r.blokir = 'ya'; r.blokir_alasan = b.arsip; r.blokir_sejak = sekarang; r.blokir_massal = ''; }
          if (b.buka && infoBlokirLokal(r).aktif && String(r.blokir_alasan || '').indexOf('[ARSIP]') === 0) { r.blokir = ''; r.blokir_alasan = ''; r.blokir_sejak = ''; r.blokir_massal = ''; }
        });
        if (pindah.length) simpan();
        return { ok: true, count: pindah.length, data: pindah };
      }
      case 'hapusSiswaTidakAktif': {   // hapus PERMANEN dari daftar aktif; server memeriksa ulang bahwa akun memang tidak pernah aktif
        const ids = idsSampah_(data.siswaIds); if (!ids) return { ok: false, error: 'Daftar siswa tidak valid.' };
        const pilih = new Set(ids), pernah = new Set(D.sesi.map(x => String(x.siswa_id)));
        const ditolak = [], hapus = new Set();
        D.siswa.forEach(s => {
          if (!pilih.has(String(s.id))) return;
          if (!tidakPernahAktif_(s, pernah)) { ditolak.push({ id: s.id, nama: s.nama, alasan: pernah.has(String(s.id)) ? 'sudah pernah mengikuti ujian' : 'sudah pernah login / punya foto profil / sedang login' }); return; }
          hapus.add(String(s.id));
        });
        if (hapus.size) { D.siswa = D.siswa.filter(s => !hapus.has(String(s.id))); simpan(); }
        return { ok: true, count: hapus.size, ditolak };
      }
      case 'blokirTidakIkut': {
        const kelas = String(data.kelas || '').trim();
        const pernah = new Set(D.sesi.map(x => String(x.siswa_id)));
        let target = D.siswa.filter(s => (!kelas || String(s.kelas || '').trim() === kelas) && !pernah.has(String(s.id)) && String(s.blokir || '') !== 'ya' && String(s.nonaktif || '').toLowerCase() !== 'ya');
        if (!data.siswaIds) return { ok: true, data: target.map(s => ({ id: s.id, nama: s.nama, kelas: s.kelas })) };
        const pilih = new Set(JSON.parse(data.siswaIds).map(String));
        target = target.filter(s => pilih.has(String(s.id)));
        const alasanMassal = String(data.alasan || '').trim().slice(0, 5000) || ALASAN_TIDAK_IKUT;
        target.forEach(s => { s.blokir = 'ya'; s.blokir_alasan = alasanMassal; s.blokir_massal = 'ya'; s.blokir_ujian = ''; s.blokir_sejak = new Date().toISOString(); });
        simpan();
        return { ok: true, count: target.length };
      }
      case 'bukaBlokirTidakIkut': {
        const pilih = new Set(JSON.parse(data.siswaIds || '[]').map(String));
        const target = D.siswa.filter(s => pilih.has(String(s.id)) && s.blokir === 'ya' && (s.blokir_massal === 'ya' || s.blokir_alasan === ALASAN_TIDAK_IKUT));
        target.forEach(s => { s.blokir = ''; s.blokir_alasan = ''; s.blokir_sejak = ''; s.blokir_massal = ''; s.blokir_ujian = ''; });
        simpan();
        return { ok: true, count: target.length };
      }
      case 'updateSiswaBanyak': {   // v43z279: rapikan Tanggal Lahir per kelompok (hanya kolom tanggal_lahir yang boleh diubah)
        let daftar = null; try { daftar = JSON.parse(String(data.daftar == null ? '[]' : data.daftar)); } catch (e) { daftar = null; }
        if (!Array.isArray(daftar) || !daftar.length || daftar.length > 200) return { ok: false, error: 'Daftar siswa tidak valid.' };
        let diperbarui = 0;
        daftar.forEach(it => {
          const s = it && D.siswa.find(x => String(x.id) === String(it.id));
          if (!s || typeof it.tanggal_lahir !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(it.tanggal_lahir)) return;
          s.tanggal_lahir = it.tanggal_lahir; diperbarui++;
        });
        simpan();
        return { ok: true, diperbarui };
      }
      case 'updateSiswa': {
        const siswa = JSON.parse(data.siswa);
        const s = D.siswa.find(x => x.id === siswa.id);
        if (!s) return { ok: false, error: 'Siswa tidak ditemukan.' };
        Object.assign(s, siswa);
        simpan();
        return { ok: true };
      }
      case 'hapusSiswa': {
        D.siswa = D.siswa.filter(s => s.id !== data.id);
        simpan();
        return { ok: true };
      }
      case 'hapusKelas': {
        const kelas = String(data.kelas || '');
        if (!kelas) return { ok: false, error: 'Nama kelas tidak boleh kosong.' };
        const sebelum = D.siswa.length;
        D.siswa = D.siswa.filter(s => s.kelas !== kelas);
        // v43z352: akun di SAMPAH yang kelasnya sama ikut dihapus permanen (Mode Lokal: Sampah tetap di config.sampahSiswa).
        const sebelumSampah = daftarSampah_(D).length;
        D.config.sampahSiswa = daftarSampah_(D).filter(s => s.kelas !== kelas);
        simpan();
        return { ok: true, count: sebelum - D.siswa.length, countSampah: sebelumSampah - D.config.sampahSiswa.length };
      }
      case 'updateAkunGuru': {
        const g = D.guru.find(x => x.id === data.guruId);
        if (!g) return { ok: false, error: 'Akun guru tidak ditemukan.' };
        if (String(g.password) !== String(data.passwordLama || '')) return { ok: false, error: 'Password saat ini salah.' };
        const usernameBaru = String(data.username || '').trim();
        if (!usernameBaru) return { ok: false, error: 'Username tidak boleh kosong.' };
        const dipakaiGuruLain = D.guru.some(x => x.username === usernameBaru && x.id !== data.guruId);
        if (dipakaiGuruLain) return { ok: false, error: 'Username sudah dipakai akun guru lain.' };
        g.username = usernameBaru;
        g.nama = String(data.nama || g.nama);
        if (data.password) g.password = String(data.password);
        simpan();
        return { ok: true, user: { id: g.id, nama: g.nama, role: 'guru', username: g.username } };
      }
      case 'simpanTema': {
        const g = D.guru.find(x => x.id === data.guruId) || D.guru[0];
        if (g) { g.tema_json = data.tema; simpan(); }
        return { ok: true };
      }
      case 'getTema': {
        let g = D.guru.find(x => x.id === data.guruId) || D.guru[0];
        let tema = defaultTemaLocal();
        try { if (g && g.tema_json) tema = JSON.parse(g.tema_json); } catch (e) {}
        return { ok: true, tema };
      }
      case 'uploadGambar': {
        return { ok: true, url: `data:${data.mimeType};base64,${data.base64}` };
      }
      // ---- Foto profil siswa (Mode Lokal: hanya pratinjau 128 px, disimpan di perangkat ini) ----
      case 'uploadFotoProfil': {
        const sw = D.siswa.find(x => x.id === data.siswaId);
        if (!sw) return { ok: false, error: 'Akun siswa tidak ditemukan.' };
        const th = String(data.thumb || '');
        if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(th) || th.length > 30000) return { ok: false, error: 'Pratinjau foto tidak valid.' };
        const lama = { foto: sw.foto, foto_waktu: sw.foto_waktu };
        sw.foto = th; sw.foto_waktu = new Date().toISOString();
        if (!tulisSekarang()) { sw.foto = lama.foto; sw.foto_waktu = lama.foto_waktu; return { ok: false, error: 'Penyimpanan perangkat penuh, foto tidak tersimpan.' }; }
        return { ok: true, thumb: th, waktu: sw.foto_waktu };
      }
      case 'simpanKarakterProfil': {
        const sw = D.siswa.find(x => x.id === data.siswaId);
        if (!sw) return { ok: false, error: 'Akun siswa tidak ditemukan.' };
        const spk = String(data.karakter || '');
        if (!/^kar:[EF]:[^\s:<>"'`\\&]{1,40}:\d{1,3}:\d{1,2}$/.test(spk)) return { ok: false, error: 'Karakter tidak valid.' };
        const lamaK = { foto: sw.foto, foto_waktu: sw.foto_waktu };
        sw.foto = spk; sw.foto_waktu = new Date().toISOString();
        if (!tulisSekarang()) { sw.foto = lamaK.foto; sw.foto_waktu = lamaK.foto_waktu; return { ok: false, error: 'Penyimpanan perangkat penuh, karakter tidak tersimpan.' }; }
        return { ok: true, thumb: spk, waktu: sw.foto_waktu };
      }
      case 'hapusFotoProfil':
      case 'hapusFotoProfilGuru': {
        const sw = D.siswa.find(x => x.id === data.siswaId);
        if (sw) { delete sw.foto; delete sw.foto_waktu; simpan(); }
        return { ok: true };
      }
      // ---- Bukti orak-orik jawaban (Mode Lokal: foto disimpan di perangkat ini) ----
      case 'uploadBuktiOrek': {
        const sesi = D.sesi.find(x => x.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (String(sesi.siswa_id) !== String(data.siswaId)) return { ok: false, error: 'Sesi ini bukan milik Anda.' };
        if (sesi.status === 'berlangsung') return { ok: false, error: 'Selesaikan ujian dulu sebelum mengunggah bukti.' };
        if (!modeBuktiLokal(D.ujian.find(u => u.id === sesi.ujian_id))) return { ok: false, error: 'Unggah bukti orak-orik tidak diaktifkan untuk ujian ini.' };
        if (!/^image\/(jpeg|png|webp|gif)$/i.test(String(data.mimeType || ''))) return { ok: false, error: 'Format gambar tidak didukung.' };
        const b64 = String(data.base64 || '');
        if (!b64) return { ok: false, error: 'Data foto kosong.' };
        D.buktiOrek = D.buktiOrek || [];
        const ada = D.buktiOrek.filter(b => b.sesi_id === sesi.id);
        const dup = data.kunci ? ada.find(b => b.kunci === data.kunci) : null;
        if (dup) return Object.assign({ ok: true, jumlah: ada.length, ulang: true }, fotoBuktiLokal(dup));
        if (ada.length >= 10) return { ok: false, error: 'Maksimal 10 foto per ujian.' };
        const bytes = Math.floor(b64.length * 3 / 4) - ((b64.match(/=+$/) || [''])[0].length);
        const baris = { id: genId('BO'), sesi_id: sesi.id, siswa_id: sesi.siswa_id, ujian_id: sesi.ujian_id, kunci: data.kunci || '',
          nama: String(data.filename || 'bukti.jpg').slice(0, 120), bytes, waktu: new Date().toISOString(), url: `data:${data.mimeType};base64,${b64}` };
        D.buktiOrek.push(baris);
        if (!tulisSekarang()) { D.buktiOrek.pop(); return { ok: false, error: 'Penyimpanan perangkat penuh, foto tidak tersimpan. Hapus foto lain atau gunakan mode Server.' }; }
        return Object.assign({ ok: true, jumlah: ada.length + 1 }, fotoBuktiLokal(baris));
      }
      case 'getBuktiOrek': {
        const sesi = D.sesi.find(x => x.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (data.siswaId && String(sesi.siswa_id) !== String(data.siswaId)) return { ok: false, error: 'Sesi ini bukan milik Anda.' };
        return { ok: true, data: (D.buktiOrek || []).filter(b => b.sesi_id === sesi.id).map(fotoBuktiLokal), mode: modeBuktiLokal(D.ujian.find(u => u.id === sesi.ujian_id)) };
      }
      case 'hapusBuktiOrek': {
        const sesi = D.sesi.find(x => x.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (data.siswaId && String(sesi.siswa_id) !== String(data.siswaId)) return { ok: false, error: 'Sesi ini bukan milik Anda.' };
        D.buktiOrek = (D.buktiOrek || []).filter(b => !(b.id === data.id && b.sesi_id === sesi.id));
        simpan();
        return { ok: true, jumlah: D.buktiOrek.filter(b => b.sesi_id === sesi.id).length };
      }
      case 'simpanBranding': {
        D.config.namaAplikasi = String(data.namaAplikasi || '').trim();
        D.config.logoUrl = String(data.logoUrl || '');
        simpan();
        return { ok: true };
      }
      case 'getBranding': {
        const c = D.config || {};
        return { ok: true, branding: { namaAplikasi: c.namaAplikasi || '', logoUrl: c.logoUrl || '' } };
      }
      case 'cekToken': {
        const mtCek = infoPemeliharaan_();
        if (mtCek) {   // token ditolak selama aplikasi nonaktif, kecuali melanjutkan sesi yang MASIH berlangsung (supaya yang sedang ujian tidak terputus)
          const ujCek = pilihUjianByToken_(D.ujian, data.token);
          const lanjutCek = !!(ujCek && data.siswaId && D.sesi.find(s => s.ujian_id === ujCek.id && s.siswa_id === data.siswaId && s.status !== 'selesai' && s.status !== 'diblokir'));
          if (!lanjutCek || mtCek.paksa) return tolakPemeliharaan_(mtCek);
        }
        const sBlokirCek = data.siswaId ? D.siswa.find(x => x.id === data.siswaId) : null;
        if (sBlokirCek && infoNonaktifLokal(sBlokirCek).aktif) return { ok: false, error: pesanNonaktifLokal(infoNonaktifTampil_(sBlokirCek)) };
        if (sBlokirCek && infoBlokirLokal(sBlokirCek).aktif) return { ok: false, error: pesanBlokirLokal(infoBlokirLokal(sBlokirCek)) };
        const ujian = pilihUjianByToken_(D.ujian, data.token);
        if (!ujian) return { ok: false, error: 'Token ujian tidak ditemukan.' };
        if (siswaDikecualikan_(ujian, data.siswaId) && !D.sesi.find(s => s.ujian_id === ujian.id && s.siswa_id === data.siswaId && s.status !== 'selesai' && s.status !== 'diblokir')) return { ok: false, error: PESAN_DIKECUALIKAN_ };   // v43z283
        if (!D.sesi.find(s => s.ujian_id === ujian.id && s.siswa_id === data.siswaId && s.status !== 'selesai' && s.status !== 'diblokir')) { const tt = ujianTertundaLokal_(ujian, data.siswaId); if (!tt.ok) return { ok: false, error: tt.error, tertunda: true }; }   // v43z275
        if (!D.sesi.find(s => s.ujian_id === ujian.id && s.siswa_id === data.siswaId && s.status !== 'selesai' && s.status !== 'diblokir')) { const ur = urutanSimulasiLokal_(ujian, data.siswaId); if (!ur.ok) return { ok: false, error: ur.error }; }   // v43z281
        const now = new Date();
        let khusus = siswaDiaktifkanKhusus_(ujian, data.siswaId); // siswa terpilih: jadwal tidak berlaku (mis. ujian susulan)
        // Siswa terpilih yang SUDAH mengerjakan tetap boleh melanjutkan walau jadwal token siswanya berakhir di tengah ujian.
        if (!khusus && siswaTerdaftarKhusus_(ujian, data.siswaId)) khusus = !!D.sesi.find(s => s.ujian_id === ujian.id && s.siswa_id === data.siswaId && s.status !== 'selesai' && s.status !== 'diblokir');
        if (!khusus && ujian.mulai && now < new Date(ujian.mulai)) return { ok: false, error: 'Ujian belum dibuka.' };
        const batasTelat = ujian.selesai ? new Date(new Date(ujian.selesai).getTime() + (Number(ujian.toleransi_menit) || 0) * 60000) : null;
        if (!khusus && batasTelat && now > batasTelat) return { ok: false, error: 'Waktu akses ujian sudah berakhir.' };
        if (ujian.status !== 'aktif') return { ok: false, error: 'Ujian ini sedang tidak aktif.' };
        const lanjutan = !!D.sesi.find(s => s.ujian_id === ujian.id && s.siswa_id === data.siswaId && s.status !== 'selesai' && s.status !== 'diblokir');
        if (!lanjutan) { const iz = izinKelasLokal_(ujian, data.siswaId); if (!iz.ok) return { ok: false, error: iz.error }; }
        return { ok: true, ujian: { id: ujian.id, judul: ujian.judul, durasiMenit: ujian.durasi_menit, kategori: ujian.kategori, lanjutan } };
      }
      case 'mulaiUjian': {
        const mtMulai = infoPemeliharaan_();
        if (mtMulai && (mtMulai.paksa || !D.sesi.find(s => s.ujian_id === data.ujianId && s.siswa_id === data.siswaId && s.status === 'berlangsung'))) return tolakPemeliharaan_(mtMulai);   // sesi yang sedang berjalan boleh tersambung lagi
        const sBlokirMulai = D.siswa.find(x => x.id === data.siswaId);
        if (sBlokirMulai && infoNonaktifLokal(sBlokirMulai).aktif) return { ok: false, error: pesanNonaktifLokal(infoNonaktifTampil_(sBlokirMulai)) };
        if (sBlokirMulai && infoBlokirLokal(sBlokirMulai).aktif) return { ok: false, error: pesanBlokirLokal(infoBlokirLokal(sBlokirMulai)) };
        const ujian = D.ujian.find(u => u.id === data.ujianId);
        if (!ujian) return { ok: false, error: 'Ujian tidak ditemukan.' };
        let existing = D.sesi.find(s => s.ujian_id === data.ujianId && s.siswa_id === data.siswaId);
        if (existing && existing.status === 'selesai') {
          // Pemulihan: bukti WAJIB tapi belum ada foto sama sekali -> arahkan ke halaman unggah
          const perluBuktiL = modeBuktiLokal(ujian) === 'wajib' && !(D.buktiOrek || []).some(b => b.sesi_id === existing.id);
          const perluSurveiL = !!Survei.jenisUntukUjian(ujian, D.paketSurvei) && (!(D.survei || []).some(x => x.sesi_id === existing.id) || fbTunggu_(D, existing));
          if (perluBuktiL || perluSurveiL) {
            return fbBalas_(D, existing, { ok: true, perluBukti: perluBuktiL, perluSurvei: perluSurveiL, sesiId: existing.id, nilai: existing.nilai, lulus: existing.lulus, buktiOrek: perluBuktiL ? 'wajib' : '', judul: ujian.judul });
          }
          return { ok: false, error: 'Anda sudah menyelesaikan ujian ini.' };
        }
        if (existing && existing.status === 'diblokir') return { ok: false, error: 'Sesi ujian Anda telah diblokir karena pelanggaran. Hubungi guru.' };
        if (!existing && siswaDikecualikan_(ujian, data.siswaId)) return { ok: false, error: PESAN_DIKECUALIKAN_ };   // v43z283
        if (!existing) { const tt = ujianTertundaLokal_(ujian, data.siswaId); if (!tt.ok) return { ok: false, error: tt.error, tertunda: true }; }   // v43z275
        if (!existing) { const ur = urutanSimulasiLokal_(ujian, data.siswaId); if (!ur.ok) return { ok: false, error: ur.error }; }   // v43z281
        if (!existing && ujian.status !== 'aktif') return { ok: false, error: 'Ujian ini sedang tidak aktif.' }; // siswa yang sudah mengerjakan tetap boleh melanjutkan
        if (!existing) { const izK = izinKelasLokal_(ujian, data.siswaId); if (!izK.ok) return { ok: false, error: izK.error }; }

        const soalIds = String(ujian.soal_ids || '').split(',').filter(Boolean);
        const soalMap = {}; D.bankSoal.forEach(s => soalMap[s.id] = s);
        let urutan, jawaban, ragu, sesiObj;

        if (existing) {
          urutan = JSON.parse(existing.urutan_json || '{}');
          jawaban = JSON.parse(existing.jawaban_json || '{}');
          ragu = JSON.parse(existing.ragu_json || '[]');
          sesiObj = existing;
        } else {
          let order = soalIds.slice();
          if (String(ujian.acak_soal) === 'true' || ujian.acak_soal === true) order = shuffleSeeded(order, data.siswaId + data.ujianId);
          const opsiAcakMap = {};
          order.forEach(sid => {
            const soal = soalMap[sid];
            if (soal && (soal.tipe === 'pilihan_ganda' || soal.tipe === 'checkbox' || soal.tipe === 'benar_salah')) {
              const opsi = JSON.parse(soal.opsi_json || '[]');
              let idxArr = opsi.map((_, i) => i);
              if (String(ujian.acak_opsi) === 'true' || ujian.acak_opsi === true) idxArr = shuffleSeeded(idxArr, data.siswaId + data.ujianId + sid);
              opsiAcakMap[sid] = idxArr;
            }
          });
          urutan = { order, opsiAcak: opsiAcakMap };
          jawaban = {}; ragu = [];
          const mulai = new Date().toISOString();
          sesiObj = { id: genId('SES'), ujian_id: data.ujianId, siswa_id: data.siswaId, device_id: data.deviceId, mulai, selesai: '', status: 'berlangsung', pelanggaran: 0, urutan_json: JSON.stringify(urutan), jawaban_json: '{}', ragu_json: '[]', nilai: '', lulus: '', last_ping: mulai };
          D.sesi.push(sesiObj);
        }
        simpan();

        const opsiAcakMap = urutan.opsiAcak || {};
        const soalUntukSiswa = urutan.order.map(sid => {
          const s = soalMap[sid];
          if (!s) return null;
          let opsi = null;
          if (s.tipe === 'pilihan_ganda' || s.tipe === 'checkbox' || s.tipe === 'benar_salah') {
            const opsiAsli = JSON.parse(s.opsi_json || '[]');
            const idxOrder = opsiAcakMap[sid] || opsiAsli.map((_, i) => i);
            opsi = idxOrder.map(i => opsiAsli[i]);
          } else if (s.tipe === 'menjodohkan') {
            opsi = JSON.parse(s.opsi_json || '{}');
          }
          return { id: s.id, tipe: s.tipe, pertanyaan: s.pertanyaan, gambar: s.gambar, opsi, bobot: s.bobot };
        }).filter(Boolean);

        const durasiMs = (Number(ujian.durasi_menit) || 0) * 60000;
        const tambahanMs = (Number(sesiObj.tambahan_detik) || 0) * 1000;
        const sisaMs = durasiMs + tambahanMs - (new Date() - new Date(sesiObj.mulai));

        return {
          ok: true, sesiId: sesiObj.id, soal: soalUntukSiswa, jawabanTersimpan: jawaban, raguTersimpan: ragu,
          sisaDetik: Math.max(Math.floor(sisaMs / 1000), 0),
          maxPelanggaran: Number(ujian.max_pelanggaran) || 999,
          antiCurang: antiCurangUjian_(ujian),
          pelanggaranSaatIni: existing ? Number(existing.pelanggaran) || 0 : 0,
          // Untuk pop up peringatan sebelum SELESAI TES (angka batas tidak ditampilkan ke siswa). 0 = tidak berlaku.
          minMenit: ((Math.floor(Number(ujian.min_menit)) || 0) > 0 && !((Number(ujian.durasi_menit) || 0) > 0 && (Math.floor(Number(ujian.min_menit)) || 0) >= (Number(ujian.durasi_menit) || 0))) ? Math.floor(Number(ujian.min_menit)) : 0,
          pakaiDetik: Math.max(0, Math.floor((Date.now() - new Date(sesiObj.mulai).getTime()) / 1000)) || 0
        };
      }
      case 'simpanJawaban': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (sesi.status !== 'berlangsung') return { ok: false, error: 'Sesi sudah tidak aktif.' };
        sesi.jawaban_json = data.jawaban; sesi.ragu_json = data.ragu || '[]'; sesi.last_ping = new Date().toISOString();
        simpan();
        return { ok: true };
      }
      case 'lapor': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (sesi.status !== 'berlangsung') return { ok: true, blokir: false };
        { const ujCek = D.ujian.find(u => u.id === sesi.ujian_id); if (ujCek && !antiCurangUjian_(ujCek)) return { ok: true, blokir: false, pelanggaran: Number(sesi.pelanggaran) || 0, antiCurang: false }; } // anti-curang nonaktif: abaikan
        sesi.pelanggaran = (Number(sesi.pelanggaran) || 0) + 1;
        D.log.push({ id: genId('LOG'), sesi_id: data.sesiId, siswa_id: sesi.siswa_id, ujian_id: sesi.ujian_id, waktu: new Date().toISOString(), jenis: data.jenis || 'tidak diketahui', detail: String(data.detail || '').slice(0, 120) });
        const ujian = D.ujian.find(u => u.id === sesi.ujian_id);
        const maxPelanggaran = ujian ? Number(ujian.max_pelanggaran) || 999 : 999;
        simpan();
        if (sesi.pelanggaran >= maxPelanggaran) {
          const jawaban = JSON.parse(data.jawaban || sesi.jawaban_json || '{}');
          const hasil = hitungDanSelesaikanSesi(D, sesi, jawaban, 'diblokir');
          return fbBalas_(D, sesi, { ok: true, blokir: true, pelanggaran: sesi.pelanggaran, nilai: hasil.nilai, lulus: hasil.lulus });
        }
        return { ok: true, blokir: false, pelanggaran: sesi.pelanggaran };
      }
      case 'laporSurvei': { // catatan kejadian saat survei (setelah ujian terkirim): hanya log, tanpa hitungan/blokir
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        const JENIS_OK = ['keluar_fullscreen', 'pindah_tab', 'keluar_aplikasi', 'kembali', 'salin_teks', 'tempel_teks', 'potong_teks', 'klik_kanan', 'screenshot', 'alarm_keluar', 'gangguan_singkat', 'tombol_terlarang'];
        if (!sesi || String(sesi.siswa_id) !== String(data.siswaId) || sesi.status === 'berlangsung' || JENIS_OK.indexOf(data.jenis) < 0) return { ok: true };
        D.log.push({ id: genId('LOG'), sesi_id: sesi.id, siswa_id: sesi.siswa_id, ujian_id: sesi.ujian_id, waktu: new Date().toISOString(), jenis: data.jenis, detail: '[Survei] ' + String(data.detail || '').slice(0, 110) });
        simpan();
        return { ok: true };
      }
      case 'catatAktivitas': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (sesi && sesi.status === 'berlangsung') {
          D.log.push({ id: genId('LOG'), sesi_id: sesi.id, siswa_id: sesi.siswa_id, ujian_id: sesi.ujian_id, waktu: new Date().toISOString(), jenis: String(data.jenis || 'tidak diketahui').slice(0, 40), detail: String(data.detail || '').slice(0, 120) });
          simpan();
        }
        return { ok: true };
      }
      case 'getLogPelanggaran': {
        const daftar = D.log.filter(l => String(l.sesi_id) === String(data.sesiId)).sort((a, b) => new Date(a.waktu) - new Date(b.waktu));
        return { ok: true, data: daftar.map(l => ({ waktu: l.waktu, jenis: l.jenis, detail: l.detail || '' })) };
      }
      case 'submitUjian': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        const modeBuktiSub = modeBuktiLokal(D.ujian.find(u => u.id === sesi.ujian_id));
        if (sesi.status === 'selesai') return fbBalas_(D, sesi, { ok: true, nilai: sesi.nilai, lulus: sesi.lulus, sudahSelesai: true, buktiOrek: modeBuktiSub });
        const jawaban = JSON.parse(data.jawaban || '{}');
        // Blokir otomatis (Mode Lokal): dikumpulkan lebih cepat dari batas minimal ujian (min_menit).
        const ujSub = D.ujian.find(u => u.id === sesi.ujian_id);
        const minSub = ujSub ? (Math.floor(Number(ujSub.min_menit)) || 0) : 0;
        const durSub = ujSub ? (Number(ujSub.durasi_menit) || 0) : 0;
        const pakaiSub = Date.now() - new Date(sesi.mulai).getTime();
        const kenaBlokir = minSub > 0 && !(durSub > 0 && minSub >= durSub) && Number.isFinite(pakaiSub) && pakaiSub < minSub * 60000;
        const hasil = hitungDanSelesaikanSesi(D, sesi, jawaban, 'selesai');
        if (data.cepat) { sesi.cepat_json = String(data.cepat).slice(0, 3000); simpan(); }
        const sudahManualSub = kenaBlokir && (() => { const sw0 = D.siswa.find(x => String(x.id) === String(sesi.siswa_id)); return !!(sw0 && infoBlokirLokal(sw0).aktif && String(sw0.blokir_massal || '') === 'manual'); })();   // v43z451: blokir manual guru tidak boleh tertimpa blokir otomatis
        if (sudahManualSub) tahanBilaBlokirManual_(D, sesi);   // nilai ditahan sebagai blokir manual (alasan guru dipertahankan); penanda "terlalu cepat" tetap dicatat di bawah
        if (kenaBlokir) {
          const menitPakai = Math.max(0, Math.round(pakaiSub / 6000) / 10), teks = pakaiSub < 60000 ? Math.max(1, Math.round(pakaiSub / 1000)) + ' detik' : String(menitPakai).replace('.', ',') + ' menit';
          const alasanOto = 'Terdeteksi mengerjakan soal tidak serius atau asal jawab (' + String(ujSub.judul || 'ujian') + ' selesai dalam ' + teks + '; batas minimal ' + minSub + ' menit)';
          let oc = null; try { oc = sesi.cepat_json ? JSON.parse(sesi.cepat_json) : null; } catch (e) { oc = null; }
          if (!oc || typeof oc !== 'object') oc = { v: 1, w: 0, t: 0, r: 0, n: 0, k: 0, m: 0, d: 0, a: [], no: [] };
          oc.t = 1; oc.b = 1; oc.m = menitPakai; oc.d = durSub;
          oc.a = ['Dikumpulkan dalam ' + teks + ', di bawah batas minimal ' + minSub + ' menit. Diblokir otomatis.'].concat(Array.isArray(oc.a) ? oc.a : []).slice(0, 4);
          sesi.cepat_json = JSON.stringify(oc);
          const sSub = D.siswa.find(x => String(x.id) === String(sesi.siswa_id));
          const sejakOto = new Date().toISOString();
          if (sSub && !sudahManualSub) { sSub.blokir = 'ya'; sSub.blokir_alasan = alasanOto; sSub.blokir_sejak = sejakOto; sSub.blokir_massal = 'cepat'; sSub.blokir_ujian = ''; }   // v43z295: penanda jenis "Terlalu Cepat" (bukan 'ya', jadi tidak dianggap blokir massal; terhapus otomatis oleh semua aksi blokir/buka)
          // v43z267: siswa terblokir karena terlalu cepat otomatis tidak ikut peringkat sampai guru memutuskan (Anggap Sah / Tidak Dihitung).
          if (sSub && !sudahManualSub) { const pk = Object.assign({}, D.config.lbKecuali || {}); if (!pk[String(sSub.id)]) { pk[String(sSub.id)] = { alasan: 'Lainnya', catatan: 'Mengerjakan terlalu cepat (otomatis, menunggu keputusan guru)', waktu: sejakOto, nama: sSub.nama || '', kelas: sSub.kelas || '', otomatis: true }; D.config.lbKecuali = pk; } }
          simpan();
          if (sudahManualSub) return fbBalas_(D, sesi, { ok: true, nilai: hasil.nilai, lulus: hasil.lulus, detail: hasil.detail, buktiOrek: modeBuktiSub });   // v43z451: siswa tidak diberi pop up blokir otomatis yang menimpa alasan guru
          return fbBalas_(D, sesi, { ok: true, nilai: hasil.nilai, lulus: hasil.lulus, blokirOtomatis: true, blokirInfo: { aktif: true, alasan: alasanOto, sejak: sejakOto } });
        }
        if (tahanBilaBlokirManual_(D, sesi)) simpan();   // v43z450: akun diblokir manual saat ujian berjalan -> nilai otomatis ditahan
        return fbBalas_(D, sesi, { ok: true, nilai: hasil.nilai, lulus: hasil.lulus, detail: hasil.detail, buktiOrek: modeBuktiSub });
      }
      case 'getDetailJawaban': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (data.siswaId && String(sesi.siswa_id) !== String(data.siswaId)) return { ok: false, error: 'Sesi ini bukan milik Anda.' };
        if (sesi.status === 'berlangsung') return { ok: false, error: 'Detail jawaban baru bisa dilihat setelah ujian selesai.' };
        const ujian = D.ujian.find(u => u.id === sesi.ujian_id);
        const dariGuru = !data.siswaId && !!data.guruId && D.guru.some(g => String(g.id) === String(data.guruId));
        if (!dariGuru && ujian && String(ujian.tampil_detail) === 'false') return { ok: false, error: 'Guru tidak mengaktifkan detail jawaban untuk ujian ini.' };
        if (data.siswaId && fbTunggu_(D, sesi)) return { ok: false, error: 'Kirim feedback dulu untuk melihat nilai.' };
        const items = bangunDetailJawaban_(D, sesi);
        const tampilPembahasan = !(ujian && String(ujian.tampil_pembahasan).toLowerCase() === 'false');
        if (!tampilPembahasan && data.siswaId) items.forEach(it => { it.pembahasan = ''; });
        return { ok: true, judulUjian: ujian ? ujian.judul : '-', kategori: ujian ? (ujian.kategori || '') : '', unduhPdf: !(ujian && String(ujian.unduh_pdf).toLowerCase() === 'false'), nilai: sesi.nilai, lulus: sesi.lulus, items, tampilPembahasan };
      }
      case 'getDetailJawabanBanyak': {
        let ids = []; try { ids = JSON.parse(data.sesiIds || '[]'); } catch (e) { ids = []; }
        if (!Array.isArray(ids) || !ids.length) return { ok: false, error: 'Daftar sesi kosong.' };
        if (ids.length > 25) return { ok: false, error: 'Maksimal 25 sesi per permintaan.' };
        const hasil = ids.map(id => {
          const sesi = D.sesi.find(s => s.id === String(id));
          if (!sesi) return { sesiId: String(id), ok: false, error: 'Sesi tidak ditemukan.' };
          if (sesi.status === 'berlangsung') return { sesiId: String(id), ok: false, error: 'Ujian belum selesai.' };
          const ujian = D.ujian.find(u => u.id === sesi.ujian_id);
          const tampilPembahasan = !(ujian && String(ujian.tampil_pembahasan).toLowerCase() === 'false');
          return { sesiId: String(id), ok: true, judulUjian: ujian ? ujian.judul : '-', nilai: sesi.nilai, lulus: sesi.lulus, items: bangunDetailJawaban_(D, sesi), tampilPembahasan };
        });
        return { ok: true, hasil };
      }
      case 'getPaketSurvei': {
        let l = clone(D.paketSurvei || []);
        if (data.guruId) l = l.filter(p => String(p.guru_id) === String(data.guruId));
        return { ok: true, data: l };
      }
      case 'simpanPaketSurvei': {
        const jn = String(data.jenis || ''); const kt = String(data.kategori || '').trim();
        if (jn !== 'karakter' && jn !== 'sulingjar') return { ok: false, error: 'Jenis survei tidak dikenali.' };
        if (!kt) return { ok: false, error: 'Kategori kosong.' };
        const teksB = String(data.butir || ''); let cB = null;
        if (teksB.length > 45000) return { ok: false, error: 'Paket survei terlalu besar (maks. 99 butir).' };
        try { cB = JSON.parse(teksB); } catch (e) { cB = null; }
        if (!cB || cB.jenis !== jn || !Array.isArray(cB.butir) || cB.butir.length < 5 || cB.butir.length > 99 || !Array.isArray(cB.dim)) return { ok: false, error: 'Isi paket survei tidak valid.' };
        D.paketSurvei = D.paketSurvei || [];
        const ix = D.paketSurvei.findIndex(p => String(p.guru_id) === String(data.guruId) && p.jenis === jn && samaTeks_(p.kategori, kt));
        const baris = { id: ix >= 0 ? D.paketSurvei[ix].id : genId('PS'), guru_id: data.guruId, kategori: kt, jenis: jn, butir_json: teksB, diubah: new Date().toISOString() };
        if (ix >= 0) D.paketSurvei[ix] = baris; else D.paketSurvei.push(baris);
        simpan();
        return { ok: true, id: baris.id };
      }
      case 'hapusPaketSurvei': {
        D.paketSurvei = (D.paketSurvei || []).filter(p => !(String(p.guru_id) === String(data.guruId) && samaTeks_(p.kategori, data.kategori) && (!data.jenis || p.jenis === data.jenis)));
        simpan();
        return { ok: true };
      }
      case 'getSurveiSesi': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (data.siswaId && String(sesi.siswa_id) !== String(data.siswaId)) return { ok: false, error: 'Sesi ini bukan milik Anda.' };
        const ujS = D.ujian.find(u => u.id === sesi.ujian_id);
        const rsG = Survei.setUntukUjian(ujS, D.paketSurvei); const jenisG = rsG.jenis;
        const rowSv = (D.survei || []).filter(x => x.sesi_id === sesi.id)[0];
        const tampilG = !!ujS && String(ujS.survei_tampil) === 'true';
        const out = { ok: true, jenis: jenisG, set: rsG.set, sudah: !!rowSv, tampilHasil: tampilG, durasiMenit: Math.max(0, Math.floor(Number(ujS && ujS.survei_durasi_menit)) || 0), feedbackWajib: !!ujS && String(ujS.survei_feedback) === '1', feedbackTertunda: fbTunggu_(D, sesi) };
        if (rowSv && tampilG) { try { out.jawaban = JSON.parse(rowSv.jawaban_json || '{}'); out.kualitas = JSON.parse(rowSv.kualitas_json || '{}'); } catch (e) { } }
        return out;
      }
      case 'simpanSurvei': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (String(sesi.siswa_id) !== String(data.siswaId)) return { ok: false, error: 'Sesi ini bukan milik Anda.' };
        if (sesi.status === 'berlangsung') return { ok: false, error: 'Selesaikan ujian dulu sebelum mengisi survei.' };
        const ujS = D.ujian.find(u => u.id === sesi.ujian_id);
        const jenisS = Survei.jenisUntukUjian(ujS, D.paketSurvei);
        if (!jenisS) return { ok: false, error: 'Survei tidak diaktifkan untuk ujian ini.' };
        if ((D.survei || []).some(x => x.sesi_id === sesi.id)) return { ok: true, sudah: true, feedbackTertunda: fbTunggu_(D, sesi) };
        D.survei = D.survei || [];
        D.survei.push({ id: genId('SV'), sesi_id: sesi.id, siswa_id: sesi.siswa_id, ujian_id: sesi.ujian_id, jenis: jenisS, jawaban_json: String(data.jawaban || '{}'), durasi_detik: Number(data.durasiDetik) || 0, kualitas_json: String(data.kualitas || '{}'), waktu: new Date().toISOString(), fb: fbTandai_(D, sesi) });
        simpan();
        return { ok: true, feedbackTertunda: fbTunggu_(D, sesi) };
      }
      case 'getRekapSurvei': {
        const ujS = D.ujian.find(u => u.id === data.ujianId);
        if (!ujS) return { ok: false, error: 'Ujian tidak ditemukan.' };
        const rsS = Survei.setUntukUjian(ujS, D.paketSurvei); const jenisS = rsS.jenis;
        const smap = {}; D.siswa.forEach(x => { smap[x.id] = x; });
        // ringkasan kejadian anti-nyontek saat survei (log berawalan "[Survei]"), terpisah dari hitungan pelanggaran ujian
        const logSv = {}; const HIT_SV = ['keluar_fullscreen', 'pindah_tab', 'keluar_aplikasi', 'screenshot']; const PERC_SV = ['salin_teks', 'tempel_teks', 'potong_teks', 'klik_kanan', 'tombol_terlarang', 'alarm_keluar'];
        (D.log || []).forEach(l => {
          if (l.ujian_id !== ujS.id || String(l.detail || '').indexOf('[Survei]') !== 0) return;
          const o = logSv[l.sesi_id] || (logSv[l.sesi_id] = { pelanggaran: 0, percobaan: 0, gangguan: 0, total: 0 });
          if (HIT_SV.indexOf(l.jenis) >= 0) o.pelanggaran++; else if (PERC_SV.indexOf(l.jenis) >= 0) o.percobaan++; else if (l.jenis === 'gangguan_singkat') o.gangguan++; else return;
          o.total++;
        });
        const baris = (D.survei || []).filter(x => x.ujian_id === ujS.id).map(x => {
          const sw = smap[x.siswa_id] || {};
          let jw = {}, kq = {}; try { jw = JSON.parse(x.jawaban_json || '{}'); } catch (e) { } try { kq = JSON.parse(x.kualitas_json || '{}'); } catch (e) { }
          return { sesiId: x.sesi_id, siswaId: x.siswa_id, nama: sw.nama || '(tidak dikenal)', kelas: sw.kelas || '-', waktu: x.waktu, durasi: Number(x.durasi_detik) || 0, jawaban: jw, kualitas: kq, logSurvei: logSv[x.sesi_id] || { pelanggaran: 0, percobaan: 0, gangguan: 0, total: 0 } };
        }).sort((a, b) => String(a.kelas).localeCompare(String(b.kelas)) || String(a.nama).localeCompare(String(b.nama)));
        const sudahSet = new Set((D.survei || []).filter(x => x.ujian_id === ujS.id).map(x => x.sesi_id));
        const belum = D.sesi.filter(x => x.ujian_id === ujS.id && x.status !== 'berlangsung' && !sudahSet.has(x.id)).length;
        return { ok: true, jenis: jenisS, set: rsS.set, data: baris, belum };
      }
      case 'getHasil': {
        const sesi = D.sesi.find(s => s.id === data.sesiId);
        if (!sesi) return { ok: false, error: 'Sesi tidak ditemukan.' };
        if (data.siswaId && fbTunggu_(D, sesi)) { const sv = fbAdaSurvei_(D, sesi); return { ok: false, ditahan: true, perluSurvei: !sv, perluFeedback: sv, error: 'Selesaikan survei dan feedback dulu untuk melihat nilai.' }; }
        const ujian = D.ujian.find(u => u.id === sesi.ujian_id);
        return {
          ok: true, selesai: sesi.status !== 'berlangsung', nilai: sesi.nilai, lulus: sesi.lulus, pelanggaran: sesi.pelanggaran,
          judulUjian: ujian ? ujian.judul : '-',
          pesanNilai: ujian && ujian.pesan_nilai ? ujian.pesan_nilai : '',
          tampilDetail: !(ujian && String(ujian.tampil_detail) === 'false'),
          kkmMati: !!(ujian && String(ujian.kkm_aktif) === 'false'),
          instruksiRemedial: (sesi.lulus === false && !(ujian && String(ujian.kkm_aktif) === 'false')) ? (ujian && ujian.instruksi_remedial ? ujian.instruksi_remedial : '') : ''
        };
      }
      default:
        return { ok: false, error: 'Aksi tidak dikenal: ' + action };
    }
  }

  return { route, flush: tulisSekarang, latihanCocok, latihanRoute, latihanSimpanPaket };
})();

// ----------------------------------------------------------------------------
// TEMA
// ----------------------------------------------------------------------------
const NAMA_APLIKASI_BAWAAN = 'TKA SMP Negeri 2 Seririt';
// ----------------------------------------------------------------------------
// IDENTITAS APLIKASI (Logo & Nama CBT)
// ----------------------------------------------------------------------------
// Menerapkan nama & logo aplikasi ke semua tempat yang menampilkannya: judul
// tab browser, kartu login (sebelum siswa/guru masuk), dan sidebar/topbar
// Portal Guru maupun Portal Siswa. Dipanggil otomatis saat aplikasi dibuka
// (lihat DOMContentLoaded di bawah) -- jadi begitu guru menyimpan identitas
// baru di Pengaturan, semua perangkat siswa yang membuka/memuat ulang
// aplikasi otomatis melihat logo & nama terbaru tanpa perlu update apa pun
// di perangkat mereka.
function terapkanBranding(branding) {
  // Nama bawaan aplikasi. Nilai lama "CBT Sekolah" (bawaan versi sebelumnya) ikut diganti otomatis.
  const namaTersimpan = (branding && branding.namaAplikasi) ? String(branding.namaAplikasi).trim() : '';
  const nama = (namaTersimpan && namaTersimpan.toLowerCase() !== 'cbt sekolah') ? namaTersimpan : NAMA_APLIKASI_BAWAAN;
  const logoUrl = branding && branding.logoUrl ? branding.logoUrl : '';

  document.title = nama + ' — Sistem Ujian Online';
  document.querySelectorAll('.app-brand-nama').forEach(el => { el.textContent = nama; });
  document.querySelectorAll('.app-logo-slot').forEach(el => {
    el.innerHTML = logoUrl
      ? tagGambarAman_(logoUrl, '', 'Logo')
      : `<i class="fa-solid fa-graduation-cap"></i>`;
  });

  // Ikon "Layar Utama" (Add to Home Screen di HP) & judul aplikasi iOS ikut
  // memakai logo/nama terbaru begitu guru menyimpannya di Pengaturan >
  // Identitas Aplikasi -- kalau logo belum pernah diisi, tetap pakai ikon
  // bawaan (logo sementara "TEST") yang sudah disiapkan di folder icons/,
  // supaya tetap ada ikon walau belum sempat diganti.
  const favicon = document.getElementById('app-favicon');
  const appleIcon = document.getElementById('app-apple-icon');
  if (favicon) favicon.href = logoUrl || 'icons/logo-test-32.png';
  if (appleIcon) appleIcon.href = logoUrl || 'icons/apple-touch-icon.png';
  // Nama di bawah ikon HP (iOS) dibiarkan tetap "TKA SPENDASER" (lihat index.html & manifest.json); tidak ditimpa nama aplikasi.
}

async function muatBrandingGlobal() {
  const res = await api('getBranding', {});
  if (res.ok) terapkanBranding(res.branding);
}

// ============================================================================
// AUTH
// ============================================================================
const Auth = {
  async login(ev) {
    ev.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    errEl.textContent = '';
    const tombol = document.getElementById('btn-login-submit');
    const teksAsliTombol = tombol.textContent;
    tombol.disabled = true;
    tombol.textContent = 'Memproses...';
    try {
      const res = await api('login', { role: state.role, username, password, deviceId: state.deviceId });
      if (!res.ok) {
        // Aplikasi dinonaktifkan sementara: pop up pemeliharaan sudah ditampilkan oleh pengaitPemeliharaan_ (pemeliharaan.js)
        if (res.pemeliharaan) { errEl.textContent = ''; document.getElementById('login-password').value = ''; return; }
        // Akun diblokir: login ditolak (tidak ada sesi/dashboard), tetapi alasan guru tampil sebagai pop up di halaman login.
        if (res.blokir && res.blokirInfo && typeof PopupBlokir !== 'undefined') {
          errEl.textContent = '';
          document.getElementById('login-password').value = '';
          PopupBlokir.tampil(res.blokirInfo, { login: true, nama: res.nama });
          return;
        }
        errEl.textContent = (res.error || 'Login gagal.') + (!modeServerAktif()
          ? ' ⚠ Aplikasi di perangkat ini belum terhubung ke server (Mode Lokal), jadi akun buatan guru tidak dikenali. Hubungi guru/pengawas.'
          : '');
        return;
      }
      state.user = res.user;
      sessionStorage.setItem('cbt_user', JSON.stringify(res.user));

      if (res.user.role === 'guru') {
        UI.tampilkan('guru-portal');
        document.getElementById('guru-nama-label').textContent = res.user.nama; const gbn = document.getElementById('guru-band-nama'); if (gbn) gbn.textContent = res.user.nama;
        Guru.init();
        pemanasanPustakaGuru_();
      } else {
        Anbk.tampilKonfirmasiData();
        Siswa.terapkanStatusBlokir(res.user.blokir);
        Siswa.mulaiPing();
        if (res.user.blokir && res.user.blokir.aktif && typeof PopupBlokir !== 'undefined') PopupBlokir.tampil(res.user.blokir); // pop up mewah: akun diblokir + alasan guru
        BuktiUI.pulihkanTertunda(); // login ulang saat masih punya unggahan bukti tertunda -> langsung kembali ke halaman unggah
      }
    } finally {
      tombol.disabled = false;
      tombol.textContent = teksAsliTombol;
    }
  },

  async logout() {
    if (BuktiUI.peringatanKeluar()) return; // masih di langkah unggah bukti: tidak boleh keluar
    BuktiTertunda.hapus();
    const adalahSiswa = !!(state.user && state.user.role === 'siswa');
    if (adalahSiswa) {
      await api('logout', { role: 'siswa', siswaId: state.user.id });
    }
    clearInterval(state.pingHandle);
    clearInterval(state.autoRefreshHandle);
    sessionStorage.removeItem('cbt_user');
    state.user = null;
    // Siswa: riwayat browser dibereskan dulu (tombol-kembali.js) supaya layar login tidak menyisakan entri "Kembali".
    if (adalahSiswa && typeof TombolKembali !== 'undefined') TombolKembali.selesaiLogout(); else location.reload();
  },

  pulihkanSesiLogin() {
    let raw = sessionStorage.getItem('cbt_user');
    if (!raw) {
      // Tab dimatikan/dimuat ulang browser (mis. saat kamera dibuka) dan sessionStorage hilang:
      // bila siswa masih punya unggahan bukti tertunda, pulihkan akunnya dari catatan tersebut.
      const t = BuktiTertunda.baca();
      if (t && t.user && t.user.role === 'siswa' && String(t.user.id) === String(t.userId)) {
        raw = JSON.stringify(t.user);
        try { sessionStorage.setItem('cbt_user', raw); } catch (e) { /* abaikan */ }
      }
    }
    if (!raw) return;
    try {
      const user = JSON.parse(raw);
      state.user = user;
      if (user.role === 'guru') {
        UI.tampilkan('guru-portal');
        document.getElementById('guru-nama-label').textContent = user.nama; const gbn2 = document.getElementById('guru-band-nama'); if (gbn2) gbn2.textContent = user.nama;
        Guru.init();
      } else {
        Anbk.tampilKonfirmasiData();
        Siswa.terapkanStatusBlokir(user.blokir);
        Siswa.mulaiPing();
        if (user.blokir && user.blokir.aktif && typeof PopupBlokir !== 'undefined') PopupBlokir.tampil(user.blokir); // dimuat ulang saat akun masih diblokir: pop up tampil lagi
        BuktiUI.pulihkanTertunda(); // halaman dimuat ulang saat masih di langkah unggah bukti -> kembali ke sana
      }
    } catch (e) { /* abaikan */ }
  }
};

// ============================================================================
// UI (navigasi umum, modal, tab)
// ============================================================================
// ----------------------------------------------------------------------------
// RUMUS DI KOTAK EDITOR (Pertanyaan, Opsi, Pembahasan)
// Sebelumnya rumus "$...$" tampil sbg teks mentah di kotak edit (mis. "$\\frac{1}{100}$") dan baru
// jadi pecahan di tampilan siswa. Sekarang rumus langsung DIRENDER (seperti di Word) di dalam kotak
// edit sbg 1 blok utuh (tidak bisa diedit per huruf); saat disimpan dikembalikan jadi "$...$".
// Klik 2x pada rumus untuk mengubahnya; hapus dengan Backspace/Delete.
// ----------------------------------------------------------------------------
function rtTampilkanRumus_(el) {
  if (!el || !window.renderMathInElement) return;
  try { renderMathInElement(el, { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false }); } catch (e) { return; }
  el.querySelectorAll('.katex').forEach(k => { k.setAttribute('contenteditable', 'false'); k.setAttribute('title', 'Klik 2x untuk mengubah rumus'); });
}
// Isi kotak editor -> HTML siap simpan (rumus yang sudah dirender dikembalikan jadi "$LaTeX$").
function rtHtmlSerial_(el) {
  const salin = el.cloneNode(true);
  salin.querySelectorAll('.katex').forEach(k => {
    const ann = k.querySelector('annotation[encoding="application/x-tex"]');
    k.replaceWith(document.createTextNode(ann ? '$' + ann.textContent + '$' : (k.textContent || '')));
  });
  // pembungkus <span> tanpa atribut (dibuat auto-render KaTeX) dibuang supaya data tetap bersih
  salin.querySelectorAll('span').forEach(sp => { if (!sp.attributes.length) sp.replaceWith(...Array.from(sp.childNodes)); });
  salin.normalize();
  return salin.innerHTML.trim();
}
// Render ulang seluruh isi kotak (mis. setelah rumus disisipkan/diubah).
function rtRenderUlang_(el) {
  el.innerHTML = rtHtmlSerial_(el);
  rtTampilkanRumus_(el);
}

// v43z329: pilihan centang "Abaikan siswa yang ditinjau guru" diingat per guru di browser ini (localStorage; bila tidak tersedia
// tetap diingat selama halaman terbuka). Bawaan: tercentang.
const PilihanCentang_ = {
  _guru: null, _mem: {},
  DAFTAR: [['am-cepat', 'am-g-abaikan-cepat'], ['ht-cepat', 'ht-abaikan-cepat'], ['pg-cepat', 'pg-g-abaikan-cepat'], ['soal-cepat', 'analisis-abaikan-cepat']],
  idGuru() { return (typeof state !== 'undefined' && state.user && state.user.role !== 'siswa' && state.user.id) || ''; },
  kunci(nama) { return 'cbt_pilihan_' + nama + '_' + this.idGuru(); },
  baca(nama, bawaan) {
    if (Object.prototype.hasOwnProperty.call(this._mem, nama)) return this._mem[nama];
    try { const v = localStorage.getItem(this.kunci(nama)); if (v === '1') return true; if (v === '0') return false; } catch (e) { /* localStorage tidak tersedia */ }
    return bawaan;
  },
  simpan(nama, nilai) { this._mem[nama] = !!nilai; try { localStorage.setItem(this.kunci(nama), nilai ? '1' : '0'); } catch (e) { /* abaikan */ } },
  // dipanggil tiap pindah tab guru: setelah ganti akun, tampilan centang disesuaikan dengan pilihan guru yang sedang masuk
  pulihSemua() {
    const id = this.idGuru(); if (!id || this._guru === id) return;
    this._guru = id; this._mem = {};
    this.DAFTAR.forEach(([nama, elId]) => { const c = document.getElementById(elId); if (c) c.checked = this.baca(nama, true); });
  }
};

const UI = {
  // ---------------- Rich text toolbar (Pertanyaan & Opsi Jawaban) ----------------
  // Satu toolbar dipakai bersama untuk semua kotak ber-class "rich-editable"
  // (pertanyaan maupun tiap opsi). _rtRange/_rtEditable menyimpan posisi kursor
  // terakhir di kotak yang sedang diformat, supaya saat guru meng-klik tombol
  // warna (yang memindahkan fokus ke <input type=color>) pemformatan tetap
  // diterapkan ke teks yang sedang dipilih, bukan hilang begitu saja.
  _rtRange: null,
  _rtEditable: null,

  rtSimpanSeleksi() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    let node = range.commonAncestorContainer;
    node = node.nodeType === 1 ? node : node.parentElement;
    const editable = node && node.closest ? node.closest('.rich-editable') : null;
    if (editable) { UI._rtRange = range.cloneRange(); UI._rtEditable = editable; }
  },

  rtPulihkanSeleksi() {
    if (!UI._rtEditable) return false;
    UI._rtEditable.focus();
    if (UI._rtRange) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(UI._rtRange);
    }
    return true;
  },

  // cmd/value dipakai lewat document.execCommand — sudah usang (deprecated)
  // tapi masih didukung luas di browser & paling ringkas untuk kebutuhan
  // format dasar (bold/underline/warna) tanpa menambah pustaka pihak ketiga.
  rtExec(cmd, value) {
    if (!UI.rtPulihkanSeleksi()) return;
    try { document.execCommand(cmd, false, value); } catch (e) { /* abaikan */ }
    UI.rtSimpanSeleksi();
  },

  rtWarnaTeks(input) { UI.rtExec('foreColor', input.value); },
  rtWarnaSorot(input) { UI.rtExec('hiliteColor', input.value); },
  rtFont(select) { UI.rtExec('fontName', select.value); },
  rtUkuran(select) { UI.rtExec('fontSize', select.value); },
  async rtRumus() {
    if (!UI.rtPulihkanSeleksi()) { toast('Klik dulu ke kotak Pertanyaan/Opsi yang ingin disisipi rumus.', 'error'); return; }
    const rentang = UI._rtRange, sasaran = UI._rtEditable;
    const formula = await Dialog.input({
      judul: 'Sisipkan Rumus', ikon: 'fa-square-root-variable',
      pesan: 'Tulis rumus dalam format **LaTeX** (tanpa tanda $). Rumus akan tampil rapi di soal.',
      label: 'Rumus (LaTeX)', placeholder: 'x^2 + 1 = 0', teksYa: 'Sisipkan', wajib: true, pesanWajib: 'Tulis rumusnya dulu.',
      chips: [
        { label: 'pecahan', nilai: '\\frac{a}{b}', sisip: true }, { label: 'pangkat', nilai: 'x^{2}', sisip: true },
        { label: 'akar', nilai: '\\sqrt{x}', sisip: true }, { label: 'π', nilai: '\\pi', sisip: true }
      ]
    });
    UI._rtRange = rentang; UI._rtEditable = sasaran; UI.rtPulihkanSeleksi(); // fokus berpindah ke dialog -> pulihkan posisi kursor
    if (!formula) return;
    try { document.execCommand('insertText', false, `$${formula}$`); } catch (e) {}
    if (UI._rtEditable) rtRenderUlang_(UI._rtEditable);
    UI._rtRange = null;
  },
  // Sisip gambar LANGSUNG di tengah teks pertanyaan/opsi (beda dari kotak upload
  // "Gambar Soal" di bawah, yang selalu tampil di bawah pertanyaan). Dipakai lewat
  // tombol 🖼 di toolbar -> membuka file picker tersembunyi -> unggah -> sisip.
  async rtSisipGambar(fileInput) {
    const editableSasaran = UI._rtEditable;
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || !editableSasaran) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      toast('Menyisipkan gambar...');
      const res = await api('uploadGambar', { base64, filename: file.name, mimeType: file.type });
      if (!res.ok) { toast('Gagal mengunggah gambar: ' + res.error, 'error'); return; }
      UI._rtEditable = editableSasaran;
      if (!UI.rtPulihkanSeleksi()) editableSasaran.focus();
      try { document.execCommand('insertImage', false, res.url); } catch (e) {}
      UI.rtSimpanSeleksi();
    };
    reader.readAsDataURL(file);
  },

  // Toolbar format kaya dipakai bersama utk kotak Pertanyaan (ukuran penuh) &
  // tiap kotak Opsi Jawaban (ukuran "compact", label teks disembunyikan lewat
  // CSS supaya muat berjajar di baris opsi, tapi tombolnya tetap sama persis).
  htmlRichToolbar(compact) {
    const idFile = 'rt-file-' + Math.random().toString(36).slice(2, 8);
    return `<div class="rich-toolbar${compact ? ' compact' : ''}">
      <select class="rt-select" title="Huruf" onmousedown="UI.rtSimpanSeleksi()" onchange="UI.rtFont(this)">
        <option value="">Huruf</option>
        <option value="Arial">Arial</option>
        <option value="Georgia">Georgia</option>
        <option value="'Times New Roman'">Times New Roman</option>
        <option value="'Courier New'">Courier New</option>
        <option value="'Comic Sans MS'">Comic Sans MS</option>
      </select>
      <select class="rt-select" title="Ukuran" onmousedown="UI.rtSimpanSeleksi()" onchange="UI.rtUkuran(this)">
        <option value="">Ukuran</option>
        <option value="2">Kecil</option>
        <option value="3">Normal</option>
        <option value="4">Sedang</option>
        <option value="5">Besar</option>
        <option value="6">Sangat Besar</option>
      </select>
      <span class="rt-label">FORMAT</span>
      <button type="button" class="rt-btn" title="Tebal" onmousedown="event.preventDefault()" onclick="UI.rtExec('bold')"><b>B</b></button>
      <button type="button" class="rt-btn" title="Miring" onmousedown="event.preventDefault()" onclick="UI.rtExec('italic')"><i>I</i></button>
      <button type="button" class="rt-btn" title="Garis bawah" onmousedown="event.preventDefault()" onclick="UI.rtExec('underline')"><u>U</u></button>
      <button type="button" class="rt-btn" title="Coret" onmousedown="event.preventDefault()" onclick="UI.rtExec('strikeThrough')"><s>S</s></button>
      <input type="color" class="rt-color" title="Warna teks" value="#211334" onmousedown="UI.rtSimpanSeleksi()" onchange="UI.rtWarnaTeks(this)">
      <input type="color" class="rt-color" title="Warna sorot (highlight)" value="#fff59d" onmousedown="UI.rtSimpanSeleksi()" onchange="UI.rtWarnaSorot(this)">
      <span class="rt-label">PANGKAT</span>
      <button type="button" class="rt-btn" title="Pangkat atas (superscript)" onmousedown="event.preventDefault()" onclick="UI.rtExec('superscript')">x²</button>
      <button type="button" class="rt-btn" title="Pangkat bawah (subscript)" onmousedown="event.preventDefault()" onclick="UI.rtExec('subscript')">x<sub>n</sub></button>
      <button type="button" class="rt-btn" title="Sisipkan rumus (LaTeX, format $...$)" onmousedown="event.preventDefault()" onclick="UI.rtRumus()">RUMUS Σ</button>
      <button type="button" class="rt-btn" title="Sisipkan gambar di sini" onmousedown="event.preventDefault()" onclick="document.getElementById('${idFile}').click()">🖼</button>
      <input type="file" id="${idFile}" accept="image/*" class="hidden" onchange="UI.rtSisipGambar(this)">
      <button type="button" class="rt-btn" title="Hapus format" onmousedown="event.preventDefault()" onclick="UI.rtExec('removeFormat')">⌫</button>
    </div>`;
  },

  // Tab tipe soal (PG Biasa/PG Kompleks/Benar-Salah/Jodohkan/Essay) di atas
  // daftar soal halaman "Kelola Soal" -- lihat Guru.bukaKelolaSoal/gantiTipeTabKelola.
  renderTipeTabs() {
    const cont = document.getElementById('tipe-tabs-list');
    if (!cont) return;
    cont.innerHTML = TIPE_SOAL_TAB.map(t => `
      <button type="button" class="tipe-tab-btn${t.tipe === state.guru.tipeTabKelola ? ' active' : ''}" onclick="Guru.gantiTipeTabKelola('${t.tipe}')">
        <span class="tipe-tab-label">${t.label}</span>
        <span class="tipe-tab-sub">${t.sub}</span>
      </button>`).join('');
  },

  perbaruiLabelJumlahGambar(idInput, idLabel) {
    const input = document.getElementById(idInput);
    const label = document.getElementById(idLabel);
    if (!input || !label) return;
    label.textContent = input.files.length ? `(${input.files.length} dipilih)` : '';
  },

  pilihRole(role) {
    state.role = role;
    const bs = document.getElementById('btn-role-siswa'), bg = document.getElementById('btn-role-guru');
    if (bs) bs.classList.toggle('active', role === 'siswa');
    if (bg) bg.classList.toggle('active', role === 'guru');
  },

  tampilkan(idLayar) {
    ['login-screen', 'guru-portal', 'siswa-portal', 'tes-konfirmasi-screen', 'ujian-screen', 'bukti-screen', 'survei-screen', 'hasil-screen', 'detail-screen'].forEach(id => {
      document.getElementById(id).classList.toggle('hidden', id !== idLayar);
    });
  },

  gantiTabGuru(tabId) {
    try { PilihanCentang_.pulihSemua(); } catch (e) { /* v43z329 */ }
    document.querySelectorAll('#guru-portal .nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    // HP: judul top bar + tab aktif di bottom navigation mengikuti halaman.
    const spanAktif = document.querySelector('#guru-portal .nav-tab[data-tab="' + tabId + '"] span');
    const judulHP = document.getElementById('mobile-title-guru');
    if (judulHP && spanAktif) judulHP.textContent = spanAktif.textContent;
    const adaDiBar = !!document.querySelector('#bottom-nav-guru button[data-tab="' + tabId + '"]');
    document.querySelectorAll('#bottom-nav-guru button').forEach(b => b.classList.toggle('active', adaDiBar ? b.dataset.tab === tabId : b.dataset.tab === 'menu'));
    const mainEl = document.querySelector('#guru-portal .main'); if (mainEl) mainEl.scrollTop = 0; window.scrollTo(0, 0);
    document.querySelectorAll('#guru-portal .main > section').forEach(s => s.classList.toggle('hidden', s.id !== tabId));
    if (tabId === 'tab-dashboard') Guru.muatDashboard();
    if (tabId === 'tab-bank-soal') Guru.muatBankSoal();
    if (tabId === 'tab-ujian') Guru.muatDaftarUjian();
    if (tabId === 'tab-rekap') Guru.muatPilihanUjianUntukSelect('pilih-ujian-rekap');
    if (tabId === 'tab-analisis') Guru.muatPilihanUjianUntukSelect('pilih-ujian-analisis');
    if (tabId === 'tab-pelanggaran') Guru.muatPilihanUjianUntukSelect('pilih-ujian-log');
    if (tabId === 'tab-pemantauan') Guru.muatPilihanUjianUntukSelect('pilih-ujian-pemantauan');
    if (tabId === 'tab-login') { Guru.muatStatusLogin(); Guru.muatPengaturanLockDevice(); }
    if (tabId === 'tab-siswa') Guru.muatDaftarSiswa();
    if (tabId === 'tab-pengaturan') { Guru.muatFormTema(); Guru.muatFormAkun(); Guru.muatFormBranding(); tampilkanBadgeMode(); }
    UI.mulaiAutoRefreshGuru(tabId);
    UI.tutupMenuMobile('guru');
  },

  // Menu HP: sidebar tampil sebagai panel yang meluncur dari samping (bukan
  // selalu terlihat seperti di layar lebar), supaya tidak memakan tempat.
  bukaMenuMobile(portal) {
    document.getElementById('sidebar-' + portal).classList.add('open');
    document.getElementById('sidebar-overlay-' + portal).classList.add('open');
    document.body.style.overflow = 'hidden';
  },

  tutupMenuMobile(portal) {
    const sidebar = document.getElementById('sidebar-' + portal);
    const overlay = document.getElementById('sidebar-overlay-' + portal);
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
    document.body.style.overflow = '';
  },

  // "Realtime": selama Mode Server aktif dan guru sedang membuka salah satu
  // tab data, tarik ulang data dari Google Sheets secara berkala supaya
  // perubahan dari perangkat lain (mis. siswa login/ujian berjalan di HP)
  // ikut muncul tanpa perlu refresh manual.
  // v43z310 ANTI-KEDIP: kotak data yang diperbarui otomatis tiap 8 detik tidak digambar ulang bila HTML barunya
  // sama persis dengan yang sedang tampil (hanya berlaku selama penarikan otomatis; render oleh klik/aksi guru tetap normal).
  // Bila isi kotak sudah diganti kode lain (simpul pertama berbeda), render tetap dijalankan.
  pasangAntiKedip_() {
    const d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (!d || !d.set || !d.get) return;
    ['tabel-rekap', 'tabel-analisis-soal', 'tabel-analisis-jawaban', 'tabel-log', 'tabel-pemantauan', 'daftar-ujian',
      'daftar-bank-soal', 'grid-mapel-list', 'daftar-siswa', 'tabel-status-login', 'dashboard-cards', 'dashboard-ujian-terbaru'].forEach(id => {
      const el = document.getElementById(id);
      if (!el || el._antiKedip) return;
      el._antiKedip = true;
      Object.defineProperty(el, 'innerHTML', {
        configurable: true,
        get() { return d.get.call(this); },
        set(v) {
          const t = String(v);
          if (state._pollAktif === true && this.isConnected && this._kedipSrc === t && this.firstChild && this.firstChild === this._kedipAwal) return;
          d.set.call(this, v);
          this._kedipSrc = t; this._kedipAwal = this.firstChild;
        }
      });
    });
  },

  mulaiAutoRefreshGuru(tabId) {
    clearInterval(state.autoRefreshHandle);
    if (!modeServerAktif()) return;
    const refreshMap = {
      'tab-dashboard': () => Guru.muatDashboard(),
      'tab-bank-soal': () => Guru.muatBankSoal(),
      'tab-ujian': () => Guru.muatDaftarUjian(),
      'tab-siswa': () => Guru.muatDaftarSiswa({ senyap: true }),
      'tab-rekap': () => { if (document.getElementById('pilih-ujian-rekap').value) return Guru.muatRekap(); return false; },
      'tab-analisis': () => { if (document.getElementById('pilih-ujian-analisis').value) return Guru.muatAnalisisSoal(); return false; },
      'tab-pelanggaran': () => { if (document.getElementById('pilih-ujian-log').value) return Guru.muatLogPelanggaran(); return false; },
      'tab-pemantauan': () => { if (document.getElementById('pilih-ujian-pemantauan').value) return Guru.muatPemantauan(); return false; },
      'tab-login': () => Guru.muatStatusLogin({ senyap: true })
    };
    const fn = refreshMap[tabId];
    if (!fn) return;
    // v43z464: jeda per tab; 0 = tanpa tarik otomatis (tombol Segarkan tetap ada).
    const jedaTab = (CONFIG.REALTIME_POLL_TAB && Object.prototype.hasOwnProperty.call(CONFIG.REALTIME_POLL_TAB, tabId)) ? CONFIG.REALTIME_POLL_TAB[tabId] : CONFIG.REALTIME_POLL_MS;
    if (!jedaTab) return;
    // v43z464: catat aktivitas terakhir guru; bila diam terlalu lama, putaran dilewati.
    if (!state._aktifPasang) {
      state._aktifPasang = true; state._aktifTerakhir = Date.now();
      ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach((ev) => document.addEventListener(ev, () => { state._aktifTerakhir = Date.now(); }, { passive: true, capture: true }));
    }
    // PERFORMA: (1) lewati saat tab/browser tidak sedang dilihat, (2) jangan menumpuk
    // permintaan baru selagi yang sebelumnya belum selesai (Apps Script kadang butuh
    // beberapa detik -- tanpa ini permintaan menumpuk & seluruh aplikasi terasa macet),
    // (3) segarkan sekali begitu tab kembali dilihat.
    let sedangJalan = false;
    const putaran = async () => {
      if (document.hidden || sedangJalan) return;
      if (Date.now() - (state._aktifTerakhir || 0) > CONFIG.REALTIME_IDLE_MS) return;      // v43z464: guru diam -> jangan menarik data
      if (tabId === 'tab-pemantauan') {      // v43z470: semua siswa sudah selesai -> data nyaris tidak berubah, tarik jarang saja
        const dp = state.guru._pemantauanAktif;
        const adaBerjalan = !Array.isArray(dp) || dp.length === 0 || dp.some(x => x.status === 'berlangsung');
        if (!adaBerjalan && Date.now() - (state._pantauTarik || 0) < CONFIG.PEMANTAUAN_SEPI_MS) return;
      }
      sedangJalan = true;
      state._pollAktif = true; // v43z310: selama penarikan otomatis, tanpa garis loading & isi yang sama tidak digambar ulang (anti-kedip)
      try { UI.pasangAntiKedip_(); } catch (e) { /* abaikan */ }
      try { if ((await fn()) !== false) Guru.tandaiDiperbarui_(tabId); } catch (e) { /* abaikan, putaran berikutnya mencoba lagi */ } finally { sedangJalan = false; state._pollAktif = false; }
    };
    state.autoRefreshHandle = setInterval(putaran, jedaTab);
    if (state._autoRefreshVis) document.removeEventListener('visibilitychange', state._autoRefreshVis);
    state._autoRefreshVis = () => { if (!document.hidden) putaran(); };
    document.addEventListener('visibilitychange', state._autoRefreshVis);
  },

  // tipePraset: dipakai saat membuka form "Tambah Soal" dari tombol di halaman
  // Kelola Soal — soal baru langsung memakai tipe tab yang sedang aktif (PG
  // Biasa/PG Kompleks/Benar-Salah/Jodohkan/Essay) tanpa guru perlu memilih ulang.
  bukaModalSoal(soal, tipePraset) {
    document.getElementById('modal-soal-title').textContent = soal ? 'Ubah Soal' : 'Tambah Soal';
    document.getElementById('soal-id').value = soal ? soal.id : '';
    document.getElementById('soal-pertanyaan-toolbar').innerHTML = UI.htmlRichToolbar(false);
    document.getElementById('soal-kategori').value = soal ? soal.kategori : (state.guru.kategoriKelola || 'Kuis');
    document.getElementById('soal-subkategori').value = soal && soal.subkategori ? soal.subkategori : '';
    document.getElementById('soal-topik').value = soal && soal.topik ? soal.topik : '';
    document.getElementById('soal-tipe').value = soal ? soal.tipe : (tipePraset || state.guru.tipeTabKelola || 'pilihan_ganda');
    // v43z406: gambar-gambar di AKHIR teks Pertanyaan (paragraf yang hanya berisi gambar, hasil impor Word >=2 gambar
    // atau simpan galeri) dipindah ke galeri "Gambar Soal" supaya bisa diganti/dihapus; saat disimpan dikembalikan ke tempat semula.
    Guru.sesiGaleri_ = (Guru.sesiGaleri_ || 0) + 1; // v43z407: tandai sesi modal; unggahan dari sesi lama diabaikan
    Guru.gantiUrlGambar_ = null;
    const pisahGal = soal ? pisahGambarAkhirEditor_(kontenSoalHtml(soal.pertanyaan)) : { teks: '', gambar: [] };
    document.getElementById('soal-pertanyaan').innerHTML = pisahGal.teks;
    Guru.galeriGambar_ = ((soal && soal.gambar) ? [soal.gambar] : []).concat(pisahGal.gambar);
    rtTampilkanRumus_(document.getElementById('soal-pertanyaan'));
    document.getElementById('soal-pembahasan-toolbar').innerHTML = UI.htmlRichToolbar(false);
    document.getElementById('soal-pembahasan').innerHTML = soal && soal.pembahasan ? kontenSoalHtml(soal.pembahasan) : '';
    rtTampilkanRumus_(document.getElementById('soal-pembahasan'));
    document.getElementById('soal-bobot').value = soal ? soal.bobot : 10;
    document.getElementById('soal-tingkat-kesulitan').value = soal && soal.tingkat_kesulitan ? soal.tingkat_kesulitan : 'sedang';
    ['audio', 'video'].forEach(jenis => {
      document.getElementById(`soal-${jenis}-url`).value = soal && soal[jenis] ? soal[jenis] : '';
      const prev = document.getElementById(`soal-${jenis}-preview`);
      if (soal && soal[jenis]) { prev.src = soal[jenis]; prev.classList.remove('hidden'); } else { prev.classList.add('hidden'); }
    });
    Guru.renderGaleriGambar_();
    UI.renderModalTipeTabs();
    UI.renderFormOpsiSoal(soal);
    document.getElementById('modal-soal').classList.remove('hidden');
  },

  // Tab tipe soal di ATAS form Tambah/Ubah Soal (dalam modal) — mengganti
  // dropdown lama, sekaligus mengubah #soal-tipe & merender ulang bagian opsi.
  renderModalTipeTabs() {
    const cont = document.getElementById('soal-tipe-tabs');
    if (!cont) return;
    const tipeAktif = document.getElementById('soal-tipe').value;
    cont.innerHTML = TIPE_SOAL_TAB.map(t => `
      <button type="button" class="tipe-tab-btn${t.tipe === tipeAktif ? ' active' : ''}" onclick="UI.pilihTipeSoalModal('${t.tipe}')">
        <span class="tipe-tab-label">${t.label}</span>
        <span class="tipe-tab-sub">${t.sub}</span>
      </button>`).join('');
  },

  pilihTipeSoalModal(tipe) {
    document.getElementById('soal-tipe').value = tipe;
    UI.renderModalTipeTabs();
    UI.renderFormOpsiSoal();
  },

  renderFormOpsiSoal(soal) {
    const tipe = document.getElementById('soal-tipe').value;
    const cont = document.getElementById('soal-form-opsi');
    let opsi = null, kunci = null;
    if (soal) {
      try { opsi = JSON.parse(soal.opsi_json || 'null'); } catch (e) {}
      kunci = parseKunciJson_(soal.kunci_json);
    }

    if (tipe === 'pilihan_ganda' || tipe === 'checkbox' || tipe === 'benar_salah') {
      const list = opsi || (tipe === 'benar_salah' ? ['Benar', 'Salah'] : ['', '', '', '']);
      const bisaHapusTambah = tipe !== 'benar_salah';
      let html = `<div class="opsi-jawaban-header">
        <div>
          <label style="margin-bottom:.1rem">OPSI JAWABAN</label>
          <span class="subtitle" style="display:block;margin:0">${tipe === 'checkbox' ? 'Pilih kunci jawaban (bisa lebih dari satu)' : 'Pilih satu kunci jawaban'}</span>
        </div>
        <span class="badge umum" id="opsi-counter">${list.length}/8 opsi</span>
      </div>`;
      list.forEach((item, i) => {
        const o = (item && typeof item === 'object') ? item : { teks: item || '', gambar: '' };
        const checked = tipe === 'checkbox' ? (Array.isArray(kunci) && kunci.includes(i)) : (kunci !== null && kunci !== undefined && kunci !== '' && Number(kunci) === i);
        html += UI.htmlBarisOpsi(i, o, tipe, checked, bisaHapusTambah);
      });
      if (bisaHapusTambah) html += `<button type="button" class="secondary small" id="btn-tambah-opsi" onclick="UI.tambahOpsiKosong()">+ Tambah Opsi</button>`;
      cont.innerHTML = html;
      cont.querySelectorAll('.opsi-teks-rich').forEach(rtTampilkanRumus_);
      UI.perbaruiCounterOpsi();
    } else if (tipe === 'menjodohkan') {
      const kiri = (opsi && opsi.kiri) || ['', ''];
      const kanan = lengkapiKolomKategori_((opsi && opsi.kanan) || ['', '']);
      let html = '<label>Sisi Kiri (soal)</label>';
      kiri.forEach((t, i) => html += `<input type="text" class="mj-kiri" value="${escapeHtml_(t)}" placeholder="Item kiri ${i + 1}" style="margin-bottom:.4rem">`);
      html += '<button type="button" class="secondary small" onclick="UI.tambahBarisJodoh()">+ Tambah Baris</button>';
      html += '<label style="margin-top:.8rem">Sisi Kanan (pasangan, urutan bebas)</label>';
      kanan.forEach((t, i) => html += `<input type="text" class="mj-kanan" value="${escapeHtml_(t)}" placeholder="Item kanan ${i + 1}" style="margin-bottom:.4rem">`);
      html += '<p class="subtitle" style="margin-top:.6rem">Kunci jawaban: masukkan nomor pasangan kanan (mulai dari 0) untuk tiap item kiri, dipisah koma sesuai urutan kiri. Contoh: 1,0,2</p>';
      const kunciStr = kunci ? Object.values(kunci).join(',') : '';
      html += `<input type="text" id="mj-kunci" value="${escapeHtml_(kunciStr)}" placeholder="contoh: 1,0,2">`;
      cont.innerHTML = html;
    } else {
      const kataKunci = kunci && kunci.kataKunci ? kunci.kataKunci.join(', ') : '';
      cont.innerHTML = `<label>Kata Kunci Penilaian Otomatis (pisah dengan koma)</label>
        <input type="text" id="uraian-kata-kunci" value="${escapeHtml_(kataKunci)}" placeholder="contoh: fotosintesis, klorofil, karbon dioksida">
        <p class="subtitle">Nilai dihitung otomatis berdasar proporsi kata kunci yang muncul di jawaban siswa. Kosongkan jika ingin dikoreksi manual lewat spreadsheet.</p>`;
    }
  },

  // Markup satu baris opsi (dipakai renderFormOpsiSoal & tambahOpsiKosong) —
  // tiap opsi punya toolbar format kaya sendiri (persis toolbar Pertanyaan,
  // lihat UI.htmlRichToolbar) + unggah gambar opsi (opsional) + tombol hapus opsi.
  htmlBarisOpsi(i, o, tipe, checked, bisaHapus) {
    const teksHtml = kontenSoalHtml(o.teks || '');
    const gambar = o.gambar || '';
    const huruf = String.fromCharCode(65 + i);
    return `<div class="opsi-row${checked ? ' opsi-row-benar' : ''}">
      <div class="opsi-row-top">
        <span class="opsi-huruf-label">${huruf}</span>
        <div class="opsi-row-main">
          ${UI.htmlRichToolbar(true)}
          <div class="rich-editable opsi-teks-rich" contenteditable="true" data-placeholder="Opsi ${huruf}">${teksHtml}</div>
        </div>
        <input type="${tipe === 'checkbox' ? 'checkbox' : 'radio'}" name="opsi-benar" value="${i}" title="Tandai sebagai kunci jawaban" ${checked ? 'checked' : ''} onchange="UI.tandaiOpsiBenar(this)">
        ${bisaHapus ? `<button type="button" class="opsi-hapus-x" title="Hapus opsi ini" onclick="UI.hapusOpsi(this)">✕</button>` : ''}
      </div>
      <div class="opsi-row-gambar">
        <input type="file" accept="image/*" class="opsi-gambar-file" onchange="Guru.uploadGambarOpsi(event)">
        <input type="hidden" class="opsi-gambar-url" value="${escapeHtml_(gambar)}">
        ${gambar ? tagGambarAman_(gambar, 'opsi-gambar-preview', 'Pratinjau gambar opsi') : '<img class="opsi-gambar-preview hidden">'}
        <button type="button" class="secondary small opsi-hapus-gambar${gambar ? '' : ' hidden'}" onclick="UI.hapusGambarOpsi(this)">Hapus gambar</button>
      </div>
    </div>`;
  },

  tandaiOpsiBenar(input) {
    document.querySelectorAll('#soal-form-opsi .opsi-row').forEach(row => row.classList.remove('opsi-row-benar'));
    document.querySelectorAll('#soal-form-opsi input[name="opsi-benar"]:checked').forEach(el => {
      el.closest('.opsi-row').classList.add('opsi-row-benar');
    });
  },

  tambahOpsiKosong() {
    const cont = document.getElementById('soal-form-opsi');
    const tipe = document.getElementById('soal-tipe').value;
    const n = cont.querySelectorAll('.opsi-row').length;
    if (n >= 8) { toast('Maksimal 8 opsi jawaban.', 'error'); return; }
    const div = document.createElement('div');
    div.innerHTML = UI.htmlBarisOpsi(n, { teks: '', gambar: '' }, tipe, false, true);
    cont.insertBefore(div.firstElementChild, document.getElementById('btn-tambah-opsi'));
    UI.perbaruiCounterOpsi();
  },

  // Menghapus 1 baris opsi lalu menyusun ulang huruf (A/B/C..) & atribut "value"
  // radio/checkbox supaya tetap berurutan 0..n-1 (dipakai saat simpanSoal membaca
  // index opsi yang dicentang sebagai kunci jawaban).
  hapusOpsi(btn) {
    const cont = document.getElementById('soal-form-opsi');
    const baris = cont.querySelectorAll('.opsi-row');
    if (baris.length <= 2) { toast('Minimal 2 opsi jawaban.', 'error'); return; }
    btn.closest('.opsi-row').remove();
    const tipe = document.getElementById('soal-tipe').value;
    cont.querySelectorAll('.opsi-row').forEach((row, i) => {
      row.querySelector('.opsi-huruf-label').textContent = String.fromCharCode(65 + i);
      const radio = row.querySelector('input[name="opsi-benar"]');
      radio.value = i;
      row.querySelector('.opsi-teks-rich').setAttribute('data-placeholder', 'Opsi ' + String.fromCharCode(65 + i));
    });
    UI.perbaruiCounterOpsi();
  },

  perbaruiCounterOpsi() {
    const counter = document.getElementById('opsi-counter');
    if (!counter) return;
    const n = document.querySelectorAll('#soal-form-opsi .opsi-row').length;
    counter.textContent = `${n}/8 opsi`;
    const btnTambah = document.getElementById('btn-tambah-opsi');
    if (btnTambah) btnTambah.classList.toggle('hidden', n >= 8);
  },

  async uploadGambarOpsiDariEvent(ev, callback) {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      toast('Mengunggah gambar opsi...');
      const res = await api('uploadGambar', { base64, filename: file.name, mimeType: file.type });
      if (res.ok) callback(res.url);
      else toast('Gagal mengunggah gambar: ' + res.error, 'error');
    };
    reader.readAsDataURL(file);
  },

  hapusGambarOpsi(btn) {
    const row = btn.closest('.opsi-row');
    row.querySelector('.opsi-gambar-url').value = '';
    const prev = row.querySelector('.opsi-gambar-preview');
    prev.src = ''; prev.classList.add('hidden');
    btn.classList.add('hidden');
  },

  tambahBarisJodoh() {
    const cont = document.getElementById('soal-form-opsi');
    const kiriInputs = cont.querySelectorAll('.mj-kiri');
    const n = kiriInputs.length;
    const input = document.createElement('input');
    input.type = 'text'; input.className = 'mj-kiri'; input.placeholder = 'Item kiri ' + (n + 1); input.style.marginBottom = '.4rem';
    kiriInputs[kiriInputs.length - 1].after(input);
  },

  async bukaModalUjian(ujian) {
    await Guru.muatBankSoal(); // pastikan dropdown kategori & data soal selalu terbaru sebelum modal dibuka
    document.getElementById('modal-ujian-title').textContent = ujian ? 'Ubah Ujian' : 'Buat Ujian';
    document.getElementById('ujian-id').value = ujian ? ujian.id : '';
    document.getElementById('ujian-judul').value = ujian ? ujian.judul : '';
    const kategoriSel = document.getElementById('ujian-kategori');
    if (ujian && ujian.kategori && ![...kategoriSel.options].some(o => o.value === ujian.kategori)) {
      // Ujian lama memakai kategori yang sekarang tidak lagi punya soal aktif
      // (mis. semua soalnya sudah diarsipkan) — tetap tampilkan pilihannya
      // supaya tidak salah menampilkan kategori lain begitu modal dibuka.
      kategoriSel.insertAdjacentHTML('beforeend', `<option value="${escapeHtml_(ujian.kategori)}">${escapeHtml_(labelKategori(ujian.kategori))} (tidak ada soal aktif)</option>`);
    }
    kategoriSel.value = ujian ? ujian.kategori : (kategoriSel.options[0] ? kategoriSel.options[0].value : '');
    document.getElementById('ujian-subkategori').value = ujian && ujian.subkategori ? ujian.subkategori : '';
    document.getElementById('ujian-durasi').value = ujian ? ujian.durasi_menit : 60;
    document.getElementById('ujian-toleransi').value = ujian ? ujian.toleransi_menit : 10;
    document.getElementById('ujian-kkm').value = ujian ? ujian.nilai_lulus : 75;
    { const aktif = !(ujian && String(ujian.kkm_aktif) === 'false'); document.getElementById('ujian-kkm-aktif').checked = aktif; document.getElementById('ujian-kkm').disabled = !aktif; }
    document.getElementById('ujian-max-pelanggaran').value = ujian ? ujian.max_pelanggaran : 3;
    document.getElementById('ujian-mulai').value = isoKeInputLokal_(ujian && ujian.mulai);
    document.getElementById('ujian-selesai').value = isoKeInputLokal_(ujian && ujian.selesai);
    { const cw = document.getElementById('ujian-wita-info'); if (cw) cw.style.display = zonaPerangkatBukanWita_() ? '' : 'none'; }
    document.getElementById('ujian-acak-soal').checked = ujian ? (String(ujian.acak_soal) === 'true') : true;
    document.getElementById('ujian-acak-opsi').checked = ujian ? (String(ujian.acak_opsi) === 'true') : true;
    document.getElementById('ujian-instruksi-remedial').value = ujian && ujian.instruksi_remedial ? ujian.instruksi_remedial : '';
    document.getElementById('ujian-tampil-detail').checked = ujian ? (String(ujian.tampil_detail) !== 'false') : true;
    document.getElementById('ujian-tampil-pembahasan').checked = ujian ? (String(ujian.tampil_pembahasan).toLowerCase() !== 'false') : true;
    { const up = document.getElementById('ujian-unduh-pdf'); if (up) up.checked = ujian ? (String(ujian.unduh_pdf).toLowerCase() !== 'false') : true; }
    document.getElementById('ujian-bukti-orek').value = ujian && ujian.bukti_orek ? ujian.bukti_orek : '';
    document.getElementById('ujian-survei').value = ujian ? (ujian.survei || '') : 'auto'; // ujian baru: otomatis (Numerasi -> Survei Karakter, Literasi -> Sulingjar)
    document.getElementById('ujian-survei-tampil').checked = ujian ? (String(ujian.survei_tampil) === 'true') : true; // ujian baru: nilai survei tampil ke siswa (latihan)
    { const sd = document.getElementById('ujian-survei-durasi'); if (sd) sd.value = ujian && Number(ujian.survei_durasi_menit) > 0 ? Math.floor(Number(ujian.survei_durasi_menit)) : 0; } // 0 = tanpa batas waktu
    { const sf = document.getElementById('ujian-survei-feedback'); if (sf) sf.value = ujian && String(ujian.survei_feedback) === '1' ? '1' : '0'; } // v43z438: feedback wajib setelah survei (bawaan nonaktif)
    { const ac = document.getElementById('ujian-anti-curang'); if (ac) ac.value = (ujian ? antiCurangUjian_(ujian) : true) ? '1' : '0'; }
    { const mm = document.getElementById('ujian-min-menit'); if (mm) mm.value = ujian && Number(ujian.min_menit) > 0 ? Math.floor(Number(ujian.min_menit)) : 0; } // 0 = blokir otomatis "terlalu cepat" mati
    { const tt = document.getElementById('ujian-tampil-token'); if (tt) tt.value = (ujian ? tokenTampilUjian_(ujian) : true) ? '1' : '0'; }
    { const fa = document.getElementById('field-token-awal'); if (fa) fa.style.display = ujian ? 'none' : ''; const ta = document.getElementById('ujian-token-awal'); if (ta) ta.value = ''; }
    Survei.setDraft(ujian ? (ujian.survei_butir || '') : '');
    if (surveiAda_('muatPaket')) Promise.resolve(Survei.muatPaket()).then(() => Survei.statusForm()).catch(() => { });
    Guru.sinkronDetailPembahasan();
    Guru.muatEditorPesanNilai(ujian && ujian.pesan_nilai);
    Guru.muatEditorPesanNilaiTka(ujian && ujian.pesan_nilai);
    // null (bukan array kosong) khusus menandai "ujian baru, belum ada
    // pilihan tersimpan" -> semua soal yang cocok otomatis tercentang.
    // Ujian yang sedang diubah selalu punya minimal 1 soal_ids tersimpan.
    await Guru.muatPilihanSoalUntukUjian(ujian ? String(ujian.soal_ids || '').split(',').filter(Boolean) : null);
    document.getElementById('modal-ujian').classList.remove('hidden');
    { const mm = document.querySelector('#modal-ujian .modal'); if (mm) mm.scrollTop = 0; } // modal bergulir sendiri: mulai dari atas
  },

  bukaModalSiswa(siswa) {
    document.getElementById('siswa-edit-id').value = siswa.id;
    document.getElementById('siswa-edit-username').value = siswa.username;
    document.getElementById('siswa-edit-password').value = siswa.password;
    document.getElementById('siswa-edit-nama').value = siswa.nama;
    document.getElementById('siswa-edit-kelas').value = siswa.kelas;
    document.getElementById('siswa-edit-nisn').value = siswa.nisn || '';
    document.getElementById('siswa-edit-jk').value = siswa.jenis_kelamin || '';
    document.getElementById('siswa-edit-tempat').value = siswa.tempat_lahir || '';
    document.getElementById('siswa-edit-tgl').value = Anbk.isoTgl(siswa.tanggal_lahir);
    document.getElementById('modal-siswa').classList.remove('hidden');
  },

  tutupModal(id) { document.getElementById(id).classList.add('hidden'); },

  kembaliKeBerandaSiswa() {
    document.getElementById('konfirmasi-ujian').classList.add('hidden');
    document.getElementById('input-token-ujian').value = '';
    UI.tampilkan('siswa-portal');
  }
};

// ============================================================================
// GURU
// ============================================================================
const Guru = {
  // ---------------- PESAN HASIL PER NILAI (0, 1, 2, ... 100) ----------------
  // Draft = array 101 string; indeks = nilai. Pesan kosong = pakai pesan default.
  // Data tersimpan tetap berformat [{min,max,pesan}] (kompatibel dgn ujian lama &
  // pesanUntukNilai_); nilai-nilai berurutan yg pesannya identik digabung jadi 1 rentang
  // agar ringkas (batas sel Google Sheets 50.000 karakter).
  pesanNilaiDraft: [],

  pesanDefaultPerNilai_() {
    const arr = new Array(101).fill('');
    DEFAULT_PESAN_NILAI.forEach(r => { for (let n = Number(r.min); n <= Number(r.max); n++) if (n >= 0 && n <= 100) arr[n] = r.pesan; });
    return arr;
  },

  muatEditorPesanNilai(raw) {
    const arr = Guru.pesanDefaultPerNilai_();
    // Ujian lama tersimpan sbg rentang (mis. 1-5) -> dipecah ke tiap nilai.
    parsePesanNilai_(raw).forEach(r => {
      const teks = String(r.pesan || '').trim();
      if (!teks) return;
      for (let n = Math.max(0, Number(r.min)); n <= Math.min(100, Number(r.max)); n++) arr[n] = teks;
    });
    Guru.pesanNilaiDraft = arr;
    Guru.renderEditorPesanNilai();
  },

  renderEditorPesanNilai() {
    const cont = document.getElementById('pesan-nilai-editor');
    if (!cont) return;
    cont.innerHTML = Guru.pesanNilaiDraft.map((teks, n) => `
      <div class="pesan-nilai-row">
        <div class="pesan-nilai-angka" title="Pesan untuk nilai ${n}">${n}</div>
        <textarea rows="2" oninput="Guru.ubahPesanNilai(${n},this.value)" aria-label="Pesan untuk nilai ${n}" placeholder="Kosongkan untuk memakai pesan default">${escapeHtml_(teks)}</textarea>
      </div>`).join('');
    Guru.perbaruiInfoPesanNilai_();
  },

  ubahPesanNilai(n, teks) {
    if (n < 0 || n > 100) return;
    Guru.pesanNilaiDraft[n] = teks;
  },

  perbaruiInfoPesanNilai_() {
    const el = document.getElementById('pesan-nilai-info');
    if (!el) return;
    const terisi = Guru.pesanNilaiDraft.filter(t => String(t || '').trim()).length;
    el.textContent = terisi + ' dari 101 nilai (0–100) memiliki pesan.';
  },

  // Isi cepat: satu pesan yang sama untuk beberapa nilai berurutan (mis. 76–80).
  isiCepatPesanNilai() {
    const dari = Number(document.getElementById('pesan-cepat-dari').value);
    const sampai = Number(document.getElementById('pesan-cepat-sampai').value);
    const teks = document.getElementById('pesan-cepat-teks').value.trim();
    if (!Number.isInteger(dari) || !Number.isInteger(sampai) || dari < 0 || sampai > 100 || dari > sampai) {
      toast('Rentang isi cepat tidak valid. Isi nilai awal ≤ nilai akhir, di antara 0–100.', 'error'); return;
    }
    if (!teks) { toast('Tulis dulu pesan yang ingin diterapkan.', 'error'); return; }
    for (let n = dari; n <= sampai; n++) Guru.pesanNilaiDraft[n] = teks;
    Guru.renderEditorPesanNilai();
    toast(`Pesan diterapkan ke nilai ${dari}–${sampai}. Jangan lupa klik Simpan Ujian.`, 'success');
  },

  async resetPesanNilai() {
    if (!(await Dialog.konfirmasi({
      judul: 'Kembalikan Pesan ke Default?', tipe: 'warning', ikon: 'fa-rotate-left',
      pesan: 'Semua pesan nilai (0–100) di editor akan dikembalikan ke pengaturan default.\n\nPerubahan baru tersimpan setelah Anda klik **Simpan Ujian**.',
      teksYa: 'Ya, Kembalikan'
    }))) return;
    Guru.muatEditorPesanNilai('');
  },

  // Draft -> JSON. Hanya pesan yang BERBEDA dari default yang disimpan (nilai lain
  // otomatis memakai default terbaru). Nilai berurutan dgn pesan sama digabung.
  ambilPesanNilaiUntukSimpan() {
    const def = Guru.pesanDefaultPerNilai_();
    const rows = [];
    for (let n = 0; n <= 100; n++) {
      const teks = String(Guru.pesanNilaiDraft[n] || '').trim();
      if (!teks || teks === def[n]) continue;
      const akhir = rows[rows.length - 1];
      if (akhir && akhir.max === n - 1 && akhir.pesan === teks) akhir.max = n;
      else rows.push({ min: n, max: n, pesan: teks });
    }
    Guru.ambilPesanNilaiTkaRows_().forEach(r => rows.push(r)); // entri nilai TKA ({tka,pesan}); diabaikan oleh kode pesan 0–100
    if (!rows.length) return { json: '' };
    const json = JSON.stringify(rows);
    if (json.length > 45000) return { error: 'Total pesan terlalu panjang (' + json.length + ' karakter, batas ±45.000). Persingkat beberapa pesan.' };
    return { json };
  },

  // Template Word: tabel 2 kolom (Nilai | Pesan), 101 baris (0-100), sudah berisi pesan
  // yang saat ini ada di editor sehingga guru cukup mengubah teksnya di Word.
  unduhTemplatePesanNilaiDocx() {
    const rows = Guru.pesanNilaiDraft.map((teks, n) => [String(n), String(teks || '')]);
    const items = [
      { text: 'TEMPLATE PESAN HASIL PER NILAI — CBT Online', heading: true },
      { text: 'Isi/ubah kolom "Pesan" pada tabel di bawah. SATU BARIS = SATU NILAI (0 sampai 100). Jangan mengubah kolom "Nilai" dan baris judul tabel. Pesan yang dikosongkan akan memakai pesan default (atau pesan yang sudah ada di editor). Boleh juga menulis rentang di kolom Nilai, mis. "76-80", maka pesan itu berlaku untuk semua nilai 76 sampai 80 (hapus baris-baris nilai 77, 78, 79, 80 di bawahnya agar tidak menimpa). Setelah selesai, simpan file lalu klik "Import dari Word" pada halaman pengaturan ujian.' },
      { table: { headers: ['Nilai', 'Pesan'], rows, widths: [1300, 13200] } }
    ];
    unduhDocx_('Template_Pesan_Nilai_CBT.docx', items);
    toast('Template pesan nilai (.docx) berhasil diunduh.', 'success');
  },

  // Baca .docx -> isi editor (BELUM tersimpan sampai guru klik Simpan Ujian).
  // Format utama: tabel dgn kolom Nilai & Pesan (urutan bebas, nama header dicocokkan).
  // Cadangan: paragraf biasa "85: pesan" / "76-80 = pesan".
  async importPesanNilaiDariDocx(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    try { await muatPustaka_('mammoth'); } catch (err) { toast('Pustaka pembaca .docx belum termuat. ' + err.message, 'error'); ev.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const hasil = await mammoth.convertToHtml({ arrayBuffer: e.target.result }, { convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: '' })) });
        const dom = new DOMParser().parseFromString(hasil.value, 'text/html');
        const teksSel = (td) => {
          const klon = td.cloneNode(true);
          klon.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
          const ps = Array.from(klon.querySelectorAll('p'));
          const t = ps.length ? ps.map(p => p.textContent.trim()).filter(Boolean).join('\n') : klon.textContent.trim();
          return t.trim();
        };
        const entri = []; // {min,max,pesan}
        const bacaNilai = (str) => {
          const m = /^\s*(\d{1,3})(?:\s*(?:-|–|—|s\/d|sd|sampai)\s*(\d{1,3}))?\s*$/i.exec(String(str || ''));
          if (!m) return null;
          const a = Number(m[1]), b = m[2] != null ? Number(m[2]) : a;
          return { min: a, max: b };
        };
        const peringatan = [];
        for (const tbl of Array.from(dom.querySelectorAll('table'))) {
          const trList = Array.from(tbl.querySelectorAll('tr'));
          if (!trList.length) continue;
          const header = Array.from(trList[0].querySelectorAll('th,td')).map(td => kunciHeader_(td.textContent));
          let iNilai = header.indexOf('nilai'), iPesan = header.indexOf('pesan');
          if (iNilai < 0 || iPesan < 0) { iNilai = 0; iPesan = 1; }
          trList.slice(1).forEach((tr, k) => {
            const sel = Array.from(tr.querySelectorAll('th,td'));
            if (sel.length <= Math.max(iNilai, iPesan)) return;
            const rentang = bacaNilai(sel[iNilai].textContent);
            const pesan = teksSel(sel[iPesan]);
            if (!rentang) { if (pesan || sel[iNilai].textContent.trim()) peringatan.push('Baris ' + (k + 2) + ': nilai "' + sel[iNilai].textContent.trim() + '" tidak dikenali.'); return; }
            if (rentang.min > rentang.max || rentang.max > 100) { peringatan.push('Baris ' + (k + 2) + ': rentang nilai tidak valid.'); return; }
            entri.push({ min: rentang.min, max: rentang.max, pesan });
          });
        }
        if (!entri.length) { // cadangan: paragraf biasa
          dom.querySelectorAll('p').forEach((p, k) => {
            const m = /^\s*(\d{1,3}(?:\s*(?:-|–|—|s\/d|sd|sampai)\s*\d{1,3})?)\s*[:=\t)]\s*([\s\S]+)$/i.exec(p.textContent);
            if (!m) return;
            const rentang = bacaNilai(m[1]);
            if (!rentang || rentang.min > rentang.max || rentang.max > 100) { peringatan.push('Paragraf ' + (k + 1) + ': rentang nilai tidak valid.'); return; }
            entri.push({ min: rentang.min, max: rentang.max, pesan: m[2].trim() });
          });
        }
        if (!entri.length) { toast('Tidak ada pesan yang terbaca. Pakai template: tabel dengan kolom "Nilai" dan "Pesan".', 'error'); return; }
        const dihitung = new Set(); let kosong = 0;
        entri.forEach(r => {
          if (!r.pesan) { kosong++; return; }
          for (let n = r.min; n <= r.max; n++) { Guru.pesanNilaiDraft[n] = r.pesan; dihitung.add(n); }
        });
        Guru.renderEditorPesanNilai();
        toast(`${dihitung.size} nilai terisi dari Word${kosong ? ` (${kosong} baris kosong dilewati)` : ''}. Klik "Simpan Ujian" untuk menyimpan.`, 'success');
        if (peringatan.length) Dialog.info({
          judul: 'Impor Selesai, Ada Baris Dilewati', tipe: 'warning', ikon: 'fa-file-circle-exclamation',
          pesan: 'Data berhasil diimpor, **tetapi** beberapa baris dilewati:',
          daftar: peringatan.slice(0, 15).concat(peringatan.length > 15 ? ['...dan ' + (peringatan.length - 15) + ' lainnya.'] : [])
        });
      } catch (err) {
        toast('Gagal membaca file .docx: ' + err.message, 'error');
      } finally {
        ev.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // ---------------- PESAN HASIL UNTUK NILAI TKA (31 nilai: 0,00 · 3,33 · 6,67 · ... · 100,00) ----------------
  // Disimpan di JSON pesan_nilai yang sama sebagai {tka:"83.33", pesan} (entri ini diabaikan oleh kode pesan 0–100,
  // jadi ujian lama tetap aman). Hanya pesan yang BERBEDA dari default yang disimpan, seperti pesan 0–100.
  NILAI_TKA: Array.from({ length: 31 }, (_, k) => Math.round(k * 10000 / 30) / 100),
  pesanTkaDraft: [],

  pesanDefaultTka_() {
    return Guru.NILAI_TKA.map(v => {
      const n = Math.round(v);
      const b = DEFAULT_PESAN_NILAI.find(r => n >= Number(r.min) && n <= Number(r.max));
      return b ? b.pesan : '';
    });
  },

  muatEditorPesanNilaiTka(raw) {
    const arr = Guru.pesanDefaultTka_();
    parsePesanNilai_(raw).forEach(r => {
      if (!r || r.tka == null) return;
      const teks = String(r.pesan || '').trim();
      if (!teks) return;
      const k = Guru.NILAI_TKA.findIndex(v => Math.abs(v - Number(r.tka)) < 0.005);
      if (k >= 0) arr[k] = teks;
    });
    Guru.pesanTkaDraft = arr;
    Guru.renderEditorPesanNilaiTka();
  },

  renderEditorPesanNilaiTka() {
    const cont = document.getElementById('pesan-nilai-tka-editor');
    if (!cont) return;
    cont.innerHTML = Guru.pesanTkaDraft.map((teks, k) => {
      const lbl = fmtNilai_(Guru.NILAI_TKA[k]);
      return `
      <div class="pesan-nilai-row" style="grid-template-columns:4.8rem 1fr">
        <div class="pesan-nilai-angka" title="Pesan untuk nilai ${lbl}">${lbl}</div>
        <textarea rows="2" oninput="Guru.ubahPesanNilaiTka(${k},this.value)" aria-label="Pesan untuk nilai TKA ${lbl}" placeholder="Kosongkan untuk memakai pesan default">${escapeHtml_(teks)}</textarea>
      </div>`;
    }).join('');
    Guru.perbaruiInfoPesanNilaiTka_();
  },

  ubahPesanNilaiTka(k, teks) {
    if (k < 0 || k > 30) return;
    Guru.pesanTkaDraft[k] = teks;
  },

  perbaruiInfoPesanNilaiTka_() {
    const el = document.getElementById('pesan-nilai-tka-info');
    if (!el) return;
    const terisi = Guru.pesanTkaDraft.filter(t => String(t || '').trim()).length;
    el.textContent = terisi + ' dari 31 nilai TKA memiliki pesan.';
  },

  async resetPesanNilaiTka() {
    if (!(await Dialog.konfirmasi({
      judul: 'Kembalikan Pesan TKA ke Default?', tipe: 'warning', ikon: 'fa-rotate-left',
      pesan: 'Semua pesan nilai TKA (31 nilai) di editor akan dikembalikan ke pengaturan default. Pesan nilai 0–100 tidak berubah.\n\nPerubahan baru tersimpan setelah Anda klik **Simpan Ujian**.',
      teksYa: 'Ya, Kembalikan'
    }))) return;
    Guru.muatEditorPesanNilaiTka('');
  },

  // Draft TKA -> entri JSON; hanya yang berbeda dari default.
  ambilPesanNilaiTkaRows_() {
    const def = Guru.pesanDefaultTka_();
    const rows = [];
    Guru.NILAI_TKA.forEach((v, k) => {
      const teks = String((Guru.pesanTkaDraft || [])[k] || '').trim();
      if (!teks || teks === def[k]) return;
      rows.push({ tka: v.toFixed(2), pesan: teks });
    });
    return rows;
  },

  // Template Word: tabel 2 kolom (Nilai | Pesan), 31 baris nilai TKA, berisi pesan yang sedang ada di editor.
  unduhTemplatePesanNilaiTkaDocx() {
    const rows = Guru.NILAI_TKA.map((v, k) => [fmtNilai_(v), String(Guru.pesanTkaDraft[k] || '')]);
    const items = [
      { text: 'TEMPLATE PESAN HASIL PER NILAI TKA — CBT Online', heading: true },
      { text: 'Isi/ubah kolom "Pesan" pada tabel di bawah. SATU BARIS = SATU NILAI TKA (31 nilai: 0,00 sampai 100,00). Jangan mengubah kolom "Nilai" dan baris judul tabel. Pesan yang dikosongkan akan memakai pesan default. Setelah selesai, simpan file lalu klik "Import TKA dari Word" pada halaman pengaturan ujian, kemudian klik "Simpan Ujian".' },
      { table: { headers: ['Nilai', 'Pesan'], rows, widths: [1500, 13000] } }
    ];
    unduhDocx_('Template_Pesan_Nilai_TKA_CBT.docx', items);
    toast('Template pesan nilai TKA (.docx) berhasil diunduh.', 'success');
  },

  // Baca .docx -> isi editor TKA (BELUM tersimpan sampai guru klik Simpan Ujian).
  // Format utama: tabel kolom Nilai & Pesan. Nilai boleh "83,33" atau "83.33". Cadangan: paragraf "83,33: pesan".
  async importPesanNilaiTkaDariDocx(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    try { await muatPustaka_('mammoth'); } catch (err) { toast('Pustaka pembaca .docx belum termuat. ' + err.message, 'error'); ev.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const hasil = await mammoth.convertToHtml({ arrayBuffer: e.target.result }, { convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: '' })) });
        const dom = new DOMParser().parseFromString(hasil.value, 'text/html');
        const teksSel = (td) => {
          const klon = td.cloneNode(true);
          klon.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
          const ps = Array.from(klon.querySelectorAll('p'));
          const t = ps.length ? ps.map(p => p.textContent.trim()).filter(Boolean).join('\n') : klon.textContent.trim();
          return t.trim();
        };
        // "83,33" / "83.33" / "83,3333" -> indeks 0..30 pada NILAI_TKA (toleransi 0,005); selain itu null
        const cariIndeks = (str) => {
          const t = String(str || '').replace(/\s+/g, '').replace(',', '.');
          if (!/^\d{1,3}(\.\d{1,4})?$/.test(t)) return null;
          const v = Number(t);
          const k = Guru.NILAI_TKA.findIndex(x => Math.abs(x - v) < 0.005);
          return k >= 0 ? k : null;
        };
        const entri = []; // {k,pesan}
        const peringatan = [];
        for (const tbl of Array.from(dom.querySelectorAll('table'))) {
          const trList = Array.from(tbl.querySelectorAll('tr'));
          if (!trList.length) continue;
          const header = Array.from(trList[0].querySelectorAll('th,td')).map(td => kunciHeader_(td.textContent));
          let iNilai = header.indexOf('nilai'), iPesan = header.indexOf('pesan');
          if (iNilai < 0 || iPesan < 0) { iNilai = 0; iPesan = 1; }
          trList.slice(1).forEach((tr, n) => {
            const sel = Array.from(tr.querySelectorAll('th,td'));
            if (sel.length <= Math.max(iNilai, iPesan)) return;
            const teksNilai = sel[iNilai].textContent.trim();
            const pesan = teksSel(sel[iPesan]);
            const k = cariIndeks(teksNilai);
            if (k === null) { if (pesan || teksNilai) peringatan.push('Baris ' + (n + 2) + ': nilai "' + teksNilai + '" bukan salah satu dari 31 nilai TKA.'); return; }
            entri.push({ k, pesan });
          });
        }
        if (!entri.length) { // cadangan: paragraf biasa
          dom.querySelectorAll('p').forEach((p, n) => {
            const m = /^\s*(\d{1,3}(?:[.,]\d{1,4})?)\s*[:=\t)]\s*([\s\S]+)$/.exec(p.textContent);
            if (!m) return;
            const k = cariIndeks(m[1]);
            if (k === null) { peringatan.push('Paragraf ' + (n + 1) + ': nilai "' + m[1] + '" bukan salah satu dari 31 nilai TKA.'); return; }
            entri.push({ k, pesan: m[2].trim() });
          });
        }
        if (!entri.length) { toast('Tidak ada pesan yang terbaca. Pakai template TKA: tabel dengan kolom "Nilai" dan "Pesan".', 'error'); return; }
        const dihitung = new Set(); let kosong = 0;
        entri.forEach(r => {
          if (!r.pesan) { kosong++; return; }
          Guru.pesanTkaDraft[r.k] = r.pesan; dihitung.add(r.k);
        });
        Guru.renderEditorPesanNilaiTka();
        toast(`${dihitung.size} nilai TKA terisi dari Word${kosong ? ` (${kosong} baris kosong dilewati)` : ''}. Klik "Simpan Ujian" untuk menyimpan.`, 'success');
        if (peringatan.length) Dialog.info({
          judul: 'Impor Selesai, Ada Baris Dilewati', tipe: 'warning', ikon: 'fa-file-circle-exclamation',
          pesan: 'Data berhasil diimpor, **tetapi** beberapa baris dilewati:',
          daftar: peringatan.slice(0, 15).concat(peringatan.length > 15 ? ['...dan ' + (peringatan.length - 15) + ' lainnya.'] : [])
        });
      } catch (err) {
        toast('Gagal membaca file .docx: ' + err.message, 'error');
      } finally {
        ev.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  },

  async init() {
    await muatTemaGlobal();
    Guru.muatDashboard();
    UI.mulaiAutoRefreshGuru('tab-dashboard');
  },

  // ---------------- DASHBOARD ----------------
  // Halaman pertama yang dilihat guru setelah masuk: kartu-kartu ringkasan
  // (jumlah soal, ujian, siswa, dll), Aksi Cepat, dan daftar Ujian Terbaru.
  // Menarik ulang Bank Soal/Ujian/Siswa supaya angkanya selalu terbaru --
  // fungsi-fungsi itu juga tetap merender tab masing-masing di belakang
  // layar (aman dipanggil walau tab-nya sedang tidak aktif).
  async muatDashboard() {
    const namaGuru = (state.user && state.user.nama) || 'Guru';
    const elNama = document.getElementById('dash-nama'); if (elNama) elNama.textContent = namaGuru;
    const elAv = document.getElementById('dash-avatar'); if (elAv) elAv.textContent = namaGuru.trim().charAt(0).toUpperCase();
    await Promise.all([Guru.muatBankSoal(), Guru.muatDaftarUjian(), Guru.muatDaftarSiswa()]);
    Guru.renderDashboard();
  },

  renderDashboard() {
    const cont = document.getElementById('dashboard-cards');
    if (!cont) return;
    const soal = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') !== 'arsip');
    const ujian = state.guru.ujianList || [];
    const siswa = state.guru.daftarSiswa || [];
    const now = new Date();
    const statusU = u => {
      if (u.status !== 'aktif') return 'nonaktif';
      if (!u.mulai || !u.selesai || now < new Date(u.mulai)) return 'terjadwal';
      return now > new Date(u.selesai) ? 'selesai' : 'berlangsung';
    };
    const hit = { berlangsung: 0, terjadwal: 0, selesai: 0, nonaktif: 0 };
    ujian.forEach(u => hit[statusU(u)]++);
    const mapel = {};
    soal.forEach(s => { const k = s.kategori || 'Tanpa mapel'; mapel[k] = (mapel[k] || 0) + 1; });
    const online = siswa.filter(s => s.online).length;
    const set = (id, v, html) => { const el = document.getElementById(id); if (el) el[html ? 'innerHTML' : 'textContent'] = v; };

    set('dash-date', now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    set('dash-mode-chip', modeServerAktif() ? 'Tersambung ke Google Sheets' : 'Mode lokal');
    set('dash-ringkas', hit.berlangsung > 0
      ? `${hit.berlangsung} ujian sedang berlangsung dan ${online} siswa sedang login. Pantau jalannya ujian dari menu Pemantauan.`
      : `Belum ada ujian yang berlangsung saat ini. ${hit.terjadwal} ujian dijadwalkan dan ${siswa.length} siswa terdaftar.`);

    const kartu = [
      { ico: 'fa-layer-group', label: 'Total bank soal', nilai: soal.length, sub: `di ${Object.keys(mapel).length} mapel`, tab: 'tab-bank-soal', warna: '#6f9f94' },
      { ico: 'fa-bolt', label: 'Ujian berlangsung', nilai: hit.berlangsung, sub: 'sedang aktif saat ini', tab: 'tab-pemantauan', warna: '#e58a72' },
      { ico: 'fa-calendar-days', label: 'Total ujian', nilai: ujian.length, sub: `${hit.terjadwal} akan datang`, tab: 'tab-ujian', warna: '#e9b44c' },
      { ico: 'fa-users', label: 'Siswa terdaftar', nilai: siswa.length, sub: `${online} sedang login`, tab: 'tab-siswa', warna: '#8fa4d8' }
    ];
    cont.innerHTML = kartu.map(k => `
      <div class="dash-card" style="--dash-warna:${k.warna}" onclick="UI.gantiTabGuru('${k.tab}')">
        <div class="dash-card-ico"><i class="fa-solid ${k.ico}"></i></div>
        <div class="dash-card-label">${k.label}</div>
        <div class="dash-card-nilai">${k.nilai}</div>
        <div class="dash-card-sub">${k.sub}</div>
      </div>`).join('');

    // Grafik pil: 7 mapel dengan soal terbanyak
    const top = Object.entries(mapel).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const warnaPil = ['#e58a72', '#e9b44c', '#8fb3a8', '#8fa4d8', '#c79bc8', '#7fbf9a', '#e8a0b4'];
    const maks = top.length ? top[0][1] : 1;
    set('dash-chart-mapel', top.length ? `<div class="pill-chart">` + top.map(([k, n], i) => `
      <div class="pill-col" title="${escapeHtml_(k)}: ${n} soal">
        <span class="pill-val">${n}</span>
        <div class="pill" style="--pc:${warnaPil[i]};height:${Math.max(12, Math.round(n / maks * 78))}%"></div>
        <span class="pill-lbl">${escapeHtml_(k)}</span>
      </div>`).join('') + `</div>` : '<p class="kosong-info">Belum ada soal. Tambahkan soal di menu Bank Soal.</p>', true);

    // Donut status ujian
    const bagian = [['Berlangsung', hit.berlangsung, '#6f9f94'], ['Akan datang', hit.terjadwal, '#e9b44c'], ['Selesai', hit.selesai, '#8fa4d8'], ['Nonaktif', hit.nonaktif, '#e58a72']];
    let acc = 0;
    const stop = ujian.length ? bagian.map(([, n, c]) => { const dari = acc; acc += n / ujian.length * 100; return `${c} ${dari}% ${acc}%`; }).join(',') : 'var(--c-line) 0 100%';
    set('dash-donut', `<div class="donut-wrap">
      <div class="donut" style="--dg:conic-gradient(${stop})"><div class="donut-mid"><b>${ujian.length}</b><span>Ujian</span></div></div>
      <div class="legend-list">${bagian.map(([l, n, c]) => `<div class="legend-row"><span class="dot" style="--lc:${c}"></span>${l}<span class="val">${ujian.length ? Math.round(n / ujian.length * 100) : 0}% (${n})</span></div>`).join('')}</div>
    </div>`, true);

    // Tabel ujian terbaru (5 teratas; pencarian menelusuri semua ujian)
    const contUjian = document.getElementById('dashboard-ujian-terbaru');
    if (!contUjian) return;
    if (ujian.length === 0) {
      contUjian.innerHTML = '<p class="kosong-info">Belum ada ujian. Klik "Buat Ujian Baru" untuk memulai.</p>';
      return;
    }
    const label = { berlangsung: ['ok', 'Berlangsung'], terjadwal: ['warn', 'Akan datang'], selesai: ['mute', 'Selesai'], nonaktif: ['no', 'Nonaktif'] };
    contUjian.innerHTML = `<table class="ledger"><thead><tr><th>Judul</th><th>Token</th><th>Jadwal</th><th>Status</th></tr></thead><tbody>` +
      ujian.slice().reverse().map((u, i) => {
        const [kls, txt] = label[statusU(u)];
        return `<tr style="cursor:pointer;${i >= 5 ? 'display:none' : ''}" data-i="${i}" data-cari="${escapeHtml_((u.judul + ' ' + u.token).toLowerCase())}" onclick="UI.gantiTabGuru('tab-ujian')">
          <td><strong>${escapeHtml_(u.judul)}</strong></td>
          <td style="white-space:nowrap"><code>${u.token}</code> <button type="button" class="btn-salin-token" title="Salin token" aria-label="Salin token ${u.token}" onclick="event.stopPropagation();salinToken('${u.token}', this)">📋</button></td>
          <td style="font-size:.8rem">${formatTanggalWita_(u.mulai)}<br>s/d ${formatTanggalWita_(u.selesai)}</td>
          <td><span class="badge ${kls}">${txt}</span></td>
        </tr>`;
      }).join('') + `</tbody></table>`;
  },

  filterDashboardUjian(q) {
    q = String(q || '').toLowerCase().trim();
    document.querySelectorAll('#dashboard-ujian-terbaru tr[data-cari]').forEach(tr => {
      tr.style.display = (q ? tr.dataset.cari.includes(q) : Number(tr.dataset.i) < 5) ? '' : 'none';
    });
  },

  // ---------------- BANK SOAL ----------------
  // Mengambil SEMUA soal milik guru ini dari server sekali (tidak difilter di sisi
  // server), lalu memfilter & merender di klien lewat renderDaftarSoal() — supaya
  // ganti-ganti dropdown kategori/sub-kategori terasa instan tanpa round-trip baru,
  // dan dropdown sub-kategori selalu lengkap (pola sama seperti filter Kelas di tab
  // Data Siswa).
  async muatBankSoal(paksa) {
    const [res, resUjian] = await Promise.all([
      ambilBankSoal_(paksa === true),
      api('getDaftarUjian', { guruId: state.user.id }),
      surveiAda_('muatPaket') ? Promise.resolve(Survei.muatPaket(true)).catch(() => null) : null
    ]);
    const cont = document.getElementById('daftar-bank-soal');
    if (!res.ok) return gagalMuat_(cont, 'Gagal memuat: ' + res.error);
    state.guru.bankSoal = res.data;
    if (resUjian.ok) state.guru.ujianList = resUjian.data; // dipakai untuk badge "pernah dipakai" (Riwayat)
    Guru.renderUlangBankSoal_();
  },

  // Gambar ulang tampilan Bank Soal dari state lokal TANPA mengunduh ulang dari
  // server (dipakai setelah hapus/arsip supaya layar langsung berubah).
  renderUlangBankSoal_() {
    Guru.perbaruiDaftarSubkategoriSoal();
    Guru.perbaruiDaftarKategoriSoal();
    Guru.renderMapelGrid();
    Guru.renderDaftarSoal();
    if (state.guru.viewBankSoal === 'arsip') Guru.renderGridArsipKategori();
    if (state.guru.viewBankSoal === 'arsip-kategori') Guru.renderDaftarArsipKategori();
  },

  // Terapkan perubahan ke state lokal setelah server mengonfirmasi berhasil.
  hapusDariStateLokal_(idList) {
    const set = new Set(idList.map(String));
    state.guru.bankSoal = (state.guru.bankSoal || []).filter(s => !set.has(String(s.id)));
  },
  ubahStatusDiStateLokal_(idList, status) {
    const set = new Set(idList.map(String));
    (state.guru.bankSoal || []).forEach(s => { if (set.has(String(s.id))) s.status = status; });
  },

  // ---------------- BANK SOAL: GRID MAPEL (tampilan kartu per kategori) ----------------
  renderMapelGrid() {
    const cont = document.getElementById('grid-mapel-list');
    if (!cont) return;
    const semua = state.guru.bankSoal || [];
    const peta = {};
    semua.forEach(s => {
      const k = s.kategori || '(tanpa kategori)';
      const arsip = (s.status || 'aktif') === 'arsip';
      peta[k] = peta[k] || { total: 0, arsip: 0 };
      peta[k].total++;
      if (arsip) peta[k].arsip++;
    });
    // Mapel yang SELURUH soalnya sudah diarsipkan (0 soal aktif) tidak lagi
    // ditampilkan di grid utama -- tetap bisa ditemukan & dikembalikan lewat
    // tombol "🗄 Arsip" (lihat Guru.bukaArsipSoal). Begitu 1 soal saja
    // dikembalikan, mapelnya otomatis muncul lagi di sini.
    Object.values(bacaSemuaMetaMapel_()).forEach(m => {
      if (m && m.buatan && !Object.keys(peta).some(k => samaTeks_(k, m.buatan))) peta[m.buatan] = { total: 0, arsip: 0, kosong: true };
    });
    const unik = Object.keys(peta)
      .filter(k => (peta[k].kosong || (peta[k].total - peta[k].arsip) > 0) && Guru._cocokKartuBankSoal_(k, semua.filter(s => samaTeks_(s.kategori, k))))
      .sort((a, b) => labelKategori(a).localeCompare(labelKategori(b), 'id'));
    const jumlahArsip = semua.filter(s => (s.status || 'aktif') === 'arsip').length;
    const tombolArsip = document.getElementById('btn-lihat-arsip');
    if (tombolArsip) tombolArsip.textContent = `🗄 Arsip${jumlahArsip ? ' (' + jumlahArsip + ')' : ''}`;
    // Status pemakaian tiap Mapel (dari daftar ujian): 'pakai' = ada ujian yang sedang berlangsung,
    // 'selesai' = pernah dipakai & sudah lewat, 'baru' = belum pernah dipakai. '' = daftar ujian belum termuat.
    const statusPakai_ = (kat) => {
      const lu = state.guru.ujianList; if (!Array.isArray(lu)) return '';
      const mirip = lu.filter(u => samaTeks_(u.kategori, kat)).map(u => statusUjian_(u));
      if (mirip.indexOf('berlangsung') >= 0) return 'pakai';
      if (mirip.indexOf('selesai') >= 0) return 'selesai';
      return 'baru';
    };
    const CHIP_PAKAI_ = { pakai: ['mc-live', 'Sedang digunakan'], selesai: ['mc-check', 'Selesai digunakan'], baru: ['mc-spark', 'Soal baru'] };
    const kartu = unik.map(k => {
      const meta = ambilMetaMapel_(k);
      const jumlahAktif = peta[k].total - peta[k].arsip;
      const stp = statusPakai_(k);
      const chipP = stp ? `<span class="mc-chip ${CHIP_PAKAI_[stp][0]}" title="Status pemakaian soal pada ujian">${CHIP_PAKAI_[stp][1]}</span>` : '';
      return `
      <div class="mapel-card${stp ? ' mc-' + stp : ''}" style="--mapel-warna:${meta.warna}">
        <button type="button" class="mapel-card-hapus mapel-card-ubah" title="Ubah nama Mapel ini (mis. Literasi menjadi Literasi 1)" onclick="event.stopPropagation();Guru.ubahNamaKategori('${escapeHtml_(k).replace(/'/g, "\\'")}')">✏️</button>
        <button type="button" class="mapel-card-hapus" title="Arsipkan seluruh soal Mapel ini" onclick="event.stopPropagation();Guru.hapusKategoriSoal('${escapeHtml_(k).replace(/'/g, "\\'")}')">🗑</button>
        <div class="mapel-card-ico">💡</div>
        <div class="mapel-card-badges">
          ${chipP}
          <span class="badge umum">UMUM</span>
          ${surveiAda_('badgePaket') ? Survei.badgePaket(k) : ''}
          ${surveiAda_('badgeBelumLengkap') ? Survei.badgeBelumLengkap(k) : ''}
        </div>
        <div class="mapel-card-judul">${escapeHtml_(labelKategori(k))}</div>
        <div class="mapel-card-jumlah">Total Soal: <strong>${jumlahAktif}</strong>${peta[k].arsip ? ` <span class="subtitle" style="display:inline">(+${peta[k].arsip} arsip)</span>` : ''}</div>
        <div class="mapel-card-aksi">
          <button type="button" class="accent small" style="flex:1" onclick="Guru.bukaKelolaSoal('${escapeHtml_(k).replace(/'/g, "\\'")}')">Kelola Soal</button>
          <button type="button" class="secondary small icon" title="Pratinjau seluruh soal Mapel ini (tampilan sama persis dengan siswa)" onclick="event.stopPropagation();Guru.pratinjauKategoriSoal('${escapeHtml_(k).replace(/'/g, "\\'")}')">👁</button>
        </div>
      </div>`;
    }).join('');
    cont.innerHTML = kartu + `
      <div class="mapel-card mapel-card-add" onclick="Guru.tambahMapelBaru()">
        <div class="mapel-card-add-ico">+</div>
        <div class="mapel-card-add-label">Tambah Mapel Baru</div>
      </div>`;
  },

  async tambahMapelBaru() {
    const nama = await Dialog.input({
      judul: 'Tambah Mapel Baru', ikon: 'fa-folder-plus',
      pesan: 'Buat mapel / kategori baru untuk mengelompokkan soal.',
      label: 'Nama Mapel / Kategori', placeholder: 'Contoh: Matematika', maksimal: 60, wajib: true, pesanWajib: 'Nama mapel tidak boleh kosong.',
      chips: ['Matematika', 'Simulasi', 'Tryout'], teksYa: 'Buat Mapel'
    });
    if (!nama || !nama.trim()) return;
    const bersih = nama.trim();
    // Pakai ejaan yang sudah ada kalau mapel ini sebenarnya sudah ada (beda huruf besar/kecil saja).
    const ada = (state.guru.bankSoal || []).map(x => x.kategori).find(k => samaTeks_(k, bersih));
    const namaFinal = ada || bersih;
    ambilMetaMapel_(namaFinal, true); // siapkan warna & tandai sbg mapel buatan guru
    Guru.bukaKelolaSoal(namaFinal);
  },

  // ---------------- BANK SOAL: KELOLA SOAL (1 mapel/kategori, dgn tab tipe soal) ----------------
  bukaKelolaSoal(kategori) {
    state.guru.viewBankSoal = 'kelola';
    state.guru.kategoriKelola = kategori;
    state.guru.tipeTabKelola = 'pilihan_ganda';
    document.getElementById('grid-mapel-view').classList.add('hidden');
    document.getElementById('arsip-soal-view').classList.add('hidden');
    document.getElementById('arsip-kategori-view').classList.add('hidden');
    document.getElementById('kelola-soal-view').classList.remove('hidden');
    document.getElementById('kelola-soal-judul').textContent = labelKategori(kategori);
    const meta = ambilMetaMapel_(kategori);
    const elTokenLama = document.getElementById('kelola-soal-token'); if (elTokenLama) elTokenLama.textContent = '';
    const filterSel = document.getElementById('filter-kategori-soal');
    if (filterSel) filterSel.value = kategori;
    UI.renderTipeTabs();
    Guru.renderDaftarSoal();
    if (surveiAda_('bukaKategoriKelola')) Survei.bukaKategoriKelola();
  },

  kembaliKeGridMapel() {
    state.guru.viewBankSoal = 'grid';
    document.getElementById('kelola-soal-view').classList.add('hidden');
    document.getElementById('arsip-soal-view').classList.add('hidden');
    document.getElementById('arsip-kategori-view').classList.add('hidden');
    document.getElementById('grid-mapel-view').classList.remove('hidden');
    Guru.renderMapelGrid();
  },

  // ---------------- BANK SOAL: ARSIP ----------------
  // LEVEL A (arsip-soal-view): grid kartu per KATEGORI yang punya soal arsip -- persis
  // seperti grid Mapel di Bank Soal, tapi khusus kategori yang (sebagian/seluruh) soalnya
  // sudah diarsipkan (mis. lewat "Hapus Kategori" di Bank Soal, lihat hapusKategoriSoal).
  // LEVEL B (arsip-kategori-view, lihat Guru.bukaArsipKategori): daftar SOAL di 1 kategori
  // arsip tsb, dengan aksi per-soal (kembalikan/hapus permanen) MAUPUN aksi borongan utk
  // seluruh kategori sekaligus (Guru.kembalikanKategoriArsip / hapusKategoriArsipPermanen).
  bukaArsipSoal() {
    state.guru.viewBankSoal = 'arsip';
    document.getElementById('grid-mapel-view').classList.add('hidden');
    document.getElementById('kelola-soal-view').classList.add('hidden');
    document.getElementById('arsip-kategori-view').classList.add('hidden');
    document.getElementById('arsip-soal-view').classList.remove('hidden');
    Guru.renderGridArsipKategori();
  },

  renderGridArsipKategori() {
    const cont = document.getElementById('grid-arsip-kategori-list');
    if (!cont) return;
    const arsip = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') === 'arsip');
    const peta = {};
    arsip.forEach(s => { const k = s.kategori || '(tanpa kategori)'; peta[k] = (peta[k] || 0) + 1; });
    const unik = Object.keys(peta).sort((a, b) => labelKategori(a).localeCompare(labelKategori(b), 'id'));
    const tombolArsip = document.getElementById('btn-lihat-arsip');
    if (tombolArsip) tombolArsip.textContent = `🗄 Arsip${arsip.length ? ' (' + arsip.length + ')' : ''}`;
    if (unik.length === 0) { cont.innerHTML = '<p class="subtitle">Arsip masih kosong. Kategori/soal yang dihapus dari Bank Soal akan muncul di sini sebagai kartu tersendiri.</p>'; return; }
    cont.innerHTML = unik.map(k => {
      const meta = ambilMetaMapel_(k);
      const kAman = escapeHtml_(k).replace(/'/g, "\\'");
      return `
      <div class="mapel-card" style="--mapel-warna:${meta.warna};opacity:.85" onclick="Guru.bukaArsipKategori('${kAman}')">
        <div class="mapel-card-ico">🗄</div>
        <div class="mapel-card-badges">
          <span class="badge no">Diarsipkan</span>
        </div>
        <div class="mapel-card-judul">${escapeHtml_(labelKategori(k))}</div>
        <div class="mapel-card-jumlah">Soal di arsip: <strong>${peta[k]}</strong></div>
        <div class="mapel-card-aksi">
          <button type="button" class="accent small" style="flex:1" onclick="event.stopPropagation();Guru.bukaArsipKategori('${kAman}')">Lihat Soal</button>
          <button type="button" class="secondary small icon" title="Kembalikan semua soal kategori ini ke Bank Soal" onclick="event.stopPropagation();Guru.kembalikanKategoriArsip('${kAman}')">↩</button>
          <button type="button" class="secondary small icon" title="Hapus permanen semua soal kategori ini" onclick="event.stopPropagation();Guru.hapusKategoriArsipPermanen('${kAman}')">🗑</button>
        </div>
      </div>`;
    }).join('');
  },

  // LEVEL B: daftar soal di 1 kategori arsip. Dipanggil dgn parameter kategori saat masuk
  // dari kartu Arsip, ATAU tanpa parameter oleh tombol borongan di header saat sudah di
  // dalam halaman ini (memakai state.guru.kategoriArsipKelola yg tersimpan).
  bukaArsipKategori(kategori) {
    state.guru.viewBankSoal = 'arsip-kategori';
    state.guru.kategoriArsipKelola = kategori;
    document.getElementById('grid-mapel-view').classList.add('hidden');
    document.getElementById('kelola-soal-view').classList.add('hidden');
    document.getElementById('arsip-soal-view').classList.add('hidden');
    document.getElementById('arsip-kategori-view').classList.remove('hidden');
    document.getElementById('arsip-kategori-judul').textContent = labelKategori(kategori);
    Guru.renderDaftarArsipKategori();
  },

  kembaliKeArsipGrid() {
    document.getElementById('arsip-kategori-view').classList.add('hidden');
    Guru.bukaArsipSoal();
  },

  renderDaftarArsipKategori() {
    const cont = document.getElementById('daftar-arsip-kategori-soal');
    if (!cont) return;
    const kategori = state.guru.kategoriArsipKelola;
    const data = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') === 'arsip' && samaTeks_(s.kategori, kategori));
    // Soal terakhir di kategori ini baru saja dikembalikan/dihapus dari tombol per-soal
    // di bawah -> kategorinya otomatis tidak ada lagi di Arsip, kembali ke grid Arsip.
    if (data.length === 0) { Guru.kembaliKeArsipGrid(); return; }
    ['btn-arsip-kategori-kembalikan', 'btn-arsip-kategori-hapus'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.onclick = () => (id === 'btn-arsip-kategori-kembalikan' ? Guru.kembalikanKategoriArsip(kategori) : Guru.hapusKategoriArsipPermanen(kategori));
    });
    cont.innerHTML = data.map((s, i) => `
      <div class="soal-item">
        <div class="soal-item-nomor">${i + 1}</div>
        <div class="soal-item-body">
          <div class="meta">${labelKategori(s.kategori)}${s.subkategori ? ' • ' + escapeHtml_(s.subkategori) : ''}${s.topik ? ' • ' + escapeHtml_(s.topik) : ''} • ${labelTipe(s.tipe)} • Bobot ${s.bobot} • ${labelKesulitan(s.tingkat_kesulitan)} • <span class="badge no">Arsip</span></div>
          ${(() => { const g = soalBergambar_(s.pertanyaan, s.gambar ? tagGambarAman_(s.gambar, '', 'Gambar soal') : ''); return '<div>' + g.teks + '</div>' + g.luar; })()}
          <div class="aksi">
            <button class="secondary small" onclick="Guru.kembalikanSoal('${s.id}')">↩ Kembalikan ke Bank Soal</button>
            <button class="danger small" onclick="Guru.hapusSoalPermanen('${s.id}')">🗑 Hapus Permanen</button>
          </div>
        </div>
      </div>`).join('');
    renderMatika(cont);
  },

  // Aksi borongan 1 kategori penuh -- dipanggil baik dari kartu grid Arsip maupun dari
  // tombol header saat sudah membuka Level B (lihat renderDaftarArsipKategori). Kalau
  // dipanggil tanpa argumen, ambil dari state.guru.kategoriArsipKelola (lagi buka Level B).
  async kembalikanKategoriArsip(kategori) {
    kategori = kategori || state.guru.kategoriArsipKelola;
    const cocok = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') === 'arsip' && samaTeks_(s.kategori, kategori));
    if (cocok.length === 0) return;
    if (!(await Dialog.konfirmasi({
      judul: 'Kembalikan Semua Soal Arsip?', tipe: 'info', ikon: 'fa-box-open',
      pesan: `**${cocok.length} soal** arsip di mapel **${labelKategori(kategori)}** akan dikembalikan ke Bank Soal dan bisa dipakai lagi di ujian.`,
      teksYa: 'Ya, Kembalikan'
    }))) return;
    toast(`Mengembalikan ${cocok.length} soal...`);
    const idList = cocok.map(s => s.id);
    const res = await api('ubahStatusSoalBanyak', { ids: JSON.stringify(idList), status: 'aktif' });
    const gagal = res.ok ? 0 : cocok.length;
    if (res.ok) Guru.ubahStatusDiStateLokal_(idList, 'aktif');
    toast(gagal ? `Gagal mengembalikan: ${res.error}` : `${cocok.length} soal di kategori "${labelKategori(kategori)}" dikembalikan ke Bank Soal.`, gagal ? 'error' : 'success');
    Guru.renderUlangBankSoal_();
    if (document.getElementById('arsip-kategori-view').classList.contains('hidden')) Guru.renderGridArsipKategori();
    else Guru.renderDaftarArsipKategori();
  },

  async hapusKategoriArsipPermanen(kategori) {
    kategori = kategori || state.guru.kategoriArsipKelola;
    const cocok = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') === 'arsip' && samaTeks_(s.kategori, kategori));
    if (cocok.length === 0) return;
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Permanen Semua Soal Arsip?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `**${cocok.length} soal** arsip di mapel **${labelKategori(kategori)}** akan dihapus selamanya.\n\nTindakan ini **tidak bisa dibatalkan**.`,
      ketik: 'HAPUS', teksYa: 'Hapus Permanen'
    }))) return;
    toast(`Menghapus ${cocok.length} soal...`);
    const idList = cocok.map(s => s.id);
    const res = await api('hapusSoalBanyak', { ids: JSON.stringify(idList) });
    const gagal = res.ok ? 0 : cocok.length;
    if (res.ok) {
      Guru.hapusDariStateLokal_(idList);
      // paket survei kategori ini ikut dihapus bila tak ada lagi soal (aktif maupun arsip) yang memakainya
      if (!(state.guru.bankSoal || []).some(x => samaTeks_(x.kategori, kategori))) {
        try { await api('hapusPaketSurvei', { guruId: state.user.id, kategori, jenis: '' }); if (surveiAda_('muatPaket')) await Survei.muatPaket(true); } catch (e) { }
      }
    }
    toast(gagal ? `Gagal menghapus: ${res.error}` : `Kategori "${labelKategori(kategori)}" dihapus permanen dari Arsip (${cocok.length} soal).`, gagal ? 'error' : 'success');
    Guru.renderUlangBankSoal_();
    if (document.getElementById('arsip-kategori-view').classList.contains('hidden')) Guru.renderGridArsipKategori();
    else Guru.renderDaftarArsipKategori();
  },

  gantiTipeTabKelola(tipe) {
    state.guru.tipeTabKelola = tipe;
    UI.renderTipeTabs();
    Guru.renderDaftarSoal();
  },

  perbaruiDaftarSubkategoriSoal() {
    const unik = [...new Set((state.guru.bankSoal || []).map(s => s.subkategori).filter(Boolean))].sort();
    const datalist = document.getElementById('daftar-subkategori-soal');
    if (datalist) datalist.innerHTML = unik.map(k => `<option value="${escapeHtml_(k)}">`).join('');
    const select = document.getElementById('filter-subkategori-soal');
    if (select) {
      const nilaiSaatIni = select.value;
      select.innerHTML = '<option value="">Semua sub-kategori</option>' + unik.map(k => `<option value="${escapeHtml_(k)}">${escapeHtml_(k)}</option>`).join('');
      select.value = unik.includes(nilaiSaatIni) ? nilaiSaatIni : '';
    }
  },

  // Kategori/nama soal kini bebas diketik (bukan daftar tetap Kuis/Ulangan
  // Harian/UTS/UAS saja) — daftar pilihan di filter Bank Soal, datalist form
  // Tambah Soal, dan dropdown Buat Ujian semuanya DITURUNKAN otomatis dari
  // kategori yang sedang dipakai soal AKTIF (belum diarsipkan). Kategori baru
  // otomatis muncul di sini begitu ada 1 soal aktif memakainya; kategori yang
  // semua soalnya diarsipkan otomatis hilang dari daftar (lihat hapusKategoriSoal).
  perbaruiDaftarKategoriSoal() {
    const aktif = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') !== 'arsip');
    const unik = [...new Set(aktif.map(s => s.kategori).filter(Boolean))].sort((a, b) => labelKategori(a).localeCompare(labelKategori(b), 'id'));

    const datalist = document.getElementById('daftar-kategori-soal');
    if (datalist) datalist.innerHTML = unik.map(k => `<option value="${escapeHtml_(k)}">`).join('');

    const filterSel = document.getElementById('filter-kategori-soal');
    if (filterSel) {
      const nilaiSaatIni = filterSel.value;
      filterSel.innerHTML = '<option value="">Semua kategori</option>' + unik.map(k => `<option value="${escapeHtml_(k)}">${escapeHtml_(labelKategori(k))}</option>`).join('');
      filterSel.value = unik.includes(nilaiSaatIni) ? nilaiSaatIni : '';
    }

    const ujianSel = document.getElementById('ujian-kategori');
    if (ujianSel) {
      const nilaiSaatIni = ujianSel.value;
      ujianSel.innerHTML = unik.length
        ? unik.map(k => `<option value="${escapeHtml_(k)}">${escapeHtml_(labelKategori(k))}</option>`).join('')
        : '<option value="">(Belum ada soal aktif)</option>';
      if (unik.includes(nilaiSaatIni)) ujianSel.value = nilaiSaatIni;
    }
  },

  renderDaftarSoal() {
    const cont = document.getElementById('daftar-bank-soal');
    // Di halaman "Kelola Soal" (Level B), kategori difilter berdasarkan state.guru.kategoriKelola
    // langsung (bukan lewat <select> tersembunyi) supaya tetap benar walau mapel baru belum
    // punya opsi di dropdown (mis. Mapel baru yang masih 0 soal) -- lihat Guru.bukaKelolaSoal.
    const filterKategori = state.guru.viewBankSoal === 'kelola'
      ? state.guru.kategoriKelola
      : (document.getElementById('filter-kategori-soal')?.value || '');
    const filterSubkategori = document.getElementById('filter-subkategori-soal')?.value || '';
    const filterStatus = document.getElementById('filter-status-soal')?.value || 'aktif';
    const hanyaRiwayat = document.getElementById('filter-riwayat-soal')?.checked || false;
    const hanyaBelumKunci = document.getElementById('filter-belum-kunci-soal')?.checked || false;
    const semua = state.guru.bankSoal || [];

    // id soal -> daftar judul ujian yang memakainya (dipakai untuk badge & filter Riwayat)
    const dipakaiDi = {};
    (state.guru.ujianList || []).forEach(u => {
      String(u.soal_ids || '').split(',').filter(Boolean).forEach(id => {
        (dipakaiDi[id] = dipakaiDi[id] || []).push(u.judul);
      });
    });

    const tipeTab = state.guru.viewBankSoal === 'kelola' ? state.guru.tipeTabKelola : '';

    let data = semua;
    if (filterStatus !== 'semua') data = data.filter(s => (s.status || 'aktif') === filterStatus);
    if (filterKategori) data = data.filter(s => samaTeks_(s.kategori, filterKategori));
    if (filterSubkategori) data = data.filter(s => samaTeks_(s.subkategori, filterSubkategori));
    if (hanyaRiwayat) data = data.filter(s => dipakaiDi[s.id]);
    if (tipeTab) data = data.filter(s => (s.tipe || 'pilihan_ganda') === tipeTab);

    // Ringkasan kunci dihitung SEBELUM filter "belum ada kunci" supaya angkanya tetap utuh.
    const jumlahBelumKunci = data.filter(s => { const st = statusKunciSoal_(s); return !st.ada && !st.manual; }).length;
    const jumlahTampilSemua = data.length;
    if (hanyaBelumKunci) data = data.filter(s => { const st = statusKunciSoal_(s); return !st.ada && !st.manual; });

    if (semua.length === 0) { cont.innerHTML = '<p class="subtitle">Belum ada soal.</p>'; return; }
    if (hanyaBelumKunci && data.length === 0) { cont.innerHTML = '<div class="kunci-ringkasan ok">✔ Semua soal di tampilan ini sudah punya kunci jawaban.</div>'; return; }
    if (data.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada soal yang cocok dengan filter/tab ini. Klik "Tambah Soal Manual" untuk membuat soal baru di tab ini.</p>'; return; }
    const ringkasanKunci = jumlahBelumKunci > 0
      ? `<div class="kunci-ringkasan warn">⚠ <strong>${jumlahBelumKunci}</strong> dari ${jumlahTampilSemua} soal <strong>belum ada kunci jawaban</strong> (ditandai garis merah). Centang "Belum ada kunci saja" untuk menyaringnya, lalu klik <em>Ubah</em> untuk memilih kunci.</div>`
      : (jumlahTampilSemua > 0 ? `<div class="kunci-ringkasan ok">✔ Semua ${jumlahTampilSemua} soal sudah punya kunci jawaban.</div>` : '');
    cont.innerHTML = ringkasanKunci + data.map((s, i) => {
      const arsip = (s.status || 'aktif') === 'arsip';
      const dipakai = dipakaiDi[s.id];
      const stKunci = statusKunciSoal_(s);
      const badgeKunci = stKunci.ada
        ? `<span class="badge ok" title="Kunci jawaban sudah ditetapkan">✔ Kunci: ${escapeHtml_(stKunci.label)}</span>`
        : (stKunci.manual ? `<span class="badge warn" title="Essay tanpa kata kunci, dikoreksi manual">✎ Koreksi manual</span>` : `<span class="badge no" title="Kunci jawaban belum ditetapkan">⚠ Belum ada kunci</span>`);
      return `
      <div class="soal-item${(!stKunci.ada && !stKunci.manual) ? ' soal-tanpa-kunci' : ''}">
        <div class="soal-item-nomor">${i + 1}</div>
        <div class="soal-item-body">
          <div class="meta">${labelKategori(s.kategori)}${s.subkategori ? ' • ' + escapeHtml_(s.subkategori) : ''}${s.topik ? ' • ' + escapeHtml_(s.topik) : ''} • ${labelTipe(s.tipe)} • Bobot ${s.bobot} • ${labelKesulitan(s.tingkat_kesulitan)} • ${badgeKunci}${arsip ? ' • <span class="badge no">Arsip</span>' : ''}${dipakai ? ` • <span class="badge warn" title="${escapeHtml_(dipakai.join(', '))}">🕘 Pernah dipakai (${dipakai.length}×)</span>` : ''}</div>
          ${(() => { const g = soalBergambar_(s.pertanyaan, s.gambar ? tagGambarAman_(s.gambar, '', 'Gambar soal') : ''); return '<div>' + g.teks + '</div>' + g.luar; })()}
          ${s.audio ? `<audio controls src="${escapeHtml_(s.audio)}" style="margin-top:.5rem;max-width:320px"></audio>` : ''}
          ${s.video ? `<video controls src="${escapeHtml_(s.video)}" style="margin-top:.5rem;max-width:320px;display:block"></video>` : ''}
          <div class="aksi">
            <button class="secondary small" onclick='Guru.pratinjauSatuSoal("${s.id}")'>👁 Pratinjau</button>
            <button class="secondary small" onclick='Guru.bukaEditSoal("${s.id}")'>✏ Ubah</button>
            ${arsip
            ? `<button class="secondary small" onclick="Guru.kembalikanSoal('${s.id}')">↩ Kembalikan ke Bank Soal</button>`
            : `<button class="secondary small" onclick="Guru.arsipkanSoal('${s.id}')">🗄 Arsipkan</button>`}
            <button class="danger small" onclick="Guru.hapusSoal('${s.id}')">🗑 Hapus</button>
          </div>
        </div>
      </div>`;
    }).join('');
    renderMatika(cont);
  },

  // ---------------- PRATINJAU SOAL (tampilan sama persis dengan siswa) ----------------
  // Memakai renderKontenSoal() yang sama persis dipakai ExamEngine.renderSoal()
  // di layar ujian siswa (lihat komentar di definisi fungsinya) -- bedanya di
  // sini interaktif:false (opsi/kotak jawaban tidak bisa diklik/diisi, murni
  // untuk dilihat guru sebelum dipakai di ujian sungguhan).
  htmlPratinjauSatuSoal(soal, nomor, total) {
    // Baris Bank Soal menyimpan opsi sebagai teks `opsi_json`, BUKAN `opsi` --
    // tanpa soalDenganOpsi_ pilihan jawaban tidak ikut tampil di pratinjau.
    const s = soalDenganOpsi_(soal);
    const st = statusKunciSoal_(soal);
    let infoKunci;
    if (st.ada) infoKunci = `<div class="pratinjau-kunci ok">✔ Kunci jawaban sudah ditetapkan: <strong>${escapeHtml_(st.label)}</strong></div>`;
    else if (st.manual) infoKunci = `<div class="pratinjau-kunci manual">✎ Soal Essay tanpa kata kunci — dikoreksi manual.</div>`;
    else infoKunci = `<div class="pratinjau-kunci no">⚠ Kunci jawaban BELUM ditetapkan — klik Ubah pada soal ini untuk memilihnya.</div>`;
    if (st.ada && s.tipe === 'uraian') { // Essay: tampilkan kata kuncinya agar jawaban yang diharapkan kelihatan
      const kk = parseKunciJson_(soal.kunci_json); const kata = (kk && Array.isArray(kk.kataKunci)) ? kk.kataKunci.filter(x => String(x).trim()) : [];
      if (kata.length) infoKunci = `<div class="pratinjau-kunci ok">✔ Kata kunci jawaban: <strong>${kata.map(x => escapeHtml_(String(x).trim())).join('</strong>, <strong>')}</strong></div>`;
    }
    const opsiPj = { nomor, total, interaktif: false, tandaiKunci: st.indeks };
    if (s.tipe === 'menjodohkan') opsiPj.kunciJodoh = parseKunciJson_(soal.kunci_json) || {};
    return `<div class="question-card" style="margin-bottom:0">${renderKontenSoal(s, opsiPj)}${infoKunci}</div>`;
  },

  bukaModalPratinjau(judul, subjudul, bodyHtml) {
    document.getElementById('pratinjau-soal-title').textContent = judul;
    document.getElementById('pratinjau-soal-subtitle').textContent = subjudul;
    const body = document.getElementById('pratinjau-soal-body');
    body.innerHTML = bodyHtml;
    document.getElementById('modal-pratinjau-soal').classList.remove('hidden');
    renderMatika(body);
  },

  pratinjauSatuSoal(id) {
    const soal = (state.guru.bankSoal || []).find(s => s.id === id);
    if (!soal) return;
    Guru.bukaModalPratinjau(
      'Pratinjau Soal',
      'Tampilan di bawah ini sama persis dengan yang dilihat siswa saat mengerjakan ujian — hanya untuk dilihat, tidak bisa diisi/disimpan.',
      Guru.htmlPratinjauSatuSoal(soal, 1, 1)
    );
  },

  pratinjauKategoriSoal(kategori) {
    const daftar = (state.guru.bankSoal || []).filter(s => samaTeks_(s.kategori, kategori) && (s.status || 'aktif') === 'aktif');
    if (daftar.length === 0) { toast('Belum ada soal aktif di Mapel ini untuk dipratinjau.', 'error'); return; }
    Guru.bukaModalPratinjau(
      `Pratinjau Seluruh Soal — ${labelKategori(kategori)}`,
      `${daftar.length} soal aktif, ditampilkan berurutan sama persis dengan yang dilihat siswa satu per satu saat ujian — hanya untuk dilihat, tidak bisa diisi/disimpan. Soal yang diarsipkan tidak disertakan.`,
      daftar.map((s, i) => Guru.htmlPratinjauSatuSoal(s, i + 1, daftar.length))
        .join('<hr style="border:none;border-top:1px solid var(--c-line);margin:1.4rem 0">')
    );
  },

  // Dipakai tombol "👁 Pratinjau Semua Soal" di header halaman Kelola Soal --
  // mempratinjau Mapel yang sedang dibuka (state.guru.kategoriKelola).
  pratinjauKategoriAktif() {
    Guru.pratinjauKategoriSoal(state.guru.kategoriKelola);
  },

  async arsipkanSoal(id) {
    const res = await api('simpanSoal', { soal: JSON.stringify({ id, status: 'arsip' }) });
    if (res.ok) { Guru.ubahStatusDiStateLokal_([id], 'arsip'); Guru.renderUlangBankSoal_(); toast('Soal dipindahkan ke Arsip.', 'success'); }
    else toast('Gagal mengarsipkan soal: ' + res.error, 'error');
  },

  async kembalikanSoal(id) {
    const res = await api('simpanSoal', { soal: JSON.stringify({ id, status: 'aktif' }) });
    if (res.ok) { Guru.ubahStatusDiStateLokal_([id], 'aktif'); Guru.renderUlangBankSoal_(); toast('Soal dikembalikan ke Bank Soal.', 'success'); }
    else toast('Gagal mengembalikan soal: ' + res.error, 'error');
  },

  bukaModalKelolaKategori() {
    Guru.renderKelolaKategori();
    document.getElementById('modal-kelola-kategori').classList.remove('hidden');
  },

  renderKelolaKategori() {
    const cont = document.getElementById('daftar-kelola-kategori');
    const aktif = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') !== 'arsip');
    const peta = {};
    aktif.forEach(s => { const k = s.kategori || '(tanpa kategori)'; peta[k] = (peta[k] || 0) + 1; });
    const unik = Object.keys(peta).sort((a, b) => labelKategori(a).localeCompare(labelKategori(b), 'id'));
    cont.innerHTML = unik.length
      ? unik.map(k => `
        <div class="row" style="align-items:center;justify-content:space-between;margin-bottom:.5rem">
          <span><strong>${escapeHtml_(labelKategori(k))}</strong> <span class="subtitle" style="display:inline">(${peta[k]} soal aktif)</span></span>
          <span style="display:flex;gap:.4rem"><button class="secondary small" data-kategori="${escapeHtml_(k).replace(/"/g, '&quot;')}" onclick="Guru.ubahNamaKategori(this.dataset.kategori)">✏️ Ubah Nama</button>
          <button class="danger small" data-kategori="${escapeHtml_(k).replace(/"/g, '&quot;')}" onclick="Guru.hapusKategoriSoal(this.dataset.kategori)">🗑 Hapus</button></span>
        </div>`).join('')
      : '<p class="subtitle">Belum ada kategori aktif. Tambahkan lewat form di bawah, atau langsung ketik nama baru saat menambah soal.</p>';
  },

  tambahKategoriBaruDanTambahSoal() {
    const nama = document.getElementById('kelola-kategori-baru').value.trim();
    if (!nama) { toast('Ketik dulu nama kategori/soal baru, mis. Tryout.', 'error'); return; }
    document.getElementById('kelola-kategori-baru').value = '';
    UI.tutupModal('modal-kelola-kategori');
    UI.bukaModalSoal();
    document.getElementById('soal-kategori').value = nama;
  },

  // "Menghapus" kategori TIDAK menghapus soal secara permanen — semua soal
  // aktif di kategori itu dipindahkan ke Arsip (bisa dikembalikan kapan saja
  // lewat filter status "Arsip"), lalu kategorinya otomatis hilang dari
  // daftar aktif karena tidak ada lagi soal aktif yang memakainya.
  // Mengganti nama Mapel/kategori (mis. "Literasi" -> "Literasi 1"): semua soal (termasuk arsip), ujian yang memakai
  // kategori itu, dan paket survei-nya ikut berganti nama; token & warna kartu tetap. Judul ujian TIDAK diubah.
  async ubahNamaKategori(kategori) {
    const lama = String(kategori == null ? '' : kategori).trim();
    if (!lama || lama === '(tanpa kategori)') { toast('Kategori ini tidak bisa diganti namanya.', 'error'); return; }
    const jumlah = (state.guru.bankSoal || []).filter(s => samaTeks_(s.kategori, lama)).length;
    const label = labelKategori(lama);
    const nama = await Dialog.input({
      judul: 'Ubah Nama Mapel', ikon: 'fa-pen',
      pesan: `Nama **${label}** akan diganti di **${jumlah} soal** (termasuk yang diarsipkan), ujian yang memakai kategori ini, dan paket survei-nya. Judul ujian tidak ikut berubah.`,
      label: 'Nama baru', nilai: label, placeholder: 'Contoh: Literasi 1', maksimal: 60, wajib: true, pesanWajib: 'Nama tidak boleh kosong.',
      teksYa: 'Simpan Nama',
      validasi: v => {
        const t = String(v).trim();
        if (t === label) return 'Nama baru sama dengan nama lama.';
        if ((state.guru.bankSoal || []).some(s => samaTeks_(s.kategori, t) && !samaTeks_(s.kategori, lama))) return `Sudah ada Mapel bernama "${t}". Gunakan nama lain.`;
        return '';
      }
    });
    if (!nama || !nama.trim()) return;
    const baru = nama.trim();
    toast('Mengubah nama Mapel...');
    let res = null;
    try { res = await api('ubahNamaKategori', { guruId: state.user.id, dari: lama, ke: baru }); } catch (e) { res = null; }
    if (!res || !res.ok) {
      const err = (res && res.error) || 'tidak ada respons dari server';
      toast('Gagal mengubah nama: ' + err + (/tidak dikenal/i.test(err) ? ' — server belum diperbarui, deploy ulang fungsi cbt-api.' : ''), 'error');
      return;
    }
    pindahMetaMapel_(lama, baru);
    const dalamKelola = state.guru.viewBankSoal === 'kelola' && samaTeks_(state.guru.kategoriKelola, lama);
    await Guru.muatBankSoal();
    if (dalamKelola) Guru.bukaKelolaSoal(baru);
    if (!document.getElementById('modal-kelola-kategori').classList.contains('hidden')) Guru.renderKelolaKategori();
    toast(`Mapel diubah menjadi "${baru}" (${res.soal || 0} soal, ${res.ujian || 0} ujian, ${res.paket || 0} paket survei diperbarui).`, 'success');
  },

  async hapusKategoriSoal(kategori) {
    if (!(state.guru.bankSoal || []).some(s => samaTeks_(s.kategori, kategori))) {
      // Mapel kosong buatan sendiri: cukup dilepas dari daftar kartu.
      hapusMapelBuatan_(kategori); Guru.renderMapelGrid(); Guru.renderKelolaKategori(); return;
    }
    const cocok = (state.guru.bankSoal || []).filter(s => (s.status || 'aktif') !== 'arsip' && samaTeks_(s.kategori, kategori));
    if (cocok.length === 0) { toast('Kategori ini sudah tidak memiliki soal aktif.', 'error'); Guru.renderKelolaKategori(); return; }
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Kategori?', tipe: 'warning', ikon: 'fa-box-archive',
      pesan: `Kategori **${labelKategori(kategori)}** akan dihapus. **${cocok.length} soal** di dalamnya dipindahkan ke **Arsip** (tidak dihapus permanen).\n\nSoal masih bisa diedit dan dikembalikan lewat filter status "Arsip" di Bank Soal.`,
      teksYa: 'Ya, Hapus Kategori'
    }))) return;
    toast(`Memindahkan ${cocok.length} soal ke Arsip...`);
    const idList = cocok.map(s => s.id);
    const res = await api('ubahStatusSoalBanyak', { ids: JSON.stringify(idList), status: 'arsip' });
    const gagal = res.ok ? 0 : cocok.length;
    if (res.ok) Guru.ubahStatusDiStateLokal_(idList, 'arsip');
    toast(gagal
      ? `Kategori "${labelKategori(kategori)}": gagal diarsipkan (${res.error}).`
      : `Kategori "${labelKategori(kategori)}" dihapus — ${cocok.length} soal dipindahkan ke Arsip.`, gagal ? 'error' : 'success');
    Guru.renderUlangBankSoal_();
    Guru.renderKelolaKategori();
  },

  bukaEditSoal(id) {
    const soal = state.guru.bankSoal.find(s => s.id === id);
    if (soal) UI.bukaModalSoal(soal);
  },

  // jenis: 'gambar' | 'audio' | 'video' — dipakai ketiga kotak upload di bagian
  // "Media Pendukung Soal" pada form Tambah/Ubah Soal. Memakai action 'uploadGambar'
  // yang sama (generik, cukup dilihat dari mimeType) supaya tidak perlu endpoint baru.
  async uploadMediaSoal(ev, jenis) {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      toast('Mengunggah ' + jenis + '...');
      const res = await api('uploadGambar', { base64, filename: file.name, mimeType: file.type });
      if (res.ok) {
        document.getElementById(`soal-${jenis}-url`).value = res.url;
        const prev = document.getElementById(`soal-${jenis}-preview`);
        if (jenis === 'gambar') pasangSrcGambarAman_(prev, res.url); else prev.src = res.url;
        prev.classList.remove('hidden');
        toast((jenis[0].toUpperCase() + jenis.slice(1)) + ' berhasil diunggah.', 'success');
      } else {
        toast('Gagal mengunggah ' + jenis + ': ' + res.error, 'error');
      }
    };
    reader.readAsDataURL(file);
  },
  // ===== v43z406: galeri Gambar Soal (tambah / ganti / hapus, boleh banyak) =====
  galeriGambar_: [],
  gantiUrlGambar_: null,
  sesiGaleri_: 0,
  unggahJalan_: 0,

  // v43z408: gaya galeri dipasang dari sini supaya tampilan benar walau style.css di situs belum yang terbaru.
  pasangCssGaleri_() {
    // v43z409: gaya tombol mewah (.tm) menambah medali ikon + padding lebar sehingga "Hapus" terpotong di kartu sempit.
    // Aturan di bawah memakai spesifisitas lebih tinggi: kartu 170 px, dua tombol sama lebar (grid), medali ikon disembunyikan.
    const NB = ':not(#_):not(#__):not(#___):not(#____)';
    const G = '#soal-gambar-galeri';
    const st0 = document.getElementById('css-galeri-gambar-soal');
    if (st0 && st0.getAttribute('data-v') === '409') return;
    const st = st0 || document.createElement('style');
    st.id = 'css-galeri-gambar-soal'; st.setAttribute('data-v', '409');
    st.textContent =
      G + '{display:flex;flex-wrap:wrap;gap:.7rem;margin-top:.6rem;max-width:100%}' +
      G + ' .soal-galeri-item{position:relative;box-sizing:border-box;width:172px;max-width:100%;border:1px solid var(--c-line,#d8dee9);border-radius:12px;padding:.4rem;background:#fff;overflow:hidden;box-shadow:0 6px 14px -10px rgba(18,42,82,.5)}' +
      G + ' .soal-galeri-item img{display:block;width:100%;max-width:100%;height:110px;min-width:0;margin:0;object-fit:contain;background:#f1f5f9;border-radius:6px}' +
      G + ' .soal-galeri-no{position:absolute;top:8px;left:8px;z-index:1;background:#1e3a8a;color:#fff;border-radius:999px;font-size:.68rem;min-width:1.2rem;height:1.2rem;line-height:1.2rem;text-align:center}' +
      G + ' .soal-galeri-aksi' + NB + '{display:grid;grid-template-columns:1fr 1fr;gap:.35rem;margin-top:.4rem}' +
      G + ' .soal-galeri-urut' + NB + '{display:grid;grid-template-columns:2.4rem 1fr 2.4rem;align-items:center;gap:.3rem;margin-top:.35rem}' +
      G + ' .soal-galeri-urut span{text-align:center;font-size:.68rem;color:#64748b}' +
      G + ' .soal-galeri-aksi button' + NB + ',' + G + ' .soal-galeri-urut button' + NB + '{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:100%;min-width:0;max-width:100%;min-height:34px;margin:0;padding:0 .25rem;gap:0;font-size:.78rem;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:clip}' +
      G + ' .soal-galeri-aksi button > i' + NB + ',' + G + ' .soal-galeri-urut button > i' + NB + '{display:none}' +
      G + ' .soal-galeri-urut button' + NB + '{font-size:.95rem}' +
      G + ' .soal-galeri-aksi button' + NB + '::before,' + G + ' .soal-galeri-aksi button' + NB + '::after{display:none}' +
      G + ' .soal-galeri-urut button:disabled' + NB + '{opacity:.35;cursor:default}';
    if (!st.parentNode) document.head.appendChild(st);
  },

  // v43z408: geser urutan gambar (arah -1 = ke kiri/awal, +1 = ke kanan/akhir). Urutan ini dipakai saat soal disimpan.
  geserGambarSoal(i, arah) {
    const j = i + arah;
    const d = Guru.galeriGambar_;
    if (i < 0 || j < 0 || i >= d.length || j >= d.length) return;
    const t = d[i]; d[i] = d[j]; d[j] = t;
    Guru.renderGaleriGambar_();
  },

  renderGaleriGambar_() {
    const cont = document.getElementById('soal-gambar-galeri');
    if (!cont) return;
    Guru.pasangCssGaleri_();
    const daftar = Guru.galeriGambar_;
    document.getElementById('soal-gambar-url').value = daftar[0] || '';
    cont.innerHTML = '';
    daftar.forEach((url, i) => {
      const item = document.createElement('div');
      item.className = 'soal-galeri-item';
      const img = document.createElement('img');
      img.alt = 'Gambar soal ' + (i + 1);
      pasangSrcGambarAman_(img, url);
      const aksi = document.createElement('div');
      aksi.className = 'soal-galeri-aksi';
      const btnGanti = document.createElement('button');
      btnGanti.type = 'button'; btnGanti.className = 'secondary small'; btnGanti.textContent = 'Ganti';
      btnGanti.onclick = () => Guru.mulaiGantiGambarSoal(i);
      const btnHapus = document.createElement('button');
      btnHapus.type = 'button'; btnHapus.className = 'danger small'; btnHapus.textContent = 'Hapus';
      btnHapus.onclick = () => Guru.hapusGambarSoal(i);
      aksi.append(btnGanti, btnHapus);
      const no = document.createElement('span');
      no.className = 'soal-galeri-no'; no.textContent = String(i + 1);
      item.append(no, img, aksi);
      if (daftar.length > 1) { // v43z408: tombol atur urutan
        const urut = document.createElement('div');
        urut.className = 'soal-galeri-urut';
        const kiri = document.createElement('button');
        kiri.type = 'button'; kiri.className = 'secondary small'; kiri.textContent = '←';
        kiri.title = 'Geser ke depan'; kiri.setAttribute('aria-label', 'Geser gambar ' + (i + 1) + ' ke depan');
        kiri.disabled = i === 0;
        kiri.onclick = () => Guru.geserGambarSoal(i, -1);
        const info = document.createElement('span');
        info.textContent = 'Urutan';
        const kanan = document.createElement('button');
        kanan.type = 'button'; kanan.className = 'secondary small'; kanan.textContent = '→';
        kanan.title = 'Geser ke belakang'; kanan.setAttribute('aria-label', 'Geser gambar ' + (i + 1) + ' ke belakang');
        kanan.disabled = i === daftar.length - 1;
        kanan.onclick = () => Guru.geserGambarSoal(i, 1);
        urut.append(kiri, info, kanan);
        item.appendChild(urut);
      }
      cont.appendChild(item);
    });
  },

  bacaBase64Gambar_(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  // v43z407: cek tipe/ukuran, kecilkan (sama seperti impor massal), lalu unggah. Mengembalikan URL atau null.
  async unggahSatuGambarSoal_(file) {
    if (!/^image\//i.test(file.type)) { toast(file.name + ': bukan file gambar.', 'error'); return null; }
    if (file.size > 10 * 1024 * 1024) { toast(file.name + ': ukuran melebihi 10 MB.', 'error'); return null; }
    try {
      const base64Asli = await Guru.bacaBase64Gambar_(file);
      // v43z408: galeri memakai batas 2000 px, kualitas 0.92, dan gambar < ~450 KB dikirim apa adanya (tidak dikompres ulang) agar tidak buram
      const kecil = await perkecilGambar_({ mimeType: file.type, base64: base64Asli, ekstensi: '' }, { maks: 2000, kualitas: 0.92, ambang: 600000 });
      const res = await api('uploadGambar', { base64: kecil.base64, filename: file.name, mimeType: kecil.mimeType });
      if (!res.ok) { toast('Gagal mengunggah ' + file.name + ': ' + res.error, 'error'); return null; }
      return res.url;
    } catch (err) {
      toast('Gagal mengunggah ' + file.name + '.', 'error');
      return null;
    }
  },

  // Tambah satu/beberapa gambar; gambar yang sudah ada TETAP ada.
  async tambahGambarSoal(ev) {
    const files = Array.from(ev.target.files || []);
    ev.target.value = '';
    if (!files.length) return;
    const sesi = Guru.sesiGaleri_;
    Guru.unggahJalan_ = (Guru.unggahJalan_ || 0) + 1;
    try {
      toast('Mengunggah ' + files.length + ' gambar...');
      let berhasil = 0;
      for (const f of files) {
        const url = await Guru.unggahSatuGambarSoal_(f);
        if (sesi !== Guru.sesiGaleri_) return; // modal sudah ditutup/diganti soal lain: buang hasilnya
        if (url) { Guru.galeriGambar_.push(url); berhasil++; Guru.renderGaleriGambar_(); }
      }
      if (berhasil) toast(berhasil + ' gambar berhasil ditambahkan.', 'success');
    } finally { Guru.unggahJalan_ = Math.max(0, (Guru.unggahJalan_ || 1) - 1); }
  },

  // Gambar yang akan diganti dicatat lewat URL-nya (bukan nomor urut) supaya tetap tepat walau daftar berubah.
  mulaiGantiGambarSoal(i) {
    Guru.gantiUrlGambar_ = Guru.galeriGambar_[i] || null;
    if (Guru.gantiUrlGambar_ === null) return;
    document.getElementById('soal-gambar-ganti-file').click();
  },

  // Ganti gambar yang dipilih dengan file baru; gambar lain tidak berubah.
  async gantiGambarSoal(ev) {
    const file = ev.target.files[0];
    ev.target.value = '';
    const urlLama = Guru.gantiUrlGambar_;
    Guru.gantiUrlGambar_ = null;
    if (!file || urlLama === null) return;
    const sesi = Guru.sesiGaleri_;
    Guru.unggahJalan_ = (Guru.unggahJalan_ || 0) + 1;
    try {
      toast('Mengunggah gambar pengganti...');
      const url = await Guru.unggahSatuGambarSoal_(file);
      if (sesi !== Guru.sesiGaleri_ || !url) return;
      const idx = Guru.galeriGambar_.indexOf(urlLama);
      if (idx < 0) { toast('Gambar yang akan diganti sudah dihapus; penggantian dibatalkan.', 'error'); return; }
      Guru.galeriGambar_[idx] = url;
      Guru.renderGaleriGambar_();
      toast('Gambar diganti.', 'success');
    } finally { Guru.unggahJalan_ = Math.max(0, (Guru.unggahJalan_ || 1) - 1); }
  },

  async hapusGambarSoal(i) {
    const url = Guru.galeriGambar_[i];
    if (url === undefined) return;
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Gambar?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: 'Gambar ini akan dilepas dari soal (berlaku setelah soal disimpan).',
      teksYa: 'Hapus'
    }))) return;
    const idx = Guru.galeriGambar_.indexOf(url);
    if (idx >= 0) Guru.galeriGambar_.splice(idx, 1);
    Guru.renderGaleriGambar_();
  },

  // Kompatibilitas lama
  async uploadGambarSoal(ev) { return Guru.tambahGambarSoal(ev); },

  async uploadGambarOpsi(ev) {
    const row = ev.target.closest('.opsi-row');
    UI.uploadGambarOpsiDariEvent(ev, (url) => {
      row.querySelector('.opsi-gambar-url').value = url;
      const prev = row.querySelector('.opsi-gambar-preview');
      pasangSrcGambarAman_(prev, url); prev.classList.remove('hidden');
      row.querySelector('.opsi-hapus-gambar').classList.remove('hidden');
      toast('Gambar opsi berhasil diunggah.', 'success');
    });
  },

  async simpanSoal() {
    if (Guru.unggahJalan_ > 0) { toast('Tunggu sampai unggahan gambar selesai, lalu simpan.', 'error'); return; } // v43z407
    return jalankanDenganTombolSibuk('btn-simpan-soal', 'Menyimpan...', async () => {
      const tipe = document.getElementById('soal-tipe').value;
      const soal = {
        id: document.getElementById('soal-id').value || undefined,
        guru_id: state.user.id,
        kategori: document.getElementById('soal-kategori').value,
        subkategori: document.getElementById('soal-subkategori').value.trim(),
        topik: document.getElementById('soal-topik').value.trim(),
        tipe,
        pertanyaan: sanitasiHtmlKaya_(rtHtmlSerial_(document.getElementById('soal-pertanyaan'))),
        gambar: Guru.galeriGambar_.length === 1 ? Guru.galeriGambar_[0] : '', // v43z406: >=2 gambar disimpan di akhir teks Pertanyaan
        audio: document.getElementById('soal-audio-url').value,
        video: document.getElementById('soal-video-url').value,
        bobot: Number(document.getElementById('soal-bobot').value) || 10,
        tingkat_kesulitan: document.getElementById('soal-tingkat-kesulitan').value,
        pembahasan: (() => { const v = sanitasiHtmlKaya_(rtHtmlSerial_(document.getElementById('soal-pembahasan'))); return richTeksKosong_(v) ? '' : v; })()
      };
      if (richTeksKosong_(soal.pertanyaan)) { toast('Pertanyaan tidak boleh kosong.', 'error'); return; }
      if (Guru.galeriGambar_.length >= 2) soal.pertanyaan = sisipkanGambarKePertanyaan_(soal.pertanyaan, Guru.galeriGambar_); // v43z406

      if (tipe === 'pilihan_ganda' || tipe === 'checkbox' || tipe === 'benar_salah') {
        const baris = document.querySelectorAll('#soal-form-opsi .opsi-row');
        const opsi = Array.from(baris).map(row => {
          const teks = sanitasiHtmlKaya_(rtHtmlSerial_(row.querySelector('.opsi-teks-rich')));
          const gambar = row.querySelector('.opsi-gambar-url').value.trim();
          const o = { teks };
          if (gambar) o.gambar = gambar;
          return o;
        });
        const checkedEls = document.querySelectorAll('#soal-form-opsi input[name="opsi-benar"]:checked');
        if (opsi.length < 2) { toast('Minimal 2 opsi jawaban.', 'error'); return; }
        if (opsi.some(o => richTeksKosong_(o.teks) && !o.gambar)) { toast('Setiap opsi harus memiliki teks atau gambar.', 'error'); return; }
        if (checkedEls.length === 0) { toast('Pilih minimal satu jawaban benar.', 'error'); return; }
        soal.opsi_json = JSON.stringify(opsi);
        soal.kunci_json = tipe === 'checkbox'
          ? JSON.stringify(Array.from(checkedEls).map(c => Number(c.value)))
          : JSON.stringify(Number(checkedEls[0].value));
      } else if (tipe === 'menjodohkan') {
        const kiri = Array.from(document.querySelectorAll('.mj-kiri')).map(el => el.value.trim());
        const kanan = Array.from(document.querySelectorAll('.mj-kanan')).map(el => el.value.trim());
        const kunciStr = document.getElementById('mj-kunci').value.trim();
        if (kiri.some(k => !k) || kanan.some(k => !k)) { toast('Semua item kiri/kanan harus diisi.', 'error'); return; }
        const kunciArr = kunciStr.split(',').map(s => s.trim());
        if (kunciArr.length !== kiri.length) { toast('Jumlah kunci jawaban harus sama dengan jumlah item kiri.', 'error'); return; }
        const kunci = {}; kunciArr.forEach((v, i) => kunci[i] = v);
        soal.opsi_json = JSON.stringify({ kiri, kanan });
        soal.kunci_json = JSON.stringify(kunci);
      } else {
        const kataKunci = document.getElementById('uraian-kata-kunci').value.split(',').map(s => s.trim()).filter(Boolean);
        soal.opsi_json = '';
        soal.kunci_json = JSON.stringify({ kataKunci });
      }

      const res = await api('simpanSoal', { soal: JSON.stringify(soal) });
      if (res.ok) { toast(res.hitungUlang ? 'Soal tersimpan. Kunci/bobot berubah: buka Rekap Nilai lalu tekan Hitung Ulang Nilai.' : 'Soal tersimpan.', 'success'); UI.tutupModal('modal-soal'); Guru.muatBankSoal(); }
      else toast('Gagal menyimpan soal: ' + res.error, 'error');
    });
  },

  // Hapus PERMANEN — baris tetap dihapus langsung dari sheet/penyimpanan (BUKAN
  // diarsipkan) walau dipanggil dari daftar soal aktif, karena itu konfirmasinya
  // ditulis eksplisit "PERMANEN" & "tidak bisa dibatalkan". Kalau hanya ingin
  // menyembunyikan sementara, pakai tombol "🗄 Arsipkan" (Guru.arsipkanSoal).
  async hapusSoal(id) {
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Soal Permanen?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: 'Soal ini akan dihapus **selamanya**. Berbeda dengan **Arsipkan**, soal yang dihapus tidak bisa dikembalikan.',
      teksYa: 'Hapus Permanen'
    }))) return;
    const res = await api('hapusSoal', { id });
    if (res.ok) { Guru.hapusDariStateLokal_([id]); Guru.renderUlangBankSoal_(); toast('Soal dihapus permanen.', 'success'); }
    else toast('Gagal menghapus soal: ' + res.error, 'error');
  },

  // Sama seperti hapusSoal, dipakai khusus di halaman Arsip (Guru.bukaArsipSoal)
  // dgn teks konfirmasi yang menegaskan soal sudah diarsipkan & akan hilang
  // selamanya kalau tetap dihapus.
  async hapusSoalPermanen(id) {
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Permanen dari Arsip?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: 'Soal ini akan dihapus **selamanya** dari Arsip dan tidak bisa dikembalikan lagi.',
      teksYa: 'Hapus Permanen'
    }))) return;
    const res = await api('hapusSoal', { id });
    if (res.ok) { Guru.hapusDariStateLokal_([id]); Guru.renderUlangBankSoal_(); toast('Soal dihapus permanen.', 'success'); }
    else toast('Gagal menghapus soal: ' + res.error, 'error');
  },

  // Kumpulan gambar pendukung dipilih sekaligus (multi-file) berbarengan dgn file
  // template Excel/Word saat impor massal, dicocokkan ke tiap soal lewat NAMA
  // FILE persis yang diketik di kolom "Gambar" pada tabel (lihat barisTabelJadiSoal_).
  // Mengembalikan Map(nama-file-lowercase -> URL gambar yg sudah diunggah.
  async unggahBatchGambarImpor_(fileList) {
    const peta = new Map();
    const files = Array.from(fileList || []);
    if (!files.length) return peta;
    toast(`Mengunggah ${files.length} gambar pendukung...`);
    await jalankanParalel_(files, 4, async (file) => {
      const base64Asli = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const kecil = await perkecilGambar_({ mimeType: file.type, base64: base64Asli, ekstensi: '' });
      const res = await api('uploadGambar', { base64: kecil.base64, filename: file.name, mimeType: kecil.mimeType });
      if (res.ok) peta.set(file.name.trim().toLowerCase(), res.url);
    });
    return peta;
  },

  // Impor massal dari tabel Excel (.xlsx). Baris pertama = header (nama kolom
  // bebas urutan, lihat penjelasan lengkap di atas barisTabelJadiSoal_). Gambar
  // pendukung (opsional) dipilih sekaligus lewat input #input-import-soal-gambar
  // yg muncul begitu file .xlsx dipilih. Lihat Guru.unduhTemplateSoal.
  importSoalDariFile(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const inputGambar = document.getElementById('input-import-soal-gambar');
    const reader = new FileReader();
    reader.onload = async (e) => {
      try { await muatPustaka_('xlsx'); } catch (err) { toast(err.message, 'error'); ev.target.value = ''; return; }
      const wb = XLSX.read(e.target.result, { type: 'binary' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }).filter(r => r.some(c => String(c || '').trim()));
      const petaGambar = await Guru.unggahBatchGambarImpor_(inputGambar ? inputGambar.files : null);
      const peringatan = [];
      const soalList = barisTabelKeSoalList_(rows, state.user.id, state.guru.kategoriKelola, petaGambar, peringatan);
      if (soalList.length === 0) { toast('Tidak ada baris soal valid ditemukan di file. Pastikan baris pertama adalah header & kolom "Pertanyaan" terisi.', 'error'); return; }
      const res = await api('importSoal', { soalList: JSON.stringify(soalList) });
      if (res.ok) {
        toast(res.count + ' soal berhasil diimpor.', 'success');
        Guru.muatBankSoal();
        if (peringatan.length) Dialog.info({
          judul: 'Impor Berhasil, Perlu Diperiksa', tipe: 'warning', ikon: 'fa-file-circle-exclamation',
          pesan: 'Soal berhasil diimpor, **tetapi** ' + peringatan.length + ' soal memiliki kunci jawaban yang tidak dikenali. Mohon periksa dan perbaiki manual di Bank Soal:',
          daftar: peringatan
        });
      }
      else toast('Gagal impor: ' + res.error, 'error');
      ev.target.value = '';
      if (inputGambar) inputGambar.value = '';
      UI.perbaruiLabelJumlahGambar('input-import-soal-gambar', 'label-jumlah-gambar-xlsx');
    };
    reader.readAsBinaryString(file);
  },

  // Impor massal dari tabel di dalam file Word (.docx) — 1 baris tabel = 1 soal,
  // format kolom SAMA PERSIS dgn template Excel (lihat barisTabelJadiSoal_).
  // Dibaca lewat mammoth.js (convertToHtml, BUKAN extractRawText) supaya struktur
  // tabelnya (baris & kolom) ikut terbaca lengkap, lalu diuraikan lewat DOMParser.
  //
  // GAMBAR YANG DITEMPEL LANGSUNG DI WORD (paste/insert image di dalam sel tabel --
  // kolom "Gambar" ATAUPUN disisipkan di tengah teks Pertanyaan/Opsi) otomatis
  // terdeteksi & terunggah ke Drive TANPA guru perlu memilih file gambar terpisah:
  // opsi convertImage:mammoth.images.dataUri membuat setiap gambar dalam dokumen ikut
  // terbaca sbg <img src="data:..."> pada HTML hasil konversi; kode di bawah lalu
  // mencari <img> di tiap sel data (bukan sel header), mengunggah tiap yg ditemukan
  // lewat action 'uploadGambar', dan mengganti src-nya dgn URL hasil unggahan --
  // untuk kolom "Gambar" dipakai sbg field soal.gambar (URL polos), untuk kolom lain
  // (mis. Pertanyaan/Opsi) dipakai sbg <img> inline dlm teks kaya (lihat kontenSoalHtml).
  // Input "Pilih Gambar Pendukung" (petaGambar/cocok nama file) TETAP didukung sbg
  // cara alternatif -- keduanya bisa dipakai sekaligus dlm 1 file yg sama.
  async importSoalDariDocx(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    try { await muatPustaka_('mammoth'); } catch (err) { toast('Pustaka pembaca .docx belum termuat. ' + err.message, 'error'); ev.target.value = ''; return; }
    const inputGambar = document.getElementById('input-import-soal-docx-gambar');
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        // Rumus Word (Insert > Equation: pecahan, pangkat, akar, coretan, dst) diubah dulu jadi
        // teks "$LaTeX$" -- kalau tidak, mammoth membuangnya (rumus "hilang" setelah import).
        const siap = await siapkanDocxUntukMammoth_(e.target.result);
        if (siap.gagal) toast('Rumus Word tidak dapat dikonversi (koneksi/pustaka JSZip). Soal tetap diimpor, tetapi rumus mungkin tidak muncul.', 'error');
        else if (siap.jumlahRumus) toast(`${siap.jumlahRumus} rumus Word dikonversi...`);
        // PERF: gambar TIDAK disisipkan sbg data URI raksasa di HTML (membuat
        // DOMParser & innerHTML sangat berat). Cukup ditandai "cbt-img:N", isi
        // base64-nya disimpan terpisah di `gambarDokumen`.
        const gambarDokumen = [];
        const hasil = await mammoth.convertToHtml({ arrayBuffer: siap.buffer }, {
          convertImage: mammoth.images.imgElement(function (image) {
            return image.read('base64').then(function (b64) {
              const idx = gambarDokumen.push({ mimeType: image.contentType, base64: b64 }) - 1;
              return { src: 'cbt-img:' + idx };
            });
          })
        });
        const dom = new DOMParser().parseFromString(hasil.value, 'text/html');

        // Tahap 1: kumpulkan gambar unik yg benar-benar dipakai di SEL DATA (bukan header).
        const dipakai = new Set();
        for (const tbl of Array.from(dom.querySelectorAll('table'))) {
          Array.from(tbl.querySelectorAll('tr')).slice(1).forEach(tr => {
            tr.querySelectorAll('img').forEach(img => {
              const m = /^cbt-img:(\d+)$/.exec(img.getAttribute('src') || '');
              if (m) dipakai.add(Number(m[1]));
            });
          });
        }
        // Hapus duplikat (gambar identik yg dipakai berulang hanya diunggah SEKALI).
        const unikMap = new Map(); // kunci isi base64 -> indeks unggahan
        const daftarUnggah = [];
        const petaIdxKeUnik = new Map();
        dipakai.forEach(idx => {
          const g = gambarDokumen[idx];
          if (!g || !g.base64) return;
          const kunci = g.mimeType + '|' + g.base64;
          if (!unikMap.has(kunci)) { unikMap.set(kunci, daftarUnggah.length); daftarUnggah.push(g); }
          petaIdxKeUnik.set(idx, unikMap.get(kunci));
        });

        // Tahap 2: perkecil + unggah PARALEL (4 sekaligus).
        let selesai = 0, gagalTempel = 0;
        if (daftarUnggah.length) toast(`Mengunggah ${daftarUnggah.length} gambar dari dokumen...`);
        const urlUnik = await jalankanParalel_(daftarUnggah, 4, async (g, i) => {
          const bagian = await perkecilGambar_({ mimeType: g.mimeType, base64: g.base64, ekstensi: (g.mimeType.split('/')[1] || 'png').split('+')[0] });
          const res = await api('uploadGambar', { base64: bagian.base64, filename: `soal-tempel-${i + 1}.${bagian.ekstensi}`, mimeType: bagian.mimeType });
          selesai++;
          if (daftarUnggah.length >= 6 && selesai % 5 === 0) toast(`Gambar terunggah ${selesai}/${daftarUnggah.length}...`);
          if (!res.ok) gagalTempel++;
          return res.ok ? res.url : null;
        });
        const jumlahTempel = daftarUnggah.length;
        gambarDokumen.length = 0; // bebaskan memori base64

        const petaGambar = await Guru.unggahBatchGambarImpor_(inputGambar ? inputGambar.files : null);

        // Tahap 3: pasang URL hasil unggahan lalu bentuk baris soal.
        let soalList = [];
        const peringatan = [];
        for (const tbl of Array.from(dom.querySelectorAll('table'))) {
          const trList = Array.from(tbl.querySelectorAll('tr'));
          if (!trList.length) continue;
          const headerKey = Array.from(trList[0].querySelectorAll('th,td')).map(td => kunciHeader_(td.textContent));
          if (headerKey.indexOf('pernyataan') >= 0) continue; // tabel butir survei (diimpor lewat Kelola Ujian), bukan soal
          const rows = [];
          for (let rIdx = 0; rIdx < trList.length; rIdx++) {
            const selList = Array.from(trList[rIdx].querySelectorAll('th,td'));
            const nilai = [];
            let gambarBanyak = []; // v43z403: URL semua gambar di kolom "Gambar" bila ada >=2
            for (let cIdx = 0; cIdx < selList.length; cIdx++) {
              const td = selList[cIdx];
              if (rIdx === 0) { nilai.push(td.textContent.trim()); continue; }
              // Kolom teks kaya (Pertanyaan, Opsi A-H, Pembahasan) dibaca sbg HTML supaya baris baru,
              // huruf tebal, pangkat/indeks, rumus "$...$" & gambar TIDAK hilang. Kolom lain (Tipe/Kunci/
              // Bobot dst.) tetap teks biasa agar tidak terbaca sbg "<p>PGK</p>" dan salah dideteksi.
              const kolomKaya = /^(pertanyaan|opsi[a-h]|pembahasan)$/.test(headerKey[cIdx] || '');
              if (!td.querySelector('img')) { nilai.push(kolomKaya ? htmlSelKaya_(td) : td.textContent.trim()); continue; }
              td.querySelectorAll('img').forEach(img => {
                const m = /^cbt-img:(\d+)$/.exec(img.getAttribute('src') || '');
                const url = m && petaIdxKeUnik.has(Number(m[1])) ? urlUnik[petaIdxKeUnik.get(Number(m[1]))] : null;
                if (url) img.setAttribute('src', url); else img.remove();
              });
              if ((headerKey[cIdx] || '') === 'gambar') {
                const semuaImg = Array.from(td.querySelectorAll('img')).map(i => i.getAttribute('src')).filter(Boolean);
                if (semuaImg.length >= 2) {
                  // v43z403: >=2 gambar -> semuanya dipindah ke teks Pertanyaan (lihat sisipkanGambarKePertanyaan_);
                  // field gambar tunggal dikosongkan supaya gambar pertama tidak tampil dua kali.
                  gambarBanyak = semuaImg;
                  nilai.push('');
                } else {
                  const imgPertama = td.querySelector('img');
                  nilai.push(imgPertama ? imgPertama.getAttribute('src') : td.textContent.trim());
                }
              } else if (kolomKaya) {
                nilai.push(td.innerHTML.trim()); // teks kaya + <img> inline
              } else {
                nilai.push(td.textContent.trim());
              }
            }
            if (gambarBanyak.length && rIdx > 0) {
              const iPert = headerKey.indexOf('pertanyaan');
              if (iPert >= 0 && iPert < nilai.length) nilai[iPert] = sisipkanGambarKePertanyaan_(nilai[iPert], gambarBanyak);
            }
            rows.push(nilai);
          }
          soalList = soalList.concat(barisTabelKeSoalList_(rows, state.user.id, state.guru.kategoriKelola, petaGambar, peringatan));
        }
        if (soalList.length === 0) { toast('Tidak ada tabel soal yang terbaca. Pastikan mengisi di dalam tabel template, jangan mengubah baris header.', 'error'); return; }
        toast(`Menyimpan ${soalList.length} soal...`);
        const res = await api('importSoal', { soalList: JSON.stringify(soalList) });
        if (res.ok) {
          let ket = '';
          if (jumlahTempel > 0) ket = ` (${jumlahTempel - gagalTempel} gambar tempelan di Word ikut otomatis terunggah${gagalTempel ? `, ${gagalTempel} gagal` : ''})`;
          toast(res.count + ' soal berhasil diimpor dari Word' + ket + '.', 'success');
          Guru.muatBankSoal();
          if (peringatan.length) Dialog.info({
            judul: 'Impor Berhasil, Perlu Diperiksa', tipe: 'warning', ikon: 'fa-file-circle-exclamation',
            pesan: 'Soal berhasil diimpor, **tetapi** ' + peringatan.length + ' soal memiliki kunci jawaban yang tidak dikenali. Mohon periksa dan perbaiki manual di Bank Soal:',
            daftar: peringatan
          });
        }
        else toast('Gagal impor: ' + res.error, 'error');
      } catch (err) {
        toast('Gagal membaca file .docx: ' + err.message, 'error');
      } finally {
        ev.target.value = '';
        if (inputGambar) inputGambar.value = '';
        UI.perbaruiLabelJumlahGambar('input-import-soal-docx-gambar', 'label-jumlah-gambar-docx');
      }
    };
    reader.readAsArrayBuffer(file);
  },

  // Menulis file .docx berisi 1 TABEL siap isi (kolom sama persis dgn template
  // Excel) + 4 baris contoh (PG, PG Kompleks, Benar/Salah, Essay). Guru tinggal
  // menambah baris baru di bawah contoh mengikuti pola yang sama, TANPA perlu
  // paham format label/kode apa pun. Ditulis langsung tanpa pustaka pihak ketiga.
  unduhTemplateSoalDocx() {
    const headers = ['Kategori', 'Topik', 'Tipe', 'Pertanyaan', 'Gambar', 'Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E', 'Kunci', 'Bobot', 'Kesulitan', 'Pembahasan'];
    const rows = [
      ['', 'Sejarah Indonesia', 'PG', 'Siapakah Presiden Indonesia pada tahun 1999?', '', 'Soekarno', 'Soeharto', 'B. J. Habibie', 'Abdurrahman Wahid', '', 'C', '10', 'Sedang', 'Contoh pembahasan: tulis alasan jawaban yang benar dan penjelasan singkatnya di sini.'],
      ['', 'Biologi', 'PGK', 'Manakah yang termasuk hewan mamalia? (kunci boleh lebih dari 1, pisah koma)', '', 'Paus', 'Ular', 'Kelelawar', 'Buaya', '', 'A,C', '10', 'Sedang', ''],
      ['', 'Geografi', 'BS', 'Indonesia terletak di antara dua benua, yaitu Asia dan Australia.', '', 'Benar', 'Salah', '', '', '', 'Benar', '5', 'Mudah', ''],
      ['', 'Biologi', 'Essay', 'Jelaskan proses terjadinya fotosintesis pada tumbuhan.', '', '', '', '', '', '', 'fotosintesis, klorofil, karbon dioksida', '15', 'Sedang', ''],
      ['', 'Geografi', 'Jodohkan', 'Jodohkan negara dengan ibu kotanya.', '', 'Indonesia = Jakarta', 'Jepang = Tokyo', 'Prancis = Paris', '', '', '', '10', 'Sedang', ''],
      ['', 'Matematika', 'Kategori', 'Diketahui x = 4 dan y = 3. Tentukan Benar atau Salah untuk setiap pernyataan berikut!', '', 'x + y = 7 | Benar', 'x × y = 12 | Benar', 'x - y = 2 | Salah', '2x + y = 10 | Salah', '', '', '10', 'Sedang', ''],
      ['', '', '', '(tambahkan baris baru di bawah sini, ikuti pola di atas — boleh sebanyak yang dibutuhkan)', '', '', '', '', '', '', '', '', '', '']
    ];
    const items = [
      { text: 'TEMPLATE IMPORT SOAL — CBT Online', heading: true },
      { text: 'Isi tabel di bawah, SATU BARIS = SATU SOAL (kolom Pembahasan opsional: penjelasan jawaban yang bisa dilihat siswa bila guru mengaktifkannya di pengaturan ujian). Kolom Tipe: PG (pilihan ganda), PGK (pilihan ganda kompleks/kunci boleh lebih dari 1), BS (benar/salah), Kategori (Benar/Salah per pernyataan, PGK Kategori), Jodohkan, Essay. Untuk Kategori, tiap Opsi ditulis "pernyataan | Benar" atau "pernyataan | Salah" (juga boleh Sesuai/Tidak Sesuai, Tepat/Tidak Tepat, Setuju/Tidak Setuju, Ya/Tidak, Fakta/Opini, Fakta/Hoaks, Pro/Kontra, Positif/Negatif, Benar/Keliru, atau pasangan apa pun berbentuk \"X\" dan \"Tidak X\", mis. Valid/Tidak Valid, Layak/Tidak Layak; juga \\\"X\\\" dan \\\"Bukan X\\\", mis. Fungsi/Bukan Fungsi; label maksimal 3 kata; bila semua pernyataan jawabannya sama, kolom pasangannya otomatis ditambahkan); kolom Kunci dikosongkan. Pernyataan boleh memuat tanda =, mis. "x - y = 2 | Salah". Kolom Kunci cukup diisi HURUF opsi yang benar (mis. "C"), untuk PGK pisah dgn koma (mis. "A,C"), untuk BS isi "Benar"/"Salah", untuk Essay isi kata kunci penilaian dipisah koma. Kolom Gambar: boleh dikosongkan, boleh diisi link gambar publik, ATAU cukup TEMPEL/SISIPKAN gambarnya langsung di dalam sel itu (Insert > Pictures di Word) -- saat diimpor gambar tersebut otomatis terdeteksi & terunggah sendiri, tanpa perlu file gambar terpisah. Kalau satu soal butuh LEBIH DARI SATU gambar (mis. diagram garis + diagram lingkaran), tempel semuanya di sel Gambar yang sama, urut dari atas ke bawah: semuanya ikut terimpor dan tampil berurutan. Gambar juga boleh ditempel langsung di tengah sel Pertanyaan/Opsi kalau perlu. Kolom yang tidak dipakai (mis. Opsi E utk soal 4 opsi) boleh dikosongkan. Tipe Jodohkan sebaiknya dibuat lewat "Tambah Soal Manual" karena pasangannya lebih mudah diatur lewat formulir. RUMUS: tulis lewat Insert > Equation di Word (pecahan, pangkat, akar, tanda coret, dst) -- otomatis ikut terbaca & tampil sama di aplikasi. Kolom Pembahasan juga mempertahankan baris baru, huruf tebal, pangkat/indeks, dan gambar.' },
      { table: { headers, rows } }
    ];
    unduhDocx_('Template_Import_Soal_CBT.docx', items);
    toast('Template .docx berhasil diunduh.', 'success');
  },

  // ---------------- UJIAN ----------------
  // v43z534: cari, filter status, dan urutan kartu ujian (hanya tampilan).
  // v43z604: saklar KKM untuk semua ujian yang sedang tampil (mengikuti cari & filter status).
  async kkmMassal(aktif) {
    const list = state.guru.ujianList || [];
    const tampil = [...document.querySelectorAll('#daftar-ujian .uj-daftar > .uj-kartu')].filter(el => el.style.display !== 'none');
    // dataset.i dipasang saat menyaring; sebelum itu urutan kartu = urutan daftar
    const target = tampil.map((el, i) => list[el.dataset.i === undefined ? i : el.dataset.i]).filter(u => u && (String(u.kkm_aktif) !== 'false') !== aktif);
    if (!target.length) { toast('Tidak ada ujian tampil yang perlu diubah.', 'success'); return; }
    if (!(await Dialog.konfirmasi({
      judul: (aktif ? 'Aktifkan' : 'Matikan') + ' KKM?', tipe: 'warning',
      pesan: `KKM akan ${aktif ? 'diaktifkan' : 'dinonaktifkan'} pada **${target.length} ujian** yang sedang tampil. Nilai dan jawaban siswa tidak diubah.`,
      teksYa: 'Ya, Lanjutkan'
    }))) return;
    let gagal = 0;
    for (const u of target) {
      let res = null;
      try { res = await api('simpanUjian', { ujian: JSON.stringify({ id: u.id, kkm_aktif: aktif }) }); } catch (e) { res = null; }
      if (!res || !res.ok) gagal++;
    }
    await Guru.muatDaftarUjian();
    if (gagal) toast(`${gagal} dari ${target.length} ujian gagal diubah. Coba lagi.`, 'error');
    else toast(`KKM ${aktif ? 'diaktifkan' : 'dinonaktifkan'} pada ${target.length} ujian.`, 'success');
  },

  saringUjian_() {
    const wadah = document.querySelector('#daftar-ujian .uj-daftar');
    const info = document.getElementById('info-daftar-ujian');
    if (!wadah) { if (info) info.textContent = ''; return; }
    const list = state.guru.ujianList || [];
    const q = normCari_(document.getElementById('cari-daftar-ujian')?.value);
    const status = document.getElementById('status-daftar-ujian')?.value || '';
    const urut = document.getElementById('urut-daftar-ujian')?.value || '';
    const kartu = [...wadah.querySelectorAll(':scope > .uj-kartu')];
    kartu.forEach((el, i) => { if (el.dataset.i === undefined) el.dataset.i = i; });
    const u = el => list[el.dataset.i] || {};
    const waktu = el => Date.parse(u(el).mulai) || null;
    kartu.sort((a, b) => {
      if (urut === 'judul') return String(u(a).judul).localeCompare(String(u(b).judul), 'id', { numeric: true });
      if (urut) { const x = waktu(a), y = waktu(b); return (x === null) - (y === null) || (urut === 'baru' ? y - x : x - y); }
      return a.dataset.i - b.dataset.i;
    });
    let n = 0;
    kartu.forEach(el => {
      const ya = (!q || normCari_(u(el).judul).includes(q)) && (!status || statusUjian_(u(el)) === status);
      el.style.display = ya ? '' : 'none'; if (ya) n++;
      wadah.appendChild(el);
    });
    if (info) info.textContent = `Menampilkan ${n} dari ${kartu.length} ujian`;
  },

  async muatDaftarUjian() {
    const res = await api('getDaftarUjian', { guruId: state.user.id });
    const cont = document.getElementById('daftar-ujian');
    if (!res.ok) return gagalMuat_(cont, 'Gagal memuat.');
    state.guru.ujianList = res.data;
    if (res.data.length === 0) { cont.innerHTML = '<p class="subtitle">Belum ada ujian.</p>'; return; }
    const labelStatus = { berlangsung: ['ok', 'Berlangsung'], terjadwal: ['warn', 'Akan datang'], selesai: ['mute', 'Selesai'], nonaktif: ['no', 'Nonaktif'] };
    // Peringatan: dua ujian (atau lebih) berlangsung bersamaan untuk kelas yang sama -> token keduanya sama-sama terlihat siswa.
    const jalan = res.data.filter(u => statusUjian_(u) === 'berlangsung');
    const bentrok = jalan.filter(a => jalan.some(b => b !== a && kelasBeririsan_(a, b)));
    const banner = bentrok.length >= 2 ? `
      <div class="ujian-bentrok" role="alert" style="margin:0 0 1rem;padding:.8rem 1rem;border-radius:14px;border:1px solid color-mix(in srgb,#f5a524 55%,var(--c-line));background:color-mix(in srgb,#f5a524 15%,var(--c-surface));font-size:.86rem;line-height:1.55">
        <strong>⚠ ${bentrok.length} ujian berlangsung bersamaan untuk kelas yang sama</strong>
        <div style="margin:.2rem 0 .55rem">Siswa bisa melihat dan salah memasukkan token ujian lain. Nonaktifkan salah satu, atau batasi kelasnya lewat <strong>🔑 Token Kelas</strong>.</div>
        <div style="display:flex;gap:.45rem;flex-wrap:wrap">${bentrok.map(u => `<button type="button" class="secondary small" onclick="Guru.ubahStatusUjian('${u.id}', false)">⏸ Nonaktifkan ${escapeHtml_(u.judul)} (${escapeHtml_(u.token)})</button>`).join('')}</div>
      </div>` : '';
    cont.innerHTML = banner + `<div class="uj-daftar">` + res.data.map((u, idx) => {
        const st = statusUjian_(u), mati = st === 'nonaktif';
        const [kls, lbl] = labelStatus[st];
        const antiOn = antiCurangUjian_(u);
        return `
        <article class="uj-kartu uj-${st}${mati ? ' ujian-mati' : ''}">
          <div class="uj-atas">
            <div class="uj-judul">
              <h3>${escapeHtml_(u.judul)}</h3>
              <span class="uj-kat">${labelKategori(u.kategori)}${u.subkategori ? ' • ' + escapeHtml_(u.subkategori) : ''}</span>
            </div>
            <span class="badge ${kls} uj-status">${lbl}</span>
          </div>
          <div class="uj-meta">
            <div class="uj-sel">
              <span class="uj-label">Token</span>
              <div class="uj-nilai"><code class="uj-token${mati ? ' uj-coret' : ''}">${u.token}</code> <button type="button" class="btn-salin-token" title="Salin token" aria-label="Salin token ${u.token}" onclick="event.stopPropagation();salinToken('${u.token}', this)">📋</button></div>
              <span class="token-siswa-status ${tokenTampilUjian_(u) ? 'tampil' : 'sembunyi'}" title="${tokenTampilUjian_(u) ? 'Token tampil di layar siswa untuk ujian ini' : 'Token disembunyikan dari layar siswa untuk ujian ini'}">${tokenTampilUjian_(u) ? '👁 Tampil di layar siswa' : '🔒 Disembunyikan'}</span>
            </div>
            <div class="uj-sel">
              <span class="uj-label">Token aktif untuk</span>
              <div class="uj-nilai uj-kelas" id="tk-ringkas-${u.id}">${ringkasTokenKelas_(u)}</div>
            </div>
            <div class="uj-sel">
              <span class="uj-label">Durasi</span>
              <div class="uj-nilai"><span class="uj-angka">${u.durasi_menit}</span> menit</div>
            </div>
            <div class="uj-sel">
              <span class="uj-label">Maks. pelanggaran</span>
              <div class="uj-nilai">${antiOn ? '<span class="uj-angka">' + u.max_pelanggaran + '</span>' : '<span style="color:var(--c-muted)">—</span>'}</div>
              <span class="token-siswa-status ${antiOn ? 'sembunyi' : 'tampil'}" title="${antiOn ? 'Fitur anti curang AKTIF untuk ujian ini' : 'Fitur anti curang NONAKTIF untuk ujian ini'}">${antiOn ? '🛡 Anti curang aktif' : '⚠ Anti curang nonaktif'}</span>
              ${String(u.kkm_aktif) === 'false' ? '<span class="token-siswa-status tampil" title="Siswa melihat kategori nilai, bukan Lulus / Remedial">KKM nonaktif</span>' : ''}
            </div>
            <div class="uj-sel uj-lebar">
              <span class="uj-label">Jadwal</span>
              <div class="uj-jadwal"><span><em>Mulai</em>${formatTanggalWita_(u.mulai)}</span><span class="uj-panah" aria-hidden="true">→</span><span><em>Selesai</em>${formatTanggalWita_(u.selesai)}</span></div>
            </div>
          </div>
          <div class="uj-aksi">
            <div class="aksi-ujian">
            ${mati
              ? `<button type="button" class="ok solid small span2" onclick="Guru.ubahStatusUjian('${u.id}', true)" title="Aktifkan kembali: token bisa dipakai siswa lagi"><i class="fa-solid fa-play"></i> Aktifkan Ujian</button>`
              : `<button type="button" class="secondary small span2" onclick="Guru.ubahStatusUjian('${u.id}', false)" title="Nonaktifkan: token tidak bisa dipakai & tidak tampil di layar peserta"><i class="fa-solid fa-pause"></i> Nonaktifkan Ujian</button>`}
            <button type="button" class="secondary small tgl" aria-pressed="${antiCurangUjian_(u) ? 'true' : 'false'}" onclick="Guru.ubahAntiCurang('${u.id}', ${!antiCurangUjian_(u)})" title="${antiCurangUjian_(u) ? 'Anti curang AKTIF (layar penuh, alarm, hitungan pelanggaran). Klik untuk menonaktifkan.' : 'Anti curang NONAKTIF. Klik untuk mengaktifkan.'}"><i class="fa-solid fa-shield-halved"></i><span class="tgl-label">Anti Curang</span><i class="${antiCurangUjian_(u) ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'} tgl-st" aria-hidden="true"></i></button>
            <button type="button" class="secondary small tgl" aria-pressed="${tokenTampilUjian_(u) ? 'true' : 'false'}" onclick="Guru.ubahTampilToken('${u.id}', ${!tokenTampilUjian_(u)})" title="${tokenTampilUjian_(u) ? 'Token TAMPIL di layar siswa. Klik untuk menyembunyikan (hanya guru/pengawas yang memberi tahu).' : 'Token DISEMBUNYIKAN dari layar siswa. Klik untuk menampilkan.'}"><i class="fa-solid fa-eye"></i><span class="tgl-label">Token Tampil</span><i class="${tokenTampilUjian_(u) ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'} tgl-st" aria-hidden="true"></i></button>
            <button type="button" class="info small span2" onclick="Guru.bukaTokenKelas('${u.id}')" title="Aktifkan / nonaktifkan token per kelas"><i class="fa-solid fa-key"></i> Token Kelas</button>
            <button type="button" class="info small span2" onclick="TokenSiswa.buka('${u.id}')" title="Aktifkan token hanya untuk siswa yang dicentang (mis. siswa susulan karena sakit)"><i class="fa-solid fa-user-check"></i> Token Siswa</button>
            ${(() => {
              const lat = latihanUjianAktif_(u), boleh = lat || st === 'selesai' || st === 'nonaktif';
              const ringkas = lat ? ringkasLatihanTarget_(u) : '';
              const klik = `if (typeof LatihanAkses !== 'undefined') LatihanAkses.buka('${u.id}'); else Guru.ubahLatihan('${u.id}', ${!lat})`;
              const judulBtn = lat ? `Latihan aktif untuk: ${ringkas}. Klik untuk mengatur jenjang/kelas yang boleh mengakses, atau mencabutnya.` : (boleh ? 'Jadikan soal ujian ini bahan latihan di menu Latihan siswa. Anda dapat memilih untuk semua jenjang, jenjang tertentu (7/8/9), atau kelas tertentu.' : 'Tersedia setelah ujian selesai atau dinonaktifkan, supaya siswa yang belum mengerjakan tidak melihat pembahasannya.');
              return `<button type="button" class="${lat ? 'ok solid' : 'info'} small span2 btn-latihan-ujian" ${boleh ? '' : 'disabled'} onclick="${klik}" title="${escapeHtml_(judulBtn).replace(/"/g, '&quot;')}"><i class="fa-solid fa-graduation-cap"></i> ${lat ? `Latihan Aktif · <span class="la-pemicu-ket">${escapeHtml_(ringkas)}</span> <i class="fa-solid fa-gear la-pemicu-gigi" aria-hidden="true"></i>` : 'Jadikan Latihan Siswa'}</button>`;
            })()}
            <button type="button" class="secondary small" onclick='Guru.bukaEditUjian("${u.id}")'><i class="fa-solid fa-pen"></i> Ubah</button>
            <button type="button" class="danger small" onclick="Guru.hapusUjian('${u.id}')"><i class="fa-solid fa-trash-can"></i> Hapus</button>
            </div>
          </div>
        </article>`;
      }).join('') + `</div>`;
    Guru.saringUjian_();
  },

  // Aktifkan / nonaktifkan fitur anti curang untuk SATU ujian (tidak mempengaruhi ujian lain).
  async ubahAntiCurang(id, aktif) {
    const u = (state.guru.ujianList || []).find(x => x.id === id); if (!u) return;
    if (!aktif) {
      const ya = await Dialog.konfirmasi({
        judul: 'Nonaktifkan Anti Curang?', tipe: 'warning', ikon: 'fa-shield-halved',
        pesan: `Untuk ujian **${u.judul}**, siswa tidak lagi diwajibkan layar penuh, tidak ada alarm, pindah tab/aplikasi atau screenshot tidak dihitung pelanggaran, watermark identitas hilang, dan siswa tidak akan diblokir otomatis.\n\nBerlaku untuk siswa yang mulai atau melanjutkan ujian setelah ini. Ujian lain tidak terpengaruh. Anda bisa mengaktifkannya lagi kapan saja.`,
        teksYa: 'Ya, Nonaktifkan'
      });
      if (!ya) return;
    }
    const res = await api('setAntiCurangUjian', { ujianId: id, aktif });
    if (!res || !res.ok) { toast('Gagal menyimpan pengaturan anti curang: ' + ((res && res.error) || 'tidak ada respons'), 'error'); return; }
    await Guru.muatDaftarUjian();
    toast(aktif ? `Anti curang ujian "${u.judul}" diaktifkan.` : `Anti curang ujian "${u.judul}" dinonaktifkan.`, 'success');
  },

  // Jadikan ujian yang sudah selesai sebagai LATIHAN siswa (menu Latihan di Portal Siswa) atau cabut kembali.
  // Hanya menandai ujian: nilai ujian asli, rekap, dan leaderboard tidak berubah; riwayat percobaan siswa dipantau di menu Latihan Siswa (latihan-guru.js).
  async ubahLatihan(id, aktif) {
    const u = (state.guru.ujianList || []).find(x => x.id === id); if (!u) return;
    if (aktif) {
      const ya = await Dialog.konfirmasi({
        judul: 'Jadikan Latihan Siswa?', tipe: 'info', ikon: 'fa-graduation-cap',
        pesan: `Soal ujian **${u.judul}** akan masuk ke menu **Latihan** di portal siswa.\n\nHanya siswa yang sudah menyelesaikan ujian ini yang melihatnya. Mereka bisa mengerjakannya berulang kali lengkap dengan nilai dan pembahasan, **tanpa survei**. Ringkasan nilai tiap percobaan disimpan sebagai riwayat latihan (tidak masuk rekap nilai maupun leaderboard) dan bisa Anda pantau di menu **Latihan Siswa**.\n\nKunci jawaban dan pembahasan akan terbaca oleh siswa tersebut. Pastikan ujian ini memang sudah selesai untuk semua kelas.`,
        teksYa: 'Ya, Jadikan Latihan'
      });
      if (!ya) return;
    }
    // Pop up proses (proses-mewah.js) menggantikan tulisan hijau kecil di pojok kanan.
    const P = window.Proses, nama = u.judul;
    const judulP = aktif ? 'Menjadikan Latihan Siswa' : 'Mencabut dari Latihan Siswa';
    const tahap = (pesan) => { try { if (P) P.perbarui({ judul: judulP, ikon: 'fa-graduation-cap', pesan }); } catch (e) { /* abaikan */ } };
    try { if (P) P.mulai({ judul: judulP, ikon: 'fa-graduation-cap', pesan: 'Tahap 1 dari 3: ' + (aktif ? 'Menandai ujian "' + nama + '" sebagai latihan siswa' : 'Mencabut ujian "' + nama + '" dari menu Latihan siswa') }); } catch (e) { /* abaikan */ }
    const res = await api('setLatihanUjian', { ujianId: id, aktif });
    if (!res || !res.ok) {
      const galat = 'Gagal menyimpan pengaturan latihan: ' + ((res && res.error) || 'tidak ada respons') + (res && /tidak dikenal/i.test(res.error || '') ? ' (server belum diperbarui, deploy ulang fungsi cbt-api)' : '');
      try { if (P && P.aktif()) { P.gagal(galat, 'Gagal Menyimpan'); return; } } catch (e) { /* abaikan */ }
      toast(galat, 'error'); return;
    }
    tahap('Tahap 2 dari 3: Pengaturan tersimpan, memperbarui daftar ujian');
    await Guru.muatDaftarUjian();
    tahap('Tahap 3 dari 3: Menyelesaikan');
    const pesanOk = aktif ? `Ujian "${nama}" kini masuk ke menu Latihan siswa. Siswa yang sudah menyelesaikannya dapat berlatih ulang dengan nilai dan pembahasan.` : `Ujian "${nama}" sudah dicabut dari menu Latihan siswa. Riwayat percobaan siswa tetap tersimpan.`;
    try { if (P && P.aktif()) { P.sukses(pesanOk, aktif ? 'Latihan Siswa Aktif' : 'Latihan Dicabut'); return; } } catch (e) { /* abaikan */ }
    toast(pesanOk, 'success');
  },

  // Tampilkan / sembunyikan token di layar siswa untuk SATU ujian (tidak mempengaruhi ujian lain).
  async ubahTampilToken(id, tampil) {
    const u = (state.guru.ujianList || []).find(x => x.id === id); if (!u) return;
    const res = await api('setTampilTokenUjian', { ujianId: id, tampil });
    if (!res || !res.ok) { toast('Gagal menyimpan pengaturan token: ' + ((res && res.error) || 'tidak ada respons'), 'error'); return; }
    await Guru.muatDaftarUjian();
    toast(tampil ? `Token ujian "${u.judul}" tampil di layar siswa.` : `Token ujian "${u.judul}" disembunyikan dari layar siswa. Berikan token secara langsung.`, 'success');
  },

  // Aktifkan / nonaktifkan satu ujian. Ujian nonaktif: tokennya ditolak, tidak tampil di layar peserta, dan siswa tidak bisa
  // memulai sesi baru; siswa yang sudah mengerjakan tetap bisa melanjutkan. Memakai aksi simpanUjian (hanya kolom status).
  async ubahStatusUjian(id, aktifkan) {
    const u = (state.guru.ujianList || []).find(x => x.id === id); if (!u) return;
    if (!aktifkan) {
      const ya = await Dialog.konfirmasi({
        judul: 'Nonaktifkan Ujian?', tipe: 'warning', ikon: 'fa-circle-pause',
        pesan: `Ujian **${u.judul}** (token **${u.token}**) dinonaktifkan.\n\nSiswa tidak bisa lagi memasukkan token atau memulai ujian ini, dan tokennya tidak tampil di layar peserta. Siswa yang sudah mulai mengerjakan tetap bisa melanjutkan sampai selesai.\n\nAnda bisa mengaktifkannya lagi kapan saja.`,
        teksYa: 'Ya, Nonaktifkan'
      });
      if (!ya) return;
    }
    const res = await api('simpanUjian', { ujian: JSON.stringify({ id, status: aktifkan ? 'aktif' : 'nonaktif' }) });
    if (!res || !res.ok) { toast('Gagal mengubah status ujian: ' + ((res && res.error) || 'tidak ada respons'), 'error'); return; }
    await Guru.muatDaftarUjian();
    try { Guru.renderDashboard(); } catch (e) { }
    toast(aktifkan ? `Ujian "${u.judul}" diaktifkan. Token ${u.token} bisa dipakai siswa.` : `Ujian "${u.judul}" dinonaktifkan. Token ${u.token} tidak bisa dipakai.`, 'success');
  },

  // ---------------- TOKEN PER KELAS (modal) ----------------
  async bukaTokenKelas(id) {
    const u = (state.guru.ujianList || []).find(x => x.id === id); if (!u) return;
    Guru._tk = { id, judul: u.judul, token: u.token, aktif: kelasAktifUjian_(u), kelas: [] };
    document.getElementById('tk-judul').textContent = u.judul + ' — token ' + u.token;
    document.getElementById('tk-daftar').innerHTML = '<p class="subtitle">Memuat daftar kelas...</p>';
    document.getElementById('modal-token-kelas').classList.remove('hidden');
    let siswa = state.guru.daftarSiswa;
    if (!siswa || !siswa.length) { const rs = await api('getDaftarSiswa', { guruId: state.user.id }); if (rs.ok) { state.guru.daftarSiswa = rs.data; siswa = rs.data; } }
    const peta = {};
    (siswa || []).forEach(s => { const nm = String(s.kelas || '').trim() || 'Tanpa Kelas'; const k = normKelas_(nm); (peta[k] = peta[k] || { nama: nm, jumlah: 0 }).jumlah++; });
    // kelas yang tercantum di daftar aktif tetapi sudah tak punya siswa tetap ditampilkan
    try { const raw = JSON.parse(u.token_kelas || '[]'); (Array.isArray(raw) ? raw : []).forEach(n => { const k = normKelas_(n); if (!peta[k]) peta[k] = { nama: String(n), jumlah: 0 }; }); } catch (e) { }
    Guru._tk.kelas = Object.keys(peta).map(k => ({ key: k, nama: peta[k].nama, jumlah: peta[k].jumlah })).sort((x, y) => x.nama.localeCompare(y.nama, 'id', { numeric: true }));
    Guru.renderTokenKelas_();
  },
  renderTokenKelas_() {
    const T = Guru._tk; if (!T) return;
    const box = document.getElementById('tk-daftar');
    if (!T.kelas.length) { box.innerHTML = '<p class="subtitle">Belum ada data siswa/kelas. Impor siswa terlebih dulu di menu Data Siswa.</p>'; return; }
    const hidup = (k) => T.aktif === null || T.aktif.indexOf(k) >= 0;
    const n = T.kelas.filter(k => hidup(k.key)).length;
    document.getElementById('tk-ringkas').textContent = T.aktif === null ? 'Token aktif untuk SEMUA kelas.' : `Token aktif untuk ${n} dari ${T.kelas.length} kelas.`;
    box.innerHTML = T.kelas.map(k => `<label class="tk-row ${hidup(k.key) ? 'on' : ''}">
        <input type="checkbox" ${hidup(k.key) ? 'checked' : ''} onchange="Guru.ubahTokenKelas('${escapeHtml_(k.key).replace(/'/g, '&#39;')}', this.checked)">
        <span class="tk-nama">${escapeHtml_(k.nama)}</span>
        <span class="tk-jml">${k.jumlah} siswa</span>
        <span class="tk-status">${hidup(k.key) ? '✔ Aktif — bisa mengerjakan' : '✖ Nonaktif — ditolak walau tahu token'}</span>
      </label>`).join('');
  },
  async simpanTokenKelas_(aktifBaru) {
    const T = Guru._tk; const lama = T.aktif; T.aktif = aktifBaru;
    const kirim = aktifBaru === null ? '' : JSON.stringify(T.kelas.filter(k => aktifBaru.indexOf(k.key) >= 0).map(k => k.nama));
    Guru.renderTokenKelas_();
    const res = await api('setTokenKelas', { ujianId: T.id, kelas: kirim });
    if (!res || !res.ok) { T.aktif = lama; Guru.renderTokenKelas_(); toast((res && res.error) || 'Gagal menyimpan pengaturan token kelas.', 'error'); return; }
    const u = (state.guru.ujianList || []).find(x => x.id === T.id); if (u) u.token_kelas = res.kelas !== undefined ? res.kelas : kirim;
    const el = document.getElementById('tk-ringkas-' + T.id); if (el && u) el.innerHTML = ringkasTokenKelas_(u);
  },
  ubahTokenKelas(key, nyala) {
    const T = Guru._tk; if (!T) return;
    let set = T.aktif === null ? T.kelas.map(k => k.key) : T.aktif.slice();
    set = set.filter(x => x !== key); if (nyala) set.push(key);
    Guru.simpanTokenKelas_(set);
  },
  tokenKelasSemua(nyala) { Guru.simpanTokenKelas_(nyala ? null : []); },
  tutupTokenKelas() { document.getElementById('modal-token-kelas').classList.add('hidden'); Guru._tk = null; },

  bukaEditUjian(id) {
    const u = state.guru.ujianList.find(x => x.id === id);
    if (u) UI.bukaModalUjian(u);
  },

  async hapusUjian(id) {
    const ujianHapus = (state.guru.ujianList || []).find(x => x.id === id);
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Ujian?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `Ujian **${ujianHapus ? ujianHapus.judul : 'ini'}** akan dihapus.\n\nUjian yang **sudah dikerjakan siswa** tidak bisa dihapus. Untuk ujian seperti itu, gunakan **Nonaktifkan**.`,
      teksYa: 'Ya, Hapus Ujian'
    }))) return;
    const res = await api('hapusUjian', { id });
    if (res.ok) { toast('Ujian dihapus.', 'success'); Guru.muatDaftarUjian(); }
    else toast('Gagal menghapus ujian: ' + res.error, 'error');
  },

  async muatPilihanSoalUntukUjian(idsTerpilih) {
    const kategori = document.getElementById('ujian-kategori').value;
    const subkategori = document.getElementById('ujian-subkategori').value.trim();
    const res = await api('getBankSoal', { guruId: state.user.id, kategori, subkategori });
    const cont = document.getElementById('pilihan-soal-ujian');
    if (!res.ok || res.data.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada soal di kategori/sub-kategori ini.</p>'; return; }
    // Soal yang sudah diarsipkan tidak ikut ditawarkan (harus dikembalikan dulu
    // lewat Bank Soal) — KECUALI soal itu memang sudah tercentang di ujian yang
    // sedang diubah, supaya tidak "hilang" tiba-tiba dari ujian lama.
    const terpilih = idsTerpilih || [];
    const daftar = res.data.filter(s => (s.status || 'aktif') !== 'arsip' || terpilih.includes(s.id));
    if (daftar.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada soal aktif di kategori/sub-kategori ini.</p>'; return; }
    // idsTerpilih kosong/tidak diisi (ujian baru, atau kategori baru saja
    // diganti) -> semua soal yang cocok otomatis tercentang, TIDAK perlu
    // dicentang satu per satu. Ujian yang sedang diubah tetap menghormati
    // centang yang sudah tersimpan sebelumnya.
    const autoCentangSemua = !idsTerpilih;
    cont.innerHTML = daftar.map(s => `
      <label style="display:flex;gap:.5rem;align-items:flex-start;margin-bottom:.5rem;font-weight:400">
        <input type="checkbox" class="chk-soal-ujian" value="${s.id}" ${(autoCentangSemua || terpilih.includes(s.id)) ? 'checked' : ''} style="width:auto;margin-top:.2rem">
        <span>${pratinjauSoalHtml_(s.pertanyaan, 90)} <em style="color:var(--c-muted)">(bobot ${s.bobot})</em></span>
      </label>`).join('');
  },

  pilihSemuaSoalUjian(centang) {
    document.querySelectorAll('.chk-soal-ujian').forEach(c => { c.checked = centang; });
  },

  async simpanUjian() {
    return jalankanDenganTombolSibuk('btn-simpan-ujian', 'Menyimpan...', async () => {
      const soalIds = Array.from(document.querySelectorAll('.chk-soal-ujian:checked')).map(c => c.value);
      if (soalIds.length === 0) { toast('Pilih minimal satu soal.', 'error'); return; }
      const ujian = {
        id: document.getElementById('ujian-id').value || undefined,
        guru_id: state.user.id,
        judul: document.getElementById('ujian-judul').value.trim(),
        kategori: document.getElementById('ujian-kategori').value,
        subkategori: document.getElementById('ujian-subkategori').value.trim(),
        soal_ids: soalIds.join(','),
        durasi_menit: Number(document.getElementById('ujian-durasi').value),
        toleransi_menit: Number(document.getElementById('ujian-toleransi').value),
        nilai_lulus: Number(document.getElementById('ujian-kkm').value),
        kkm_aktif: document.getElementById('ujian-kkm-aktif').checked,
        max_pelanggaran: Number(document.getElementById('ujian-max-pelanggaran').value),
        mulai: inputWitaKeIso_(document.getElementById('ujian-mulai').value),
        selesai: inputWitaKeIso_(document.getElementById('ujian-selesai').value),
        acak_soal: document.getElementById('ujian-acak-soal').checked,
        acak_opsi: document.getElementById('ujian-acak-opsi').checked,
        instruksi_remedial: document.getElementById('ujian-instruksi-remedial').value.trim()
      };
      if (!ujian.id) ujian.status = 'aktif'; // ujian baru langsung aktif; saat mengubah, status (aktif/nonaktif) yang sudah diatur guru dipertahankan
      ujian.tampil_detail = document.getElementById('ujian-tampil-detail').checked;
      ujian.tampil_pembahasan = document.getElementById('ujian-tampil-pembahasan').checked;
      { const up = document.getElementById('ujian-unduh-pdf'); if (up) ujian.unduh_pdf = up.checked; } // izinkan siswa mengunduh PDF pembahasan
      if (!ujian.id) ujian.token_kelas = (document.getElementById('ujian-token-awal') || {}).value === 'kunci' ? '[]' : ''; // ujian baru: semua kelas, atau dikunci dulu
      { const ac = document.getElementById('ujian-anti-curang'); if (ac) ujian.anti_curang = ac.value === '0' ? '0' : '1'; } // anti curang aktif/nonaktif: per ujian
      { // batas waktu minimal mengerjakan (menit); 0 = mati. Harus lebih kecil dari durasi ujian.
        const mm = document.getElementById('ujian-min-menit'); const n = mm ? Math.max(0, Math.floor(Number(mm.value)) || 0) : 0;
        if (n > 0 && ujian.durasi_menit > 0 && n >= ujian.durasi_menit) { toast('Batas minimal pengerjaan harus lebih kecil dari durasi ujian.', 'error'); return; }
        ujian.min_menit = n;
      }
      { const tt = document.getElementById('ujian-tampil-token'); if (tt) ujian.tampil_token = tt.value === '0' ? '0' : '1'; } // tampil/sembunyikan token di layar siswa: per ujian
      ujian.bukti_orek = document.getElementById('ujian-bukti-orek').value; // '' | 'wajib' | 'opsional'
      ujian.survei = document.getElementById('ujian-survei').value; // '' | 'auto' | 'karakter' | 'sulingjar'
      ujian.survei_tampil = document.getElementById('ujian-survei-tampil').checked;
      { const sd = document.getElementById('ujian-survei-durasi'); const n = sd ? Math.floor(Number(sd.value)) : 0; ujian.survei_durasi_menit = (n > 0 ? Math.min(n, 240) : 0); } // menit; 0 = tanpa batas waktu
      { const sf = document.getElementById('ujian-survei-feedback'); ujian.survei_feedback = sf && sf.value === '1' ? '1' : '0'; } // v43z438: '1' = siswa wajib mengisi feedback setelah survei
      ujian.survei_butir = Survei.draftJson(); // '' = pakai butir bawaan; selain itu JSON butir khusus hasil impor Word
      const hasilPesan = Guru.ambilPesanNilaiUntukSimpan();
      if (hasilPesan.error) { toast(hasilPesan.error, 'error'); return; }
      ujian.pesan_nilai = hasilPesan.json;
      if (!ujian.judul) { toast('Judul ujian tidak boleh kosong.', 'error'); return; }
      // v43z528: ujian tanpa jadwal mulai dianggap paling baru dalam urutan simulasi; ingatkan guru sebelum menyimpan
      if (!ujian.mulai && !(await Dialog.konfirmasi({
        judul: 'Jadwal Mulai Kosong', tipe: 'warning', ikon: 'fa-calendar-xmark',
        pesan: `Ujian **${ujian.judul}** belum punya jadwal mulai.\n\nUjian ini dianggap paling baru dalam urutan simulasi, dan tanpa jadwal selesai akan terus terbuka selama Aktif.`,
        teksYa: 'Simpan Tanpa Jadwal', teksBatal: 'Isi Jadwal Dulu'
      }))) return;
      const res = await api('simpanUjian', { ujian: JSON.stringify(ujian) });
      if (res.ok) {
        toast('Ujian tersimpan. Token: ' + (res.token || '(tetap)'), 'success');
        UI.tutupModal('modal-ujian'); Guru.muatDaftarUjian();
      } else toast('Gagal menyimpan ujian: ' + res.error, 'error');
    });
  },

  // ---------------- REKAP & LOG ----------------
  async muatPilihanUjianUntukSelect(selectId) {
    const res = await api('getDaftarUjian', { guruId: state.user.id });
    const sel = document.getElementById(selectId);
    if (!res.ok) return;
    sel.innerHTML = '<option value="">Pilih ujian...</option>' + res.data.map(u => `<option value="${u.id}" data-survei="${Survei.jenisUntukUjian(u, state.guru.paketSurvei)}">${escapeHtml_(u.judul)}</option>`).join('');
  },

  async muatRekap() {
    const ujianId = document.getElementById('pilih-ujian-rekap').value;
    const cont = document.getElementById('tabel-rekap');
    if (!ujianId) { cont.innerHTML = 'Pilih ujian terlebih dahulu.'; return false; }
    const res = await api('getRekapNilai', { ujianId });
    if (!res.ok) return gagalMuat_(cont, 'Gagal memuat.');
    state.guru._rekapAktif = res.data;
    state.guru._rekapBuktiMode = res.buktiMode || '';
    const optRekap = document.getElementById('pilih-ujian-rekap').selectedOptions[0];
    if (optRekap && optRekap.dataset.survei) await Survei.gabungKeRekap(ujianId, res.data); // hasil survei di samping nilai tes
    else { state.guru._rekapSurveiJenis = ''; state.guru._rekapSurveiSet = null; }
    isiOpsiKelas_('kelas-rekap', kelasUnikDari_(res.data));
    Guru.renderTabelRekap_();
    return true;
  },

  // Data rekap setelah Filter Kelas + kotak cari.
  rekapTersaring_() {
    const saringBlokir = !!document.getElementById('blokir-rekap')?.checked;
    let hasil = document.getElementById('status-rekap')?.value || ''; // '' | 'lulus' | 'remedial'
    const kkmMati = (state.guru._rekapAktif || []).some(r => r.kkmMati);
    if (kkmMati && (hasil === 'lulus' || hasil === 'remedial')) hasil = '';
    const saringCepat = !!document.getElementById('cepat-rekap')?.checked;
    const hari = Number(document.getElementById('waktu-rekap')?.value || 0); // v43z533
    const langgar = document.getElementById('pelanggaran-rekap')?.value || '';
    const tglWita = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' });
    const batas = hari ? tglWita(Date.now() - (hari - 1) * 86400000) : '';
    const data = (state.guru._rekapAktif || []).filter(r => cocokFilterSiswa_(r, 'kelas-rekap', 'cari-rekap') && (!saringBlokir || r.status === 'diblokir') && (!saringCepat || Guru.cepatBermasalah_(r))
      && (!hasil || (hasil.indexOf('kat:') === 0 ? kategoriNilai_(r.nilai).kode === hasil.slice(4) : (hasil === 'lulus') === (String(r.lulus) === 'true')))
      && (!batas || (!isNaN(Date.parse(r.selesai)) && tglWita(r.selesai) >= batas))
      && (!langgar || (Number(r.pelanggaran) > 0) === (langgar === 'ada')));
    return Guru.urutkanRekap_(data, document.getElementById('urut-rekap')?.value || '');
  },

  // v43z535: urutan nilai survei hanya ditawarkan bila ujian punya survei.
  aturOpsiSurvei_(ada) {
    const sel = document.getElementById('urut-rekap');
    if (!sel) return;
    const lama = [...sel.options].filter(o => o.value.startsWith('survei-'));
    if (ada && !lama.length) [['survei-turun', 'Nilai survei tertinggi'], ['survei-naik', 'Nilai survei terendah']].forEach(([v, t]) => sel.add(new Option(t, v)));
    if (!ada && lama.length) { if (sel.value.startsWith('survei-')) sel.value = ''; lama.forEach(o => o.remove()); }
  },

  // v43z533: urutan tabel Rekap Nilai. Data kosong selalu di bawah; nilai sama diurutkan menurut nama.
  urutkanRekap_(data, urut) {
    if (!urut) return data;
    const [kunci, arah] = urut.split('-');
    const teks = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { numeric: true, sensitivity: 'base' });
    const angka = v => (v === null || v === undefined || v === '' || isNaN(Number(v))) ? null : Number(v);
    const ambil = {
      nilai: r => angka(r.nilai),
      selesai: r => angka(Date.parse(r.selesai)),
      durasi: r => hitungDurasiDetik_(r.mulai, r.selesai),
      pelanggaran: r => Number(r.pelanggaran) || 0,
      survei: r => { const x = typeof Survei !== 'undefined' && r.survei ? Survei.ringkasSurvei(r) : null; return x ? angka(x.nilai) : null; }
    }[kunci];
    const balik = arah === 'turun' ? -1 : 1;
    return data.slice().sort((a, b) => {
      if (kunci === 'nama') return balik * teks(a.nama, b.nama);
      if (kunci === 'kelas') return teks(a.kelas, b.kelas) || teks(a.nama, b.nama);
      const x = ambil(a), y = ambil(b);
      if (x === null || y === null) return (x === null) - (y === null) || teks(a.nama, b.nama);
      return balik * (x - y) || teks(a.nama, b.nama);
    });
  },

  // Sel "Bukti Orak-Orik" di sebelah nilai: miniatur + jumlah foto (klik = galeri) atau status belum unggah.
  selBuktiRekap_(r) {
    const b = Array.isArray(r.bukti) ? r.bukti : [];
    if (b.length) {
      const thumbs = b.slice(0, 3).map(f => `<img src="${escapeHtml_(f.url)}" alt="" loading="lazy">`).join('');
      return `<button type="button" class="bukti-chip" title="Lihat foto bukti orak-orik" onclick="BuktiGaleri.buka('${escapeHtml_(r.sesiId)}')"><span class="bukti-thumbs">${thumbs}</span><span><i class="fa-solid fa-camera"></i> ${b.length} foto</span></button>`;
    }
    if (state.guru._rekapBuktiMode === 'wajib') return '<span class="badge warn" title="Siswa belum mengunggah foto bukti orak-orik">Belum unggah</span>';
    return '<span style="color:var(--c-muted)">—</span>';
  },

  // ---------------- KECEPATAN MENGERJAKAN (peringatan "terlalu cepat") ----------------
  // r.cepat = {w: sempat diperingatkan, t: saat dikumpulkan masih terlalu cepat, r: rata-rata detik/soal, n, k, m, d, a, no}
  cepatBermasalah_(r) { return !!(r && r.cepat && (r.cepat.t || r.cepat.w)); },
  selCepatRekap_(r) {
    const c = r.cepat;
    if (!c) return '<span style="color:var(--c-muted)" title="Tidak ada data kecepatan (ujian lama atau fitur nonaktif)">—</span>';
    const rata = String(c.r).replace('.', ',') + ' dtk/soal';
    const klik = `onclick="Guru.bukaDetailCepat_('${escapeHtml_(r.sesiId)}')" style="cursor:pointer" role="button" tabindex="0"`;
    if (c.t) return `<span class="badge no" ${klik} title="Dikumpulkan dengan jawaban terlalu cepat${c.w ? ' (siswa sudah diperingatkan, tetap mengirim)' : ''}. Klik untuk rincian.">⚡ Terlalu cepat · ${rata}</span>`;
    if (c.w) return `<span class="badge warn" ${klik} title="Sempat diperingatkan lalu memeriksa kembali. Klik untuk rincian.">Sempat diperingatkan · ${rata}</span>`;
    return `<span class="badge ok" ${klik} title="Klik untuk rincian">Wajar · ${rata}</span>`;
  },
  bukaDetailCepat_(sesiId) {
    const r = (state.guru._rekapAktif || []).find(x => String(x.sesiId) === String(sesiId));
    if (!r || !r.cepat) return;
    const c = r.cepat;
    const st = c.t ? (c.w ? 'Diperingatkan, tetap mengirim dengan jawaban terlalu cepat' : 'Terlalu cepat (tidak sempat diperingatkan, mis. waktu habis/dikumpulkan otomatis)')
      : (c.w ? 'Sempat diperingatkan, lalu memeriksa kembali jawabannya' : 'Kecepatan mengerjakan wajar');
    const li = (c.a || []).map(a => `<li>${escapeHtml_(a)}</li>`).join('');
    const nomor = (c.no || []).length ? (c.no || []).map(n => `<span style="display:inline-block;min-width:26px;text-align:center;margin:0 4px 4px 0;padding:2px 6px;border-radius:4px;background:#ffc107;font-size:.8rem">${n}</span>`).join('') : '<em>tidak ada</em>';
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(15,30,55,.55);display:grid;place-items:center;padding:16px';
    el.innerHTML = `<div class="panel" style="max-width:480px;width:100%;max-height:90vh;overflow:auto;background:var(--c-surface,#fff);padding:20px;border-radius:10px">
      <h3 style="margin:0 0 4px">⚡ Kecepatan Mengerjakan</h3>
      <p class="subtitle" style="margin:0 0 10px">${escapeHtml_(r.nama)} • ${escapeHtml_(r.kelas)}</p>
      <p><strong>${escapeHtml_(st)}</strong></p>
      <table class="ledger" style="margin:8px 0"><tbody>
        <tr><td>Rata-rata per soal terjawab</td><td><strong>${String(c.r).replace('.', ',')} detik</strong></td></tr>
        <tr><td>Soal terjawab</td><td>${c.n}</td></tr>
        <tr><td>Soal dijawab sangat cepat</td><td>${c.k}</td></tr>
        <tr><td>Waktu terpakai</td><td>${c.m ? String(c.m).replace('.', ',') + ' menit' : '-'}${c.d ? ' dari ' + c.d + ' menit' : ''}</td></tr>
      </tbody></table>
      ${li ? `<p style="margin:6px 0 2px"><strong>Alasan terdeteksi:</strong></p><ul style="margin:0 0 8px;padding-left:20px">${li}</ul>` : ''}
      <p style="margin:6px 0 4px"><strong>Nomor soal yang dijawab sangat cepat:</strong></p><div>${nomor}</div>
      <p class="subtitle" style="font-size:.78rem;margin-top:10px">Ini hanya penanda untuk guru; nilai tidak diubah. Gunakan bersama Detail Jawaban sebelum mengambil kesimpulan.</p>
      <div style="text-align:right;margin-top:10px"><button type="button" class="secondary">Tutup</button></div></div>`;
    el.addEventListener('click', ev => { if (ev.target === el || ev.target.tagName === 'BUTTON') el.remove(); });
    document.body.appendChild(el);
  },

  renderTabelRekap_() {
    const cont = document.getElementById('tabel-rekap');
    // Ingat centang yang sudah dipilih guru supaya tidak hilang saat data disegarkan.
    const tercentang = new Set([...cont.querySelectorAll('.rekap-cek:checked')].map(c => c.value));
    const semua = state.guru._rekapAktif || [];
    if (semua.length === 0) { tampilkanInfoFilter_('kelas-rekap-info', 0, 0); cont.innerHTML = '<p class="subtitle">Belum ada siswa yang <strong>menyelesaikan</strong> ujian ini (siswa yang masih mengerjakan tidak dihitung di sini — lihat tab "Pemantauan Ujian" untuk yang sedang berlangsung).</p>'; return; }
    hanyaBlokir_('blokir-rekap', semua.filter(r => r.status === 'diblokir').length);
    hanyaBlokir_('cepat-rekap', semua.filter(r => Guru.cepatBermasalah_(r)).length);
    Guru.aturOpsiSurvei_(!!state.guru._rekapSurveiJenis);
    const kkmMati = semua.some(r => r.kkmMati);
    const selHasil = document.getElementById('status-rekap');
    if (selHasil) {
      Array.from(selHasil.options).forEach(o => { if (o.value === 'lulus' || o.value === 'remedial') o.hidden = o.disabled = kkmMati; });
      if (kkmMati && (selHasil.value === 'lulus' || selHasil.value === 'remedial')) selHasil.value = '';
    }
    const data = Guru.rekapTersaring_();
    const angka = data.map(r => Number(r.nilai)).filter(n => !isNaN(n) && n !== null);
    const rata = angka.length ? (angka.reduce((a, b) => a + b, 0) / angka.length) : null;
    const jmlLulus = data.filter(r => String(r.lulus) === 'true').length;
    const hitungKat = { istimewa: 0, baik: 0, memadai: 0, kurang: 0 };
    data.forEach(r => { hitungKat[kategoriNilai_(r.nilai).kode]++; });
    tampilkanInfoFilter_('kelas-rekap-info', data.length, semua.length, (rata === null ? '' : 'rata-rata nilai ' + fmtNilai_(rata) + ' • ') + (kkmMati ? '' : jmlLulus + ' lulus, ' + (data.length - jmlLulus) + ' remedial • ') + 'Istimewa ' + hitungKat.istimewa + ', Baik ' + hitungKat.baik + ', Memadai ' + hitungKat.memadai + ', Kurang ' + hitungKat.kurang);
    if (data.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada siswa yang cocok dengan filter yang dipilih.</p>'; return; }
    const adaSurvei = !!state.guru._rekapSurveiJenis;
    const adaKolomBukti = !!state.guru._rekapBuktiMode || semua.some(r => Array.isArray(r.bukti) && r.bukti.length);
    const adaCepat = semua.some(r => r.cepat);
    cont.innerHTML = `<table class="ledger"><thead><tr><th style="width:2rem"><input type="checkbox" id="rekap-pilih-semua" title="Pilih semua yang tampil" onchange="Guru.pilihSemuaRekap(this.checked)"></th><th>Nama</th><th>Kelas</th><th>Nilai</th><th>Kategori</th>${adaSurvei ? `<th title="Nilai survei 0-100 (jawaban terbaik = skor 4) — klik Detail Jawaban untuk pembahasan">${state.guru._rekapSurveiJenis === 'karakter' ? 'Nilai Survei Karakter' : 'Nilai Sulingjar'}</th>` : ''}${adaKolomBukti ? '<th>Bukti Orak-Orik</th>' : ''}${adaCepat ? '<th title=\"Kecepatan mengerjakan: siswa yang menjawab terlalu cepat ditandai\">Kecepatan</th>' : ''}${kkmMati ? '' : '<th>Status</th>'}<th>Pelanggaran</th><th>Selesai</th><th>Durasi</th><th></th></tr></thead><tbody>` +
      data.map(r => `<tr>
        <td><input type="checkbox" class="rekap-cek" value="${escapeHtml_(r.sesiId || '')}" ${r.sesiId ? '' : 'disabled'} ${r.sesiId && tercentang.has(String(r.sesiId)) ? 'checked' : ''}></td>
        <td>${escapeHtml_(r.nama)}</td><td>${escapeHtml_(r.kelas)}</td><td><strong>${fmtNilai_(r.nilai)}</strong></td><td>${badgeKategori_(r.nilai)}</td>
        ${adaSurvei ? `<td>${Survei.selRekap(r)}</td>` : ''}
        ${adaKolomBukti ? `<td>${Guru.selBuktiRekap_(r)}</td>` : ''}
        ${adaCepat ? `<td>${Guru.selCepatRekap_(r)}</td>` : ''}
        ${kkmMati ? '' : `<td><span class="badge ${String(r.lulus) === 'true' ? 'ok' : 'no'}">${String(r.lulus) === 'true' ? 'Lulus' : 'Remedial'}</span></td>`}
        <td>${r.pelanggaran || 0} ${r.status === 'diblokir' ? '<span class="badge warn">Diblokir</span>' : ''}</td>
        <td style="font-size:.8rem">${formatTanggal(r.selesai)}</td>
        <td style="font-size:.8rem;white-space:nowrap">${formatDurasi_(hitungDurasiDetik_(r.mulai, r.selesai))}</td>
        <td class="aksi">${r.sesiId ? `<button class="secondary small" title="Lihat soal yang salah, jawaban siswa, dan kunci (untuk evaluasi)" onclick="Guru.bukaDetailSiswa('${escapeHtml_(r.sesiId)}')">🔍 Detail Jawaban</button><button class="secondary small" title="Lihat penyebab pelanggaran siswa ini dan unduh PDF" onclick="Guru.bukaLogPelanggaran('${escapeHtml_(r.sesiId)}', '${escapeHtml_(r.nama)}', '${escapeHtml_(r.kelas)}', '${escapeHtml_(r.status || '')}')">🛡 Detail Pelanggaran</button><button class="danger small" title="Hapus nilai siswa ini (siswa bisa mengikuti ujian ini lagi)" onclick="Guru.hapusNilaiSatu('${escapeHtml_(r.sesiId)}')">🗑 Hapus</button>` : ''}</td>
      </tr>`).join('') + `</tbody></table>`;
  },

  // ---------------- DETAIL JAWABAN PER SISWA (Rekap Nilai) ----------------
  // Guru membuka detail jawaban satu siswa: soal mana yang salah, jawaban yang
  // dipilih siswa, kunci jawaban, skor & pembahasan -- untuk bahan evaluasi/remedial
  // per siswa. Memakai renderer yang sama dengan layar detail siswa (htmlItemDetail_).
  _detailSiswa: { sesiId: null, items: [], filter: 'salah', token: 0, rekap: null },

  _daftarSesiDetail_() { return Guru.rekapTersaring_().filter(r => r.sesiId); },

  async bukaDetailSiswa(sesiId) {
    const rekap = (state.guru._rekapAktif || []).find(x => String(x.sesiId) === String(sesiId));
    if (!rekap) return;
    const D = Guru._detailSiswa;
    const token = ++D.token;
    D.sesiId = sesiId; D.items = []; D.rekap = rekap;
    if (!Guru._dswKey) {
      Guru._dswKey = true;
      document.addEventListener('keydown', ev => {
        const m = document.getElementById('modal-detail-siswa');
        if (ev.key === 'Escape' && m && !m.classList.contains('hidden') && !ImageLightbox.aktif) Guru.tutupDetailSiswa();
      });
    }
    const lulus = String(rekap.lulus) === 'true';
    const sel = document.getElementById('pilih-ujian-rekap');
    const judul = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : '';
    document.getElementById('dsw-nama').textContent = rekap.nama || '-';
    document.getElementById('dsw-meta').textContent = [rekap.kelas ? 'Kelas ' + rekap.kelas : '', judul, rekap.selesai ? 'Selesai ' + formatTanggal(rekap.selesai) : ''].filter(Boolean).join(' • ');
    document.getElementById('dsw-nilai').textContent = rekap.nilai;
    const st = document.getElementById('dsw-status');
    st.className = 'badge ' + (lulus ? 'ok' : 'no');
    st.textContent = lulus ? 'Lulus' : 'Remedial';
    st.style.display = rekap.kkmMati ? 'none' : '';
    const stKat = document.getElementById('dsw-kategori');
    if (stKat) { stKat.innerHTML = badgeKategori_(rekap.nilai); }
    document.getElementById('dsw-chips').innerHTML = '';
    document.getElementById('dsw-evaluasi').textContent = '';
    document.getElementById('dsw-list').innerHTML = '<p class="subtitle">Memuat detail jawaban...</p>';
    Guru._navDetailSiswa_();
    document.getElementById('modal-detail-siswa').classList.remove('hidden');
    let res = null;
    try { res = await api('getDetailJawaban', { sesiId, guruId: state.user ? state.user.id : '' }); } catch (e) { res = null; }
    if (D.token !== token) return; // guru sudah pindah ke siswa lain
    if (!res || !res.ok) {
      document.getElementById('dsw-list').innerHTML = `<p class="subtitle" style="color:var(--c-danger)">${escapeHtml_((res && res.error) || 'Gagal memuat detail jawaban.')}</p>`;
      return;
    }
    D.items = res.items || [];
    D.filter = D.items.some(it => it.status !== 'benar') ? 'salah' : 'semua';
    Guru.renderDetailSiswa_();
    const box = document.querySelector('#modal-detail-siswa .modal'); if (box) box.scrollTop = 0;
  },

  tutupDetailSiswa() {
    Guru._detailSiswa.token++;
    document.getElementById('modal-detail-siswa').classList.add('hidden');
  },

  _navDetailSiswa_() {
    const daftar = Guru._daftarSesiDetail_();
    const i = daftar.findIndex(r => String(r.sesiId) === String(Guru._detailSiswa.sesiId));
    document.getElementById('dsw-posisi').textContent = i >= 0 ? `Siswa ${i + 1} dari ${daftar.length}` : '';
    document.getElementById('dsw-prev').disabled = i <= 0;
    document.getElementById('dsw-next').disabled = i < 0 || i >= daftar.length - 1;
  },

  pindahDetailSiswa(arah) {
    const daftar = Guru._daftarSesiDetail_();
    const i = daftar.findIndex(r => String(r.sesiId) === String(Guru._detailSiswa.sesiId));
    const target = daftar[i + arah];
    if (target) return Guru.bukaDetailSiswa(target.sesiId);
  },

  gantiFilterDetailSiswa(f) {
    Guru._detailSiswa.filter = f;
    Guru.renderDetailSiswa_();
  },

  renderDetailSiswa_() {
    const D = Guru._detailSiswa;
    const items = D.items;
    const hitung = s => items.filter(it => it.status === s).length;
    const nBenar = hitung('benar'), nSebagian = hitung('sebagian'), nSalah = hitung('salah'), nKosong = hitung('kosong'), nManual = hitung('manual');
    const nBelumBenar = items.length - nBenar;
    const chip = (kelas, jml, teks) => jml ? `<span class="dsw-chip dsw-chip-${kelas}"><strong>${jml}</strong> ${teks}</span>` : '';
    document.getElementById('dsw-chips').innerHTML =
      `<span class="dsw-chip"><strong>${items.length}</strong> soal</span>` +
      chip('benar', nBenar, 'benar') + chip('sebagian', nSebagian, 'sebagian benar') + chip('salah', nSalah, 'salah') +
      chip('kosong', nKosong, 'tidak dijawab') + chip('manual', nManual, 'perlu dikoreksi');
    const nomorBelum = [];
    items.forEach((it, i) => { if (it.status !== 'benar') nomorBelum.push(i + 1); });
    document.getElementById('dsw-evaluasi').innerHTML = nomorBelum.length
      ? `<strong>Perlu dievaluasi (nomor pada lembar siswa ini):</strong> ${nomorBelum.join(', ')}. <span style="color:var(--c-muted)">Soal diacak per siswa, jadi nomor bisa berbeda dengan siswa lain.</span>`
      : items.length ? '<strong>Semua jawaban benar.</strong> Tidak ada soal yang perlu dievaluasi.' : '<strong>Detail jawaban tidak tersedia.</strong>';
    const f = D.filter;
    document.getElementById('dsw-tab-salah').classList.toggle('active', f === 'salah');
    document.getElementById('dsw-tab-semua').classList.toggle('active', f === 'semua');
    document.getElementById('dsw-tab-salah').textContent = 'Yang Salah / Belum Benar (' + nBelumBenar + ')';
    document.getElementById('dsw-tab-semua').textContent = 'Semua Soal (' + items.length + ')';
    const tampil = [];
    items.forEach((it, i) => { if (f === 'semua' || it.status !== 'benar') tampil.push({ it, no: i + 1 }); });
    const cont = document.getElementById('dsw-list');
    cont.innerHTML = tampil.length
      ? tampil.map(x => ExamEngine.htmlItemDetail_(x.it, x.no, { guru: true })).join('')
      : items.length ? '<div class="dj-kosong"><i class="fa-solid fa-circle-check"></i><p>Semua jawaban siswa ini benar. Tidak ada soal yang perlu dievaluasi.</p></div>' : '<div class="dj-kosong"><p>Detail jawaban tidak tersedia.</p></div>';
    renderMatika(cont);
    Guru._navDetailSiswa_();
  },

  // ---------------- CETAK / PDF (lembar A4 khusus, #cetak-area) ----------------
  // Membuat lembar cetak khusus -- bukan mencetak modal layar. Warna dipaksa terang (tema gelap tidak ikut)
  // supaya hasil cetak/PDF tidak blank dan jumlah halaman tetap hemat.
  _identitasSekolah_() {
    const elNama = document.querySelector('#sidebar-guru .app-brand-nama');
    const namaSekolah = (elNama && elNama.textContent.trim()) || NAMA_APLIKASI_BAWAAN;
    const logoImg = document.querySelector('#sidebar-guru .app-logo-slot img');
    const logo = logoImg && logoImg.src ? `<img class="cp-logo" src="${escapeHtml_(logoImg.src)}" alt="">` : '';
    return { namaSekolah, kop: `<header class="cp-kop">${logo}<div class="cp-kop-teks"><h1>${escapeHtml_(namaSekolah)}</h1><p>Sistem Ujian Online (CBT)</p></div></header>` };
  },

  // HTML satu siswa. opsi.kop = true -> lembar tunggal (dengan kop & judul); false -> bagian dalam cetak per kelas.
  _htmlLembarSiswa_(rekap, items, filter, judulUjian, opsi) {
    const esc = escapeHtml_;
    const lulus = String(rekap.lulus) === 'true';
    const hitung = st => items.filter(it => it.status === st).length;
    const chip = (jml, teks) => jml ? `<span class="cp-chip"><strong>${jml}</strong> ${teks}</span>` : '';
    const nomorBelum = [];
    items.forEach((it, i) => { if (it.status !== 'benar') nomorBelum.push(i + 1); });
    const tampil = [];
    items.forEach((it, i) => { if (filter === 'semua' || it.status !== 'benar') tampil.push({ it, no: i + 1 }); });
    // Siswa yang SEMUA jawabannya benar: jangan cetak soal satu pun (tidak perlu membocorkan/menghabiskan halaman) -- cukup keterangan.
    const semuaBenar = items.length > 0 && nomorBelum.length === 0;
    const kartu = (tampil.length && !semuaBenar)
      ? tampil.map(x => ExamEngine.htmlItemDetail_(x.it, x.no, { guru: true })).join('')
      : '<p class="cp-kosong">' + (items.length ? 'Semua jawaban siswa ini benar. Tidak ada soal yang perlu dievaluasi.' : 'Detail jawaban tidak tersedia.') + '</p>';
    // v43z323: opsi.netral (hanya dari Cetak Detail Kelas) -> siswa diblokir terlalu cepat yang belum disahkan tampil "Ditinjau guru"
    const ditinjau = !!(opsi && opsi.netral && rekap.cepat && rekap.cepat.b && rekap.cepat.kp !== 'sah');
    const status = (ditinjau ? '<span class="cp-status" style="background:#eef1f6;color:#4a5568;border:1px solid #cbd5e0">Ditinjau guru</span>' : (rekap.kkmMati ? '' : `<span class="cp-status ${lulus ? 'cp-lulus' : 'cp-remedial'}">${lulus ? 'Lulus' : 'Remedial'}</span>`)) + ` <span class="cp-status cp-kat-${kategoriNilai_(rekap.nilai).kode}">${labelKategori_(rekap.nilai)}</span>`;
    const ringkas = `<div class="cp-ringkas"><span class="cp-chip"><strong>${items.length}</strong> soal</span>${chip(hitung('benar'), 'benar')}${chip(hitung('sebagian'), 'sebagian benar')}${chip(hitung('salah'), 'salah')}${chip(hitung('kosong'), 'tidak dijawab')}${chip(hitung('manual'), 'perlu dikoreksi')}</div>
      <p class="cp-evaluasi">${nomorBelum.length ? `<strong>Perlu dievaluasi (nomor pada lembar siswa ini):</strong> ${nomorBelum.join(', ')}.` : items.length ? '<strong>Semua jawaban benar.</strong>' : '<strong>Detail jawaban tidak tersedia.</strong>'}</p>
      ${semuaBenar || !items.length ? '' : `<h3 class="cp-sub">${filter === 'semua' ? 'Seluruh Soal' : 'Soal yang Perlu Dievaluasi'} (${tampil.length})</h3>`}
      <section class="cp-soal">${kartu}</section>`;
    if (opsi && opsi.kop) {
      return `${Guru._identitasSekolah_().kop}
      <h2 class="cp-judul">Laporan Evaluasi Jawaban Siswa</h2>
      <table class="cp-info"><tbody>
        <tr><th>Nama</th><td>: ${esc(rekap.nama || '-')}</td><th>Nilai</th><td>: <strong class="cp-nilai">${fmtNilai_(rekap.nilai)}</strong> ${status}</td></tr>
        <tr><th>Kelas</th><td>: ${esc(rekap.kelas || '-')}</td><th>Selesai</th><td>: ${rekap.selesai ? esc(formatTanggal(rekap.selesai)) : '-'}</td></tr>
        <tr><th>Ujian</th><td colspan="3">: ${esc(judulUjian || '-')}</td></tr>
      </tbody></table>${ringkas}`;
    }
    const kartuBernama = ringkas.split('<span class="dj-skor">').join(`<span class="cp-pemilik">${esc(rekap.nama || '')}</span><span class="dj-skor">`);
    return `<article class="cp-siswa">
      <div class="cp-banner"><div><div class="cp-banner-nama">${esc(rekap.nama || '-')}</div><div class="cp-banner-sub">Kelas ${esc(rekap.kelas || '-')} • ${esc(judulUjian || '')}</div></div>
      <div class="cp-banner-nilai"><strong class="cp-nilai">${fmtNilai_(rekap.nilai)}</strong> ${status}</div></div>${kartuBernama}</article>`;
  },

  // Pasang #cetak-area, render rumus, tunggu gambar/font, lalu window.print().
  _cetakArea_(htmlIsi, judulDokumen) {
    const lama = document.getElementById('cetak-area'); if (lama) lama.remove();
    const area = document.createElement('div');
    area.id = 'cetak-area';
    area.innerHTML = htmlIsi;
    // opsi yang pendek-pendek ditata 2 kolom supaya hemat halaman
    area.querySelectorAll('.opsi-list').forEach(ol => {
      const ks = Array.from(ol.querySelectorAll('.opsi-konten'));
      if (ks.length >= 4 && ks.every(k => !k.querySelector('img') && k.textContent.trim().length <= 26)) ol.classList.add('cp-2col');
    });
    // label (Kunci / Dipilih) dipindah sebelum teks opsi supaya bisa rata kanan dengan float (flex/grid memicu bug pecah halaman di Chrome)
    area.querySelectorAll('.opsi-item').forEach(it => {
      const tag = it.querySelector('.dj-tag'), isi = it.querySelector('.opsi-konten');
      if (tag && isi) it.insertBefore(tag, isi);
    });
    document.body.appendChild(area);
    renderMatika(area);
    // Kartu yang lebih tinggi dari satu halaman A4 (pembahasan sangat panjang) boleh terpotong antar halaman;
    // bila dipaksa "tidak boleh terpotong", Chrome meregangkan isinya sehingga tampil kosong & berantakan.
    area.style.cssText = 'display:block;position:absolute;left:-99999px;top:0;width:182mm;visibility:hidden';
    area.querySelectorAll('.dj-card').forEach(k => { if (k.offsetHeight > 880) k.classList.add('cp-panjang'); });
    area.removeAttribute('style');
    const judulAsli = document.title;
    document.title = judulDokumen;
    const bersihkan = () => {
      const aktif = document.getElementById('cetak-area');
      // bila sudah ada lembar cetak yang lebih baru, jangan ganggu kelas/judul miliknya
      if (!aktif || aktif === area) { document.body.classList.remove('cetak-detail-siswa'); document.title = judulAsli; }
      area.remove();
    };
    // Di HP (Chrome Android / Safari iOS) 'afterprint' bisa terpicu SEGERA setelah window.print() dipanggil, padahal pratinjau
    // cetak baru dirender sesudahnya. Bila lembar cetak dibuang saat itu, yang tercetak adalah SELURUH isi halaman.
    // Karena itu di perangkat sentuh pembersihan ditunda (aman: lembar cetak & kelasnya hanya berlaku saat @media print).
    const perangkatSentuh = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && !(window.matchMedia && window.matchMedia('(hover: hover)').matches));
    const sesudahCetak = () => {
      window.removeEventListener('afterprint', sesudahCetak);
      if (perangkatSentuh) setTimeout(bersihkan, 120000); else bersihkan();
    };
    window.addEventListener('afterprint', sesudahCetak);
    const gambar = Array.from(area.querySelectorAll('img')).filter(im => !im.complete)
      .map(im => new Promise(r => { im.addEventListener('load', r); im.addEventListener('error', r); }));
    const font = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return Promise.race([Promise.all(gambar.concat([font])), new Promise(r => setTimeout(r, 6000))]).then(() => {
      // gambar Drive yang gagal di percobaan pertama diganti URL cadangan oleh penangan global -> beri waktu sebentar
      const masihGagal = Array.from(area.querySelectorAll('img')).some(im => !im.complete || im.naturalWidth === 0);
      return masihGagal ? new Promise(r => setTimeout(r, 2500)) : null;
    }).then(() => {
      document.body.classList.add('cetak-detail-siswa');
      window.print();
    });
  },

  // Cetak / simpan PDF detail SATU siswa yang sedang dibuka (mengikuti tab yang tampil).
  cetakDetailSiswa() {
    const D = Guru._detailSiswa;
    const items = D.items || [];
    if (!items.length) { toast('Detail jawaban belum dimuat atau tidak tersedia.', 'error'); return; }
    const rekap = D.rekap || {};
    const sel = document.getElementById('pilih-ujian-rekap');
    const judulUjian = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : '';
    const { namaSekolah } = Guru._identitasSekolah_();
    const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const html = Guru._htmlLembarSiswa_(rekap, items, D.filter, judulUjian, { kop: true }) +
      `<footer class="cp-foot"><span>Dicetak dari ${escapeHtml_(namaSekolah)}</span><span>${escapeHtml_(waktu)}</span></footer>`;
    Guru._cetakArea_(html, ['Detail Jawaban', rekap.nama, rekap.kelas].filter(Boolean).join(' - '));
  },

  // Cetak / simpan PDF SELURUH siswa yang sedang tampil di Rekap Nilai (ikut Filter Kelas, cari, Lulus/Remedial).
  // Halaman 1 = daftar nama & nilai; setiap siswa mulai di halaman baru berisi soal-soal yang salah.
  async cetakDetailKelas() {
    const sel = document.getElementById('pilih-ujian-rekap');
    if (!sel || !sel.value) { toast('Pilih ujian terlebih dahulu.', 'error'); return; }
    const data = Guru._daftarSesiDetail_().slice()
      .sort((a, b) => String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) || String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { sensitivity: 'base' }));
    if (!data.length) { toast('Tidak ada siswa pada filter ini.', 'error'); return; }
    if (Guru._sedangCetakKelas) return;
    Guru._sedangCetakKelas = true;
    try {
      const judulUjian = sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : '';
      toast(`Mengambil detail jawaban ${data.length} siswa...`);
      const hasil = new Array(data.length).fill(null);
      let giliran = 0, selesai = 0;
      const pekerja = async () => {
        while (giliran < data.length) {
          const i = giliran++;
          try {
            const res = await api('getDetailJawaban', { sesiId: data[i].sesiId, guruId: state.user ? state.user.id : '' });
            if (res && res.ok && (res.items || []).length) hasil[i] = res.items;
          } catch (e) { /* ditandai gagal di bawah */ }
          selesai++;
          if (selesai % 10 === 0 && selesai < data.length) toast(`Mengambil detail jawaban... ${selesai}/${data.length}`);
        }
      };
      await Promise.all([pekerja(), pekerja(), pekerja(), pekerja()]);
      const berhasil = data.map((r, i) => ({ r, items: hasil[i] })).filter(x => x.items);
      const gagal = data.filter((r, i) => !hasil[i]);
      if (!berhasil.length) { toast('Gagal mengambil detail jawaban. Coba lagi.', 'error'); return; }

      const esc = escapeHtml_;
      const { namaSekolah, kop } = Guru._identitasSekolah_();
      const kelasSet = Array.from(new Set(berhasil.map(x => x.r.kelas).filter(Boolean)));
      const labelKelas = kelasSet.length === 1 ? 'Kelas ' + kelasSet[0] : (kelasSet.length ? 'Kelas ' + kelasSet.join(', ') : 'Semua Kelas');
      const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
      const baris = berhasil.map((x, n) => {
        const lulus = String(x.r.lulus) === 'true';
        // v43z323: siswa diblokir terlalu cepat yang belum/ tidak disahkan guru -> status netral (PDF ini dibagikan ke siswa)
        const ditinjau = !!(x.r.cepat && x.r.cepat.b && x.r.cepat.kp !== 'sah');
        const belum = x.items.filter(it => it.status !== 'benar').length;
        return `<tr><td class="cp-c">${n + 1}</td><td>${esc(x.r.nama || '-')}</td><td class="cp-c">${esc(x.r.kelas || '-')}</td><td class="cp-c"><strong>${fmtNilai_(x.r.nilai)}</strong></td>${x.r.kkmMati ? '' : `<td class="cp-c">${ditinjau ? 'Ditinjau guru' : (lulus ? 'Lulus' : 'Remedial')}</td>`}<td class="cp-c">${x.r.kkmMati && ditinjau ? 'Ditinjau guru' : labelKategori_(x.r.nilai)}</td><td class="cp-c">${belum} / ${x.items.length}</td></tr>`;
      }).join('');
      const cover = `<section class="cp-cover">${kop}
        <h2 class="cp-judul">Detail Jawaban Siswa — ${esc(labelKelas)}</h2>
        <p class="cp-cover-ujian">${esc(judulUjian)}</p>
        <p class="cp-cover-petunjuk">Cari nama Anda pada daftar di bawah, lalu buka halaman berisi nama tersebut: di sana tertera soal yang dijawab salah, jawaban yang dipilih, kunci jawaban, dan pembahasan. Daftar berurutan sama dengan urutan halaman.</p>
        <table class="cp-daftar"><thead><tr><th class="cp-c">No</th><th>Nama</th><th class="cp-c">Kelas</th><th class="cp-c">Nilai</th>${berhasil.some(x => x.r.kkmMati) ? '' : '<th class="cp-c">Status</th>'}<th class="cp-c">Kategori</th><th class="cp-c">Soal belum benar</th></tr></thead><tbody>${baris}</tbody></table>
        ${gagal.length ? `<p class="cp-evaluasi"><strong>Detail tidak dapat dimuat:</strong> ${gagal.map(r => esc(r.nama || '-')).join(', ')}. Coba cetak ulang.</p>` : ''}
        <div class="cp-foot"><span>Dicetak dari ${esc(namaSekolah)}</span><span>${esc(waktu)}</span></div></section>`;
      const bagian = berhasil.map(x => {
        return Guru._htmlLembarSiswa_(x.r, x.items, 'salah', judulUjian, { kop: false, netral: true }); // hanya soal yang belum benar; siswa nilai sempurna cukup diberi keterangan
      }).join('');
      await Guru._cetakArea_(cover + bagian, ['Detail Jawaban', labelKelas, judulUjian].filter(Boolean).join(' - '));
    } finally {
      Guru._sedangCetakKelas = false;
    }
  },

  // Unduh Excel evaluasi: semua siswa yang sedang tampil (ikut Filter Kelas/cari/hasil).
  // Sheet "Ringkasan" = 1 baris per siswa; sheet "Jawaban Salah" = 1 baris per soal yang belum benar.
  async unduhEvaluasiSalah() {
    const sel = document.getElementById('pilih-ujian-rekap');
    if (!sel || !sel.value) { toast('Pilih ujian terlebih dahulu.', 'error'); return; }
    const data = Guru._daftarSesiDetail_();
    if (!data.length) { toast('Tidak ada siswa untuk dievaluasi pada filter ini.', 'error'); return; }
    try { await muatPustaka_('xlsx'); } catch (e) { toast(e.message, 'error'); return; }
    const judulUjian = sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Ujian';
    toast(`Mengambil detail jawaban ${data.length} siswa...`);
    const hasil = new Array(data.length).fill(null);
    let giliran = 0, gagal = 0;
    const pekerja = async () => {
      while (giliran < data.length) {
        const i = giliran++;
        try {
          const res = await api('getDetailJawaban', { sesiId: data[i].sesiId, guruId: state.user ? state.user.id : '' });
          if (res && res.ok) hasil[i] = res.items || []; else gagal++;
        } catch (e) { gagal++; }
      }
    };
    await Promise.all([pekerja(), pekerja(), pekerja(), pekerja()]);

    const teksPolos = (html) => {
      const tpl = document.createElement('template');
      tpl.innerHTML = kontenSoalHtml(html);
      tpl.content.querySelectorAll('img').forEach(im => im.replaceWith('[gambar]'));
      tpl.content.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
      return tpl.content.textContent.replace(/\n{2,}/g, '\n').trim();
    };
    const potong = t => { t = String(t == null ? '' : t); return t.length > 32000 ? t.slice(0, 32000) + '…' : t; };
    const opsiTeks = (o) => { const x = (o && typeof o === 'object') ? o : { teks: o || '', gambar: '' }; return teksPolos(x.teks) + (x.gambar ? ' [gambar]' : ''); };
    const hurufOpsi = (it, daftar) => daftar.map(i => String.fromCharCode(65 + i) + '. ' + opsiTeks((it.opsi || [])[i])).join('; ');
    const jawabanTeks = (it) => {
      if (it.jawaban === null || it.jawaban === undefined) return '(tidak dijawab)';
      if (it.tipe === 'menjodohkan') {
        const kiri = (it.opsi && it.opsi.kiri) || [], kanan = lengkapiKolomKategori_((it.opsi && it.opsi.kanan) || []);
        const j = (it.jawaban && typeof it.jawaban === 'object') ? it.jawaban : {};
        return kiri.map((k, i) => teksPolos(k) + ' → ' + ((j[i] !== undefined && j[i] !== null && j[i] !== '') ? teksPolos(kanan[j[i]]) : '(kosong)')).join('; ');
      }
      if (it.tipe === 'uraian') return String(it.jawaban);
      const dipilih = Array.isArray(it.jawaban) ? it.jawaban.map(Number) : [Number(it.jawaban)];
      return hurufOpsi(it, dipilih);
    };
    const kunciTeks = (it) => {
      if (it.tipe === 'menjodohkan') {
        const kiri = (it.opsi && it.opsi.kiri) || [], kanan = lengkapiKolomKategori_((it.opsi && it.opsi.kanan) || []), k = it.kunciTampil || {};
        const baris = kiri.map((tk, i) => teksPolos(tk) + ' → ' + (k[i] !== undefined ? teksPolos(kanan[k[i]]) : '(belum diatur)'));
        return baris.length ? baris.join('; ') : '(belum diatur)';
      }
      if (it.tipe === 'uraian') {
        const kata = ((it.kunciTampil && it.kunciTampil.kataKunci) || []).filter(x => String(x).trim());
        return kata.length ? 'Kata kunci: ' + kata.join(', ') : '(dikoreksi manual)';
      }
      const k = it.kunciTampil || [];
      return k.length ? hurufOpsi(it, k) : '(belum diatur)';
    };
    const label = { benar: 'Benar', salah: 'Salah', sebagian: 'Sebagian benar', kosong: 'Tidak dijawab', manual: 'Perlu dikoreksi' };

    const ringkasan = [], salah = [];
    let no = 0, tanpaData = 0;
    data.forEach((r, i) => {
      const items = hasil[i];
      if (!items) { tanpaData++; return; }
      no++;
      const hitung = s => items.filter(it => it.status === s).length;
      const nomorBelum = [];
      items.forEach((it, k) => {
        if (it.status === 'benar') return;
        nomorBelum.push(k + 1);
        salah.push([no, r.nama || '', r.kelas || '', k + 1, potong(teksPolos(it.pertanyaan)), potong(jawabanTeks(it)), potong(kunciTeks(it)),
          label[it.status] || it.status, it.skor, it.bobot, potong(teksPolos(it.pembahasan || ''))]);
      });
      const lulus = String(r.lulus) === 'true';
      ringkasan.push([no, r.nama || '', r.kelas || '', Number(r.nilai), r.kkmMati ? '-' : (lulus ? 'Lulus' : 'Remedial'), labelKategori_(r.nilai), items.length,
        hitung('benar'), hitung('sebagian'), hitung('salah'), hitung('kosong'), hitung('manual'), nomorBelum.join(', ')]);
    });
    if (!ringkasan.length) { toast('Gagal mengambil detail jawaban. Coba lagi.', 'error'); return; }

    const wb = XLSX.utils.book_new();
    const wsR = zNilai_(XLSX.utils.aoa_to_sheet([['No', 'Nama', 'Kelas', 'Nilai', 'Keterangan', 'Kategori', 'Jumlah Soal', 'Benar', 'Sebagian Benar', 'Salah', 'Tidak Dijawab', 'Perlu Dikoreksi', 'Nomor Soal yang Perlu Dievaluasi (urutan di lembar siswa)'], ...ringkasan]));
    wsR['!cols'] = [5, 30, 10, 8, 12, 12, 12, 8, 14, 8, 14, 15, 40].map(w => ({ wch: w }));
    wsR['!freeze'] = { xSplit: 0, ySplit: 1 };
    XLSX.utils.book_append_sheet(wb, wsR, 'Ringkasan');
    const wsS = XLSX.utils.aoa_to_sheet([['No', 'Nama', 'Kelas', 'No. Soal (urutan siswa)', 'Pertanyaan', 'Jawaban Siswa', 'Kunci Jawaban', 'Status', 'Skor', 'Bobot', 'Pembahasan'], ...salah]);
    wsS['!cols'] = [5, 30, 10, 12, 60, 40, 40, 15, 8, 8, 50].map(w => ({ wch: w }));
    wsS['!freeze'] = { xSplit: 0, ySplit: 1 };
    wsS['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(salah.length, 1), c: 10 } }) };
    XLSX.utils.book_append_sheet(wb, wsS, 'Jawaban Salah');
    const bersih = t => String(t).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 60);
    const kelasFilter = document.getElementById('kelas-rekap')?.value || '';
    XLSX.writeFile(wb, 'evaluasi-jawaban-' + bersih(judulUjian) + (kelasFilter ? '-' + bersih(kelasFilter) : '') + '.xlsx');
    toast(`Evaluasi ${ringkasan.length} siswa (${salah.length} jawaban perlu dievaluasi) diunduh.` + (tanpaData ? ` ${tanpaData} siswa gagal dimuat.` : ''), tanpaData ? 'error' : 'success');
  },

  pilihSemuaRekap(aktif) {
    document.querySelectorAll('#tabel-rekap .rekap-cek:not(:disabled)').forEach(cb => { cb.checked = aktif; });
  },

  // Inti penghapusan nilai: kirim 1 permintaan utk banyak sesi, lalu perbarui
  // tampilan dari data lokal (tanpa unduh ulang).
  async hapusNilaiIds_(idList, opsiDialog) {
    if (!idList.length) { toast('Pilih dulu nilai siswa yang ingin dihapus (centang kotak di kiri nama).', 'error'); return; }
    if (!(await Dialog.konfirmasi(opsiDialog))) return;
    toast(`Menghapus ${idList.length} nilai...`);
    const res = await api('hapusNilaiSiswa', { sesiIds: JSON.stringify(idList) });
    if (!res.ok) { toast('Gagal menghapus nilai: ' + res.error, 'error'); return; }
    const set = new Set(idList.map(String));
    state.guru._rekapAktif = (state.guru._rekapAktif || []).filter(r => !set.has(String(r.sesiId)));
    Guru.renderTabelRekap_();
    toast(`${idList.length} nilai dihapus. Siswa yang bersangkutan dapat mengikuti ujian ini lagi.`, 'success');
  },

  hapusNilaiSatu(sesiId) {
    const r = (state.guru._rekapAktif || []).find(x => String(x.sesiId) === String(sesiId));
    const nama = r ? r.nama : 'siswa ini';
    return Guru.hapusNilaiIds_([sesiId], {
      judul: 'Hapus Nilai Siswa?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `Nilai **${nama}** pada ujian ini akan dihapus **permanen**. Siswa bisa mengerjakan ujian ini lagi dari awal.\n\nTindakan ini tidak bisa dibatalkan.`,
      teksYa: 'Hapus Nilai'
    });
  },

  hapusNilaiTerpilih() {
    const ids = Array.from(document.querySelectorAll('#tabel-rekap .rekap-cek:checked')).map(cb => cb.value).filter(Boolean);
    return Guru.hapusNilaiIds_(ids, {
      judul: 'Hapus Nilai Terpilih?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `**${ids.length} nilai** siswa yang dicentang akan dihapus **permanen**. Siswa-siswa tersebut bisa mengerjakan ujian ini lagi.\n\nTindakan ini tidak bisa dibatalkan.`,
      teksYa: `Hapus ${ids.length} Nilai`
    });
  },

  hapusSemuaNilaiUjian() {
    const disaring = filterAktif_('kelas-rekap', 'cari-rekap') || !!document.getElementById('blokir-rekap')?.checked || !!document.getElementById('cepat-rekap')?.checked || !!document.getElementById('status-rekap')?.value || !!document.getElementById('waktu-rekap')?.value || !!document.getElementById('pelanggaran-rekap')?.value;
    const ids = Guru.rekapTersaring_().map(r => r.sesiId).filter(Boolean);
    if (!ids.length) { toast('Belum ada nilai untuk dihapus.', 'error'); return; }
    const kelasDipilih = document.getElementById('kelas-rekap')?.value || '';
    const ruang = disaring ? `yang sedang tampil${kelasDipilih ? ' (kelas ' + kelasDipilih + ')' : ''}` : 'pada ujian ini';
    return Guru.hapusNilaiIds_(ids, {
      judul: disaring ? 'Hapus Nilai yang Tampil?' : 'Hapus Semua Nilai Ujian?', tipe: 'danger', ikon: 'fa-trash-can',
      pesan: `**${ids.length} nilai** ${ruang} akan dihapus **permanen**. Siswa-siswa tersebut bisa mengerjakan ujian ini lagi.\n\nTindakan ini tidak bisa dibatalkan.`,
      ketik: disaring ? undefined : 'HAPUS', teksYa: `Hapus ${ids.length} Nilai`
    });
  },

  // Unduh rekap nilai sebagai file Excel (.xlsx) sungguhan: kolom langsung rapi
  // (tidak menumpuk di satu kolom seperti CSV di Excel berpengaturan regional
  // Indonesia yang memakai titik koma), status tertulis "Lulus"/"Remedial"
  // (bukan TRUE/FALSE), dan ada kolom durasi pengerjaan.
  // Unduh nilai sebagai file Excel (.xlsx). Tiga mode:
  //  - (default)  : sesuai Filter Kelas + kotak cari yang sedang tampil
  //                 (pilih 1 kelas = nilai kelas itu saja).
  //  - 'semua'    : seluruh siswa pada ujian terpilih -> 1 sheet gabungan + 1 sheet per kelas.
  //  - 'semuaUjian': seluruh ujian sekaligus (mengikuti Filter Kelas) -> 1 sheet
  //                 gabungan + 1 sheet per kelas, ada kolom "Ujian".
  async unduhRekapCSV(mode) {
    try { await muatPustaka_('xlsx'); } catch (e) { toast(e.message, 'error'); return; }
    const sel = document.getElementById('pilih-ujian-rekap');
    const judulUjian = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Ujian';
    const kelasFilter = document.getElementById('kelas-rekap')?.value || '';
    const bersih = t => String(t).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 60);
    // v43z536: bila guru memilih urutan di layar, Excel satu ujian mengikutinya (tidak diurutkan ulang).
    const urut = (arr, denganUjian) => !denganUjian && document.getElementById('urut-rekap')?.value ? [...arr] : [...arr].sort((a, b) =>
      (denganUjian ? String(a._ujian || '').localeCompare(String(b._ujian || ''), 'id', { numeric: true }) : 0) ||
      String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) ||
      String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    const fmtWaktu = iso => {
      if (!iso) return '';
      const d = new Date(iso);
      if (isNaN(d)) return String(iso);
      const p = n => String(n).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
    };
    const buatSheet = (arr, denganUjian) => {
      const headers = ['No'].concat(denganUjian ? ['Ujian'] : [], ['Nama', 'Kelas', 'Nilai', 'Keterangan', 'Kategori', 'Pelanggaran', 'Mulai', 'Selesai', 'Durasi Pengerjaan', 'Durasi (menit)', 'Foto Bukti Orak-Orik', 'Kecepatan Mengerjakan', 'Rata-rata Detik/Soal', 'Keputusan Guru']); // v43z322: kolom Keputusan Guru (siswa diblokir terlalu cepat)
      // Hasil survei (Survei Karakter / Sulingjar) di samping nilai tes — hanya untuk ekspor satu ujian yang memakai survei
      const svSet = !denganUjian ? state.guru._rekapSurveiSet : null;
      const adaSv = !!svSet && arr.some(r => r.survei);
      if (adaSv) svSet.dim.forEach(d => headers.push('Nilai ' + d[1])), headers.push(svSet.jenis === 'karakter' ? 'Nilai Survei Karakter' : 'Nilai Sulingjar (rata-rata)', 'Kategori Survei', 'Nilai Kesungguhan Survei', 'Kualitas Pengisian Survei');
      const rows = urut(arr, denganUjian).map((r, i) => {
        const lulus = r.lulus === true || String(r.lulus).toLowerCase() === 'true';
        const lulusSalah = r.lulus === false || String(r.lulus).toLowerCase() === 'false';
        const detik = hitungDurasiDetik_(r.mulai, r.selesai);
        const nilai = r.nilai === '' || r.nilai === null || r.nilai === undefined ? '' : Number(r.nilai);
        return [i + 1].concat(denganUjian ? [r._ujian || ''] : [], [
          r.nama || '', r.kelas || '',
          isNaN(nilai) ? r.nilai : nilai,
          lulus ? 'Lulus' : (lulusSalah ? 'Remedial' : '-'),
          isNaN(nilai) ? '-' : labelKategori_(nilai),
          Number(r.pelanggaran) || 0,
          fmtWaktu(r.mulai), fmtWaktu(r.selesai),
          detik === null ? '-' : formatDurasi_(detik),
          detik === null ? '' : Math.round(detik / 6) / 10,
          Array.isArray(r.bukti) ? r.bukti.length : 0,
          !r.cepat ? '' : (r.cepat.t ? (r.cepat.w ? 'Terlalu cepat (diperingatkan, tetap kirim)' : 'Terlalu cepat') : (r.cepat.w ? 'Sempat diperingatkan' : 'Wajar')),
          !r.cepat ? '' : r.cepat.r,
          !(r.cepat && r.cepat.b) ? '' : (r.cepat.kp === 'sah' ? 'Dianggap sah' : r.cepat.kp === 'tolak' ? 'Tidak dihitung' : 'Menunggu keputusan')
        ], adaSv ? (() => {
          const x = Survei.ringkasSurvei(r);
          if (!x) return svSet.dim.map(() => '').concat(['', 'Belum mengisi', '', '']);
          return svSet.dim.map(d => x.h.dim[d[0]].indeks).concat([x.nilai, x.kat.label, x.kes === null ? '' : x.kes, x.baik ? 'Baik' : 'Perlu dicek']);
        })() : []);
      });
      const ws = zNilai_(XLSX.utils.aoa_to_sheet([headers, ...rows]));
      ws['!cols'] = (denganUjian ? [5, 28] : [5]).concat([30, 10, 8, 12, 12, 12, 18, 18, 20, 14, 14, 30, 14, 20], adaSv ? svSet.dim.map(() => 16).concat([16, 16, 20, 18]) : []).map(w => ({ wch: w }));
      ws['!freeze'] = { xSplit: 0, ySplit: 1 };
      ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: headers.length - 1 } }) };
      return ws;
    };
    // Satu sheet gabungan + satu sheet per kelas.
    const bukuPerKelas = (arr, denganUjian, namaGabungan) => {
      const wb = XLSX.utils.book_new();
      const terpakai = new Set();
      XLSX.utils.book_append_sheet(wb, buatSheet(arr, denganUjian), namaSheetUnik_(namaGabungan, terpakai));
      const perKelas = {};
      arr.forEach(r => { const k = String(r.kelas || 'Tanpa Kelas'); (perKelas[k] = perKelas[k] || []).push(r); });
      Object.keys(perKelas).sort((a, b) => a.localeCompare(b, 'id', { numeric: true })).forEach(k => {
        XLSX.utils.book_append_sheet(wb, buatSheet(perKelas[k], denganUjian), namaSheetUnik_('Kelas ' + k, terpakai));
      });
      return { wb, jumlahKelas: Object.keys(perKelas).length };
    };

    if (mode === 'semuaUjian') {
      toast('Mengumpulkan nilai dari semua ujian...');
      const daftar = await api('getDaftarUjian', { guruId: state.user.id });
      if (!daftar.ok) { toast('Gagal memuat daftar ujian: ' + daftar.error, 'error'); return; }
      let gabungan = [];
      for (const u of daftar.data) {
        const r = await api('getRekapNilai', { ujianId: u.id });
        if (r.ok) gabungan = gabungan.concat(r.data.map(x => Object.assign({}, x, { _ujian: u.judul })));
      }
      if (kelasFilter) gabungan = gabungan.filter(r => String(r.kelas || '').trim() === kelasFilter);
      if (gabungan.length === 0) { toast('Tidak ada nilai untuk diunduh.', 'error'); return; }
      const { wb, jumlahKelas } = bukuPerKelas(gabungan, true, 'Semua Ujian');
      XLSX.writeFile(wb, 'rekap-nilai-semua-ujian-' + (kelasFilter ? bersih(kelasFilter) : 'semua-kelas') + '.xlsx');
      toast(`Nilai ${gabungan.length} data (${daftar.data.length} ujian, ${jumlahKelas} kelas) berhasil diunduh.`, 'success');
      return;
    }

    const semuaData = state.guru._rekapAktif;
    if (!semuaData || semuaData.length === 0) { toast('Tidak ada data untuk diunduh.', 'error'); return; }

    if (mode === 'semua') {
      // v43z536: semua kelas, tetapi filter lain (cari, hasil, waktu, pelanggaran, dll.) dan urutan tetap diikuti
      const elKelas = document.getElementById('kelas-rekap');
      if (elKelas) elKelas.value = '';
      let pilihan;
      try { pilihan = Guru.rekapTersaring_(); } finally { if (elKelas) elKelas.value = kelasFilter; }
      if (!pilihan.length) { toast('Tidak ada data yang cocok dengan filter untuk diunduh.', 'error'); return; }
      const { wb, jumlahKelas } = bukuPerKelas(pilihan, false, 'Semua Kelas');
      XLSX.writeFile(wb, 'rekap-nilai-' + bersih(judulUjian) + '-semua-kelas' + (pilihan.length < semuaData.length ? '-tersaring' : '') + '.xlsx');
      toast(`Rekap ${pilihan.length} dari ${semuaData.length} siswa (${jumlahKelas} kelas) berhasil diunduh.`, 'success');
      return;
    }

    const data = Guru.rekapTersaring_();
    if (data.length === 0) { toast('Tidak ada data yang cocok dengan filter untuk diunduh.', 'error'); return; }
    const cari = (document.getElementById('cari-rekap')?.value || '').trim();
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, buatSheet(data, false), namaSheetUnik_(kelasFilter ? 'Kelas ' + kelasFilter : 'Rekap Nilai', new Set()));
    XLSX.writeFile(wb, 'rekap-nilai-' + bersih(judulUjian) + (kelasFilter ? '-' + bersih(kelasFilter) : '') + (cari ? '-hasil-cari' : '') + '.xlsx');
    toast(`Rekap ${data.length} siswa berhasil diunduh.`, 'success');
  },

  // Menghitung ulang nilai SEMUA siswa yang sudah selesai di ujian yang
  // sedang dipilih, memakai jawaban yang SUDAH TERSIMPAN (tidak mengulang
  // ujian, tidak mengubah jawaban) tapi lewat logika penilaian TERBARU --
  // berguna kalau ada perbaikan pada cara penilaian (mis. bug soal dengan
  // opsi teracak yang sempat salah dinilai). Aman dipanggil berkali-kali:
  // hanya sesi yang nilainya benar-benar berubah yang ditulis ulang.
  async hitungUlangNilai() {
    const ujianId = document.getElementById('pilih-ujian-rekap').value;
    if (!ujianId) { toast('Pilih ujian terlebih dahulu.', 'error'); return; }
    if (!(await Dialog.konfirmasi({
      judul: 'Hitung Ulang Nilai?', tipe: 'info', ikon: 'fa-calculator',
      pesan: 'Nilai dan status lulus **semua siswa** yang sudah selesai di ujian ini akan dihitung ulang.\n\nJawaban siswa **tidak diubah atau dihapus**; hanya nilai dan status lulus yang mungkin diperbarui bila sebelumnya salah dihitung.',
      teksYa: 'Ya, Hitung Ulang'
    }))) return;
    toast('Menghitung ulang nilai...');
    const res = await api('hitungUlangNilaiUjian', { ujianId });
    if (res.ok) {
      // v43z201: sesi hasil migrasi (id soal lama) dilewati server agar nilai aslinya tidak tertimpa.
      const lewati = Number(res.totalDilewati) || 0;
      toast(`Selesai. ${res.totalDiperiksa} sesi diperiksa, ${res.totalBerubah} nilai diperbarui.` + (lewati ? ` ${lewati} sesi dilewati (data hasil migrasi atau soal tidak lengkap): nilai aslinya dipertahankan.` : ''), 'success');
      Guru.muatRekap();
    } else {
      toast('Gagal menghitung ulang: ' + res.error, 'error');
    }
  },

  async muatLogPelanggaran() {
    const ujianId = document.getElementById('pilih-ujian-log').value;
    const cont = document.getElementById('tabel-log');
    if (!ujianId) { cont.innerHTML = 'Pilih ujian terlebih dahulu.'; return false; }
    const res = await api('getLogPelanggaran', { ujianId });
    if (!res.ok) return gagalMuat_(cont, 'Gagal memuat.');
    // Butuh data siswa agar log bisa menampilkan nama & kelas (bukan ID mentah).
    if (!(state.guru.daftarSiswa || []).length) {
      const rs = await api('getDaftarSiswa', {});
      if (rs.ok) state.guru.daftarSiswa = rs.data;
    }
    state.guru._logAktif = res.data;
    Guru.renderLogPelanggaran_(true);
    return true;
  },

  renderLogPelanggaran_(isiKelas) {
    const cont = document.getElementById('tabel-log');
    const peta = {};
    (state.guru.daftarSiswa || []).forEach(s => { peta[s.id] = s; });
    const semua = (state.guru._logAktif || []).map(l => {
      const s = peta[l.siswa_id];
      return Object.assign({}, l, { nama: s ? s.nama : String(l.siswa_id || ''), kelas: s ? (s.kelas || '-') : '-', username: s ? s.username : '' });
    });
    if (isiKelas === true) isiOpsiKelas_('kelas-log', kelasUnikDari_(semua));
    if (semua.length === 0) { tampilkanInfoFilter_('kelas-log-info', 0, 0); cont.innerHTML = '<p class="subtitle">Tidak ada pelanggaran tercatat.</p>'; return; }
    // v43z534: pilihan jenis dibuat dari data, lalu saring dan urutkan
    const elJenis = document.getElementById('jenis-log');
    if (elJenis && isiKelas === true) {
      const dipilih = elJenis.value, daftar = [...new Set(semua.map(l => String(l.jenis || '')))].filter(Boolean).sort();
      elJenis.innerHTML = '<option value="">Semua Jenis</option>' + daftar.map(j => `<option value="${escapeHtml_(j)}">${labelPelanggaran(j)}</option>`).join('');
      elJenis.value = daftar.includes(dipilih) ? dipilih : '';
    }
    const jenis = elJenis?.value || '', urut = document.getElementById('urut-log')?.value || '';
    const data = semua.filter(l => cocokFilterSiswa_(l, 'kelas-log', 'cari-log') && (!jenis || String(l.jenis) === jenis));
    const waktu = l => Date.parse(l.waktu) || 0;
    if (urut) data.sort(urut === 'nama' ? (a, b) => String(a.nama).localeCompare(String(b.nama), 'id') || waktu(b) - waktu(a)
      : (a, b) => urut === 'baru' ? waktu(b) - waktu(a) : waktu(a) - waktu(b));
    tampilkanInfoFilter_('kelas-log-info', new Set(data.map(l => l.siswa_id)).size, new Set(semua.map(l => l.siswa_id)).size, data.length + ' catatan');
    if (data.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada pelanggaran yang cocok dengan kelas/pencarian ini.</p>'; return; }
    cont.innerHTML = `<table class="ledger"><thead><tr><th>Siswa</th><th>Kelas</th><th>Jenis Pelanggaran</th><th>Waktu</th><th></th></tr></thead><tbody>` +
      data.map(l => `<tr><td>${escapeHtml_(l.nama)}</td><td>${escapeHtml_(l.kelas)}</td><td>${labelPelanggaran(l.jenis)}</td><td>${formatTanggal(l.waktu)}</td><td class="aksi">${l.sesi_id ? `<button class="secondary small" title="Lihat semua penyebab pelanggaran siswa ini dan unduh PDF" onclick="Guru.bukaLogPelanggaran('${escapeHtml_(l.sesi_id)}', '${escapeHtml_(l.nama)}', '${escapeHtml_(l.kelas)}', '')">🛡 Detail</button>` : ''}</td></tr>`).join('') +
      `</tbody></table>`;
  },

  // ---------------- ANALISIS SOAL & JAWABAN SISWA ----------------
  async muatAnalisisSoal() {
    const ujianId = document.getElementById('pilih-ujian-analisis').value;
    const contSoal = document.getElementById('tabel-analisis-soal');
    const contJawaban = document.getElementById('tabel-analisis-jawaban');
    if (!ujianId) { contSoal.innerHTML = 'Pilih ujian terlebih dahulu.'; contJawaban.innerHTML = ''; return false; }
    const seqAS = Guru._asSeq = (Guru._asSeq || 0) + 1; // v43z328: abaikan balasan lama bila ujian/centang diganti cepat-cepat
    const pintaAbaikan = Guru.abaikanCepatAnalisis_();
    const res = await api('getAnalisisSoal', { ujianId, abaikanCepat: pintaAbaikan });
    if (seqAS !== Guru._asSeq) return false;
    if (!res.ok) return gagalMuat_(contSoal, 'Gagal memuat: ' + res.error);
    // v43z328: server lama (belum v43z327) tidak mengembalikan penanda abaikanCepat -> beri tahu bahwa pilihan belum berlaku
    state.guru._analisisCepat = { n: Number(res.nCepat) || 0, abaikan: !!res.abaikanCepat, lama: pintaAbaikan && res.abaikanCepat === undefined };
    Guru.renderInfoCepatAnalisis();
    state.guru._analisisSoal = res.soal;
    state.guru._analisisSiswa = res.siswa;
    state.guru._analisisTotalPeserta = res.totalPeserta;
    isiOpsiKelas_('kelas-analisis', kelasUnikDari_(res.siswa));
    Guru.renderAnalisisSoal();
    Guru.renderAnalisisJawaban();
    if ((document.getElementById('cakupan-sering-salah') || {}).value === 'ujian') Guru.muatSoalSeringSalah(); // v43z202
    return true;
  },

  // v43z327: pilihan "Abaikan siswa yang ditinjau guru" (bawaan tercentang) untuk Analisis Soal & Soal Paling Sering Salah
  abaikanCepatAnalisis_() { const c = document.getElementById('analisis-abaikan-cepat'); return c ? !!c.checked : true; },
  renderInfoCepatAnalisis() {
    const w = document.getElementById('info-cepat-analisis'); if (!w) return;
    const c = state.guru._analisisCepat || { n: 0, abaikan: false };
    if (c.lama) { w.innerHTML = '<div style="margin:.2rem 0 .8rem;padding:.55rem .8rem;border-left:4px solid #d9962b;background:rgba(217,150,43,.12);border-radius:8px;font-size:.88rem">⚠ Server belum diperbarui ke v43z327, jadi pilihan <b>Abaikan siswa yang ditinjau guru</b> belum berlaku di menu ini. Deploy ulang fungsi <b>cbt-api</b> agar berfungsi.</div>'; return; }
    w.innerHTML = c.n ? `<div style="margin:.2rem 0 .8rem;padding:.55rem .8rem;border-left:4px solid #8a94a6;background:rgba(138,148,166,.12);border-radius:8px;font-size:.88rem">⏳ ${c.n} hasil tes pada ujian ini sedang <b>ditinjau guru</b> (diblokir karena terlalu cepat, belum disahkan) — ` +
      (c.abaikan ? '<b>tidak diikutkan</b> dalam analisis. Hapus centang <b>Abaikan siswa yang ditinjau guru</b> untuk mengikutkannya.' : '<b>diikutkan</b> dan siswanya ditandai <b>⏳</b>.') + '</div>' : '';
  },
  ubahAbaikanCepatAnalisis() {
    try { PilihanCentang_.simpan('soal-cepat', Guru.abaikanCepatAnalisis_()); } catch (e) { /* v43z329 */ }
    const sel = document.getElementById('pilih-ujian-analisis');
    if (sel && sel.value) { Guru.muatAnalisisSoal(); return; } // ikut memuat ulang Sering Salah bila cakupannya "ujian"
    const cak = (document.getElementById('cakupan-sering-salah') || {}).value;
    if (cak && cak !== 'ujian') Guru.muatSoalSeringSalah();
  },

  renderAnalisisSoal() {
    const cont = document.getElementById('tabel-analisis-soal');
    const data = state.guru._analisisSoal || [];
    const totalPeserta = state.guru._analisisTotalPeserta || 0;
    if (totalPeserta === 0) { cont.innerHTML = '<p class="subtitle">Belum ada siswa yang menyelesaikan ujian ini, jadi analisis butir soal belum bisa dihitung.</p>'; return; }
    const badgeKesulitan = { mudah: 'ok', sedang: 'warn', sulit: 'no' };
    const labelKesulitanOtomatis = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit', '-': '-' };
    cont.innerHTML = `<p class="subtitle">Berdasarkan <strong>${totalPeserta}</strong> siswa yang sudah menyelesaikan ujian ini.
        Label "Tingkat Kesulitan (Otomatis)" dihitung dari persentase siswa yang menjawab benar: &ge;70% = Mudah,
        40-70% = Sedang, &lt;40% = Sulit -- dibandingkan dengan label "Tingkat Kesulitan (Guru)" yang diisi manual
        saat membuat soal di Bank Soal, supaya guru bisa melihat soal mana yang ternyata lebih sulit/mudah dari
        perkiraan awal.</p>
      <table class="ledger"><thead><tr>
        <th>No</th><th>Pertanyaan</th><th>Tipe</th><th>Sulit (Guru)</th><th>Benar</th><th>Sebagian</th><th>Salah</th><th>Kosong</th><th>% Benar</th><th>Sulit (Otomatis)</th>
      </tr></thead><tbody>` +
      data.map(s => `<tr>
        <td>${s.nomor}</td>
        <td style="max-width:260px;overflow-wrap:anywhere" title="${escapeHtml_(teksSoalPolos_(soalSpasiBlok_(s.pertanyaan)))}">${pratinjauSoalHtml_(soalSpasiBlok_(s.pertanyaan), 70)}</td>
        <td>${labelTipe(s.tipe)}</td>
        <td>${labelKesulitan(s.tingkatKesulitanGuru)}</td>
        <td>${s.jumlahBenar}</td>
        <td>${s.jumlahSebagianBenar}</td>
        <td>${s.jumlahSalah}</td>
        <td>${s.jumlahKosong}</td>
        <td><strong>${s.persenBenar}%</strong></td>
        <td><span class="badge ${badgeKesulitan[s.kesulitanOtomatis] || ''}">${labelKesulitanOtomatis[s.kesulitanOtomatis] || s.kesulitanOtomatis}</span></td>
      </tr>`).join('') + `</tbody></table>`;
  },

  // ---------------- SOAL PALING SERING SALAH (v43z202) ----------------
  async muatSoalSeringSalah() {
    const cont = document.getElementById('tabel-sering-salah');
    if (!cont) return false;
    const cakupan = document.getElementById('cakupan-sering-salah').value;
    const ujianId = document.getElementById('pilih-ujian-analisis').value;
    if (cakupan === 'ujian' && !ujianId) { state.guru._seringSalah = null; cont.innerHTML = '<p class="subtitle">Pilih ujian di atas terlebih dahulu.</p>'; return false; }
    const seq = Guru._ssSeq = (Guru._ssSeq || 0) + 1; // abaikan balasan lama bila cakupan diganti cepat-cepat
    // v43z425: penarikan otomatis tiap 8 detik (state._pollAktif) tidak lagi menampilkan "Memuat..." / mengosongkan tabel
    const senyap = state._pollAktif === true && !!state.guru._seringSalah;
    if (!senyap) cont.innerHTML = '<p class="subtitle">Memuat...</p>';
    const abaikanCp = Guru.abaikanCepatAnalisis_();
    const res = await api('getSoalSeringSalah', cakupan === 'ujian' ? { ujianId, guruId: state.user.id, abaikanCepat: abaikanCp } : { jenis: cakupan, guruId: state.user.id, abaikanCepat: abaikanCp });
    if (seq !== Guru._ssSeq) return false;
    if (!res.ok) { if (senyap) return false; return gagalMuat_(cont, 'Gagal memuat: ' + res.error); } // v43z425: gagal saat penarikan otomatis -> tabel lama tetap tampil
    state.guru._seringSalah = res;
    state.guru._seringSalahCakupan = cakupan;
    Guru.renderSoalSeringSalah();
    return true;
  },

  renderSoalSeringSalah() {
    const cont = document.getElementById('tabel-sering-salah');
    const res = state.guru._seringSalah;
    if (!cont || !res) return;
    Guru._pasangRincianSS_(cont); // v43z427: klik pertanyaan -> soal lengkap (gambar, opsi, kunci, pembahasan)
    const semua = res.soal || [];
    const cakupan = state.guru._seringSalahCakupan || 'ujian';
    if (!res.totalPeserta || !semua.length) { cont.innerHTML = '<p class="subtitle">Belum ada siswa yang menyelesaikan ujian pada cakupan ini, atau jawaban sesinya tidak bisa dicocokkan dengan soal, jadi peringkat belum bisa dihitung.</p>'; return; }
    const maks = Number(document.getElementById('jumlah-sering-salah').value) || 0; // 0 = semua
    const data = maks ? semua.slice(0, maks) : semua;
    const banyakUjian = cakupan !== 'ujian';
    const namaCakupan = cakupan === 'literasi' ? 'seluruh soal Literasi' : cakupan === 'numerasi' ? 'seluruh soal Numerasi' : 'ujian ini';
    const baris = data.map((s, i) => {
      const persen = Number(s.persenBelumBenar) || 0;
      const warna = persen >= 60 ? '#c0504d' : persen >= 30 ? '#d9962b' : '#4f9a6b';
      const rincian = `<div class="ss-rincian" style="margin-top:8px;padding:8px 10px;background:rgba(0,0,0,.035);border-radius:8px;font-size:.92em;line-height:1.5;overflow-wrap:anywhere">
          <div class="ss-lengkap"></div>
          <div class="ss-teks">${pratinjauSoalHtml_(soalSpasiBlok_(s.pertanyaan), 4000)}</div>
          <div style="margin-top:6px;color:#666">Soal no. ${s.nomor}${s.topik ? ' · Topik: ' + escapeHtml_(s.topik) : ''}${s.subkategori ? ' · ' + escapeHtml_(s.subkategori) : ''} · Sulit (Guru): ${labelKesulitan(s.tingkatKesulitanGuru)} · Salah ${s.persenSalah}%</div>
        </div>`;
      return `<tr>
        <td>${i + 1}</td>
        <td style="max-width:340px;min-width:220px;overflow-wrap:anywhere;word-break:break-word"><details data-sk="${escapeHtml_(String(s.ujian || '') + '|' + s.nomor)}" data-sid="${escapeHtml_(String(s.soalId || ''))}" data-no="${escapeHtml_(String(s.nomor))}"><summary style="cursor:pointer">${pratinjauSoalHtml_(soalSpasiBlok_(s.pertanyaan), 90)}</summary>${rincian}</details></td>
        ${banyakUjian ? `<td style="overflow-wrap:anywhere">${escapeHtml_(s.ujian)}<div style="color:#888;font-size:.85em">No. ${s.nomor}</div></td>` : `<td>${s.nomor}</td>`}
        <td>${escapeHtml_(s.topik || '-')}</td>
        <td>${labelTipe(s.tipe)}</td>
        <td>${s.peserta}</td>
        <td>${s.benar}</td>
        <td>${s.sebagian}</td>
        <td>${s.salah}</td>
        <td>${s.kosong}</td>
        <td style="min-width:120px"><strong>${persen}%</strong><div style="background:#e8e8e8;border-radius:6px;height:7px;margin-top:4px"><div style="width:${Math.min(100, persen)}%;height:7px;border-radius:6px;background:${warna}"></div></div></td>
      </tr>`;
    }).join('');
    const html = `<p class="subtitle">Cakupan: <strong>${namaCakupan}</strong>${banyakUjian ? ' (' + res.jumlahUjian + ' ujian)' : ''}, dari <strong>${res.totalPeserta}</strong> pengerjaan yang sudah selesai.${(res.abaikanCepat === undefined && Guru.abaikanCepatAnalisis_()) ? ' <span style="color:#b7791f">⚠ Server belum diperbarui (v43z327): pilihan abaikan belum berlaku.</span>' : ''}${res.nCepat ? ` <span title="Diblokir karena terlalu cepat, belum disahkan guru">⏳ ${res.nCepat} pengerjaan yang ditinjau guru ${res.abaikanCepat ? '<b>tidak diikutkan</b>' : '<b>diikutkan</b>'}.</span>` : ''}
        Menampilkan ${data.length} dari ${semua.length} soal, diurutkan dari yang paling banyak belum benar.</p>
      <table class="ledger"><thead><tr>
        <th>#</th><th>Pertanyaan</th><th>${banyakUjian ? 'Ujian' : 'No'}</th><th>Topik</th><th>Tipe</th><th>Peserta</th><th>Benar</th><th>Sebagian</th><th>Salah</th><th>Kosong</th><th>% Belum Benar</th>
      </tr></thead><tbody>${baris}</tbody></table>`;
    // v43z425: bila isinya sama persis dengan yang sedang tampil, jangan digambar ulang (tidak berkedip, kartu yang terbuka tidak menutup sendiri)
    if (cont._ssHtml === html && cont._ssAwal && cont.firstChild === cont._ssAwal) return;
    const terbuka = new Set(Array.from(cont.querySelectorAll('details[open][data-sk]')).map(d => d.getAttribute('data-sk')));
    const terisi = new Map(); // v43z429: soal lengkap yang sudah tampil disimpan dulu agar tidak berkedip "Memuat..." / gambar dimuat ulang
    cont.querySelectorAll('details[open][data-sk]').forEach(d => { const b = d.querySelector('.ss-lengkap'); if (b && b.getAttribute('data-ss') === 'ada') terisi.set(d.getAttribute('data-sk'), b.innerHTML); });
    cont.innerHTML = html;
    cont._ssHtml = html; cont._ssAwal = cont.firstChild;
    if (terbuka.size) cont.querySelectorAll('details[data-sk]').forEach(d => {
      const k = d.getAttribute('data-sk');
      if (!terbuka.has(k)) return;
      const isi = terisi.get(k), b = d.querySelector('.ss-lengkap'), tk = d.querySelector('.ss-teks');
      if (isi && b) { b.innerHTML = isi; b.setAttribute('data-ss', 'ada'); if (tk) tk.style.display = 'none'; }
      d.open = true;
    });
  },

  async unduhSoalSeringSalah() {
    const res = state.guru._seringSalah;
    const data = (res && res.soal) || [];
    if (!data.length) { toast('Tidak ada data untuk diunduh.', 'error'); return; }
    const cakupan = state.guru._seringSalahCakupan || 'ujian';
    const headers = ['Peringkat', 'Ujian', 'No Soal', 'Pertanyaan', 'Topik', 'Tipe', 'Peserta', 'Benar', 'Sebagian Benar', 'Salah', 'Kosong', 'Persen Belum Benar (%)', 'Persen Salah (%)'];
    const rows = data.map((s, i) => [i + 1, String(s.ujian || ''), s.nomor, String(teksSoalPolos_(soalSpasiBlok_(s.pertanyaan))), String(s.topik || ''), labelTipe(s.tipe),
      Number(s.peserta) || 0, Number(s.benar) || 0, Number(s.sebagian) || 0, Number(s.salah) || 0, Number(s.kosong) || 0, Number(s.persenBelumBenar) || 0, Number(s.persenSalah) || 0]);
    const nama = cakupan === 'ujian' ? namaUjianUntukFile_('pilih-ujian-analisis') : cakupan;
    const ok = await unduhXlsxRapi_('soal-sering-salah-' + nama + '.xlsx', 'Soal Sering Salah', headers, rows, [10, 30, 9, 60, 24, 16, 9, 9, 15, 9, 9, 20, 16], catatanCepatExcel_(res.nCepat, res.abaikanCepat));
    if (ok) toast(`${rows.length} soal berhasil diunduh.`, 'success');
  },

  // ---------------- v43z425: UNDUH PDF & WORD untuk Soal Paling Sering Salah ----------------
  // Isi sama dengan tombol Excel: seluruh peringkat pada cakupan yang aktif (bukan hanya "10 soal teratas" yang tampil).
  _susunanSeringSalah_() {
    const res = state.guru._seringSalah;
    const data = (res && res.soal) || [];
    if (!data.length) return null;
    const cakupan = state.guru._seringSalahCakupan || 'ujian';
    const banyak = cakupan !== 'ujian';
    const sel = document.getElementById('pilih-ujian-analisis');
    const namaUjian = sel && sel.selectedIndex >= 0 ? String(sel.options[sel.selectedIndex].text || '').trim() : '';
    const namaCakupan = cakupan === 'literasi' ? 'Seluruh soal Literasi (semua ujian)' : cakupan === 'numerasi' ? 'Seluruh soal Numerasi (semua ujian)' : 'Ujian: ' + (namaUjian || '-');
    const info = [
      ['Cakupan', namaCakupan + (banyak && res.jumlahUjian ? ' - ' + res.jumlahUjian + ' ujian' : '')],
      ['Pengerjaan selesai', String(res.totalPeserta || 0)],
      ['Urutan', 'Paling banyak belum benar (salah + sebagian benar + kosong)'],
      ['Jumlah soal', String(data.length) + ' soal (seluruh peringkat)']
    ];
    if (Number(res.nCepat) > 0) info.push(['Catatan', res.nCepat + ' pengerjaan yang ditinjau guru ' + (res.abaikanCepat ? 'tidak diikutkan' : 'diikutkan') + ' dalam data ini']);
    const cols = (banyak ? [['#', 5, 'c'], ['Ujian', 22], ['No', 5, 'c']] : [['#', 5, 'c'], ['No', 6, 'c']])
      .concat([['Pertanyaan', 62], ['Topik', 24], ['Tipe', 18], ['Peserta', 11, 'c'], ['Benar', 9, 'c'], ['Sebagian', 12, 'c'], ['Salah', 9, 'c'], ['Kosong', 10, 'c'], ['% Belum Benar', 17, 'c']]);
    const baris = data.map((s, i) => {
      const depan = banyak ? [String(i + 1), String(s.ujian || '-'), String(s.nomor)] : [String(i + 1), String(s.nomor)];
      return depan.concat([potongTeks_(teksSoalPolos_(soalSpasiBlok_(s.pertanyaan)), 320), String(s.topik || '-'), String(labelTipe(s.tipe)),
        String(Number(s.peserta) || 0), String(Number(s.benar) || 0), String(Number(s.sebagian) || 0), String(Number(s.salah) || 0), String(Number(s.kosong) || 0),
        (Number(s.persenBelumBenar) || 0) + '%']);
    });
    const nama = 'soal-sering-salah-' + String(cakupan === 'ujian' ? namaUjianUntukFile_('pilih-ujian-analisis') : cakupan).replace(/\s+/g, '-');
    return { judul: 'Soal Paling Sering Salah', nama, info, cols, baris };
  },

  async unduhSoalSeringSalahPdf() {
    if (Guru._bentukUnduhSS_() === 'lengkap') return Guru._unduhLengkapSS_('pdf'); // v43z427
    const t = Guru._susunanSeringSalah_();
    if (!t) { toast('Tidak ada data untuk diunduh.', 'error'); return; }
    try { await muatPustaka_('jspdf'); } catch (e) { toast('Pustaka PDF tidak dapat dimuat. Memakai jendela cetak: pilih "Simpan sebagai PDF".', 'info'); Guru._cetakSeringSalah_(t); return; }
    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
      const W = 297, H = 210, M = 12, ISI = W - 2 * M, LH = 4.2, PAD = 1.5;
      const { namaSekolah } = Guru._identitasSekolah_();
      const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
      // jsPDF bawaan hanya memuat huruf Latin: simbol matematika diganti padanannya agar tidak menjadi tanda tanya
      const PETA = { '√': 'akar ', '≤': '<=', '≥': '>=', '≠': '!=', '≈': '~', '−': '-', 'π': 'pi', '∠': 'sudut ', '⁰': '^0', '⁴': '^4', '⁵': '^5', '⁶': '^6', '⁷': '^7', '⁸': '^8', '⁹': '^9' };
      const pdfTeks = (x) => String(x == null ? '' : x).replace(/[√≤≥≠≈−π∠⁰⁴⁵⁶⁷⁸⁹]/g, (m) => PETA[m]).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '?');
      const teks = (x, px, py, o) => doc.text(pdfTeks(x), px, py, o);
      let y = M;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(31, 42, 55); teks(namaSekolah, M, y + 4);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(108, 117, 125); teks('Sistem Ujian Online (CBT)', M, y + 9);
      doc.setDrawColor(29, 79, 140); doc.setLineWidth(0.6); doc.line(M, y + 12, W - M, y + 12); y += 19;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(31, 42, 55); teks(t.judul, M, y); y += 6; doc.setFontSize(9);
      t.info.forEach(([k, v]) => { doc.setFont('helvetica', 'bold'); teks(k, M, y); doc.setFont('helvetica', 'normal'); const ls = doc.splitTextToSize(pdfTeks(': ' + v), ISI - 36); doc.text(ls, M + 36, y); y += LH * ls.length; });
      y += 3;
      const tot = t.cols.reduce((a, c) => a + c[1], 0), kali = ISI / tot, cols = t.cols.map((c) => ({ t: c[0], w: c[1] * kali, a: c[2] }));
      const kepala = () => {
        doc.setFillColor(29, 79, 140); doc.rect(M, y, ISI, 7, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(255, 255, 255);
        let x = M; cols.forEach((c) => { c.x = x; teks(c.t, c.a === 'c' ? x + c.w / 2 : x + PAD, y + 4.7, { align: c.a === 'c' ? 'center' : 'left' }); x += c.w; }); y += 7;
      };
      kepala();
      t.baris.forEach((b, i) => {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
        const lines = b.map((v, ci) => doc.splitTextToSize(pdfTeks(v), cols[ci].w - 2 * PAD));
        const n = Math.max.apply(null, lines.map((l) => l.length)), tinggi = n * LH + 2 * PAD - 0.6;
        if (y + tinggi > H - 14) { doc.addPage(); y = M; kepala(); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); }
        if (i % 2) { doc.setFillColor(249, 250, 252); doc.rect(M, y, ISI, tinggi, 'F'); }
        doc.setDrawColor(222, 226, 230); doc.setLineWidth(0.15); doc.line(M, y + tinggi, M + ISI, y + tinggi);
        lines.forEach((ls, ci) => {
          const c = cols[ci];
          if (ci === cols.length - 1) { const pr = parseFloat(b[ci]) || 0; if (pr >= 60) doc.setTextColor(192, 80, 77); else if (pr >= 30) doc.setTextColor(183, 121, 31); else doc.setTextColor(47, 133, 90); doc.setFont('helvetica', 'bold'); }
          else { doc.setTextColor(31, 42, 55); doc.setFont('helvetica', 'normal'); }
          ls.forEach((ln, li) => doc.text(ln, c.a === 'c' ? c.x + c.w / 2 : c.x + PAD, y + PAD + 2.8 + li * LH, { align: c.a === 'c' ? 'center' : 'left' }));
        });
        y += tinggi;
      });
      const hal = doc.getNumberOfPages();
      for (let i = 1; i <= hal; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(108, 117, 125); teks('Dicetak dari ' + namaSekolah + ' - ' + waktu, M, H - 7); teks('Halaman ' + i + ' dari ' + hal, W - M, H - 7, { align: 'right' }); }
      doc.save(t.nama + '.pdf');
      toast('PDF berhasil diunduh (' + t.baris.length + ' soal).', 'success');
    } catch (e) {
      console.warn('PDF Soal Sering Salah gagal, memakai jendela cetak:', e);
      toast('PDF gagal dibuat. Memakai jendela cetak: pilih "Simpan sebagai PDF".', 'info');
      Guru._cetakSeringSalah_(t);
    }
  },

  _cetakSeringSalah_(t) {
    const esc = escapeHtml_;
    const { namaSekolah, kop } = Guru._identitasSekolah_();
    const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const html = `${kop}<h2 class="cp-judul">${esc(t.judul)}</h2><p>${t.info.map(([a, b]) => `<b>${esc(a)}</b>: ${esc(b)}`).join('<br>')}</p><table class="pg-print"><thead><tr>${t.cols.map((c) => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${t.baris.map((b) => '<tr>' + b.map((v) => `<td>${esc(v)}</td>`).join('') + '</tr>').join('')}</tbody></table><footer class="cp-foot"><span>Dicetak dari ${esc(namaSekolah)}</span><span>${esc(waktu)}</span></footer>`;
    Guru._cetakArea_(html, t.judul);
  },

  unduhSoalSeringSalahWord() {
    if (Guru._bentukUnduhSS_() === 'lengkap') return Guru._unduhLengkapSS_('word'); // v43z427
    const t = Guru._susunanSeringSalah_();
    if (!t) { toast('Tidak ada data untuk diunduh.', 'error'); return; }
    try {
      const { namaSekolah } = Guru._identitasSekolah_();
      const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
      const bytes = buatDocxTabelLaporan_({ sekolah: namaSekolah, judul: t.judul, info: t.info, cols: t.cols, baris: t.baris, kakiKiri: 'Dicetak dari ' + namaSekolah + ' - ' + waktu });
      unduhBlobBerkas_(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), t.nama + '.docx');
      toast('Word berhasil diunduh (' + t.baris.length + ' soal).', 'success');
    } catch (e) {
      console.warn('Word Soal Sering Salah gagal:', e);
      toast('Word gagal dibuat: ' + (e && e.message ? e.message : e), 'error');
    }
  },

  // ---------------- v43z427: SOAL LENGKAP (gambar, opsi, kunci, pembahasan) di Soal Paling Sering Salah ----------------
  // Data soal lengkap diambil dari Bank Soal (getBankSoal) lewat soalId, jadi server (cbt-api) tidak perlu diubah.
  _bentukUnduhSS_() { const el = document.getElementById('ss-bentuk-unduh'); return el && el.value === 'ringkas' ? 'ringkas' : 'lengkap'; },

  _pasangRincianSS_(cont) {
    if (!document.getElementById('ss-css')) {
      const st = document.createElement('style'); st.id = 'ss-css';
      st.textContent = '#tabel-sering-salah td:has(details[open]) { max-width: 720px !important; min-width: min(540px, 100%) !important; }\n' +
        '#tabel-sering-salah .ss-lengkap .dj-card { margin: .6rem 0 0; box-shadow: none; }\n' +
        '#tabel-sering-salah .ss-lengkap img { max-width: 100%; height: auto; }';
      document.head.appendChild(st);
    }
    if (cont._ssToggle || typeof cont.addEventListener !== 'function') return;
    cont._ssToggle = true;
    cont.addEventListener('toggle', (e) => { const d = e.target; if (d && d.tagName === 'DETAILS' && d.open && d.hasAttribute('data-sid')) Guru._isiRincianSS_(d); }, true);
  },

  // Peta id soal -> baris Bank Soal. Bank Soal diambil sekali bila belum ada / ada soal yang belum ditemukan (dibatasi 1x per menit).
  async _bankSS_(rows) {
    const peta = () => { const m = new Map(); (state.guru.bankSoal || []).forEach((b) => m.set(String(b.id), b)); return m; };
    let m = peta();
    const hilang = () => rows.some((r) => r.soalId && !m.has(String(r.soalId)));
    if (hilang() && Date.now() - (Guru._bankSSWaktu || 0) > 60000) {
      Guru._bankSSWaktu = Date.now();
      try {
        const res = await api('getBankSoal', { guruId: state.user.id });
        if (res && res.ok && Array.isArray(res.data)) { state.guru.bankSoal = res.data; m = peta(); }
      } catch (e) { /* abaikan: tampilan teks tetap ada */ }
    }
    // v43z429: peringkat dihitung dari seluruh Bank Soal, jadi soal yang dibuat guru lain bisa ikut. Dicari di seluruh Bank Soal
    // (disimpan terpisah, tidak menimpa daftar Bank Soal guru ini), paling sering sekali per menit.
    // v43z431: di Mode Server, server selalu membatasi getBankSoal ke guru yang login (guruId diambil dari sesi), jadi permintaan
    // kedua ini tidak akan mengembalikan soal guru lain. Pencarian di seluruh Bank Soal hanya berguna di Mode Lokal.
    if (hilang() && !(typeof modeServerAktif === 'function' && modeServerAktif())) {
      if (Date.now() - (Guru._bankSemuaWaktu || 0) > 60000) {
        Guru._bankSemuaWaktu = Date.now();
        try {
          const res = await api('getBankSoal', {});
          if (res && res.ok && Array.isArray(res.data)) { Guru._bankSemua = new Map(); res.data.forEach((b) => Guru._bankSemua.set(String(b.id), b)); }
        } catch (e) { /* abaikan */ }
      }
      if (Guru._bankSemua) rows.forEach((r) => { const b = r.soalId && Guru._bankSemua.get(String(r.soalId)); if (b && !m.has(String(r.soalId))) m.set(String(r.soalId), b); });
    }
    return m;
  },

  async _isiRincianSS_(d) {
    const box = d.querySelector('.ss-lengkap');
    if (!box || box.getAttribute('data-ss')) return;
    box.setAttribute('data-ss', 'muat');
    box.innerHTML = '<p class="subtitle" style="margin:.4rem 0">Memuat soal lengkap...</p>';
    const sid = d.getAttribute('data-sid') || '';
    const peta = await Guru._bankSS_([{ soalId: sid }]);
    const soal = peta.get(sid);
    const tidak = (pesan) => { box.innerHTML = pesan ? '<p class="subtitle" style="margin:.2rem 0 .5rem;font-style:italic">' + pesan + '</p>' : ''; box.setAttribute('data-ss', 'tidak'); };
    if (!soal || typeof UnduhSoal === 'undefined' || !UnduhSoal.kartuHtml) { tidak('Data soal lengkap tidak ditemukan di Bank Soal, jadi hanya teks pertanyaan yang tampil.'); return; }
    try {
      box.innerHTML = UnduhSoal.kartuHtml(soal, Number(d.getAttribute('data-no')) || 1);
      UnduhSoal.rapikanTeksArea(box);
      renderMatika(box);
      box.setAttribute('data-ss', 'ada');
      const teks = d.querySelector('.ss-teks'); if (teks) teks.style.display = 'none'; // teks polos tidak perlu lagi bila soal lengkap tampil
    } catch (e) { console.warn('Soal lengkap gagal ditampilkan:', e); tidak('Soal lengkap tidak dapat ditampilkan; teks pertanyaan tetap tersedia.'); }
  },

  async _unduhLengkapSS_(format) {
    if (Guru._ssSibukUnduh) return;
    const res = state.guru._seringSalah;
    const semua = (res && res.soal) || [];
    if (!semua.length) { toast('Tidak ada data untuk diunduh.', 'error'); return; }
    if (typeof UnduhSoal === 'undefined' || !UnduhSoal.unduhDaftar) { toast('Fitur unduhan lengkap belum termuat. Muat ulang halaman (Ctrl+Shift+R).', 'error'); return; }
    const maks = Number((document.getElementById('jumlah-sering-salah') || {}).value) || 0; // 0 = semua; mengikuti pilihan jumlah di layar
    const data = maks ? semua.slice(0, maks) : semua;
    if (data.length > 50 && !window.confirm(data.length + ' soal lengkap (dengan gambar dan pembahasan) akan memakan waktu dan memori' + (format === 'pdf' ? '. Disarankan memilih Word, atau jumlah soal yang lebih sedikit' : '') + '. Lanjutkan?')) return;
    const ids = ['ss-btn-pdf', 'ss-btn-word'];
    const btn = document.getElementById(format === 'pdf' ? 'ss-btn-pdf' : 'ss-btn-word');
    const awal = btn ? btn.innerHTML : '';
    const lapor = (t) => { if (btn) btn.textContent = String(t).length > 36 ? String(t).slice(0, 35) + '…' : t; };
    Guru._ssSibukUnduh = true;
    ids.forEach((id) => { const b = document.getElementById(id); if (b) b.disabled = true; });
    try {
      lapor('Menyiapkan soal...');
      const peta = await Guru._bankSS_(data);
      const banyak = (state.guru._seringSalahCakupan || 'ujian') !== 'ujian';
      const koma = (v) => String(Number(v) || 0).replace('.', ',');
      let hilang = 0;
      const daftar = [], stat = [];
      data.forEach((r, i) => {
        let soal = peta.get(String(r.soalId)), ket = '';
        if (!soal) { hilang++; ket = ' · (data soal lengkap tidak ditemukan di Bank Soal; hanya teks pertanyaan)'; soal = { id: r.soalId, tipe: r.tipe || 'pilihan_ganda', pertanyaan: r.pertanyaan || '', opsi_json: '[]', kunci_json: '' }; }
        daftar.push(soal);
        stat.push({
          judul: 'Peringkat ' + (i + 1), persen: Number(r.persenBelumBenar) || 0,
          teks: (banyak ? String(r.ujian || '-') + ' · ' : '') + 'No. ' + r.nomor + ' · Peserta ' + (Number(r.peserta) || 0) + ' · Benar ' + (Number(r.benar) || 0) + ' · Sebagian ' + (Number(r.sebagian) || 0) + ' · Salah ' + (Number(r.salah) || 0) + ' · Kosong ' + (Number(r.kosong) || 0) + ' · Belum benar ' + koma(r.persenBelumBenar) + '%' + (r.topik ? ' · Topik: ' + r.topik : '') + ket
        });
      });
      const t = Guru._susunanSeringSalah_();
      const info = UnduhSoal.infoSering(daftar, { cakupanTeks: t.info[0][1] + ' · ' + (maks ? data.length + ' soal teratas' : 'seluruh peringkat (' + data.length + ' soal)'), stat, namaBerkas: t.nama + '-lengkap' });
      const hasil = await UnduhSoal.unduhDaftar(format, daftar, info, lapor);
      if (hasil.sibuk) { toast('Unduhan soal lain sedang berjalan. Coba lagi sebentar.', 'info'); return; }
      if (hasil.cetak) toast('Dialog cetak dibuka. Pilih "Simpan sebagai PDF" pada bagian Tujuan untuk menyimpan.', 'info');
      else toast((format === 'pdf' ? 'PDF' : 'Dokumen Word') + ' lengkap berhasil dibuat: ' + data.length + ' soal.', 'success');
      if (hasil.gagalGambar) toast(hasil.gagalGambar + ' gambar tidak dapat dimuat (diganti keterangan). Gambar tetap ada di aplikasi. Google Drive kadang menolak sementara: coba unduh ulang beberapa menit lagi.', 'info');
      if (hilang) toast(hilang + ' soal tidak ditemukan di Bank Soal: hanya teks pertanyaannya yang dimuat.', 'info');
    } catch (e) {
      console.error(e);
      toast((format === 'pdf' ? 'PDF' : 'Dokumen Word') + ' lengkap gagal dibuat: ' + ((e && e.message) || e), 'error');
    } finally {
      Guru._ssSibukUnduh = false;
      ids.forEach((id) => { const b = document.getElementById(id); if (b) b.disabled = false; });
      if (btn) btn.innerHTML = awal;
    }
  },

  async unduhAnalisisSoalCSV() {
    const data = state.guru._analisisSoal;
    if (!data || data.length === 0) { toast('Tidak ada data untuk diunduh.', 'error'); return; }
    const labelOto = { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit', '-': '-' };
    const headers = ['No', 'Pertanyaan', 'Tipe', 'Tingkat Kesulitan (Guru)', 'Jumlah Benar', 'Jumlah Sebagian Benar', 'Jumlah Salah', 'Jumlah Kosong', 'Persen Benar (%)', 'Tingkat Kesulitan (Otomatis)'];
    const rows = data.map(s => {
      const persen = parseFloat(String(s.persenBenar).replace('%', ''));
      return [
        s.nomor, String(teksSoalPolos_(soalSpasiBlok_(s.pertanyaan))), labelTipe(s.tipe), labelKesulitan(s.tingkatKesulitanGuru),
        Number(s.jumlahBenar) || 0, Number(s.jumlahSebagianBenar) || 0, Number(s.jumlahSalah) || 0, Number(s.jumlahKosong) || 0,
        isNaN(persen) ? '' : persen, labelOto[s.kesulitanOtomatis] || s.kesulitanOtomatis
      ];
    });
    const ok = await unduhXlsxRapi_('analisis-soal-' + namaUjianUntukFile_('pilih-ujian-analisis') + '.xlsx', 'Analisis Soal', headers, rows,
      [5, 60, 16, 22, 12, 20, 12, 13, 15, 26], catatanCepatExcel_((state.guru._analisisCepat || {}).n, (state.guru._analisisCepat || {}).abaikan));
    if (ok) toast(`Analisis ${rows.length} soal berhasil diunduh.`, 'success');
  },

  renderAnalisisJawaban() {
    const cont = document.getElementById('tabel-analisis-jawaban');
    const soalList = state.guru._analisisSoal || [];
    const semuaSiswa = state.guru._analisisSiswa || [];
    if (semuaSiswa.length === 0) { tampilkanInfoFilter_('kelas-analisis-info', 0, 0); cont.innerHTML = '<p class="subtitle">Belum ada siswa yang menyelesaikan ujian ini.</p>'; return; }
    const siswaList = semuaSiswa.filter(sw => cocokFilterSiswa_(sw, 'kelas-analisis', 'cari-analisis'));
    tampilkanInfoFilter_('kelas-analisis-info', siswaList.length, semuaSiswa.length);
    if (siswaList.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada siswa yang cocok dengan kelas/pencarian ini.</p>'; return; }
    const simbol = { benar: '<span class="jwb-cell jwb-benar">✔</span>', sebagian: '<span class="jwb-cell jwb-sebagian">◐</span>', salah: '<span class="jwb-cell jwb-salah">✘</span>', kosong: '<span class="jwb-cell jwb-kosong">–</span>', na: '<span class="jwb-cell jwb-kosong">–</span>' };
    cont.innerHTML = `<p class="subtitle">✔ = benar &nbsp; ◐ = sebagian benar (hanya soal uraian) &nbsp; ✘ = salah &nbsp; – = tidak dijawab.</p>
      <div class="table-scroll-x"><table class="ledger"><thead><tr>
        <th>Nama</th><th>Kelas</th><th>Nilai</th>` + soalList.map(s => `<th title="${escapeHtml_(teksSoalPolos_(s.pertanyaan))}">No ${s.nomor}</th>`).join('') + `
      </tr></thead><tbody>` +
      siswaList.map(sw => `<tr>
        <td>${escapeHtml_(sw.nama)}${sw.cp ? ' <span title="Hasil tes ini sedang ditinjau guru (terlalu cepat, belum disahkan) — ikut dihitung" style="cursor:help">⏳</span>' : ''}</td><td>${escapeHtml_(sw.kelas)}</td><td><strong>${fmtNilai_(sw.nilai)}</strong></td>` +
        soalList.map(s => `<td>${simbol[sw.jawabanDetail[s.soalId]] || simbol.kosong}</td>`).join('') + `
      </tr>`).join('') + `</tbody></table></div>`;
  },

  async unduhAnalisisJawabanCSV() {
    const soalList = state.guru._analisisSoal;
    const siswaList = (state.guru._analisisSiswa || []).filter(sw => cocokFilterSiswa_(sw, 'kelas-analisis', 'cari-analisis'));
    if (siswaList.length === 0) { toast('Tidak ada data untuk diunduh.', 'error'); return; }
    const labelSimbol = { benar: 'Benar', sebagian: 'Sebagian', salah: 'Salah', kosong: 'Kosong', na: 'Kosong' };
    const adaCp = siswaList.some(sw => sw.cp); // v43z327: kolom keputusan hanya bila ada siswa ditinjau yang ikut diunduh
    const headers = ['No', 'Nama', 'Kelas', 'Nilai', ...soalList.map(s => 'No ' + s.nomor), ...(adaCp ? ['Keputusan Guru'] : [])];
    const urut = [...siswaList].sort((a, b) =>
      String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) ||
      String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    const rows = urut.map((sw, i) => {
      const nilai = Number(sw.nilai);
      return [i + 1, sw.nama || '', sw.kelas || '', isNaN(nilai) ? sw.nilai : nilai,
        ...soalList.map(s => labelSimbol[sw.jawabanDetail[s.soalId]] || 'Kosong'), ...(adaCp ? [sw.cp === 2 ? 'Tidak dihitung' : sw.cp ? 'Menunggu keputusan' : ''] : [])];
    });
    const ok = await unduhXlsxRapi_('analisis-jawaban-' + namaUjianUntukFile_('pilih-ujian-analisis') + '.xlsx', 'Analisis Jawaban', headers, rows,
      [5, 30, 10, 8, ...soalList.map(() => 9), ...(adaCp ? [20] : [])], catatanCepatExcel_((state.guru._analisisCepat || {}).n, (state.guru._analisisCepat || {}).abaikan));
    if (ok) toast(`Analisis jawaban ${rows.length} siswa berhasil diunduh.`, 'success');
  },

  // ---------------- PEMANTAUAN UJIAN (live monitoring) ----------------
  async muatPemantauan() {
    const ujianId = document.getElementById('pilih-ujian-pemantauan').value;
    const cont = document.getElementById('tabel-pemantauan');
    if (!ujianId) { cont.innerHTML = 'Pilih ujian terlebih dahulu.'; return false; }
    const res = await api('getPemantauanUjian', { ujianId });
    if (!res.ok) return gagalMuat_(cont, 'Gagal memuat: ' + res.error);
    state.guru._pemantauanAktif = res.data;
    state.guru._pemantauanMax = res.maxPelanggaran;
    state._pantauTarik = Date.now();      // v43z470
    isiOpsiKelas_('kelas-pemantauan', kelasUnikDari_(res.data));
    Guru.renderTabelPemantauan();
    return true;
  },

  // v43z534: mengurutkan di tempat. Dipakai juga filter-pemantauan.js agar urutannya sama dengan baris tabel.
  urutkanPemantauan_(data) {
    const u = document.getElementById('urut-pemantauan')?.value || '';
    if (!u) return data;
    const teks = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { numeric: true, sensitivity: 'base' });
    const sisa = s => s.status === 'berlangsung' ? Number(s.sisaDetik) || 0 : Infinity;
    const banding = {
      pelanggaran: (a, b) => (Number(b.pelanggaran) || 0) - (Number(a.pelanggaran) || 0),
      sisa: (a, b) => sisa(a) === sisa(b) ? 0 : (sisa(a) < sisa(b) ? -1 : 1),
      sedikit: (a, b) => (Number(a.terjawab) || 0) - (Number(b.terjawab) || 0),
      banyak: (a, b) => (Number(b.terjawab) || 0) - (Number(a.terjawab) || 0),
      nama: () => 0,
      kelas: (a, b) => teks(a.kelas, b.kelas)
    }[u];
    return data.sort((a, b) => banding(a, b) || teks(a.nama, b.nama));
  },

  renderTabelPemantauan() {
    const cont = document.getElementById('tabel-pemantauan');
    const semuaPemantauan = state.guru._pemantauanAktif || [];
    const maxPelanggaran = state.guru._pemantauanMax || 999;
    if (semuaPemantauan.length === 0) { tampilkanInfoFilter_('kelas-pemantauan-info', 0, 0); cont.innerHTML = '<p class="subtitle">Belum ada siswa yang membuka ujian ini.</p>'; return; }
    const saringBlokirP = hanyaBlokir_('blokir-pemantauan', semuaPemantauan.filter(s => s.status === 'diblokir').length);
    const data = semuaPemantauan.filter(s => cocokFilterSiswa_(s, 'kelas-pemantauan', 'cari-pemantauan') && (!saringBlokirP || s.status === 'diblokir'));
    Guru.urutkanPemantauan_(data); // v43z534
    tampilkanInfoFilter_('kelas-pemantauan-info', data.length, semuaPemantauan.length, data.filter(s => s.status === 'berlangsung').length + ' sedang mengerjakan');
    if (saringBlokirP && data.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada siswa yang diblokir pada ujian ini.</p>'; return; }
    if (data.length === 0) { cont.innerHTML = '<p class="subtitle">Tidak ada siswa yang cocok dengan kelas/pencarian ini.</p>'; return; }

    const labelStatus = { berlangsung: 'Sedang Mengerjakan', selesai: 'Selesai', diblokir: 'Diblokir (Pelanggaran)' };
    const kelasBadge = { berlangsung: 'ok', selesai: 'ok', diblokir: 'no' };

    cont.innerHTML = `<table class="ledger"><thead><tr>
        <th>Nama</th><th>Kelas</th><th>Status</th><th>Sisa Waktu</th><th>Soal Terjawab</th><th>Pelanggaran</th><th>Nilai</th><th></th>
      </tr></thead><tbody>` +
      data.map(s => {
        const sisaWaktu = s.status === 'berlangsung' ? formatSisaWaktu(s.sisaDetik) + ((s.tambahanGuruDetik ?? s.tambahanDetik) ? ` <span class="subtitle" style="font-size:.75rem">(+${Math.round((s.tambahanGuruDetik ?? s.tambahanDetik)/60)} mnt)</span>` : '') : '-';
        const warnPelanggaran = s.pelanggaran > 0 && s.pelanggaran >= maxPelanggaran - 1 ? 'no' : (s.pelanggaran > 0 ? 'warn' : 'ok');
        return `<tr>
          <td>${escapeHtml_(s.nama)}</td>
          <td>${escapeHtml_(s.kelas)}</td>
          <td><span class="badge ${kelasBadge[s.status] || ''}">${labelStatus[s.status] || s.status}</span>${s.periksa === 'rusak' ? '<br><span class="badge no" title="Data jawaban, urutan soal, atau waktu mulai sesi ini tidak terbaca. Gunakan Reset bila siswa perlu mengerjakan ulang.">⚠ Data rusak</span>' : s.periksa === 'susulan_hp' ? '<br><span class="badge warn" title="Sesi ini dikumpulkan otomatis oleh server, lalu HP siswa tersambung lagi dan mengirim jawaban finalnya' + (s.susulan ? ' (soal terjawab ' + s.susulan.terjawabSebelum + ' menjadi ' + s.susulan.terjawabSesudah + '; nilai sebelumnya ' + fmtNilai_(s.susulan.nilaiSebelum) + ')' : '') + '. Nilai sudah dihitung ulang. Server tidak bisa memastikan kapan jawaban itu diisi; bila ragu, pakai Batalkan Susulan.">📱 Jawaban susulan dari HP</span>' : s.periksa === 'kumpul_otomatis' ? '<br><span class="badge warn" title="Siswa tidak mengirim jawaban (HP mati / tidak dibuka lagi), jadi server mengumpulkannya otomatis setelah waktu habis. Nilai dihitung dari jawaban yang tersimpan otomatis. Gunakan Reset bila siswa perlu mengerjakan ulang.">⚠ Dikumpulkan otomatis</span>' : s.periksa === 'waktu_habis' ? '<br><span class="badge warn" title="Waktu habis padahal sudah ada jawaban tersimpan (mis. HP rusak di tengah ujian). Nilai dihitung dari jawaban itu. Gunakan Reset bila siswa perlu mengerjakan ulang.">⚠ Waktu habis, periksa</span>' : ''}</td>
          <td>${sisaWaktu}</td>
          <td>${s.terjawab} / ${s.totalSoal}</td>
          <td><span class="badge ${warnPelanggaran}">${s.pelanggaran} / ${maxPelanggaran}</span></td>
          <td>${s.status === 'berlangsung' ? '-' : (s.nilai === '' || s.nilai === undefined ? '-' : fmtNilai_(s.nilai))}</td>
          <td class="aksi">
            <button class="secondary small" title="Lihat kronologi pelanggaran siswa ini" onclick="Guru.bukaLogPelanggaran('${s.sesiId}', '${escapeHtml_(s.nama)}', '${escapeHtml_(s.kelas || '')}', '${escapeHtml_(s.status || '')}')">🛡 Detail Pelanggaran</button>
            <button class="secondary small" title="Tambah waktu untuk siswa ini" onclick="Guru.pemantauanTambahWaktu('${s.sesiId}', '${escapeHtml_(s.nama)}')">⏱ Tambah Waktu</button>
            ${s.pelanggaran > 0 ? `<button class="secondary small" title="Pelanggaran jadi 0, siswa lanjut dari soal terakhir tanpa mengulang dari awal" onclick="Guru.pemantauanHapusPelanggaran('${s.sesiId}', '${escapeHtml_(s.nama)}')">🧹 Hapus Pelanggaran</button>` : ''}
            ${s.periksa === 'susulan_hp' ? `<button class="secondary small" title="Kembalikan jawaban dan nilai seperti saat server mengumpulkan sesi ini" onclick="Guru.pemantauanBatalSusulan('${s.sesiId}', '${escapeHtml_(s.nama)}')">↩ Batalkan Susulan</button>` : ''}
            ${s.status !== 'selesai' ? `<button class="secondary small" title="Selesaikan ujian siswa ini sekarang juga memakai jawaban terakhir yang tersimpan" onclick="Guru.pemantauanForceFinish('${s.sesiId}', '${escapeHtml_(s.nama)}')">✅ Selesaikan Paksa</button>` : ''}
            <button class="danger small" title="Hapus sesi ini sepenuhnya -- siswa akan mengerjakan ulang dari awal (soal, jawaban, & waktu direset)" onclick="Guru.pemantauanReset('${s.sesiId}', '${escapeHtml_(s.nama)}')">↺ Reset</button>
          </td>
        </tr>`;
      }).join('') + `</tbody></table>`;
  },

  // ---------------- DETAIL PELANGGARAN (kronologi per siswa) ----------------
  JENIS_LOG: {
    keluar_fullscreen: { ikon: '🖥', label: 'Keluar dari layar penuh', hitung: true },
    pindah_tab: { ikon: '🔀', label: 'Pindah tab / aplikasi lain / layar dimatikan', hitung: true },
    keluar_aplikasi: { ikon: '🚪', label: 'Keluar dari aplikasi ujian', hitung: true },
    kembali: { ikon: '↩', label: 'Kembali ke halaman ujian', hitung: false },
    salin_teks: { ikon: '📋', label: 'Mencoba menyalin teks (diblokir)', hitung: false },
    tempel_teks: { ikon: '📥', label: 'Mencoba menempel teks (diblokir)', hitung: false },
    potong_teks: { ikon: '✂', label: 'Mencoba memotong teks (diblokir)', hitung: false },
    klik_kanan: { ikon: '🖱', label: 'Mencoba klik kanan (diblokir)', hitung: false },
    screenshot: { ikon: '📸', label: 'Screenshot terdeteksi (dihitung pelanggaran)', hitung: true },
    alarm_keluar: { ikon: '🚨', label: 'Alarm peringatan dibunyikan (mencoba keluar)', hitung: false },
    gangguan_singkat: { ikon: '🔔', label: 'Gangguan singkat (notifikasi/telepon/alarm) — tidak dihitung', hitung: false },
    tombol_terlarang: { ikon: '⌨', label: 'Menekan tombol terlarang (diblokir)', hitung: false }
  },

  // Penjelasan bahasa awam: siswa dianggap melanggar KARENA apa (tampil di modal dan di PDF).
  SEBAB_LOG: {
    keluar_fullscreen: 'Siswa keluar dari mode layar penuh saat ujian berlangsung (mis. menekan tombol kembali/Esc, atau layar penuh ditutup).',
    pindah_tab: 'Siswa meninggalkan halaman ujian lebih lama dari batas toleransi: pindah tab/aplikasi lain, layar dimatikan, atau membuka aplikasi/panel melayang.',
    keluar_aplikasi: 'Siswa keluar dari aplikasi ujian (aplikasi ditutup atau dipindah ke latar belakang).',
    screenshot: 'Terdeteksi pengambilan screenshot saat ujian.'
  },
  _logPel: null,
  _ujianTampil_() {
    const ids = ['pilih-ujian-rekap', 'pilih-ujian-pemantauan', 'pilih-ujian-log'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.offsetParent !== null && el.selectedIndex >= 0 && el.options[el.selectedIndex]) return el.options[el.selectedIndex].text || '';
    }
    return '';
  },
  async bukaLogPelanggaran(sesiId, nama, kelas, status) {
    document.getElementById('log-pelanggaran-judul').textContent = 'Detail Pelanggaran — ' + nama;
    const isi = document.getElementById('log-pelanggaran-isi');
    const btnPdf = document.getElementById('log-pelanggaran-pdf');
    if (btnPdf) btnPdf.disabled = true;
    Guru._logPel = null;
    isi.innerHTML = '<p class="subtitle">Memuat...</p>';
    document.getElementById('modal-log-pelanggaran').classList.remove('hidden');
    const res = await api('getLogPelanggaran', { sesiId });
    if (!res.ok) { isi.innerHTML = '<p class="subtitle">Gagal memuat: ' + escapeHtml_(res.error || '') + '</p>'; return; }
    const data = res.data || [];
    Guru._logPel = { sesiId, nama, kelas: kelas || '-', status: status || '', ujian: Guru._ujianTampil_(), data };
    if (!data.length) { isi.innerHTML = '<div class="log-kosong">✅ Tidak ada pelanggaran atau aktivitas mencurigakan tercatat untuk siswa ini.</div>'; return; }
    if (btnPdf) btnPdf.disabled = false;
    const info = (jenis) => Guru.JENIS_LOG[jenis] || { ikon: '⚠', label: jenis, hitung: true };
    const total = {};
    data.forEach(l => { if (info(l.jenis).hitung) total[l.jenis] = (total[l.jenis] || 0) + 1; });
    const kunciTotal = Object.keys(total);
    const jmlHitung = kunciTotal.reduce((a, k) => a + total[k], 0);
    const ringkas = kunciTotal.map(k => `<span class="log-chip">${info(k).ikon} ${escapeHtml_(info(k).label)}: <b>${total[k]}×</b></span>`).join('');
    const sebab = kunciTotal.length
      ? '<div class="log-sebab"><b>Siswa melanggar karena:</b><ul>' + kunciTotal.map(k => `<li><b>${escapeHtml_(info(k).label)}</b> (${total[k]}×) — ${escapeHtml_(Guru.SEBAB_LOG[k] || 'Aktivitas ini dihitung sebagai pelanggaran.')}</li>`).join('') + '</ul></div>'
      : '<div class="log-sebab">Tidak ada kejadian yang dihitung sebagai pelanggaran. Catatan di bawah hanya aktivitas yang tidak dihitung.</div>';
    const fmt = (iso) => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
    isi.innerHTML = `<div class="log-identitas"><b>${escapeHtml_(nama)}</b> · Kelas ${escapeHtml_(kelas || '-')}${Guru._logPel.ujian ? ' · ' + escapeHtml_(Guru._logPel.ujian) : ''} · <b>${jmlHitung}</b> pelanggaran dihitung</div>` + sebab + (ringkas ? `<div class="log-ringkas">${ringkas}</div>` : '') +
      '<ol class="log-timeline">' + data.map(l => {
        const i = info(l.jenis);
        return `<li class="${i.hitung ? 'log-hitung' : 'log-info'}"><span class="log-waktu">${fmt(l.waktu)}</span><span class="log-ikon">${i.ikon}</span><div><strong>${escapeHtml_(i.label)}</strong>${l.detail ? `<div class="log-detail">${escapeHtml_(l.detail)}</div>` : ''}<span class="log-tag">${i.hitung ? 'Dihitung sebagai pelanggaran' : 'Tidak dihitung'}</span></div></li>`;
      }).join('') + '</ol>';
  },

  // Unduh PDF detail pelanggaran satu siswa (digambar langsung dengan jsPDF).
  async unduhPdfPelanggaran() {
    const L = Guru._logPel; if (!L || !L.data.length) { toast('Belum ada data pelanggaran untuk diunduh.', 'error'); return; }
    const btn = document.getElementById('log-pelanggaran-pdf'); if (btn) btn.disabled = true;
    try {
      await muatPustaka_('jspdf');
      const { jsPDF } = window.jspdf;
      const { namaSekolah } = Guru._identitasSekolah_();
      const A = (t) => String(t == null ? '' : t).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');
      const info = (jenis) => Guru.JENIS_LOG[jenis] || { label: jenis, hitung: true };
      const fmt = (iso) => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
      const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
      doc.setProperties({ title: 'Detail Pelanggaran - ' + A(L.nama), author: A(namaSekolah), creator: A(namaSekolah) });
      const M = 15, W = 210 - 2 * M; let y = 16;
      const baris = (txt, x, w) => doc.splitTextToSize(A(txt), w);
      const butuh = (h) => { if (y + h > 284) { doc.addPage(); y = 16; return true; } return false; };

      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(31, 42, 55);
      doc.text(A(namaSekolah), 105, y, { align: 'center' }); y += 6;
      doc.setFontSize(11); doc.text('LAPORAN DETAIL PELANGGARAN UJIAN', 105, y, { align: 'center' }); y += 3;
      doc.setDrawColor(31, 42, 55); doc.setLineWidth(0.5); doc.line(M, y, M + W, y); y += 6;

      const total = {}; L.data.forEach(l => { if (info(l.jenis).hitung) total[l.jenis] = (total[l.jenis] || 0) + 1; });
      const kunci = Object.keys(total); const jml = kunci.reduce((a, k) => a + total[k], 0);
      const ident = [['Nama siswa', L.nama], ['Kelas', L.kelas], ['Ujian', L.ujian || '-'], ['Pelanggaran dihitung', jml + ' kali' + (L.status === 'diblokir' ? ' (sesi DIBLOKIR)' : '')], ['Tanggal cetak', new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })]];
      doc.setFontSize(10);
      ident.forEach(r => {
        const ls = baris(r[1], 0, W - 45);
        doc.setFont('helvetica', 'bold'); doc.text(r[0], M, y);
        doc.setFont('helvetica', 'normal'); doc.text(': ', M + 42, y); doc.text(ls, M + 45, y); y += 5.2 * ls.length;
      });
      y += 3;

      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Siswa melanggar karena:', M, y); y += 5.5;
      doc.setFontSize(9.5);
      if (!kunci.length) { doc.setFont('helvetica', 'normal'); doc.text('Tidak ada kejadian yang dihitung sebagai pelanggaran.', M, y); y += 5.5; }
      kunci.forEach((k, n) => {
        const judul = (n + 1) + '. ' + info(k).label + ' (' + total[k] + ' kali)';
        const pen = baris(Guru.SEBAB_LOG[k] || 'Aktivitas ini dihitung sebagai pelanggaran.', 0, W - 6);
        butuh(5 + pen.length * 4.4);
        doc.setFont('helvetica', 'bold'); doc.text(A(judul), M, y); y += 4.6;
        doc.setFont('helvetica', 'normal'); doc.setTextColor(90, 100, 112); doc.text(pen, M + 4, y); y += pen.length * 4.4 + 1.6; doc.setTextColor(31, 42, 55);
      });
      y += 3;

      butuh(20);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Kronologi kejadian', M, y); y += 4;
      const kol = [{ t: 'No', w: 9 }, { t: 'Waktu', w: 36 }, { t: 'Kejadian', w: 56 }, { t: 'Keterangan', w: 53 }, { t: 'Status', w: 26 }];
      const kepala = () => {
        doc.setFillColor(29, 79, 140); doc.rect(M, y, W, 6.5, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
        let x = M; kol.forEach(c => { doc.text(c.t, x + 1.5, y + 4.4); x += c.w; }); y += 6.5; doc.setTextColor(31, 42, 55);
      };
      kepala();
      doc.setFontSize(8.8);
      L.data.forEach((l, n) => {
        const i = info(l.jenis);
        const sel = [String(n + 1), fmt(l.waktu), i.label, l.detail || '-', i.hitung ? 'Dihitung' : 'Tidak dihitung'].map((t, k) => baris(t, 0, kol[k].w - 3));
        const h = Math.max.apply(null, sel.map(a => a.length)) * 4.2 + 2.6;
        if (butuh(h + 1)) { kepala(); doc.setFontSize(8.8); }
        if (i.hitung) { doc.setFillColor(253, 236, 239); doc.rect(M, y, W, h, 'F'); }
        doc.setFont('helvetica', 'normal'); doc.setTextColor(31, 42, 55);
        let x = M; sel.forEach((a, k) => {
          if (k === 4 && i.hitung) doc.setFont('helvetica', 'bold');
          doc.text(a, x + 1.5, y + 4); doc.setFont('helvetica', 'normal'); x += kol[k].w;
        });
        doc.setDrawColor(222, 226, 230); doc.setLineWidth(0.2); doc.line(M, y + h, M + W, y + h); y += h;
      });
      y += 4; butuh(8);
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(108, 117, 125);
      doc.text(baris('Catatan: browser tidak dapat membedakan "pindah tab" dari "layar dimatikan", sehingga keduanya tercatat sebagai satu jenis. Kejadian bertanda "Tidak dihitung" hanya sebagai catatan.', 0, W), M, y);
      const hal = doc.getNumberOfPages();
      for (let p = 1; p <= hal; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(108, 117, 125); doc.text('Halaman ' + p + ' dari ' + hal, 105, 291, { align: 'center' }); }
      const nm = A(L.nama).replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '_') || 'siswa';
      doc.save('Detail_Pelanggaran_' + nm + '.pdf');
      toast('PDF detail pelanggaran berhasil diunduh.', 'success');
    } catch (e) {
      toast('Gagal membuat PDF: ' + (e && e.message ? e.message : e), 'error');
    } finally { if (btn) btn.disabled = false; }
  },

  async pemantauanTambahWaktu(sesiId, nama) {
    const menitStr = await Dialog.input({
      judul: 'Atur Waktu Pengerjaan', tipe: 'info', ikon: 'fa-clock',
      pesan: `Tambah atau kurangi sisa waktu untuk **${nama}**. Isi angka negatif untuk mengurangi.`,
      label: 'Jumlah menit', nilai: '10', jenisInput: 'number', placeholder: 'mis. 10 atau -5', wajib: true,
      chips: [{ label: '+5 menit', nilai: '5' }, { label: '+10 menit', nilai: '10' }, { label: '+15 menit', nilai: '15' }, { label: '+30 menit', nilai: '30' }, { label: '−5 menit', nilai: '-5' }],
      validasi: v => (!Number(v) || isNaN(Number(v))) ? 'Masukkan jumlah menit yang valid, mis. 10 atau -5.' : '',
      teksYa: 'Terapkan'
    });
    if (menitStr === null) return;
    const menit = Number(menitStr);
    if (!menit || isNaN(menit)) { toast('Masukkan jumlah menit yang valid.', 'error'); return; }
    const res = await api('pemantauanTambahWaktu', { sesiId, menit });
    if (res.ok) { toast(`Waktu untuk "${nama}" berhasil diubah.`, 'success'); Guru.muatPemantauan(); }
    else toast('Gagal: ' + res.error, 'error');
  },

  async pemantauanForceFinish(sesiId, nama) {
    const s = (state.guru._pemantauanAktif || []).find(x => String(x.sesiId) === String(sesiId));
    const kosong = !!s && s.periksa !== 'rusak' && (s.kosong === undefined ? s.terjawab === 0 : s.kosong === true); // v43z386
    if (!(await Dialog.konfirmasi({
      judul: kosong ? 'Belum Ada Jawaban, Nilai Akan 0' : 'Selesaikan Ujian Sekarang?', tipe: 'warning', ikon: 'fa-flag-checkered',
      pesan: kosong
        ? `Ujian **${nama}** belum berisi satu pun jawaban. Bila diselesaikan sekarang, nilainya **0**.\n\nBila siswa bermasalah (mis. HP rusak), batalkan lalu pakai **Reset**.\n\nSiswa tidak bisa melanjutkan lagi setelah ini.`
        : `Ujian **${nama}** akan diselesaikan sekarang memakai jawaban terakhir yang tersimpan.\n\nSiswa tidak bisa melanjutkan lagi setelah ini.`,
      teksYa: kosong ? 'Tetap Selesaikan (Nilai 0)' : 'Ya, Selesaikan'
    }))) return;
    const res = await api('pemantauanForceFinish', { sesiId });
    if (res.ok) { toast(`Ujian "${nama}" diselesaikan paksa. Nilai: ${fmtNilai_(res.nilai)}.`, 'success'); Guru.muatPemantauan(); }
    else toast('Gagal: ' + res.error, 'error');
  },

  async pemantauanBatalSusulan(sesiId, nama) { // v43z445
    if (!(await Dialog.konfirmasi({
      judul: 'Batalkan Jawaban Susulan?', tipe: 'warning', ikon: 'fa-rotate-left',
      pesan: `Jawaban susulan dari HP **${nama}** dibatalkan. Jawaban dan nilai kembali seperti saat server mengumpulkan sesi ini.\n\nJawaban susulan tidak akan diterima lagi untuk sesi ini.`,
      teksYa: 'Ya, Batalkan'
    }))) return;
    const res = await api('batalkanSusulanHp', { sesiId });
    if (res.ok) { toast(`Jawaban susulan "${nama}" dibatalkan. Nilai: ${fmtNilai_(res.nilai)}.`, 'success'); Guru.muatPemantauan(); }
    else toast('Gagal: ' + res.error, 'error');
  },

  async pemantauanHapusPelanggaran(sesiId, nama) {
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Catatan Pelanggaran?', tipe: 'warning', ikon: 'fa-shield-halved',
      pesan: `Pelanggaran **${nama}** akan diatur kembali menjadi **0**.\n\nBila sesinya sedang diblokir, siswa bisa langsung melanjutkan dari soal terakhir tanpa mengulang dari awal.`,
      teksYa: 'Ya, Hapus Pelanggaran'
    }))) return;
    const res = await api('pemantauanHapusPelanggaran', { sesiId });
    if (res.ok) { toast(`Pelanggaran "${nama}" direset ke 0.`, 'success'); Guru.muatPemantauan(); }
    else toast('Gagal: ' + res.error, 'error');
  },

  async pemantauanReset(sesiId, nama) {
    if (!(await Dialog.konfirmasi({
      judul: 'Reset Total Sesi Ujian?', tipe: 'danger', ikon: 'fa-arrow-rotate-left',
      pesan: `Sesi ujian **${nama}** akan direset total: soal diacak ulang, jawaban dan waktu dihapus, siswa mengerjakan dari awal lagi.\n\nTindakan ini tidak bisa dibatalkan.`,
      ketik: 'RESET', teksYa: 'Reset Sesi'
    }))) return;
    const res = await api('pemantauanReset', { sesiId });
    if (res.ok) { toast(`Sesi "${nama}" berhasil direset.`, 'success'); Guru.muatPemantauan(); }
    else toast('Gagal: ' + res.error, 'error');
  },

  // ---------------- SISWA ----------------
  // v43z470: Daftar Siswa TIDAK lagi membawa foto saat dimuat (±2,9 MB per buka tab untuk 200 siswa). Server hanya memberi penanda `fotoAda`;
  // foto diminta lewat getFotoSiswa (maks. 30 per permintaan) hanya untuk baris yang benar-benar terlihat di layar (lihat pasangFotoTunda_).
  // Foto yang sudah dimiliki dipakai ulang selama fotoWaktu sama; bila berubah, foto lama dibuang dan diambil lagi saat barisnya terlihat.
  async tarikDaftarSiswa_(senyap) {
    const lama = state.guru.daftarSiswa || [];
    const res = await api('getDaftarSiswa', senyap ? { _senyap: true, tanpaFoto: true } : { tanpaFoto: true });
    if (res.ok && Array.isArray(res.data)) {
      const peta = new Map(lama.map(x => [x.id, x]));
      res.data.forEach(s => { if (s.fotoAda && !s.foto) { const p = peta.get(s.id); if (p && p.foto && p.fotoWaktu === s.fotoWaktu) s.foto = p.foto; } });
    }
    return res;
  },

  // Baris yang punya foto di server tetapi belum dimuat: ditandai data-fid, dimuat saat mendekati layar.
  pasangFotoTunda_() {
    const cont = document.getElementById('daftar-siswa');
    if (Guru._fotoIO) { Guru._fotoIO.disconnect(); Guru._fotoIO = null; }
    if (!cont) return;
    const sel = cont.querySelectorAll('td.sw-foto[data-fid]'); if (!sel.length) return;
    if (typeof IntersectionObserver === 'undefined') { sel.forEach(td => Guru.antriFotoSiswa_(td.dataset.fid)); return; }   // peramban lama: muat semuanya bertahap
    Guru._fotoIO = new IntersectionObserver((ents) => {
      ents.forEach(e => { if (e.isIntersecting) { Guru._fotoIO.unobserve(e.target); Guru.antriFotoSiswa_(e.target.dataset.fid); } });
    }, { rootMargin: '200px' });
    sel.forEach(td => Guru._fotoIO.observe(td));
  },
  antriFotoSiswa_(id) {
    if (!id) return;
    (Guru._fotoAntri = Guru._fotoAntri || new Set()).add(String(id));
    clearTimeout(Guru._fotoTimer); Guru._fotoTimer = setTimeout(() => Guru.tarikFotoSiswa_(), 150);
  },
  async tarikFotoSiswa_() {
    if (Guru._fotoJalan) { clearTimeout(Guru._fotoTimer); Guru._fotoTimer = setTimeout(() => Guru.tarikFotoSiswa_(), 300); return; }
    const ids = [...(Guru._fotoAntri || [])].slice(0, 30); if (!ids.length) return;
    ids.forEach(x => Guru._fotoAntri.delete(x));
    Guru._fotoJalan = true;
    try {
      const res = await api('getFotoSiswa', { _senyap: true, ids });
      if (res && res.ok && res.data) {
        const peta = new Map((state.guru.daftarSiswa || []).map(x => [String(x.id), x]));
        ids.forEach(id => {
          const sw = peta.get(id), d = res.data[id]; if (!sw || !d) return;
          sw.foto = d.f || ''; if (d.w) sw.fotoWaktu = d.w; sw.fotoAda = !!d.f;
          const td = document.querySelector('#daftar-siswa td.sw-foto[data-fid="' + String(id).replace(/["\\]/g, '') + '"]');
          if (td) { td.removeAttribute('data-fid'); if (typeof FotoProfil !== 'undefined') td.innerHTML = FotoProfil.miniGuru(sw); }
        });
      }
    } catch (e) { /* abaikan: baris tetap memakai avatar bawaan sampai terlihat lagi */ }
    finally { Guru._fotoJalan = false; if (Guru._fotoAntri && Guru._fotoAntri.size) { clearTimeout(Guru._fotoTimer); Guru._fotoTimer = setTimeout(() => Guru.tarikFotoSiswa_(), 50); } }
  },

  async muatDaftarSiswa(opsi) {
    const senyap = !!(opsi && opsi.senyap === true); // true = penarikan otomatis berkala
    const res = await Guru.tarikDaftarSiswa_(senyap);
    const cont = document.getElementById('daftar-siswa');
    if (!res.ok) {
      // penarikan otomatis yang gagal sesaat: biarkan daftar yang sedang tampil, jangan diganti pesan galat
      if (senyap && (state.guru.daftarSiswa || []).length) return false;
      return gagalMuat_(cont, 'Gagal memuat.');
    }
    state.guru.daftarSiswa = res.data;
    state.guru.jumlahSampah = Number(res.sampah) || 0; if (window.SampahSiswa) SampahSiswa.lencana(state.guru.jumlahSampah);   // v43z349
    Guru.perbaruiDaftarKelas();
    Guru.renderTabelSiswa();
  },

  perbaruiDaftarKelas() {
    const kelasUnik = [...new Set((state.guru.daftarSiswa || []).map(s => s.kelas).filter(Boolean))].sort();
    const kunciKelas = kelasUnik.join('\u0001');
    const datalist = document.getElementById('daftar-kelas-siswa');
    if (datalist && datalist.dataset.kelasKey !== kunciKelas) { datalist.innerHTML = kelasUnik.map(k => `<option value="${escapeHtml_(k)}">`).join(''); datalist.dataset.kelasKey = kunciKelas; }
    ['filter-kelas-siswa', 'filter-kelas-login'].forEach(id => {
      const select = document.getElementById(id);
      if (!select || select.dataset.kelasKey === kunciKelas) return; // daftar kelas sama: jangan tulis ulang (dropdown yang terbuka tidak menutup)
      select.dataset.kelasKey = kunciKelas;
      const nilaiSaatIni = select.value;
      select.innerHTML = '<option value="">Semua Kelas</option>' + kelasUnik.map(k => `<option value="${escapeHtml_(k)}">${escapeHtml_(k)}</option>`).join('');
      select.value = kelasUnik.includes(nilaiSaatIni) ? nilaiSaatIni : '';
    });
  },

  // Status login siswa (dibaca dari device_id & last_ping di sheet Siswa):
  //  'aktif' = ada perangkat tercatat & ping terakhir < 15 menit (sedang login)
  //  'idle'  = ada perangkat tercatat tetapi sudah > 15 menit tidak ping (tab ditutup tanpa Keluar)
  //  'belum' = tidak ada perangkat tercatat (belum login atau sudah Keluar)
  statusLoginSiswa_(s) {
    if (!s || !s.online) return 'belum';
    const t = s.lastPing ? new Date(s.lastPing).getTime() : NaN;
    if (isNaN(t)) return 'aktif';
    return (Date.now() - t) < 15 * 60 * 1000 ? 'aktif' : 'idle';
  },

  _barisSiswaHtml_(s) {
    const st = Guru.statusLoginSiswa_(s);
    const labelLogin = st === 'aktif' ? 'Sedang login' : (st === 'idle' ? 'Login, tidak aktif' : 'Belum login');
    const kelasBadge = st === 'belum' ? 'no' : 'ok';
    const salin = (nilai, jenis) => `<button type="button" class="btn-salin-token" title="Salin ${jenis.toLowerCase()}" aria-label="Salin ${jenis.toLowerCase()} ${escapeHtml_(s.nama)}" data-salin="${escapeHtml_(nilai)}" onclick="salinNilai(this, '${jenis}')"><i class="fa-regular fa-copy"></i></button>`;
    return `<tr>
        <td class="sw-foto"${s.fotoAda && !s.foto ? ` data-fid="${escapeHtml_(s.id)}"` : ''}>${typeof FotoProfil !== 'undefined' ? FotoProfil.miniGuru(s) : ''}</td>
        <td class="sw-user"><span class="sw-kode">${escapeHtml_(s.username)}</span>${salin(s.username, 'Username')}</td>
        <td class="sw-pass"><span class="sw-kode">${escapeHtml_(s.password)}</span>${salin(s.password, 'Password')}</td>
        <td class="sw-nama">${escapeHtml_(s.nama)}${s.wajibUjianJudul ? ` <span class="badge no" title="${s.wajibUjianTerkunci ? 'PERHATIAN: ujian ini sudah tidak bisa dibuka siswa (jadwal lewat/tidak aktif). Perpanjang jadwal, jadikan siswa peserta khusus, atau tekan Lepas Wajib.' : 'Siswa ini belum bisa mengikuti ujian yang lebih baru sebelum mengerjakan ujian tersebut'}"><i class="fa-solid ${s.wajibUjianTerkunci ? 'fa-triangle-exclamation' : 'fa-list-check'}"></i> Wajib kerjakan dulu: ${escapeHtml_(s.wajibUjianJudul)}${s.wajibUjianTerkunci ? ' (tidak bisa dibuka!)' : ''}</span>` : ''}${s.nonaktif ? ` <span class="badge no nn-lencana" title="${escapeHtml_(s.nonaktifAlasan || 'Akun dinonaktifkan sementara')}"><i class="fa-solid fa-user-slash"></i> Nonaktif</span>` : ''}</td>
        <td class="sw-nisn">${escapeHtml_(s.nisn || '')}</td>
        <td class="sw-kelas"><span class="sw-kelas-pil">${escapeHtml_(s.kelas)}</span></td>
        <td class="sw-status"><span class="badge sw-st sw-st-${st} ${kelasBadge}" title="${s.lastPing ? 'Aktif terakhir: ' + escapeHtml_(formatSudahBerapaLama(s.lastPing)) : 'Belum ada aktivitas tercatat'}">${labelLogin}</span>${s.online && s.lastPing ? `<div class="sw-waktu">${escapeHtml_(formatSudahBerapaLama(s.lastPing))}</div>` : ''}${s.blokir ? `<div class="sw-blokir-info"><span class="badge no sw-st sw-st-blokir ab-pemicu" role="button" tabindex="0" aria-label="Lihat alasan blokir ${escapeHtml_(s.nama)}" data-ab-alasan="${encodeURIComponent(s.blokirAlasan || '')}" data-ab-sejak="${encodeURIComponent(s.blokirSejak ? formatSudahBerapaLama(s.blokirSejak) : '')}"><i class="fa-solid fa-ban"></i> Diblokir</span></div>` : ''}</td>
        <td class="aksi">
          ${s.nonaktif
            ? `<button class="ok small" onclick="NonaktifSiswa.aktifkan('${s.id}')"><i class="fa-solid fa-user-check"></i> Aktifkan</button><button class="secondary small" onclick="NonaktifSiswa.ubahAlasan('${s.id}')"><i class="fa-solid fa-pen-to-square"></i> Alasan</button>`
            : (!s.pernahIkut ? `<button class="secondary small" onclick="NonaktifSiswa.nonaktifkan('${s.id}')" title="Belum pernah ikut ujian: nonaktifkan sementara"><i class="fa-solid fa-user-slash"></i> Nonaktifkan</button>` : '')}
          ${s.blokir
            ? `<button class="ok small" onclick="Guru.bukaBlokirSiswa('${s.id}')"><i class="fa-solid fa-lock-open"></i> Buka Blokir</button>`
            : `<button class="secondary small" onclick="Guru.blokirSiswa('${s.id}')"><i class="fa-solid fa-ban"></i> Blokir</button>`}
          ${s.wajibUjianJudul ? `<button class="secondary small" onclick="Guru.lepasWajibUjian('${s.id}')" title="Lepaskan kewajiban mengerjakan ujian tertunda"><i class="fa-solid fa-link-slash"></i> Lepas Wajib</button>` : ''}
          ${s.online ? `<button class="secondary small" onclick="Guru.resetDevice('${s.id}')"><i class="fa-solid fa-unlock-keyhole"></i> Lepas Kunci</button>` : ''}
          <button class="secondary small" onclick="Guru.bukaEditSiswa('${s.id}')"><i class="fa-solid fa-pen"></i> Ubah</button>
          ${!s.pernahIkut ? `<button class="secondary small ss-btn-sampah" onclick="SampahSiswa.satu('${s.id}')" title="Pindahkan ke Sampah (disembunyikan, bisa dikembalikan)"><i class="fa-solid fa-trash-can-arrow-up"></i> Sampah</button>` : ''}
          <button class="danger small" onclick="Guru.hapusSiswa('${s.id}')"><i class="fa-solid fa-trash-can"></i> Hapus</button>
        </td>
      </tr>`;
  },

  renderTabelSiswa() {
    const cont = document.getElementById('daftar-siswa');
    const filterKelas = document.getElementById('filter-kelas-siswa')?.value || '';
    const filterLogin = document.getElementById('filter-login-siswa')?.value || '';
    const kelompok = document.getElementById('kelompok-siswa')?.value || '';
    const semua = state.guru.daftarSiswa || [];
    const jmlBlokir = semua.filter(s => s.blokir).length;
    const saringBlokir = hanyaBlokir_('blokir-siswa', jmlBlokir);

    // Ringkasan jumlah per status login (menghitung siswa yang lolos Filter Kelas + pencarian, sebelum filter login)
    const dasar = semua.filter(s => cocokFilterSiswa_(s, 'filter-kelas-siswa', 'cari-siswa') && (!saringBlokir || s.blokir));
    const hit = { aktif: 0, idle: 0, belum: 0 };
    dasar.forEach(s => { hit[Guru.statusLoginSiswa_(s)]++; });
    const ring = document.getElementById('ringkas-login-siswa');
    const htmlRing = semua.length
      ? `<span class="sw-chip sw-chip-aktif"><i class="fs-ik fs-ik-hijau fa-solid fa-user-check" aria-hidden="true"></i><b>${hit.aktif}</b> sedang login</span><span class="sw-chip sw-chip-idle"><i class="fs-ik fs-ik-kuning fa-solid fa-user-clock" aria-hidden="true"></i><b>${hit.idle}</b> login, tidak aktif</span><span class="sw-chip sw-chip-belum"><i class="fs-ik fs-ik-abu fa-solid fa-user-slash" aria-hidden="true"></i><b>${hit.belum}</b> belum login</span><span class="sw-chip sw-chip-total"><i class="fs-ik fs-ik-emas fa-solid fa-users" aria-hidden="true"></i>dari <b>${dasar.length}</b> siswa</span>`
      : '';
    if (ring && ring._htmlTerakhir !== htmlRing) { ring._htmlTerakhir = htmlRing; ring.innerHTML = htmlRing; }

    const lolosLogin = (s) => {
      const st = Guru.statusLoginSiswa_(s);
      if (!filterLogin) return true;
      if (filterLogin === 'login') return st !== 'belum';
      return st === filterLogin;
    };
    const data = dasar.filter(lolosLogin);
    const ketFilter = [saringBlokir ? 'hanya akun diblokir' : '', { aktif: 'sedang login', idle: 'login tidak aktif', login: 'sudah login', belum: 'belum login' }[filterLogin] || ''].filter(Boolean).join(', ');
    tampilkanInfoFilter_('cari-siswa-info', data.length, semua.length, ketFilter);
    if (semua.length === 0) { cont.innerHTML = '<p class="subtitle">Belum ada data siswa.</p>'; return; }
    if (saringBlokir && data.length === 0 && !filterLogin) { cont.innerHTML = '<p class="subtitle">Tidak ada akun siswa yang diblokir' + (filterKelas ? ` di kelas "${escapeHtml_(filterKelas)}"` : '') + '.</p>'; return; }
    if (data.length === 0) { cont.innerHTML = `<p class="subtitle">Tidak ada siswa yang cocok${filterKelas ? ` di kelas "${escapeHtml_(filterKelas)}"` : ''}${filterLogin ? ' dengan status login yang dipilih' : ' dengan pencarian ini'}.</p>`; return; }

    const urutNama = (a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { sensitivity: 'base' });
    const urutKelas = (a, b) => String(a || '').localeCompare(String(b || ''), 'id', { numeric: true });
    const LABEL = { aktif: '<i class="sw-dot sw-dot-aktif"></i>Sedang login', idle: '<i class="sw-dot sw-dot-idle"></i>Login, tidak aktif', belum: '<i class="sw-dot sw-dot-belum"></i>Belum login / sudah keluar' };
    const urutStatus = ['aktif', 'idle', 'belum'];
    const NKOL = 8;
    const barisGrup = (teks, jml, tingkat) => `<tr class="grup-siswa grup-t${tingkat}"><td colspan="${NKOL}"><span class="sw-grup-teks">${teks}</span> <span class="sw-grup-jml">${jml} siswa</span></td></tr>`;

    let isi = '';
    if (kelompok === 'login') {
      urutStatus.forEach(st => {
        const g = data.filter(s => Guru.statusLoginSiswa_(s) === st).sort(urutNama);
        if (g.length) isi += barisGrup(LABEL[st], g.length, 1) + g.map(Guru._barisSiswaHtml_).join('');
      });
    } else if (kelompok === 'kelas' || kelompok === 'kelas-login') {
      const kelasList = [...new Set(data.map(s => String(s.kelas || '').trim()))].sort(urutKelas);
      kelasList.forEach(k => {
        const g = data.filter(s => String(s.kelas || '').trim() === k);
        const h = { aktif: 0, idle: 0 }; g.forEach(s => { const st = Guru.statusLoginSiswa_(s); if (st !== 'belum') h[st]++; });
        const ket = `Kelas ${escapeHtml_(k || '(tanpa kelas)')}<span class="sw-grup-sub"><i class="sw-dot sw-dot-aktif"></i>${h.aktif} aktif<i class="sw-dot sw-dot-idle"></i>${h.idle} tidak aktif</span>`;
        isi += barisGrup(ket, g.length, 1);
        if (kelompok === 'kelas-login') {
          urutStatus.forEach(st => {
            const gg = g.filter(s => Guru.statusLoginSiswa_(s) === st).sort(urutNama);
            if (gg.length) isi += barisGrup(LABEL[st], gg.length, 2) + gg.map(Guru._barisSiswaHtml_).join('');
          });
        } else {
          isi += g.slice().sort(urutNama).map(Guru._barisSiswaHtml_).join('');
        }
      });
    } else {
      isi = data.map(Guru._barisSiswaHtml_).join('');
    }

    const htmlTabel = (jmlBlokir ? `<p class="subtitle sw-info-blokir"><i class="fa-solid fa-ban"></i> <strong>${jmlBlokir}</strong> akun siswa sedang diblokir (tidak bisa mengikuti kuis).</p>` : '') +
      `<div class="sw-tabel-bungkus"><table class="ledger"><thead><tr><th>Foto</th><th>Username</th><th>Password</th><th>Nama</th><th>NISN</th><th>Kelas</th><th>Status Login</th><th></th></tr></thead><tbody>` +
      isi + `</tbody></table></div>`;
    // Isi sama dengan yang sedang tampil (dan tabelnya masih ada): jangan digambar ulang -> tanpa kedip & posisi gulir tetap.
    if (cont._htmlTerakhir === htmlTabel && cont.querySelector('table.ledger')) return;
    cont._htmlTerakhir = htmlTabel;
    cont.innerHTML = htmlTabel;
    Guru.pasangFotoTunda_();      // v43z470
  },

  bukaEditSiswa(id) {
    const siswa = state.guru.daftarSiswa.find(s => s.id === id);
    if (siswa) UI.bukaModalSiswa(siswa);
  },

  // ---------------- AKUN SAYA ----------------
  muatFormAkun() {
    document.getElementById('akun-nama').value = state.user.nama || '';
    document.getElementById('akun-username').value = state.user.username || '';
    document.getElementById('akun-password-lama').value = '';
    document.getElementById('akun-password-baru').value = '';
    document.getElementById('akun-password-baru2').value = '';
  },

  async simpanAkun() {
    const nama = document.getElementById('akun-nama').value.trim();
    const username = document.getElementById('akun-username').value.trim();
    const passwordLama = document.getElementById('akun-password-lama').value;
    const passwordBaru = document.getElementById('akun-password-baru').value;
    const passwordBaru2 = document.getElementById('akun-password-baru2').value;

    if (!nama || !username) { toast('Nama dan username tidak boleh kosong.', 'error'); return; }
    if (!passwordLama) { toast('Masukkan password saat ini untuk konfirmasi.', 'error'); return; }
    if (passwordBaru && passwordBaru !== passwordBaru2) { toast('Konfirmasi password baru tidak cocok.', 'error'); return; }

    const res = await api('updateAkunGuru', {
      guruId: state.user.id, passwordLama, username, password: passwordBaru, nama
    });
    if (res.ok) {
      state.user.nama = res.user.nama;
      state.user.username = res.user.username;
      document.getElementById('guru-nama-label').textContent = res.user.nama; const gbn = document.getElementById('guru-band-nama'); if (gbn) gbn.textContent = res.user.nama;
      toast('Akun berhasil diperbarui.' + (passwordBaru ? ' Silakan gunakan password baru saat login berikutnya.' : ''), 'success');
      Guru.muatFormAkun();
    } else {
      toast('Gagal menyimpan: ' + res.error, 'error');
    }
  },

  async simpanSiswaEdit() {
    const siswa = {
      id: document.getElementById('siswa-edit-id').value,
      username: document.getElementById('siswa-edit-username').value.trim(),
      password: document.getElementById('siswa-edit-password').value.trim(),
      nama: document.getElementById('siswa-edit-nama').value.trim(),
      kelas: document.getElementById('siswa-edit-kelas').value.trim(),
      nisn: document.getElementById('siswa-edit-nisn').value.trim(),
      jenis_kelamin: document.getElementById('siswa-edit-jk').value,
      tempat_lahir: document.getElementById('siswa-edit-tempat').value.trim(),
      tanggal_lahir: Anbk.isoTgl(document.getElementById('siswa-edit-tgl').value)
    };
    if (!siswa.username || !siswa.password || !siswa.nama) { toast('Username, password, dan nama wajib diisi.', 'error'); return; }
    const res = await api('updateSiswa', { siswa: JSON.stringify(siswa) });
    if (res.ok) { toast('Data siswa diperbarui.', 'success'); UI.tutupModal('modal-siswa'); Guru.muatDaftarSiswa(); }
    else toast('Gagal menyimpan: ' + res.error, 'error');
  },

  async hapusSiswa(id) {
    const siswaHapus = (state.guru.daftarSiswa || []).find(x => x.id === id);
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Siswa?', tipe: 'danger', ikon: 'fa-user-xmark',
      pesan: siswaHapus ? `Akun **${siswaHapus.nama}** akan dihapus dan tidak bisa login lagi.` : 'Akun siswa ini akan dihapus dan tidak bisa login lagi.',
      rincian: siswaHapus ? [['Username', siswaHapus.username], ['Kelas', siswaHapus.kelas]] : [],
      teksYa: 'Ya, Hapus Siswa'
    }))) return;
    const res = await api('hapusSiswa', { id });
    if (res.ok) { toast('Siswa dihapus.', 'success'); Guru.muatDaftarSiswa(); }
    else toast('Gagal menghapus: ' + res.error, 'error');
  },

  // ---------------- BLOKIR AKUN SISWA ----------------
  // Hukuman bagi siswa yang tidak serius/asal mengerjakan kuis: selama diblokir, siswa itu tidak
  // bisa mengikuti ujian apa pun (teman sekelasnya tetap bisa). Buka blokir = bisa mengerjakan lagi.
  async blokirSiswa(siswaId) {
    const s = (state.guru.daftarSiswa || []).find(x => x.id === siswaId);
    if (!s) return;
    const alasan = await Dialog.input({
      judul: 'Blokir Akun Siswa', tipe: 'danger', ikon: 'fa-user-lock',
      pesan: `Akun **${s.nama}** tidak akan bisa mengikuti kuis selama diblokir. Teman sekelasnya tetap bisa mengerjakan.`,
      rincian: [['Siswa', s.nama], ['Kelas', s.kelas]],
      label: 'Alasan blokir (pilih salah satu atau ketik sendiri — tampil di pop up siswa)', nilai: 'Tidak serius mengerjakan soal kuis', multiline: true,
      chips: ['Tidak serius mengerjakan soal kuis', 'Menjawab asal-asalan', 'Melanggar tata tertib ujian', 'Mencoba berbuat curang', 'Mengganggu teman saat ujian'],
      teksYa: 'Blokir Akun'
    });
    if (alasan === null) return; // dibatalkan
    const res = await api('blokirSiswa', { siswaId, aktif: true, alasan: alasan.trim() });
    if (res.ok) { toast(`Akun ${s.nama} diblokir.`, 'success'); Guru.muatDaftarSiswa(); }
    else toast('Gagal memblokir: ' + res.error, 'error');
  },

  async lepasWajibUjian(siswaId) {
    const s = (state.guru.daftarSiswa || []).find(x => x.id === siswaId);
    if (!s) return;
    if (!(await Dialog.konfirmasi({
      judul: 'Lepas Kewajiban Ujian?', tipe: 'warning', ikon: 'fa-link-slash',
      pesan: `**${s.nama}** tidak lagi wajib mengerjakan ujian sebelumnya dan bisa langsung mengikuti ujian yang lebih baru.`,
      rincian: [['Siswa', s.nama], ['Kelas', s.kelas], ['Ujian tertunda', s.wajibUjianJudul || '']],
      teksYa: 'Ya, Lepas Kewajiban'
    }))) return;
    const res = await api('lepasWajibUjian', { siswaId });
    if (res.ok) { toast('Kewajiban ujian dilepas.', 'success'); Guru.muatDaftarSiswa(); }
    else toast('Gagal: ' + res.error, 'error');
  },

  async bukaBlokirSiswa(siswaId) {
    const s = (state.guru.daftarSiswa || []).find(x => x.id === siswaId);
    if (!s) return;
    if (!(await Dialog.konfirmasi({
      judul: 'Buka Blokir Akun?', tipe: 'success', ikon: 'fa-lock-open',
      pesan: `Blokir akun **${s.nama}** akan dibuka. Siswa ini bisa mengikuti kuis lagi.`,
      rincian: [['Siswa', s.nama], ['Kelas', s.kelas], ['Alasan blokir', s.blokirAlasan || ''], ['Diblokir', s.blokirSejak ? formatSudahBerapaLama(s.blokirSejak) : '']].concat(s.blokirUjianJudul ? [['Wajib dikerjakan dulu', s.blokirUjianJudul + ' (siswa tidak bisa ikut ujian yang lebih baru sebelum ini dikerjakan; pastikan jadwal ujian ini masih terbuka untuknya)']] : []),
      teksYa: 'Ya, Buka Blokir'
    }))) return;
    const res = await api('blokirSiswa', { siswaId, aktif: false });
    if (res.ok) { toast(`Blokir akun ${s.nama} dibuka.`, 'success'); Guru.muatDaftarSiswa(); }
    else toast('Gagal membuka blokir: ' + res.error, 'error');
  },

  // Blokir semua siswa (sesuai Filter Kelas) yang tidak pernah memulai ujian apa pun.
  async blokirTidakIkut() {
    const kelas = document.getElementById('filter-kelas-siswa')?.value || '';
    const label = kelas ? `kelas ${kelas}` : 'semua kelas';
    const tombol = document.getElementById('btn-blokir-tidak-ikut');
    if (tombol) { if (tombol.disabled) return; tombol.disabled = true; }
    try {
      const cek = await api('blokirTidakIkut', { kelas });
      if (!cek.ok) { toast(pesanGagalMassal_(cek.error), 'error'); return; }
      if (!cek.data.length) {
        await Dialog.info({ judul: 'Tidak Ada yang Diblokir', tipe: 'info', pesan: `Di **${label}** tidak ada siswa (yang belum diblokir) yang belum pernah mengikuti ujian.` });
        return;
      }
      const alasanMassal = await Dialog.input({
        judul: 'Blokir Siswa Tidak Ikut Ujian?', tipe: 'danger', ikon: 'fa-user-lock',
        pesan: `**${cek.data.length} siswa** di ${label} belum pernah memulai ujian apa pun. Akun mereka akan diblokir dan tidak bisa mengikuti ujian sampai blokirnya dibuka.`,
        daftar: cek.data.map(s => `${s.nama} (${s.kelas || '-'})`).sort((a, b) => a.localeCompare(b, 'id')),
        label: 'Alasan blokir (pilih salah satu atau ketik sendiri — tampil di pop up siswa)',
        nilai: ALASAN_TIDAK_IKUT, multiline: true,
        chips: [ALASAN_TIDAK_IKUT, 'Tidak mengikuti ujian yang dijadwalkan', 'Tidak hadir pada hari pelaksanaan ujian', 'Tidak login selama masa ujian'],
        teksYa: `Blokir ${cek.data.length} Akun`
      });
      if (alasanMassal === null) return; // dibatalkan
      const res = await api('blokirTidakIkut', { kelas, alasan: String(alasanMassal).trim() || ALASAN_TIDAK_IKUT, siswaIds: JSON.stringify(cek.data.map(s => s.id)) });
      if (res.ok) { toast(`${res.count} akun siswa diblokir.`, 'success'); Guru.muatDaftarSiswa(); }
      else toast(pesanGagalMassal_(res.error), 'error');
    } finally { if (tombol) tombol.disabled = false; }
  },

  // Buka lagi hanya blokir yang dibuat oleh blokirTidakIkut (dikenali dari penanda blokirMassal, atau alasan bawaan untuk data lama).
  async bukaBlokirTidakIkut() {
    const kelas = document.getElementById('filter-kelas-siswa')?.value || '';
    const label = kelas ? `kelas ${kelas}` : 'semua kelas';
    const tombol = document.getElementById('btn-buka-blokir-tidak-ikut');
    if (tombol) { if (tombol.disabled) return; tombol.disabled = true; }
    try {
      const daftar = await api('getDaftarSiswa', { tanpaFoto: true });
      if (!daftar.ok) { toast('Gagal memuat data siswa: ' + daftar.error, 'error'); return; }
      const target = daftar.data.filter(s => s.blokir && (s.blokirMassal || s.blokirAlasan === ALASAN_TIDAK_IKUT) && (!kelas || String(s.kelas || '').trim() === kelas.trim()));
      if (!target.length) {
        await Dialog.info({ judul: 'Tidak Ada Blokir untuk Dibuka', tipe: 'info', pesan: `Di **${label}** tidak ada akun yang diblokir oleh tombol Blokir Tidak Ikut Ujian.` });
        return;
      }
      if (!(await Dialog.konfirmasi({
        judul: 'Buka Blokir Massal?', tipe: 'success', ikon: 'fa-lock-open',
        pesan: `Blokir **${target.length} akun** di ${label} akan dibuka. Blokir satuan (manual) tidak ikut dibuka.`,
        daftar: target.map(s => `${s.nama} (${s.kelas || '-'})`).sort((a, b) => a.localeCompare(b, 'id')),
        teksYa: `Buka ${target.length} Blokir`
      }))) return;
      const res = await api('bukaBlokirTidakIkut', { siswaIds: JSON.stringify(target.map(s => s.id)) });
      if (res.ok) { toast(`Blokir ${res.count} akun dibuka.`, 'success'); Guru.muatDaftarSiswa(); }
      else toast(pesanGagalMassal_(res.error), 'error');
    } finally { if (tombol) tombol.disabled = false; }
  },

  async resetDevice(siswaId) {
    const res = await api('resetDevice', { siswaId });
    if (res.ok) { toast('Kunci perangkat dilepas.', 'success'); Guru.muatDaftarSiswa(); Guru.renderTabelStatusLogin(); }
  },

  // Lepas perangkat SEMUA siswa di satu kelas sekali klik (kelas diambil dari
  // dropdown Filter Kelas pada tab yang sedang dibuka; kosong = semua kelas).
  async resetDeviceKelas(sumberFilterId) {
    const kelas = document.getElementById(sumberFilterId)?.value || '';
    const semua = state.guru.daftarSiswa || [];
    const target = kelas ? semua.filter(s => s.kelas === kelas) : semua;
    const terkunci = target.filter(s => s.online).length;
    if (target.length === 0) { toast('Tidak ada siswa untuk dilepas.', 'error'); return; }
    if (terkunci === 0) { toast(kelas ? `Tidak ada perangkat yang terkunci di kelas ${kelas}.` : 'Tidak ada perangkat yang terkunci.', 'info'); return; }
    const label = kelas ? `kelas "${kelas}"` : 'SEMUA KELAS';
    if (!(await Dialog.konfirmasi({
      judul: 'Lepas Kunci Perangkat?', tipe: 'warning', ikon: 'fa-unlock-keyhole',
      pesan: `Perangkat **${terkunci} siswa** yang sedang terkunci di ${kelas ? 'kelas **' + kelas + '**' : '**semua kelas**'} akan dilepas.\n\nSiswa bisa login lagi dari perangkat mana pun.`,
      teksYa: 'Ya, Lepas Kunci'
    }))) return;
    const res = await api('resetDeviceKelas', { kelas });
    if (res.ok) {
      toast(`Perangkat ${res.count} siswa di ${label} berhasil dilepas.`, 'success');
      Guru.muatDaftarSiswa(); Guru.muatStatusLogin();
    } else toast('Gagal melepas perangkat: ' + res.error, 'error');
  },

  // ---------------- PENGATURAN KUNCI PERANGKAT (tombol Aktif / Tidak Aktif) ----------------
  // Aktif (default): perilaku lama, satu akun siswa terkunci ke satu perangkat.
  // Tidak Aktif: siswa boleh login/lanjut dari perangkat mana pun tanpa ditolak
  // atau diputus sesi (lihat pengecekan lockAktif di 'login'/'ping' & Code.gs).
  async muatPengaturanLockDevice() {
    const res = await api('getPengaturanLock', {});
    Guru.renderPengaturanLockDevice(res.ok ? res.aktif !== false : true);
  },

  renderPengaturanLockDevice(aktif) {
    const btnAktif = document.getElementById('btn-lock-aktif');
    const btnNonaktif = document.getElementById('btn-lock-nonaktif');
    const teks = document.getElementById('lock-device-status-text');
    if (btnAktif) btnAktif.classList.toggle('active', !!aktif);
    if (btnNonaktif) btnNonaktif.classList.toggle('active', !aktif);
    if (teks) teks.innerHTML = aktif
      ? '<span class="badge ok sl-lock-badge"><i class="fa-solid fa-lock"></i> Aktif</span><span>tiap akun siswa terkunci ke satu perangkat saat login/ujian.</span>'
      : '<span class="badge no sl-lock-badge"><i class="fa-solid fa-lock-open"></i> Tidak Aktif</span><span>siswa boleh login dari perangkat mana pun, tidak ada yang terkunci.</span>';
  },

  async setPengaturanLockDevice(aktif) {
    Guru.renderPengaturanLockDevice(aktif); // tampilkan langsung, tak perlu tunggu server
    const res = await api('simpanPengaturanLock', { aktif });
    if (res.ok) {
      toast(aktif ? 'Kunci perangkat diaktifkan.' : 'Kunci perangkat dinonaktifkan.', 'success');
    } else {
      toast('Gagal menyimpan pengaturan: ' + res.error, 'error');
      Guru.muatPengaturanLockDevice(); // gagal -> tarik ulang status asli dari server
    }
  },

  // ---------------- STATUS LOGIN (device lock per akun siswa) ----------------
  // Satu akun siswa hanya boleh login di SATU perangkat pada satu waktu (lihat
  // 'login'/'ping' di Code.gs & LocalBackend: device_id dicatat saat login, dan
  // login dari perangkat lain ditolak selama masih ada heartbeat < 15 menit
  // terakhir). Tab ini menampilkan status itu secara eksplisit per akun (device
  // ID yang sedang memegang kunci + kapan terakhir aktif), supaya guru tidak
  // perlu menebak dari tab Data Siswa -- dan bisa "Buka Kunci Akun" di sini kalau
  // siswa perlu pindah HP/komputer.
  async muatStatusLogin(opsi) {
    const senyap = !!(opsi && opsi.senyap === true); // true = penarikan otomatis berkala
    const res = await Guru.tarikDaftarSiswa_(senyap);
    const cont = document.getElementById('tabel-status-login');
    if (!res.ok) {
      // penarikan otomatis yang gagal sesaat: biarkan tabel yang sedang tampil
      if (senyap && (state.guru.daftarSiswa || []).length) return false;
      return gagalMuat_(cont, 'Gagal memuat.');
    }
    state.guru.daftarSiswa = res.data;
    Guru.perbaruiDaftarKelas();
    Guru.renderTabelStatusLogin();
    return true;
  },

  renderTabelStatusLogin() {
    const cont = document.getElementById('tabel-status-login');
    if (!cont) return;
    const filterKelas = document.getElementById('filter-kelas-login')?.value || '';
    const semua = state.guru.daftarSiswa || [];
    const data = semua.filter(s => cocokFilterSiswa_(s, 'filter-kelas-login', 'cari-login'));
    tampilkanInfoFilter_('cari-login-info', data.length, semua.length);
    if (semua.length === 0) { cont.innerHTML = '<p class="subtitle">Belum ada data siswa.</p>'; return; }
    if (data.length === 0) { cont.innerHTML = `<p class="subtitle">Tidak ada siswa yang cocok${filterKelas ? ` di kelas "${escapeHtml_(filterKelas)}"` : ''} dengan pencarian ini.</p>`; return; }
    const htmlLogin = `<div class="sw-tabel-bungkus"><table class="ledger"><thead><tr><th>Nama</th><th>Kelas</th><th>Username</th><th>Status</th><th>Device ID Terkunci</th><th>Terakhir Aktif</th><th></th></tr></thead><tbody>` +
      data.map(s => `<tr>
        <td class="sw-nama">${escapeHtml_(s.nama)}</td><td class="sw-kelas"><span class="sw-kelas-pil">${escapeHtml_(s.kelas)}</span></td><td class="sw-user"><span class="sw-kode">${escapeHtml_(s.username)}</span></td>
        <td class="sw-status"><span class="badge sl-st ${s.online ? 'sl-kunci' : 'sl-bebas'}"><i class="fa-solid ${s.online ? 'fa-lock' : 'fa-lock-open'}"></i> ${s.online ? 'Terkunci' : 'Bebas'}</span></td>
        <td class="sl-device">${s.deviceId ? `<span class="sl-device-id">${escapeHtml_(s.deviceId)}</span>` : '<span class="sl-kosong">-</span>'}</td>
        <td class="sl-waktu">${s.lastPing ? formatSudahBerapaLama(s.lastPing) : '<span class="sl-kosong">-</span>'}</td>
        <td class="aksi">${s.online ? `<button class="secondary small sl-buka" onclick="Guru.resetDevice('${s.id}')"><i class="fa-solid fa-unlock-keyhole"></i> Buka Kunci Akun</button>` : ''}</td>
      </tr>`).join('') + `</tbody></table></div>
      <p class="subtitle sl-catatan"><i class="fa-solid fa-circle-info"></i><span>
        Satu akun siswa hanya bisa dipakai di satu perangkat (HP/komputer) dalam satu waktu, ditandai lewat
        <strong>Device ID</strong> di atas. Kalau siswa perlu pindah ke perangkat lain (HP rusak, ganti komputer,
        dsb.) sementara statusnya masih "Terkunci", klik <strong>"Buka Kunci Akun"</strong> di baris siswa
        tersebut agar ia bisa login dari perangkat yang baru.
      </span></p>`;
    // Isi sama dengan yang sedang tampil (dan tabelnya masih ada): jangan digambar ulang -> tanpa kedip & posisi gulir tetap.
    if (cont._htmlTerakhir === htmlLogin && cont.querySelector('table.ledger')) return;
    cont._htmlTerakhir = htmlLogin;
    cont.innerHTML = htmlLogin;
  },

  async tambahSiswaManual() {
    return jalankanDenganTombolSibuk('btn-tambah-siswa-manual', 'Menyimpan...', async () => {
      const nama = document.getElementById('siswa-manual-nama').value.trim();
      if (!nama) { toast('Nama wajib diisi.', 'error'); return; }
      const usernameManual = document.getElementById('siswa-manual-username').value.trim();
      const username = usernameManual || buatUsernameDariNama(nama, (state.guru.daftarSiswa || []).map(s => s.username));
      const password = document.getElementById('siswa-manual-password').value.trim() || buatPasswordAcak();
      const kelas = document.getElementById('siswa-manual-kelas').value.trim();
      const res = await api('importSiswa', { siswaList: JSON.stringify([{ username, password, nama, kelas, nisn: document.getElementById('siswa-manual-nisn').value.trim(), jenis_kelamin: document.getElementById('siswa-manual-jk').value, tempat_lahir: document.getElementById('siswa-manual-tempat').value.trim(), tanggal_lahir: Anbk.isoTgl(document.getElementById('siswa-manual-tgl').value) }]) });
      if (res.ok) {
        toast('Siswa "' + nama + '" berhasil ditambahkan (username: ' + username + ', password: ' + password + ').', 'success');
        ['siswa-manual-username', 'siswa-manual-password', 'siswa-manual-nama', 'siswa-manual-nisn', 'siswa-manual-tempat', 'siswa-manual-tgl'].forEach(id => document.getElementById(id).value = '');
        Guru.muatDaftarSiswa();
      } else toast('Gagal menambahkan siswa: ' + res.error, 'error');
    });
  },

  generateUsernameManual() {
    document.getElementById('siswa-manual-username').value = buatUsernameDariNama('', (state.guru.daftarSiswa || []).map(s => s.username));
  },

  generateUsernameEdit() {
    const nama = document.getElementById('siswa-edit-nama').value.trim();
    const idSaatIni = document.getElementById('siswa-edit-id').value;
    const terpakai = (state.guru.daftarSiswa || []).filter(s => s.id !== idSaatIni).map(s => s.username);
    document.getElementById('siswa-edit-username').value = buatUsernameDariNama(nama, terpakai);
  },

  generatePasswordManual() {
    document.getElementById('siswa-manual-password').value = buatPasswordAcak();
  },

  generatePasswordEdit() {
    document.getElementById('siswa-edit-password').value = buatPasswordAcak();
  },

  // Unduh username & password siswa (.xlsx), SATU SHEET PER KELAS (siap dicetak/dibagikan
  // ke wali kelas). Memakai Filter Kelas yang sedang dipilih: pilih satu kelas -> hanya
  // kelas itu; "Semua Kelas" -> semua kelas, masing-masing di sheet sendiri.
  async unduhAkunSiswa() {
    const semua = state.guru.daftarSiswa || [];
    if (semua.length === 0) { toast('Belum ada data siswa untuk diunduh.', 'error'); return; }
    try { await muatPustaka_('xlsx'); } catch (e) { toast(e.message, 'error'); return; }
    const filterKelas = document.getElementById('filter-kelas-siswa')?.value || '';
    const data = filterKelas ? semua.filter(s => s.kelas === filterKelas) : semua;
    if (data.length === 0) { toast('Tidak ada siswa di kelas ini.', 'error'); return; }
    const perKelas = {};
    data.forEach(s => { const k = String(s.kelas || 'Tanpa Kelas'); (perKelas[k] = perKelas[k] || []).push(s); });
    const wb = XLSX.utils.book_new();
    const namaTerpakai = new Set();
    Object.keys(perKelas).sort((a, b) => a.localeCompare(b, 'id', { numeric: true })).forEach(kelas => {
      const baris = perKelas[kelas].slice().sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
      const aoa = [['No', 'Nama', 'Kelas', 'Username', 'Password']]
        .concat(baris.map((s, i) => [i + 1, String(s.nama || ''), String(s.kelas || ''), String(s.username || ''), String(s.password || '')]));
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [{ wch: 5 }, { wch: 32 }, { wch: 10 }, { wch: 20 }, { wch: 18 }];
      // Nama sheet: maks 31 karakter, tanpa []:*?/\ dan harus unik.
      let nama = kelas.replace(/[\[\]:*?\/\\]/g, '-').trim().slice(0, 31) || 'Kelas';
      let n = 2, calon = nama;
      while (namaTerpakai.has(calon.toLowerCase())) { calon = nama.slice(0, 28) + '-' + (n++); }
      namaTerpakai.add(calon.toLowerCase());
      XLSX.utils.book_append_sheet(wb, ws, calon);
    });
    const labelKelas = filterKelas ? filterKelas.replace(/[^\w\-]+/g, '_') : 'semua-kelas';
    XLSX.writeFile(wb, `akun-siswa-${labelKelas}.xlsx`);
    toast(`Akun ${data.length} siswa (${Object.keys(perKelas).length} kelas) berhasil diunduh.`, 'success');
  },

  unduhTemplateSiswa() {
    unduhXlsx('template-data-siswa.xlsx', ['nama', 'kelas', 'username', 'password'], [
      ['Ahmad Fauzi', '9A', 'ahmad01', 'rahasia123'],
      ['Siti Amara', '9A', 'siti01', ''],
      ['Budi Santoso', '9A', '', '']
    ]);
  },

  // Kolom username & password boleh kosong per baris — keduanya dibuatkan otomatis
  // (username dari nama, dihindarkan tabrakan dgn yang sudah dipakai di dalam file
  // ini maupun yang sudah ada di server; password acak seperti sebelumnya).
  importSiswaDariFile(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const kelasOverride = document.getElementById('siswa-import-kelas').value.trim();
    const reader = new FileReader();
    reader.onload = async (e) => {
      try { await muatPustaka_('xlsx'); } catch (err) { toast(err.message, 'error'); ev.target.value = ''; return; }
      const wb = XLSX.read(e.target.result, { type: 'binary' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }).slice(1);
      let jumlahPasswordDibuat = 0, jumlahUsernameDibuat = 0;
      const terpakai = (state.guru.daftarSiswa || []).map(s => s.username);
      const siswaList = rows.filter(r => r.length && r[0]).map(r => {
        const password = String(r[3] || '').trim() || (() => { jumlahPasswordDibuat++; return buatPasswordAcak(); })();
        const nama = String(r[0] || '').trim();
        let username = String(r[2] || '').trim();
        if (!username) {
          username = buatUsernameDariNama(nama, terpakai);
          terpakai.push(username); // supaya baris berikutnya di file yang sama tidak tabrakan
          jumlahUsernameDibuat++;
        }
        return {
          nama,
          kelas: kelasOverride || String(r[1] || '').trim(),
          username,
          password
        };
      });
      if (siswaList.length === 0) { toast('Tidak ada baris valid.', 'error'); return; }
      const res = await api('importSiswa', { siswaList: JSON.stringify(siswaList) });
      if (res.ok) {
        let pesan = res.count + ' siswa berhasil diimpor' + (kelasOverride ? ' ke kelas ' + kelasOverride : '') + '.';
        if (jumlahUsernameDibuat > 0) pesan += ' ' + jumlahUsernameDibuat + ' username dibuatkan otomatis (format TP + 13 angka).';
        if (jumlahPasswordDibuat > 0) pesan += ' ' + jumlahPasswordDibuat + ' password dibuatkan otomatis (6 angka + *, lihat tabel di bawah).';
        toast(pesan, 'success');
        document.getElementById('siswa-import-kelas').value = '';
        Guru.muatDaftarSiswa();
      } else toast('Gagal impor: ' + res.error, 'error');
      ev.target.value = '';
    };
    reader.readAsBinaryString(file);
  },

  async hapusKelas() {
    const select = document.getElementById('filter-kelas-siswa');
    const kelas = select.value;
    if (!kelas) { toast('Pilih dulu kelas yang mau dihapus lewat dropdown Filter Kelas.', 'error'); return; }
    const jumlah = (state.guru.daftarSiswa || []).filter(s => s.kelas === kelas).length;
    if (!(await Dialog.konfirmasi({
      judul: 'Hapus Seluruh Kelas?', tipe: 'danger', ikon: 'fa-users-slash',
      pesan: `**${jumlah} siswa** di kelas **${kelas}** akan dihapus dan tidak bisa login lagi.\n\nTindakan ini tidak bisa dibatalkan.`,
      ketik: 'HAPUS', teksYa: 'Hapus Kelas'
    }))) return;
    const res = await api('hapusKelas', { kelas });
    if (res.ok) { toast(`Kelas "${kelas}" dihapus (${res.count} siswa).`, 'success'); Guru.muatDaftarSiswa(); }
    else toast('Gagal menghapus kelas: ' + res.error, 'error');
  },

  // Pembahasan hanya bermakna bila detail jawaban aktif -> nonaktifkan kotaknya saat detail dimatikan.
  sinkronDetailPembahasan() {
    const d = document.getElementById('ujian-tampil-detail'), p = document.getElementById('ujian-tampil-pembahasan');
    if (!d || !p) return;
    p.disabled = !d.checked;
    p.parentNode.style.opacity = d.checked ? '' : '.5';
    const u = document.getElementById('ujian-unduh-pdf'); // PDF pembahasan juga hanya bermakna bila detail jawaban aktif
    if (u) { u.disabled = !d.checked; u.parentNode.style.opacity = d.checked ? '' : '.5'; }
  },

  // ---------------- BANK SOAL: TEMPLATE ----------------
  // Kolom sama persis dgn template Word (lihat Guru.unduhTemplateSoalDocx &
  // barisTabelJadiSoal_) supaya guru cukup belajar 1 format saja utk kedua jenis
  // file. Baris pertama sheet = header (dibaca berdasarkan nama, bebas urutan).
  unduhTemplateSoal() {
    unduhXlsx('Template_Import_Soal_CBT.xlsx',
      ['Kategori', 'Topik', 'Tipe', 'Pertanyaan', 'Gambar', 'Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E', 'Kunci', 'Bobot', 'Kesulitan', 'Pembahasan'],
      [
        ['', 'Sejarah Indonesia', 'PG', 'Siapakah Presiden Indonesia pada tahun 1999?', '', 'Soekarno', 'Soeharto', 'B. J. Habibi', 'Abdurrahman Wahid', '', 'C', '10', 'Sedang', 'Contoh pembahasan: tulis alasan jawaban yang benar dan penjelasan singkatnya di sini.'],
        ['', 'Biologi', 'PGK', 'Manakah yang termasuk hewan mamalia? (kunci boleh lebih dari 1, pisah koma)', '', 'Paus', 'Ular', 'Kelelawar', 'Buaya', '', 'A,C', '10', 'Sedang', ''],
        ['', 'Geografi', 'BS', 'Indonesia terletak di antara dua benua, yaitu Asia dan Australia.', '', 'Benar', 'Salah', '', '', '', 'Benar', '5', 'Mudah', ''],
        ['', 'Biologi', 'Essay', 'Jelaskan proses terjadinya fotosintesis pada tumbuhan.', '', '', '', '', '', '', 'fotosintesis, klorofil, karbon dioksida', '15', 'Sedang', ''],
        ['', 'Geografi', 'Jodohkan', 'Jodohkan negara dengan ibu kotanya.', '', 'Indonesia = Jakarta', 'Jepang = Tokyo', 'Prancis = Paris', '', '', '', '10', 'Sedang', ''],
        ['', 'Matematika', 'Kategori', 'Diketahui x = 4 dan y = 3. Tentukan Benar atau Salah untuk setiap pernyataan berikut!', '', 'x + y = 7 | Benar', 'x × y = 12 | Benar', 'x - y = 2 | Salah', '2x + y = 10 | Salah', '', '', '10', 'Sedang', ''],
        ['', '', '', '(tambahkan baris baru di bawah sini, ikuti pola di atas)', '', '', '', '', '', '', '', '', '', '']
      ]);
  },

  // ---------------- TEMA & TAMPILAN ----------------
  _ui: null, _mode: 'light', _gid: null, _tmGaleriTimer: null,

  _val(id) { return document.getElementById(id).value; },

  bacaFormTema() {
    return {
      primary: Guru._val('tema-primary'), secondary: Guru._val('tema-secondary'), accent: Guru._val('tema-accent'),
      bg: Guru._val('tema-bg'), text: Guru._val('tema-text'),
      mode: Guru._mode, rot: Guru._val('tema-rot'), ui: Guru._ui
    };
  },

  isiFormTema(p) {
    const t = Tampilan.normalisasiTema(p);
    ['primary', 'secondary', 'accent', 'bg', 'text'].forEach(k => { document.getElementById('tema-' + k).value = t[k]; });
    document.getElementById('tema-rot').value = t.rot;
    Guru._mode = t.mode; Guru._ui = Object.assign({}, t.ui);
    Guru._sinkronStudio();
  },

  // Terapkan langsung ke seluruh aplikasi (pratinjau hidup), belum disimpan.
  pratinjauTema(segarkanGaleri) {
    Tampilan.terapkan(Guru.bacaFormTema(), { tanpaRotasi: true });
    if (segarkanGaleri !== false) Guru.renderGaleriGaya(true);
  },

  renderPaletPreset() {
    const cont = document.getElementById('palet-preset-list');
    if (!cont) return;
    cont.innerHTML = PALET_PRESET.map((p, i) => `
      <button type="button" class="palet-chip" onclick="Guru.pakaiPalet(${i})" title="${p.nama}">
        <span class="dot" style="background:${p.primary}"></span>
        <span class="dot" style="background:${p.secondary}"></span>
        <span class="dot" style="background:${p.accent}"></span>
        <span class="lbl">${p.nama}</span>
      </button>`).join('');
    const h = document.getElementById('tema-harmoni');
    if (h && !h.options.length) h.innerHTML = Object.keys(HARMONI).map(k => `<option value="${k}">${HARMONI[k].nama}</option>`).join('');
  },

  // Ubah SATU warna utama -> seluruh warna aplikasi ikut berubah.
  ubahWarnaUtama() {
    const prim = Guru._val('tema-primary');
    if (document.getElementById('tema-selaras').checked) {
      const p = turunkanPalet(prim, Guru._val('tema-harmoni'));
      ['secondary', 'accent', 'bg', 'text'].forEach(k => { document.getElementById('tema-' + k).value = p[k]; });
    }
    Guru.pratinjauTema();
  },

  pakaiPalet(i) {
    const p = PALET_PRESET[i];
    ['primary', 'secondary', 'accent', 'bg', 'text'].forEach(k => { document.getElementById('tema-' + k).value = p[k]; });
    Guru.pratinjauTema();
  },

  acakPalet() {
    const p = buatPaletAcak();
    ['primary', 'secondary', 'accent', 'bg', 'text'].forEach(k => { document.getElementById('tema-' + k).value = p[k]; });
    Guru.pratinjauTema();
    toast('Palet acak diterapkan. Klik "Simpan Tema" untuk menyimpannya.', 'success');
  },

  setMode(m) { Guru._mode = m; Guru._sinkronStudio(); Guru.pratinjauTema(); },

  pakaiGaya(id) {
    const g = GAYA_BY_ID[id]; if (!g) return;
    Guru._ui = Object.assign({}, DEF_UI, g.u);
    if (g.mode) Guru._mode = g.mode; else if (Guru._mode === 'dark') Guru._mode = 'light';
    if (g.pal) ['primary', 'secondary', 'accent', 'bg', 'text'].forEach(k => { const el = document.getElementById('tema-' + k); if (el) el.value = g.pal[k]; });
    Guru._sinkronStudio(); Guru.pratinjauTema();
  },

  filterGaya(f) {
    Guru._fGaya = f;
    document.querySelectorAll('#gaya-filter button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
    Guru.renderGaleriGaya();
  },

  acakGaya() {
    const g = buatGayaAcak();
    Guru._ui = Object.assign({}, DEF_UI, g.u); Guru._mode = g.mode;
    Guru._sinkronStudio(); Guru.pratinjauTema();
    toast('Gaya acak baru diterapkan — coba lagi sampai cocok!', 'success');
  },

  acakTotal() {
    const p = buatPaletAcak();
    ['primary', 'secondary', 'accent', 'bg', 'text'].forEach(k => { document.getElementById('tema-' + k).value = p[k]; });
    Guru.acakGaya();
  },

  // Slider / pilihan Studio Gaya
  studio(key, val) {
    if (['r', 'elev', 'bw', 'glass', 'grad', 'dens'].includes(key)) val = Number(val);
    else if (['pill', 'ink', 'float', 'caps', 'neon'].includes(key)) val = val ? 1 : 0;
    Guru._ui[key] = val;
    if (key === 'depth' && val === 'neu') { Guru._ui.bw = 0; Guru._ui.glass = 0; }
    if (key === 'depth' && val === 'hard') { Guru._ui.bw = Math.max(Guru._ui.bw, 2); Guru._ui.ink = 1; }
    if (key === 'glass' && val > 20 && (Guru._ui.pat === 'none' || Guru._ui.pat === 'lines')) Guru._ui.pat = 'aurora';
    Guru._ui = normalisasiUI(Guru._ui);
    Guru._sinkronStudio(); Guru.pratinjauTema();
  },

  _sinkronStudio() {
    const u = Guru._ui; if (!u) return;
    const set = (id, v) => { const el = document.getElementById(id); if (!el) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; };
    ['r', 'elev', 'bw', 'glass', 'grad', 'dens'].forEach(k => {
      set('st-' + k, u[k]);
      const o = document.getElementById('st-' + k + '-v'); if (o) o.textContent = u[k] + (k === 'dens' ? '%' : (k === 'r' || k === 'bw') ? 'px' : '');
    });
    ['depth', 'pat', 'side', 'font'].forEach(k => set('st-' + k, u[k]));
    ['pill', 'ink', 'float', 'caps', 'neon'].forEach(k => set('st-' + k, u[k]));
    document.querySelectorAll('#tema-mode-seg button').forEach(b => b.classList.toggle('on', b.dataset.m === Guru._mode));
    const kd = document.getElementById('tema-kode'); if (kd) kd.value = '';
  },

  renderStudio() {
    const sel = (id, opsi) => { const el = document.getElementById(id); if (el && !el.options.length) el.innerHTML = Object.keys(opsi).map(k => `<option value="${k}">${typeof opsi[k] === 'string' ? opsi[k] : opsi[k].nama}</option>`).join(''); };
    sel('st-depth', OPSI_DEPTH); sel('st-pat', OPSI_POLA); sel('st-side', OPSI_SIDE); sel('st-font', GAYA_FONT);
  },

  renderGaleriGaya(tunda) {
    const cont = document.getElementById('gaya-galeri'); if (!cont) return;
    clearTimeout(Guru._tmGaleriTimer);
    const kerja = () => {
      const tema = Guru.bacaFormTema(), u = normalisasiUI(Guru._ui);
      const cocok = (g) => { const b = normalisasiUI(g.u); return Object.keys(DEF_UI).every(k => b[k] === u[k]); };
      const fl = Guru._fGaya || 'semua';
      cont.innerHTML = GAYA_PRESET.filter(g => fl === 'semua' || (fl === 'gelap' && g.mode === 'dark') || (fl === 'terang' && g.mode !== 'dark') || (fl === 'paket' && g.pal)).map(g => {
        const mode = g.mode ? g.mode : (Guru._mode === 'dark' ? 'light' : Guru._mode);
        return `<div role="button" tabindex="0" class="gaya-kartu ${cocok(g) ? 'on' : ''}" onclick="Guru.pakaiGaya('${g.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();Guru.pakaiGaya('${g.id}')}" title="${g.info}">
          <div class="gt" data-g="${g.id}"><div class="gt-side"><i class="a"></i><i></i><i></i></div>
            <div class="gt-main"><div class="gt-card"><b></b><u></u><u></u><div class="gt-btns"><span class="gt-btn"></span><span class="gt-btn s"></span><span class="gt-btn c"></span></div></div></div></div>
          <span class="gn">${g.nama}</span><span class="gd">${g.info}</span></div>`;
      }).join('');
      cont.querySelectorAll('.gt').forEach(el => {
        const g = GAYA_BY_ID[el.dataset.g];
        const t2 = Object.assign({}, tema, g.pal || {}, { mode: g.mode ? g.mode : (Guru._mode === 'dark' ? 'light' : Guru._mode) });
        Tampilan.pasangVarPada(el, t2, Object.assign({}, DEF_UI, g.u));
        muatFont(g.u.font);
      });
    };
    if (tunda) Guru._tmGaleriTimer = setTimeout(kerja, 180); else kerja();
  },

  async muatFormTema() {
    Guru.renderPaletPreset(); Guru.renderStudio();
    const res = await api('getTema', { guruId: state.user.id });
    if (!res.ok) return;
    state.guru.tema = res.tema;
    Guru.isiFormTema(res.tema);
    Guru.renderGaleriGaya();
  },

  batalTema() {
    const t = Tampilan.tersimpan;
    if (!t) return;
    Guru.isiFormTema(t); Guru.pratinjauTema();
    toast('Perubahan dibatalkan, kembali ke tema tersimpan.');
  },

  async simpanTema() {
    const tema = Tampilan.normalisasiTema(Guru.bacaFormTema());
    const res = await api('simpanTema', { guruId: state.user.id, tema: JSON.stringify(tema) });
    if (res.ok) { terapkanTema(tema); toast(tema.rot === 'tetap' ? 'Tema tersimpan & diterapkan.' : 'Tema tersimpan. Gaya akan berganti otomatis tiap hari.', 'success'); }
  },

  salinKodeGaya() {
    const k = Tampilan.kode(Guru.bacaFormTema());
    const el = document.getElementById('tema-kode'); el.value = k; el.select();
    try { navigator.clipboard.writeText(k); toast('Kode gaya disalin. Tempel di perangkat/sekolah lain untuk memakai tampilan yang sama.', 'success'); }
    catch (e) { toast('Kode ditampilkan — salin manual dari kotak.'); }
  },

  terapkanKodeGaya() {
    const v = document.getElementById('tema-kode').value.trim();
    if (!v) { toast('Tempel kode gaya dulu.', 'error'); return; }
    try { const t = Tampilan.dariKode(v); Guru.isiFormTema(t); Guru.pratinjauTema(); toast('Kode gaya diterapkan. Klik "Simpan Tema" untuk menyimpan.', 'success'); }
    catch (e) { toast('Kode gaya tidak valid.', 'error'); }
  },

  // ---------------- IDENTITAS APLIKASI (Logo & Nama CBT) ----------------
  async muatFormBranding() {
    const res = await api('getBranding', {});
    if (!res.ok) return;
    document.getElementById('branding-nama').value = res.branding.namaAplikasi || '';
    const url = res.branding.logoUrl || '';
    document.getElementById('branding-logo-url').value = url;
    const prev = document.getElementById('branding-logo-preview');
    const btnHapus = document.getElementById('branding-logo-hapus-btn');
    if (url) { pasangSrcGambarAman_(prev, url); prev.classList.remove('hidden'); btnHapus.classList.remove('hidden'); }
    else { prev.classList.add('hidden'); btnHapus.classList.add('hidden'); }
  },

  async uploadLogoAplikasi(ev) {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      toast('Mengunggah logo...');
      const res = await api('uploadGambar', { base64, filename: file.name, mimeType: file.type, folder: 'CBT_Logo_Aplikasi' });
      if (res.ok) {
        document.getElementById('branding-logo-url').value = res.url;
        const prev = document.getElementById('branding-logo-preview');
        pasangSrcGambarAman_(prev, res.url); prev.classList.remove('hidden');
        document.getElementById('branding-logo-hapus-btn').classList.remove('hidden');
        toast('Logo berhasil diunggah. Klik "Simpan Identitas Aplikasi" untuk menerapkannya.', 'success');
      } else {
        toast('Gagal mengunggah logo: ' + res.error, 'error');
      }
    };
    reader.readAsDataURL(file);
  },

  hapusLogoAplikasi() {
    document.getElementById('branding-logo-url').value = '';
    document.getElementById('branding-logo-file').value = '';
    document.getElementById('branding-logo-preview').classList.add('hidden');
    document.getElementById('branding-logo-hapus-btn').classList.add('hidden');
  },

  async simpanBranding() {
    const branding = {
      namaAplikasi: document.getElementById('branding-nama').value.trim(),
      logoUrl: document.getElementById('branding-logo-url').value
    };
    const res = await api('simpanBranding', branding);
    if (res.ok) { terapkanBranding(branding); toast('Identitas aplikasi tersimpan & diterapkan ke semua perangkat.', 'success'); }
    else toast('Gagal menyimpan identitas aplikasi: ' + res.error, 'error');
  },

  // ---------------- TOMBOL "SEGARKAN" PER HALAMAN ----------------
  // Mengambil data terbaru untuk satu halaman TANPA memuat ulang aplikasi: ujian yang
  // dipilih, Filter Kelas, dan kotak cari tetap seperti sebelumnya (hanya isi tabel yang
  // diperbarui). Juga berjalan di Mode Lokal.
  tandaiDiperbarui_(tabId, gagal) {
    const el = document.getElementById('segar-info-' + tabId);
    if (!el) return;
    el.classList.toggle('gagal', !!gagal);
    el.textContent = gagal ? 'Gagal memperbarui' : 'Diperbarui ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  },

  async segarkan(tabId, tombol) {
    if (tombol && tombol.classList.contains('sedang')) return;
    const selectUjian = { 'tab-rekap': 'pilih-ujian-rekap', 'tab-analisis': 'pilih-ujian-analisis', 'tab-pelanggaran': 'pilih-ujian-log', 'tab-pemantauan': 'pilih-ujian-pemantauan' }[tabId];
    const pemuat = {
      'tab-dashboard': () => Guru.muatDashboard(),
      'tab-bank-soal': () => Guru.muatBankSoal(true),
      'tab-ujian': () => Guru.muatDaftarUjian(),
      'tab-siswa': () => Guru.muatDaftarSiswa(),
      'tab-login': () => Guru.muatStatusLogin(),
      'tab-rekap': () => Guru.muatRekap(),
      'tab-analisis': () => Guru.muatAnalisisSoal(),
      'tab-pelanggaran': () => Guru.muatLogPelanggaran(),
      'tab-pemantauan': () => Guru.muatPemantauan()
    }[tabId];
    if (!pemuat) return;
    if (tombol) { tombol.classList.add('sedang'); tombol.setAttribute('aria-busy', 'true'); }
    let berhasil = true;
    try {
      if (selectUjian && !document.getElementById(selectUjian).value) {
        // Belum ada ujian dipilih: segarkan saja daftar ujiannya (mis. ada ujian baru).
        await Guru.muatPilihanUjianUntukSelect(selectUjian);
        toast('Pilih ujian terlebih dahulu, lalu klik Segarkan.', 'info');
        return;
      }
      berhasil = (await pemuat()) !== false;
    } catch (e) {
      console.error(e); berhasil = false;
    } finally {
      if (tombol) { tombol.classList.remove('sedang'); tombol.removeAttribute('aria-busy'); }
    }
    Guru.tandaiDiperbarui_(tabId, !berhasil);
  },

  // ---------------- CADANGAN & PINDAH AKUN (JSON) ----------------
  // Unduh: Bank Soal + Ujian + Data Siswa + Paket Survei milik guru ini -> satu file .json.
  // Unggah: data dari file ditambahkan ke akun/penyimpanan yang sedang dipakai (Mode Lokal atau
  // Server), memakai aksi API yang sama dengan impor biasa. ID soal diberi ulang, lalu soal_ids
  // tiap ujian dipetakan ke ID baru. Data yang sudah ada (siswa/ujian/soal) dilewati agar tidak ganda.
  async unduhCadanganJson() {
    toast('Menyiapkan cadangan...');
    const gid = state.user.id;
    const [rSoal, rSiswa, rUjian, rSurvei] = await Promise.all([
      api('getBankSoal', { guruId: gid }),
      api('getDaftarSiswa', {}),
      api('getDaftarUjian', { guruId: gid }),
      api('getPaketSurvei', { guruId: gid })
    ]);
    if (!rSoal.ok || !rSiswa.ok || !rUjian.ok) {
      toast('Gagal menyiapkan cadangan: ' + (rSoal.error || rSiswa.error || rUjian.error || 'tidak diketahui'), 'error');
      return;
    }
    const berkas = {
      format: 'cbt-cadangan', versi: 1, dibuat: new Date().toISOString(),
      mode: modeServerAktif() ? 'server' : 'lokal',
      data: {
        bankSoal: rSoal.data || [],
        siswa: (rSiswa.data || []).map(s => ({
          username: s.username, password: s.password, nama: s.nama, kelas: s.kelas,
          nisn: s.nisn || '', jenis_kelamin: s.jenis_kelamin || '', tempat_lahir: s.tempat_lahir || '', tanggal_lahir: s.tanggal_lahir || '',
          blokir: s.blokir ? 'ya' : '', blokir_alasan: s.blokirAlasan || '', blokir_sejak: s.blokirSejak || ''
        })),
        ujian: rUjian.data || [],
        paketSurvei: (rSurvei && rSurvei.ok && rSurvei.data) ? rSurvei.data : []
      }
    };
    const d = berkas.data;
    const tgl = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(berkas)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cadangan-cbt-' + tgl + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`Cadangan diunduh: ${d.bankSoal.length} soal, ${d.siswa.length} siswa, ${d.ujian.length} ujian, ${d.paketSurvei.length} paket survei.`, 'success');
  },

  async pulihkanDariJson(ev) {
    const input = ev.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    let berkas = null;
    try { berkas = JSON.parse(await file.text()); } catch (e) { berkas = null; }
    const d = berkas && berkas.format === 'cbt-cadangan' && berkas.data;
    if (!d) { toast('File bukan cadangan yang valid. Gunakan file .json hasil "Unduh Cadangan".', 'error'); return; }
    const lSoal = Array.isArray(d.bankSoal) ? d.bankSoal : [];
    const lSiswa = Array.isArray(d.siswa) ? d.siswa : [];
    const lUjian = Array.isArray(d.ujian) ? d.ujian : [];
    const lSurvei = Array.isArray(d.paketSurvei) ? d.paketSurvei : [];
    if (lSoal.length + lSiswa.length + lUjian.length + lSurvei.length === 0) { toast('File cadangan kosong.', 'error'); return; }
    if (!(await Dialog.konfirmasi({
      judul: 'Pulihkan Data dari Cadangan?', tipe: 'warning', ikon: 'fa-upload',
      pesan: 'Data dari file akan **ditambahkan** ke akun ini. Siswa (username sama), ujian (token sama), dan soal yang persis sama akan dilewati. Data yang sudah ada tidak diubah.',
      rincian: [['Soal', String(lSoal.length)], ['Siswa', String(lSiswa.length)], ['Ujian', String(lUjian.length)], ['Paket survei', String(lSurvei.length)]],
      teksYa: 'Ya, Pulihkan'
    }))) return;

    toast('Memulihkan data...');
    const gid = state.user.id;
    const [eSoal, eSiswa, eUjian] = await Promise.all([
      api('getBankSoal', { guruId: gid }), api('getDaftarSiswa', {}), api('getDaftarUjian', { guruId: gid })
    ]);
    if (!eSoal.ok || !eSiswa.ok || !eUjian.ok) { toast('Gagal membaca data akun ini: ' + (eSoal.error || eSiswa.error || eUjian.error || 'tidak diketahui'), 'error'); return; }
    const sigSoal = s => [s.kategori, s.subkategori, s.tipe, s.pertanyaan, s.opsi_json, s.kunci_json].map(x => String(x == null ? '' : x).trim().toLowerCase()).join('\u0001');
    const adaSoal = new Map((eSoal.data || []).map(s => [sigSoal(s), s.id]));
    const adaUser = new Set((eSiswa.data || []).map(s => String(s.username).trim().toLowerCase()));
    const adaToken = new Set((eUjian.data || []).map(u => String(u.token)));

    let nSoal = 0, nSiswa = 0, nUjian = 0, nSurvei = 0, lewat = 0, gagal = 0;
    const petaId = {};

    // 1) Soal (yang sudah ada dipetakan ke ID soal yang ada, supaya ujian tetap tersambung)
    const baruSoal = [], idLamaBaru = [];
    lSoal.forEach(s => {
      const sig = sigSoal(s);
      if (adaSoal.has(sig)) { petaId[s.id] = adaSoal.get(sig); lewat++; return; }
      const c = Object.assign({}, s); delete c.id; delete c.dibuat; c.guru_id = gid;
      baruSoal.push(c); idLamaBaru.push(s.id); adaSoal.set(sig, null);
    });
    if (baruSoal.length) {
      const r = await api('importSoal', { soalList: JSON.stringify(baruSoal) });
      if (r.ok) { nSoal = r.count; idLamaBaru.forEach((lama, i) => { if (r.ids && r.ids[i]) petaId[lama] = r.ids[i]; }); }
      else gagal += baruSoal.length;
    }
    // 2) Siswa
    const baruSiswa = lSiswa.filter(s => {
      const u = String(s.username || '').trim().toLowerCase();
      if (!u || adaUser.has(u)) { lewat++; return false; }
      adaUser.add(u); return true;
    });
    if (baruSiswa.length) {
      const r = await api('importSiswa', { siswaList: JSON.stringify(baruSiswa) });
      if (r.ok) nSiswa = r.count; else gagal += baruSiswa.length;
    }
    // 3) Ujian (soal_ids dipetakan ke ID baru)
    for (const u of lUjian) {
      if (u.token && adaToken.has(String(u.token))) { lewat++; continue; }
      const c = Object.assign({}, u); delete c.id; c.guru_id = gid;
      c.soal_ids = String(u.soal_ids || '').split(',').filter(Boolean).map(x => petaId[x] || x).join(',');
      const r = await api('simpanUjian', { ujian: JSON.stringify(c) });
      if (r.ok) { nUjian++; if (u.token) adaToken.add(String(u.token)); } else gagal++;
    }
    // 4) Paket survei (jika kategori+jenis sama sudah ada, akan ditimpa oleh isi cadangan)
    for (const p of lSurvei) {
      const r = await api('simpanPaketSurvei', { guruId: gid, kategori: p.kategori, jenis: p.jenis, butir: p.butir_json });
      if (r.ok) nSurvei++; else gagal++;
    }
    toast(`Pemulihan selesai: ${nSoal} soal, ${nSiswa} siswa, ${nUjian} ujian, ${nSurvei} paket survei` + (lewat ? `; ${lewat} dilewati (sudah ada)` : '') + (gagal ? `; ${gagal} gagal` : '') + '.', gagal ? 'error' : 'success');
    Guru.muatBankSoal(); Guru.muatDaftarSiswa(); Guru.muatDaftarUjian();
  }
};

// Perbandingan teks yang tidak sensitif huruf besar/kecil & spasi di pinggir —
// dipakai saat mencocokkan kategori/sub-kategori soal (lihat catatan di
// normalisasiKategoriSoal_ dan action getBankSoal).
function samaTeks_(a, b) {
  return String(a == null ? '' : a).trim().toLowerCase() === String(b == null ? '' : b).trim().toLowerCase();
}

// Kolom "kategori" di file impor soal itu teks bebas, tapi dropdown di Buat
// Ujian/Kelola Soal memakai kode baku huruf kecil ("kuis", "ulangan_harian",
// "uts", "uas"). Fungsi ini menormalkan variasi penulisan umum (huruf besar,
// spasi, dsb.) ke kode baku itu, supaya soal langsung cocok dengan filter di
// Buat Ujian tanpa perlu diketik persis huruf kecil semua di file impor.
function normalisasiKategoriSoal_(raw) {
  const asli = String(raw || '').trim() || 'Kuis';
  const bersih = asli.toLowerCase().replace(/[\s-]+/g, '_');
  // Hanya kode lama (kuis, ulangan harian, UTS, UAS) yang disatukan ke kode baku.
  // Nama bebas lain (mis. "Tekanan Zat") dibiarkan PERSIS seperti diketik -- dulu
  // diubah jadi "tekanan_zat" sehingga tidak cocok dgn mapel yang dibuka & soalnya
  // "hilang"/menumpuk di kategori lain.
  if (['kuis', 'ulangan_harian', 'uts', 'uas'].includes(bersih)) return bersih;
  if (bersih === 'ulanganharian' || bersih === 'harian') return 'ulangan_harian';
  if (/^(ujian_)?tengah_semester$|^penilaian_tengah_semester$/.test(bersih)) return 'uts';
  if (/^(ujian_)?akhir_semester$|^penilaian_akhir_semester$/.test(bersih)) return 'uas';
  return asli;
}

function labelKategori(k) {
  return { kuis: 'Kuis', ulangan_harian: 'Ulangan Harian', uts: 'UTS', uas: 'UAS' }[String(k || '').toLowerCase()] || k;
}
function labelTipe(t) {
  return { pilihan_ganda: 'PG Biasa', checkbox: 'PG Kompleks', benar_salah: 'Benar/Salah', menjodohkan: 'Mencocokkan', uraian: 'Essay' }[t] || t;
}
// Urutan & label tab tipe soal dipakai di halaman "Kelola Soal" (grid mapel) —
// lihat Guru.gantiTipeTabKelola & render tab di UI.htmlTipeTabs.
const TIPE_SOAL_TAB = [
  { tipe: 'pilihan_ganda', label: 'PG Biasa', sub: 'SINGLE CHOICE' },
  { tipe: 'checkbox', label: 'PG Kompleks', sub: 'MULTI SELECT' },
  { tipe: 'benar_salah', label: 'Benar/Salah', sub: 'PERNYATAAN' },
  { tipe: 'menjodohkan', label: 'Jodohkan', sub: 'MATCHING' },
  { tipe: 'uraian', label: 'Essay', sub: 'ISIAN SINGKAT' }
];
function labelKesulitan(k) {
  return { mudah: 'Mudah', sedang: 'Sedang', sulit: 'Sulit' }[k] || 'Sedang';
}
function labelPelanggaran(j) {
  // v43z485: hasil dipakai di innerHTML; 'j' berasal dari klien siswa, jadi SELALU di-escape (celah XSS tersimpan).
  return escapeHtml_({ keluar_fullscreen: 'Keluar dari mode layar penuh', pindah_tab: 'Berpindah tab / aplikasi', keluar_aplikasi: 'Keluar dari aplikasi' }[j] || String(j == null ? '' : j));
}
// v43z272: sama dengan formatTanggal, tetapi selalu WITA (dipakai untuk jadwal ujian agar cocok dengan jam di form Ubah Ujian)
function formatTanggalWita_(iso) {
  if (!iso) return '-';
  try { return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' }); } catch (e) { return iso; }
}
function formatTanggal(iso) {
  if (!iso) return '-';
  try { return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; }
}

// Lama pengerjaan (detik) = waktu selesai - waktu mulai. null kalau datanya tidak lengkap.
function hitungDurasiDetik_(mulai, selesai) {
  if (!mulai || !selesai) return null;
  const a = new Date(mulai).getTime(), b = new Date(selesai).getTime();
  if (isNaN(a) || isNaN(b) || b < a) return null;
  return Math.round((b - a) / 1000);
}

// 3725 detik -> "1 jam 2 mnt 5 dtk"; 750 -> "12 mnt 30 dtk"
function formatDurasi_(detik) {
  if (detik === null || detik === undefined) return '-';
  detik = Math.max(Math.floor(Number(detik) || 0), 0);
  const j = Math.floor(detik / 3600), m = Math.floor((detik % 3600) / 60), d = detik % 60;
  return (j ? j + ' jam ' : '') + ((j || m) ? m + ' mnt ' : '') + d + ' dtk';
}

// Dipakai tab "Pemantauan Ujian" (sisa waktu) & "Status Login" (lama tidak aktif).
function formatSisaWaktu(detik) {
  if (detik === null || detik === undefined) return '-';
  detik = Math.max(Math.floor(Number(detik) || 0), 0);
  const j = Math.floor(detik / 3600);
  const m = Math.floor((detik % 3600) / 60);
  const d = detik % 60;
  const dua = n => String(n).padStart(2, '0');
  return j > 0 ? `${j}:${dua(m)}:${dua(d)}` : `${dua(m)}:${dua(d)}`;
}

function formatSudahBerapaLama(iso) {
  if (!iso) return '-';
  const detik = Math.floor((new Date() - new Date(iso)) / 1000);
  if (detik < 0) return 'baru saja';
  if (detik < 60) return 'baru saja';
  if (detik < 3600) return Math.floor(detik / 60) + ' menit lalu';
  if (detik < 86400) return Math.floor(detik / 3600) + ' jam lalu';
  return Math.floor(detik / 86400) + ' hari lalu';
}

// Dipakai tab "Analisis Soal": pertanyaan soal bisa berisi HTML hasil rich-text
// editor (bold, warna, dst.) -- untuk tabel analisis/CSV, tampilkan versi teks
// polosnya saja (tag dibuang, isi teksnya dipertahankan).
function bersihkanHtml_(str) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(str == null ? '' : str);
  return (tpl.content.textContent || '').replace(/\s+/g, ' ').trim();
}
function potongTeks_(str, maksPanjang) {
  const s = String(str == null ? '' : str);
  return s.length > maksPanjang ? s.slice(0, maksPanjang - 1) + '…' : s;
}

// ----------------------------------------------------------------------------
// PRATINJAU SOAL BERISI RUMUS ($LaTeX$) -- agar tabel/daftar tidak menampilkan kode mentah
// seperti "$1{,}5\times 10^{8}$" atau memotong rumus di tengah.
//  * latexKeTeks_()      : LaTeX sederhana -> teks polos yang enak dibaca ("1,5 × 10⁸", "3/4", "√16").
//                          Dipakai untuk tooltip (title), CSV/Excel, dan cadangan bila KaTeX belum termuat.
//  * teksSoalPolos_()    : teks polos sebuah soal (tag HTML dibuang, semua $...$ diubah jadi teks polos).
//  * pratinjauSoalHtml_(): HTML ringkas untuk sel tabel/daftar: teks + rumus yang dirender KaTeX,
//                          dipotong di batas kata / sebelum rumus (tidak pernah di tengah rumus).
// ----------------------------------------------------------------------------
const LATEX_SUP_ = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ' };
const LATEX_SUB_ = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', 'a': 'ₐ', 'e': 'ₑ', 'o': 'ₒ', 'x': 'ₓ', 'n': 'ₙ', 'i': 'ᵢ' };
const LATEX_SIMBOL_ = {
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡',
  pi: 'π', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', theta: 'θ', lambda: 'λ', mu: 'μ', rho: 'ρ', sigma: 'σ', omega: 'ω', phi: 'φ', Delta: 'Δ', Omega: 'Ω', Sigma: 'Σ',
  circ: '°', degree: '°', angle: '∠', triangle: '△', infty: '∞', rightarrow: '→', to: '→', leftarrow: '←', Rightarrow: '⇒', leftrightarrow: '↔', Leftrightarrow: '⇔',
  ldots: '…', dots: '…', cdots: '…', sum: 'Σ', mid: '|', parallel: '∥', perp: '⊥', sim: '∼', cong: '≅', in: '∈', cup: '∪', cap: '∩', subset: '⊂', emptyset: '∅',
  quad: ' ', qquad: ' ', ',': ' ', ';': ' ', ':': ' ', '!': '', ' ': ' ', '%': '%', '$': '$', '{': '{', '}': '}', '&': '&', '#': '#', '_': '_', '|': '‖', '\\': ' ',
  sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', log: 'log', ln: 'ln', lim: 'lim', max: 'maks', min: 'min'
};
const LATEX_BINER_ = new Set(['times', 'cdot', 'div', 'pm', 'mp', 'leq', 'le', 'geq', 'ge', 'neq', 'ne', 'approx', 'equiv', 'rightarrow', 'to', 'leftarrow', 'Rightarrow', 'leftrightarrow', 'Leftrightarrow', 'in', 'cup', 'cap', 'subset', 'parallel', 'perp', 'sim', 'cong']);
const LATEX_FUNGSI_ = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'log', 'ln', 'lim', 'max', 'min']);
function latexKeTeks_(src) {
  const s = String(src == null ? '' : src);
  let i = 0;
  const kurung = (t) => /^[A-Za-z0-9.,⁰-⁹√∛∜π°]+$/.test(t) ? t : '(' + t + ')';
  const skrip = (tanda, t) => {
    if (t === '°') return '°';
    const peta = tanda === '^' ? LATEX_SUP_ : LATEX_SUB_;
    const ganti = Array.from(t).map(ch => peta[ch]);
    if (t && ganti.every(Boolean)) return ganti.join('');
    return t.length <= 1 ? tanda + t : tanda + '(' + t + ')';
  };
  const arg = () => {
    while (s[i] === ' ') i++;
    if (s[i] === '{') {
      let d = 1, j = i + 1;
      while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; }
      const isi = s.slice(i + 1, d ? j : j - 1); i = j; return latexKeTeks_(isi);
    }
    if (s[i] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); i += m[0].length; return perintah(m[1]); }
    return i < s.length ? s[i++] : '';
  };
  const perintah = (n) => {
    switch (n) {
      case 'frac': case 'dfrac': case 'tfrac': { const a = arg(), b = arg(); return kurung(a) + '/' + kurung(b); }
      case 'sqrt': {
        let idx = '';
        if (s[i] === '[') { const j = s.indexOf(']', i); if (j > 0) { idx = s.slice(i + 1, j); i = j + 1; } }
        const a = arg(), awal = idx === '3' ? '∛' : (idx === '4' ? '∜' : (idx ? idx + '√' : '√'));
        return awal + (/^[A-Za-z0-9.,]+$/.test(a) ? a : '(' + a + ')');
      }
      case 'text': case 'textbf': case 'textit': case 'mathrm': case 'mathbf': case 'mathit': case 'mathbb': case 'mbox': case 'operatorname': case 'boldsymbol': case 'bf': case 'hat': case 'widehat': case 'tilde': return arg();
      case 'overline': case 'bar': return Array.from(arg()).map(ch => ch + '\u0305').join('');
      case 'overrightarrow': case 'vec': return arg() + '\u20D7';
      case 'left': case 'right': if (s[i] === '.') i++; return '';
      case 'begin': case 'end': arg(); return '';
      default: {
        if (!Object.prototype.hasOwnProperty.call(LATEX_SIMBOL_, n)) return '';
        const t = LATEX_SIMBOL_[n];
        if (LATEX_BINER_.has(n)) return ' ' + t + ' ';
        if (LATEX_FUNGSI_.has(n)) return t + ' ';
        return t;
      }
    }
  };
  let out = '';
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); i += m[0].length;
      if (/^(d|t)?frac$/.test(m[1]) && /\d$/.test(out)) out += ' '; // pecahan campuran: 2\frac{1}{2} -> "2 1/2"
      out += perintah(m[1]);
      if (/^[A-Za-z]+$/.test(m[1])) while (s[i] === ' ') i++;       // LaTeX mengabaikan spasi setelah nama perintah
    }
    else if (c === '{') out += arg();
    else if (c === '}') i++;
    else if (c === '^' || c === '_') { i++; out += skrip(c, arg()); }
    else if (c === '&') { out += ' '; i++; }
    else { out += c; i++; }
  }
  return out.replace(/\s+/g, ' ').trim();
}
function teksSoalPolos_(html) {
  return bersihkanHtml_(html).replace(/\$([^$]+)\$/g, (m, tex) => latexKeTeks_(tex)).replace(/\s+/g, ' ').trim();
}
function pratinjauSoalHtml_(html, maks) {
  const teks = bersihkanHtml_(html), bagian = [], re = /\$([^$]+)\$/g;
  let idx = 0, m;
  while ((m = re.exec(teks))) {
    if (m.index > idx) bagian.push({ rumus: false, v: teks.slice(idx, m.index) });
    bagian.push({ rumus: true, v: m[1] }); idx = re.lastIndex;
  }
  if (idx < teks.length) bagian.push({ rumus: false, v: teks.slice(idx) });
  const gambarRumus = (tex) => {
    if (window.katex && typeof window.katex.renderToString === 'function') {
      // output 'html' saja (tanpa MathML tersembunyi) supaya teks rumus tidak terbaca/tersalin dua kali; label aksesibilitas = teks polos
      try { return '<span class="pv-math" role="math" aria-label="' + escapeHtml_(latexKeTeks_(tex)) + '">' + window.katex.renderToString(tex, { throwOnError: false, output: 'html' }) + '</span>'; } catch (e) { /* jatuh ke teks polos */ }
    }
    return '<span class="pv-math">' + escapeHtml_(latexKeTeks_(tex)) + '</span>';
  };
  let sisa = maks, out = '', terpotong = false;
  for (const b of bagian) {
    if (sisa <= 0) { terpotong = true; break; }
    if (!b.rumus) {
      if (b.v.length <= sisa) { out += escapeHtml_(b.v); sisa -= b.v.length; continue; }
      let p = b.v.slice(0, sisa); const sp = p.lastIndexOf(' ');
      if (sp > sisa * 0.6) p = p.slice(0, sp);
      out += escapeHtml_(p.replace(/\s+$/, '')); terpotong = true; break;
    }
    const panjang = latexKeTeks_(b.v).length;
    if (panjang > sisa && out) { terpotong = true; break; }
    out += gambarRumus(b.v); sisa -= panjang;
  }
  return out + (terpotong ? '…' : '');
}
// v43z425: sisipkan spasi di akhir tiap blok (paragraf, judul, daftar, baris baru) supaya teks soal yang berisi
// beberapa blok (mis. "Bacalah teks berikut!" + judul teks + isi) tidak menempel menjadi satu kata saat HTML dijadikan teks polos.
function soalSpasiBlok_(html) {
  return String(html == null ? '' : html).replace(/(<\/(?:p|div|li|h[1-6]|tr|td|th|table|ul|ol|blockquote|section|article|figure|figcaption|pre)\s*>|<br\s*\/?>)/gi, ' $1');
}
function unduhTeksSebagaiFile_(teks, namaFile) {
  const blob = new Blob(['\ufeff' + teks], { type: 'text/csv;charset=utf-8;' }); // BOM supaya Excel baca UTF-8 dgn benar
  unduhBlobBerkas_(blob, namaFile);
}

// ============================================================================
// SISWA — sebelum ujian
// ============================================================================
const Siswa = {
  mulaiPing() {
    clearInterval(state.pingHandle);
    const kirimPing = async () => {
      if (!state.user) return;
      const dalamUjian = !!(state.sesiId && state.ujian && state.ujian.id && !state.submitting && !AntiCheat.modeSurvei);
      // v43z484: hemat egress. Tab/aplikasi yang tersembunyi > 5 menit (siswa lupa keluar lalu membuka aplikasi lain) tidak lagi mengirim ping;
      // ping langsung dikirim lagi saat tab terlihat. TIDAK berlaku saat siswa sedang mengerjakan ujian.
      if (!dalamUjian && document.hidden && state._tersembunyiSejak && Date.now() - state._tersembunyiSejak > CONFIG.PING_JEDA_TERSEMBUNYI_MS) return;
      const res = await api('ping', { role: 'siswa', siswaId: state.user.id, deviceId: state.deviceId, ujianId: dalamUjian ? state.ujian.id : '' });
      // Guru mengubah saklar Anti Curang saat siswa sudah mengerjakan: langsung berlaku (tanpa reload).
      if (dalamUjian && res && res.ok && typeof res.antiCurang === 'boolean' && res.antiCurang !== (state.antiCurang !== false)) {
        state.antiCurang = res.antiCurang;
        try {
          if (!res.antiCurang) { AntiCheat.nonaktifkan(); AntiCheat._insiden = false; const w = document.getElementById('anticheat-warning'); if (w) w.classList.add('hidden'); }
          else AntiCheat.aktifkan();
        } catch (e) { /* abaikan */ }
      }
      // Status Blokir Akun ikut dibawa tiap ping, jadi portal berubah otomatis saat guru memblokir/membuka blokir.
      if (res && res.ok && res.blokir) {
        const sebelumnya = !!(state.user && state.user.blokir && state.user.blokir.aktif);
        const blokirBaru = !sebelumnya && !!res.blokir.aktif;
        if (blokirBaru && dalamUjian) state._blokirTunda = true;   // v43z451: diblokir saat mengerjakan ujian: pop up alasan ditampilkan setelah ujian selesai
        if (!res.blokir.aktif) state._blokirTunda = false;
        Siswa.terapkanStatusBlokir(res.blokir);
        // Guru baru memblokir akun ini saat siswa sedang di portal: tampilkan pop up (tidak mengganggu yang sedang mengerjakan ujian).
        if ((blokirBaru || state._blokirTunda) && res.blokir.aktif && !dalamUjian && typeof PopupBlokir !== 'undefined') { state._blokirTunda = false; PopupBlokir.tampil(res.blokir); }
      }
    };
    kirimPing(); // langsung sekali supaya status blokir terbaru tampil tanpa menunggu interval pertama
    state.pingHandle = setInterval(kirimPing, CONFIG.PING_INTERVAL_MS);
    // v43z484: catat sejak kapan tab tersembunyi; saat kembali terlihat, ping langsung dikirim (bila tadi sempat dijeda lama).
    if (state._pingVis) document.removeEventListener('visibilitychange', state._pingVis);
    state._pingVis = () => {
      if (document.hidden) { state._tersembunyiSejak = Date.now(); return; }
      const lama = state._tersembunyiSejak ? Date.now() - state._tersembunyiSejak : 0;
      state._tersembunyiSejak = 0;
      if (lama > CONFIG.PING_JEDA_TERSEMBUNYI_MS && state.user && state.user.role === 'siswa') kirimPing();
    };
    document.addEventListener('visibilitychange', state._pingVis);
    state._tersembunyiSejak = document.hidden ? Date.now() : 0;
  },

  // Tampilkan/sembunyikan banner "akun diblokir" & kunci kolom token. Server tetap
  // menolak cekToken/mulaiUjian untuk akun diblokir -- ini hanya agar siswa langsung paham.
  terapkanStatusBlokir(b) {
    const aktif = !!(b && b.aktif);
    const banner = document.getElementById('siswa-blokir-banner');
    const input = document.getElementById('input-token-ujian');
    const tombol = document.getElementById('btn-cari-ujian');
    if (banner) {
      banner.classList.toggle('hidden', !aktif);
      const teks = document.getElementById('siswa-blokir-alasan');
      if (teks) teks.textContent = aktif ? (b.alasan ? 'Alasan: ' + b.alasan : 'Hubungi guru untuk membuka blokir.') : '';
    }
    if (input) input.disabled = aktif;
    if (tombol) tombol.disabled = aktif;
    if (aktif) document.getElementById('konfirmasi-ujian')?.classList.add('hidden');
    if (state.user) {
      state.user.blokir = { aktif, alasan: (b && b.alasan) || '', sejak: (b && b.sejak) || '' };
      try { sessionStorage.setItem('cbt_user', JSON.stringify(state.user)); } catch (e) { /* abaikan */ }
    }
  },

  async cekToken() {
    const token = document.getElementById('input-token-ujian').value.trim().toUpperCase();
    const errEl = document.getElementById('token-error');
    errEl.textContent = '';
    if (!token) return;
    const res = await api('cekToken', { token, siswaId: state.user && state.user.id });
    if (!res.ok) { errEl.textContent = res.error; document.getElementById('konfirmasi-ujian').classList.add('hidden'); return; }
    state.ujian = res.ujian;
    document.getElementById('konf-judul-ujian').textContent = res.ujian.judul;
    document.getElementById('konf-info-ujian').textContent = `Durasi: ${res.ujian.durasiMenit} menit • Kategori: ${labelKategori(res.ujian.kategori)}`;
    document.getElementById('konfirmasi-ujian').classList.remove('hidden');
  },

  async mulaiUjian() {
    if (typeof KirimTertunda !== 'undefined') await KirimTertunda.kirim(); // v43z442: kiriman yang tertunda didahulukan
    const res = await api('mulaiUjian', { ujianId: state.ujian.id, siswaId: state.user.id, deviceId: state.deviceId });
    if (!res.ok && res.pemeliharaan) return;   // aplikasi dinonaktifkan: pop up pemeliharaan sudah tampil, tidak perlu dialog galat lagi
    if (!res.ok) { toast(res.error, 'error'); try { Dialog.info({ judul: 'Ujian Belum Bisa Dimulai', pesan: String(res.error || 'Terjadi kesalahan.'), tipe: 'warning' }); } catch (e) { /* abaikan */ } return; }
    // v43z198: jangan buka layar ujian bila server tidak mengirim soal (kecuali alur pemulihan bukti/survei di bawah)
    if (!res.perluBukti && !res.perluSurvei && (!Array.isArray(res.soal) || !res.soal.length)) {
      toast('Soal ujian ini tidak dapat dimuat (daftar soal kosong). Hubungi guru agar memeriksa soal pada ujian ini.', 'error');
      try { Dialog.info({ judul: 'Soal Tidak Dapat Dimuat', pesan: 'Daftar soal ujian ini kosong. Hubungi guru agar memeriksa soal pada ujian ini.', tipe: 'warning' }); } catch (e) { /* abaikan */ }
      return;
    }
    state.antiCurang = res.antiCurang !== false; // pengaturan anti-curang ujian ini (server); bawaan aktif

    // Pemulihan: siswa sudah selesai tapi bukti orak-orik WAJIB belum terunggah (halaman sempat tertutup).
    if (res.perluBukti || res.perluSurvei) {
      state.sesiId = res.sesiId;
      state.submitting = true;
      if (res.perluBukti) await BuktiUI.buka({ mode: res.buktiOrek, sesiId: res.sesiId, judul: res.judul || state.ujian.judul, pemulihan: true, nilai: res.nilai, lulus: res.lulus, ujianId: state.ujian.id });
      state.submitting = false;
      ExamEngine.tampilkanHasil(res.nilai, res.lulus, res.judul || state.ujian.judul);
      return;
    }

    state.submitting = false; // reset sisa ujian sebelumnya
    state.sesiId = res.sesiId;
    state.soal = res.soal;
    state.sisaDetik = res.sisaDetik;
    state.minMenit = Number(res.minMenit) || 0;                          // batas minimal (menit) -> hanya untuk pop up peringatan
    state.mulaiLokalMs = Date.now() - (Number(res.pakaiDetik) || 0) * 1000; // patokan waktu mulai mengerjakan di perangkat ini
    state.maxPelanggaran = res.maxPelanggaran;
    state.pelanggaran = res.pelanggaranSaatIni;
    state.idxSoal = 0;

    // gabungkan jawaban dari server dengan cache lokal (jaga-jaga koneksi sempat putus)
    const cacheLokal = ambilCacheLokal(state.sesiId);
    state.jawaban = Object.assign({}, res.jawabanTersimpan, cacheLokal.jawaban || {});
    state.ragu = (cacheLokal.ragu && cacheLokal.ragu.length) ? cacheLokal.ragu : res.raguTersimpan;

    UI.tampilkan('ujian-screen');
    document.getElementById('ujian-judul-aktif').textContent = state.ujian.judul;
    const peserta = [state.user.nama, state.user.kelas].filter(Boolean).join(' • ');
    document.getElementById('ujian-peserta').textContent = peserta || '-';
    const wm = document.getElementById('exam-watermark');
    if (wm) {
      wm.textContent = CONFIG.WATERMARK_GURU ? 'Guru Pengajar · ' + CONFIG.WATERMARK_GURU : '';
    }
    ExamEngine.renderGridSoal();
    ExamEngine.renderSoal();
    ExamEngine.mulaiTimer();
    ExamEngine.mulaiAutosave();
    AntiCheat.aktifkan();
  },

  soalSebelumnya() { if (state.idxSoal > 0) { state.idxSoal--; ExamEngine.renderSoal(); } },
  soalBerikutnya() {
    if (!state.soal || !state.soal.length) { toast('Soal belum termuat. Tekan Muat Ulang atau hubungi guru.', 'error'); return; }
    if (typeof window.soalLengkap === 'function' && !window.soalLengkap(state.soal[state.idxSoal])) {
      toast('Soal ini wajib dijawab dulu sebelum lanjut.', 'error'); return;
    }
    if (state.idxSoal < state.soal.length - 1) { state.idxSoal++; ExamEngine.renderSoal(); }
    else Siswa.konfirmasiSubmit(); // soal terakhir: tombol berubah jadi "Selesai"
  },
  lompatKeSoal(i) { state.idxSoal = i; ExamEngine.renderSoal(); },

  toggleRagu() {
    const soalId = state.soal[state.idxSoal].id;
    const checked = document.getElementById('chk-ragu').checked;
    state.ragu = state.ragu.filter(id => id !== soalId);
    if (checked) state.ragu.push(soalId);
    simpanCacheLokal();
    ExamEngine.renderGridSoal();
  },

  konfirmasiSubmit() { KumpulUI.buka(); },

  kembaliKeUjian() {
    AntiCheat._insiden = false; // kejadian sebelumnya selesai; kejadian berikutnya dihitung lagi
    AntiCheat._hiddenSejak = 0;
    document.getElementById('anticheat-warning').classList.add('hidden');
    AntiCheat.mintaFullscreen();
  }
};

// ============================================================================
// UKURAN TAMPILAN SOAL (siswa): perbesar/perkecil teks soal, jawaban & gambar.
// Tersimpan per perangkat (localStorage) supaya tidak perlu diatur ulang tiap soal.
// ============================================================================
const SkalaSoal = {
  tingkat: [0.85, 1, 1.2, 1.4, 1.7],
  idx: 1,
  init() {
    try { const v = parseInt(localStorage.getItem('cbt_skala_soal'), 10); if (v >= 0 && v < SkalaSoal.tingkat.length) SkalaSoal.idx = v; } catch (e) {}
  },
  ubah(arah) {
    SkalaSoal.idx = Math.min(Math.max(SkalaSoal.idx + arah, 0), SkalaSoal.tingkat.length - 1);
    SkalaSoal.simpan();
  },
  reset() { SkalaSoal.idx = 1; SkalaSoal.simpan(); },
  simpan() {
    try { localStorage.setItem('cbt_skala_soal', String(SkalaSoal.idx)); } catch (e) {}
    SkalaSoal.terapkan();
  },
  terapkan() {
    const s = SkalaSoal.tingkat[SkalaSoal.idx];
    const card = document.getElementById('question-card');
    if (card) card.style.setProperty('--skala', s);
    const n = document.getElementById('skala-nilai');
    if (n) n.textContent = Math.round(s * 100) + '%';
    const k = document.getElementById('skala-kecil'), b = document.getElementById('skala-besar');
    if (k) k.disabled = SkalaSoal.idx === 0;
    if (b) b.disabled = SkalaSoal.idx === SkalaSoal.tingkat.length - 1;
  }
};
SkalaSoal.init();

// ============================================================================
// KONFIRMASI KUMPULKAN UJIAN & LAYAR PENGIRIMAN (pengganti confirm() bawaan browser)
// ============================================================================
// ----------------------------------------------------------------------------
// BUKTI ORAK-ORIK JAWABAN (siswa mengunggah foto kertas coretan setelah klik Selesai)
// Urutan: nilai tersimpan di server -> halaman ini -> nilai akhir (lulus/remedial) tampil.
// Jaminan terkirim: tiap foto diverifikasi ukurannya oleh server, otomatis dicoba ulang (4x),
// kirim ulang tidak membuat duplikat, dan sebelum lanjut daftar foto diperiksa ulang ke server.
// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// PENYIMPANAN PEMULIHAN LANGKAH UNGGAH BUKTI
// Saat siswa membuka kamera/galeri di HP, browser sering mematikan/memuat ulang halaman (memori habis, aplikasi
// kamera mengambil alih). sessionStorage bisa HILANG pada kasus itu sehingga siswa terlempar ke halaman login dan,
// setelah login ulang, tidak dikembalikan ke langkah unggah -> terulang terus. Karena itu catatan "sedang di langkah
// unggah bukti" disimpan JUGA di localStorage (kedaluwarsa 12 jam) beserta data akun siswa, dan dipakai untuk
// memulihkan sesi otomatis maupun setelah login ulang. Catatan dihapus begitu semua foto terkirim / siswa keluar sah.
// ----------------------------------------------------------------------------
const BUKTI_TERTUNDA_KEY = 'cbt_bukti_tertunda';
const BUKTI_TERTUNDA_TTL_MS = 12 * 3600 * 1000;
const BuktiTertunda = {
  simpan(rec) {
    const isi = JSON.stringify(Object.assign({}, rec, { waktu: Date.now() }));
    try { sessionStorage.setItem(BUKTI_TERTUNDA_KEY, isi); } catch (e) { /* abaikan */ }
    try { localStorage.setItem(BUKTI_TERTUNDA_KEY, isi); } catch (e) { /* abaikan */ }
  },
  baca() {
    const coba = (st) => { try { return JSON.parse(st.getItem(BUKTI_TERTUNDA_KEY) || 'null'); } catch (e) { return null; } };
    const d = coba(sessionStorage) || coba(localStorage);
    if (!d) return null;
    if (d.waktu && Date.now() - d.waktu > BUKTI_TERTUNDA_TTL_MS) { BuktiTertunda.hapus(); return null; }
    return d;
  },
  hapus() {
    try { sessionStorage.removeItem(BUKTI_TERTUNDA_KEY); } catch (e) { /* abaikan */ }
    try { localStorage.removeItem(BUKTI_TERTUNDA_KEY); } catch (e) { /* abaikan */ }
  }
};

const BuktiFoto = {
  MAKS_FOTO: 10,
  // HP/tablet: atribut capture membuka aplikasi kamera bawaan. Laptop/PC: capture DIABAIKAN browser (hanya membuka pemilih
  // file), jadi di sana kamera dibuka lewat webcam langsung (BuktiKamera).
  perangkatSeluler() {
    const ua = (navigator.userAgent || '');
    return /Android|iPhone|iPad|iPod|Mobile|CriOS|FxiOS/i.test(ua) || ((navigator.maxTouchPoints || 0) > 1 && /Macintosh/.test(ua));
  },
  adalahHeic(file) { return /\.(heic|heif|hif)$/i.test(file.name || '') || /image\/(heic|heif)/i.test(file.type || ''); },

  async _dekode(blob) {
    if (window.createImageBitmap) {
      try {
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        return { sumber: bmp, w: bmp.width, h: bmp.height, tutup: () => { try { bmp.close(); } catch (e) { /* abaikan */ } } };
      } catch (e) { /* lanjut ke cara klasik */ }
    }
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = url; });
      return { sumber: img, w: img.naturalWidth, h: img.naturalHeight, tutup: () => {} };
    } finally { URL.revokeObjectURL(url); }
  },

  // Ukuran asli foto (sesudah orientasi EXIF di browser modern) TANPA mendekode seluruh piksel.
  async _ukuranAsli(blob) {
    const url = URL.createObjectURL(blob);
    try {
      return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => rej(new Error('ukuran')); i.src = url; });
    } finally { URL.revokeObjectURL(url); }
  },
  // HP berkamera 50-108 MP: mendekode foto utuh = ratusan MB RAM -> di HP RAM kecil browser DIMATIKAN sistem
  // (\"Tidak dapat menyelesaikan operasi sebelumnya karena sisa memori sedikit\") dan siswa terlempar ke login.
  // Karena itu foto diperkecil langsung saat dekode. Bila gagal/tidak didukung -> cara lama (_dekode).
  async _dekodeHemat(blob, maksSisi) {
    try {
      if (window.createImageBitmap) {
        const u = await BuktiFoto._ukuranAsli(blob);
        const terbesar = Math.max(u.w, u.h);
        if (u.w > 0 && u.h > 0 && terbesar > maksSisi) {
          const tw = Math.max(1, Math.round(u.w * maksSisi / terbesar));
          const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image', resizeWidth: tw, resizeQuality: 'medium' });
          const rasioAsli = u.w / u.h, rasioBmp = bmp.width / bmp.height;
          if (Math.abs(rasioBmp - rasioAsli) / rasioAsli < 0.03) { // rasio cocok -> aman (bila tidak, orientasi berbeda: pakai cara lama)
            return { sumber: bmp, w: bmp.width, h: bmp.height, tutup: () => { try { bmp.close(); } catch (e) { /* abaikan */ } } };
          }
          try { bmp.close(); } catch (e) { /* abaikan */ }
        }
      }
    } catch (e) { /* lanjut ke cara lama */ }
    return BuktiFoto._dekode(blob);
  },

  // Foto apa pun (JPG/PNG/WEBP/GIF/BMP/AVIF/HEIC/HEIF, resolusi tinggi) -> JPEG terkompresi yang aman dikirim.
  async proses(file) {
    const lokal = !modeServerAktif(); // Mode Lokal: penyimpanan browser terbatas -> foto dibuat lebih kecil
    const maksSisi = lokal ? 1200 : (BuktiFoto.perangkatSeluler() ? 1600 : 2000), targetByte = lokal ? 250000 : 2200000;
    let blob = file, dekode = null;
    if (BuktiFoto.adalahHeic(file)) {
      try { dekode = await BuktiFoto._dekodeHemat(file, maksSisi); } // Safari/iPhone bisa membaca HEIC langsung
      catch (e) {
        await muatPustaka_('heic2any'); // Chrome/Firefox/Android: konversi dgn pustaka
        try {
          const hasil = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
          blob = Array.isArray(hasil) ? hasil[0] : hasil;
        } catch (err) { throw new Error('Foto HEIC ini tidak bisa dibaca. Coba foto ulang atau ubah ke JPG.'); }
      }
    }
    if (!dekode) {
      try { dekode = await BuktiFoto._dekodeHemat(blob, maksSisi); }
      catch (e) { throw new Error('Format gambar tidak didukung di perangkat ini. Pilih foto JPG/PNG/HEIC atau foto ulang.'); }
    }
    let skala = Math.min(1, maksSisi / Math.max(dekode.w, dekode.h, 1)), kualitas = lokal ? 0.7 : 0.86, hasilBlob = null;
    for (let coba = 0; coba < 6; coba++) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(dekode.w * skala));
      c.height = Math.max(1, Math.round(dekode.h * skala));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // PNG transparan -> latar putih (bukan hitam)
      ctx.drawImage(dekode.sumber, 0, 0, c.width, c.height);
      hasilBlob = await new Promise(r => c.toBlob(r, 'image/jpeg', kualitas));
      c.width = c.height = 0; // lepaskan memori kanvas segera (penting di HP RAM kecil)
      if (!hasilBlob) throw new Error('Gagal memproses foto. Coba lagi.');
      if (hasilBlob.size <= targetByte) break;
      kualitas = Math.max(0.55, kualitas - 0.08);
      skala *= 0.85;
    }
    dekode.tutup();
    return { blob: hasilBlob };
  },

  blobKeBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () => reject(new Error('Gagal membaca foto.'));
      r.readAsDataURL(blob);
    });
  }
};

const BuktiUI = {
  _s: null,
  _el(id) { return document.getElementById(id); },
  _tunggu(ms) { return new Promise(r => setTimeout(r, ms)); },
  _berjalan(i) { return i.status === 'proses' || i.status === 'antre' || i.status === 'unggah'; },

  // Menampilkan halaman unggah; Promise selesai saat siswa boleh melihat nilai (semua foto terverifikasi / dilewati).
  buka({ mode, sesiId, judul, pemulihan, nilai, lulus, ujianId, fotoAwal }) {
    return new Promise(resolve => {
      // fotoAwal: foto yang SUDAH tersimpan di server (mis. halaman dimuat ulang) -> tampil langsung berstatus Terkirim
      const itemAwal = (fotoAwal || []).map(f => ({ uid: 's' + f.id, kunci: '', nama: f.nama || 'foto.jpg', status: 'ok', galat: '', blob: null, previewUrl: f.url || '', serverId: f.id }));
      BuktiUI._s = { mode, sesiId, items: itemAwal, mengunggah: false, sibuk: false, selesai: false, resolve };
      // Ingat bahwa siswa sedang di langkah ini: bila halaman sampai dimuat ulang, langsung dikembalikan ke sini (bukan ke beranda).
      BuktiTertunda.simpan({ userId: state.user && state.user.id, user: state.user, sesiId, mode, judul, nilai, lulus, ujianId });
      KumpulUI.sembunyikanSemua();
      UI.tampilkan('bukti-screen');
      window.scrollTo(0, 0);
      BuktiUI._el('bukti-judul-ujian').textContent = judul || '-';
      BuktiUI._el('bukti-terkirim-sub').textContent = pemulihan
        ? (itemAwal.length ? 'Halaman dimuat ulang. Nilai Anda aman di server; selesaikan langkah ini untuk melihat nilai.' : 'Nilai Anda sudah tersimpan, tetapi bukti orak-orik belum diunggah.')
        : 'Nilai Anda sudah tersimpan aman di server.';
      BuktiUI._el('bukti-sub').textContent = mode === 'wajib'
        ? 'Foto kertas coretan (orak-orik) yang Anda pakai saat mengerjakan, lalu unggah di sini. Wajib minimal 1 foto. Setelah semua foto terkirim, nilai akhir Anda akan ditampilkan.'
        : 'Foto kertas coretan (orak-orik) Anda lalu unggah di sini. Langkah ini opsional. Setelah selesai, nilai akhir Anda akan ditampilkan.';
      BuktiUI.render();
      BuktiUI._pasangPenjaga();
    });
  },

  // ---------------- PENJAGA HALAMAN: siswa tidak boleh meninggalkan halaman sebelum bukti terkirim ----------------
  // Terkunci bila: bukti WAJIB dan belum ada satu pun foto terkirim, ATAU ada foto yang masih diproses/dikirim/gagal.
  // (Mode opsional: hanya terkunci selama ada foto yang belum selesai terkirim.) Setelah semua foto berstatus Terkirim,
  // kunci terbuka. Yang dijaga: tombol Back, F5/Ctrl+R, Alt+Kiri, tutup/muat-ulang tab (peringatan browser), tombol Keluar.
  // Screenshot TIDAK dihalangi (tidak ada pemblokiran tombol PrintScreen/Win+Shift+S).
  _perluTahan() {
    const s = BuktiUI._s;
    if (!s || s.selesai) return false;
    const belumBeres = s.items.some(i => i.status !== 'ok');
    return s.mode === 'wajib' ? (belumBeres || s.items.length === 0) : belumBeres;
  },
  _pesanTahan() {
    const s = BuktiUI._s;
    if (s && s.items.some(i => i.status !== 'ok')) {
      return { judul: 'Foto Belum Selesai Terkirim', pesan: 'Ada foto yang **belum selesai dikirim ke server**.\nAnda **tidak bisa meninggalkan halaman ini** sebelum semua foto berstatus **Terkirim**.\n\nTunggu sampai selesai, atau ketuk **Coba lagi** pada foto yang gagal.' };
    }
    return { judul: 'Bukti Belum Diunggah', pesan: 'Bukti orak-orik jawaban Anda **belum diunggah dan dikirim ke server**.\nAnda **tidak bisa meninggalkan halaman ini**.\n\nUnggah terlebih dahulu foto bukti orak-orik, tunggu sampai berstatus **Terkirim**, lalu tekan **Selesai & Lihat Nilai**.' };
  },
  // true bila peringatan ditampilkan (artinya aksi keluar harus dibatalkan)
  peringatanKeluar() {
    if (!BuktiUI._perluTahan()) return false;
    const t = BuktiUI._pesanTahan();
    Dialog.info({ judul: t.judul, tipe: 'danger', ikon: 'fa-lock', pesan: t.pesan, teksYa: 'Mengerti, Lanjut Unggah', tanpaAntre: true });
    return true;
  },
  _onPopState() {
    if (!BuktiUI._perluTahan()) return;
    try { history.pushState({ bukti: 1 }, '', location.href); } catch (e) { /* abaikan */ } // batalkan "kembali": tetap di halaman ini
    BuktiUI.peringatanKeluar();
  },
  _onBeforeUnload(e) {
    if (!BuktiUI._perluTahan()) return;
    e.preventDefault();
    e.returnValue = 'Bukti orak-orik belum diunggah dan dikirim. Anda tidak bisa meninggalkan halaman ini.';
    return e.returnValue;
  },
  _onKeyTahan(e) {
    if (!BuktiUI._perluTahan()) return;
    const k = String(e.key || '').toLowerCase();
    const muatUlang = k === 'f5' || ((e.ctrlKey || e.metaKey) && k === 'r');
    const kembali = e.altKey && (k === 'arrowleft' || k === 'arrowright');
    if (muatUlang || kembali) { e.preventDefault(); e.stopPropagation(); BuktiUI.peringatanKeluar(); }
  },
  // ---------------- WAJIB LAYAR PENUH selama bukti belum terkirim ----------------
  // Layar penuh tidak bisa dipaksa oleh browser tanpa ketukan pengguna, jadi bila gagal (mis. halaman dimuat ulang)
  // muncul penutup berisi tombol "Masuk Layar Penuh". Keluar layar penuh / pindah tab TIDAK menambah pelanggaran
  // (nilai sudah tersimpan), tetapi memunculkan peringatan wajib unggah bukti. Saat siswa membuka kamera/galeri
  // ada masa tenggang agar tidak dianggap meninggalkan halaman. Bila perangkat tidak mendukung layar penuh
  // (mis. iPhone), pembatasan ini dilewati.
  _graceSampai: 0,
  _pergi: false,
  _fsDidukung() { const el = document.documentElement; return !!(el.requestFullscreen || el.webkitRequestFullscreen); },
  _adaFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  _mintaFullscreen() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return Promise.resolve(false);
    try {
      return Promise.resolve(req.call(el)).then(() => {
        try { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).catch(() => {}); } catch (e) { /* abaikan */ }
        return true;
      }).catch(() => false);
    } catch (e) { return Promise.resolve(false); }
  },
  _keluarFullscreen() {
    try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) { /* abaikan */ }
    try {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (e) { /* abaikan */ }
  },
  _overlayFs(tampil) {
    let ov = document.getElementById('bukti-fs-overlay');
    if (!ov) {
      if (!tampil) return;
      ov = document.createElement('div');
      ov.id = 'bukti-fs-overlay';
      ov.className = 'hidden';
      ov.innerHTML = `<div class="fs-kartu" role="alertdialog" aria-modal="true" aria-labelledby="fs-judul">
        <div class="fs-ikon"><i class="fa-solid fa-expand"></i></div>
        <h3 id="fs-judul">Wajib Layar Penuh</h3>
        <p>Anda <strong>wajib mengunggah bukti orak-orik jawaban</strong>. Halaman ini harus tetap dalam <strong>layar penuh</strong> sampai semua foto berstatus <strong>Terkirim</strong>.</p>
        <button type="button" class="accent" id="fs-tombol"><i class="fa-solid fa-expand"></i> Masuk Layar Penuh</button>
      </div>`;
      document.body.appendChild(ov);
      ov.querySelector('#fs-tombol').addEventListener('click', () => { BuktiUI._mintaFullscreen().then(() => BuktiUI._periksaFullscreen()); });
    }
    ov.classList.toggle('hidden', !tampil);
    if (tampil) { const t = ov.querySelector('#fs-tombol'); if (t && !document.querySelector('.dlg-backdrop, .bk-sheet-backdrop')) t.focus(); }
  },
  // Tampilkan/sembunyikan penutup sesuai kondisi saat ini. Dipanggil tiap render() dan tiap perubahan layar penuh.
  _periksaFullscreen() {
    const perlu = BuktiUI._perluTahan() && BuktiUI._fsDidukung();
    BuktiUI._overlayFs(perlu && !BuktiUI._adaFullscreen());
  },
  _peringatanLayarPenuh(pesan) {
    if (!BuktiUI._perluTahan()) return;
    const t = BuktiUI._pesanTahan();
    Dialog.info({ judul: 'Wajib Unggah Bukti', tipe: 'danger', ikon: 'fa-lock', pesan: pesan + '\n\n' + t.pesan, teksYa: BuktiUI._fsDidukung() ? 'Mengerti, Kembali ke Layar Penuh' : 'Mengerti, Lanjut Unggah', tanpaAntre: true })
      .then(() => { if (BuktiUI._s && BuktiUI._perluTahan()) BuktiUI._mintaFullscreen().then(() => BuktiUI._periksaFullscreen()); });
  },
  _onFsChange() {
    if (!BuktiUI._s) return;
    BuktiUI._periksaFullscreen();
    if (BuktiUI._adaFullscreen() || !BuktiUI._perluTahan() || !BuktiUI._fsDidukung()) return;
    if (Date.now() < BuktiUI._graceSampai) return; // sedang membuka kamera/galeri
    BuktiUI._peringatanLayarPenuh('Anda **keluar dari layar penuh**.');
  },
  _onVisibilitas() {
    if (!BuktiUI._s) return;
    if (document.hidden) { BuktiUI._pergi = Date.now() >= BuktiUI._graceSampai; return; }
    BuktiUI._graceSampai = Math.min(BuktiUI._graceSampai, Date.now() + 2500);
    if (BuktiUI._pergi) {
      BuktiUI._pergi = false;
      if (BuktiUI._perluTahan()) BuktiUI._peringatanLayarPenuh('Anda **berpindah tab/aplikasi** dari halaman ini.');
    }
    BuktiUI._periksaFullscreen();
  },
  _onFokusKembali() { if (BuktiUI._s) BuktiUI._graceSampai = Math.min(BuktiUI._graceSampai, Date.now() + 2500); },
  _mulaiGrace() { BuktiUI._graceSampai = Date.now() + 180000; },
  _akhiriGrace() { BuktiUI._graceSampai = Date.now() + 2500; },

  _guardAktif: false,
  _pasangPenjaga() {
    BuktiUI._guardAktif = true;
    ['bukti-input-kamera', 'bukti-input-galeri'].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      el.addEventListener('click', BuktiUI._mulaiGrace);
      el.addEventListener('change', BuktiUI._akhiriGrace);
      el.addEventListener('cancel', BuktiUI._akhiriGrace);
    });
    document.addEventListener('fullscreenchange', BuktiUI._onFsChange);
    document.addEventListener('webkitfullscreenchange', BuktiUI._onFsChange);
    document.addEventListener('visibilitychange', BuktiUI._onVisibilitas);
    window.addEventListener('focus', BuktiUI._onFokusKembali);
    window.addEventListener('pageshow', BuktiUI._onFokusKembali);
    BuktiUI._graceSampai = 0; BuktiUI._pergi = false;
    if (BuktiUI._perluTahan() && BuktiUI._fsDidukung()) BuktiUI._mintaFullscreen().then(() => BuktiUI._periksaFullscreen());
    try { history.pushState({ bukti: 1 }, '', location.href); } catch (e) { /* abaikan */ }
    window.addEventListener('popstate', BuktiUI._onPopState);
    window.addEventListener('beforeunload', BuktiUI._onBeforeUnload);
    document.addEventListener('keydown', BuktiUI._onKeyTahan, true);
    document.documentElement.classList.add('bukti-terkunci');
    document.body.classList.add('bukti-terkunci');
  },
  _lepasPenjaga() {
    BuktiUI._guardAktif = false;
    ['bukti-input-kamera', 'bukti-input-galeri'].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      el.removeEventListener('click', BuktiUI._mulaiGrace);
      el.removeEventListener('change', BuktiUI._akhiriGrace);
      el.removeEventListener('cancel', BuktiUI._akhiriGrace);
    });
    document.removeEventListener('fullscreenchange', BuktiUI._onFsChange);
    document.removeEventListener('webkitfullscreenchange', BuktiUI._onFsChange);
    document.removeEventListener('visibilitychange', BuktiUI._onVisibilitas);
    window.removeEventListener('focus', BuktiUI._onFokusKembali);
    window.removeEventListener('pageshow', BuktiUI._onFokusKembali);
    BuktiUI._overlayFs(false);
    BuktiUI._keluarFullscreen();
    window.removeEventListener('popstate', BuktiUI._onPopState);
    window.removeEventListener('beforeunload', BuktiUI._onBeforeUnload);
    document.removeEventListener('keydown', BuktiUI._onKeyTahan, true);
    document.documentElement.classList.remove('bukti-terkunci');
    document.body.classList.remove('bukti-terkunci');
  },

  // Dipanggil saat aplikasi dibuka lagi (mis. halaman dimuat ulang) dan siswa masih di langkah unggah bukti.
  async pulihkanTertunda() {
    const d = BuktiTertunda.baca();
    if (!d || !state.user || String(d.userId) !== String(state.user.id)) return; // catatan siswa lain di perangkat ini: biarkan (kedaluwarsa sendiri)
    if (BuktiUI._s) return; // sudah di halaman unggah
    state.sesiId = d.sesiId;
    state.ujian = { id: d.ujianId, judul: d.judul };
    state.submitting = true;
    let awal = [];
    try { const cek = await api('getBuktiOrek', { sesiId: d.sesiId, siswaId: state.user.id }); if (cek && cek.ok) awal = cek.data || []; } catch (e) { /* tampil tanpa foto awal */ }
    await BuktiUI.buka({ mode: d.mode, sesiId: d.sesiId, judul: d.judul, nilai: d.nilai, lulus: d.lulus, ujianId: d.ujianId, pemulihan: true, fotoAwal: awal });
    state.submitting = false;
    ExamEngine.tampilkanHasil(d.nilai, d.lulus, d.judul);
  },

  // Tombol "+" / tile "Tambah foto" -> lembar pilihan: Kamera atau Galeri.
  // PENTING: input.click() dipanggil SINKRON di dalam handler klik tombol pilihan (bukan setelah await) supaya
  // browser (terutama Safari/iPhone) tetap menganggapnya aksi pengguna dan membuka kamera/galeri.
  bukaPilihan() {
    const s = BuktiUI._s;
    if (!s || s.sibuk || s.items.length >= BuktiFoto.MAKS_FOTO || document.getElementById('bk-sheet')) return;
    const wrap = document.createElement('div');
    wrap.id = 'bk-sheet';
    wrap.className = 'bk-sheet-backdrop';
    wrap.innerHTML = `<div class="bk-sheet" role="dialog" aria-modal="true" aria-label="Tambah foto bukti">
      <div class="bk-sheet-judul">Tambah Foto Bukti</div>
      <div class="bk-sheet-sub">Sisa ${BuktiFoto.MAKS_FOTO - s.items.length} foto. Pilih sumber foto:</div>
      <button type="button" class="bk-sheet-opsi" data-sumber="kamera">
        <span class="bk-sheet-ikon"><i class="fa-solid fa-camera"></i></span>
        <span class="bk-sheet-teks"><b>Ambil Foto</b><small>Foto kertas coretan langsung memakai kamera</small></span>
        <i class="fa-solid fa-chevron-right bk-sheet-panah"></i>
      </button>
      <button type="button" class="bk-sheet-opsi" data-sumber="galeri">
        <span class="bk-sheet-ikon"><i class="fa-solid fa-images"></i></span>
        <span class="bk-sheet-teks"><b>Pilih dari Galeri</b><small>Boleh pilih beberapa foto sekaligus (JPG, PNG, HEIC)</small></span>
        <i class="fa-solid fa-chevron-right bk-sheet-panah"></i>
      </button>
      <button type="button" class="bk-sheet-batal" data-sumber="batal">Batal</button>
    </div>`;
    document.body.appendChild(wrap);
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); tutup(); } };
    const tutup = () => { document.removeEventListener('keydown', onKey, true); wrap.remove(); };
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sumber]');
      if (b) {
        const sumber = b.dataset.sumber;
        tutup();
        if (sumber === 'kamera') BuktiUI.pilihKamera();
        else if (sumber === 'galeri') document.getElementById('bukti-input-galeri').click();
        return;
      }
      if (e.target === wrap) tutup();
    });
    const pertama = wrap.querySelector('.bk-sheet-opsi'); if (pertama) pertama.focus();
  },

  // Satu pintu untuk semua tombol "Kamera": HP -> kamera bawaan (sinkron dari klik); laptop/PC -> webcam di browser.
  pilihKamera() {
    const s = BuktiUI._s;
    if (!s || s.sibuk) return;
    // Kamera DI DALAM halaman (getUserMedia): siswa TIDAK pindah ke aplikasi kamera HP, jadi Chrome tidak ikut dimatikan
    // sistem saat RAM HP kecil (penyebab siswa terlempar ke login). Aplikasi kamera bawaan HP hanya jadi cadangan.
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext) BuktiKamera.buka();
    else if (BuktiFoto.perangkatSeluler()) document.getElementById('bukti-input-kamera').click();
    else BuktiKamera.buka();
  },

  dariInput(input) {
    const files = Array.from(input.files || []);
    input.value = ''; // supaya foto yang sama bisa dipilih lagi
    BuktiUI.tambah(files);
  },

  async tambah(files) {
    const s = BuktiUI._s;
    if (!s || !files.length) return;
    const sisa = BuktiFoto.MAKS_FOTO - s.items.length;
    if (sisa <= 0) { toast('Maksimal ' + BuktiFoto.MAKS_FOTO + ' foto.', 'error'); return; }
    if (files.length > sisa) toast('Maksimal ' + BuktiFoto.MAKS_FOTO + ' foto. ' + (files.length - sisa) + ' foto diabaikan.', 'error');
    const baru = files.slice(0, sisa).map((f, n) => ({
      uid: 'f' + Date.now().toString(36) + n + Math.random().toString(36).slice(2, 6),
      kunci: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
      nama: f.name || 'foto.jpg', status: 'proses', galat: '', blob: null, previewUrl: '', serverId: '', _file: f
    }));
    s.items.push(...baru);
    BuktiUI.render();
    for (const it of baru) { // berurutan: hemat memori untuk foto HEIC/resolusi tinggi
      if (!s.items.includes(it)) continue;
      try {
        const hasil = await BuktiFoto.proses(it._file);
        it.blob = hasil.blob;
        it.previewUrl = URL.createObjectURL(hasil.blob);
        it.status = 'antre';
      } catch (e) {
        it.status = 'gagal'; it.galat = e.message || 'Foto tidak bisa diproses.';
      }
      it._file = null;
      BuktiUI.render();
      BuktiUI._jalankanAntrean();
    }
  },

  async _jalankanAntrean() {
    const s = BuktiUI._s;
    if (!s || s.mengunggah) return;
    s.mengunggah = true;
    try {
      let it;
      while (BuktiUI._s === s && (it = s.items.find(x => x.status === 'antre'))) {
        it.status = 'unggah'; BuktiUI.render();
        await BuktiUI._unggah(it);
        BuktiUI.render();
      }
    } finally { s.mengunggah = false; BuktiUI.render(); }
  },

  async _unggah(it) {
    const s = BuktiUI._s;
    let base64;
    try { base64 = await BuktiFoto.blobKeBase64(it.blob); } catch (e) { it.status = 'gagal'; it.galat = e.message; return; }
    const fatal = /bukan milik|tidak ditemukan|tidak diaktifkan|Maksimal|Format gambar|Selesaikan ujian|penuh/i;
    for (let k = 1; k <= 4; k++) {
      const res = await api('uploadBuktiOrek', {
        sesiId: s.sesiId, siswaId: state.user.id, base64, mimeType: 'image/jpeg', kunci: it.kunci,
        filename: it.nama.replace(/\.[^.]+$/, '') + '.jpg'
      });
      if (res && res.ok && Number(res.bytes) === it.blob.size) {
        it.status = 'ok'; it.serverId = res.id; it.galat = '';
        return;
      }
      if (res && res.ok) { // server menyimpan, tapi ukurannya beda -> hapus lalu kirim ulang dgn kunci baru
        it.galat = 'Ukuran berkas di server tidak cocok';
        try { await api('hapusBuktiOrek', { id: res.id, sesiId: s.sesiId, siswaId: state.user.id }); } catch (e) { /* abaikan */ }
        it.kunci = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      } else {
        it.galat = (res && res.error) || 'Gagal mengirim foto';
        if (fatal.test(it.galat)) break;
      }
      if (k < 4) await BuktiUI._tunggu(900 * k);
    }
    it.status = 'gagal';
  },

  ulang(uid) {
    const s = BuktiUI._s; const it = s && s.items.find(x => x.uid === uid);
    if (!it || !it.blob || it.status !== 'gagal') return;
    it.status = 'antre'; it.galat = '';
    BuktiUI.render();
    BuktiUI._jalankanAntrean();
  },

  async hapus(uid) {
    const s = BuktiUI._s; const it = s && s.items.find(x => x.uid === uid);
    if (!it || it.status === 'unggah' || it.status === 'proses') return;
    if (it.status === 'ok' && it.serverId) {
      const res = await api('hapusBuktiOrek', { id: it.serverId, sesiId: s.sesiId, siswaId: state.user.id });
      if (!res || !res.ok) { toast('Gagal menghapus foto dari server. Coba lagi.', 'error'); return; }
    }
    if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
    s.items = s.items.filter(x => x.uid !== uid);
    BuktiUI.render();
  },

  async lewati() {
    const s = BuktiUI._s;
    if (!s || s.mode !== 'opsional' || s.items.length) return;
    const ya = await Dialog.konfirmasi({
      judul: 'Lewati Unggah Bukti?', tipe: 'warning', ikon: 'fa-forward',
      pesan: 'Anda tidak akan mengunggah foto coretan untuk ujian ini. Nilai akhir akan langsung ditampilkan.',
      teksYa: 'Ya, Lewati', teksBatal: 'Kembali'
    });
    if (ya) BuktiUI._selesai();
  },

  // Verifikasi akhir: daftar foto di SERVER harus memuat semua foto yang ditandai terkirim.
  async lanjut() {
    const s = BuktiUI._s;
    if (!s || s.sibuk || s.selesai) return;
    if (s.items.some(BuktiUI._berjalan)) { toast('Tunggu sampai semua foto selesai dikirim.', 'info'); return; }
    if (s.items.some(i => i.status === 'gagal')) { toast('Ada foto yang gagal terkirim. Ketuk "Coba lagi" atau hapus foto tersebut.', 'error'); return; }
    const terkirim = s.items.filter(i => i.status === 'ok');
    if (s.mode === 'wajib' && terkirim.length === 0) { toast('Unggah minimal 1 foto bukti orak-orik.', 'error'); return; }
    s.sibuk = true; BuktiUI.render();
    try {
      if (terkirim.length) {
        const cek = await api('getBuktiOrek', { sesiId: s.sesiId, siswaId: state.user.id });
        if (!cek || !cek.ok) { toast('Gagal memeriksa kiriman: ' + ((cek && cek.error) || 'koneksi bermasalah') + '. Coba lagi.', 'error'); return; }
        const idServer = new Set((cek.data || []).map(x => x.id));
        const hilang = terkirim.filter(i => !idServer.has(i.serverId));
        if (hilang.length) {
          hilang.forEach(i => { i.status = 'gagal'; i.galat = 'Belum tercatat di server'; });
          toast(hilang.length + ' foto belum tercatat di server. Ketuk "Coba lagi" pada foto tersebut.', 'error');
          return;
        }
      }
      toast(terkirim.length ? 'Semua foto bukti sudah diterima server ✓' : 'Dilanjutkan tanpa foto.', 'success');
      BuktiUI._selesai();
    } finally {
      if (BuktiUI._s === s) { s.sibuk = false; BuktiUI.render(); }
    }
  },

  _selesai() {
    const s = BuktiUI._s;
    if (!s || s.selesai) return;
    s.selesai = true;
    BuktiUI._lepasPenjaga();
    BuktiTertunda.hapus();
    s.items.forEach(i => { if (i.previewUrl) URL.revokeObjectURL(i.previewUrl); });
    BuktiUI._s = null;
    s.resolve();
  },

  render() {
    const s = BuktiUI._s;
    if (!s) return;
    if (BuktiUI._guardAktif) BuktiUI._periksaFullscreen(); // penutup layar penuh hilang sendiri saat semua foto terkirim
    const total = s.items.length;
    const ok = s.items.filter(i => i.status === 'ok').length;
    const gagal = s.items.filter(i => i.status === 'gagal').length;
    const sibukN = s.items.filter(BuktiUI._berjalan).length;
    const ikon = { ok: 'fa-circle-check', unggah: 'fa-spinner fa-spin', proses: 'fa-spinner fa-spin', antre: 'fa-clock', gagal: 'fa-triangle-exclamation' };
    const label = { ok: 'Terkirim', unggah: 'Mengirim...', proses: 'Memproses...', antre: 'Menunggu giliran' };
    const tileTambah = total < BuktiFoto.MAKS_FOTO ? `
      <div class="bk-tambah ${s.sibuk ? 'nonaktif' : ''}" role="button" tabindex="0" aria-label="Tambah foto: pilih kamera atau galeri"
           onclick="BuktiUI.bukaPilihan()" onkeydown="if (event.target === this && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); BuktiUI.bukaPilihan(); }">
        <span class="bk-plus"><i class="fa-solid fa-plus"></i></span>
        <span class="bk-tambah-judul">Tambah foto</span>
        <span class="bk-tambah-sisa">Sisa ${BuktiFoto.MAKS_FOTO - total} foto</span>
        <div class="bk-tambah-aksi">
          <button type="button" class="bk-btn-kamera" onclick="event.stopPropagation(); BuktiUI.pilihKamera()"><i class="fa-solid fa-camera"></i> Kamera</button>
          <button type="button" class="bk-btn-galeri" onclick="event.stopPropagation(); document.getElementById('bukti-input-galeri').click()"><i class="fa-solid fa-images"></i> Galeri</button>
        </div>
      </div>` : '';
    BuktiUI._el('bukti-aksi').classList.toggle('hidden', total > 0); // tombol besar hanya saat belum ada foto; selanjutnya pakai tile "+"
    BuktiUI._el('bukti-grid').innerHTML = (total === 0) ? '' : s.items.map((it, n) => `
      <div class="bk-item ${it.status}">
        <div class="bk-thumb">${it.previewUrl ? `<img src="${it.previewUrl}" alt="Foto ${n + 1}">` : '<i class="fa-solid fa-image bk-ph"></i>'}
          <span class="bk-badge"><i class="fa-solid ${ikon[it.status]}"></i></span>
        </div>
        <div class="bk-info">
          <span class="bk-nama" title="${escapeHtml_(it.nama)}">${escapeHtml_(it.nama)}</span>
          <span class="bk-status">${it.status === 'gagal' ? escapeHtml_(it.galat || 'Gagal') : label[it.status]}</span>
        </div>
        ${it.status === 'gagal' && it.blob ? `<button type="button" class="bk-ulang" onclick="BuktiUI.ulang('${it.uid}')"><i class="fa-solid fa-rotate-right"></i> Coba lagi</button>` : ''}
        <button type="button" class="bk-hapus" aria-label="Hapus foto" ${(it.status === 'unggah' || it.status === 'proses') ? 'disabled' : ''} onclick="BuktiUI.hapus('${it.uid}')"><i class="fa-solid fa-xmark"></i></button>
      </div>`).join('') + tileTambah;

    const prog = BuktiUI._el('bukti-progres');
    prog.classList.toggle('hidden', total === 0);
    BuktiUI._el('bukti-progres-isi').style.width = (total ? Math.round(ok / total * 100) : 0) + '%';
    BuktiUI._el('bukti-progres-teks').textContent = `${ok} dari ${total} foto terkirim` + (gagal ? ` • ${gagal} gagal` : '');

    let boleh = true, hint;
    if (s.sibuk) { boleh = false; hint = 'Memeriksa kiriman ke server...'; }
    else if (sibukN) { boleh = false; hint = 'Mohon tunggu, foto sedang diproses dan dikirim. Jangan tutup halaman ini.'; }
    else if (gagal) { boleh = false; hint = 'Ada foto yang gagal. Ketuk "Coba lagi" atau hapus foto tersebut.'; }
    else if (ok === 0) { boleh = false; hint = s.mode === 'wajib' ? 'Unggah minimal 1 foto bukti orak-orik untuk melihat nilai.' : 'Belum ada foto. Tambahkan foto, atau lewati langkah ini.'; }
    else hint = 'Semua foto sudah terkirim. Ketuk tombol di bawah untuk melihat nilai.';
    BuktiUI._el('bukti-hint').textContent = hint;
    const btn = BuktiUI._el('bukti-btn-lanjut');
    btn.disabled = !boleh;
    btn.innerHTML = s.sibuk ? '<i class="fa-solid fa-spinner fa-spin"></i> Memeriksa kiriman...' : '<i class="fa-solid fa-flag-checkered"></i> Selesai &amp; Lihat Nilai';
    BuktiUI._el('bukti-btn-lewati').classList.toggle('hidden', !(s.mode === 'opsional' && total === 0));
    // banner kunci: oranye "jangan keluar" selama terkunci, hijau saat semua foto sudah terkirim
    const kunci = BuktiUI._el('bukti-kunci'), tahan = BuktiUI._perluTahan();
    if (kunci) {
      kunci.classList.toggle('hidden', s.mode === 'opsional' && total === 0);
      kunci.classList.toggle('terbuka', !tahan);
      kunci.querySelector('i').className = tahan ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open';
      BuktiUI._el('bukti-kunci-teks').textContent = tahan
        ? 'Jangan keluar atau menutup halaman ini sebelum semua foto berstatus Terkirim.'
        : 'Semua foto sudah terkirim. Tekan "Selesai & Lihat Nilai" untuk melanjutkan.';
    }
  }
};

// Galeri foto bukti orak-orik untuk GURU (dibuka dari kolom "Bukti" di Rekap Nilai).
// Penampil gambar: perbesar / perkecil / putar kiri-kanan / pas layar, zoom roda mouse, geser (drag), cubit (pinch),
// klik gambar = zoom cepat. Arah putar tiap foto diingat (localStorage) supaya tidak perlu diputar lagi saat dibuka ulang.
const BuktiGaleri = {
  _s: null,
  ZOOM_MIN: 0.5, ZOOM_MAKS: 8,
  _besar(url) { return String(url || '').replace(/sz=w\d+/, 'sz=w2000'); },
  _kunciRot(f) { return 'cbt_rot_' + String(f.id || f.url).slice(-60); },
  _bacaRot(f) { try { const v = localStorage.getItem(BuktiGaleri._kunciRot(f)); return v === null ? null : (Number(v) || 0); } catch (e) { return null; } },
  _simpanRot(f, r) { try { localStorage.setItem(BuktiGaleri._kunciRot(f), String(r)); } catch (e) { /* abaikan */ } },

  buka(sesiId) {
    const r = (state.guru._rekapAktif || []).find(x => String(x.sesiId) === String(sesiId));
    const foto = r && Array.isArray(r.bukti) ? r.bukti : [];
    if (!foto.length) return;
    BuktiGaleri.tutup();
    const wrap = document.createElement('div');
    wrap.className = 'bg-backdrop';
    wrap.innerHTML = `<div class="bg-panel" role="dialog" aria-modal="true" aria-label="Bukti orak-orik">
      <div class="bg-head">
        <div><div class="bg-judul">Bukti Orak-Orik — ${escapeHtml_(r.nama)}</div>
        <div class="bg-sub">${escapeHtml_(r.kelas)} • Nilai ${fmtNilai_(r.nilai)} • ${foto.length} foto</div></div>
        <button type="button" class="bg-tutup" data-aksi="tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="bg-viewer">
        <button type="button" class="bg-nav" data-aksi="prev" aria-label="Foto sebelumnya"><i class="fa-solid fa-chevron-left"></i></button>
        <div class="bg-stage" id="bg-stage" title="Klik gambar untuk memperbesar / mengembalikan">
          <img id="bg-img" alt="Foto bukti" draggable="false">
          <div class="bg-galat hidden" id="bg-galat">Gambar gagal dimuat. Coba tombol "Buka ukuran asli" di bawah.</div>
          <div class="bg-tools" role="toolbar" aria-label="Alat gambar">
            <button type="button" data-alat="kecil" title="Perkecil ( - )"><i class="fa-solid fa-magnifying-glass-minus"></i><span class="bg-lbl">Perkecil</span></button>
            <span class="bg-zoom" id="bg-zoom">100%</span>
            <button type="button" data-alat="besar" title="Perbesar ( + )"><i class="fa-solid fa-magnifying-glass-plus"></i><span class="bg-lbl">Perbesar</span></button>
            <span class="bg-sekat"></span>
            <button type="button" data-alat="kiri" title="Putar ke kiri ( L )"><i class="fa-solid fa-rotate-left"></i><span class="bg-lbl">Putar Kiri</span></button>
            <button type="button" data-alat="kanan" title="Putar ke kanan ( R )"><i class="fa-solid fa-rotate-right"></i><span class="bg-lbl">Putar Kanan</span></button>
            <span class="bg-sekat"></span>
            <button type="button" data-alat="pas" title="Pas layar ( 0 )"><i class="fa-solid fa-expand"></i><span class="bg-lbl">Pas Layar</span></button>
          </div>
        </div>
        <button type="button" class="bg-nav" data-aksi="next" aria-label="Foto berikutnya"><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="bg-bar"><span id="bg-hitung"></span><span class="bg-petunjuk">Roda mouse = zoom • seret = geser • klik gambar = perbesar</span><a id="bg-asli" class="bg-link" rel="noopener"></a></div>
      <div class="bg-strip">${foto.map((f, i) => `<button type="button" class="bg-th" data-idx="${i}"><img src="${escapeHtml_(f.url)}" alt="Foto ${i + 1}" loading="lazy"></button>`).join('')}</div>
    </div>`;
    document.body.appendChild(wrap);
    const s = BuktiGaleri._s = { wrap, foto, idx: 0, nama: r.nama, rot: 0, zoom: 1, px: 0, py: 0, nw: 0, nh: 0, ptr: new Map(), gerak: false, rotTerakhir: 0 };
    s.onKey = (e) => {
      const k = e.key;
      if (k === 'Escape') { e.stopPropagation(); BuktiGaleri.tutup(); }
      else if (k === 'ArrowLeft') BuktiGaleri.geser(-1);
      else if (k === 'ArrowRight') BuktiGaleri.geser(1);
      else if (k === '+' || k === '=') { e.preventDefault(); BuktiGaleri.ubahZoom(1.25); }
      else if (k === '-' || k === '_') { e.preventDefault(); BuktiGaleri.ubahZoom(0.8); }
      else if (k === '0') { e.preventDefault(); BuktiGaleri.pas(); }
      else if (k === 'r' || k === 'R') { e.preventDefault(); BuktiGaleri.putar(90); }
      else if (k === 'l' || k === 'L') { e.preventDefault(); BuktiGaleri.putar(-90); }
    };
    document.addEventListener('keydown', s.onKey, true);

    let mulaiDiLatar = false;
    wrap.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === wrap; });
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap && mulaiDiLatar) { BuktiGaleri.tutup(); return; }
      const th = e.target.closest('[data-idx]');
      if (th) { BuktiGaleri.tampil(Number(th.dataset.idx)); return; }
      const alat = e.target.closest('[data-alat]');
      if (alat) {
        const a = alat.dataset.alat;
        if (a === 'besar') BuktiGaleri.ubahZoom(1.25);
        else if (a === 'kecil') BuktiGaleri.ubahZoom(0.8);
        else if (a === 'kiri') BuktiGaleri.putar(-90);
        else if (a === 'kanan') BuktiGaleri.putar(90);
        else if (a === 'pas') BuktiGaleri.pas();
        return;
      }
      const aksi = e.target.closest('[data-aksi]');
      if (!aksi) return;
      if (aksi.dataset.aksi === 'tutup') BuktiGaleri.tutup();
      else BuktiGaleri.geser(aksi.dataset.aksi === 'next' ? 1 : -1);
    });

    // --- interaksi pada kanvas gambar: roda = zoom, drag = geser, 2 jari = cubit, klik = zoom cepat ---
    const stage = wrap.querySelector('#bg-stage');
    const titikPusat = (e) => { const b = stage.getBoundingClientRect(); return { x: e.clientX - (b.left + b.width / 2), y: e.clientY - (b.top + b.height / 2) }; };
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = titikPusat(e);
      BuktiGaleri.setZoom(s.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), p.x, p.y);
    }, { passive: false });
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.bg-tools') || (e.button !== undefined && e.button > 0)) return;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
      s.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (s.ptr.size === 1) { s.gerak = false; s.total = 0; }
      if (s.ptr.size === 2) { const [a, b] = Array.from(s.ptr.values()); s.jarakAwal = Math.hypot(a.x - b.x, a.y - b.y) || 1; s.zoomAwal = s.zoom; s.gerak = true; }
    });
    stage.addEventListener('pointermove', (e) => {
      const lama = s.ptr.get(e.pointerId);
      if (!lama) return;
      const baru = { x: e.clientX, y: e.clientY };
      if (s.ptr.size >= 2) {
        s.ptr.set(e.pointerId, baru);
        const [a, b] = Array.from(s.ptr.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const bb = stage.getBoundingClientRect();
        BuktiGaleri.setZoom(s.zoomAwal * d / s.jarakAwal, (a.x + b.x) / 2 - (bb.left + bb.width / 2), (a.y + b.y) / 2 - (bb.top + bb.height / 2));
        return;
      }
      const dx = baru.x - lama.x, dy = baru.y - lama.y;
      s.ptr.set(e.pointerId, baru);
      s.total += Math.abs(dx) + Math.abs(dy);
      if (s.total > 4) s.gerak = true;
      if (s.gerak) { s.px += dx; s.py += dy; BuktiGaleri._klem(); BuktiGaleri._terapkan(); stage.classList.add('menggeser'); }
    });
    const lepas = (e) => {
      if (!s.ptr.has(e.pointerId)) return;
      const hanyaSatu = s.ptr.size === 1;
      s.ptr.delete(e.pointerId);
      stage.classList.remove('menggeser');
      if (hanyaSatu && !s.gerak && e.type === 'pointerup') { // klik (bukan geser): zoom cepat di titik klik
        const p = titikPusat(e);
        if (s.zoom > 1.05) { s.zoom = 1; s.px = 0; s.py = 0; BuktiGaleri._terapkan(); }
        else BuktiGaleri.setZoom(2.5, p.x, p.y);
      }
    };
    stage.addEventListener('pointerup', lepas);
    stage.addEventListener('pointercancel', lepas);

    BuktiGaleri.tampil(0);
  },

  _ukuran() { const st = BuktiGaleri._s.wrap.querySelector('#bg-stage'); return { w: st.clientWidth || 800, h: st.clientHeight || 500 }; },
  _dimRotasi() { const s = BuktiGaleri._s, tegak = s.rot % 180 === 0; return { w: tegak ? s.nw : s.nh, h: tegak ? s.nh : s.nw }; },
  _fit() {
    const s = BuktiGaleri._s; if (!s.nw || !s.nh) return 1;
    const u = BuktiGaleri._ukuran(), d = BuktiGaleri._dimRotasi();
    return Math.min(u.w / d.w, u.h / d.h, 1);
  },
  _skala() { return BuktiGaleri._fit() * BuktiGaleri._s.zoom; },
  _klem() { // gambar tidak boleh "hilang": bila lebih kecil dari kanvas -> di tengah; bila lebih besar -> sampai tepi
    const s = BuktiGaleri._s, u = BuktiGaleri._ukuran(), d = BuktiGaleri._dimRotasi(), k = BuktiGaleri._skala();
    const mx = Math.max(0, (d.w * k - u.w) / 2), my = Math.max(0, (d.h * k - u.h) / 2);
    s.px = Math.max(-mx, Math.min(mx, s.px)); s.py = Math.max(-my, Math.min(my, s.py));
  },
  _terapkan() {
    const s = BuktiGaleri._s; if (!s) return;
    const img = s.wrap.querySelector('#bg-img');
    if (s.nw && s.nh) {
      img.style.width = s.nw + 'px'; img.style.height = s.nh + 'px';
      img.style.marginLeft = (-s.nw / 2) + 'px'; img.style.marginTop = (-s.nh / 2) + 'px';
      img.style.transform = `translate(${s.px.toFixed(1)}px, ${s.py.toFixed(1)}px) rotate(${s.rot}deg) scale(${BuktiGaleri._skala().toFixed(4)})`;
    }
    s.wrap.querySelector('#bg-zoom').textContent = Math.round(s.zoom * 100) + '%';
    const u = BuktiGaleri._ukuran(), d = BuktiGaleri._dimRotasi(), k = BuktiGaleri._skala();
    s.wrap.querySelector('#bg-stage').classList.toggle('geser', d.w * k > u.w + 1 || d.h * k > u.h + 1);
    const tbl = (a) => s.wrap.querySelector(`[data-alat="${a}"]`);
    tbl('kecil').disabled = s.zoom <= BuktiGaleri.ZOOM_MIN + 1e-6;
    tbl('besar').disabled = s.zoom >= BuktiGaleri.ZOOM_MAKS - 1e-6;
  },

  // zoom relatif terhadap "pas layar" (100%); titik (cx, cy) = posisi kursor dari pusat kanvas, tetap di tempatnya
  setZoom(z, cx = 0, cy = 0) {
    const s = BuktiGaleri._s; if (!s) return;
    z = Math.max(BuktiGaleri.ZOOM_MIN, Math.min(BuktiGaleri.ZOOM_MAKS, z));
    const k = z / s.zoom;
    s.px = cx - k * (cx - s.px); s.py = cy - k * (cy - s.py);
    s.zoom = z;
    BuktiGaleri._klem(); BuktiGaleri._terapkan();
  },
  ubahZoom(faktor) { const s = BuktiGaleri._s; if (s) BuktiGaleri.setZoom(s.zoom * faktor); },
  pas() { const s = BuktiGaleri._s; if (!s) return; s.zoom = 1; s.px = 0; s.py = 0; BuktiGaleri._terapkan(); },
  putar(derajat) {
    const s = BuktiGaleri._s; if (!s) return;
    s.rot = ((s.rot + derajat) % 360 + 360) % 360;
    s.rotTerakhir = s.rot;
    BuktiGaleri._simpanRot(s.foto[s.idx], s.rot);
    s.zoom = 1; s.px = 0; s.py = 0; // setelah diputar, tampilkan utuh supaya langsung terbaca
    BuktiGaleri._terapkan();
  },

  geser(d) {
    const s = BuktiGaleri._s; if (!s) return;
    BuktiGaleri.tampil((s.idx + d + s.foto.length) % s.foto.length);
  },

  tampil(i) {
    const s = BuktiGaleri._s; if (!s) return;
    s.idx = i;
    const f = s.foto[i];
    const simpan = BuktiGaleri._bacaRot(f);
    s.rot = simpan !== null ? simpan : s.rotTerakhir; // foto belum pernah diputar: ikut arah putar terakhir (biasanya satu HP = satu orientasi)
    s.zoom = 1; s.px = 0; s.py = 0; s.nw = 0; s.nh = 0;
    const img = s.wrap.querySelector('#bg-img'), galat = s.wrap.querySelector('#bg-galat');
    galat.classList.add('hidden'); img.classList.remove('hidden', 'siap');
    img.onload = () => { if (BuktiGaleri._s !== s || s.idx !== i) return; s.nw = img.naturalWidth || 1; s.nh = img.naturalHeight || 1; img.classList.add('siap'); BuktiGaleri._terapkan(); };
    img.onerror = () => { img.classList.add('hidden'); galat.classList.remove('hidden'); };
    img.src = BuktiGaleri._besar(f.url);
    s.wrap.querySelector('#bg-hitung').textContent = `Foto ${i + 1} dari ${s.foto.length}`;
    const a = s.wrap.querySelector('#bg-asli');
    if (String(f.url).startsWith('data:')) { // Mode Lokal: foto tersimpan di perangkat ini -> tawarkan unduh
      a.removeAttribute('target'); a.href = f.url; a.download = 'bukti-orak-orik-' + String(s.nama).replace(/\W+/g, '-') + '-' + (i + 1) + '.jpg';
      a.innerHTML = '<i class="fa-solid fa-download"></i> Unduh foto';
    } else {
      a.removeAttribute('download'); a.href = f.urlAsli || f.url; a.target = '_blank';
      a.innerHTML = '<i class="fa-solid fa-up-right-from-square"></i> Buka ukuran asli';
    }
    s.wrap.querySelectorAll('.bg-th').forEach((b, n) => b.classList.toggle('aktif', n === i));
    const aktif = s.wrap.querySelector('.bg-th.aktif'); if (aktif && aktif.scrollIntoView) aktif.scrollIntoView({ block: 'nearest', inline: 'center' });
    BuktiGaleri._terapkan();
  },

  tutup() {
    const s = BuktiGaleri._s; if (!s) return;
    document.removeEventListener('keydown', s.onKey, true);
    s.wrap.remove();
    BuktiGaleri._s = null;
  }
};

// Kamera web untuk laptop/PC: pratinjau langsung, tombol jepret, ulangi, ganti kamera, "tambah lagi".
const BuktiKamera = {
  _s: null,

  _pesanGalat(e) {
    const n = (e && e.name) || '';
    if (/NotAllowed|PermissionDenied|Security/.test(n)) return 'Izin kamera ditolak. Klik ikon kamera/gembok di bilah alamat browser, pilih "Izinkan", lalu tekan Coba Lagi.';
    if (/NotFound|DevicesNotFound/.test(n)) return 'Kamera tidak ditemukan di perangkat ini. Gunakan tombol Pilih dari Galeri.';
    if (/NotReadable|TrackStart|Abort/.test(n)) return 'Kamera sedang dipakai aplikasi lain (mis. Zoom atau Meet). Tutup aplikasi itu lalu tekan Coba Lagi.';
    return 'Kamera tidak bisa dibuka (' + ((e && (e.message || e.name)) || 'galat tidak dikenal') + ').';
  },

  async buka() {
    if (BuktiKamera._s) return;
    const us = BuktiUI._s;
    if (!us) return;
    if (us.items.length >= BuktiFoto.MAKS_FOTO) { toast('Maksimal ' + BuktiFoto.MAKS_FOTO + ' foto.', 'error'); return; }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
      toast('Kamera tidak bisa diakses di browser ini (butuh HTTPS). Silakan pilih foto dari Galeri.', 'error');
      document.getElementById('bukti-input-galeri').click();
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'kc-backdrop';
    wrap.id = 'kc-modal';
    wrap.innerHTML = `<div class="kc-panel" role="dialog" aria-modal="true" aria-label="Ambil foto dengan kamera">
      <div class="kc-head">
        <div><div class="kc-judul">Ambil Foto Bukti</div><div class="kc-sub" id="kc-sub">Arahkan kamera ke kertas coretan dan pastikan tulisannya terlihat jelas.</div></div>
        <button type="button" class="kc-tutup" data-kc="tutup" aria-label="Tutup kamera"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="kc-stage">
        <video id="kc-video" autoplay playsinline muted></video>
        <img id="kc-hasil" class="hidden" alt="Hasil foto">
        <div class="kc-info" id="kc-info"><i class="fa-solid fa-spinner fa-spin"></i><span>Membuka kamera...</span></div>
      </div>
      <div class="kc-aksi" id="kc-aksi"></div>
    </div>`;
    document.body.appendChild(wrap);
    const st = BuktiKamera._s = { wrap, stream: null, devs: [], idx: 0, blob: null, urlHasil: '', ditambah: 0, mode: 'muat' };
    st.onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); BuktiKamera.tutup(); } };
    document.addEventListener('keydown', st.onKey, true);
    let mulaiDiLatar = false;
    wrap.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === wrap; });
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap && mulaiDiLatar) { BuktiKamera.tutup(); return; }
      const b = e.target.closest('[data-kc]');
      if (!b || b.disabled) return;
      const a = b.dataset.kc;
      if (a === 'tutup') BuktiKamera.tutup();
      else if (a === 'rana') BuktiKamera._ambil();
      else if (a === 'ulang') BuktiKamera._kembaliLive();
      else if (a === 'gunakan') BuktiKamera._gunakan(false);
      else if (a === 'lagi') BuktiKamera._gunakan(true);
      else if (a === 'ganti') BuktiKamera._ganti();
      else if (a === 'coba') BuktiKamera._nyalakan();
      else if (a === 'galeri') { BuktiKamera.tutup(); document.getElementById('bukti-input-galeri').click(); }
      else if (a === 'bawaan') { BuktiKamera.tutup(); document.getElementById('bukti-input-kamera').click(); }
    });
    await BuktiKamera._nyalakan();
  },

  _el(id) { return document.getElementById(id); },

  _aksi(mode) {
    const st = BuktiKamera._s; if (!st) return;
    st.mode = mode;
    const el = BuktiKamera._el('kc-aksi');
    if (mode === 'live') {
      el.innerHTML = (st.devs.length > 1 ? '<button type="button" class="kc-btn" data-kc="ganti"><i class="fa-solid fa-camera-rotate"></i> Ganti Kamera</button>' : '') +
        '<button type="button" class="kc-rana" data-kc="rana" aria-label="Ambil foto" title="Ambil foto"></button>';
    } else if (mode === 'hasil') {
      el.innerHTML = '<button type="button" class="kc-btn" data-kc="ulang"><i class="fa-solid fa-rotate-left"></i> Ulangi</button>' +
        '<button type="button" class="kc-btn" data-kc="lagi"><i class="fa-solid fa-plus"></i> Simpan &amp; Ambil Lagi</button>' +
        '<button type="button" class="kc-btn utama" data-kc="gunakan"><i class="fa-solid fa-check"></i> Gunakan Foto</button>';
    } else if (mode === 'galat') {
      el.innerHTML = '<button type="button" class="kc-btn utama" data-kc="coba"><i class="fa-solid fa-rotate-right"></i> Coba Lagi</button>' +
        '<button type="button" class="kc-btn" data-kc="galeri"><i class="fa-solid fa-images"></i> Pilih dari Galeri</button>' +
        (BuktiFoto.perangkatSeluler() ? '<button type="button" class="kc-btn" data-kc="bawaan"><i class="fa-solid fa-camera"></i> Pakai Aplikasi Kamera HP</button>' : '');
    } else { el.innerHTML = ''; }
  },

  _info(html, galat) {
    const el = BuktiKamera._el('kc-info'); if (!el) return;
    el.className = 'kc-info' + (galat ? ' galat' : '');
    el.innerHTML = html;
    el.classList.toggle('hidden', !html);
  },

  _henti() {
    const st = BuktiKamera._s;
    if (st && st.stream) { try { st.stream.getTracks().forEach(t => t.stop()); } catch (e) { /* abaikan */ } st.stream = null; }
  },

  async _nyalakan(deviceId, arah) {
    const st = BuktiKamera._s; if (!st) return;
    BuktiKamera._henti();
    BuktiKamera._el('kc-video').classList.remove('hidden');
    BuktiKamera._el('kc-hasil').classList.add('hidden');
    BuktiKamera._info('<i class="fa-solid fa-spinner fa-spin"></i><span>Membuka kamera... Jika muncul permintaan izin, klik <b>Izinkan</b>.</span>');
    BuktiKamera._aksi('muat');
    const ukuran = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    const urutan = [
      { audio: false, video: deviceId ? Object.assign({ deviceId: { exact: deviceId } }, ukuran) : Object.assign({ facingMode: arah ? { exact: arah } : { ideal: 'environment' } }, ukuran) },
      { audio: false, video: true } // cadangan bila batasan di atas tidak didukung kamera
    ];
    let stream = null, galat = null;
    for (const c of urutan) {
      try { stream = await navigator.mediaDevices.getUserMedia(c); break; }
      catch (e) { galat = e; if (/NotAllowed|PermissionDenied|Security|NotFound|DevicesNotFound/.test((e && e.name) || '')) break; }
    }
    if (BuktiKamera._s !== st) { if (stream) stream.getTracks().forEach(t => t.stop()); return; } // ditutup saat menunggu izin
    if (!stream) {
      BuktiKamera._info('<i class="fa-solid fa-video-slash"></i><span>' + escapeHtml_(BuktiKamera._pesanGalat(galat)) + '</span>', true);
      BuktiKamera._aksi('galat');
      return;
    }
    st.stream = stream;
    const v = BuktiKamera._el('kc-video');
    v.srcObject = stream;
    try { await v.play(); } catch (e) { /* autoplay sudah cukup */ }
    try {
      const semua = await navigator.mediaDevices.enumerateDevices();
      st.devs = semua.filter(d => d.kind === 'videoinput');
      const vt = stream.getVideoTracks && stream.getVideoTracks()[0];
      const idAktif = vt && vt.getSettings && vt.getSettings().deviceId;
      st.idx = Math.max(0, st.devs.findIndex(d => d.deviceId === idAktif));
    } catch (e) { /* daftar kamera opsional */ }
    BuktiKamera._info('');
    BuktiKamera._aksi('live');
  },

  _ganti() {
    const st = BuktiKamera._s; if (!st || st.devs.length < 2) return;
    // v43z635: di HP langsung tukar depan <-> belakang (daftar kamera bisa berisi beberapa lensa belakang)
    const vt = st.stream && st.stream.getVideoTracks()[0];
    const kini = vt && vt.getSettings && vt.getSettings().facingMode;
    if (kini === 'user' || kini === 'environment') { BuktiKamera._nyalakan(null, kini === 'user' ? 'environment' : 'user'); return; }
    st.idx = (st.idx + 1) % st.devs.length;
    BuktiKamera._nyalakan(st.devs[st.idx].deviceId);
  },

  _ambil() {
    const st = BuktiKamera._s; if (!st) return;
    const v = BuktiKamera._el('kc-video');
    if (!v.videoWidth || !v.videoHeight) { toast('Kamera belum siap, tunggu sebentar lalu coba lagi.', 'info'); return; }
    const skala = Math.min(1, (BuktiFoto.perangkatSeluler() ? 1600 : 2000) / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * skala); c.height = Math.round(v.videoHeight * skala);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); // tidak dibalik (mirror) supaya tulisan tetap terbaca benar
    c.toBlob((blob) => {
      if (!BuktiKamera._s) return;
      if (!blob) { toast('Gagal mengambil foto. Coba lagi.', 'error'); return; }
      if (st.urlHasil) URL.revokeObjectURL(st.urlHasil);
      st.blob = blob; st.urlHasil = URL.createObjectURL(blob);
      const img = BuktiKamera._el('kc-hasil'); img.src = st.urlHasil;
      img.classList.remove('hidden'); v.classList.add('hidden');
      try { v.pause(); } catch (e) { /* abaikan */ }
      BuktiKamera._aksi('hasil');
    }, 'image/jpeg', 0.92);
  },

  _kembaliLive() {
    const st = BuktiKamera._s; if (!st) return;
    BuktiKamera._el('kc-hasil').classList.add('hidden');
    const v = BuktiKamera._el('kc-video'); v.classList.remove('hidden');
    try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* abaikan */ }
    st.blob = null;
    BuktiKamera._aksi('live');
  },

  _gunakan(lagi) {
    const st = BuktiKamera._s; if (!st || !st.blob) return;
    const file = new File([st.blob], 'kamera-' + Date.now() + '.jpg', { type: 'image/jpeg' });
    st.ditambah++;
    BuktiUI.tambah([file]); // diproses & diunggah otomatis di latar belakang
    const us = BuktiUI._s;
    if (lagi && us && us.items.length < BuktiFoto.MAKS_FOTO) {
      BuktiKamera._el('kc-sub').textContent = st.ditambah + ' foto sudah ditambahkan. Ambil foto berikutnya, atau tutup bila sudah cukup.';
      BuktiKamera._kembaliLive();
    } else {
      if (lagi) toast('Batas ' + BuktiFoto.MAKS_FOTO + ' foto tercapai.', 'info');
      BuktiKamera.tutup();
    }
  },

  tutup() {
    const st = BuktiKamera._s; if (!st) return;
    document.removeEventListener('keydown', st.onKey, true);
    BuktiKamera._henti(); // matikan kamera (lampu indikator padam)
    if (st.urlHasil) URL.revokeObjectURL(st.urlHasil);
    st.wrap.remove();
    BuktiKamera._s = null;
  }
};

const KumpulUI = {
  _percobaan: 0,
  _el(id) { return document.getElementById(id); },
  _dijawab(v) { return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0); },

  buka() {
    if (state.submitting) return;
    const total = state.soal.length;
    const kosong = [], ragu = [];
    state.soal.forEach((s, i) => {
      if (!KumpulUI._dijawab(state.jawaban[s.id])) kosong.push(i);
      if (state.ragu.includes(s.id)) ragu.push(i);
    });
    const e = KumpulUI._el.bind(KumpulUI);
    e('kumpul-n-jawab').textContent = total - kosong.length;
    e('kumpul-n-kosong').textContent = kosong.length;
    e('kumpul-n-ragu').textContent = ragu.length;
    e('kumpul-waktu').textContent = formatSisaWaktu(state.sisaDetik);
    const perhatian = kosong.length > 0 || ragu.length > 0;
    e('kumpul-ikon').className = 'kumpul-ikon' + (perhatian ? ' warn' : '');
    e('kumpul-ikon').innerHTML = perhatian ? '<i class="fa-solid fa-triangle-exclamation"></i>' : '<i class="fa-solid fa-paper-plane"></i>';
    e('kumpul-judul').textContent = perhatian ? 'Periksa Dulu Jawaban Anda' : 'Kumpulkan Jawaban?';
    e('kumpul-sub').textContent = perhatian
      ? 'Masih ada soal yang perlu diperhatikan sebelum ujian dikumpulkan.'
      : 'Semua soal sudah dijawab. Setelah dikumpulkan, jawaban tidak dapat diubah.';
    const peringatan = e('kumpul-peringatan');
    peringatan.classList.toggle('hidden', !perhatian);
    if (perhatian) {
      const teks = [];
      if (kosong.length) teks.push(kosong.length + ' soal belum dijawab');
      if (ragu.length) teks.push(ragu.length + ' soal masih ditandai ragu-ragu');
      e('kumpul-peringatan-teks').textContent = teks.join(' dan ') + '. Ketuk nomor untuk kembali ke soal:';
      const chip = (i, cls) => `<button type="button" class="${cls}" onclick="KumpulUI.lompat(${i})">${i + 1}</button>`;
      const semua = Array.from(new Set(kosong.concat(ragu))).sort((a, b) => a - b);
      e('kumpul-chips').innerHTML = semua.map(i => chip(i, kosong.includes(i) ? '' : 'rg')).join('');
    }
    const perluCek = kosong.length > 0;
    e('kumpul-cek-wrap').classList.toggle('hidden', !perluCek);
    e('kumpul-cek').checked = false;
    e('kumpul-btn-ya').disabled = perluCek;
    e('modal-kumpul').classList.remove('hidden');
    document.addEventListener('keydown', KumpulUI._esc);
    setTimeout(() => { try { e('kumpul-btn-ya').parentNode.firstElementChild.focus(); } catch (x) {} }, 50);
  },
  _esc(ev) { if (ev.key === 'Escape') KumpulUI.tutup(); },
  cekBerubah() { KumpulUI._el('kumpul-btn-ya').disabled = !KumpulUI._el('kumpul-cek').checked; },
  tutup() {
    KumpulUI._el('modal-kumpul').classList.add('hidden');
    document.removeEventListener('keydown', KumpulUI._esc);
  },
  lompat(i) { KumpulUI.tutup(); Siswa.lompatKeSoal(i); },
  // True bila jawaban dikumpulkan SEKARANG akan memicu blokir otomatis (masih di bawah batas minimal pengerjaan).
  // Hanya untuk peringatan; keputusan blokir tetap di server.
  akanDiblokir_() {
    const min = Number(state.minMenit) || 0;
    if (min <= 0 || !state.mulaiLokalMs) return false;
    return (Date.now() - state.mulaiLokalMs) < min * 60000;
  },
  async kirim() {
    if (KumpulUI._el('kumpul-btn-ya').disabled) return;
    if (KumpulUI.akanDiblokir_()) {
      const lanjut = await Dialog.konfirmasi({
        judul: 'Akun Akan Diblokir Permanen', tipe: 'danger', ikon: 'fa-user-lock',
        pesan: 'Jika jawaban dikumpulkan sekarang, **akun Anda akan diblokir permanen** karena terdeteksi mengerjakan dengan tidak teliti dan tidak serius.',
        teksBatal: 'Kembali Mengerjakan', teksYa: 'Tetap Kumpulkan'
      });
      if (!lanjut) { KumpulUI.tutup(); return; } // kembali ke soal
    }
    KumpulUI.tutup();
    ExamEngine.submitUjian();
  },

  tampilKirim(alasan) {
    KumpulUI.tutup();
    KumpulUI._percobaan = 0;
    const e = KumpulUI._el.bind(KumpulUI);
    e('kirim-spinner').className = 'kumpul-spinner';
    e('kirim-judul').textContent = alasan === 'waktu' ? 'Waktu Ujian Habis' : 'Mengirim jawaban...';
    e('kirim-sub').textContent = alasan === 'waktu'
      ? 'Jawaban Anda sedang dikumpulkan otomatis. Jangan menutup halaman ini.'
      : 'Mohon tunggu dan jangan menutup halaman ini.';
    e('overlay-kirim').classList.remove('hidden');
  },
  gagal() {
    const e = KumpulUI._el.bind(KumpulUI);
    KumpulUI._percobaan++;
    e('kirim-spinner').className = 'kumpul-spinner err';
    e('kirim-judul').textContent = 'Koneksi bermasalah';
    e('kirim-sub').textContent = 'Jawaban Anda aman di perangkat ini. Mencoba mengirim ulang otomatis (percobaan ke-' + (KumpulUI._percobaan + 1) + ')...';
    setTimeout(() => { if (state.submitting) e('kirim-spinner').className = 'kumpul-spinner'; }, 2500);
  },
  sukses(subTeks) {
    const e = KumpulUI._el.bind(KumpulUI);
    e('kirim-spinner').className = 'kumpul-spinner ok';
    e('kirim-spinner').innerHTML = '<i class="fa-solid fa-check" style="font-size:1.6rem;line-height:44px;color:var(--c-success)"></i>';
    e('kirim-judul').textContent = 'Jawaban Terkirim';
    e('kirim-sub').textContent = subTeks || 'Menyiapkan hasil ujian Anda...';
    return new Promise(r => setTimeout(r, 900));
  },
  sembunyikanSemua() {
    const e = KumpulUI._el.bind(KumpulUI);
    e('overlay-kirim').classList.add('hidden');
    e('kirim-spinner').innerHTML = '';
    KumpulUI.tutup();
  }
};

// ============================================================================
// MESIN UJIAN (render soal, timer, autosave, submit, hasil)
// ============================================================================
// Kesamaan pilihan jodoh untuk tampilan detail: sama bila indeks sama ATAU teks sisi kanannya sama.
function jodohSamaTeks_(kanan, j, k) {
  if (j === undefined || j === null || j === '' || k === undefined || k === null || k === '') return false;
  if (String(j) === String(k)) return true;
  const norm = (v) => String(v == null ? '' : v).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const a = kanan[Number(j)], b = kanan[Number(k)];
  return a !== undefined && b !== undefined && norm(a) !== '' && norm(a) === norm(b);
}

const ExamEngine = {
  renderGridSoal() {
    const grid = document.getElementById('soal-grid');
    grid.innerHTML = state.soal.map((s, i) => {
      let cls = '';
      if (state.jawaban[s.id] !== undefined) cls += ' answered';
      if (state.ragu.includes(s.id)) cls += ' ragu';
      if (i === state.idxSoal) cls += ' current';
      return `<button class="${cls}" onclick="Siswa.lompatKeSoal(${i})">${i + 1}</button>`;
    }).join('');

    // Ringkasan progres (bar tipis di top bar + hitungan di panel navigasi)
    const total = state.soal.length;
    const nJawab = state.soal.filter(s => state.jawaban[s.id] !== undefined).length;
    const nRagu = state.soal.filter(s => state.ragu.includes(s.id)).length;
    const isi = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    isi('nav-progress-teks', `${nJawab} / ${total}`);
    isi('lg-jawab', nJawab); isi('lg-ragu', nRagu); isi('lg-kosong', total - nJawab);
    const fill = document.getElementById('exam-progress-fill');
    if (fill) fill.style.width = (total ? Math.round(nJawab / total * 100) : 0) + '%';
  },

  renderSoal() {
    const soal = state.soal[state.idxSoal];
    const card = document.getElementById('question-card');
    card.innerHTML = renderKontenSoal(soal, { nomor: state.idxSoal + 1, total: state.soal.length, interaktif: true, jawaban: state.jawaban, pecah: true });
    card.classList.toggle('ada-gambar', !!card.querySelector('.soal-kiri img')); // layar lebar: soal bergambar -> dua kolom
    renderMatika(card);
    document.getElementById('chk-ragu').checked = state.ragu.includes(soal.id);
    document.getElementById('btn-soal-prev').disabled = state.idxSoal === 0;
    const btnNext = document.getElementById('btn-soal-next');
    const terakhir = state.idxSoal === state.soal.length - 1;
    btnNext.disabled = false;
    btnNext.classList.toggle('selesai', terakhir);
    btnNext.innerHTML = terakhir ? '<i class="fa-solid fa-flag-checkered"></i> Selesai' : 'Berikutnya &rarr;';
    SkalaSoal.terapkan();
    ExamEngine.renderGridSoal();
  },

  // PERFORMA: memilih opsi cukup mengganti kelas "selected" di elemen yang sudah ada,
  // TIDAK membangun ulang seluruh soal (yang memuat ulang gambar & menjalankan ulang
  // KaTeX tiap klik -- penyebab utama layar ujian terasa berat di HP).
  pilihJawabanTunggal(soalId, i) {
    state.jawaban[soalId] = i; simpanCacheLokal();
    const items = document.querySelectorAll('#question-card .opsi-item');
    if (items.length) items.forEach((el, k) => el.classList.toggle('selected', k === i));
    else ExamEngine.renderSoal();
    ExamEngine.renderGridSoal();
  },
  toggleJawabanGanda(soalId, i) {
    const arr = state.jawaban[soalId] || [];
    const idx = arr.indexOf(i);
    if (idx === -1) arr.push(i); else arr.splice(idx, 1);
    state.jawaban[soalId] = arr; simpanCacheLokal();
    const items = document.querySelectorAll('#question-card .opsi-item');
    if (items.length) {
      items.forEach((el, k) => {
        const dipilih = arr.includes(k);
        el.classList.toggle('selected', dipilih);
        const huruf = el.querySelector('.opsi-huruf');
        if (huruf) huruf.textContent = dipilih ? '\u2713' : String.fromCharCode(65 + k);
      });
    } else ExamEngine.renderSoal();
    ExamEngine.renderGridSoal();
  },
  pilihJodoh(soalId, i, val) {
    const jwb = state.jawaban[soalId] || {};
    jwb[i] = val; state.jawaban[soalId] = jwb; simpanCacheLokal(); ExamEngine.renderGridSoal();
  },
  // PERFORMA: jawaban uraian diketik per huruf -- simpan ke localStorage & gambar ulang
  // kotak nomor cukup setelah siswa berhenti mengetik sejenak (state langsung terbarui,
  // jadi tidak ada jawaban yang hilang saat dikumpulkan).
  isiJawabanUraian(soalId, val) {
    state.jawaban[soalId] = val;
    clearTimeout(state._uraianTimer);
    state._uraianTimer = setTimeout(() => {
      if (!state.sesiId || state.submitting) return;
      simpanCacheLokal(); ExamEngine.renderGridSoal();
    }, 350);
  },

  mulaiTimer() {
    clearInterval(state.timerHandle);
    ExamEngine.tampilkanWaktu();
    state.timerHandle = setInterval(() => {
      state.sisaDetik--;
      ExamEngine.tampilkanWaktu();
      if (state.sisaDetik <= 0) { clearInterval(state.timerHandle); ExamEngine.submitUjian('waktu'); }
    }, 1000);
  },

  tampilkanWaktu() {
    const s = Math.max(state.sisaDetik, 0);
    const jam = String(Math.floor(s / 3600)).padStart(2, '0');
    const menit = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const detik = String(s % 60).padStart(2, '0');
    const el = document.getElementById('timer-display');
    el.textContent = `${jam}:${menit}:${detik}`;
    el.classList.toggle('low', s <= CONFIG.TIMER_LOW_THRESHOLD_SEC);
  },

  mulaiAutosave() {
    clearInterval(state.autosaveHandle);
    state.autosaveHandle = setInterval(() => ExamEngine.sinkronKeServer(), CONFIG.AUTOSAVE_INTERVAL_MS);
    state._simpanOkMs = Date.now();
    ExamEngine.tandaiKotor();   // v43z445: gabungan jawaban server + cadangan HP langsung disalin ke server
  },

  // v43z445: jawaban berubah -> dikirim ke server 3 detik setelah perubahan terakhir (jendela jawaban yang bisa hilang saat HP mati: dari ±20 detik jadi ±3 detik).
  // Putaran 20 detik tetap ada sebagai pengaman, tetapi tidak mengirim ulang data yang sama (hanya tiap 45 detik sebagai tanda "masih hidup").
  tandaiKotor() {
    state._kotor = true;
    clearTimeout(state._simpanTunda);
    state._simpanTunda = setTimeout(() => ExamEngine.sinkronKeServer(), CONFIG.SIMPAN_SETELAH_UBAH_MS);
  },

  // opsi.paksa: kirim walau tidak ada perubahan (tombol Simpan Sekarang). opsi.tutup: halaman akan ditutup / HP dikunci -> permintaan tetap berjalan.
  async sinkronKeServer(opsi) {
    const paksa = !!(opsi && opsi.paksa), tutup = !!(opsi && opsi.tutup);
    while (state._simpanJanji) { try { await state._simpanJanji; } catch (e) { /* abaikan */ } }   // satu permintaan simpan pada satu waktu, supaya data lama tidak menimpa data baru
    if (!state.sesiId || state.submitting) return;
    if (!paksa && !tutup && !state._kotor && Date.now() - (state._simpanOkMs || 0) < CONFIG.DETAK_SIMPAN_MS) return;
    state._kotor = false;   // perubahan setelah titik ini menandai kotor lagi
    clearTimeout(state._simpanTunda);
    const jalan = (async () => {
      const r = await api('simpanJawaban', { _senyap: true, _keepalive: tutup, sesiId: state.sesiId, jawaban: JSON.stringify(state.jawaban), ragu: JSON.stringify(state.ragu) });
      if (r && r.ok) state._simpanOkMs = Date.now(); else state._kotor = true;   // gagal: dicoba lagi pada putaran berikutnya
      if (typeof KirimTertunda !== 'undefined') KirimTertunda.tandaSimpan(!!(r && r.ok), r); // v43z444: peringatan bila jawaban belum sampai ke server
      return r;
    })();
    state._simpanJanji = jalan;
    try { return await jalan; } finally { state._simpanJanji = null; }
  },

  // v43z445: layar HP dikunci / aplikasi disembunyikan / halaman ditutup -> kirim jawaban yang belum terkirim saat itu juga.
  simpanSaatTutup() {
    if (!state.sesiId || state.submitting || !state._kotor) return;
    ExamEngine.sinkronKeServer({ tutup: true });
  },

  // Tombol "💾 Simpan Sekarang" di layar ujian — lapisan kedua manual di luar
  // penyimpanan otomatis tiap CONFIG.AUTOSAVE_INTERVAL_MS, untuk siswa yang ingin
  // memastikan jawabannya sudah terkirim (mis. sebelum sinyal internet terasa tidak stabil).
  async simpanSekarang() {
    if (!state.sesiId || state.submitting) return;
    toast('Menyimpan jawaban...');
    const r = await ExamEngine.sinkronKeServer({ paksa: true });
    if (r && r.ok) toast('Jawaban tersimpan ke server.', 'success');
    else toast('Jawaban BELUM sampai ke server. Cari sinyal; jawaban tetap aman di HP ini.', 'error'); // v43z444
  },

  async submitUjian(alasan) {
    if (state.submitting) return;
    state.submitting = true;
    clearTimeout(state._uraianTimer);
    clearTimeout(state._simpanTunda);   // v43z445
    clearInterval(state.timerHandle);
    clearInterval(state.autosaveHandle);
    AntiCheat.nonaktifkan();
    KumpulUI.tampilKirim(alasan);
    // v43z445: terakhirIsi = kapan jawaban terakhir diubah di HP ini (dari cadangan lokal). Dipakai server hanya bila sesi sudah dikumpulkan otomatis (jawaban susulan).
    const kiriman = { sesiId: state.sesiId, jawaban: JSON.stringify(state.jawaban), cepat: (window.PeringatanCepat ? window.PeringatanCepat.ringkas() : ''), terakhirIsi: Number((ambilCacheLokal(state.sesiId) || {}).disimpan) || 0 };
    if (typeof KirimTertunda !== 'undefined') KirimTertunda.simpan('ujian', kiriman); // v43z442: tersimpan di perangkat sampai server menerima
    const res = await api('submitUjian', kiriman);
    if (typeof KirimTertunda !== 'undefined') KirimTertunda.hasil('ujian', kiriman.sesiId, res, false);
    if (res.ok) hapusCacheLokal(state.sesiId); // gagal kirim: cadangan jawaban TIDAK dihapus
    if (res.ok && res.blokirOtomatis) {
      // Dikumpulkan terlalu cepat (di bawah batas minimal ujian): akun diblokir otomatis di server. Nilai tidak ditampilkan.
      await KumpulUI.sukses('Akun Anda diblokir karena terdeteksi mengerjakan terlalu cepat.');
      KumpulUI.sembunyikanSemua();
      UI.tampilkan('siswa-portal');
      Siswa.terapkanStatusBlokir(res.blokirInfo);
      if (typeof PopupBlokir !== 'undefined') PopupBlokir.tampil(res.blokirInfo);
      return;
    }
    if (res.ok) {
      // NILAI SUDAH TERSIMPAN di server di titik ini (submitUjian sukses). Bila guru mengaktifkan bukti
      // orak-orik, siswa diarahkan ke halaman unggah foto DULU; nilai akhir (lulus/remedial) baru tampil setelahnya.
      const modeBukti = res.buktiOrek === 'wajib' || res.buktiOrek === 'opsional' ? res.buktiOrek : '';
      await KumpulUI.sukses(modeBukti ? 'Selanjutnya: unggah bukti orak-orik jawaban Anda.' : '');
      if (modeBukti) await BuktiUI.buka({ mode: modeBukti, sesiId: state.sesiId, judul: state.ujian.judul, nilai: res.nilai, lulus: res.lulus, ujianId: state.ujian.id });
      ExamEngine.tampilkanHasil(res.nilai, res.lulus, state.ujian.judul);
    } else {
      KumpulUI.gagal();
      setTimeout(() => ExamEngine.submitUjian(alasan), 3000);
      state.submitting = false;
    }
  },

  // ---------------- DETAIL JAWABAN (siswa, setelah nilai keluar) ----------------
  detailItems: [],
  detailFilter: 'salah',
  detailSesiId: null,

  async bukaDetailJawaban() {
    const sesiId = ExamEngine.detailSesiId || state.sesiId;
    if (!sesiId) return;
    const btn = document.getElementById('btn-detail-jawaban');
    if (btn) btn.disabled = true;
    try {
      const res = await api('getDetailJawaban', { sesiId, siswaId: state.user ? state.user.id : '' });
      if (!res || !res.ok) { toast((res && res.error) || 'Gagal memuat detail jawaban.', 'error'); return; }
      ExamEngine.detailItems = res.items || [];
      ExamEngine.detailMeta = { judul: res.judulUjian || '', kategori: res.kategori || '', unduhPdf: res.unduhPdf !== false, nilai: res.nilai, lulus: res.lulus };
      document.getElementById('detail-judul-ujian').textContent = res.judulUjian || '-';
      document.getElementById('detail-nilai').textContent = res.nilai;
      const adaSalah = ExamEngine.detailItems.some(it => it.status !== 'benar');
      ExamEngine.detailFilter = adaSalah ? 'salah' : 'semua';
      ExamEngine.renderDetailJawaban();
      UI.tampilkan('detail-screen');
      window.scrollTo(0, 0);
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  tutupDetailJawaban() { UI.tampilkan('hasil-screen'); },

  gantiFilterDetail(f) {
    ExamEngine.detailFilter = f;
    ExamEngine.renderDetailJawaban();
  },

  renderDetailJawaban() {
    const items = ExamEngine.detailItems;
    const nSalah = items.filter(it => it.status !== 'benar').length;
    const nBenar = items.length - nSalah;
    document.getElementById('detail-ringkas').textContent = items.length + ' soal · ' + nBenar + ' benar · ' + nSalah + ' perlu diperiksa';
    const f = ExamEngine.detailFilter;
    document.getElementById('detail-tab-salah').classList.toggle('active', f === 'salah');
    document.getElementById('detail-tab-semua').classList.toggle('active', f === 'semua');
    document.getElementById('detail-tab-salah').textContent = 'Yang Salah / Belum Benar (' + nSalah + ')';
    document.getElementById('detail-tab-semua').textContent = 'Semua Soal (' + items.length + ')';
    const tampil = [];
    items.forEach((it, i) => { if (f === 'semua' || it.status !== 'benar') tampil.push({ it, no: i + 1 }); });
    const cont = document.getElementById('detail-list');
    cont.innerHTML = tampil.length
      ? tampil.map(x => ExamEngine.htmlItemDetail_(x.it, x.no)).join('')
      : '<div class="dj-kosong"><i class="fa-solid fa-circle-check"></i><p>Semua jawaban Anda benar. Tidak ada soal yang perlu diperiksa.</p></div>';
    renderMatika(cont);
  },

  htmlItemDetail_(it, no, opsiTampil) {
    // opsiTampil.guru = true: dipakai di Portal Guru (Detail Jawaban per siswa) -> kata ganti "Anda" diganti "siswa".
    const G = !!(opsiTampil && opsiTampil.guru);
    const label = { benar: 'Benar', salah: 'Salah', sebagian: 'Sebagian benar', kosong: 'Tidak dijawab', manual: G ? 'Perlu dikoreksi' : 'Dikoreksi guru' }[it.status] || it.status;
    const opsiObj = (o) => (o && typeof o === 'object') ? o : { teks: o || '', gambar: '' };
    let isi = '';
    if (it.tipe === 'pilihan_ganda' || it.tipe === 'benar_salah' || it.tipe === 'checkbox') {
      const dipilih = it.jawaban === null ? [] : (Array.isArray(it.jawaban) ? it.jawaban.map(Number) : [Number(it.jawaban)]);
      const kunci = it.kunciTampil || [];
      isi += '<div class="opsi-list">' + (it.opsi || []).map((o, i) => {
        const item = opsiObj(o);
        const benar = kunci.indexOf(i) !== -1;
        const pilih = dipilih.indexOf(i) !== -1;
        const kelas = benar ? 'dj-benar' : (pilih ? 'dj-salah' : '');
        const tag = benar && pilih ? (G ? 'Dipilih siswa · Kunci' : 'Jawaban Anda · Kunci') : (benar ? 'Kunci jawaban' : (pilih ? (G ? 'Dipilih siswa' : 'Jawaban Anda') : ''));
        return `<div class="opsi-item opsi-readonly dj-opsi ${kelas}">
          <span class="opsi-huruf">${String.fromCharCode(65 + i)}</span>
          <span class="opsi-konten">${kontenSoalHtml(item.teks)}${item.gambar ? tagGambarAman_(item.gambar, 'opsi-gambar-tampil', 'Gambar opsi') : ''}</span>
          ${tag ? `<span class="dj-tag">${tag}</span>` : ''}
        </div>`;
      }).join('') + '</div>';
      if (kunci.length === 0) isi += G ? '<p class="dj-catatan">Kunci jawaban soal ini belum diatur / tidak ditemukan. Periksa soal ini di Bank Soal.</p>' : '<p class="dj-catatan">Kunci jawaban soal ini belum diatur / tidak ditemukan. Mohon laporkan ke guru.</p>';
    } else if (it.tipe === 'menjodohkan') {
      const kiri = (it.opsi && it.opsi.kiri) || [], kanan = lengkapiKolomKategori_((it.opsi && it.opsi.kanan) || []);
      const jwb = (it.jawaban && typeof it.jawaban === 'object') ? it.jawaban : {};
      const kunci = it.kunciTampil || {};
      isi += '<div class="dj-jodoh">' + kiri.map((tk, i) => {
        const j = jwb[i];
        const adaJwb = j !== undefined && j !== null && j !== '';
        const benar = adaJwb && jodohSamaTeks_(kanan, j, kunci[i]);
        return `<div class="dj-jodoh-row ${benar ? 'dj-benar' : 'dj-salah'}">
          <div class="dj-jodoh-kiri">${escapeHtml_(tk)}</div>
          <div>${G ? 'Jawaban siswa' : 'Jawaban Anda'}: <strong>${adaJwb ? escapeHtml_(kanan[j] == null ? '-' : String(kanan[j])) : '(kosong)'}</strong></div>
          ${benar ? '' : `<div>Kunci: <strong>${kunci[i] !== undefined ? escapeHtml_(kanan[kunci[i]] == null ? '-' : String(kanan[kunci[i]])) : '(belum diatur)'}</strong></div>`}
        </div>`;
      }).join('') + '</div>';
    } else { // uraian
      const kata = ((it.kunciTampil && it.kunciTampil.kataKunci) || []).filter(k => String(k).trim());
      isi += `<div class="dj-uraian"><div class="dj-label">${G ? 'Jawaban siswa' : 'Jawaban Anda'}</div><div class="dj-uraian-teks">${it.jawaban ? escapeHtml_(String(it.jawaban)) : '<em>(kosong)</em>'}</div></div>`;
      isi += kata.length
        ? `<p class="dj-catatan">Kata kunci penilaian: <strong>${kata.map(escapeHtml_).join(', ')}</strong></p>`
        : (G ? '<p class="dj-catatan">Soal uraian ini belum punya kata kunci, jadi perlu Anda koreksi manual.</p>' : '<p class="dj-catatan">Soal uraian ini dikoreksi manual oleh guru.</p>');
    }
    const pembahasan = it.pembahasan && !richTeksKosong_(it.pembahasan)
      ? `<div class="dj-pembahasan"><div class="dj-label">Pembahasan</div>${kontenSoalHtml(it.pembahasan)}</div>` : '';
    return `<article class="dj-card dj-status-${it.status}">
      <header class="dj-head">
        <span class="dj-no">Soal ${no}</span>
        <span class="dj-badge dj-badge-${it.status}">${label}</span>
        <span class="dj-skor">Skor ${it.skor} / ${it.bobot}</span>
      </header>
      ${(() => { const g = soalBergambar_(it.pertanyaan, it.gambar ? tagGambarAman_(it.gambar, 'gambar-soal', 'Gambar soal') + '<span class="dj-zoom-hint" style="display:block"><i class="fa-solid fa-magnifying-glass-plus"></i> Ketuk gambar untuk memperbesar</span>' : ''); return '<div class="pertanyaan">' + g.teks + '</div>' + g.luar; })()}
      ${isi}
      ${pembahasan}
    </article>`;
  },

  // Sesi diblokir karena melebihi batas pelanggaran: bila bukti orak-orik diaktifkan, siswa tetap harus melewati langkah unggah.
  async lanjutSetelahBlokir_(res) {
    let mode = '';
    try {
      const cek = await api('getBuktiOrek', { sesiId: state.sesiId, siswaId: state.user.id });
      if (cek && cek.ok && (cek.mode === 'wajib' || cek.mode === 'opsional')) mode = cek.mode;
    } catch (e) { /* tanpa langkah bukti */ }
    const peringatan = document.getElementById('anticheat-warning');
    if (peringatan) peringatan.classList.add('hidden');
    if (mode) await BuktiUI.buka({ mode, sesiId: state.sesiId, judul: state.ujian.judul, nilai: res.nilai, lulus: res.lulus, ujianId: state.ujian.id });
    ExamEngine.tampilkanHasil(res.nilai, res.lulus, state.ujian.judul);
  },

  // v43z441: server tidak mengirim nilai selama survei/feedback belum selesai -> ambil di sini setelah alurnya dilalui
  async ambilNilaiDitahan_(judul) {
    const sesiId = state.sesiId;
    let res = null;
    for (let k = 1; k <= 3; k++) {
      try { res = await api('getHasil', { sesiId, siswaId: state.user && state.user.id }); } catch (e) { res = null; }
      if (res && (res.ok || res.ditahan)) break;
      await new Promise(r => setTimeout(r, 800 * k));
    }
    if (res && res.ok) return res;
    KumpulUI.sembunyikanSemua();
    const ya = await Dialog.konfirmasi({ judul: res && res.ditahan ? 'Nilai Belum Bisa Ditampilkan' : 'Nilai Belum Bisa Dimuat',
      pesan: res && res.ditahan ? 'Selesaikan survei dan feedback dulu, lalu nilaimu tampil.' : 'Periksa koneksi internet, lalu coba lagi.',
      tipe: 'info', teksYa: 'Lanjutkan', teksBatal: 'Nanti saja' });
    if (state.sesiId !== sesiId) return null;
    if (ya) ExamEngine.tampilkanHasil(undefined, undefined, judul);
    else { if (typeof FeedbackSurvei !== 'undefined') FeedbackSurvei.tunda(sesiId); UI.kembaliKeBerandaSiswa(); }
    return null;
  },

  async tampilkanHasil(nilai, lulus, judul) {
    if (nilai === undefined || nilai === null) {
      const h = await ExamEngine.ambilNilaiDitahan_(judul);
      if (!h) return;
      nilai = h.nilai; lulus = h.lulus;
    }
    KumpulUI.sembunyikanSemua();
    UI.tampilkan('hasil-screen');
    document.getElementById('hasil-judul-ujian').textContent = judul;
    document.getElementById('hasil-nilai').textContent = fmtNilai_(nilai);
    const statusEl = document.getElementById('hasil-status');
    const isLulus = lulus === true || String(lulus) === 'true';
    const kat = kategoriNilai_(nilai);
    statusEl.textContent = kat.label;
    statusEl.style.background = kat.latar;
    statusEl.style.color = kat.warna;
    document.getElementById('hasil-nilai').style.color = kat.warna;
    document.getElementById('hasil-card').dataset.kategori = kat.kode;
    // BUG LAMA: pesan default ditampilkan dulu, lalu diganti pesan guru setelah getHasil
    // selesai. Kalau getHasil gagal/lambat (sinyal siswa jelek, server sibuk) kegagalannya
    // diam-diam ditelan dan pesan DEFAULT tertinggal -- pesan guru "kadang tidak muncul".
    // Sekarang: tampilkan "memuat", ambil pesan guru dgn beberapa kali percobaan, dan
    // pesan default HANYA dipakai bila semua percobaan gagal (atau guru memang tak mengisi).
    const elPesan = document.getElementById('hasil-instruksi');
    const btnDetail = document.getElementById('btn-detail-jawaban');
    if (btnDetail) btnDetail.style.display = 'none';
    ExamEngine.detailSesiId = state.sesiId;
    const sesiIdSaatIni = state.sesiId;
    const tokenTampil = (ExamEngine._tokenHasil = (ExamEngine._tokenHasil || 0) + 1);
    const pakaiDefault = () => { if (ExamEngine._tokenHasil === tokenTampil) elPesan.textContent = pesanTanpaKkm_(pesanUntukNilai_(nilai, '')); };   // status KKM tak diketahui -> pakai kalimat netral
    if (!sesiIdSaatIni) { pakaiDefault(); }
    else {
      elPesan.textContent = 'Memuat pesan dari guru...';
      (async () => {
        for (let k = 1; k <= 4; k++) {
          let res = null;
          try { res = await api('getHasil', { sesiId: sesiIdSaatIni }); } catch (e) { res = null; }
          if (ExamEngine._tokenHasil !== tokenTampil) return; // layar hasil sudah berganti
          if (res && res.ok) {
            let teks = pesanUntukNilai_(nilai, res.pesanNilai);
            if (res.kkmMati) teks = pesanTanpaKkm_(teks);
            if (!isLulus && res.instruksiRemedial) teks += '\n\n' + res.instruksiRemedial;
            elPesan.textContent = teks;
            if (btnDetail && res.tampilDetail !== false) btnDetail.style.display = '';
            return;
          }
          await new Promise(r => setTimeout(r, 800 * k));
        }
        pakaiDefault();
      })();
    }

    // Ikon lingkaran (centang utk lulus, seru utk perlu remedial) + ring skor
    // melingkar yang terisi sesuai persentase nilai (0-100) -- murni kosmetik,
    // dianimasikan lewat transisi CSS pada stroke-dashoffset.
    const iconWrap = document.getElementById('hasil-icon-wrap');
    const icon = document.getElementById('hasil-icon');
    iconWrap.classList.remove('gagal');
    iconWrap.style.background = kat.latar; iconWrap.style.color = kat.warna;
    icon.className = kat.ikon;
    const ring = document.getElementById('hasil-skor-progress');
    const keliling = 2 * Math.PI * 52;
    const persen = Math.max(0, Math.min(100, Number(nilai) || 0));
    ring.style.stroke = kat.warna;
    ring.style.strokeDashoffset = keliling; // mulai kosong dulu...
    requestAnimationFrame(() => {
      ring.style.strokeDashoffset = String(keliling * (1 - persen / 100));
    });
  }
};

// ----------------------------------------------------------------------------
// CACHE LOKAL (menjaga jawaban tetap aman walau koneksi internet terputus)
// ----------------------------------------------------------------------------
function simpanCacheLokal() {
  if (!state.sesiId) return;
  if (typeof ExamEngine !== 'undefined' && ExamEngine.tandaiKotor) ExamEngine.tandaiKotor();   // v43z445: jadwalkan kirim ke server (sebelum menulis cadangan, supaya tetap terjadwal bila memori HP penuh)
  localStorage.setItem('cbt_cache_' + state.sesiId, JSON.stringify({ jawaban: state.jawaban, ragu: state.ragu, disimpan: Date.now(), uid: state.user ? String(state.user.id) : '' }));
}
// v43z445: layar dikunci / aplikasi disembunyikan / halaman ditutup saat ujian berjalan
document.addEventListener('visibilitychange', () => { if (document.hidden && typeof ExamEngine !== 'undefined') ExamEngine.simpanSaatTutup(); });
window.addEventListener('pagehide', () => { if (typeof ExamEngine !== 'undefined') ExamEngine.simpanSaatTutup(); });
function ambilCacheLokal(sesiId) {
  try { return JSON.parse(localStorage.getItem('cbt_cache_' + sesiId) || '{}'); } catch (e) { return {}; }
}
function hapusCacheLokal(sesiId) { localStorage.removeItem('cbt_cache_' + sesiId); }

// ============================================================================
// ANTI-CHEAT
// ============================================================================
const AntiCheat = {
  aktif: false,
  modeSurvei: false, // true selama siswa mengisi Survei Karakter / Sulingjar (setelah ujian terkirim)

  // true bila guru menonaktifkan anti-curang untuk ujian yang sedang dikerjakan (Kelola Ujian > tombol Anti Curang).
  dimatikan() { return typeof state !== 'undefined' && state.antiCurang === false; },

  aktifkan() {
    if (AntiCheat.dimatikan()) { // tanpa layar penuh, alarm, deteksi pindah tab, watermark, & hitungan pelanggaran
      AntiCheat.aktif = false; AntiCheat._insiden = false;
      const w = document.getElementById('anticheat-warning'); if (w) w.classList.add('hidden');
      return;
    }
    AntiCheat.aktif = true;
    AntiCheat._insiden = false;
    AntiCheat.mintaFullscreen();
    document.addEventListener('fullscreenchange', AntiCheat.onFullscreenChange);
    document.addEventListener('visibilitychange', AntiCheat.onVisibilityChange);
    window.addEventListener('blur', AntiCheat.onBlur);
    document.addEventListener('copy', AntiCheat.blokirAksi);
    document.addEventListener('paste', AntiCheat.blokirAksi);
    document.addEventListener('cut', AntiCheat.blokirAksi);
    document.addEventListener('contextmenu', AntiCheat.blokirAksi);
    window.addEventListener('beforeunload', AntiCheat.onBeforeUnload);
  },

  nonaktifkan() {
    AntiCheat.aktif = false;
    document.removeEventListener('fullscreenchange', AntiCheat.onFullscreenChange);
    document.removeEventListener('visibilitychange', AntiCheat.onVisibilityChange);
    window.removeEventListener('blur', AntiCheat.onBlur);
    document.removeEventListener('copy', AntiCheat.blokirAksi);
    document.removeEventListener('paste', AntiCheat.blokirAksi);
    document.removeEventListener('cut', AntiCheat.blokirAksi);
    document.removeEventListener('contextmenu', AntiCheat.blokirAksi);
    window.removeEventListener('beforeunload', AntiCheat.onBeforeUnload);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  },

  mintaFullscreen() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) req.call(el).catch(() => { /* beberapa browser mobile tidak mendukung fullscreen API */ });
  },

  // Catat percobaan salin/tempel/potong/klik kanan (tetap diblokir, TIDAK menambah hitungan pelanggaran).
  _terakhirCatat: {},
  blokirAksi(ev) {
    ev.preventDefault();
    const peta = { copy: 'salin_teks', paste: 'tempel_teks', cut: 'potong_teks', contextmenu: 'klik_kanan' };
    const jenis = peta[ev.type];
    const now = Date.now();
    if (jenis && now - (AntiCheat._terakhirCatat[jenis] || 0) > 10000) { // dibatasi 1x / 10 detik per jenis
      AntiCheat._terakhirCatat[jenis] = now;
      AntiCheat.catat(jenis, '');
    }
  },

  catat(jenis, detail) {
    if (!state.sesiId) return;
    if (state.submitting) {
      if (AntiCheat.modeSurvei) api('laporSurvei', { sesiId: state.sesiId, siswaId: state.user && state.user.id, jenis, detail: String(detail || '').slice(0, 110) }).catch(() => {});
      return;
    }
    api('catatAktivitas', { sesiId: state.sesiId, jenis, detail: detail || '' }).catch(() => {});
  },

  onBeforeUnload(ev) {
    if (AntiCheat.aktif) { ev.preventDefault(); ev.returnValue = ''; }
  },

  onFullscreenChange() {
    if (!AntiCheat.aktif || document.fullscreenElement) return;
    // Layar mati / pindah aplikasi otomatis ikut mengeluarkan browser dari layar penuh.
    // Tunggu sebentar: kalau ternyata halaman disembunyikan, itu SATU kejadian yang sama
    // dan ditangani onVisibilityChange (bukan pelanggaran tambahan).
    setTimeout(() => {
      if (!AntiCheat.aktif || document.fullscreenElement || AntiCheat._insiden) return;
      if (document.hidden || AntiCheat._hiddenSejak) return;
      AntiCheat.laporPelanggaran('keluar_fullscreen', 'Anda keluar dari mode layar penuh.');
    }, 700);
  },

  _hiddenSejak: 0,
  // MASA TOLERANSI GANGGUAN: notifikasi / pesan WA / telepon / alarm yang membuat halaman ujian tersembunyi atau kehilangan
  // fokus SESAAT (selesai sendiri dalam beberapa detik) TIDAK dihitung pelanggaran dan tidak membunyikan alarm; hanya dicatat
  // sebagai "gangguan singkat" untuk guru. Bila gangguan berlangsung LEBIH LAMA dari masa toleransi, baru dihitung pelanggaran + alarm.
  // Atur di config.js: window.CBT_TOLERANSI_GANGGUAN_DETIK = 8;  (0 = tanpa toleransi, maks 60)
  toleransiMs() {
    const d = Number(window.CBT_TOLERANSI_GANGGUAN_DETIK);
    const dasar = (isNaN(d) ? 8 : Math.max(0, Math.min(60, d))) * 1000;
    // v43z473: iPhone/iPad punya dialog sistem (mis. "Urungkan Pengetikan" saat perangkat bergetar/tergoyang) yang merebut fokus
    // beberapa detik tanpa ulah siswa. Di perangkat iOS toleransinya diperpanjang (bawaan 20 dtk; atur: window.CBT_TOLERANSI_IOS_DETIK,
    // 0 - 60; 0 = sama dengan perangkat lain). Tidak berlaku bila toleransi dasar 0 (guru sengaja meminta tanpa toleransi).
    if (dasar > 0 && AntiCheat.perangkatIOS()) {
      const i = Number(window.CBT_TOLERANSI_IOS_DETIK);
      const ios = (window.CBT_TOLERANSI_IOS_DETIK == null || isNaN(i) ? 20 : Math.max(0, Math.min(60, i))) * 1000;
      return Math.max(dasar, ios);
    }
    return dasar;
  },
  // iPhone, iPad, iPod; iPad/iPhone mode "Situs Desktop" melapor Macintosh tetapi punya layar sentuh (Mac asli: 0 titik sentuh).
  perangkatIOS() {
    try {
      const ua = navigator.userAgent || '';
      if (/iPhone|iPad|iPod/i.test(ua)) return true;
      return /Macintosh|MacIntel/i.test(ua + ' ' + (navigator.platform || '')) && (navigator.maxTouchPoints || 0) > 1;
    } catch (e) { return false; }
  },
  _tolTimer: null, _hidLapor: false, _lapor: null,
  onVisibilityChange() {
    if (!AntiCheat.aktif) return;
    const tol = AntiCheat.toleransiMs();
    if (document.hidden) {
      AntiCheat._hiddenSejak = Date.now();
      AntiCheat._hidLapor = false;
      clearTimeout(AntiCheat._tolTimer);
      AntiCheat._lapor = () => {
        if (!AntiCheat.aktif || AntiCheat._hidLapor) return;
        AntiCheat._hidLapor = true;
        AntiCheat.laporPelanggaran('pindah_tab', 'Layar Anda mati atau Anda meninggalkan halaman ujian (pindah tab/aplikasi).');
      };
      if (tol <= 0) AntiCheat._lapor(); else AntiCheat._tolTimer = setTimeout(AntiCheat._lapor, tol);
    } else if (AntiCheat._hiddenSejak) {
      clearTimeout(AntiCheat._tolTimer);
      const ms = Date.now() - AntiCheat._hiddenSejak;
      // pewaktu bisa tertahan sistem saat layar mati: bila pergi lebih lama dari toleransi, hitung sekarang
      if (!AntiCheat._hidLapor && ms > tol && AntiCheat._lapor) AntiCheat._lapor();
      const detik = Math.round(ms / 1000);
      const lama = detik >= 60 ? Math.floor(detik / 60) + ' menit ' + (detik % 60) + ' detik' : detik + ' detik';
      AntiCheat._hiddenSejak = 0;
      if (AntiCheat._hidLapor) AntiCheat.catat('kembali', 'Pergi selama ' + lama);
      else AntiCheat.catat('gangguan_singkat', 'Halaman terganggu ± ' + lama + ' (mis. notifikasi/telepon/alarm). Tidak dihitung pelanggaran.');
    }
  },

  onBlur() {
    // Hilang fokus saat halaman tersembunyi sudah ditangani onVisibilityChange (dengan masa toleransi).
    if (AntiCheat.aktif && document.hidden && AntiCheat.toleransiMs() <= 0) AntiCheat.laporPelanggaran('keluar_aplikasi', 'Anda keluar dari aplikasi ujian.');
  },

  // Satu "kejadian" (mis. satu kali layar mati) cuma dihitung SATU pelanggaran, walau browser
  // memicu beberapa event sekaligus (pindah tab + keluar layar penuh + blur). Kejadian dianggap
  // selesai saat siswa menekan tombol "Kembali ke Ujian" (Siswa.kembaliKeUjian).
  _insiden: false,
  async laporPelanggaran(jenis, pesan) {
    if (AntiCheat.dimatikan()) return;
    const srv = !!AntiCheat.modeSurvei;
    if (!state.sesiId || (state.submitting && !srv) || AntiCheat._insiden) return;
    AntiCheat._insiden = true;
    document.getElementById('anticheat-pesan').textContent = pesan;
    document.getElementById('anticheat-sisa').textContent = '';
    const tbKembali = document.querySelector('#anticheat-warning button'); if (tbKembali) tbKembali.textContent = srv ? 'Kembali ke Survei (Layar Penuh)' : 'Kembali ke Ujian (Layar Penuh)';
    document.getElementById('anticheat-warning').classList.remove('hidden');
    if (srv) { // survei: cukup dicatat untuk guru (tidak menambah hitungan pelanggaran ujian, tidak memblokir)
      document.getElementById('anticheat-sisa').textContent = 'Kejadian ini dicatat dan dapat dilihat guru. Tekan tombol di bawah untuk melanjutkan survei.';
      api('laporSurvei', { sesiId: state.sesiId, siswaId: state.user && state.user.id, jenis, detail: String(pesan || '').slice(0, 110) }).catch(() => {});
      return;
    }
    const res = await api('lapor', { sesiId: state.sesiId, jenis, detail: String(pesan || '').slice(0, 120), jawaban: JSON.stringify(state.jawaban) });
    if (res.ok) {
      state.pelanggaran = res.pelanggaran;
      document.getElementById('pelanggaran-indikator').textContent = (state.ujian && state.ujian.latihan) ? `Pelanggaran latihan: ${state.pelanggaran}` : `Pelanggaran: ${state.pelanggaran}/${state.maxPelanggaran}`;
      document.getElementById('anticheat-sisa').textContent = state.maxPelanggaran >= 999 ? '' : `Sisa pelanggaran: ${Math.max(state.maxPelanggaran - state.pelanggaran, 0)}. Jika sisa habis, ujian diblokir dan jawaban dikirim otomatis.`;
      if (res.blokir) {
        state.submitting = true;
        clearInterval(state.timerHandle);
        clearInterval(state.autosaveHandle);
        AntiCheat.nonaktifkan();
        hapusCacheLokal(state.sesiId);
        document.getElementById('anticheat-pesan').textContent = 'Anda melebihi batas pelanggaran ujian. Ujian diblokir dan jawaban Anda telah dikirim otomatis.';
        document.getElementById('anticheat-sisa').textContent = '';
        setTimeout(() => ExamEngine.lanjutSetelahBlokir_(res), 2500);
      }
    }
  }
};

// ============================================================================
// LIGHTBOX "PERBESAR GAMBAR" — opsi KEDUA di samping pembesaran otomatis
// (min-width) yang sudah ada lewat CSS di .question-card img.gambar-soal /
// .opsi-gambar-tampil / gambar inline pertanyaan-opsi. Fitur ini TIDAK
// mengubah ukuran/tampilan gambar yang sudah dirender di kartu soal sama
// sekali -- ia hanya menambah kemampuan siswa mengklik gambar itu untuk
// membukanya di lapisan (overlay) terpisah lalu memperbesarnya sendiri
// (tombol +/-, gulir mouse, cubit dua jari di HP, atau klik-dua-kali), dan
// menggeser gambar saat sudah diperbesar. Menutup lightbox mengembalikan
// tampilan soal persis seperti semula karena elemen gambar aslinya di kartu
// soal tidak pernah disentuh/diubah.
const ImageLightbox = {
  skala: 1, skalaMin: 1, skalaMaks: 6,
  geserX: 0, geserY: 0,
  aktif: false, menggeser: false, mulaiX: 0, mulaiY: 0,
  jarakSentuhAwal: 0, skalaAwalSentuh: 1,

  buka(src) {
    if (!src) return;
    const overlay = document.getElementById('gambar-lightbox');
    const img = document.getElementById('gambar-lightbox-img');
    img.src = src;
    ImageLightbox.reset();
    overlay.classList.remove('hidden');
    ImageLightbox.aktif = true;
  },

  tutup() {
    document.getElementById('gambar-lightbox').classList.add('hidden');
    document.getElementById('gambar-lightbox-img').src = '';
    ImageLightbox.aktif = false;
  },

  // Klik pada area gelap di luar gambar/toolbar menutup lightbox; klik pada
  // gambar atau tombol toolbar TIDAK menutup (supaya tidak mengganggu saat
  // menggeser/klik tombol zoom).
  klikBackdrop(ev) {
    if (ev.target.id === 'gambar-lightbox' || ev.target.id === 'gambar-lightbox-panel') ImageLightbox.tutup();
  },

  terapkan() {
    const img = document.getElementById('gambar-lightbox-img');
    img.style.transform = `translate(${ImageLightbox.geserX}px, ${ImageLightbox.geserY}px) scale(${ImageLightbox.skala})`;
    document.getElementById('gambar-lightbox-persen').textContent = Math.round(ImageLightbox.skala * 100) + '%';
  },

  reset() {
    ImageLightbox.skala = 1; ImageLightbox.geserX = 0; ImageLightbox.geserY = 0;
    ImageLightbox.terapkan();
  },

  zoom(arah, fokus) {
    const lama = ImageLightbox.skala;
    let baru = arah > 0 ? lama * 1.35 : lama / 1.35;
    baru = Math.max(ImageLightbox.skalaMin, Math.min(ImageLightbox.skalaMaks, baru));
    if (baru === ImageLightbox.skalaMin) { ImageLightbox.geserX = 0; ImageLightbox.geserY = 0; }
    ImageLightbox.skala = baru;
    ImageLightbox.terapkan();
  },

  toggleDobelKlik() { ImageLightbox.skala > 1 ? ImageLightbox.reset() : (ImageLightbox.skala = 2.2, ImageLightbox.terapkan()); },

  onWheel(ev) {
    ev.preventDefault();
    ImageLightbox.zoom(ev.deltaY < 0 ? 1 : -1);
  },

  onMouseDown(ev) {
    if (ImageLightbox.skala <= 1) return;
    ImageLightbox.menggeser = true;
    ImageLightbox.mulaiX = ev.clientX - ImageLightbox.geserX;
    ImageLightbox.mulaiY = ev.clientY - ImageLightbox.geserY;
    document.getElementById('gambar-lightbox-panel').classList.add('menggeser');
  },
  onMouseMove(ev) {
    if (!ImageLightbox.menggeser) return;
    ImageLightbox.geserX = ev.clientX - ImageLightbox.mulaiX;
    ImageLightbox.geserY = ev.clientY - ImageLightbox.mulaiY;
    ImageLightbox.terapkan();
  },
  onMouseUp() {
    ImageLightbox.menggeser = false;
    document.getElementById('gambar-lightbox-panel').classList.remove('menggeser');
  },

  jarakSentuh(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); },

  onTouchStart(ev) {
    if (ev.touches.length === 2) {
      ImageLightbox.jarakSentuhAwal = ImageLightbox.jarakSentuh(ev.touches);
      ImageLightbox.skalaAwalSentuh = ImageLightbox.skala;
    } else if (ev.touches.length === 1 && ImageLightbox.skala > 1) {
      ImageLightbox.menggeser = true;
      ImageLightbox.mulaiX = ev.touches[0].clientX - ImageLightbox.geserX;
      ImageLightbox.mulaiY = ev.touches[0].clientY - ImageLightbox.geserY;
    }
  },
  onTouchMove(ev) {
    if (ev.touches.length === 2 && ImageLightbox.jarakSentuhAwal) {
      ev.preventDefault();
      const rasio = ImageLightbox.jarakSentuh(ev.touches) / ImageLightbox.jarakSentuhAwal;
      ImageLightbox.skala = Math.max(ImageLightbox.skalaMin, Math.min(ImageLightbox.skalaMaks, ImageLightbox.skalaAwalSentuh * rasio));
      ImageLightbox.terapkan();
    } else if (ev.touches.length === 1 && ImageLightbox.menggeser) {
      ev.preventDefault();
      ImageLightbox.geserX = ev.touches[0].clientX - ImageLightbox.mulaiX;
      ImageLightbox.geserY = ev.touches[0].clientY - ImageLightbox.mulaiY;
      ImageLightbox.terapkan();
    }
  },
  onTouchEnd(ev) {
    if (ev.touches.length < 2) ImageLightbox.jarakSentuhAwal = 0;
    if (ev.touches.length === 0) ImageLightbox.menggeser = false;
  },

  // Dipasang sekali saat aplikasi dimuat. Memakai DELEGASI di fase capture,
  // dibatasi hanya pada gambar di dalam ".question-card" (kartu soal siswa
  // saat ujian & pratinjau soal Guru) -- TIDAK menyentuh gambar di kotak
  // rich-text editor / pratinjau upload di form Tambah-Ubah Soal, supaya
  // fitur klik-untuk-menempatkan-kursor saat mengedit soal tetap normal.
  // stopPropagation dipasang supaya klik gambar tidak ikut memicu onclick
  // pilihan jawaban (label opsi) di baliknya.
  pasang() {
    document.addEventListener('click', (ev) => {
      const img = ev.target.closest('.question-card img, .dj-card img');
      if (!img) return;
      ev.preventDefault();
      ev.stopPropagation();
      ImageLightbox.buka(img.currentSrc || img.src);
    }, true);

    const panel = document.getElementById('gambar-lightbox-panel');
    panel.addEventListener('wheel', ImageLightbox.onWheel, { passive: false });
    panel.addEventListener('mousedown', ImageLightbox.onMouseDown);
    window.addEventListener('mousemove', ImageLightbox.onMouseMove);
    window.addEventListener('mouseup', ImageLightbox.onMouseUp);
    panel.addEventListener('touchstart', ImageLightbox.onTouchStart, { passive: true });
    panel.addEventListener('touchmove', ImageLightbox.onTouchMove, { passive: false });
    panel.addEventListener('touchend', ImageLightbox.onTouchEnd);
    document.getElementById('gambar-lightbox-img').addEventListener('dblclick', ImageLightbox.toggleDobelKlik);
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ImageLightbox.aktif) ImageLightbox.tutup(); });
  }
};

// ============================================================================
// INISIALISASI
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  state.deviceId = getDeviceId();
  tampilkanBadgeMode();
  muatTemaGlobal();
  muatBrandingGlobal();
  // Penanda koneksi di layar login: langsung terlihat apakah HP ini terhubung ke server
  // (Google Sheets) atau masih Mode Lokal (penyebab umum siswa "tidak bisa login").
  (function () {
    const el = document.getElementById('login-mode-status');
    if (!el) return;
    if (modeServerAktif()) { el.textContent = ''; }
    else { el.textContent = '⚠ Mode Lokal — belum terhubung ke server. Akun buatan guru tidak akan dikenali di perangkat ini.'; el.style.color = '#e0433d'; }
  })();
  Auth.pulihkanSesiLogin();
  ImageLightbox.pasang();
});

// Terus mencatat posisi kursor/seleksi terakhir di kotak Pertanyaan & Opsi
// Jawaban (lihat UI.rtExec dkk.) — supaya tombol toolbar (termasuk color
// picker, yang memindahkan fokus keluar dari kotaknya) tetap tahu di mana
// pemformatan harus diterapkan.
// Rumus yang baru diketik manual ("$...$") otomatis dirender begitu kursor keluar dari kotak.
document.addEventListener('focusout', (ev) => {
  const ed = ev.target && ev.target.closest ? ev.target.closest('.rich-editable') : null;
  if (!ed) return;
  const salin = ed.cloneNode(true);
  salin.querySelectorAll('.katex').forEach(k => k.remove());
  if (/\$[^$\n]+\$/.test(salin.textContent)) rtRenderUlang_(ed);
});
// Klik 2x pada rumus di kotak editor -> ubah rumusnya (LaTeX).
document.addEventListener('dblclick', async (ev) => {
  const k = ev.target && ev.target.closest ? ev.target.closest('.rich-editable .katex') : null;
  if (!k) return;
  const ed = k.closest('.rich-editable');
  const ann = k.querySelector('annotation[encoding="application/x-tex"]');
  const baru = await Dialog.input({
    judul: 'Ubah Rumus', ikon: 'fa-square-root-variable',
    pesan: 'Ubah rumus dalam format **LaTeX**. Kosongkan lalu simpan untuk menghapus rumus.',
    label: 'Rumus (LaTeX)', nilai: ann ? ann.textContent : '', teksYa: 'Simpan Rumus'
  });
  if (baru !== null && !k.isConnected) return;
  if (baru === null) return;
  if (!baru.trim()) k.remove(); else k.replaceWith(document.createTextNode('$' + baru.trim() + '$'));
  rtRenderUlang_(ed);
});

document.addEventListener('selectionchange', () => {
  if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.rich-editable')) {
    UI.rtSimpanSeleksi();
  }
});

// Hemat kuota: hentikan polling saat tab/aplikasi disembunyikan (mis. layar HP
// dikunci atau berpindah aplikasi), lalu lanjutkan lagi saat aktif kembali.
document.addEventListener('visibilitychange', () => {
  if (!state.user || state.user.role !== 'guru') return;
  if (document.hidden) {
    clearInterval(state.autoRefreshHandle);
  } else {
    const activeTab = document.querySelector('#guru-portal .main > section:not(.hidden)');
    if (activeTab) UI.mulaiAutoRefreshGuru(activeTab.id);
  }
});


// ----------------------------------------------------------------------------
// TAMPILAN HP: tabel "ledger" otomatis tampil sebagai KARTU di layar kecil.
// Tiap <td> diberi data-label dari judul kolomnya (dipakai CSS ::before). Tabel
// lebar (> 8 kolom, mis. matriks jawaban siswa x soal) dibiarkan sebagai tabel
// yang bisa digeser. Aman terhadap render ulang (MutationObserver, ber-debounce).
// ----------------------------------------------------------------------------
(function () {
  let jadwal = null;
  function labeli() {
    jadwal = null;
    document.querySelectorAll('table.ledger').forEach(t => {
      if (t.dataset.kartu === '0') return;
      if (t.dataset.kartu === '1' && !t.querySelector('td:not([data-label]):not(.td-penuh)')) return; // semua sel sudah berlabel: lewati
      const ths = Array.from(t.querySelectorAll('thead tr:first-child > th, tr:first-child > th'));
      if (!ths.length || (ths.length > 8 && !t.closest('#tabel-rekap'))) { t.dataset.kartu = '0'; return; }
      t.classList.add('ledger-kartu'); t.dataset.kartu = '1';
      const label = ths.map(th => th.textContent.trim());
      t.querySelectorAll('tbody tr, tr').forEach(tr => {
        if (tr.parentElement.tagName === 'THEAD') return;
        const tds = Array.from(tr.children).filter(c => c.tagName === 'TD');
        if (tds.length !== label.length) { if (tds.length === 1) tds[0].classList.add('td-penuh'); return; }
        tds.forEach((td, i) => { if (!td.hasAttribute('data-label')) td.setAttribute('data-label', label[i]); });
      });
    });
  }
  function minta() { labeli(); } // segera (sebelum layar digambar), bukan setelah jeda 80 ms
  window.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(minta).observe(document.body, { childList: true, subtree: true });
    minta();
  });
})();


  // --- Filter Kartu Mewah Bank Soal (Literasi+Sulingjar, Numerasi+Survei Karakter, Kelas 7, 8, 9) ---
  state.guru._kartuBankSoal = state.guru._kartuBankSoal || 'semua';
  Guru.pilihFilterKartuBankSoal = function(mode, el) {
    state.guru._kartuBankSoal = mode || 'semua';
    document.querySelectorAll('#bs-kartu-jenjang-list .bs-k-card').forEach(btn => {
      btn.classList.toggle('on', btn.getAttribute('data-filter') === state.guru._kartuBankSoal);
    });
    Guru.renderMapelGrid();
  };
  Guru._cocokKartuBankSoal_ = function(namaKat, soalList) {
    const mode = state.guru._kartuBankSoal || 'semua';
    if (mode === 'semua') return true;
    const low = String(namaKat || '').toLowerCase();
    const teksGabung = (soalList || []).map(s => [s.kategori, s.subkategori, s.topik, s.kelas, s.jenjang, s.pertanyaan].join(' ')).join(' ').toLowerCase();
    if (mode === 'lit-sulingjar') {
      return low.includes('literasi') || low.includes('sulingjar') || teksGabung.includes('literasi') || teksGabung.includes('sulingjar');
    }
    if (mode === 'num-karakter') {
      return low.includes('numerasi') || low.includes('survei') || low.includes('karakter') || teksGabung.includes('numerasi') || teksGabung.includes('karakter');
    }
    if (mode === 'kelas-7') {
      return /\b7\b|kelas\s*7|vii\b|7a|7b|7c|7d|7e|7f|7g|7h/i.test(low) || /\bkelas\s*7\b/i.test(teksGabung);
    }
    if (mode === 'kelas-8') {
      return /\b8\b|kelas\s*8|viii\b|8a|8b|8c|8d|8e|8f|8g|8h/i.test(low) || /\bkelas\s*8\b/i.test(teksGabung);
    }
    if (mode === 'kelas-9') {
      return /\b9\b|kelas\s*9|ix\b|9a|9b|9c|9d|9e|9f|9g|9h/i.test(low) || /\bkelas\s*9\b/i.test(teksGabung);
    }
    return true;
  };
