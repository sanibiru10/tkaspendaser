# v43z180 — Sertifikat: desain tanpa batas + kategori Peserta Latihan TKA

## Yang berubah
1. **Desain tanpa batas.** Guru memilih desain per kategori dengan 2 langkah: **Gaya** (8: Klasik, Kerajaan, Gelombang, Pita Samping,
   Surya, Art Deco, Malam Mewah, Batik Kawung) lalu **Warna** (13 palet: Emas, Zamrud, Safir, Rubi, Ametis, Ambar, Tosca, Mawar, Perak,
   Kopi, Nila, Zaitun, Onyx) atau **Warna Kustom** (warna utama + aksen bebas). Ada tombol *Acak desain*. = 104 desain siap pakai + kustom tanpa batas.
   Enam desain lama tetap ada di bagian "Desain bawaan lama" (sertifikat yang sudah disimpan tidak berubah tampilannya).
2. **Kategori "Peserta Latihan TKA"** — untuk siswa yang telah menyelesaikan seluruh latihan TKA. Nama/teks kategori bawaan "Peserta Latihan"
   otomatis diganti ke versi TKA bila guru belum mengubah teksnya sendiri.
3. **Aktivasi tetap oleh guru:** sertifikat hanya muncul di akun siswa bila guru mengaktifkan di menu Sertifikat (tidak diubah).

## Berkas yang berubah
- `sertifikat-pdf.js` (generator desain; gaya lama tidak disentuh), `sertifikat.js` (pemilih desain), `sertifikat.css` (tambahan di akhir berkas)
- `supabase/functions/cbt-api/sertifikat.ts` (validasi desain/warna, kategori Peserta TKA)
- `index.html` (hanya ?v=2 pada 3 berkas sertifikat + teks subjudul), `sw.js` (hp204 -> hp205)
- Tidak ada perubahan SQL/migrasi, `core.ts`, `index.ts`, `portal-siswa.js`.

## Cara pasang
1. Unggah semua berkas di atas ke repositori/hosting.
2. Deploy ulang fungsi: `supabase functions deploy cbt-api` (WAJIB, agar desain/warna baru diterima server).
3. Menu Sertifikat -> Atur kategori -> pilih Gaya & Warna -> Terapkan -> Simpan Pengaturan.
