# v43z183 — Tes otomatis fitur Sertifikat
Jalankan dari folder proyek (Node 22.6+, tanpa internet/paket tambahan):

    node --experimental-strip-types tests/sertifikat.test.mjs

Menguji 13 hal: sertifikat nonaktif bawaan, kategori Peserta Latihan TKA, validasi desain & warna (menolak masukan berbahaya),
batas kategori, penolakan gambar tanda tangan tidak sah, dan seluruh 110 desain (104 baru + 6 lama) + warna kustom dapat digambar.
Jalankan setiap selesai mengubah sertifikat.ts / sertifikat-pdf.js. Folder tests/ tidak ikut dipublikasikan ke GitHub Pages.
Berkas baru: tests/sertifikat.test.mjs. Berubah: .github/workflows/deploy-pages.yml (hanya menambah pengecualian 'tests').
