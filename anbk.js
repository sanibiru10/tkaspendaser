/* ============================================================================
   ANBK — alur & tampilan peserta (login -> konfirmasi data -> konfirmasi tes -> soal -> selesai),
   penyaji soal bergaya ANBK, impor data siswa sesuai Kartu Login, dan cetak Kartu Login (QR).
   Dimuat SETELAH app.js; mengganti beberapa fungsi bawaan tanpa mengubah fitur lain.
   ============================================================================ */
'use strict';
const Anbk = (function () {
  const $ = (id) => document.getElementById(id);
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));

  // ---------------- tanggal ----------------
  // v43z271: pembaca tanggal diperkuat. Mengenali: Date, angka serial Excel, yyyy-mm-dd (juga yyyy/mm/dd), ISO berjam+zona (dibaca WITA),
  // dd/mm/yyyy (juga dd-mm-yyyy, dd.mm.yyyy, tahun 2 digit), "01 Oktober 2010", "1-Okt-2010", "1 Agt 2010", "Oktober 1, 2010".
  // Tanggal yang tidak nyata (mis. 31/02/2010) dianggap tidak terbaca (null). Bila hari>12 di salah satu posisi, urutan bulan/hari menyesuaikan.
  const BLN_ID = { jan: 1, feb: 2, peb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, ags: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, nop: 11, des: 12, dec: 12 };
  const bulanDariNama = (t) => BLN_ID[String(t || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 3)] || 0;
  const tglNyata = (y, m, d) => y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
  const kePenuh = (yy) => { const n = +yy; return String(yy).length === 4 ? n : (n <= 40 ? 2000 + n : 1900 + n); };
  const hasil = (y, m, d) => tglNyata(y, m, d) ? { d, m, y } : null;
  function parseTgl(v) {
    if (v === null || v === undefined || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : hasil(v.getFullYear(), v.getMonth() + 1, v.getDate());
    if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
      const n = Number(v);
      if (n > 20000 && n < 80000) { const dt = new Date(Math.floor(n + 0.0001 - 25569) * 86400000); return hasil(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()); }
      return null;
    }
    const s = String(v).trim();
    // teks ISO berjam + zona (mis. 2010-09-30T16:00:00.000Z, hasil ekspor Sheets/GAS yang disimpan dalam UTC) dibaca menurut WITA (UTC+8)
    let z = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})$/i);
    if (z) {
      let off = 0; if (z[7].toUpperCase() !== 'Z') { const sg = z[7][0] === '-' ? -1 : 1, dg = z[7].replace(/[^0-9]/g, ''); off = sg * (+dg.slice(0, 2) * 60 + +dg.slice(2, 4)); }
      const w = new Date(Date.UTC(+z[1], +z[2] - 1, +z[3], +z[4], +z[5], +(z[6] || 0)) - off * 60000 + 8 * 3600000);
      return hasil(w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate());
    }
    let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/); if (m) return hasil(+m[1], +m[2], +m[3]);
    m = s.match(/^(\d{1,2})[\/\-.\s](\d{1,2})[\/\-.\s](\d{4}|\d{2})$/);
    if (m) {
      let a = +m[1], b = +m[2];
      if (b > 12 && a <= 12) { const t = a; a = b; b = t; }   // jelas format bulan/hari/tahun (mis. 03/25/2011)
      return hasil(kePenuh(m[3]), b, a);
    }
    m = s.match(/(\d{1,2})[\s\-\/.]*([A-Za-z]{3,})\.?[\s\-\/.,]*(\d{4}|\d{2})(?!\d)/);
    if (m) { const bl = bulanDariNama(m[2]); if (bl) return hasil(kePenuh(m[3]), bl, +m[1]); }
    m = s.match(/([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})(?!\d)/);
    if (m) { const bl = bulanDariNama(m[1]); if (bl) return hasil(+m[3], bl, +m[2]); }
    return null;
  }
  function isoTgl(v) { const t = parseTgl(v); return t ? t.y + '-' + pad(t.m) + '-' + pad(t.d) : String(v == null ? '' : v).trim(); }
  function tglPanjang(v) { const t = parseTgl(v); return t ? pad(t.d) + ' ' + BLN[t.m - 1] + ' ' + t.y : String(v || ''); }

  // ---------------- header / layar ----------------
  function setUser(pra) {
    const u = state.user; if (!u || u.role !== 'siswa') return;
    const teks = (u.username ? u.username + ' - ' : '') + (pra ? 'PESERTA TKA' : u.nama);
    document.querySelectorAll('.anbk-user-nama').forEach(e => { e.textContent = teks; });
  }
  const _tampilkan = UI.tampilkan;
  UI.tampilkan = function (id) {
    _tampilkan.call(UI, id);
    document.querySelectorAll('.anbk-usermenu').forEach(m => m.classList.add('hidden'));
    if (state.user && state.user.role === 'siswa') setUser(id === 'siswa-portal');
    window.scrollTo(0, 0);
  };

  function tampilKonfirmasiData() {
    const u = state.user || {};
    UI.tampilkan('siswa-portal');
    $('kd-username').textContent = u.username || '-';
    $('kd-nama1').textContent = (u.username ? u.username + ' - ' : '') + 'PESERTA TKA';
    $('kd-jk').textContent = u.jenis_kelamin === 'P' ? 'Perempuan' : (u.jenis_kelamin === 'L' ? 'Laki-Laki' : '-');
    $('kd-nama2').value = '';
    isiPilihanTanggal();
    $('input-token-ujian').value = ''; $('token-error').textContent = '';
    segarkanToken(false);
    infoUjianTertunda();
  }
  // v43z277: peringatan bila siswa masih wajib mengerjakan ujian yang tertunda (blokirnya dibuka guru)
  async function infoUjianTertunda() {
    try {
      let el = $('info-ujian-tertunda');
      if (!el) {
        const f = document.querySelector('#siswa-portal .anbk-f-token'); if (!f || !f.parentNode) return;
        el = document.createElement('div'); el.id = 'info-ujian-tertunda'; el.setAttribute('role', 'status');
        el.style.cssText = 'background:#fff4d6;border:1px solid #e9b44c;color:#6b4a00;border-radius:8px;padding:10px 12px;font-size:12.5px;line-height:1.5;margin:0 0 12px';
        f.parentNode.insertBefore(el, f);
      }
      el.style.display = 'none';
      if (!state.user || !state.user.id) return;
      const res = await api('getUjianTertunda', { siswaId: state.user.id });
      if (!res || !res.ok || !Array.isArray(res.daftar) || !res.daftar.length) return;
      el.textContent = 'Anda masih punya ujian yang belum dikerjakan: ' + res.daftar.join(', ') + '. Kerjakan terlebih dahulu sebelum mengikuti ujian yang lebih baru.';
      el.style.display = 'block';
    } catch (e) { /* abaikan: hanya peringatan tambahan */ }
  }
  // Peserta mengetik nama & memilih tanggal lahir sendiri (konfirmasi data, seperti ANBK asli)
  function isiPilihanTanggal() {
    const opt = (v, t, sel) => `<option value="${v}"${sel ? ' selected disabled hidden' : ''}>${t}</option>`;
    let h = opt('', 'Hari', 1); for (let d = 1; d <= 31; d++) h += opt(d, d); $('kd-tgl').innerHTML = h;
    h = opt('', 'Bulan', 1); BLN.forEach((b, i) => { h += opt(i + 1, b); }); $('kd-bln').innerHTML = h;
    h = opt('', 'Tahun', 1); for (let y = new Date().getFullYear() - 5; y >= 1985; y--) h += opt(y, y); $('kd-thn').innerHTML = h;
  }
  const normNama = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function periksaKonfirmasi() {
    const u = state.user || {}; const nama = $('kd-nama2').value.trim();
    if (!nama) return 'Nama Peserta belum diisi.';
    if (normNama(nama) !== normNama(u.nama)) return 'Nama Peserta tidak sesuai dengan data peserta.';
    const t = parseTgl(u.tanggal_lahir);
    if (t) {
      if (!$('kd-tgl').value || !$('kd-bln').value || !$('kd-thn').value) return 'Tanggal Lahir belum dipilih.';
      if (+$('kd-tgl').value !== t.d || +$('kd-bln').value !== t.m || +$('kd-thn').value !== t.y) return 'Tanggal Lahir tidak sesuai dengan data peserta.';
    }
    return '';
  }
  // Salin token yang sedang tampil ke clipboard (tombol "Salin" di samping token)
  function salinTokenAktif(btn) {
    const t = (($('kd-token-tampil') || {}).textContent || '').trim();
    if (!t || /^-+$/.test(t)) { toast('Token belum tersedia. Tekan Refresh dulu atau tunggu guru membuka token.', 'error'); return; }
    salinTeksAman_(t).then(() => {
      toast('Token ' + t + ' disalin.', 'success');
      const sp = btn && btn.querySelector('span'), ic = btn && btn.querySelector('i');
      if (sp) { const l = sp.textContent; sp.textContent = 'Tersalin'; if (ic) ic.className = 'fa-solid fa-check'; setTimeout(() => { sp.textContent = l; if (ic) ic.className = 'fa-regular fa-copy'; }, 1500); }
      const inp = $('input-token-ujian'); if (inp && !inp.value) { inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    }).catch(() => toast('Gagal menyalin otomatis. Tekan lama pada token lalu salin manual.', 'error'));
  }
  async function segarkanToken(manual) {
    const btn = $('kd-refresh'); if (btn) btn.classList.add('is-disabled');
    try {
      const res = await api('getTokenAktif', { siswaId: (state.user && state.user.id) || '' });
      const l = res && res.ok && res.ujian && res.ujian.length ? res.ujian[0] : null;
      $('kd-token-tampil').textContent = (l && l.token) ? l.token : '------';
      $('kd-mata').textContent = l ? l.judul : '-';
      // Guru menyembunyikan token: tombol Salin disembunyikan dan siswa diberi petunjuk meminta token ke guru.
      const sembunyi = !!(l && l.tampil === false); // per ujian: ujian ini token-nya disembunyikan guru
      const salin = $('kd-salin'); if (salin) salin.style.display = sembunyi ? 'none' : '';
      let h = $('kd-token-hint');
      if (sembunyi) {
        if (!h) { h = document.createElement('div'); h.id = 'kd-token-hint'; h.style.cssText = 'font-size:.82rem;color:#b45309;margin-top:.45rem;font-weight:600'; const row = document.querySelector('.anbk-token-row'); if (row) row.insertAdjacentElement('afterend', h); }
        if (h) h.textContent = 'Token tidak ditampilkan. Mintalah token kepada guru/pengawas.';
      } else if (h) h.remove();
    } catch (e) { /* abaikan */ }
    if (btn) btn.classList.remove('is-disabled');
  }
  function tampilKonfirmasiTes(ujian) {
    const n = new Date();
    UI.tampilkan('tes-konfirmasi-screen');
    $('tk-nama').textContent = ujian.judul;
    $('tk-status').textContent = ujian.lanjutan ? 'Lanjutkan Tes' : 'Tes Baru';
    $('tk-waktu').textContent = pad(n.getDate()) + '/' + pad(n.getMonth() + 1) + '/' + n.getFullYear() + ', ' + pad(n.getHours()) + '.' + pad(n.getMinutes());
    $('tk-alokasi').textContent = (ujian.durasiMenit || '-') + ' Menit';
  }
  function kembaliKeKonfirmasiData() { if (!state.user) return; tampilKonfirmasiData(); }
  function menuUser(ev) {
    const box = ev.currentTarget; const m = box.querySelector('.anbk-usermenu'); if (!m) return;
    if (ev.target.closest('.anbk-usermenu button')) return;
    const adaTes = !$('tes-konfirmasi-screen').classList.contains('hidden');
    const kembali = m.querySelector('[data-aksi="kembali"]'); if (kembali) kembali.style.display = adaTes ? '' : 'none';
    const buka = m.classList.contains('hidden');
    document.querySelectorAll('.anbk-usermenu').forEach(x => x.classList.add('hidden'));
    if (buka) { m.classList.remove('hidden'); ev.stopPropagation(); }
  }
  document.addEventListener('click', (e) => { if (!e.target.closest('.anbk-user')) document.querySelectorAll('.anbk-usermenu').forEach(m => m.classList.add('hidden')); });

  function toggleSandi(btn) {
    const el = $('login-password'); const sembunyi = el.type === 'password';
    el.type = sembunyi ? 'text' : 'password';
    btn.innerHTML = '<i class="fa-solid ' + (sembunyi ? 'fa-eye-slash' : 'fa-eye') + '"></i>';
  }
  function pilihPortal(role, ev) {
    if (ev) ev.preventDefault();
    UI.pilihRole(role);
    const g = role === 'guru';
    $('login-judul').textContent = g ? 'Login Guru' : 'Selamat Datang';
    $('login-sub').textContent = g ? 'Silakan login dengan username dan password akun guru Anda' : 'Silakan login dengan menggunakan username dan password yang anda miliki';
    $('anbk-link-guru').classList.toggle('hidden', g); $('anbk-link-siswa').classList.toggle('hidden', !g);
    $('login-error').textContent = '';
    try { history.replaceState(null, '', location.pathname + location.search + (g ? '#guru' : '')); } catch (e) { /* abaikan */ }
  }

  // ---------------- modal Daftar Soal / Informasi Soal ----------------
  function bukaDaftar() { ExamEngine.renderGridSoal(); $('modal-daftar').classList.remove('hidden'); }
  function bukaInfo() {
    const s = state.soal[state.idxSoal]; if (!s) return;
    ExamEngine.renderGridSoal();
    $('inf-nomor').textContent = (state.idxSoal + 1) + ' dari ' + state.soal.length;
    $('inf-jenis').textContent = jenisTeks(s);
    const v = state.jawaban[s.id];
    const ada = v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length);
    $('inf-status').textContent = (ada ? 'Sudah dijawab' : 'Belum dijawab') + (state.ragu.includes(s.id) ? ' · Ragu-ragu' : '');
    $('inf-total').textContent = state.soal.length;
    $('modal-info').classList.remove('hidden');
  }
  function tutupModal(id) { $(id).classList.add('hidden'); }
  function jenisTeks(s) {
    if (s.tipe === 'checkbox') return 'Pilihan ganda kompleks (jawaban benar lebih dari satu)';
    if (s.tipe === 'pilihan_ganda') return 'Pilihan ganda';
    if (s.tipe === 'benar_salah') return 'Benar / Salah';
    if (s.tipe === 'menjodohkan') return 'Menjodohkan';
    return 'Uraian';
  }

  // ---------------- penyaji soal bergaya ANBK ----------------
  const RE_PISAH_TAG = /<(p|div)[^>]*>\s*(?:-{3,}|\[\[PISAH\]\])\s*<\/\1>/i;
  const RE_PISAH_TEKS = /(?:<br\s*\/?>\s*|\n|^)\s*(?:-{3,}|\[\[PISAH\]\])\s*(?:<br\s*\/?>|\n|$)/i;
  function pisah(raw) {
    raw = String(raw || '');
    for (const re of [RE_PISAH_TAG, RE_PISAH_TEKS]) {
      const m = re.exec(raw);
      if (m) return { stim: raw.slice(0, m.index), tanya: raw.slice(m.index + m[0].length) };
    }
    return { stim: '', tanya: raw };
  }
  // v43z404: impor Word dgn >=2 gambar di kolom "Gambar" menaruh semua gambar di AKHIR teks Pertanyaan (<p><img></p>).
  // Supaya tata letaknya sama dgn soal bergambar tunggal (gambar di panel kiri), paragraf-akhir yg HANYA berisi gambar
  // dipindah ke panel kiri -- tetapi hanya bila soal tak punya stimulus ([[PISAH]]) dan tak punya field gambar tunggal,
  // dan hanya bila masih ada isi lain di teks soal. Gambar di tengah teks tidak disentuh.
  function pisahGambarAkhir(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    const adaTeks = (n) => n.nodeType === 3 ? !!n.textContent.replace(/[\s\u00a0\u200b]/g, '') : (n.nodeType === 1 && !!n.textContent.replace(/[\s\u00a0\u200b]/g, ''));
    const hanyaGambar = (n) => n.nodeType === 1 && (n.tagName === 'IMG' || (/^(P|DIV)$/.test(n.tagName) && n.querySelector('img') && !adaTeks(n)));
    const diambil = [];
    let n = tpl.content.lastChild;
    while (n) {
      const sebelum = n.previousSibling;
      if (n.nodeType === 3 && !adaTeks(n)) { n.remove(); }                   // spasi/baris kosong di sela
      else if (n.nodeType === 1 && n.tagName === 'BR') { n.remove(); }
      else if (hanyaGambar(n)) { diambil.unshift(n.outerHTML); n.remove(); }
      else break;
      n = sebelum;
    }
    if (!diambil.length) return { teks: html, gambar: '' };
    const sisa = tpl.innerHTML;
    if (!tpl.content.textContent.replace(/[\s\u00a0\u200b]/g, '')) return { teks: html, gambar: '' }; // tak ada teks lain: biarkan apa adanya
    return { teks: sisa, gambar: diambil.join('') };
  }
  const opsiObj = (o) => (o && typeof o === 'object') ? o : { teks: o || '', gambar: '' };
  const isiOpsi = (item) => kontenSoalHtml(item.teks) + (item.gambar ? tagGambarAman_(item.gambar, 'opsi-gambar-tampil', 'Gambar opsi') : '');

  function renderSoal(soal, opts) {
    const jwb = (opts && opts.jawaban) || {};
    let { stim, tanya } = pisah(soal.pertanyaan);
    let kiri = '';
    let gambarAkhir = '';
    if (!stim.trim() && !soal.gambar && /<img/i.test(tanya)) { const h = pisahGambarAkhir(tanya); tanya = h.teks; gambarAkhir = h.gambar; } // v43z404
    // v43z506: kalimat pengantar ("Cermati/Perhatikan ...") ditaruh DI ATAS gambar dari kolom "Gambar"
    if (!stim.trim() && (soal.gambar || gambarAkhir)) { const p = pisahPengantar_(tanya); if (p.pengantar) { stim = p.pengantar; tanya = p.sisa; } }
    if (stim.trim()) kiri += '<div class="pertanyaan">' + kontenSoalHtml(stim) + '</div>';
    if (soal.gambar) kiri += tagGambarAman_(soal.gambar, 'gambar-soal', 'Gambar soal');
    if (gambarAkhir) kiri += '<div class="pertanyaan">' + kontenSoalHtml(gambarAkhir) + '</div>';
    let kanan = tanya.trim() ? '<div class="pertanyaan">' + kontenSoalHtml(tanya) + '</div>' : '';
    const id = esc(soal.id);
    if (soal.tipe === 'pilihan_ganda' || soal.tipe === 'benar_salah') {
      kanan += '<div class="anbk-opsi-list">' + (soal.opsi || []).map((o, i) =>
        `<label class="anbk-opsi${jwb[soal.id] === i ? ' selected' : ''}" data-opsi="${i}" onclick="ExamEngine.pilihJawabanTunggal('${id}', ${i})"><span class="anbk-cb radio"></span><span class="anbk-opsi-t">${isiOpsi(opsiObj(o))}</span></label>`).join('') + '</div>';
    } else if (soal.tipe === 'checkbox') {
      const dip = jwb[soal.id] || [];
      // Petunjuk otomatis disembunyikan bila teks soal sudah memuatnya (hindari instruksi ganda).
      const sudahAdaPetunjuk = /jawaban\s+benar\s+lebih\s+dari\s+satu|pilih\s+semua/i.test(String(soal.pertanyaan || '').replace(/<[^>]*>/g, ' '));
      if (!sudahAdaPetunjuk) kanan += '<div class="petunjuk">Pilih semua jawaban yang benar! Jawaban benar lebih dari satu.</div>';
      kanan += '<div class="anbk-opsi-list">' + (soal.opsi || []).map((o, i) =>
        `<label class="anbk-opsi${dip.includes(i) ? ' selected' : ''}" data-opsi="${i}" onclick="ExamEngine.toggleJawabanGanda('${id}', ${i})"><span class="anbk-cb"></span><span class="anbk-opsi-t">${isiOpsi(opsiObj(o))}</span></label>`).join('') + '</div>';
    } else if (soal.tipe === 'menjodohkan') {
      const j = jwb[soal.id] || {}; const kol = (typeof lengkapiKolomKategori_ === 'function' ? lengkapiKolomKategori_ : (x) => x)((soal.opsi && soal.opsi.kanan) || []);
      const bs = kol.length === 2 && /^benar$/i.test(String(kol[0]).trim()) && /^salah$/i.test(String(kol[1]).trim());
      kanan += '<div style="overflow-x:auto"><table class="anbk-tbl"><thead><tr><th>Pernyataan</th>' +
        kol.map((k, c) => `<th class="kol-opsi">${esc(k)}${bs ? ' (' + (c + 1) + ')' : ''}</th>`).join('') + '</tr></thead><tbody>' +
        ((soal.opsi && soal.opsi.kiri) || []).map((t, r) => `<tr><td>${esc(t)}</td>` +
          kol.map((k, c) => `<td><input type="radio" class="anbk-rd${String(j[r]) === String(c) ? ' on' : ''}" name="jd-${id}-${r}" data-row="${r}" data-val="${c}"${String(j[r]) === String(c) ? ' checked' : ''} aria-label="${esc(k)}" onclick="ExamEngine.pilihJodoh('${id}', ${r}, '${c}')"></td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>';
    } else {
      kanan += `<textarea rows="8" placeholder="Tulis jawaban Anda di sini..." oninput="ExamEngine.isiJawabanUraian('${id}', this.value)">${esc(jwb[soal.id] || '')}</textarea>`;
    }
    if (!kiri) return '<div class="soal-kanan">' + kanan + '</div>';
    return '<div class="soal-kiri">' + kiri + '</div><div class="soal-kanan">' + kanan + '</div>';
  }


  // ---------------- muat ulang soal (gambar belum tampil karena jaringan) ----------------
  // Hanya merender ulang kartu soal yang sedang dibuka dari state di memori. state.jawaban, ragu-ragu,
  // nomor soal, timer, dan data di server TIDAK disentuh, jadi jawaban siswa tetap aman.
  let _muatTimer = null;
  function muatUlangSoal(senyap) {
    const card = $('question-card');
    if (!card || !state.soal || !state.soal.length || !state.soal[state.idxSoal]) return;
    const btn = document.getElementById('btn-muat-ulang');
    if (btn) { if (btn.classList.contains('memuat')) return; btn.classList.add('memuat'); setTimeout(() => btn.classList.remove('memuat'), 1000); }
    const idx = state.idxSoal, y = window.scrollY;
    ExamEngine.renderSoal();
    // paksa browser mengambil ulang gambar non-Drive (Drive sudah punya rantai percobaan sendiri)
    card.querySelectorAll('img').forEach(img => {
      const s = img.getAttribute('src');
      if (!s || /^(data|blob):/i.test(s) || img.dataset.driveId) return;
      img.src = s + (s.indexOf('?') < 0 ? '?' : '&') + '_r=' + Date.now();
    });
    try { window.scrollTo(0, y); } catch (e) { /* abaikan */ }
    const offline = navigator.onLine === false;
    if (!senyap) toast(offline ? 'Tidak ada koneksi internet. Periksa sinyal/Wi-Fi, lalu tekan Muat Ulang lagi. Jawaban Anda tetap aman.' : 'Soal dimuat ulang. Jawaban Anda tetap tersimpan.', offline ? 'error' : 'success');
    // cek hasil beberapa detik kemudian: bila gambar masih gagal, beri petunjuk
    clearTimeout(_muatTimer);
    _muatTimer = setTimeout(() => {
      if (state.idxSoal !== idx) return;
      const c = $('question-card');
      if (c && c.querySelector('.gambar-gagal-muat')) toast('Gambar masih belum bisa dimuat. Pastikan sinyal bagus, lalu tekan tombol Muat Ulang lagi.', 'error');
    }, 6000);
  }
  // Begitu koneksi kembali dan ada gambar yang gagal, muat ulang otomatis (tanpa notifikasi).
  window.addEventListener('online', () => {
    const u = document.getElementById('ujian-screen');
    if (u && !u.classList.contains('hidden') && document.querySelector('#question-card .gambar-gagal-muat')) muatUlangSoal(true);
  });

  // ---------------- hook ke mesin ujian ----------------
  Siswa.cekToken = async function () {
    const inp = $('input-token-ujian'), err = $('token-error'), btn = $('btn-cari-ujian');
    const token = inp.value.trim().toUpperCase(); err.textContent = '';
    const salah = periksaKonfirmasi(); if (salah) { err.textContent = salah; return; }
    if (!token) { err.textContent = 'Token belum diisi.'; inp.focus(); return; }
    btn.classList.add('is-disabled'); const lama = btn.textContent; btn.textContent = 'Memeriksa...';
    try {
      const res = await api('cekToken', { token, siswaId: state.user && state.user.id });
      if (!res.ok) { err.textContent = res.error || 'Token salah.'; return; }
      state.ujian = res.ujian; tampilKonfirmasiTes(res.ujian);
    } finally { btn.classList.remove('is-disabled'); btn.textContent = lama; }
  };
  UI.kembaliKeBerandaSiswa = function () { tampilKonfirmasiData(); };

  // Soal wajib dijawab lengkap sebelum lanjut (sama seperti halaman survei)
  function soalLengkap(so) {
    if (!so) return true;
    const v = state.jawaban[so.id];
    if (v === undefined || v === null) return false;
    if (so.tipe === 'checkbox') return Array.isArray(v) && v.length > 0;
    if (so.tipe === 'menjodohkan') {
      const n = ((so.opsi && so.opsi.kiri) || []).length;
      if (typeof v !== 'object') return false;
      for (let r = 0; r < n; r++) { if (v[r] === undefined || v[r] === null || v[r] === '') return false; }
      return n > 0;
    }
    if (so.tipe === 'uraian') return String(v).trim() !== '';
    return v !== '';
  }
  window.soalLengkap = soalLengkap;
  function perbaruiNext() {
    const nx = $('btn-soal-next'); if (!nx) return;
    const ok = soalLengkap(state.soal[state.idxSoal]);
    nx.disabled = !ok;
    nx.title = ok ? '' : 'Jawab soal ini terlebih dahulu';
  }
  const _grid = ExamEngine.renderGridSoal;
  ExamEngine.renderGridSoal = function () { _grid.apply(this, arguments); perbaruiNext(); };
  ExamEngine.perbaruiNext = perbaruiNext;

  ExamEngine.renderSoal = function () {
    const idx = state.idxSoal, soal = state.soal[idx], card = $('question-card');
    card.innerHTML = renderKontenSoal(soal, { nomor: idx + 1, total: state.soal.length, interaktif: true, jawaban: state.jawaban, pecah: true, anbk: true });
    card.classList.toggle('dua-kolom', !!card.querySelector('.soal-kiri'));
    renderMatika(card);
    $('u-nomor').textContent = 'Soal nomor ' + (idx + 1);
    $('chk-ragu').checked = state.ragu.includes(soal.id);
    $('btn-soal-prev').disabled = idx === 0;
    const terakhir = idx === state.soal.length - 1, nx = $('btn-soal-next');
    nx.classList.toggle('selesai', terakhir);
    nx.querySelector('span').textContent = terakhir ? 'Selesai' : 'Soal berikutnya';
    nx.querySelector('i').style.display = terakhir ? 'none' : '';
    SkalaSoal.terapkan(); ExamEngine.renderGridSoal(); perbaruiNext();
    $('modal-daftar').classList.add('hidden'); $('modal-info').classList.add('hidden');
  };
  ExamEngine.pilihJawabanTunggal = function (id, i) {
    state.jawaban[id] = i; simpanCacheLokal();
    document.querySelectorAll('#question-card .anbk-opsi').forEach(e => e.classList.toggle('selected', +e.dataset.opsi === i));
    ExamEngine.renderGridSoal();
  };
  ExamEngine.toggleJawabanGanda = function (id, i) {
    const arr = state.jawaban[id] || []; const k = arr.indexOf(i);
    if (k === -1) arr.push(i); else arr.splice(k, 1);
    state.jawaban[id] = arr; simpanCacheLokal();
    document.querySelectorAll('#question-card .anbk-opsi').forEach(e => e.classList.toggle('selected', arr.includes(+e.dataset.opsi)));
    ExamEngine.renderGridSoal();
  };
  ExamEngine.pilihJodoh = function (id, i, val) {
    const j = state.jawaban[id] || {}; j[i] = val; state.jawaban[id] = j; simpanCacheLokal();
    document.querySelectorAll('#question-card .anbk-rd[data-row="' + i + '"]').forEach(e => { const aktif = String(e.dataset.val) === String(val); e.classList.toggle('on', aktif); if ('checked' in e) e.checked = aktif; });
    ExamEngine.renderGridSoal();
  };

  // ukuran font soal: 3 tingkat "A A A"
  Object.assign(SkalaSoal, {
    tingkat: [1, 1.2, 1.45], idx: 0,
    init() { try { const v = parseInt(localStorage.getItem('cbt_skala_anbk'), 10); if (v >= 0 && v < 3) SkalaSoal.idx = v; } catch (e) { /* abaikan */ } },
    pilih(i) { SkalaSoal.idx = i; try { localStorage.setItem('cbt_skala_anbk', String(i)); } catch (e) { /* abaikan */ } SkalaSoal.terapkan(); },
    terapkan() {
      const c = $('question-card'); if (c) c.style.setProperty('--skala', SkalaSoal.tingkat[SkalaSoal.idx]);
      ['skala-kecil', 'skala-sedang', 'skala-besar'].forEach((id, k) => { const b = $(id); if (b) b.classList.toggle('on', k === SkalaSoal.idx); });
    }
  });
  SkalaSoal.init();

  const _buka = KumpulUI.buka;
  KumpulUI.buka = function () {
    $('modal-daftar').classList.add('hidden'); $('modal-info').classList.add('hidden');
    _buka.call(KumpulUI); $('kumpul-judul').textContent = 'Konfirmasi Tes';
  };

  // ---------------- QR (byte mode, ECC M, versi 1-10) ----------------
  function qrMatrix(text) {
    const data = Array.from(new TextEncoder().encode(text));
    const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
    const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const na = Math.floor(v / 7) + 2; r -= (25 * na - 10) * na - 55; if (v >= 7) r -= 36; } return r; };
    let ver = 1;
    for (; ver <= 10; ver++) { if (data.length * 8 + 4 + (ver < 10 ? 8 : 16) <= (Math.floor(raw(ver) / 8) - ECC[ver] * BLK[ver]) * 8) break; }
    if (ver > 10) throw new Error('Teks QR terlalu panjang');
    const dataCw = Math.floor(raw(ver) / 8) - ECC[ver] * BLK[ver];
    const bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); put(data.length, ver < 10 ? 8 : 16); data.forEach(b => put(b, 8));
    put(0, Math.min(4, dataCw * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    for (let p = 0xEC; bits.length < dataCw * 8; p ^= 0xEC ^ 0x11) put(p, 8);
    const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
    const div = (deg) => { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
    const rem = (d, dv) => { const r = dv.map(() => 0); for (const b of d) { const f = b ^ r.shift(); r.push(0); dv.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
    const nb = BLK[ver], el = ECC[ver], rawCw = Math.floor(raw(ver) / 8), nShort = nb - rawCw % nb, shortLen = Math.floor(rawCw / nb), dv = div(el);
    const blocks = []; for (let i = 0, k = 0; i < nb; i++) { const d = cw.slice(k, k + shortLen - el + (i < nShort ? 0 : 1)); k += d.length; blocks.push(d.concat(i < nShort ? [0] : [], rem(d, dv))); }
    const out = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= nShort) out.push(b[i]); });
    const size = ver * 4 + 17; const M = [], F = [];
    for (let y = 0; y < size; y++) { M.push(new Array(size).fill(false)); F.push(new Array(size).fill(false)); }
    const setF = (x, y, d) => { if (x >= 0 && y >= 0 && x < size && y < size) { M[y][x] = d; F[y][x] = true; } };
    for (let i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); setF(cx + dx, cy + dy, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    if (ver >= 2) {
      const na = Math.floor(ver / 7) + 2, step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2; const pos = [6];
      for (let p = size - 7; pos.length < na; p -= step) pos.splice(1, 0, p);
      for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    const fmt = (mask) => {
      const dat = (0 << 3) | mask; let r = dat; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((dat << 10) | r) ^ 0x5412; const g = (i) => ((b >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i++) setF(8, i, g(i)); setF(8, 7, g(6)); setF(8, 8, g(7)); setF(7, 8, g(8));
      for (let i = 9; i < 15; i++) setF(14 - i, 8, g(i));
      for (let i = 0; i < 8; i++) setF(size - 1 - i, 8, g(i));
      for (let i = 8; i < 15; i++) setF(8, size - 15 + i, g(i));
      setF(8, size - 8, true);
    };
    fmt(0);
    if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (ver << 12) | r; for (let i = 0; i < 18; i++) { const d = ((b >>> i) & 1) !== 0, a = size - 11 + i % 3, c = Math.floor(i / 3); setF(a, c, d); setF(c, a, d); } }
    let k = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
        if (!F[y][x] && k < out.length * 8) { M[y][x] = ((out[k >>> 3] >>> (7 - (k & 7))) & 1) !== 0; k++; }
      }
    }
    const maskFn = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const apply = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!F[y][x] && maskFn[m](x, y)) M[y][x] = !M[y][x]; };
    const penalty = () => {
      let p = 0;
      for (let y = 0; y < size; y++) { let run = 1; for (let x = 1; x < size; x++) { if (M[y][x] === M[y][x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let x = 0; x < size; x++) { let run = 1; for (let y = 1; y < size; y++) { if (M[y][x] === M[y - 1][x]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
      let dark = 0; M.forEach(r => r.forEach(c => { if (c) dark++; })); p += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
      return p;
    };
    let best = 0, bp = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); fmt(m); const p = penalty(); if (p < bp) { bp = p; best = m; } apply(m); }
    apply(best); fmt(best);
    return M;
  }
  function qrSvg(text) {
    const M = qrMatrix(text), n = M.length, q = 2; let d = '';
    M.forEach((r, y) => { let x = 0; while (x < n) { if (r[x]) { let w = 1; while (x + w < n && r[x + w]) w++; d += 'M' + (x + q) + ' ' + (y + q) + 'h' + w + 'v1h-' + w + 'z'; x += w; } else x++; } });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  // ---------------- Kartu Login ----------------
  // Guru dapat memilih siswa (1, 10, atau sebanyak yang dibutuhkan) lewat daftar centang; kartu yang
  // dicetak/disimpan PDF hanya milik siswa yang tercentang. Pilihan disimpan per indeks data siswa.
  let klPilih = new Set();
  function klStyle() {
    if ($('kl-pilih-style')) return;
    const st = document.createElement('style'); st.id = 'kl-pilih-style';
    st.textContent = `
      #modal-kartu-login .kl-tools { display: flex; gap: .4rem; flex-wrap: wrap; align-items: center; margin: .2rem 0 .5rem; }
      #modal-kartu-login .kl-tools input[type=search] { flex: 1 1 160px; min-width: 0; }
      #modal-kartu-login .kl-tools button { padding: .35rem .7rem; font-size: .82rem; }
      #modal-kartu-login .kl-list { max-height: 260px; overflow-y: auto; border: 1px solid var(--c-line); border-radius: 10px; background: var(--c-surface); }
      #modal-kartu-login .kl-item { display: flex; align-items: center; gap: .6rem; padding: .5rem .7rem; min-height: 42px; border-bottom: 1px solid var(--c-line); cursor: pointer; margin: 0; font-weight: 400; }
      #modal-kartu-login .kl-item:last-child { border-bottom: 0; }
      #modal-kartu-login .kl-item:hover { background: var(--c-hover); }
      #modal-kartu-login .kl-item input { width: 18px; height: 18px; flex: none; margin: 0; }
      #modal-kartu-login .kl-item .n { flex: 1; min-width: 0; overflow-wrap: anywhere; }
      #modal-kartu-login .kl-item .m { font-size: .76rem; color: var(--c-muted); white-space: nowrap; }
      #modal-kartu-login .kl-info { font-size: .85rem; color: var(--c-muted); margin: .45rem 0 0; }
      #modal-kartu-login .kl-kosong { padding: 1rem; text-align: center; color: var(--c-muted); font-size: .88rem; }`;
    document.head.appendChild(st);
  }
  function bukaKartuLogin() {
    const semua = state.guru.daftarSiswa || [];
    if (!semua.length) { toast('Belum ada data siswa. Impor atau tambahkan siswa dulu.', 'error'); return; }
    klStyle();
    let m = $('modal-kartu-login'); if (m) m.remove();
    const kelas = Array.from(new Set(semua.map(s => s.kelas || ''))).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
    const pil = $('filter-kelas-siswa') ? $('filter-kelas-siswa').value : '';
    m = document.createElement('div'); m.id = 'modal-kartu-login'; m.className = 'modal-backdrop';
    m.innerHTML = `<div class="modal"><h3>Cetak Kartu Login</h3>
      <p class="subtitle" style="margin-top:-.4rem">Kartu berisi logo, QR (memindai QR membuka aplikasi dengan username &amp; password terisi), nama, NISN, tempat/tanggal lahir, username dan password. Centang siswa yang kartunya ingin dicetak.</p>
      <div class="field"><label>Baris judul 1</label><input type="text" id="kl-j1" value="KARTU LOGIN  GLADI BERSIH"></div>
      <div class="field"><label>Baris judul 2</label><input type="text" id="kl-j2" value="TES KEMAMPUAN AKADEMIK  SMP/MTS"></div>
      <div class="field"><label>Baris judul 3</label><input type="text" id="kl-j3" value="TAHUN  ${new Date().getFullYear()}"></div>
      <div class="row">
        <div class="field"><label>Kelas</label><select id="kl-kelas"><option value="">Semua kelas</option>${kelas.map(k => `<option value="${esc(k)}"${k === pil ? ' selected' : ''}>${esc(k || '(tanpa kelas)')}</option>`).join('')}</select></div>
        <div class="field"><label>Ukuran kartu</label><select id="kl-ukuran"><option value="2">Ringkas: 8 kartu per halaman A4</option><option value="1">Besar: 3 kartu per halaman A4</option></select></div>
      </div>
      <div class="field"><label>Pilih siswa</label>
        <div class="kl-tools">
          <input type="search" id="kl-cari" placeholder="Cari nama / NISN..." autocomplete="off">
          <button type="button" class="secondary" id="kl-semua">Pilih semua</button>
          <button type="button" class="secondary" id="kl-kosong">Kosongkan</button>
        </div>
        <div class="kl-list" id="kl-list"></div>
        <p class="kl-info" id="kl-info"></p>
      </div>
      <div class="modal-close-row"><button class="secondary" onclick="document.getElementById('modal-kartu-login').remove()">Batal</button><button class="accent" id="kl-cetak" onclick="Anbk.cetakKartuLogin()">Cetak / Simpan PDF</button></div></div>`;
    document.body.appendChild(m);

    const urut = semua.map((s, i) => i).sort((x, y) => String(semua[x].kelas || '').localeCompare(String(semua[y].kelas || ''), 'id', { numeric: true }) || String(semua[x].nama || '').localeCompare(String(semua[y].nama || ''), 'id'));
    const tampil = () => {
      const k = $('kl-kelas').value, q = $('kl-cari').value.trim().toLowerCase();
      return urut.filter(i => (!k || (semua[i].kelas || '') === k) && (!q || String(semua[i].nama || '').toLowerCase().includes(q) || String(semua[i].nisn || '').toLowerCase().includes(q)));
    };
    const ringkas = () => {
      const n = klPilih.size;
      $('kl-info').textContent = n ? n + ' siswa dipilih \u2014 ' + n + ' kartu akan dicetak.' : 'Belum ada siswa dipilih.';
      $('kl-cetak').textContent = n ? 'Cetak / Simpan PDF (' + n + ' kartu)' : 'Cetak / Simpan PDF';
    };
    const gambar = () => {
      const t = tampil();
      $('kl-list').innerHTML = t.length ? t.map(i => { const s = semua[i];
        return `<label class="kl-item"><input type="checkbox" data-i="${i}"${klPilih.has(i) ? ' checked' : ''}><span class="n">${esc(s.nama || '(tanpa nama)')}</span><span class="m">${esc(s.kelas || '')}${s.nisn ? ' \u00b7 ' + esc(s.nisn) : ''}</span></label>`; }).join('')
        : '<div class="kl-kosong">Tidak ada siswa yang cocok.</div>';
      ringkas();
    };
    // Ganti kelas: pilihan diatur ulang ke seluruh siswa kelas itu (sama seperti perilaku semula).
    $('kl-kelas').addEventListener('change', () => { $('kl-cari').value = ''; klPilih = new Set(tampil()); gambar(); });
    $('kl-cari').addEventListener('input', gambar);
    $('kl-semua').addEventListener('click', () => { tampil().forEach(i => klPilih.add(i)); gambar(); });
    $('kl-kosong').addEventListener('click', () => { klPilih = new Set(); gambar(); });
    $('kl-list').addEventListener('change', (e) => {
      const c = e.target; if (!c || c.type !== 'checkbox') return;
      const i = Number(c.getAttribute('data-i')); if (c.checked) klPilih.add(i); else klPilih.delete(i);
      ringkas();
    });
    klPilih = new Set(tampil());   // awal: semua siswa pada filter kelas terpilih (centang/kosongkan sesuai kebutuhan)
    gambar();
  }
  // Jalur CADANGAN (dialog cetak browser) -- dipakai bila pustaka PDF tidak bisa dimuat (mis. tanpa internet).
  function cetakKartuLoginDialog_() {
    const kelas = $('kl-kelas').value, kol = $('kl-ukuran').value;
    const j = [$('kl-j1').value, $('kl-j2').value, $('kl-j3').value].filter(x => x.trim());
    const semua = state.guru.daftarSiswa || [];
    let daftar = Array.from(klPilih).sort((x, y) => x - y).map(i => semua[i]).filter(Boolean);
    if (!daftar.length) { toast('Pilih (centang) minimal 1 siswa yang kartunya akan dicetak.', 'error'); return; }
    daftar = daftar.slice().sort((a, b) => String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) || String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    const base = location.href.split('#')[0];
    const kartu = daftar.map(s => {
      let qr = ''; try { qr = qrSvg(base + '#u=' + encodeURIComponent(s.username) + '&p=' + encodeURIComponent(s.password)); } catch (e) { qr = ''; }
      const ttl = [s.tempat_lahir, tglPanjang(s.tanggal_lahir)].filter(Boolean).join(', ');
      const baris = [['Nama Peserta', s.nama], ['NISN', s.nisn], ['Tempat, Tanggal Lahir', ttl], ['Username', s.username, 1], ['Password', s.password, 1]];
      return `<div class="kl-card"><div class="kl-head"><img class="kl-logo" src="icons/tutwuri.png" alt=""><img class="kl-logo kl-sch" src="icons/smpn2.png" alt=""><div class="kl-judul">${j.map(esc).join('<br>')}</div><div class="kl-qr">${qr}</div></div>
        <table class="kl-tb">${baris.map(r => `<tr><td class="k">${r[0]}</td><td class="c">:</td><td class="v${r[2] ? ' b' : ''}">${esc(r[1] || '')}</td></tr>`).join('')}</table></div>`;
    }).join('');
    const html = `<div class="kl-wrap kl-k${kol}">${kartu}</div>`;
    const judulBerkas = 'Kartu Login' + (daftar.length === 1 ? ' ' + (daftar[0].nama || '') : (kelas ? ' ' + kelas : ''));
    $('modal-kartu-login').remove();
    Guru._cetakArea_(html, judulBerkas).then(() => {});
    const a = $('cetak-area'); if (a) a.classList.add('kl-area');
  }
  // ---- Unduh Kartu Login sebagai berkas PDF (digambar langsung dengan jsPDF) ----
  // Di HP, dialog cetak browser sering mencetak SELURUH halaman aplikasi, bukan kartunya. PDF dibuat langsung & diunduh,
  // sehingga hasilnya sama di HP maupun komputer (tata letak sama dengan kartu cetak: 8 kartu/halaman atau 3 kartu/halaman).
  const teksPdf = (t) => String(t == null ? '' : t).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '').trim();
  function muatLogoPdf(src) {
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => {
        try {
          const sk = Math.min(1, 320 / Math.max(im.naturalWidth, im.naturalHeight, 1));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * sk)); c.height = Math.max(1, Math.round(im.naturalHeight * sk));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          res({ data: c.toDataURL('image/png'), rasio: im.naturalWidth / Math.max(1, im.naturalHeight) });
        } catch (e) { res(null); }
      };
      im.onerror = () => res(null);
      im.src = src;
    });
  }
  async function buatPdfKartuLogin(daftar, judul, kol, namaBerkas) {
    await muatPustaka_('jspdf');
    const { jsPDF } = window.jspdf;
    const [logo1, logo2] = await Promise.all([muatLogoPdf('icons/tutwuri.png'), muatLogoPdf('icons/smpn2.png')]);
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    doc.setProperties({ title: teksPdf(namaBerkas) });
    const PW = 210, PH = 297, MG = 8, besar = kol === '1';
    const P = besar ? { cols: 1, gap: 6, fs: 12.5, logo: 22, qr: 30, jfs: 13.5, pad: 2.2 } : { cols: 2, gap: 4, fs: 9, logo: 13, qr: 19, jfs: 8.4, pad: 1.3 };
    const PT = 0.3528, cw = (PW - 2 * MG - P.gap * (P.cols - 1)) / P.cols, PX = 2.6, GP = 2.2;
    const lineH = P.fs * PT * 1.3, headH = Math.max(P.qr, P.logo) + 2 * 2.2;
    const base = location.href.split('#')[0];
    const lw1 = logo1 ? P.logo * logo1.rasio : 0, lw2 = logo2 ? P.logo * logo2.rasio : 0;
    const tw = cw - 2 * PX - P.qr - (lw1 ? lw1 + GP : 0) - (lw2 ? lw2 + GP : 0) - GP;
    const kx = cw * 0.45 + 1, vw = cw * 0.55 - 2.2;

    // siapkan setiap kartu (isi + tinggi) lebih dulu agar penempatan di halaman bisa dihitung
    const kartu = daftar.map((s) => {
      const ttl = [s.tempat_lahir, tglPanjang(s.tanggal_lahir)].filter(Boolean).join(', ');
      const baris = [['Nama Peserta', s.nama], ['NISN', s.nisn], ['Tempat, Tanggal Lahir', ttl], ['Username', s.username, 1], ['Password', s.password, 1]];
      doc.setFont('helvetica', 'normal'); doc.setFontSize(P.fs);
      const rows = baris.map((r) => {
        doc.setFont('helvetica', r[2] ? 'bold' : 'normal'); doc.setFontSize(P.fs);
        const lines = doc.splitTextToSize(teksPdf(r[1]) || ' ', vw);
        return { k: r[0], lines, h: lines.length * lineH + 2 * P.pad };
      });
      return { s, rows, h: headH + rows.reduce((a, r) => a + r.h, 0) };
    });

    // judul (wrap otomatis, font dikecilkan bila tidak muat di tinggi kepala kartu)
    let jfs = P.jfs, jLines = [];
    for (;;) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(jfs);
      jLines = judul.reduce((a, t) => a.concat(doc.splitTextToSize(teksPdf(t), Math.max(10, tw))), []);
      if (jLines.length * jfs * PT * 1.3 <= headH - 2 || jfs <= 5) break;
      jfs -= 0.3;
    }
    const jH = jfs * PT * 1.3;

    const gambarKartu = (k, x, y) => {
      doc.setDrawColor(68, 68, 68); doc.setLineWidth(0.29); doc.setFillColor(255, 255, 255);
      doc.rect(x, y, cw, k.h, 'S');
      doc.line(x, y + headH, x + cw, y + headH);
      // logo
      let lx = x + PX;
      [[logo1, 'kl-tutwuri', lw1], [logo2, 'kl-sekolah', lw2]].forEach(([lg, alias, w]) => {
        if (!lg) return;
        try { doc.addImage(lg.data, 'PNG', lx, y + (headH - P.logo) / 2, w, P.logo, alias); } catch (e) { /* logo dilewati */ }
        lx += w + GP;
      });
      // QR
      const qx = x + cw - PX - P.qr, qy = y + (headH - P.qr) / 2;
      try {
        const M = qrMatrix(base + '#u=' + encodeURIComponent(k.s.username) + '&p=' + encodeURIComponent(k.s.password));
        const n = M.length, q = 2, c = P.qr / (n + 2 * q);
        doc.setFillColor(255, 255, 255); doc.rect(qx, qy, P.qr, P.qr, 'F');
        doc.setFillColor(0, 0, 0);
        M.forEach((r, yy) => { let xx = 0; while (xx < n) { if (r[xx]) { let w = 1; while (xx + w < n && r[xx + w]) w++; doc.rect(qx + (xx + q) * c, qy + (yy + q) * c, w * c, c * 1.03, 'F'); xx += w; } else xx++; } });
      } catch (e) { /* QR dilewati */ }
      // judul di tengah antara logo dan QR
      const tx = lx + (qx - GP - lx) / 2, ty = y + headH / 2 - (jLines.length - 1) * jH / 2;
      doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(jfs);
      jLines.forEach((t, i) => doc.text(t, tx, ty + i * jH, { align: 'center', baseline: 'middle' }));
      // baris data
      let ry = y + headH;
      k.rows.forEach((r, i) => {
        const mid = ry + P.pad + lineH / 2;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(P.fs);
        doc.text(r.k, x + PX, mid, { baseline: 'middle' });
        doc.text(':', x + cw * 0.435, mid, { align: 'center', baseline: 'middle' });
        doc.setFont('helvetica', i >= 3 ? 'bold' : 'normal');
        r.lines.forEach((t, li) => doc.text(t, x + kx, mid + li * lineH, { baseline: 'middle' }));
        ry += r.h;
      });
    };

    // tempatkan kartu per baris; pindah halaman bila tidak muat
    let y = MG, jeda = 0;
    for (let i = 0; i < kartu.length; i += P.cols) {
      const baris = kartu.slice(i, i + P.cols), tinggi = Math.max.apply(null, baris.map(k => k.h));
      if (y + tinggi > PH - MG && y > MG) { doc.addPage(); y = MG; }
      baris.forEach((k, ci) => gambarKartu(k, MG + ci * (cw + P.gap), y));
      y += tinggi + P.gap;
      if (++jeda % 12 === 0) await new Promise(r => setTimeout(r, 0));   // beri napas ke UI pada daftar panjang
    }
    return doc.output('blob');
  }

  async function cetakKartuLogin() {
    const kelas = $('kl-kelas').value, kol = $('kl-ukuran').value;
    const j = [$('kl-j1').value, $('kl-j2').value, $('kl-j3').value].filter(x => x.trim());
    const semua = state.guru.daftarSiswa || [];
    let daftar = Array.from(klPilih).sort((x, y) => x - y).map(i => semua[i]).filter(Boolean);
    if (!daftar.length) { toast('Pilih (centang) minimal 1 siswa yang kartunya akan dicetak.', 'error'); return; }
    daftar = daftar.slice().sort((a, b) => String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { numeric: true }) || String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    const judulBerkas = 'Kartu Login' + (daftar.length === 1 ? ' ' + (daftar[0].nama || '') : (kelas ? ' ' + kelas : ''));
    const btn = $('kl-cetak'), teksTombol = btn ? btn.textContent : '';
    if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Membuat PDF...'; }
    try {
      const blob = await buatPdfKartuLogin(daftar, j, kol, judulBerkas);
      const nama = (judulBerkas.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Kartu Login') + '.pdf';
      unduhBlobBerkas_(blob, nama);
      const m = $('modal-kartu-login'); if (m) m.remove();
      toast('PDF Kartu Login (' + daftar.length + ' kartu) diunduh: ' + nama, 'success');
    } catch (e) {
      console.error(e);
      if (btn) { btn.disabled = false; btn.textContent = teksTombol; }
      toast('PDF tidak dapat dibuat (' + ((e && e.message) || e) + '). Memakai jendela cetak: pilih "Simpan sebagai PDF".', 'info');
      cetakKartuLoginDialog_();
    }
  }
  // ---------------- impor data siswa (sesuai Kartu Login) ----------------
  const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const KOL = {
    nama: ['nama', 'namapeserta', 'namalengkap', 'namasiswa'], nisn: ['nisn', 'nis'], tempat: ['tempatlahir', 'tempat'],
    tgl: ['tanggallahir', 'tgllahir', 'tanggal'], ttl: ['tempattanggallahir', 'tempattgllahir', 'ttl'],
    username: ['username', 'user', 'namapengguna'], password: ['password', 'sandi', 'katasandi', 'pass'],
    kelas: ['kelas', 'rombel'], jk: ['jeniskelamin', 'jk', 'kelamin', 'lp']
  };
  function petaKolom(row) {
    const p = {}; (row || []).forEach((c, i) => { const n = norm(c); Object.keys(KOL).forEach(k => { if (p[k] === undefined && KOL[k].includes(n)) p[k] = i; }); });
    return p;
  }
  const normJk = (v) => { const s = String(v || '').trim().toLowerCase(); return /^(l|lk|laki)/.test(s) ? 'L' : (/^(p|pr|perempuan|wanita)/.test(s) ? 'P' : ''); };
  const teks = (v) => (v === null || v === undefined) ? '' : String(v).trim();

  // v43z271: template diperbaiki. Sel data diformat TEKS (@) sampai baris 501 agar Excel tidak mengubah tanggal (01/10/2010 -> 10 Januari),
  // tidak membuang angka 0 di depan NISN/Password, dan tidak menjadikan NISN notasi ilmiah. Ada lembar "Petunjuk" berisi aturan pengisian.
  Guru.unduhTemplateSiswa = async function () {
    try { await muatPustaka_('xlsx'); } catch (err) { toast(err.message, 'error'); return; }
    const kepala = ['Nama Peserta', 'NISN', 'Tempat Lahir', 'Tanggal Lahir', 'Jenis Kelamin', 'Kelas', 'Username', 'Password'];
    const contoh = [
      ['Komang Rendi Mahardika', '0105952278', 'Banjarasem', '01 Oktober 2010', 'L', '9A', 'TP2206005700018', '187377*'],
      ['Ni Luh Ayu Sari', '0112345678', 'Seririt', '12 Maret 2011', 'P', '9A', '', '']
    ];
    const BARIS = 500, ws = XLSX.utils.aoa_to_sheet([kepala].concat(contoh));
    for (let r = 1; r <= BARIS; r++) for (let c = 0; c < kepala.length; c++) {
      const adr = XLSX.utils.encode_cell({ r, c });
      if (ws[adr]) ws[adr].z = '@'; else ws[adr] = { t: 's', v: '', z: '@' };
    }
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: BARIS, c: kepala.length - 1 } });
    ws['!cols'] = [30, 14, 18, 20, 15, 9, 22, 16].map(w => ({ wch: w }));
    ws['!freeze'] = { xSplit: 0, ySplit: 1 };
    const petunjuk = [
      ['PETUNJUK PENGISIAN TEMPLATE DATA SISWA'],
      [''],
      ['1. Isi data mulai baris ke-2 pada lembar "Data Siswa". Dua baris contoh boleh dihapus atau ditimpa. Judul kolom (baris 1) jangan diubah.'],
      ['2. Hanya kolom "Nama Peserta" yang wajib. Kolom lain boleh kosong. Urutan kolom bebas, selama judulnya tetap.'],
      ['3. Tanggal Lahir: tulis dengan salah satu format ini (boleh dicampur):  01 Oktober 2010  |  1 Okt 2010  |  01/10/2010 (hari/bulan/tahun)  |  2010-10-01.'],
      ['    Singkatan bulan yang dikenali: Jan, Feb, Mar, Apr, Mei, Jun, Jul, Agu/Agt/Ags, Sep/Sept, Okt, Nov/Nop, Des. Tanggal yang tidak nyata (mis. 31/02/2010) tidak disimpan.'],
      ['4. Semua sel di lembar "Data Siswa" sudah berformat Teks, sehingga angka 0 di depan NISN/Password dan tanggal tidak berubah. Jangan mengubah format selnya.'],
      ['5. NISN: 10 digit. Jenis Kelamin: L atau P. Kelas: mis. 9A (boleh dikosongkan bila memakai kolom "Kelas untuk file ini" di aplikasi).'],
      ['6. Username dan Password yang kosong akan dibuatkan otomatis. Bila diisi, dipakai apa adanya.'],
      ['7. Siswa yang sudah ada (username atau NISN sama) hanya DIPERBARUI datanya, tidak digandakan. Kolom yang dikosongkan di file ini TIDAK menghapus data lama.'],
      ['8. File .csv juga bisa diimpor (pemisah koma atau titik koma), tetapi sebaiknya gunakan .xlsx ini.']
    ];
    const wp = XLSX.utils.aoa_to_sheet(petunjuk); wp['!cols'] = [{ wch: 150 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
    XLSX.utils.book_append_sheet(wb, wp, 'Petunjuk');
    XLSX.writeFile(wb, 'template-data-siswa.xlsx');
  };
  // v43z270: seragamkan Tanggal Lahir yang tersimpan berjam/UTC (mis. 2010-09-30T16:00:00.000Z) menjadi yyyy-mm-dd (WITA).
  // Hanya menyentuh kolom tanggal_lahir milik siswa yang nilainya berjam; data lain tidak diubah.
  Guru.rapikanTanggalLahir = async function () {
    let daftar = state.guru.daftarSiswa;
    if (!daftar || !daftar.length) { const r = await api('getDaftarSiswa', { guruId: state.user.id }); if (r.ok) { state.guru.daftarSiswa = r.data; daftar = r.data; } }
    const BERJAM = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
    const target = (daftar || []).filter(s => typeof s.tanggal_lahir === 'string' && BERJAM.test(s.tanggal_lahir.trim()))
      .map(s => ({ id: s.id, nama: s.nama, kelas: s.kelas, lama: s.tanggal_lahir, baru: isoTgl(s.tanggal_lahir) }))
      .filter(t => /^\d{4}-\d{2}-\d{2}$/.test(t.baru) && t.baru !== t.lama);
    if (!target.length) { await Dialog.info({ judul: 'Tanggal Lahir Sudah Rapi', tipe: 'success', pesan: 'Tidak ada Tanggal Lahir yang tersimpan berjam/UTC. Tidak ada yang perlu dirapikan.' }); return; }
    const contoh = target.slice(0, 5).map(t => t.nama + ' (' + (t.kelas || '-') + '): ' + tglPanjang(t.baru));
    const ya = await Dialog.konfirmasi({
      judul: 'Rapikan Tanggal Lahir', tipe: 'warning', ikon: 'fa-calendar-check',
      pesan: '**' + target.length + ' siswa** punya Tanggal Lahir yang tersimpan berjam/UTC. Tombol ini hanya mengganti kolom Tanggal Lahir mereka menjadi tanggal biasa (sesuai yang tampil sekarang di Kartu Login). Data lain tidak diubah.\n\nContoh hasil:\n' + contoh.join('\n') + (target.length > 5 ? '\n... dan ' + (target.length - 5) + ' lainnya' : '') + '\n\nDisarankan mencadangkan data siswa lebih dulu. Lanjutkan?',
      teksYa: 'Rapikan Sekarang', teksBatal: 'Batal'
    });
    if (!ya) return;
    // v43z278: SATU pop up progres untuk seluruh proses (dulu muncul satu pop up per siswa sehingga berkedip tiap detik).
    const P = (window.Proses && typeof Proses.mulai === 'function') ? Proses : null;
    const JUDUL_P = 'Merapikan Tanggal Lahir', total = target.length;
    let ok = 0, gagal = 0, selesaiP = 0;
    if (P) { try { P.mulai({ owner: 'rapikan', judul: JUDUL_P, ikon: 'fa-calendar-check', pesan: 'Merapikan 0/' + total + ' siswa', tunda: 0 }); } catch (e) { /* abaikan */ } }
    try {
      for (const t of target) {
        let r = null;
        try { r = await api('updateSiswa', { siswa: JSON.stringify({ id: t.id, tanggal_lahir: t.baru }) }); } catch (e) { r = null; }
        if (r && r.ok) ok++; else gagal++;
        selesaiP++;
        if (P) { try { P.perbarui({ judul: JUDUL_P, ikon: 'fa-calendar-check', pesan: 'Merapikan ' + selesaiP + '/' + total + ' siswa' }); } catch (e) { /* abaikan */ } }
      }
    } finally {
      const pesanAkhir = ok + ' Tanggal Lahir dirapikan' + (gagal ? ', ' + gagal + ' gagal (coba lagi)' : '') + '.';
      let tampil = false;
      if (P) { try { tampil = gagal ? P.gagal(pesanAkhir, 'Sebagian Gagal') : P.sukses(pesanAkhir, 'Tanggal Lahir Dirapikan'); } catch (e) { tampil = false; } }
      if (!tampil) toast(pesanAkhir, gagal ? 'error' : 'success');
    }
    Guru.muatDaftarSiswa();
  };
  Guru.importSiswaDariFile = function (ev) {
    const file = ev.target.files[0]; if (!file) return;
    const kelasOverride = $('siswa-import-kelas').value.trim();
    const csv = /\.(csv|txt)$/i.test(file.name || '');
    const reader = new FileReader();
    reader.onload = async (e) => {
      try { await muatPustaka_('xlsx'); } catch (err) { toast(err.message, 'error'); ev.target.value = ''; return; }
      let wb;
      try {
        if (csv) {
          // v43z271: CSV dibaca apa adanya (teks). Tanpa ini, "01/10/2010" diubah pustaka menjadi 10 Januari dan NISN/Password kehilangan angka 0 di depan.
          let teksCsv = String(e.target.result || '').replace(/^\ufeff/, '');
          const sep = teksCsv.match(/^sep=(.)\s*[\r\n]/i); let FS = sep ? sep[1] : '';
          if (sep) teksCsv = teksCsv.slice(sep[0].length);
          if (!FS) { const baris1 = teksCsv.split(/\r?\n/)[0] || ''; const n = (c) => baris1.split(c).length - 1; FS = n(';') > n(',') && n(';') >= n('\t') ? ';' : (n('\t') > n(',') ? '\t' : ','); }
          wb = XLSX.read(teksCsv, { type: 'string', raw: true, FS });
        } else wb = XLSX.read(e.target.result, { type: 'binary' });
      } catch (err) { toast('File tidak dapat dibaca: ' + (err && err.message ? err.message : err), 'error'); ev.target.value = ''; return; }
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
      let hi = rows.findIndex(r => petaKolom(r).nama !== undefined), P;
      if (hi >= 0) P = petaKolom(rows[hi]); else { hi = 0; P = { nama: 0, kelas: 1, username: 2, password: 3 }; }
      const data = rows.slice(hi + 1).filter(r => r.some(c => teks(c)) && teks(r[P.nama]));
      const ada = {}, adaNisn = {}; (state.guru.daftarSiswa || []).forEach(s => { ada[String(s.username).trim().toLowerCase()] = s; if (s.nisn) adaNisn[String(s.nisn)] = s; });
      const terpakai = Object.keys(ada); let nUser = 0, nPass = 0;
      const baru = [], ubah = [], tglBuruk = [];
      data.forEach(r => {
        const nama = teks(r[P.nama]); let tempat = P.tempat !== undefined ? teks(r[P.tempat]) : '', tgl = P.tgl !== undefined ? r[P.tgl] : '';
        if (P.ttl !== undefined && teks(r[P.ttl])) { const t = teks(r[P.ttl]), k = t.indexOf(','); if (k > 0) { tempat = tempat || t.slice(0, k).trim(); tgl = tgl || t.slice(k + 1).trim(); } else tempat = tempat || t; }
        let nisn = P.nisn !== undefined ? teks(r[P.nisn]) : ''; if (/^[\d\s-]+$/.test(nisn)) nisn = nisn.replace(/[\s-]/g, ''); if (/^\d{1,9}$/.test(nisn)) nisn = nisn.padStart(10, '0');
        // v43z271: tanggal lahir yang tidak terbaca TIDAK disimpan sebagai teks mentah; dicatat agar guru bisa memperbaikinya.
        const tglT = parseTgl(tgl), tglAda = (tgl instanceof Date) || teks(tgl) !== '';
        if (tglAda && !tglT) tglBuruk.push(nama + ' (' + (kelasOverride || (P.kelas !== undefined ? teks(r[P.kelas]) : '') || '-') + '): "' + teks(tgl) + '"');
        let username = P.username !== undefined ? teks(r[P.username]) : '';
        let password = P.password !== undefined ? teks(r[P.password]) : '';
        const rec = { nama, nisn, tempat_lahir: tempat, tanggal_lahir: tglT ? isoTgl(tgl) : '', jenis_kelamin: P.jk !== undefined ? normJk(r[P.jk]) : '' };
        const kelas = kelasOverride || (P.kelas !== undefined ? teks(r[P.kelas]) : ''); if (kelas) rec.kelas = kelas;
        const lama = (username && ada[username.toLowerCase()]) || (nisn && adaNisn[nisn]) || null;
        if (lama) {
          // v43z271: untuk siswa yang sudah ada, kolom yang KOSONG di file tidak menimpa data lama (mis. file tanpa kolom Tanggal Lahir tidak menghapus tanggal lahir).
          const u = { id: lama.id }; Object.keys(rec).forEach(k => { if (String(rec[k] == null ? '' : rec[k]).trim() !== '') u[k] = rec[k]; });
          if (password) u.password = password; if (username) u.username = username; ubah.push(u); return;
        }
        if (!username) { username = buatUsernameDariNama(nama, terpakai); nUser++; }
        terpakai.push(username.toLowerCase());
        if (!password) { password = buatPasswordAcak(); nPass++; }
        baru.push(Object.assign({ kelas: '' }, rec, { username, password }));
      });
      if (!baru.length && !ubah.length) { toast('Tidak ada baris valid. Pastikan ada kolom "Nama Peserta".', 'error'); ev.target.value = ''; return; }
      let gagal = '', nMasuk = baru.length, nLewat = 0;
      if (baru.length) { const r = await api('importSiswa', { siswaList: JSON.stringify(baru) }); if (!r.ok) gagal = r.error; else { if (typeof r.count === 'number') nMasuk = r.count; nLewat = r.dilewati || 0; } }
      for (const u of ubah) { const r = await api('updateSiswa', { siswa: JSON.stringify(u) }); if (!r.ok) gagal = r.error; }
      if (gagal) toast('Gagal impor: ' + gagal, 'error');
      else {
        let pesan = nMasuk + ' siswa baru diimpor' + (ubah.length ? ', ' + ubah.length + ' siswa lama diperbarui' : '') + '.'; if (nLewat) pesan += ' ' + nLewat + ' dilewati karena sudah terdaftar (username atau nama+kelas sama).';
        if (nUser) pesan += ' ' + nUser + ' username dibuatkan otomatis.'; if (nPass) pesan += ' ' + nPass + ' password dibuatkan otomatis.';
        toast(pesan, 'success'); $('siswa-import-kelas').value = '';
      }
      Guru.muatDaftarSiswa(); ev.target.value = '';
      if (!gagal && tglBuruk.length) {
        await Dialog.info({ judul: 'Ada Tanggal Lahir yang Tidak Terbaca', tipe: 'warning',
          pesan: '**' + tglBuruk.length + ' siswa** tersimpan TANPA Tanggal Lahir karena isinya tidak dapat dibaca atau bukan tanggal yang nyata. Siswa lainnya tidak terpengaruh.\n\n' + tglBuruk.slice(0, 10).join('\n') + (tglBuruk.length > 10 ? '\n... dan ' + (tglBuruk.length - 10) + ' lainnya' : '') + '\n\nPerbaiki di file lalu impor ulang (siswa yang sudah ada hanya diperbarui, tidak digandakan), atau isi lewat tombol Edit pada siswa terkait. Format yang dikenali: 01 Oktober 2010, 1 Okt 2010, 01/10/2010, 2010-10-01.' });
      }
    };
    if (csv) reader.readAsText(file, 'UTF-8'); else reader.readAsBinaryString(file);
  };

  // ---------------- awal: #guru dan #u=..&p=.. (hasil memindai QR kartu) ----------------
  window.addEventListener('DOMContentLoaded', () => {
    const h = location.hash || '';
    if (/^#guru/i.test(h)) pilihPortal('guru');
    else if (/^#u=/.test(h)) {
      const q = new URLSearchParams(h.slice(1));
      if (q.get('u')) { $('login-username').value = q.get('u'); $('login-password').value = q.get('p') || ''; }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* abaikan */ }
      setTimeout(() => { const b = $('btn-login-submit'); if (b) b.focus(); }, 50);
    }
  });

  return { setUser, isoTgl, tglPanjang, tampilKonfirmasiData, segarkanToken, salinTokenAktif, tampilKonfirmasiTes, kembaliKeKonfirmasiData, menuUser, toggleSandi, pilihPortal,
    bukaDaftar, bukaInfo, muatUlangSoal, tutupModal, renderSoal, qrMatrix, qrSvg, bukaKartuLogin, cetakKartuLogin };
})();
window.Anbk = Anbk;
