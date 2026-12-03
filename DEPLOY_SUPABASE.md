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

## Cadangan otomatis & uji pemulihan (v43z176)

### Kenapa perlu
Semua data (siswa, soal, ujian, nilai) ada di satu tabel `cbt_records`. Cadangan di dalam Supabase saja tidak cukup bila project terhapus atau akun bermasalah, jadi salinannya disimpan di Drive sekolah. **Cadangan berisi password siswa dan guru apa adanya**, karena itu alatnya mewajibkan enkripsi.

### Pengaturan sekali saja
1. Di Google Drive sekolah, buat folder `Cadangan_CBT`, buka foldernya, lalu salin ID dari URL (`.../folders/ID_INI`).
2. Pakai OAuth Google yang sama seperti di bagian 6. Untuk cadangan, `GOOGLE_REFRESH_TOKEN` yang sudah ada boleh dipakai ulang.
3. Di GitHub: *Settings → Secrets and variables → Actions → New repository secret*, isi:
   `SUPABASE_URL` (mis. `https://xxxx.supabase.co`), `SUPABASE_SECRET_KEY` (secret key / service role, **bukan** anon),
   `CADANGAN_SANDI` (sandi enkripsi, panjang dan acak), `CADANGAN_FOLDER_ID`,
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`.
4. Tab *Actions → Cadangan CBT ke Google Drive → Run workflow* untuk percobaan pertama. Setelah berhasil, ia jalan sendiri tiap hari 03:00 WITA dan menyimpan 30 cadangan terakhir (yang lebih lama dipindah ke Sampah Drive, bukan dihapus permanen).

> **Simpan `CADANGAN_SANDI` di dua tempat aman di luar GitHub** (pengelola password dan catatan tercetak). Bila hilang, semua cadangan tidak bisa dibuka.
> GitHub menghentikan jadwal otomatis pada repo yang tidak ada aktivitas 60 hari. Cek tab Actions tiap awal semester, dan pastikan ada cadangan baru di Drive.

### Menjalankan manual (di komputer)
```text
set SUPABASE_URL=https://xxxx.supabase.co
set SUPABASE_SECRET_KEY=...
set CADANGAN_SANDI=...
node tools/cadangan-cbt.mjs
```
Hasilnya `cadangan/cadangan-cbt-TANGGAL-JAM.json.gz.enc`. Alat ini memverifikasi sendiri berkasnya (membuka ulang dan mencocokkan checksum) sebelum menyatakan berhasil, dan menolak membuat cadangan bila data kosong atau tidak ada akun guru.

### Uji pemulihan (lakukan minimal sekali tiap semester)
Cadangan yang belum pernah dicoba dipulihkan belum bisa dipercaya.
1. Unduh satu berkas cadangan dari Drive.
2. **Periksa isinya:** `node tools/uji-pulih.mjs BERKAS` (butuh `CADANGAN_SANDI`). Menampilkan jumlah baris per entity dan temuan integritas.
3. **Bandingkan dengan data hidup:** tambahkan `--bandingkan` (butuh `SUPABASE_URL` dan `SUPABASE_SECRET_KEY`). Hanya membaca.
4. **Pulihkan ke project uji:** buat project Supabase gratis kedua, jalankan `supabase/migrations/001_cbt.sql` di sana, lalu:
   ```text
   set TARGET_SUPABASE_URL=https://project-uji.supabase.co
   set TARGET_SUPABASE_SECRET_KEY=...
   node tools/uji-pulih.mjs BERKAS --pulihkan          (simulasi)
   node tools/uji-pulih.mjs BERKAS --pulihkan --ya     (benar-benar menulis, lalu mencocokkan checksum per entity)
   ```
   Alat menolak bila target sama dengan produksi, atau target belum kosong (kecuali `--timpa`).
5. Deploy `cbt-api` ke project uji, arahkan salinan `config.js` ke sana, login sebagai guru, dan periksa Data Siswa serta Rekap Nilai.

Pemulihan darurat ke produksi sengaja tidak disediakan lewat alat ini; lakukan manual dan hati-hati, atau minta bantuan.

### Perbaikan batas 1000 baris (wajib deploy ulang)
`loadDb()` di `supabase/functions/cbt-api/index.ts` kini membaca `cbt_records` per 1000 baris. Sebelumnya, Supabase hanya mengembalikan 1000 baris per permintaan sehingga data di atas itu bisa tidak termuat tanpa pesan galat.
Deploy: `npx supabase functions deploy cbt-api`

## Kolom blokir_ujian (v43z177)
Jendela **Belum Mengerjakan** dulu menyimpan ID ujian penyebab blokir sebagai karakter tak terlihat di akhir teks alasan. Kini disimpan di kolom `blokir_ujian` pada data siswa (JSON generik di `cbt_records`, **tanpa migrasi SQL**), sehingga teks alasan yang dilihat siswa bersih.
- Perubahan server: `blokirSiswa` menerima `ujianId`, dan `getDaftarSiswa` mengirim `blokirUjian`. Deploy: `npx supabase functions deploy cbt-api`.
- Kompatibel dua arah: bila `cbt-api` belum di-deploy, tampilan web otomatis memakai penanda lama. Blokir lama yang masih bertanda tetap terbaca dan tidak perlu dimigrasi.
- `legacy-gas/Code.gs` (versi Google Sheets) tidak diubah.

## Nonaktifkan akun sementara (v43z178)
Untuk siswa yang **sama sekali belum pernah mengikuti ujian** (tidak punya satu pun sesi).
- Tombol **Nonaktifkan Akun** di toolbar Data Siswa (pilih banyak siswa, alasan bisa diedit), serta tombol **Nonaktifkan / Aktifkan / Alasan** di tiap baris tabel.
- Siswa nonaktif tidak bisa login. Pop up **“Akun Anda Dinonaktifkan”** tampil di halaman login dengan alasan dari guru (bawaan: *Akun dinonaktifkan sementara karena tidak pernah mengikuti ujian.*).
- Akun nonaktif **tidak dihitung** di Rekap Keikutsertaan dan jendela Belum Mengerjakan, dan tidak ikut “Blokir Tidak Ikut”.
- Aturan “belum pernah ikut ujian” dijaga **di server**: siswa yang sudah punya sesi ditolak.
- Data disimpan di field siswa `nonaktif`, `nonaktif_alasan`, `nonaktif_sejak` (JSON generik, **tanpa migrasi SQL**).
- **Wajib deploy ulang** `npx supabase functions deploy cbt-api` (aksi baru `nonaktifkanSiswa`), lalu unggah berkas web. Tanpa deploy, tombolnya tampil tetapi server menjawab “Aksi tidak dikenal”.
- `legacy-gas/Code.gs` tidak diubah.
