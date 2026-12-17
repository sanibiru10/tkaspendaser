/* ============================================================================
   BLOKIR MANUAL (v43z447) — tombol "Blokir Manual" di tiap baris Rekap Nilai.
   Untuk guru yang curiga siswa berbuat curang: akun siswa diblokir manual dengan ALASAN yang diketik guru
   (alasan tampil di pop up siswa, sama seperti blokir terlalu cepat mengerjakan).
   - Hanya menambah 1 tombol di kolom aksi (di antara Detail Pelanggaran dan Hapus). Nilai TIDAK diubah/dihapus.
   - Memakai aksi server yang sudah ada: getDaftarSiswa (cek status terbaru) dan blokirSiswa. Server TIDAK berubah.
   - Buka blokir: lewat menu Siswa Diblokir / Data Siswa seperti biasa.
   Rollback: hapus <link>/<script> blokir-manual di index.html; berkas lain tidak terpengaruh.
   ============================================================================ */
(function () {
  'use strict';
  if (typeof Guru === 'undefined' || window.BlokirManual) return;
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const cari = (sesiId) => (state.guru._rekapAktif || []).find((x) => String(x.sesiId) === String(sesiId));
  const CHIPS = ['Dicurigai membuka jawaban / menyontek', 'Jawaban identik dengan teman', 'Dicurigai memakai alat bantu (HP / AI)', 'Dicurigai dikerjakan orang lain', 'Waktu & pola jawaban tidak wajar'];
  let sibuk = false;

  // ---------- 1) sisipkan tombol di kolom aksi tiap baris Rekap Nilai ----------
  function sisipkan() {
    const cont = document.getElementById('tabel-rekap');
    if (!cont) return;
    cont.querySelectorAll('tbody tr').forEach((tr) => {
      const cek = tr.querySelector('.rekap-cek');
      const td = tr.querySelector('td.aksi');
      if (!cek || !td || !cek.value || td.querySelector('.bm-btn')) return;
      const r = cari(cek.value);
      if (!r || !r.siswaId) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'secondary small bm-btn';
      b.title = 'Curiga siswa ini curang? Blokir akunnya secara manual dan ketik alasannya (nilai tidak dihapus)';
      b.setAttribute('onclick', "BlokirManual.buka('" + esc(r.sesiId) + "')");
      b.innerHTML = '<i class="fa-solid fa-user-shield" aria-hidden="true"></i> Blokir Manual';
      const hapus = td.querySelector('button.danger');
      if (hapus) td.insertBefore(b, hapus); else td.appendChild(b);
    });
  }
  const _render = Guru.renderTabelRekap_;
  Guru.renderTabelRekap_ = function () {
    const hasil = _render.apply(this, arguments);
    try { sisipkan(); } catch (e) { /* abaikan: tampilan asli tetap */ }
    return hasil;
  };
  try { sisipkan(); } catch (e) { /* abaikan */ }

  // ---------- 2) dialog alasan + blokir ----------
  async function buka(sesiId) {
    if (sibuk) return;
    const r = cari(sesiId);
    if (!r || !r.siswaId) { toast('Data siswa tidak ditemukan. Segarkan Rekap Nilai lalu coba lagi.', 'error'); return; }
    sibuk = true;
    try {
      // cek status TERBARU (mungkin sudah diblokir dari menu lain / terlalu cepat)
      const daftar = await api('getDaftarSiswa', {});
      if (!(daftar && daftar.ok && Array.isArray(daftar.data))) { toast('Gagal memeriksa status akun: ' + ((daftar && daftar.error) || 'tidak ada respons'), 'error'); return; }
      const s = daftar.data.find((x) => String(x.id) === String(r.siswaId));
      if (!s) { toast('Akun siswa tidak ditemukan (mungkin sudah dihapus / dinonaktifkan).', 'error'); return; }
      if (s.blokir) {
        await Dialog.info({
          judul: 'Akun Sudah Diblokir', tipe: 'info', ikon: 'fa-user-lock',
          pesan: `Akun **${s.nama}** sudah dalam keadaan diblokir, jadi tidak diubah. Untuk membukanya gunakan menu **Siswa Diblokir** atau **Data Siswa**.`,
          rincian: [['Siswa', s.nama], ['Kelas', s.kelas], ['Alasan blokir', s.blokirAlasan || '']]
        });
        return;
      }
      const alasan = await Dialog.input({
        judul: 'Blokir Manual — Dugaan Curang', tipe: 'danger', ikon: 'fa-user-shield',
        pesan: `Akun **${r.nama}** akan diblokir dan tidak bisa mengikuti ujian sampai Anda membukanya. Nilai yang sudah tercatat **tidak dihapus**.`,
        rincian: [['Siswa', r.nama], ['Kelas', r.kelas], ['Nilai tercatat', fmtNilai_(r.nilai)]],
        label: 'Alasan blokir (pilih contoh atau ketik sendiri — tampil di pop up siswa)',
        nilai: '', placeholder: 'Ketik alasan blokir di sini…', multiline: true, wajib: true, maksimal: 500,
        pesanWajib: 'Alasan blokir wajib diisi.', chips: CHIPS, teksYa: 'Blokir Akun'
      });
      if (alasan === null || alasan === undefined) return; // dibatalkan
      const res = await api('blokirSiswa', { siswaId: r.siswaId, aktif: true, alasan: String(alasan).trim() });
      if (res && res.ok) {
        toast(`Akun ${r.nama} diblokir.`, 'success');
        try { Guru.muatDaftarSiswa({ senyap: true }); } catch (e) { /* abaikan */ }
      } else toast('Gagal memblokir: ' + ((res && res.error) || 'tidak ada respons'), 'error');
    } finally { sibuk = false; }
  }
  window.BlokirManual = { buka };
})();
