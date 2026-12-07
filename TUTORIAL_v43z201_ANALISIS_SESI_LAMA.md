# v43z201 — Analisis Materi & Analisis Soal untuk sesi hasil migrasi GAS (tanpa soal dobel)

Jenis pembaruan: **server (Supabase) + 3 berkas web kecil (GitHub Pages)**. Bagian server inti sudah dipasang tahap sebelumnya; tahap ini menambah pesan "sesi lama dilewati" di tombol Hitung Ulang Nilai.

## Gejala dan penyebab
Di menu Analisis Materi kolom **Literasi** dan **Numerasi** kosong ("–"), padahal nilai ada di Rekap Nilai.
Sesi siswa dari GAS menyimpan id soal lama (`S_63ec9d22jvj2`, dst). Setelah soal di Supabase diganti id-nya
(`S_0swpy40ll8r`, dst) agar terbaca di akun siswa, jawaban sesi lama tidak bisa dicocokkan dengan soal, sehingga kode
status semua soal `n` ("tidak diberikan") dan analisis kosong. Survei Karakter/Sulingjar terisi karena dihitung dari tabel survei.

## Isi perbaikan
- `supabase/functions/cbt-api/soal-lama.ts` (BARU): tabel 90 pasangan id lama -> id baru, dibuat dengan mencocokkan teks
  pertanyaan lengkap + opsi dari BankSoal GAS dan Bank Soal Supabase (90 dari 90 cocok, tidak ada yang kembar).
  Kategori: LITERASI + SULINGJAR (1), LITERASI + SULINGJAR (2), NUMERASI + SURVEI KARAKTER (1).
- `supabase/functions/cbt-api/core.ts` (DIUBAH): fungsi kecil `idSoalBaru_` dipakai di aksi `getAnalisisMateri`
  (menu Analisis Materi), `getAnalisisSoal` (menu Analisis Soal), dan `getAnalisisLatihan` (menu Soal Sering Salah) untuk menerjemahkan id lama pada urutan soal,
  urutan opsi, dan jawaban sesi saat analisis dihitung. Id selain 90 itu lewat apa adanya.

- `app.js` (DIUBAH, 1 tempat): pesan selesai Hitung Ulang Nilai kini menambahkan "N sesi lama (hasil migrasi) dilewati: nilai aslinya dipertahankan."
  bila ada sesi yang dilewati. `index.html` (`app.js?v=119` -> `v=120`) dan `sw.js` (`hp220` -> `hp221`) hanya menaikkan versi cache agar berkas baru termuat.

Tidak diubah: Bank Soal, data sesi, ujian, perhitungan nilai, berkas web. Tidak ada soal dobel.

## Dua paket, pilih salah satu
| Paket | Isi | Kapan dipakai |
|---|---|---|
| `perubahan-saja-v43z201-analisis-sesi-lama.zip` | `core.ts` + `soal-lama.ts` (server) + `app.js`, `index.html`, `sw.js` (web) + tutorial | Disarankan: proyekmu sudah v43z200 |
| `cbt-tka-v43z201-LENGKAP.zip` | Seluruh proyek v43z200 + dua berkas di atas + CATATAN | Mulai dari folder bersih / cadangan penuh |

## Pasang (dari zip perubahan)
1. Ekstrak zip. Salin **kedua** berkas di `supabase/functions/cbt-api/` ke folder yang sama di proyekmu, dan `app.js`, `index.html`, `sw.js` ke folder web
   (`core.ts` menggantikan v43z200, `soal-lama.ts` berkas baru). Jangan hanya salah satu: `core.ts` mengimpor `soal-lama.ts`.
2. Deploy server:
   ```
   npx supabase functions deploy cbt-api
   ```
3. Unggah ke GitHub Pages (repositori `sanibiru10/tkaspendaser`) tiga berkas web ini: `app.js`, `index.html`, `sw.js`.
   Tunggu sekitar 1 menit, lalu muat ulang portal dengan Ctrl+F5. Tidak perlu menempel Code.gs.
   (Tanpa langkah ini semua perbaikan analisis tetap jalan; yang belum muncul hanya kalimat "sesi lama dilewati".)

## Pasang (dari zip lengkap)
1. Ekstrak `cbt-tka-v43z201-LENGKAP.zip` ke folder proyek (menimpa v43z200).
2. Jalankan perintah deploy yang sama seperti di atas, lalu unggah `app.js`, `index.html`, `sw.js` ke GitHub Pages.

## Verifikasi
(Analisis Materi sudah dikonfirmasi berhasil setelah deploy tahap pertama. Tahap ini menambah Analisis Soal.)
1. Muat ulang portal guru (Ctrl+F5), buka **Analisis Materi**, klik **Segarkan**.
2. Kolom Literasi/Numerasi terisi persen penguasaan.
3. Opsional, di Console (F12; ketik `allow pasting` bila diminta):
   ```js
   api('getAnalisisMateri',{guruId:state.user.id}).then(r=>console.log(JSON.stringify(r.sesi.filter(s=>/Gusti Ayu Agung Triantari/i.test(s.nm)).map(s=>s.r))))
   ```
   Kode `r` tidak lagi `n` semua: ada huruf `b`, `s`, `k`.
4. Cek juga satu siswa uji coba (sesi baru) tetap terhitung normal.
5. Buka **Analisis Soal**, pilih ujian Literasi/Numerasi: kolom Benar/Salah/Kosong dan % Benar terisi (bukan Kosong = jumlah peserta dan 0%).

6. Uji pengaman (opsional): Rekap Nilai > pilih ujian Literasi/Numerasi > Hitung Ulang Nilai. Pesan harus berbunyi
   "... 0 nilai diperbarui. N sesi lama (hasil migrasi) dilewati ..." dan nilai siswa lama tidak berubah.

## Dampak ke bagian lain
- Soal baru yang dibuat dari aplikasi tetap terbaca server dan masuk analisis seperti biasa (id baru tidak bertabrakan dengan 90 id lama).
- Menu yang memakai aksi yang sama (Analisis Materi, Hasil Literasi & Numerasi, Perkembangan Siswa, analisis di portal siswa)
  hanya bertambah: sesi lama kini ikut terhitung.
- Siswa mengerjakan ujian, penilaian saat selesai, Rekap Nilai, Bank Soal, impor soal tidak tersentuh. Satu-satunya perubahan di luar analisis adalah pengaman Hitung Ulang Nilai (hanya melewati sesi lama).

## Menu "Soal Sering Salah" (Analisis Latihan)
Menu ini memakai rincian per soal (`status_soal`) di riwayat latihan. Sejak tahap ini, id soal lama di `status_soal`
ikut diterjemahkan ke id sekarang (aksi `getAnalisisLatihan`). Hasilnya tergantung isi kolom `status_soal` di sheet
**RiwayatLatihan** GAS:
- Terisi dengan id soal lama (`S_...jvj...:b,...`): kini terbaca dan masuk menu.
- Kosong: percobaan itu dikerjakan sebelum GAS punya rincian per soal. Datanya tidak ada, tidak bisa dipulihkan;
  menu terisi setelah siswa mengerjakan Latihan lagi di aplikasi ini.
Pemetaan hanya berlaku untuk 90 id di `soal-lama.ts`.

## PENGAMAN: Hitung Ulang Nilai tidak lagi menimpa nilai sesi lama
Tombol Rekap Nilai > Hitung Ulang Nilai menghitung ulang nilai dari jawaban memakai soal di Bank Soal. Pada sesi hasil
migrasi (id soal lama) hasilnya akan salah, mis. 0. Sejak v43z201, aksi `hitungUlangNilaiUjian` MELEWATI sesi yang:
- memuat id soal lama (yang ada di `soal-lama.ts`), atau
- punya daftar soal tetapi tidak satu pun ditemukan di Bank Soal.
Nilai tersimpan sesi itu dipertahankan. Sesi baru tetap dihitung ulang seperti biasa. Jumlah yang dilewati dikembalikan server
sebagai `totalDilewati`, dan ditampilkan di pesan selesai tombol itu (butuh berkas web terbaru).

## Batasan
- Pemetaan hanya untuk 90 soal di atas. Sesi dari ujian lain tidak terpengaruh.
- Detail Jawaban sesi lama di Rekap Nilai belum ikut diperbaiki (aksi lain).
- Nilai sesi lama tidak bisa dihitung ulang (sengaja dilewati, lihat PENGAMAN); nilai aslinya tetap dari GAS.
- Bila id soal di Supabase diganti lagi, `soal-lama.ts` perlu dibuat ulang.
- Perbaikan diuji dengan simulasi, belum dengan data langsung. Cek langkah Verifikasi setelah deploy.

## Pembatalan
Pasang kembali `core.ts` v43z200 dan hapus `soal-lama.ts`, lalu deploy ulang.
