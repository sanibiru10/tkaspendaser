/* JEJAK MATERI (v43z392) — Portal Siswa: jumlah & daftar nama siswa yang sudah melihat / mengunduh tiap materi.
   Aksi server: catatMateri, getJejakMateri. Dipakai oleh materi.js. Server lama (tanpa jumlahLihat) -> tombol tidak ditampilkan. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const waktu = (iso) => { const t = new Date(iso); return isNaN(t.getTime()) ? '' : t.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' }) + ' WITA'; };
  const inisial = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x.charAt(0)).join('').toUpperCase();

  function isiTombol(m) {
    const unduh = m.tipe === 'link' ? '' : '<span class="jm-angka unduh"><i class="fa-solid fa-download"></i><b>' + Number(m.jumlahUnduh || 0) + '</b> diunduh</span>';
    return '<span class="jm-angka"><i class="fa-solid fa-eye"></i><b>' + Number(m.jumlahLihat || 0) + '</b> dilihat</span>' + unduh +
      '<span class="jm-ajak">Lihat nama <i class="fa-solid fa-chevron-right"></i></span>';
  }
  const lencana = (m) => typeof m.jumlahLihat !== 'number' ? '' : '<button type="button" class="jm-tombol" data-aksi="jejak" aria-haspopup="dialog">' + isiTombol(m) + '</button>';

  function segarkan(m) {
    const b = document.querySelector('.mts-item[data-id="' + CSS.escape(m.id) + '"] .jm-tombol');
    if (b) b.innerHTML = isiTombol(m);
  }

  // jenis: 'lihat' | 'unduh'. Gagal mencatat tidak mengganggu siswa.
  async function catat(m, jenis) {
    if (typeof m.jumlahLihat !== 'number') return;
    try {
      const r = await api('catatMateri', { id: m.id, jenis, _senyap: true });
      if (!r || !r.ok) return;
      m.jumlahLihat = r.jumlahLihat; m.jumlahUnduh = r.jumlahUnduh;
      segarkan(m);
    } catch (e) { /* abaikan */ }
  }

  let V = null;
  function tutup() {
    if (!V) return false; const v = V; V = null;
    document.documentElement.classList.remove('mtv-kunci');
    document.removeEventListener('keydown', v.tombol, true); v.el.remove();
    if (v.fokus && v.fokus.isConnected) v.fokus.focus({ preventScroll: true });
    return true;
  }
  function buka(m, awal) {
    tutup();
    const el = document.createElement('div'); el.className = 'jm-latar';
    const link = m.tipe === 'link';
    el.innerHTML = '<div class="jm-kartu" role="dialog" aria-modal="true" aria-label="Daftar pembaca materi">' +
      '<header class="jm-kepala"><span class="jm-lambang"><i class="fa-solid fa-users-viewfinder"></i></span><div><h3>' + esc(m.judul) + '</h3><p>Teman yang sudah membuka materi ini</p></div>' +
      '<button type="button" class="jm-x" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header>' +
      '<div class="jm-tab"></div><input type="search" class="jm-cari" placeholder="Cari nama atau kelas" aria-label="Cari nama atau kelas"><div class="jm-isi" aria-live="polite"></div></div>';
    document.documentElement.classList.add('mtv-kunci'); document.body.appendChild(el);
    const tab = el.querySelector('.jm-tab'), isi = el.querySelector('.jm-isi'), cari = el.querySelector('.jm-cari');
    const mine = V = { el, fokus: document.activeElement };
    let data = null, pilih = awal || 'lihat', galat = '';
    function gambar() {
      const jml = (k) => data ? data[k].length : Number((k === 'lihat' ? m.jumlahLihat : m.jumlahUnduh) || 0);
      tab.innerHTML = (link ? ['lihat'] : ['lihat', 'unduh']).map((k) => '<button type="button" data-k="' + k + '" aria-pressed="' + (k === pilih) + '" class="' + (k === pilih ? 'on' : '') + '"><i class="fa-solid fa-' + (k === 'lihat' ? 'eye' : 'download') + '"></i> ' + (k === 'lihat' ? 'Dilihat' : 'Diunduh') + ' <b>' + jml(k) + '</b></button>').join('');
      if (galat) { isi.innerHTML = '<p class="jm-kosong">' + esc(galat) + '<br><button type="button" class="jm-ulang">Coba lagi</button></p>'; return; }
      if (!data) { isi.innerHTML = '<p class="jm-kosong"><i class="fa-solid fa-spinner fa-spin-pulse"></i> Memuat nama…</p>'; return; }
      const q = cari.value.trim().toLowerCase();
      const baris = data[pilih].filter((x) => !q || (x.nama + ' ' + x.kelas).toLowerCase().includes(q));
      isi.innerHTML = baris.length ? '<ol class="jm-daftar">' + baris.map((x) => '<li class="' + (x.saya ? 'saya' : '') + '"><span class="jm-ava">' + esc(inisial(x.nama)) + '</span><span class="jm-nama"><strong>' + esc(x.nama) + (x.saya ? ' <em>Anda</em>' : '') + '</strong><small>Kelas ' + esc(x.kelas || '-') + '</small></span><time>' + esc(waktu(x.waktu)) + '</time></li>').join('') + '</ol>'
        : '<p class="jm-kosong">' + (q ? 'Nama tidak ditemukan.' : (pilih === 'lihat' ? 'Belum ada yang membuka. Jadilah yang pertama!' : 'Belum ada yang mengunduh.')) + '</p>';
    }
    async function muat() {
      data = null; galat = ''; gambar();
      try {
        const r = await api('getJejakMateri', { id: m.id });
        if (!r || !r.ok) throw new Error((r && r.error) || 'Daftar nama belum bisa dimuat.');
        data = { lihat: r.lihat || [], unduh: r.unduh || [] };
        m.jumlahLihat = data.lihat.length; m.jumlahUnduh = data.unduh.length; segarkan(m);
      } catch (e) { galat = String((e && e.message) || e); }
      if (V === mine) gambar();
    }
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('.jm-x')) { tutup(); return; }
      if (e.target.closest('.jm-ulang')) { muat(); return; }
      const b = e.target.closest('button[data-k]'); if (b) { pilih = b.dataset.k; gambar(); }
    });
    cari.addEventListener('input', gambar);
    V.tombol = (e) => { if (e.key === 'Escape') { e.stopPropagation(); tutup(); } };
    document.addEventListener('keydown', V.tombol, true);
    el.querySelector('.jm-x').focus();
    muat();
  }
  window.JejakMateri = { lencana, catat, buka, tutup };
})();
