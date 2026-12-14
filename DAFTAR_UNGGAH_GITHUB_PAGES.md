# Berkas yang diunggah ke GitHub Pages (v43z396)

GitHub Pages hanya butuh berkas WEB. Server (folder supabase) di-deploy lewat perintah `npx supabase functions deploy cbt-api` dari komputer Anda, bukan lewat GitHub Pages.

## UNGGAH
- index.html, manifest.json
- Semua berkas `*.js` dan `*.css` di folder utama
- Folder `icons/` dan folder `vendor/`

## JANGAN UNGGAH (tidak dibutuhkan web, dan sebagian berisi data sensitif)
- `supabase/` (berisi `.env` untuk kunci Google Drive dan `.temp` berisi ID proyek)
- `tests/`, `tools/` (tools/google-drive-oauth.mjs memakai kunci Google), `legacy-gas/`
- `*.md`, `*.txt` (catatan dan panduan), `*.docx` (template survei dibuat langsung di browser, berkas ini tidak dibaca aplikasi)
- `package.json`, `package-lock.json`, `ganti-ikon.py`

## Catatan
- `.gitignore` di paket ini hanya mencegah berkas rahasia ikut ter-commit BARU. Berkas yang sudah pernah ter-commit tidak otomatis hilang dari riwayat GitHub. Bila `supabase/functions/cbt-api/.env` pernah berisi kunci asli dan pernah diunggah ke repositori publik, buat ulang (rotate) kunci Google tersebut.
- Berkas `config.js` boleh diunggah: hanya berisi alamat fungsi (URL) publik, bukan kunci rahasia.
