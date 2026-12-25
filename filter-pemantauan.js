/* v43z264: filter status di Pemantauan Ujian (hanya tampilan; data dan aksi tidak diubah). */
(() => {
  if (typeof Guru === 'undefined' || !Guru.renderTabelPemantauan) return;
  const PILIHAN = [
    ['semua', 'fa-users', 'Semua', () => true],
    ['berlangsung', 'fa-pen-to-square', 'Sedang Mengerjakan', (s) => s.status === 'berlangsung'],
    ['selesai', 'fa-circle-check', 'Selesai', (s) => s.status === 'selesai'],
    ['diblokir', 'fa-ban', 'Diblokir', (s) => s.status === 'diblokir'],
    ['pelanggaran', 'fa-triangle-exclamation', 'Ada Pelanggaran', (s) => Number(s.pelanggaran) > 0],
  ];
  let aktif = 'semua';
  const asli = Guru.renderTabelPemantauan;
  // data yang sama dengan yang digambar tabel (kelas, pencarian, dan "Diblokir saja")
  const dasar = () => (state.guru._pemantauanAktif || []).filter((s) => cocokFilterSiswa_(s, 'kelas-pemantauan', 'cari-pemantauan'));
  function terapkan() {
    const tabel = document.getElementById('tabel-pemantauan');
    if (!tabel) return;
    let bar = document.getElementById('fp-bar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'fp-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Filter status siswa');
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-fp]'); if (!b) return;
        aktif = b.dataset.fp;
        const cek = document.getElementById('blokir-pemantauan'); if (cek) cek.checked = false;
        Guru.renderTabelPemantauan();
      });
      tabel.parentNode.insertBefore(bar, tabel);
    }
    const data = dasar();
    bar.innerHTML = PILIHAN.map(([id, ikon, label, cocok]) => `<button type="button" data-fp="${id}" aria-pressed="${aktif === id}"><i class="fa-solid ${ikon}" aria-hidden="true"></i><span>${label}</span><b>${data.filter(cocok).length}</b></button>`).join('');
    const cek = document.getElementById('blokir-pemantauan');
    const tampil = data.filter((s) => !(cek && cek.checked) || s.status === 'diblokir'); // urutan sama dengan baris tabel
    if (Guru.urutkanPemantauan_) Guru.urutkanPemantauan_(tampil);
    const baris = tabel.querySelectorAll('tbody tr');
    const cocok = PILIHAN.find((p) => p[0] === aktif)[3];
    let ada = 0;
    if (baris.length === tampil.length) baris.forEach((tr, i) => { const ya = cocok(tampil[i]); tr.hidden = !ya; tr.style.display = ya ? '' : 'none'; if (ya) ada++; });
    const t = tabel.querySelector('table');
    if (t && baris.length && !ada && baris.length === tampil.length) { t.style.display = 'none'; tabel.insertAdjacentHTML('beforeend', '<p class="fp-kosong">Tidak ada siswa pada filter ini.</p>'); }
  }
  Guru.renderTabelPemantauan = function () { const h = asli.apply(this, arguments); terapkan(); return h; };
})();
