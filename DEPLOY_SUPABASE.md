# CBT TKA → Supabase + Google Drive + GitHub Pages

Paket ini sudah mempertahankan frontend asli sebisa mungkin. Kontrak `api(action, payload)` tetap dipakai, sehingga tampilan dan pemanggilan fitur tidak perlu ditulis ulang dari nol.

## 1. Supabase
1. Buat project Supabase.
2. Buka SQL Editor dan jalankan `supabase/migrations/001_cbt.sql`.
3. Di Edge Functions, buat function `cbt-api`, atau deploy folder `supabase/functions/cbt-api` memakai Supabase CLI.
4. Isi secrets berikut di Edge Functions > Secrets:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REFRESH_TOKEN`
   - `GOOGLE_DRIVE_ROOT_FOLDER_ID` (opsional)
5. Deploy function.

## 2. Google Drive
Backend tidak memakai `DriveApp` lagi. Ia memakai Google Drive REST API dengan OAuth 2.0 offline refresh token.
Folder yang dipakai otomatis:
- `CBT_Bukti_Orek` — publik via link, seperti perilaku backend lama.
- `CBT_Foto_Profil` — privat.
- `CBT_Gambar_Soal` — publik via link.
- `CBT_Logo_Aplikasi` — publik via link jika dipilih dari Pengaturan Branding.

Jangan masukkan `GOOGLE_CLIENT_SECRET` atau `GOOGLE_REFRESH_TOKEN` ke GitHub atau `config.js`.

## 3. Frontend
Edit `config.js`:
`window.CBT_API_URL = 'https://PROJECT_REF.supabase.co/functions/v1/cbt-api';`

Lalu unggah isi folder frontend ke GitHub Pages.

## 4. Akun awal
Migration membuat akun guru:
- username: `admin`
- password: `admin123`

Segera ubah password/akun setelah login.

## 5. Catatan arsitektur
Database Supabase memakai tabel kompatibilitas `cbt_records` agar struktur dan kontrak backend dari versi lama dapat dipertahankan tanpa mengubah seluruh frontend. Data tetap berada di PostgreSQL; file besar tetap berada di Google Drive.

Untuk data lama dari Google Sheets, diperlukan ekspor/import satu kali ke `cbt_records`. Paket ini belum berisi data sekolah lama karena file yang diberikan hanya berisi kode aplikasi, bukan Spreadsheet sumbernya.

## 6. Membuat GOOGLE_REFRESH_TOKEN
Paling mudah memakai OAuth client tipe **Desktop app** di Google Cloud Console. Aktifkan **Google Drive API**, lalu ambil Client ID dan Client Secret.

Di komputer:

```text
set GOOGLE_CLIENT_ID=ISI_CLIENT_ID
set GOOGLE_CLIENT_SECRET=ISI_CLIENT_SECRET
node tools/google-drive-oauth.mjs
```

Buka URL yang dicetak, izinkan akses Drive, lalu salin `GOOGLE_REFRESH_TOKEN=...` ke Supabase Edge Function Secrets.

Google mendokumentasikan `access_type=offline` sebagai cara mendapatkan refresh token yang dapat dipakai server untuk memperoleh access token baru tanpa meminta login ulang setiap kali. citeturn579336search0turn579336search2

## Akses Latihan per Jenjang / Kelas (v43z170)
- Pengaturan disimpan di kolom `latihan_target` pada data ujian (tabel `cbt_records`, JSON generik) — **tidak perlu migrasi SQL**.
- Ada aksi server baru `setTargetLatihan`, dan `getDaftarLatihan`, `mulaiLatihan`, `getRekapLatihan` kini menyaring siswa menurut jenjang/kelas.
- **Wajib deploy ulang Edge Function** agar aksi baru dikenali:
  `npx supabase functions deploy cbt-api`
- Sesudah itu unggah ulang berkas web (index.html, app.js, latihan-guru.js, latihan-akses.js, latihan-akses.css, sw.js).
- Ujian yang sudah berstatus latihan sebelumnya tetap tampil untuk **semua jenjang** (perilaku lama) sampai guru mengaturnya.
