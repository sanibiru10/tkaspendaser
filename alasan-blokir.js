/* ============================================================================
   ALASAN BLOKIR (v43z163) — kartu alasan untuk lencana "Diblokir" di Data Siswa & Status Login.
   Lencana (.ab-pemicu) dibuat oleh app.js (_barisSiswaHtml_) dan membawa alasan di atribut data-ab-alasan
   (terenkode). Skrip ini hanya menampilkan kartunya: disorot (komputer) / diketuk (HP) / fokus papan ketik.
   Tidak mengubah data, tabel, atau fungsi lain.
   ============================================================================ */
(function () {
  'use strict';
  if (window.AlasanBlokir) return;
  let tip = null, aktif = null, tTutup = 0;
  const bisaHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  const dec = (v) => { try { return decodeURIComponent(v || ''); } catch (e) { return v || ''; } };
  const pemicuDari = (e) => (e.target && e.target.closest ? e.target.closest('.ab-pemicu') : null);

  function kartu() {
    if (tip) return tip;
    tip = document.createElement('div'); tip.id = 'ab-tip'; tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    tip.addEventListener('mouseenter', () => clearTimeout(tTutup));
    tip.addEventListener('mouseleave', () => { if (bisaHover) jadwalTutup(); });
    return tip;
  }
  function tutup() {
    clearTimeout(tTutup);
    if (tip) tip.classList.remove('on');
    if (aktif) { aktif.setAttribute('aria-expanded', 'false'); aktif = null; }
  }
  function jadwalTutup() { clearTimeout(tTutup); tTutup = setTimeout(tutup, 140); }

  function buka(el) {
    clearTimeout(tTutup);
    const alasan = dec(el.getAttribute('data-ab-alasan')).trim();
    const sejak = dec(el.getAttribute('data-ab-sejak')).trim();
    if (aktif && aktif !== el) aktif.setAttribute('aria-expanded', 'false');
    const t = kartu(); aktif = el; el.setAttribute('aria-expanded', 'true');
    t.textContent = '';
    const kepala = document.createElement('div'); kepala.className = 'ab-kepala';
    const medali = document.createElement('span'); medali.className = 'ab-medali'; medali.innerHTML = '<i class="fa-solid fa-ban" aria-hidden="true"></i>';
    const wrap = document.createElement('div');
    const h = document.createElement('p'); h.className = 'ab-judul'; h.textContent = 'Alasan Blokir';
    wrap.appendChild(h);
    if (sejak && sejak !== '-') { const m = document.createElement('p'); m.className = 'ab-sejak'; m.textContent = 'Diblokir ' + sejak; wrap.appendChild(m); }
    kepala.appendChild(medali); kepala.appendChild(wrap);
    const isi = document.createElement('div'); isi.className = 'ab-isi' + (alasan ? '' : ' kosong');
    isi.textContent = alasan || 'Tidak ada alasan yang tercatat.';
    t.appendChild(kepala); t.appendChild(isi);
    t.style.left = '0px'; t.style.top = '0px'; t.classList.add('on');
    const lebar = t.offsetWidth, tinggi = t.offsetHeight, r = el.getBoundingClientRect();
    const kiri = Math.max(12, Math.min(r.left + r.width / 2 - lebar / 2, window.innerWidth - lebar - 12));
    let atas = r.bottom + 10;
    if (atas + tinggi > window.innerHeight - 12 && r.top - 10 - tinggi > 12) atas = r.top - 10 - tinggi;
    t.style.left = kiri + 'px'; t.style.top = Math.max(12, atas) + 'px';
  }

  document.addEventListener('click', (e) => {
    const el = pemicuDari(e);
    if (el) { e.preventDefault(); e.stopPropagation(); if (bisaHover || aktif !== el) buka(el); else tutup(); return; }
    if (!(e.target && e.target.closest && e.target.closest('#ab-tip'))) tutup();
  }, true);
  if (bisaHover) {
    document.addEventListener('mouseover', (e) => { const el = pemicuDari(e); if (el) buka(el); });
    document.addEventListener('mouseout', (e) => { const el = pemicuDari(e); if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) jadwalTutup(); });
  }
  document.addEventListener('focusin', (e) => { const el = pemicuDari(e); if (el && !bisaHover) return; if (el) buka(el); });
  document.addEventListener('focusout', (e) => { const el = pemicuDari(e); if (el && el === aktif) jadwalTutup(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { tutup(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('ab-pemicu')) { e.preventDefault(); if (aktif === e.target) tutup(); else buka(e.target); }
  });
  window.addEventListener('scroll', (e) => { if (tip && e.target && e.target.nodeType === 1 && tip.contains(e.target)) return; tutup(); }, true);
  window.addEventListener('resize', tutup);

  window.AlasanBlokir = { tutup };
})();
