/* ============================================================================
   TAMPILAN MEWAH PORTAL SISWA — bagian skrip (v43z99r)
   - Menambah kepala akun (nama & kelas) di pop up menu profil.
   - Menambah menu "Pengembang Aplikasi" tepat SEBELUM tombol Keluar (nama pengembang tampil di dalam menu;
     diketuk membuka kartu mewah).
   Tidak mengubah menu/aksi lain.
   ============================================================================ */
'use strict';
const SiswaMewah = (function () {
  const PENGEMBANG = 'Komang Edi Suastrawan, S.Pd., M.Pd.';
  let kartu = null;

  function tutupKartu() {
    if (!kartu) return;
    const e = kartu; kartu = null;
    document.removeEventListener('keydown', onKey, true);
    e.classList.add('pd-keluar-anim'); setTimeout(() => e.remove(), 220);
  }
  function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); tutupKartu(); } }

  function bukaKartu() {
    document.querySelectorAll('.anbk-usermenu').forEach((m) => m.classList.add('hidden'));
    if (kartu) kartu.remove();
    kartu = document.createElement('div');
    kartu.className = 'pd-backdrop';
    kartu.innerHTML =
      '<div class="pd-card" role="dialog" aria-modal="true" aria-labelledby="pd-nama">' +
        '<div class="pd-ikon" aria-hidden="true"><i class="fa-solid fa-laptop-code"></i></div>' +
        '<span class="pd-lencana">Pengembang Aplikasi</span>' +
        '<div class="pd-garis" aria-hidden="true"><i class="fa-solid fa-diamond"></i></div>' +
        '<h2 class="pd-nama" id="pd-nama"></h2>' +
        '<p class="pd-ket">Aplikasi Simulasi TKA<br>SMP Negeri 2 Seririt</p>' +
        '<button type="button" class="pd-tutup">Tutup</button>' +
      '</div>';
    kartu.querySelector('#pd-nama').textContent = PENGEMBANG;
    kartu.addEventListener('click', (e) => { if (e.target === kartu) tutupKartu(); });
    kartu.querySelector('.pd-tutup').addEventListener('click', tutupKartu);
    document.body.appendChild(kartu);
    // nama + gelar harus 1 baris: kecilkan huruf bila lebar kartu tidak cukup (mis. layar HP)
    const fitNama = () => {
      const h = kartu && kartu.querySelector('.pd-nama'); if (!h) return;
      h.style.fontSize = '';
      let fs = parseFloat(getComputedStyle(h).fontSize);
      while (h.scrollWidth > h.clientWidth + 0.5 && fs > 11) { fs -= 0.5; h.style.fontSize = fs + 'px'; }
    };
    fitNama();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNama);
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const b = kartu && kartu.querySelector('.pd-tutup'); if (b) b.focus(); }, 60);
  }

  function segarkanKepala() {
    const u = (typeof state !== 'undefined' && state.user) || null;
    document.querySelectorAll('.anbk-usermenu .sm-head').forEach((h) => {
      h.querySelector('b').textContent = (u && u.nama) || 'Siswa';
      h.querySelector('small').textContent = u && u.kelas ? 'Kelas ' + u.kelas : 'Peserta Didik';
    });
  }

  function pasang() {
    document.querySelectorAll('.anbk-usermenu').forEach((m) => {
      if (!m.querySelector('.sm-head')) {
        const h = document.createElement('div'); h.className = 'sm-head';
        h.innerHTML = '<span class="sm-av" aria-hidden="true"><i class="fa-solid fa-graduation-cap"></i></span><div><b></b><small></small></div>';
        m.insertBefore(h, m.firstChild);
      }
      if (m.querySelector('.sm-dev')) return;
      const keluar = [...m.querySelectorAll('button')].find((b) => /Auth\.logout/.test(b.getAttribute('onclick') || ''));
      const dev = document.createElement('button'); dev.type = 'button'; dev.className = 'sm-dev'; dev.setAttribute('data-aksi', 'pengembang');
      dev.innerHTML = '<i class="fa-solid fa-laptop-code" aria-hidden="true"></i><span class="sm-dev-t"><b>Pengembang Aplikasi</b><small></small></span><i class="fa-solid fa-chevron-right sm-go" aria-hidden="true"></i>';
      dev.querySelector('small').textContent = PENGEMBANG;
      dev.addEventListener('click', bukaKartu);
      const sep = document.createElement('div'); sep.className = 'sm-sep'; sep.setAttribute('aria-hidden', 'true');
      if (keluar) { m.insertBefore(sep, keluar); m.insertBefore(dev, sep); } else { m.appendChild(dev); }
    });
    segarkanKepala();
  }

  // nama/kelas diperbarui setiap kali pengguna mengetuk lencana akun (sebelum menu dibuka)
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.anbk-user')) segarkanKepala(); }, true);
  pasang();
  return { pasang, bukaKartu, tutupKartu };
})();
