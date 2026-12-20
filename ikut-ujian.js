/* ============================================================================
   v43z388 — KEIKUTSERTAAN PER SISWA.
   Guru  : Rekap Keikutsertaan > "Kartu per siswa" (ketuk kartu untuk rincian).
   Siswa : menu "Ujian Saya" di portal, plus kartu ajakan di Beranda.
   Sumber data: aksi getIkutUjian (server). Dimuat SETELAH rekap-ikut.js dan portal-siswa.js.
   ============================================================================ */
'use strict';
const IkutUjian = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const STATUS = {
    terlewat: { label: 'Terlewat', ikon: 'fa-circle-exclamation' },
    bisa: { label: 'Sedang dibuka', ikon: 'fa-door-open' },
    gantung: { label: 'Belum dikumpulkan', ikon: 'fa-hourglass-end' },
    sedang: { label: 'Sedang dikerjakan', ikon: 'fa-pen-to-square' },
    nanti: { label: 'Belum dibuka', ikon: 'fa-calendar' },
    sudah: { label: 'Sudah ikut', ikon: 'fa-circle-check' }
  };
  const URUT = ['terlewat', 'bisa', 'gantung', 'sedang', 'nanti', 'sudah'];
  const tgl = (v) => { const d = new Date(v); return !v || isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const jumlah = (s, k) => s.r.filter(x => x[1] === k).length;

  function ket(d, x) {
    const u = d.ujian[x[0]];
    if (x[1] === 'sudah') return tgl(x[2]) ? 'Selesai ' + tgl(x[2]) : 'Selesai';
    if (x[1] === 'nanti') return tgl(x[2]) ? 'Dibuka ' + tgl(x[2]) : '';
    if (x[1] === 'terlewat') return tgl(u.selesai) ? 'Jadwal sampai ' + tgl(u.selesai) : (tgl(u.mulai) ? 'Jadwal ' + tgl(u.mulai) : '');
    if (x[1] === 'bisa') return 'Bisa dikerjakan';
    return '';
  }
  // peta perjalanan: satu ruas per ujian, urut jadwal
  const peta = (d, s) => `<div class="iu-peta${s.r.length > 30 ? ' padat' : ''}" role="img" aria-label="${URUT.filter(k => jumlah(s, k)).map(k => jumlah(s, k) + ' ' + STATUS[k].label.toLowerCase()).join(', ') || 'Belum ada ujian'}">${s.r.map(x => `<i class="iu-${x[1]}" title="${esc(d.ujian[x[0]].judul + ': ' + STATUS[x[1]].label)}"></i>`).join('')}</div>`;
  const rincian = (d, s, bisaKerja, petaTok) => URUT.filter(k => jumlah(s, k)).map(k => `<section class="iu-grup iu-${k}"><h4><i class="fa-solid ${STATUS[k].ikon}" aria-hidden="true"></i>${STATUS[k].label}<b>${jumlah(s, k)}</b></h4><ul>${
    s.r.filter(x => x[1] === k).reverse().map(x => `<li><span>${esc(d.ujian[x[0]].judul)}</span>${bisaKerja && k === 'bisa' ? '<button type="button" class="iu-kerja" onclick="IkutUjian.kerjakan()">Kerjakan <i class="fa-solid fa-play" aria-hidden="true"></i></button>' : `<small>${esc(ket(d, x))}</small>`}${petaTok && (k === 'terlewat' || k === 'bisa') ? barisTokenLayar(d, s, x, petaTok) : ''}</li>`).join('')}</ul></section>`).join('') || '<p class="iu-kosong">Belum ada ujian untuk ditampilkan.</p>';

  const judulTerlewat = (d, s) => s.r.filter(x => x[1] === 'terlewat').map((x, i) => (i + 1) + '. ' + d.ujian[x[0]].judul);
  const pesanSiswa = (d, s) => `Bapak/Ibu Guru, saya ${s.nama} (kelas ${s.kelas || '-'}). Ujian berikut belum saya ikuti:\n${judulTerlewat(d, s).join('\n')}\nMohon arahan untuk ujian susulan. Terima kasih.`;
  // v43z479/v43z480 (khusus guru): daftar yang disalin memuat ujian terlewat DAN yang sedang dibuka, masing-masing dengan token-nya,
  // supaya guru tinggal mengirim ke siswa. Token diambil dari getDaftarUjian (aksi lama), bukan dari getIkutUjian: server tidak berubah.
  const ADA_TOKEN = (x) => x[1] === 'terlewat' || x[1] === 'bisa';
  const CATAT = { nonaktif: 'Ujian nonaktif, aktifkan dulu', susulan: 'Perlu dibuka susulan atau token siswa', hilang: 'Ujian tidak ditemukan' };
  // v43z480: apakah token itu benar-benar bisa dipakai siswa sekarang? ok | nonaktif | susulan | hilang
  function infoToken(u, siswaId, k) {
    if (!u) return 'hilang';
    if (u.status !== 'aktif') return 'nonaktif';
    if (k === 'terlewat' && typeof tokenSusulanBuka_ === 'function' && typeof siswaDiaktifkanKhusus_ === 'function' && !(tokenSusulanBuka_(u) || siswaDiaktifkanKhusus_(u, siswaId))) return 'susulan';
    return 'ok';
  }
  const tokenDari = (u) => (u && u.token ? String(u.token) : '(belum ada)');
  const barisToken = (d, s, petaTok) => s.r.filter(ADA_TOKEN).map((x, i) => (i + 1) + '. ' + d.ujian[x[0]].judul + '. TOKEN: ' + tokenDari(petaTok.get(String(d.ujian[x[0]].id))));
  const pesanGuru = (d, s, petaTok) => `${s.nama} (kelas ${s.kelas || '-'}) belum mengikuti:\n${barisToken(d, s, petaTok).join('\n')}`;
  // tampilan di layar rincian siswa: token + penanda bila belum bisa dipakai
  function barisTokenLayar(d, s, x, petaTok) {
    const u = petaTok.get(String(d.ujian[x[0]].id)), cat = infoToken(u, s.id, x[1]);
    return `<small class="iu-tok">TOKEN <b>${esc(u && u.token ? u.token : '-')}</b>${cat === 'ok' ? '' : `<em class="iu-tok-p"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ${esc(CATAT[cat])}</em>`}</small>`;
  }
  // kalimat peringatan singkat untuk pemberitahuan setelah menyalin (isi salinan tetap bersih, siap dikirim ke siswa)
  const ringkasPeringatan = (cats) => {
    const n = (c) => cats.filter(x => x === c).length, h = [];
    if (n('nonaktif')) h.push(n('nonaktif') + ' ujian masih nonaktif');
    if (n('susulan')) h.push(n('susulan') + ' ujian perlu dibuka susulan atau token siswa');
    if (n('hilang')) h.push(n('hilang') + ' ujian tidak ditemukan');
    return h.length ? ' Perhatian: ' + h.join(', ') + ' (token belum bisa dipakai siswa).' : '';
  };
  // v43z481 — HEMAT EGRESS. Peta id ujian -> objek ujian guru, dengan urutan sumber:
  //  1. hasil pengambilan sebelumnya (G.uj) yang masih baru (< 5 menit) dan mencakup ujian yang dibutuhkan: TANPA permintaan;
  //  2. untuk TAMPILAN di layar saja: daftar ujian yang sudah dimuat menu lain (state.guru.ujianList) atau G.uj lama (token ujian tidak berubah): TANPA permintaan;
  //  3. selain itu SATU permintaan getDaftarUjian; beberapa pemanggil yang bersamaan berbagi permintaan yang sama.
  // Tombol Segarkan menandai data basi (G.ujWaktu = 0) sehingga salinan berikutnya mengambil ulang. Gagal memuat -> data tersimpan (segar=false).
  const TTL_UJ = 5 * 60000;
  const idPerlu = (d, daftar) => [...new Set([].concat(...daftar.map(s => s.r.filter(ADA_TOKEN).map(x => String(d.ujian[x[0]].id)))))];
  // v43z483: menu lain (Kelola Ujian dll.) mengganti state.guru.ujianList setiap memuat ulang daftar ujian, mis. setelah guru membuka Susulan/Token Siswa.
  // Bila daftar itu sudah diganti sejak pengambilan terakhir, data saya dianggap basi (tanpa menunggu 5 menit).
  const daftarBerganti = () => !!G.uj && !!state.guru && state.guru.ujianList !== G.refList;
  async function petaUjian(untukSalin, perlu) {
    const dari = (daftar) => new Map((daftar || []).map(u => [String(u.id), u]));
    const cukup = (m) => !!m && perlu.every(id => m.has(id));
    const berganti = daftarBerganti();
    if (G.uj && !berganti && Date.now() - G.ujWaktu < TTL_UJ && cukup(G.uj)) return { peta: G.uj, segar: true };
    if (!untukSalin) {
      if (G.uj && !berganti && cukup(G.uj)) return { peta: G.uj, segar: true };
      const lain = dari(state.guru && state.guru.ujianList);
      if (cukup(lain)) { if (berganti) { G.uj = lain; G.refList = state.guru.ujianList; } return { peta: lain, segar: true }; }
      if (cukup(G.uj)) return { peta: G.uj, segar: true };
    }
    if (!G.janjiUj) {
      G.janjiUj = api('getDaftarUjian', { guruId: state.user.id }).then(r => {
        if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal memuat token ujian.');
        G.uj = dari(r.data); G.ujWaktu = Date.now(); G.refList = state.guru && state.guru.ujianList;
      }).finally(() => { G.janjiUj = null; });
    }
    try { await G.janjiUj; return { peta: G.uj, segar: true }; }
    catch (e) {
      const lama = cukup(G.uj) ? G.uj : dari(state.guru && state.guru.ujianList);
      if (cukup(lama)) return { peta: lama, segar: false };
      throw e;
    }
  }
  async function salin(teks, info) {
    try { await navigator.clipboard.writeText(teks); }
    catch (e) { const a = document.createElement('textarea'); a.value = teks; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
    toast(info || 'Daftar ujian terlewat disalin.', 'success');
  }
  const ambil = async (payload) => { const r = await api('getIkutUjian', payload); if (!r || !r.ok) throw new Error((r && r.error) || 'Gagal memuat data.'); return r; };

  // ======================== SISWA ========================
  const P = { uid: null, d: null, waktu: 0, janji: null, saring: 'semua', galat: '', kirim: false };
  function lupakan() { P.waktu = 0; }
  function muatSiswa() {
    if (P.uid !== state.user.id) { P.uid = state.user.id; P.d = null; P.waktu = 0; P.saring = 'semua'; P.janji = null; P.kirim = false; }
    if (P.d && Date.now() - P.waktu < 30000) return Promise.resolve();
    if (!P.janji) {
      const uid = P.uid; P.galat = '';
      P.janji = ambil({ siswaId: uid }).then(r => { if (P.uid === uid) { P.d = r; P.waktu = Date.now(); } })
        .catch(e => { P.galat = e.message || 'Gagal memuat data.'; }).finally(() => { P.janji = null; });
    }
    return P.janji;
  }
  async function portal() {
    const janji = muatSiswa(); gambarPortal(); await janji; gambarPortal();
  }
  // v43z401: animasi berhenti selagi elemennya tidak terlihat (hemat baterai)
  const pengamat = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach(e => e.target.classList.toggle('jeda', !e.isIntersecting))) : null;
  function jedaDiLuar(el) { if (pengamat) pengamat.observe(el); }
  function gambarPortal() {
    if (pengamat) document.querySelectorAll('#iu-portal .iu-chips button, #iu-portal .iu-kerja').forEach(el => pengamat.unobserve(el));
    const w = $('iu-portal'); if (!w) return;
    if (!P.d) { w.innerHTML = P.galat ? `<div class="sw-card iu-kosong">${esc(P.galat)}<br><button type="button" class="sw-btn solid" onclick="IkutUjian.ulang()">Coba lagi</button></div>` : '<div class="sw-skel" style="height:180px"></div>'; return; }
    const d = P.d, s = d.siswa[0], lewat = jumlah(s, 'terlewat'), sudah = jumlah(s, 'sudah'), buka = jumlah(s, 'bisa');
    const tampil = P.saring === 'semua' ? s : Object.assign({}, s, { r: s.r.filter(x => x[1] === P.saring) });
    w.innerHTML = `<div class="iu-hero${lewat ? ' ada' : ''}">
        <div class="iu-angka"><b>${lewat || sudah}</b><span>${lewat ? 'ujian terlewat' : 'ujian sudah kamu ikuti'}</span></div>
        <p>${lewat ? 'Beri tahu gurumu supaya bisa diatur ujian susulan.' : (buka ? 'Tidak ada yang terlewat. Ada ujian yang sedang dibuka untukmu.' : 'Tidak ada ujian yang terlewat.')}</p>
        ${peta(d, s)}
        <div class="iu-legenda">${URUT.filter(k => jumlah(s, k)).map(k => `<span><i class="iu-${k}"></i>${STATUS[k].label} ${jumlah(s, k)}</span>`).join('')}</div>
        ${lewat ? `<div class="iu-aksi"><button type="button" class="iu-btn emas" onclick="IkutUjian.kirimGuru()"${P.kirim ? ' disabled' : ''}><i class="fa-solid fa-paper-plane"></i> Kirim ke Guru</button><button type="button" class="iu-btn" onclick="IkutUjian.whatsapp()"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button><button type="button" class="iu-btn" onclick="IkutUjian.salinSaya()"><i class="fa-solid fa-copy"></i> Salin</button></div>` : ''}
      </div>
      <div class="iu-chips">${['semua', 'terlewat', 'bisa', 'sudah'].map(k => `<button type="button"${k === 'terlewat' && !lewat ? ' class="nol"' : ''} aria-pressed="${P.saring === k}" onclick="IkutUjian.saring('${k}')"><i class="fa-solid ${k === 'semua' ? 'fa-layer-group' : STATUS[k].ikon}" aria-hidden="true"></i>${k === 'semua' ? 'Semua' : STATUS[k].label}<b>${k === 'semua' ? s.r.length : jumlah(s, k)}</b></button>`).join('')}</div>
      <div class="iu-daftar">${rincian(d, tampil, true)}</div>`;
    w.querySelectorAll('.iu-chips button[aria-pressed="true"], .iu-kerja').forEach(jedaDiLuar);
  }
  // v43z397: percikan warna-warni saat ikon "terlewat" diketuk, lalu buka daftar
  function ledakan(b, lanjut) {
    const m = b.querySelector('.iu-medali');
    if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) return lanjut();
    if (b.classList.contains('tekan')) return;
    b.classList.add('tekan');
    const warna = ['#ffd166', '#ff5d8f', '#a66bff', '#38d9ff', '#4ade80'];
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('em'); p.className = 'iu-percik'; p.setAttribute('aria-hidden', 'true');
      p.style.cssText = `--a:${i * 360 / 14}deg;--c:${warna[i % warna.length]}`;
      m.appendChild(p);
    }
    setTimeout(() => { b.classList.remove('tekan'); m.querySelectorAll('.iu-percik').forEach(p => p.remove()); if (document.contains(b)) lanjut(); }, 650);
  }
  async function ajakan(isi) {
    await muatSiswa();
    const k = isi.querySelector('.sw-konten'); if (!k || !P.d || !document.contains(k)) return;
    const s = P.d.siswa[0], lewat = jumlah(s, 'terlewat');
    k.querySelectorAll('.iu-ajak').forEach(e => e.remove());
    const b = document.createElement('button'); b.type = 'button'; b.className = 'iu-ajak' + (lewat ? ' ada' : '');
    b.onclick = () => ledakan(b, () => PortalSiswa.buka('ujianku'));
    b.innerHTML = `<span class="iu-medali"><i class="fa-solid ${lewat ? 'fa-bell' : 'fa-list-check'}" aria-hidden="true"></i></span><span class="iu-ajak-teks"><b>${lewat ? lewat + ' ujian terlewat' : 'Ujian Saya'}</b><small>${jumlah(s, 'sudah')} sudah diikuti. Ketuk untuk melihat daftarnya.</small></span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i>`;
    const hero = k.querySelector('.sw-hero'); if (hero) hero.after(b); else k.prepend(b);
    jedaDiLuar(b);
  }
  async function kirimGuru() {
    if (P.kirim || !P.d) return;
    const pesan = pesanSiswa(P.d, P.d.siswa[0]);
    if (!(await Dialog.konfirmasi({ judul: 'Kirim ke Guru?', pesan, tipe: 'info', ikon: 'fa-paper-plane', teksYa: 'Kirim' }))) return;
    P.kirim = true; gambarPortal();
    let r; try { r = await api('kirimSaran', { kategori: 'guru', pesan }); } catch (e) { r = null; }
    if (r && r.ok) toast('Terkirim. Guru dapat membacanya di Saran & Masukan.', 'success');
    else { P.kirim = false; toast((r && r.error) || 'Gagal mengirim. Coba lagi.', 'error'); }
    gambarPortal();
  }
  const whatsapp = () => { if (P.d) window.open('https://wa.me/?text=' + encodeURIComponent(pesanSiswa(P.d, P.d.siswa[0])), '_blank', 'noopener'); };
  const salinSaya = () => { if (P.d) salin(pesanSiswa(P.d, P.d.siswa[0])); };
  const saring = (k) => { P.saring = k; gambarPortal(); };
  const ulang = () => { lupakan(); portal(); };
  // v43z391: ke layar token yang sama dengan tombol "Mulai Simulasi" (token & urutan ujian tetap diperiksa di sana)
  const kerjakan = () => { lupakan(); PortalSiswa.mulaiSimulasi(); };

  // ======================== GURU ========================
  const G = { uid: null, d: null, waktu: 0, memuat: false, kelas: '', saring: 'semua', cari: '', galat: '', tampil: 60, uj: null, ujWaktu: 0, janjiUj: null, refList: null };
  function pasang() {
    const sec = $('tab-rekap-ikut'); if (!sec || $('iu-switch')) return !!sec;
    const sw = document.createElement('div'); sw.id = 'iu-switch'; sw.className = 'iu-switch';
    sw.innerHTML = '<button type="button" data-m="ujian" aria-pressed="true"><i class="fa-solid fa-table-list"></i> Rekap per simulasi</button><button type="button" data-m="siswa" aria-pressed="false"><i class="fa-solid fa-id-badge"></i> Kartu per siswa</button>';
    const root = document.createElement('div'); root.id = 'iu-guru'; root.className = 'iu-guru';
    const kepala = sec.querySelector('header'); if (kepala) kepala.after(sw); else sec.prepend(sw);
    sec.appendChild(root);
    sw.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-m]'); if (!b) return;
      const siswa = b.dataset.m === 'siswa';
      sec.classList.toggle('iu-mode', siswa);
      sw.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      if (siswa) muatGuru(false);
    });
    return true;
  }
  async function muatGuru(paksa) {
    const uid = state.user.id;
    if (G.uid !== uid) Object.assign(G, { uid, foto: null, d: null, waktu: 0, kelas: '', saring: 'semua', cari: '', uj: null, ujWaktu: 0, janjiUj: null, refList: null });
    if (G.memuat) return;
    kerangka();
    if (!paksa && G.d && Date.now() - G.waktu < 60000) { gambarGuru(); return; }
    G.memuat = true; G.galat = ''; gambarGuru(); muatFoto(uid);
    try { const r = await ambil(paksa ? { paksa: true } : {}); if (G.uid === uid) { G.d = r; G.waktu = Date.now(); } }
    catch (e) { G.galat = e.message || 'Gagal memuat data.'; }
    G.memuat = false; kerangka(true); gambarGuru();
  }
  // v43z397: foto/karakter profil di kartu, dari aksi lama getDaftarSiswa (server tidak perlu diubah)
  async function muatFoto(uid) {
    try {
      const r = await api('getDaftarSiswa', {});
      if (G.uid !== uid) return;
      if (!r || !r.ok) throw new Error('foto');
      G.foto = new Map((r.data || []).map(x => [String(x.id), x.foto || '']));
      gambarGuru();
    } catch (e) { if (G.uid === uid) { G.foto = G.foto || new Map(); gambarGuru(); } }   // gagal: karakter bawaan
  }
  function avatar(s) {
    if (typeof FotoProfil === 'undefined' || !FotoProfil.avatarHtml) return esc(s.nama.trim().charAt(0).toUpperCase() || '?');
    if (!G.foto) return '<span class="iu-muat"></span>';
    const f = String((G.foto && G.foto.get(String(s.id))) || ''), kar = f.slice(0, 4) === 'kar:';
    return FotoProfil.avatarHtml(s.nama, kar ? '' : f, 'iu-foto', s.id || s.nama, kar ? f : '');
  }
  function kerangka(ulangi) {
    const w = $('iu-guru'); if (!w || (w.firstChild && !ulangi)) return;
    const kelas = G.d ? [...new Set(G.d.siswa.map(s => s.kelas || '-'))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true })) : [];
    w.innerHTML = `<div class="iu-bar"><input type="search" id="iu-cari" placeholder="Cari nama siswa" autocomplete="off" aria-label="Cari nama siswa" value="${esc(G.cari)}">
      <select id="iu-kelas" aria-label="Kelas"><option value="">Semua kelas</option>${kelas.map(k => `<option value="${esc(k)}"${G.kelas === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>
      <select id="iu-saring" aria-label="Tampilkan"><option value="semua">Semua siswa</option><option value="terlewat">Ada yang terlewat</option><option value="lengkap">Tidak ada yang terlewat</option></select>
      <button type="button" class="secondary" id="iu-segar"><i class="fa-solid fa-rotate"></i> Segarkan</button>
      <button type="button" class="secondary" id="iu-salin-kelas" title="Pilih kelas dulu, lalu salin daftar ujian terlewat dan sedang dibuka beserta tokennya"><i class="fa-solid fa-copy"></i> Salin per kelas</button></div><p class="iu-info" id="iu-info" aria-live="polite"></p><div class="iu-grid" id="iu-grid"></div>`;
    $('iu-saring').value = G.saring;
    $('iu-cari').oninput = (e) => { G.cari = e.target.value; G.tampil = 60; gambarGuru(); };
    $('iu-kelas').onchange = (e) => { G.kelas = e.target.value; G.tampil = 60; labelSalinKelas(); gambarGuru(); };
    $('iu-saring').onchange = (e) => { G.saring = e.target.value; G.tampil = 60; gambarGuru(); };
    $('iu-segar').onclick = () => { G.ujWaktu = 0; muatGuru(true); };   // v43z481: Segarkan juga menandai token ujian basi (salinan berikutnya mengambil ulang)
    $('iu-salin-kelas').onclick = (e) => salinKelas(e.currentTarget);
    labelSalinKelas();
    $('iu-grid').onclick = (e) => {
      if (e.target.closest('.iu-lagi')) { G.tampil += 120; gambarGuru(); return; }
      const c = e.target.closest('.iu-kartu'); if (c) bukaRincian(c.dataset.id, c);
    };
  }
  function gambarGuru() {
    const g = $('iu-grid'), info = $('iu-info'); if (!g) return;
    if (!G.d) { g.innerHTML = `<p class="iu-kosong">${G.galat ? esc(G.galat) + ' Tekan Segarkan untuk mencoba lagi.' : 'Memuat kartu siswa...'}</p>`; info.textContent = ''; return; }
    const q = G.cari.trim().toLowerCase();
    const list = G.d.siswa.filter(s => (!G.kelas || (s.kelas || '-') === G.kelas) && (!q || s.nama.toLowerCase().indexOf(q) >= 0) && (G.saring === 'semua' || (G.saring === 'terlewat') === jumlah(s, 'terlewat') > 0))
      .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'));
    info.textContent = (G.memuat ? 'Memperbarui... ' : (G.galat ? G.galat + ' Data lama ditampilkan. ' : '')) + list.length + ' siswa, ' + list.filter(s => jumlah(s, 'terlewat')).length + ' punya ujian terlewat.';
    g.innerHTML = list.slice(0, G.tampil).map(s => {
      const lewat = jumlah(s, 'terlewat');
      return `<button type="button" class="iu-kartu${lewat ? ' ada' : ''}" data-id="${esc(s.id)}"><span class="iu-av" aria-hidden="true">${avatar(s)}</span><span class="iu-id"><span class="iu-nama">${esc(s.nama)}</span><span class="iu-kls">Kelas ${esc(s.kelas || '-')}</span></span><span class="iu-lencana">${lewat ? lewat + ' terlewat' : 'Tak ada terlewat'}</span>${peta(G.d, s)}<span class="iu-hitung"><b>${jumlah(s, 'sudah')}</b> sudah diikuti</span><span class="iu-lihat">Lihat rincian <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></span></button>`;
    }).join('') + (list.length > G.tampil ? `<button type="button" class="secondary iu-lagi">Tampilkan ${Math.min(120, list.length - G.tampil)} siswa lagi</button>` : '') || '<p class="iu-kosong">Tidak ada siswa pada pilihan ini.</p>';
  }
  // v43z479/v43z480: salin daftar (terlewat + sedang dibuka) lengkap dengan token TERBARU. Tombol dikunci selagi token dimuat.
  async function salinDenganToken(tombol, s, segarkanLayar) {
    if (tombol.disabled) return;
    tombol.disabled = true;
    try {
      const { peta: pt, segar } = await petaUjian(true, idPerlu(G.d, [s]));
      const cats = s.r.filter(ADA_TOKEN).map(x => infoToken(pt.get(String(G.d.ujian[x[0]].id)), s.id, x[1]));
      await salin(pesanGuru(G.d, s, pt), 'Daftar ujian dan token disalin.' + ringkasPeringatan(cats) + (segar ? '' : ' Token dari data tersimpan (gagal memuat yang terbaru).'));
      if (segarkanLayar) segarkanLayar(pt);
    } catch (err) { toast((err && err.message) || 'Gagal memuat token ujian.', 'error'); }
    finally { tombol.disabled = false; }
  }
  // v43z481: tombol menyebut kelas yang akan disalin (isi salinan hanya mengikuti kelas terpilih, bukan kolom cari / filter lain)
  function labelSalinKelas() {
    const t = $('iu-salin-kelas'); if (!t) return;
    t.innerHTML = '<i class="fa-solid fa-copy"></i> ' + (G.kelas ? 'Salin kelas ' + esc(G.kelas) + ' + token' : 'Salin per kelas');
    t.title = G.kelas ? 'Salin ujian terlewat dan sedang dibuka untuk SEMUA siswa kelas ' + G.kelas + ', lengkap dengan token dan nama siswa (kolom cari tidak berpengaruh)' : 'Pilih kelas dulu, lalu salin daftar ujian terlewat dan sedang dibuka beserta token';
    t.classList.toggle('iu-redup', !G.kelas);
  }
  // v43z480: satu pesan untuk SATU KELAS (kelas yang dipilih di filter): per ujian, tokennya dan nama siswa yang belum mengikuti
  async function salinKelas(tombol) {
    if (tombol.disabled) return;
    if (!G.d) { toast('Data belum dimuat. Tunggu sebentar lalu coba lagi.'); return; }
    if (!G.kelas) { toast('Pilih kelas dulu pada pilihan kelas, lalu tekan Salin per kelas.'); return; }
    const grup = new Map();
    G.d.siswa.filter(s => (s.kelas || '-') === G.kelas).forEach(s => s.r.filter(ADA_TOKEN).forEach(x => { if (!grup.has(x[0])) grup.set(x[0], []); grup.get(x[0]).push({ s, k: x[1] }); }));
    if (!grup.size) { toast('Kelas ' + G.kelas + ' tidak punya ujian terlewat atau sedang dibuka.'); return; }
    tombol.disabled = true;
    try {
      const { peta: pt, segar } = await petaUjian(true, [...grup.keys()].map(i => String(G.d.ujian[i].id)));
      const cats = [], baris = [...grup.keys()].sort((a, b) => a - b).map((i, n) => {
        const u = pt.get(String(G.d.ujian[i].id)), isi = grup.get(i), nama = isi.map(z => z.s.nama).sort((a, b) => a.localeCompare(b, 'id'));
        const bad = isi.map(z => infoToken(u, z.s.id, z.k)).filter(c => c !== 'ok'); if (bad.length) cats.push(bad[0]);
        return (n + 1) + '. ' + G.d.ujian[i].judul + '. TOKEN: ' + tokenDari(u) + '\n   Siswa (' + nama.length + '): ' + nama.join(', ');
      });
      await salin('Kelas ' + G.kelas + ', siswa yang belum mengikuti:\n' + baris.join('\n'), 'Daftar kelas ' + G.kelas + ' dan token disalin.' + ringkasPeringatan(cats) + (segar ? '' : ' Token dari data tersimpan (gagal memuat yang terbaru).'));
    } catch (err) { toast((err && err.message) || 'Gagal memuat token ujian.', 'error'); }
    finally { tombol.disabled = false; }
  }
  function bukaRincian(id, asal) {
    const s = G.d.siswa.find(x => String(x.id) === String(id)); if (!s) return;
    const lewat = jumlah(s, 'terlewat'), buka = jumlah(s, 'bisa');
    const m = document.createElement('div'); m.className = 'iu-tirai';
    m.innerHTML = `<div class="iu-modal" role="dialog" aria-modal="true" aria-label="Keikutsertaan ${esc(s.nama)}"><header><span class="iu-av" aria-hidden="true">${avatar(s)}</span><div><h3>${esc(s.nama)}</h3><p>Kelas ${esc(s.kelas || '-')}. ${jumlah(s, 'sudah')} sudah diikuti, ${lewat} terlewat.</p></div><button type="button" class="iu-tutup" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="iu-badan"></div>${lewat || buka ? '<footer><button type="button" class="iu-btn emas iu-salin"><i class="fa-solid fa-copy"></i> Salin daftar + token</button></footer>' : ''}</div>`;
    // v43z480: isi badan digambar ulang setelah token (terbaru) selesai dimuat, supaya token tampil di layar
    const badan = m.querySelector('.iu-badan');
    const isi = (pt) => { badan.innerHTML = peta(G.d, s) + rincian(G.d, s, false, pt); };
    isi(G.uj);
    if (lewat || buka) petaUjian(false, idPerlu(G.d, [s])).then(r => { if (m.isConnected) isi(r.peta); }).catch(() => { /* token tetap bisa diambil saat menyalin */ });
    // v43z389: satu entri riwayat untuk jendela ini, supaya tombol Kembali HP menutupnya (bukan keluar dari aplikasi)
    const buang = () => { m.remove(); document.removeEventListener('keydown', esck); window.removeEventListener('popstate', buang); if (asal && asal.isConnected) asal.focus(); };
    const tutup = () => { if (history.state && history.state.iu) history.back(); else buang(); };
    const esck = (e) => { if (e.key === 'Escape') tutup(); };
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.iu-tutup')) tutup(); else if (e.target.closest('.iu-salin')) salinDenganToken(e.target.closest('.iu-salin'), s, isi); });
    document.addEventListener('keydown', esck);
    document.body.appendChild(m); m.querySelector('.iu-tutup').focus();
    try { history.pushState({ iu: 1 }, '', location.href); window.addEventListener('popstate', buang); } catch (e) { /* abaikan */ }
  }
  if (typeof UI !== 'undefined' && UI.gantiTabGuru) {
    const lama = UI.gantiTabGuru;
    UI.gantiTabGuru = function (tab) { const h = lama.apply(this, arguments); if (tab === 'tab-rekap-ikut' && pasang() && $('tab-rekap-ikut').classList.contains('iu-mode')) muatGuru(false); return h; };
  }
  pasang();

  return { portal, ajakan, lupakan, saring, ulang, kirimGuru, whatsapp, salinSaya, kerjakan };
})();
