# v43z203 — Nonaktifkan Aplikasi Sementara (mode pemeliharaan)

Paket KUMULATIF di atas v43z202. Untuk dipakai sebelum memperbarui aplikasi, supaya tidak ada siswa yang memakai versi lama.

## Fitur
Portal Guru > **Pengaturan** > kelompok **Pemeliharaan** > panel **Nonaktifkan Aplikasi Sementara**:
- Kartu status (Aktif / Dinonaktifkan, sejak kapan, oleh siapa).
- **Catatan untuk siswa** (opsional, maks 300 huruf, tampil di pop up siswa), misalnya perkiraan jam aktif kembali.
- **Nonaktifkan Aplikasi** (dengan dialog konfirmasi + pop up proses) / **Aktifkan Kembali Aplikasi**.
- **Pratinjau Pop Up**: menampilkan pop up siswa tanpa memengaruhi siapa pun.
- **Simpan Catatan**: muncul bila catatan diubah saat aplikasi sedang nonaktif (waktu "sejak" tidak bergeser).
- Selama nonaktif, di atas halaman Portal Guru tampil penanda emas-navy dengan tombol Buka Pengaturan, supaya tidak lupa mengaktifkan kembali.

## Perilaku di sisi siswa (dijaga server dan tampilan)
- Halaman login: siswa tidak bisa login (password benar atau salah sama saja, tidak ada sesi/perangkat yang tercatat). Pop up "Layanan Dinonaktifkan Sementara" tampil beserta catatan guru. Guru tetap bisa login.
- Siswa yang sedang di portal: pop up tampil dan siswa diminta keluar (tombol "Keluar dari Akun"), paling lambat sekitar 1 menit (mengikuti ping 60 detik). Server juga menolak halaman portal (riwayat, latihan, pengumuman, sertifikat, saran, foto).
- Siswa yang sedang mengerjakan ujian TIDAK diputus: simpan jawaban, kirim ujian, laporan pelanggaran, unggah bukti dan survei tetap berjalan. Pop up menunggu sampai siswa kembali ke portal setelah hasil/bukti/survei selesai.
- **Opsi "Keluarkan semua siswa sekarang"** (kotak centang di panel, bawaan mati): siswa yang sedang ujian ikut dikeluarkan dalam sekitar 1 menit. Jawaban terakhir disimpan otomatis ke server, penjaga anti-curang dihentikan (keluar tidak dihitung pelanggaran), lalu pop up tampil. Sesi ujian tetap tercatat berlangsung dan bisa dilanjutkan setelah aplikasi aktif, tetapi waktu ujian tetap berjalan. Dalam mode ini menyambung sesi lewat token juga ditolak. Opsi bisa diubah saat nonaktif lewat Simpan Catatan.
- Memasukkan token ujian ditolak server (cekToken dan mulaiUjian), kecuali menyambung lagi sesi yang masih berlangsung.
- Bila guru mengaktifkan kembali saat pop up keluar sedang tampil, pop up menutup sendiri (tanpa harus keluar).

## Berkas yang berubah (dibanding v43z202)
Server (`supabase/functions/cbt-api/`): `core.ts` (aksi getPemeliharaan, simpanPemeliharaan; penolakan login/token/portal; ping membawa status), `index.ts` (daftar aksi guru; login ringan membaca status), `ringan.ts` (ping ringan membaca status).
Web: `pemeliharaan.js` (baru), `pemeliharaan.css` (baru), `app.js` (pengait api(), login, mulaiUjian, mode lokal; `?v=122`), `index.html` (panel + pemuatan berkas), `sw.js` (`hp223`, daftar berkas baru).
Tes: `tests/pemeliharaan.test.mjs` (baru).

## Pasang
1. Ekstrak zip, salin ke proyek: `supabase/functions/cbt-api/core.ts`, `index.ts`, `ringan.ts`; `pemeliharaan.js`, `pemeliharaan.css`, `app.js`, `index.html`, `sw.js`.
2. Deploy server: `npx supabase functions deploy cbt-api`
3. Unggah berkas web ke GitHub Pages, tunggu sekitar 1 menit, Ctrl+F5 di portal guru.
   Tanpa deploy server, panel menampilkan "Deploy ulang server (cbt-api)"; tanpa berkas web baru, panel tidak muncul.

## Urutan aman saat memperbarui aplikasi
1. Nonaktifkan Aplikasi (isi catatan jam aktif). 2. Tunggu 1-2 menit. 3. Deploy server dan unggah berkas. 4. Cek login guru. 5. Aktifkan Kembali Aplikasi.
Saat deploy pertama kali versi ini, siswa masih memakai versi lama sampai berkas diunggah; lakukan di luar jam ujian.

## Verifikasi
1. Pengaturan > Pemeliharaan > isi catatan > Pratinjau Pop Up > Tutup Pratinjau.
2. Nonaktifkan > Ya, Nonaktifkan: pop up proses lalu "Aplikasi Dinonaktifkan"; penanda muncul di atas halaman.
3. Di HP/tab lain: login siswa menampilkan pop up; siswa yang sudah di portal diminta keluar dalam sekitar 1 menit.
4. Siswa yang sedang ujian tetap bisa menjawab dan mengirim; pop up tampil setelah kembali ke beranda.
5. Aktifkan Kembali: siswa bisa login lagi.

## Batasan
- Siswa yang memuat ulang halaman di tengah ujian saat aplikasi nonaktif akan melihat pop up keluar (jawaban sudah tersimpan di server; lanjut setelah aplikasi aktif kembali).
- Satu saklar untuk seluruh aplikasi (semua guru dan kelas). Pengeluaran paksa mengikuti ping, jadi paling lambat sekitar 1 menit, bukan seketika.
- Diuji dengan server uji yang memakai core.ts asli dan browser sungguhan; belum dengan Supabase langsung. Ikon Font Awesome tidak terlihat di lingkungan uji (CDN diblokir), di aplikasi asli tampil normal.

## Pembatalan
Kembalikan berkas lama dan deploy ulang server. Data `config.aplikasiNonaktif` tidak berbahaya bila tertinggal.
