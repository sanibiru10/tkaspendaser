/* ============================================================================
   FOTO PROFIL DI IKON AKUN (v43z296) — BERKAS BARU, tidak mengubah foto-profil.js
   Mengganti ikon topi (graduation-cap) di samping nama siswa dengan avatar yang sama seperti di
   sisi kiri Portal Siswa (foto unggahan / karakter pilihan / karakter bawaan dari ID siswa):
     1) lencana akun di pojok kanan atas (.anbk-user-ico) — semua halaman siswa
     2) lingkaran di kepala menu akun (.sm-av)
   Hanya untuk akun siswa; akun guru tidak berubah. Dimuat SETELAH foto-profil.js & siswa-mewah.js.
   Memakai FotoProfil.avatarHtml (tampilan sama persis), penanda sendiri 'fpx-*' agar tidak bentrok
   dengan penanda lama 'fp-has'. Bila FotoProfil tidak ada, ikon topi lama dibiarkan.
   ============================================================================ */
'use strict';
(function () {
  const SEL = '.anbk-user-ico, .anbk-usermenu .sm-av';
  const diamati = new WeakSet();
  let raf = 0;

  function kunciAvatar(u) {
    const f = String(u.foto || '');
    const kar = f.slice(0, 4) === 'kar:';
    return {
      foto: kar ? '' : f,
      spec: kar ? f : '',
      seed: String(u.id || u.username || u.nama || '?'),
      nama: u.nama || ''
    };
  }

  function terapkan() {
    raf = 0;
    let u = null;
    try { u = (typeof state !== 'undefined' && state.user) || null; } catch (e) { u = null; }
    const els = document.querySelectorAll(SEL);
    els.forEach(pantau);
    if (!u || u.role !== 'siswa' || typeof FotoProfil === 'undefined' || !FotoProfil.avatarHtml) {
      // bukan siswa / sudah keluar: kembalikan ikon topi bila sebelumnya diganti oleh berkas ini
      els.forEach((el) => {
        if (!el.classList.contains('fpx-has')) return;
        el.classList.remove('fpx-has'); delete el.dataset.fpxKey;
        el.innerHTML = '<i class="fa-solid fa-graduation-cap"></i>';
      });
      return;
    }
    const k = kunciAvatar(u);
    const kunci = (k.foto || k.spec || ('k:' + k.seed));
    els.forEach((el) => {
      if (el.classList.contains('fpx-has') && el.dataset.fpxKey === kunci && el.querySelector('.fpx-in')) return;
      el.innerHTML = FotoProfil.avatarHtml(k.nama, k.foto, 'fpx-in', k.seed, k.spec);
      el.dataset.fpxKey = kunci;
      el.classList.add('fpx-has');
    });
  }

  const jadwal = () => { if (!raf) raf = requestAnimationFrame(terapkan); };

  // amati tiap ikon: bila kode lama (foto-profil.js) menulis ulang isinya, pasang ulang avatar kita
  function pantau(el) {
    if (diamati.has(el)) return;
    diamati.add(el);
    new MutationObserver(jadwal).observe(el, { childList: true });
  }

  if (typeof UI !== 'undefined' && UI.tampilkan) {
    const _tampil = UI.tampilkan;
    UI.tampilkan = function (id) { const r = _tampil.apply(this, arguments); jadwal(); return r; };
  }
  // menu akun dibuka -> pastikan avatar terbaru (mis. setelah login akun lain)
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.anbk-user')) jadwal(); }, true);
  terapkan();
})();
