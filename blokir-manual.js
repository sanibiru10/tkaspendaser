/* ============================================================================
   BLOKIR MANUAL (v43z447, diperluas v43z448, v43z450) — tombol "Blokir Manual" di Rekap Nilai dan Pemantauan Ujian.
   Guru curiga siswa curang -> akun diblokir manual dengan ALASAN yang diketik guru (tampil di pop up siswa).
   - Alasan wajib (dicek juga oleh server). Pilihan "Tahan nilai": nilai tetap tersimpan tetapi tidak dihitung di
     rata-rata/peringkat sampai guru memutuskan (Anggap Sah & Buka Blokir / Nilai Tidak Dihitung) — mekanisme blokir "terlalu cepat".
   - Server (aksi blokirManual) memeriksa ulang: alasan kosong ditolak, akun yang sudah diblokir tidak ditimpa.
   - Baris yang akunnya diblokir diberi lencana "Akun diblokir" (alasan tampil saat disorot/diketuk) dan ikut filter "Diblokir saja".
   - Blokir akun TIDAK menghentikan ujian yang sedang berjalan (kode lama sengaja tidak mengganggu siswa saat ujian). Karena itu di sesi yang
     berlangsung ada pilihan "Hentikan ujiannya sekarang" (dikumpulkan dengan jawaban terakhir yang tersimpan).
   - Riwayat blokir (maks. 10) dicatat di server; pop up menampilkan bila siswa pernah diblokir sebelumnya.
   Butuh server v43z449 (aksi blokirManual). Rollback: hapus <link>/<script> blokir-manual di index.html.
   ============================================================================ */
(function () {
  'use strict';
  if (typeof Guru === 'undefined' || window.BlokirManual) return;
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const enc = (s) => encodeURIComponent(String(s == null ? '' : s));
  const cari = (sesiId) => (state.guru._rekapAktif || []).find((x) => String(x.sesiId) === String(sesiId));
  const cariP = (sesiId) => (state.guru._pemantauanAktif || []).find((x) => String(x.sesiId) === String(sesiId));
  const CHIPS = ['Dicurigai membuka jawaban / menyontek', 'Jawaban identik dengan teman', 'Dicurigai memakai alat bantu (HP / AI)', 'Dicurigai dikerjakan orang lain', 'Waktu & pola jawaban tidak wajar'];
  const kunciB = (r) => !!(r && r.cepat && r.cepat.b);
  const ditahan = (r) => kunciB(r) && r.cepat.kp !== 'sah';
  let sibuk = false;

  // ---------- 1) tombol + lencana di Rekap Nilai ----------
  function tombol(sesiId, kecil) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'secondary small';
    b.setAttribute('data-bm', '1');   // penanda lewat atribut: dekorator tombol (tombol-semua-mewah.js) hanya mengenali kelas bawaan
    b.title = 'Curiga siswa ini curang? Blokir akunnya secara manual dan ketik alasannya (nilai tidak dihapus)';
    b.setAttribute('onclick', "BlokirManual." + (kecil ? 'bukaPantau' : 'buka') + "('" + esc(sesiId) + "')");
    b.innerHTML = '<i class="fa-solid fa-user-shield" aria-hidden="true"></i> Blokir Manual';
    return b;
  }
  function lencana(r) {
    const a = r.blokirAkun, manual = a.j === 'manual' || (r.cepat && r.cepat.man);
    const sejak = a.t ? (typeof formatSudahBerapaLama === 'function' ? formatSudahBerapaLama(a.t) : '') : '';
    const sp = document.createElement('span');
    sp.className = 'bm-lencana ab-pemicu'; sp.setAttribute('role', 'button'); sp.tabIndex = 0; sp.setAttribute('aria-expanded', 'false');
    sp.setAttribute('aria-label', 'Lihat alasan blokir ' + (r.nama || ''));
    sp.setAttribute('data-ab-alasan', enc(a.a || '')); sp.setAttribute('data-ab-sejak', enc(sejak));
    sp.innerHTML = '<i class="fa-solid fa-user-lock" aria-hidden="true"></i> Akun diblokir' + (manual ? ' · manual' : (a.j === 'cepat' ? ' · terlalu cepat' : ''));
    return sp;
  }
  function sisipkan() {
    const cont = document.getElementById('tabel-rekap');
    if (!cont) return;
    cont.querySelectorAll('tbody tr').forEach((tr) => {
      const cek = tr.querySelector('.rekap-cek');
      const td = tr.querySelector('td.aksi');
      if (!cek || !td || !cek.value) return;
      const r = cari(cek.value);
      if (!r || !r.siswaId) return;
      if (!td.querySelector('[data-bm]')) {
        const b = tombol(r.sesiId, false);
        const hapus = td.querySelector('button.danger');
        if (hapus) td.insertBefore(b, hapus); else td.appendChild(b);
      }
      const nm = tr.children[1];
      if (nm && r.blokirAkun && !nm.querySelector('.bm-lencana')) { const w = document.createElement('div'); w.className = 'bm-lencana-wrap'; w.appendChild(lencana(r)); nm.appendChild(w); }
    });
  }
  const _render = Guru.renderTabelRekap_;
  Guru.renderTabelRekap_ = function () {
    const hasil = _render.apply(this, arguments);
    try {
      sisipkan();
      const semua = state.guru._rekapAktif || [];
      const n = semua.filter(cocokBlokir).length;
      const jml = document.getElementById('blokir-rekap-jml'); if (jml) jml.textContent = '(' + n + ')';
      const lbl = document.getElementById('lbl-blokir-rekap'); if (lbl) lbl.classList.toggle('ada', n > 0);
    } catch (e) { /* abaikan: tampilan asli tetap */ }
    return hasil;
  };

  // ---------- 2) filter "Diblokir saja" ikut siswa yang akunnya diblokir (manual/otomatis) atau nilainya ditahan ----------
  const cocokBlokir = (r) => r.status === 'diblokir' || !!r.blokirAkun || ditahan(r);
  const _tersaring = Guru.rekapTersaring_;
  Guru.rekapTersaring_ = function () {
    const cek = document.getElementById('blokir-rekap');
    if (!cek || !cek.checked) return _tersaring.apply(this, arguments);
    cek.checked = false;
    let dasar; try { dasar = _tersaring.apply(this, arguments); } finally { cek.checked = true; }
    return dasar.filter(cocokBlokir);
  };
  // filter "Terlalu cepat saja" & banner "menunggu keputusan" juga mencakup siswa yang ditahan karena blokir manual
  const _bermasalah = Guru.cepatBermasalah_;
  Guru.cepatBermasalah_ = function (r) { return _bermasalah.apply(this, arguments) || !!(r && r.cepat && r.cepat.man && r.cepat.b); };

  // ---------- 3) tombol di Pemantauan Ujian ----------
  const _renderP = Guru.renderTabelPemantauan;
  if (typeof _renderP === 'function') {
    Guru.renderTabelPemantauan = function () {
      const hasil = _renderP.apply(this, arguments);
      try {
        const cont = document.getElementById('tabel-pemantauan');
        if (cont) cont.querySelectorAll('tbody tr td.aksi').forEach((td) => {
          if (td.querySelector('[data-bm]')) return;
          const asal = td.querySelector('button[onclick*="bukaLogPelanggaran"]'); if (!asal) return;
          const m = /bukaLogPelanggaran\('([^']*)'/.exec(asal.getAttribute('onclick') || ''); if (!m) return;
          const hapus = td.querySelector('button.danger');
          const b = tombol(m[1].replace(/&#39;/g, "'"), true);
          if (hapus) td.insertBefore(b, hapus); else td.appendChild(b);
        });
      } catch (e) { /* abaikan */ }
      return hasil;
    };
  }

  // ---------- 4) pop up alasan (memakai gaya dialog mewah yang sudah ada) ----------
  function tanya(info) {
    return new Promise((resolve) => {
      if (typeof Dialog !== 'undefined' && Dialog._aktif) { try { toast('Tutup dialog yang sedang terbuka dulu, lalu klik Blokir Manual lagi.', 'info'); } catch (e) { /* abaikan */ } resolve(null); return; }
      const uid = 'bm' + Date.now().toString(36);
      const sebelumnya = document.activeElement;
      const rincian = [['Siswa', info.nama], ['Kelas', info.kelas], ['Nilai tercatat', info.nilai], ['Riwayat blokir', info.riwayat || '']].filter((x) => x[1] !== '' && x[1] != null)
        .map((x) => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('');
      const chips = CHIPS.map((c, n) => `<button type="button" class="dlg-chip" data-chip="${n}">${esc(c)}</button>`).join('');
      const wrap = document.createElement('div');
      wrap.className = 'dlg-backdrop bm-bg';
      wrap.innerHTML = `<div class="dlg-card dlg-danger bm-card" role="alertdialog" aria-modal="true" aria-labelledby="${uid}-j">
        <div class="dlg-ikon"><i class="fa-solid fa-user-shield"></i></div>
        <h3 class="dlg-judul" id="${uid}-j">Blokir Manual — Dugaan Curang</h3>
        <p class="dlg-pesan">Akun <strong>${esc(info.nama)}</strong> akan diblokir dan tidak bisa mengikuti ujian sampai Anda membukanya. Nilai yang sudah tercatat <strong>tidak dihapus</strong>.</p>
        <dl class="dlg-rincian">${rincian}</dl>
        <div class="dlg-field"><label for="${uid}-in">Alasan blokir (pilih contoh atau ketik sendiri — tampil di pop up siswa)</label>
          <textarea id="${uid}-in" class="dlg-input" rows="3" maxlength="500" placeholder="Ketik alasan blokir di sini…" autocomplete="off" spellcheck="false"></textarea>
          <div class="dlg-chips">${chips}</div><p class="bm-hint">Alasan ini dibaca siswa. Pakai bahasa netral, mis. “dicurigai …”, bukan “terbukti curang”.</p><div class="dlg-error" role="alert"></div></div>
        ${info.berlangsung ? `<label class="bm-tahan"><input type="checkbox" data-k="hentikan" checked><span class="bm-tahan-teks"><b>Hentikan ujiannya sekarang</b><small>Ujian dikumpulkan dengan jawaban terakhir yang tersimpan. Bila tidak dicentang, akun terblokir tetapi siswa masih bisa menyelesaikan ujian yang sedang dikerjakan; nilainya lalu ditahan otomatis sampai Anda memutuskan.</small></span></label>` : ''}
        ${info.bisaTahan ? `<label class="bm-tahan"><input type="checkbox" data-k="tahan" checked><span class="bm-tahan-teks"><b>Tahan nilai sampai Anda memutuskan</b><small>Nilai tetap tersimpan, tetapi tidak dihitung di rata-rata dan peringkat. Nanti pilih <i>Anggap Sah &amp; Buka Blokir</i> atau <i>Nilai Tidak Dihitung</i> di kolom Kecepatan.</small></span></label>` : ''}
        <div class="dlg-aksi"><button type="button" class="dlg-btn dlg-batal">Batal</button><button type="button" class="dlg-btn dlg-ya">Blokir Akun</button></div></div>`;
      document.body.appendChild(wrap);
      const dikunci = [];
      Array.from(document.body.children).forEach((el) => { if (el !== wrap && el.tagName !== 'SCRIPT' && !el.inert) { el.inert = true; dikunci.push(el); } });
      const kartu = wrap.firstElementChild, ta = kartu.querySelector('textarea'), err = kartu.querySelector('.dlg-error'), cekTahan = kartu.querySelector('input[data-k="tahan"]'), cekHenti = kartu.querySelector('input[data-k="hentikan"]');
      const sinkron = () => { if (cekTahan && cekHenti) { cekTahan.disabled = !cekHenti.checked; if (!cekHenti.checked) cekTahan.checked = false; else if (!cekTahan.dataset.sentuh) cekTahan.checked = true; } };
      if (cekHenti) { cekHenti.addEventListener('change', sinkron); if (cekTahan) cekTahan.addEventListener('change', () => { cekTahan.dataset.sentuh = '1'; }); sinkron(); }
      let selesai = false;
      const tutup = (hasil) => {
        if (selesai) return; selesai = true;
        document.removeEventListener('keydown', onKey, true);
        dikunci.forEach((el) => { el.inert = false; });
        wrap.classList.add('keluar'); setTimeout(() => wrap.remove(), 170);
        try { if (sebelumnya && sebelumnya.focus && document.contains(sebelumnya)) sebelumnya.focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
        resolve(hasil);
      };
      const lanjut = () => {
        const v = ta.value.trim();
        if (v.length < 3) { err.textContent = 'Alasan blokir wajib diisi.'; ta.classList.add('dlg-salah'); ta.focus(); return; }
        tutup({ alasan: v, tahan: !!(cekTahan && cekTahan.checked && !cekTahan.disabled), hentikan: !!(cekHenti && cekHenti.checked) });
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(null); return; }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); lanjut(); return; }
        if (e.key === 'Tab') {
          const fok = Array.from(kartu.querySelectorAll('textarea, input, button')).filter((el) => !el.disabled && el.offsetParent !== null);
          if (!fok.length) return;
          const awal = fok[0], akhir = fok[fok.length - 1];
          if (!kartu.contains(document.activeElement)) { e.preventDefault(); awal.focus(); }
          else if (e.shiftKey && document.activeElement === awal) { e.preventDefault(); akhir.focus(); }
          else if (!e.shiftKey && document.activeElement === akhir) { e.preventDefault(); awal.focus(); }
        }
      };
      document.addEventListener('keydown', onKey, true);
      ta.addEventListener('input', () => { err.textContent = ''; ta.classList.remove('dlg-salah'); });
      kartu.addEventListener('click', (e) => {
        const c = e.target.closest('.dlg-chip');
        if (c) { ta.value = CHIPS[Number(c.dataset.chip)] || ''; ta.dispatchEvent(new Event('input')); ta.focus(); return; }
        if (e.target.closest('.dlg-batal')) tutup(null);
        else if (e.target.closest('.dlg-ya')) lanjut();
      });
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) tutup(null); });
      setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }, 60);
    });
  }

  // ---------- 5) alur blokir ----------
  async function proses(info) {
    if (sibuk) return;
    sibuk = true;
    try {
      const hasil = await tanya(info);
      if (!hasil) return;
      const res = await api('blokirManual', { siswaId: info.siswaId, sesiId: info.sesiId, alasan: hasil.alasan, tahanNilai: info.bisaTahan && hasil.tahan, hentikan: !!(info.berlangsung && hasil.hentikan), guruId: (state.user && state.user.id) || '' });
      if (res && res.ok) {
        toast(`Akun ${info.nama} diblokir` + (res.hentikan ? '; ujiannya dihentikan' : '') + (res.tahan ? '; nilainya ditahan sampai Anda memutuskan.' : '.'), 'success');
        if (res.hentikanGagal) toast(res.hentikanGagal, 'info');
        else if (info.berlangsung && !res.hentikan) toast('Ujian yang sedang berjalan belum dihentikan: siswa masih bisa menyelesaikannya, dan nilainya otomatis ditahan sampai Anda memutuskan.', 'info');
        info.sukses(hasil, res);
        try { Guru.muatDaftarSiswa({ senyap: true }); } catch (e) { /* abaikan */ }
      } else if (res && res.sudahDiblokir) {
        info.sudah(res);
      } else toast('Gagal memblokir: ' + ((res && res.error) || 'tidak ada respons (server belum diperbarui? deploy ulang cbt-api v43z449)'), 'error');
    } finally { sibuk = false; }
  }
  function infoSudah(nama, kelas, alasan) {
    return Dialog.info({ judul: 'Akun Sudah Diblokir', tipe: 'info', ikon: 'fa-user-lock',
      pesan: `Akun **${nama}** sudah dalam keadaan diblokir, jadi tidak diubah. Untuk membukanya gunakan menu **Siswa Diblokir** atau **Data Siswa**.`,
      rincian: [['Siswa', nama], ['Kelas', kelas], ['Alasan blokir', alasan || '']] });
  }

  function buka(sesiId) {
    const r = cari(sesiId);
    if (!r || !r.siswaId) { toast('Data siswa tidak ditemukan. Segarkan Rekap Nilai lalu coba lagi.', 'error'); return; }
    if (r.blokirAkun) {   // sudah diblokir: blokir manual -> buka keputusan guru; lainnya -> info alasan
      if (r.cepat && r.cepat.man && typeof Guru.bukaDetailCepat_ === 'function') { Guru.bukaDetailCepat_(r.sesiId); return; }
      infoSudah(r.nama, r.kelas, r.blokirAkun.a); return;
    }
    proses({
      siswaId: r.siswaId, sesiId: r.sesiId, nama: r.nama, kelas: r.kelas, nilai: fmtNilai_(r.nilai), bisaTahan: true, berlangsung: false,
      riwayat: r.riwayatBlokir ? r.riwayatBlokir.n + '× sebelumnya' + (r.riwayatBlokir.t && typeof formatSudahBerapaLama === 'function' ? ' (terakhir ' + formatSudahBerapaLama(r.riwayatBlokir.t) + ')' : '') : '',
      sukses(h, res) {
        r.blokirAkun = { a: h.alasan, t: new Date().toISOString(), j: 'manual' };
        if (res.tahan) {
          const oc = r.cepat && typeof r.cepat === 'object' ? r.cepat : { v: 1, w: 0, t: 0, r: 0, n: 0, k: 0, m: 0, d: 0, a: [], no: [], nd: 1 };
          oc.b = 1; oc.man = 1; oc.ma = h.alasan; oc.mw = new Date().toISOString(); oc.mo = (state.user && state.user.nama) || ''; delete oc.kp; r.cepat = oc;
        }
        try { Guru.renderTabelRekap_(); } catch (e) { /* abaikan */ }
      },
      sudah(res) { r.blokirAkun = { a: res.alasan || '', t: res.sejak || '', j: '' }; try { Guru.renderTabelRekap_(); } catch (e) { /* abaikan */ } infoSudah(r.nama, r.kelas, res.alasan); }
    });
  }
  function bukaPantau(sesiId) {
    const p = cariP(sesiId);
    if (!p || !p.siswaId) { toast('Data siswa tidak ditemukan. Segarkan Pemantauan Ujian lalu coba lagi.', 'error'); return; }
    proses({
      siswaId: p.siswaId, sesiId: p.sesiId, nama: p.nama, kelas: p.kelas, nilai: p.status === 'berlangsung' || p.nilai === '' || p.nilai == null ? '' : fmtNilai_(p.nilai),
      bisaTahan: true, berlangsung: p.status === 'berlangsung',
      sukses() { /* daftar pemantauan menyegarkan diri otomatis */ },
      sudah(res) { infoSudah(p.nama, p.kelas, res.alasan); }
    });
  }
  window.BlokirManual = { buka, bukaPantau };
  try { sisipkan(); } catch (e) { /* abaikan */ }
})();
