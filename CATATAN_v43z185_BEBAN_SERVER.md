# v43z185 — Beban server: aksi ujian yang paling sering dipanggil kini ringan

## Masalah
Setiap permintaan (termasuk `ping` dan `simpanJawaban` dari semua siswa yang sedang ujian) membaca SELURUH tabel `cbt_records`
(semua siswa, bank soal, sesi, log, dst.) lalu membandingkannya lagi saat menyimpan. Makin banyak data & siswa, makin lambat dan boros kuota.

## Perbaikan (tahap 1)
Tiga aksi tersering — `ping`, `simpanJawaban`, `catatAktivitas` — kini hanya membaca 1–3 baris yang dibutuhkan
(sesi itu saja / siswa + ujian + satu pengaturan). Semua aksi lain TIDAK berubah (tetap memuat penuh).
Bila pembacaan ringan gagal, server otomatis kembali ke pemuatan penuh (tidak ada risiko hilang fungsi).

## Berkas
Baru: `supabase/functions/cbt-api/ringan.ts`, `tests/ringan.test.mjs`. Berubah: `supabase/functions/cbt-api/index.ts` (3 baris).
Pasang: unggah, lalu `supabase functions deploy cbt-api`.

## Tes
`node --experimental-strip-types tests/ringan.test.mjs` — membuktikan hasil & perubahan data IDENTIK antara jalur penuh dan ringan
untuk semua kasus (siswa normal, perangkat lain, terblokir, tidak ada, sesi selesai, dst.).

## Tahap berikutnya (belum dikerjakan)
`lapor` (pelanggaran), `submitUjian`, `mulaiUjian`, dan `login` masih memuat penuh karena membutuhkan banyak data. Dikerjakan bertahap setelah tahap 1 terbukti stabil di ujian nyata.
