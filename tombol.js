/* Mengganti emoji di awal teks tombol (🗑 ✏ 👁 ↩ …) dengan ikon Font Awesome supaya
   seragam di semua perangkat. Hanya mengubah tampilan; teks & onclick tombol tetap. */
(function () {
  'use strict';
  var PETA = {
    '✏': 'fa-pen', '🗑': 'fa-trash-can', '👁': 'fa-eye', '↩': 'fa-rotate-left', '🗄': 'fa-box-archive',
    '🔓': 'fa-lock-open', '🔒': 'fa-lock', '🚫': 'fa-ban', '✅': 'fa-circle-check', '⏱': 'fa-clock',
    '⬇': 'fa-download', '⏸': 'fa-pause', '▶': 'fa-play', '🔑': 'fa-key', '🛡': 'fa-shield-halved',
    '⚠': 'fa-triangle-exclamation', '➕': 'fa-plus', '🔄': 'fa-rotate', '📥': 'fa-file-import', '📤': 'fa-file-export', '🖨': 'fa-print', '🧹': 'fa-broom', '↺': 'fa-rotate-left'
  };
  var RUANG = '#guru-portal, #detail-screen, .modal';
  var LEWATI = '.btn-salin-token, .rt-btn, .soal-grid button, [data-no-ikon]';

  function ubah(btn) {
    if (btn.dataset.ikon === '1' || btn.matches(LEWATI)) return;
    var n = btn.firstChild;
    while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
    if (!n || n.nodeType !== 3) return;
    var teks = n.nodeValue.replace(/^\s+/, '');
    var ch = teks.charAt(0), kode = teks.codePointAt(0);
    var kunci = String.fromCodePoint(kode);
    var kls = PETA[kunci];
    if (!kls) return;
    var sisa = teks.slice(kunci.length).replace(/^[\uFE0E\uFE0F]/, '').replace(/^\s+/, '');
    var i = document.createElement('i');
    i.className = 'fa-solid ' + kls; i.setAttribute('aria-hidden', 'true');
    n.nodeValue = sisa;
    btn.insertBefore(i, n);
    btn.dataset.ikon = '1';
  }

  /* Tombol unduh / cetak / PDF / ZIP / Excel diberi kelas .btn-unduh (+ jenisnya) agar tampil
     seragam mewah. Hanya menambah kelas; teks & onclick tidak diubah. */
  var POLA_UNDUH = /unduh|cetak|download|\bpdf\b|\bzip\b|\.xlsx|excel/i;
  var SKIP_UNDUH = '.btn-salin-token, .rt-btn, .soal-grid button, [data-no-ikon], .nav-tab, .btn-segarkan, .tgl, .fs-tombol, .pm-trigger';
  var POLA_LEMBUT = /^\s*(segarkan|atur tes|muat ulang|pratinjau)\b/i;
  function tandaiUnduh(btn) {
    if (!btn.matches('.tgl, .rt-btn, .btn-salin-token, .nav-tab, .soal-grid button, [data-no-ikon], .danger, .ok, .warn, .accent') && POLA_LEMBUT.test(btn.textContent || '')) btn.classList.add('btn-aksi-lembut');
    if (!btn.matches('.danger, .accent, .tgl, .rt-btn, .nav-tab') && /^\s*hitung ulang/i.test(btn.textContent || '') && !btn.classList.contains('btn-unduh')) {
      btn.classList.remove('btn-aksi-lembut'); btn.classList.add('btn-unduh', 'bu-calc'); btn.dataset.unduh = '1'; return;
    }
    if (btn.dataset.unduh === '1' || btn.matches(SKIP_UNDUH)) return;
    var cls = btn.className || '';
    if (/\b(danger|ok|warn)\b/.test(cls)) return;
    var t = (btn.textContent || '').trim(), oc = btn.getAttribute('onclick') || '';
    if (!POLA_UNDUH.test(t) && !/unduh|cetak|download/i.test(oc)) return;
    if (/tarik data/i.test(t)) return;
    btn.dataset.unduh = '1';
    btn.classList.add('btn-unduh');
    var k = /excel|\.xlsx|csv/i.test(t + ' ' + oc) ? 'xl' : /zip/i.test(t) ? 'zip' : /pdf|cetak|print/i.test(t + ' ' + oc) ? 'pdf' : 'dl';
    btn.classList.add('bu-' + k);
    if (!btn.querySelector('i.fa-solid, i.fa-regular')) {
      var ik = document.createElement('i');
      ik.className = 'fa-solid ' + ({ xl: 'fa-file-excel', zip: 'fa-file-zipper', pdf: 'fa-file-pdf', dl: 'fa-download' })[k];
      ik.setAttribute('aria-hidden', 'true');
      btn.insertBefore(ik, btn.firstChild);
    }
  }

  function pindai(akar) {
    if (!akar || akar.nodeType !== 1) return;
    if (akar.matches && akar.matches('button')) { if (akar.closest(RUANG)) { ubah(akar); tandaiUnduh(akar); } return; }
    var daftar = akar.querySelectorAll ? akar.querySelectorAll('button') : [];
    for (var k = 0; k < daftar.length; k++) if (daftar[k].closest(RUANG)) { ubah(daftar[k]); tandaiUnduh(daftar[k]); }
  }

  var antre = false, baru = [];
  function jalan() {
    antre = false; var a = baru; baru = [];
    for (var k = 0; k < a.length; k++) pindai(a[k]);
  }
  function mulai() {
    pindai(document.body);
    new MutationObserver(function (muts) {
      for (var m = 0; m < muts.length; m++) {
        var add = muts[m].addedNodes;
        for (var j = 0; j < add.length; j++) if (add[j].nodeType === 1) baru.push(add[j]);
      }
      if (baru.length && !antre) { antre = true; requestAnimationFrame(jalan); }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
