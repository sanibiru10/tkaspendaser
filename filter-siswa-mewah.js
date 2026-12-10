/* ============================================================================
   FILTER SISWA MEWAH (v43z305) — pelengkap filter-siswa-mewah.css
   1) Dropdown buatan (daftar pilihan mewah) di atas <select> asli. <select> tetap ada,
      tersembunyi, dan tetap menjadi sumber nilai: memilih = mengubah select + memicu 'change',
      jadi onchange/Guru.renderTabel… yang lama berjalan seperti biasa.
   2) Penanda kelas .fs-aktif / .fs-cek untuk peramban lama yang belum mengenal :has().
   3) Kotak cari: jeda 160 md sebelum tabel digambar ulang (tidak berat saat mengetik).
   Bila skrip ini gagal dimuat, semua kontrol tetap berfungsi (select bawaan & oninput lama).
   Rollback: hapus <script>/<link> berkas ini; fungsi tidak berubah.
   ============================================================================ */
(function () {
  'use strict';
  var JEDA = 160;

  function panggil(nama) {
    try { if (typeof Guru !== 'undefined' && Guru && typeof Guru[nama] === 'function') Guru[nama](); } catch (e) { console.error(e); }
  }

  /* ---------- 3) kotak cari dengan jeda ---------- */
  function pasangCari(id, fn) {
    var el = document.getElementById(id);
    if (!el || el._fsCari) return;
    el._fsCari = true;
    el.removeAttribute('oninput');
    var t = 0;
    var jalan = function () { clearTimeout(t); panggil(fn); };
    el.addEventListener('input', function () { clearTimeout(t); t = setTimeout(jalan, JEDA); });
    el.addEventListener('search', jalan);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') jalan(); });
  }

  /* ---------- 2) penanda untuk checkbox ---------- */
  function pasangCek(label) {
    var cb = label.querySelector('input[type="checkbox"]');
    if (!cb || cb._fsCek) return;
    cb._fsCek = true;
    var s = function () { label.classList.toggle('fs-cek', cb.checked); };
    cb.addEventListener('change', s);
    // checked bisa diubah lewat kode (mis. filter status Pemantauan): label ikut berganti kelas 'ada' tiap render
    try { new MutationObserver(s).observe(label, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* abaikan */ }
    s();
  }

  /* ---------- 1) dropdown buatan ---------- */
  var terbuka = null;
  function tutupSemua(kecuali) {
    if (terbuka && terbuka !== kecuali) terbuka.tutup();
  }
  document.addEventListener('pointerdown', function (e) {
    if (terbuka && !terbuka.wrap.contains(e.target)) terbuka.tutup();
  }, true);

  function perindah(wrap) {
    var sel = wrap.querySelector('select');
    if (!sel || wrap._fs) return;
    wrap._fs = true;
    var sinkronAktif = function () { wrap.classList.toggle('fs-aktif', !!sel.value); };
    sinkronAktif();
    sel.addEventListener('change', sinkronAktif);
    try {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'fs-tombol';
      btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
      var lbl = document.createElement('span'); lbl.className = 'fs-label'; btn.appendChild(lbl);
      var ul = document.createElement('ul'); ul.className = 'fs-daftar'; ul.setAttribute('role', 'listbox'); ul.hidden = true;
      var judul = sel.getAttribute('title'); if (judul) btn.title = judul;
      var idList = (sel.id || 'fs') + '-daftar'; ul.id = idList; btn.setAttribute('aria-controls', idList);
      wrap.appendChild(btn); wrap.appendChild(ul);
      sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
      wrap.classList.add('fs-js');

      var aktif = 0;
      var label = function () { var o = sel.options[sel.selectedIndex]; lbl.textContent = o ? o.text : ''; if (wrap.classList.contains('fs-lebar') && lbl.textContent) btn.title = lbl.textContent; };
      var isi = function () {
        ul.innerHTML = '';
        Array.prototype.forEach.call(sel.options, function (o, i) {
          var li = document.createElement('li');
          li.setAttribute('role', 'option'); li.dataset.i = i;
          li.className = 'fs-opsi' + (i === sel.selectedIndex ? ' fs-pilih-ini' : '');
          li.setAttribute('aria-selected', i === sel.selectedIndex ? 'true' : 'false');
          var t = document.createElement('span'); t.textContent = o.text; if (wrap.classList.contains('fs-lebar')) li.title = o.text;
          var c = document.createElement('i'); c.className = 'fa-solid fa-check'; c.setAttribute('aria-hidden', 'true');
          li.appendChild(t); li.appendChild(c); ul.appendChild(li);
        });
      };
      var sorot = function (i) {
        var n = ul.children.length; if (!n) return;
        aktif = (i + n) % n;
        Array.prototype.forEach.call(ul.children, function (li, k) { li.classList.toggle('fs-sorot', k === aktif); });
        var li = ul.children[aktif];
        // gulir di dalam daftar saja (scrollIntoView ikut menggeser panel induk yang overflow:hidden)
        if (li) { if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop - 4; else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 4; }
      };
      // v43z308: daftar dibuka dengan posisi 'fixed' agar tidak terpotong panel/tabel yang overflow; bila peramban
      // menggeser acuan 'fixed' (ancestor ber-transform/filter), posisi dikembalikan ke bawaan (absolute).
      var posisi = function () {
        var r = btn.getBoundingClientRect(), vh = window.innerHeight || document.documentElement.clientHeight, vw = window.innerWidth || document.documentElement.clientWidth;
        if (!r.width && !r.height) return;
        if (r.bottom < 0 || r.top > vh) { api.tutup(); return; }
        var lebar = Math.max(r.width, 230), bawah = vh - r.bottom - 16, atas = r.top - 16;
        var naik = bawah < 220 && atas > bawah, maks = Math.max(140, Math.min(300, naik ? atas : bawah));
        var kiri = Math.max(8, Math.min(r.left, vw - lebar - 8));
        var st = ul.style;
        st.position = 'fixed'; st.left = kiri + 'px'; st.right = 'auto'; st.width = lebar + 'px'; st.maxHeight = maks + 'px'; st.zIndex = '2000';
        if (naik) { st.top = 'auto'; st.bottom = (vh - r.top + 8) + 'px'; } else { st.bottom = 'auto'; st.top = (r.bottom + 8) + 'px'; }
        // v43z309: daftar pilihan ujian selebar teks terpanjang (1 baris), minimal selebar tombolnya; geser ke kiri bila melewati tepi layar
        if (wrap.classList.contains('fs-lebar')) { st.minWidth = lebar + 'px'; var lw = ul.offsetWidth; if (lw > lebar) { kiri = Math.max(8, Math.min(r.left, vw - lw - 8)); st.left = kiri + 'px'; } }
        var u = ul.getBoundingClientRect();
        if (Math.abs(u.left - kiri) > 3 || Math.abs((naik ? u.bottom : u.top) - (naik ? r.top - 8 : r.bottom + 8)) > 3) {
          ul.removeAttribute('style');
          // v43z309: pada posisi bawaan (absolute), daftar pilihan ujian yang lebar digeser agar tetap di dalam layar
          if (wrap.classList.contains('fs-lebar')) {
            ul.style.minWidth = Math.round(r.width) + 'px';
            var u2 = ul.getBoundingClientRect(), g = 0;
            if (u2.right > vw - 8) g = (vw - 8) - u2.right;
            if (u2.left + g < 8) g = 8 - u2.left;
            if (g) ul.style.left = g + 'px';
          }
        }
      };
      var saatGulir = function (e) { if (e && e.target === ul) return; posisi(); };
      var api = { wrap: wrap, tutup: function () {
        if (ul.hidden) return;
        window.removeEventListener('scroll', saatGulir, true); window.removeEventListener('resize', posisi);
        ul.removeAttribute('style');
        ul.hidden = true; wrap.classList.remove('fs-buka'); btn.setAttribute('aria-expanded', 'false');
        var ind = wrap.closest('.db-panel'); if (ind) ind.classList.remove('fs-buka-induk');
        if (terbuka === api) terbuka = null;
      } };
      var buka = function () {
        tutupSemua(api); label(); isi(); ul.hidden = false; wrap.classList.add('fs-buka'); btn.setAttribute('aria-expanded', 'true');
        terbuka = api;
        var ind = wrap.closest('.db-panel'); if (ind) ind.classList.add('fs-buka-induk');
        posisi(); window.addEventListener('scroll', saatGulir, true); window.addEventListener('resize', posisi);
        sorot(sel.selectedIndex < 0 ? 0 : sel.selectedIndex);
      };
      var pilih = function (i) {
        if (i < 0 || i >= sel.options.length) return;
        var beda = sel.selectedIndex !== i;
        sel.selectedIndex = i; label(); sinkronAktif(); api.tutup(); btn.focus();
        if (beda) sel.dispatchEvent(new Event('change', { bubbles: true }));
      };
      btn.addEventListener('click', function () { ul.hidden ? buka() : api.tutup(); });
      btn.addEventListener('mouseenter', label);
      ul.addEventListener('click', function (e) { var li = e.target.closest('li'); if (li) pilih(+li.dataset.i); });
      ul.addEventListener('mousemove', function (e) { var li = e.target.closest('li'); if (li && +li.dataset.i !== aktif) sorot(+li.dataset.i); });
      btn.addEventListener('keydown', function (e) {
        var k = e.key;
        if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (ul.hidden) buka(); else sorot(aktif + (k === 'ArrowDown' ? 1 : -1)); }
        else if (k === 'Home' && !ul.hidden) { e.preventDefault(); sorot(0); }
        else if (k === 'End' && !ul.hidden) { e.preventDefault(); sorot(ul.children.length - 1); }
        else if ((k === 'Enter' || k === ' ') && !ul.hidden) { e.preventDefault(); pilih(aktif); }
        else if (k === 'Escape' && !ul.hidden) { e.preventDefault(); api.tutup(); }
        else if (k === 'Tab') api.tutup();
      });
      label();
      // opsi/nilai diisi ulang lewat kode (mis. daftar kelas): label ikut diperbarui
      try { new MutationObserver(function () { label(); sinkronAktif(); }).observe(sel, { childList: true }); } catch (e2) { /* abaikan */ }
      btn.addEventListener('focus', function () { label(); sinkronAktif(); });
    } catch (err) {
      console.error('filter-siswa-mewah: dropdown buatan dilewati', err);
      wrap.classList.remove('fs-js');
      var b = wrap.querySelector('.fs-tombol'), u = wrap.querySelector('.fs-daftar'); if (b) b.remove(); if (u) u.remove();
      sel.tabIndex = 0; sel.removeAttribute('aria-hidden');
    }
  }

  function mulai() {
    document.querySelectorAll('.fs-pilih').forEach(perindah);
    document.querySelectorAll('#guru-portal .filter-bar .filter-cek').forEach(pasangCek);
    pasangCari('cari-siswa', 'renderTabelSiswa');
    pasangCari('cari-login', 'renderTabelStatusLogin');
    pasangCari('cari-pemantauan', 'renderTabelPemantauan');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
  // bagian yang digambar lewat kode (Siswa Diblokir) dipasangi begitu muncul
  function awasi() {
    var t = document.getElementById('db-isi');
    if (!t || t._fsObs) return;
    t._fsObs = true;
    try { new MutationObserver(function () { document.querySelectorAll('#db-isi .fs-pilih').forEach(perindah); }).observe(t, { childList: true, subtree: true }); } catch (e) { /* abaikan */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', awasi); else awasi();
  // v43z306: dipakai filter-semua-mewah.js untuk menghiasi filter di menu lain
  window.FilterMewah = { perindah: perindah, pasangCek: pasangCek };
})();
