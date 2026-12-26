// v43z571 — Koleksi 100 tema bunga untuk Leaderboard (dipakai tema-leaderboard.js).
// Semua bunga dilukis di canvas perangkat: tidak mengunduh gambar dan tidak memanggil server.
(function () {
  const T = Math.PI * 2;

  // warna aksen tabel = nomor warna di tema-leaderboard.js
  // [nama, bentuk, tumbuh, warna tepi, warna dalam, warna sari, jumlah kelopak, aksen, langit]
  // tumbuh: d = bunga pohon, r = bunga taman, j = menjuntai, k = air
  const BUNGA = [
    // bunga pohon
    ['Prem Merah', 'bulat', 'd', '#c81e5b', '#ff9dbc', '#ffe27a', 5, 4, 0],
    ['Persik', 'takik', 'd', '#f27a8a', '#ffe1d6', '#d9534f', 5, 5, 1],
    ['Bunga Apel', 'bulat', 'd', '#f6b8cb', '#ffffff', '#f4c542', 5, 6, 2],
    ['Ceri Putih', 'takik', 'd', '#e6ecf5', '#ffffff', '#e9b93a', 5, 12, 3],
    ['Almond', 'takik', 'd', '#f3cbd3', '#fffaf7', '#c2506b', 5, 19, 4],
    ['Magnolia', 'tulip', 'd', '#c86a9e', '#fff3f8', '#e9b93a', 5, 13, 2],
    ['Flamboyan', 'lancip', 'd', '#d7261a', '#ff8a2a', '#ffe27a', 5, 4, 3],
    ['Tabebuya Kuning', 'terompet', 'd', '#f2b705', '#ffe766', '#c46a00', 5, 8, 3],
    ['Tabebuya Pink', 'terompet', 'd', '#e86a9a', '#ffd6e6', '#f4c542', 5, 6, 2],
    ['Jepun Bali', 'bulat', 'd', '#ffffff', '#ffd23f', '#f08a00', 5, 8, 5],
    ['Jepun Merah', 'bulat', 'd', '#c9245a', '#ffb347', '#ffd23f', 5, 4, 5],
    ['Bungur', 'rumbai', 'd', '#8e44ad', '#d9a6ee', '#ffd23f', 6, 3, 2],
    ['Jakaranda', 'lonceng', 'd', '#6a4fc4', '#b9a7f5', '#f4f0ff', 5, 10, 1],
    ['Angsana', 'bulat', 'd', '#e6a700', '#ffdf4d', '#b36b00', 5, 8, 6],
    ['Dadap Merah', 'lancip', 'd', '#a80f1f', '#ff5a4d', '#ffd23f', 4, 4, 0],
    ['Kenanga', 'jari', 'd', '#b8b81a', '#f2ee8a', '#8a6a00', 6, 16, 7],
    ['Cempaka', 'lancip', 'd', '#eda51c', '#fff0b0', '#c46a00', 10, 8, 6],
    ['Kembang Merak', 'benang', 'd', '#e8431c', '#ffc12e', '#ffe27a', 5, 5, 3],
    ['Trembesi', 'benang', 'd', '#e0559c', '#ffffff', '#f4c542', 5, 6, 7],
    ['Sakura Malam', 'takik', 'd', '#ff7eb6', '#ffe3f0', '#c2185b', 5, 13, 8],
    // mawar dan bunga berlapis
    ['Mawar Merah', 'mawar', 'r', '#8f0a22', '#e8324f', '#ffd23f', 6, 4, 4],
    ['Mawar Merah Muda', 'mawar', 'r', '#d6457a', '#ffc2d6', '#ffd23f', 6, 6, 2],
    ['Mawar Putih', 'mawar', 'r', '#d9d4e4', '#ffffff', '#f4c542', 6, 9, 7],
    ['Mawar Kuning', 'mawar', 'r', '#e19b00', '#ffe66b', '#b36b00', 6, 8, 1],
    ['Mawar Peach', 'mawar', 'r', '#ee7f5c', '#ffd9bd', '#f4c542', 6, 14, 4],
    ['Mawar Ungu', 'mawar', 'r', '#5e2a8c', '#c39be8', '#ffd23f', 6, 3, 8],
    ['Mawar Biru', 'mawar', 'r', '#1c3f9e', '#8fb4ff', '#ffffff', 6, 12, 8],
    ['Peony Merah Muda', 'mawar', 'r', '#e0689a', '#ffe0ec', '#f4c542', 8, 6, 1],
    ['Peony Putih', 'mawar', 'r', '#e8d9d0', '#fffdf8', '#e9b93a', 8, 19, 5],
    ['Ranunculus Jingga', 'mawar', 'r', '#e2620e', '#ffc46b', '#6b3b00', 9, 5, 2],
    ['Kamelia', 'mawar', 'r', '#a3123f', '#f2668b', '#ffe27a', 5, 17, 7],
    ['Kaca Piring', 'mawar', 'r', '#cfdcc4', '#ffffff', '#e9d35a', 5, 11, 7],
    ['Begonia', 'rumbai', 'r', '#d63a55', '#ff9aa8', '#ffd23f', 5, 4, 6],
    ['Anyelir Merah', 'rumbai', 'r', '#a4101f', '#f0525c', '#ffd9a0', 8, 4, 2],
    ['Anyelir Merah Muda', 'rumbai', 'r', '#e56b9c', '#ffd1e3', '#ffffff', 8, 6, 3],
    ['Azalea', 'terompet', 'r', '#c2186b', '#ff86bd', '#7a0f45', 5, 13, 1],
    // dahlia, krisan, aster
    ['Krisan Kuning', 'pom', 'r', '#d99a00', '#fff07a', '#b36b00', 18, 8, 7],
    ['Krisan Putih', 'pom', 'r', '#cdd6e6', '#ffffff', '#c9d65a', 18, 9, 8],
    ['Krisan Ungu', 'pom', 'r', '#6f2da8', '#d8b4f8', '#f4c542', 18, 3, 2],
    ['Dahlia Merah', 'pom', 'r', '#85061b', '#f0473f', '#ffc12e', 13, 4, 3],
    ['Dahlia Ungu', 'pom', 'r', '#54187a', '#c471d6', '#ffd23f', 13, 13, 4],
    ['Dahlia Jingga', 'pom', 'r', '#d4480a', '#ffb23e', '#8a2a00', 13, 5, 1],
    ['Aster Ungu', 'jari', 'r', '#6c4bc7', '#c9bcf7', '#f4c542', 22, 10, 6],
    ['Aster Putih', 'jari', 'r', '#dfe6ee', '#ffffff', '#f2b705', 22, 12, 6],
    ['Daisy', 'jari', 'r', '#ffffff', '#fffdf2', '#f2b705', 16, 2, 1],
    ['Gerbera Merah', 'jari', 'r', '#b8102e', '#ff6a5a', '#3b1a10', 24, 4, 5],
    ['Gerbera Jingga', 'jari', 'r', '#e85d04', '#ffbe4d', '#4a2408', 24, 5, 0],
    ['Gerbera Pink', 'jari', 'r', '#d63384', '#ffb3d1', '#5a1a30', 24, 6, 2],
    ['Kosmos Pink', 'takik', 'r', '#d9478c', '#ffd0e4', '#f2b705', 8, 6, 3],
    ['Kosmos Jingga', 'takik', 'r', '#e86a00', '#ffc45c', '#8a3a00', 8, 5, 6],
    ['Zinnia', 'pom', 'r', '#c2185b', '#ff7aa2', '#ffd23f', 11, 17, 6],
    ['Gumitir Jingga', 'rumbai', 'r', '#d45d00', '#ffb000', '#a34100', 11, 5, 7],
    ['Gumitir Kuning', 'rumbai', 'r', '#d9a000', '#ffe13a', '#a86f00', 11, 8, 8],
    // bunga taman
    ['Sepatu Merah', 'terompet', 'r', '#d0102a', '#ff5f5f', '#5c0010', 5, 4, 7],
    ['Sepatu Kuning', 'terompet', 'r', '#f0b400', '#fff08a', '#b3261e', 5, 8, 5],
    ['Sepatu Pink', 'terompet', 'r', '#e0508c', '#ffc4da', '#8a0f3c', 5, 6, 1],
    ['Melati Putih', 'bintang', 'r', '#e9eef0', '#ffffff', '#e9d35a', 8, 16, 8],
    ['Melati Gambir', 'bintang', 'r', '#f2c2d0', '#ffffff', '#e9d35a', 5, 6, 7],
    ['Soka Merah', 'bola', 'r', '#c9101c', '#ff6b4a', '#ffd23f', 4, 4, 1],
    ['Hortensia Biru', 'bola', 'r', '#2f5fc4', '#a9c8ff', '#f4f7ff', 4, 12, 2],
    ['Hortensia Pink', 'bola', 'r', '#d4558f', '#ffc7de', '#fff5fa', 4, 6, 6],
    ['Hortensia Ungu', 'bola', 'r', '#6d45b8', '#c8b0f5', '#f7f2ff', 4, 3, 1],
    ['Geranium', 'bola', 'r', '#c2274a', '#ff8aa0', '#ffe0e6', 5, 4, 2],
    ['Viola', 'bulat', 'r', '#3d1a8f', '#9d7bf0', '#ffd23f', 5, 10, 3],
    ['Anemon', 'bulat', 'r', '#7b2d9b', '#e3a6ee', '#14102a', 6, 13, 1],
    ['Poppy Merah', 'takik', 'r', '#c70f0f', '#ff5b33', '#1a0d0d', 4, 4, 3],
    ['Poppy Jingga', 'takik', 'r', '#e65c00', '#ffad33', '#3a1a00', 4, 5, 2],
    ['Pacar Air', 'takik', 'r', '#e0338a', '#ff9cc8', '#ffffff', 5, 6, 5],
    ['Petunia Ungu', 'terompet', 'r', '#5b21b6', '#b794f4', '#2e0f66', 5, 3, 6],
    ['Telang', 'terompet', 'j', '#1733a6', '#4f7bf0', '#f6f3c0', 5, 12, 7],
    ['Forget Me Not', 'bola', 'r', '#3a7bd5', '#a6d4ff', '#ffe27a', 5, 1, 1],
    ['Edelweis', 'bintang', 'r', '#d8dccf', '#fbfcf4', '#e3c63a', 10, 9, 8],
    // lili dan anggrek
    ['Lili Putih', 'lili', 'r', '#dfe8d8', '#ffffff', '#c9781a', 6, 16, 8],
    ['Lili Jingga', 'lili', 'r', '#d9480f', '#ffb347', '#5a1e00', 6, 5, 7],
    ['Lili Stargazer', 'lili', 'r', '#c2185b', '#ffc1d9', '#7a0f2f', 6, 17, 1],
    ['Amarilis', 'lili', 'r', '#a80f16', '#ff6a55', '#ffd23f', 6, 4, 2],
    ['Lili Laba-laba', 'benang', 'r', '#b80f24', '#ff6b5a', '#ffd23f', 6, 4, 8],
    ['Iris Ungu', 'anggrek', 'r', '#4527a0', '#9e82e8', '#ffc400', 3, 10, 2],
    ['Anggrek Bulan', 'anggrek', 'j', '#e9e4ee', '#ffffff', '#d1397a', 3, 13, 8],
    ['Anggrek Ungu', 'anggrek', 'j', '#8e24aa', '#e1a4ef', '#ffd23f', 3, 3, 7],
    ['Anggrek Hitam', 'anggrek', 'j', '#6f9a2a', '#cfe58a', '#1d0f14', 3, 11, 2],
    ['Anggrek Kuning', 'anggrek', 'j', '#d99a00', '#ffe45c', '#a6281c', 3, 8, 4],
    // menjuntai
    ['Wisteria Ungu', 'kacang', 'j', '#6d3fc0', '#cdb4f7', '#fff2a8', 3, 3, 2],
    ['Wisteria Putih', 'kacang', 'j', '#cfd6ee', '#ffffff', '#fff2a8', 3, 16, 8],
    ['Bugenvil Magenta', 'kertas', 'j', '#c4127c', '#ff6fc0', '#fff6d8', 3, 13, 1],
    ['Bugenvil Jingga', 'kertas', 'j', '#e2620e', '#ffb45c', '#fff6d8', 3, 5, 0],
    ['Air Mata Pengantin', 'kertas', 'j', '#e75480', '#ffb0c8', '#ffffff', 3, 6, 7],
    ['Alamanda', 'terompet', 'j', '#e8a800', '#ffee55', '#b37400', 5, 8, 6],
    ['Fuchsia', 'lonceng', 'j', '#b0106e', '#ff5fa2', '#7b3fd1', 4, 13, 5],
    ['Lonceng Biru', 'lonceng', 'j', '#3355c8', '#9db7ff', '#ffffff', 5, 12, 6],
    // tangkai tegak
    ['Salvia Biru', 'paku', 'r', '#2c3fb0', '#7f9bff', '#dfe6ff', 3, 10, 2],
    ['Lupin Pelangi', 'paku', 'r', '#8e3fb8', '#ff9ad0', '#ffe27a', 3, 13, 1],
    // air dan bunga unik
    ['Teratai Merah Muda', 'teratai', 'k', '#e0568f', '#ffe0ec', '#f2b705', 9, 6, 2],
    ['Teratai Biru', 'teratai', 'k', '#3556c9', '#cfdcff', '#f2b705', 9, 12, 8],
    ['Teratai Putih', 'teratai', 'k', '#d5e2e6', '#ffffff', '#f2b705', 9, 7, 5],
    ['Teratai Ungu', 'teratai', 'k', '#6b35b0', '#dcc4fa', '#ffc400', 9, 3, 3],
    ['Kecombrang', 'teratai', 'r', '#c4103f', '#ff6f91', '#ffd23f', 11, 17, 5],
    ['Nusa Indah', 'kertas', 'r', '#e68fb0', '#ffe3ee', '#ffb000', 3, 6, 5],
    ['Tulip Merah', 'tulip', 'r', '#b30d23', '#ff6a5c', '#ffd23f', 5, 4, 1],
    ['Tulip Kuning', 'tulip', 'r', '#e29a00', '#fff27a', '#b36b00', 5, 8, 2]
  ];
  // v43z572: bunga dari berbagai belahan dunia (kolom terakhir = asal). Tambahkan hanya di akhir.
  BUNGA.push(
    ['Protea Raja', 'protea', 'r', '#d9607e', '#ffd9d6', '#f6ead0', 16, 6, 0, 'Afrika Selatan'],
    ['Cendrawasih', 'cendrawasih', 'r', '#e8700a', '#ffc12e', '#2f49b8', 4, 5, 1, 'Afrika Selatan'],
    ['Agapanthus', 'payung', 'r', '#4a5fc4', '#b4c4f5', '#f4f0ff', 6, 12, 2, 'Afrika Selatan'],
    ['Calla Lily', 'calla', 'r', '#e4e0ee', '#ffffff', '#f2b705', 1, 9, 6, 'Afrika Selatan'],
    ['Clivia', 'lili', 'r', '#d94a10', '#ffb057', '#ffe27a', 6, 5, 3, 'Afrika Selatan'],
    ['Gloriosa', 'gloriosa', 'r', '#c4161c', '#ffc12e', '#7a9a3a', 6, 4, 5, 'Zimbabwe'],
    ['Mawar Gurun', 'terompet', 'd', '#c8185a', '#ffd6e2', '#f4c542', 5, 17, 4, 'Arab & Afrika'],
    ['Freesia', 'lonceng', 'r', '#e6b000', '#fff3a0', '#c46a00', 5, 8, 2, 'Afrika Selatan'],
    ['Waratah', 'waratah', 'd', '#b50d1e', '#ff5348', '#ffb3a0', 14, 4, 5, 'Australia'],
    ['Golden Wattle', 'bola', 'd', '#e3ac00', '#ffe45a', '#fff3a8', 5, 8, 2, 'Australia'],
    ['Sikat Botol', 'sikat', 'd', '#c3132a', '#ff5b5b', '#ffd23f', 5, 4, 3, 'Australia'],
    ['Cakar Kanguru', 'cakar', 'r', '#b8261a', '#ff8a4c', '#8ab04a', 6, 14, 0, 'Australia'],
    ['Pohutukawa', 'benang', 'd', '#b00f22', '#ff4a43', '#ffd23f', 5, 4, 6, 'Selandia Baru'],
    ['Kowhai', 'lonceng', 'j', '#e09c00', '#ffe24a', '#8a5a00', 5, 8, 1, 'Selandia Baru'],
    ['Tiare', 'bintang', 'd', '#e8ece4', '#ffffff', '#f2c230', 7, 16, 3, 'Tahiti'],
    ['Mugunghwa', 'terompet', 'd', '#c583c4', '#fbeaf8', '#9a1452', 5, 13, 1, 'Korea'],
    ['Ratchaphruek', 'kacang', 'j', '#e6ab00', '#fff06a', '#b36b00', 3, 8, 2, 'Thailand'],
    ['Rhododendron', 'bola', 'd', '#b71850', '#ff86aa', '#ffe6ee', 5, 17, 4, 'Nepal'],
    ['Poppy Himalaya', 'takik', 'r', '#1f68c8', '#8fd0ff', '#f2b705', 5, 1, 0, 'Bhutan'],
    ['Jade Vine', 'cakar', 'j', '#0f9f98', '#8ff0dc', '#c9e86a', 5, 7, 5, 'Filipina'],
    ['Medinilla', 'kacang', 'j', '#d94f86', '#ffc0d8', '#fff2f6', 3, 6, 3, 'Filipina'],
    ['Anggrek Vanda', 'anggrek', 'j', '#8a2a9e', '#f0c4f0', '#ffd23f', 3, 13, 6, 'Singapura'],
    ['Shapla', 'teratai', 'k', '#e6dcea', '#ffffff', '#f2b705', 9, 9, 0, 'Bangladesh'],
    ['Teratai Victoria', 'teratai', 'k', '#c92f6e', '#fff0f4', '#f2b705', 11, 17, 4, 'Amazon'],
    ['Heliconia', 'heliconia', 'r', '#c9151e', '#ff6a35', '#f7d11e', 6, 4, 5, 'Amerika Selatan'],
    ['Anggrek Cattleya', 'anggrek', 'j', '#b0509f', '#f6d0ee', '#8c0f55', 3, 13, 2, 'Kolombia'],
    ['Anthurium', 'anthurium', 'r', '#a60f20', '#ee4348', '#ffe27a', 1, 4, 6, 'Kolombia'],
    ['Copihue', 'lonceng', 'j', '#b80f33', '#ff6075', '#ffe27a', 6, 4, 0, 'Chile'],
    ['Passiflora', 'passiflora', 'r', '#d9d6ee', '#ffffff', '#4b3aa8', 10, 3, 3, 'Peru'],
    ['Ceibo', 'lancip', 'd', '#b3101c', '#f4533f', '#ffd9a0', 5, 4, 2, 'Argentina'],
    ['Poinsettia', 'poinsettia', 'r', '#a8101a', '#e8343a', '#f2c230', 7, 4, 1, 'Meksiko'],
    ['Kosmos Cokelat', 'takik', 'r', '#4f1420', '#9a3f48', '#2a0a10', 8, 19, 2, 'Meksiko'],
    ['Poppy California', 'bulat', 'r', '#e96a00', '#ffc22e', '#a34100', 4, 5, 6, 'California'],
    ['Bluebonnet', 'paku', 'r', '#2b3fa8', '#7d96f0', '#ffffff', 3, 12, 0, 'Texas'],
    ['Dogwood', 'takik', 'd', '#e7d6da', '#fffdf8', '#a9b83c', 4, 16, 5, 'Amerika'],
    ['Columbine', 'lonceng', 'r', '#5b3fb0', '#e8ddff', '#ffd23f', 5, 3, 4, 'Amerika Utara'],
    ['Daffodil', 'narsis', 'r', '#f0d96a', '#fffbe0', '#f29a00', 6, 8, 3, 'Wales'],
    ['Bluebell', 'lonceng', 'r', '#3b46b8', '#93a2f0', '#dfe4ff', 5, 10, 1, 'Inggris'],
    ['Tistel', 'duri', 'r', '#7b2f9a', '#d58ae0', '#4f7a42', 30, 3, 5, 'Skotlandia'],
    ['Cornflower', 'rumbai', 'r', '#2447b8', '#6f9bf5', '#3b1f6a', 9, 12, 2, 'Jerman'],
    ['Gentian', 'terompet', 'r', '#12298f', '#4f79ee', '#0c1650', 5, 12, 4, 'Alpen'],
    ['Chamomile', 'jari', 'r', '#eef0e8', '#ffffff', '#f0b400', 14, 16, 0, 'Rusia'],
    ['Fritillaria', 'tulip', 'r', '#6a2350', '#c9819f', '#ffd23f', 5, 13, 6, 'Eropa'],
    ['Allium', 'payung', 'r', '#7a3aa8', '#d3a2ee', '#f7efff', 6, 3, 1, 'Asia Tengah'],
    ['Clematis', 'lancip', 'r', '#5a35a8', '#b79af0', '#f4f0c0', 6, 3, 5, 'Eropa'],
    ['Snowdrop', 'lonceng', 'r', '#dbe6e4', '#ffffff', '#6f9a3a', 3, 11, 3, 'Eropa'],
    ['Oleander', 'bulat', 'd', '#d9547e', '#ffc8d8', '#ffe9a0', 5, 6, 0, 'Mediterania'],
    ['Hoya', 'payung', 'j', '#e59ab0', '#fff0f2', '#b3244a', 5, 6, 4, 'Asia Tropis'],
    ['Primrose', 'takik', 'r', '#e6c43a', '#fff7b8', '#e08a00', 5, 8, 6, 'Eropa'],
    ['Nemophila', 'bulat', 'r', '#4f8fe0', '#eef7ff', '#2b3f8f', 5, 1, 2, 'Jepang'],
    ['Lavender', 'paku', 'r', '#5b3fa8', '#b39ae8', '#e8dcff', 3, 3, 2, 'Prancis'],
    ['Petunia Pink', 'terompet', 'r', '#c2186b', '#ffd6e6', '#ffe27a', 5, 6, 2],
    ['Delphinium', 'paku', 'r', '#2c3fb0', '#7f9bff', '#ffe27a', 3, 12, 2],
    ['Weigela', 'lonceng', 'r', '#e8707f', '#ffd0d4', '#ffe27a', 5, 5, 2],
    ['Cleome', 'benang', 'r', '#e0559c', '#ffc8e0', '#ffe27a', 5, 6, 2],
    ['Rudbeckia', 'jari', 'r', '#d99a00', '#ffe45c', '#ffe27a', 5, 8, 2],
    ['Osteospermum', 'jari', 'r', '#a8559c', '#e8b8e4', '#ffe27a', 5, 13, 2],
    ['Tapak Dara', 'bulat', 'r', '#c2187a', '#ee9be0', '#ffe27a', 5, 6, 2],
    ['Tapak Dara Taman', 'bulat', 'r', '#d0254a', '#ff9ab0', '#ffe27a', 5, 17, 2],
    ['Sweet William', 'rumbai', 'r', '#a4106f', '#f062b8', '#ffe27a', 5, 13, 2],
    ['Salvia Merah', 'paku', 'r', '#b80f24', '#ff5a4d', '#ffe27a', 3, 4, 2],
    ['Phlox', 'bulat', 'r', '#c2186b', '#ffffff', '#ffe27a', 5, 6, 2]
  );
  // v43z575: 13 tema foto tambahan. Tambahkan hanya di akhir.
  BUNGA.push(
    ['Ageratum', 'rumbai', 'r', '#4a4fc4', '#b9a7f5', '#ffe27a', 5, 10, 2],
    ['Petunia Warna-Warni', 'terompet', 'r', '#c2186b', '#ff9cc8', '#ffe27a', 5, 13, 2],
    ['Crocosmia', 'lili', 'r', '#d9480f', '#ffc12e', '#ffe27a', 5, 5, 2],
    ['Rudbeckia Senja', 'jari', 'r', '#d97706', '#ffbe4d', '#ffe27a', 5, 14, 2],
    ['Zinnia Kembar', 'pom', 'r', '#b10f3a', '#ff9ab8', '#ffe27a', 5, 17, 2],
    ['Tapak Dara Lembut', 'bulat', 'r', '#e58ca8', '#ffe1ec', '#ffe27a', 5, 11, 2],
    ['Zinnia Pastel', 'pom', 'r', '#85102f', '#ff7aa2', '#ffe27a', 5, 4, 2],
    ['Million Bells', 'terompet', 'r', '#e8552c', '#ffb07a', '#ffe27a', 5, 5, 2],
    ['Plumbago', 'bulat', 'r', '#4f62d0', '#b4c4f5', '#ffe27a', 5, 12, 2],
    ['Taman Petunia', 'terompet', 'r', '#a21caf', '#f0c4f0', '#ffe27a', 5, 3, 2],
    ['Thalictrum', 'benang', 'r', '#7b4fb0', '#d9bdf0', '#ffe27a', 5, 3, 2],
    ['Echinacea', 'jari', 'r', '#a8105f', '#ff5fa2', '#ffe27a', 5, 13, 2],
    ['Geranium Gantung', 'bola', 'r', '#d4557f', '#ffc7d8', '#ffe27a', 5, 6, 2]
  );
  // v43z576: 5 tema foto tambahan. Tambahkan hanya di akhir.
  BUNGA.push(
    ['Geranium & Petunia', 'bola', 'r', '#d6146e', '#ff8cc6', '#ffe27a', 5, 13, 2],
    ['Hortensia Embun', 'bola', 'r', '#d88fb8', '#f8dcec', '#ffe27a', 5, 6, 2],
    ['Veronica Biru', 'paku', 'r', '#2447b8', '#7f9bff', '#ffe27a', 5, 12, 2],
    ['Muscari', 'paku', 'r', '#2c3fb0', '#9db7ff', '#ffe27a', 5, 10, 2],
    ['Petunia Bintang', 'terompet', 'r', '#c4104f', '#ffffff', '#ffe27a', 5, 4, 2]
  );
  // v43z582: 20 tema foto tambahan. Tambahkan hanya di akhir.
  BUNGA.push(
    ['Mawar Putih Monokrom', 'mawar', 'r', '#8fa3b8', '#eef3f8', '#ffe27a', 5, 9, 2],
    ['Mawar Biru Malam', 'mawar', 'r', '#3b3fa8', '#b9a7f5', '#ffe27a', 5, 10, 2],
    ['Mawar Biru Langit', 'mawar', 'r', '#2f6fc4', '#cfe4f7', '#ffe27a', 5, 1, 2],
    ['Mawar Pink Senja', 'mawar', 'r', '#c2487a', '#f6a8c4', '#ffe27a', 5, 6, 2],
    ['Pyracantha', 'bulat', 'r', '#d9d8c4', '#ffffff', '#ffe27a', 5, 11, 2],
    ['Hortensia Putih', 'bola', 'r', '#cfc4d0', '#f6f2f6', '#ffe27a', 5, 9, 2],
    ['Lili Perdamaian', 'lili', 'r', '#d9e2c4', '#fffdf2', '#ffe27a', 5, 11, 2],
    ['Clematis Montana', 'bulat', 'r', '#e58ca8', '#ffd6e2', '#ffe27a', 5, 6, 2],
    ['Mawar Mini Pink', 'mawar', 'r', '#c2487a', '#ffd6e6', '#ffe27a', 5, 17, 2],
    ['Mawar Liar', 'bulat', 'r', '#e58ca8', '#ffffff', '#ffe27a', 5, 2, 2],
    ['Hortensia Tiga Warna', 'bola', 'r', '#9a62a8', '#f0dcec', '#ffe27a', 5, 13, 2],
    ['Phlox Magenta', 'bulat', 'r', '#b0208a', '#f6a8e0', '#ffe27a', 5, 13, 2],
    ['Mawar Liar Putih', 'bulat', 'r', '#b8c8c8', '#ffffff', '#ffe27a', 5, 15, 2],
    ['Bunga Timi', 'paku', 'r', '#8a5fb0', '#e6c8f0', '#ffe27a', 5, 3, 2],
    ['Mawar Merah Tepi Putih', 'mawar', 'r', '#a8101a', '#ff5a6a', '#ffe27a', 5, 4, 2],
    ['Tapak Dara Embun', 'bulat', 'r', '#e58ca8', '#ffe6ee', '#ffe27a', 5, 17, 2],
    ['Lilac', 'paku', 'r', '#8a6fb0', '#e0ccf0', '#ffe27a', 5, 3, 2],
    ['Osteospermum Senja', 'jari', 'r', '#c2186b', '#ff9a6a', '#ffe27a', 5, 17, 2],
    ['Dahlia Anggur', 'pom', 'r', '#86195f', '#e8a0c8', '#ffe27a', 5, 13, 2],
    ['Aubrieta Biru', 'bulat', 'r', '#4f6fd0', '#c4d4fa', '#ffe27a', 5, 12, 2]
  );
  // v43z583: 19 tema foto tambahan. Tambahkan hanya di akhir.
  BUNGA.push(
    ['Pacar Air Embun', 'bulat', 'r', '#d4557f', '#ffc0cc', '#ffe27a', 5, 6, 2],
    ['Sedum Putih', 'bulat', 'r', '#d9d4c0', '#ffffff', '#ffe27a', 5, 14, 2],
    ['Bunga Kucai', 'payung', 'r', '#c8cdd6', '#ffffff', '#ffe27a', 5, 12, 2],
    ['Tagetes Jingga', 'pom', 'r', '#c2320a', '#ff8a2a', '#ffe27a', 5, 5, 2],
    ['Osteospermum Ungu', 'jari', 'r', '#a8107f', '#e870d0', '#ffe27a', 5, 13, 2],
    ['Marigold Merah', 'pom', 'r', '#8a1408', '#ff5a1f', '#ffe27a', 5, 4, 2],
    ['Mawar Kuning Malam', 'mawar', 'r', '#e8931c', '#ffe27a', '#ffe27a', 5, 8, 2],
    ['Mawar Damask', 'mawar', 'r', '#c2487a', '#ffc0dc', '#ffe27a', 5, 6, 2],
    ['Physocarpus', 'bulat', 'r', '#c8d8b8', '#ffffff', '#ffe27a', 5, 11, 2],
    ['Hortensia Gelap', 'bola', 'r', '#9a98a8', '#e8e4ee', '#ffe27a', 5, 9, 2],
    ['Mawar Putih Rimbun', 'mawar', 'r', '#d8d0bc', '#fffaf0', '#ffe27a', 5, 11, 2],
    ['Mawar Salem', 'mawar', 'r', '#d4607a', '#ffc4c4', '#ffe27a', 5, 17, 2],
    ['Rhaphiolepis', 'bulat', 'r', '#d8dcd8', '#ffffff', '#ffe27a', 5, 15, 2],
    ['Lilac Putih', 'paku', 'r', '#b0b0d0', '#f4f4ff', '#ffe27a', 5, 10, 2],
    ['Taman Mawar Pastel', 'mawar', 'r', '#e590a0', '#ffe4e4', '#ffe27a', 5, 6, 2],
    ['Plumbago Malam', 'bulat', 'r', '#2f4fc4', '#9db7ff', '#ffe27a', 5, 12, 2],
    ['Ladang Nemophila', 'bulat', 'r', '#1f7fe0', '#d4f0ff', '#ffe27a', 5, 1, 2],
    ['Mawar Ungu Senja', 'mawar', 'r', '#7b2f9a', '#d9a0ee', '#ffe27a', 5, 3, 2],
    ['Nemophila Taman', 'bulat', 'r', '#4f7fd8', '#eef7ff', '#ffe27a', 5, 16, 2]
  );
  // langit: gradasi atas → bawah, semuanya sekeluarga dengan tema Sakura
  const LANGIT = [['#6d86b8', '#c9b4d4', '#f3cdd8', '#8d5a73'], ['#6a7fa8', '#bdb6cc', '#ead3d0', '#7d5a6a'], ['#62809a', '#b4c4cc', '#e9ddd0', '#6e5f66'], ['#75709f', '#c4aec6', '#efd2c8', '#805668'],
    ['#5f7d86', '#a9c2b8', '#e6e3c9', '#5d6a57'], ['#4d5684', '#8d87ae', '#d8b9c4', '#4c3d5c'], ['#8a7590', '#d3b2ac', '#f3dfc8', '#745560']];
  // bunga yang dilukis pada tangkai hijau (bukan dahan kayu): semua baris tumbuh selain pohon, kecuali yang di bawah ini
  const BERKAYU = /^(Mawar|Kowhai|Ratchaphruek|Jade Vine|Medinilla|Copihue|Kaca Piring|Kamelia|Azalea|Sepatu|Melati|Soka|Wisteria|Bugenvil|Air Mata|Alamanda|Nusa Indah)/;

  const slug = n => 'f-' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const LAMBANG = { mawar: '🌹', terompet: '🌺', jari: '🌼', takik: '🌸', tulip: '🌷', teratai: '🪷', paku: '🪻', kacang: '🪻', bintang: '💮', narsis: '🌼', payung: '🪻' };
  // [kunci, nama tampil, warna aksen] — urutan jangan diubah: pilihan tema disimpan berdasarkan nomor urut
  // v43z574: bunga yang fotonya disertakan, dengan titik pusat potongan [x, y]. Cari "foto" di kotak cari.
  const PUSAT = {'pacar-air-embun': [0.46, 0.48], 'sedum-putih': [0.6, 0.47], 'bunga-kucai': [0.57, 0.52], 'tagetes-jingga': [0.5, 0.45], 'osteospermum-ungu': [0.45, 0.52], 'marigold-merah': [0.6, 0.7], 'mawar-kuning-malam': [0.55, 0.7], 'mawar-damask': [0.3, 0.42], 'physocarpus': [0.57, 0.62], 'hortensia-gelap': [0.48, 0.5], 'mawar-putih-rimbun': [0.55, 0.38], 'mawar-salem': [0.55, 0.65], 'rhaphiolepis': [0.48, 0.56], 'lilac-putih': [0.5, 0.45], 'taman-mawar-pastel': [0.65, 0.62], 'plumbago-malam': [0.5, 0.45], 'ladang-nemophila': [0.5, 0.58], 'mawar-ungu-senja': [0.5, 0.48], 'nemophila-taman': [0.5, 0.55], 'mawar-putih-monokrom': [0.5, 0.4], 'mawar-biru-malam': [0.52, 0.4], 'mawar-biru-langit': [0.38, 0.48], 'mawar-pink-senja': [0.5, 0.46], 'pyracantha': [0.58, 0.55], 'hortensia-putih': [0.5, 0.52], 'lili-perdamaian': [0.5, 0.46], 'clematis-montana': [0.42, 0.42], 'mawar-mini-pink': [0.56, 0.57], 'mawar-liar': [0.6, 0.45], 'hortensia-tiga-warna': [0.48, 0.45], 'phlox-magenta': [0.7, 0.6], 'mawar-liar-putih': [0.58, 0.5], 'bunga-timi': [0.58, 0.42], 'mawar-merah-tepi-putih': [0.53, 0.42], 'tapak-dara-embun': [0.55, 0.42], 'lilac': [0.55, 0.6], 'osteospermum-senja': [0.5, 0.48], 'dahlia-anggur': [0.42, 0.55], 'aubrieta-biru': [0.5, 0.55], 'petunia-pink': [0.52, 0.5], 'zinnia': [0.45, 0.42], 'anemon': [0.5, 0.52], 'daisy': [0.5, 0.58], 'delphinium': [0.55, 0.4], 'weigela': [0.45, 0.55], 'cleome': [0.5, 0.38], 'rudbeckia': [0.5, 0.48], 'osteospermum': [0.5, 0.5], 'geranium': [0.52, 0.45], 'mawar-merah-muda': [0.5, 0.52], 'tapak-dara-taman': [0.4, 0.45], 'sweet-william': [0.48, 0.65], 'hortensia-ungu': [0.35, 0.7], 'salvia-merah': [0.4, 0.45], 'phlox': [0.45, 0.57], 'calla-lily': [0.48, 0.53], 'hortensia-biru': [0.55, 0.55], 'tapak-dara': [0.5, 0.5], 'ageratum': [0.55, 0.45], 'petunia-warna-warni': [0.42, 0.66], 'crocosmia': [0.62, 0.34], 'rudbeckia-senja': [0.5, 0.46], 'zinnia-kembar': [0.53, 0.38], 'tapak-dara-lembut': [0.45, 0.44], 'zinnia-pastel': [0.66, 0.54], 'million-bells': [0.5, 0.56], 'plumbago': [0.5, 0.46], 'taman-petunia': [0.47, 0.48], 'thalictrum': [0.5, 0.52], 'echinacea': [0.44, 0.52], 'geranium-gantung': [0.45, 0.47], 'geranium-petunia': [0.56, 0.52], 'hortensia-embun': [0.52, 0.46], 'veronica-biru': [0.5, 0.57], 'muscari': [0.52, 0.6], 'petunia-bintang': [0.54, 0.66]};
  const DAFTAR = BUNGA.map(b => [slug(b[0]), (LAMBANG[b[1]] || '🏵️') + ' ' + b[0] + (b[9] ? ' · ' + b[9] : '') + (PUSAT[slug(b[0]).slice(2)] ? ' · 📷 foto' : ''), b[7]]);
  const PETA = Object.fromEntries(BUNGA.map(b => [slug(b[0]), b]));

  // v43z573: foto asli. Bila ada berkas foto-bunga/<nama>.jpg, foto itu dipakai; bila belum ada, bunga dilukis seperti biasa.
  // Foto diambil hanya saat temanya dipakai, dari GitHub Pages (bukan Supabase).
  const FOTO = {}, COBA = {}, GAGAL = new Set();
  function ulang(kunci) {
    if (!GAGAL.delete(kunci)) return;
    delete FOTO[kunci];
    foto(kunci);
  }
  window.addEventListener('online', () => [...GAGAL].forEach(k => { COBA[k] = 0; ulang(k); }));
  function foto(kunci) {
    let f = FOTO[kunci];
    if (!f) {
      f = FOTO[kunci] = new Image();
      f.onload = () => window.dispatchEvent(new CustomEvent('foto-bunga', { detail: kunci }));
      // v43z584: foto yang tersedia tetapi gagal dimuat (sinyal putus) dicoba lagi, paling banyak 3 kali
      f.onerror = () => {
        if (!PUSAT[kunci.slice(2)]) return; // tema lukisan memang tidak punya foto
        GAGAL.add(kunci);
        const n = COBA[kunci] = (COBA[kunci] || 0) + 1;
        if (n <= 3) setTimeout(() => ulang(kunci), n * 3000);
      };
      f.src = 'foto-bunga/' + kunci.slice(2) + '.jpg';
    }
    return f.complete && f.naturalWidth ? f : null;
  }
  // foto memenuhi bidang tanpa gepeng; potongannya sedikit berbeda untuk kartu juara 1-2-3
  function pasangFoto(x, w, h, acak, f, [fx, fy]) {
    const s = Math.max(w / f.naturalWidth, h / f.naturalHeight) * 1.04, l = f.naturalWidth * s, t = f.naturalHeight * s;
    // bunga utama ditaruh di tengah bidang, tanpa keluar dari tepi foto
    const posisi = (bidang, foto, p) => Math.min(0, Math.max(bidang - foto, bidang / 2 - p * foto + (acak(.06) - .03) * bidang));
    x.drawImage(f, posisi(w, l, fx), posisi(h, t, fy), l, t);
    // v43z585: foto diterangkan sedikit, terutama bagian yang gelap
    x.save(); x.globalCompositeOperation = 'screen'; x.fillStyle = 'rgba(255,244,236,.13)'; x.fillRect(0, 0, w, h); x.restore();
    // selubung tipis di atas dan bawah supaya tulisan tetap terbaca
    const g = x.createLinearGradient(0, 0, 0, h);
    [[0, .16], [.3, 0], [.65, .02], [1, .28]].forEach(([p, a]) => g.addColorStop(p, `rgba(20,8,24,${a})`));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }

  function lukis(x, w, h, acak, kunci) {
    const b = PETA[kunci];
    if (!b) return;
    const f = foto(kunci);
    if (f) return pasangFoto(x, w, h, acak, f, PUSAT[kunci.slice(2)] || [.5, .5]);
    const [nama, bentuk, tumbuh, warnaTepi, warnaDalam, sari, jml, , nada] = b;
    // warna dilembutkan agar anggun, tidak menyala
    const lembut = (a, z, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(z.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
    const tepi = lembut(warnaTepi, '#b79aa6', .16), dalam = lembut(warnaDalam, '#fff3f1', .2);
    const gugur = lembut(warnaDalam, '#ffe4ec', .45);
    const langit = nada % LANGIT.length, kayu = tumbuh === 'd' || BERKAYU.test(nama), air = tumbuh === 'k';
    const s = Math.min(w, h) / 500;
    // benih sendiri tiap bunga, supaya dahan dan letaknya tidak pernah sama antar bunga (kartu 1-2-3 juga berbeda)
    const urutan = BUNGA.indexOf(b);
    let n = (Math.imul(urutan + 1, 48271) + Math.floor(acak(1e6))) % 2147483647 || 1;
    const R = (a = 1, z = 0) => { n = (n * 16807) % 2147483647; return z + (n / 2147483647) * (a - z); };

    const bulat = (px, py, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(px, py, r, 0, T); x.fill(); };
    const oval = (px, py, rx, ry, put, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(px, py, rx, ry, put, 0, T); x.fill(); };
    const cahaya = (px, py, r, warna) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${warna},.9)`); g.addColorStop(1, `rgba(${warna},0)`); bulat(px, py, r, g); };
    const radial = (r, a, z) => { const g = x.createRadialGradient(0, 0, r * .08, 0, 0, r); g.addColorStop(0, a); g.addColorStop(1, z); return g; };
    const garis = (warna, tebal, ...p) => { x.strokeStyle = warna; x.lineWidth = tebal; x.lineCap = 'round'; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[2], p[3], p[4], p[5]); x.stroke(); };
    // satu kelopak menghadap kanan dari titik pusat
    const kelopak = (p, l, ujung, f) => {
      x.fillStyle = f; x.beginPath(); x.moveTo(0, 0);
      if (ujung === 'lancip') { x.quadraticCurveTo(p * .45, -l, p, 0); x.quadraticCurveTo(p * .45, l, 0, 0); }
      else if (ujung === 'takik') { x.bezierCurveTo(p * .3, -l, p * .95, -l * 1.05, p, -l * .28); x.lineTo(p * .84, 0); x.lineTo(p, l * .28); x.bezierCurveTo(p * .95, l * 1.05, p * .3, l, 0, 0); }
      else if (ujung === 'rumbai') { x.quadraticCurveTo(p * .4, -l, p * .9, -l * .8); for (let i = 0; i < 6; i++) x.lineTo(p * (i % 2 ? .86 : 1.02), -l * .8 + (i + 1) * l * .26); x.quadraticCurveTo(p * .4, l, 0, 0); }
      else { x.bezierCurveTo(p * .2, -l, p * 1.08, -l * 1.1, p, 0); x.bezierCurveTo(p * 1.08, l * 1.1, p * .2, l, 0, 0); }
      x.fill();
    };
    const lingkar = (n, p, l, ujung, f, geser = 0, urat) => {
      for (let i = 0; i < n; i++) {
        x.save(); x.rotate(i / n * T + geser); kelopak(p, l, ujung, f);
        x.strokeStyle = urat || 'rgba(90,20,50,.16)'; x.lineWidth = Math.max(.5, p * .025); x.stroke(); x.restore();
      }
    };
    const benangSari = (r, n, warna) => {
      for (let i = 0; i < n; i++) { const a = i / n * T + R(.3), q = r * R(1, .55); garis(warna, r * .045, 0, 0, Math.cos(a) * q * .5, Math.sin(a) * q * .5, Math.cos(a) * q, Math.sin(a) * q); bulat(Math.cos(a) * q, Math.sin(a) * q, r * .07, warna); }
    };
    const inti = r => { bulat(0, 0, r, sari); for (let i = 0; i < 9; i++) bulat(R(r, -r) * .7, R(r, -r) * .7, r * .16, 'rgba(255,240,190,.75)'); };

    const BENTUK = {
      bulat: r => { lingkar(jml, r, r * .62, 'bulat', radial(r, dalam, tepi)); lingkar(jml, r * .5, r * .26, 'bulat', radial(r * .5, dalam, 'rgba(255,255,255,0)'), T / jml / 2); inti(r * .17); },
      takik: r => { lingkar(jml, r, r * (jml > 6 ? .36 : jml < 5 ? .85 : .6), 'takik', radial(r, dalam, tepi)); benangSari(r * .42, 9, sari); inti(r * .13); },
      lancip: r => { lingkar(jml, r * 1.1, r * .42, 'lancip', radial(r, dalam, tepi)); if (jml > 8) lingkar(jml - 3, r * .7, r * .26, 'lancip', radial(r * .7, sari, dalam), .3); benangSari(r * .7, 7, sari); inti(r * .12); },
      jari: r => { lingkar(jml, r * 1.05, r * 2.2 / jml + r * .03, 'bulat', radial(r, dalam, tepi)); lingkar(jml, r * .8, r * 1.9 / jml + r * .02, 'bulat', radial(r * .8, tepi, dalam), T / jml / 2); inti(r * (jml > 8 ? .26 : .15)); },
      mawar: r => {
        for (let k = 0; k < 4; k++) { const q = r * (1 - k * .21); lingkar(Math.max(4, jml - k), q, q * .66, 'bulat', radial(q, k % 2 ? dalam : tepi, k % 2 ? tepi : dalam), k * .55, 'rgba(60,0,30,.26)'); }
        x.strokeStyle = tepi; x.lineWidth = r * .05; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(R(r, -r) * .05, R(r, -r) * .05, r * (.07 + i * .045), i * 2.1, i * 2.1 + 3.6); x.stroke(); }
      },
      rumbai: r => { for (let k = 0; k < 4; k++) { const q = r * (1 - k * .22), n = Math.max(5, jml - k); lingkar(n, q, q * 2.6 / n, 'rumbai', radial(q, dalam, tepi), k * .4, 'rgba(70,0,20,.2)'); } inti(r * .08); },
      pom: r => { for (let k = 0; k < 5; k++) { const q = r * (1.05 - k * .18), n = Math.max(6, jml - k * 2); lingkar(n, q, q * 2.3 / n, jml > 15 ? 'bulat' : 'lancip', radial(q, dalam, tepi), k * .27); } inti(r * .11); },
      bintang: r => { lingkar(jml, r, r * 1.5 / jml, 'lancip', radial(r, dalam, tepi)); if (jml > 6) lingkar(jml - 2, r * .6, r * .9 / jml, 'lancip', radial(r * .6, '#ffffff', dalam), .35); inti(r * .14); },
      terompet: r => {
        lingkar(jml, r * 1.08, r * .72, 'bulat', radial(r, sari, tepi)); lingkar(jml, r * .78, r * .42, 'bulat', radial(r * .8, sari, dalam), .1, 'rgba(255,255,255,.3)'); bulat(0, 0, r * .16, sari);
        garis(dalam, r * .09, 0, 0, r * .3, -r * .35, r * .75, -r * .55); for (let i = 0; i < 6; i++) bulat(r * .75 + R(r, -r) * .12, -r * .55 + R(r, -r) * .12, r * .065, '#ffd23f');
      },
      lili: r => {
        for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * T / 6); kelopak(r * 1.2, r * (i % 2 ? .28 : .4), 'lancip', radial(r, dalam, tepi)); garis('rgba(255,255,255,.65)', r * .035, r * .1, 0, r * .6, 0, r * .95, 0); for (let j = 0; j < 7; j++) bulat(R(r * .65, r * .2), R(r, -r) * .13, r * .025, sari); x.restore(); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * T + .5; garis('#e9f2c4', r * .04, 0, 0, Math.cos(a) * r * .35, Math.sin(a) * r * .35, Math.cos(a + .3) * r * .75, Math.sin(a + .3) * r * .75); oval(Math.cos(a + .3) * r * .75, Math.sin(a + .3) * r * .75, r * .1, r * .045, a, sari); }
      },
      tulip: r => { x.rotate(-Math.PI / 2); for (const a of [-.55, .55, -.27, .27, 0]) { x.save(); x.translate(-r * .55, 0); x.rotate(a); kelopak(r * 1.6, r * .5, 'bulat', radial(r * 1.6, tepi, dalam)); x.strokeStyle = 'rgba(90,20,60,.22)'; x.lineWidth = r * .03; x.stroke(); x.restore(); } },
      anggrek: r => {
        [-Math.PI / 2, T * .1, T * .4].forEach(a => { x.save(); x.rotate(a); kelopak(r * 1.1, r * .36, 'lancip', radial(r, dalam, tepi)); x.restore(); });
        [0, Math.PI].forEach(a => { x.save(); x.rotate(a - (a ? -.12 : .12)); kelopak(r * 1.05, r * .68, 'bulat', radial(r, dalam, tepi)); garis(tepi, r * .025, r * .1, 0, r * .5, r * .05, r * .85, 0); x.restore(); });
        x.save(); x.rotate(Math.PI / 2); kelopak(r * .8, r * .4, 'takik', radial(r * .8, '#ffd23f', sari)); x.restore(); bulat(0, 0, r * .16, '#fff6d0'); bulat(0, r * .06, r * .06, sari);
      },
      lonceng: r => {
        for (const [dx, dy, u] of [[-.55, -.15, .75], [.55, .05, .7], [0, .35, 1]]) {
          garis('#4d7a35', r * .06, 0, -r * .7, dx * r, -r * .7, dx * r, dy * r - r * .35 * u);
          x.save(); x.translate(dx * r, dy * r); const q = r * .62 * u, g = x.createLinearGradient(0, -q, 0, q); g.addColorStop(0, tepi); g.addColorStop(1, dalam); x.fillStyle = g;
          x.beginPath(); x.moveTo(0, -q * .7); x.bezierCurveTo(q * .8, -q * .65, q * .45, q * .4, q * .95, q * .75); x.quadraticCurveTo(q * .45, q * .55, q * .3, q * .95); x.quadraticCurveTo(0, q * .55, -q * .3, q * .95); x.quadraticCurveTo(-q * .45, q * .55, -q * .95, q * .75); x.bezierCurveTo(-q * .45, q * .4, -q * .8, -q * .65, 0, -q * .7); x.fill();
          garis(sari, q * .09, 0, q * .3, q * .05, q * .8, 0, q * 1.25); bulat(0, q * 1.25, q * .12, sari); x.restore();
        }
      },
      bola: r => {
        bulat(0, 0, r * .8, tepi);
        for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 26) * r; x.save(); x.translate(Math.cos(a) * q, Math.sin(a) * q); x.rotate(R(T)); lingkar(jml, r * .27, r * (jml > 4 ? .12 : .16), 'bulat', radial(r * .27, dalam, tepi), 0, 'rgba(255,255,255,.45)'); bulat(0, 0, r * .05, sari); x.restore(); }
      },
      paku: r => {
        garis('#3f6f2a', r * .14, 0, r * 1.5, r * .12, r * .2, 0, -r * 1.5);
        for (let i = 0; i < 26; i++) { const t = i / 26, lb = r * (.5 - t * .38), y = r * .9 - t * r * 2.4; x.save(); x.translate((i % 2 ? 1 : -1) * R(lb, lb * .2), y + R(r, -r) * .08); x.rotate(R(T)); lingkar(jml + 1, r * (.3 - t * .17), r * (.17 - t * .09), 'bulat', t > .7 ? tepi : radial(r * .3, dalam, tepi)); bulat(0, 0, r * .035, sari); x.restore(); }
      },
      kacang: r => {
        garis('#557a3a', r * .08, 0, -r * 1.3, r * .15, 0, 0, r * 1.2);
        for (let i = 0; i < 24; i++) { const t = i / 24, q = r * (.32 - t * .22), px = (i % 2 ? 1 : -1) * R(r * .45 * (1 - t * .7), r * .05), py = -r * 1.15 + t * r * 2.5; x.save(); x.translate(px, py); x.rotate(Math.PI / 2 + R(.5, -.5)); lingkar(3, q, q * .66, 'bulat', radial(q, dalam, tepi), 0); bulat(q * .15, 0, q * .2, sari); x.restore(); }
      },
      kertas: r => {
        for (const [dx, dy, u] of [[-.45, -.2, .75], [.5, -.05, .7], [0, .4, .85]]) { x.save(); x.translate(dx * r, dy * r); x.rotate(R(T)); lingkar(3, r * .8 * u, r * .52 * u, 'lancip', radial(r * .8 * u, dalam, tepi), 0, 'rgba(255,255,255,.35)'); for (let i = 0; i < 3; i++) { const a = i * T / 3 + 1; garis('#d8c86a', r * .035, 0, 0, Math.cos(a) * r * .1, Math.sin(a) * r * .1, Math.cos(a) * r * .2, Math.sin(a) * r * .2); bulat(Math.cos(a) * r * .2, Math.sin(a) * r * .2, r * .055, sari); } x.restore(); }
      },
      benang: r => {
        for (let i = 0; i < 46; i++) { const a = i / 46 * T + R(.2), q = r * R(1.3, .75), ex = Math.cos(a) * q, ey = Math.sin(a) * q; garis(i % 3 ? tepi : dalam, r * .045, 0, 0, Math.cos(a - .55) * q * .75, Math.sin(a - .55) * q * .75, ex, ey); bulat(ex, ey, r * .045, i % 2 ? sari : dalam); }
        lingkar(jml, r * .55, r * .2, 'lancip', radial(r * .55, sari, tepi));
      },
      protea: r => {
        for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) { x.save(); x.rotate(-Math.PI / 2 + (i - 5) * (k ? .2 : .29)); kelopak(r * (1.3 - k * .35), r * .2, 'lancip', radial(r * 1.3, dalam, tepi)); x.restore(); }
        oval(0, -r * .25, r * .42, r * .5, 0, sari); for (let i = 0; i < 34; i++) { const a = R(T), q = Math.sqrt(R()) * r * .4; bulat(Math.cos(a) * q, -r * .3 + Math.sin(a) * q, r * .045, i % 2 ? '#fffaf0' : dalam); }
      },
      cendrawasih: r => {
        garis('#47683a', r * .14, -r * .2, r * 1.4, -r * .3, r * .5, -r * .5, r * .1);
        [[-2.1, tepi], [-1.75, dalam], [-1.4, tepi], [-1.05, dalam]].forEach(([a, f]) => { x.save(); x.translate(r * .1, 0); x.rotate(a); kelopak(r * 1.35, r * .17, 'lancip', f); x.restore(); });
        x.save(); x.translate(r * .05, -r * .05); x.rotate(-.9); kelopak(r * .95, r * .1, 'lancip', sari); x.restore();
        x.save(); x.translate(-r * .7, r * .15); x.rotate(-.08); kelopak(r * 1.8, r * .24, 'lancip', radial(r * 1.8, '#7a9a4a', '#8a3a58')); x.restore();
      },
      calla: r => {
        garis('#4f7a3c', r * .15, 0, r * 1.5, r * .1, r * .8, 0, r * .4);
        const g = x.createLinearGradient(-r * .6, r * .4, r * .5, -r); g.addColorStop(0, tepi); g.addColorStop(1, dalam); x.fillStyle = g;
        x.beginPath(); x.moveTo(0, r * .5); x.bezierCurveTo(-r * .9, r * .1, -r * .85, -r * .8, -r * .1, -r * .7); x.quadraticCurveTo(r * .35, -r * .75, r * .75, -r * 1.15); x.bezierCurveTo(r * .65, -r * .35, r * .65, r * .15, 0, r * .5); x.fill();
        garis('rgba(120,130,100,.35)', r * .04, 0, r * .45, -r * .45, -r * .1, -r * .2, -r * .65); garis(sari, r * .15, 0, r * .25, r * .1, -r * .15, r * .06, -r * .5);
      },
      anthurium: r => {
        garis('#4f7a3c', r * .1, -r * .2, r * 1.5, -r * .1, r * .9, 0, r * .45);
        x.fillStyle = radial(r * 1.2, dalam, tepi); x.beginPath(); x.moveTo(0, -r * .35); x.bezierCurveTo(r * .35, -r, r * 1.35, -r * .55, r * .95, r * .2); x.quadraticCurveTo(r * .6, r * .8, 0, r * 1.15); x.quadraticCurveTo(-r * .6, r * .8, -r * .95, r * .2); x.bezierCurveTo(-r * 1.35, -r * .55, -r * .35, -r, 0, -r * .35); x.fill();
        for (const [ex, ey] of [[0, .95], [.6, .45], [-.6, .45], [.6, -.3], [-.6, -.3]]) garis('rgba(255,210,210,.3)', r * .03, 0, -r * .3, ex * r * .5, ey * r * .3, ex * r, ey * r);
        garis(sari, r * .14, 0, -r * .25, r * .28, -r * .1, r * .38, r * .45);
      },
      heliconia: r => {
        garis('#4f7a3c', r * .12, 0, -r * 1.5, r * .12, 0, 0, r * 1.5);
        for (let i = 0; i < 5; i++) { const d = i % 2 ? 1 : -1, y = -r + i * r * .5; x.save(); x.translate(0, y); x.rotate(d > 0 ? -.45 : Math.PI + .45); const u = 1 - i * .09; x.fillStyle = radial(r * 1.2 * u, dalam, tepi); x.beginPath(); x.moveTo(0, -r * .16); x.quadraticCurveTo(r * .7 * u, -r * .3 * u, r * 1.2 * u, -d * r * .34); x.quadraticCurveTo(r * .6 * u, d * r * .3 * u, 0, r * .2); x.fill(); garis(sari, r * .06, 0, d * r * .1, r * .5 * u, d * r * .12, r * 1.05 * u, -d * r * .25); x.restore(); }
      },
      passiflora: r => {
        lingkar(10, r * 1.1, r * .26, 'bulat', radial(r, dalam, tepi), 0, 'rgba(90,80,130,.25)');
        for (let i = 0; i < 60; i++) { const a = i / 60 * T, p = q => [Math.cos(a) * r * q, Math.sin(a) * r * q]; for (const [u, v, f] of [[.2, .42, sari], [.42, .6, '#ffffff'], [.6, .82, '#6f7fd0']]) garis(f, r * .035, ...p(u), ...p((u + v) / 2), ...p(v)); }
        bulat(0, 0, r * .16, '#c9d96a'); for (let i = 0; i < 5; i++) { const a = i / 5 * T; garis('#9ab04a', r * .05, 0, 0, Math.cos(a) * r * .2, Math.sin(a) * r * .2, Math.cos(a) * r * .38, Math.sin(a) * r * .38); oval(Math.cos(a) * r * .4, Math.sin(a) * r * .4, r * .09, r * .05, a + 1.57, '#e8b930'); }
        for (let i = 0; i < 3; i++) { const a = i / 3 * T + .5; bulat(Math.cos(a) * r * .17, Math.sin(a) * r * .17, r * .065, '#5a2a4a'); }
      },
      narsis: r => {
        lingkar(3, r * 1.1, r * .55, 'lancip', radial(r, dalam, tepi)); lingkar(3, r * 1.05, r * .48, 'lancip', radial(r, dalam, tepi), T / 6);
        x.fillStyle = sari; x.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * T, q = r * (i % 2 ? .46 : .39); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); bulat(0, 0, r * .28, '#d97500'); for (let i = 0; i < 6; i++) bulat(R(r, -r) * .13, R(r, -r) * .13, r * .06, '#ffe27a');
      },
      waratah: r => {
        lingkar(9, r * 1.25, r * .32, 'lancip', radial(r * 1.25, dalam, tepi)); bulat(0, -r * .1, r * .66, tepi);
        for (let i = 0; i < 46; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 46) * r * .66, px = Math.cos(a) * q, py = -r * .1 + Math.sin(a) * q; garis(dalam, r * .07, px, py, px + Math.cos(a - .7) * r * .14, py + Math.sin(a - .7) * r * .14, px + Math.cos(a) * r * .2, py + Math.sin(a) * r * .2); bulat(px + Math.cos(a) * r * .2, py + Math.sin(a) * r * .2, r * .04, sari); }
      },
      sikat: r => {
        garis('#5a4030', r * .1, 0, -r * 1.3, r * .1, 0, 0, r * 1.3);
        for (let i = 0; i < 90; i++) { const y = -r + i / 90 * r * 2, d = i % 2 ? 1 : -1, pj = r * R(.75, .4); garis(i % 3 ? tepi : dalam, r * .045, 0, y, d * pj * .6, y - r * .2, d * pj, y + R(r, -r) * .15); if (i % 3 === 0) bulat(d * pj, y, r * .04, sari); }
      },
      cakar: r => {
        garis('#6a5a3a', r * .08, 0, -r * 1.4, r * .2, 0, 0, r * 1.1);
        for (let i = 0; i < 11; i++) { const y = -r * 1.1 + i * r * .22, d = i % 2 ? 1 : -1; x.save(); x.translate(d * r * .1, y); x.rotate(d > 0 ? .5 : Math.PI - .5); const u = 1 - i * .045; x.fillStyle = radial(r * u, dalam, tepi); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * .5 * u, -d * r * .42 * u, r * 1.05 * u, -d * r * .1, r * .8 * u, d * r * .55 * u); x.bezierCurveTo(r * .65 * u, d * r * .15, r * .35, d * r * .2, 0, 0); x.fill(); bulat(0, 0, r * .09, sari); x.restore(); }
      },
      gloriosa: r => {
        for (let i = 0; i < 6; i++) { x.save(); x.rotate(-Math.PI / 2 + (i - 2.5) * .42); const d = i < 3 ? -1 : 1; x.fillStyle = radial(r * 1.3, dalam, tepi); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * .3, -r * .34, r * .6, r * .12 * d, r * .85, -r * .2); x.quadraticCurveTo(r * 1.1, -r * .22 * d, r * 1.35, d * r * .12); x.bezierCurveTo(r * .95, r * .12, r * .55, r * .32, 0, 0); x.fill(); x.restore(); }
        for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + (i - 2.5) * .38; garis(sari, r * .045, 0, 0, Math.cos(a) * r * .45, Math.sin(a) * r * .35, Math.cos(a) * r * .75, Math.sin(a) * r * .6); oval(Math.cos(a) * r * .75, Math.sin(a) * r * .6, r * .09, r * .035, a + 1.57, '#c46a00'); }
      },
      payung: r => {
        garis('#557a3a', r * .09, 0, r * 1.7, r * .08, r * .8, 0, 0);
        for (let i = 0; i < 34; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 34) * r; const px = Math.cos(a) * q, py = Math.sin(a) * q * .85; garis('#6f8a50', r * .025, 0, 0, px * .5, py * .5, px, py); x.save(); x.translate(px, py); x.rotate(R(T)); lingkar(jml, r * .24, r * .09, 'lancip', radial(r * .24, dalam, tepi), 0, 'rgba(255,255,255,.4)'); bulat(0, 0, r * .045, sari); x.restore(); }
      },
      duri: r => {
        garis('#557a3a', r * .12, 0, r * 1.6, 0, r, 0, r * .5);
        for (let i = 0; i < jml; i++) { const a = -Math.PI + i / (jml - 1) * Math.PI, q = r * R(1.25, .85); garis(i % 2 ? tepi : dalam, r * .055, 0, r * .1, Math.cos(a) * q * .35, Math.sin(a) * q * .8, Math.cos(a) * q * .85, Math.sin(a) * q); }
        oval(0, r * .32, r * .42, r * .45, 0, sari); for (let i = 0; i < 9; i++) { const a = -.3 + i / 8 * 3.7; garis('#8fae6a', r * .04, Math.cos(a) * r * .3, r * .32 + Math.sin(a) * r * .32, Math.cos(a) * r * .45, r * .32 + Math.sin(a) * r * .45, Math.cos(a) * r * .62, r * .25 + Math.sin(a) * r * .55); }
      },
      poinsettia: r => {
        lingkar(3, r * 1.25, r * .42, 'lancip', '#3f6a3a', .5, 'rgba(220,255,200,.35)'); lingkar(jml, r * 1.15, r * .38, 'lancip', radial(r, dalam, tepi), 0, 'rgba(255,190,170,.35)'); lingkar(jml - 2, r * .72, r * .25, 'lancip', radial(r * .72, dalam, tepi), .5, 'rgba(255,190,170,.35)');
        for (let i = 0; i < 9; i++) bulat(R(r, -r) * .2, R(r, -r) * .2, r * .085, i % 3 ? sari : '#8fae3a');
      },
      teratai: r => {
        x.scale(1, .82);
        for (let k = 0; k < 3; k++) { const q = r * (1.15 - k * .27); lingkar(jml - k, q, q * .3, 'lancip', radial(q, k === 2 ? '#fff3b0' : dalam, tepi), k * .33); }
        inti(r * .22);
      }
    };
    // bunga yang punya arah "atas" hanya dimiringkan sedikit
    const tegak = ['tulip', 'lonceng', 'paku', 'kacang', 'anggrek', 'teratai', 'protea', 'cendrawasih', 'calla', 'anthurium', 'heliconia', 'waratah', 'sikat', 'cakar', 'gloriosa', 'payung', 'duri'].includes(bentuk);
    const putar = () => tegak ? R(.35, -.35) : R(T);
    const bunga = (px, py, r, miring = putar()) => { x.save(); x.translate(px, py); x.rotate(miring); BENTUK[bentuk](r); x.restore(); };

    // langit senja lembut, seperti tema Sakura; letak cahaya berbeda tiap bunga
    const g = x.createLinearGradient(0, 0, 0, h); LANGIT[langit].forEach((v, i) => g.addColorStop(i / 3, v)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    cahaya(w * [.2, .8, .5, .12, .88, .34, .66][urutan % 7], h * [.18, .12, .3, .24][urutan % 4], w * .5, '255,246,230');

    // pohon dan tanaman berkayu berdahan cokelat; bunga taman bertangkai hijau tua
    const batang = kayu ? ['#3b1f22', '#46302a', '#33222c', '#4a2f24'][urutan % 4] : ['#47583c', '#3f5a44', '#55603a'][urutan % 3], tebal = kayu ? 1 : .6;
    // ukuran kuntum: sekecil Sakura, bunga berbentuk rumit sedikit lebih besar supaya tetap dikenali
    const besar = { mawar: 1.2, jari: 1.2, pom: 1.15, lili: 1.3, anggrek: 1.3, terompet: 1.2, bola: 1.35, paku: 1.2, kacang: 1.25, lonceng: 1.3, kertas: 1.25, tulip: 1.15, benang: 1.2,
      narsis: 1.8, passiflora: 2.4, waratah: 2, poinsettia: 2.2, protea: 2.5, cendrawasih: 2.7, calla: 2.5, anthurium: 2.1, heliconia: 2.4, sikat: 1.7, cakar: 1.8, gloriosa: 2.3, payung: 1.8, duri: 1.7 }[bentuk] || 1;
    const rapat = besar > 1.25 ? 2 : besar > 1.1 ? 3 : 5, jarang = besar >= 1.4;
    const bentukDaun = urutan % 3; // 0 lonjong, 1 bulat, 2 ramping
    const helai = (px, py, pj, sudut) => { x.save(); x.translate(px, py); x.rotate(sudut); kelopak(pj * [1, .8, 1.35][bentukDaun], pj * [.36, .5, .18][bentukDaun], bentukDaun === 1 ? 'bulat' : 'lancip', ['#5d7a58', '#4f7350', '#718a5c'][urutan % 3]); garis('rgba(225,245,210,.3)', Math.max(.7, pj * .03), 0, 0, pj * .4, 0, pj * .7, 0); x.restore(); };
    const dahan = (px, py, a, l, t, lentur = .6) => {
      const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l;
      garis(batang, t * tebal, px, py, (px + qx) / 2 + R(10, -10) * s, (py + qy) / 2 + R(10, -10) * s, qx, qy);
      if (t > 2.2 * s) { dahan(qx, qy, a + R(lentur, .1), l * .76, t * .66, lentur); dahan(qx, qy, a - R(lentur, .1), l * .72, t * .62, lentur); }
      if (jarang) {
        if (R() > .5) helai(qx, qy, R(26, 15) * s, R(T));
        if (t < 8 * s && R() > (besar > 1.55 ? .5 : .3)) bunga(qx + R(18, -18) * s, qy + R(18, -18) * s, R(13, 8) * s * besar);
        return;
      }
      for (let i = 0; i < (t < 8 * s ? rapat : 1); i++) {
        if (R() > (kayu ? .88 : .74)) helai(qx, qy, R(22, 12) * s, R(T));
        bunga(qx + R(24, -24) * s, qy + R(24, -24) * s, R(13, 6) * s * besar);
      }
    };
    // dahan dari titik (bagian dari lebar, tinggi); cermin = dibalik kiri-kanan
    const cermin = urutan % 2 === 1;
    const dari = (ax, ay, a, l, t, balik = false) => { const c = cermin !== balik; dahan(c ? w - ax * w : ax * w, ay * h + R(14, -14) * s, (c ? Math.PI - a : a) + R(.12, -.12), l * s * R(1.06, .9), t * s); };
    // ranting menjuntai dari atas dengan kuntum di sepanjangnya
    const juntai = (px, pj) => {
      const ex = px + R(26, -26) * s; garis(batang, 2.2 * s, px, -6, px + R(34, -34) * s, pj * .55, ex, pj);
      for (let y = 26 * s; y <= pj; y += (jarang ? 44 : 22) * s) { const qx = px + (ex - px) * y / pj; if (R() > .5) helai(qx, y, R(20, 11) * s, R(T)); bunga(qx + R(11, -11) * s, y + R(7, -7) * s, R(12, 7) * s * besar); }
    };

    if (air) {
      const a = x.createLinearGradient(0, h * .8, 0, h); a.addColorStop(0, 'rgba(70,120,135,0)'); a.addColorStop(1, 'rgba(24,62,78,.9)'); x.fillStyle = a; x.fillRect(0, h * .8, w, h * .2);
      for (let i = 0; i < 26; i++) { const py = R(h, h * .86), px = R(w); garis(`rgba(235,250,255,${R(.3, .08)})`, 1.5 * s, px, py, px + 20 * s, py, px + R(60, 24) * s, py); }
      [[[.07, .955, 46], [.22, .985, 30], [.8, .975, 36], [.93, .945, 50]], [[.12, .965, 56], [.34, .99, 24], [.9, .93, 34]], [[.62, .985, 28], [.78, .95, 52], [.93, .985, 34], [.06, .93, 30]]][urutan % 3]
        .forEach(([a2, b2, r]) => { oval(w * a2 + 8 * s, h * b2 + 10 * s, r * 1.3 * s, r * .38 * s, 0, '#335c41'); bunga(w * a2, h * b2, r * .8 * s, R(.12, -.12)); });
      // ranting di atas air: dedalu, atau sebatang dahan di satu sudut
      if (urutan % 2) for (let i = 0; i < 16; i++) { const px = i % 2 ? R(w * .3) : R(w, w * .7), pj = R(h * .3, h * .08), ex = px + R(30, -30) * s; garis('#5d7a58', 1.6 * s, px, -5, px + R(26, -26) * s, pj * .5, ex, pj); for (let y = 12 * s; y < pj; y += 13 * s) helai(px + (ex - px) * y / pj, y, R(16, 10) * s, Math.PI / 2 + R(.8, -.8)); }
      else { const d = urutan % 4 ? 1 : 0; for (let i = 0; i < 9; i++) { const px = d ? R(w, w * .6) : R(w * .4), pj = R(h * .26, h * .05); juntai(px, pj); } }
    } else if (tumbuh === 'j') {
      // bunga menjuntai: tirai berat kiri, berat kanan, dua sisi, atau bergelombang
      const pola = urutan % 4, jumlah = w > h ? 17 : 10;
      dahan(-10, h * .02, .06, w * .2, 8 * s, .3); dahan(w + 10, h * .03, Math.PI - .06, w * .2, 8 * s, .3);
      for (let i = 0; i < jumlah; i++) {
        const t = i / (jumlah - 1);
        const dalamnya = pola === 0 ? (1 - t) * (1 - t) : pola === 1 ? t * t : pola === 2 ? Math.pow(Math.abs(t - .5) * 2, 2) : .5 + .5 * Math.sin(t * 9 + urutan);
        juntai((i + .5) / jumlah * w + R(14, -14) * s, h * (.07 + dalamnya * (pola === 3 ? .2 : .36)) * R(1.15, .85));
      }
      if (pola === 0) dari(1.02, .97, 3.65, 86, 10); else if (pola === 1) dari(-.02, .97, -.5, 86, 10); else if (pola === 2) dari(1.02, .99, 3.9, 70, 8); else dari(-.02, .96, -.35, 78, 9);
    } else {
      // tujuh susunan dahan; bunga bertetangga di daftar mendapat susunan dan arah berbeda
      switch ((urutan + Math.floor(urutan / 7)) % 7) {
        case 0: dari(-.02, .08, .12, 120, 15); dari(1.02, .02, 2.65, 105, 13); dari(1.02, .95, 3.6, 95, 11); break;          // tiga sudut
        case 1: dari(-.02, .03, .42, 142, 17); dari(1.02, .9, 3.5, 80, 10); break;                                          // satu dahan besar
        case 2: dari(-.02, .04, .58, 130, 15); dari(1.02, .97, 3.75, 118, 14); break;                                       // bersilang
        case 3: dari(-.02, .11, -.02, 106, 12); dari(1.02, .13, 3.16, 106, 12); dari(-.02, .98, -.75, 68, 8); break;       // memayungi atas
        case 4: dari(-.02, .64, -.6, 92, 11); dari(1.02, .2, 2.9, 104, 13); break;                                          // dari samping
        case 5: dari(.04, 1.03, -1.38, 108, 12); dari(.97, 1.03, -1.9, 76, 9); dari(1.02, .02, 2.5, 74, 9); break;          // tumbuh dari bawah
        default: dari(1.03, .72, -2.0, 118, 13); dari(-.02, .03, .3, 92, 11); dari(.3, -.03, 1.35, 56, 6);                  // merambat di tepi
      }
    }
    // kelopak berguguran
    for (let i = 0, jml2 = 50 + urutan % 5 * 14; i < jml2; i++) { x.save(); x.globalAlpha = R(.9, .4); x.translate(R(w), R(h)); x.rotate(R(T)); oval(0, 0, R(7, 3) * s, R(4, 2) * s, 0, gugur); x.restore(); }
  }

  window.TemaBunga = { DAFTAR, lukis };
})();
