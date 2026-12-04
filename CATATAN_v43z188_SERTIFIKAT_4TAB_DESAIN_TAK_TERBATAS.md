# v43z188 — Menu Sertifikat 4 tab, desain tak terbatas, tombol silang mewah

## Yang berubah
1. **Menu Sertifikat guru jadi 4 tab**: Penerima · Kategori & Desain · Penandatanganan · Syarat & Teks, lengkap dengan
   saklar "Aktif untuk siswa", tombol Segarkan, **Terbitkan ke Siswa** (menyimpan + mengaktifkan), dan 4 kartu statistik.
2. **Desain tak terbatas**
   - Gaya: 8 → **16** (baru: Laurel, Heksagon, Modern Minimal, Mozaik, Bunga Rampai, Renda, Gerbang Lengkung, Kristal).
   - Palet: 13 → **32**, ditambah **Palet Acak tak terbatas** (id `x<angka>`, mis. `x7`, `x424242`; angka sama = warna sama,
     jadi tidak perlu disimpan satu per satu) dan warna kustom bebas.
   - **Hiasan penghargaan** (6): Medali+pita, Segel lilin, Karangan laurel, Pita spanduk, Medali+bintang, Tanpa hiasan.
   - **Huruf** (3): Klasik (Times), Modern (Helvetica), Anggun (miring).
   - **Galeri tak terbatas**: tombol "Muat lebih banyak" selalu menghasilkan desain baru; ketuk untuk memakai.
   - Tombol Acak desain, Gandakan kategori, Pratinjau besar tetap/baru di tiap kartu kategori.
3. **Tombol silang (tutup)** jendela sertifikat: bulat, bingkai emas ganda, ikon emas, berubah emas saat disentuh.

## Berkas yang berubah (hanya ini)
`sertifikat.js`, `sertifikat.css` (tambahan di akhir), `sertifikat-pdf.js`, `supabase/functions/cbt-api/sertifikat.ts`,
`index.html` (hanya ?v= dan teks subjudul), `sw.js` (hp206 -> hp207), `tests/sertifikat.test.mjs`.
Tidak ada perubahan SQL/migrasi, `core.ts`, `index.ts`, `portal-siswa.js`, `.env`.

## Kompatibilitas
- Sertifikat yang sudah tersimpan tampil **sama persis** (6 desain lama + 8 gaya lama tidak disentuh; ada tesnya).
- Data lama tanpa `huruf`/`hiasan` otomatis memakai `klasik`/`medali`.

## Cara pasang
1. Unggah semua berkas di atas ke repositori/hosting.
2. **Deploy ulang fungsi (WAJIB)**: `supabase functions deploy cbt-api` — agar server menerima gaya/palet/hiasan/huruf baru.
   Tanpa ini, desain baru akan ditolak server saat disimpan dan kembali ke desain sebelumnya.
3. Menu Sertifikat -> Kategori & Desain -> pilih desain -> Simpan Kategori -> Terbitkan ke Siswa.

## Tes
`node --experimental-strip-types tests/sertifikat.test.mjs` -> 20 tes lulus (termasuk 16x32 desain, palet acak, validasi server).
