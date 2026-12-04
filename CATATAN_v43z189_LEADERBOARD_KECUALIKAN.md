# v43z189 — Leaderboard: tombol "Kecualikan" untuk siswa terindikasi curang

## Yang berubah
1. **Leaderboard (Portal Guru)**: kolom centang + tombol **Kecualikan** per siswa, bilah "N dipilih" dengan tombol **Kecualikan yang dipilih**.
2. **Jendela Moderasi Peringkat** (gading-emas-merah anggur): pilih alasan + catatan opsional.
3. **Leaderboard Survei**: tombol/kolom yang sama; daftar dikecualikan **dipakai bersama** (sekali dikecualikan, hilang di kedua papan).
4. Siswa yang dikecualikan tidak muncul di Portal Guru **dan** Portal Siswa (podium, tabel, peringkat kelas, Excel, cetak).
5. Panel **Dikecualikan dari Leaderboard** (alasan, tanggal, tombol **Kembalikan**) di bawah tiap tabel.
6. **Portal Siswa**: siswa yang dikecualikan melihat kartu "Peringkat Ditinjau" + pop up elegan sekali tampil (bahasa santun, tanpa alasan
   guru, nilai & riwayat tetap aman).
7. **Mode Lokal** (app.js) ikut mendukung fitur ini.
8. Nilai asli di Rekap Nilai **tidak berubah**.

## Berkas
Baru: `lb-kecuali.js`, `lb-kecuali.css`, `lb-kecuali-siswa.js`, `lb-kecuali-siswa.css`
Diubah: `leaderboard.js`, `leaderboard-survei.js`, `portal-siswa.js` (2 sisipan kecil), `app.js` (aksi lokal + filter), `index.html`, `sw.js` (hp209),
`supabase/functions/cbt-api/core.ts`, `supabase/functions/cbt-api/index.ts`.
Tidak disentuh: `.env`, SQL/migrasi.

## Cara pasang
1. Unggah semua berkas di atas.
2. **Deploy ulang fungsi (WAJIB)**: `supabase functions deploy cbt-api`.
3. Tidak ada migrasi SQL (data di `cbt_records`, entity `config`, id `lbKecuali`).
