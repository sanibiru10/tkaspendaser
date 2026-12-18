// ============================================================================
// KONFIGURASI SERVER — FILE INI TERPISAH DARI app.js SUPAYA TIDAK TERTIMPA
// saat app.js diganti/diperbarui.
//
// Isi sekali saja dengan URL Web App Supabase Edge Function Anda, lalu JANGAN ikut
// diganti saat memperbarui file lain. Contoh:
//   window.CBT_API_URL = 'https://script.google.com/macros/s/AKfycbx.../exec';
//
// Kosong = Mode Lokal (data hanya di perangkat masing-masing -> siswa di HP lain
// TIDAK akan bisa login memakai akun yang dibuat guru).
// ============================================================================
window.CBT_API_URL = 'https://srmmgifglzrxglhyfcid.supabase.co/functions/v1/cbt-api';

// ----------------------------------------------------------------------------
// OPSI KEAMANAN UJIAN (opsional; hapus tanda // untuk mengubah)
//   Watermark identitas (nama + kelas + jam + kode sesi, diulang tipis di seluruh layar ujian):
//     window.CBT_WATERMARK_IDENTITAS = false;   // matikan
//     window.CBT_WM_OPACITY = 0.06;              // kepekatan 0.03 - 0.4 (bawaan 0.06 = samar)
//   MASA TOLERANSI GANGGUAN: notifikasi / pesan WA / telepon / alarm yang mengganggu sesaat (selesai sendiri dalam beberapa detik)
//   TIDAK dihitung pelanggaran dan tidak berbunyi (hanya dicatat "gangguan singkat"). Lebih lama dari itu = pelanggaran + alarm.
//     window.CBT_TOLERANSI_GANGGUAN_DETIK = 8;   // 0 - 60 detik (0 = langsung dihitung)
//     window.CBT_SS_JEDA_DETIK = 15;             // 0 - 120 detik: setelah 1x screenshot, sisa kejadiannya (blur/keluar layar penuh) tidak dihitung lagi
//   Kehilangan fokus layar yang lebih lama dari masa toleransi (aplikasi melayang, panel notifikasi, jendela lain) dihitung PELANGGARAN.
//   Bila di perangkat tertentu terlalu sensitif, jadikan hanya alarm (tanpa hitungan):
//     window.CBT_FOKUS_PELANGGARAN = false;
//   Anti-nyontek yang sama (layar penuh, alarm, screenshot, watermark, blokir salin) juga aktif di halaman SURVEI Karakter & Sulingjar.
//   Kejadiannya dicatat ke Detail Pelanggaran guru dengan awalan "[Survei]" (tidak menambah hitungan pelanggaran ujian). Matikan:
//     window.CBT_ANTICHEAT_SURVEI = false;
//   POLA GANGGUAN FOKUS BERULANG (v43z256): gangguan singkat yang sendirian dimaafkan, tetapi bila berulang dalam waktu dekat
//   (tanda memakai aplikasi lain/melayang) dihitung 1 pelanggaran. Semua opsional:
//     window.CBT_GANGGUAN_BERULANG = false;     // matikan
//     window.CBT_GANGGUAN_MAKS = 4;             // 2 - 20 kali dalam satu jendela waktu
//     window.CBT_GANGGUAN_JENDELA_MENIT = 10;   // 2 - 60 menit
//     window.CBT_GANGGUAN_TOTAL_DETIK = 40;     // 0 - 600 detik total gangguan (0 = hanya hitung jumlah kejadian)
// ----------------------------------------------------------------------------

// ----------------------------------------------------------------------------
// PERINGATAN MENJAWAB TERLALU CEPAT (layar ujian siswa; diingatkan satu kali saat SELESAI TES)
// Hapus tanda // untuk mengubah. Nilai di bawah adalah nilai bawaan.
//   window.CBT_CEPAT = {
//     aktif: true,          // false = matikan
//     rataDetik: 25,        // rata-rata detik per soal di bawah ini = terlalu cepat
//     soalDetik: 10,        // satu soal dijawab kurang dari ini = "kilat"
//     persenKilat: 40,      // >= persen ini soal "kilat" -> peringatan
//     pakaiPersen: 15,      // total waktu pakai < persen ini dari durasi -> peringatan
//     minSoal: 5,
//     kategori: null        // mis. 'Literasi|Numerasi' (null = semua ujian)
//   };
// ----------------------------------------------------------------------------
