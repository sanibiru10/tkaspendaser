/* =============================================================================
   SERTIFIKAT — mode LOKAL (tanpa server). Hasil alih bahasa otomatis dari supabase/functions/cbt-api/sertifikat.ts (v43z213).
   Memakai fungsi bantu global app.js: latihanUjianAktif_, jenjangDariKelas_, normKelas_, kelasAktifUjian_, siswaTerdaftarKhusus_, ptJenisUjian_, ptLabelTes_.
   JANGAN diedit manual — ubah sertifikat.ts lalu alih bahasa ulang agar server & lokal selalu sama.
   ============================================================================= */
(function () {
"use strict";
// ============================================================================
// SERTIFIKAT KELAS 9 — v43z179 (desain: v43z180/188) | v43z211: NILAI DARI UJIAN ASLI + kendali terbit
//   getSertifikatGuru     (guru)  -> pengaturan + penerima per kategori + daftar ujian asli (boleh memakai config DRAFT untuk pratinjau)
//   simpanSertifikatGuru  (guru)  -> simpan pengaturan (aktif/nonaktif, penandatangan, ttd, cap, kategori, ujian dikecualikan, status terbit)
//   getSertifikatSiswa    (siswa) -> status kelayakan + data sertifikat siswa yang sedang login
// Pengaturan disimpan di D.config['sertifikat_<guruId>'] (JSON) — TIDAK perlu migrasi SQL.
//
// v43z211 — ATURAN BARU
//  1. Nilai diambil dari UJIAN ASLI Literasi & Numerasi (D.sesi berstatus 'selesai', nilai terbaik per ujian) — BUKAN dari riwayat latihan.
//     Ujian yang juga dijadikan latihan tetap dihitung dari nilai ujian aslinya.
//  2. Guru boleh mengecualikan ujian tertentu (cfg.ujianKecuali), mis. ujian yang belum dikerjakan siapa pun.
//  3. Siswa yang dikecualikan di Leaderboard (D.config.lbKecuali: terdeteksi curang) otomatis TIDAK terbit (cfg.kecualiLeaderboard, bawaan aktif).
//  4. Tombol manual per nama: cfg.status['<kategori>:<siswa>'] = 'terbit' | 'tahan' (mengalahkan aturan otomatis; 'terbit' juga untuk siswa yang BELUM memenuhi syarat) + cfg.catatan (alasan).
//  v43z213: SUMBER NILAI = HANYA D.sesi (ujian asli). D.riwayatLatihan TIDAK pernah dibaca; tipe kategori berbasis latihan (rajin / ambang_percobaan) tidak menghasilkan penerima.
//  5. v43z212: sertifikat DIKUNCI saat "Terbitkan ke Siswa" (cfg.terbitan = salinan nilai/peringkat). Perubahan nilai sesudahnya tidak mengubah sertifikat siswa
//     sampai guru menerbitkan ulang. Ujian dihitung untuk SEMUA siswa yang berhak (cfg.ujianKelas='semua') atau hanya kelas yang diaktifkan pada ujian ('kelas').
//     Syarat 'semua' ujian atau 'sebagian' (minimal N ujian). Pemisah nilai sama = waktu pengerjaan tercepat (sama dengan Leaderboard).
// ============================================================================
const kunciConfig = (guruId) => 'sertifikat_' + String(guruId);
const DESAIN = ['emas', 'hijau', 'biru', 'merah', 'ungu', 'jingga']; // id lama (tetap berlaku)
// v43z180: desain tanpa batas = <gaya>-<palet>; palet 'kustom' memakai dua warna pilihan guru (kategori.warna.u / .a)
const GAYA = ['klasik', 'kerajaan', 'gelombang', 'pita', 'surya', 'artdeco', 'malam', 'batik',
    // v43z188: 8 gaya baru
    'daun', 'geometri', 'modern', 'mozaik', 'bunga', 'renda', 'lengkung', 'kristal',
    // v43z219: 30 gaya bingkai baru + 'unggah' (bingkai gambar buatan guru)
    'anggun', 'tirai', 'lis', 'tiket', 'pigura', 'sudutlengkung', 'garis', 'siku', 'bilah', 'tepi', 'bulat', 'titik', 'dua', 'ratu', 'permata', 'ukiran', 'sulur', 'padi', 'gunung', 'ombak', 'bambu', 'awan', 'tumpal', 'poleng', 'mendung', 'buku', 'grafik', 'selempang', 'bintang', 'konfeti', 'unggah',
    // v43z219: 5 bingkai Premium
    'premiumsiku', 'konsentris', 'ganda', 'berlian', 'pitaemas', 'aslikerajaan', 'aslideco', 'aslicincin', 'asligelombang', 'aslidamask', 'aslisinar'];
// v43z220: koleksi 300 bingkai (q<sudut><tepi>) — sama dengan sertifikat-pdf.js
['busur', 'siku', 'kipas', 'ikal', 'kembang', 'daunan', 'rambat', 'teratai', 'kawung', 'pucuk', 'parang', 'catur', 'prisma', 'persegi', 'segienam', 'bintik', 'intan', 'sinar', 'medalion', 'gemintang'].forEach((s) => ['ganda', 'lis', 'trio', 'manik', 'untai', 'jahit', 'alun', 'gerigi', 'dadu', 'dedaunan', 'rantai', 'pita', 'renda', 'sisir', 'rel'].forEach((t) => GAYA.push('q' + s + t)));
const PALET = ['emas', 'zamrud', 'safir', 'rubi', 'ametis', 'ambar', 'tosca', 'mawar', 'perak', 'kopi', 'nila', 'zaitun', 'onyx', 'kustom',
    // v43z188: palet baru
    'laut', 'anggur', 'giok', 'bara', 'senja', 'samudra', 'lavender', 'tembaga', 'arang', 'pasir', 'fajar', 'hutan', 'terakota', 'mutiara', 'cendana', 'biruangkasa', 'magenta', 'perunggu', 'batu',
  // v43z219: palet Premium
  'navyemas', 'zamrudemas', 'unguroseg', 'marunemas', 'biruroyal', 'hitamemas', 'tealemas', 'cokelatemas', 'burgundyrose'];
// v43z188: palet acak tanpa batas = 'x' + angka 0..999999 (warna dihitung dari angka itu di sisi tampilan)
const HURUF = ['klasik', 'modern', 'anggun', 'playfair', 'montserrat', 'skrip', 'skrip2'];   // v43z219: 4 huruf Premium
const HIASAN = ['medali', 'segel', 'laurel', 'pita', 'bintang', 'tanpa', 'laurelpita'];   // v43z219: medali premium + laurel
const pilihSah = (v, daftar, bawaan) => daftar.indexOf(String(v || '')) >= 0 ? String(v) : bawaan;
const desainSah = (v) => {
    const s = String(v || '');
    if (DESAIN.indexOf(s) >= 0)
        return s;
    const m = /^([a-z]+)-([a-z]+|x[0-9]{1,6})$/.exec(s);
    return m && GAYA.indexOf(m[1]) >= 0 && (PALET.indexOf(m[2]) >= 0 || /^x[0-9]{1,6}$/.test(m[2])) ? s : '';
};
const WARNA_BAWAAN = { u: '#7a540a', a: '#be9228' };
const warnaSah = (w) => {
    const h = (x, d) => /^#[0-9a-fA-F]{6}$/.test(String(x || '')) ? String(x).toLowerCase() : d;
    w = w && typeof w === 'object' ? w : {};
    return { u: h(w.u, WARNA_BAWAAN.u), a: h(w.a, WARNA_BAWAAN.a) };
};
// teks bawaan lama kategori Peserta (sebelum v43z211) -> diganti otomatis ke teks Ujian Literasi & Numerasi bila guru belum mengubahnya
const PESERTA_LAMA = [
    { nama: 'Peserta Latihan', teks: 'yang telah menyelesaikan seluruh paket latihan soal dan berpartisipasi aktif dalam kegiatan latihan Kelas IX.' },
    { nama: 'Peserta Latihan TKA', teks: 'yang telah menyelesaikan seluruh paket latihan Tes Kemampuan Akademik (TKA) dan berpartisipasi aktif dalam kegiatan latihan soal TKA Kelas IX.' }
];
const TIPE = ['semua_lulus', 'peringkat_nilai', 'peringkat_literasi', 'peringkat_numerasi', 'peringkat_rajin', 'ambang_nilai', 'ambang_percobaan', 'tanpa_pelanggaran', 'manual'];
const MAKS_KATEGORI = 12;
const MAKS_GAMBAR = 260000; // panjang data URL (± 190 KB gambar)
const RE_GAMBAR = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
// v43z219: pustaka bingkai unggahan (gambar A4 landscape hasil olahan di peramban; maks. 5 bingkai per guru)
const MAKS_BINGKAI = 5;
const MAKS_BINGKAI_IMG = 520000; // panjang data URL (± 380 KB gambar)
// ---------------- bawaan ----------------
function kategoriBawaan() {
    return [
        { id: 'nilai', bawaan: true, aktif: true, nama: 'Rata-rata Nilai Tertinggi', tipe: 'peringkat_nilai', n: 3, ambang: 0, skop: 'jenjang', siswaIds: [], desain: 'aslikerajaan-navyemas', warna: WARNA_BAWAAN,
            judul: 'SERTIFIKAT PRESTASI', teks: 'atas prestasinya meraih Peringkat {peringkat} dengan rata-rata nilai tertinggi {rata} pada Ujian Literasi dan Numerasi Kelas IX.' },
        { id: 'literasi', bawaan: true, aktif: true, nama: 'Nilai Literasi Tertinggi', tipe: 'peringkat_literasi', n: 3, ambang: 0, skop: 'jenjang', siswaIds: [], desain: 'aslideco-zamrudemas', warna: WARNA_BAWAAN,
            judul: 'SERTIFIKAT PRESTASI', teks: 'atas prestasinya meraih Peringkat {peringkat} dengan nilai Literasi tertinggi {literasi} pada Ujian Literasi dan Numerasi Kelas IX.' },
        { id: 'numerasi', bawaan: true, aktif: true, nama: 'Nilai Numerasi Tertinggi', tipe: 'peringkat_numerasi', n: 3, ambang: 0, skop: 'jenjang', siswaIds: [], desain: 'aslicincin-unguroseg', warna: WARNA_BAWAAN,
            judul: 'SERTIFIKAT PRESTASI', teks: 'atas prestasinya meraih Peringkat {peringkat} dengan nilai Numerasi tertinggi {numerasi} pada Ujian Literasi dan Numerasi Kelas IX.' },
        { id: 'peserta', bawaan: true, aktif: true, nama: 'Peserta Ujian Literasi dan Numerasi', tipe: 'semua_lulus', n: 0, ambang: 0, skop: 'jenjang', siswaIds: [], desain: 'asligelombang-safir', warna: WARNA_BAWAAN,
            judul: 'SERTIFIKAT PARTISIPASI', teks: 'yang telah mengikuti seluruh rangkaian Ujian Literasi dan Numerasi Kelas IX dengan jujur dan penuh tanggung jawab.' }
    ];
}
function configBawaan(namaGuru) {
    return {
        aktif: false, minNilai: 0, pakaiKkm: false, kecualiLeaderboard: true, kelasAwal: '9', ujianKecuali: [], status: {}, catatan: {}, terbitan: {}, terbitTerakhir: '',
        ujianKelas: 'semua', syaratUjian: 'semua', minUjian: 1,
        sekolah: { nama: 'SMP Negeri 2 Seririt', kota: 'Seririt' },
        program: 'Ujian Literasi dan Numerasi', kop: '', awalanNomor: 'SERT-LITNUM', logo: true,
        tahunAjaran: '', tanggal: '',
        penandatangan: { nama: String(namaGuru || ''), labelNip: 'NIP PPPK', nip: '', jabatan: 'Guru Mata Pelajaran' },
        ttd: '', cap: { mode: 'otomatis', img: '' }, bingkaiUnggah: [],
        desainAwal: 1,
        kategori: kategoriBawaan()
    };
}
// ---------------- pembersih masukan ----------------
const teks = (v, m) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, m);
const teksPanjang = (v, m) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, m);
const angka = (v, min, max, def) => { const n = Number(v); return isNaN(n) ? def : Math.max(min, Math.min(max, n)); };
const tanggalSah = (v) => { const t = String(v || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(t) && !isNaN(Date.parse(t)) ? t : ''; };
const gambarSah = (v) => { const t = String(v || '').trim(); return t.length <= MAKS_GAMBAR && RE_GAMBAR.test(t) ? t : ''; };
// v43z219: pustaka bingkai unggahan: [{ id, nama, img, teks: 'gelap'|'terang', panel }]
const bingkaiLibSah = (v) => {
    const hasil = [], lihat = {};
    (Array.isArray(v) ? v : []).forEach((b) => {
        if (!b || typeof b !== 'object' || hasil.length >= MAKS_BINGKAI)
            return;
        const id = /^[a-z0-9]{1,12}$/.test(String(b.id || '')) ? String(b.id) : '';
        const img = String(b.img || '').trim();
        if (!id || lihat[id] || img.length > MAKS_BINGKAI_IMG || !RE_GAMBAR.test(img))
            return;
        lihat[id] = 1;
        hasil.push({ id, nama: teks(b.nama, 40) || 'Bingkai ' + (hasil.length + 1), img, teks: String(b.teks) === 'terang' ? 'terang' : 'gelap', panel: b.panel === true || String(b.panel) === 'true' });
    });
    return hasil;
};
const bingkaiData_ = (cfg, k) => {
    if (!k || !/^unggah-/.test(String(k.desain || '')) || !k.bingkai)
        return null;
    const b = (cfg.bingkaiUnggah || []).find((x) => x.id === k.bingkai);
    return b ? { img: b.img, teks: b.teks, panel: !!b.panel } : null;
};
const idAman = (v) => /^[A-Za-z0-9_]{1,24}$/.test(String(v || '')) ? String(v) : '';
const acak = () => 'K_' + Math.random().toString(36).slice(2, 8);
function bersihKategori(raw, lama) {
    const bawaan = kategoriBawaan(), hasil = [], lihat = {};
    const daftar = Array.isArray(raw) ? raw.slice(0, MAKS_KATEGORI + 6) : [];
    daftar.forEach((k) => {
        if (!k || typeof k !== 'object' || hasil.length >= MAKS_KATEGORI)
            return;
        let id = idAman(k.id);
        if (!id || lihat[id])
            id = acak();
        while (lihat[id])
            id = acak();
        const asal = bawaan.find(b => b.id === id); // id bawaan hanya boleh dipakai kategori bawaan
        const tipeSah = TIPE.indexOf(String(k.tipe)) >= 0 ? String(k.tipe) : 'semua_lulus';
        const out = {
            id, bawaan: !!asal, aktif: k.aktif !== false,
            nama: teks(k.nama, 60) || (asal ? asal.nama : 'Kategori Baru'),
            tipe: asal ? asal.tipe : tipeSah, // jenis aturan kategori bawaan tidak bisa diubah
            n: Math.round(angka(k.n, 1, 50, asal ? asal.n || 3 : 3)),
            ambang: angka(k.ambang, 0, 100000, 0),
            skop: String(k.skop) === 'kelas' ? 'kelas' : 'jenjang',
            siswaIds: (Array.isArray(k.siswaIds) ? k.siswaIds : []).map((x) => String(x).slice(0, 40)).filter(Boolean).slice(0, 1000),
            desain: desainSah(k.desain) || (asal ? asal.desain : 'klasik-emas'),
            bingkai: /^[a-z0-9]{1,12}$/.test(String(k.bingkai || '')) ? String(k.bingkai) : '',
            warna: warnaSah(k.warna),
            huruf: /^g-[a-z0-9-]{2,40}$/.test(String(k.huruf || '')) ? String(k.huruf) : pilihSah(k.huruf, HURUF, asal && asal.huruf ? asal.huruf : 'klasik'),
            hiasan: pilihSah(k.hiasan, HIASAN, asal && asal.hiasan ? asal.hiasan : 'medali'),
            judul: teks(k.judul, 50).toUpperCase() || (asal ? asal.judul : 'SERTIFIKAT PENGHARGAAN'),
            teks: teksPanjang(k.teks, 320) || (asal ? asal.teks : 'atas pencapaiannya dalam kegiatan latihan soal Kelas IX.')
        };
        // kategori Peserta bawaan yang masih bertulisan lama otomatis memakai teks Latihan TKA
        if (asal && asal.id === 'peserta' && PESERTA_LAMA.some(l => out.nama === l.nama && String(k.teks || '').trim() === l.teks)) {
            out.nama = asal.nama;
            out.teks = asal.teks;
        }
        if (out.tipe === 'ambang_nilai')
            out.ambang = angka(k.ambang, 0, 100, 75);
        if (out.tipe === 'ambang_percobaan')
            out.ambang = Math.round(angka(k.ambang, 1, 1000, 5));
        lihat[id] = 1;
        hasil.push(out);
    });
    // kategori bawaan tidak boleh hilang: bila tidak dikirim, pakai yang lama atau bawaan, dalam keadaan nonaktif
    bawaan.forEach((b, i) => {
        if (hasil.some(h => h.id === b.id))
            return;
        const asal = (lama || []).find((x) => x && x.id === b.id) || b;
        hasil.splice(Math.min(i, hasil.length), 0, Object.assign({}, asal, { aktif: false }));
    });
    return hasil;
}
// v43z219: bingkai yang dipakai kategori harus ada di pustaka; bila tidak, kembali ke bingkai bawaan
function kategoriSah_(daftar, lib) {
    return daftar.map((k) => {
        if (k.bingkai && !lib.some((b) => b.id === k.bingkai))
            k.bingkai = '';
        if (/^unggah-/.test(String(k.desain || '')) && !k.bingkai)
            k.desain = 'klasik-' + String(k.desain).slice(7);
        return k;
    });
}
// Sekali saja untuk pengaturan lama: kategori bawaan memakai Desain Asli. Hanya desain (gaya + palet) yang diganti.
// Setelah tersimpan (desainAwal = 1), pilihan guru tidak ditimpa lagi.
function desainAwal_(raw, daftar) {
  if (Number(raw.desainAwal) === 1) return daftar;
  const awal = kategoriBawaan();
  daftar.forEach((k) => { const b = awal.find((x) => x.id === k.id); if (b) { k.desain = b.desain; k.bingkai = ''; } });
  return daftar;
}

function bersihkanConfig(raw, lama, namaGuru) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const dasar = lama || configBawaan(namaGuru);
    const p = raw.penandatangan && typeof raw.penandatangan === 'object' ? raw.penandatangan : {};
    const s = raw.sekolah && typeof raw.sekolah === 'object' ? raw.sekolah : {};
    const c = raw.cap && typeof raw.cap === 'object' ? raw.cap : {};
    const modeCap = ['otomatis', 'unggah', 'tanpa'].indexOf(String(c.mode)) >= 0 ? String(c.mode) : 'otomatis';
    const imgCap = gambarSah(c.img);
        const bingkaiLib = bingkaiLibSah(raw.bingkaiUnggah);
    const kunciStatus = /^[A-Za-z0-9_]{1,24}:[A-Za-z0-9_.:\-]{1,40}$/;
    const status = {};
    if (raw.status && typeof raw.status === 'object')
        Object.keys(raw.status).slice(0, 4000).forEach(k => {
            const v = String(raw.status[k] || '');
            if (kunciStatus.test(k) && (v === 'terbit' || v === 'tahan'))
                status[k] = v;
        });
    const catatan = {};
    if (raw.catatan && typeof raw.catatan === 'object')
        Object.keys(raw.catatan).slice(0, 4000).forEach(k => { const v = teks(raw.catatan[k], 120); if (kunciStatus.test(k) && v)
            catatan[k] = v; });
    const terbitan = {}; // salinan sertifikat yang sudah diterbitkan (hanya dibaca dari data tersimpan; simpan memakainya lewat sertifikatAksi)
    if (raw.terbitan && typeof raw.terbitan === 'object')
        Object.keys(raw.terbitan).slice(0, 6000).forEach(k => {
            const e = raw.terbitan[k];
            if (!kunciStatus.test(k) || !e || typeof e !== 'object')
                return;
            const nn = (v) => v == null || v === '' || isNaN(Number(v)) ? null : Number(v);
            terbitan[k] = { p: Math.round(angka(e.p, 0, 99, 0)), r: nn(e.r), l: nn(e.l), n: nn(e.n), c: Math.round(angka(e.c, 0, 100000, 0)), no: teks(e.no, 80), w: teks(e.w, 40) };
        });
    const ujianKecuali = [...new Set((Array.isArray(raw.ujianKecuali) ? raw.ujianKecuali : []).map((x) => String(x).slice(0, 60)).filter(Boolean))].slice(0, 500);
    const awalan = String(raw.awalanNomor == null ? 'SERT-LITNUM' : raw.awalanNomor).replace(/[^A-Za-z0-9_\-]/g, '').slice(0, 24);
    return {
        aktif: raw.aktif === true || String(raw.aktif) === 'true',
        minNilai: angka(raw.minNilai, 0, 100, 0),
        pakaiKkm: raw.pakaiKkm === true || String(raw.pakaiKkm) === 'true',
        kecualiLeaderboard: !(raw.kecualiLeaderboard === false || String(raw.kecualiLeaderboard) === 'false'),
        kelasAwal: teks(raw.kelasAwal, 60) || '9',
        ujianKecuali, status, catatan, terbitan,
        ujianKelas: String(raw.ujianKelas) === 'kelas' ? 'kelas' : 'semua',
        syaratUjian: String(raw.syaratUjian) === 'sebagian' ? 'sebagian' : 'semua',
        minUjian: Math.round(angka(raw.minUjian, 1, 50, 1)),
        terbitTerakhir: teks(raw.terbitTerakhir, 40),
        sekolah: { nama: teks(s.nama, 80) || 'SMP Negeri 2 Seririt', kota: teks(s.kota, 40) },
        program: teks(raw.program, 80) || 'Ujian Literasi dan Numerasi',
        kop: teks(raw.kop, 100),
        awalanNomor: awalan || 'SERT-LITNUM',
        logo: !(raw.logo === false || String(raw.logo) === 'false'),
        tahunAjaran: teks(raw.tahunAjaran, 20),
        tanggal: tanggalSah(raw.tanggal),
        penandatangan: {
            nama: teks(p.nama, 80) || String(namaGuru || ''),
            labelNip: teks(p.labelNip, 20) || 'NIP PPPK',
            nip: teks(p.nip, 30),
            jabatan: teks(p.jabatan, 60)
        },
        ttd: gambarSah(raw.ttd),
        cap: { mode: modeCap === 'unggah' && !imgCap ? 'otomatis' : modeCap, img: imgCap },
        bingkaiUnggah: bingkaiLib,
        desainAwal: 1,
        kategori: kategoriSah_(desainAwal_(raw, bersihKategori(raw.kategori, dasar.kategori)), bingkaiLib)
    };
}
function ambilConfig(D, guru) {
    const ada = D.config && D.config[kunciConfig(guru && guru.id)];
    if (ada && typeof ada === 'object')
        return bersihkanConfig(ada, null, guru && guru.nama);
    return configBawaan(guru && guru.nama);
}
// ---------------- perhitungan (UJIAN ASLI) ----------------
const TIPE_LATIHAN = ['peringkat_rajin', 'ambang_percobaan'];
const r2 = (n) => Math.round(Number(n) * 100) / 100;
function banding(a, b) { for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i])
        return a[i] > b[i] ? 1 : -1;
} return 0; }
const rataDari = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
// Siswa yang berhak: aktif, dan kelasnya cocok dengan "awalan kelas" (bawaan "9"; boleh "9A, 9B" atau "IX").
function kelasBerhak_(s, cfg) {
    const awal = String(cfg.kelasAwal || '9').split(',').map(x => x.trim()).filter(Boolean);
    const nk = normKelas_(s.kelas), j = jenjangDariKelas_(s.kelas);
    return awal.some(a => { const t = a.toLowerCase().replace(/\s+/g, ' '); return (j !== '' && j === t) || nk.indexOf(t) === 0; });
}
// Ujian asli milik guru: semua ujian bertema Literasi / Numerasi (status latihan tidak memengaruhi — yang dipakai tetap nilai ujian aslinya).
const ujianAsliGuru_ = (D, guruId) => (D.ujian || []).filter((u) => String(u.guru_id) === String(guruId) && ptJenisUjian_(u));
function ujianBerlaku_(u, s, cfg) {
    if (cfg.ujianKelas !== 'kelas')
        return true; // 'semua': ujian wajib untuk semua siswa yang berhak (aman bila ujian diaktifkan bertahap per kelas)
    if (siswaTerdaftarKhusus_(u, s.id))
        return true;
    const ak = kelasAktifUjian_(u);
    return ak === null || ak.indexOf(normKelas_(s.kelas)) >= 0;
}
const ambangUjian_ = (u, cfg) => (cfg.pakaiKkm && Number(u.nilai_lulus) > 0) ? Number(u.nilai_lulus) : (Number(cfg.minNilai) || 0);
function hitung(D, guruId, cfg) {
    const semua = ujianAsliGuru_(D, guruId);
    const kecuali = new Set((cfg.ujianKecuali || []).map(String));
    const siswa = (D.siswa || []).filter((s) => kelasBerhak_(s, cfg) && String(s.nonaktif || '').toLowerCase() !== 'ya');
    // nilai terbaik + pelanggaran dari SESI SELESAI (ujian asli)
    const ids = {};
    semua.forEach((u) => { ids[String(u.id)] = 1; });
    const best = {}, langgar = {}, dur = {};
    (D.sesi || []).forEach((x) => {
        const uid = String(x.ujian_id);
        if (!ids[uid] || x.status !== 'selesai')
            return;
        if (x.nilai === '' || x.nilai == null)
            return;
        const n = Number(x.nilai);
        if (isNaN(n))
            return;
        const k = String(x.siswa_id) + '|' + uid;
        let d = (Date.parse(x.selesai) - Date.parse(x.mulai)) / 1000;
        if (!isFinite(d) || d < 0)
            d = null;
        // nilai tertinggi; nilai sama -> yang paling cepat (sama dengan Leaderboard)
        if (best[k] === undefined || n > best[k] || (n === best[k] && d !== null && (dur[k] == null || d < dur[k]))) {
            best[k] = n;
            dur[k] = d;
        }
        langgar[k] = (langgar[k] || 0) + (Number(x.pelanggaran) || 0);
    });
    const lbk = (D.config && D.config.lbKecuali) || {};
    // statistik per ujian (untuk guru): berapa siswa yang berlaku & sudah selesai
    const stat = {};
    semua.forEach((u) => { stat[String(u.id)] = { berlaku: 0, selesai: 0 }; });
    const info = siswa.map((s) => {
        const sid = String(s.id), detail = [];
        let selesai = 0, lulus = 0, pelanggaran = 0;
        const L = [], N = [], W = [];
        semua.forEach((u) => {
            if (!ujianBerlaku_(u, s, cfg))
                return;
            const uid = String(u.id), dihitung = !kecuali.has(uid), jenis = ptJenisUjian_(u);
            const t = best[sid + '|' + uid], sudah = t !== undefined;
            if (!sudah && siswaDikecualikan_(u, s.id))
                return; // v43z285: dikecualikan guru & belum mengerjakan -> bukan syarat sertifikat siswa ini
            stat[uid].berlaku++;
            if (sudah)
                stat[uid].selesai++;
            if (!dihitung)
                return;
            const ok = sudah && t >= ambangUjian_(u, cfg);
            if (sudah) {
                selesai++;
                (jenis === 'numerasi' ? N : L).push(t);
                W.push(dur[sid + '|' + uid] == null ? null : dur[sid + '|' + uid]);
                pelanggaran += langgar[sid + '|' + uid] || 0;
            }
            if (ok)
                lulus++;
            detail.push({ id: uid, judul: String(u.judul || ''), jenis, selesai: sudah, terbaik: sudah ? r2(t) : null, lulus: ok, ambang: ambangUjian_(u, cfg) });
        });
        const wkt = W.length && W.every(v => v != null) ? rataDari(W) : null;
        const perlu = cfg.syaratUjian === 'sebagian' ? Math.min(Math.max(1, Number(cfg.minUjian) || 1), detail.length) : detail.length;
        const lit = rataDari(L), num = rataDari(N), ada = [lit, num].filter(v => v !== null), akhir = rataDari(ada);
        return {
            id: sid, nama: String(s.nama || ''), kelas: String(s.kelas || ''), nisn: String(s.nisn || ''),
            total: detail.length, perlu, selesai, lulus, lulusSemua: detail.length > 0 && lulus >= perlu, detail, wkt: wkt === null ? null : Math.round(wkt),
            lit: lit === null ? null : r2(lit), num: num === null ? null : r2(num), rata: akhir === null ? 0 : r2(akhir), lengkap: lit !== null && num !== null,
            percobaan: selesai, hari: 0, pelanggaran,
            kecuali: !!lbk[sid], alasanKecuali: lbk[sid] ? String(lbk[sid].alasan || '') : ''
        };
    });
    const ujian = semua.filter((u) => stat[String(u.id)].berlaku > 0).map((u) => {
        const st = stat[String(u.id)], dik = kecuali.has(String(u.id));
        return { id: String(u.id), judul: String(u.judul || ''), jenis: ptJenisUjian_(u), tes: ptLabelTes_(u.judul), dikecualikan: dik, berlaku: st.berlaku, selesai: st.selesai,
            kelasAktif: kelasAktifUjian_(u), kosong: !dik && st.selesai === 0, kkm: Number(u.nilai_lulus) || 0, latihan: latihanUjianAktif_(u), mulai: String(u.mulai || '') };
    }).sort((a, b) => String(a.tes).localeCompare(String(b.tes), 'id', { numeric: true }) || (a.jenis === b.jenis ? 0 : a.jenis === 'literasi' ? -1 : 1) || String(a.judul).localeCompare(String(b.judul), 'id', { numeric: true }));
    return { info, ujian };
}
const statusKunci = (kat, siswaId) => String(kat.id) + ':' + String(siswaId);
// Memilih penerima menurut aturan kategori dari sekumpulan siswa -> [{ x, peringkat }]
function pilihPenerima(kat, kumpulan) {
    const out = [], grup = {};
    kumpulan.forEach(x => { const g = kat.skop === 'kelas' ? normKelas_(x.kelas) : 'semua'; (grup[g] = grup[g] || []).push(x); });
    if (TIPE_LATIHAN.indexOf(kat.tipe) >= 0)
        return []; // v43z213: berbasis aktivitas LATIHAN -> tidak dipakai lagi (sertifikat hanya dari nilai ujian asli)
    const adaPeringkat = kat.tipe === 'peringkat_nilai' || kat.tipe === 'peringkat_literasi' || kat.tipe === 'peringkat_numerasi';
    if (adaPeringkat) {
        const wk = (x) => x.wkt == null ? -Infinity : -Math.round(x.wkt); // lebih cepat = lebih tinggi
        const kunci = kat.tipe === 'peringkat_nilai' ? (x) => [x.lengkap ? 1 : 0, r2(x.rata), wk(x)]
            : kat.tipe === 'peringkat_literasi' ? (x) => [r2(x.lit), wk(x)]
                : (x) => [r2(x.num), wk(x)];
        Object.keys(grup).forEach(g => {
            const L = grup[g].filter((x) => kat.tipe === 'peringkat_literasi' ? x.lit !== null : kat.tipe === 'peringkat_numerasi' ? x.num !== null : true);
            L.forEach((x) => {
                const kx = kunci(x);
                let lebih = 0;
                L.forEach((y) => { if (banding(kunci(y), kx) > 0)
                    lebih++; });
                const r = lebih + 1;
                if (r <= kat.n)
                    out.push({ x, peringkat: r });
            });
        });
    }
    else {
        kumpulan.forEach(x => {
            let ok = false;
            switch (kat.tipe) {
                case 'semua_lulus':
                    ok = true;
                    break;
                case 'ambang_nilai':
                    ok = x.rata >= kat.ambang;
                    break;
                case 'tanpa_pelanggaran':
                    ok = x.pelanggaran === 0;
                    break;
                case 'manual':
                    ok = (kat.siswaIds || []).indexOf(x.id) >= 0;
                    break;
            }
            if (ok)
                out.push({ x, peringkat: 0 });
        });
    }
    return out;
}
// Penerima satu kategori + status terbit: [{ x, peringkat, terbit, sebab, manual, paksa, terbitan }]   sebab: '' | 'curang' | 'manual'
function penerimaKategori(kat, info, cfg) {
    const st = cfg.status || {}, ov = (x) => st[statusKunci(kat, x.id)] || '';
    const kandidat = info.filter(x => x.total > 0 && (x.lulusSemua || ov(x) === 'terbit'));
    const sebab = (x) => ov(x) === 'tahan' ? 'manual' : (ov(x) !== 'terbit' && cfg.kecualiLeaderboard !== false && x.kecuali ? 'curang' : '');
    // peringkat dihitung TANPA siswa yang ditahan, supaya siswa yang dikecualikan tidak menahan posisi siswa jujur
    const akhir = pilihPenerima(kat, kandidat.filter(x => !sebab(x)));
    const ada = new Set(akhir.map(p => p.x.id));
    const rows = akhir.map(p => ({ x: p.x, peringkat: p.peringkat, terbit: true, sebab: '', manual: ov(p.x) === 'terbit', paksa: false }));
    pilihPenerima(kat, kandidat).forEach(p => { if (!ada.has(p.x.id) && sebab(p.x))
        rows.push({ x: p.x, peringkat: p.peringkat, terbit: false, sebab: sebab(p.x), manual: false, paksa: false }); });
    // terbit MANUAL untuk siswa yang tidak otomatis terpilih (belum lulus semua / di luar peringkat): tetap terbit tanpa peringkat
    info.forEach(x => { if (ov(x) === 'terbit' && x.total > 0 && !rows.some(r => r.x.id === x.id))
        rows.push({ x, peringkat: 0, terbit: true, sebab: '', manual: true, paksa: true }); });
    const snap = cfg.terbitan || {};
    rows.forEach(r => {
        const e = snap[statusKunci(kat, r.x.id)];
        r.terbitan = !r.terbit ? '' : (!e ? 'baru' : ((e.p !== r.peringkat || e.r !== r.x.rata || e.l !== r.x.lit || e.n !== r.x.num) ? 'beda' : 'sama'));
    });
    rows.sort((a, b) => (a.peringkat || 99) - (b.peringkat || 99) || String(a.x.kelas).localeCompare(String(b.x.kelas), 'id', { numeric: true }) || String(a.x.nama).localeCompare(String(b.x.nama), 'id'));
    return rows;
}
function hash5(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
} return String(h % 100000).padStart(5, '0'); }
function tahunSertifikat(cfg) {
    if (cfg.tanggal)
        return cfg.tanggal.slice(0, 4);
    const m = String(cfg.tahunAjaran || '').match(/^(\d{4})/);
    if (m)
        return m[1];
    return String(new Date().getFullYear());
}
const KODE = { nilai: 'NIL', literasi: 'LIT', numerasi: 'NUM', peserta: 'PSR', rajin: 'RJN' };
function nomorSertifikat(guruId, kat, siswaId, cfg) {
    return (cfg.awalanNomor || 'SERT-LITNUM') + '/' + (KODE[kat.id] || 'KHS') + '/' + hash5(String(guruId) + '|' + kat.id + '|' + String(siswaId)) + '/' + tahunSertifikat(cfg);
}
// ---------------- aksi ----------------
function sertifikatAksi(action, data, D, simpan) {
    if (action === 'getSertifikatGuru') {
        const guru = (D.guru || []).find((g) => String(g.id) === String(data.guruId));
        if (!guru)
            return { ok: false, error: 'Akun guru tidak dikenali.' };
        // config DRAFT (belum disimpan) boleh dikirim untuk pratinjau perhitungan; tidak pernah ditulis ke server di sini
        let draft = data.config;
        if (typeof draft === 'string') {
            try {
                draft = JSON.parse(draft);
            }
            catch {
                draft = null;
            }
        }
        const cfg = draft && typeof draft === 'object' ? bersihkanConfig(draft, null, guru.nama) : ambilConfig(D, guru);
        const hit = hitung(D, guru.id, cfg), info = hit.info;
        const penerima = {};
        let terbitN = 0, tahanN = 0, bedaN = 0;
        cfg.kategori.forEach((k) => {
            penerima[k.id] = k.aktif ? penerimaKategori(k, info, cfg).map(p => {
                if (p.terbit) {
                    terbitN++;
                    if (p.terbitan !== 'sama')
                        bedaN++;
                }
                else
                    tahanN++;
                return { id: p.x.id, nama: p.x.nama, kelas: p.x.kelas, nisn: p.x.nisn, peringkat: p.peringkat, rata: p.x.rata, lit: p.x.lit, num: p.x.num, percobaan: p.x.percobaan, hari: p.x.hari, pelanggaran: p.x.pelanggaran,
                    terbit: p.terbit, sebab: p.sebab, manual: !!p.manual, paksa: !!p.paksa, terbitan: p.terbitan, lengkap: p.x.lengkap, catatan: (cfg.catatan || {})[statusKunci(k, p.x.id)] || '', alasanKecuali: p.x.alasanKecuali, kunci: statusKunci(k, p.x.id), nomor: nomorSertifikat(guru.id, k, p.x.id, cfg) };
            }) : [];
        });
        const dihitung = hit.ujian.filter((u) => !u.dikecualikan);
        const cfgOut = Object.assign({}, cfg);
        const sudahTerbit = Object.keys(cfg.terbitan || {}).length;
        delete cfgOut.terbitan; // salinan terbitan tidak dikirim ke layar guru
        return {
            ok: true, config: cfgOut, penerima, ujian: hit.ujian,
            ringkasan: {
                ujianDihitung: dihitung.length, tesDihitung: new Set(dihitung.map((u) => u.tes)).size, ujianKecuali: hit.ujian.length - dihitung.length,
                siswaKelas9: info.length, siswaLulus: info.filter(x => x.lulusSemua).length, sertifikatTerbit: terbitN, sertifikatTahan: tahanN,
                siswaDikecualikanLb: info.filter(x => x.kecuali).length, belumDiterbitkan: bedaN, sudahTerbit, ujianKosong: hit.ujian.filter((u) => u.kosong).length, terbitTerakhir: cfg.terbitTerakhir || ''
            },
            siswa: info.map(x => ({ id: x.id, nama: x.nama, kelas: x.kelas, total: x.total, perlu: x.perlu, selesai: x.selesai, lulus: x.lulus, lulusSemua: x.lulusSemua, rata: x.rata, lit: x.lit, num: x.num, kecuali: x.kecuali, alasanKecuali: x.alasanKecuali }))
                .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), 'id', { numeric: true }) || String(a.nama).localeCompare(String(b.nama), 'id'))
        };
    }
    if (action === 'simpanSertifikatGuru') {
        const guru = (D.guru || []).find((g) => String(g.id) === String(data.guruId));
        if (!guru)
            return { ok: false, error: 'Akun guru tidak dikenali.' };
        let raw = data.config;
        if (typeof raw === 'string') {
            try {
                raw = JSON.parse(raw);
            }
            catch {
                return { ok: false, error: 'Format pengaturan tidak sah.' };
            }
        }
        if (!raw || typeof raw !== 'object')
            return { ok: false, error: 'Pengaturan sertifikat kosong.' };
        const lama = D.config && D.config[kunciConfig(guru.id)];
        const lamaBersih = lama && typeof lama === 'object' ? bersihkanConfig(lama, null, guru.nama) : null;
        const bersih = bersihkanConfig(raw, lamaBersih, guru.nama);
        if (bersih.aktif) {
            if (!bersih.penandatangan.nama)
                return { ok: false, error: 'Nama penandatangan wajib diisi sebelum sertifikat diaktifkan.' };
            if (!bersih.kategori.some((k) => k.aktif))
                return { ok: false, error: 'Aktifkan minimal satu kategori sertifikat.' };
        }
        // waktu terbit & salinan sertifikat HANYA berubah lewat tombol "Terbitkan ke Siswa" (data.terbitkan === true)
        const ts = new Date().toISOString();
        bersih.terbitan = lamaBersih ? lamaBersih.terbitan : {};
        if (data.terbitkan === true && bersih.aktif) {
            const snap = {}, info = hitung(D, guru.id, bersih).info;
            let n = 0;
            bersih.kategori.filter((k) => k.aktif).forEach((k) => penerimaKategori(k, info, bersih).forEach(p => {
                if (!p.terbit || n >= 6000)
                    return;
                n++;
                snap[statusKunci(k, p.x.id)] = { p: p.peringkat, r: p.x.rata, l: p.x.lit, n: p.x.num, c: p.x.percobaan, no: nomorSertifikat(guru.id, k, p.x.id, bersih), w: ts };
            }));
            bersih.terbitan = snap;
            bersih.terbitTerakhir = ts;
        }
        else
            bersih.terbitTerakhir = lamaBersih ? lamaBersih.terbitTerakhir : '';
        D.config = D.config || {};
        D.config[kunciConfig(guru.id)] = bersih;
        simpan();
        const keluar = Object.assign({}, bersih);
        delete keluar.terbitan;
        return { ok: true, config: keluar, jumlahTerbit: Object.keys(bersih.terbitan || {}).length };
    }
    if (action === 'getSertifikatSiswa') {
        const s = (D.siswa || []).find((x) => String(x.id) === String(data.siswaId));
        if (!s)
            return { ok: false, error: 'Akun siswa tidak dikenali.' };
        if (jenjangDariKelas_(s.kelas) !== '9')
            return { ok: true, tersedia: false, alasan: 'bukan_kelas9' };
        if (String(s.nonaktif || '').toLowerCase() === 'ya')
            return { ok: true, tersedia: false, alasan: 'nonaktif' };
        const daftar = [];
        (D.guru || []).forEach((g) => {
            const mentah = D.config && D.config[kunciConfig(g.id)];
            if (!mentah || typeof mentah !== 'object')
                return;
            const cfg = bersihkanConfig(mentah, null, g.nama);
            if (!cfg.aktif)
                return;
            const info = hitung(D, g.id, cfg).info, saya = info.find(x => x.id === String(s.id));
            if (!saya || saya.total === 0)
                return; // guru ini tidak punya ujian Literasi/Numerasi untuk siswa ini
            const sertifikat = [];
            let ditahan = false, menunggu = false;
            const snap = cfg.terbitan || {}, terkunci = Object.keys(snap).length > 0; // sudah pernah "Terbitkan ke Siswa" -> pakai salinan terkunci
            cfg.kategori.filter((k) => k.aktif).forEach((k) => {
                const p = penerimaKategori(k, info, cfg).find(q => q.x.id === saya.id);
                if (!p)
                    return;
                if (!p.terbit) {
                    ditahan = true;
                    return;
                } // ditahan guru / dikecualikan di Leaderboard: siswa hanya diberi tahu "sedang ditinjau" (tanpa alasan)
                const e = snap[statusKunci(k, saya.id)];
                if (terkunci && !e) {
                    menunggu = true;
                    return;
                } // berhak, tetapi belum diterbitkan oleh guru
                const v = terkunci ? { peringkat: e.p, rata: e.r == null ? 0 : e.r, lit: e.l, num: e.n, percobaan: e.c, nomor: e.no || nomorSertifikat(g.id, k, saya.id, cfg) }
                    : { peringkat: p.peringkat, rata: saya.rata, lit: saya.lit, num: saya.num, percobaan: saya.percobaan, nomor: nomorSertifikat(g.id, k, saya.id, cfg) };
                sertifikat.push({ kategori: { id: k.id, nama: k.nama, desain: k.desain, warna: k.warna, huruf: k.huruf || 'klasik', hiasan: k.hiasan || 'medali', judul: k.judul, teks: k.teks, tipe: k.tipe, bingkaiData: bingkaiData_(cfg, k) }, ...v, waktu: e ? e.w : '' });
            });
            daftar.push({
                guruId: String(g.id), guruNama: String(g.nama || ''),
                progres: { total: saya.total, perlu: saya.perlu, selesai: saya.selesai, lulus: saya.lulus, minNilai: cfg.minNilai, paket: saya.detail },
                lulusSemua: saya.lulusSemua, ditahan: ditahan && !sertifikat.length, menunggu: menunggu && !sertifikat.length, sertifikat,
                tampilan: sertifikat.length ? { sekolah: cfg.sekolah, tahunAjaran: cfg.tahunAjaran, tanggal: cfg.tanggal, penandatangan: cfg.penandatangan, ttd: cfg.ttd, cap: cfg.cap, program: cfg.program, kop: cfg.kop, logo: cfg.logo } : null
            });
        });
        if (!daftar.length)
            return { ok: true, tersedia: false, alasan: 'belum_aktif' };
        return { ok: true, tersedia: true, siswa: { id: String(s.id), nama: String(s.nama || ''), kelas: String(s.kelas || ''), nisn: String(s.nisn || '') }, daftar };
    }
    return { ok: false, error: 'Aksi sertifikat tidak dikenal: ' + action };
}

window.SertifikatLokal = { aksi: sertifikatAksi };
})();
