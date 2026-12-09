/* v43z288 -- panel "Tambah Siswa Manual" dan "Impor Massal" di Data Siswa tertutup bawaannya; klik judulnya untuk membuka/menutup.
   Tidak mengubah isi/fungsi panel (hanya menyembunyikan lewat CSS). */
(function () {
  function pasang() {
    const tab = document.getElementById('tab-siswa'); if (!tab) return;
    const panel = tab.querySelectorAll(':scope > .sw-panel');
    [0, 1].forEach((i) => {
      const p = panel[i]; if (!p || p.classList.contains('sw-lipat')) return;
      const head = p.querySelector(':scope > .sw-judul, :scope > .sw-bar > .sw-judul'); if (!head) return;
      p.classList.add('sw-lipat', 'sw-tutup');
      const chev = document.createElement('span'); chev.className = 'sw-chev'; chev.setAttribute('aria-hidden', 'true');
      chev.innerHTML = '<i class="fa-solid fa-chevron-down"></i>'; head.appendChild(chev);
      head.setAttribute('role', 'button'); head.setAttribute('tabindex', '0'); head.setAttribute('aria-expanded', 'false');
      head.setAttribute('title', 'Klik untuk membuka / menutup');
      const ganti = () => { const tutup = p.classList.toggle('sw-tutup'); head.setAttribute('aria-expanded', tutup ? 'false' : 'true'); };
      head.addEventListener('click', ganti);
      head.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ganti(); } });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
