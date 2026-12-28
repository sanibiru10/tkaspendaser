/* v43z629: gambar soal diunduh lebih dulu dan dicoba ulang bila gagal. Hanya untuk layar soal siswa. */
(function () {
  if (typeof ExamEngine === 'undefined') return;
  const POLA_ID = /(?:drive\.google\.com\/(?:file\/d\/|(?:thumbnail|uc)\?(?:[^"'\s]*?&(?:amp;)?)?id=)|googleusercontent\.com\/d\/)([\w-]+)/;
  const idDrive = (u) => (POLA_ID.exec(String(u || '')) || [])[1] || '';
  const daftarUrl = (u) => { const id = idDrive(u); return id ? kandidatUrlDrive_(id) : [u]; };
  const TIMEOUT = 20000, PARALEL = 3;
  let sesi = '', antre = [], jalan = 0;
  const simpan = new Map(); // url utama -> Image (dipegang agar tetap siap tampil)
  const diproses = new Set(); // sedang diunduh / baru saja gagal: jangan diunduh ganda

  // alamat Drive di dalam teks soal diseragamkan ke alamat langsung (tanpa pengalihan)
  function rapikanTeks(html) {
    return String(html || '').replace(/(<img\b[^>]*?\bsrc\s*=\s*)(["'])(.*?)\2/gi, (m, awal, q, src) => {
      const id = idDrive(src); return id ? awal + q + kandidatUrlDrive_(id)[0] + q : m;
    });
  }
  function urlDalam(html, ke) { String(html || '').replace(/<img\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\1/gi, (m, q, src) => { ke.push(src.replace(/&amp;/g, '&')); return m; }); }
  function siapkan(soal) {
    const url = [];
    if (/<img/i.test(soal.pertanyaan || '')) soal.pertanyaan = rapikanTeks(soal.pertanyaan);
    urlDalam(soal.pertanyaan, url);
    if (soal.gambar) url.push(soal.gambar);
    const opsi = Array.isArray(soal.opsi) ? soal.opsi : [];
    const semua = opsi.concat(soal.opsiKiri || [], soal.opsiKanan || [], soal.pernyataan || []);
    semua.forEach((o) => {
      if (!o || typeof o !== 'object') return;
      if (o.gambar) url.push(o.gambar);
      if (/<img/i.test(o.teks || '')) { o.teks = rapikanTeks(o.teks); urlDalam(o.teks, url); }
    });
    return url.filter(Boolean).map((u) => daftarUrl(u)[0]);
  }
  function unduh(url) {
    const daftar = daftarUrl(url); let ke = 0;
    return new Promise((selesai) => {
      const coba = () => {
        const im = new Image(); let tamat = false;
        const akhir = (ok) => {
          if (tamat) return; tamat = true; clearTimeout(t);
          if (ok) { simpan.set(url, im); return selesai(true); }
          if (++ke < daftar.length * 2) return setTimeout(coba, 700 + Math.random() * 1500);
          selesai(false);
        };
        const t = setTimeout(() => akhir(false), TIMEOUT);
        im.onload = () => akhir(true); im.onerror = () => akhir(false);
        im.src = daftar[ke % daftar.length];
      };
      coba();
    });
  }
  function proses() {
    while (jalan < PARALEL && antre.length) {
      const u = antre.shift(); if (simpan.has(u) || diproses.has(u)) continue;
      jalan++; diproses.add(u);
      unduh(u).then((ok) => { jalan--; if (ok) diproses.delete(u); else setTimeout(() => diproses.delete(u), 60000); proses(); });
    }
  }
  function pramuat() {
    const soal = state.soal || [], i = state.idxSoal || 0;
    // urutan: soal yang sedang dibuka, lalu sesudahnya, baru yang sebelumnya
    const urut = soal.slice(i).concat(soal.slice(0, i));
    const url = []; urut.forEach((s) => siapkan(s).forEach((u) => { if (!url.includes(u) && !simpan.has(u)) url.push(u); }));
    antre = url; proses();
  }

  const asli = ExamEngine.renderSoal;
  ExamEngine.renderSoal = function () {
    let baru = false;
    try {
      const kunci = String(state.sesiId) + ':' + (state.soal || []).length;
      baru = kunci !== sesi;
      if (baru) { sesi = kunci; simpan.clear(); diproses.clear(); antre = []; }
      (state.soal || []).forEach((s) => { if (baru) siapkan(s); });
    } catch (e) { console.warn('gambar-cepat:', e); }
    const hasil = asli.apply(this, arguments);
    try { pramuat(); } catch (e) { console.warn('gambar-cepat:', e); }
    return hasil;
  };

  // Gambar di layar soal gagal: coba lagi beberapa kali sebelum menyerah, lalu sediakan tombol muat ulang.
  // Dipasang di window (fase tangkap) supaya berjalan sebelum penangan gagal umum di app.js.
  window.addEventListener('error', function (ev) {
    const img = ev.target;
    if (!img || img.tagName !== 'IMG' || !img.closest || !img.closest('#ujian-screen #question-card')) return;
    ev.stopPropagation();
    const awal = img.dataset.gcAwal || (img.dataset.gcAwal = img.getAttribute('src') || '');
    const daftar = daftarUrl(awal); const n = Number(img.dataset.gcKe || 0) + 1; img.dataset.gcKe = n;
    const muat = (u) => { img.removeAttribute('src'); img.src = u; };
    if (n < daftar.length * (daftar.length > 1 ? 2 : 3)) {
      setTimeout(() => { if (img.isConnected) muat(daftar[n % daftar.length]); }, n < daftar.length ? 300 : 1000 + Math.random() * 2000);
      return;
    }
    const tombol = document.createElement('button');
    tombol.type = 'button'; tombol.className = 'gambar-gagal-muat';
    tombol.textContent = '🖼 Gambar belum termuat. Ketuk untuk memuat ulang';
    tombol.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); img.dataset.gcKe = 0; tombol.replaceWith(img); muat(daftar[0]); });
    img.replaceWith(tombol);
  }, true);
})();
