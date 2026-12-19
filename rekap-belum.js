/* ============================================================================
   REKAP NILAI > BELUM MENGERJAKAN + BLOKIR / BUKA BLOKIR MASSAL PER UJIAN  (v43z171)
   Portal Guru > Rekap Nilai.
   - Tombol "Belum Mengerjakan": jendela daftar siswa yang belum mengerjakan ujian yang dipilih
     di filter Rekap Nilai (nama, kelas, NISN, status akun, terakhir aktif) + tombol Blokir / Buka Blokir
     per siswa (alasan blokir tetap bisa ditulis).
   - Tombol "Blokir Semua yang Belum Ikut": blokir massal siswa yang belum mengikuti ujian terpilih.
   - Tombol "Buka Semua Blokir": buka blokir siswa yang belum mengikuti ujian terpilih.
   ATURAN
   * "Belum mengerjakan" = siswa SASARAN ujian itu yang belum punya sesi selesai.
     Sasaran = semua siswa bila ujian terbuka untuk semua kelas; bila token dikunci per kelas,
     hanya siswa di kelas yang diaktifkan (+ siswa terpilih/susulan). Siswa di luar sasaran TIDAK dihitung.
   * Siswa yang SEDANG mengerjakan tidak ikut diblokir massal (agar tidak terputus di tengah ujian).
   * Memakai aksi server getDaftarSiswa, getPemantauanUjian, getDaftarUjian, blokirSiswa.
     v43z177: ID ujian penyebab blokir disimpan di kolom server `blokir_ujian` (butuh deploy ulang cbt-api).
     Tanpa deploy, otomatis memakai penanda tak terlihat di teks alasan seperti sebelumnya (kompatibel dua arah).
   Dimuat SETELAH app.js.
   ============================================================================ */
(function () {
  'use strict';
  if (window.RekapBelum) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const enc = (s) => encodeURIComponent(String(s == null ? '' : s));
  const norm = (t) => String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' ');
  const kelasDari = (s) => (String(s.kelas == null ? '' : s.kelas).trim() || '-');
  const urutKelas = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const hurufAwal = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
  const inisial = (n) => { const p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
  const ago = (v) => { try { return v ? formatSudahBerapaLama(v) : ''; } catch (e) { return ''; } };
  const PARALEL = 4;
  // PENANDA blokir buatan jendela ini, MEMUAT ID UJIAN penyebabnya. Disimpan sebagai karakter tak terlihat
  // di AKHIR teks alasan (kolom alasan yang sudah ada, jadi server tidak perlu diubah):
  //   U+2063 + (ID ujian, UTF-8, 2 bit per karakter: U+200B U+200C U+200D U+2060) + U+2062
  // Tidak ada yang berupa spasi, jadi tidak terhapus oleh trim() di server. Blokir manual dari Data Siswa tidak
  // punya penanda. Penanda versi lama (tanpa ID ujian) = U+2063 U+2062 U+2063, diperlakukan seperti manual.
  const SIM = ['\u200B', '\u200C', '\u200D', '\u2060'];
  const RE_TANDA = /\u2063([\u200B\u200C\u200D\u2060]+)\u2062$/;
  const TANDA_LAMA = '\u2063\u2062\u2063';
  const enkode = (id) => {
    let o = ''; new TextEncoder().encode(String(id)).forEach(x => { o += SIM[(x >> 6) & 3] + SIM[(x >> 4) & 3] + SIM[(x >> 2) & 3] + SIM[x & 3]; });
    return '\u2063' + o + '\u2062';
  };
  const dekode = (a) => {
    const m = RE_TANDA.exec(String(a == null ? '' : a)); if (!m || m[1].length % 4) return null;
    const by = [];
    for (let i = 0; i < m[1].length; i += 4) { let v = 0; for (let j = 0; j < 4; j++) v = (v << 2) | SIM.indexOf(m[1][i + j]); by.push(v); }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(by)); } catch (e) { return null; }
  };
  // jenis: 'ujian' (dibuat jendela ini, ada ujianId) | 'manual' (Data Siswa / penanda lama)
  // Server baru mengirim kolom blokirUjian (bersih). Data lama / server lama: baca dari penanda tak terlihat di teks alasan.
  const infoBlokir = (s) => { const id = (s && s.blokirUjian) ? String(s.blokirUjian) : dekode(s && s.blokirAlasan); return id ? { jenis: 'ujian', ujianId: id } : { jenis: 'manual', ujianId: '' }; };
  // Menulis blokir: server baru -> kolom blokir_ujian (alasan tetap bersih); server lama -> penanda tak terlihat (perilaku sebelumnya).
  const kirimBlokir = (siswaId, alasan, ujianId) => M.serverBaru
    ? api('blokirSiswa', { siswaId, aktif: true, alasan: String(alasan).trim(), ujianId: String(ujianId) })
    : api('blokirSiswa', { siswaId, aktif: true, alasan: bertanda(alasan, ujianId) });
  const bersih = (a) => { a = String(a == null ? '' : a); const m = RE_TANDA.exec(a); if (m) return a.slice(0, m.index); return a.slice(-TANDA_LAMA.length) === TANDA_LAMA ? a.slice(0, -TANDA_LAMA.length) : a; };
  const bertanda = (teks, ujianId) => String(teks).trim() + enkode(ujianId);
  const judulUjian = (id) => (M.petaUjian && M.petaUjian.get(String(id))) || '';

  const M = {
    ujianId: '', ujian: null, judul: '', siswa: [], sesi: [], rows: [], infoSasaran: '',
    petaUjian: new Map(), serverBaru: false, dimuat: false, memuat: false, seq: 0, sibuk: false,
    kelas: '', saring: 'semua', cari: '', galat: '',
    sumber: 'rekap', ujianSiswa: '', daftarUjian: [], membuka: false   // v43z196: 'siswa' = dibuka dari Daftar Siswa (ujian dipilih di dalam pop up)
  };
  const idUjian = () => (modal && M.sumber === 'siswa') ? String(M.ujianSiswa || '') : String(($('pilih-ujian-rekap') || {}).value || '');
  let modal = null, sebelumFokus = null, tTunda = 0;

  // ---------------------------------------------------------------- data
  async function muatData() {
    const ujianId = idUjian();
    M.ujianId = ujianId;
    if (!ujianId) { M.dimuat = false; M.memuat = false; M.rows = []; M.galat = 'Pilih ujian terlebih dahulu.'; return false; }
    const seq = ++M.seq; M.memuat = true; M.galat = '';
    try {
      const guruId = (state && state.user) ? state.user.id : '';
      const [rs, rp, ru] = await Promise.all([
        api('getDaftarSiswa', { tanpaFoto: true }), api('getPemantauanUjian', { ujianId }), api('getDaftarUjian', { guruId })
      ]);
      if (seq !== M.seq) return false; // pilihan ujian berganti selagi memuat
      if (!rs || !rs.ok) throw new Error((rs && rs.error) || 'Gagal memuat daftar siswa.');
      M.serverBaru = !!(rs.data && rs.data.length && Object.prototype.hasOwnProperty.call(rs.data[0], 'blokirUjian')); // deteksi server dengan kolom blokir_ujian
      if (!rp || !rp.ok) throw new Error((rp && rp.error) || 'Gagal memuat status pengerjaan ujian.');
      const daftarUjian = (ru && ru.ok && Array.isArray(ru.data)) ? ru.data : ((state.guru && state.guru.ujianList) || []);
      M.ujian = daftarUjian.find(u => String(u.id) === String(ujianId)) || null;
      M.petaUjian = new Map(daftarUjian.map(u => [String(u.id), u.judul || '']));
      M.daftarUjian = daftarUjian;
      const opt = ($('pilih-ujian-rekap') || {}).selectedOptions;
      if (!M.ujian) throw new Error('Data ujian tidak ditemukan. Klik Segarkan lalu pilih ujian lagi.'); // tanpa data sasaran, jangan hitung/blokir apa pun
      M.judul = (M.ujian && M.ujian.judul) || (opt && opt[0] ? opt[0].textContent.trim() : 'Ujian terpilih');
      M.siswa = (rs.data || []).filter(s => !s.nonaktif); M.sesi = rp.data || [];   // akun nonaktif sementara tidak dihitung
      hitung(); M.dimuat = true; return true;
    } catch (e) {
      if (seq === M.seq) { M.galat = (e && e.message) || 'Gagal memuat data.'; M.dimuat = false; M.rows = []; }
      return false;
    } finally { if (seq === M.seq) M.memuat = false; }
  }

  // Menentukan siapa yang menjadi sasaran ujian dan status pengerjaannya.
  function hitung() {
    const u = M.ujian;
    const aktif = u ? kelasAktifUjian_(u) : null;         // null = semua kelas
    const status = new Map();                               // siswaId -> 'sudah' | 'sedang' | 'belum'
    // v43z195: sesi berstatus "berlangsung" HANYA dihitung "sedang mengerjakan" bila siswanya benar-benar aktif:
    // akun tidak diblokir, waktu pengerjaan belum habis, dan masih ada denyut (ping) dalam 10 menit terakhir.
    // Sesi yang menggantung (mis. login direset / akun diblokir / waktu habis) dihitung "belum" seperti biasa.
    const petaSiswa = new Map(M.siswa.map(x => [String(x.id), x]));
    const benarAktif = (se) => {
      const sw = petaSiswa.get(String(se.siswaId));
      if (!sw || sw.blokir) return false;
      if (se.sisaDetik !== null && se.sisaDetik !== undefined && Number(se.sisaDetik) <= 0) return false;
      const t = Date.parse(String(sw.lastPing || ''));
      return !isNaN(t) && (Date.now() - t) < 10 * 60 * 1000;
    };
    const PERINGKAT = { belum: 0, sedang: 1, sudah: 2 };
    M.sesi.forEach(s => {
      const id = String(s.siswaId);
      const st = s.status !== 'berlangsung' ? 'sudah' : (benarAktif(s) ? 'sedang' : 'belum');
      const lama = status.has(id) ? PERINGKAT[status.get(id)] : -1;
      if (PERINGKAT[st] > lama) status.set(id, st);
    });
    let terpilih = 0, dikecualikan = 0;
    const susulanBuka = !!u && typeof tokenSusulanBuka_ === 'function' && tokenSusulanBuka_(u);   // v43z302
    const rows = [];
    M.siswa.forEach(s => {
      const khusus = !!u && siswaTerdaftarKhusus_(u, s.id);
      const sasaran = aktif === null || aktif.indexOf(normKelas_(s.kelas)) >= 0 || khusus || susulanBuka;   // v43z302: susulan terbuka = semua siswa sasaran
      const st = status.get(String(s.id)) || 'belum';
      if (!sasaran && st === 'belum') return;               // di luar sasaran & tidak ikut: abaikan
      if (st === 'belum' && u && siswaDikecualikan_(u, s.id)) { dikecualikan++; return; }   // v43z284: dikecualikan guru = bukan sasaran (tidak tampil sebagai lalai & tidak ikut diblokir massal)
      if (khusus && aktif !== null && aktif.indexOf(normKelas_(s.kelas)) < 0) terpilih++;
      rows.push({ s, kelas: kelasDari(s), st, blokir: !!s.blokir });
    });
    rows.sort((a, b) => urutKelas(a.kelas, b.kelas) || String(a.s.nama || '').localeCompare(String(b.s.nama || ''), 'id'));
    M.rows = rows;
    if (aktif === null) M.infoSasaran = 'Semua kelas';
    else {
      let nama = []; try { const a = JSON.parse(u.token_kelas); if (Array.isArray(a)) nama = a.map(x => String(x).trim()).filter(Boolean); } catch (e) { }
      M.infoSasaran = nama.length ? 'Kelas ' + nama.join(', ') : 'Belum ada kelas yang diaktifkan';
      if (terpilih) M.infoSasaran += ' + ' + terpilih + ' siswa terpilih';
    }
    if (susulanBuka && aktif !== null) M.infoSasaran += ' + susulan terbuka (semua siswa aktif)';   // v43z302
    if (dikecualikan) M.infoSasaran += ' · ' + dikecualikan + ' dikecualikan (tidak dihitung)';   // v43z284
  }

  const lingkup = (kelas) => M.rows.filter(r => !kelas || r.kelas === kelas);
  const hitungRingkas = (kelas) => {
    const l = lingkup(kelas);
    const belum = l.filter(r => r.st !== 'sudah');
    return {
      sasaran: l.length, sudah: l.filter(r => r.st === 'sudah').length,
      sedang: l.filter(r => r.st === 'sedang').length, belumMulai: l.filter(r => r.st === 'belum').length,
      belum: belum.length, diblokir: belum.filter(r => r.blokir).length,
      targetBlokir: l.filter(r => r.st === 'belum' && !r.blokir),
      // dibuka massal: HANYA blokir buatan jendela ini yang penyebabnya ujian yang sedang dipilih
      targetBuka: belum.filter(r => r.blokir && infoBlokir(r.s).ujianId === String(M.ujianId)),
      manual: belum.filter(r => r.blokir && infoBlokir(r.s).jenis === 'manual'),
      lain: belum.filter(r => r.blokir && infoBlokir(r.s).jenis === 'ujian' && infoBlokir(r.s).ujianId !== String(M.ujianId))
    };
  };

  // ---------------------------------------------------------------- ringkasan di Rekap Nilai
  function pasangStrip() {
    const panel = document.querySelector('#tab-rekap > .panel');
    if (!panel || $('rb-strip')) return;
    const bar = panel.querySelector('.filter-bar') || panel.querySelector('#tabel-rekap');
    const el = document.createElement('div');
    el.id = 'rb-strip'; el.className = 'rb-strip';
    el.innerHTML = `
      <div class="rb-strip-info">
        <span class="rb-strip-ikon" aria-hidden="true"><i class="fa-solid fa-user-clock"></i></span>
        <div class="rb-strip-teks"><b>Siswa Belum Mengerjakan</b><small id="rb-ringkas" aria-live="polite">Memuat data peserta…</small></div>
      </div>
      <div class="rb-strip-aksi">
        <button type="button" class="rb-btn rb-ghost" data-rb="modal" title="Lihat daftar siswa yang belum mengerjakan ujian terpilih, lengkap dengan tombol blokir"><i class="fa-solid fa-list-check"></i> Belum Mengerjakan <span class="rb-pil" id="rb-pil">0</span></button>
        <button type="button" class="rb-btn rb-danger" data-rb="blokir" id="rb-btn-blokir" title="Blokir akun semua siswa yang belum mengikuti ujian terpilih (mengikuti Filter Kelas)"><i class="fa-solid fa-user-lock"></i> Blokir Semua yang Belum Ikut</button>
        <button type="button" class="rb-btn rb-ok" data-rb="buka" id="rb-btn-buka" title="Buka blokir semua siswa yang belum mengikuti ujian terpilih (mengikuti Filter Kelas)"><i class="fa-solid fa-lock-open"></i> Buka Semua Blokir</button>
      </div>`;
    if (bar) panel.insertBefore(el, bar); else panel.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rb]'); if (!b || b.disabled) return;
      const kelas = ($('kelas-rekap') || {}).value || '';
      if (b.dataset.rb === 'modal') RekapBelum.buka();
      else if (b.dataset.rb === 'blokir') RekapBelum.blokirSemua(kelas);
      else if (b.dataset.rb === 'buka') RekapBelum.bukaSemua(kelas);
    });
  }

  function gambarStrip() {
    const ring = $('rb-ringkas'), pil = $('rb-pil'), bb = $('rb-btn-blokir'), bo = $('rb-btn-buka');
    if (!ring) return;
    if (!M.dimuat) {
      ring.textContent = M.memuat ? 'Memuat data peserta…' : (M.galat || 'Pilih ujian untuk melihat siswa yang belum mengerjakan.');
      if (pil) pil.textContent = '0'; if (bb) bb.disabled = true; if (bo) bo.disabled = true; return;
    }
    const kelas = ($('kelas-rekap') || {}).value || '';
    const r = hitungRingkas(kelas);
    ring.innerHTML = `<strong>${esc(M.judul)}</strong> · ${esc(kelas ? 'Kelas ' + kelas : 'Semua kelas')}: <span class="rb-t-belum">${r.belumMulai} belum mulai</span>`
      + (r.sedang ? ` · <span class="rb-t-sedang">${r.sedang} sedang mengerjakan</span>` : '')
      + (r.diblokir ? ` · <span class="rb-t-blokir">${r.diblokir} diblokir</span>` : '');
    if (pil) pil.textContent = String(r.belum);
    if (bb) { bb.disabled = !r.targetBlokir.length; bb.title = 'Blokir ' + r.targetBlokir.length + ' siswa yang belum mulai mengerjakan' + (kelas ? ' (kelas ' + kelas + ')' : ''); }
    if (bo) { bo.disabled = !r.targetBuka.length; bo.title = 'Buka blokir ' + r.targetBuka.length + ' akun yang diblokir karena ujian ini' + (kelas ? ' (kelas ' + kelas + ')' : '') + ((r.manual.length + r.lain.length) ? '. ' + (r.manual.length + r.lain.length) + ' akun diblokir manual / karena ujian lain tidak ikut dibuka' : ''); }
  }

  function segarkanRingkasan(segera) {
    clearTimeout(tTunda);
    tTunda = setTimeout(async () => {
      pasangStrip();
      if (!$('rb-strip')) return;
      M.memuat = true; gambarStrip();
      await muatData(); gambarStrip();
      if (modal && !M.sibuk) gambarModal();
    }, segera ? 0 : 350);
  }

  // ---------------------------------------------------------------- jendela daftar
  function bangunModal() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'rb-modal'; modal.className = 'rb-backdrop';
    modal.innerHTML = `
      <div class="rb-kartu" role="dialog" aria-modal="true" aria-labelledby="rb-judul">
        <header class="rb-kepala">
          <span class="rb-medali" aria-hidden="true"><i class="fa-solid fa-user-clock"></i></span>
          <div class="rb-kepala-teks">
            <h3 id="rb-judul">Belum Mengerjakan</h3>
            <p class="rb-sub" id="rb-sub"></p>
          </div>
          <button type="button" class="rb-tutup" data-rb="tutup" aria-label="Tutup" title="Tutup (Esc)"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="rb-badan">
          <div class="rb-statistik" id="rb-statistik"></div>
          <div class="rb-alat">
            <label class="rb-ujian-baris" id="rb-ujian-baris" hidden><span><i class="fa-solid fa-file-pen"></i> Ujian</span><select id="rb-ujian" aria-label="Pilih ujian"></select></label>
            <label class="rb-cari"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="rb-cari" placeholder="Cari nama siswa…" autocomplete="off"></label>
            <select id="rb-kelas" aria-label="Filter kelas"></select>
            <div class="rb-seg" id="rb-seg" role="group" aria-label="Filter status akun">
              <button type="button" data-saring="semua" class="on">Semua</button>
              <button type="button" data-saring="aman">Belum diblokir</button>
              <button type="button" data-saring="blokir">Diblokir</button>
            </div>
            <button type="button" class="rb-btn rb-ghost rb-kecil" data-rb="segarkan" id="rb-segarkan" title="Ambil data terbaru"><i class="fa-solid fa-rotate"></i> Segarkan</button>
          </div>
          <div class="rb-massal">
            <button type="button" class="rb-ka rb-ka-blokir" data-rb="blokir-semua" id="rb-f-blokir">
              <span class="rb-ka-ikon"><i class="fa-solid fa-user-lock"></i></span>
              <span class="rb-ka-teks"><b>Blokir Semua yang Belum Mengerjakan</b><small></small></span>
              <i class="fa-solid fa-chevron-right rb-ka-panah" aria-hidden="true"></i>
            </button>
            <button type="button" class="rb-ka rb-ka-buka" data-rb="buka-semua" id="rb-f-buka">
              <span class="rb-ka-ikon"><i class="fa-solid fa-lock-open"></i></span>
              <span class="rb-ka-teks"><b>Buka Semua Blokir</b><small></small></span>
              <i class="fa-solid fa-chevron-right rb-ka-panah" aria-hidden="true"></i>
            </button>
          </div>
          <p class="rb-catatan" id="rb-kaki-info"></p>
          <div class="rb-pemisah" aria-hidden="true"><i></i></div>
          <div class="rb-daftar" id="rb-daftar"></div>
        </div>
      </div>`;
    document.body.appendChild(modal);

    let mulaiDiLatar = false;
    modal.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && mulaiDiLatar) { RekapBelum.tutup(); return; }
      const seg = e.target.closest('[data-saring]');
      if (seg) { M.saring = seg.dataset.saring; gambarModal(); return; }
      const b = e.target.closest('[data-rb]'); if (!b || b.disabled) return;
      const a = b.dataset.rb;
      if (a === 'tutup') RekapBelum.tutup();
      else if (a === 'segarkan') RekapBelum.segarkan(b);
      else if (a === 'blokir-semua') RekapBelum.blokirSemua(M.kelas);
      else if (a === 'buka-semua') RekapBelum.bukaSemua(M.kelas);
      else if (a === 'blokir') RekapBelum.blokirSatu(b.dataset.id);
      else if (a === 'buka') RekapBelum.bukaSatu(b.dataset.id);
    });
    $('rb-cari').addEventListener('input', (e) => { M.cari = e.target.value; gambarDaftar(); });
    $('rb-kelas').addEventListener('change', (e) => { M.kelas = e.target.value; gambarModal(); });
    $('rb-ujian').addEventListener('change', (e) => { M.ujianSiswa = e.target.value; RekapBelum.segarkan(); });
  }

  const onKey = (e) => {
    if (e.key !== 'Escape' || !modal) return;
    if ((typeof Dialog !== 'undefined' && Dialog._aktif) || M.sibuk) return;
    e.preventDefault(); RekapBelum.tutup();
  };

  function gambarModal() {
    if (!modal) return;
    const r = hitungRingkas(M.kelas);
    const lbl = M.kelas ? 'kelas ' + M.kelas : 'semua kelas';
    $('rb-sub').innerHTML = M.dimuat
      ? `<span class="rb-pilsub rb-pilsub-ujian"><i class="fa-solid fa-file-pen"></i>${esc(M.judul)}</span>`
        + `<span class="rb-pilsub"><i class="fa-solid fa-people-group"></i>${esc(M.infoSasaran)}</span>`
        + `<span class="rb-pilsub"><i class="fa-solid fa-users"></i>${r.sasaran} siswa sasaran</span>`
      : `<span class="rb-pilsub">${esc(M.memuat ? 'Memuat data…' : (idUjian() ? (M.galat || 'Data belum dimuat.') : 'Belum ada ujian yang dipilih'))}</span>`;
    // opsi kelas dari siswa sasaran (bukan hanya yang sudah selesai)
    const sel = $('rb-kelas');
    const daftarKelas = [...new Set(M.rows.map(x => x.kelas))].sort(urutKelas);
    if (M.kelas && daftarKelas.indexOf(M.kelas) < 0) M.kelas = '';
    sel.innerHTML = '<option value="">Semua Kelas</option>' + daftarKelas.map(k => `<option value="${esc(k)}"${k === M.kelas ? ' selected' : ''}>Kelas ${esc(k)}</option>`).join('');
    modal.querySelectorAll('#rb-seg button').forEach(b => b.classList.toggle('on', b.dataset.saring === M.saring));

    $('rb-statistik').innerHTML = [
      ['belum', 'fa-user-clock', r.belum, 'Belum mengerjakan'],
      ['sudah', 'fa-circle-check', r.sudah, 'Sudah mengerjakan'],
      ['sedang', 'fa-pen-to-square', r.sedang, 'Sedang mengerjakan'],
      ['blokir', 'fa-ban', r.diblokir, 'Akun diblokir']
    ].map(t => `<div class="rb-stat rb-s-${t[0]}"><i class="fa-solid ${t[1]}"></i><b>${t[2]}</b><span>${t[3]}</span></div>`).join('');

    const lain = r.manual.length + r.lain.length;
    $('rb-kaki-info').innerHTML = (M.dimuat && lain)
      ? `<i class="fa-solid fa-circle-info"></i> <span><strong>${lain}</strong> akun diblokir manual / karena ujian lain tidak ikut dibuka massal; buka satu per satu bila perlu.</span>` : '';
    const fb = $('rb-f-blokir'), fo = $('rb-f-buka');
    fb.disabled = !r.targetBlokir.length; fo.disabled = !r.targetBuka.length;
    fb.querySelector('small').textContent = r.targetBlokir.length + ' akun · ' + lbl;
    fo.querySelector('small').textContent = r.targetBuka.length + ' akun' + (lain ? ' (+' + lain + ' blokir lain tetap)' : '') + ' · ' + lbl;
    gambarDaftar();
  }

  function gambarDaftar() {
    const cont = $('rb-daftar'); if (!cont) return;
    if (!M.dimuat && !M.memuat && !idUjian()) { cont.innerHTML = '<div class="rb-kosong rb-pilih"><i class="fa-solid fa-file-circle-question"></i><b>Pilih ujian terlebih dahulu</b><p>Pilih salah satu ujian pada kolom <strong>Ujian</strong> di atas untuk melihat siswa yang belum mengerjakannya.</p></div>'; return; }
    if (!M.dimuat) { cont.innerHTML = `<div class="rb-kosong"><i class="fa-solid ${M.memuat ? 'fa-spinner fa-spin' : 'fa-triangle-exclamation'}"></i><p>${esc(M.memuat ? 'Memuat data…' : (M.galat || 'Data belum dimuat.'))}</p></div>`; return; }
    const q = norm(M.cari);
    const data = M.rows.filter(r => r.st !== 'sudah' && (!M.kelas || r.kelas === M.kelas) && (!q || norm(r.s.nama).indexOf(q) >= 0)
      && (M.saring === 'semua' || (M.saring === 'blokir' ? r.blokir : !r.blokir)));
    if (!data.length) {
      const semuaSudah = !M.rows.some(r => r.st !== 'sudah' && (!M.kelas || r.kelas === M.kelas));
      cont.innerHTML = `<div class="rb-kosong ${semuaSudah ? 'rb-sukses' : ''}"><i class="fa-solid ${semuaSudah ? 'fa-champagne-glasses' : 'fa-filter-circle-xmark'}"></i><p>${semuaSudah ? 'Semua siswa sasaran sudah mengerjakan ujian ini.' : 'Tidak ada siswa yang cocok dengan filter ini.'}</p></div>`;
      return;
    }
    cont.innerHTML = data.map((r, i) => {
      const s = r.s;
      const meta = [`<span class="rb-kls">Kelas ${esc(r.kelas)}</span>`];
      if (s.nisn) meta.push('NISN ' + esc(s.nisn));
      if (s.username) meta.push('<i class="fa-regular fa-user"></i> ' + esc(s.username));
      meta.push(s.lastPing ? '<i class="fa-regular fa-clock"></i> Aktif ' + esc(ago(s.lastPing)) : 'Belum pernah login');
      const stUjian = r.st === 'sedang'
        ? '<span class="rb-badge rb-b-sedang"><i class="fa-solid fa-pen-to-square"></i> Sedang mengerjakan</span>'
        : '<span class="rb-badge rb-b-belum"><i class="fa-solid fa-hourglass-start"></i> Belum mulai</span>';
      const stAkun = r.blokir
        ? `<span class="rb-badge rb-b-blokir ab-pemicu" role="button" tabindex="0" aria-label="Lihat alasan blokir ${esc(s.nama)}" data-ab-alasan="${enc(bersih(s.blokirAlasan))}" data-ab-sejak="${enc(s.blokirSejak ? ago(s.blokirSejak) : '')}"><i class="fa-solid fa-ban"></i> Diblokir</span>`
        : '';
      const alasanTeks = bersih(s.blokirAlasan).trim();
      const alasan = (r.blokir && alasanTeks) ? `<div class="rb-alasan" title="${esc(alasanTeks)}"><i class="fa-solid fa-circle-info"></i><span>${esc(alasanTeks)}</span></div>` : '';
      const ib = infoBlokir(s);
      const asal = !r.blokir ? '' : (ib.jenis === 'manual'
        ? '<span class="rb-badge rb-b-manual" title="Diblokir manual dari Data Siswa: tidak ikut terbuka oleh Buka Semua Blokir"><i class="fa-solid fa-hand"></i> Manual</span>'
        : (ib.ujianId === String(M.ujianId)
          ? '<span class="rb-badge rb-b-asal" title="Diblokir karena belum mengikuti ujian ini: ikut terbuka oleh Buka Semua Blokir"><i class="fa-solid fa-user-clock"></i> Karena ujian ini</span>'
          : `<span class="rb-badge rb-b-lain" title="Diblokir karena ujian lain${judulUjian(ib.ujianId) ? ': ' + esc(judulUjian(ib.ujianId)) : ''}. Tidak ikut terbuka oleh Buka Semua Blokir pada ujian ini."><i class="fa-solid fa-link"></i> Ujian lain${judulUjian(ib.ujianId) ? ': ' + esc(judulUjian(ib.ujianId)) : ''}</span>`));
      const aksi = r.st === 'sedang'
        ? '<button type="button" class="rb-btn rb-ghost rb-kecil" disabled title="Siswa sedang mengerjakan ujian ini. Tunggu selesai atau gunakan Pemantauan Ujian."><i class="fa-solid fa-lock"></i> Sedang ujian</button>'
        : (r.blokir
          ? `<button type="button" class="rb-btn rb-ok rb-kecil" data-rb="buka" data-id="${esc(s.id)}"><i class="fa-solid fa-lock-open"></i> Buka Blokir</button>`
          : `<button type="button" class="rb-btn rb-danger rb-kecil" data-rb="blokir" data-id="${esc(s.id)}"><i class="fa-solid fa-user-lock"></i> Blokir Akun</button>`);
      return `<div class="rb-baris${r.blokir ? ' rb-diblokir' : ''}">
        <span class="rb-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
        <span class="rb-avatar" aria-hidden="true">${esc(hurufAwal(s.nama))}</span>
        <div class="rb-info">
          <b class="rb-nama" title="${esc(s.nama)}">${esc(s.nama)}</b>
          <div class="rb-meta">${meta.join('<span class="rb-sep">•</span>')}</div>${alasan}
        </div>
        <div class="rb-status">${stUjian}${stAkun}${asal}</div>
        <div class="rb-aksi">${aksi}</div>
      </div>`;
    }).join('');
  }

  // ---------------------------------------------------------------- proses massal (dengan kemajuan)
  function tampilProses(judul) {
    const el = document.createElement('div');
    el.className = 'rb-backdrop rb-proses';
    el.innerHTML = `<div class="rb-kartu rb-kartu-kecil" role="status" aria-live="polite">
      <span class="rb-medali"><i class="fa-solid fa-gear fa-spin"></i></span>
      <h3>${esc(judul)}</h3><p class="rb-sub" id="rb-p-teks">Mohon tunggu…</p>
      <div class="rb-bar"><i id="rb-p-bar" style="width:0%"></i></div></div>`;
    document.body.appendChild(el);
    return {
      set(n, total) { const t = el.querySelector('#rb-p-teks'), b = el.querySelector('#rb-p-bar'); if (t) t.textContent = n + ' dari ' + total + ' akun'; if (b) b.style.width = Math.round(n / Math.max(total, 1) * 100) + '%'; },
      tutup() { el.remove(); }
    };
  }
  async function antre(daftar, kerja, judul) {
    const p = tampilProses(judul); let i = 0, selesai = 0; const gagal = [];
    p.set(0, daftar.length);
    const pekerja = async () => {
      while (i < daftar.length) {
        const r = daftar[i++];
        try { const res = await kerja(r); if (!res || !res.ok) gagal.push({ r, err: (res && res.error) || 'Gagal' }); }
        catch (e) { gagal.push({ r, err: (e && e.message) || String(e) }); }
        selesai++; p.set(selesai, daftar.length);
      }
    };
    try { await Promise.all(Array.from({ length: Math.min(PARALEL, daftar.length) }, pekerja)); }
    finally { p.tutup(); }
    return { berhasil: daftar.length - gagal.length, gagal };
  }
  async function laporGagal(gagal, kata) {
    if (!gagal.length) return;
    await Dialog.info({
      judul: 'Sebagian Gagal ' + kata, tipe: 'warning',
      pesan: `**${gagal.length} akun** gagal diproses. Coba lagi dengan menekan tombolnya sekali lagi.`,
      daftar: gagal.slice(0, 15).map(g => `${g.r.s.nama} (${g.r.kelas}) — ${g.err}`)
    });
  }
  async function sesudahAksi() {
    await muatData();
    gambarStrip();
    if (modal) gambarModal();
  }

  // v43z196: di mode Daftar Siswa ujian dipilih langsung di pop up.
  // v43z197: TIDAK lagi memilihkan ujian pertama secara otomatis. Bawaan hanya ujian yang sudah dipilih pengguna
  // (pilihan sebelumnya di pop up ini atau ujian yang terpilih di Rekap Nilai); bila belum ada, pengguna diminta memilih.
  async function muatDaftarUjian() {
    const cadangan = (state && state.guru && state.guru.ujianList) || [];
    try {
      const ru = await api('getDaftarUjian', { guruId: (state && state.user) ? state.user.id : '' });
      M.daftarUjian = (ru && ru.ok && Array.isArray(ru.data)) ? ru.data : cadangan;
    } catch (e) { M.daftarUjian = cadangan; }
    return M.daftarUjian;
  }
  async function siapkanUjianSiswa() {
    const baris = $('rb-ujian-baris'), sel = $('rb-ujian'); if (!baris || !sel) return;
    baris.hidden = false;
    await muatDaftarUjian();
    const ada = (id) => !!id && M.daftarUjian.some(u => String(u.id) === String(id));
    const rekapId = ($('pilih-ujian-rekap') || {}).value || '';
    if (!ada(M.ujianSiswa)) M.ujianSiswa = ada(rekapId) ? String(rekapId) : '';
    sel.innerHTML = '<option value="">Pilih ujian…</option>'
      + M.daftarUjian.map(u => `<option value="${esc(u.id)}"${String(u.id) === String(M.ujianSiswa) ? ' selected' : ''}>${esc(u.judul || u.id)}</option>`).join('');
  }

  // v43z197: pop up peringatan "Pilih ujian terlebih dahulu".
  // mode 'siswa' : berisi pilihan ujian; hasilnya (ID ujian) dikembalikan bila pengguna menekan Lanjutkan, null bila batal.
  // mode 'rekap' : ujian dipilih di kolom Pilih ujian halaman Rekap Nilai; pop up hanya memberi tahu lalu menyorot kolom itu.
  function peringatanPilihUjian(mode) {
    return new Promise((resolve) => {
      const bisaPilih = mode === 'siswa';
      const el = document.createElement('div');
      el.className = 'rb-backdrop rb-peringatan';
      el.innerHTML = `<div class="rb-kartu rb-notif" role="alertdialog" aria-modal="true" aria-labelledby="rb-n-judul" aria-describedby="rb-n-pesan">
        <span class="rb-medali rb-medali-peringatan" aria-hidden="true"><i class="fa-solid fa-file-circle-question"></i></span>
        <h3 id="rb-n-judul">Pilih Ujian Terlebih Dahulu</h3>
        <p class="rb-n-pesan" id="rb-n-pesan">${bisaPilih
          ? 'Daftar siswa yang belum mengerjakan ditampilkan <strong>per ujian</strong>. Pilih ujiannya dahulu agar datanya bisa dimuat.'
          : 'Daftar siswa yang belum mengerjakan ditampilkan <strong>per ujian</strong>. Pilih ujian pada kolom <strong>Pilih ujian</strong> di halaman Rekap Nilai, lalu tekan tombol ini lagi.'}</p>
        ${bisaPilih ? '<label class="rb-n-pilih"><span><i class="fa-solid fa-file-pen"></i> Ujian</span><select id="rb-n-ujian" aria-label="Pilih ujian"><option value="">Memuat daftar ujian…</option></select></label><p class="rb-n-galat" id="rb-n-galat" role="alert" hidden></p>' : ''}
        <div class="rb-n-aksi">
          ${bisaPilih
            ? '<button type="button" class="rb-btn rb-ghost" data-n="batal">Batal</button><button type="button" class="rb-btn rb-navy" data-n="lanjut" disabled><i class="fa-solid fa-arrow-right"></i> Lanjutkan</button>'
            : '<button type="button" class="rb-btn rb-navy" data-n="batal"><i class="fa-solid fa-check"></i> Mengerti</button>'}
        </div>
      </div>`;
      document.body.appendChild(el);
      const sel = el.querySelector('#rb-n-ujian'), lanjut = el.querySelector('[data-n="lanjut"]'), galat = el.querySelector('#rb-n-galat');
      let selesai = false;
      const tutup = (hasil) => {
        if (selesai) return; selesai = true;
        document.removeEventListener('keydown', tombol, true);
        el.classList.add('keluar'); setTimeout(() => el.remove(), 170);
        resolve(hasil);
      };
      const tombol = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(null); }
        else if (e.key === 'Enter' && sel && sel.value && e.target !== el.querySelector('[data-n="batal"]')) { e.preventDefault(); tutup(sel.value); }
      };
      document.addEventListener('keydown', tombol, true);
      let mulaiDiLatar = false;
      el.addEventListener('mousedown', (e) => { mulaiDiLatar = e.target === el; });
      el.addEventListener('click', (e) => {
        if (e.target === el && mulaiDiLatar) { tutup(null); return; }
        const b = e.target.closest('[data-n]'); if (!b || b.disabled) return;
        tutup(b.dataset.n === 'lanjut' && sel ? sel.value : null);
      });
      if (sel) {
        sel.addEventListener('change', () => { lanjut.disabled = !sel.value; if (sel.value) galat.hidden = true; });
        muatDaftarUjian().then((daftar) => {
          if (selesai) return;
          if (!daftar.length) { sel.innerHTML = '<option value="">Belum ada ujian</option>'; galat.textContent = 'Belum ada ujian yang bisa dipilih. Buat ujian terlebih dahulu.'; galat.hidden = false; return; }
          sel.innerHTML = '<option value="">Pilih ujian…</option>' + daftar.map(u => `<option value="${esc(u.id)}">${esc(u.judul || u.id)}</option>`).join('');
          sel.focus({ preventScroll: true });
        });
      }
      const fokus = sel || el.querySelector('[data-n="batal"]');
      if (fokus) fokus.focus({ preventScroll: true });
    });
  }
  // sorot kolom "Pilih ujian" di Rekap Nilai agar pengguna langsung tahu harus memilih di mana
  function sorotPilihUjianRekap() {
    const sel = $('pilih-ujian-rekap'); if (!sel) return;
    try { sel.scrollIntoView({ block: 'center', behavior: 'smooth' }); sel.focus({ preventScroll: true }); } catch (e) { }
    sel.classList.remove('rb-sorot'); void sel.offsetWidth; sel.classList.add('rb-sorot');
    setTimeout(() => sel.classList.remove('rb-sorot'), 3400);
  }

  // ---------------------------------------------------------------- API publik
  const RekapBelum = {
    async buka(sumber) {
      if (modal || M.membuka) return;   // klik ganda / pop up sudah terbuka
      M.membuka = true;
      try { await RekapBelum._buka(sumber); } finally { M.membuka = false; }
    },
    async _buka(sumber) {
      M.sumber = sumber === 'siswa' ? 'siswa' : 'rekap';
      sebelumFokus = document.activeElement;
      // v43z197: belum ada ujian yang dipilih -> pop up peringatan dahulu (tidak langsung membuka daftar)
      const rekapId = ($('pilih-ujian-rekap') || {}).value || '';
      if (M.sumber === 'siswa') {
        if (!M.ujianSiswa && !rekapId) {
          const pilih = await peringatanPilihUjian('siswa');
          if (!pilih) { M.sumber = 'rekap'; return; }
          M.ujianSiswa = String(pilih);
        }
      } else if (!rekapId) {
        await peringatanPilihUjian('rekap'); M.sumber = 'rekap'; sorotPilihUjianRekap(); return;
      }
      pasangStrip(); bangunModal();
      M.kelas = (M.sumber === 'siswa' ? ($('filter-kelas-siswa') || {}) : ($('kelas-rekap') || {})).value || ''; M.saring = 'semua'; M.cari = '';
      const c = $('rb-cari'); if (c) c.value = '';
      modal.classList.remove('keluar'); modal.classList.add('on');
      document.body.classList.add('rb-kunci');
      document.addEventListener('keydown', onKey, true);
      M.memuat = true; gambarModal();
      if (M.sumber === 'siswa') { await siapkanUjianSiswa(); if (!modal) return; }
      await muatData(); gambarStrip(); gambarModal();
      const t = modal.querySelector('.rb-tutup'); if (t) t.focus({ preventScroll: true });
    },
    tutup() {
      if (!modal || M.sibuk) return;
      document.removeEventListener('keydown', onKey, true);
      document.body.classList.remove('rb-kunci');
      const m = modal; modal = null;
      const dariSiswa = M.sumber === 'siswa'; M.sumber = 'rekap';
      if (dariSiswa) { try { Guru.muatDaftarSiswa(); } catch (e) { } segarkanRingkasan(true); }   // tabel Daftar Siswa & ringkasan Rekap kembali sesuai
      m.classList.add('keluar'); setTimeout(() => m.remove(), 170);
      try { if (sebelumFokus && document.contains(sebelumFokus)) sebelumFokus.focus({ preventScroll: true }); } catch (e) { }
    },
    async segarkan(btn) {
      if (btn) { btn.classList.add('sedang'); btn.disabled = true; }
      M.memuat = true; gambarStrip(); if (modal) gambarModal();
      await muatData(); gambarStrip(); if (modal) gambarModal();
      if (btn) { btn.classList.remove('sedang'); btn.disabled = false; }
    },
    segarkanRingkasan,

    // --- satu siswa ---
    async blokirSatu(id) {
      if (M.sibuk) return;
      const r = M.rows.find(x => String(x.s.id) === String(id)); if (!r) return;
      const uid = M.ujianId;   // ujian penyebab blokir, dicatat di penanda
      const bawaan = 'Tidak mengikuti ujian ' + M.judul;
      const alasan = await Dialog.input({
        judul: 'Blokir Akun Siswa', tipe: 'danger', ikon: 'fa-user-lock',
        pesan: `Akun **${r.s.nama}** tidak akan bisa mengikuti ujian selama diblokir. Teman sekelasnya tetap bisa mengerjakan.`,
        rincian: [['Siswa', r.s.nama], ['Kelas', r.kelas], ['Ujian', M.judul]],
        label: 'Alasan blokir (pilih salah satu atau ketik sendiri — tampil di pop up siswa)',
        nilai: bawaan, multiline: true, wajib: true, pesanWajib: 'Alasan blokir wajib diisi.', maksimal: 500,
        chips: [bawaan, 'Tidak hadir pada hari pelaksanaan ujian', 'Tidak login selama masa ujian', 'Tidak serius mengerjakan soal ujian'],
        teksYa: 'Blokir Akun'
      });
      if (alasan === null) return;
      M.sibuk = true;
      try {
        const res = await kirimBlokir(r.s.id, alasan, uid);
        if (res && res.ok) toast(`Akun ${r.s.nama} diblokir.`, 'success'); else toast('Gagal memblokir: ' + ((res && res.error) || ''), 'error');
      } finally { M.sibuk = false; }
      await sesudahAksi();
    },
    async bukaSatu(id) {
      if (M.sibuk) return;
      const r = M.rows.find(x => String(x.s.id) === String(id)); if (!r) return;
      if (!(await Dialog.konfirmasi({
        judul: 'Buka Blokir Akun?', tipe: 'success', ikon: 'fa-lock-open',
        pesan: `Blokir akun **${r.s.nama}** akan dibuka. Siswa ini bisa mengikuti ujian lagi.`,
        rincian: [['Siswa', r.s.nama], ['Kelas', r.kelas], ['Alasan blokir', bersih(r.s.blokirAlasan)], ['Jenis blokir', (() => { const ib = infoBlokir(r.s); return ib.jenis === 'manual' ? 'Manual (Data Siswa)' : 'Karena belum mengikuti ' + (judulUjian(ib.ujianId) || 'ujian lain'); })()], ['Diblokir', r.s.blokirSejak ? ago(r.s.blokirSejak) : '']],
        teksYa: 'Ya, Buka Blokir'
      }))) return;
      M.sibuk = true;
      try {
        const res = await api('blokirSiswa', { siswaId: r.s.id, aktif: false });
        if (res && res.ok) toast(`Blokir akun ${r.s.nama} dibuka.`, 'success'); else toast('Gagal membuka blokir: ' + ((res && res.error) || ''), 'error');
      } finally { M.sibuk = false; }
      await sesudahAksi();
    },

    // --- massal ---
    async blokirSemua(kelas) {
      if (M.sibuk) return; kelas = kelas || '';
      M.sibuk = true;
      try {
        await muatData();
        if (!M.dimuat) { toast('Gagal memuat data: ' + M.galat, 'error'); return; }
        const uid = M.ujianId;   // ujian penyebab blokir, dicatat di penanda
        const rg = hitungRingkas(kelas), target = rg.targetBlokir;
        const lbl = kelas ? 'kelas ' + kelas : 'semua kelas';
        if (!target.length) {
          await Dialog.info({ judul: 'Tidak Ada yang Diblokir', tipe: 'info', pesan: `Di **${lbl}** tidak ada siswa (yang belum diblokir) yang belum mulai mengerjakan **${M.judul}**.` + (rg.sedang ? `\n\n${rg.sedang} siswa yang sedang mengerjakan tidak ikut diblokir.` : '') });
          return;
        }
        const bawaan = 'Tidak mengikuti ujian ' + M.judul;
        const alasan = await Dialog.input({
          judul: 'Blokir Siswa yang Belum Ikut Ujian?', tipe: 'danger', ikon: 'fa-user-lock',
          pesan: `**${target.length} siswa** di ${lbl} belum mengikuti ujian **${M.judul}**. Akun mereka akan diblokir dan tidak bisa mengikuti ujian apa pun sampai blokirnya dibuka.` + (rg.sedang ? `\n\n${rg.sedang} siswa yang sedang mengerjakan tidak ikut diblokir.` : ''),
          daftar: target.map(r => `${r.s.nama} (${r.kelas})`),
          label: 'Alasan blokir (pilih salah satu atau ketik sendiri — tampil di pop up siswa)',
          nilai: bawaan, multiline: true, wajib: true, pesanWajib: 'Alasan blokir wajib diisi.', maksimal: 500,
          chips: [bawaan, 'Tidak hadir pada hari pelaksanaan ujian', 'Tidak login selama masa ujian', 'Tidak mengikuti ujian yang dijadwalkan'],
          teksYa: `Blokir ${target.length} Akun`
        });
        if (alasan === null) return;
        const hasil = await antre(target, (r) => kirimBlokir(r.s.id, alasan, uid), 'Memblokir akun siswa…');
        if (hasil.berhasil) toast(`${hasil.berhasil} akun siswa diblokir.`, 'success');
        await laporGagal(hasil.gagal, 'Diblokir');
      } finally { M.sibuk = false; }
      await sesudahAksi();
    },

    async bukaSemua(kelas) {
      if (M.sibuk) return; kelas = kelas || '';
      M.sibuk = true;
      try {
        await muatData();
        if (!M.dimuat) { toast('Gagal memuat data: ' + M.galat, 'error'); return; }
        const rg = hitungRingkas(kelas), target = rg.targetBuka;
        const tidak = rg.manual.length + rg.lain.length;
        const lbl = kelas ? 'kelas ' + kelas : 'semua kelas';
        const rinci = [rg.manual.length ? `${rg.manual.length} diblokir manual` : '', rg.lain.length ? `${rg.lain.length} diblokir karena ujian lain` : ''].filter(Boolean).join(', ');
        const ketTidak = tidak ? `**${tidak} akun** tidak ikut dibuka (${rinci}). Anda tetap bisa membukanya satu per satu lewat tombol Buka Blokir di barisnya.` : '';
        if (!target.length) {
          await Dialog.info({ judul: 'Tidak Ada Blokir untuk Dibuka', tipe: 'info', pesan: `Di **${lbl}** tidak ada akun yang diblokir karena belum mengikuti ujian **${M.judul}**.` + (ketTidak ? '\n\n' + ketTidak : '') });
          return;
        }
        if (!(await Dialog.konfirmasi({
          judul: 'Buka Semua Blokir?', tipe: 'success', ikon: 'fa-lock-open',
          pesan: `**${target.length} akun** akan dibuka` + (tidak ? `, **${tidak} akun** tidak ikut dibuka (${rinci}).` : '.') + `\n\nBerlaku untuk ${lbl}. Hanya akun yang diblokir karena belum mengikuti **${M.judul}** yang dibuka.` + (tidak ? '\nAkun lainnya bisa dibuka satu per satu.' : ''),
          rincian: [['Akan dibuka', target.length + ' akun'], ['Tidak ikut dibuka', tidak + ' akun']],
          daftar: target.map(r => `${r.s.nama} (${r.kelas})` + (bersih(r.s.blokirAlasan).trim() ? ' — ' + bersih(r.s.blokirAlasan).trim().slice(0, 80) : '')),
          teksYa: `Buka ${target.length} Blokir`
        }))) return;
        const hasil = await antre(target, (r) => api('blokirSiswa', { siswaId: r.s.id, aktif: false }), 'Membuka blokir akun siswa…');
        if (hasil.berhasil) toast(`Blokir ${hasil.berhasil} akun dibuka.`, 'success');
        await laporGagal(hasil.gagal, 'Dibuka');
      } finally { M.sibuk = false; }
      await sesudahAksi();
    }
  };
  window.RekapBelum = RekapBelum;

  // ---------------------------------------------------------------- pemasangan
  function pasang() {
    pasangStrip();
    if (typeof Guru !== 'undefined' && Guru && typeof Guru.muatRekap === 'function' && !Guru.muatRekap._rb) {
      const asli = Guru.muatRekap;
      const bungkus = async function () {
        const hasil = await asli.apply(this, arguments);
        segarkanRingkasan(true);
        return hasil;
      };
      bungkus._rb = true; Guru.muatRekap = bungkus;
    }
    const kelasSel = $('kelas-rekap');
    if (kelasSel) kelasSel.addEventListener('change', gambarStrip);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
