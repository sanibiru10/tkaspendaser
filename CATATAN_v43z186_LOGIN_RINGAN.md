# v43z186 — Beban server tahap 2: login ringan

## Perubahan
- Login SISWA: hanya membaca siswa yang username-nya mengandung teks yang diketik (maks. 50 kandidat) + 1 pengaturan (kunci perangkat),
  bukan seluruh database. Itu yang paling berat saat ratusan siswa login bersamaan di awal ujian.
- Login GURU: hanya membaca tabel guru.
- Otomatis kembali ke pemuatan penuh bila: username berisi karakter selain huruf/angka/. _ @ -, kandidat 0 atau >50, data guru kosong (akun admin bawaan), atau kueri gagal.
  Jadi akun yang aneh tetap bisa masuk persis seperti sebelumnya.

## Pasang
Unggah `index.ts`, `ringan.ts` (dan `tests/ringan.test.mjs`) -> `supabase functions deploy cbt-api`.

## UJI LANGSUNG SETELAH DEPLOY (wajib, sekali)
Kueri pencarian memakai filter jsonb (`data->>username`), yang tidak bisa saya uji tanpa Supabase asli.
1. Login sebagai satu siswa dan satu guru -> harus berhasil.
2. Buka Supabase > Edge Functions > cbt-api > Logs. Bila ada tulisan "loadLogin gagal, memakai pemuatan penuh", artinya
   kueri ringan ditolak; aplikasi tetap bekerja (lewat jalur lama) dan kabari saya agar kueri disesuaikan.

## Tes
`node --experimental-strip-types tests/ringan.test.mjs` (13 tes: hasil & perubahan data login identik dengan jalur penuh).
