/* ============================================================================
   LEADERBOARD — KECUALIKAN SISWA TERINDIKASI CURANG (v43z189)
   - Guru mencentang siswa (atau klik tombol "Kecualikan" di barisnya), memilih alasan, lalu siswa
     dikeluarkan dari peringkat Leaderboard di Portal Guru DAN Portal Siswa.
   - Nilai asli di Rekap Nilai TIDAK berubah. Guru bisa mengembalikan siswa kapan saja.
   - Data tersimpan di server (config.lbKecuali) lewat aksi getLbKecuali / setLbKecuali / batalLbKecuali.
   - Dimuat SETELAH leaderboard.js. Bila berkas ini tidak ikut terunggah, Leaderboard tetap jalan seperti biasa.
   ============================================================================ */
'use strict';
const LbKecuali = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const ALASAN = ['Terdeteksi curang', 'Tidak jujur / dikerjakan orang lain', 'Menggunakan alat bantu terlarang', 'Pelanggaran tata tertib ujian', 'Lainnya'];
  const K = { peta: {}, dimuat: false, pilih: { lb: new Set(), ls: new Set() }, papanModal: 'lb', modal: null, alasan: ALASAN[0], sibuk: false, buka: false };

  const peta = () => K.peta;
  const jumlah = () => Object.keys(K.peta).length;

  async function muat() {
    try {
      const r = await api('getLbKecuali', {});
      if (r && r.ok) { K.peta = r.data || {}; K.dimuat = true; }
    } catch (e) { /* server lama / mode lokal: daftar kosong, Leaderboard tetap tampil */ }
    return K.peta;
  }

  const sidDari = (id) => String(id || '').indexOf('id:') === 0 ? String(id).slice(3) : '';
  // dua papan memakai daftar yang sama: 'lb' = Leaderboard (Literasi & Numerasi), 'ls' = Leaderboard Survei
  const WADAH = { lb: 'lb-tabel', ls: 'ls-tabel' };
  const hasilPapan = (p) => { try { return p === 'ls' ? LeaderboardSurvei._S.hasil : Leaderboard._S.hasil; } catch (e) { return null; } };
  const segarkan = () => { try { Leaderboard.render(); } catch (e) { } try { if (window.LeaderboardSurvei) LeaderboardSurvei.render(); } catch (e) { } };

  // ---------- tampilan di halaman Leaderboard ----------
  function htmlBar(p) {
    p = p || 'lb'; const n = K.pilih[p].size;
    return `<div class="lbk-bar${n ? ' aktif' : ''}" id="lbk-bar-${p}">
      <i class="fa-solid fa-user-slash lbk-bar-ico"></i>
      <span class="lbk-bar-teks">Centang siswa yang <b>curang / tidak jujur</b>, lalu keluarkan dari peringkat. <b id="lbk-n-${p}">${n}</b> dipilih.</span>
      <button type="button" class="lbk-btn-utama" id="lbk-btn-kec-${p}" ${n ? '' : 'disabled'} onclick="LbKecuali.bukaModal(null, '${p}')">Kecualikan yang dipilih</button></div>`;
  }
  function htmlPanel() {
    const ids = Object.keys(K.peta);
    if (!ids.length) return '';
    ids.sort((a, b) => String(K.peta[a].nama).localeCompare(String(K.peta[b].nama), 'id'));
    const tgl = (w) => { try { return new Date(w).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };
    const baris = ids.map(id => { const d = K.peta[id];
      return `<tr><td class="lbk-nm">${esc(d.nama || '(tanpa nama)')}</td><td>${esc(d.kelas || '-')}</td><td><span class="lbk-tag">${esc(d.alasan || 'Lainnya')}</span>${d.catatan ? `<div class="lbk-cat">${esc(d.catatan)}</div>` : ''}</td><td class="lbk-tg">${esc(tgl(d.waktu))}</td>
        <td class="lbk-aksi"><button type="button" class="lbk-btn-balik" onclick="LbKecuali.kembalikan(['${esc(id)}'], this)"><i class="fa-solid fa-rotate-left"></i> Kembalikan</button></td></tr>`; }).join('');
    return `<div class="lbk-panel${K.buka ? ' buka' : ''}"><button type="button" class="lbk-panel-kepala" aria-expanded="${K.buka}" onclick="LbKecuali.togglePanel()">
        <span class="lbk-medali"><i class="fa-solid fa-shield-halved"></i></span><span class="lbk-pj"><b>Dikecualikan dari Leaderboard</b><small>${ids.length} siswa tidak tampil di peringkat (Portal Guru &amp; Portal Siswa). Nilai di Rekap Nilai tetap.</small></span><i class="fa-solid fa-chevron-down lbk-chev"></i></button>
      <div class="lbk-panel-isi"><div class="lbk-scroll"><table class="lbk-tabel"><thead><tr><th>Nama Siswa</th><th>Kelas</th><th>Alasan</th><th>Tanggal</th><th></th></tr></thead><tbody>${baris}</tbody></table></div></div></div>`;
  }
  function togglePanel() { K.buka = !K.buka; segarkan(); }

  function pilihSatu(sid, on, p) { p = p || 'lb'; if (on) K.pilih[p].add(sid); else K.pilih[p].delete(sid); perbaruiBar(p); }
  function pilihSemua(on, p) {
    p = p || 'lb';
    document.querySelectorAll('#' + WADAH[p] + ' input.lbk-cek[data-sid]').forEach(cb => {
      cb.checked = on; const s = cb.getAttribute('data-sid'); if (on) K.pilih[p].add(s); else K.pilih[p].delete(s);
      const tr = cb.closest('tr'); if (tr) tr.classList.toggle('lbk-dipilih', on);
    });
    perbaruiBar(p);
  }
  function perbaruiBar(p) {
    const n = K.pilih[p].size, bar = $('lbk-bar-' + p); if (!bar) return;
    bar.classList.toggle('aktif', n > 0); $('lbk-n-' + p).textContent = n; $('lbk-btn-kec-' + p).disabled = !n;
    const sem = document.querySelector('#' + WADAH[p] + ' input.lbk-cek-semua');
    if (sem) { const cbs = [...document.querySelectorAll('#' + WADAH[p] + ' input.lbk-cek[data-sid]')]; sem.checked = cbs.length > 0 && cbs.every(c => c.checked); }
  }
  // dipakai leaderboard.js / leaderboard-survei.js saat menggambar ulang tabel
  const dipilih = (sid, p) => K.pilih[p || 'lb'].has(sid);

  // ---------- jendela moderasi ----------
  function bukaModal(ids, p) {
    p = p || 'lb'; K.papanModal = p;
    const daftar = ids ? [].concat(ids) : [...K.pilih[p]];
    const h = hasilPapan(p);
    const info = {}; if (h) h.rows.forEach(r => { info[r.sid] = r; });
    const pilihan = daftar.filter(s => info[s]);
    if (!pilihan.length) { toast('Pilih minimal satu siswa dulu.', 'error'); return; }
    K.modal = pilihan; K.alasan = ALASAN[0];
    tutupModal(true);
    const el = document.createElement('div'); el.id = 'lbk-modal'; el.className = 'lbk-ov';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lbk-judul');
    const chips = pilihan.slice(0, 12).map(s => `<span class="lbk-chip-siswa">${esc(info[s].nama)} · ${esc(info[s].kelas)}</span>`).join('') + (pilihan.length > 12 ? `<span class="lbk-chip-siswa lbk-lagi">+${pilihan.length - 12} lainnya</span>` : '');
    el.innerHTML = `<div class="lbk-kartu"><div class="lbk-kepala"><span class="lbk-lencana"><i class="fa-solid fa-user-slash"></i></span>
        <div><div class="lbk-eyebrow">Moderasi Peringkat</div><h3 id="lbk-judul">Kecualikan dari Leaderboard</h3></div></div><div class="lbk-garis"><i></i></div>
      <p class="lbk-ket">${pilihan.length} siswa akan dikeluarkan dari peringkat (Portal Guru &amp; Portal Siswa):</p><div class="lbk-chips-siswa">${chips}</div>
      <div class="lbk-label">Alasan</div><div class="lbk-alasan" id="lbk-alasan">${ALASAN.map((a, i) => `<button type="button" class="lbk-pil${i === 0 ? ' on' : ''}" data-a="${i}">${esc(a)}</button>`).join('')}</div>
      <div class="lbk-label">Catatan (opsional)</div><textarea id="lbk-catatan" maxlength="300" placeholder="mis. jawaban identik dengan teman, dikerjakan orang lain..."></textarea>
      <div class="lbk-info"><i class="fa-solid fa-shield-halved"></i><span>Nilai asli siswa di Rekap Nilai <b>tidak berubah</b>; hanya peringkat Leaderboard yang dikeluarkan. Berlaku di Leaderboard dan Leaderboard Survei. Anda bisa mengembalikannya kapan saja.</span></div>
      <div class="lbk-tombol"><button type="button" class="lbk-batal" onclick="LbKecuali.tutupModal()">Batal</button><button type="button" class="lbk-ok" id="lbk-ok" onclick="LbKecuali.simpan()"><i class="fa-solid fa-user-slash"></i> Kecualikan</button></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { if (e.target === el) tutupModal(); });
    el.querySelectorAll('.lbk-pil').forEach(b => b.addEventListener('click', () => {
      K.alasan = ALASAN[Number(b.getAttribute('data-a'))]; el.querySelectorAll('.lbk-pil').forEach(x => x.classList.toggle('on', x === b)); }));
    document.addEventListener('keydown', escTutup);
    requestAnimationFrame(() => el.classList.add('tampil'));
  }
  const escTutup = (e) => { if (e.key === 'Escape') tutupModal(); };
  function tutupModal(cepat) {
    const el = $('lbk-modal'); document.removeEventListener('keydown', escTutup);
    if (!el) return; if (cepat) { el.remove(); return; }
    el.classList.remove('tampil'); setTimeout(() => el.remove(), 180);
  }
  async function simpan() {
    if (K.sibuk || !K.modal || !K.modal.length) return;
    K.sibuk = true; const ok = $('lbk-ok'); if (ok) { ok.disabled = true; ok.classList.add('sedang'); }
    try {
      const r = await api('setLbKecuali', { siswaIds: K.modal, alasan: K.alasan, catatan: ($('lbk-catatan') || {}).value || '' });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal menyimpan. Pastikan fungsi cbt-api sudah di-deploy ulang.');
      K.peta = r.data || K.peta; K.pilih.lb.clear(); K.pilih.ls.clear(); tutupModal();
      toast(r.jumlah + ' siswa dikecualikan dari Leaderboard.', 'success'); K.buka = true; segarkan();
    } catch (e) { toast((e && e.message) || 'Gagal menyimpan.', 'error'); if (ok) { ok.disabled = false; ok.classList.remove('sedang'); } }
    finally { K.sibuk = false; }
  }
  async function kembalikan(ids, btn) {
    if (K.sibuk) return; K.sibuk = true; if (btn) btn.disabled = true;
    try {
      const r = await api('batalLbKecuali', { siswaIds: ids });
      if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal mengembalikan siswa.');
      K.peta = r.data || {}; toast('Siswa dikembalikan ke Leaderboard.', 'success'); segarkan();
    } catch (e) { toast((e && e.message) || 'Gagal mengembalikan siswa.', 'error'); if (btn) btn.disabled = false; }
    finally { K.sibuk = false; }
  }

  return { muat, peta, jumlah, htmlBar, htmlPanel, togglePanel, pilihSatu, pilihSemua, dipilih, bukaModal, tutupModal, simpan, kembalikan, sidDari, _K: K };
})();

window.LbKecuali = LbKecuali; // v43z190: const global tidak otomatis jadi properti window
