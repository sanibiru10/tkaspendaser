# v43z169 — Status Login (HP): kartu Kunci Perangkat dirapikan

- Ikon perisai kini sejajar dengan judul (sebelumnya melayang di tengah blok yang tinggi), lencana **Device Lock** rata kiri tepat di bawah judul (sebelumnya menjorok ke kanan di baris sendiri), dan lencana status serta keterangan tersusun rapi.
- Hanya tampilan layar HP (≤ 640px). Tampilan laptop, teks, tombol Aktifkan/Nonaktifkan, dan fungsi tidak diubah.
- Diubah: `index.html` (1 tag CSS), `sw.js` (`spendaser-v2-hp198`). File baru: `kunci-perangkat-hp.css`. **`app.js`, `Code.gs`, dan file lain tidak diubah.**

# v43z168 — Keterangan menu rapi, mewah, dan elegan di laptop & HP (Portal Guru dan Siswa)

- Setelah ikon "i" dilepas (v43z167), seluruh menu Portal Guru dan Portal Siswa diperiksa di layar laptop (1366 x 768) dan HP (390 x 844). Hampir semuanya sudah rapi; dua tempat dirapikan:
  - **Leaderboard dan Leaderboard Survei (guru):** subjudul yang tadinya teks abu-abu polos kini berupa kartu krem bergaris emas, ukuran huruf lebih ringkas di HP.
  - **Menu Latihan (siswa):** kotak "Latihan ini hanya untuk belajar" di laptop tadinya hijau dengan ikon; kini krem bergaris emas seperti di HP. Di HP huruf dibuat sedikit lebih ringkas.
- Hanya tampilan; isi tulisan, menu, fungsi, dan data tidak diubah.
- Diubah: `index.html` (1 tag CSS), `sw.js` (`spendaser-v2-hp197`). File baru: `keterangan-mewah.css`. **`app.js`, `latihan.js`, `Code.gs`, dan file lain tidak diubah.**

# v43z167 — Keterangan menu kembali ke tulisan biasa (ikon "i" dilepas)

- **Ikon "i" dihilangkan di semua menu Portal Guru dan Portal Siswa.** Teks keterangan (subjudul banner, catatan di bawah tabel, petunjuk Pengaturan, dsb.) kembali tampil sebagai tulisan biasa di tempat aslinya, sehingga halaman tidak terlihat sepi.
- **Menu Latihan (siswa):** keterangan di kepala halaman, kotak "Latihan ini hanya untuk belajar", serta catatan di Tren per Paket Latihan dan Riwayat Percobaan kembali tampil sebagai tulisan. Ikon "i" di menu ini tidak lagi muncul.
- Isi tulisan tidak diubah sama sekali; hanya cara tampilnya. Menu, fungsi, dan data lain tidak diubah.
- Diubah: `index.html` (tag `info-ikon.css` dan `info-ikon.js` dilepas; `latihan.js?v=7`), `latihan.js` (hanya membuang blok CSS ikon info), `sw.js` (`spendaser-v2-hp196`). File `info-ikon.css` dan `info-ikon.js` tetap ada di paket tetapi tidak dipakai lagi (bisa dihapus dari GitHub bila mau). **`Code.gs`, `app.js`, dan file lain tidak diubah.**

# v43z166 — Portal Guru: nama & ikon akun di header dibuat lebih mewah dan berkelas

- **Nama guru** (pojok kanan atas header) kini memakai huruf serif klasik **Playfair Display** berwarna emas dengan jarak huruf lebih lega; sapuan cahaya yang sudah ada tetap berjalan. Isi nama tetap otomatis dari akun yang login.
- **Ikon orang polos diganti ikon papan tulis-guru** di dalam lencana emas bercincin ganda, dengan garis emas tipis pemisah antara nama dan lencana.
- Hanya tampilan header Portal Guru. Menu, fungsi, data, dan tampilan lain **tidak diubah**.
- Diubah: `index.html` (ikon + 1 tag CSS), `sw.js` (`spendaser-v2-hp195`). File baru: `nama-guru-mewah.css`. **`Code.gs`, `app.js`, dan semua file lain tidak diubah.**

# v43z165 — Pop up mewah saat memuat data di semua menu Portal Guru yang memuat dari server

- Pop up proses mewah (v43z164) kini otomatis tampil di **semua menu yang memuat data dari server**: Dashboard, Bank Soal, Kelola Ujian, Rekap Nilai, Data Siswa, Status Login, Analisis Soal, Log Pelanggaran, Pemantauan Ujian, Hasil Tes/Survei, Rekap Keikutsertaan, Latihan Siswa, Soal Sering Salah, Analisis Materi, Perkembangan Siswa, Pengumuman, dan Saran & Masukan (Leaderboard dan Leaderboard Survei tetap dengan batang kemajuan n/N dari v43z164).
- **Kapan muncul:** saat membuka sebuah menu, menekan tombol **Segarkan**, atau mengganti pilihan (mis. memilih ujian). Judul dan ikon pop up mengikuti menu yang sedang dibuka (mis. "Memuat Rekap Nilai").
- **Satu pop up per rangkaian muat:** bila sebuah menu memuat beberapa data berurutan (mis. daftar ujian lalu nilai), pop up tetap satu dan menutup sendiri setelah semuanya siap.
- **Tidak mengganggu:** muat cepat (< ±0,1 detik) tidak menampilkan pop up; penyegaran otomatis berkala (realtime) tidak memunculkan pop up; pop up proses lain yang sedang tampil tidak ditimpa; isi dan cara kerja data tidak diubah.
- Diubah: `muat-popup.js` (ditulis ulang, `?v=2`), `index.html` (pilihan ujian Rekap Nilai kembali seperti semula; tag `muat-popup.js?v=2`), `sw.js` (`spendaser-v2-hp194`). **`Code.gs`, `app.js`, `leaderboard*.js`, dan `portal-siswa.js` tidak berubah dari v43z164.**
- Tidak diubah (menunggu konfirmasi bila ingin ikut): penyimpanan/penghapusan data (sudah punya pop up proses sendiri), menu Pengaturan, dan portal siswa.

# v43z164 — Pop up mewah saat memuat data: Rekap Nilai, Leaderboard, Leaderboard Survei

- **Pop up proses mewah** (medali berputar, batang kemajuan, titik animasi; sama dengan pop up Simpan/Hapus yang sudah ada) kini tampil saat guru **memuat data**:
  - **Rekap Nilai:** saat memilih ujian dan saat menekan **Segarkan** ("Memuat Rekap Nilai").
  - **Leaderboard** dan **Leaderboard Survei:** saat menu dibuka, **Segarkan**, dan setelah Atur Tes disimpan. Batang kemajuan menunjukkan jumlah ujian yang sudah dimuat (mis. 3/8).
- Pop up baru tampil bila memuat lebih dari ±0,1 detik (muat cepat tidak berkedip), menutup sendiri begitu data siap, dan **tidak menimpa pop up proses lain** yang sedang tampil.
- **Penyegaran otomatis berkala (realtime) tidak memunculkan pop up**, supaya layar guru tidak tertutup berulang-ulang.
- Cara kerja dan isi data **tidak diubah**; tulisan "Memuat ..." di dalam kotak tetap ada sebagai cadangan.
- Diubah: `leaderboard.js` (`?v=11`, hanya fungsi `muat`), `leaderboard-survei.js` (`?v=8`, hanya fungsi `muat`), `proses-mewah.js` (`?v=2`, hanya menambah dua fungsi ekspor), `index.html` (pilihan ujian Rekap Nilai dan tag skrip), `sw.js` (`spendaser-v2-hp193`). File baru: `muat-popup.js`. **`Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah.**
- Belum diubah (menunggu konfirmasi bila ingin ikut): Dashboard, Bank Soal, Kelola Ujian, Data Siswa, Status Login, Analisis Soal, Log Pelanggaran, Pemantauan Ujian, dan menu lain yang memuat data.

# v43z163 — Data Siswa: alasan blokir menjadi ikon blokir kecil + kartu info

- **Teks merah panjang di bawah kolom Status Login dihapus dari tabel.** Kini cukup lencana **Diblokir** kecil dengan ikon blokir bulat (cincin emas) di dalamnya. Baris siswa jadi rapi, tidak ada lagi keterangan yang menumpuk di bawah kolom.
- **Alasan muncul sebagai kartu mewah** (navy-emas, medali merah, garis merah-emas di atas) saat lencana **disorot** (komputer) atau **diketuk** (HP). Kartu memuat judul "Alasan Blokir", keterangan "Diblokir ... lalu", dan isi alasan lengkap (alasan panjang bisa digulir di dalam kartu). Hilang bila kursor menjauh, ketukan di luar, halaman digulir, atau menekan Esc. Bisa juga dibuka lewat papan ketik (Tab, lalu Enter).
- Kartu dipasang di `<body>` dengan layer tertinggi, sehingga **tidak tertutup dan tidak terpotong kolom/tabel**, serta selalu berada di dalam layar.
- Isi alasan tidak diubah sama sekali; hanya cara tampilnya. Berlaku di tabel **Data Siswa** dan **Status Login** (memakai baris yang sama). Tombol Buka Blokir/Ubah/Hapus dan menu lain tidak diubah.
- Diubah: `app.js` (`?v=116`; hanya sel Status Login di `_barisSiswaHtml_`), `index.html`, `sw.js` (`spendaser-v2-hp192`). File baru: `alasan-blokir.js`, `alasan-blokir.css`. **`Code.gs` dan `portal-siswa.js` tidak berubah** (tidak perlu ditempel ulang).

# v43z162 — Bilah menu bawah Portal Guru (HP/tablet): ikon berwarna, tampilan mewah

- **Hanya tampilan (layar ≤ 880px)** lewat berkas baru `bilah-guru.css`; menu, urutan, dan fungsi tidak diubah. Komputer tidak berubah.
- **Ikon berwarna dalam ubin permata:** Beranda (biru), Soal (hijau tosca), Ujian (emas), Nilai (hijau), Lainnya (navy-emas). Saat tidak aktif ubin berwarna lembut; saat **aktif** ubin menyala penuh, terangkat, label ikut berwarna, dan ada garis emas di bawahnya. **Lainnya** berubah emas saat aktif (selaras tombol Menu di portal siswa).
- Latar bilah gading dengan garis emas tipis dan sudut atas membulat; tinggi bilah naik sedikit (72px) dan jarak konten di bawahnya disesuaikan agar tidak tertutup.
- Diubah: `index.html` (tag `bilah-guru.css?v=1`), `sw.js` (`spendaser-v2-hp191`). File baru: `bilah-guru.css`. `Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah.

# v43z161 — Dashboard Guru (HP): rapi, elegan, mewah

- **Hanya tampilan di layar HP (≤ 760px)** lewat berkas baru `dashboard-hp.css`; komputer tidak berubah. Isi, data, dan fungsi tidak diubah.
- **Gambar topi besar diganti medali emas kecil** (cincin emas berpendar) di pojok kanan atas kartu sambutan, sejajar dengan avatar.
- **Kartu sambutan lebih ringkas:** avatar, tanggal, judul, dan keterangan tersusun rapat; satu tombol utama **Buat Ujian Baru** (emas), lalu tiga ubin sejajar **Kelola Bank Soal, Rekap Nilai, Leaderboard** dengan ikon permata berwarna (tidak ada lagi teks yang patah baris dan tombol lebar yang tidak seragam).
- **Segarkan** menjadi tombol bulat berikon, sejajar dengan kotak pencarian (satu baris); judul Dashboard dan lencana status dibuat lebih ringkas.
- **Empat kartu ringkasan** (Total bank soal, Ujian berlangsung, Total ujian, Siswa terdaftar): ubin ikon permata berwarna (zamrud, jingga, emas, nila) berbingkai putih, angka besar di kanan, label dan keterangan rapi di bawahnya; latar putih bersih dengan aksen warna tipis.
- Diubah: `index.html` (tag `dashboard-hp.css?v=1`), `sw.js` (`spendaser-v2-hp190`). File baru: `dashboard-hp.css`. `Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah.
- Tidak diubah (menunggu konfirmasi bila ingin ikut): bilah menu bawah portal guru (Beranda, Soal, Ujian, Nilai, Lainnya) dan panel grafik di bawah kartu.

# v43z160 — Menu Latihan Siswa (guru): "Cabut dari Latihan" memakai pop up proses

- Tombol **Cabut dari Latihan** di menu **Latihan Siswa** kini memakai pop up proses yang sama dengan Kelola Ujian (v43z159): 3 tahap (mencabut, memperbarui daftar ujian, menyegarkan menu), lalu pop up **Latihan Dicabut**; bila gagal muncul **Gagal Mencabut** berisi alasannya. Tulisan hijau di pojok kanan tidak dipakai lagi untuk aksi ini.
- Dialog konfirmasi "Cabut dari Latihan?" dan cara kerja pencabutan **tidak berubah**. Bila `proses-mewah.js` tidak termuat, tulisan hijau lama tetap tampil sebagai cadangan.
- Diubah: `latihan-guru.js` (`?v=2`; hanya fungsi `cabut`), `index.html`, `sw.js` (`spendaser-v2-hp189`). `Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah.

# v43z159 — Kelola Ujian > Jadikan Latihan Siswa: tulisan hijau diganti pop up proses

- **Tulisan hijau kecil di pojok kanan diganti pop up elegan di tengah layar** (medali emas, batang kemajuan, lalu lencana Selesai hijau) untuk tombol **Jadikan Latihan Siswa** dan **Cabut dari Latihan** di Kelola Ujian.
- **Proses tampil 3 tahap:** 1) menandai ujian sebagai latihan (menyimpan ke server), 2) memperbarui daftar ujian, 3) menyelesaikan. Bila berhasil muncul pop up **Latihan Siswa Aktif** (atau **Latihan Dicabut**) berisi keterangan singkat dan menutup sendiri; bila gagal muncul pop up **Gagal Menyimpan** berisi alasannya dengan tombol Tutup.
- Dialog konfirmasi "Jadikan Latihan Siswa?" sebelum proses **tidak berubah**, begitu pula isi dan cara kerja pengaturan latihan.
- Memakai pop up proses yang sudah ada (`proses-mewah.js`); bila berkas itu tidak termuat, tulisan hijau lama tetap tampil sebagai cadangan.
- Diubah: `app.js` (`?v=115`; hanya fungsi `ubahLatihan`), `index.html`, `sw.js` (`spendaser-v2-hp188`). **`Code.gs` dan `portal-siswa.js` tidak berubah** (tidak perlu ditempel ulang).
- Tidak diubah (menunggu konfirmasi bila ingin ikut): tombol **Cabut dari Latihan** di menu Latihan Siswa (`latihan-guru.js`) masih memakai tulisan hijau.

# v43z158 — Ikon "i" dirapikan, bilah bawah siswa satu baris, dan sidebar geser (HP/tablet)

- **Ikon "i" lebih kecil dan sejajar dengan judul.** Di HP ukurannya 17px (sebelumnya 24px) dengan garis emas tipis; di komputer 19–20px. Area ketuk tetap lega (tidak perlu menekan tepat di ikon) dan posisinya sejajar tengah dengan tulisan judul. Isi kartu info tidak berubah. Berlaku untuk banner menu Portal Guru dan Portal Siswa.
- **Bilah menu bawah siswa kini SATU baris** (sebelumnya 7 tombol dalam 6 kolom sehingga turun ke baris kedua): **Beranda, Latihan, Analisis, Peringkat + tombol Menu**.
- **Tombol Menu membuka sidebar dari kiri** (navy-emas): foto/nama/kelas siswa, semua menu (Dashboard, Simulasi Selesai, Latihan, Grafik, Riwayat, Leaderboard, Analisis Materi), Profil Saya, dan tombol Mulai Simulasi. Menu yang tidak ada di bilah (Selesai, Grafik, Riwayat, Profil) ada di sidebar; tombol Menu menyala emas bila halaman aktif berasal dari sana. Tertutup dengan: ketuk area gelap, tombol X, geser ke kiri, Esc, pindah halaman, atau tombol Kembali HP.
- Isi sidebar dibaca dari menu yang sudah ada, jadi menu baru otomatis ikut. Mengganti menu yang tampil di bilah bawah: ubah `UTAMA` di `menu-siswa.js` (maks. 4).
- Komputer (layar > 960px) tidak berubah: tetap memakai sidebar tetap yang lama.
- Diubah: `info-ikon.css` (`?v=2`), `tombol-kembali.js` (`?v=7`; hanya menambah satu baris agar tombol Kembali HP menutup sidebar lebih dulu), `index.html`, `sw.js` (`spendaser-v2-hp187`). File baru: `menu-siswa.js`, `menu-siswa.css`. **`Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah** (tidak perlu ditempel/diunggah ulang).

# v43z157 — Ikon info untuk teks keterangan panjang di semua menu Portal Guru & Portal Siswa

- **Teks keterangan panjang kini tersimpan di ikon "i" kecil bergaris emas.** Isi muncul sebagai kartu saat ikon **disorot** (komputer) atau **diketuk** (HP), dan **hilang otomatis** bila tidak disorot, ketukan di luar, halaman digulir, atau menekan Esc. Kartu dipasang langsung di `<body>` dengan layer tertinggi, jadi **tidak menumpuk dan tidak tertutup menu/kolom**, serta selalu berada di dalam layar.
- **Portal Guru:** subjudul banner tiap menu (Kelola Ujian, Rekap Keikutsertaan, Latihan Siswa, Soal Sering Salah, Pengumuman, Saran & Masukan, Hasil Survei, Hasil Literasi & Numerasi, Analisis Soal, Analisis Materi, Perkembangan Siswa, Pemantauan Ujian, Status Login, dst.) menjadi ikon di samping judul; sama untuk Leaderboard dan Leaderboard Survei (judul tanpa banner). Juga: penjelasan mode Kunci Perangkat (Status Login), keterangan kartu di Pengaturan (judul kartu, petunjuk Tampilan & Tema, tombol cadangan/sinkronisasi), catatan di bawah tabel (Latihan Siswa, Soal Sering Salah, Leaderboard Survei), dan keterangan di dalam panel Bank Soal.
- **Portal Siswa:** subjudul kepala halaman tiap menu (Simulasi Selesai, Grafik Perkembangan, Riwayat Simulasi, Leaderboard, Analisis Materi, Profil), catatan di bawah tabel/grafik (ikon di judul panelnya), dan keterangan data pribadi di Profil Saya. Menu **Latihan** kini memakai ikon di **semua ukuran layar** (sebelumnya hanya HP).
- Teks aslinya **tidak diubah dan tidak dihapus** (hanya disembunyikan di halaman); saat dicetak tetap tampil utuh. Menu yang dirender ulang otomatis ikut diproses, dan satu judul hanya mendapat satu ikon.
- **Sengaja tidak diubah** (menunggu konfirmasi bila ingin ikut dijadikan ikon): pesan galat dan keterangan kosong/"memuat", sapaan Beranda siswa, banner status di Analisis Materi, dialog/modal (Pengaturan Server, Buat Ujian, dll.), panduan lipat (`<details>`), layar login dan layar ujian, dokumen cetak/PDF.
- Diubah: `index.html` (tag `info-ikon.css?v=1`, `info-ikon.js?v=1`, `latihan.js?v=6`), `sw.js` (`spendaser-v2-hp186`), `latihan.js` (`?v=6`; hanya CSS ikon info agar berlaku di semua layar). File baru: `info-ikon.js`, `info-ikon.css`. **`Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah** (tidak perlu ditempel/diunggah ulang).

# v43z156 — Menu Latihan (siswa): teks panjang menjadi ikon info (HP)

- **Hanya menu Latihan di Portal Siswa pada layar HP (≤ 640px).** Teks panjang kini tersimpan di ikon **i** kecil bergaris emas; keterangan muncul sebagai kartu kecil saat ikon **disorot** (komputer) atau **diketuk** (HP), dan tertutup bila mengetuk di luar, menggulir, atau menekan Esc.
- Yang diringkas: subjudul kepala halaman "Latihan Soal" (ikon di samping judul), catatan "Latihan ini hanya untuk belajar" (kini satu baris dengan ikon), serta keterangan di bawah panel **Tren per Paket Latihan** dan **Riwayat Percobaan** (ikon di kepala panel).
- Di layar lebar (komputer) teks tetap tampil seperti sebelumnya. Isi teks tidak diubah.
- Diubah: `latihan.js` (`?v=5`), `index.html`, `sw.js` (`spendaser-v2-hp185`). `Code.gs`, `app.js`, dan `portal-siswa.js` tidak berubah.

# v43z155 — Menu Latihan (siswa): tampilan HP dibuat rapi, elegan, mewah, dan minimalis

- **Hanya tampilan menu Latihan di Portal Siswa pada layar HP (lebar ≤ 640px)**; gaya ada di `latihan.js` dan terlingkup ke menu ini saja. Desktop dan menu lain tidak berubah.
- **Paket Latihan:** tab menjadi kontrol segmen; catatan berupa kartu gading bergaris emas tipis dengan teks lebih kecil dan lega; kartu paket putih dengan judul bergaya serif dan label emas kecil; baris paket tanpa kotak (hanya garis tipis), ikon bulat lembut, tombol **Mulai Latihan** lebar penuh berbentuk pil bergaris emas.
- **Riwayat & Grafik:** kartu ringkasan datar dengan angka serif dan aksen emas kecil; panel bergaris tipis; tren per paket berupa daftar bertitik warna; **riwayat percobaan menjadi kartu ringkas** (paket, nilai besar di kanan, tanggal, lalu percobaan / benar-salah / durasi / pelanggaran dalam 2 × 2) sehingga tidak lagi memanjang 7 baris.
- Isi, hitungan, penyimpanan riwayat, anti-curang, dan alur mulai latihan **tidak berubah**. `Code.gs` dan `app.js` sama persis dengan v43z154 (tidak perlu ditempel/diunggah ulang).
- Diubah: `latihan.js` (`?v=4`), `index.html`, `sw.js` (`spendaser-v2-hp184`).
- Tidak diubah (menunggu konfirmasi bila ingin ikut dirapikan): kotak "Mode Latihan" di layar hasil latihan dan kepala halaman "Latihan Soal".

# v43z154 — Menu "Soal Sering Salah": tampilan dibuat lebih mewah, elegan, dan minimalis

- **Hanya tampilan menu Soal Sering Salah** (gaya di `analisis-latihan.js`): kartu putih bergaris tipis dengan aksen emas dan teks navy, header tabel terang dengan garis emas, kategori berupa titik warna kalem (bukan label penuh), bilah persentase tipis, angka nol diredupkan, baris detail dengan garis emas di tepi, chip nama siswa netral, catatan berupa teks kecil bergaris emas. Dropdown dan chip kelas disesuaikan dengan gaya yang sama.
- Isi, hitungan, filter, dan unduhan PDF/Excel **tidak berubah**. `Code.gs` dan `app.js` sama persis dengan v43z153 (tidak perlu ditempel/diunggah ulang bila v43z153 sudah terpasang).
- Diubah: `analisis-latihan.js` (`?v=2`), `index.html`, `sw.js` (`spendaser-v2-hp183`).

# v43z153 — Menu guru "Soal Sering Salah": analisis soal latihan yang paling sering salah (tahap 2)

- **Portal Guru > menu baru Soal Sering Salah** (setelah Latihan Siswa). Pilih paket latihan, lalu lihat tiap soal: jumlah dinilai, benar / sebagian / salah / kosong, **% belum benar** (salah + sebagian + kosong), kategori (**sangat sering salah** ≥ 60%, **sering salah** 30–59%, **cukup aman** < 30%), dan jumlah siswa yang **masih salah di percobaan terakhirnya**. Klik baris soal untuk melihat teks soal lengkap dan nama siswa tersebut (bahan remedial).
- **Ringkasan** di atas tabel (percobaan dianalisis, soal sangat sering / sering salah, rata-rata belum benar) dan daftar **Topik paling sering salah** (bila soal punya Topik di Bank Soal).
- **Filter:** paket, kelas, dasar hitung (*semua percobaan* atau *percobaan terakhir tiap siswa*), tampilkan semua soal / hanya soal sering salah, urutan (paling sering salah / nomor soal). **Unduh PDF dan Excel** untuk tampilan yang sedang dibuka (Excel memuat nama siswa yang masih salah).
- **Data per soal baru tercatat mulai versi ini.** Tiap percobaan latihan kini membawa rincian status per soal (sheet `RiwayatLatihan`, kolom baru `status_soal`, dibuat otomatis). Percobaan lama tidak punya rincian dan tidak dihitung (jumlahnya ditampilkan di catatan menu). Analisis terisi setelah siswa mengerjakan latihan lagi dengan `app.js` terbaru.
- Nilai latihan tetap **indikatif** (dihitung di HP siswa), tidak ada peringkat siswa, tidak masuk Rekap Nilai / Leaderboard.
- Aksi baru (khusus guru, hanya membaca): `getAnalisisLatihan`. **Wajib tempel ulang `Code.gs` dan deploy versi baru.**
- Diubah: `Code.gs` (kolom `status_soal`, penyimpanan rincian, aksi baru), `app.js` (`?v=114`; **hanya** menambah satu field `statusSoal` pada ringkasan latihan yang dikirim), `index.html` (tombol menu, bagian menu, tag skrip), `sw.js` (`spendaser-v2-hp182`). File baru: `analisis-latihan.js`.
- Tidak diubah: menu Latihan Siswa (guru), menu Latihan (siswa), alur ujian asli, survei, rekap, leaderboard, dan menu lain.

# v43z152 — Menu guru "Latihan Siswa": pantau paket latihan dan riwayat nilai siswa (tahap 1)

- **Portal Guru > menu baru Latihan Siswa** (setelah Rekap Keikutsertaan): kartu ringkasan (paket aktif, total percobaan, siswa berlatih / berhak, rata-rata kenaikan nilai, siswa perlu perhatian) dan **satu kartu per paket latihan** berisi partisipasi, jumlah percobaan, rata-rata nilai, kenaikan, jumlah siswa naik / stabil / naik-turun / turun, tombol **Lihat Siswa** dan **Cabut dari Latihan**.
- **Detail paket:** tabel siswa (kelas, jumlah percobaan, nilai pertama / terakhir / terbaik, tren, terakhir berlatih, total pelanggaran, penanda perhatian), filter *Sudah berlatih / Belum berlatih / Perlu perhatian / Semua yang berhak*, filter kelas, cari nama. **Unduh PDF dan Excel** untuk tampilan yang sedang dibuka (ringkasan paket atau detail siswa).
- **Berhak berlatih** = siswa yang sudah menyelesaikan ujian itu. **Penanda perhatian:** tren turun, naik-turun, nilai terakhir di bawah nilai lulus ujian (bawaan 60), total pelanggaran anti-curang 5 atau lebih, atau 5 percobaan atau lebih tanpa kenaikan berarti.
- Nilai latihan dihitung di HP siswa, jadi **indikatif** (bukan nilai resmi), dan **tidak ada peringkat/leaderboard latihan**. Tidak masuk Rekap Nilai maupun Leaderboard.
- **Teks diperbarui:** menu Latihan siswa kini menyatakan nilai latihan dapat dilihat guru (sebelumnya "tidak dikirim ke guru"); dialog dan tooltip tombol Jadikan Latihan Siswa di Kelola Ujian ikut disesuaikan.
- Aksi baru (khusus guru): `getRekapLatihan`. **Wajib tempel ulang `Code.gs` dan deploy versi baru.**
- Diubah: `Code.gs`, `app.js` (`?v=113`), `latihan.js` (`?v=3`), `portal-siswa.js` (`?v=19`), `index.html`, `sw.js` (`spendaser-v2-hp181`). File baru: `latihan-guru.js`.
- Belum ada (tahap 2, opsional): analisis soal yang paling sering salah.

# v43z151 — Latihan: anti-curang aktif, riwayat nilai tersimpan, tab Riwayat & Grafik

- **Anti-curang aktif saat latihan** (layar penuh, deteksi pindah tab/aplikasi, peringatan). Pelanggaran hanya dihitung dan ditampilkan sebagai informasi: **tidak memblokir akun** dan tidak dikirim ke guru.
- **Riwayat percobaan tersimpan di server** (sheet baru `RiwayatLatihan`, dibuat otomatis): satu baris ringkas per percobaan (nilai, benar/salah/kosong, durasi, jumlah pelanggaran). Disimpan di latar belakang lewat antrean di perangkat siswa: bila sinyal putus, dicoba lagi otomatis dan tidak hilang. Aman dikirim ulang (id percobaan = id sesi latihan). Batas **50 percobaan per paket per siswa**; yang ke-51 menimpa yang tertua.
- **Menu Latihan punya 2 tab:** *Paket Latihan* dan *Riwayat & Grafik* (kartu ringkasan, grafik garis nilai per percobaan untuk tiap paket, tren per paket: naik / turun / naik-turun / stabil, tabel riwayat). Layar hasil latihan ditambah tombol *Lihat Riwayat & Grafik*.
- Riwayat latihan **tidak pernah** masuk Rekap Nilai, Leaderboard, Riwayat Simulasi, atau Grafik Perkembangan ujian (nilai latihan dihitung di perangkat siswa, jadi hanya untuk evaluasi diri). Guru belum bisa melihat riwayat latihan siswa.
- Aksi baru (wajib token siswa): `simpanRiwayatLatihan`, `getRiwayatLatihan`. **Wajib tempel ulang `Code.gs` dan deploy versi baru.**
- Diubah: `Code.gs`, `app.js` (`?v=112`), `portal-siswa.js` (`?v=18`), `latihan.js` (`?v=2`), `index.html`, `sw.js` (`spendaser-v2-hp180`).

# v43z150 — Menu Latihan Siswa: soal ujian yang sudah selesai bisa dikerjakan ulang (tanpa survei)

- **Portal Guru > Kelola Ujian:** tombol baru **Jadikan Latihan Siswa** di tiap kartu ujian (bisa ditekan setelah ujian berstatus Selesai/Nonaktif; klik lagi untuk mencabut). Hanya menandai ujian; nilai ujian asli, rekap, dan leaderboard tidak berubah.
- **Portal Siswa > menu baru Latihan:** menampilkan soal ujian yang sudah diselesaikan siswa dan ditandai guru, dikelompokkan Latihan 1 (Literasi + Numerasi), Latihan 2, dst. **Tanpa Sulingjar/Survei Karakter.** Siswa lain yang belum mengerjakan ujian itu tidak melihatnya.
- **Cara kerja:** layar soal, penilaian, dan pembahasan sama dengan ujian (acak soal/opsi diacak ulang tiap percobaan), boleh diulang berkali-kali. Anti-curang dimatikan. Dinilai di perangkat siswa: **nilai/jawaban tidak dikirim ke server** dan tidak masuk Rekap Nilai, Leaderboard, Riwayat, atau Grafik. Layar hasil punya tombol Kembali ke Menu Latihan dan Ulangi Latihan Ini.
- **Keamanan:** latihan dikenali dari awalan id `LAT:`/`LAT_` sehingga tidak bisa tercampur dengan ujian sebenarnya. Aksi baru: `setLatihanUjian` (guru), `getDaftarLatihan` & `mulaiLatihan` (wajib token siswa).
- Diubah: `Code.gs` (kolom `latihan` dibuat otomatis; **wajib tempel ulang & deploy versi baru**), `app.js` (`app.js?v=111`), `portal-siswa.js` (`?v=17`), `index.html`, `sw.js` (`spendaser-v2-hp179`). File baru: `latihan.js`.
- Tidak diubah: alur ujian asli, survei, rekap, leaderboard, tampilan menu lain.

# v43z149 — Pembersihan kode: hapus `judulTes` yang tidak lagi terpakai

- **Dihapus:** fungsi `judulTes` di `portal-siswa.js` (penanganan judul lama "+ Sulingjar (1)"). Sejak `labelTes` diperbaiki (v43z147), tanda `+`/`&` di tepi label sudah dibuang sehingga fungsi ini tidak pernah aktif dan hanya mengembalikan label apa adanya. Kartu tes di Simulasi Selesai kini memakai `t.label` langsung; tampilan tidak berubah.
- Diubah: `portal-siswa.js` (`portal-siswa.js?v=16` di `index.html`), `sw.js` (`spendaser-v2-hp178`). **Code.gs tidak berubah di versi ini.**

# v43z148 — Leaderboard Portal Siswa: filter "Peringkat berdasarkan" menjadi dropdown

- **Perubahan tampilan:** pilihan tes di Leaderboard Portal Siswa kini berupa dropdown (seperti Leaderboard guru), bukan deretan tombol, supaya tetap rapi bila Rerata Litnum bertambah banyak. Pilihan "Rata-rata Seluruh Tes" tetap di urutan pertama; tombol **Cakupan** (Kelas / Seluruh Sekolah) tidak berubah.
- Diubah: `portal-siswa.js` (hanya pembuatan kontrol filter tes; `portal-siswa.js?v=15`), `siswa-halaman.css` (gaya dropdown; `siswa-halaman.css?v=2`), `index.html`, `sw.js` (`spendaser-v2-hp177`). **Code.gs tidak berubah di versi ini.**
- Tidak diubah: data, aturan peringkat, kartu peringkat saya, podium, tabel.

# v43z147 — Simulasi Selesai, Grafik & Riwayat Perkembangan: Literasi & Numerasi berpasangan (Rerata Litnum N)

- **Perbaikan:** menu Simulasi Selesai, Grafik Perkembangan (Portal Siswa) dan menu Perkembangan Siswa (guru) memakai pembersihan judul tes versi lama, sehingga "Literasi + Sulingjar (1)" dan "Numerasi + Survei Karakter (1)" terpisah menjadi dua tes dan nilainya tidak berpasangan. Kini penanda survei dibuang dan keduanya masuk satu kelompok **Rerata Litnum 1**, dst., sama dengan Leaderboard guru dan Leaderboard Portal Siswa (v43z146).
- Aturan label disamakan dengan `labelTesOto` di `leaderboard.js`.
- Diubah: `perkembangan.js` (fungsi `labelTes` saja; `perkembangan.js?v=4` di `index.html`), `sw.js` (`spendaser-v2-hp176`). **Code.gs tidak berubah di versi ini.**
- Tidak diubah: tampilan, perhitungan tren/rata-rata, `portal-siswa.js` (penanganan judul lama tetap ada tetapi tidak lagi terpakai), Leaderboard.

# v43z146 — Leaderboard Portal Siswa: Literasi & Numerasi berpasangan (Rerata Litnum N)

- **Perbaikan:** Leaderboard di Portal Siswa memakai pembersihan judul tes yang sama dengan Leaderboard guru versi lama, sehingga "Literasi + Sulingjar (1)" dan "Numerasi + Survei Karakter (1)" terpisah menjadi dua tes ("+ Sulingjar (1)" dan "+ Survei Karakter (1)") dan nilai Literasi/Numerasi siswa tidak berpasangan. Kini penanda survei dibuang dan keduanya masuk satu kelompok **Rerata Litnum 1**, dst. (2, 3, ...), sama persis dengan menu Leaderboard guru.
- Aturan label disamakan dengan `labelTesOto` di `leaderboard.js` (diuji: hasil identik untuk 16 contoh judul).
- Diubah: `Code.gs` (fungsi `ptLabelTes_` saja; **wajib tempel ulang & deploy versi baru**), `app.js` (salinan `ptLabelTes_` untuk Mode Lokal; `app.js?v=110` di `index.html`), `sw.js` (`spendaser-v2-hp175`).
- Tidak diubah: tampilan/filter Leaderboard Portal Siswa, aturan peringkat, Simulasi Selesai/Grafik Perkembangan, Leaderboard guru dan Survei.

# v43z145 — Leaderboard: Literasi & Numerasi berpasangan + filter dropdown Rerata Litnum

- **Perbaikan:** ujian berjudul "Literasi + Sulingjar (1)" dan "Numerasi + Survei Karakter (1)" sebelumnya tampil sebagai dua tes terpisah ("+ Sulingjar (1)" dan "+ Survei Karakter (1)") sehingga nilai Literasi dan Numerasi tidak berpasangan. Kini penanda survei dibuang dan keduanya masuk satu kelompok **Rerata Litnum 1**, dst. (2, 3, ...).
- **Filter baru (dropdown) "Peringkat berdasarkan"** di menu Leaderboard: *Rerata Litnum 1*, *Rerata Litnum 2*, ..., dan *Seluruh Tes* (rata-rata semua tes). Nilai Akhir = rata-rata Literasi dan Numerasi pada tes yang sama.
- **Leaderboard Survei diperbaiki dengan cara yang sama:** Sulingjar dan Survei Karakter kini berpasangan dalam kelompok Rerata Litnum N, dan pilihan tes berupa dropdown (+ Seluruh Tes). `leaderboard-survei.js` (v7).
- Tidak diubah: Portal Siswa, Code.gs, app.js, Atur Tes manual, aturan peringkat/waktu.
- Diubah: `leaderboard.js` (v10), `index.html` (teks keterangan + `leaderboard.js?v=10`), `sw.js` (`spendaser-v2-hp173`). **Tidak perlu deploy ulang Code.gs.**

# v43z144 — Pop up peringatan sebelum SELESAI TES bila akan terkena blokir otomatis

- Saat siswa menekan **SELESAI TES** padahal masih di bawah batas minimal pengerjaan, muncul pop up: *"Jika jawaban dikumpulkan sekarang, akun Anda akan diblokir permanen karena terdeteksi mengerjakan dengan tidak teliti dan tidak serius."* Pilihan: **Kembali Mengerjakan** atau **Tetap Kumpulkan**.
- Pop up **tidak menampilkan angka batas minimal maupun sisa waktu minimalnya**. Pop up tidak muncul bila batas minimal 0 (mati) atau waktu minimal sudah terlewati.
- Aturan blokir otomatis tidak diubah (tetap diputuskan di server). Pengumpulan otomatis karena waktu habis tidak memunculkan pop up.
- Diubah: `Code.gs` (respons mulai ujian membawa `minMenit` & `pakaiDetik`; **tempel ulang & deploy versi baru**), `app.js`, `index.html` (`app.js?v=109`), `sw.js` (`spendaser-v2-hp172`).

# v43z143 — Blokir otomatis bila siswa mengerjakan terlalu cepat (batas waktu minimal)

- **Kolom baru di Kelola Ujian > Buat/Ubah Ujian:** *Batas minimal pengerjaan (menit)*. Siswa yang mengumpulkan jawaban **lebih cepat** dari batas ini dianggap tidak serius/asal jawab, sehingga **akunnya diblokir otomatis** dan tidak bisa login sampai guru membuka blokir (Data Siswa > Buka Blokir). Isi **0** (bawaan) = fitur mati, jadi ujian yang sudah ada tidak berubah. Batas harus lebih kecil dari durasi ujian.
- Alasan blokir tercatat otomatis, mis. "Terdeteksi mengerjakan soal tidak serius atau asal jawab (Numerasi selesai dalam 9 menit; batas minimal 15 menit)", dan tampil di pop up siswa serta daftar Data Siswa. Rekap Nilai menandai sesinya "Terlalu cepat" (filter kecepatan yang sudah ada).
- Waktu dihitung **di server** dari saat siswa menekan Mulai Ujian sampai jawaban dikumpulkan, sehingga tidak bisa dipalsukan dari HP siswa. Nilai tetap tersimpan, tetapi tidak ditampilkan ke siswa yang terblokir.
- Memakai mekanisme Blokir Akun yang sudah ada (login ditolak, pop up alasan, tombol Buka Blokir guru). Peringatan "menjawab terlalu cepat" yang lama tidak diubah.
- Diubah: `Code.gs` (kolom `min_menit` dibuat otomatis oleh skema; **wajib tempel ulang & deploy versi baru**), `app.js` (kolom di modal ujian, Mode Lokal, layar siswa), `index.html` (kolom isian, `app.js?v=108`), `sw.js` (`spendaser-v2-hp171`).

# v43z142 — Kotak pencarian, dropdown, dan filter selebar kolom & mewah di HP

- Di layar HP (<= 640px), semua kotak pencarian, dropdown, dan kotak centang filter di menu guru kini selebar kolom (sama dengan tombol di atasnya), bertinggi seragam, bersudut membulat, berbingkai emas halus, dan bercincin fokus emas. Sebelumnya lebarnya bervariasi (154-320 px dalam kolom 345 px).
- Berlaku di Rekap Nilai, Rekap Keikutsertaan, Leaderboard, Leaderboard Survei, Hasil Survei, Analisis Soal, Hasil Literasi & Numerasi, Analisis Materi, Perkembangan Siswa, Log Pelanggaran, Pemantauan Ujian, Saran & Masukan, serta pilihan kelas di Data Siswa dan Status Login.
- Hanya tampilan. Isi, urutan, dan fungsi tidak diubah; latar dropdown tidak disentuh agar panahnya tetap utuh.
- Diubah: `rapikan-hp.css` (v5), `index.html` (satu nomor versi), `sw.js` (`spendaser-v2-hp170`). `app.js` dan `Code.gs` tidak berubah.

# v43z141 — Deretan tombol di semua menu guru rapi di HP (pola sama dengan Rekap Nilai)

- Hasil pemeriksaan 19 menu guru di layar HP (360 dan 412 px). Tombol yang sebelumnya bertumpuk dengan lebar berbeda-beda kini rapi: pilihan ujian dan Segarkan selebar kartu, tombol aksi berpasangan 2 kolom sama lebar dan sama tinggi (tombol ganjil terakhir mengisi satu baris penuh), keterangan "Diperbarui" di tengah di bawah Segarkan.
- Menu yang dirapikan: Bank Soal, Kelola Ujian, Rekap Keikutsertaan, Leaderboard, Leaderboard Survei, Hasil Survei, Analisis Soal, Hasil Literasi & Numerasi, Analisis Materi, Perkembangan Siswa, Log Pelanggaran, Pemantauan Ujian, Saran & Masukan. Beranda: tombol sapaan ganjil terakhir (Leaderboard) kini selebar kartu. Pengaturan: dua tombol Sinkronisasi Paksa tidak lagi keluar dari kartu, dan tiga pilihan Mode Tampilan tidak lagi melewati tepi di layar 360 px.
- Hanya tampilan di layar <= 640px. Nama, isi, urutan fungsi, dan perilaku tombol tidak diubah; Rekap Nilai (v43z140), Data Siswa, Status Login, dan Pengumuman tidak disentuh.
- Diubah: `rapikan-hp.css` (v4), `index.html` (satu nomor versi), `sw.js` (`spendaser-v2-hp169`). `app.js` dan `Code.gs` tidak berubah.

# v43z140 — Rekap Nilai di HP: deretan tombol rapi, mewah, dan elegan

- Di HP, tombol di atas tabel Rekap Nilai yang sebelumnya bertumpuk dengan lebar berbeda-beda kini tampil rapi: pilihan ujian dan Segarkan selebar kartu, enam aksi (Unduh sesuai filter, Semua Kelas, Evaluasi Jawaban Salah, Cetak Detail Kelas, Semua Ujian, Hitung Ulang Nilai) menjadi ubin 2 kolom berukuran sama dengan ikon medali berwarna, dan dua tombol hapus berdampingan di baris tersendiri.
- Hanya tampilan di layar <= 640px dan hanya di Rekap Nilai. Nama, isi, urutan fungsi, dan perilaku tombol tidak diubah; menu lain tidak berubah.
- Diubah: `rapikan-hp.css` (v3), `index.html`, `sw.js` (`spendaser-v2-hp168`). `app.js` dan `Code.gs` tidak berubah.

# v43z139 — Portal siswa: Rincian Nilai per Tes tampil sebagai kartu di HP

- Di HP, tabel "Rincian Nilai per Tes" (menu Grafik) kini tiap tes jadi satu kartu berlabel (Literasi, Numerasi, Rata-rata, Perubahan, Rata-rata kelas), sehingga nilai langsung terlihat tanpa menggeser. Layar > 680px tidak berubah (diuji identik piksel); halaman siswa lain tidak berubah.
- Diubah: `portal-siswa.js` (v14; hanya menambah kelas dan label pada tabel itu), `rapikan-hp.css` (v2), `index.html`, `sw.js` (`spendaser-v2-hp167`). `app.js` dan `Code.gs` tidak berubah.

# v43z138 — Rapikan tampilan HP (tombol Beranda, pil judul, label Pemantauan)

- Hasil pemeriksaan semua menu guru dan portal siswa di layar HP (360 dan 412 px) dengan data contoh: tidak ada halaman atau tabel yang melebar keluar layar. Tabel lebar (Leaderboard, Analisis Soal, Perkembangan, dll.) berada di dalam pembungkus yang bisa digeser.
- **Diperbaiki (hanya layar <= 640px):** (1) Beranda guru: tombol di kartu sambutan tidak lagi terpotong di tepi kanan; (2) pil kecil di judul kartu (Device Lock di Status Login; Logo & Nama CBT, JSON, dll. di Pengaturan) tidak lagi terbelah/terpotong; (3) Pemantauan Ujian: label PELANGGARAN tidak putus di tengah kata.
- File baru: `rapikan-hp.css`. Diubah: `index.html` (satu tag CSS), `sw.js` (`spendaser-v2-hp166`, plus daftar file). `app.js` dan `Code.gs` tidak berubah; menu lain tidak berubah (dibandingkan sebelum dan sesudah).

# v43z137 — Rekap Nilai rapi di HP (kartu siswa mewah)

- **Masalah:** di HP tabel Rekap Nilai (11–13 kolom) melebar jauh keluar dari kartu, karena aturan `tombol.css` mematikan gulir pembungkus tabel padahal tabel tidak berubah jadi kartu.
- **Perbaikan:** di layar ≤640px tiap siswa tampil sebagai kartu (nama, kelas, nilai besar, kategori, rincian berlabel, tombol aksi) berbingkai emas, dengan batang "Pilih semua yang tampil". Tablet/desktop tidak berubah (diuji identik piksel).
- File baru: `rekap-hp.css`. Diubah: `app.js` (satu baris: Rekap Nilai selalu jadi kartu di HP), `index.html` (tag CSS, `app.js?v=107`), `sw.js` (`spendaser-v2-hp165`). `Code.gs` tidak berubah.

# v43z112 — Memadai: hujan bintang emas lembut

- Efek nilai **Memadai** diganti: satu letupan kecil bintang dari tengah, lalu bintang emas/krem turun pelan dan memudar (tanpa letupan samping dan tanpa konfeti warna-warni), agar tingkatannya jelas: Kurang = gerimis sendu, Memadai = hujan bintang emas lembut, Baik = popper meriah, Istimewa = paling meriah.
- Diubah: `hasil-mewah.js` (v4), `index.html` (nomor versi), `sw.js` (`spendaser-v2-hp139`). `Code.gs` tidak berubah.

# v43z111 — Gerimis sendu terlihat jelas (nilai kurang) & animasi Memadai diperkaya

- **Kurang:** gerimis sebelumnya ada tetapi terlalu tipis, pucat, dan singkat (±3 detik) sehingga nyaris tak terlihat. Kini tetesnya lebih banyak, lebih pekat, berekor memudar, tiga nuansa biru, turun miring lembut selama ±6,5 detik.
- **Memadai:** letupan bintang emas lebih banyak, ditambah dua letupan dari sisi kiri-kanan dan hujan konfeti emas tipis.
- **Baik & Istimewa:** tidak diubah (popper konfeti meriah sudah berjalan). Berlaku di Hasil Ujian (Literasi/Numerasi) dan Hasil Survei. Perangkat dengan "kurangi gerakan"/"hapus animasi" tetap tidak menampilkan efek ini.
- Diubah: `hasil-mewah.js` (v3), `index.html` (nomor versi), `sw.js` (`spendaser-v2-hp138`). `Code.gs` tidak berubah.

# v43z110 — Halo mewah di belakang ikon nilai (menggantikan sinar berputar)

- Sinar tipis berputar seperti jarum/matahari di belakang ikon ekspresi (Hasil Ujian dan Hasil Survei) diganti **halo mewah**: cincin emas tipis, kilau lembut berwarna sesuai kategori yang menyapu pelan, dan enam permata kecil yang mengorbit lambat (±30 detik per putaran), dengan denyut cahaya halus. Mati otomatis bila perangkat memakai "kurangi gerakan".
- Hanya tampilan. Diubah: `hasil-mewah.css` (v8), `index.html` (nomor versi), `sw.js` (`spendaser-v2-hp137`). `Code.gs` tidak berubah.

# v43z109 — Ikon ekspresi nilai berganti-ganti (Literasi, Numerasi, Survei)

- Ikon ekspresi di layar nilai kini **berganti otomatis tiap ±3 detik** (4 ekspresi per kategori, dengan efek "pop"): **Kurang** = sedih, menangis sesenggukan, mata berkaca-kaca, kecewa; **Memadai** = datar, tersenyum, lega, canggung; **Baik** = tertawa lebar, senyum mata tertutup, mata hati, ngakak; **Istimewa** = piala, mata bintang, kacamata hitam, topi pesta.
- Berlaku di Hasil Ujian (Literasi & Numerasi) dan Hasil Survei (satu fungsi yang sama). Ekspresi pertama = tampilan lama. Perangkat dengan "kurangi gerakan" hanya menampilkan ekspresi pertama, tanpa pergantian.
- Nilai, kategori, konfeti, dan alur tidak berubah. Diubah: `hasil-mewah.js` (v2), `hasil-mewah.css` (v7), `index.html` (nomor versi), `sw.js` (`spendaser-v2-hp136`). `Code.gs` tidak berubah.

# v43z108 — Layar "Petunjuk Pengerjaan" Survei elegan & mewah

- **Judul "Petunjuk Pengerjaan"** (dan judul tahap survei lain) di header biru pada HP tidak lagi hitam/abu-abu pekat; kini putih-emas terang dan terbaca jelas.
- Kartu petunjuk: bilah atas navy-emas, bingkai emas halus, **medali ikon navy-emas** pada judul survei (judul memakai huruf serif, garis emas di bawahnya), dan tiap butir petunjuk menjadi **kartu berikon medali** (hati = jujur, jam pasir = waktu, papan centang = wajib dijawab, penghargaan = Nilai Kesungguhan, putar balik = kembali, tunas = manfaat bagi sekolah) menggantikan titik hitam.
- Pil waktu/terjawab berbingkai emas tipis, tombol **MULAI SURVEI** emas mewah dengan kilau (selaras tombol LIHAT HASIL TES).
- Hanya berlaku di layar petunjuk survei (kecuali warna judul header di HP). Isi teks, data, urutan, dan fungsi tidak berubah; layar lain tidak tersentuh. Gerak kilau mati bila perangkat memakai "kurangi gerakan".
- File baru: `survei-petunjuk.css`. Diubah: `survei.js` (hanya menambah nama kelas `svp-*` pada butir petunjuk), `index.html` (tag CSS, `survei.js?v=35`), `sw.js` (`spendaser-v2-hp135`). `Code.gs` tidak berubah.

# v43z107 — Perbaikan ikon info modal Buat Ujian

- Balon keterangan ⓘ tidak lagi **tertutup kartu di bawahnya** (kartu yang balonnya terbuka dinaikkan) dan kini **hilang saat kursor digeser** dari ikon. Di layar sentuh: ketuk ikon untuk membuka/menutup, ketuk di mana saja atau tekan Esc untuk menutup; menggulir modal juga menutupnya. Balon otomatis dibuka ke atas bila ruang di bawah tertutup tombol Simpan.
- File baru: `ujian-modal.js`. Diubah: `ujian-modal.css` (v3), `index.html` (tag JS, atribut onclick lama pada ikon dihapus), `sw.js` (`spendaser-v2-hp134`). `Code.gs` tidak berubah.

# v43z106 — "Pilih ujian terlebih dahulu" elegan di semua menu

- Tulisan polos **"Pilih ujian terlebih dahulu."** yang menempel ke garis bingkai kini menjadi **kartu petunjuk mewah** (medali navy-emas berikon daftar, judul, keterangan, hiasan garis emas, bingkai putus-putus emas dengan ruang napas). Berlaku di semua menu yang memakainya: Rekap Nilai, Hasil Survei, Hasil Tes, Analisis Soal, Log Pelanggaran, dan Pemantauan Ujian.
- Kartu hilang otomatis begitu ujian dipilih dan data dimuat. Hanya tampilan; data dan fungsi tidak berubah.
- Berkas yang diubah: `memuat-mewah.js`, `memuat-mewah.css` (v2), `index.html` (nomor versi), `sw.js` (`spendaser-v2-hp133`). `Code.gs` tidak berubah.

# v43z105 — Penanda "Memuat" mewah saat pindah menu (Portal Guru)

- Tulisan kecil "Memuat ..." pada kotak data tiap menu Portal Guru (Dashboard, Bank Soal, Kelola Ujian, Rekap, Leaderboard, Analisis Materi, Perkembangan, Data Siswa, Status Login, Saran, Pengumuman, dst.) diganti **penanda mewah**: medali navy-emas dengan cincin emas berputar, judul (mis. "Memuat Leaderboard"), "Mohon tunggu sebentar" dengan titik berdenyut, dan garis kilau. Di dalam jendela (modal) tampil lebih ringkas.
- Penanda hilang otomatis begitu aplikasi mengisi kotaknya; data, urutan, dan fungsi tidak berubah. Catatan teknis lama ("pastikan berkas ... ikut diunggah") tetap ada dan baru muncul bila memuat lebih dari 9 detik. Mati otomatis bila perangkat memakai "kurangi gerakan".
- File baru: `memuat-mewah.js`, `memuat-mewah.css`. Diubah: `index.html` (tag CSS/JS), `sw.js` (`spendaser-v2-hp132`). `Code.gs` tidak berubah, tidak perlu Deploy ulang.

# v43z103 — Modal Buat/Ubah Ujian elegan & mewah

- **Perbaikan lanjutan:** keterangan kecil pada pilihan centang ("cocok untuk latihan...") kini berada dalam **ikon info** di ujung kartu; teks muncul saat disorot kursor, diketuk, atau difokus (mengeklik ikon tidak mengubah centang). Modal kini bergulir sendiri dengan judul dan tombol Batal/Simpan **menempel solid** di atas/bawah, sehingga tidak ada lagi teks yang terlihat di bawah tombol Simpan.

- Modal **Buat Ujian / Ubah Ujian** (Portal Guru > Kelola Ujian): judul navy-emas berikon, isian dikelompokkan dalam bagian berlabel (**Informasi Ujian, Pilih Soal, Waktu & Penilaian, Jadwal Token, Pengerjaan & Remedial, Hasil untuk Siswa, Keamanan & Token, Bukti Orak-Orik & Survei, Pesan Nilai**), kolom isian berbingkai lembut dengan fokus emas, pilihan centang berbentuk kartu, daftar soal lebih rapi, dan tombol **Batal / Simpan Ujian** menempel di bawah (Simpan berwarna emas).
- Paragraf penjelasan panjang di bawah Kategori dipindah ke **panduan lipat** "Cara kerja pilihan soal" (isi tidak berubah).
- File baru: `ujian-modal.css`. Diubah: `index.html` (judul bagian, panduan lipat, tag CSS), `sw.js` (`spendaser-v2-hp130`). Semua ID, tombol, dan fungsi tidak berubah; tidak perlu Deploy ulang Code.gs.

# v43z102 — Tombol Unduh PDF Pembahasan (akun siswa, Literasi & Numerasi)

- **Akun siswa > Detail Jawaban** (dari layar Hasil maupun dari menu Riwayat): tombol mewah **Unduh PDF Pembahasan** (navy-emas) di bawah petunjuk, di atas tab *Yang Salah / Semua Soal*. Hanya tampil di tab **Pembahasan Soal** untuk tes **Literasi** dan **Numerasi** (dikenali dari judul/kategori ujian, sama seperti pengelompokan di Portal Siswa). Tab **Pembahasan Survei** tidak mendapat tombol ini.
- **PDF** berisi sampul (logo, judul tes, jenis, nama, kelas, nilai, ringkasan benar/salah), lalu kartu soal lengkap dengan jawaban siswa, kunci, dan pembahasan; rumus dan gambar soal ikut tampil; nomor halaman di setiap halaman. PDF **mengikuti tab yang sedang dibuka** (Yang Salah atau Semua Soal). Selalu berlatar terang walau aplikasi memakai tema gelap.
- **Portal Guru > form Ujian**: kotak baru **"Izinkan siswa mengunduh PDF detail & pembahasan"** (bawaan: aktif). Matikan untuk ulangan/ujian; hidupkan untuk latihan agar siswa bisa belajar. Kotak ini ikut nonaktif bila "Izinkan siswa melihat detail jawaban" dimatikan. Ujian lama tanpa pengaturan ini dianggap aktif.
- File baru: `unduh-pembahasan.js`, `unduh-pembahasan.css`. Diubah (hanya penyambungan): `app.js` (data detail disimpan di `ExamEngine.detailMeta`, kotak di form ujian, respons Mode Lokal), `Code.gs` (kolom baru `unduh_pdf` di sheet Ujian + respons `getDetailJawaban`), `index.html` (kotak guru, wadah tombol, tag CSS/JS, `app.js?v=98`), `sw.js` (`spendaser-v2-hp129`). **Wajib Deploy ulang Code.gs (New version)** agar pengaturan guru tersimpan dan terbaca di mode server.
- Pustaka PDF (html2pdf, cdnjs) dimuat otomatis saat tombol pertama ditekan, jadi perlu koneksi internet. Tampilan lain tidak diubah.

# v43z101 — Sapuan cahaya header, kartu Pengembang Aplikasi mewah, emoji sapaan bergerak

- **Sapuan cahaya berurutan** (logo Tut Wuri → logo Spendaser → tulisan PUSMENDIK & APLIKASI TKA), siklus 5,5 detik. Hanya di halaman login, Dashboard Siswa, dan header Portal Guru; halaman lain tidak berubah. Tulisan aslinya tidak diubah (cahaya berupa lapisan di atas huruf). Mati otomatis bila perangkat memakai "kurangi gerakan".
- **Kartu Pengembang Aplikasi** (portal siswa): nama + gelar kini 1 baris (huruf mengecil otomatis di layar sempit); tampilan lebih mewah dan elegan (bingkai emas ganda, medali ikon, nama emas berkilau, tombol Tutup emas). Isi teks tidak berubah.
- **Dashboard Siswa**: emoji pada "Halo, <nama>!" berganti-ganti (👋 😊 😄 🤗 😁) dan masing-masing bergerak (melambai, melompat, memeluk). Berhenti saat siswa pindah menu; diam di 👋 bila "kurangi gerakan" aktif. Emoji juga tidak lagi ikut warna gradasi tulisan.
- **Header Portal Guru, pojok kanan atas**: nama guru diperbesar dan bergradasi emas dengan sapuan cahaya (melanjutkan gelombang dari logo dan tulisan PUSMENDIK); ikon akun menjadi medali emas berbingkai dengan kilau. Nama tetap diambil otomatis dari akun yang masuk.
- **Header Dashboard Siswa, pojok kanan atas**: nama siswa dan ikon akun disamakan dengan Portal Guru (nama besar emas dengan sapuan cahaya, ikon medali emas berkilau). Hanya layar > 640px; tampilan HP tidak berubah.
- File yang diubah: `hasil-mewah.css`, `siswa-mewah.css`, `siswa-mewah.js`, `portal-siswa.js`, `index.html` (`hasil-mewah.css?v=6`, `siswa-mewah.css?v=3`, `siswa-mewah.js?v=2`, `portal-siswa.js?v=13`), `sw.js` (`spendaser-v2-hp128`), `README.md`. `Code.gs` tidak berubah, jadi tidak perlu Deploy ulang.

# v43z99x — Pengumuman: guru menulis, muncul di akun siswa

- Menu guru baru **Pengumuman**: judul, isi, penerima (semua siswa / kelas tertentu), batas tanggal tayang (opsional), ubah, dan hapus. Semua guru dapat mengubah/menghapus semua pengumuman.
- Akun siswa: pop-up sekali untuk pengumuman baru atau yang diubah, dan kartu di Beranda. Tidak muncul saat ujian. Siswa yang sedang diam di Beranda melihat pengumuman baru setelah berpindah menu, menekan Segarkan, atau memuat ulang.
- File baru: `pengumuman.js`, `pengumuman.css`. Diubah: `Code.gs` (sheet baru `Pengumuman`), `index.html` (menu, tab, nomor versi, termasuk `app.js?v=97` untuk fitur blokir massal), `sw.js` (`spendaser-v2-hp118`). **Wajib Deploy ulang Code.gs (New version).**

# v43z99w — Data Siswa: blokir massal siswa yang tidak pernah mengikuti ujian

- Tombol baru **Blokir Tidak Ikut Ujian** di Data Siswa. Mengikuti Filter Kelas; daftar nama ditampilkan dulu untuk dikonfirmasi. Yang diblokir hanya siswa yang belum pernah **memulai** ujian apa pun (ujian semua guru). Siswa yang sudah diblokir sebelumnya tidak diubah. Alasan blokir: "Belum pernah mengikuti ujian".
- Tombol baru **Buka Blokir Tidak Ikut**: hanya membuka blokir dengan alasan tersebut.
- Nilai/sesi yang sudah dihapus tidak terbaca, sehingga siswanya dianggap belum pernah ikut.
- File yang diubah: `Code.gs`, `app.js`, `index.html`, `README.md`. **Wajib Deploy ulang Code.gs (New version).**

# v43z99v — Data Siswa & Status Login: tabel tidak terpotong

- Tabel menyesuaikan lebar layar: dirapatkan di layar sedang, menjadi kartu di layar sempit. Di Status Login yang dirapatkan, Device ID dipotong dengan "…".
- File yang diubah: `tombol.css`, `index.html` (`tombol.css?v=19`), `sw.js` (versi `spendaser-v2-hp117`).

# v43z99t — Saran tanpa batas karakter; Leaderboard siswa disamakan dengan guru; Portal Siswa elegan & mewah di layar lebar

- **Saran & Masukan**: batas 600 karakter dihapus. Kotak tulis tidak lagi membatasi panjang; penghitung kini tampil sebagai "N karakter". Minimal tetap 10 karakter. (Satu-satunya pengaman teknis: satu sel Google Sheets maksimal 50.000 karakter, jadi server memotong di 49.000 karakter agar tidak gagal simpan.) **Wajib Deploy ulang Code.gs (New version)** agar server tidak lagi menolak pesan > 600 karakter.
- **Leaderboard (akun siswa)**: tampilan disamakan dengan Leaderboard guru — banner judul navy-emas, kartu statistik, podium emas/perak/perunggu (kapsul peringkat, lencana kelas, nilai Literasi & Numerasi), tabel dengan lencana peringkat, bar nilai, dan kategori. Data, chip pilihan (kelas/seluruh sekolah, tes) dan aturan 10 besar tidak berubah; baris & podium milik siswa sendiri diberi penanda.
- **Halaman siswa lain** (Beranda, Simulasi Selesai, Grafik, Riwayat, Analisis, Profil) di layar > 640px: banner judul navy-emas, kartu bergaris emas, chip, tabel, dan tombol dengan bahasa desain yang sama seperti tampilan HP. Menu samping berubah menjadi kartu gading berbingkai emas dengan ikon berwarna dan penanda aktif kapsul emas.
- **Tombol Mulai Simulasi**: diperbaiki dan dibuat mewah (zamrud berbingkai emas, ikon putar dalam medali emas). Penyebab tampilan jelek sebelumnya: aturan ikon halaman kosong (".sw-kosong i") ikut membesarkan & memudarkan ikon di dalam tombol.
- **Foto di podium siswa**: podium Leaderboard siswa kini menampilkan foto profil / karakter pilihan juara 1–3 (sama seperti di podium guru); bila tidak ada, memakai inisial. Server (`Code.gs`, `ptHitungLeaderboard_`) mengirim foto kecil (128 px) hanya untuk 3 teratas tiap papan, sekali per siswa. **Deploy ulang Code.gs** agar foto muncul.
- File baru: `siswa-halaman.css`. Perubahan lain: `portal-siswa.js` (hanya fungsi tampilan Leaderboard), `saran.js`, `Code.gs` (batas karakter saran), `index.html` (tag CSS/JS + nomor versi), `sw.js` (daftar cache, versi `spendaser-v2-hp116`). Tampilan HP (<= 640px), portal guru, soal, dan survei tidak diubah.

# v43z99s — Saran & Masukan: siswa mengirim pesan ke pengembang, guru merekap (per kelas, filter waktu, PDF, hapus)

- **Portal Siswa**: di menu profil (pojok kanan atas) ditambah **Saran & Masukan**, tepat sebelum *Pengembang Aplikasi*. Siswa memilih kategori (**Guru / Soal / Aplikasi / Lainnya**), menulis pesan (10–600 karakter), lalu kirim. Pesan dikirim bersama nama & kelas siswa (ada keterangan di jendelanya). Pembatas: jeda 20 detik antar kiriman dan maks. 10 pesan per siswa per hari.
- **Portal Guru**: menu baru **Saran & Masukan** (sebelum Pengaturan). Isi: statistik, chip **kelas** (satu kelas atau semua siswa), chip **kategori**, pencarian, dan dropdown waktu **Pesan Terbaru | Hari Ini | Minggu Lalu | Bulan Lalu | Tahun Lalu** (Minggu Lalu = 7 hari terakhir, Bulan Lalu = 30 hari terakhir, Tahun Lalu = 365 hari terakhir; rentang tanggalnya ditampilkan di bawah filter).
- **Unduh PDF**: sesuai pilihan yang sedang tampil (kelas/kategori/waktu), dikelompokkan per kelas dengan ringkasan jumlah. Bila pustaka PDF gagal dimuat, otomatis memakai jendela cetak "Simpan sebagai PDF".
- **Hapus**: tombol tempat sampah di tiap pesan (konfirmasi), dan **Hapus Semua** (harus mengetik HAPUS).
- **Server (Code.gs)**: sheet baru **Saran** (dibuat otomatis), aksi `kirimSaran`, `getSaran`, `hapusSaran`, `hapusSemuaSaran`. **Wajib Deploy ulang Code.gs (New version)** agar fitur ini aktif di mode server. Mode Lokal memakai localStorage perangkat.
- File baru: `saran.js`, `saran.css`. Perubahan lain hanya penyambungan: `index.html` (menu, tab, tag CSS/JS), `sw.js` (daftar cache, versi `spendaser-v2-hp115`), `Code.gs`. Menu/aksi lain tidak diubah.

# v43z99r — Portal Siswa: lencana topi emas, pop up menu profil mewah (+ menu Pengembang Aplikasi), ikon tab bar bawah berwarna

# v43z99q — Pop up mewah "Akun Diblokir" di Portal Siswa (alasan dari guru, tombol Kembali / Keluar); pilihan alasan blokir guru ditambah

# v43z99p — Logo timbul + siluet cahaya, header rapi, Hasil Ujian & Hasil Survei mewah

- **Logo** Tut Wuri Handayani & sekolah: tepi atas berkilau, bayangan berlapis, pendar emas, serta siluet cahaya (pendar lembut + berkas sinar yang berputar pelan) di belakang logo. Berlaku di semua header dan pita atas portal guru.
- **Tulisan header**: "APLIKASI ANBK" menjadi **"APLIKASI TKA"** (header semua layar + sidebar portal guru), dengan garis emas tipis. Kotak di bawah header tidak lagi menutupi/menyentuh tulisan (jarak header layar hasil, detail jawaban, dan bukti diperbaiki).
- **Hasil Ujian**: piringan ikon dengan berkas sinar + ikon ekspresi bergerak sesuai nilai (Istimewa = piala berkilau, Baik = wajah gembira melompat, Memadai = wajah bersemangat mengangguk, Kurang = wajah sedih meneteskan air mata). Angka nilai naik dari 0, cincin nilai bergradasi emas-warna kategori, lencana kategori berhias, pesan guru bertanda kutip, tombol emas/biru tua/gading berikon.
- **Konfeti**: Istimewa = ledakan meriah dari kedua sudut + hujan konfeti; Baik = ledakan konfeti; Memadai = taburan bintang lembut; Kurang = tanpa konfeti, hanya gerimis tipis.
- **Hasil Survei**: medali ikon ekspresi + konfeti sesuai nilai, angka naik, bar indikator mengisi bergantian, tombol "LIHAT HASIL TES" emas berkilau.
- File tambahan: `hasil-mewah.css` dan `hasil-mewah.js` (dimuat paling akhir). Hanya tampilan; nilai, kategori, pesan guru, dan alur aplikasi tidak berubah. Mendukung `prefers-reduced-motion` (tanpa animasi/konfeti).
- Service worker dinaikkan ke `spendaser-v2-hp112`.

# v43z99o — Logo, tulisan PUSMENDIK & nama aplikasi lebih timbul dan mewah

- Logo Tut Wuri Handayani & sekolah: bayangan berlapis + pendar emas, terangkat sedikit saat disorot.
- "PUSMENDIK": huruf kapital bergradasi emas timbul dengan garis hias emas; subjudul "APLIKASI ANBK · nama" lebih tegas. Berlaku di pita atas portal guru dan header login/siswa/ujian.
- Sidebar: ikon aplikasi berkilau (bingkai emas, pendar) dan nama aplikasi bergaya timbul.
- Hanya tampilan; ukuran logo, teks, dan fungsi tidak berubah.

# v43z99n — Sidebar Portal Guru elegan & mewah

- Tiap menu punya ubin ikon berwarna sendiri (gradasi, bingkai putih tipis), menu aktif berupa kapsul putih berbingkai emas dengan titik emas, efek geser halus saat disorot.
- Menu dikelompokkan dengan garis emas tipis; merek/logo, lencana "Portal Guru", kotak akun, tombol Keluar, dan scrollbar bernuansa emas.
- Hanya tampilan sidebar; isi, urutan, dan fungsi menu tidak berubah.

# v43z99m — Menu Pengaturan elegan & mewah

- Pengaturan dibagi tiga kelompok berlabel (**Akun & Identitas**, **Tampilan**, **Data & Cadangan**); tiap panel berkepala ikon navy-emas dengan judul dan satu baris keterangan.
- Penjelasan panjang dipindah ke **panduan lipat** "Penjelasan lengkap" (isi tidak berubah). Formulir akun/identitas ditata dua-tiga kolom, tombol seragam (emas untuk simpan, putih berbingkai emas untuk lainnya), tema memakai kartu bernomor, sakelar Terang/Gelap/Ikut Perangkat berbentuk kapsul, tombol sinkron/cadangan berbentuk kartu aksi.
- Emoji di tombol diganti ikon Font Awesome. Hanya tampilan menu Pengaturan; semua fungsi dan ID tidak berubah.

# v43z99l — Cadangan & Pindah Akun (JSON) di Pengaturan

- Panel baru **Cadangan & Pindah Akun (JSON)** di Pengaturan: **Unduh Cadangan (.json)** (Bank Soal, Ujian, Data Siswa, paket Survei) dan **Unggah & Pulihkan Cadangan** untuk pindah ke akun Gmail / Google Sheets lain.
- Pemulihan menambahkan data tanpa ganda (siswa username sama, ujian token sama, dan soal identik dilewati); soal_ids ujian dipetakan ke ID baru. Berlaku di Mode Lokal & Server.
- Fitur lain tidak berubah.

# v43z99k — Menu Status Login elegan & mewah

- **Kunci Perangkat**: judul berikon medali navy-emas, status aktif/nonaktif berupa lencana berwarna, dan sakelar **Aktifkan / Nonaktifkan** berbentuk kapsul (hijau zamrud saat aktif, mawar saat nonaktif, bingkai emas).
- Paragraf penjelasan panjang dipecah menjadi dua kartu rapi (Aktif dan Tidak Aktif); isinya tidak berubah.
- **Toolbar**: Filter Kelas di kiri; Lepas Semua Perangkat (emas) dan **Segarkan** digeser ke kanan. Dropdown dan kolom cari memakai gaya navy-emas.
- **Tabel**: kepala navy bergaris emas, baris selang-seling, kelas berlencana, status Terkunci/Bebas berlencana warna, Device ID dalam lencana, tombol "Buka Kunci Akun" seragam, catatan bawah tabel dalam kotak krem. Di HP tampil sebagai kartu.
- Hanya tampilan menu Status Login; fungsi dan ID tidak berubah.

# v43z99j — Menu Data Siswa elegan & mewah

- **Tambah Siswa Manual**: formulir tertata 4 kolom, kolom berbingkai emas, tombol 🪄/🎲 menjadi tombol emas berikon, tombol "Tambah Siswa" berbentuk kapsul emas. Teks petunjuk panjang di placeholder dipersingkat (isi tetap ada di tooltip).
- **Impor Massal**: kini panel sendiri; penjelasan format file dipindah ke **panduan lipat** "Aturan format file impor" (isi lengkap tidak berubah). Tombol Segarkan, Unduh Template, dan Impor tertata rapi.
- **Daftar Siswa**: toolbar, Filter Kelas, pencarian, dropdown status/pengelompokan, kotak "Akun diblokir saja" dan ringkasan status login memakai gaya yang sama dengan Pemantauan Ujian (navy + emas).
- **Tabel**: kepala navy berbingkai emas, baris zebra, username/password dalam lencana dengan tombol salin berikon, kelas sebagai lencana navy-emas, status login berlencana warna (hijau/kuning/abu/merah), tombol aksi seragam 2 kolom, baris pengelompokan lebih jelas. Tampilan HP berupa kartu.
- Emoji di menu ini diganti ikon Font Awesome. Semua fungsi, ID, dan data tidak berubah; hanya tampilan menu Data Siswa.

# v43z98 — Peringkat di podium lebih jelas (Leaderboard & Leaderboard Survei)

- Peringkat kini tampil sebagai kapsul navy berbingkai emas: label "PERINGKAT" + angka besar dalam medali emas (juara 1 sedikit lebih besar). Kelas menjadi lencana kecil di bawahnya.
- Medali di atas podium diperbesar. Berlaku di Leaderboard dan Leaderboard Survei.

# v43z97 — Leaderboard Survei: podium lega & tulisan mewah (sama seperti Leaderboard)

- Jarak foto profil dan nama di podium diperlebar; nama, nilai, lencana peringkat/kelas, kotak Karakter-Sulingjar, kartu statistik, serta nama/nilai di tabel memakai tipografi mewah yang sama dengan Leaderboard (v43z96).
- Hanya tampilan menu Leaderboard Survei.

# v43z96 — Podium Leaderboard lebih lega & tulisan mewah

- Jarak antara foto profil dan nama di podium diperlebar (tidak lagi mepet).
- Nama, nilai besar, lencana peringkat/kelas, kotak Literasi-Numerasi, kartu statistik, dan nama/nilai di tabel memakai tipografi mewah (gradasi logam, huruf emas pada lencana navy, garis hias di label).
- Hanya menu Leaderboard tes; Leaderboard Survei tidak berubah.

# v43z95 — Halaman Kelola Ujian sangat elegan & mewah

- Daftar ujian yang tadinya tabel berantakan kini berupa **kartu ujian**: judul + status di atas, kotak ringkasan (Token, Token aktif untuk, Durasi, Maks. pelanggaran, Jadwal Mulai → Selesai), dan tombol aksi tertata di sisi kanan.
- Warna aksen mengikuti status: zamrud = berlangsung, emas = akan datang, perak = selesai, mawar = nonaktif. Token tampil sebagai lencana navy-emas.
- Semua tombol & fungsi tidak berubah (Aktifkan/Nonaktifkan, Anti Curang, Token Tampil, Token Kelas, Token Siswa, Ubah, Hapus).

# v43z94 — Pratinjau soal menampilkan jawaban (tabel + tanda ✔)

- Di Pratinjau Soal (kartu Bank Soal & Kelola Soal), soal **Jodohkan / Benar-Salah / Setuju-Tidak Setuju** kini tampil sebagai tabel seperti soal asli, dengan sel jawaban yang benar ditandai ✔ hijau. Soal Essay menampilkan kata kuncinya.
- Hanya pratinjau guru; layar ujian siswa tidak berubah.

# v43z93 — Halaman Kelola Soal & Tambah Soal lebih rapi, elegan, mewah

- Tombol **Kembali** kini berlabel jelas (pil navy dengan lingkaran emas), bukan panah kecil.
- Teks panjang dirapikan: deskripsi kartu dipersingkat dan penjelasan impor/gambar/paket survei dipindah ke **panduan lipat** (isi tetap lengkap).
- Kartu aksi sejajar dengan tombol rata di bawah, siluet cahaya & garis emas; judul modal Tambah Soal dirapikan.

# v43z92 — Kartu Bank Soal elegan & mewah + warna status pemakaian

- Kartu Bank Soal diberi siluet cahaya (pendar sudut, garis emas di tepi atas, kilau yang menyapu saat disorot).
- Warna & lencana status: **hijau zamrud "Sedang digunakan"** (ada ujian berlangsung), **biru safir "Soal baru"** (belum pernah dipakai ujian), **abu perak "Selesai digunakan"** (ujian sudah lewat).
- Hanya tampilan kartu; fitur lain tidak berubah.

# v43z91 — Penanda "⚠ Belum ada Sulingjar / Survei Karakter" di kartu Bank Soal

- Kartu mapel **Literasi** yang belum punya paket **Sulingjar**, atau mapel **Numerasi** yang belum punya paket **Survei Karakter**, kini diberi lencana kuning ⚠ supaya guru tahu soalnya belum lengkap.
- Lencana hilang otomatis setelah paket survei ditambahkan di Kelola Soal. Fitur lain tidak berubah.

# v43z90 — Token ujian bisa diaktifkan untuk siswa terpilih (siswa susulan)

- **Fitur baru:** di Kelola Ujian, tiap ujian punya tombol **👤 Token Siswa** (di samping Token Kelas). Guru mencentang siswa (ada kolom cari, filter kelas, Pilih semua, Kosongkan), lalu **Simpan**. Contoh: siswa A terlambat karena sakit -> centang A saja.
- **Aturan siswa tercentang:** boleh memasukkan token dan mengerjakan walau **jadwal ujian sudah lewat (atau belum dibuka)** dan walau kelasnya tidak aktif di Token Kelas; token ujian juga tampil di layar siswa itu saja. Ujian tetap harus berstatus **aktif**, akun tidak boleh diblokir, dan siswa yang sudah selesai tidak bisa mengulang.
- **Siswa lain tidak aktif:** kotak **"Nonaktifkan token semua kelas"** (tercentang bawaan) mengunci token semua kelas saat disimpan, sehingga hanya siswa tercentang yang bisa. Hilangkan centangnya bila kelas lain tetap ingin dibiarkan seperti pengaturan Token Kelas sekarang. Untuk membuka kelas lagi sesudahnya, pakai **Token Kelas**.
- Di kolom **Token Aktif untuk** muncul lencana **"+ N siswa terpilih"**. Mengosongkan centang lalu Simpan menghapus pengaturan khusus ini.
- Siswa yang sudah mulai mengerjakan tetap bisa melanjutkan (seperti Token Kelas). Jadwal, durasi, dan fitur ujian lain tidak berubah.
- **Perbaikan kecil Mode Lokal:** pengecekan Token Kelas di Mode Lokal sebelumnya memunculkan "Kesalahan lokal: D is not defined" untuk siswa dari kelas yang dikunci; kini menampilkan pesan yang benar. Mode Server tidak terpengaruh.
- **Penting (Mode Server):** tempel `Code.gs` terbaru lalu **Deploy > Manage deployments > Edit > New version**. Kolom baru `token_siswa` di sheet Ujian ditambahkan otomatis oleh mekanisme skema. Tanpa `Code.gs` baru, tombol Token Siswa akan gagal menyimpan. Mode Lokal langsung berfungsi.
- File berubah: `Code.gs` (kolom `token_siswa`, aksi `setTokenSiswa`, `cekIzinKelas_`, `actionCekToken_`, `actionGetTokenAktif_`), `app.js` (Mode Lokal, tombol, lencana), `token-siswa.js` (BARU), `index.html` (`app.js?v=93`, `token-siswa.js?v=1`), `sw.js` (`hp88`), `README.md`.

---

# v43z89 — Kartu Login bisa diunduh sebagai PDF di HP (tidak lagi mencetak seluruh halaman)

- **Masalah:** di HP, tombol **Cetak / Simpan PDF** pada Kartu Login membuka dialog cetak yang mencetak SELURUH isi halaman aplikasi, bukan kartunya.
- **Perbaikan:** Kartu Login kini dibuat langsung sebagai berkas **PDF** (digambar dengan jsPDF, teks vektor) lalu **diunduh**, jadi hasilnya sama di HP dan komputer. Tata letak tetap: ukuran Ringkas = 8 kartu/halaman A4, Besar = 3 kartu/halaman; isi kartu, logo, dan QR (sudah diuji terbaca) sama seperti sebelumnya. Bila pustaka PDF gagal dimuat (mis. tanpa internet), otomatis memakai jendela cetak seperti semula.
- **Cetak lain di HP:** pada perangkat sentuh, lembar cetak (Detail Jawaban, Leaderboard, dll.) tidak lagi dibuang segera saat `afterprint` — di HP peristiwa itu bisa terpicu sebelum pratinjau cetak dirender sehingga yang tercetak malah seluruh halaman. Di komputer perilaku tidak berubah.
- **Cek unduhan lain:** unduhan CSV (`unduhTeks`, `unduhTeksSebagaiFile_`) dan template Word (`unduhDocx_`) sebelumnya memakai tautan yang tidak dipasang di halaman dan bisa diabaikan browser HP; kini memakai pemicu unduhan yang aman (`unduhBlobBerkas_`). Unduhan Excel (.xlsx), PDF laporan/rekap/pelanggaran, dan ZIP tidak diubah (sudah memakai cara yang benar).
- Fitur dan tampilan lain tidak berubah. `Code.gs` tidak berubah (tidak perlu deploy ulang).
- File berubah: `anbk.js` (fungsi `cetakKartuLogin`, baru `buatPdfKartuLogin`), `app.js` (`unduhBlobBerkas_`, `_cetakArea_`), `index.html` (`app.js?v=92`, `anbk.js?v=69`), `sw.js` (`hp87`), `README.md`.

---

# v43z88 — Nilai Literasi & Numerasi tidak lagi bulat (25 benar dari 30 = 83,33)

- Pada tes **Literasi** dan **Numerasi**, nilai kini dihitung dari jumlah soal benar dibagi jumlah soal x 100, sehingga tiap soal bernilai sama dan hasilnya 2 desimal (25 dari 30 = 83,33). Sebelumnya nilai dihitung dari bobot per soal, sehingga bila bobot antarsoal berbeda (mis. 3 dan 4) hasilnya tampak bulat (86,00 / 97,00).
- Ujian lain (bukan Literasi/Numerasi), tampilan, dan fitur lain tidak berubah.
- **Penting:** perhitungan dilakukan di server, jadi `Code.gs` harus di-**deploy ulang** (Deploy > Manage deployments > Edit > New version). Nilai yang sudah tersimpan baru berubah setelah tombol **Hitung Ulang Nilai** di Rekap Nilai ditekan.
- File berubah: `Code.gs`, `app.js` (fungsi `hitungNilaiDariJawaban_`), `index.html` (`app.js?v=91`), `sw.js` (`hp86`), `README.md`.

---

# v43z87 — Semua nilai tampil tepat 2 desimal berkoma (83,00 / 83,33)

- Format nilai kini selalu 2 digit di belakang koma (80 -> 80,00) di layar hasil siswa, Rekap Nilai, Pemantauan, Leaderboard, Hasil Literasi & Numerasi, Perkembangan Siswa, Portal Siswa, kartu cetak, dan PDF.
- Ekspor Excel: kolom Nilai/Rata-rata/Akhir/Literasi/Numerasi diberi format sel 0.00.
- Tidak diubah: persentase penguasaan materi (%), skor/kesungguhan survei, dan jumlah (kartu dashboard).

# v43z86 — Nilai tampil 2 desimal berkoma (83,33)

- Perhitungan nilai tidak berubah (sudah 2 desimal: 25 benar dari 30 = 83,33). Yang diperbaiki adalah **tampilan**: layar hasil siswa, Rekap Nilai, Pemantauan, Hasil Literasi & Numerasi, Analisis Materi, Perkembangan Siswa, dan PDF kini menampilkan maksimal 2 desimal dengan koma (sebelumnya titik "83.33" atau dibulatkan "83,3"). Nilai bulat tetap tanpa koma (80).

# v43z85 — Cetak Kartu Login bisa memilih siswa (1, 10, atau sesuai keinginan)

- Jendela **🪪 Cetak Kartu Login** kini punya daftar centang siswa: kolom cari (nama/NISN), tombol **Pilih semua** dan **Kosongkan**, serta penghitung "n siswa dipilih". Hanya kartu siswa yang tercentang yang dicetak / disimpan PDF (1 siswa = 1 kartu, 10 siswa = 10 kartu, dst.).
- Awalnya semua siswa pada filter Kelas sudah tercentang, jadi cara lama (cetak satu kelas penuh) tetap satu klik. Mengganti Kelas mengatur ulang pilihan ke seluruh siswa kelas itu; pilihan tetap tersimpan saat mencari. Bila hanya 1 siswa dipilih, nama berkas PDF memuat nama siswa itu.
- Tata letak kartu, QR, ukuran kartu, dan fitur lain tidak berubah. `Code.gs` tidak berubah (tidak perlu deploy ulang).
- File berubah: `anbk.js` (fungsi `bukaKartuLogin` dan `cetakKartuLogin`), `index.html` (`anbk.js?v=68`), `sw.js` (`hp83`), `README.md`.

---

# v43z84 — Template impor soal membaca Setuju/Tidak Setuju, Ya/Tidak, dan Fakta/Opini

- Soal tipe **Kategori** (berlaku untuk Literasi, Numerasi, dan mapel lain karena memakai satu pembaca template) kini mengenali, selain Benar/Salah, Sesuai/Tidak Sesuai, dan Tepat/Tidak Tepat: **Setuju / Tidak Setuju**, **Ya / Tidak**, dan **Fakta / Opini**. Contoh kolom Opsi: `Siswa wajib berseragam | Setuju`, `Kota itu ramai | Ya`, `Harga naik 10% | Fakta`, `Menurut saya sungai itu indah. Opini`.
- Kolom jawaban tetap diringkas jadi 2 kolom; kata positif (Benar/Sesuai/Tepat/Setuju/Ya/Fakta) ditaruh lebih dulu. Penilaian tetap all-or-nothing; tipe soal lain, tampilan, dan survei tidak berubah. `Code.gs` tidak berubah (tidak perlu deploy ulang).
- File berubah: `app.js` (pengenal kata kategori + teks petunjuk template), `index.html` (`app.js?v=90`), `sw.js` (`hp82`), `README.md`.

---

# v43z81 — Nama tes pada kartu "Simulasi yang Telah Diselesaikan" tidak lagi terpotong

- Judul ujian seperti "Literasi + Sulingjar (1)" sebelumnya ditampilkan hanya "+ Sulingjar (1)" karena kata Literasi/Numerasi dibuang saat tes dikelompokkan. Kini kepala kartu menampilkan judul ujian lengkap (mis. "Literasi + Sulingjar (1)") bila nama tes tersisa tanda "+"/"&" di tepinya; bila Literasi dan Numerasi punya judul berbeda, tanda sambung yang menggantung dibuang ("Sulingjar (1)"). Tes bernama biasa (mis. "Tes 1") tidak berubah, begitu juga pengelompokan, grafik, dan perhitungan nilai.
- File berubah: `portal-siswa.js` (v10), `index.html`, `sw.js` (`hp79`), `README.md`.

---

# v43z80 — Menu siswa lain (HP) sangat elegan dan mewah

- Berlaku di layar HP untuk menu **Simulasi Selesai, Grafik Perkembangan, Riwayat, Leaderboard, Analisis Materi, dan Profil Siswa**, selaras dengan Beranda (v43z79).
- Judul tiap halaman kini banner navy dengan cahaya dan garis emas, judul bergradasi putih-emas, tombol Segarkan bergaya kaca-emas. Kartu ringkasan dan panel memakai aksen emas serta penanda berlian. Simulasi Selesai: kepala kartu tes navy dengan angka emas. Riwayat: chip aktif navy, kartu baris lebih halus. Leaderboard: kartu peringkat kamu navy-emas dengan medali emas, podium lebih berkilau, baris "Kamu" bernuansa emas. Analisis Materi: kartu pilihan dengan bingkai emas saat aktif. Profil: sampul navy-emas, foto bercincin emas, panel beraksen emas.
- Tidak diubah: Beranda, layar soal, layar survei, hasil ujian, hasil survei, portal guru, serta isi dan fungsi semua halaman.
- File berubah: `mobile.css` (v17), `index.html`, `sw.js` (`hp78`), `README.md`.

---

# v43z79 — Dashboard HP siswa, Hasil Ujian, dan Hasil Survei sangat elegan dan mewah

- **Dashboard HP siswa (Beranda):** banner sapaan bernuansa navy dengan cahaya dan garis emas, label serta judul bergradasi putih-emas, foto profil bercincin emas, tombol "Mulai Simulasi" emas dan tombol lain kaca. Kartu ringkasan punya garis aksen warna di atas, cahaya lembut di sudut, dan ikon bercincin; kartu ke-5 (Peringkat Kelas) kini melebar penuh agar tidak sendirian. Panel diberi aksen emas dan penanda berlian di judul. Tab bar bawah: penanda menu aktif berwarna navy dengan ikon emas.
- **Hasil Ujian:** kartu berpendar emas lembut, medali ikon bercincin emas, label "Hasil Ujian" berhias garis, cincin skor lebih besar dengan lingkaran nilai putih, pesan guru dalam kotak krem berbingkai emas, tombol "Kembali ke Beranda" emas dan tombol lain outline navy. Warna kategori nilai (kurang / memadai / baik / istimewa) tetap tampil seperti sebelumnya.
- **Hasil Survei (setelah survei terkirim):** banner "Survei terkirim" navy-emas, Nilai Kesungguhan dalam lingkaran bercincin, Nilai Survei Karakter dalam pita navy dengan angka emas, kartu dimensi dengan bar lebih halus.
- **Tidak diubah:** halaman soal simulasi dan soal survei, menu siswa lain (grafik, riwayat, peringkat, analisis, profil), seluruh portal guru, serta isi dan fungsi semua halaman. Perubahan satu baris di `portal-siswa.js` hanya menambahkan kelas `sw-dash` pada Beranda agar gaya tidak merembet ke menu lain.
- File berubah: `mobile.css` (v16), `portal-siswa.js` (v9), `index.html`, `sw.js` (`hp77`), `README.md`.

---

# v43z78 — Banner pembuka tiap menu guru sangat elegan dan mewah

- 14 menu kini dibuka dengan banner bergaya sama seperti dashboard: latar gelap bergradasi mengikuti warna tema + pola garis halus, cahaya emas, garis tepi dan garis dasar emas, kilau menyapu pelan (mati bila "kurangi gerakan"), judul bergradasi putih-emas bergaris emas, kata kunci pada keterangan berwarna emas muda, dan medali emas berikon sesuai menu di sisi kanan. Menu: Bank Soal, Kelola Ujian, Rekap Nilai, Rekap Keikutsertaan, Hasil Survei (versi tosca), Hasil Literasi & Numerasi, Analisis Soal, Analisis Materi, Perkembangan Siswa, Log Pelanggaran, Pemantauan Ujian, Data Siswa, Status Login, Pengaturan.
- Yang tidak diubah: isi dan fungsi menu, tombol, filter, tabel, panel, Dashboard, Leaderboard, dan Leaderboard Survei (sudah punya banner sendiri). Emoji di judul Analisis Soal, Pemantauan Ujian, dan Status Login diganti ikon pada medali agar judul bergradasi tampil bersih.
- File berubah: `style.css` (v68), `index.html`, `sw.js` (`hp76`), `README.md`.

---

# v43z77 — Dashboard guru sangat elegan dan mewah

- Hero sambutan: latar gelap bergradasi mengikuti warna tema + pola garis halus, cahaya emas, garis tepi emas tipis, kilau menyapu pelan (mati bila "kurangi gerakan"), avatar bercincin emas, tanggal bergaya kapsul kaca, judul bergradasi putih-emas, tombol utama emas dan tombol lain kaca.
- Kartu ringkasan: garis aksen atas, cahaya lembut di sudut, ikon bercincin putih, angka berwarna selaras, terangkat saat disentuh. Panel grafik & Ujian terbaru: tepi halus, aksen emas, penanda berlian di judul. Chip mode berwarna emas.
- Semua aturan dibatasi di `#tab-dashboard`; menu lain tidak terpengaruh. Isi/fungsi dashboard tidak diubah. File berubah: `style.css` (v67), `index.html`, `sw.js` (`hp75`), `README.md`.

---

# v43z76 — Judul Leaderboard & Leaderboard Survei sangat elegan dan mewah

- Hero baru: latar gelap bergradasi dengan pola garis halus, cahaya emas di sisi kanan, garis tepi emas tipis, kilau cahaya menyapu pelan (mati bila perangkat memilih "kurangi gerakan"), garis emas di dasar.
- Judul besar bergradasi putih-emas dengan garis emas pendek di bawahnya; label atas bergaya spasi lebar dengan garis dekoratif; ikon piala kini medali emas bulat di sisi kanan (memperbaiki ikon yang sebelumnya ikut mengisi baris di sisi kiri dan membuat banner terlalu tinggi).
- Leaderboard Survei memakai versi tosca-mint dengan medali putih-mint dan ikon papan centang sebagai pembeda.
- Tampilan HP disesuaikan. File berubah: `leaderboard.js` (v9), `leaderboard-survei.js` (v6), `index.html`, `sw.js` (`hp74`), `README.md`.

---

# v43z75 — Kilau cahaya juara 2 & 3 (Leaderboard & Leaderboard Survei)

- Juara 2 dan 3 kini punya siluet cahaya seperti juara 1, tiap peringkat berbeda: **emas** menyapu diagonal kiri ke kanan (5,5 dtk); **perak** menyapu kanan ke kiri dengan cahaya kebiruan (7,5 dtk, jeda 1,6 dtk); **perunggu** menyapu dari bawah ke atas dengan cahaya hangat (6,5 dtk, jeda 3,2 dtk). Jeda dibuat berbeda agar kilau bergantian, tidak serempak. Mati otomatis bila perangkat memilih "kurangi gerakan".
- File berubah: `leaderboard.js` (v8), `index.html`, `sw.js` (`hp73`), `README.md`.

---

# v43z74 — Perataan teks butir survei (hanging indent)

- Pada Detail Jawaban Survei (layar dan Cetak/PDF), teks butir yang turun ke baris kedua (mis. kata "dipahami") kini sejajar lurus dengan awal teks di atasnya, tidak lagi masuk ke bawah lencana nomor. Lebar lencana nomor dibuat seragam, dan baris keterangan (kode · dimensi) ikut sejajar. Berlaku juga di bagian "Butir dengan skor rendah", daftar per dimensi, dan dokumen PDF Detail Survei (per kelas / semua siswa).
- Menu lain sudah diperiksa: opsi jawaban di Detail Jawaban (layar memakai flex, cetak memakai kolom sejajar) dan kartu soal Hasil Literasi & Numerasi sudah rapi, jadi tidak diubah.
- File berubah: `survei.js` (v34), `index.html`, `sw.js` (`hp72`), `README.md`.

---

# v43z73 — Leaderboard & Leaderboard Survei: sentuhan mewah

- Podium logam emas/perak/perunggu lebih dalam, cincin foto berwarna per peringkat, kilau emas bergerak halus di juara 1 (mati otomatis bila perangkat memilih "kurangi gerakan"), kartu terangkat saat kursor menyentuh, lencana medali lebih besar, kotak nilai bergaya kaca.
- Hero berkilau halus, kartu ringkasan bergradasi, header tabel dan lencana peringkat bergaya logam, baris Top 3 bergradasi.
- Semua aturan dibatasi di dalam `.lb-root` (dua leaderboard saja); menu lain tidak terpengaruh. File berubah: `leaderboard.js` (v7), `leaderboard-survei.js` (v5), `index.html`, `sw.js` (`hp71`), `README.md`.

---

# v43z72 — Perbaikan lencana podium terpotong (Leaderboard & Leaderboard Survei)

- Lencana mahkota/medali di atas foto profil terpotong karena kartu podium memakai `overflow: hidden`; kini dihapus dan ruang atas podium ditambah. File berubah: `leaderboard.js` (v6), `index.html`, `sw.js` (`hp70`), `README.md`.

---

# v43z71 — Tampilan Leaderboard & Leaderboard Survei lebih elegan dan berbeda

- **Podium:** kartu peringkat 2 kini perak-baja yang lebih tegas (tidak lagi menyatu dengan latar) dengan garis tepi dan cincin halus; peringkat 1 emas dan peringkat 3 perunggu diberi kilau, bayangan berwarna, dan garis tepi. Area podium diberi latar lembut agar kartu tampak timbul.
- **Pembeda:** Leaderboard tes tetap memakai warna tema (biru) dengan ikon piala; Leaderboard Survei memakai aksen hijau tosca tetap (hero, chip aktif, garis kartu ringkasan, garis header tabel, catatan) dengan ikon papan centang.
- **Tabel:** baris peringkat 2 lebih terlihat, penanda warna di sisi kiri untuk Top 3, sorotan baris saat kursor mengarah memakai warna aksen.
- Struktur, urutan kolom, Excel, dan cetak/PDF tidak diubah. File berubah: `leaderboard.js` (v5), `leaderboard-survei.js` (v4), `index.html`, `sw.js` (`hp69`), `README.md`.

---

# v43z70 — Leaderboard & Leaderboard Survei: podium memakai foto/karakter siswa + penanganan foto gagal dimuat

- **Gagal memuat data foto:** dicoba ulang otomatis 2x; bila tetap gagal podium memakai inisial dan guru diberi pemberitahuan satu kali (tombol Segarkan mencoba lagi). Foto yang rusak/gagal tampil per siswa otomatis kembali ke inisial. Bila data foto sudah ada, Segarkan tidak menunda tampilan dan podium diperbarui sendiri bila ada foto berubah.
- File berubah: `leaderboard.js` (v4), `leaderboard-survei.js` (v3), `index.html`, `sw.js` (`hp68`), `README.md`.

---

# v43z69 — Leaderboard: podium Top 3 memakai foto profil / karakter pilihan siswa

- **Podium Top 3 (Leaderboard & Leaderboard Survei)** tidak lagi menampilkan inisial (mis. PC, KD, PD). Lingkaran avatar kini memakai **foto profil** siswa, atau **karakter lucu pilihan siswa** (lengkap dengan latar dan gerakannya), atau **karakter bawaan** yang sama persis dengan yang tampil di akun siswa bila belum memilih.
- **Tanpa perubahan `Code.gs`:** data diambil lewat aksi yang sudah ada (`getDaftarSiswa`), dimuat paralel dengan data nilai. Bila gagal dimuat, podium tetap menampilkan inisial seperti sebelumnya. Muat ulang berikutnya tidak menunda tampilan; podium diperbarui sendiri bila ada foto yang berubah.
- Tabel peringkat, kartu ringkasan, Excel, dan cetak/PDF **tidak diubah**.
- File berubah: `leaderboard.js` (v3), `leaderboard-survei.js` (v2), `index.html`, `sw.js` (`hp67`), `README.md`. Cukup unggah berkas klien; `foto-profil.js` harus tetap ada.

---

# v43z68 — Keamanan akses siswa & sandi guru, PDF/ZIP per kelas lebih cepat, tabel sub materi, Kelompok Remedial, opsi "abaikan pengisian perlu dicek" di Hasil Survei

**Urutan kerja mengikuti tingkat kepentingan: keamanan dulu, lalu fitur.**

- **Keamanan akses siswa (`Code.gs`).** Sebelumnya `getAnalisisMateri` / `getDetailJawaban` / `getPortalSiswa` dengan `siswaId` hanya memercayai `siswaId` kiriman pemanggil, jadi siapa pun yang tahu id siswa bisa membaca riwayat & jawaban siswa lain. Sekarang login siswa mengembalikan `tokenSiswa` (acak, di CacheService, 6 jam, diperpanjang saat dipakai dan saat ping) yang terikat ke satu siswa. Ketiga aksi itu menolak permintaan tanpa token sah, dan `siswaId` dipaksa sama dengan pemilik token. Aksi ujian (mulai, simpan jawaban, kumpul) sengaja TIDAK dijaga supaya ujian yang sedang berjalan tidak terputus.
- **Sandi guru terenkripsi.** Disimpan sebagai `sha256$<garam>$<hash>` (garam acak per akun). Akun lama yang masih polos tetap bisa login dan otomatis diubah saat login berhasil; ganti password di Pengaturan Akun juga menyimpan bentuk terenkripsi. Tidak ada langkah manual.
- **Sandi SISWA tetap polos — disengaja.** Guru memang perlu melihat/mencetak sandi siswa untuk dibagikan (Data Siswa dan impor siswa). Mengenkripsinya berarti mengubah alur itu (mis. tombol "Reset sandi" yang menampilkan sandi baru sekali saja). Itu perubahan alur, bukan sekadar perbaikan, jadi belum dikerjakan. Selama belum: batasi siapa yang memegang akun guru dan akses ke Google Sheets.
- **Konfirmasi kerahasiaan sebelum dokumen survei dibuat** (`survei.js` v33): kotak konfirmasi "RAHASIA — hanya untuk guru BK / wali kelas" muncul sebelum PDF Detail Survei (per kelas, semua siswa, dan satu siswa). Unduh Excel survei Sulingjar juga meminta konfirmasi yang sama (berisi jawaban per butir, termasuk butir pengalaman tidak aman).
- **Hasil Survei: kotak centang "Abaikan pengisian 'perlu dicek' pada rata-rata."** Bila dicentang, rata-rata dimensi, sub-indikator, butir terendah, evaluasi, tabel per kelas, baris rata-rata Excel, dan tabel rata-rata di PDF tidak menghitung pengisian yang ditandai perlu dicek; jumlah yang diabaikan ditampilkan. Daftar siswa dan halaman detail tetap menampilkan SEMUA siswa (dengan tanda), supaya guru BK tidak kehilangan siswa. Bila semua pengisian ditandai, rata-rata tetap memakai seluruhnya dan ada catatan. Bawaan: mati (tampilan lama tidak berubah).
- **PDF/ZIP per kelas lebih cepat (`hasil-tes.js` v3).** Aksi baru `getDetailJawabanBanyak` (khusus guru, maks. 25 sesi/permintaan) membaca Bank Soal & Ujian sekali dan mengambil sesi sekaligus; aplikasi meminta 10 siswa per permintaan, 3 permintaan paralel. Bila `Code.gs` belum di-deploy ulang, aplikasi otomatis kembali ke satu siswa per permintaan (lebih lambat, tetap jalan).
- **Tombol ZIP per siswa (kelas / semua).** Membuat satu PDF per siswa lalu membungkusnya dalam satu ZIP (nama berkas "Kelas - Nama.pdf"), mudah dibagikan lewat WhatsApp. PDF dibuat di browser dengan html2pdf & JSZip (dimuat dari cdnjs saat pertama dipakai, perlu internet). Keterbatasan: halaman berupa gambar (teks tidak bisa diseleksi) dan gambar soal dari server yang melarang pemakaian lintas situs bisa tidak ikut. Untuk PDF dengan teks yang bisa diseleksi dan semua gambar, tetap pakai tombol "PDF Detail" (dialog Cetak).
- **Tabel "Rata-rata per sub materi"** di Hasil Literasi & Numerasi (layar dan halaman 1 PDF): materi → sub materi, jumlah soal, rata-rata semua dan per kelas, jumlah siswa kurang, plus daftar lima sub materi paling lemah. Hanya tampil bila soal memakai Topik + Subkategori yang berbeda.
- **Tombol "Kelompok Remedial".** Per kelas: (A) daftar siswa remedial (< 60%) per materi, (B) kelompok belajar — tiap siswa masuk satu kelompok sesuai materi terlemahnya, dibagi rata (maks. 3–8 per kelompok), dengan pilihan tutor sebaya (siswa kelas yang sama yang sudah ≥ 80% pada materi itu). Bisa dicetak / disimpan PDF (ada kolom paraf).
- **Perbaikan kecil:** lencana persen (`ht-chip`) di jendela Detail Hasil sebelumnya tidak punya gaya dasar (hanya warna) sehingga tampil polos; kini sama dengan di tabel.
- **LANGKAH WAJIB (urutan penting):** (1) tempel `Code.gs` baru lalu **Deploy → Kelola deployment → Versi baru**; (2) unggah berkas klien; (3) **semua siswa yang sedang login diminta login ulang** satu kali (sesi lama belum punya `tokenSiswa`; aplikasi mengembalikan ke layar login otomatis); guru tidak perlu apa pun. Login guru pertama setelah deploy mengubah sandi guru ke bentuk terenkripsi.
- **Diuji:** sintaks semua berkas; simulasi (tanpa server asli) logika token siswa/guru (13 skenario: tanpa token, token palsu, token siswa lain, token siswa dipakai sebagai token guru, dst.), pembuatan & pencocokan hash sandi (termasuk sandi lama yang masih polos), serta alur `hasil-tes.js` dan `survei.js` pada DOM tiruan dengan data sintetis (tabel sub materi, kelompok remedial, PDF massal lewat aksi batch & cadangan satu-satu, opsi abaikan pengisian, dialog konfirmasi). **BELUM diuji di browser sungguhan dengan data asli**: tampilan rumus/gambar/nomor halaman di PDF, hasil ZIP, dan Apps Script yang sesungguhnya.
- **Belum ditangani:** sandi siswa polos (lihat di atas); tidak ada pembatasan percobaan login; `getDetailJawaban` (satu sesi) mode guru belum memeriksa bahwa ujian milik guru itu (aksi massal sudah).
- File berubah: `Code.gs`, `app.js` (v88), `hasil-tes.js` (v3), `survei.js` (v33), `index.html`, `sw.js` (`hp64`), `README.md`.

---

# v43z67 — Menu baru "Hasil Literasi & Numerasi" + PDF detail survei per kelas / semua siswa

- **Menu baru (Portal Guru) "Hasil Literasi & Numerasi"** (`hasil-tes.js`, v1), setara Hasil Survei: pilih ujian -> tabel siswa dengan nilai, kategori, benar/salah/kosong, **penguasaan tiap materi (Topik)**, kolom **materi yang kurang** dan **materi yang sudah baik**, kartu rata-rata materi, evaluasi materi lemah kelas, rata-rata per kelas. Filter kelas, cari nama, "ada materi kurang". Ambang: < 60% kurang, 60-79% cukup, >= 80% baik.
- **Detail jawaban per siswa** (klik nama / tombol Detail): materi kurang & baik, lalu soal dikelompokkan per materi (yang salah saja atau semua), Sebelumnya/Berikutnya.
- **PDF:** *PDF Siswa Ini* (di jendela detail), *PDF Detail (per kelas)*, *PDF Detail (semua siswa)* — halaman 1 daftar + rata-rata materi, lalu tiap siswa di halaman baru. Pilihan isi: soal yang belum benar saja (hemat) atau semua soal. Memakai dialog Cetak -> Simpan sebagai PDF (rumus & gambar soal ikut). Ada juga **Unduh Excel**.
- **Hasil Survei:** tombol baru **PDF Detail Survei (per kelas)** dan **(semua siswa)** (`survei.js` v29): daftar + rata-rata dimensi, lalu tiap siswa satu bagian (ringkasan guru BK + jawaban per dimensi & butir). Berlabel RAHASIA.
- **Perbaikan bug:** `app.js` `_htmlLembarSiswa_` memakai variabel `r` yang tidak ada (seharusnya `rekap`) sehingga cetak detail siswa di Rekap Nilai bisa galat.
- **Tata letak detail jawaban survei dirapikan** (`survei.js` v30): butir tampil sebagai baris rapi (pernyataan + nama dimensi di kiri, jawaban + chip skor di kanan, warna hijau/kuning/merah), kotak "pengalaman tidak aman" lebih jelas, judul bagian memakai garis dan jumlah butir, jarak dan kartu dimensi lebih lega, tampilan HP satu kolom, dan butir tidak terpotong antar halaman saat dicetak.
- **Nomor & sub-indikator:** survei (`survei.js` v31) — tiap butir diberi lencana nomor urut, keterangan kode butir · dimensi · indikator (kolom kode bila diisi), tanda pernyataan negatif, dan rentang nomor butir pada judul tiap dimensi. Hasil Literasi & Numerasi (`hasil-tes.js` v2) — judul tiap materi memuat sub materi (Subkategori bila Topik juga diisi) dan nomor soal; tabel materi pada PDF punya kolom "No. soal belum benar".
- **Sub-indikator survei** (`survei.js` v32): 72 butir bawaan (Survei Karakter 36, Sulingjar 36) kini punya nama sub-indikator (mis. Perundungan, Kekerasan fisik, Hukuman oleh guru, Kejujuran, Ketekunan, Literasi digital). Ditampilkan di keterangan tiap butir, tabel "Nilai per sub-indikator" pada tiap dimensi (detail siswa), bagian "Sub-indikator yang perlu ditingkatkan" di Ringkasan Guru BK, panel "Rata-rata per sub-indikator" di Hasil Survei (semua siswa + per kelas), halaman 1 PDF Detail Survei, dan kolom baru di Excel (beserta baris rata-rata). Nama hanya dipakai bila id DAN teks butir sama dengan bawaan; set khusus hasil impor Word memakai kolom kode butir.
- `Code.gs` TIDAK berubah (memakai `getAnalisisMateri` dengan ujianId dan `getDetailJawaban`). Unggah: `hasil-tes.js` (baru), `survei.js` (v32), `app.js`, `index.html`, `sw.js` (`hp63`), `README.md`.

---

# v43z62 — Tampilan tabel Hasil Survei (desktop & HP) + kolom nama menempel di tabel lebar

- **Masalah:** tabel Hasil Survei (guru) memakai kelas `table-wrap` / `data-table` yang belum punya CSS sama sekali, sehingga seluruh halaman ikut bergeser ke samping, nama siswa terpotong, judul dimensi dipotong ("satua…", "gen…"), dan kolom Catatan / Detail menumpuk.
- **Desktop (`survei.js` v28):** tabel kini berada di kotak yang bisa digeser sendiri (halaman tidak ikut bergeser), judul kolom tampil lengkap, kolom **No & Nama menempel** di kiri saat digeser, sel rata tengah, waktu tidak terpecah, kolom aksi (Perhatian BK + Detail) rapi. Berlaku juga untuk tabel "Rata-rata nilai survei per kelas".
- **HP (layar <= 640 px):** tiap siswa tampil sebagai **kartu** (nama di atas, lalu pasangan label-nilai, tombol aksi di bawah). Label diambil otomatis dari judul kolom.
- **Halaman lain:** pada layar <= 900 px, kolom **Nama** ikut menempel saat tabel digeser di Analisis Materi (`analisis-materi.js` v7), Perkembangan Siswa (`perkembangan.js` v3), dan Leaderboard / Leaderboard Survei (`leaderboard.js` v2). Tampilan desktop tabel-tabel itu tidak berubah.
- Isi, angka, dan perilaku tabel TIDAK berubah; hanya tampilan. `Code.gs` tidak berubah.
- Unggah: `survei.js`, `analisis-materi.js`, `perkembangan.js`, `leaderboard.js`, `index.html`, `sw.js` (`hp59`), `README.md`.

---

# v43z61 — Analisis Materi: pengisian survei "perlu dicek" kini ditandai & bisa diabaikan

- **Masalah:** pengisian Survei Karakter / Sulingjar yang ditandai *perlu dicek* (terlalu cepat, jawaban seragam, atau bertentangan) ikut dihitung penuh di rata-rata kelas tanpa penanda apa pun, dan bila satu survei diisi berulang, yang dipilih adalah nilai tertinggi, bukan yang kualitasnya baik.
- **Pemilihan pengisian (`analisis-materi.js` v6):** bila ada beberapa pengisian untuk satu survei, pengisian yang kualitasnya baik didahulukan, baru nilai tertinggi.
- **Penanda:** tanda ⚠ pada nama siswa (Per Siswa), pada daftar siswa kurang (Per Materi), dan ⚠n pada sel serta ringkasan kelas (Per Kelas); ada pula catatan "x dari y pengisian ditandai perlu dicek" di atas tabel.
- **Pilihan "Abaikan pengisian survei perlu dicek"** (filter Analisis Materi, bawaan MATI): mengeluarkan pengisian bermasalah dari semua tampilan, Excel, dan cetak. Jumlah yang diabaikan tetap ditampilkan.
- **PDF Rekap Topik (`laporan-pdf.js` v3):** ada kotak centang sendiri "Abaikan pengisian perlu dicek" (mengikuti pilihan halaman sebagai nilai awal, tidak mengubah tampilan halaman); PDF memuat catatan jumlah pengisian bermasalah, tanda * pada nama siswa, dan "[pengisian perlu dicek]" pada rincian per siswa.
- **Excel:** kolom baru *Pengisian Survei Perlu Dicek* (Per Siswa) dan *Siswa Perlu Dicek* (Per Materi, Per Kelas).
- **Laporan PDF per siswa tidak berubah:** selalu memakai data lengkap siswa itu, apa pun pilihan abaikan.
- `Code.gs` TIDAK berubah. Unggah `analisis-materi.js` (v6), `laporan-pdf.js` (v3), `index.html`, `sw.js` (`hp58`), `README.md`.

---

# v43z60 — Analisis Materi: tampilan PER KELAS, kolom "materi yang sudah baik", dan PDF Rekap Topik

- **Tampilan "Per Kelas"** (Analisis Materi): untuk tiap jenis (Literasi, Numerasi, Survei Karakter, Sulingjar) ada matriks materi x kelas berwarna (merah = perlu diperkuat, kuning = cukup/sedang, hijau = baik) berikut jumlah siswa yang kurang, plus kartu ringkasan tiap kelas: materi lemah dan materi kuat.
- **Per Siswa:** kolom baru **Materi yang sudah baik** di samping Materi yang kurang.
- **PDF Rekap Topik** (tombol baru di Analisis Materi, `laporan-pdf.js` v2): pilih kelas dan jenis, lalu isi PDF = perbandingan antar kelas, ringkasan tiap kelas (materi lemah + nama siswa yang kurang, materi kuat), dan rincian per siswa (kurang & baik per materi). PDF vektor, ukuran kecil, untuk guru.
- **Excel:** ditambah sheet **Per Kelas**.
- `Code.gs` TIDAK berubah. Unggah `analisis-materi.js` (v5), `laporan-pdf.js` (v2), `index.html`, `sw.js` (`hp57`), `README.md`.

---

# v43z59 — Perbaikan detail survei: bisa di-scroll + tombol aksi terlihat, daftar "pengalaman tidak aman" benar, warna Hijau/Kuning/Merah

- **Jendela detail survei** kini punya area isi yang bisa di-scroll; tombol Sebelumnya/Berikutnya, Cetak/PDF, dan Tutup selalu terlihat di bawah (`style.css` v66).
- **Bug:** daftar "pengalaman tidak aman" memakai nomor butir tetap S11–S18, padahal set khusus hasil impor Word bernomor lain, sehingga butir biasa ikut terdaftar (juga memengaruhi badge "Perlu tindak lanjut"). Kini butir diambil dari set yang dipakai (skala Pengalaman + arah negatif).
- **Warna jawaban per butir:** hijau = baik (skor 3–4), kuning = perlu perhatian (skor 2), merah = sangat perlu perhatian (skor 1), lengkap dengan legenda.
- File berubah: `survei.js` (v27), `style.css` (v66), `index.html`, `sw.js` (`hp56`), `README.md`. `Code.gs` tidak berubah.

---

# v43z58 — Data Siswa: filter & pengelompokan status login · Hasil Survei: detail jawaban per siswa untuk guru BK

- **Data Siswa (`app.js` v87, `index.html`):** status login kini 3 tingkat — 🟢 Sedang login (ping < 15 menit), 🟡 Login tidak aktif (perangkat tercatat tapi > 15 menit tanpa aktivitas), ⚪ Belum login / sudah keluar. Ada **filter Status Login**, pilihan **Kelompokkan** (status login / kelas / kelas lalu status), dan ringkasan jumlah di atas tabel. Berjalan bersama Filter Kelas, pencarian, dan filter diblokir.
- **Hasil Survei (`survei.js` v26):** kolom **Detail Jawaban** + nama siswa bisa diklik → jendela detail berisi *Ringkasan untuk Guru BK* (pengalaman tidak aman Sulingjar, dimensi < 50 dan sedang, butir skor 1–2), lalu jawaban lengkap **per dimensi dan per butir**. Ada tombol Sebelumnya/Berikutnya, Cetak/PDF (berlabel rahasia), dan filter **⚠ Perlu perhatian BK**.
- **`Code.gs` TIDAK berubah** (memakai `getDaftarSiswa` & `getRekapSurvei` yang sudah ada) → tidak perlu deploy ulang Apps Script. Cukup unggah `app.js`, `survei.js`, `index.html`, `sw.js`.
- File berubah: `app.js` (v87), `survei.js` (v26), `index.html`, `sw.js` (cache `hp55`), `README.md`.

---

# v43z57 — Nama "Guru Pengajar" tampil lagi di layar ujian HP + pop up "Mengirim ..." saat kirim Survei Karakter / Sulingjar

- **Masalah 1:** di HP, tulisan *Guru Pengajar · nama guru* tidak terlihat. **Penyebab:** sejak v43z51 tulisan itu ditaruh di belakang bilah tombol navigasi bawah (z-index 1) padahal bilah punya latar putih 97% (z-index 70), jadi seluruh tulisan tertutup.
- **Perbaikan 1 (`mobile.css` v15, layar ≤ 640px):** tulisan dipindah ke pita kosong TEPAT DI ATAS bilah tombol (`bottom: 74px + area aman`, z-index 60), tidak menimpa tombol maupun soal. Tulisan hilang hanya jika `window.CBT_WATERMARK = ''` di `config.js` Anda.
- **Masalah 2:** saat siswa menekan SELESAI SURVEI (Survei Karakter / Sulingjar), hanya tulisan tombol yang berubah menjadi "Mengirim..." tanpa pop up seperti pengiriman jawaban ujian. Di laptop jeda pengiriman terasa seperti aplikasi macet.
- **Perbaikan 2 (`survei.js` v25):** layar pop up yang sama dengan pengiriman ujian (`#overlay-kirim`) kini tampil: **"Mengirim Survei Karakter..." / "Mengirim Sulingjar..."**, berubah menjadi "Koneksi bermasalah ... mencoba mengirim ulang" bila gagal sementara, lalu "Terkirim" sebentar sebelum halaman berikutnya. Bila semua percobaan gagal, pop up ditutup dan pesan galat + tombol SELESAI SURVEI muncul lagi seperti sebelumnya. Logika kirim (4 percobaan) tidak diubah.
- File berubah: `mobile.css` (v15), `survei.js` (v25), `index.html`, `sw.js` (cache `hp50`), `README.md`.

---

# v43z56 — KEAMANAN: aksi guru di server kini wajib token (kunci jawaban & password siswa tidak lagi bisa diambil tanpa login guru)

- **Masalah:** server (`Code.gs`) menjalankan aksi guru hanya dengan `guruId` tanpa bukti bahwa pemanggilnya guru. Karena URL Web App ada di `config.js` (terbaca browser siapa pun), siswa yang tahu cara mengirim permintaan bisa memanggil `getBankSoal` (memuat `kunci_json` = kunci jawaban), `getDaftarSiswa` (username + password semua siswa), `getDaftarUjian` (token ujian), serta `hapusSiswa`, `hapusKelas`, `hapusNilaiSiswa`, dst.
- **Perbaikan:**
  1. Login guru mengembalikan **token acak 64 karakter** (`tokenGuru`), disimpan di CacheService, berlaku 6 jam dan **diperpanjang setiap dipakai**.
  2. 45 aksi guru (daftar `AKSI_GURU_` di `Code.gs`) ditolak bila tanpa token yang sah. `getAnalisisMateri` dan `getDetailJawaban` dijaga hanya bila dipanggil sebagai guru (tanpa `siswaId`), jadi fitur siswa tidak berubah.
  3. `guruId` yang dikirim harus sama dengan pemilik token (tidak bisa menyamar sebagai guru lain).
  4. `app.js`: fungsi `api()` menyertakan `tokenGuru` otomatis. Bila server menjawab `authExpired`, aplikasi menampilkan "Sesi guru berakhir" lalu kembali ke layar login.
- **LANGKAH WAJIB SETELAH UNGGAH (urutan penting):**
  1. Salin isi `Code.gs` baru ke editor Apps Script, lalu **Deploy → Kelola deployment → Edit (ikon pensil) → Versi: Versi baru → Deploy**. URL tetap sama. Tanpa langkah ini perbaikan tidak aktif.
  2. Unggah berkas klien (`app.js`, `index.html`, `sw.js`, dan lainnya).
  3. **Semua guru login ulang** (sesi lama tidak punya token; aplikasi akan meminta login ulang otomatis).
- **Yang TIDAK berubah:** alur siswa (login, ujian, simpan jawaban, portal, survei, foto profil). Mode Lokal (tanpa server) tidak terpengaruh.
- **Diuji (simulasi, bukan server asli):** 45 aksi guru ditolak tanpa token; token palsu, salah format, dan kedaluwarsa ditolak; guruId palsu ditolak; 12 aksi siswa/publik tetap terbuka; token sah diteruskan ke handler.
- **Belum ditangani (saran berikutnya):** password masih tersimpan polos di Sheets; `getAnalisisMateri` dengan `siswaId` belum memeriksa kepemilikan; tidak ada pembatasan percobaan login.
- File berubah: `Code.gs`, `app.js` (v86), `index.html`, `sw.js` (cache `hp49`), `README.md`.

---

# v43z55 — Tombol Kembali HP: penutup "Ketuk layar" + layar tak dikenal kembali ke Beranda

- **Celah yang ditutup:** setelah sesi siswa dipulihkan dan belum ada sentuhan sama sekali, penjaga riwayat belum terpasang sehingga Kembali pertama masih bisa keluar aplikasi.
- **Perbaikan (`tombol-kembali.js` v3):**
  1. Di layar sentuh, selama belum ada sentuhan muncul penutup **"Ketuk layar untuk melanjutkan"**. Satu ketukan memasang penjaga lalu penutup hilang. Tidak muncul di laptop/PC, halaman ujian, dan survei.
  2. Pada layar yang tidak dikenali modul ini, Kembali sekarang mengarah ke Beranda (sebelumnya tidak melakukan apa-apa).
- Aturan lain tidak berubah.
- File berubah: `tombol-kembali.js` (v3), `index.html`, `sw.js` (cache `hp48`), `README.md`.

---

# v43z54 — Tombol Kembali HP: penjaga riwayat diperkuat (Kembali di Beranda tidak lagi langsung keluar)

- **Masalah:** di HP, menekan Kembali saat di Beranda kadang langsung keluar tanpa pop up "Yakin Anda akan keluar?".
- **Penyebab yang dicakup:** Chrome HP melewati entri riwayat yang dibuat oleh halaman yang belum pernah disentuh pengguna. Bila sesi siswa dipulihkan (aplikasi dibuka ulang / tab dipulihkan) penjaga dibuat tanpa sentuhan, sehingga entri awal dilewati dan Kembali pertama langsung keluar.
- **Perbaikan (`tombol-kembali.js` v2):**
  1. Penjaga baru dipasang setelah **sentuhan/ketukan pertama** (bila belum ada sentuhan, ditunda otomatis).
  2. Bila halaman dimuat tepat di entri dasar dengan sesi siswa masih ada (aplikasi dipulihkan browser setelah Kembali), pop up "Yakin Anda akan keluar?" langsung ditampilkan.
- Aturan lain tidak berubah (Kembali sekali = halaman sebelumnya; ujian, survei, unggah bukti tetap dikecualikan).
- Diuji di Chromium (tampilan HP): login normal lalu Kembali di Beranda, sesi dipulihkan tanpa sentuhan lalu ketuk lalu Kembali, dimuat di entri dasar, ujian/survei, Ya Keluar.
- File berubah: `tombol-kembali.js` (v2), `index.html`, `sw.js` (cache `hp47`), `README.md`.

---

# v43z53 — Warna tombol navigasi layar ujian (HP) sama dengan TKA asli

- **Masalah:** di HP tombol bawah layar ujian memakai gradasi (merah agak pucat, kuning krem pucat).
- **Perbaikan (`mobile.css` v14, layar ≤ 640px):** warna solid seperti TKA asli — **Soal sebelumnya = merah `#dc3545`**, **Ragu-ragu = kuning terang `#ffc107`** (saat dicentang tetap kuning, kotak hitam terisi + garis tepi), **Soal berikutnya = biru `#0d6efd`**; tombol **Selesai** tetap hijau. Efek timbul (sisi bawah lebih gelap, turun 2px saat ditekan) dipertahankan. Tampilan laptop/tablet sudah memakai warna ini dan tidak berubah; halaman survei tidak berubah.
- File berubah: `mobile.css` (v14), `index.html`, `sw.js` (cache `hp46`), `README.md`.

---

# v43z52 — Tombol Kembali HP (portal siswa) + tombol "Kembali ke Beranda" di halaman Profil

- **Halaman Profil Saya:** kini ada tombol **Kembali ke Beranda** di bagian atas (di HP selebar kartu, biru & timbul).
- **Tombol Kembali HP / browser** (berkas baru `tombol-kembali.js`), hanya untuk akun siswa:
  1. Tekan **sekali** = pindah ke **halaman sebelumnya** di dalam aplikasi (bukan keluar aplikasi). Urutannya mengikuti halaman yang dibuka, mis. Beranda → Grafik → Riwayat → Profil; tekan Kembali tiga kali = Riwayat, Grafik, Beranda.
  2. Bila sudah di **Beranda** (tidak ada halaman sebelumnya) dan Kembali ditekan lagi → muncul pop up **"Yakin Anda akan keluar?"** (*Tetap di Aplikasi* / *Ya, Keluar*). *Ya, Keluar* = keluar dari akun (sama dengan menu Keluar) lalu layar login; Kembali sekali lagi di layar login = keluar dari aplikasi seperti biasa.
  3. Layar token → kembali ke halaman portal terakhir; konfirmasi tes → layar token; detail jawaban → hasil/riwayat; hasil → Beranda. Bila ada pop up / menu pengguna / jendela foto profil terbuka, Kembali menutupnya lebih dulu.
- **TIDAK berlaku di halaman ujian, survei, dan unggah bukti:** di sana kunci ujian lama (`kunci-ujian.js`, `BuktiUI`) tetap berjalan persis seperti sebelumnya.
- **Cara kerja:** riwayat browser hanya diberi 2 entri (dasar + penjaga) dan dipasang ulang tiap Kembali ditekan, jadi riwayat tidak menumpuk dan siswa tidak bisa keluar tanpa konfirmasi. Pop up bisa dimatikan dengan `TombolKembali.KONFIRMASI_KELUAR = false` (di akhir berkas `tombol-kembali.js`).
- Diuji di Chromium (tampilan HP 390 px): urutan Kembali berlapis, pop up, tombol Profil, jalur token, ujian (kunci ujian asli), survei, kembali ke Beranda setelah ujian, dan Ya, Keluar.
- File berubah: `tombol-kembali.js` (baru), `portal-siswa.js` (v8), `app.js` (v85, hanya akhir `Auth.logout`), `mobile.css` (v13), `index.html`, `sw.js` (cache `hp45`), `README.md`. `Code.gs` TIDAK berubah.

---

# v43z51 — Tulisan "Guru Pengajar" (HP) dipindah ke belakang tombol navigasi bawah (tidak lagi menimpa tombol)

# v43z48 — Portal Siswa: halaman PROFIL SISWA + tombol navigasi soal (HP)
- Baru: menu **Profil Saya** (ikon di pojok kanan atas = menu pengguna; di desktop juga di sidebar). Menampilkan foto/karakter, nama lengkap,
  NISN, jenis kelamin, tempat & tanggal lahir (+ usia), sekolah, kelas, username (bisa disalin), status akun, dan ringkasan belajar.
  Data diambil dari akun siswa yang sudah ada (diisi guru), jadi Code.gs TIDAK perlu diubah. Kolom kosong tampil "Belum diisi".
- Tombol "Soal sebelumnya" di HP kembali merah (sebelumnya tertimpa gradasi putih).
- Sapaan "Halo, ...!" kini memakai nama tengah/belakang (melewati Wayan/Putu/Gede, Made/Kadek, Nyoman/Komang, Ketut, Ni, I, Luh, dst.).
- File berubah: portal-siswa.js, foto-profil.js, mobile.css, index.html, sw.js.

# v43z47 — Detail Jawaban (HP): tombol "Kembali ke Hasil" mencolok & timbul

- **Masalah:** di HP tombol *Kembali ke Hasil* pada halaman Detail Jawaban tampak polos (putih).
- **Penyebab:** gaya biru timbul di `anbk.css` tertimpa aturan tombol umum di `tombol.css` (dimuat paling akhir).
- **Perbaikan (`mobile.css` v10, hanya layar ≤ 640px):** tombol selebar kartu, tinggi 54px, biru bergradasi dengan sisi bawah tebal dan bayangan (timbul), teks putih tebal, ikon panah dalam lingkaran putih. Saat ditekan tombol turun 2px. Diuji pada lebar 360 & 412 px.
- **Tidak berubah:** fungsi tombol, tampilan laptop/tablet, dan isi halaman detail.
- File berubah: `mobile.css` (v10), `index.html`, `sw.js` (cache `hp39`), `README.md`. Sudah termasuk v43z45 (waktu survei) dan v43z46 (header soal HP).

---

# v43z46 — Halaman soal HP: tombol kotak (Daftar Soal) sejajar dengan waktu, tombol dibuat timbul

- **Masalah:** di HP, tombol kotak **Daftar Soal** turun sendirian ke baris kedua di bawah nomor soal sehingga header tidak rapi.
- **Perbaikan (`mobile.css` v9, hanya layar ≤ 640px):** nomor soal, **waktu**, Informasi, Muat Ulang, dan **Daftar Soal** kini satu baris. Judul "Soal nomor N" yang mengalah (mengecil) bila layar sempit, tombol tidak lagi turun baris. Banner *Pelanggaran* tetap di baris sendiri di bawahnya. Diuji pada lebar 412, 360, dan 320 px.
- **Tombol timbul:** tombol ikon & pill waktu memakai gradasi lembut, sisi bawah tebal, dan bayangan; saat ditekan tombol turun 2px (terasa seperti ditekan). Tombol bawah (Sebelumnya, Ragu-ragu, Berikutnya/Selesai) memakai gaya timbul yang sama dengan warna aslinya.
- **Tidak berubah:** fungsi tombol, urutan, layar laptop/tablet, dan halaman survei.
- File berubah: `mobile.css` (v9), `index.html`, `sw.js` (cache `hp38`), `README.md`. Sudah termasuk fitur waktu survei v43z45.

---

# v43z45 — Waktu pengerjaan Survei: diatur guru, terlihat di akun siswa

- **Masalah:** Survei (Karakter & Sulingjar) tidak punya batas/pengaturan waktu pengerjaan.
- **Portal guru (Kelola Ujian > Survei Setelah Ujian):** kolom baru **Waktu pengerjaan survei (menit)**. Isi **0** = tanpa batas waktu (perilaku lama, jadi ujian yang sudah ada tidak berubah). Maksimal 240 menit. Kolom hanya tampil bila survei aktif. Tersimpan per ujian di kolom baru `survei_durasi_menit`.
- **Akun siswa:** di halaman petunjuk tertulis lama waktu dan pill **Waktu Pengerjaan : N menit**. Setelah siswa menekan **MULAI SURVEI**, pill berubah menjadi hitung mundur **Sisa Waktu : HH:MM:SS** (merah di 1 menit terakhir). Bila halaman dimuat ulang, hitung mundur melanjutkan (tidak mulai dari awal).
- **Waktu habis:** jawaban yang sudah diisi terkirim otomatis tanpa peringatan tambahan, dan ditandai **Perlu dicek** di Hasil Survei dengan keterangan "Waktu pengerjaan survei habis (x dari y butir terjawab)". Bila pengiriman gagal (sinyal), siswa bisa menekan SELESAI SURVEI untuk mengirim ulang.
- **Tidak berubah:** semua alur survei, anti-nyontek, Nilai Kesungguhan, hasil & leaderboard tetap seperti sebelumnya. Survei tanpa waktu (0) berjalan persis seperti dulu.
- **Mode Server:** tempel `Code.gs` terbaru lalu deploy versi baru. Kolom `survei_durasi_menit` ditambahkan otomatis oleh mekanisme skema (lihat bagian "Menambah kolom baru"). Tanpa `Code.gs` baru, durasi tidak sampai ke siswa. Mode Lokal langsung berfungsi.
- File berubah: `survei.js` (v24), `app.js` (v84), `index.html`, `Code.gs`, `sw.js` (cache `hp37`), `README.md`.

---

# v43z44 — Layar penuh dipulihkan setelah "Kembali" (screenshot), tidak lagi harus mengetuk soal

- **Masalah:** setelah PrtSc lalu menekan *Kembali ke Ujian* di halaman soal, soal tampil tetapi tidak dalam layar penuh; siswa harus mengetuk soal dulu. Di halaman survei terasa mulus.
- **Penyebab:** sisa alat tangkap layar Windows kadang melepas layar penuh **sesudah** tombol Kembali ditekan. Jeda anti-pelanggaran v43z43 (benar) membungkam peringatan & hitungan untuk kejadian itu, tetapi ikut membungkam pemulihan layar penuh, sehingga tidak ada tampilan apa pun dan tidak ada percobaan masuk layar penuh lagi.
- **Perbaikan (`kunci-ujian.js`):**
  1. Setelah *Kembali*, aplikasi mencoba masuk layar penuh lagi tiap 0,5 detik selama ~5 detik. Bila berhasil, layar penuh pulih otomatis tanpa ketukan tambahan.
  2. Bila layar penuh terlepas selama jeda screenshot, tampil kartu biasa "Layar penuh terlepas setelah tangkap layar" dengan satu tombol, **tanpa alarm dan tanpa hitungan pelanggaran**, sambil terus mencoba pulih.
  3. Hitungan pelanggaran tidak berubah (satu PrtSc = satu pelanggaran).
- **Batas teknis:** browser hanya mengizinkan masuk layar penuh bila ada ketukan siswa yang masih "berlaku" (sekitar 5 detik). Bila sisa alat tangkap layar melepasnya setelah itu, satu ketukan di kartu diperlukan. Browser juga tidak bisa mencegah screenshot: di Windows halaman hanya menerima PrtSc *setelah* gambar diambil, jadi pencegahnya adalah watermark nama.
- File berubah: `kunci-ujian.js` (v11), `index.html`, `sw.js` (cache `hp36`), `README.md`.

---

# v43z43 — Sekali tekan PrtSc = SATU pelanggaran (tidak lagi beruntun sampai terblokir)

- **Masalah:** menekan PrtSc sekali menimbulkan peringatan & alarm berulang, lalu 3 pelanggaran dan siswa terblokir.
- **Penyebab:** alat tangkap layar Windows (Snipping Tool) merebut fokus & mengeluarkan browser dari layar penuh. Pelanggaran pertama (PrtSc) memang benar, tetapi begitu siswa menekan "Kembali ke Ujian" penanda kejadian di-reset, sehingga **sisa kejadian yang sama** (jendela kehilangan fokus, pemeriksaan fokus berkala, keluar layar penuh, deteksi "fokus hilang lewat keyboard") dihitung lagi sebagai pelanggaran baru + alarm baru.
- **Perbaikan (`kunci-ujian.js`):**
  1. Satu kali screenshot = satu insiden. Selama insiden + **jeda 15 detik** (diperpanjang 8 detik setelah siswa menekan Kembali), semua pelanggaran susulan (`screenshot` lanjutan, `pindah_tab`, `keluar_aplikasi`, `keluar_fullscreen`) hanya dicatat sebagai percobaan, **tidak dihitung dan tidak membunyikan alarm lagi**.
  2. Semua pewaktu fokus yang masih menunggu dibatalkan saat screenshot terdeteksi dan saat siswa menekan Kembali.
  3. Berlaku untuk kedua tombol Kembali (penutup layar penuh dan kotak peringatan lama).
  4. Isi soal otomatis dibuka lagi 1,5 detik setelah screenshot susulan (tidak tertinggal buram).
  5. PrtSc yang benar-benar baru setelah jeda berakhir tetap dihitung. Atur lewat `config.js`: `window.CBT_SS_JEDA_DETIK = 15;` (0–120).
- **Catatan:** pelanggaran yang sudah telanjur tercatat di sesi siswa yang terblokir tidak berubah otomatis; reset lewat menu guru (hapus pelanggaran / buka blokir).
- File berubah: `kunci-ujian.js` (v10), `config.js`, `index.html`, `sw.js` (cache `hp35`), `README.md`.

---

# v43z42 — Pop up peringatan merah & tegas, tombol tidak lagi "hilang"

- **Perbaikan tombol:** tombol di pop up (LANJUTKAN MENGERJAKAN, PERIKSA KEMBALI, TETAP KIRIM) tidak terlihat sebelum disorot kursor karena warnanya memakai variabel CSS `--a-*` yang hanya terbaca di dalam `.anbk-page`, sedangkan pop up dipasang di luar itu. Sekarang warna tombol ditulis langsung, dan variabel `--a-*` juga didefinisikan global di `:root` sebagai pengaman. Tombol lain (login, Submit, Mulai, Soal sebelumnya/berikutnya, Selesai Tes, Kembali ke Ujian, dll.) sudah diperiksa: semuanya berada di dalam `.anbk-page` atau berwarna sendiri, jadi aman.
- **Tampilan baru (ujian & survei):** kotak berbingkai merah, header merah tua dengan ikon segitiga peringatan putih yang berdenyut, label "PERINGATAN!", judul tebal (bold 800), kalimat inti merah tebal ("Anda terdeteksi menjawab/mengisi asal-asalan"). Tombol besar, huruf kapital tebal: LANJUTKAN MENGERJAKAN (merah), PERIKSA KEMBALI (hijau), TETAP KIRIM (merah).
- Teks pesan tidak berubah dari versi sebelumnya (hanya ditambah kalimat inti di atas).
- File berubah: `anbk.css` (v71), `peringatan-cepat.js` (v4), `survei.js` (v23), `index.html`, `sw.js` (cache `hp34`), `README.md`.

---

# v43z41 — Deteksi tombol screenshot (PrtSc) diperkuat, berlaku di ujian & survei

- **Masalah:** di Windows, tombol PrintScreen / Win+Shift+S membuka alat tangkap layar yang "menelan" tombolnya, sehingga halaman soal kadang tidak menerima kejadian tombol sama sekali dan alarm tidak berbunyi.
- **Perbaikan:**
  1. Deteksi PrintScreen juga lewat kode tombol 44 (`keyCode`), bukan hanya nama tombol.
  2. **Deteksi lewat keyboard:** di komputer/laptop, bila jendela kehilangan fokus tanpa ada gerakan mouse/sentuh sesaat sebelumnya, dianggap dipicu keyboard (tangkap layar / Alt+Tab / tombol Windows) → dicatat sebagai pelanggaran *screenshot* + alarm.
  3. Clipboard ditimpa **5 kali** (0–2,5 detik) setelah PrtSc, karena Windows menaruh gambar tangkapan ke clipboard sedikit terlambat.
- Mesin yang sama dipakai di halaman soal (literasi, numerasi, dll.) **dan** halaman survei. Di survei kejadian tetap dicatat untuk guru, tidak menambah hitungan pelanggaran ujian.
- **Batas teknis:** browser tidak bisa memblokir tombol PrtSc atau mendeteksi screenshot lewat tombol fisik HP (Power+Volume). Penangkalnya: watermark nama siswa + isi soal disembunyikan saat fokus hilang.
- File berubah: `kunci-ujian.js` (v9), `index.html`, `sw.js` (cache `hp33`), `README.md`.

---

# v43z40 — Teks pop up "Anda mengisi terlalu cepat" (survei) disingkat

- Pesan pop up saat mengisi survei: *"Pelan-pelan saja. Bacalah setiap pernyataan dengan teliti dan jawablah dengan baik."*
- File berubah: `survei.js` (v22), `index.html`, `sw.js` (cache `hp32`), `README.md`.

---

# v43z39 — Kalimat "tidak ada jawaban benar atau salah" diganti (tampilan siswa)

- Kalimat itu dihapus dari semua tampilan siswa (pop up mengisi terlalu cepat, pop up akhir, halaman pengantar survei, keterangan nilai kesungguhan) dan diganti kalimat yang menekankan manfaat survei: *"Jawaban jujur Anda sangat berarti bagi sekolah dalam meningkatkan layanan dan lingkungan belajar."*
- Tampilan guru tidak diubah.
- File berubah: `survei.js` (v21), `index.html`, `sw.js` (cache `hp31`), `README.md`.

---

# v43z38 — Pop up "mengisi terlalu cepat" juga saat mengisi survei

- Di survei (Karakter & Sulingjar), bila siswa meninggalkan **3 halaman berturut-turut** dengan waktu < 3 detik per pernyataan, muncul pop up **"Anda mengisi terlalu cepat"** dengan tombol **LANJUTKAN MENGERJAKAN** (maks. 2 kali per sesi). Waktu saat pop up terbuka tidak dihitung.
- Pop up di akhir (PERIKSA KEMBALI / TETAP KIRIM) tidak berubah.
- File berubah: `survei.js` (v20), `index.html`, `sw.js` (cache `hp30`), `README.md`.

---

# v43z37 — Peringatan "menjawab terlalu cepat" jadi pop up

- **Saat mengerjakan:** peringatan di pojok kanan atas (toast) diganti **pop up di tengah layar** berisi *"Anda menjawab terlalu cepat. Pelan-pelan saja, bacalah soal dengan teliti"* dengan tombol **LANJUTKAN MENGERJAKAN**. Waktu saat pop up terbuka tidak dihitung sebagai waktu membaca soal.
- **Di akhir (SELESAI TES):** pop up *"Anda terdeteksi mengerjakan terlalu cepat, asal-asalan, atau asal klik"* dengan tombol **PERIKSA KEMBALI** dan **TETAP KIRIM** (tetap muncul satu kali saja).
- Survei: judul pop up akhir menyesuaikan bila terdeteksi terlalu cepat/seragam.
- File berubah: `peringatan-cepat.js` (v3), `survei.js` (v19), `index.html`, `sw.js` (cache `hp29`), `README.md`.

---

# v43z36 — Garis pembatas antar kolom tabel survei

- Tabel pernyataan survei (Karakter & Sulingjar) kini punya **garis pembatas vertikal tipis** antara kolom *Pernyataan*, *Tidak pernah*, *Kadang-kadang*, *Sering*, *Selalu* (warna abu-biru muda, tidak mencolok). Batas kolom jelas tanpa mengganggu fokus siswa.
- File berubah: `anbk.css` (aturan di bagian paling bawah), `index.html` (`anbk.css?v=70`), `sw.js` (versi cache `hp28`), `README.md`.

---

# v43z29 — Aktifkan / Nonaktifkan Fitur Anti Curang **per ujian**

- **Tombol baru di setiap baris Kelola Ujian:** **🛡 Nonaktifkan Anti Curang** / **🛡 Aktifkan Anti Curang** (ada konfirmasi saat menonaktifkan). Kolom *Maks. Pelanggaran* juga menampilkan status (*🛡 Anti curang aktif* / *⚠ Anti curang nonaktif*). Pilihan yang sama ada di form Buat/Ubah Ujian.
- **Saat NONAKTIF untuk sebuah ujian:** tidak wajib layar penuh, tidak ada alarm/getar, pindah tab/aplikasi/screenshot tidak dihitung pelanggaran, watermark identitas tidak muncul, tombol terlarang tidak diblokir, dan siswa tidak diblokir otomatis. Survei setelah ujian itu juga tanpa anti-curang. Layar HP tetap menyala (itu bukan anti-curang).
- **Ditegakkan di server juga:** laporan pelanggaran untuk ujian yang anti-curangnya nonaktif diabaikan (tidak dihitung/dicatat/memblokir), jadi aman walau HP siswa masih memuat versi lama.
- **Bawaan = AKTIF** (ujian lama tidak berubah). Data: kolom baru **`anti_curang`** di sheet **Ujian** (dibuat otomatis). `''`/`1` = aktif, `0` = nonaktif. Aksi server baru: `setAntiCurangUjian`.
- Pengaturan `config.js` (mis. `CBT_WATERMARK_IDENTITAS`, `CBT_ANTICHEAT_SURVEI`) tetap berlaku sebagai pengaturan umum; saklar per ujian ini menimpanya untuk ujian yang dinonaktifkan.
- **Berlaku langsung saat ujian berjalan:** perubahan saklar dikirim lewat ping tiap ±1 menit, jadi siswa yang sedang mengerjakan ikut berubah tanpa memuat ulang (alarm/penutup layar hilang, atau anti-curang menyala lagi).
- **Penting:** nomor versi file JS di `index.html` dinaikkan (`app.js?v=79`, `anbk.js?v=67`, `survei.js?v=17`, `kunci-ujian.js?v=7`) supaya browser tidak memakai file lama dari cache. Pakai `index.html` dari paket ini.
- **Pasang:** ganti file (jangan timpa `config.js`). **Mode Server:** tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version*.
- File berubah: `Code.gs`, `app.js`, `kunci-ujian.js`, `survei.js`, `index.html`, `sw.js`, `README.md`.

---

# v43z28 — Header tabel survei berwarna & tombol "Kembali ke Hasil" lebih menonjol

- **Header tabel pernyataan Survei** (Pernyataan / Sangat tidak setuju / Tidak setuju / Setuju / Sangat setuju) kini berwarna, tidak putih lagi: *Pernyataan* biru tua, kolom skala bergradasi merah > jingga > hijau > hijau tua, teks putih, garis pemisah halus. Berlaku di HP maupun laptop dan untuk semua set skala survei.
- **Tombol "Kembali ke Hasil"** di Detail Jawaban siswa: tombol biru bulat dengan ikon panah, bayangan, dan efek hover/tekan; di HP selebar layar.
- File berubah: `anbk.css`, `sw.js`, `README.md`. Tidak perlu mengubah `Code.gs` / `config.js`.

---

# v43z27 — Sembunyikan / Tampilkan Token **per ujian** (bukan global)

- **Pengaturan token kini milik tiap ujian.** Setiap baris di **Kelola Ujian** punya tombol sendiri: **🔒 Sembunyikan Token** / **👁 Tampilkan Token**, plus label status di bawah token (*👁 Tampil di layar siswa* / *🔒 Disembunyikan*). Mengubah satu ujian tidak mempengaruhi ujian lain.
- **Juga ada di form Buat/Ubah Ujian:** pilihan *Token di layar siswa* (Tampilkan / Sembunyikan). Ujian baru default Tampilkan.
- **Tombol global dihapus:** tombol "Sembunyikan Token dari Layar Siswa" di atas tabel Kelola Ujian dan kotak centang "Tampilkan token di layar peserta" di Data Siswa tidak ada lagi.
- **Server tetap tidak mengirim token** bila disembunyikan (dicek per ujian di `getTokenAktif`), tombol Salin di layar siswa hilang dan muncul petunjuk "Mintalah token kepada guru/pengawas".
- **Kompatibilitas data lama:** kolom baru **`tampil_token`** di sheet **Ujian** (dibuat otomatis oleh skema). Kosong = ujian lama yang belum diatur, mengikuti pengaturan global lama (default Tampil), jadi perilaku ujian lama tidak berubah sampai guru mengatur tombolnya. `1` = tampil, `0` = disembunyikan.
- Aksi server baru: `setTampilTokenUjian`.
- **Pasang:** ganti semua file. **Mode Server:** tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version*.
- File berubah: `Code.gs`, `app.js`, `anbk.js`, `anbk.css`, `index.html`, `sw.js`, `README.md`.

---

# v43z26 — Tombol "Sembunyikan Token dari Layar Siswa" di Kelola Ujian

- **Tombol baru** di Portal Guru > Kelola Ujian: **Sembunyikan Token dari Layar Siswa** / **Tampilkan Token di Layar Siswa**, dengan keterangan status (TAMPIL / DISEMBUNYIKAN).
- Saat disembunyikan: token **tidak dikirim server** ke siswa (bukan hanya disamarkan), tombol Salin disembunyikan, dan layar siswa menampilkan petunjuk "Mintalah token kepada guru/pengawas". Token hanya bisa diberikan oleh guru.
- Memakai pengaturan yang sama dengan kotak centang "Tampilkan token di layar peserta" di Data Siswa (keduanya selalu sinkron). Berlaku untuk semua ujian.
- Bila gagal tersimpan (internet putus), tombol kembali ke status sebelumnya dan muncul pesan galat.
- File berubah: `anbk.js`, `anbk.css`, `index.html`, `sw.js`, `README.md`. `Code.gs` tidak berubah (aksi server sudah ada).

# v43z25 — Menu "Rekap Keikutsertaan" (siapa yang sudah / belum ikut simulasi) + unduh PDF

- **Menu baru** di Portal Guru: **Rekap Keikutsertaan** (di bawah Rekap Nilai).
- **Pilih simulasi:** satu ujian, atau **Semua simulasi** (gabungan seluruh ujian).
- **Pilih kelas:** satu kelas, atau **Semua Kelas** (seluruh siswa).
- **Tampilkan:** Belum ikut | Sudah ikut | Semua siswa, plus kotak cari nama.
- **Ringkasan:** jumlah siswa, sudah/belum ikut, persentase partisipasi, dan tabel ringkasan per kelas.
- Mode **Semua simulasi:** tiap siswa menampilkan jumlah ujian yang diikuti (mis. 2 / 3) dan **daftar simulasi yang terlewat**.
- **Unduh PDF:** hasil sesuai pilihan yang tampil (kop sekolah, ringkasan, daftar dikelompokkan per kelas, nomor halaman). Bila pustaka PDF gagal dimuat (internet lemah), otomatis memakai jendela cetak: pilih "Simpan sebagai PDF".
- "Sudah ikut" = siswa sudah **menyelesaikan** ujian itu (sama dengan data Rekap Nilai). Siswa yang masih mengerjakan dihitung belum ikut.
- File baru: `rekap-ikut.js`. File berubah: `index.html`, `sw.js`. `Code.gs` tidak berubah (memakai aksi server yang sudah ada).
- Paket ini juga memuat tombol Muat Ulang soal dari v43z24.

# v43z24 — Tombol "Muat Ulang" soal di layar ujian siswa

- **Masalah:** di jaringan lemah, gambar pada satu soal kadang belum tampil (muncul kotak "Gambar tidak dapat dimuat"), dan siswa tidak punya cara memuat ulang tanpa me-refresh browser.
- **Tombol baru "MUAT ULANG"** (ikon putar) di bar atas layar ujian, di samping Informasi Soal. Menekannya merender ulang soal yang sedang dibuka dan mengambil ulang gambarnya. **Jawaban, ragu-ragu, nomor soal, dan timer tidak berubah** (tidak reload halaman, tidak ke Awal, tidak menghapus jawaban).
- Bila internet mati, muncul pesan peringatan; bila gambar masih gagal setelah ~6 detik, muncul petunjuk untuk menekan lagi.
- **Otomatis:** begitu koneksi kembali dan ada gambar yang gagal, soal dimuat ulang sendiri tanpa notifikasi.
- File berubah: `anbk.js`, `anbk.css`, `mobile.css`, `index.html`, `sw.js` (versi cache), `README.md`. `Code.gs` tidak berubah (tidak perlu deploy ulang).

# v43z23 — Login, Mulai Ujian & Kirim Jawaban jauh lebih cepat (Mode Server)

**Penyebab lambat:** hampir setiap aksi siswa membaca *seluruh* sheet dari Google Sheets (Siswa, Sesi, Bank Soal, Ujian), padahal satu pembacaan saja butuh 0,5-3 detik dan makin lambat saat data bertambah. Selain itu setiap autosave berebut satu kunci global yang juga dipegang proses penyimpanan berkala, sehingga ratusan siswa saling menunggu.

- **Login:** daftar login disimpan di cache dan hanya **1 baris** siswa yang dibaca (dulu seluruh sheet Siswa + 1 tulis ke Sheets). Login tidak lagi menulis ke Sheets; status perangkat dicatat lewat antrean ping yang masuk ke Sheets ≤1 menit. Kunci satu-perangkat tetap berlaku. Akun yang diubah langsung di Spreadsheet tetap bisa login (daftar dibangun ulang otomatis bila tidak cocok).
- **Cek Token / Mulai Ujian / Reload / Kirim Jawaban:** sheet Ujian & Bank Soal kini dicache (dibuang otomatis begitu guru menyimpan perubahan). Mencari sesi siswa hanya membaca 2 kolom, bukan seluruh sheet Sesi. Reload halaman ujian dan tombol Selesai tidak lagi membaca Sheets sama sekali.
- **Autosave:** tidak lagi memakai kunci global bila sesi sudah ada di antrean (sebelumnya setiap ~20 detik per siswa).
- **Penyimpanan ping berkala:** hanya 3 kolom dibaca & 2 kolom ditulis (dulu seluruh sheet Siswa ditulis ulang tiap menit), dan antrean tidak lagi hilang bila kunci sedang dipakai.
- **Setiap request:** pengecekan skema memakai cache, bukan PropertiesService.
- **Catatan:** perubahan yang dibuat guru lewat aplikasi langsung terlihat. Perubahan yang dibuat **langsung di Spreadsheet** (soal/ujian/siswa) terlihat paling lama ~5 menit; tombol simpan/hitung ulang di aplikasi selalu memperbarui lebih cepat.
- **Cara pasang:** tempel `Code.gs` terbaru → Deploy → Manage deployments → New version. Pastikan trigger `pasangTriggerFlush_` sudah terpasang (tanpa trigger itu ping/login tidak masuk ke Sheets).
- File berubah: `Code.gs`, `README.md`. Mode Lokal tidak terpengaruh.

# v43z22 — Ringkasan "Pelanggaran Survei" di Hasil Survei guru

- **Kolom baru "Pelanggaran Survei"** di tabel **Hasil Survei** (per siswa), plus ringkasan di atas tabel: *"n siswa ada pelanggaran survei"*. Guru tidak perlu lagi membuka Detail Pelanggaran satu per satu.
- **Yang dihitung sebagai pelanggaran survei:** keluar layar penuh, pindah tab/aplikasi (melewati masa toleransi), dan screenshot. Di bawah angka ditampilkan keterangan kecil bila ada: *percobaan diblokir* (salin/tempel/potong/klik kanan/tombol terlarang/alarm) dan *gangguan singkat* (notifikasi/telepon dalam masa toleransi). Kejadian "kembali" tidak dihitung.
- **Terpisah dari ujian:** angka ini diambil dari log berawalan **[Survei]** dan **tidak** menambah kolom pelanggaran sesi ujian, tidak memblokir, dan tidak memengaruhi nilai.
- **Unduhan Excel** Hasil Survei menambah 3 kolom: *Pelanggaran Survei*, *Percobaan Diblokir (Survei)*, *Gangguan Singkat (Survei)*.
- **Rekap Nilai** (bila survei ditampilkan di samping nilai tes): muncul baris kecil *"Pelanggaran survei n"* hanya untuk siswa yang punya pelanggaran.
- **Mode Server:** tempel `Code.gs` terbaru (fungsi baru `ringkasLogSurvei_`, aksi `getRekapSurvei` kini mengembalikan `logSurvei`) lalu deploy versi baru. Tanpa itu kolom tetap tampil dengan nilai 0. Mode Lokal langsung berfungsi.
- File berubah: `survei.js`, `app.js`, `Code.gs`, `index.html` & `sw.js` (versi cache), `README.md`.

# v43z21 — Anti-nyontek juga aktif di halaman Survei Karakter & Sulingjar

- **Sama seperti halaman soal Numerasi/Literasi**, selama siswa mengisi survei berlaku: wajib layar penuh, alarm sirine + getar bila keluar (pindah aplikasi, layar mati, keluar layar penuh, tombol Kembali), deteksi screenshot (PrintScreen, Win+Shift+S, Cmd+Shift+3/4/5), isi layar disembunyikan saat kehilangan fokus, **watermark identitas** (nama · kelas · jam · kode sesi), salin/tempel/klik kanan/cetak diblokir, serta layar HP tetap menyala. Masa toleransi gangguan singkat (notifikasi/telepon, bawaan 8 detik) berlaku sama.
- **Dicatat untuk guru:** semua kejadian masuk **Detail Pelanggaran** dengan awalan **[Survei]** pada keterangannya. Survei dikerjakan setelah ujian terkirim, jadi kejadian ini **tidak menambah hitungan pelanggaran ujian dan tidak memblokir**; siswa cukup menekan **Kembali ke Survei** untuk melanjutkan.
- **Berakhir otomatis** saat survei terkirim (sebelum layar *Lihat Hasil Tes*), sehingga halaman hasil tidak terkunci.
- **Matikan bila perlu** di `config.js`: `window.CBT_ANTICHEAT_SURVEI = false;`
- **Mode Server:** tempel `Code.gs` terbaru (aksi baru `laporSurvei`) lalu deploy versi baru. Tanpa itu anti-nyontek tetap berjalan di sisi siswa, hanya catatan [Survei] belum masuk log guru. Mode Lokal langsung berfungsi.
- File berubah: `survei.js`, `app.js`, `kunci-ujian.js`, `mobile.css`, `config.js` (hanya komentar opsi), `Code.gs`, `index.html` & `sw.js` (versi cache), `README.md`. Fitur pilih karakter v43z20 tetap ikut.

# v43z20 — Pilih karakter lucu (animasi) untuk avatar siswa

- **Menu baru:** pojok kanan atas → **Foto & Karakter** (atau ketuk avatar di Portal Siswa / banner Dashboard). Dialog kini punya dua tab: **Foto** (seperti sebelumnya) dan **Karakter Lucu**. Siswa tanpa foto langsung dibuka di tab Karakter.
- **320 karakter siap pakai** dalam 7 kategori: Hewan, Laut & Serangga, Fantasi, Wajah, Makanan, Alam, Hobi & Kendaraan.
- **Buat Sendiri (generator wajah kawaii):** warna badan (16), bentuk (3), telinga (10: kucing, beruang, kelinci, anjing, tikus, tanduk, antena, tunas, rubah), mata (8), mulut (8), pipi (4), aksesori (12: pita, bunga, mahkota, kacamata, topi pesta, headphone, hati, halo, bintang, topi, plester). Ditambah 24 warna latar dan 9 gerakan, jadi **lebih dari 353 juta kombinasi**. Tombol **Acak** memilih kejutan.
- **Gerakan:** Loncat, Goyang, Melayang, Detak, Ayun, Jeli, Putar, Kedip, Tada. Karakter bergerak di banner Dashboard dan sisi kiri Portal Siswa; ikon kecil (header, tabel guru) hanya bergerak saat disentuh kursor, agar layar ujian tidak terganggu. Pengguna yang mengaktifkan *reduce motion* di perangkatnya tidak melihat gerakan.
- **Tersimpan lintas perangkat (Mode Server):** pilihan disimpan sebagai teks pendek (mis. `kar:F:0.0.2.1.5.1.1:3:2`) di kolom `thumb` sheet **FotoProfil**, tanpa mengubah struktur sheet. Mengunggah foto sungguhan menggantikan karakter, dan sebaliknya (foto lama di Drive dibuang ke sampah). Tombol **Reset karakter** mengembalikan ke karakter bawaan otomatis.
- **Portal Guru → Data Siswa:** kolom Foto menampilkan karakter pilihan siswa (tanpa tombol buka/hapus Drive karena bukan foto).
- **Mode Lokal:** langsung berfungsi (disimpan di perangkat), tanpa langkah tambahan.
- **WAJIB untuk Mode Server:** tempel `Code.gs` terbaru ke Apps Script lalu **Deploy → Kelola deployment → Edit → Versi baru → Deploy**. Tanpa ini siswa melihat pesan *Server belum diperbarui* saat menyimpan karakter. Foto biasa tetap jalan.
- File berubah: `foto-profil.js`, `Code.gs` (aksi baru `simpanKarakterProfil`), `app.js` (Mode Lokal), `index.html` (versi cache), `sw.js` (versi cache), `README.md`.

# v43z14 — Masa toleransi: notifikasi / WA / telepon / alarm sesaat TIDAK dihitung pelanggaran

- **Gangguan singkat tidak dihitung dan tidak berbunyi.** Notifikasi pesan (WA, chat), telepon, alarm, atau pop-up sistem yang membuat halaman ujian tersembunyi / kehilangan fokus **sesaat** dan **selesai sendiri dalam ≤ 8 detik** tidak menambah pelanggaran dan tidak membunyikan alarm. Isi soal tetap disembunyikan sesaat (privasi), lalu terbuka kembali sendiri.
- **Tetap tercatat untuk guru** sebagai *🔔 Gangguan singkat (notifikasi/telepon/alarm) — tidak dihitung* (dengan lama gangguannya) di Detail Pelanggaran, jadi bisa ditinjau bila ada pola mencurigakan.
- **Gangguan yang lebih lama dari 8 detik** (mis. benar-benar membuka aplikasi lain) baru dihitung **pelanggaran + alarm**. Bila HP menahan pewaktu saat layar mati, hitungan diberlakukan saat siswa kembali (berdasarkan lama perginya).
- **Atur lamanya** di `config.js`: `window.CBT_TOLERANSI_GANGGUAN_DETIK = 8;` (0–60 detik; 0 = langsung dihitung seperti sebelumnya).
- **Tidak berubah:** screenshot lewat keyboard tetap **langsung** dihitung + alarm; keluar dari layar penuh tetap seperti semula; watermark identitas tetap aktif.
- **Perbaikan:** setelah alarm dan menekan *Kembali ke Ujian*, isi soal kini selalu dibuka kembali (tidak tertinggal tertutup blur).
- **Batas teknis:** ujian tidak bisa membedakan "alarm HP yang berdering" dari "siswa membuka aplikasi lain" selain dari **lamanya**. Karena itu toleransi dibuat singkat; terlalu panjang bisa dimanfaatkan untuk mengintip pesan.
- File berubah: `app.js`, `kunci-ujian.js`, `config.js`, `index.html` (versi cache), `README.md`. **Code.gs tidak berubah.**

# v43z13 — Screenshot & kehilangan fokus dihitung pelanggaran + alarm, watermark identitas siswa

- **Screenshot lewat keyboard** (PrintScreen, Win+Shift+S, Ctrl+Shift+S, Cmd+Shift+3/4/5) kini **dihitung sebagai pelanggaran** (sebelumnya hanya dicatat) dan membunyikan **alarm sirine + getar** seperti keluar layar penuh. Isi soal disembunyikan sesaat, papan klip dikosongkan. Muncul di Detail Pelanggaran guru sebagai *Screenshot terdeteksi (dihitung pelanggaran)*.
- **Kehilangan fokus layar ujian** (aplikasi melayang, panel notifikasi, jendela lain di atas ujian) kini **dihitung pelanggaran + alarm**. Dideteksi lewat event `blur` dan **pemeriksaan fokus berkala** (cadangan bila `blur` tidak terpicu), minimal ~2 detik kehilangan fokus. Satu kejadian = satu hitungan sampai siswa menekan *Kembali ke Ujian*. Bila di perangkat tertentu terlalu sensitif: `window.CBT_FOKUS_PELANGGARAN = false;` di `config.js` (hanya alarm, tanpa hitungan).
- **Watermark identitas** (nama · kelas · tanggal-jam · kode sesi) diulang tipis di **seluruh layar ujian**. Setiap tangkapan/foto layar bisa dilacak ke pemiliknya — penangkal utama untuk screenshot yang **tidak bisa dideteksi**. Dipulihkan otomatis bila dihapus/disembunyikan lewat DevTools (dan dicatat di log). Atur: `CBT_WATERMARK_IDENTITAS = false` (matikan), `CBT_WM_OPACITY = 0.05–0.4` (bawaan 0.15).
- Keterangan tiap pelanggaran kini ikut tersimpan di log (kolom detail).
- **Batas teknis (jujur):** browser/PWA **tidak punya event screenshot**. Screenshot lewat **tombol fisik (Power+Volume)** atau **aplikasi melayang yang tidak mengambil fokus** tidak bisa dideteksi atau diblokir oleh halaman web. Pencegahan sungguhan hanya lewat aplikasi Android native (`FLAG_SECURE` → hasil screenshot hitam) atau Safe Exam Browser.
- File berubah: `kunci-ujian.js`, `app.js`, `config.js`, `index.html` (versi cache), `README.md`. **Code.gs tidak berubah.**

# v43z5 — Foto profil siswa (tersimpan di Google Drive)

- **Siswa dapat mengunggah foto profil** dari menu pengguna (pojok kanan atas → **Foto Profil**) atau dengan mengetuk avatar di Portal Siswa / banner Dashboard. Foto tampil sebagai avatar di header, sisi kiri Portal Siswa, dan banner Dashboard. Tanpa foto, avatar menampilkan inisial nama seperti sebelumnya.
- **Editor pemangkas bulat:** geser, zoom (slider, tombol +/−, roda mouse, cubit 2 jari), putar 90°, dan pintasan keyboard (panah, +/−, R). Bisa seret-lepas foto, pilih dari galeri, atau **Kamera** (di HP). Mendukung JPG, PNG, WEBP, dan **HEIC** (iPhone). Foto besar dari kamera HP aman: diperkecil saat dibaca sehingga hemat memori.
- **Hasil dikompres di perangkat siswa:** foto persegi 512 px (≤ ± 180 KB) + pratinjau 128 px (± 5 KB). Unggah cepat walau sinyal lemah.
- **Penyimpanan (Mode Server):** foto penuh masuk ke Google Drive pemilik skrip, folder **`CBT_Foto_Profil`**, dengan nama berkas informatif, mis. `9A - Budi Santoso (SW_ab12cd).jpg`. Folder ini **PRIVAT** (tidak dibagikan ke publik); hanya akun pemilik skrip yang bisa membukanya. Pratinjau 128 px disimpan di sheet baru **`FotoProfil`** untuk avatar, jadi tampilan tidak bergantung pada tautan Drive publik dan login tetap ringan.
- **Unggah ulang menggantikan foto lama** (berkas lama dipindah ke sampah Drive, tidak menumpuk). Siswa juga bisa **menghapus** fotonya sendiri.
- **Keamanan server:** unggah/hapus hanya sah dari perangkat yang tercatat saat login (`deviceId`), isi berkas diperiksa sebagai JPEG sungguhan, ukuran dibatasi, ada jeda antar-unggah, dan ukuran berkas di Drive diverifikasi sama dengan yang dikirim. Berkas yang gagal disimpan tidak ditinggalkan di Drive.
- **Portal Guru → Data Siswa:** kolom baru **Foto**. Klik foto untuk melihat detail, **Buka di Drive** (foto penuh), atau **Hapus foto** (mis. foto tidak pantas). Foto otomatis ikut terhapus saat siswa atau satu kelas dihapus.
- **Mode Lokal:** hanya pratinjau 128 px yang disimpan, di perangkat itu saja (tidak ke Drive).
- **Cara memasang:**
  1. **Code.gs:** tempel seluruh isi baru, lalu **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Tidak perlu `setupAwal` dan tidak perlu membuat sheet/kolom manual — sheet `FotoProfil` dibuat otomatis pada permintaan pertama. Izin Drive sudah dipakai fitur gambar soal, jadi umumnya tidak ada permintaan izin baru.
  2. **Frontend:** unggah file baru **`foto-profil.js`** serta `app.js` dan `index.html` yang berubah. `config.js` tidak perlu diganti.
- File baru: `foto-profil.js`. File berubah: `Code.gs`, `app.js`, `index.html`, `README.md`.

# v43z4 — Tombol salin token & token Bank Soal dihapus

- **Tombol 📋 Salin token** di samping token ujian pada tabel **Kelola Ujian** dan tabel ujian di **Dashboard** guru. Sekali klik, token masuk clipboard (ada cadangan untuk koneksi non-HTTPS).
- **Token pada kartu Bank Soal dihapus.** Token itu hanya hiasan: diacak dan disimpan di browser tiap perangkat, tidak dipakai untuk validasi apa pun, dan bisa membingungkan karena berbeda dari token ujian sungguhan. Token yang berlaku hanya yang ada di Kelola Ujian.
- **Tombol 📋 di kolom Username dan Password** pada tabel **Data Siswa** (password disalin apa adanya, termasuk tanda `*` di belakangnya).
- **Layar Konfirmasi data Peserta:** kartu "Akun Saya" berisi 6 menu diganti kartu **Portal Siswa** yang rapi dengan satu tombol **Kembali ke Dashboard**.
- **Analisis Materi (portal siswa):** submenu baru **Survei Karakter** dan **Sulingjar** di samping Literasi dan Numerasi. Isinya nilai 0–100 per dimensi, kategori (Baik / Sedang / Perlu perhatian), dan saran. Hasil hanya tampil bila guru mengaktifkan tampilan hasil survei ke siswa pada ujian terkait. Tidak butuh perubahan `Code.gs`.
- **Perbaikan menu pengguna** (Dashboard Saya / Ganti Token / Keluar): sebelumnya terpotong oleh header dan tertutup kartu di bawahnya, sekarang tampil utuh di semua layar peserta dan portal siswa.
- **Layar Konfirmasi Tes:** tombol **Kembali ke Dashboard** yang jelas di bawah tombol Mulai (dengan keterangan singkat), supaya siswa yang terlanjur masuk tidak bingung cara kembali.
- Hanya file `app.js`, `index.html`, `style.css`, `portal-siswa.js`, `analisis-materi.js`, `anbk.css` yang berubah. `Code.gs` tidak perlu diganti.

# v43z2 — Survei Karakter & Sulingjar pada Analisis Materi + Laporan PDF untuk siswa

- **Analisis Materi (guru):** filter **Jenis** kini memuat **Survei Karakter** dan **Sulingjar** (selain Literasi & Numerasi). "Materi" pada survei = **dimensi** (mis. Gotong royong, Iklim keamanan). Nilai dimensi 0–100 dengan acuan survei: **≥ 75 Baik, 50–74 Sedang, < 50 Perlu perhatian**. Tampil di tabel *Per Siswa* (kolom & chip "K"/"S"), *Per Materi* (rata-rata, siswa yang perlu perhatian, tindak lanjut), dan *Detail* siswa (perkembangan antar-survei + saran). Data diambil dari hasil survei yang sudah ada (tanpa perubahan Code.gs).
- **Laporan PDF untuk siswa:** tombol **Laporan PDF** (toolbar) dan tombol **PDF** per baris/Detail.
  - **Cakupan:** satu siswa · satu kelas · seluruh siswa.
  - **Format:** (kelas/seluruh siswa) **ZIP berisi satu PDF per siswa** (dikelompokkan per kelas, siap dibagikan) atau **satu PDF gabungan** (tiap siswa di halaman baru).
  - **Isi (bisa dipilih):** identitas & ringkasan, **grafik perkembangan Tes 1/2/3** (naik/turun) + tabel & penjelasan otomatis, analisis materi Literasi/Numerasi + **saran belajar**, hasil **Survei Karakter** & **Sulingjar**, cara membaca, dan kotak **catatan guru** + tanda tangan.
  - **Sulingjar:** saran **tindak lanjut sekolah** ikut ditampilkan di PDF siswa; untuk dimensi *Iklim keamanan* ditambah catatan keamanan (ceritakan ke guru BK / wali kelas).
  - PDF digambar langsung dengan **jsPDF** (teks vektor, ± 20–25 KB/siswa), dimuat otomatis dari CDN saat dibutuhkan (butuh internet saat membuat PDF).
- File baru: `laporan-pdf.js`. File berubah: `index.html`, `app.js`, `analisis-materi.js`, `perkembangan.js`, `survei.js`, `README.md`. **Unggah semuanya ke repositori.**

# v43z1 — Perbaikan tampilan rumus ($LaTeX$) pada pratinjau soal

- **Analisis Soal (Portal Guru):** kolom *Pertanyaan* tidak lagi menampilkan kode mentah seperti `$4{,}5$` atau `$1{,}5\times 10^{8}$`; rumus tampil **ter-render KaTeX** (4,5 · 1 : 200.000 · 1,5 × 10⁸). Teks dipotong di batas kata atau sebelum rumus, **tidak pernah di tengah rumus**.
- **Tooltip (title), CSV, dan Excel** Analisis Soal memakai **teks polos yang terbaca** (mis. `1,5 × 10⁸`, `3/4`, `√(x²+1)`), bukan kode LaTeX.
- **Kelola Ujian > pilih soal:** daftar soal dengan rumus juga dirapikan (sebelumnya memotong HTML mentah).
- Bila KaTeX belum termuat (mis. internet putus), pratinjau otomatis memakai teks polos yang sama.
- Fungsi baru di `app.js`: `latexKeTeks_()`, `teksSoalPolos_()`, `pratinjauSoalHtml_()`. File berubah: `app.js`, `style.css`, `index.html` (versi cache), `README.md`.

# v43z — Dashboard Siswa + Grafik Perkembangan Skor (siswa & guru)

- **Portal Siswa kini berupa dashboard** (halaman pertama setelah login) dengan menu: **Dashboard**, **Simulasi Selesai**, **Grafik Perkembangan**, **Riwayat Simulasi**, **Leaderboard**, **Analisis Materi**. Tombol **Mulai Simulasi** membuka layar token seperti sebelumnya (alur ujian tidak berubah). Dari layar token siswa bisa kembali lewat kartu **Akun Saya** atau menu kanan atas; setelah ujian, tombol *Kembali ke Beranda* mengarah ke dashboard.
  - *Dashboard:* sapaan + ringkasan tren, 5 kartu (simulasi selesai, rata-rata, nilai terakhir, nilai tertinggi, peringkat kelas), grafik mini, prioritas materi, simulasi terbaru.
  - *Simulasi Selesai:* kartu per **Tes 1/2/3** berisi nilai Literasi & Numerasi, status Lulus/Remedial, dan naik/turun dari tes sebelumnya.
  - *Grafik Perkembangan:* grafik garis (Rata-rata, Literasi, Numerasi, Rata-rata kelas) yang bisa dinyalakan/dimatikan, tren **naik/stabil/turun**, perubahan total, kalimat penjelas otomatis, dan tabel rincian.
  - *Riwayat Simulasi:* semua percobaan (termasuk ulang) + filter, pencarian, durasi, nilai, status, dan tombol **Detail Jawaban** (bila diaktifkan guru; tombol Kembali kembali ke Riwayat).
  - *Leaderboard:* podium 3 besar + tabel 10 besar, kartu **peringkat sendiri**, filter *Kelas Saya / Seluruh Sekolah* dan *Tes 1/2/3 / Rata-rata Seluruh Tes*. Nilai siswa di luar 10 besar **tidak dikirim** ke browser siswa.
  - *Analisis Materi:* submenu Literasi/Numerasi (materi kurang + saran belajar), kini menampilkan juga **perkembangan tiap materi antar-tes**.
- **Portal Guru:** menu baru **Perkembangan Siswa** (di bawah Analisis Materi): kartu jumlah siswa naik/stabil/turun, grafik rata-rata kelas per tes, tabel semua siswa (nilai tiap tes, perubahan terakhir, total, tren) dengan urutan *penurunan terbesar* sebagai bawaan, filter kelas, pencarian, "Hanya yang menurun", **Grafik** per siswa (dibanding rata-rata kelas + kalimat penjelas), **Unduh Excel** dan **Cetak PDF**.
- **Aturan:** Tes dikelompokkan dari judul ujian (kata Literasi/Numerasi dibuang): "Tes 1 Literasi" + "Tes 1 Numerasi" = "Tes 1", diurutkan menurut angka (atau tanggal bila tidak semua bernomor). Nilai tes = nilai **tertinggi** bila dikerjakan lebih dari sekali; rata-rata = rata-rata nilai Literasi & Numerasi yang ada. Tren membandingkan dua tes terakhir: **naik/turun bila selisih ≥ 3 poin** (`AMBANG_TREN` di `perkembangan.js`). Sesi yang diblokir tidak dihitung. Leaderboard memakai aturan yang sama dengan menu Leaderboard guru (hanya ujian berjudul/berkategori Literasi atau Numerasi).
- **Grafik** digambar sendiri (SVG, tanpa pustaka luar) sehingga tetap jalan tanpa internet dan menyesuaikan lebar layar HP.
- **Mode Server:** WAJIB tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version* (aksi baru `getPortalSiswa`, selain `getAnalisisMateri` dari versi sebelumnya). **Mode Lokal:** cukup ganti file.
- File baru: `perkembangan.js`, `portal-siswa.js`. File berubah: `index.html`, `app.js`, `Code.gs`, `analisis-materi.js`, `README.md`. **Unggah semuanya ke repositori.**

# v43y — Analisis Materi (materi yang kurang + saran belajar) di Portal Siswa & Portal Guru

- **Portal Siswa:** layar baru **Analisis Materi** dengan menu **Literasi** dan **Numerasi**. Klik salah satu → muncul submenu **materi yang perlu dipelajari lagi** (diurutkan dari yang paling lemah), **prioritas belajar**, dan tiap materi bisa dibuka untuk melihat persentase, **nomor soal yang keliru**, serta **Saran belajar**. Materi yang sudah baik tampil terpisah. Pintu masuk: kartu **Analisis Materi** di beranda peserta, menu pengguna (pojok kanan atas), dan tombol di layar hasil ujian.
- **Portal Guru:** menu baru **Analisis Materi** (di bawah Analisis Soal). Tampilan **Per Siswa** (nilai Literasi/Numerasi + daftar materi yang kurang, urut dari siswa yang paling banyak kurang, tombol *Detail* berisi saran belajar per materi) dan **Per Materi** (rata-rata kelas, jumlah & nama siswa yang kurang, saran tindak lanjut: remedial klasikal atau kelompok kecil). Filter **Jenis** (Literasi/Numerasi), **Kelas**, pencarian nama/materi, **Unduh Excel** (sheet Per Siswa, Per Materi, Detail Materi) dan **Cetak PDF**.
- **Cara menghitung:** "Materi" = kolom **Topik** pada soal di Bank Soal (bila kosong dipakai Subkategori; bila kosong juga, soal dikelompokkan sebagai "<judul ujian> (tanpa topik)"). **Isi kolom Topik pada soal agar analisis rinci.** Literasi/Numerasi ditentukan dari kata di judul ujian atau kategorinya (sama seperti Leaderboard). Penguasaan = skor diperoleh / skor maksimal soal pada materi itu (benar sebagian dihitung setengah, soal kosong 0, uraian yang belum dinilai tidak ikut dihitung). **Kurang < 60%, Cukup 60–79%, Baik ≥ 80%** (ubah konstanta `TH_KURANG` / `TH_BAIK` di `analisis-materi.js` bila perlu). Bila satu ujian dikerjakan lebih dari sekali, dipakai percobaan terakhir; sesi yang diblokir tidak dihitung.
- **Saran belajar** dibuat otomatis berdasarkan tingkat penguasaan dan kata kunci nama materi (mis. "ide pokok", "kosakata", "pecahan", "geometri", "data"). Daftar kata kunci ada di `BANK_SARAN` pada `analisis-materi.js` dan bisa ditambah/diubah sesuai materi di sekolah.
- **Privasi:** ujian yang oleh guru dimatikan opsi *Tampilkan detail jawaban* **tidak** ikut dianalisis di Portal Siswa (siswa diberi catatan); guru tetap melihatnya.
- **Mode Server:** WAJIB tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version* (aksi baru `getAnalisisMateri`; satu kali baca per sheet dan hasilnya ringkas, jadi cepat walau siswa banyak). Tanpa ini layar menampilkan pesan "Aksi tidak dikenal". **Mode Lokal:** cukup ganti file.
- File baru: `analisis-materi.js`. File berubah: `index.html`, `app.js`, `Code.gs`, `README.md`. **Unggah semuanya ke repositori.**

# v43x — Aktifkan / Nonaktifkan ujian (cegah token bentrok)

- **Tombol "▶ Aktifkan" / "⏸ Nonaktifkan" di setiap baris Kelola Ujian.** Kolom Status kini menampilkan keadaan sebenarnya: **Berlangsung**, **Akan datang**, **Selesai**, atau **Nonaktif**. Baris ujian nonaktif diredupkan dan tokennya dicoret.
- **Ujian nonaktif:** tokennya ditolak ("Ujian ini sedang tidak aktif"), tidak tampil di layar peserta (daftar token), dan siswa tidak bisa memulai sesi baru. **Siswa yang sudah mulai mengerjakan tetap bisa melanjutkan** sampai selesai. Nilai, rekap, dan soal tidak berubah; bisa diaktifkan lagi kapan saja.
- **Peringatan otomatis:** bila ada dua ujian atau lebih **berlangsung bersamaan untuk kelas yang sama**, muncul kotak kuning di atas tabel dengan tombol cepat untuk menonaktifkan salah satunya. Bila kelasnya dibatasi berbeda lewat **🔑 Token Kelas** (mis. 9A dan 9B), peringatan tidak muncul.
- **Perbaikan terkait:** (1) mengubah ujian lewat tombol **Ubah** tidak lagi mengaktifkan ulang ujian yang sedang dinonaktifkan; (2) bila ada dua ujian bertoken sama (mis. baris tersalin di Sheets), sistem memilih ujian yang aktif dan sedang dibuka, bukan sekadar yang pertama; (3) token ujian baru dijamin tidak sama dengan token ujian lain.
- **Mode Server:** fitur tombol Aktif/Nonaktif berjalan dengan `app.js` baru saja, tetapi pemblokiran **sesi baru** untuk ujian nonaktif, pemilihan token ganda, dan token unik butuh `Code.gs` baru: tempel ulang lalu *Deploy > Manage deployments > New version*. **Mode Lokal:** cukup ganti file.
- File berubah: `app.js`, `Code.gs`, `README.md`.

# v43w — Ubah nama Mapel/kategori di kartu Bank Soal

- **Tombol ✏️ pada kartu Mapel** (di sebelah tombol 🗑) untuk mengganti nama, mis. **Literasi → Literasi 1**. Tombol yang sama juga ada di halaman **Kelola Soal** ("✏️ Ubah Nama") dan di daftar **Kelola Kategori**.
- **Yang ikut berganti nama:** semua soal di Mapel itu (termasuk yang diarsipkan), kolom Kategori pada ujian yang memakainya, dan paket survei (Karakter/Sulingjar) milik Mapel itu, sehingga pasangan survei tetap tersambung. **Token dan warna kartu tetap.** **Judul ujian tidak berubah** (ubah sendiri di Kelola Ujian bila perlu).
- **Pengaman:** nama baru tidak boleh kosong, tidak boleh sama dengan nama lama, dan tidak boleh sama dengan Mapel lain milik Anda (tidak ada penggabungan otomatis). Soal milik guru lain tidak tersentuh. Perubahan huruf besar/kecil saja diperbolehkan.
- **Mode Server:** WAJIB tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version* (aksi baru `ubahNamaKategori`; satu kali baca dan satu kali tulis per sheet, jadi cepat walau soal banyak). Tanpa ini aplikasi menampilkan pesan "Aksi tidak dikenal". **Mode Lokal:** cukup ganti file.
- File berubah: `app.js`, `index.html`, `Code.gs`, `README.md`.

# v43v — Menu Leaderboard Survei (Survei Karakter + Sulingjar)

- **Menu baru "Leaderboard Survei"** di Portal Guru (di bawah Leaderboard). **Terpisah dari Leaderboard tes**: data, perhitungan, dan warna berbeda (banner hijau-tosca), sehingga nilai survei dan nilai tes tidak saling mempengaruhi.
- **Pilihan:** Tes 1, Tes 2, ... atau **Rata-rata Seluruh Tes**; **Semua Kelas** atau per kelas.
- **Kolom:** Rank | Nama Siswa | Kelas | **Survei Karakter** | **Sulingjar** (bersebelahan) | Nilai Akhir (rata-rata keduanya) | Kategori (Baik ≥ 75, Sedang 50–74,99, Perlu perhatian < 50) | Kesungguhan | Rank Kelas / Jml Tes. Arahkan kursor ke nilai pada mode satu tes untuk melihat nilai per dimensi.
- **Pasangan survei per tes:** Survei Karakter berasal dari ujian Numerasi dan Sulingjar dari ujian Literasi (pengaturan *Kelola Ujian > Survei Setelah Ujian*); keduanya dipasangkan per tes dengan nama ujian yang sama seperti Leaderboard tes. **Atur Tes** dibagi dengan Leaderboard tes.
- **Agar asal jawab tidak naik peringkat:** pengisian yang ditandai perlu dicek diberi tanda **⚠ dicek** dan bisa disembunyikan dengan satu kotak centang; kolom Kesungguhan ditampilkan di samping nilai.
- Podium Top 3, kartu ringkasan (termasuk rata-rata Kesungguhan dan jumlah pengisian perlu dicek), **Unduh Excel** (sheet sesuai pilihan + sheet per kelas; mode satu tes memuat nilai tiap dimensi), dan **Cetak PDF**.
- Label **Perlu tindak lanjut** pada Sulingjar (pengalaman tidak aman) sengaja **tidak** ditampilkan di leaderboard; tetap rahasia di tab Hasil Survei. Leaderboard survei hanya untuk guru.
- Tidak perlu mengganti `Code.gs` (memakai aksi yang sudah ada). Perubahan kecil di `leaderboard.js`: gaya sekarang berbasis kelas `.lb-root` agar dipakai bersama.
- File baru: `leaderboard-survei.js`. File berubah: `index.html`, `leaderboard.js`, `README.md`. **Unggah ketiganya (dan `leaderboard-survei.js`) ke repositori.**

# v43u — Menu Leaderboard (peringkat Literasi + Numerasi)

- **Menu baru "Leaderboard"** di Portal Guru (di bawah Rekap Nilai, plus tombol pintas di Dashboard). Menampilkan peringkat 1, 2, 3, dst. sampai siswa terakhir.
- **Pilihan peringkat:** **Tes 1**, **Tes 2**, ... atau **Rata-rata Seluruh Tes**; dan **Semua Kelas** atau **per kelas** (tombol pilihan, bukan menu dropdown).
- **Format tabel:** Rank | Nama Siswa | Kelas | **Literasi** | **Numerasi** (bersebelahan) | Nilai Akhir (rata-rata keduanya) | Kategori (Istimewa/Baik/Memadai/Kurang). Mode Semua Kelas menambah kolom *Rank Kelas*; mode Rata-rata menambah *Jml Tes*.
- **Tampilan:** banner judul, 6 kartu ringkasan, **podium Top 3** (emas/perak/perunggu), bilah warna per nilai, baris 3 teratas diwarnai. Ikut warna tema yang dipilih; di HP tabel bisa digeser.
- **Aturan peringkat:** nilai sama = peringkat sama (1, 2, 2, 4). Siswa yang baru mengerjakan salah satu (Literasi saja / Numerasi saja) diurutkan **setelah** siswa yang lengkap dan diberi tanda "Belum lengkap" (bisa disembunyikan). Siswa **diblokir** tidak diikutkan kecuali dicentang. Bila ada beberapa percobaan pada tes yang sama, dipakai nilai tertinggi. Rata-rata Seluruh Tes = rata-rata semua Literasi dan rata-rata semua Numerasi yang diikuti, lalu dirata-ratakan.
- **Cara mengenali Tes 1/Tes 2:** otomatis dari judul ujian — kata *Literasi*/*Numerasi* menentukan jenisnya, sisa judul menjadi nama tes. Contoh: "Tes 1 - Literasi" + "Tes 1 - Numerasi" = **Tes 1**. Bila penamaan ujian berbeda, klik **Atur Tes** untuk menentukan jenis dan nomor tes tiap ujian (tersimpan di browser ini).
- **Unduh Excel** (sheet sesuai pilihan + satu sheet per kelas yang diurutkan di dalam kelasnya; mode Rata-rata memuat nilai tiap tes) dan **Cetak PDF** (kop sekolah, tabel A4).
- **Tombol Segarkan** mengambil nilai terbaru. Tidak perlu mengganti `Code.gs` (memakai aksi yang sudah ada). Mode Lokal & Mode Server sama-sama didukung.
- File baru: `leaderboard.js` (gayanya tertanam di dalamnya). File berubah: `index.html`, `README.md`. **Unggah `leaderboard.js` dan `index.html` ke repositori.**

# v43p — Nilai survei (jawaban terbaik = skor tertinggi) + evaluasi kelas

- **Nilai Survei 0–100** per siswa, per dimensi, dan rata-rata: skor butir 1–4; jawaban terbaik = 4 (Sangat setuju/Selalu untuk pernyataan positif; Tidak pernah untuk pernyataan negatif, misal perundungan). Nilai dimensi = (rata-rata skor − 1) ÷ 3 × 100.
- **Hasil Survei (guru):** panel **Evaluasi** (dimensi bernilai < 75, urut dari terendah, butir paling rendah, saran pembiasaan di kelas / tindak lanjut sekolah), tabel **rata-rata per kelas**, dan baris rata-rata (semua siswa & per kelas) di bagian bawah Excel.
- Istilah "indeks" diganti "nilai" di seluruh tampilan; kolom Rekap Nilai: "Nilai Survei Karakter" / "Nilai Sulingjar". Pembahasan menampilkan rata-rata skor (mis. 3,2 dari 4).
- Ujian baru: kotak "Tampilkan nilai survei (per dimensi) ke siswa" aktif secara bawaan. **Nilai Kesungguhan** tetap ada sebagai penyeimbang asal jawab.

# v43o — Nilai Kesungguhan survei (anti asal jawab)

- Setiap pengisian survei kini mendapat **Nilai Kesungguhan 0–100** (Sangat teliti ≥ 80, Cukup teliti 60–79, Asal-asalan < 60). Komponen: **waktu membaca** (rata-rata detik per butir), **variasi jawaban** (pola pilihan yang sama terus), dan **konsistensi** pernyataan berlawanan (bila set butir punya kolom Pasangan; tanpa pasangan bobot dialihkan ke dua komponen lain).
- Nilai ini mengukur **ketelitian mengisi, bukan "baik/buruknya" jawaban**: siswa yang jujur tetapi indeksnya rendah tetap bisa bernilai kesungguhan tinggi, sehingga siswa tidak terdorong memilih jawaban "yang bagus".
- **Siswa** melihat nilainya di layar "Survei Terkirim" (selalu tampil), dan diberi perkiraan nilai pada peringatan sebelum mengirim. Intro survei menjelaskan bahwa asal jawab menurunkan nilai.
- **Guru:** kolom Survei di Rekap Nilai memuat "Kesungguhan N · kategori"; tab Hasil Survei punya kolom dan rata-rata Nilai Kesungguhan; Excel rekap & Excel Hasil Survei memuat kolomnya; Pembahasan Survei menampilkan rincian komponen.
- Data lama (tanpa nilai) tetap terbaca; kolom nilainya kosong.

# v43n — Survei per indikator (matriks) + panel Halaman Kuesioner

- **Survei Karakter & Sulingjar bawaan kini berbentuk matriks per indikator (dimensi):** satu halaman = satu dimensi, maksimal 6 pernyataan ke bawah dengan 4 kolom jawaban (Karakter jadi 6 halaman). Semua butir Karakter memakai skala Setuju.
- **Panel "Halaman Kuesioner"** di kiri: nomor halaman hijau = lengkap, merah = ada yang belum dijawab, abu-abu = belum dibuka; klik untuk loncat. Di HP panel berada di atas.
- **Perbaikan tampilan:** gaya survei sekarang tertanam di `survei.js` (file `survei.css` dihapus), sehingga dialog "Periksa kembali jawaban" dan pilihan jawaban tampil benar walau file CSS tidak ikut terunggah ke GitHub Pages. WAJIB mengunggah `survei.js` terbaru dan `index.html`, `app.js` ke repositori.
- Template Word Karakter & Sulingjar sudah memuat kolom Halaman per dimensi; ubah angka Halaman untuk mengatur pengelompokan.

# v43m — Tampilan matriks survei (gaya ANBK)

- **Beberapa pernyataan per halaman** dalam tabel: kolom pernyataan + 4 kolom pilihan jawaban, petunjuk di atas tabel, kode kecil di ujung pernyataan, "Halaman X dari Y", tombol lanjut aktif setelah **semua baris** halaman terisi. Di HP tabel otomatis menjadi daftar bertumpuk.
- **Skala baru "Kurang"**: Tidak setuju · Kurang setuju · Setuju · Sangat setuju (skor tetap 1–4). Sulingjar bawaan kini memakai skala ini dan tampil dalam matriks 6 butir per halaman.
- **Template Word** bertambah kolom **Halaman**, **Kode**, **Petunjuk** (landscape). Halaman sama pada butir berurutan = tampil satu tabel (skala harus sama); kosong = satu butir per halaman seperti sebelumnya. Template lama (tanpa kolom baru) tetap bisa diimpor.
- File baru `contoh-sulingjar-matriks.docx`: contoh 6 butir kesiapsiagaan bencana sesuai tangkapan layar (1 halaman).

# v43l — Butir survei bisa diganti per latihan, hasil survei di Rekap Nilai, pembahasan survei

- **Template Word butir survei:** `template-survei-karakter.docx` dan `template-survei-sulingjar.docx` (sudah berisi 36 butir bawaan; kolom No, Dimensi, Skala, Arah, Pernyataan, Pasangan). Ubah isinya untuk tiap latihan, lalu di **Kelola Ujian → Survei Setelah Ujian → Impor butir dari Word → Simpan Ujian**. Tanpa impor, dipakai butir bawaan. Tabel survei juga boleh diletakkan di bawah tabel soal pada file Word yang sama (impor soal melewatinya).
- **Rekap Nilai:** kolom hasil survei (Indeks Karakter / rata-rata indeks Sulingjar + kategori, tanda ⚠ bila pengisian perlu dicek) tepat di samping nilai tes; Excel rekap ikut memuat indeks tiap dimensi.
- **Detail Jawaban (guru & siswa):** ada dua tab, **Pembahasan Soal** dan **Pembahasan Survei** (indeks per dimensi, tafsir, jawaban & skor tiap butir, saran tindak lanjut). Siswa hanya melihat pembahasan survei bila kotak "Tampilkan ringkasan indeks ke siswa" dicentang.
- Mode Server: tempel ulang `Code.gs` + *New version* (kolom `survei_butir` di sheet Ujian dibuat otomatis).

# v43k — Survei Karakter & Survei Lingkungan Belajar (Sulingjar) setelah ujian

- **Alur siswa:** tes → (unggah bukti orak-orik bila aktif) → **survei** → nilai. Setelah ujian **Numerasi** muncul **Survei Karakter** (36 butir, 6 dimensi Profil Pelajar Pancasila); setelah ujian **Literasi** muncul **Sulingjar** (36 butir: kualitas pembelajaran, iklim keamanan, kebinekaan, inklusivitas, kesetaraan gender). Tampilan satu butir per halaman gaya ANBK, 4 pilihan jawaban tanpa pilihan tengah.
- **Mengaktifkan:** Kelola Ujian → *Survei Setelah Ujian*: Nonaktif / **Otomatis** (judul atau kategori memuat "Numerasi" → Survei Karakter, "Literasi" → Sulingjar) / pilih manual. Ujian baru otomatis diset *Otomatis*; ujian lama tetap Nonaktif sampai diubah. Kotak *Tampilkan ringkasan indeks ke siswa* khusus latihan (ANBK/TKA asli tidak menampilkannya).
- **Penskoran (meniru ANBK):** tidak ada jawaban benar/salah. Tiap butir diberi skor 1–4 (butir bernada negatif dibalik), **indeks dimensi = (rata-rata − 1) ÷ 3 × 100** (skala 0–100). Survei Karakter juga punya Indeks Karakter (rata-rata 6 dimensi). Kategori Baik ≥ 75, Sedang 50–74,99, Perlu perhatian < 50 hanya **acuan latihan**, bukan ambang resmi.
- **Agar siswa tidak asal jawab:** semua butir wajib dijawab; waktu per butir, pola jawaban seragam, dan pasangan pernyataan berlawanan yang dijawab saling bertentangan dicek. Bila mencurigakan, siswa diingatkan **sekali** sebelum kirim (Periksa Kembali / Tetap Kirim) dan guru melihat label **Perlu dicek** beserta alasannya.
- **Portal guru → menu baru "Hasil Survei":** rata-rata indeks per dimensi, 5 butir terendah (bahan perbaikan Rapor Pendidikan), tabel per siswa (indeks, durasi, kualitas pengisian), filter kelas/nama, unduh Excel (indeks + jawaban per butir). Pada Sulingjar, siswa yang menjawab *Beberapa kali/Sering* pada butir pengalaman tidak aman (perundungan, kekerasan, hukuman fisik, pelecehan) diberi label **Perlu tindak lanjut** — tangani secara rahasia.
- **Pemulihan:** bila siswa menutup halaman sebelum survei terkirim, saat membuka ujian itu lagi ia diarahkan kembali ke survei (jawaban sementara tersimpan di perangkat). Menghapus nilai/mereset sesi ikut menghapus hasil survei.
- **Butir adalah butir latihan buatan sendiri** mengikuti dimensi ANBK, bukan salinan butir resmi. Teks butir bisa diubah di `survei.js` (blok `JENIS`; id butir jangan diganti).
- **Pasang:** ganti semua file. **Mode Server:** tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version* (sheet **Survei** serta kolom `survei` & `survei_tampil` di sheet Ujian dibuat otomatis; aksi baru `getSurveiSesi`, `simpanSurvei`, `getRekapSurvei`). **Mode Lokal:** cukup ganti file.
- File baru: `survei.js`. File berubah: `app.js`, `index.html`, `Code.gs`, `README.md`.

# v43d — Kategori nilai di Portal Guru, nama ANBK SMP Negeri 2 Seririt, tema ANBK untuk guru, akun format TP

- **Kategori nilai di sisi guru:** Rekap Nilai kini punya kolom **Kategori** (Istimewa ≥ 95, Baik ≥ 76,67, Memadai 50–76,66, Kurang < 50; warna sama dengan layar siswa), filter kategori di kotak "Semua Hasil", ringkasan jumlah per kategori, lencana kategori di Detail Jawaban, kolom Kategori di Cetak Detail Kelas & Cetak Detail Siswa, serta di unduhan Excel (rekap nilai & evaluasi jawaban). Status Lulus/Remedial (berdasarkan KKM ujian) tetap ada.
- **Nama aplikasi:** bawaan kini **ANBK SMP Negeri 2 Seririt** (sidebar/topbar guru, judul tab, ikon iOS). Nama lama "CBT Sekolah" yang masih tersimpan otomatis diganti; nama kustom lain di Pengaturan > Identitas Aplikasi tidak diubah.
- **Tema baru "ANBK Pusmendik"** (Pengaturan > Tampilan > Galeri Gaya, paling atas): pita header biru bertingkat dengan logo Tut Wuri Handayani + SMPN 2 Seririt, sidebar biru, menu aktif putih, kartu putih bayangan lembut, tombol kapsul biru, tabel berheader biru, font Poppins. Klik kartunya lalu **Simpan**. Tema lain tidak berubah.
- **Username & password otomatis** mengikuti Kartu Login TKA: username `TP` + 13 angka (mis. `TP2206005700018`), password 6 angka + `*` (mis. `187377*`). Berlaku untuk tombol 🪄/🎲, tambah siswa manual, dan impor yang kolom username/password-nya kosong. Username/password yang diisi manual atau dari file tetap dipakai apa adanya.
- File berubah: `app.js`, `anbk.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah (tema tersimpan lewat aksi `simpanTema` yang sudah ada). Versi tampilan 44.

# v43 — Tampilan Peserta ANBK (Simulasi TKA)

> **Pembaruan v43c — kategori hasil siswa:** layar hasil (setelah bukti orak-orik bila aktif) tidak lagi menampilkan Lulus/Perlu Remedial, melainkan **Kurang** (nilai di bawah 50, merah), **Memadai** (50 sampai di bawah 76,67, oranye), **Baik** (76,67 atau lebih, hijau), dan **Istimewa** (95,00 atau lebih, ungu). Warna berlaku pada lencana, ikon, cincin nilai, angka, dan garis atas kartu. Nilai & pesan guru tetap tampil. Rekap/detail/cetak/ekspor di sisi guru tetap memakai Lulus/Remedial berdasarkan KKM ujian.


> **Pembaruan v43b:** memakai logo Tut Wuri Handayani asli (`icons/tutwuri.png`) dan menambah logo SMP Negeri 2 Seririt (`icons/smpn2.png`) di semua header serta Kartu Login. Tampilan HP disesuaikan dengan tangkapan layar ANBK: header bertingkat, tombol soal berupa ikon, kolom pertanyaan bergaris titik. Pada *Konfirmasi data Peserta*, peserta kini **mengetik Nama Peserta dan memilih Tanggal Lahir** (Hari/Bulan/Tahun) seperti ANBK asli; nama (huruf besar/kecil & spasi diabaikan) dan tanggal harus cocok dengan data siswa, kalau tidak token tidak diproses. Bila tanggal lahir siswa kosong di data, pemeriksaan tanggal dilewati.


Sisi **peserta/siswa** kini meniru aplikasi ANBK (Pusmendik) agar siswa kelas 9 terbiasa sebelum TKA. Semua fitur v42 (portal guru, bank soal, impor Word, anti-curang, bukti orak-orik, rekap, cetak detail jawaban, mode server Google Sheets) tetap sama.

**Alur peserta:** Login (username & password dari Kartu Login) → *Konfirmasi data Peserta* (username, nama, jenis kelamin, mata ujian, tanggal lahir, **token**) → *Konfirmasi Tes* (nama tes, status, waktu, alokasi) → layar soal → *Konfirmasi Tes* (SELESAI TES / KEMBALI) → hasil (+ bukti orak-orik bila diaktifkan guru).

**Layar soal:** "Soal nomor N", tombol INFORMASI SOAL, Sisa Waktu, Daftar Soal (modal kotak nomor), ukuran font A A A, soal kiri / pertanyaan kanan dengan garis titik, tombol Soal sebelumnya (merah) / Ragu-ragu (kuning) / Soal berikutnya (biru) → Selesai pada soal terakhir. Jawaban tersimpan seperti sebelumnya (autosave, cache lokal).

**Format soal (tanpa mengubah bank soal lama):**
- Pilihan ganda → bulatan; **PG kompleks (checkbox)** → kotak dengan petunjuk "Jawaban benar lebih dari satu".
- **Benar/Salah per pernyataan** → buat soal bertipe *Menjodohkan* dengan kolom kanan `Benar` dan `Salah`; tampil sebagai tabel "Pernyataan | Benar (1) | Salah (2)". Menjodohkan lain tampil sebagai tabel pilihan.
- **Stimulus di kiri, pertanyaan di kanan:** tulis stimulus, lalu satu baris berisi `---` (atau `[[PISAH]]`), lalu pertanyaan. Tanpa penanda: gambar soal di kiri (bila ada) dan pertanyaan di kanan; tanpa gambar = satu kolom.

**Data siswa sesuai Kartu Login:** kolom baru *NISN, Tempat Lahir, Tanggal Lahir, Jenis Kelamin*. Impor .xlsx/.csv membaca kolom dari **judul** (urutan bebas): Nama Peserta, NISN, Tempat Lahir, Tanggal Lahir (atau satu kolom "Tempat, Tanggal Lahir"), Jenis Kelamin (L/P), Kelas, Username, Password. Username/password dari file dipakai apa adanya. Siswa dengan username/NISN yang sama diperbarui, tidak digandakan. Format lama (nama, kelas, username, password) tetap bisa.

**Cetak Kartu Login:** Data Siswa → *🪪 Cetak Kartu Login* (logo, judul 3 baris yang bisa diubah, QR, Nama, NISN, TTL, Username, Password; 8 atau 3 kartu per A4, per kelas). **QR**: memindainya membuka aplikasi dengan username & password sudah terisi (tinggal tekan Login).

**Token di layar peserta:** kotak *Tampilkan token di layar peserta* (Data Siswa). Aktif = token ujian yang sedang dibuka tampil di kartu "Token : ..." dan Mata Ujian terisi (seperti simulasi TKA, cocok untuk latihan). Matikan untuk ujian sungguhan — siswa harus mengetik token dari guru.

**Portal guru:** buka dengan tautan kecil *Portal Guru* di bagian bawah halaman login (atau alamat `...#guru`).

**Pasang:** ganti semua file. **Mode Server:** tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version* (kolom baru otomatis dibuat di sheet Siswa; aksi baru `getTokenAktif`, `getPengaturanTokenSiswa`, `simpanPengaturanTokenSiswa`). **Mode Lokal:** cukup ganti file.
File baru: `anbk.css`, `anbk.js`, `icons/anbk-logo.svg`, `icons/anbk-batik.svg`. Logo Tut Wuri Handayani adalah gambar ulang SVG; ganti `icons/anbk-logo.svg` bila Anda punya berkas resmi.

# v41 — Perbaikan cetak: gambar pada opsi & kartu panjang

- Perbaikan tata letak cetak PDF: soal dengan gambar (di soal maupun di opsi) tidak lagi menyisakan halaman setengah kosong atau baris opsi yang membesar. Contoh uji: 5 halaman menjadi 2 halaman.
- Gambar opsi tampil di samping teks opsi; kartu yang lebih tinggi dari satu halaman boleh terpotong antar halaman. Detail yang kosong dari server dianggap gagal dimuat pada Cetak Detail Kelas.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. Versi tampilan 41.

# v40 — Cetak Detail Kelas (PDF) di Rekap Nilai

- Tombol baru **🖨 Cetak Detail Kelas (PDF)** di toolbar Rekap Nilai. Pilih ujian dan **Filter Kelas** (bisa juga cari / Lulus-Remedial), lalu klik: aplikasi mengambil detail jawaban semua siswa yang tampil dan membuka dialog cetak (pilih *Save as PDF*).
- **Halaman 1**: daftar nama, kelas, nilai, status, dan jumlah soal belum benar (urut kelas lalu nama). Setelah itu **tiap siswa mulai di halaman baru** dengan banner nama + nilai, ringkasan, dan soal yang salah beserta jawaban siswa, kunci, dan pembahasan. Siswa yang semua benar tetap punya bagian dengan keterangan "Semua jawaban benar".
- Nama siswa juga tertera di setiap kartu soal sehingga halaman lanjutan tetap jelas milik siapa. Siswa yang detailnya gagal dimuat dicatat di halaman 1.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. Tidak ada perubahan `Code.gs`. Versi tampilan 40.

# v39 — Perbaikan Detail Jawaban: area kosong & cetak PDF blank

- **Detail Jawaban (layar)**: jendela kini berupa kolom tetap — judul & tombol selalu terlihat, hanya daftar soal yang bisa di-scroll (tidak ada scroll ganda).
  Baris/paragraf kosong berlebih di awal & akhir soal, opsi, dan pembahasan (sering ikut dari impor Word) otomatis dibuang, sehingga tidak ada lagi ruang kosong panjang.
- **Cetak / PDF**: sekarang membuat lembar cetak khusus A4 — kop sekolah (logo & nama), judul laporan, identitas siswa (nama, kelas, nilai, status, waktu selesai),
  ringkasan, daftar nomor yang perlu dievaluasi, lalu kartu soal yang ringkas. Warna selalu terang (tema gelap tidak ikut) sehingga **tidak blank lagi**.
  Opsi pendek ditata 2 kolom, gambar dibatasi ukurannya, kartu tidak terpotong antar halaman, ada nomor halaman. Nama file PDF otomatis "Detail Jawaban - Nama - Kelas".
- File berubah: `app.js`, `style.css`, `index.html` (versi), `README.md`. Tidak ada perubahan `Code.gs`. Versi tampilan 39.

# v38 — Detail Jawaban per Siswa di Rekap Nilai (untuk evaluasi guru)

Guru kini bisa melihat **soal mana yang dijawab salah oleh tiap siswa dan apa jawaban siswa tersebut**, sebagai bahan evaluasi/remedial.

- **Rekap Nilai**: tombol **🔍 Detail Jawaban** di setiap baris siswa. Membuka jendela berisi nama, kelas, nilai, status Lulus/Remedial, ringkasan
  (benar / sebagian benar / salah / tidak dijawab / perlu dikoreksi), dan daftar **nomor soal yang perlu dievaluasi**.
- Tab **Yang Salah / Belum Benar** (default) dan **Semua Soal**. Tiap soal menampilkan pertanyaan, gambar, **jawaban yang dipilih siswa** (merah),
  **kunci jawaban** (hijau), skor, dan pembahasan. Mendukung pilihan ganda, kompleks, benar/salah, menjodohkan, dan uraian.
- Urutan opsi yang tampil **sama dengan yang dilihat siswa** (opsi teracak diterjemahkan dengan benar). Nomor soal mengikuti lembar siswa tersebut
  (soal diacak per siswa).
- Tombol **Sebelumnya / Berikutnya** untuk berpindah antar siswa (mengikuti Filter Kelas, cari, dan filter Lulus/Remedial yang sedang aktif).
- **Cetak / PDF**: mencetak (atau menyimpan PDF) detail siswa yang sedang dibuka, untuk diberikan ke siswa. Mengikuti tab yang tampil.
- **⬇ Evaluasi Jawaban Salah** (toolbar Rekap Nilai): unduh Excel untuk semua siswa yang sedang tampil — sheet *Ringkasan* (1 baris per siswa)
  dan sheet *Jawaban Salah* (1 baris per soal yang salah: pertanyaan, jawaban siswa, kunci, status, skor, pembahasan).
- Guru **selalu** boleh melihat detail ini, walau opsi *Izinkan siswa melihat detail jawaban* dimatikan pada ujian (opsi itu hanya membatasi siswa).
- **Mode Server**: tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version* (aksi `getDetailJawaban` kini menerima `guruId`).
  Tidak ada kolom/sheet baru. **Mode Lokal**: cukup ganti `app.js`, `index.html`, `style.css`.
- File berubah: `app.js`, `index.html`, `style.css`, `Code.gs`, `README.md`. Versi tampilan 38.

# v37 — Filter Lulus / Remedial di Rekap Nilai

- Pilihan **Semua Hasil / ✅ Lulus / 🔁 Remedial** di Rekap Nilai, bisa digabung dengan Filter Kelas, kotak cari, dan *Diblokir saja*.
- Info di atas tabel menampilkan jumlah lulus dan remedial dari yang sedang tampil. Unduh "sesuai filter" dan Hapus Semua Nilai mengikuti filter ini.
- File berubah: `app.js`, `index.html`, `style.css` (versi), `README.md`. Versi tampilan 37.

# v36 — Filter "Diblokir saja"

- **Data Siswa**: kotak centang *🚫 Akun diblokir saja (N)* di samping kotak cari; hanya akun yang diblokir guru yang tampil (bisa digabung dengan Filter Kelas & cari).
- **Pemantauan Ujian** dan **Rekap Nilai**: kotak centang *🚫 Diblokir saja (N)* untuk siswa yang sesi ujiannya diblokir karena melewati batas pelanggaran.
- Angka (N) = jumlah yang diblokir; merah bila ada. Ikut diperbarui oleh tombol Segarkan. "Hapus Semua Nilai"/unduh di Rekap mengikuti filter yang tampil.
- File berubah: `app.js`, `index.html`, `style.css` (versi), `README.md`. Versi tampilan 36.

# v35 — Peringatan pindah aplikasi/tab juga muncul di iPhone

- Peringatan *"Wajib Unggah Bukti"* saat siswa berpindah tab/aplikasi kini tampil di SEMUA perangkat, termasuk iPhone/iPad yang tidak mendukung layar penuh
  (sebelumnya hanya perangkat yang mendukung layar penuh). Di perangkat tanpa layar penuh, tombol peringatan berbunyi *"Mengerti, Lanjut Unggah"*.
- Masa tenggang saat membuka kamera/galeri tetap berlaku. File berubah: `app.js`, `index.html`, `style.css` (versi), `README.md`. Versi tampilan 35.

# v34 — Halaman unggah bukti wajib layar penuh

- Selama bukti **belum terkirim** (wajib: belum ada foto terkirim, atau ada foto yang masih diproses/dikirim/gagal), halaman unggah masuk **layar penuh**.
- **Keluar layar penuh** (Esc, dll.) atau **pindah tab/aplikasi**: muncul peringatan *"Wajib Unggah Bukti"*; tombolnya mengembalikan ke layar penuh.
- Bila browser menolak layar penuh otomatis (mis. halaman dimuat ulang), muncul **penutup "Wajib Layar Penuh"** dengan tombol *Masuk Layar Penuh* sampai siswa menekannya.
- Di Chrome/Edge, tombol **Esc dikunci** (harus ditahan beberapa detik untuk keluar) bila didukung.
- **Kamera/galeri tetap bebas dipakai**: ada masa tenggang saat memilih foto, jadi tidak dianggap meninggalkan halaman.
- Tidak menambah hitungan pelanggaran (nilai sudah tersimpan). Pembatasan hilang otomatis setelah semua foto berstatus **Terkirim**; layar penuh ditutup saat nilai ditampilkan.
- Perangkat tanpa dukungan layar penuh (mis. iPhone) dilewati agar siswa tidak tertahan.
- Pemblokiran tombol Back/F5/Keluar dari v31 tetap berlaku. File berubah: `app.js`, `index.html`, `style.css` (versi), `README.md`. `Code.gs` & `config.js` tidak berubah. Versi tampilan 34.

# v33 — Sidebar guru lebih lega: Mode Server & Opsi Cadangan dipindah ke Pengaturan

- **Dihapus dari sidebar**: kotak "Mode: Server (Google Sheets)…" dan blok "Opsi Cadangan". Sidebar kini hanya menu + info akun + Keluar.
- **Pengaturan**: status koneksi tetap tampil di panel *Koneksi Google Sheets* (lengkap dengan interval sinkron); panel baru *Opsi Cadangan*
  (tombol Kirim ke Spreadsheet) muncul otomatis hanya saat Mode Server aktif. Tombol "Tarik Data Terbaru" diganti tombol **Segarkan** di tiap halaman.
- File berubah: `app.js`, `index.html`, `style.css` (nomor versi), `README.md`. `Code.gs` & `config.js` tidak berubah. Versi tampilan 33.

# v32 — Tombol "Segarkan" di halaman guru (data terbaru tanpa memuat ulang halaman)

Masalah: untuk melihat nilai siswa yang baru mengirim, guru harus memuat ulang seluruh halaman lalu memilih lagi jenis ujian dan kelas.

- **Tombol 🔄 Segarkan** kini ada di: **Rekap Nilai**, **Log Pelanggaran**, **Analisis Soal**, **Pemantauan Ujian**, **Kelola Ujian**,
  **Bank Soal**, **Data Siswa**, **Status Login**, dan **Dashboard**. Ikon berputar selama data diambil.
- **Pilihan tetap**: ujian yang dipilih, Filter Kelas, dan kotak cari TIDAK berubah. Hanya isi tabel yang diperbarui, jadi nilai siswa
  yang baru mengirim langsung muncul di tempat yang sama.
- Di sebelah tombol tampil **"Diperbarui jj.mm.dd"** (juga ikut berubah saat pembaruan otomatis berjalan di Mode Server).
- **Centang di Rekap Nilai tidak hilang** saat disegarkan (aman bila sedang memilih nilai untuk dihapus).
- **Bila gagal terhubung**, tabel sebelumnya tetap tampil (tidak dikosongkan) dan muncul pemberitahuan.
- Belum memilih ujian: tombol hanya menyegarkan daftar ujian dan mengingatkan untuk memilih ujian.
- Bekerja di Mode Server maupun Mode Lokal.
- File berubah: `app.js`, `style.css` (hanya nomor versi), `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah. Versi tampilan 32.

# v31 — Siswa tidak bisa meninggalkan halaman unggah bukti sebelum foto terkirim (screenshot tetap bebas)

**Penjaga halaman unggah bukti orak-orik.** Terkunci bila bukti WAJIB dan belum ada satu foto pun terkirim, atau ada foto yang
masih diproses / dikirim / gagal. Mode *boleh dilewati*: terkunci hanya selama ada foto yang belum selesai terkirim.
Kunci terbuka otomatis setelah semua foto berstatus **Terkirim** (banner berubah dari oranye ke hijau).

- **Tombol Back / geser kembali (HP)**: dibatalkan, siswa tetap di halaman, muncul peringatan *"Bukti belum diunggah dan dikirim ke
  server. Anda tidak bisa meninggalkan halaman ini. Unggah terlebih dahulu foto bukti…"*. Ditekan berkali-kali tidak menumpuk.
- **F5, Ctrl+R, Ctrl+Shift+R, Cmd+R, Alt+Kiri**: diblokir + peringatan yang sama.
- **Tombol Keluar/logout**: ditahan sampai bukti terkirim.
- **Menutup tab / tombol muat-ulang browser**: memunculkan peringatan bawaan browser (browser tidak mengizinkan teks kustom
  atau pemblokiran total untuk aksi ini).
- **Tarik-untuk-muat-ulang di HP** dicegah (`overscroll-behavior`).
- **Bila halaman tetap sampai dimuat ulang / tab ditutup lalu dibuka lagi di tab yang sama**: siswa langsung DIKEMBALIKAN ke halaman
  unggah (bukan beranda), foto yang sudah terkirim tampil kembali berstatus Terkirim, lalu setelah selesai nilai tampil.
  (Bila sampai login ulang dari awal dan belum ada foto, jalur pemulihan v25 dari server tetap berlaku.)
- **Sesi diblokir karena pelanggaran** (melebihi batas) kini juga melewati langkah unggah bukti bila fitur diaktifkan.
- **Screenshot BEBAS di halaman unggah, halaman nilai akhir, dan detail jawaban**: aplikasi tidak memblokir PrintScreen,
  Win+Shift+S, Alt+PrintScreen, Ctrl+P, klik kanan, maupun salin; anti-curang sudah nonaktif sejak ujian dikumpulkan, jadi berpindah
  jendela (mis. ke Snipping Tool) tidak menimbulkan pelanggaran/peringatan.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah. Versi tampilan 31.

# v30 — Penampil gambar bukti orak-orik untuk guru: perbesar, perkecil, putar

Masalah: foto coretan siswa sering tampil menyamping (teks vertikal) dan berada di kotak yang harus digulir sehingga sulit dibaca.

- **Toolbar di atas gambar** (selalu terlihat): **Perkecil**, indikator zoom (%), **Perbesar**, **Putar Kiri**, **Putar Kanan**, **Pas Layar**.
  Putar memutar 90° per klik dan otomatis memas ulang gambar agar tampil utuh.
- **Klik gambar** = zoom cepat 250% di titik yang diklik; klik lagi = kembali pas layar.
- **Roda mouse** = zoom di titik kursor · **seret (drag)** = geser saat diperbesar · **cubit 2 jari** di HP/tablet = zoom.
- **Keyboard**: `+` perbesar, `-` perkecil, `0` pas layar, `R` putar kanan, `L` putar kiri, `←` `→` pindah foto, `Esc` tutup.
- Zoom 50%–800%; gambar tidak bisa terseret keluar dari kanvas.
- **Arah putar diingat per foto** (di browser guru): buka ulang foto yang sama langsung tampil benar. Foto yang belum pernah diputar
  mengikuti arah putar terakhir (satu HP biasanya satu orientasi). Pindah foto mereset zoom/geser.
- Gaya penampil disuntik dari `app.js` (aman dari cache `style.css`). Versi tampilan 30.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah dari v29.

# v29 — Kamera web untuk laptop/PC pada unggah bukti orak-orik

Masalah: di laptop, tombol *Kamera* malah membuka pemilih file (sama seperti *Galeri*). Penyebab: atribut `capture` pada input file
hanya dipahami browser HP/tablet; di laptop/PC browser mengabaikannya.

- **Laptop/PC**: tombol *Kamera* (tombol besar, tile "+", maupun lembar pilihan "+") kini membuka **webcam langsung di browser**:
  pratinjau langsung, tombol jepret bulat, lalu *Ulangi* / *Simpan & Ambil Lagi* (untuk beberapa lembar coretan berturut-turut) /
  *Gunakan Foto*. Foto tidak dibalik (mirror) agar tulisan terbaca benar. Kamera dimatikan (lampu indikator padam) saat ditutup.
- Bila ada lebih dari satu kamera: tombol *Ganti Kamera*. Kamera belakang dipilih otomatis jika tersedia; resolusi ideal 1920×1080.
- Pesan jelas bila izin kamera ditolak (cara mengizinkan), kamera tidak ada, atau sedang dipakai aplikasi lain (Zoom/Meet), plus
  tombol *Coba Lagi* dan *Pilih dari Galeri*. Bila browser tidak mendukung kamera (mis. bukan HTTPS), otomatis membuka pemilih file.
- **HP/tablet (termasuk iPad)**: tetap memakai aplikasi kamera bawaan lewat `capture` seperti sebelumnya.
- Foto dari webcam melewati alur yang sama dengan foto lain: diproses, diunggah, diverifikasi server, dicoba ulang otomatis.
- Pertama kali dipakai, browser meminta izin kamera (klik *Izinkan*). Situs harus dibuka lewat HTTPS (GitHub Pages sudah HTTPS).
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah. Versi tampilan 29.

# v28 — Tombol "+" tambah foto kini bisa diklik penuh (pilih Kamera / Galeri) + tombol lebih timbul

Masalah: di halaman unggah bukti orak-orik, tombol "+" besar hanya hiasan; yang bisa diklik hanya tombol kecil Kamera & Galeri.

- **Klik di mana pun pada tile "+ Tambah foto"** (lingkaran "+", tulisan, atau area tile) kini membuka **lembar pilihan**:
  *Ambil Foto* (kamera) atau *Pilih dari Galeri* (boleh banyak foto sekaligus), plus tombol Batal. Esc / klik latar menutupnya.
  Bisa juga dengan keyboard (Tab ke tile lalu Enter/Spasi).
- Kamera/galeri dipicu **langsung dari klik pilihan** (tanpa jeda), sehingga tetap diizinkan browser di iPhone/Safari.
- **Tombol Kamera & Galeri di bawah "+" tetap berfungsi langsung** (tanpa lembar pilihan) dan tampil **lebih timbul**: bayangan,
  efek terangkat saat disorot, Kamera berwarna solid & Galeri berbingkai, ukuran lebih besar dan lebar penuh.
- Lembar pilihan tidak bisa dibuka saat foto sedang diperiksa ke server atau saat kuota 10 foto sudah penuh.
- Gaya lembar pilihan disuntik dari `app.js` (seperti dialog), jadi tidak bergantung pada `style.css` di cache. Versi tampilan 28.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah.

# v27 — Tata letak soal bergambar yang presisi (tanpa menggulir untuk melihat jawaban)

Masalah: gambar soal tampil sebesar ukuran aslinya sehingga siswa harus menggulir ke bawah dulu untuk melihat pilihan jawaban.

- **Gambar soal dibatasi tingginya** (±44% tinggi layar, maks. 420 px; di HP ±40%) dan tetap proporsional (tidak gepeng). Tetap
  menghormati tombol *Ukuran soal* (A− / A+). Klik gambar = perbesar penuh (lightbox, bisa zoom & geser) seperti sebelumnya.
- **Layar lebar (≥ 1100 px) + soal bergambar → DUA KOLOM**: teks soal & gambar di kiri, **pilihan jawaban di kanan** (menempel saat
  digulir), jadi soal, gambar, dan semua jawaban terlihat sekaligus. Di kolom ini gambar boleh lebih besar (±60% tinggi layar,
  maks. 560 px). Soal tanpa gambar tetap satu kolom lebar. Berlaku juga untuk uraian, menjodohkan, dan pilihan ganda kompleks.
- **Bar Sebelumnya / Ragu-ragu / Berikutnya menempel di bawah layar** sehingga selalu terlihat tanpa menggulir.
- Pratinjau soal guru & detail jawaban tidak berubah. Penanda versi tampilan dinaikkan ke 27 (`--versi-css`, `VERSI_APLIKASI`,
  `?v=27`) sehingga bilah "Muat Ulang Tampilan" muncul bila `style.css` di cache browser masih lama.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah.

# v26 — Perbaikan dialog konfirmasi (tidak lagi menumpuk) + tombol "+" tambah foto

**Masalah yang diperbaiki**: dialog konfirmasi (mis. "Hapus Nilai Siswa?") tampil tanpa gaya — jatuh ke bagian bawah halaman, tidak
di tengah, tombol Hapus di belakangnya masih bisa diklik berkali-kali sehingga dialog menumpuk. Penyebab: `app.js` baru terpasang
tetapi `style.css` yang dipakai browser masih versi lama (cache browser / GitHub Pages).

- **Gaya dialog kini disuntik langsung dari `app.js`** (tidak lagi bergantung pada `style.css`), jadi dialog selalu tampil di
  tengah layar dengan latar buram yang menutupi seluruh halaman — meski `style.css` di cache masih lama.
- **Hanya satu dialog pada satu waktu**: menekan tombol Hapus berkali-kali tidak lagi memunculkan dialog bertumpuk (klik berikutnya
  diabaikan). Dialog informasi yang beruntun diantre, bukan dibuang.
- **Halaman di belakang dialog dikunci** (tidak bisa diklik maupun difokus dengan Tab) selama dialog terbuka.
- **Deteksi tampilan usang**: bila `style.css` yang dimuat bukan versi terbaru, muncul bilah peringatan oranye di atas layar dengan
  tombol **Muat Ulang Tampilan** (menyegarkan cache lalu memuat ulang). Penanda versi: `--versi-css` di `style.css` harus sama
  dengan `VERSI_APLIKASI` di `app.js`.
- `index.html` kini memuat `style.css?v=26` dan `app.js?v=26` (cache-busting): setiap update naikkan angka `v=` ini agar browser
  mengambil file baru.
- **Unggah bukti orak-orik**: setelah ada foto, muncul tile **"+ Tambah foto"** di samping foto-foto (tombol *Kamera* dan *Galeri*,
  menampilkan sisa kuota foto). Tile hilang saat sudah 10 foto dan muncul lagi bila ada foto dihapus.
- File berubah: `app.js`, `style.css`, `index.html`, `README.md`. `Code.gs` & `config.js` tidak berubah dari v25.

# v25 — Bukti Orak-Orik Jawaban (foto coretan siswa) — opsional per ujian

**Alur siswa**: klik *Selesai* → **nilai dikirim & tersimpan ke server lebih dulu** → halaman *Unggah Bukti Orak-Orik* →
(foto terverifikasi) → baru **nilai akhir (Lulus / Perlu Remedial)** tampil.

- **Opsional di akun guru**: di form Buat/Ubah Ujian ada pilihan *Bukti Orak-Orik Jawaban*:
  **Nonaktif** (cocok untuk latihan — alur lama, nilai langsung tampil) · **Aktif — wajib** (min. 1 foto, disarankan untuk
  ujian) · **Aktif — boleh dilewati**. Bisa diubah kapan saja per ujian.
- **Foto**: tombol *Ambil Foto* (kamera) & *Pilih dari Galeri* (boleh banyak sekaligus, maks. 10 per ujian). Mendukung
  JPG/PNG/WEBP/GIF/BMP/AVIF dan **HEIC/HEIF (iPhone) yang otomatis dikonversi ke JPEG**; foto resolusi tinggi otomatis
  dikecilkan (sisi terpanjang 2000 px, kualitas tinggi) & diperbaiki orientasinya sebelum dikirim.
- **Dijamin terkirim**: tiap foto otomatis dicoba ulang sampai 4x; server memverifikasi ukuran berkas di Drive harus sama
  dengan yang dikirim; kirim ulang tidak membuat duplikat; sebelum lanjut, daftar foto diperiksa ulang ke server. Foto yang
  gagal diberi tombol *Coba lagi*; tombol *Selesai & Lihat Nilai* terkunci selama ada foto yang belum terkirim.
- **Pemulihan**: bila bukti WAJIB tapi siswa menutup halaman / HP mati sebelum mengunggah, saat masuk lagi dengan token yang
  sama ia diarahkan langsung ke halaman unggah (nilainya sudah aman), bukan ke pesan "sudah selesai".
- **Akun guru**: Rekap Nilai punya kolom **Bukti Orak-Orik** tepat di sebelah **Nilai** — miniatur + jumlah foto (klik untuk
  galeri besar: panah/keyboard ←→, Esc menutup, tombol *Buka ukuran asli*) atau badge *Belum unggah* bila wajib tapi kosong.
  Ekspor Excel menambah kolom *Foto Bukti Orak-Orik* (jumlah foto).
- **Hapus nilai siswa** otomatis ikut menghapus foto buktinya (di sheet & Drive).

Catatan teknis:
- **Mode Server**: tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version*. Sheet baru **BuktiOrek** dan kolom
  `bukti_orek` di sheet Ujian dibuat otomatis. Foto disimpan di folder Drive **CBT_Bukti_Orek** (berbagi "siapa pun dengan
  link", sama seperti folder gambar soal) agar bisa tampil di Portal Guru. Aksi baru: `uploadBuktiOrek`, `getBuktiOrek`,
  `hapusBuktiOrek`. Pertama kali ada yang mengunggah, Apps Script bisa meminta otorisasi Drive.
- **Mode Lokal**: foto disimpan di perangkat ini (dikecilkan lebih agresif karena kuota browser terbatas).
- Pustaka konversi HEIC (`heic2any`) hanya diunduh saat siswa memilih foto HEIC (butuh internet, CDN cadangan otomatis).
- File berubah: `Code.gs`, `app.js`, `index.html`, `style.css`, `README.md`.

# v24 — Dialog konfirmasi profesional di seluruh Portal Guru

Semua pop-up bawaan browser (`confirm`, `prompt`, `alert` — 33 titik) diganti dengan dialog modern bergaya aplikasi CBT berbayar.

- **Tampilan**: kartu tengah layar dengan latar buram, ikon berwarna sesuai tingkat risiko (merah = berbahaya, kuning =
  peringatan, hijau = aman, biru = informasi), judul jelas, penjelasan dampak, tombol aksi berlabel spesifik
  (mis. "Ya, Buka Blokir", "Hapus Permanen") dan Batal. Mengikuti 33 gaya tema & mode gelap; di HP tombol utama tampil di atas.
- **Rincian**: dialog Buka Blokir menampilkan siswa, kelas, alasan blokir, dan sudah berapa lama diblokir. Dialog Hapus Siswa
  menampilkan username & kelas, dst.
- **Pengaman ekstra** untuk tindakan paling berbahaya (Hapus Kelas, Hapus Permanen Semua Arsip, Reset Total Sesi, Hapus Semua
  Nilai Ujian): tombol terkunci sampai guru mengetik kata konfirmasi (HAPUS / RESET). Pada dialog berisiko, fokus awal di
  tombol Batal supaya tidak terhapus karena salah tekan Enter.
- **Isian lebih nyaman** (pengganti `prompt`): Blokir Akun (alasan + pilihan cepat), Atur Waktu (angka + pilihan +5/+10/+15/+30/−5
  menit, ditolak bila bukan angka), Tambah Mapel (pilihan cepat), Sisipkan/Ubah Rumus (tombol cepat pecahan, pangkat, akar, π).
- **Peringatan impor** (pengganti `alert`) kini berupa daftar yang bisa digulir.
- Papan ketik: Esc = batal, Enter = lanjut, Tab terkunci di dalam dialog; klik latar gelap = batal.
- File berubah: `app.js`, `style.css`, `README.md`. `index.html`, `Code.gs`, `config.js`, ikon tidak berubah.
- Dialog siap dipakai fitur baru: `await Dialog.konfirmasi({...})`, `Dialog.input({...})`, `Dialog.info({...})`.

# v23 — Tampilan ruang ujian siswa lebih profesional + watermark nama guru

- **Watermark kecil** di pojok kanan-bawah layar ujian: *"Guru Pengajar · Komang Edi Suastrawan, S.Pd., M.Pd."*.
  Samar, tidak bisa diklik/diseleksi, tidak menutupi soal (ada ruang kosong di bawah konten), dan tidak ikut tercetak.
  Ganti nama / sembunyikan tanpa mengedit app.js: tambahkan di `config.js` baris
  `window.CBT_WATERMARK = 'Nama Guru, S.Pd.';` (isi `''` untuk menyembunyikan).
- **Top bar baru**: logo & nama aplikasi, judul ujian, identitas peserta (nama • kelas), tombol Simpan, dan timer berbentuk
  pil dengan ikon jam (merah & berdenyut saat sisa < 2 menit). Bar progres tipis di bawah top bar menunjukkan persen soal terjawab.
- **Panel Navigasi Soal**: kartu tersendiri berisi progres "terjawab / total", kotak nomor, jumlah Sudah dijawab / Ragu-ragu /
  Belum dijawab, dan tombol "Selesai & Kumpulkan". Panel tetap menempel saat soal digulir (desktop).
- **Kartu soal & opsi**: label "Soal n dari N" berbentuk chip, teks lebih lega, opsi berupa kartu dengan huruf kotak
  membulat; opsi terpilih diberi bingkai & cincin warna yang jelas. Tombol Sebelumnya/Ragu-ragu/Berikutnya dalam bar tersendiri.
- Warna memakai variabel tema, jadi tetap mengikuti 33 gaya & mode gelap. Hanya layar ujian siswa yang berubah
  (Pratinjau Guru & Detail Jawaban tidak).
- File berubah: `index.html`, `app.js`, `style.css`, `README.md`. `Code.gs` & `config.js` tidak berubah.

# v22 — Ikon ungu-pink + lambang sekolah (SMP Negeri 2 Seririt)

- Ikon aplikasi kini bergradien **ungu → pink** dengan simbol lembar ujian bercentang + pensil emas
  (senada dengan warna lambang sekolah), dan **lambang sekolah kecil** di lencana pojok kanan-atas.
- Ukuran 16/32 px (tab browser) memakai versi sederhana tanpa lambang agar tetap jelas.
- Nama file ikon tidak berubah; `theme_color` manifest menjadi ungu (#9a5cf5).
- `icons/icon-source.svg` = sumber vektor (lambang tertanam), bisa diedit/diekspor ulang.

# v21 — Ikon aplikasi baru (cerah & profesional)

- Ikon bawaan diganti: latar gradien biru-cyan cerah, simbol **lembar ujian bercentang + pensil** (tanpa tulisan
  "SMP 2"/"TEST"), gaya seperti ikon aplikasi profesional. Versi 16/32 px disederhanakan agar tetap jelas.
- Semua ukuran diperbarui dengan **nama file yang sama** (`icons/*.png`, `favicon.ico`), jadi tidak ada yang perlu
  diubah di `index.html`/`manifest.json` selain `theme_color` manifest (kini biru cerah).
- Ikon **maskable** (Android) & **apple-touch-icon** (iPhone) dibuat full-bleed dengan simbol di area aman.
- `icons/icon-source.svg` = sumber vektor ikon, bisa diedit/diekspor ulang bila ingin warna lain.
- Logo sekolah sendiri tetap bisa dipasang lewat Portal Guru → Pengaturan → Identitas Aplikasi (otomatis menggantikan ikon ini).

# v20 — Blokir Akun Siswa (hukuman untuk yang tidak serius mengerjakan kuis)

Portal Guru → **Data Siswa**: setiap baris kini punya tombol **🚫 Blokir** (dan **✅ Buka Blokir** bila sedang diblokir).

- Klik **Blokir** → isi alasan singkat (opsional) → akun siswa itu langsung diblokir.
- Selama diblokir, siswa tersebut **tidak bisa mengikuti ujian/kuis apa pun** (tidak bisa mencari token, tidak bisa
  memulai ataupun melanjutkan ujian). **Teman sekelasnya tetap bisa mengerjakan** — blokir berlaku per siswa.
- Siswa masih bisa login; portalnya menampilkan banner merah *“Akun Anda sedang diblokir”* beserta alasannya,
  dan kolom token terkunci. Banner muncul/hilang otomatis (mengikuti ping tiap ±menit) tanpa siswa perlu login ulang.
- Klik **Buka Blokir** → siswa langsung bisa mengerjakan kuis lagi.
- Di tab Data Siswa tampil badge **🚫 Diblokir**, alasannya, dan jumlah akun yang sedang diblokir.
- Mengubah data siswa (tombol *Ubah*) tidak menghapus status blokir.
- Berbeda dengan status sesi **“diblokir karena pelanggaran”** (anti-curang, per ujian): blokir akun ini berlaku
  untuk semua ujian sekaligus dan diatur manual oleh guru.

Catatan teknis:
- **Mode Server**: tempel ulang `Code.gs` lalu *Deploy > Manage deployments > New version*. Kolom baru `blokir`,
  `blokir_alasan`, `blokir_sejak` di sheet **Siswa** dibuat otomatis (skema otomatis). Tidak perlu `setupAwal` lagi.
  Aksi baru: `blokirSiswa`. Status dicache 10 menit (perubahan lewat aplikasi langsung berlaku; bila kolom `blokir`
  diedit manual di Sheets, isi `ya` untuk memblokir, kosongkan untuk membuka — efeknya paling lambat 10 menit).
- **Mode Lokal**: otomatis berlaku, hanya perlu mengganti `app.js` & `index.html`.
- Siswa yang sedang di tengah ujian saat diblokir tidak langsung dikeluarkan (jawaban tetap aman tersimpan);
  bila halaman ujiannya dimuat ulang, ia tidak bisa lanjut. Untuk menghentikan seketika, gunakan **Paksa Selesai**
  di tab Pemantauan Ujian.
- File yang berubah: `Code.gs`, `app.js`, `index.html`, `README.md`. `config.js` & `style.css` tidak berubah.

# v19 — Rumus tampil langsung di kotak editor (Ubah Soal)

- Di form Tambah/Ubah Soal, rumus di kotak **Pertanyaan, Opsi, dan Pembahasan** kini langsung tampil sebagai
  pecahan/rumus (bukan teks mentah `$\\frac{1}{100}$`). Saat disimpan tetap tersimpan sebagai `$...$`.
- **Klik 2x** pada rumus untuk mengubahnya; hapus dengan Backspace/Delete. Tombol **RUMUS Σ** juga langsung menampilkan hasilnya.
- Hanya `app.js` & `style.css` yang berubah.

# v18 — Import Word: rumus matematika & format Pembahasan tidak lagi hilang/berantakan

Masalah: saat template Word (.docx) diimpor, rumus yang dibuat lewat **Insert > Equation** (pecahan,
tanda coret angka nol, pangkat, akar, dst) **hilang**, dan kolom **Pembahasan** menyatu jadi satu baris
(`Diketahui:- Tinggi air ...`) tanpa huruf tebal.

Perbaikan (hanya `app.js` & `style.css`; `Code.gs`/`index.html` tidak berubah):
- Rumus Word (OMML) diubah otomatis menjadi `$LaTeX$` sebelum dibaca mammoth, lalu dirender KaTeX di
  Pertanyaan, Opsi, dan Pembahasan (layar siswa, pratinjau, detail jawaban). Didukung: pecahan, pangkat/indeks,
  akar, tanda kurung, sigma/integral, matriks, aksen, garis atas/bawah, dan **tanda coret** (`\cancel`).
- Kolom **Pertanyaan, Opsi A–H, Pembahasan** kini dibaca sebagai teks kaya: baris/paragraf tetap terpisah,
  **tebal/miring**, pangkat/indeks, daftar, dan gambar di dalam sel ikut terbawa. Kolom lain (Tipe, Kunci, Bobot, dst) tetap teks biasa.
- Memakai JSZip (cdnjs, dimuat otomatis saat import, seperti mammoth). Perlu internet saat import.
- Rumus yang diketik manual `$...$` tetap berfungsi seperti biasa.

# v10 — Tampilan HP baru (Portal Guru & Siswa)

Hanya aktif di layar kecil; tampilan desktop tidak berubah. Semua warna/radius memakai variabel tema, jadi 33 gaya & Studio Gaya tetap berlaku.

- **Login**: hero logo + nama sekolah, formulir tampil sebagai *bottom sheet* dengan tombol besar.
- **Top bar kaca buram** berisi logo dan judul halaman aktif.
- **Bottom navigation (guru)**: Beranda · Soal · Ujian · Nilai · Lainnya (membuka menu lengkap).
- **Dashboard**: kartu ringkasan 2 kolom, tombol hero ringkas.
- **Tabel otomatis jadi kartu** di HP (label kolom + tombol aksi). Tabel lebar (>8 kolom, mis. matriks jawaban) tetap bisa digeser.
- **Modal jadi bottom sheet** dengan tombol Batal/Simpan yang menempel di bawah.
- **Form**: input 48px, font 16px (tanpa auto-zoom iOS), tombol min. 46px.
- **Portal siswa**: kolom token besar & terpusat.
- **Ruang ujian**: top bar 2 baris (judul + timer), tombol Sebelumnya/Berikutnya menempel di bawah, nomor soal lebih besar. Area aman iPhone (notch) dihormati.
- Hanya `index.html`, `app.js`, `style.css` yang berubah; `Code.gs` tidak berubah.

# v9 — Pesan hasil per nilai (0–100) + Import dari Word

Di **Portal Guru → Ujian → Buat/Ubah Ujian → Pesan untuk Siswa Berdasarkan Nilai**:

- Pesan kini diatur **per nilai: 0, 1, 2, … 100** (sebelumnya per rentang 1–5, 6–10, dst.). Editor menampilkan 101 baris dalam kotak yang bisa digulir.
- **⬇ Unduh Template Word** — tabel 2 kolom (*Nilai | Pesan*) berisi 101 baris, sudah terisi pesan yang sedang ada di editor. Ubah teksnya di Word.
- **Import dari Word (.docx)** — sekali pilih file, semua nilai terisi pesannya. Hasil import muncul di editor (cek dulu), lalu klik **Simpan Ujian**. Sel *Pesan* yang kosong dilewati (memakai pesan yang ada/default). Kolom *Nilai* juga boleh berupa rentang, mis. `76-80`. Cadangan: paragraf biasa berformat `85: pesan` atau `76-80 = pesan`.
- **Isi cepat** — satu pesan yang sama untuk beberapa nilai berurutan tanpa Word.
- Ujian lama yang tersimpan per rentang otomatis dipecah ke tiap nilai; tidak ada data yang hilang.
- Penyimpanan ringkas: hanya pesan yang **berbeda dari default** yang disimpan, nilai berurutan dengan pesan sama digabung (batas sel Sheets 50.000 karakter dicek, error bila terlampaui).
- Hanya `index.html`, `app.js`, `style.css` yang berubah; **`Code.gs` tidak berubah** (format `pesan_nilai` tetap kompatibel).

# v8 — Gaya UI baru & perbaikan galeri gaya

- **+13 gaya baru** (total 33): *Portal Navy Magenta* (sidebar navy, menu aktif magenta, kartu putih bergaris — seperti tampilan Rekap Nilai), Senja Hangat, Hutan Tenang, Koran Klasik, Midnight Slate, Sakura Lembut, Mint Segar, Blueprint Teknik, Kuning Kontras, Lavender Kaca, Sporty Bold, Zen Putih, Royal Gold, Pantai Biru.
- Gaya bertanda **paket** ikut mengganti warna; saring lewat chip *Semua / Terang / Gelap / Paket + warna*.
- Opsi sidebar baru **Gelap navy** (mengikuti warna sekunder) di Studio Gaya.
- **Perbaikan**: kartu pilihan gaya tidak lagi memakai elemen `<button>` sehingga tidak tertimpa gaya tombol global (efek hover/tekan yang membuatnya menumpuk dengan tombol lain); jarak ke tombol Acak diperlebar.
- Hanya `index.html`, `app.js`, `style.css` yang berubah; `Code.gs` tidak berubah.

# Aplikasi CBT — Portal Guru & Portal Siswa

## ⭐ Baru: Tampilan & Tema (warna utama mengubah SEMUA warna + 20 gaya UI + Studio Gaya)

Portal Guru → **Pengaturan → 🎨 Tampilan & Tema**. Berlaku juga untuk portal siswa. Semua perubahan
langsung terlihat sebagai pratinjau; klik **💾 Simpan Tema** agar tersimpan (↩ Batalkan Perubahan untuk kembali).

**1. Warna**
- **Warna utama** — pilih satu warna, seluruh aplikasi ikut berubah (sidebar, latar, kartu, tombol, tabel,
  badge, hero dashboard, halaman login & hasil). Warna sekunder/aksen/latar/teks diturunkan otomatis memakai
  *harmoni* pilihan (Klasik, Analog, Komplementer, Triad, Split, Tetrad, Monokrom). Warna teks pada tombol
  otomatis hitam/putih mengikuti kontras.
- **Mode**: ☀️ Terang, 🌙 Gelap, atau 🖥️ Ikut Perangkat.
- 12 palet siap pakai, 🎲 Acak Palet, dan pengaturan warna satu per satu (lanjutan).

**2. Gaya Tampilan** — 20 gaya siap pakai: Soft Pastel (bawaan), **Claymorphism**, Glassmorphism, Neumorphism,
Neo-Brutalism, Flat Minimal, Material, Aurora, Cyber Neon (gelap), Buku Tulis, Retro Terminal, Candy Pop 3D,
Corporate, Ocean Glass (gelap), Doodle, Bento, Mono Ink, Glossy, Vaporwave (gelap), Pastel Dream.
Setiap kartu pratinjau memakai warna Anda saat ini.
- **🎲 Acak Gaya / ✨ Acak Gaya + Warna** — meracik kombinasi baru tiap klik (praktis tak terbatas).
- **🛠️ Studio Gaya** — atur sendiri: kelengkungan, kekuatan bayangan, tebal garis, efek kaca, gradien,
  kerapatan, jenis bayangan (9), pola latar (9), gaya sidebar (5), huruf (13), tombol bulat, sidebar melayang,
  garis tinta, neon, judul huruf besar.

**3. Ganti Otomatis** — *Kejutan harian*: gaya (atau gaya + warna) berganti sendiri tiap hari, sama untuk semua
pengguna pada hari itu (tidak berubah di tengah ujian).

**Kode Gaya** — salin/tempel kode untuk membagikan atau mencadangkan tampilan ke perangkat/sekolah lain.

Catatan teknis: tema disimpan di kolom `tema_json` yang sudah ada, **tidak ada perubahan `Code.gs`** (Mode
Lokal maupun Mode Server). Cukup ganti `index.html`, `app.js`, dan `style.css`. Tema juga di-cache di
perangkat sehingga tidak berkedip saat dibuka. Font gaya tertentu dimuat dari Google Fonts hanya saat dipakai;
bila offline otomatis memakai font sistem.


## ⭐ Baru: Cari Siswa, Filter Per Kelas & Unduh Nilai Per Kelas/Keseluruhan

Di tab **Rekap Nilai, Pemantauan Ujian, Log Pelanggaran, Analisis Soal (tabel jawaban siswa), Data Siswa**,
dan **Status Login** kini ada:

- **Kotak 🔍 Cari** — ketik sebagian nama (Data Siswa/Status Login juga bisa username) untuk menyaring baris.
- **Filter Kelas** — pilih satu kelas; daftar kelasnya otomatis diambil dari data ujian yang dipilih.
- Keterangan jumlah ("Menampilkan 12 dari 120 siswa", rata-rata nilai di Rekap, jumlah yang sedang mengerjakan di Pemantauan).
- Filter ikut bertahan saat tabel diperbarui otomatis (auto-refresh).

**Unduh nilai (Rekap Nilai):**

1. **⬇ Unduh (sesuai filter)** — nilai yang sedang tampil. Pilih satu kelas = nilai kelas itu saja.
2. **⬇ Semua Kelas** — seluruh siswa pada ujian terpilih: 1 sheet gabungan + 1 sheet per kelas.
3. **⬇ Semua Ujian** — nilai dari semua ujian sekaligus (mengikuti Filter Kelas), dengan kolom "Ujian";
   1 sheet gabungan + 1 sheet per kelas.

Catatan: **Hapus Semua Nilai** kini hanya menghapus baris yang sedang tampil bila filter/pencarian aktif.
Log Pelanggaran kini menampilkan nama & kelas siswa (bukan ID). Unduhan "Analisis Jawaban" mengikuti filter.
**Tidak ada perubahan `Code.gs`** — cukup ganti `index.html`, `app.js`, dan `style.css`.


Aplikasi ujian online (Computer Based Test) berbasis web statis (HTML/CSS/JS).

## ⭐ Baru: Pratinjau Soal (tampilan sama persis dengan siswa)

Dua tombol **👁 Pratinjau** baru di tab **Bank Soal**:

1. **Per soal** — tombol "👁 Pratinjau" di setiap soal (halaman Kelola Soal) menampilkan
   soal itu persis seperti yang akan dilihat siswa saat mengerjakan ujian (pertanyaan,
   gambar, opsi A/B/C/D atau kotak isian) — hanya untuk dilihat, tidak bisa
   diklik/diisi/disimpan.
2. **Per Mapel/kategori** — tombol 👁 di samping tombol **"Kelola Soal"** pada tiap
   kartu Mapel (dan juga tombol "👁 Pratinjau Semua Soal" di halaman Kelola Soal)
   menampilkan **seluruh soal aktif** di Mapel itu berurutan dalam satu tampilan,
   supaya bisa dicek sekaligus sebelum dipakai di ujian sungguhan. Soal yang
   berstatus Arsip tidak disertakan (karena memang tidak pernah dipakai di ujian).

Tampilannya dijamin **sama persis** dengan yang dilihat siswa karena keduanya memakai
kode render soal yang sama persis (`renderKontenSoal`) — bukan tampilan tiruan
terpisah yang bisa berbeda/basi seiring waktu.

**Tidak ada perubahan skema/`Code.gs`** untuk fitur ini (murni tampilan di
`index.html`/`app.js`, membaca ulang Bank Soal yang sudah ada) — cukup ganti kedua
file itu seperti biasa, baik Mode Lokal maupun Mode Server.

## ⭐ Baru: Identitas Aplikasi — Ganti Logo & Nama CBT

Panel baru **🏷️ Identitas Aplikasi (Logo & Nama CBT)** di tab **Pengaturan** (Portal
Guru). Guru bisa mengganti **nama aplikasi** (mis. "CBT SMA Negeri 1 Contoh") dan
mengunggah **logo** sendiri (JPG/PNG/WebP). Setelah diklik "Simpan Identitas
Aplikasi", perubahan otomatis muncul di:

- Judul tab browser
- Halaman login (sebelum siswa/guru masuk)
- Sidebar & topbar Portal Guru
- Sidebar & topbar Portal Siswa

...di **semua perangkat**, termasuk HP siswa — begitu perangkat itu membuka atau
memuat ulang aplikasi. Tidak perlu update apa pun secara manual di tiap perangkat.
Kosongkan logo untuk kembali memakai ikon topi wisuda bawaan.

⚠️ **Jika memakai Mode Server**, fitur ini memakai sheet `Config` (key/value) yang
sebenarnya **sudah ada** sejak versi lama (bagian dari skema otomatis) tapi belum
pernah dipakai fitur apa pun — jadi **tidak perlu menambah kolom baru maupun
menjalankan `pasangTriggerFlush_`/`setupAwal` ulang**. Cukup tempel `Code.gs` yang
baru lalu **Deploy > Manage deployments > New version** seperti biasa (lihat bagian
"1b." di bawah) supaya action `simpanBranding`/`getBranding` yang baru tersedia di
backend. Kalau hanya memakai **Mode Lokal**, tidak ada langkah tambahan — cukup
ganti `index.html` & `app.js`.

## ⭐ Baru: Analisis Soal & Jawaban Siswa (bisa diunduh)

Tab baru **📊 Analisis Soal** di Portal Guru. Pilih ujian, lalu tampil dua tabel
(dihitung dari siswa yang sudah **menyelesaikan** ujian tsb):

1. **Analisis Butir Soal** — per soal: jumlah/persentase siswa yang menjawab
   **benar**, **sebagian benar** (kini hanya mungkin pada soal uraian berkata kunci;
   PG Kompleks & Mencocokkan/Kategori bersifat dikotomis), **salah**, dan **tidak dijawab** -- lalu dari
   persentase benar itu diturunkan label **"Tingkat Kesulitan (Otomatis)"**
   (≥70% = Mudah, 40–70% = Sedang, <40% = Sulit), ditampilkan berdampingan
   dengan **"Tingkat Kesulitan (Guru)"** yang diisi manual saat membuat soal
   di Bank Soal -- supaya kelihatan soal mana yang ternyata jauh lebih
   sulit/mudah dari perkiraan awal.
2. **Analisis Jawaban Siswa (per soal)** — matriks tiap siswa × tiap nomor
   soal (✔ benar / ◐ sebagian benar [hanya uraian] / ✘ salah / – tidak dijawab), untuk
   melihat pola kesalahan (mis. banyak siswa salah di soal yang sama).

Kedua tabel punya tombol **"⬇ Unduh CSV"** sendiri-sendiri (bisa dibuka lewat
Excel/Google Sheets) untuk didokumentasikan atau dianalisis lebih lanjut.
Tidak ada perubahan skema/kolom di `Code.gs` untuk fitur ini (murni membaca
data pelanggaran+jawaban yang sudah ada) -- cukup ganti ketiga file frontend
(`index.html`, `app.js`, dan `Code.gs` untuk Mode Server) seperti biasa.

## ⭐ Baru: Pemantauan Ujian (live monitoring) & Status Login

Dua tab baru di Portal Guru, sidebar kiri:

1. **🖥 Pemantauan Ujian** — pilih ujian, lalu lihat daftar siswa yang sedang
   mengerjakan/​sudah selesai, **sisa waktu**, **jumlah soal yang sudah terjawab**
   (mis. "7 / 20"), dan **jumlah pelanggaran** anti-cheat -- semuanya tampil per
   siswa dan menarik data terkini (bukan menunggu jeda flush 1 menit). Tiap
   siswa punya 4 tombol aksi:
   - **⏱ Tambah Waktu** — memberi waktu ekstra ke satu siswa saja (mis. karena
     sempat mati listrik/koneksi putus), tanpa mengubah durasi siswa lain.
   - **🧹 Hapus Pelanggaran** — pelanggaran siswa itu langsung jadi 0. Kalau
     sesinya sedang **diblokir** (karena pelanggaran sudah mencapai batas
     maksimal dan otomatis di-force-submit), sesi ini otomatis dibuka lagi dan
     siswa bisa **langsung melanjutkan dari soal terakhir yang ia kerjakan**
     (jawaban yang sudah terisi tetap ada) — **tanpa perlu mengulang ujian dari
     awal**.
   - **✅ Selesaikan Paksa** — mengakhiri ujian siswa itu sekarang juga memakai
     jawaban terakhir yang tersimpan (autosave), nilai langsung dihitung.
   - **↺ Reset** — kebalikan dari "Hapus Pelanggaran": menghapus sesi
     sepenuhnya, siswa dianggap belum pernah mengerjakan sama sekali (soal
     diacak ulang, jawaban kosong, waktu mulai dari 0). Pakai ini hanya kalau
     memang ingin siswa mengulang total dari awal.
2. **🔐 Status Login** — daftar semua akun siswa beserta status kunci
   perangkatnya: **Device ID** yang sedang memegang kunci, dan **kapan terakhir
   aktif**. Satu akun siswa memang sudah sejak awal hanya bisa dipakai di satu
   perangkat dalam satu waktu (lihat bagian "Single device session" di bawah);
   tab ini membuat status itu terlihat jelas per akun, dan tombol
   **"🔓 Buka Kunci Akun"** di tiap baris memakai aksi yang sama seperti tombol
   "Lepas Kunci" di tab Data Siswa — perlu dipakai kalau siswa mau pindah
   login ke HP/komputer lain sementara akunnya masih tercatat "Terkunci".

⚠️ **`Code.gs` berubah** (menambah kolom `tambahan_detik` di sheet `Sesi`, untuk
fitur "Tambah Waktu"). Kalau memakai **Mode Server**, tempel ulang `Code.gs`
lalu **Deploy > Manage deployments > New version** (lihat bagian "1b." di
bawah) — kolom baru otomatis tercipta sendiri di Sheets. Kalau hanya memakai
**Mode Lokal**, tidak ada langkah tambahan — cukup ganti `index.html` & `app.js`.

## ⭐⭐ Baru: Sanggup 500+ siswa bersamaan (perbaikan arsitektur backend)

**Ini perubahan paling penting di paket ini — mohon dibaca sebelum update.**

Sebelumnya, setiap autosave jawaban (tiap 20 detik x tiap siswa), mulai ujian,
lapor pelanggaran, dan submit ujian langsung menulis ke Google Sheets sambil
berebut **satu kunci global** — dengan 500 siswa aktif bersamaan, ini gampang
memicu error **"Server sedang sibuk, silakan coba lagi"** dan jawaban yang gagal
tersimpan.

Sekarang, keempat aksi tersebut menulis ke **cache** dulu (super cepat, ~10-50ms,
nyaris tidak pernah bentrok karena tiap siswa punya kunci cache sendiri-sendiri),
dan baru benar-benar dituliskan ke Google Sheets secara **berkala & berkelompok**
(1x per menit, lewat trigger otomatis) — jadi 500 siswa yang autosave "bersamaan"
cukup 1x operasi tulis batch ke Sheets per menit, bukan 500x operasi satu-satu yang
saling menunggu. Ping heartbeat (deteksi 1 akun 1 perangkat) juga memakai pola yang
sama. Dari sisi siswa/guru yang memakai aplikasi, semuanya tetap terlihat instan —
jeda ~1 menit itu HANYA terasa kalau guru membuka Google Sheets-nya secara manual
langsung.

⚠️ **WAJIB dilakukan setelah update (sekali saja):** setelah tempel `Code.gs` yang
baru & Deploy versi baru, buka editor Apps Script, pilih fungsi
**`pasangTriggerFlush_`** dari dropdown di atas, lalu klik **Run**. Ini memasang
trigger yang menuliskan data dari cache ke Sheets setiap 1 menit. **Tanpa langkah
ini, jawaban siswa akan tersimpan di cache tapi TIDAK PERNAH masuk ke Google
Sheets!** (Kalau lupa/ragu, jalankan `setupAwal` lagi saja — aman, tidak menghapus
data, dan otomatis memasang trigger yang sama.)

Perkiraan kapasitas sesudah perbaikan ini: nyaman untuk ratusan siswa bersamaan
pada akun Gmail biasa, dan lebih tinggi lagi pada akun Google Workspace (sekolah).
Untuk skala ribuan siswa atau kebutuhan keandalan tingkat produksi, backend ini
tetap bisa dimigrasikan ke Firebase/Supabase tanpa mengubah banyak di frontend.
Detail teknis lengkap ada di komentar bagian atas `Code.gs` ("ARSITEKTUR SKALA").

## ⭐ Kategori/Nama Soal bebas + Arsip + Riwayat pemakaian

Perubahan di paket ini, semuanya di tab **Bank Soal** & **Kelola Ujian**:

1. **Kategori/Nama Soal bebas diketik** — kolom "Kategori" di form Tambah/Ubah Soal
   sekarang kolom bebas (bukan pilihan tetap Kuis/Ulangan Harian/UTS/UAS saja). Ketik
   nama apa pun (mis. "Kuis 1", "Kuis 2", "Ulangan Harian 1", "Ulangan Harian 2",
   "UTS 1", "Tryout", dst.) — begitu dipakai di 1 soal, nama itu **otomatis muncul**
   sebagai pilihan filter di Bank Soal dan pilihan "Kategori Soal yang Digunakan" di
   Buat Ujian, tanpa perlu didaftarkan dulu.
2. **Buat Ujian: tidak perlu centang satu-satu** — begitu Kategori (dan/atau
   Sub-Kategori) dipilih di form Buat Ujian, **semua soal yang cocok otomatis
   tercentang**. Tinggal klik "Simpan Ujian", atau hapus centang soal tertentu kalau
   memang tidak mau dipakai. Tersedia juga tombol pintas **"Pilih Semua"** /
   **"Kosongkan Semua"**.
3. **Arsip** — tombol **"🗄 Arsipkan"** di tiap soal (Bank Soal) memindahkan soal yang
   dibuat tapi belum/tidak jadi dipakai ke Arsip, tanpa menghapusnya permanen. Ganti
   filter status di atas daftar soal ke **"Arsip"** untuk melihatnya, edit isinya
   kapan saja, lalu klik **"↩ Kembalikan ke Bank Soal"** untuk mengaktifkannya lagi.
4. **Riwayat pemakaian** — soal yang sudah pernah dipakai di ujian mana pun otomatis
   diberi label **"🕘 Pernah dipakai"** (arahkan kursor untuk melihat nama ujiannya).
   Centang **"Riwayat (pernah dipakai saja)"** di toolbar Bank Soal untuk menyaring
   khusus soal yang sudah pernah dipakai.
5. **Kelola Kategori** (tombol "⚙ Kelola Kategori" di Bank Soal) — melihat semua
   kategori aktif beserta jumlah soalnya, membuat kategori baru (langsung membuka
   form Tambah Soal dengan nama itu terisi), atau **menghapus kategori** — soal di
   dalamnya otomatis dipindahkan ke Arsip (bukan dihapus permanen), lalu kategorinya
   otomatis hilang dari daftar aktif.

⚠️ **`Code.gs` berubah** (menambah kolom `status` di sheet BankSoal, untuk fitur
Arsip). Kalau memakai **Mode Server**, Anda **perlu** tempel ulang `Code.gs` yang
baru lalu **Deploy > Manage deployments > New version** (lihat bagian "1b." di
bawah) — kolom `status` akan otomatis tercipta sendiri di Sheets, tidak perlu
diedit manual. Kalau hanya memakai **Mode Lokal** (localStorage), tidak ada langkah
tambahan — cukup ganti `index.html` & `app.js`.

**Langsung bisa dipakai tanpa setup apa pun** — cukup buka `index.html` di browser.
Secara default aplikasi berjalan dalam **Mode Lokal**: semua data (bank soal, data
siswa, ujian, hasil) disimpan di `localStorage` browser tempat Anda membuka aplikasi.
Cocok untuk mencoba semua fitur, atau untuk ujian yang dikerjakan bergiliran di
**satu komputer/perangkat yang sama** (mis. lab komputer dengan 1 device per shift).

Untuk ujian dengan **banyak siswa di banyak perangkat/HP berbeda secara bersamaan**,
Anda perlu menghubungkan aplikasi ke backend **Google Apps Script + Google Sheets**
(gratis) — lihat bagian "Mode Server" di bawah. Kontrak datanya sama persis, jadi
tinggal isi satu baris konfigurasi di `app.js`, tidak perlu mengubah kode lain.

## ⭐ Baru: kolom Sheets otomatis — cukup ganti script, tidak perlu edit Sheets manual

Versi ini punya **skema otomatis**: daftar kolom tiap sheet didefinisikan satu kali
di `Code.gs` (objek `SCHEMA`). Setiap kali ada permintaan masuk ke Web App, backend
otomatis memeriksa apakah semua kolom di `SCHEMA` sudah ada di Google Sheets — kalau
belum, kolom yang kurang **langsung ditambahkan sendiri** ke ujung kanan sheet terkait,
tanpa Anda perlu membuka Google Sheets sama sekali, apalagi menambah kolom manual.

Artinya, kalau nanti Anda (atau siapa pun) menambah field baru ke aplikasi, alurnya
jadi:
1. Tempel/timpa `Code.gs` dengan versi barunya (yang sudah memuat kolom baru di `SCHEMA`).
2. **Manage deployments > New version** di Apps Script.
3. Selesai — kolom baru otomatis muncul di Sheets pada permintaan pertama setelahnya.

Lihat bagian **"Menambah kolom baru"** di bawah untuk langkah detail + contoh kerja
nyata (kolom "Tingkat Kesulitan" di Bank Soal, yang sudah dipasang penuh di versi ini
sebagai contoh — form-nya di `index.html`, logikanya di `app.js`, kolomnya otomatis
tercipta oleh `Code.gs`).

## Isi proyek
```
index.html   -> struktur halaman (login, portal guru, portal siswa, layar ujian, hasil)
style.css    -> tampilan & sistem tema (palet warna siap pakai + bisa diacak/diubah guru)
app.js       -> seluruh logika: auth, CRUD soal/ujian, timer, anti-cheat, autosave,
                + LocalBackend (penyimpanan lokal di browser, aktif secara default)
Code.gs      -> backend API opsional (tempel ke Google Apps Script) untuk Mode Server,
                termasuk mesin skema-otomatis (SCHEMA, pastikanSkemaTerbaru_, dst.)
```

## 0. Login default (Mode Lokal, langsung aktif)
Buka `index.html`, pilih **Portal Guru**, lalu masuk dengan:
- Username: `admin`
- Password: `admin123`

Segera ganti password ini lewat tab **Data Siswa/Guru** jika akan dipakai sungguhan
di sekolah, atau gunakan Mode Server yang punya kredensial per-guru.

Fitur yang sudah bisa langsung dipakai tanpa setup apa pun:
- **Tambah soal** manual lewat form (tab Bank Soal → "+ Tambah Soal"), **lihat, dan
  ubah/edit** soal yang sudah dibuat — termasuk kategori, **sub-kategori/kelompok**
  (mis. "Bab 1" vs "Bab 2" dalam kategori Ulangan Harian, supaya tidak tercampur),
  tipe, bobot, dan **tingkat kesulitan** (Mudah/Sedang/Sulit).
- **Impor soal massal** dari file .xlsx/.csv, termasuk soal bergambar (kolom link
  gambar) — klik dulu **"Unduh Template"** untuk mendapatkan contoh file dengan
  format kolom yang benar, isi, lalu impor kembali.
- **Tambah siswa satu per satu** lewat form manual (tab Data Siswa) — **username bisa
  dibuatkan otomatis dari nama** (tombol 🪄), begitu juga password (tombol 🎲) — atau
  **impor massal** dari file .xlsx/.csv (juga tersedia tombol "Unduh Template",
  kolom username & password boleh dikosongkan untuk dibuatkan otomatis).
- **Palet warna**: pilih salah satu dari beberapa palet siap pakai (Violet Neon, Gold
  Elegan, Ocean Teal, Sunset Ceria, dll), klik **"Acak Palet Warna"** untuk kombinasi
  acak baru, atau atur warna sendiri lewat color picker — lalu klik "Simpan Tema".

## 1. (Opsional) Mode Server — Setup Backend Google Apps Script

Lewati bagian ini jika hanya memakai Mode Lokal (1 perangkat). Ikuti langkah ini
jika ingin banyak siswa mengerjakan dari perangkat masing-masing.

### 1a. Setup pertama kali
1. Buka [sheets.google.com](https://sheets.google.com) → buat Spreadsheet baru, beri nama misalnya **DB_CBT**.
2. Menu **Extensions > Apps Script**. Hapus kode default, tempel seluruh isi `Code.gs`.
3. Di dropdown fungsi (atas), pilih `setupAwal`, lalu klik **Run**. Izinkan semua permission yang diminta Google.
   - Ini otomatis membuat semua sheet (Guru, Siswa, BankSoal, Ujian, Sesi, PelanggaranLog, Config) beserta seluruh kolomnya sesuai `SCHEMA` di `Code.gs`.
   - Serta 1 akun guru default: **username `admin` / password `admin123`** — segera ganti lewat sheet "Guru".
4. Klik **Deploy > New deployment**:
   - Select type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Salin **Web app URL** yang muncul (formatnya `https://script.google.com/macros/s/XXXXX/exec`).

### 1b. Cara mengganti/update `Code.gs` di kemudian hari (mis. menambah fitur/kolom)
Ini bagian yang berubah paling sering, jadi disederhanakan:
1. Buka lagi project Apps Script yang sama (dari Sheets: **Extensions > Apps Script**).
2. **Hapus semua isi `Code.gs` lama, tempel versi baru.**
3. **Deploy > Manage deployments** → klik ikon pensil (Edit) pada deployment yang aktif
   → di dropdown **Version** pilih **New version** → **Deploy**.
   (Web app URL yang lama tetap sama, tidak berubah — jadi `CONFIG.API_URL` di `app.js`
   tidak perlu diganti.)
4. **Selesai.** Anda **tidak perlu** menjalankan `setupAwal` lagi, dan **tidak perlu**
   membuka/mengedit Google Sheets sama sekali — kalau versi baru itu menambah kolom
   baru, kolom tsb otomatis muncul sendiri di Sheets begitu ada permintaan pertama
   masuk dari aplikasi (guru login, siswa buka ujian, dsb).
   - Ingin melihat hasilnya seketika tanpa menunggu ada yang membuka aplikasi dulu?
     Di editor Apps Script, pilih fungsi `paksaSinkronSkemaSekarang` di dropdown lalu
     **Run** — kolom baru langsung muncul di Sheets saat itu juga.

## 2. Hubungkan Frontend ke Backend (mengaktifkan Mode Server)

Pengaturan koneksi Google Sheets sengaja **hanya bisa diakses dari Portal Guru**
(tab **⚙ Pengaturan**) — tidak ada tombol pengaturan server di layar login maupun
di Portal Siswa, supaya tampilan awal & portal siswa tetap sederhana dan urusan
"tersambung ke Google Sheets atau tidak" murni jadi keputusan/urusan guru, bukan
sesuatu yang perlu dipikirkan siswa. Konsekuensinya, ada 2 cara mengaktifkannya —
pilih salah satu sesuai kebutuhan:

**Cara A — lewat aplikasi, tanpa edit kode (cocok untuk 1 perangkat guru saja):**
Login ke **Portal Guru** (default Mode Lokal selalu bisa dipakai untuk login
pertama kali: username `admin` / password `admin123`) → buka tab **⚙ Pengaturan**
→ klik **"Atur Koneksi Google Sheets"** → tempel URL Web App dari langkah di atas
→ **"Tes Koneksi"** → **"Simpan (perangkat ini saja)"**. Pengaturan ini tersimpan per-perangkat
(localStorage), jadi **hanya berlaku di browser/perangkat itu saja** — siswa yang
login dari HP/perangkat lain TIDAK ikut memakai Google Sheets ini, karena mereka
tidak punya akses ke layar pengaturan ini sama sekali (sesuai permintaan, akses
diprivatkan hanya untuk guru). Cara ini cocok untuk uji coba, atau kalau memang
hanya guru sendiri yang perlu terhubung ke Sheets (mis. sekadar mengelola Bank
Soal dari Sheets, ujian tetap dikerjakan siswa di Mode Lokal 1 komputer/lab).

**Cara B — dibakukan di kode (WAJIB dipakai kalau siswa mengerjakan dari
perangkat/HP masing-masing):** karena siswa tidak punya cara mengisi URL sendiri
dari antarmuka aplikasi, satu-satunya jalan supaya SEMUA orang (guru & siswa)
otomatis memakai Google Sheets yang sama adalah membakukannya langsung di kode.

Supaya tidak perlu mengetik manual, setelah **"Tes Koneksi"** berhasil di modal
Cara A di atas, aplikasi otomatis menampilkan kotak cuplikan kode berisi baris
`API_URL: 'https://script.google.com/...',` yang sudah terisi URL yang baru saja
diuji, lengkap dengan tombol **"📋 Salin"**. Tinggal:
1. Klik **"📋 Salin"**.
2. Buka `app.js`, cari baris `API_URL: ''` (dekat baris paling atas).
3. Tempel (timpa) baris itu dengan hasil salinan tadi.
4. Deploy ulang situs (Netlify/GitHub Pages) — lihat bagian 4.

Atau isi manual kalau lebih suka:
```js
const CONFIG = {
  API_URL: '', // isi di sini agar berlaku untuk SEMUA perangkat yang membuka situs ini
  ...
};
```
Ini cara yang disarankan untuk pemakaian sekolah sungguhan: sekali diisi &
di-deploy, guru maupun siswa yang membuka situs tersebut otomatis memakai Google
Sheets yang sama tanpa perlu mengatur apa pun di perangkat masing-masing.

Pengaturan Cara A (kalau diisi di perangkat guru) selalu didahulukan dibanding
Cara B pada perangkat itu saja — jadi guru tetap bisa mencoba backend lain di
perangkat sendiri tanpa mengganggu `CONFIG.API_URL` yang berlaku untuk siswa.

## 3. Bagaimana "realtime"-nya bekerja
- **Menulis data** (tambah/ubah/hapus soal, tambah/impor siswa, buat ujian, jawaban
  siswa, dsb) selalu langsung dikirim ke Google Sheets saat itu juga — tidak
  disimpan lokal dulu, kecuali cadangan jawaban ujian di `localStorage` siswa untuk
  jaga-jaga internet terputus sesaat.
- **Membaca data**: begitu Mode Server aktif, setiap tab yang sedang dibuka guru
  (Bank Soal, Kelola Ujian, Data Siswa, Rekap Nilai, Log Pelanggaran) otomatis
  menarik ulang data dari Google Sheets tiap **8 detik** (`CONFIG.REALTIME_POLL_MS`)
  selama tab tersebut aktif — jadi kalau ada siswa yang baru login atau mengumpulkan
  ujian dari HP-nya, guru yang membuka tab terkait di perangkat lain akan melihat
  perubahannya dalam hitungan detik tanpa perlu me-refresh halaman. Ada juga tombol
  **🔄** di tiap tab untuk menyegarkan seketika. Polling otomatis berhenti saat layar
  disembunyikan/dikunci untuk menghemat kuota, dan lanjut lagi saat dibuka kembali.
- Ini BUKAN realtime push (seperti WebSocket) — Google Apps Script tidak mendukung
  itu — melainkan polling berkala yang terasa "hampir realtime". Jika ingin interval
  lebih cepat/lambat, ubah `CONFIG.REALTIME_POLL_MS` di `app.js` (nilai dalam
  milidetik), dengan mempertimbangkan batas kuota eksekusi Apps Script (lihat
  bagian 9).

## 4. Deploy Frontend ke Netlify

**Deploy pertama kali (drag & drop, tanpa akun Git):**
1. Login ke [netlify.com](https://netlify.com) (bisa pakai akun Google).
2. Di dashboard, klik **"Add new site" > "Deploy manually"**.
3. Seret folder yang berisi `index.html`, `style.css`, `app.js` ke area upload
   (seret **isi foldernya**, bukan foldernya sendiri, jika diminta memilih file).
4. Netlify langsung memberi URL publik acak (mis. `random-name-123.netlify.app`) —
   bisa diganti jadi nama yang lebih mudah diingat lewat **Site settings > Change
   site name**.
5. Tidak perlu proses build apa pun — ini murni HTML/CSS/JS statis.

**Update situs setelah mengedit `app.js`/`index.html`/`style.css` (mis. setelah
mengisi `CONFIG.API_URL` atau menambah fitur baru):**
- Cara tercepat: buka situs Anda di Netlify dashboard → tab **Deploys** → seret
  ulang folder (berisi ketiga file, versi terbaru) ke area **"Drag and drop your
  site output folder here"** di bagian atas tab tersebut. Netlify otomatis mengganti
  seluruh isi situs dengan file yang baru diseret, URL tetap sama.
- Alternatif yang lebih rapi untuk jangka panjang: hubungkan repo GitHub ke Netlify
  (**"Add new site" > "Import an existing project"**) supaya setiap kali Anda push
  perubahan ke GitHub, Netlify otomatis redeploy sendiri — tidak wajib, tapi enak
  kalau filenya sering diubah.

**Alternatif: GitHub Pages**
1. Buat repository baru, upload `index.html`, `style.css`, `app.js`.
2. Settings > Pages > Branch: `main`, folder `/root` → Save.
3. Situs akan aktif di `https://<username>.github.io/<repo>/`. Untuk update, cukup
   commit/push perubahan file — GitHub Pages otomatis redeploy.

## 5. Alur pemakaian

**Guru**: login (Portal Guru) → isi Bank Soal → buat Ujian (pilih soal, atur durasi,
jadwal token, toleransi telat, KKM, maks. pelanggaran) → bagikan **token ujian** ke siswa.

**Siswa**: login (Portal Siswa) dengan akun yang diimpor guru → masukkan token →
ujian berjalan fullscreen dengan timer, navigasi soal, tanda ragu-ragu, dan
anti-cheat aktif → nilai muncul otomatis setelah submit.

### Format impor Bank Soal (.xlsx/.csv)
Klik tombol **"Unduh Template"** di tab Bank Soal untuk mendapatkan file contoh siap isi.
Kolom per baris (baris pertama adalah header, otomatis dilewati saat impor):
```
kategori | subkategori | tipe | pertanyaan | opsi (pisah dgn |) | kunci | bobot | tingkat_kesulitan | gambar
```
- `tipe`: `pilihan_ganda`, `checkbox`, `uraian` (untuk `menjodohkan`, buat manual lewat form — polanya lebih kompleks).
- `kunci` pilihan_ganda: indeks opsi benar (0 = opsi pertama).
- `kunci` checkbox: indeks-indeks benar dipisah `|`, contoh `0|2`.
- `kunci` uraian: kata kunci penilaian otomatis dipisah `|`.
- `subkategori`: teks bebas untuk mengelompokkan soal **dalam 1 kategori yang sama**
  (mis. kategori `ulangan_harian` dengan sub-kategori `Bab 1` vs `Bab 2`), supaya saat
  memilih soal untuk sebuah ujian, soal Bab 1 tidak tercampur dengan Bab 2 — **kolom
  opsional**, kosongkan kalau tidak perlu pengelompokan lebih detail.
- `tingkat_kesulitan`: `mudah` / `sedang` / `sulit` — **kolom opsional**; file template
  lama tanpa kolom ini tetap bisa diimpor, otomatis dianggap `sedang`.
- `gambar`: **kolom opsional** untuk soal bergambar saat impor massal. Isi dengan link
  gambar publik — cara paling praktis: unggah gambar ke Google Drive → klik kanan pada
  filenya → **Bagikan** → ubah akses jadi **"Siapa saja yang memiliki link"** → salin
  link tsb apa adanya ke kolom ini (contoh: `https://drive.google.com/file/d/xxxx/view?usp=sharing`).
  Aplikasi otomatis mengubah link share Google Drive itu menjadi link tampilan gambar
  yang benar (`normalisasiUrlGambar()` di `app.js`) — link dari hosting gambar lain
  (Imgur, dll.) juga didukung, dipakai apa adanya. Untuk soal satuan (bukan impor
  massal), tetap bisa unggah langsung lewat form "+ Tambah Soal" seperti biasa.

### Format impor Data Siswa (.xlsx/.csv)
Klik tombol **"Unduh Template"** di tab Data Siswa untuk mendapatkan file contoh siap isi,
atau tambahkan siswa satu per satu lewat form "Tambah Siswa Manual" tanpa perlu file sama sekali.
```
nama | kelas | username | password
```
Kolom **username** dan **password** boleh dikosongkan per baris:
- Username kosong → dibuatkan otomatis dari nama (mis. "Budi Santoso" → `budisantoso`),
  dihindarkan tabrakan dengan username yang sudah dipakai (baik yang sudah ada di
  server, maupun sesama baris di file yang sama) dengan menambah angka di belakang
  (`budisantoso2`, dst).
- Password kosong → dibuatkan password acak otomatis seperti sebelumnya.
Pola yang sama (tombol 🪄 buat username / 🎲 buat password) juga tersedia di form
tambah-manual dan form ubah data siswa.

## 6. Cara kerja fitur-fitur utama

- **Equation/Matematika**: guru menulis `$...$` di teks soal (format LaTeX), dirender otomatis oleh KaTeX di sisi siswa.
- **Gambar/diagram soal**: diunggah lewat form soal → disimpan ke folder Google Drive `CBT_Gambar_Soal` milik akun guru, otomatis dibuat publik "anyone with link".
- **Perbesar gambar soal — dua opsi sekaligus**: (1) otomatis, gambar soal/opsi
  tampil dengan lebar minimum tertentu (lihat `min-width` pada `.question-card
  img` di `style.css`) supaya tidak terlalu kecil di layar sempit; (2) manual,
  siswa bisa mengklik gambar apa pun di kartu soal untuk membukanya di
  lightbox layar penuh, lalu memperbesarnya sendiri dengan tombol +/-, gulir
  mouse, cubit dua jari (HP), atau klik dua kali, serta menggeser gambar saat
  sudah diperbesar (lihat objek `ImageLightbox` di `app.js`). Opsi kedua ini
  tidak mengubah tampilan/ukuran gambar di kartu soal sama sekali — murni
  lapisan overlay terpisah.

### Perbaikan (penting): soal dengan opsi teracak sempat SALAH dinilai walau kunci sudah benar
Ditemukan & diperbaiki bug penilaian: saat pengaturan ujian **"Acak Opsi
Jawaban"** aktif (default-nya AKTIF untuk ujian baru), setiap siswa melihat
urutan pilihan A/B/C/D yang berbeda-beda. Sebelum perbaikan ini, jawaban siswa
disimpan berdasarkan POSISI YANG TAMPIL di layarnya, tapi dibandingkan
langsung ke kunci jawaban yang memakai INDEKS OPSI ASLI (urutan saat guru
membuat soal) -- tanpa diterjemahkan dulu. Akibatnya, begitu urutan opsi
teracak menggeser posisi jawaban yang benar, siswa yang memilih jawaban yang
sudah benar tetap dinyatakan salah, meski kunci jawaban di Bank Soal sudah
tepat. Sekarang penilaian menerjemahkan posisi-tampil siswa kembali ke indeks
opsi asli terlebih dahulu (lihat `skorSoal_()`/`hitungNilai_()` di `Code.gs`
dan `skorSoal()`/`hitungDanSelesaikanSesi()`/`getAnalisisSoal` di `app.js`)
sebelum dibandingkan dengan kunci -- berlaku untuk pilihan ganda, pilihan
ganda kompleks (checkbox), dan benar/salah.
**Catatan untuk ujian yang SUDAH TERLANJUR selesai dikerjakan siswa sebelum
update ini**: nilai yang sudah tersimpan TIDAK otomatis dihitung ulang begitu
Anda memasang update ini. Gunakan tombol **"🔄 Hitung Ulang Nilai"** di Portal
Guru → menu **Rekap Nilai** (pilih ujiannya dulu di dropdown, lalu klik
tombol itu) untuk menghitung ulang nilai SEMUA siswa yang sudah selesai di
ujian tersebut, memakai jawaban yang sudah tersimpan (tidak mengulang ujian,
tidak mengubah jawaban siswa) tapi lewat logika penilaian yang sudah benar.
Tombol ini aman diklik berkali-kali -- hanya sesi yang nilainya benar-benar
berubah yang ditulis ulang, dan akan muncul ringkasan "sekian sesi diperiksa,
sekian nilai diperbarui" setelah selesai (lihat `Guru.hitungUlangNilai()` di
`app.js` dan `actionHitungUlangNilaiUjian_()` di `Code.gs`).

### Perbaikan lain: kunci jawaban impor massal yang diisi TEKS (bukan huruf opsi)
Saat impor soal massal dari Excel/Word, kolom **Kunci** seharusnya diisi
HURUF opsi (mis. "C"), tapi kalau guru mengetik teks jawabannya langsung
(mis. "Sel" alih-alih "A"), sebelumnya sistem diam-diam menganggapnya sebagai
opsi A tanpa pemberitahuan apa pun -- berpotensi salah kalau jawaban benar
bukan opsi A. Sekarang sistem mencoba mencocokkan teks itu ke teks opsi yang
ada terlebih dahulu (jadi mengetik "Sel" akan tetap ditemukan & benar kalau
memang itu salah satu opsi), dan kalau tetap sama sekali tidak dikenali,
guru akan diberi tahu lewat kotak peringatan berisi daftar soal yang perlu
diperiksa manual -- bukan didiamkan.
- **Acak soal & opsi per siswa**: dibuat sekali saat siswa pertama kali membuka ujian (`shuffleSeeded_` di `Code.gs`), disimpan di sheet `Sesi` agar urutan tetap konsisten walau reload.
- **Local caching jawaban**: setiap perubahan jawaban langsung disimpan ke `localStorage` di perangkat siswa; sinkron ke server hanya tiap ~20 detik (throttled) + saat submit, supaya jawaban tidak hilang saat internet putus sebentar.
- **Single device session**: saat login, `device_id` (acak per-browser, disimpan di `localStorage`) dicatat di sheet `Siswa`. Login dari perangkat lain akan ditolak selama sesi masih "hidup" (ada heartbeat/ping dalam 15 menit terakhir). Guru bisa memaksa lepas kunci lewat tab **Data Siswa**.
- **Anti-cheat**: mode fullscreen dipaksa saat ujian dimulai; keluar fullscreen atau berpindah tab dicatat sebagai pelanggaran ke server. Copy/paste/klik kanan diblokir langsung di browser. Saat pelanggaran mencapai batas yang diatur guru, sistem otomatis mengunci sesi dan mengumpulkan jawaban yang sudah terisi (force submit).
- **Penilaian otomatis**: pilihan ganda & checkbox dicocokkan dengan kunci; mencocokkan dinilai per pasangan yang benar; **uraian dinilai otomatis dengan pencocokan kata kunci** (proporsi kata kunci yang muncul di jawaban siswa × bobot). Ini adalah pendekatan yang disederhanakan — bukan pemahaman makna seperti manusia. Untuk soal uraian yang butuh penilaian lebih cermat, guru tetap bisa membuka sheet `Sesi`, melihat kolom `jawaban_json`, dan menimpa kolom `nilai` secara manual.
- **Rekap nilai**: sudah otomatis berada di Google Sheets (sheet `Sesi`); tab "Rekap Nilai" di portal guru juga menyediakan tombol unduh CSV per ujian/kelas.
- **Tingkat kesulitan soal** *(contoh kolom baru — lihat bagian 8)*: dipilih guru saat membuat/mengubah soal (Mudah/Sedang/Sulit), tampil di daftar Bank Soal, dan ikut tersimpan lewat impor massal (kolom opsional).
- **Sub-kategori/kelompok soal**: kolom teks bebas di form Bank Soal & form Ujian (mis. "Bab 1", "Bab 2") untuk mengelompokkan soal **dalam 1 kategori yang sama**. Filter di tab Bank Soal dan pemilih soal saat membuat Ujian sama-sama otomatis mengikuti kategori + sub-kategori yang dipilih, jadi soal Ulangan Harian Bab 1 tidak akan tercampur/muncul saat sedang menyusun ujian Bab 2, UTS, UAS, dst.
- **Username otomatis**: tombol 🪄 di form Tambah/Ubah Siswa membuatkan username dari Nama Lengkap (disederhanakan jadi huruf kecil tanpa spasi, dihindarkan tabrakan dengan username yang sudah dipakai). Kolom username juga boleh dikosongkan saat impor massal — akan dibuatkan otomatis per baris dengan cara yang sama.

## 7. Sinkronisasi paksa (lapisan kedua) — tab Pengaturan & layar ujian

Di luar sinkronisasi otomatis (bagian 3), tersedia beberapa tombol manual sebagai
lapisan cadangan:

- **💾 "Simpan Sekarang"** (layar ujian siswa, pojok kanan atas): mengirim jawaban
  yang sedang dikerjakan ke server saat itu juga, tanpa menunggu penyimpanan otomatis
  tiap `CONFIG.AUTOSAVE_INTERVAL_MS` (default 20 detik). Berguna kalau siswa merasa
  koneksinya kurang stabil dan ingin memastikan jawabannya sudah terkirim sebelum
  melanjutkan.
- **⬇ "Tarik Data dari Spreadsheet Sekarang"** (tab Pengaturan guru): menarik ulang
  Bank Soal, Ujian, dan Data Siswa dari Google Sheets saat itu juga (tanpa menunggu
  polling ~8 detik), sekaligus menyimpan salinannya sebagai cadangan ke penyimpanan
  lokal (`localStorage`) perangkat itu.
- **⬆ "Kirim Data Lokal ke Spreadsheet Sekarang"** (tab Pengaturan guru): mengirim
  seluruh data yang sempat dibuat di **Mode Lokal** (sebelum Mode Server diaktifkan)
  ke Google Sheets yang sedang terhubung — Bank Soal, Data Siswa, dan Ujian, termasuk
  otomatis memetakan ulang `soal_ids` tiap ujian ke ID soal yang baru dibuat di server
  (ID lokal & ID server tidak sama). **Pakai sekali saja** saat pertama kali pindah
  dari Mode Lokal ke Mode Server — mengulang tindakan ini pada data yang sama akan
  membuat data ganda di Sheets, karena tombol ini menambahkan, bukan menimpa.

Ketiga tombol ini murni di sisi `app.js` (memanggil action API yang sudah ada:
`simpanJawaban`, `getBankSoal`/`getDaftarSiswa`/`getDaftarUjian`, `importSoal`/
`importSiswa`/`simpanUjian`) — tidak ada endpoint baru di `Code.gs` yang diperlukan.

## 8. Menambah kolom baru (tanpa edit Google Sheets manual)

Sejak versi ini, menambah data baru ke aplikasi **tidak pernah butuh membuka Google
Sheets untuk menambah kolom secara manual**. Kolom "Tingkat Kesulitan" pada Bank Soal
sudah dipasang penuh di versi ini sebagai contoh kerja nyata — ikuti pola yang sama
untuk menambah field lain (mis. "sumber soal", "catatan guru", "prioritas", dst).

**Langkah untuk menambah kolom yang hanya perlu tersimpan (tanpa tampilan khusus):**
1. Buka `Code.gs`, cari objek `SCHEMA` di bagian atas file.
2. Tambahkan nama kolom baru ke array sheet yang sesuai, contoh:
   ```js
   BankSoal: [..., 'bobot', 'tingkat_kesulitan', 'sumber_soal', 'pembahasan', 'dibuat'],
   ```
3. Redeploy (**Manage deployments > New version**) — lihat bagian 1b.

Sampai di sini saja pun sudah cukup: `readAll_`, `appendObj_`, dan
`updateRowByFields_` di `Code.gs` semuanya bekerja berdasarkan **nama kolom**, bukan
posisi tetap — jadi begitu kolom `sumber_soal` ada di header sheet, mengirim field
`sumber_soal` dari mana pun (form guru, impor file, dll.) otomatis tersimpan ke sana,
dan `getBankSoal` otomatis mengembalikannya kembali ke `app.js` sebagai properti
`s.sumber_soal` pada tiap soal — **tidak ada kode lain di `Code.gs` yang perlu diubah.**

**Kalau kolom itu juga perlu diisi/ditampilkan lewat form guru (kasus paling umum),
tambahkan 3 potongan kecil di `app.js`/`index.html`** — inilah bagian "mengedit
app.js" yang memang tidak bisa dihindari, karena aplikasi perlu tahu *di mana* nilai
itu diketik dan *di mana* ditampilkan. Polanya persis seperti yang dipakai untuk
`tingkat_kesulitan`:
1. **`index.html`** — tambah elemen form-nya (mis. `<select id="soal-sumber-soal">`)
   di dalam `#modal-soal`.
2. **`app.js` → `UI.bukaModalSoal(soal)`** — isi elemen itu dari data yang sedang
   diedit: `document.getElementById('soal-sumber-soal').value = soal ? soal.sumber_soal : '';`
3. **`app.js` → `Guru.simpanSoal()`** — sertakan nilainya saat mengirim ke server:
   `sumber_soal: document.getElementById('soal-sumber-soal').value` di dalam objek
   `soal` yang dibangun.
4. *(opsional)* tampilkan di daftar Bank Soal — di `Guru.muatBankSoal()`, tambahkan
   `${s.sumber_soal}` ke template HTML barisnya.

Setelah 4 langkah itu, redeploy Apps Script (bagian 1b) **dan** upload ulang file
frontend ke Netlify (bagian 4) — kolom baru langsung aktif di kedua sisi tanpa
menyentuh Google Sheets sama sekali.

**Catatan untuk Mode Lokal (`LocalBackend` di `app.js`)**: bagian ini sebenarnya
sudah "auto sync" sejak awal, karena `LocalBackend` menyimpan seluruh objek soal apa
adanya (bukan kolom tetap) — jadi field baru otomatis ikut tersimpan begitu form
mengirimkannya, tanpa perlu mengubah `LocalBackend` sama sekali. Yang perlu diubah
untuk Mode Lokal, sama seperti Mode Server: hanya bagian form (`index.html`) dan
pembacaan/penulisan form (`app.js`), bukan mesin penyimpanannya.

**Pengecualian yang perlu diingat**: dua fungsi di `Code.gs`/`app.js` sengaja
**menyaring** field yang dikembalikan demi keamanan, jadi kolom baru tidak otomatis
muncul di sana meski sudah ada di Sheets:
- `actionGetDaftarSiswa_` (Code.gs) / bagian setara di `LocalBackend` — sengaja hanya
  mengembalikan `id, username, nama, kelas, online` (menyembunyikan `password`).
  Kalau kolom baru di sheet `Siswa` perlu tampil di tab **Data Siswa** milik guru,
  tambahkan namanya secara eksplisit di objek yang dikembalikan fungsi tsb.
- `actionGetHasil_` (Code.gs) — hanya mengembalikan ringkasan hasil ke siswa (nilai,
  lulus, pelanggaran, instruksi remedial), bukan seluruh isi sesi, supaya siswa tidak
  bisa melihat kunci jawaban/jawaban siswa lain lewat respons API.

## 9. Catatan penting soal skala (±500 siswa bersamaan)

Google Apps Script + Sheets **bukan** database production-grade, jadi mohon perhatikan:

- **Kuota eksekusi**: akun Google gratis punya batas jumlah eksekusi script per hari
  dan jumlah eksekusi *bersamaan* yang jauh di bawah 500. Akun **Google Workspace**
  (sekolah/instansi) punya kuota jauh lebih tinggi — sangat disarankan dipakai jika tersedia.
- Untuk menekan beban:
  - Klien **tidak** mengirim tiap perubahan jawaban ke server — hanya tiap ~20 detik
    (bisa diperbesar lewat `CONFIG.AUTOSAVE_INTERVAL_MS` di `app.js`) + saat submit.
  - Pertimbangkan menambah jeda `PING_INTERVAL_MS` bila jumlah siswa sangat besar.
  - `LockService` di `Code.gs` sudah dipakai supaya penulisan ke Sheet tidak bentrok,
    tapi ini juga berarti request akan mengantre saat traffic sangat tinggi — uji coba
    dengan jumlah siswa bertahap (mis. 50 → 150 → 500) sebelum ujian sungguhan.
  - Sebisa mungkin **jadwalkan ujian bergiliran per kelas/rombel** (mis. beda 15–30 menit)
    daripada seluruh 500 siswa mulai di detik yang sama — ini paling efektif menurunkan risiko.
  - Pengecekan skema otomatis (`pastikanSkemaTerbaru_`) sudah dibuat murah: begitu
    versi `SCHEMA` sama dengan yang tersimpan di properti skrip, ia hanya melakukan
    1 pembacaan properti lalu berhenti — tidak menambah beban berarti ke kuota Sheets
    saat traffic tinggi.
- Jika ke depannya butuh keandalan lebih tinggi untuk ratusan peserta bersamaan secara
  rutin, arsitektur ini bisa dimigrasikan ke backend seperti Firebase/Supabase tanpa
  banyak mengubah `app.js` (kontrak fungsi `api()` bisa dipertahankan, tinggal ganti isi `Code.gs`
  dengan endpoint baru).

## 10. Pengembangan lanjutan yang disarankan

- Penilaian uraian dengan AI (mis. memanggil Anthropic/OpenAI API dari `Code.gs`
  via `UrlFetchApp`) untuk hasil penilaian yang lebih akurat daripada pencocokan kata kunci.
- Enkripsi password (saat ini disimpan plain text di Sheet — cukup untuk lingkungan
  sekolah tertutup, tapi sebaiknya di-hash bila memungkinkan).
- Log lebih rinci (mis. rekam jumlah kali fullscreen keluar per jenis, snapshot webcam)
  bila kebutuhan pengawasan lebih ketat.

## Pesan Hasil Berdasarkan Rentang Nilai (untuk siswa)

Di form **Buat/Ubah Ujian** ada bagian *Pesan untuk Siswa Berdasarkan Rentang Nilai*.

- Setiap rentang nilai (default: 0, 1–5, 6–10, 11–15, ... 91–95, 96–99, dan 100 tersendiri) punya pesan sendiri yang tampil di layar hasil siswa.
- Sudah terisi **pesan default**. Guru boleh mengubah teksnya, mengubah batas rentang, menambah/menghapus rentang, atau menekan **Kembalikan ke Default**.
- Pesan yang dikosongkan otomatis memakai pesan default untuk rentang tersebut. Jika guru tidak mengubah apa pun, semua memakai default.
- Rentang tidak boleh saling tumpang tindih. Nilai desimal dibulatkan dulu sebelum dicocokkan.
- Kolom *Instruksi Remedial Tambahan* tetap ada dan ditampilkan di bawah pesan, khusus siswa yang belum lulus.
- Data disimpan di kolom baru `pesan_nilai` pada sheet **Ujian** (dibuat otomatis oleh skema, tidak perlu menambah kolom manual).

## Detail Jawaban untuk Siswa (setelah nilai keluar)

Di layar hasil ada tombol **Lihat Detail Jawaban**. Siswa bisa melihat:

- daftar soal yang salah (tab *Yang Salah*) atau seluruh soal (tab *Semua Soal*);
- jawaban yang dipilih siswa, kunci jawaban, skor per soal, dan pembahasan (jika diisi guru);
- opsi ditampilkan dengan urutan acak yang sama seperti saat siswa mengerjakan, jadi mudah dicocokkan.

Tujuannya agar siswa dan guru bisa sama-sama memeriksa jika ada kunci jawaban yang keliru. Jika kunci belum diatur pada suatu soal, siswa akan melihat catatan untuk melapor ke guru.

- Hanya bisa dibuka setelah ujian selesai dan hanya untuk sesi milik siswa itu sendiri.
- Guru bisa mematikannya per ujian lewat kotak centang *Izinkan siswa melihat detail jawaban* di form ujian (default aktif).
- Data disimpan di kolom baru `tampil_detail` pada sheet **Ujian** (dibuat otomatis).


## ⭐ Penilaian Dikotomis (All-or-Nothing) untuk PGK TKA

- **PGK MCMA (tipe `checkbox`, PG Kompleks)** — skor penuh hanya jika himpunan pilihan siswa
  **sama persis** dengan kunci (tidak kurang, tidak berlebih). Selain itu skor 0.
- **PGK Kategori (tipe `menjodohkan`; Benar/Salah, Sesuai/Tidak Sesuai, Tepat/Tidak Tepat)** —
  skor penuh hanya jika **seluruh pernyataan** sesuai kunci. Satu pernyataan keliru atau kosong = 0.
- Perbandingan jawaban kategori memakai **teks** sisi kanan (bukan hanya nomor indeks), sehingga
  soal lama yang sisi kanannya berisi "Benar/Salah/Benar/Salah" tidak lagi salah dinilai.
- Impor tabel kini meringkas sisi kanan ke nilai unik (mis. cukup kolom Benar & Salah).
- Soal uraian (kata kunci) tidak berubah. Perubahan ada di `skorSoal()` (app.js) dan `skorSoal_()` (Code.gs).
- **Nilai sesi lama:** jalankan *Hitung Ulang Nilai* di Portal Guru agar nilai yang sudah tersimpan memakai aturan baru.
- **Wajib deploy ulang Code.gs** (Apps Script: Deploy > Manage deployments > New version) dan unggah ulang app.js.

## ⭐ Template Soal Kategori (PGK Kategori) & Petunjuk PGK

- Template Excel/Word kini punya baris contoh **Tipe `Kategori`**: tiap Opsi ditulis `pernyataan | Benar`
  atau `pernyataan | Salah` (juga `Sesuai/Tidak Sesuai`, `Tepat/Tidak Tepat`). Kolom Kunci dikosongkan.
  Pernyataan boleh memuat tanda `=`, mis. `x - y = 2 | Salah`. Sebelumnya tanda `=` memecah pernyataan
  sehingga kolom tabel muncul sebagai "12. Benar", "2. Salah", dst.
- Petunjuk otomatis "Pilih semua jawaban yang benar! Jawaban benar lebih dari satu." disembunyikan bila
  teks soal sudah memuat instruksi serupa, sehingga tidak muncul dua kali.
- Soal lama yang sudah terlanjur terimpor dengan kolom "12. Benar" perlu diimpor ulang (atau diedit di Bank Soal).

## ⭐ Ikon Aplikasi (saat diinstal di HP)
Ikon (latar biru) kini memakai lambang **Tut Wuri Handayani (Pusmendik)** sebagai gambar utama, dengan logo kecil
**SMP Negeri 2 Seririt** sebagai badge di pojok kanan atas. Berkas: `icons/logo-test-*.png`,
`logo-test-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`. Jika ikon di HP belum berubah,
hapus aplikasi yang sudah terpasang lalu instal ulang (Android/iOS menyimpan ikon lama).

## ⭐ Nama Aplikasi di HP
Nama di bawah ikon setelah diinstal adalah **TKA SPENDASER** (`name`/`short_name` di `manifest.json` untuk Android,
`apple-mobile-web-app-title` di `index.html` untuk iPhone). Untuk mengubahnya, edit kedua berkas itu lalu instal ulang aplikasi di HP.

## ⭐ v43q — Paket Survei di Bank Soal + Ragu-ragu di Survei

- **Paket soal + survei menjadi satu.** Di **Bank Soal › Kelola Soal** (per kategori/mapel) kini ada dua kartu di samping Tambah
  Manual / Import Excel / Import Word: **Survei Karakter** (paket Numerasi) dan **Survei Lingkungan Belajar / Sulingjar** (paket
  Literasi). Tiap kartu punya **Upload Word**, **Unduh Template**, **Edit Butir**, dan **Hapus**.
- **Tersimpan permanen.** Paket disimpan di sheet baru **`PaketSurvei`** (dibuat otomatis oleh skema saat `Code.gs` dideploy ulang;
  mode lokal: `paketSurvei`). Ia tetap ada selama tidak dihapus dan dipakai berkali-kali tanpa upload ulang. Menghapus kategori
  secara permanen dari Arsip ikut menghapus paketnya; mengarsipkan kategori tidak.
- **Edit Butir** membuka editor tabel (halaman, dimensi, skala, arah, pernyataan, kode, pasangan, petunjuk; tambah/hapus/geser butir,
  *Atur Halaman Otomatis*, *Muat Butir Bawaan*). Validasi sama dengan impor Word. Kartu menampilkan jumlah butir, dimensi, halaman.
- **Kelola Ujian › Survei Setelah Ujian** tidak lagi punya tombol upload; hanya pilihan Nonaktif / Otomatis / Karakter / Sulingjar
  plus status sumber butir. Urutan sumber butir: **paket Bank Soal (kategori yang sama) → butir khusus lama di ujian → butir bawaan**.
  Mode *Otomatis*: kata "Numerasi" → Karakter, "Literasi" → Sulingjar; bila tak ada kata itu dan kategori punya tepat satu paket,
  paket itulah yang dipakai.
- **Tombol Ragu-ragu kuning di tengah** juga ada di layar survei (antara *sebelumnya* dan *berikutnya*). Halaman ragu-ragu berwarna
  kuning di panel; layar konfirmasi menampilkan jumlah dan nomor halamannya (tidak memblokir pengiriman).
- Template Word survei kini menunjuk ke Bank Soal › Kelola Soal.
- **Catatan:** mengubah butir paket setelah siswa mengisi memengaruhi cara hasil lama dibaca (kode butir K01/S01 dipetakan ke butir
  yang sedang tersimpan). Untuk riwayat yang konsisten, buat paket baru (kategori baru) bila isi butir berubah banyak.
- **Deploy:** ganti `Code.gs` lalu *Deploy › New version*; unggah `index.html`, `app.js`, `survei.js`, `anbk.js`, `anbk.css`, `style.css`
  beserta tiga template `.docx` yang diperbarui.

## ⭐ v43r — Token Aktif / Nonaktif per Kelas

- **Tombol 🔑 Token Kelas** di daftar **Kelola Ujian** (kolom baru *Token Aktif untuk* menampilkan ringkasan: Semua kelas / daftar kelas / Terkunci).
  Jendelanya menampilkan semua kelas (dari Data Siswa) beserta jumlah siswa; centang = **aktif**, tidak dicentang = **nonaktif**.
  Perubahan tersimpan langsung (bisa dipakai saat ujian berlangsung, kelas per kelas sesuai jadwal). Ada tombol *Aktifkan Semua Kelas* dan *Nonaktifkan Semua*.
- **Kelas nonaktif ditolak** saat memasukkan token maupun memulai ujian, walau tahu tokennya:
  *"Token ujian ini belum diaktifkan untuk kelas 9B. Tunggu jadwal dari guru/pengawas."*
  Siswa yang **sudah punya sesi berjalan tetap bisa melanjutkan** (tidak terputus bila kelasnya dinonaktifkan di tengah ujian).
- **Token di layar peserta** (mode latihan) juga hanya tampil untuk kelas yang aktif; kelas lain melihat `------`.
- **Ujian baru:** pilihan *Token berlaku untuk* — *Semua kelas* (default) atau *Kunci semua kelas dulu* lalu aktifkan per kelas.
  Ujian lama tetap **berlaku untuk semua kelas** sampai Anda mengaturnya.
- Data: kolom baru **`token_kelas`** di sheet **Ujian** (dibuat otomatis oleh skema). Kosong = semua kelas; `["9A","9B"]` = hanya kelas tsb; `[]` = semua dikunci.
  Kelas dicocokkan tanpa membedakan huruf besar/kecil dan spasi; siswa tanpa kelas dihitung sebagai "Tanpa Kelas".
- **Deploy:** ganti `Code.gs` lalu *Deploy › New version*; unggah `index.html`, `app.js`, `anbk.js`, `style.css`.

## v43s — Perbaikan Bank Soal "Memuat..." / "Gagal memperbarui"
- Pemanggilan fungsi survei dari `app.js` kini dijaga (`surveiAda_`): bila `survei.js` di server masih versi lama/tersimpan di cache
  atau paket survei gagal dimuat, Bank Soal, Kelola Soal, dan Kelola Ujian tetap tampil normal (hanya fitur paket survei yang tidak muncul).
- Penyebab umum: `app.js` baru diunggah tetapi `survei.js` belum (atau browser masih memakai `survei.js` lama). Unggah keduanya dan tekan Ctrl+F5.

## v43t — Unduh Template Survei tanpa bergantung pada berkas di GitHub
- Tombol **Unduh Template** (Survei Karakter / Sulingjar) di Bank Soal › Kelola Soal kini membuat file Word **langsung di browser**
  (butir bawaan sebagai contoh isian, lengkap dengan Halaman dan Pasangan). Tidak lagi mengambil `template-survei-*.docx` dari repo,
  sehingga tidak muncul "Couldn't download – No file" bila berkas itu belum diunggah.
- Template yang diunduh bisa langsung diunggah kembali lewat tombol Upload dan menghasilkan butir yang identik dengan bawaan.
- Berkas `template-survei-karakter.docx`, `template-survei-sulingjar.docx`, `contoh-sulingjar-matriks.docx` kini hanya contoh bacaan (tidak dipakai aplikasi).


## Pasang di HP (PWA) & ukuran logo seragam

- **PWA**: aplikasi sekarang bisa diinstal. Berkas baru: `sw.js` (service worker) dan `pwa.js` (pendaftaran + tombol "Pasang"). Wajib dibuka lewat **HTTPS** (GitHub Pages, Netlify, Cloudflare Pages, dll.), bukan `file://` atau `http://` biasa.
  - Android (Chrome): muncul kotak "Pasang aplikasi TKA SPENDASER" di layar login, atau menu ⋮ → *Instal aplikasi*.
  - iPhone/iPad (Safari): ketuk **Bagikan → Tambahkan ke Layar Utama**.
- `sw.js` memakai strategi *jaringan dulu* (file selalu yang terbaru saat online) dan **tidak pernah** meng-cache permintaan ke Google Apps Script. Setelah mengganti file aplikasi, naikkan `VERSI` di `sw.js` bila ingin membersihkan cache lama.
- **Ukuran logo**: logo Tut Wuri Handayani dan logo SPENDASER kini memakai satu variabel `--logo-h` di bagian atas `anbk.css` (58px desktop, 44px HP) di semua halaman. Ubah angkanya di sana bila ingin lebih besar/kecil.

## Tampilan HP (v43z7)

- Berkas baru `mobile.css` (dimuat paling akhir) berisi seluruh tampilan khusus HP. Ubah tampilan HP cukup di file ini.
- Dashboard siswa: menu pindah ke **tab bar di bawah layar** (Beranda, Selesai, Grafik, Riwayat, Peringkat, Analisis) sehingga tidak perlu geser samping. Label pendek diatur di `MENU` pada `portal-siswa.js`.
- Layar soal: toolbar (nomor soal, timer, info, daftar soal) **menempel di atas**, pilihan jawaban berbentuk kartu, tombol Sebelumnya / Ragu-ragu / Berikutnya **menempel di bawah**, Daftar Soal & Informasi tampil sebagai *bottom sheet*.
- Tulisan "Guru Pengajar · ..." tidak lagi melayang di atas soal, kini berada rapi di bawah kartu soal.
- Cache PWA naik ke `spendaser-v2` agar HP siswa otomatis memuat tampilan baru.


## Peringatan "Menjawab Terlalu Cepat" + penanda untuk guru

- **Siswa**: `peringatan-cepat.js` mencatat waktu tiap soal. Saat menekan SELESAI TES, siswa yang rata-rata waktunya terlalu singkat, banyak menjawab kilat, atau selesai jauh lebih cepat dari durasi diingatkan **satu kali** (PERIKSA KEMBALI / TETAP KIRIM). Ambang bisa diubah lewat `window.CBT_CEPAT` di `config.js`.
- **Guru**: Rekap Nilai punya kolom **Kecepatan** (⚡ Terlalu cepat / Sempat diperingatkan / Wajar + rata-rata detik per soal). Klik badge untuk rincian (alasan, nomor soal yang dijawab sangat cepat, waktu terpakai). Ada filter **⚡ Terlalu cepat saja** dan kolom di unduhan Excel. Nilai tidak diubah.
- **Server**: sheet `Sesi` mendapat kolom baru `cepat_json` secara otomatis setelah `Code.gs` di-deploy ulang (skema otomatis). Sesi lama tampil "—".
