/* ============================================================================
   GANGGUAN FOKUS BERULANG (v43z256) — penangkal pemakaian aplikasi melayang (mis. AI floating app) saat ujian
   Latar belakang: siswa yang memotret/men-screenshot soal lalu bertanya ke aplikasi melayang biasanya membuat layar ujian
   kehilangan fokus SESAAT berkali-kali (mengetuk gelembung, melihat jawaban, kembali). Setiap gangguan singkat sendirian
   dimaafkan (masa toleransi, bisa jadi notifikasi WA), tetapi POLA yang berulang tidak wajar.
   Aturan: dalam satu jendela waktu, bila gangguan singkat terjadi >= CBT_GANGGUAN_MAKS kali ATAU totalnya >= CBT_GANGGUAN_TOTAL_DETIK,
   dihitung 1 pelanggaran ("keluar_aplikasi") dengan keterangan pola; daftar gangguan lalu dikosongkan.
   Atur di config.js (semua opsional):
     window.CBT_GANGGUAN_BERULANG = false;        // matikan fitur ini
     window.CBT_GANGGUAN_MAKS = 4;                // 2 - 20 kali (bawaan 4)
     window.CBT_GANGGUAN_JENDELA_MENIT = 10;      // 2 - 60 menit (bawaan 10)
     window.CBT_GANGGUAN_TOTAL_DETIK = 40;        // 0 - 600 detik (0 = hanya hitung jumlah kejadian; bawaan 40)
   Hanya ujian (bukan survei). Tidak mengubah AntiCheat/kunci-ujian yang ada; hanya menambah pemantau.
   CATATAN JUJUR: aplikasi melayang yang TIDAK mengambil fokus dan mengambil gambar layar lewat izin sistem tidak bisa dilihat
   oleh halaman web. Pola ini hanya menangkap penggunaan yang membuat fokus layar ujian ikut berpindah.
   ============================================================================ */
(function () {
  'use strict';
  if (typeof AntiCheat === 'undefined') return;

  function atur(nama, bawaan, min, maks) { const v = Number(window[nama]); return isNaN(v) || window[nama] === undefined || window[nama] === null ? bawaan : Math.max(min, Math.min(maks, v)); }
  const G = {
    daftar: [], hilangMulai: 0, timer: null, tombolT: 0,
    aktif() {
      if (window.CBT_GANGGUAN_BERULANG === false) return false;
      try {
        return !!(AntiCheat.aktif && !AntiCheat.modeSurvei && typeof state !== 'undefined' && state.sesiId && !state.submitting && document.body.classList.contains('kunci-aktif'));
      } catch (e) { return false; }
    },
    cek() {
      if (!G.aktif()) { G.hilangMulai = 0; return; }
      let tol = 8000; try { tol = AntiCheat.toleransiMs(); } catch (e) { /* bawaan */ }
      const fokus = document.hasFocus() && !document.hidden;
      const kini = Date.now();
      if (!fokus) { if (!G.hilangMulai) G.hilangMulai = kini; return; }
      if (!G.hilangMulai) { G.evaluasi(); return; }
      const dur = kini - G.hilangMulai; const mulai = G.hilangMulai; G.hilangMulai = 0;
      // abaikan: terlalu singkat, sudah dihitung pelanggaran sendiri (lebih lama dari toleransi), atau akibat tombol tangkap layar
      if (dur < 800 || dur >= Math.max(1000, tol)) return;
      if (mulai - G.tombolT < 3500 && mulai >= G.tombolT) return;
      G.daftar.push({ t: kini, d: dur });
      G.evaluasi();
    },
    evaluasi() {
      const jendela = atur('CBT_GANGGUAN_JENDELA_MENIT', 10, 2, 60) * 60000, maks = Math.round(atur('CBT_GANGGUAN_MAKS', 4, 2, 20)), totalMaks = atur('CBT_GANGGUAN_TOTAL_DETIK', 40, 0, 600) * 1000;
      // v43z475: iPhone/iPad -- dialog sistem iOS (mis. "Urungkan Pengetikan") bisa muncul berulang tanpa ulah siswa, jadi ambang pola dilonggarkan
      // (bawaan 6 kali / total 120 dtk; atur: CBT_GANGGUAN_IOS_MAKS, CBT_GANGGUAN_IOS_TOTAL_DETIK; 0 pada keduanya = sama dengan perangkat lain).
      // Dipakai yang LEBIH BESAR dari ambang umum. Perangkat lain tidak berubah.
      let ios = false; try { ios = !!(AntiCheat.perangkatIOS && AntiCheat.perangkatIOS()); } catch (e) { /* abaikan */ }
      let maksPakai = maks, totalPakai = totalMaks;
      if (ios) {
        const im = Math.round(atur('CBT_GANGGUAN_IOS_MAKS', 6, 0, 20)), it = atur('CBT_GANGGUAN_IOS_TOTAL_DETIK', 120, 0, 600) * 1000;
        if (im > 0) maksPakai = Math.max(maks, im);
        if (totalMaks > 0 && it > 0) totalPakai = Math.max(totalMaks, it);
      }
      const kini = Date.now(); G.daftar = G.daftar.filter((e) => kini - e.t <= jendela);
      const n = G.daftar.length; if (!n) return;
      const total = G.daftar.reduce((a, e) => a + e.d, 0);
      if (n < maksPakai && !(totalPakai > 0 && total >= totalPakai)) return;
      if (AntiCheat._insiden) return; // peringatan lain sedang tampil: coba lagi nanti
      const menit = Math.max(1, Math.round((kini - G.daftar[0].t) / 60000));
      G.daftar = [];
      try { AntiCheat.laporPelanggaran('keluar_aplikasi', 'Fokus layar ujian hilang sesaat berulang: ' + n + ' kali dalam ' + menit + ' menit (total ' + Math.round(total / 1000) + ' detik). Pola ini mirip memakai aplikasi lain/melayang.'); } catch (e) { /* abaikan */ }
    },
    mulai() {
      if (G.timer) return;
      document.addEventListener('keydown', (e) => { const k = String(e.key || ''); if (k === 'PrintScreen' || k === 'Meta' || (e.shiftKey && (e.metaKey || e.ctrlKey))) G.tombolT = Date.now(); }, true);
      G.timer = setInterval(G.cek, 400);
    }
  };
  G.mulai();
  window.GangguanBerulang = G;
})();
