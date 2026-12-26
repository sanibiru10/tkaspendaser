// v43z579 — Berkas tema Leaderboard baru diunduh saat Portal Guru dibuka; perangkat siswa tidak memuatnya.
(function () {
  // urutan penting: tema-leaderboard.js membaca daftar bunga dari tema-bunga.js
  const BERKAS = ['tema-bunga.js?v=10', 'tema-leaderboard.js?v=42'];
  const guru = document.getElementById('guru-portal');
  if (!guru) return;
  let sibuk = false, selesai = 0;
  function muat() {
    if (sibuk || selesai === BERKAS.length || guru.classList.contains('hidden')) return;
    sibuk = true;
    const s = document.createElement('script');
    s.src = BERKAS[selesai];
    s.onload = () => { sibuk = false; selesai++; muat(); };
    // gagal (sinyal putus): dicoba lagi saat internet kembali atau Portal Guru dibuka lagi
    s.onerror = () => { sibuk = false; s.remove(); };
    document.body.appendChild(s);
  }
  new MutationObserver(muat).observe(guru, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('online', muat);
  muat();
})();
