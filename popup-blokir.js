/* ============================================================================
   POP UP AKUN DIBLOKIR — Portal Siswa
   Dipanggil dari Auth.login() saat siswa berhasil masuk tetapi akunnya sedang diblokir guru.
   Menampilkan peringatan + ALASAN dari guru. Siswa yang diblokir TIDAK boleh masuk ke dashboard.
   Dua mode:
     - MODE LOGIN (opsi { login: true, nama }): dipanggil dari Auth.login() saat server menolak login akun
       yang diblokir. Pop up tampil di halaman login; "Kembali"/Esc cukup menutup pop up (tetap di halaman login).
     - MODE SESI (bawaan): akun baru diblokir guru saat siswa sedang di portal. "Kembali"/Esc = keluar dari
       akun & kembali ke halaman login; dashboard di belakangnya disembunyikan.
   Pop up tidak bisa ditutup dengan klik di luar kartu.
   Server tetap menolak ujian untuk akun diblokir; modul ini memastikan tampilannya juga terkunci.
   ============================================================================ */
'use strict';
const PopupBlokir = (function () {
  let el = null;
  // Ikon blokir (lingkaran + garis coret) digambar bertahap oleh CSS (blokir-bahaya.css).
  const IKON_BLOKIR = '<svg class="pb-ban" viewBox="0 0 120 120" focusable="false">' +
    '<defs><linearGradient id="pbb-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#ffeec4"/><stop offset="1" stop-color="#f3d58a"/></linearGradient></defs>' +
    '<circle class="pb-ban-ring" cx="60" cy="60" r="38"/><line class="pb-ban-garis" x1="33" y1="33" x2="87" y2="87"/></svg>';
  let modeLogin = false; // true = ditampilkan di halaman login (belum punya sesi)
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function tutup() {
    if (!el) return;
    const e = el; el = null;
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.classList.remove('pb-terkunci');
    e.classList.add('pb-tutup');
    setTimeout(() => e.remove(), 240);
  }
  // Siswa diblokir -> keluar dari akun dan kembali ke halaman login (tidak pernah ke dashboard).
  async function kembaliKeLogin() {
    if (modeLogin) { tutup(); fokusKolomLogin(); return; } // di halaman login: cukup tutup pop up
    // Pop up & kunci dashboard dibiarkan sampai logout benar-benar jalan (halaman dimuat ulang ke login).
    try { await Auth.logout(); }
    catch (e) { try { sessionStorage.removeItem('cbt_user'); } catch (x) { /* abaikan */ } location.reload(); }
  }
  function fokusKolomLogin() {
    setTimeout(() => { const u = document.getElementById('login-username'); if (u) { try { u.focus({ preventScroll: true }); u.select(); } catch (e) { /* abaikan */ } } }, 260);
  }
  function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); kembaliKeLogin(); } }

  // Alasan blokir otomatis ditampilkan ke siswa tanpa angka batas minimal. Data asli untuk guru tidak diubah.
  function rapikanAlasan(teks) {
    const t = String(teks == null ? '' : teks).trim();
    const oto = t.match(/^Terdeteksi mengerjakan soal tidak serius atau asal jawab \(([\s\S]*) selesai dalam ([^;]*); batas minimal[\s\S]*$/i);
    if (!oto) return t;
    return 'Terdeteksi mengerjakan soal secara tidak serius, asal-asalan, atau asal jawab. Ujian ' + oto[1] + ' diselesaikan dalam waktu ' + oto[2].trim() + '.';
  }

  function tampil(b, opsi) {
    if (!b || !b.aktif) return;
    if (el) el.remove();
    modeLogin = !!(opsi && opsi.login);
    const alasan = rapikanAlasan(b.alasan);
    const nonaktif = b.jenis === 'nonaktif';   // akun dinonaktifkan sementara (siswa yang belum pernah ikut ujian), bukan blokir
    const nama = String((opsi && opsi.nama) || (typeof state !== 'undefined' && state.user && state.user.nama) || '').trim();
    const tSejak = b.sejak ? new Date(b.sejak) : null;
    const sejak = (tSejak && !isNaN(tSejak.getTime()))
      ? tSejak.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
      : '';
    el = document.createElement('div');
    el.className = 'pb-backdrop';
    el.innerHTML =
      '<div class="pb-card" role="alertdialog" aria-modal="true" aria-labelledby="pb-judul" aria-describedby="pb-pesan">' +
        '<div class="pb-partikel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '<span class="pb-sudut s1" aria-hidden="true"></span><span class="pb-sudut s2" aria-hidden="true"></span><span class="pb-sudut s3" aria-hidden="true"></span><span class="pb-sudut s4" aria-hidden="true"></span>' +
        '<div class="pb-ikon" aria-hidden="true">' + IKON_BLOKIR + '</div>' +
        '<span class="pb-lencana">' + 'Pemberitahuan' + '</span>' +
        '<h2 class="pb-judul" id="pb-judul">' + (nonaktif ? 'Akun Anda Dinonaktifkan' : 'Akun Anda Diblokir') + '</h2>' +
        '<p class="pb-pesan" id="pb-pesan">' + (nama ? 'Akun <strong>' + esc(nama) + '</strong>' : 'Akun ini') + (nonaktif ? ' dinonaktifkan sementara karena tidak mengikuti ujian, sehingga belum dapat masuk. Silakan hubungi guru untuk mengaktifkan kembali.</p>' : ' sedang diblokir oleh guru ' + (modeLogin ? 'sehingga belum dapat masuk.' : 'sehingga belum dapat mengikuti ujian.') + ' Silakan hubungi guru untuk membuka blokir.</p>') +
        '<div class="pb-garis" aria-hidden="true"><i class="fa-solid fa-diamond"></i></div>' +
        '<div class="pb-alasan"><small>Alasan dari guru</small><p>' + (alasan ? esc(alasan) : 'Guru tidak mencantumkan alasan.') + '</p>' +
          (sejak ? '<div class="pb-meta"><i class="fa-solid fa-clock" aria-hidden="true"></i> ' + (nonaktif ? 'Dinonaktifkan sejak ' : 'Diblokir sejak ') + esc(sejak) + '</div>' : '') + '</div>' +
        '<div class="pb-aksi">' +
          '<button type="button" class="pb-kembali">' + (modeLogin ? 'Mengerti' : 'Kembali') + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    if (!modeLogin) document.documentElement.classList.add('pb-terkunci'); // mode sesi: sembunyikan dashboard di belakang pop up
    el.querySelector('.pb-kembali').addEventListener('click', kembaliKeLogin);
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const t = el && el.querySelector('.pb-kembali'); if (t) t.focus({ preventScroll: true }); }, 60);
  }
  return { tampil, tutup, kembaliKeLogin };
})();
