/* v43z442/444/445 — ANTREAN KIRIM: jawaban ujian & survei disimpan di perangkat sampai server benar-benar menerimanya.
   Gagal kirim (internet putus / halaman dimuat ulang / browser tertutup) -> dikirim ulang otomatis saat siswa aplikasinya terbuka lagi. */
'use strict';
const KirimTertunda = (function () {
  const KUNCI = 'cbt_kirim_tertunda';
  const AKSI = { ujian: 'submitUjian', survei: 'simpanSurvei' };
  const sibuk = new Set(); // sedang dikirim langsung oleh layar ujian / survei
  let proses = null;
  const baca = () => { try { const a = JSON.parse(localStorage.getItem(KUNCI) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const tulis = (a) => { try { localStorage.setItem(KUNCI, JSON.stringify(a)); return true; } catch (e) { return false; /* memori perangkat penuh / mode privat: pengiriman langsung tetap berjalan */ } };
  let sudahPeringatMemori = false;
  const kunci = (jenis, sesiId) => jenis + ':' + sesiId;
  function buang(jenis, sesiId) { tulis(baca().filter((x) => kunci(x.jenis, x.sesiId) !== kunci(jenis, sesiId))); }
  function simpan(jenis, data) {
    if (!data.sesiId || String(data.sesiId).indexOf('LAT_') === 0 || !state.user) return; // latihan tidak dikirim ke server
    sibuk.add(kunci(jenis, data.sesiId));
    buang(jenis, data.sesiId);
    if (!tulis(baca().concat({ jenis, sesiId: data.sesiId, userId: String(state.user.id), data })) && !sudahPeringatMemori) {   // v43z444: siswa diberi tahu bila cadangan di HP tidak bisa dibuat
      sudahPeringatMemori = true;
      try { toast('Memori HP penuh atau peramban dalam mode privat, jadi cadangan pengiriman tidak bisa dibuat. Tetap di aplikasi sampai terkirim; jika gagal, hubungi guru.', 'error'); } catch (e) { /* abaikan */ }
    }
  }
  // v43z444: tanda jawaban belum sampai ke server saat ujian berlangsung (simpan otomatis gagal); hilang sendiri begitu berhasil.
  let gagalBeruntun = 0;
  let padAwal = null;
  // v43z445: di layar HP, tombol Soal sebelumnya / berikutnya ada di bilah yang menempel di dasar layar (.anbk-nav, position:fixed), dan spanduk menutupinya
  // (terbukti di layar 360 dan 390 px). Sekarang spanduk diletakkan tepat DI ATAS bilah itu, ringkas, dan dihitung ulang saat layar berubah.
  // Bila tidak ada bilah menempel (layar lain), spanduk di dasar layar dan halaman diberi ruang kosong setinggi spanduk, dikembalikan saat spanduk hilang.
  function aturRuang() {
    const e = document.getElementById('spanduk-belum-simpan'); if (!e) return;
    let bilah = null;
    try { const n = document.querySelector('.anbk-nav'); if (n && n.getClientRects().length && getComputedStyle(n).position === 'fixed') bilah = n; } catch (x) { bilah = null; }
    if (bilah) { const atas = bilah.getBoundingClientRect().top; e.style.bottom = Math.max(8, Math.round(window.innerHeight - atas) + 6) + 'px'; if (padAwal !== null) document.body.style.paddingBottom = padAwal; }
    else { e.style.bottom = '8px'; if (padAwal !== null) document.body.style.paddingBottom = (e.offsetHeight + 16) + 'px'; }
  }
  function spanduk(tampil) {
    let e = document.getElementById('spanduk-belum-simpan');
    if (!tampil) { if (e) e.remove(); if (padAwal !== null) { document.body.style.paddingBottom = padAwal; padAwal = null; } return; }
    if (!e) {
      e = document.createElement('div'); e.id = 'spanduk-belum-simpan'; e.setAttribute('role', 'status');
      e.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#b45309;color:#fff;padding:5px 10px;border-radius:10px;font:600 12px/1.3 system-ui,sans-serif;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.3)';
      e.textContent = 'Jawaban belum tersimpan ke server. Cari sinyal; jawaban tetap aman di HP ini dan terkirim otomatis saat tersambung.';
      document.body.appendChild(e);
      padAwal = document.body.style.paddingBottom || '';
    }
    aturRuang();
  }
  window.addEventListener('resize', aturRuang);

  function tandaSimpan(ok, res) {
    if (ok || ditolakTetap(res) || /tidak aktif/i.test(String((res && res.error) || ''))) { gagalBeruntun = 0; spanduk(false); return; }
    if (++gagalBeruntun >= 2) spanduk(true);   // dua kali berturut-turut = sekitar 40 detik tanpa sambungan
  }
  // Jawaban server yang tidak akan berubah walau diulang (sesi direset guru, dsb.)
  const ditolakTetap = (res) => /Sesi tidak ditemukan|bukan milik Anda|Survei tidak diaktifkan/i.test(String((res && res.error) || ''));
  // Dipanggil layar ujian / survei setelah mencoba mengirim; bila gagal, antrean diambil alih pengiriman otomatis (lepas = true)
  function hasil(jenis, sesiId, res, lepas) {
    const beres = !!(res && res.ok) || ditolakTetap(res);
    if (beres) buang(jenis, sesiId);
    if (beres || lepas) sibuk.delete(kunci(jenis, sesiId));
  }
  const sedangDikerjakan = (sesiId) => { const l = document.getElementById('ujian-screen'); return !!l && !l.classList.contains('hidden') && state.sesiId === sesiId; };
  // v43z445: CADANGAN JAWABAN DI HP YANG TIDAK PERNAH DIKIRIM. HP mati di tengah ujian lalu baru dibuka setelah server mengumpulkan sesinya: tidak ada
  // antrean kirim (siswa belum sempat menekan kirim), tetapi jawaban terakhir masih ada di cadangan HP (cbt_cache_<sesi>). Dikirim lewat aksi khusus
  // kirimJawabanSusulan yang TIDAK pernah mengumpulkan sesi yang masih berjalan; server yang memutuskan diterima atau tidak (dan menandainya untuk guru).
  const AWAL_CACHE = 'cbt_cache_', UMUR_CACHE_MS = 7 * 86400000;
  const sudahCoba = new Set();   // sekali per pemuatan halaman untuk yang tidak final (mis. sesi masih berjalan)
  function cacheYatim(uid) {
    const hasil = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf(AWAL_CACHE) !== 0) continue;
        const sesiId = k.slice(AWAL_CACHE.length);
        if (!sesiId || sesiId.indexOf('LAT_') === 0 || sudahCoba.has(sesiId) || sibuk.has(kunci('ujian', sesiId)) || state.sesiId === sesiId) continue;
        if (baca().some((x) => x.jenis === 'ujian' && x.sesiId === sesiId)) continue;   // sudah ditangani antrean kirim
        let c = null; try { c = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { c = null; }
        if (!c || !c.jawaban || typeof c.jawaban !== 'object' || !(Number(c.disimpan) > 0)) continue;
        if (c.uid && String(c.uid) !== uid) continue;   // milik siswa lain di HP ini
        if (Date.now() - Number(c.disimpan) > UMUR_CACHE_MS) continue;
        hasil.push({ sesiId, k, c });
      }
    } catch (e) { /* abaikan */ }
    return hasil;
  }
  async function pulihkanCache(uid) {
    if (typeof modeServerAktif === 'function' && !modeServerAktif()) return 0;   // Mode Lokal: tidak ada server yang mengumpulkan sesi
    let diterima = 0;
    for (const y of cacheYatim(uid)) {
      let res = null;
      try { res = await api('kirimJawabanSusulan', { _senyap: true, sesiId: y.sesiId, siswaId: state.user.id, jawaban: JSON.stringify(y.c.jawaban), terakhirIsi: Number(y.c.disimpan) }); } catch (e) { res = null; }
      if (res && res.ok) {
        if (res.status === 'berlangsung') sudahCoba.add(y.sesiId);   // masih berjalan (mis. dilanjutkan di HP lain): cadangan dibiarkan
        else { try { localStorage.removeItem(y.k); } catch (e) { /* abaikan */ } if (res.diterima) diterima++; }
      } else if (res && /Sesi tidak ditemukan/i.test(String(res.error || ''))) { try { localStorage.removeItem(y.k); } catch (e) { /* abaikan */ } }
      else if (res && /bukan milik Anda|Aksi tidak dikenal/i.test(String(res.error || ''))) sudahCoba.add(y.sesiId);   // v43z446: server belum diperbarui (aksi belum dikenal) = jangan diulang tiap 20 detik; cadangan tetap disimpan
      /* gagal sambung: dicoba lagi pada putaran berikutnya */
    }
    return diterima;
  }
  async function jalankan() {
    const uid = String(state.user.id);
    const antre = baca().filter((x) => x.userId === uid).sort((a, b) => (a.jenis === 'ujian' ? 0 : 1) - (b.jenis === 'ujian' ? 0 : 1));
    let terkirim = 0;
    for (const x of antre) {
      if (sibuk.has(kunci(x.jenis, x.sesiId)) || (x.jenis === 'ujian' && sedangDikerjakan(x.sesiId))) continue;
      let res = null;
      try { res = await api(AKSI[x.jenis], Object.assign({ _senyap: true }, x.data, { siswaId: state.user.id })); } catch (e) { res = null; }
      if (res && res.ok) {
        buang(x.jenis, x.sesiId); terkirim++;
        if (x.jenis === 'ujian') { try { localStorage.removeItem('cbt_cache_' + x.sesiId); } catch (e) { /* abaikan */ } }
      } else if (ditolakTetap(res)) buang(x.jenis, x.sesiId);
    }
    let susulan = 0; try { susulan = await pulihkanCache(uid); } catch (e) { susulan = 0; }
    if (terkirim) toast('Data yang tertunda sudah terkirim ke server.', 'success');
    else if (susulan) toast('Jawaban terakhir dari HP ini sudah dikirim ke server dan ditandai untuk guru.', 'success');
    return terkirim + susulan;
  }
  function kirim() {
    if (proses) return proses;
    if (typeof state === 'undefined' || !state.user || state.user.role !== 'siswa' || navigator.onLine === false) return Promise.resolve(0);
    if (!baca().length && !cacheYatim(String(state.user.id)).length) return Promise.resolve(0);
    proses = jalankan().catch(() => 0).then((n) => { proses = null; return n; });
    return proses;
  }
  window.addEventListener('online', () => { kirim(); try { if (state.sesiId && !state.submitting && typeof ExamEngine !== 'undefined' && document.getElementById('spanduk-belum-simpan')) ExamEngine.sinkronKeServer(); } catch (e) { /* abaikan */ } });   // v43z444: sinyal kembali -> jawaban langsung disalin ke server
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kirim(); });
  setInterval(kirim, 20000);
  setTimeout(kirim, 1500);
  return { simpan, hasil, kirim, tandaSimpan };
})();
