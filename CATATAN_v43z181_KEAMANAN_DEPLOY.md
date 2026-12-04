# v43z181 — Perbaikan keamanan publikasi (GitHub Pages)

## Masalah
- Workflow lama mengunggah SELURUH isi repositori (`path: .`) ke situs publik, termasuk folder `supabase/` (fungsi server, `.env`, `.temp`) dan `legacy-gas/`.
- `.gitignore` belum mengecualikan `supabase/.temp/`.
- `.gitignore` tidak berlaku bila berkas diunggah lewat tombol "Upload files" di web GitHub.

## Perbaikan
1. `deploy-pages.yml`: hanya berkas web yang dipublikasikan (folder `_site`). Folder `supabase`, `legacy-gas`, `.github`, `.env`, cadangan, `*.zip`, `*.md`, `package*.json` tidak ikut.
2. Langkah penjaga: build GAGAL otomatis bila ada `.env`, `linked-project.json`, `Code.gs`, atau `*.ts` di folder publik.
3. `.gitignore`: tambah `.env.*`, `supabase/.temp/`, `supabase/.branches/`, `node_modules/`.
4. Paket lengkap v43z181 tidak lagi menyertakan `.env` dan `supabase/.temp/` (gunakan `.env.example` sebagai acuan).

## Yang perlu Anda lakukan
- Pastikan `.env` Anda TIDAK ada di repositori GitHub (cek di web GitHub: folder supabase/functions/cbt-api). Bila pernah terunggah: HAPUS dan GANTI kunci Google (client secret & refresh token), karena riwayat commit tetap menyimpannya.
- Rahasia fungsi server disimpan di Supabase: `supabase secrets set --env-file supabase/functions/cbt-api/.env` (dari komputer Anda sendiri).
- Setelah mengunggah, buka tab Actions di GitHub dan pastikan "Deploy CBT to GitHub Pages" berhasil (centang hijau).

## Catatan unduhan sertifikat
PDF sudah dibuat langsung berukuran A4 lanskap (297 x 210 mm) dan terunduh langsung tanpa halaman perantara.
