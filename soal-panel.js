/* v43z497: mengatur tinggi panel soal dan pembatas yang bisa digeser. Hanya tampilan; jawaban & data tidak disentuh. */
(function () {
  'use strict';
  var KUNCI = 'spendaser_lebar_panel_soal';
  var card = document.getElementById('question-card');
  if (!card) return;
  var lebar = window.matchMedia('(min-width: 901px)');
  var persen = 50;
  try { persen = Number(localStorage.getItem(KUNCI)) || 50; } catch (e) { /* abaikan */ }

  function atur(p) {
    persen = Math.min(70, Math.max(30, p));
    card.style.setProperty('--sp-kiri', persen + 'fr');
    card.style.setProperty('--sp-kanan', (100 - persen) + 'fr');
  }
  function simpan() { try { localStorage.setItem(KUNCI, String(Math.round(persen))); } catch (e) { /* abaikan */ } }

  // Tinggi = sisa layar setelah kepala halaman, dikurangi tombol navigasi di bawah kotak soal.
  function tinggi() {
    if (!card.classList.contains('panel-tka') || !card.offsetParent) return;
    var kotak = card.closest('.anbk-soalbox'), luar = card.closest('.anbk-card-ujian');
    if (!kotak || !luar) return;
    var atas = card.getBoundingClientRect().top + window.scrollY;
    var bawah = luar.getBoundingClientRect().bottom - kotak.getBoundingClientRect().bottom;
    var t = Math.max(240, Math.floor(window.innerHeight - atas - bawah - 8));
    card.style.setProperty('--sp-tinggi', t + 'px');
  }

  // v43z498: posisi gulir panel dipertahankan saat soal yang sama dirender ulang (Muat Ulang).
  var soalAktif = null, gulir = {};
  function idSoal() { try { return state.soal[state.idxSoal].id; } catch (e) { return null; } }
  card.addEventListener('scroll', function (e) {
    var el = e.target;
    if (el !== card && el.parentNode === card) gulir[el.classList.contains('soal-kiri') ? 'soal-kiri' : 'soal-kanan'] = el.scrollTop;
  }, true);
  function pulihkan() {
    Object.keys(gulir).forEach(function (k) { var el = card.querySelector(':scope > .' + k); if (el) el.scrollTop = gulir[k]; });
  }
  card.addEventListener('load', function () { if (card.classList.contains('panel-tka')) pulihkan(); }, true);

  function pasang() {
    var dua = lebar.matches && !!card.querySelector(':scope > .soal-kiri');
    card.classList.toggle('panel-tka', dua);
    var b = card.querySelector(':scope > .sp-batas');
    if (!dua) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div');
      b.className = 'sp-batas';
      b.tabIndex = 0;
      b.setAttribute('role', 'separator');
      b.setAttribute('aria-orientation', 'vertical');
      b.setAttribute('aria-label', 'Geser untuk mengatur lebar bacaan dan soal');
      b.addEventListener('pointerdown', function (e) { b.setPointerCapture(e.pointerId); e.preventDefault(); });
      b.addEventListener('pointermove', function (e) {
        if (!b.hasPointerCapture(e.pointerId)) return;
        var r = card.getBoundingClientRect();
        atur((e.clientX - r.left) / r.width * 100);
      });
      b.addEventListener('pointerup', simpan);
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); e.stopPropagation();
        atur(persen + (e.key === 'ArrowLeft' ? -5 : 5)); simpan();
      });
      card.appendChild(b);
    }
    atur(persen);
    tinggi();
  }

  // Kartu dirender ulang tiap ganti soal; layar ujian bisa baru tampil sesudahnya.
  new MutationObserver(function () {
    var id = idSoal();
    if (id !== soalAktif) { soalAktif = id; gulir = {}; }
    pasang(); pulihkan(); requestAnimationFrame(tinggi);
  }).observe(card, { childList: true });
  // v43z498: hitung ulang bila ada peringatan/baris lain muncul atau hilang di sekitar kotak soal.
  if (window.ResizeObserver) {
    var pantau = new ResizeObserver(function () { requestAnimationFrame(tinggi); });
    pantau.observe(document.body);
    var luarKartu = card.closest('.anbk-card-ujian');
    if (luarKartu) pantau.observe(luarKartu);
  }
  var layar = document.getElementById('ujian-screen');
  if (layar) new MutationObserver(function () { requestAnimationFrame(tinggi); }).observe(layar, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', function () { pasang(); });
  pasang();
})();

/* v43z499: khusus HP/layar sempit — tombol pindah cepat antara bacaan dan soal. Hanya menggulir halaman. */
(function () {
  'use strict';
  var card = document.getElementById('question-card'), layar = document.getElementById('ujian-screen');
  if (!card || !layar) return;
  var sempit = window.matchMedia('(max-width: 900px)');
  var t = document.createElement('button');
  t.type = 'button'; t.id = 'sp-lompat'; t.hidden = true;
  layar.appendChild(t);
  var keSoal = true;
  function cek() {
    var kiri = card.querySelector(':scope > .soal-kiri'), kanan = card.querySelector(':scope > .soal-kanan');
    // Hanya untuk bacaan yang panjang (lebih dari 60% tinggi layar).
    var perlu = sempit.matches && !!kiri && !!kanan && kiri.offsetHeight > window.innerHeight * 0.6;
    t.hidden = !perlu;
    if (!perlu) return;
    var mentok = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
    keSoal = !mentok && kanan.getBoundingClientRect().top > window.innerHeight * 0.55;
    var label = keSoal ? 'Ke soal \u2193' : 'Ke bacaan \u2191';
    if (t.textContent !== label) t.textContent = label;
  }
  t.addEventListener('click', function () {
    var el = card.querySelector(keSoal ? ':scope > .soal-kanan' : ':scope > .soal-kiri');
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: 'smooth' });
  });
  window.addEventListener('scroll', cek, { passive: true });
  window.addEventListener('resize', cek);
  new MutationObserver(function () { requestAnimationFrame(cek); }).observe(card, { childList: true });
  new MutationObserver(function () { requestAnimationFrame(cek); }).observe(layar, { attributes: true, attributeFilter: ['class'] });
  if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(cek); }).observe(card);
})();
