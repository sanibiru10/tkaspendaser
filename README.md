# CBT TKA — Supabase + Google Drive + GitHub Pages

Ini adalah hasil konversi dari `cbt-anbk-v43z157-lengkap.zip` dengan update frontend dari `github-update-v43z157.zip`.

## Yang dipertahankan
- Frontend HTML/CSS/JS dan tampilan utama.
- Kontrak API `api(action, payload)`.
- Nama action seperti `login`, `mulaiUjian`, `simpanJawaban`, `submitUjian`, `getHasil`, `uploadBuktiOrek`, `uploadFotoProfil`, dan fitur guru/siswa lain yang ada pada backend lokal versi file.
- Bukti orak-orik, foto profil, gambar soal, dan logo tetap dapat disimpan ke Google Drive.
- GitHub tetap menjadi host frontend/PWA.

## Yang diganti
- Google Apps Script + Google Sheets -> Supabase Edge Function + PostgreSQL.
- `DriveApp` -> Google Drive REST API + OAuth refresh token.
- Cache/session server lama -> session token di PostgreSQL.

## Struktur
- `index.html`, JS, CSS, icons: frontend.
- `config.js`: URL Edge Function.
- `supabase/migrations/001_cbt.sql`: database.
- `supabase/functions/cbt-api/`: backend kompatibilitas.
- `tools/google-drive-oauth.mjs`: membuat refresh token Google Drive.
- `legacy-gas/`: backup Code.gs dan README versi GAS.
- `.github/workflows/deploy-pages.yml`: deploy GitHub Pages otomatis.

## Status
Kode backend sudah dibuat dan diuji secara lokal untuk alur:
1. login guru
2. membuat ujian
3. login siswa
4. cek token
5. mulai ujian
6. simpan jawaban
7. submit
8. hitung nilai
9. lihat hasil/detail jawaban

Edge Function belum bisa saya deploy ke akun Supabase Anda dari sesi ini karena belum ada project/credential Supabase yang terhubung. Setelah Anda membuat project Supabase dan memasukkan secrets Google Drive, deploy hanya tinggal langkah konfigurasi yang ada di `DEPLOY_SUPABASE.md`.
