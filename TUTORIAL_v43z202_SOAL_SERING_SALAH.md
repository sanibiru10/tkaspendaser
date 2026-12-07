# v43z202 — Soal Paling Sering Salah di halaman Analisis Soal

Paket ini KUMULATIF: sudah memuat semua perbaikan v43z201 (Analisis Materi, Analisis Soal, Soal Sering Salah latihan,
pengaman Hitung Ulang Nilai untuk sesi hasil migrasi GAS). Rinciannya ada di `TUTORIAL_v43z201_ANALISIS_SESI_LAMA.md`.

## Fitur baru
Di menu **Analisis Soal**, paling bawah, ada panel baru **Soal Paling Sering Salah**:
- **Cakupan** (pilihan pertama):
  - *Ujian yang dipilih di atas* (mengikuti pilihan ujian di bagian atas halaman),
  - *Seluruh soal Literasi (semua ujian)*,
  - *Seluruh soal Numerasi (semua ujian)*.
- **Jumlah** (pilihan kedua): 10, 20, 30 soal teratas, atau semua soal.
- Soal diurutkan dari yang paling banyak **belum benar** (salah + sebagian benar + kosong), lalu jumlah salah.
- Kolom: peringkat, pertanyaan, nomor/ujian asal, topik, tipe, jumlah peserta, benar, sebagian, salah, kosong, dan
  % belum benar (dengan batang warna: merah >= 60%, kuning 30-59%, hijau < 30%).
- **Rincian**: klik pertanyaan untuk membuka teks soal lengkap, nomor soal, topik, subkategori, tingkat kesulitan
  (guru), dan % salah murni.
- Tombol **Unduh Excel (.xlsx)** mengunduh seluruh peringkat pada cakupan yang aktif.

Cara menghitung:
- Hanya sesi yang sudah selesai (bukan "berlangsung").
- Soal yang tidak diberikan ke seorang siswa tidak dihitung untuk siswa itu.
- Sesi hasil migrasi GAS ikut dihitung lewat pemetaan id lama (`soal-lama.ts`). Sesi yang id soalnya tidak bisa
  dicocokkan sama sekali tidak ikut (tidak dianggap kosong).
- Cakupan Literasi/Numerasi hanya memuat ujian milik guru yang login, dengan jenis dari judul ujian
  (mengandung kata "literasi" atau "numerasi").

## Berkas yang berubah (dibanding v43z200)
Server (`supabase/functions/cbt-api/`):
- `core.ts` — aksi baru `getSoalSeringSalah` (+ perubahan v43z201).
- `index.ts` — daftar aksi guru: `getSoalSeringSalah` ditambahkan.
- `soal-lama.ts` — (dari v43z201) pemetaan 90 id soal lama ke id baru.
Web: `app.js` (fungsi panel baru), `index.html` (panel baru, `app.js?v=121`), `sw.js` (`hp222`).

## Pasang
1. Ekstrak zip. Salin ke proyek:
   - `supabase/functions/cbt-api/core.ts`, `index.ts`, `soal-lama.ts` (jangan lupa ketiganya),
   - `app.js`, `index.html`, `sw.js`.
2. Deploy server: `npx supabase functions deploy cbt-api`
3. Unggah `app.js`, `index.html`, `sw.js` ke GitHub Pages (`sanibiru10/tkaspendaser`), tunggu sekitar 1 menit,
   lalu Ctrl+F5 di portal guru.
   Tanpa `index.ts` yang baru, server menolak aksi baru dengan pesan akses; tanpa berkas web baru, panelnya tidak muncul.

## Verifikasi
1. Menu **Analisis Soal** > pilih satu ujian Literasi. Gulir ke paling bawah: panel "Soal Paling Sering Salah" terisi
   (cakupan: ujian ini).
2. Ganti cakupan ke **Seluruh soal Literasi**: kolom "Ujian" muncul, soal dari beberapa ujian bercampur dan terurut.
3. Ganti ke **Seluruh soal Numerasi**. Ganti jumlah ke "Semua soal".
4. Klik satu pertanyaan: rincian terbuka. Klik **Unduh Excel**.
5. Cocokkan satu soal dengan tabel Analisis Butir Soal di atas (angka benar/salah/kosong harus sama bila
   semua siswa diberi soal itu).

## Batasan
- Peringkat memakai "belum benar" (salah + sebagian + kosong), bukan "salah" saja. Kolom Salah dan Kosong tetap
  ditampilkan terpisah, dan % salah murni ada di rincian.
- Cakupan Literasi/Numerasi tidak memuat ujian guru lain.
- Diuji dengan simulasi (server dan tampilan), belum dengan data langsung. Cek langkah Verifikasi setelah deploy.
- Menu Soal Sering Salah dari **latihan** (Analisis Latihan) tetap menu terpisah.

## Pembatalan
Pasang kembali `core.ts`, `index.ts`, `app.js`, `index.html`, `sw.js` dari v43z201 (atau v43z200 beserta pembatalan
v43z201) dan deploy ulang.
