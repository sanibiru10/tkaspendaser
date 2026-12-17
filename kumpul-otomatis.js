/* v43z444/445 — Panel Pengaturan guru: KUMPUL OTOMATIS SESI DITINGGAL (v43z445: + masa jawaban susulan dari HP, + ujian tanpa durasi).
   Mengatur masa tunggu (menit setelah waktu ujian habis) sebelum server mengumpulkan sendiri sesi siswa yang ditinggal (HP mati / tidak dibuka lagi),
   dan tombol "Kumpulkan sekarang". Aksi server: getKumpulOtomatis, simpanKumpulOtomatis, kumpulkanDitinggalSekarang. Dimuat SETELAH app.js. */
(function () {
  'use strict';
  if (window.KumpulOtomatis) return;
  const $ = (id) => document.getElementById(id);
  let sibuk = false, terpasang = false;

  function gambar(info) {
    const st = $('ko-status'), isi = $('ko-menit'); if (!st || !isi) return;
    if (!info) { st.textContent = 'Status belum bisa dimuat.'; return; }
    isi.value = String(info.menit);
    if (info.susulanMenit !== undefined && $('ko-susulan')) $('ko-susulan').value = String(info.susulanMenit);
    if (info.tanpaDurasiJam !== undefined && $('ko-tanpa')) $('ko-tanpa').value = String(info.tanpaDurasiJam);
    const bagian = [info.aktif ? 'Aktif: sesi dikumpulkan server ' + info.menit + ' menit setelah waktu ujian habis.' : 'Dimatikan: sesi yang ditinggal hanya dikumpulkan lewat Kumpulkan paksa di Pemantauan.'];
    if (info.susulanMenit !== undefined) bagian.push(info.susulanMenit > 0 ? 'Jawaban susulan dari HP diterima sampai ' + info.susulanMenit + ' menit setelah waktu habis.' : 'Jawaban susulan dari HP ditolak.');
    if (info.tanpaDurasiJam !== undefined) bagian.push(info.tanpaDurasiJam > 0 ? 'Ujian tanpa durasi dikumpulkan setelah HP ' + info.tanpaDurasiJam + ' jam tanpa sinyal.' : 'Ujian tanpa durasi tidak dikumpulkan otomatis.');
    st.textContent = bagian.join(' ');
  }
  async function muat() {
    if (!$('ko-panel')) return;
    let r = null; try { r = await api('getKumpulOtomatis', { _senyap: true }); } catch (e) { r = null; }
    gambar(r && r.ok ? r : null);
  }
  async function simpan() {
    if (sibuk) return; const teks = String($('ko-menit').value || '').trim(), m = Math.floor(Number(teks));
    if (!teks || !isFinite(m) || m < 0 || (m > 0 && m < 5) || m > 240) { toast('Isi 0 (mati) atau 5 sampai 240 menit.', 'error'); return; }
    const tS = String($('ko-susulan') ? $('ko-susulan').value : '').trim(), sm = Math.floor(Number(tS));
    if ($('ko-susulan') && (!tS || !isFinite(sm) || sm < 0 || (sm > 0 && sm < 5) || sm > 10080)) { toast('Jawaban susulan HP: isi 0 (tolak) atau 5 sampai 10080 menit.', 'error'); return; }
    const tT = String($('ko-tanpa') ? $('ko-tanpa').value : '').trim(), tj = Math.floor(Number(tT));
    if ($('ko-tanpa') && (!tT || !isFinite(tj) || tj < 0 || tj > 168)) { toast('Ujian tanpa durasi: isi 0 (mati) atau 1 sampai 168 jam.', 'error'); return; }
    const kirim = { menit: m }; if ($('ko-susulan')) kirim.susulanMenit = sm; if ($('ko-tanpa')) kirim.tanpaDurasiJam = tj;
    sibuk = true;
    try { const r = await api('simpanKumpulOtomatis', kirim); if (r && r.ok) { gambar(r); toast('Pengaturan kumpul otomatis disimpan.', 'success'); } else toast((r && r.error) || 'Gagal menyimpan.', 'error'); }
    finally { sibuk = false; }
  }
  async function sekarang() {
    if (sibuk) return; sibuk = true;
    try { const r = await api('kumpulkanDitinggalSekarang', {}); if (r && r.ok) toast(r.jumlah ? r.jumlah + ' sesi dikumpulkan otomatis.' : 'Tidak ada sesi yang perlu dikumpulkan.', 'success'); else toast((r && r.error) || 'Gagal menjalankan.', 'error'); }
    finally { sibuk = false; }
  }
  function pasang() {
    if (terpasang || !$('ko-panel')) return; terpasang = true;
    $('ko-simpan').addEventListener('click', simpan);
    $('ko-sekarang').addEventListener('click', sekarang);
  }
  const gantiTabAsli = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) {
    const r = gantiTabAsli.apply(UI, arguments);
    if (tabId === 'tab-pengaturan') { pasang(); muat(); }
    return r;
  };
  window.KumpulOtomatis = { muat };
})();
