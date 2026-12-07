# v43z204 — Menu Materi (Portal Guru & Portal Siswa)

## Fitur
- **Portal Guru → Materi**: unggah berkas **Word, PDF, Excel, PowerPoint** (maks. 10 MB) atau simpan **tautan**. Berkas disimpan di **Google Drive** (folder `CBT_Materi`, privat).
- Setiap materi ditandai untuk **Kelas 7 / 8 / 9** (boleh lebih dari satu). Guru bisa melihat, mengunduh, mengubah, dan menghapus (berkas di Drive ikut dibuang ke sampah).
- **Portal Siswa → Materi**: siswa kelas 7 hanya melihat materi kelas 7, kelas 8 hanya kelas 8, kelas 9 hanya kelas 9. Siswa dapat mengunduh berkas atau membuka tautan.
- **Akses lintas jenjang**: saklar di bagian atas menu Materi (Guru). Bila aktif, siswa dapat melihat dan mengunduh materi semua jenjang (tab "Semua jenjang"). Bila dimatikan, kembali terkunci.
- Aturan jenjang dijaga **di server**, bukan hanya di tampilan: siswa tidak bisa mengunduh materi jenjang lain walau mengubah kode di browser.

## Membaca & menonton di dalam portal (pembaruan)
- Tombol **Baca** / **Tonton** membuka pembaca layar penuh di dalam portal (Guru dan Siswa), tanpa perlu mengunduh. Tutup dengan tombol Tutup atau Esc.
- **PDF**: dirender per halaman (jalan di HP). **Word (.docx)** dan **Excel (.xlsx/.xls)**: ditampilkan sebagai dokumen/tabel per lembar (maks. 500 baris per lembar). **PowerPoint (.pptx)**: teks dan gambar tiap slide; tata letak, animasi, dan diagram asli ada di berkas unduhan.
- **Video**: unggah **MP4/WebM** (maks. 10 MB, putar langsung), atau simpan tautan **YouTube, Vimeo, Google Drive, Google Docs/Slides/Sheets**; semuanya diputar/dibaca di dalam portal. Tautan situs lain hanya punya tombol **Buka Tautan** (tab baru), karena kebanyakan situs menolak ditampilkan di dalam halaman lain.
- Format lama **.doc** dan **.ppt** tidak bisa dibaca di portal (hanya diunduh); gunakan .docx / .pptx.
- Pembaca memuat pustaka (pdf.js, mammoth, SheetJS, JSZip) saat pertama dipakai dari salinan di repositori sendiri (`vendor/`); CDN hanya cadangan. Jika gagal dimuat, muncul pesan dan tombol Unduh.
- Video YouTube/Drive harus berstatus dapat diputar publik/tidak terdaftar; video Drive pribadi tidak akan tampil.

## Pengamanan tambahan (v43z205)
- **Isi berkas dicek**, bukan hanya ekstensi: PDF harus berawal `%PDF`, .docx/.xlsx/.pptx berformat ZIP Office, .doc/.xls/.ppt berformat Office lama, MP4/WebM berformat video. Berkas yang hanya diganti namanya ditolak sebelum dikirim ke Drive.
- **Tiap materi disimpan terpisah**, sehingga dua guru yang menyimpan bersamaan tidak saling menimpa. Materi dari versi sebelumnya tetap terbaca dan otomatis dipindahkan ke format baru saat diubah atau dihapus (tidak perlu migrasi).
- **Jumlah materi tidak dibatasi** (batas 300 sebelumnya sudah dihapus). Ukuran per berkas tetap maks. 10 MB.
- **Hanya pengunggah yang boleh mengubah/menghapus materinya.** Guru lain melihat label gembok dengan nama pengunggah (tetap bisa membaca/mengunduh). Materi dari versi sebelumnya yang belum punya pemilik tetap bisa diubah guru mana pun.
- **Semua pustaka pembaca disimpan di repositori sendiri**: `vendor/pdfjs/` (PDF) dan `vendor/lib/` (Word/mammoth, Excel/SheetJS, JSZip). Folder `vendor/` wajib ikut diunggah ke GitHub Pages. CDN (jsDelivr/cdnjs) hanya jadi cadangan bila berkas lokal tidak ada.
- **Tidak ada berkas yatim di Drive.** Bila penyimpanan ke database gagal tepat setelah unggah, server otomatis membuang berkas yang baru diunggah. Sebaliknya, saat materi dihapus, berkas Drive baru dibuang SETELAH database berhasil menyimpan, sehingga materi tidak pernah menunjuk ke berkas yang sudah hilang. (Berkas yatim dari versi lama, jika ada, bisa dihapus manual di folder `CBT_Materi`.)

## Pemasangan
1. Salin semua berkas dari zip ke folder aplikasi (timpa), termasuk `materi.js`, `materi.css`, `index.html`, `portal-siswa.js`, `sw.js`.
2. Deploy fungsi server: `npx supabase functions deploy cbt-api`
3. Rahasia Google Drive (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`) sama dengan yang dipakai unggah gambar soal; tidak perlu pengaturan baru.
4. Unggah ke GitHub Pages, lalu muat ulang (Ctrl+F5) sekali.

## Catatan
- Menu Materi memerlukan **Mode Server**. Di mode lokal akan muncul pesan bahwa server diperlukan.
- Siswa yang kelasnya tidak dikenali jenjangnya (mis. "Alumni") tidak melihat materi apa pun, kecuali akses lintas jenjang aktif. Penulisan kelas seperti `7A`, `VIII B`, `9C` dikenali.
- Tes: `node --experimental-strip-types tests/materi.test.mjs` (14 tes).
