# v43z179 — Fitur Sertifikat Kelas 9

## Berkas BARU
- `sertifikat.js`  — menu "Sertifikat" guru + halaman Sertifikat siswa
- `sertifikat-pdf.js` — penggambar PDF (6 desain, cap otomatis, pratinjau SVG)
- `sertifikat.css` — gaya tampilan
- `supabase/functions/cbt-api/sertifikat.ts` — logika server (kelayakan, kategori, peringkat)

## Berkas yang DISISIPI (hanya menambah baris, tidak mengubah yang lain)
- `index.html` — tombol menu "Sertifikat" (guru), section `tab-sertifikat`, 1 link CSS, 2 script
- `portal-siswa.js` — 1 entri MENU, 1 judul, filter menu (hanya Kelas 9), fungsi `vSertifikat`
- `sw.js` — daftar berkas baru di SHELL + VERSI hp203 -> hp204 (agar HP memuat berkas baru)
- `supabase/functions/cbt-api/core.ts` — 1 import + 3 `case`
- `supabase/functions/cbt-api/index.ts` — 3 nama aksi didaftarkan (2 guru, 1 siswa)

## Cara pasang
1. Unggah semua berkas di atas ke repositori/hosting.
2. Deploy ulang fungsi: `supabase functions deploy cbt-api` (WAJIB, agar aksi baru dikenali).
3. Tidak ada SQL/migrasi — pengaturan disimpan di tabel config yang sudah ada.
4. Login guru -> menu Sertifikat -> isi penandatangan -> aktifkan -> Simpan.
