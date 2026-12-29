/* ============================================================================
   FEEDBACK WAJIB SETELAH SURVEI (v43z437; saklar per ujian v43z438)
   ALUR SISWA : survei terkirim -> klik "LIHAT HASIL TES" -> pop up "Satu Langkah Lagi"
                -> form Pesan, Kesan, Keluh Kesah & Saran (WAJIB, tidak bisa ditutup)
                -> klik Kirim -> pop up "Terima kasih telah memberikan feedback"
                -> klik "LIHAT NILAI" -> nilai tampil seperti biasa.
   DATA       : memakai aksi kirimSaran yang SAMA dengan menu "Saran & Masukan" di profil siswa,
                sehingga semua pesan otomatis masuk ke Portal Guru > "Saran & Masukan"
                (rekap per kelas, kategori, waktu, PDF). TIDAK ada perubahan server.
   SAKLAR     : aktif hanya bila ujian diatur "Feedback Siswa Setelah Survei = Aktif" (Kelola/Ubah Ujian); nonaktif -> langsung ke nilai.
   CATATAN    : hanya untuk siswa yang baru saja mengirim survei (alur survei.js). Pratinjau guru tidak terpengaruh.
                Memakai kelas gaya sr-* dari saran.css (dimuat lebih dulu) + fb-* dari feedback-survei.css.
   Dipanggil dari survei.js: FeedbackSurvei.wajib()  -> Promise yang selesai saat siswa boleh melihat nilai.
   ============================================================================ */
'use strict';
const FeedbackSurvei = (function () {
  const MIN = 10; // sama dengan menu Saran & Masukan (server menolak < 10 karakter)
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const KATEGORI = {
    guru:     { label: 'Guru',     ikon: 'fa-chalkboard-user',      warna: '#2563eb', hint: 'Pesan dan kesanmu tentang cara mengajar, penjelasan materi, atau sikap guru.' },
    soal:     { label: 'Soal',     ikon: 'fa-file-circle-question', warna: '#d97706', hint: 'Kesanmu tentang soal: terlalu sulit/mudah, kalimat kurang jelas, gambar tidak muncul, kunci meragukan.' },
    aplikasi: { label: 'Aplikasi', ikon: 'fa-mobile-screen-button', warna: '#7c3aed', hint: 'Kesan dan keluh kesahmu tentang tampilan, kecepatan, error, atau kendala saat memakai aplikasi.' },
    lainnya:  { label: 'Lainnya',  ikon: 'fa-lightbulb',            warna: '#0d9488', hint: 'Pesan, kesan, keluh kesah, ide, atau saran lain yang ingin kamu sampaikan.' }
  };
  const URUT = ['guru', 'soal', 'aplikasi', 'lainnya'];

  let modal = null, selesaiFn = null, pilihan = '', sedangKirim = false, tahap = '', opsi = {};

  const namaDepan = () => {
    const u = (typeof state !== 'undefined' && state.user) || {};
    return String(u.nama || '').trim().split(/\s+/)[0] || 'Sahabat';
  };
  // Esc / klik latar TIDAK menutup: feedback wajib diisi
  function onKey(ev) {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (opsi.pratinjau) lanjutNilai(); return; }
    if (ev.key !== 'Tab' || !modal) return;
    // v43z439: fokus papan ketik tetap di dalam pop up
    const f = Array.from(modal.querySelectorAll('button, textarea')).filter((e) => !e.disabled && e.offsetParent !== null);
    if (!f.length) { ev.preventDefault(); return; }
    const i = f.indexOf(document.activeElement);
    ev.preventDefault(); f[i < 0 ? 0 : (i + (ev.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
  function bermutu(p) {
    const s = String(p).toLowerCase(), kata = s.match(/[a-z\u00e0-\u00ff]{2,}/g) || [];
    return new Set(kata).size >= 3 && new Set(kata.join('')).size >= 5 && !/(.{1,3})\1{5,}/.test(s);
  }

  // v43z487: kolom ketik feedback tidak boleh bisa dimatikan oleh pengawas lain di halaman.
  // Pengendali tingkat dokumen (kunci layar ujian, anti-curang, pop up lain) yang memanggil preventDefault pada
  // keydown/beforeinput/selectstart membuat kolom tidak bisa diketik. Pendengar ini dipasang di tingkat window (fase tangkap,
  // dilewati paling awal) dan hanya menghentikan perambatan kejadian KETIK yang berasal dari kolom feedback itu sendiri.
  // Tab dan Escape sengaja dibiarkan lewat agar jebakan fokus Tab di pop up tetap berjalan. Salin/tempel/klik kanan tidak disentuh.
  function pasangPelindungKetik() {
    if (window.__fbPelindungKetik) return;
    window.__fbPelindungKetik = true;
    const dalam = (t) => !!(t && t.closest && t.closest('.fb-card .sr-ta'));
    const jaga = (ev) => {
      if (!dalam(ev.target)) return;
      if (ev.type === 'keydown' && (ev.key === 'Tab' || ev.key === 'Escape')) return;
      ev.stopImmediatePropagation();
    };
    ['keydown', 'keypress', 'keyup', 'beforeinput', 'textInput', 'selectstart', 'compositionstart', 'compositionupdate', 'compositionend']
      .forEach((t) => window.addEventListener(t, jaga, true));
  }
  // v43z487: pastikan kolom tidak terkunci (disabled/readonly) dan tidak berada di dalam elemen "inert" sisa pop up lain.
  function pastikanBisaDiketik(ta) {
    try {
      ta.disabled = false; ta.readOnly = false; ta.removeAttribute('disabled'); ta.removeAttribute('readonly');
      const dlg = typeof Dialog !== 'undefined' && Dialog && Dialog._aktif; // bila pop up lain sedang tampil, inert miliknya jangan disentuh
      if (!dlg) for (let el = ta; el; el = el.parentElement) { if (el.inert) el.inert = false; }
      const fokuskan = () => { if (document.activeElement !== ta) { try { ta.focus(); } catch (e) { /* abaikan */ } } };
      ta.addEventListener('pointerup', fokuskan);
      ta.addEventListener('touchend', fokuskan);
    } catch (e) { /* abaikan */ }
  }

  // v43z488: bila siswa mengetuk kolom beberapa kali tetapi tidak ada satu ketikan pun yang masuk, (a) tampilkan bantuan singkat
  // di layar siswa dan (b) catat SEKALI ke log guru (aksi laporSurvei yang sudah ada, jenis "kembali" = hanya informasi, bukan pelanggaran,
  // tanpa hitungan/blokir) beserta jenis HP/peramban agar penyebab sebenarnya bisa dilacak. Server tidak berubah.
  let sudahLapor = false, timerJeda = 0, timerMacet = 0;
  function infoPerangkat() {
    const ua = String((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const os = (/Android [\d.]+/.exec(ua) || /(?:iPhone|CPU) OS [\d_]+/.exec(ua) || /Windows NT [\d.]+/.exec(ua) || /Mac OS X [\d_]+/.exec(ua) || /CrOS/.exec(ua) || /Linux/.exec(ua) || ['?'])[0].replace(/_/g, '.');
    let br = '?';
    for (const n of ['SamsungBrowser', 'Edg', 'OPR', 'FxiOS', 'CriOS', 'Firefox', 'Chrome', 'Version']) { const m = new RegExp(n + '/([\\d]+)').exec(ua); if (m) { br = (n === 'Version' ? 'Safari/WebView' : n) + ' ' + m[1]; break; } }
    return os + '; ' + br + (/; wv\)/.test(ua) ? ' (WebView)' : '');
  }
  function laporKetik(ta, ketuk) {
    if (sudahLapor) return;
    sudahLapor = true;
    const bantuan = modal && modal.querySelector('.fb-bantuan'); if (bantuan) bantuan.classList.remove('hidden');
    const oto = modal && modal.querySelector('.fb-otomatis'); if (oto) { oto.classList.remove('hidden'); mulaiJeda(oto.querySelector('.fb-lanjut')); } // v43z489
    pasangKeluar(); // v43z493: teks bantuan menyebut keluar akun
    if (opsi.pratinjau || !opsi.sesiId) return;
    try {
      const u = (typeof state !== 'undefined' && state.user) || {};
      let inertAda = false; for (let el = ta; el; el = el.parentElement) { if (el.inert) { inertAda = true; break; } }
      const kunci = (typeof window.KunciUjian !== 'undefined' && window.KunciUjian && window.KunciUjian.aktif) ? 'ya' : 'tidak';
      const detail = ('[Feedback] kolom tidak menerima ketikan; ' + infoPerangkat() + '; ketuk=' + ketuk + '; kunci=' + kunci + '; inert=' + (inertAda ? 'ya' : 'tidak')).slice(0, 110);
      Promise.resolve(api('laporSurvei', { sesiId: opsi.sesiId, siswaId: u.id, jenis: 'kembali', detail })).catch(() => { /* abaikan */ });
    } catch (e) { /* abaikan */ }
  }
  function pantauKetik(ta) {
    let ketuk = 0, awal = 0, adaKetik = false;
    ta.addEventListener('input', () => { adaKetik = true; });
    ta.addEventListener('pointerup', () => {
      if (adaKetik || ta.value.length || sudahLapor) return;
      const t = Date.now(); if (!awal) awal = t; ketuk++;
      if (ketuk >= 3 && t - awal >= 5000) laporKetik(ta, ketuk);
    });
  }

  // v43z489: jalan keluar otomatis (HANYA muncul setelah pemantau mendeteksi kolom tidak bisa diketik, dan setelah jeda 30 detik).
  // Pesan otomatis dikirim lewat jalur feedback yang SAMA (aksi kirimSaran, sumber survei): tercatat di Saran & Masukan guru dengan nama, kelas,
  // dan jenis HP, memenuhi syarat "sudah mengirim feedback" sehingga nilai tampil. Aturan sekali per hari di server tetap berlaku.
  function mulaiJeda(btn) {
    if (!btn) return;
    let sisa = Math.max(0, Number(opsi.jedaDetik != null ? opsi.jedaDetik : 30)) || 0;
    const label = () => { btn.querySelector('span').textContent = sisa > 0 ? 'Lanjutkan tanpa mengetik (tunggu ' + sisa + ' dtk)' : 'Saya tidak bisa mengetik, lanjutkan'; };
    btn.disabled = sisa > 0; label();
    clearInterval(timerJeda);
    if (sisa <= 0) return;
    timerJeda = setInterval(() => {
      sisa--;
      if (!btn.isConnected) { clearInterval(timerJeda); return; }
      label();
      if (sisa <= 0) { clearInterval(timerJeda); if (!sedangKirim) btn.disabled = false; }
    }, 1000);
  }
  async function kirimOtomatis(body, otoBtn, galat) {
    if (!modal || sedangKirim) return;
    if (opsi.pratinjau) { tahapTerimaKasih(false, true); return; } // pratinjau guru: tidak ada yang dikirim
    const u = (typeof state !== 'undefined' && state.user) || {};
    const pesan = '[Otomatis] Siswa tidak dapat mengetik feedback di perangkat ini. Perangkat: ' + infoPerangkat() + '.';
    const kirimBtn = body.querySelector('.fb-kirim');
    sedangKirim = true; otoBtn.disabled = true; if (kirimBtn) kirimBtn.disabled = true;
    otoBtn.querySelector('span').textContent = 'Mengirim...';
    let res;
    try {
      res = await api('kirimSaran', { siswaId: u.id, deviceId: (typeof state !== 'undefined' && state.deviceId) || '', nama: u.nama || '', kelas: u.kelas || '', kategori: 'aplikasi', pesan, sumber: 'survei', sesiId: opsi.sesiId || '' });
    } catch (e) { res = { ok: false, error: String((e && e.message) || e) }; }
    sedangKirim = false;
    if (!modal) return;
    if (res && res.ok) { tahapTerimaKasih(false, true); return; }
    const err = String((res && res.error) || '');
    if (/Batas pengiriman hari ini/i.test(err)) { tahapTerimaKasih(true, true); return; }
    otoBtn.disabled = false; if (kirimBtn) kirimBtn.disabled = false;
    otoBtn.querySelector('span').textContent = 'Saya tidak bisa mengetik, lanjutkan';
    galat.textContent = /Aksi tidak dikenal/i.test(err)
      ? 'Server belum diperbarui. Minta guru/pengembang memasang versi terbaru lalu coba lagi.'
      : (err || 'Laporan belum terkirim. Periksa koneksi lalu coba lagi.');
    galat.classList.remove('hidden');
    pasangKeluar(); // v43z493
  }

  function bukaKerangka() {
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.className = 'sr-backdrop fb-backdrop';
    modal.innerHTML = `
      <div class="sr-card fb-card" role="dialog" aria-modal="true" aria-labelledby="fb-judul">
        <div class="sr-head fb-head">
          <span class="sr-medali" aria-hidden="true"><i class="fa-solid fa-heart"></i></span>
          <div class="sr-head-t"><span class="sr-lencana fb-lencana"><i class="fa-solid fa-lock" aria-hidden="true"></i> Wajib Diisi</span><h2 id="fb-judul"></h2><p id="fb-sub"></p></div>
        </div>
        <ol class="fb-langkah" aria-label="Tahapan">
          <li data-t="intro"><i>1</i><span>Mulai</span></li>
          <li data-t="form"><i>2</i><span>Isi Feedback</span></li>
          <li data-t="nilai"><i>3</i><span>Lihat Nilai</span></li>
        </ol>
        <div class="sr-body fb-body"></div>
      </div>`;
    document.body.appendChild(modal);
    pasangPelindungKetik(); // v43z487
    document.addEventListener('keydown', onKey, true);
  }
  function setJudul(j, s) {
    modal.querySelector('#fb-judul').textContent = j;
    modal.querySelector('#fb-sub').textContent = s;
  }
  function setLangkah(t) {
    tahap = t;
    modal.querySelector('.fb-card').dataset.tahap = t; // v43z612: gaya per tahap
    const urut = ['intro', 'form', 'nilai'], idx = urut.indexOf(t);
    modal.querySelectorAll('.fb-langkah li').forEach((li) => {
      const i = urut.indexOf(li.dataset.t);
      li.classList.toggle('on', i === idx); li.classList.toggle('lalu', i < idx);
    });
  }
  function tutup() {
    const e = modal; modal = null;
    document.removeEventListener('keydown', onKey, true);
    clearInterval(timerJeda); // v43z489
    clearTimeout(timerMacet); // v43z493
    if (e) { e.classList.add('sr-keluar'); setTimeout(() => e.remove(), 220); }
  }
  function lanjutNilai() {
    const f = selesaiFn; selesaiFn = null;
    tutup();
    if (f) f();
  }

  // ------------------------------------------------------------ TAHAP 1 — pop up pengantar
  function tahapIntro() {
    setLangkah('intro');
    setJudul('Satu Langkah Lagi', 'Sebelum melihat nilaimu, yuk berikan feedback.');
    const body = modal.querySelector('.fb-body');
    body.innerHTML = `
      <div class="fb-intro">
        <div class="fb-amplop" aria-hidden="true"><i class="fa-solid fa-envelope-open-text"></i><b class="fb-kilau k1"></b><b class="fb-kilau k2"></b><b class="fb-kilau k3"></b></div>
        <h3>Halo, ${esc(namaDepan())}! Survei sudah terkirim.</h3>
        <p>Untuk melanjutkan ke <b>nilai</b>, mohon tulis <b>pesan, kesan, keluh kesah, atau saranmu</b> tentang guru, soal, aplikasi, atau hal lainnya.</p>
        <ul class="fb-poin">
          <li><i class="fa-solid fa-pen-nib" aria-hidden="true"></i><span>Cukup beberapa kalimat (minimal ${MIN} karakter).</span></li>
          <li><i class="fa-solid fa-user-shield" aria-hidden="true"></i><span><b>Tidak perlu mengetik nama dan kelas</b>, sudah terisi otomatis. Hanya dibaca guru &amp; pengembang.</span></li>
          <li><i class="fa-solid fa-hand-holding-heart" aria-hidden="true"></i><span>Suaramu membantu kami menjadi lebih baik.</span></li>
        </ul>
        <div class="sr-aksi sr-aksi-tengah">
          <button type="button" class="sr-btn sr-kirim fb-mulai"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><span>Lanjut Isi Feedback</span></button>
        </div>
      </div>`;
    const b = body.querySelector('.fb-mulai');
    b.addEventListener('click', tahapForm);
    setTimeout(() => { if (modal) b.focus(); }, 80);
  }

  // ------------------------------------------------------------ TAHAP 2 — form feedback
  function tahapForm() {
    if (!modal) return;
    setLangkah('form'); pilihan = ''; sedangKirim = false;
    setJudul('Pesan, Kesan & Saran', 'Tulis apa saja yang ingin kamu sampaikan.');
    const tiles = URUT.map((k) => {
      const c = KATEGORI[k];
      return `<button type="button" class="sr-tile" data-k="${k}" style="--kw:${c.warna}" aria-pressed="false"><i class="fa-solid ${c.ikon}" aria-hidden="true"></i><span>${c.label}</span></button>`;
    }).join('');
    const body = modal.querySelector('.fb-body');
    body.innerHTML = `
      <div class="sr-label sr-label-kat">Tentang apa pesanmu?<span class="sr-wajib" aria-hidden="true">*</span><span class="sr-wajib-t">wajib dipilih</span></div>
      <div class="sr-tiles perlu" role="group" aria-label="Kategori feedback">${tiles}</div>
      <div class="sr-label">Tulis pesan, kesan, keluh kesah, atau saranmu</div>
      <div class="sr-ta-wrap">
        <textarea class="sr-ta" rows="5" placeholder="Tulis pesan, kesan, atau saranmu di sini..." aria-label="Isi feedback"></textarea>
        <div class="sr-ta-foot"><span class="sr-hint" aria-live="polite">Minimal ${MIN} karakter.</span><span class="sr-count"><b>0</b> karakter</span></div>
      </div>
      <p class="sr-privasi fb-bantuan hidden" role="status"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span><b>Kolom belum bisa diketik?</b> Ketuk salah satu kategori di atas, lalu ketuk kolom tulis lagi. Bila tetap tidak bisa, tekan tombol di bawah setelah hitungannya selesai: laporanmu otomatis dikirim ke guru dan nilaimu tampil. (Atau keluar akun dan sampaikan ke gurumu.)</span></p>
      <div class="sr-aksi sr-aksi-tengah fb-otomatis hidden"><button type="button" class="sr-btn sr-batal fb-lanjut" disabled><i class="fa-solid fa-forward" aria-hidden="true"></i><span>Lanjutkan tanpa mengetik</span></button></div>
      <p class="sr-privasi"><i class="fa-solid fa-user-shield" aria-hidden="true"></i><span>Feedback ini <b>wajib diisi</b> sebelum nilai ditampilkan. <b>Tidak perlu mengetik nama dan kelas</b>, sudah terisi otomatis. Sampaikan dengan sopan dan jujur ya.</span></p>
      <div class="sr-galat hidden" role="alert"></div>
      <div class="sr-aksi">
        <button type="button" class="sr-btn sr-kirim belum fb-kirim"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i><span>Kirim Feedback</span></button>
      </div>`;
    const ta = body.querySelector('.sr-ta'), btn = body.querySelector('.fb-kirim'), cnt = body.querySelector('.sr-count b');
    const hint = body.querySelector('.sr-hint'), galat = body.querySelector('.sr-galat'), tilesEl = body.querySelector('.sr-tiles');
    pastikanBisaDiketik(ta); // v43z487
    pantauKetik(ta); // v43z488
    let pernahKetik = false; ta.addEventListener('input', () => { pernahKetik = true; });
    clearTimeout(timerMacet); // v43z493
    timerMacet = setTimeout(() => { if (ta.isConnected && !pernahKetik && !ta.value.length) pasangKeluar(); },
      1000 * (opsi.jedaKeluarDetik != null ? opsi.jedaKeluarDetik : 60));
    const perbarui = () => {
      const n = ta.value.trim().length;
      cnt.textContent = ta.value.length;
      btn.disabled = sedangKirim;
      btn.classList.toggle('belum', !(pilihan && n >= MIN));
      hint.textContent = !pilihan ? 'Kamu boleh mulai menulis. Pilih kategori di atas sebelum mengirim.' : (n < MIN ? 'Minimal ' + MIN + ' karakter (kurang ' + (MIN - n) + ').' : 'Siap dikirim.');
      hint.classList.toggle('siap', !!pilihan && n >= MIN);
    };
    body.querySelectorAll('.sr-tile').forEach((t) => t.addEventListener('click', () => {
      pilihan = t.dataset.k;
      body.querySelectorAll('.sr-tile').forEach((x) => { const on = x === t; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      tilesEl.classList.remove('perlu', 'salah', 'getar');
      body.querySelector('.sr-label-kat').classList.remove('salah');
      galat.classList.add('hidden');
      ta.placeholder = KATEGORI[pilihan].hint; ta.focus(); perbarui(); simpanDraf();
    }));
    ta.addEventListener('input', () => { galat.classList.add('hidden'); perbarui(); simpanDraf(); });
    tilesEl.addEventListener('animationend', (e) => { if (e.animationName === 'sr-getar') tilesEl.classList.remove('getar'); });
    btn.addEventListener('click', () => kirim(body, ta, btn, galat, tilesEl));
    body.querySelector('.fb-lanjut').addEventListener('click', () => kirimOtomatis(body, body.querySelector('.fb-lanjut'), galat)); // v43z489
    pulihkanDraf(body, ta); // v43z494
    perbarui();
    setTimeout(() => { const t = modal && modal.querySelector('.sr-tile'); if (t) t.focus(); }, 80);
  }

  async function kirim(body, ta, btn, galat, tilesEl) {
    if (!modal || sedangKirim) return;
    const pesan = ta.value.trim();
    if (!pilihan) {
      tilesEl.classList.add('salah'); body.querySelector('.sr-label-kat').classList.add('salah');
      tilesEl.classList.remove('getar'); void tilesEl.offsetWidth; tilesEl.classList.add('getar');
      galat.textContent = 'Pilih dulu tentang apa pesanmu: Guru, Soal, Aplikasi, atau Lainnya.';
      galat.classList.remove('hidden');
      try { tilesEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* abaikan */ }
      return;
    }
    if (pesan.length < MIN) {
      galat.textContent = 'Pesanmu masih kurang ' + (MIN - pesan.length) + ' karakter (minimal ' + MIN + ' karakter).';
      galat.classList.remove('hidden'); ta.focus();
      return;
    }
    if (!bermutu(pesan)) {
      galat.textContent = 'Tulis minimal 3 kata yang berbeda dan bermakna, ya.';
      galat.classList.remove('hidden'); ta.focus();
      return;
    }
    if (opsi.pratinjau) { tahapTerimaKasih(false); return; } // pratinjau guru: tidak ada yang dikirim
    const u = (typeof state !== 'undefined' && state.user) || {};
    sedangKirim = true; btn.disabled = true; btn.classList.add('memuat');
    btn.querySelector('span').textContent = 'Mengirim...';
    let res;
    try {
      res = await api('kirimSaran', { siswaId: u.id, deviceId: (typeof state !== 'undefined' && state.deviceId) || '', nama: u.nama || '', kelas: u.kelas || '', kategori: pilihan, pesan, sumber: 'survei', sesiId: opsi.sesiId || '' });
    } catch (e) { res = { ok: false, error: String((e && e.message) || e) }; }
    sedangKirim = false;
    if (!modal) return;
    if (res && res.ok) { tahapTerimaKasih(false); return; }
    const err = String((res && res.error) || '');
    // Batas 10 pesan/hari sudah tercapai (mis. siswa sudah banyak mengirim saran hari ini): jangan menahan nilainya.
    if (/Batas pengiriman hari ini/i.test(err)) { tahapTerimaKasih(true); return; }
    btn.classList.remove('memuat'); btn.querySelector('span').textContent = 'Kirim Feedback'; btn.disabled = false;
    galat.textContent = /Aksi tidak dikenal/i.test(err)
      ? 'Server belum diperbarui. Minta guru/pengembang memasang versi terbaru lalu coba lagi.'
      : (err || 'Feedback belum terkirim. Periksa koneksi lalu coba lagi.');
    galat.classList.remove('hidden');
    pasangKeluar(); // v43z493
  }

  // ------------------------------------------------------------ TAHAP 3 — pop up terima kasih
  function tahapTerimaKasih(batasHarian, otomatis) {
    if (!modal) return;
    setLangkah('nilai');
    hapusDraf(); // v43z494
    setJudul('Terima Kasih!', 'Feedback-mu sangat berarti bagi kami.');
    const body = modal.querySelector('.fb-body');
    body.innerHTML = `
      <div class="sr-sukses fb-sukses">
        <div class="sr-centang" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="none"/><path fill="none" d="M14 27l8 8 16-17"/></svg></div>
        <h3>${otomatis ? 'Terima kasih sudah melapor' : 'Terima kasih telah memberikan feedback'}, ${esc(namaDepan())}!</h3>
        <p>${batasHarian
          ? 'Batas pengiriman pesan hari ini sudah tercapai, jadi kamu boleh langsung melanjutkan.<br>Terima kasih atas masukan-masukan sebelumnya.'
          : (otomatis ? 'Kami mencatat bahwa kolom tulis tidak bisa diketik di perangkatmu, dan laporannya sudah diterima guru.' : 'Pesan, kesan, dan sarannya sudah terkirim dan akan kami baca dengan penuh perhatian.')}<br>Sekarang kamu bisa melihat nilaimu.</p>
        <div class="sr-aksi sr-aksi-tengah">
          <button type="button" class="sr-btn sr-kirim fb-nilai"><i class="fa-solid fa-chart-line" aria-hidden="true"></i><span>LIHAT NILAI</span></button>
        </div>
      </div>`;
    const b = body.querySelector('.fb-nilai');
    b.addEventListener('click', () => { b.disabled = true; lanjutNilai(); });
    setTimeout(() => { if (modal) b.focus(); }, 60);
  }

  // ------------------------------------------------------------ PINTU MASUK
  // Mengembalikan Promise yang selesai setelah siswa mengirim feedback dan menekan "LIHAT NILAI".
  function wajib(o) {
    return new Promise((resolve) => {
      opsi = o || {};
      sudahLapor = false; // v43z488
      if (modal) { try { modal.remove(); } catch (e) { /* abaikan */ } modal = null; }
      selesaiFn = resolve;
      bukaKerangka();
      tahapIntro();
      if (opsi.pratinjau) {
        const x = document.createElement('button');
        x.type = 'button'; x.className = 'sr-x'; x.setAttribute('aria-label', 'Tutup pratinjau'); x.textContent = '\u2715';
        x.onclick = lanjutNilai; modal.querySelector('.fb-head').appendChild(x);
      }
    });
  }

  // v43z440: jalan keluar bila pengiriman gagal; nilai tetap tertahan di server
  // v43z493: tombol TIDAK tampil sejak awal. Hanya muncul di layar isi bila siswa tampak macet
  // (pengiriman gagal, bantuan kolom ketik muncul, atau 60 detik tanpa satu ketikan pun), di bawah tombol Kirim.
  function pasangKeluar() {
    if (!modal || opsi.pratinjau || tahap !== 'form' || modal.querySelector('.fb-macet')) return;
    const p = document.createElement('div'); let yakin = false;
    p.className = 'fb-macet';
    p.innerHTML = '<p>Ada kendala? Segarkan dulu, tulisanmu tetap tersimpan.</p>'
      + '<button type="button" class="fb-segar"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i><span>Segarkan halaman</span></button>'
      + '<button type="button" class="fb-keluar">Keluar akun</button>';
    p.querySelector('.fb-segar').onclick = () => { simpanDraf(); location.reload(); };
    const b = p.querySelector('.fb-keluar');
    b.onclick = async () => {
      if (!yakin) { yakin = true; b.textContent = 'Ketuk lagi untuk keluar (nilai tetap tertahan)'; return; }
      b.disabled = true; selesaiFn = null; tutup();
      try { await Auth.logout(); } catch (e) { sessionStorage.removeItem('cbt_user'); location.reload(); }
    };
    modal.querySelector('.fb-body').appendChild(p);
  }

  // v43z494: draf feedback disimpan di tab ini saja, supaya tidak hilang saat halaman disegarkan
  const kunciDraf = () => 'fb_draf_' + (opsi.sesiId || '');
  function simpanDraf() {
    const ta = modal && modal.querySelector('.sr-ta'); if (!ta || opsi.pratinjau) return;
    try { sessionStorage.setItem(kunciDraf(), JSON.stringify({ k: pilihan, t: ta.value })); } catch (e) { /* abaikan */ }
  }
  function hapusDraf() { try { sessionStorage.removeItem(kunciDraf()); } catch (e) { /* abaikan */ } }
  function pulihkanDraf(body, ta) {
    if (opsi.pratinjau) return;
    try {
      const d = JSON.parse(sessionStorage.getItem(kunciDraf()) || 'null'); if (!d) return;
      ta.value = String(d.t || '');
      const t = d.k && body.querySelector('.sr-tile[data-k="' + d.k + '"]'); if (t) t.click();
    } catch (e) { /* abaikan */ }
  }

  // Portal guru: siswa yang belum mengisi feedback + tombol Bebaskan
  async function daftarBelum() {
    const res = await api('getFeedbackBelum', { guruId: state.user.id });
    if (!res || !res.ok) { toast((res && res.error) || 'Gagal memuat. Pastikan server sudah diperbarui.', 'error'); return; }
    const d = document.createElement('div'); d.className = 'sr-backdrop';
    d.innerHTML = `<div class="sr-card" role="dialog" aria-modal="true" aria-label="Belum mengisi survei atau feedback">
      <div class="sr-head"><div class="sr-head-t"><h2>Belum Mengisi Survei / Feedback</h2><p>Bebaskan agar siswa bisa melihat nilai tanpa mengisi.</p></div><button type="button" class="sr-x" aria-label="Tutup">\u2715</button></div>
      <div class="sr-body" style="max-height:60vh;overflow:auto">${res.data.length ? res.data.map((r) => `<div style="display:flex;gap:.6rem;align-items:center;justify-content:space-between;padding:.45rem 0;border-bottom:1px solid rgba(128,128,128,.25)"><span><b>${esc(r.nama)}</b> · ${esc(r.kelas)}<br><small>${esc(r.ujian)}${r.tahap ? ' · ' + esc(r.tahap) : ''}</small></span><button type="button" class="sr-btn sr-kirim" data-s="${esc(r.sesiId)}">Bebaskan</button></div>`).join('') : '<p>Tidak ada siswa yang tertahan.</p>'}</div></div>`;
    d.addEventListener('click', async (e) => {
      if (e.target === d || e.target.closest('.sr-x')) { d.remove(); return; }
      const b = e.target.closest('[data-s]'); if (!b) return;
      b.disabled = true;
      const r = await api('bebaskanFeedback', { guruId: state.user.id, sesiId: b.dataset.s });
      if (r && r.ok) b.parentElement.remove(); else { b.disabled = false; toast((r && r.error) || 'Belum berhasil.', 'error'); }
    });
    document.body.appendChild(d);
  }

  // Portal siswa: tagih feedback yang belum terkirim (server menyembunyikan nilainya sampai dikirim)
  async function tertunda(daftar, sesudah) {
    if (modal || !daftar || !daftar.length) return;
    const sesiId = daftar[0];
    await wajib({ sesiId });
    // v43z504: "LIHAT NILAI" harus membuka halaman nilai, bukan hanya kembali ke beranda (mis. setelah halaman disegarkan)
    let h = null;
    try { h = await api('getHasil', { sesiId, siswaId: state.user && state.user.id }); } catch (e) { h = null; }
    const ada = !!(h && h.ok && h.selesai), judul = (h && h.judulUjian) || 'Ujian';
    state.sesiId = sesiId; state.ujian = { id: '', judul };
    await ExamEngine.tampilkanHasil(ada ? h.nilai : undefined, ada ? h.lulus : undefined, judul); // gagal dimuat: fungsi ini mencoba lagi & memberi tahu siswa
    if (sesudah) sesudah();
  }
  // v43z441: siswa yang belum mengirim survei diarahkan kembali ke survei (muat ulang / ganti HP / dikumpulkan guru)
  const nanti = new Set(); let sedangLanjut = false;
  function tunda(sesiId) { nanti.add(String(sesiId)); }
  function lupakanTunda() { nanti.clear(); }
  async function tagih(data, sesudah) {
    const it = ((data && data.surveiTertunda) || []).find((x) => !nanti.has(String(x.sesiId)));
    if (!it) { tertunda(data && data.feedbackTertunda, sesudah); return; }
    const layar = document.getElementById('sw-screen'); // hanya saat siswa benar-benar berada di portal
    if (sedangLanjut || modal || !layar || layar.classList.contains('hidden')) return;
    const bukti = typeof BuktiTertunda !== 'undefined' ? BuktiTertunda.baca() : null; // unggah bukti dipulihkan alurnya sendiri
    if (bukti && String(bukti.userId) === String(state.user.id)) return;
    sedangLanjut = true;
    try {
      const ya = await Dialog.konfirmasi({ judul: 'Selesaikan Survei Dulu', pesan: 'Nilai **' + it.judul + '** tampil setelah kamu menyelesaikan survei dan feedback.', tipe: 'info', teksYa: 'Isi Survei', teksBatal: 'Nanti saja' });
      if (!ya) { data.surveiTertunda.forEach((x) => tunda(x.sesiId)); return; }
      state.sesiId = it.sesiId; state.ujian = { id: it.ujianId, judul: it.judul }; state.antiCurang = it.antiCurang !== false;
      await ExamEngine.tampilkanHasil(undefined, undefined, it.judul);
    } finally { sedangLanjut = false; }
  }
  function pratinjau() { if (!modal) wajib({ pratinjau: true }); }
  async function semua(aktif) {
    const ya = await Dialog.konfirmasi({ judul: aktif ? 'Aktifkan di Semua Ujian?' : 'Nonaktifkan di Semua Ujian?', tipe: 'warning', ikon: 'fa-comments', pesan: 'Feedback wajib setelah survei akan **' + (aktif ? 'diaktifkan' : 'dinonaktifkan') + '** pada semua ujian milik Anda.', teksYa: 'Ya, lanjutkan', teksBatal: 'Batal' });
    if (!ya) return;
    const res = await api('aturFeedbackSemua', { guruId: state.user.id, aktif: aktif ? '1' : '0' });
    if (!res || !res.ok) { toast((res && res.error) || 'Belum berhasil. Pastikan server sudah diperbarui.', 'error'); return; }
    const s = document.getElementById('ujian-survei-feedback'); if (s) s.value = aktif ? '1' : '0';
    try { Guru.muatDaftarUjian(); } catch (e) { /* abaikan */ }
    toast('Pengaturan diterapkan ke ' + res.jumlah + ' ujian.', 'success');
  }

  return { wajib, tertunda, tagih, tunda, lupakanTunda, pratinjau, semua, daftarBelum };
})();

/* v43z637: kembang api saat tombol feedback / Lihat Nilai diklik (hiasan saja, tidak menahan klik) */
(function () {
  const WARNA = ['#ffe45c', '#ff5c8a', '#5cf2ff', '#9dff7a', '#c99bff', '#ffa040'];
  function ledakan(x, y) {
    for (let i = 0; i < 36; i++) {
      const p = document.createElement('span');
      const sudut = (Math.PI * 2 * i) / 36, jauh = 60 + Math.random() * 90, w = WARNA[i % WARNA.length];
      p.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;width:8px;height:8px;border-radius:50%;pointer-events:none;z-index:2147483647;background:' + w + ';box-shadow:0 0 8px 2px ' + w;
      document.body.appendChild(p);
      const dx = Math.cos(sudut) * jauh, dy = Math.sin(sudut) * jauh;
      p.animate([
        { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 1 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)', opacity: 1, offset: 0.65 },
        { transform: 'translate(' + dx + 'px,' + (dy + 45) + 'px) scale(.2)', opacity: 0 }
      ], { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
      setTimeout(() => p.remove(), 1300);
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.fb-backdrop .sr-btn.fb-mulai, .fb-backdrop .sr-btn.fb-nilai, #sv-btn-lanjut, .fb-backdrop .sr-btn.fb-kirim:not(.belum), .ms-sim.ms-sim-on, #kumpul-btn-ya');
    if (!b || !b.animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    ledakan(x, y);
    setTimeout(() => ledakan(x - r.width * 0.3, y - 90), 180);
    setTimeout(() => ledakan(x + r.width * 0.3, y - 130), 360);
  }, true);
})();
