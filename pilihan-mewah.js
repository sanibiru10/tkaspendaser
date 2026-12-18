/* ============================================================================
   DROPDOWN MEWAH — modal "Buat / Ubah Ujian".
   Setiap <select> di #modal-ujian dipasangi tombol kartu berikon + daftar pilihan melayang.
   - <select> asli TETAP dipakai sebagai sumber nilai: id, .value, onchange, dan simpan ujian tidak berubah.
   - Nilai yang diisi lewat kode (mis. saat Ubah Ujian dibuka) otomatis tercermin di tampilan.
   - Dukung papan ketik: Enter/Spasi/Panah membuka, Panah memilih, Esc menutup.
   - Bila skrip ini gagal, <select> biasa tetap tampil (kelas pm-asli baru dipasang setelah berhasil).
   Hanya tampilan; tidak mengubah data atau fungsi lain.
   ============================================================================ */
(function () {
  'use strict';
  var modal = document.getElementById('modal-ujian');
  if (!modal) return;

  // ikon (Font Awesome) dan warna per pilihan. n: on=hijau, off=abu, warn=kuning, gold=biru-emas, key=emas
  var PETA = {
    'ujian-anti-curang':     { '1': ['fa-shield-halved', 'on'],  '0': ['fa-lock-open', 'off'] },
    'ujian-tampil-token':    { '1': ['fa-eye', 'on'],            '0': ['fa-eye-slash', 'key'] },
    'ujian-token-awal':      { '':  ['fa-users', 'on'],          'kunci': ['fa-key', 'key'] },
    'ujian-bukti-orek':      { '':  ['fa-ban', 'off'],           'wajib': ['fa-camera', 'on'], 'opsional': ['fa-image', 'warn'] },
    'ujian-survei':          { '':  ['fa-ban', 'off'],           'auto': ['fa-wand-magic-sparkles', 'key'], 'karakter': ['fa-heart', 'gold'], 'sulingjar': ['fa-seedling', 'on'] },
    'ujian-survei-feedback': { '0': ['fa-ban', 'off'],           '1': ['fa-comment-dots', 'on'] },
    'ujian-kategori':        { '*': ['fa-layer-group', 'gold'] }
  };
  function infoOpsi(sel, nilai) {
    var p = PETA[sel.id] || {};
    var x = p[nilai] || p['*'] || ['fa-circle-dot', 'gold'];
    return { ik: x[0], n: x[1] };
  }

  var dVal = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  var dIdx = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  var terbuka = null; // { sel, ui, panel, daftar, fokus, waktu }
  var cacah = 0;

  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function ikonEl(kls) { var i = el('i', 'fa-solid ' + kls); i.setAttribute('aria-hidden', 'true'); return i; }
  function pecah(opt) {
    var t = (opt.textContent || '').replace(/\s+/g, ' ').trim(), i = t.indexOf(' — ');
    return i > 0 ? { judul: t.slice(0, i), sub: t.slice(i + 3) } : { judul: t, sub: '' };
  }
  function chip(sel, opt) { var f = infoOpsi(sel, opt.value), c = el('span', 'pm-ikon pm-n-' + f.n); c.appendChild(ikonEl(f.ik)); return c; }
  function teksOpsi(opt) {
    var p = pecah(opt), w = el('span', 'pm-teks');
    w.appendChild(el('span', 'pm-judul', p.judul));
    if (p.sub) w.appendChild(el('span', 'pm-sub', p.sub));
    return w;
  }

  // ---------- tampilan tombol pemicu ----------
  function segarkan(sel) {
    var ui = sel._pm; if (!ui) return;
    var opt = sel.options[dIdx.get.call(sel)] || sel.options[0];
    ui.tombol.textContent = '';
    if (!opt) { ui.tombol.appendChild(el('span', 'pm-teks')).appendChild(el('span', 'pm-judul', '—')); return; }
    ui.tombol.appendChild(chip(sel, opt));
    ui.tombol.appendChild(teksOpsi(opt));
    var p = el('span', 'pm-panah'); p.appendChild(ikonEl('fa-chevron-down')); ui.tombol.appendChild(p);
    ui.tombol.disabled = !!sel.disabled;
    if (terbuka && terbuka.sel === sel) tandaiTerpilih();
  }

  // ---------- daftar pilihan ----------
  function tandaiTerpilih() {
    if (!terbuka) return;
    var idx = dIdx.get.call(terbuka.sel);
    terbuka.daftar.forEach(function (d, i) { d.setAttribute('aria-selected', i === idx ? 'true' : 'false'); });
  }
  function setFokus(i, gulir) {
    if (!terbuka) return;
    var n = terbuka.daftar.length; if (!n) return;
    i = (i + n) % n;
    terbuka.daftar.forEach(function (d, k) { d.classList.toggle('pm-fokus', k === i); });
    terbuka.fokus = i;
    var d = terbuka.daftar[i];
    terbuka.ui.tombol.setAttribute('aria-activedescendant', d.id);
    if (gulir !== false) { // gulir hanya di dalam daftar (scrollIntoView ikut menggulir halaman/modal dan menutup daftar)
      var pn = terbuka.panel, atas = d.offsetTop, bawah = atas + d.offsetHeight;
      if (atas < pn.scrollTop) pn.scrollTop = Math.max(0, atas - 8);
      else if (bawah > pn.scrollTop + pn.clientHeight) pn.scrollTop = bawah - pn.clientHeight + 8;
    }
  }
  function posisi() {
    if (!terbuka) return;
    var t = terbuka.ui.tombol.getBoundingClientRect(), p = terbuka.panel, vh = window.innerHeight, vw = window.innerWidth;
    var lebar = Math.min(t.width, vw - 16), kiri = Math.max(8, Math.min(t.left, vw - lebar - 8));
    p.style.width = lebar + 'px'; p.style.left = kiri + 'px'; p.style.maxHeight = 'none';
    var isi = p.scrollHeight, bawah = vh - t.bottom - 14, atas = t.top - 14;
    var taruhAtas = isi > bawah && atas > bawah;
    var maks = Math.max(140, Math.min(isi, taruhAtas ? atas : bawah, vh - 24));
    p.style.maxHeight = maks + 'px';
    p.classList.toggle('pm-atas', taruhAtas);
    var tinggi = Math.min(isi, maks);
    p.style.top = (taruhAtas ? Math.max(8, t.top - tinggi - 8) : Math.min(t.bottom + 8, vh - tinggi - 8)) + 'px';
  }
  function buka(sel) {
    if (sel.disabled) return;
    if (terbuka) { var sama = terbuka.sel === sel; tutup(); if (sama) return; }
    var ui = sel._pm, panel = el('div', 'pm-panel'), daftar = [];
    panel.setAttribute('role', 'listbox');
    var kepala = el('div', 'pm-panel-kepala'); kepala.appendChild(ikonEl('fa-gem'));
    kepala.appendChild(el('span', '', ui.nama || 'Pilih opsi')); panel.appendChild(kepala);
    Array.prototype.forEach.call(sel.options, function (opt, i) {
      var d = el('div', 'pm-opsi pm-n-' + infoOpsi(sel, opt.value).n); d.id = 'pm-o-' + ui.no + '-' + i;
      d.setAttribute('role', 'option'); d.setAttribute('aria-selected', 'false');
      if (opt.disabled) { d.style.opacity = '.5'; d.style.pointerEvents = 'none'; }
      d.appendChild(chip(sel, opt)); d.appendChild(teksOpsi(opt));
      var c = el('span', 'pm-centang'); c.appendChild(ikonEl('fa-check')); d.appendChild(c);
      d.addEventListener('mousemove', function () { if (terbuka && terbuka.fokus !== i) setFokus(i, false); });
      d.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); pilih(i); });
      panel.appendChild(d); daftar.push(d);
    });
    document.body.appendChild(panel);
    terbuka = { sel: sel, ui: ui, panel: panel, daftar: daftar, fokus: 0, waktu: Date.now() };
    ui.dd.classList.add('pm-buka'); ui.tombol.setAttribute('aria-expanded', 'true');
    tandaiTerpilih(); posisi();
    requestAnimationFrame(function () { if (panel.isConnected) panel.classList.add('pm-tampil'); });
    setFokus(Math.max(0, dIdx.get.call(sel)));
  }
  function tutup() {
    if (!terbuka) return;
    var t = terbuka; terbuka = null;
    t.ui.dd.classList.remove('pm-buka'); t.ui.tombol.setAttribute('aria-expanded', 'false'); t.ui.tombol.removeAttribute('aria-activedescendant');
    t.panel.classList.remove('pm-tampil');
    setTimeout(function () { if (t.panel.parentNode) t.panel.parentNode.removeChild(t.panel); }, 200);
  }
  function pilih(i) {
    if (!terbuka) return;
    var sel = terbuka.sel, ui = terbuka.ui, beda = dIdx.get.call(sel) !== i;
    if (beda) { dIdx.set.call(sel, i); }
    tutup(); segarkan(sel);
    if (beda) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    ui.tombol.focus();
  }

  // ---------- pemasangan ----------
  function pasang(sel) {
    if (sel._pm) return;
    var no = ++cacah, dd = el('div', 'pm-dd'), tombol = el('button', 'pm-trigger');
    tombol.type = 'button'; tombol.setAttribute('aria-haspopup', 'listbox'); tombol.setAttribute('aria-expanded', 'false');
    dd.appendChild(tombol);
    var label = sel.id ? modal.querySelector('label[for="' + sel.id + '"]') : null;
    var nama = label ? (label.textContent || '').replace(/\s+/g, ' ').trim() : (sel.getAttribute('aria-label') || '');
    if (label) { if (!label.id) label.id = 'pm-lbl-' + no; tombol.setAttribute('aria-labelledby', label.id); }
    sel._pm = { dd: dd, tombol: tombol, no: no, nama: nama };

    // nilai yang diisi lewat kode ikut tampil
    Object.defineProperty(sel, 'value', { configurable: true, get: function () { return dVal.get.call(sel); }, set: function (v) { dVal.set.call(sel, v); segarkan(sel); } });
    Object.defineProperty(sel, 'selectedIndex', { configurable: true, get: function () { return dIdx.get.call(sel); }, set: function (v) { dIdx.set.call(sel, v); segarkan(sel); } });
    sel.addEventListener('change', function () { segarkan(sel); });
    new MutationObserver(function () { segarkan(sel); if (terbuka && terbuka.sel === sel) tutup(); }).observe(sel, { childList: true, subtree: true, characterData: true });
    new MutationObserver(function () { segarkan(sel); }).observe(sel, { attributes: true, attributeFilter: ['disabled'] });

    tombol.addEventListener('click', function (e) { e.preventDefault(); buka(sel); });
    tombol.addEventListener('keydown', function (e) {
      var k = e.key;
      if (!terbuka || terbuka.sel !== sel) {
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); buka(sel); }
        return;
      }
      if (k === 'ArrowDown') { e.preventDefault(); setFokus(terbuka.fokus + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); setFokus(terbuka.fokus - 1); }
      else if (k === 'Home') { e.preventDefault(); setFokus(0); }
      else if (k === 'End') { e.preventDefault(); setFokus(terbuka.daftar.length - 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); pilih(terbuka.fokus); }
      else if (k === 'Tab') { tutup(); }
    });
    if (label) label.addEventListener('click', function (e) { e.preventDefault(); tombol.focus(); });

    sel.parentNode.insertBefore(dd, sel.nextSibling);
    sel.classList.add('pm-asli');
    segarkan(sel);
  }
  function pasangSemua() { Array.prototype.forEach.call(modal.querySelectorAll('select'), function (s) { try { pasang(s); } catch (err) { if (window.console) console.warn('pilihan-mewah:', err); } }); }

  // ---------- penutup otomatis ----------
  document.addEventListener('mousedown', function (e) {
    if (!terbuka) return;
    if (terbuka.panel.contains(e.target) || terbuka.ui.dd.contains(e.target)) return;
    tutup();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && terbuka) { e.preventDefault(); e.stopPropagation(); var b = terbuka.ui.tombol; tutup(); b.focus(); }
  }, true);
  window.addEventListener('scroll', function (e) { if (terbuka && Date.now() - terbuka.waktu > 350 && !terbuka.panel.contains(e.target)) tutup(); }, true); // gulir halaman/modal menutup daftar (gulir sesaat setelah dibuka diabaikan)
  window.addEventListener('resize', function () { if (terbuka) posisi(); });
  new MutationObserver(function () {
    if (modal.classList.contains('hidden')) tutup();
    Array.prototype.forEach.call(modal.querySelectorAll('select.pm-asli'), segarkan);
  }).observe(modal, { attributes: true, attributeFilter: ['class'] });

  pasangSemua();
})();
