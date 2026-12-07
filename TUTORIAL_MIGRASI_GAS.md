# Tutorial: Mengunduh Data Migrasi dari Google Apps Script (GAS)

Tutorial ini untuk memindahkan data dari Spreadsheet lama ke Supabase lewat aplikasi. Kerjakan bagian A sekali saja, lalu bagian B setiap mau mengunduh data.

## A. Pasang skrip (sekali saja)

1. Buka **Google Spreadsheet database lama** (yang dulu dipakai backend GAS).
2. Klik menu **Extensions (Ekstensi) → Apps Script**.
3. Di editor, klik tanda **+** di samping "Files", pilih **Script**.
   - Beri nama **`Migrasi_Ekspor`**.
   - Hapus isi bawaan, lalu tempel seluruh isi file `legacy-gas/Migrasi_Ekspor.gs` dari zip.
4. Klik **+** lagi, pilih **HTML**.
   - Beri nama **`MigrasiDialog`** (persis, tanpa `.html`).
   - Hapus isi bawaan, lalu tempel seluruh isi file `legacy-gas/MigrasiDialog.html`.
5. Klik ikon **Simpan** (disket). `Code.gs` jangan diubah.
6. Kembali ke Spreadsheet dan **muat ulang halaman** (F5).
7. Tunggu beberapa detik sampai muncul menu baru **Migrasi ke Supabase** di bar menu atas.

> Jika menu belum muncul, di editor Apps Script pilih fungsi `onOpen` lalu klik **Run**. Setujui izin yang diminta: klik **Review permissions → pilih akun → Advanced → Go to (nama proyek) → Allow**. Setelah itu muat ulang Spreadsheet.

> Jika `Code.gs` Anda ternyata sudah punya fungsi `onOpen`, gabungkan isinya. Dalam satu proyek hanya boleh ada satu `onOpen`.

## B. Mengunduh data migrasi

1. Di Spreadsheet, klik menu **Migrasi ke Supabase → Unduh data migrasi...**
2. Akan muncul jendela berisi daftar data beserta jumlahnya. Centang yang ingin dipindah:

| Pilihan | Isinya |
|---|---|
| Data Siswa | Akun siswa dan foto profil (pratinjau) |
| Bank Soal & Paket Survei | Soal, kunci, pembahasan, paket survei |
| Data Ujian | Token, jadwal, durasi, daftar soal |
| Hasil Ujian & Analisis Materi | Nilai dan jawaban siswa. Dasar Rekap Nilai, Leaderboard, dan Analisis Materi |
| Log Pelanggaran | Catatan anti-curang |
| Riwayat Latihan | Nilai percobaan latihan |
| Pengumuman & Saran | Pengumuman guru dan saran siswa |
| Pengaturan Aplikasi | Nama/logo, pengaturan token dan kunci perangkat |

3. Pilih cara:
   - **Semua sekaligus:** klik **Pilih semua**, biarkan kotak "Satu file per kelompok" kosong. Hasilnya satu file.
   - **Satu-satu:** centang hanya yang diperlukan, misalnya hanya *Hasil Ujian & Analisis Materi*.
   - **Banyak file terpisah:** centang beberapa kelompok, lalu centang **"Pisahkan: satu file per kelompok data"**.
4. Klik **Unduh File Migrasi**. Tunggu sampai batang kemajuan penuh. Data besar (banyak hasil ujian) bisa memakan beberapa menit; jangan tutup jendelanya.
5. File `migrasi-cbt-TANGGAL.json` akan terunduh ke komputer Anda.

### Jika unduhan tidak mulai

Browser kadang memblokir unduhan dari jendela Apps Script. Klik **Simpan ke Google Drive** sebagai gantinya. File akan tersimpan di **Drive Saya**; buka Google Drive, unduh dari sana.

## C. Mengunggah ke aplikasi

1. Login **Portal Guru → Pengaturan**.
2. Cari panel **Migrasi Data** (di bagian "Data & Cadangan").
3. Klik **Unggah File Migrasi (.json)**, pilih file (boleh lebih dari satu).
4. Centang data yang mau diimpor, lalu klik **Lanjut: Periksa Data**.
5. Jika ada data yang sudah ada di Supabase, muncul pop up **Data Sudah Ada**:
   - **Ya, Timpa Data Lama:** data diperbarui dari file. Data lama otomatis diunduh sebagai file cadangan.
   - **Tidak, Jangan Timpa:** pilih "Tambah yang Baru Saja" agar hanya data baru yang masuk.
6. Tunggu sampai muncul **Migrasi Selesai**.

## Urutan yang disarankan

Impor dari yang paling dasar dulu:

1. Data Siswa
2. Bank Soal & Paket Survei
3. Data Ujian
4. Hasil Ujian & Analisis Materi
5. Sisanya (log, latihan, pengumuman, pengaturan)

Kalau Anda mengimpor **Hasil Ujian** lebih dulu padahal siswa, ujian, atau soalnya belum ada, aplikasi memberi peringatan. Analisis Materi baru terisi setelah semuanya lengkap.

## Catatan penting

- Skrip GAS hanya **membaca** Spreadsheet. Tidak ada yang diubah atau dihapus.
- File berisi **password siswa dan kunci jawaban**. Simpan di tempat aman dan hapus setelah migrasi selesai.
- Akun guru tidak ikut dipindah. Login guru tetap memakai akun yang ada di Supabase.
- Sebelum aplikasi bisa menerima file, fungsi server harus sudah di-deploy ulang: `npx supabase functions deploy cbt-api`.
- Kalau proses terhenti di tengah, ulangi dengan file yang sama dan pilih **"Tidak, Jangan Timpa"**. Data yang sudah masuk tidak akan ganda.
