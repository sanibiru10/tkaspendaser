# v43z184 — Password guru disimpan sebagai hash

## Perubahan
- Berkas baru `supabase/functions/cbt-api/sandi.ts`: hash PBKDF2-SHA256 (100.000 iterasi, garam acak per akun, perbandingan waktu-tetap).
- `core.ts`: login guru dan "ubah akun guru" memakai hash. Akun LAMA (teks biasa) tetap bisa login; saat berhasil login otomatis diubah menjadi hash.
  Guru tidak perlu mengatur ulang password. Password baru yang diubah guru langsung disimpan sebagai hash.
- Password SISWA tidak diubah (kartu login/daftar siswa masih membutuhkannya).

## Pasang
1. Unggah `core.ts`, `sandi.ts` ke `supabase/functions/cbt-api/`.
2. `supabase functions deploy cbt-api` (wajib).
3. Login sekali dengan akun guru -> password otomatis ter-hash.

## PENTING — jangan mundur ke versi lama setelah akun ter-hash
Versi server sebelum v43z184 tidak mengenal hash, sehingga guru yang sudah ter-hash TIDAK bisa login bila server dikembalikan ke versi lama.
Bila terpaksa mundur: ubah kolom password guru langsung di dashboard Supabase menjadi teks biasa, atau deploy ulang v43z184.
Lupa password guru: ubah lewat dashboard Supabase dengan mengisi password teks biasa baru (akan otomatis di-hash saat login pertama).

## Akun bawaan
Bila data guru kosong, server masih membuat `admin` / `admin123`. Segera ganti di menu Akun Guru setelah login pertama.

## Tes
`node --experimental-strip-types tests/sandi.test.mjs` (7 tes).
