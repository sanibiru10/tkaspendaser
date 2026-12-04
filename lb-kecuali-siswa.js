/* ============================================================================
   LEADERBOARD — PESAN UNTUK SISWA YANG DIKECUALIKAN (v43z189)
   - Kartu keterangan elegan di menu Leaderboard Portal Siswa + pop up sekali tampil (per penetapan).
   - Bahasa santun, tidak menuduh, tidak menampilkan alasan guru. Nilai & riwayat siswa tetap aman.
   - Dimuat SETELAH portal-siswa.js. Tanpa berkas ini Portal Siswa tetap jalan (hanya tanpa pesan).
   ============================================================================ */
'use strict';
const LbKecualiSiswa = (function () {
  const kunci = (uid, waktu) => 'cbt_lbk_siswa_' + String(uid || '') + '_' + String(waktu || '');
  const teks = 'Namamu sementara tidak ditampilkan di papan peringkat karena guru sedang meninjau pengerjaan simulasimu. Nilai dan riwayat simulasimu tetap tersimpan dengan aman.';

  function kartu() {
    return `<div class="sw-card lbks-kartu" role="status"><span class="lbks-medali"><i class="fa-solid fa-shield-halved"></i></span>
      <div class="lbks-isi"><div class="lbks-eyebrow">Peringkat Ditinjau</div><h3>Kamu belum tampil di papan peringkat</h3>
      <p>${teks} Silakan hubungi gurumu bila ada yang ingin ditanyakan.</p></div></div>`;
  }

  function popup(info, uid) {
    try {
      const k = kunci(uid, info && info.waktu);
      if (document.getElementById('lbks-ov')) return;
      let sudah = false; try { sudah = localStorage.getItem(k) === '1'; } catch (e) { }
      if (sudah) return;
      const el = document.createElement('div'); el.id = 'lbks-ov'; el.className = 'lbks-ov';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lbks-jd');
      el.innerHTML = `<div class="lbks-modal"><span class="lbks-lencana"><i class="fa-solid fa-shield-halved"></i></span>
        <div class="lbks-eyebrow">Pemberitahuan</div><h3 id="lbks-jd">Peringkatmu Sedang Ditinjau</h3>
        <div class="lbks-garis"><i></i></div><p>${teks}</p>
        <p class="lbks-kecil">Silakan hubungi gurumu bila ada yang ingin ditanyakan.</p>
        <button type="button" class="lbks-ok" id="lbks-ok">Mengerti</button></div>`;
      const tutup = () => { try { localStorage.setItem(k, '1'); } catch (e) { } el.classList.remove('tampil'); setTimeout(() => el.remove(), 180); document.removeEventListener('keydown', esc); };
      const esc = (e) => { if (e.key === 'Escape') tutup(); };
      document.body.appendChild(el);
      el.addEventListener('click', (e) => { if (e.target === el) tutup(); });
      el.querySelector('#lbks-ok').addEventListener('click', tutup);
      document.addEventListener('keydown', esc);
      requestAnimationFrame(() => el.classList.add('tampil'));
    } catch (e) { /* pesan hanya pelengkap */ }
  }
  return { kartu, popup };
})();

window.LbKecualiSiswa = LbKecualiSiswa; // v43z190
