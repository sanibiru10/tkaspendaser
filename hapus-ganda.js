/* ============================================================================
   DATA SISWA > HAPUS DATA GANDA  (v43z191)
   Membersihkan siswa ganda (mis. akibat migrasi GAS -> Supabase).
   - Dobel = NAMA + KELAS sama (huruf besar/kecil & spasi ganda diabaikan) atau username sama. Nama sama beda kelas = bukan dobel.
   - Dipertahankan: akun yang punya nilai/riwayat; bila kosong semua, yang datanya paling lengkap (NISN, foto, tempat/tgl lahir, pernah login).
   - Bila >= 2 akun dalam satu kelompok punya nilai/riwayat -> seluruh kelompok dilewati ("cek manual").
   - Salinan hanya dihapus bila identik (password sama, NISN tidak bertentangan), tanpa keterkaitan data, dan tidak sedang aktif.
   - Pratinjau menampilkan yang dipertahankan & dihapus beserta username; cadangan JSON diunduh dulu; server menghitung ulang saat menghapus.
   Aksi server: cekSiswaGanda, hapusSiswaGanda (wajib deploy ulang cbt-api). Dimuat SETELAH app.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.HapusGanda) return;
  const $ = (id) => document.getElementById(id);
  let sibuk = false;
  const nama = (g) => `${g.nama || '(tanpa nama)'} (${g.kelas || '-'})`;
  const barisGrup = (g) => g.hapus.length
    ? `${nama(g)} — simpan: ${g.simpan.username} | hapus: ${g.hapus.map(x => x.username).join(', ')}`
    : `${nama(g)} — simpan: ${g.simpan.username} | ${g.tinjau.length ? g.tinjau[0].alasan : 'tidak ada yang dihapus'}`;
  const barisTinjau = (g) => `${nama(g)} — ${(g.tinjau[0] && g.tinjau[0].alasan) || 'perlu ditinjau'} (${[g.simpan.username].concat(g.tinjau.map(x => x.username)).join(', ')})`;

  // Unduh cadangan akun yang akan dihapus (JSON) SEBELUM menghapus, supaya bisa dipulihkan bila perlu.
  function unduhCadangan(data) {
    try {
      const tgl = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `cadangan-siswa-ganda-${tgl}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return true;
    } catch (e) { return false; }
  }

  async function jalankan() {
    if (sibuk) return; sibuk = true;
    try {
      const cek = await api('cekSiswaGanda', {});
      if (!cek || !cek.ok) { toast('Gagal memeriksa data ganda: ' + ((cek && cek.error) || 'permintaan gagal'), 'error'); return; }
      const grup = cek.grup || [];
      if (!cek.kelompok) { toast('Tidak ada siswa ganda (nama + kelas atau username yang sama).', 'success'); return; }
      const perluTinjau = grup.filter(g => !g.hapus.length);
      if (!cek.akanDihapus) {
        await Dialog.info({ judul: 'Perlu Ditinjau Manual', tipe: 'warning',
          pesan: `Ditemukan **${cek.kelompok} siswa ganda**, tetapi tidak ada yang aman dihapus otomatis (${cek.cekManual} kelompok "cek manual" karena beberapa akun punya nilai/riwayat, sisanya password/NISN berbeda atau sedang aktif). **Tidak ada yang dihapus.**`,
          daftar: perluTinjau.slice(0, 15).map(barisTinjau) });
        return;
      }
      const dihapusGrup = grup.filter(g => g.hapus.length);
      let pesan = `Ditemukan **${cek.kelompok} siswa ganda**. **${cek.akanDihapus} akun salinan** akan dihapus dari total **${cek.totalSiswa} akun**. Akun yang dipertahankan adalah yang punya nilai/riwayat, atau yang datanya paling lengkap. Salinan yang dihapus tidak punya nilai/riwayat apa pun.\n\nSebelum dihapus, file cadangan (berisi daftar lengkap simpan/hapus) diunduh otomatis.`;
      if (cek.cekManual) pesan += `\n\n**${cek.cekManual} kelompok "cek manual"** dilewati karena lebih dari satu akunnya punya nilai/riwayat.`;
      const lain = grup.filter(g => !g.cekManual).reduce((a, g) => a + g.tinjau.length, 0);
      if (lain > 0) pesan += `\n\n**${lain} akun lain tidak disentuh** (cek manual, password/NISN berbeda, atau sedang aktif).`;
      const tampil = dihapusGrup.slice(0, 15).map(barisGrup); if (dihapusGrup.length > 15) tampil.push(`… dan ${dihapusGrup.length - 15} siswa lainnya (lihat file cadangan)`);
      const ok = await Dialog.konfirmasi({
        judul: 'Hapus Data Siswa Ganda?', tipe: 'danger', ikon: 'fa-clone', pesan, daftar: tampil, teksYa: `Ya, Hapus ${cek.akanDihapus} Salinan`
      });
      if (!ok) return;
      if (!unduhCadangan({ dibuat: new Date().toISOString(), catatan: 'Akun siswa ganda yang dihapus (v43z191).', kelompok: grup, siswa: cek.dataHapus || [] })) {
        toast('Cadangan gagal diunduh, penghapusan dibatalkan.', 'error'); return;
      }
      // Hanya akun yang ada di pratinjau yang dikonfirmasi yang akan dihapus (server memeriksa ulang syarat keamanannya).
      const r = await api('hapusSiswaGanda', { ids: JSON.stringify(cek.ids || []) });
      if (!r || !r.ok) { toast('Gagal menghapus: ' + ((r && r.error) || 'permintaan gagal'), 'error'); return; }
      toast(`${r.dihapus} data ganda dihapus. Sisa ${r.sisa} siswa.`, 'success');
      try { await Guru.muatDaftarSiswa(); } catch (e) { /* abaikan */ }
    } catch (e) { toast('Gagal: ' + (e && e.message ? e.message : e), 'error'); }
    finally { sibuk = false; }
  }

  function pasang() {
    const bar = document.querySelector('#tab-siswa .toolbar-actions');
    if (!bar || $('btn-hapus-ganda')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'btn-hapus-ganda'; b.className = 'secondary small';
    b.title = 'Cari dan hapus akun siswa kembar (username sama). Akun yang punya riwayat nilai tidak dihapus.';
    b.innerHTML = '<i class="fa-solid fa-clone"></i> Hapus Data Ganda';
    b.addEventListener('click', jalankan);
    bar.appendChild(b);
  }
  window.HapusGanda = { jalankan };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
