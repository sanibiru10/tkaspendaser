# v43z187 — Beban server tahap 3: "muat berpelindung" (cara paling aman)

## Ide
Daripada menebak tabel mana yang tidak dipakai tiap aksi (rawan salah), server memuat dulu TANPA tabel berat
(`log`, `buktiOrek`, `saran`, `riwayatLatihan`) dan tanpa pengaturan sertifikat besar (`sertifikat_*`).
Setiap kali kode MENYENTUH data yang tidak dimuat (baca, hitung, daftar, ganti, hapus), sebuah "penjaga" langsung menandai
permintaan itu, hasilnya DIBUANG, dan server MENGULANG dari awal dengan pemuatan penuh (cara lama).
- Hasil yang salah diam-diam tidak mungkin terjadi, walau kode menelan galat dengan try/catch (keputusan memakai penanda, bukan galat).
- Menambah `log` (yang terjadi saat ujian) diizinkan tanpa memuat tabel itu.
- Aksi hapus/reset/impor/ekspor/cadangan dan yang butuh log/riwayat/bukti/saran langsung memakai pemuatan penuh.
- Bila kueri ringan gagal atau data guru kosong -> pemuatan penuh.

## Berkas
Berubah: `supabase/functions/cbt-api/index.ts`, `ringan.ts`. Baru: `tests/pelindung.test.mjs`.
Pasang: unggah -> `supabase functions deploy cbt-api`. Tanpa SQL, tanpa perubahan di browser.

## Bukti (tes otomatis)
`node --experimental-strip-types tests/pelindung.test.mjs`
Menjalankan SEMUA 95 aksi di core.ts x 3 isi permintaan = 285 kasus, dengan pemuatan penuh vs berpelindung (waktu & acak dibekukan):
256 kasus lolos tanpa pemicu dan hasil + perubahan datanya IDENTIK; 29 kasus terpicu (otomatis diulang penuh).
Ditambah tes bahwa baca/hitung/iterasi/ganti/hapus tabel yang dilewati SELALU memicu penjaga.

## UJI LANGSUNG SETELAH DEPLOY (sekali)
1. Login siswa, mulai ujian/latihan, kirim jawaban, selesai; login guru, buka rekap & sertifikat -> semua normal.
2. Supabase > Edge Functions > cbt-api > Logs: tulisan "muat berpelindung dibatalkan (aksi): sebab" = aksi itu memakai tabel berat
   dan otomatis diulang penuh (normal, hanya tidak hemat). Tulisan "loadBerpelindung gagal" = kueri ditolak; aplikasi tetap jalan lewat jalur lama.
   Bila ada aksi yang sering dibatalkan, kirimkan namanya agar bisa dimasukkan ke daftar "langsung penuh".
