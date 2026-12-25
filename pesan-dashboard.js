/* ============================================================================
   PESAN DASHBOARD SISWA BERGANTI-GANTI (v43z298) — BERKAS BARU
   Teks di banner "Halo, <nama>!" pada Dashboard Siswa kini berganti otomatis dan menyesuaikan kondisi
   masing-masing siswa, misalnya:
     - simulasi aktif yang belum diselesaikan (judul simulasinya disebut),
     - sesi yang diblokir, belum punya hasil, tren nilai naik/turun/stabil,
     - hasil di bawah/di atas KKM, posisi terhadap rata-rata kelas, peringkat kelas, materi yang perlu diperkuat.
   Cara kerja: elemen <p> asli banner dibiarkan (tata letak & gaya lama tetap), hanya isinya diganti tumpukan
   pesan + penanda titik. Bila ada kegagalan, teks lama tetap tampil. Berganti tiap ±8 detik; berhenti saat
   kursor/fokus di atas pesan, saat tab tidak terlihat, atau setelah siswa memilih pesan manual.
   Preferensi "kurangi gerak" (reduced motion): tidak berganti otomatis, siswa memilih lewat titik.
   Tidak mengubah portal-siswa.js. Memakai data yang sudah dimuat PortalSiswa._PS + status simulasi aktif
   (aksi getTokenAktif yang sama dengan tombol Mulai Simulasi; senyap, tanpa bilah loading).
   ============================================================================ */
'use strict';
(function () {
  const JEDA = 8000, UMUR = 120000;
  const JEDA_CEK = 300000, BATAS_DIAM = 180000;   // v43z529: cek ulang 5 menit (dulu 30 detik); berhenti bila siswa diam 3 menit
  let sentuhTerakhir = Date.now();
  const H = { uid: null, ujian: [], semuaSelesai: false, ok: false, waktu: 0, minta: false };
  let timer = null, idx = 0, tahan = false, manual = false, raf = 0;

  const esc = (t) => (typeof escapeHtml_ === 'function' ? escapeHtml_(t) : String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const fmt = (n) => { try { if (typeof Perkembangan !== 'undefined' && Perkembangan.fmt) return Perkembangan.fmt(n); } catch (e) { /* abaikan */ } return Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 }); };
  const kurangiGerak = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const PS = () => { try { return PortalSiswa._PS; } catch (e) { return null; } };
  const siswaAktif = () => { try { return !!(state && state.user && state.user.role === 'siswa'); } catch (e) { return false; } };

  function lulusDari(r) {
    if (r.lulus === true || String(r.lulus).toLowerCase() === 'true') return true;
    if (r.lulus === false || String(r.lulus).toLowerCase() === 'false') return false;
    if (r.kkm > 0 && r.nilai != null) return r.nilai >= r.kkm;
    return null;
  }

  // ---------------- status simulasi aktif (senyap) ----------------
  async function ambilAktif() {
    const u = state.user, badan = { action: 'getTokenAktif', siswaId: u.id };
    if (u.tokenSiswa) badan.tokenSiswa = u.tokenSiswa;
    if (typeof modeServerAktif === 'function' && modeServerAktif() && typeof efektifApiUrl === 'function') {
      const r = await fetch(efektifApiUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(badan) });
      return r.json();
    }
    return api('getTokenAktif', { siswaId: u.id });
  }
  async function segarkanAktif() {
    if (H.minta || !siswaAktif()) return;
    if (H.uid !== state.user.id) { H.uid = state.user.id; H.ujian = []; H.semuaSelesai = false; H.ok = false; H.waktu = 0; }
    // data dianggap basi bila sudah lewat UMUR, atau bila Portal Siswa baru memuat ulang riwayat (mis. habis menyelesaikan simulasi)
    let pw = 0; try { pw = PortalSiswa._PS.waktu || 0; } catch (e) { /* abaikan */ }
    if (H.ok && Date.now() - H.waktu < UMUR && pw <= H.waktu) return;
    H.minta = true;
    try {
      const res = await ambilAktif();
      if (res && res.ok && Array.isArray(res.ujian)) {
        H.ujian = res.ujian.map((x) => String(x.judul || '')).filter(Boolean);
        H.semuaSelesai = !H.ujian.length && res.semuaSelesai === true;
        H.ok = true; H.waktu = Date.now();
      }
    } catch (e) { /* jaringan/server gagal: pesan lain tetap tampil */ } finally { H.minta = false; jadwal(); }
  }

  // ---------------- penyusunan pesan ----------------
  function susun() {
    const P = PS(); if (!P || !P.data) return [];
    const rw = P.data.riwayat || [], out = [];
    const tambah = (ikon, nada, html) => out.push({ ikon, nada, html });

    // 1) tindakan paling mendesak: simulasi aktif yang belum diselesaikan
    if (H.ok) {
      if (H.ujian.length === 1) tambah('fa-bell', 'warn', `Eh, kamu belum menyelesaikan <b>${esc(H.ujian[0])}</b> nih. Simulasinya sudah dibuka, yuk tekan <b>Mulai Simulasi</b> sekarang!`);
      else if (H.ujian.length > 1) tambah('fa-bell', 'warn', `Ada <b>${H.ujian.length} simulasi</b> yang belum kamu selesaikan, mulai dari <b>${esc(H.ujian[0])}</b>. Yuk kerjakan satu per satu lewat tombol <b>Mulai Simulasi</b>!`);
      else if (H.semuaSelesai) tambah('fa-circle-check', 'ok', 'Keren, semua simulasi yang dibuka sudah kamu selesaikan! Tinggal tunggu info dari guru untuk simulasi berikutnya.');
      else tambah('fa-hourglass-half', 'info', 'Belum ada simulasi yang dibuka nih. Sambil menunggu, yuk intip <b>Analisis Materi</b> dan baca lagi pembahasan soal sebelumnya.');
    }

    // 2) sesi terakhir diblokir
    const terbaruR = rw[0];
    if (terbaruR && terbaruR.status === 'diblokir') tambah('fa-lock', 'bad', `Sesi <b>${esc(terbaruR.judul)}</b> tercatat <b>diblokir</b>. Tenang, temui guru atau pengawas ya supaya bisa dibantu buka kembali.`);

    // 3) belum ada hasil
    if (!P.ada) {
      tambah('fa-rocket', 'info', 'Kamu belum punya hasil simulasi. Yuk selesaikan simulasi pertamamu, nanti grafik nilai dan analisis materimu muncul di sini!');
      return out;
    }

    // 4) tren nilai rata-rata antar tes
    try {
      const tes = P.td.tes, t = Perkembangan.tren(Perkembangan.deret(tes, 'akhir'));
      const dari = t && t.iSebelum != null && tes[t.iSebelum] ? esc(tes[t.iSebelum].label) : '', ke = t && t.iAkhir != null && tes[t.iAkhir] ? esc(tes[t.iAkhir].label) : '';
      if (t.arah === 'naik') tambah('fa-arrow-trend-up', 'ok', `Mantap! Nilai rata-ratamu <b>naik ${fmt(Math.abs(t.delta))} poin</b> dari ${dari} ke ${ke}. Pertahankan ya!`);
      else if (t.arah === 'turun') tambah('fa-arrow-trend-down', 'warn', `Nilai rata-ratamu <b>turun ${fmt(Math.abs(t.delta))} poin</b> dari ${dari} ke ${ke}. Tenang, cek <b>Analisis Materi</b> yuk buat tahu bagian mana yang perlu diperkuat.`);
      else if (t.arah === 'stabil') tambah('fa-minus', 'info', `Nilai rata-ratamu <b>stabil</b> dari ${dari} ke ${ke}. Yuk perkuat materi yang masih kurang biar nilainya naik!`);
      else tambah('fa-flag-checkered', 'info', 'Hasil simulasi pertamamu sudah tercatat. Kerjakan simulasi berikutnya biar kelihatan nilaimu naik atau turun.');
    } catch (e) { /* abaikan */ }

    // 5) hasil terakhir terhadap KKM & rata-rata kelas
    const selesai = (P.items || []).slice().sort((a, b) => (b.waktu || 0) - (a.waktu || 0));
    const akhir = selesai[0];
    if (akhir && akhir.ref) {
      const r = akhir.ref, l = lulusDari(r), nm = esc(akhir.judul), nl = fmt(akhir.nilai);
      if (l === false) tambah('fa-clipboard-list', 'warn', `Nilai <b>${nm}</b> (${nl}) masih di bawah KKM${r.kkm > 0 ? ' (' + fmt(r.kkm) + ')' : ''}. Jangan berkecil hati, pelajari pembahasannya lalu ikuti remedial sesuai arahan guru ya.`);
      else if (l === true) tambah('fa-award', 'ok', `Selamat, kamu <b>lulus</b> di <b>${nm}</b> dengan nilai ${nl}! Pertahankan ya.`);
      const rk = Number(r.rataKelas);
      if (r.rataKelas != null && isFinite(rk)) {
        const d = akhir.nilai - rk;
        if (d >= 1) tambah('fa-users', 'ok', `Nilai <b>${nm}</b> (${nl}) ada <b>di atas rata-rata kelas</b> (${fmt(rk)}). Keren, pertahankan!`);
        else if (d <= -1) tambah('fa-users', 'info', `Nilai <b>${nm}</b> (${nl}) masih ${fmt(Math.abs(d))} poin di bawah rata-rata kelas (${fmt(rk)}). Baca pembahasannya yuk, biar simulasi berikutnya makin bagus.`);
      }
    }

    // 6) peringkat kelas
    try {
      const lb = P.data.lb && P.data.lb.data && P.data.lb.data.kelas && P.data.lb.data.kelas.semua;
      if (lb && lb.saya && lb.saya.rank) {
        const top = lb.saya.rank <= 3;
        tambah('fa-ranking-star', top ? 'ok' : 'info', `Posisimu sekarang di <b>peringkat #${lb.saya.rank}</b> dari ${lb.total} siswa di kelasmu.${top ? ' Wah, keren banget!' : ' Yuk terus semangat naikkan nilaimu!'}`);
      }
    } catch (e) { /* abaikan */ }

    // 7) materi yang perlu diperkuat
    try {
      const am = AnalisisMateri.ringkasSiswa();
      if (am && am.prioritas && am.prioritas.length) {
        const m = am.prioritas[0];
        tambah('fa-magnifying-glass-chart', 'info', `Materi yang paling perlu diperkuat: <b>${esc(m.label)}</b> (${Math.round(m.persen)}%). Intip rekomendasi belajarnya di <b>Analisis Materi</b> yuk.`);
      } else if (am && am.nTotal > 0) {
        tambah('fa-circle-check', 'ok', 'Semua materimu sudah di tingkat baik, kerja bagus! Terus berlatih biar tetap tajam.');
      }
    } catch (e) { /* abaikan */ }

    return out;
  }

  // ---------------- tampilan ----------------
  function pilih(i, dariManual) {
    const p = document.querySelector('#sw-isi .sw-hero > p'); if (!p) return;
    const m = p.querySelectorAll('.pdp-m'), d = p.querySelectorAll('.pdp-dot'); if (!m.length) return;
    idx = ((i % m.length) + m.length) % m.length;
    m.forEach((el, k) => { const on = k === idx; el.classList.toggle('on', on); el.setAttribute('aria-hidden', on ? 'false' : 'true'); });
    d.forEach((el, k) => { if (k === idx) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
    if (dariManual) manual = true;
  }

  function pasang() {
    raf = 0;
    const p = document.querySelector('#sw-isi .sw-hero > p');
    if (!p || !siswaAktif()) { berhenti(); return; }
    segarkanAktif();
    let daftar = [];
    try { daftar = susun(); } catch (e) { daftar = []; }
    if (!daftar.length) return;                       // data belum siap: teks lama tetap
    const kunci = daftar.map((x) => x.ikon + x.html).join('|');
    if (p.dataset.pdpKunci === kunci && p.querySelector('.pdp-stack')) return;
    const lanjut = !!p.dataset.pdpKunci;               // render ulang karena data berubah (bukan hero baru)
    if (!lanjut) { idx = 0; manual = false; tahan = false; }
    p.dataset.pdpKunci = kunci;
    const banyak = daftar.length > 1;
    p.innerHTML = `<span class="pdp-stack">${daftar.map((x, k) => `<span class="pdp-m pdp-${x.nada}" aria-hidden="true"><i class="fa-solid ${x.ikon} pdp-ik" aria-hidden="true"></i>${x.html}</span>`).join('')}</span>`
      + (banyak ? `<span class="pdp-dots" role="group" aria-label="Pesan untukmu">${daftar.map((x, k) => `<button type="button" class="pdp-dot" data-i="${k}" aria-label="Pesan ${k + 1} dari ${daftar.length}"></button>`).join('')}</span>` : '');
    p.classList.add('pdp-wrap');
    pilih(Math.min(idx, daftar.length - 1), false);
    if (banyak) mulai(); else berhenti();
  }

  function mulai() {
    if (timer || kurangiGerak()) return;
    timer = setInterval(() => {
      const p = document.querySelector('#sw-isi .sw-hero > p.pdp-wrap');
      if (!p) { berhenti(); return; }
      if (tahan || manual || document.hidden) return;
      pilih(idx + 1, false);
    }, JEDA);
  }
  function berhenti() { if (timer) { clearInterval(timer); timer = null; } }
  const jadwal = () => { if (!raf) raf = requestAnimationFrame(pasang); };

  // interaksi: titik penanda & jeda saat kursor/fokus di atas pesan
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#sw-isi .pdp-dot'); if (!b) return;
    pilih(parseInt(b.getAttribute('data-i'), 10) || 0, true);
  });
  const dalam = (e) => !!(e.target.closest && e.target.closest('#sw-isi .pdp-wrap'));
  document.addEventListener('mouseover', (e) => { if (dalam(e)) tahan = true; });
  document.addEventListener('mouseout', (e) => { if (dalam(e) && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#sw-isi .pdp-wrap'))) tahan = false; });
  document.addEventListener('focusin', (e) => { if (dalam(e)) tahan = true; });
  document.addEventListener('focusout', (e) => { if (dalam(e)) tahan = false; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { H.waktu = 0; jadwal(); } });
  // v43z529: cek ulang berkala hanya bila banner tampil, tab terlihat, dan siswa masih aktif
  ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { sentuhTerakhir = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => { if (!document.hidden && Date.now() - sentuhTerakhir < BATAS_DIAM && document.querySelector('#sw-isi .sw-hero > p.pdp-wrap')) { H.waktu = 0; jadwal(); } }, JEDA_CEK);

  // Portal Siswa menggambar ulang #sw-isi setiap pindah menu / data selesai dimuat
  const isi = document.getElementById('sw-isi');
  if (isi) new MutationObserver(jadwal).observe(isi, { childList: true });
  jadwal();
  window.PesanDashboard = { segarkan: () => { H.waktu = 0; segarkanAktif(); jadwal(); }, _pesan: () => susun().map((x) => x.html) };
})();
