/* ============================================================================
   TAMPILAN "MEMUAT" MEWAH (Portal Guru)
   Mengganti tulisan kecil "Memuat ..." (tempat penampung data saat pindah menu) dengan penanda mewah,
   dan tulisan "Pilih ujian terlebih dahulu." (keadaan kosong sebelum ujian dipilih) dengan kartu petunjuk yang elegan.
   - Tidak mengubah alur data: begitu aplikasi mengisi ulang kotaknya, penanda ini otomatis hilang.
   - Hanya menyentuh kotak yang isinya cuma tulisan "Memuat ..." (pendek). Kotak lain tidak diubah.
   - Tambahkan data-ld="off" pada sebuah kotak bila penanda ini tidak diinginkan di sana.
   ============================================================================ */
(function () {
  'use strict';
  const akar = document.getElementById('guru-portal');
  if (!akar) return;
  let sedangMengubah = false;
  const POLA_PILIH = /^Pilih ujian terlebih dahulu\.?$/i;
  const AWAL = /^\s*(Memuat\b|Pilih ujian terlebih dahulu)/i;

  function label(teks) {
    const t = String(teks || '').replace(/\s+/g, ' ').trim();
    const i = t.search(/\s*Jika tidak muncul/i);
    const utama = (i >= 0 ? t.slice(0, i) : t).replace(/[.…\s]+$/, '').trim() || 'Memuat';
    const catatan = i >= 0 ? t.slice(i).trim() : '';
    return { utama, catatan };
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function inangDari(simpulTeks) {
    let el = simpulTeks.parentElement; if (!el) return null;
    if (el.tagName === 'P' && el.classList.contains('subtitle') && el.parentElement && el.parentElement.children.length === 1 && el.parentElement !== akar) el = el.parentElement;
    if (el.closest('[data-ld="off"]') || el.closest('.ld-mewah') || el.closest('.ps-kosong')) return null;
    if (el.classList.contains('dash-card-skeleton')) return null;
    if (el.tagName !== 'DIV' && !(el.tagName === 'P' && el.classList.contains('subtitle'))) return null;
    if (el.children.length > 2) return null;
    const teks = el.textContent.replace(/\s+/g, ' ').trim();
    if (POLA_PILIH.test(teks) && el.children.length === 0) return el;
    if (!/^Memuat\b/i.test(teks) || teks.length > 240) return null;
    return el;
  }

  function kartuPilih(el) {
    sedangMengubah = true;
    el.innerHTML = '<div class="ps-kosong" role="status"><div class="ps-medali"><i class="fa-solid fa-clipboard-list"></i></div><div class="ps-judul">Pilih ujian terlebih dahulu</div><div class="ps-sub">Pilih salah satu ujian pada kolom di atas untuk menampilkan datanya.</div><div class="ps-hias"><span></span><i class="fa-solid fa-diamond"></i><span></span></div></div>';
    sedangMengubah = false;
  }

  function percantik(el) {
    if (POLA_PILIH.test(el.textContent.replace(/\s+/g, ' ').trim())) { kartuPilih(el); return; }
    const { utama, catatan } = label(el.textContent);
    sedangMengubah = true;
    el.innerHTML = `<div class="ld-mewah" role="status" aria-live="polite"><div class="ld-medali"><span class="ld-cincin"></span><span class="ld-cincin ld-dalam"></span><i class="fa-solid fa-graduation-cap"></i></div><div class="ld-judul">${esc(utama)}</div><div class="ld-sub">Mohon tunggu sebentar<span class="ld-titik"><i></i><i></i><i></i></span></div><div class="ld-garis"><span></span></div>${catatan ? `<div class="ld-catatan">${esc(catatan)}</div>` : ''}</div>`;
    sedangMengubah = false;
  }

  function periksa(simpul) {
    if (!simpul) return;
    if (simpul.nodeType === 3) { const h = AWAL.test(simpul.nodeValue || '') ? inangDari(simpul) : null; if (h) percantik(h); return; }
    if (simpul.nodeType !== 1 || simpul.closest('.ld-mewah') || simpul.closest('.ps-kosong')) return;
    const tw = document.createTreeWalker(simpul, NodeFilter.SHOW_TEXT);
    const daftar = []; let n; while ((n = tw.nextNode())) { if (AWAL.test(n.nodeValue || '')) daftar.push(n); if (daftar.length > 40) break; }
    daftar.forEach((t) => { const h = inangDari(t); if (h) percantik(h); });
  }

  const pengamat = new MutationObserver((catatan) => {
    if (sedangMengubah) return;
    catatan.forEach((c) => {
      if (c.type === 'characterData') { periksa(c.target); return; }
      c.addedNodes.forEach((x) => periksa(x));
    });
  });
  pengamat.observe(akar, { childList: true, subtree: true, characterData: true });
  // kotak penampung yang sudah ada di HTML sejak awal
  periksa(akar);
  // modal Portal Guru berada di luar #guru-portal
  document.querySelectorAll('.modal-backdrop').forEach((m) => { periksa(m); pengamat.observe(m, { childList: true, subtree: true, characterData: true }); });
})();
