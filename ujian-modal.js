/* ============================================================================
   Ikon info (ⓘ) pada modal Buat/Ubah Ujian:
   - muncul saat kursor di atas ikon, hilang saat kursor pergi;
   - di layar sentuh: ketuk ikon untuk membuka/menutup, ketuk di tempat lain untuk menutup;
   - mengetuk ikon tidak mengubah centang pada kartunya;
   - balon dibuka ke bawah, atau ke atas bila tertutup tombol bawah modal.
   Hanya tampilan; tidak mengubah data atau fungsi.
   ============================================================================ */
(function () {
  'use strict';
  const modal = document.getElementById('modal-ujian');
  if (!modal) return;

  function posisi(ikon) {
    const tip = ikon.querySelector('.ujm-info-tip'); if (!tip) return;
    const r = ikon.getBoundingClientRect();
    const bawah = modal.querySelector('.modal-close-row'), atas = modal.querySelector('.modal > h3');
    const batasBawah = bawah ? bawah.getBoundingClientRect().top : window.innerHeight;
    const batasAtas = atas ? atas.getBoundingClientRect().bottom : 0;
    const tinggi = (tip.offsetHeight || 120) + 16;
    const muatBawah = r.bottom + tinggi < batasBawah, muatAtas = r.top - tinggi > batasAtas;
    ikon.classList.toggle('ujm-atas', !muatBawah && muatAtas);
  }
  function tutupSemua(kecuali) { modal.querySelectorAll('.ujm-info.buka').forEach((i) => { if (i !== kecuali) i.classList.remove('buka'); }); }

  // ketuk / klik ikon (fase capture agar centang di kartunya tidak ikut berubah)
  document.addEventListener('click', (e) => {
    const ikon = e.target.closest ? e.target.closest('#modal-ujian .ujm-info') : null;
    if (ikon) { e.preventDefault(); e.stopPropagation(); tutupSemua(ikon); posisi(ikon); ikon.classList.toggle('buka'); return; }
    tutupSemua(null);
  }, true);
  modal.addEventListener('mouseover', (e) => { const i = e.target.closest && e.target.closest('.ujm-info'); if (i) posisi(i); });
  // kursor meninggalkan ikon -> balon menutup (termasuk yang tadinya dibuka dengan klik)
  modal.addEventListener('mouseout', (e) => { const i = e.target.closest && e.target.closest('.ujm-info'); if (i && !i.contains(e.relatedTarget)) i.classList.remove('buka'); });
  modal.addEventListener('scroll', () => tutupSemua(null), true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupSemua(null); });
  // modal ditutup/dibuka ulang -> pastikan tidak ada balon tersisa
  new MutationObserver(() => tutupSemua(null)).observe(modal, { attributes: true, attributeFilter: ['class'] });
})();
