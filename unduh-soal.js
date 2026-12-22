/* ============================================================================
   v43z409 — UNDUH SOAL (PDF & Word) dari halaman Kelola Soal  (v43z413: gambar PDF diperkecil; v43z414: gambar lebih kecil, muat ulang otomatis, Word ikut dirapikan; v43z415: gambar pembahasan Word, ulang gambar Word, pesan gagal gambar; v43z416: tabel Menjodohkan Benar/Salah berkotak centang di PDF; v43z417: sama di Word; v43z420: rapikanTeksArea juga dipakai PDF pembahasan; v43z419: deret angka tidak dianggap desimal; v43z418: satuan berpangkat (m2 -> m²), koma desimal di rumus, opsi Pilihan Ganda Kompleks berupa kotak, rumus di soal Menjodohkan Word)
   - Kartu "Unduh Soal" di Kelola Soal berisi dua tombol ikon: PDF dan Word. Menyorot tombol memunculkan petunjuk.
   - Klik tombol membuka dialog pilihan:
       Isi    : "Soal saja" (naskah soal + pilihan jawaban)  atau  "Soal + kunci & pembahasan".
       Cakupan: semua tipe soal Mapel ini, atau hanya tab tipe yang sedang dibuka.
   - PDF  : memakai mesin PDF yang sama dengan PDF pembahasan siswa (html2pdf + PdfSusun): kartu soal tidak terbelah
            di tengah, gambar tajam, rumus KaTeX ikut tampil.
   - Word : berkas .docx asli (dibuat dengan JSZip): rumus menjadi persamaan Word (OMML) yang bisa diedit, gambar tertanam,
            nomor halaman otomatis. Bila rumus tidak bisa diubah, ditulis sebagai teks.
   Berkas ini hanya MENAMBAH. Tidak mengubah data, server, maupun alur lain. Rollback: hapus kartu #us-kartu di index.html
   dan <link>/<script> unduh-soal.
   ============================================================================ */
const UnduhSoal = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KUNCI_SIMPAN = 'us_pilihan_v1';
  let sibuk = false;

  /* ---------------------------------------------------------------- data */
  const PETUNJUK = {
    pilihan_ganda: 'Pilihlah satu jawaban yang paling tepat.',
    checkbox: 'Pilihlah semua jawaban yang benar. (Jawaban benar lebih dari satu.)',
    benar_salah: 'Pilihlah jawaban yang benar untuk setiap soal.',
    menjodohkan: 'Pasangkan setiap pernyataan dengan pilihan yang sesuai.',
    uraian: 'Jawablah dengan singkat dan jelas.'
  };
  const URUTAN_TIPE = ['pilihan_ganda', 'checkbox', 'benar_salah', 'menjodohkan', 'uraian'];
  const NAMA_TIPE = { pilihan_ganda: 'Pilihan Ganda', checkbox: 'Pilihan Ganda Kompleks', benar_salah: 'Benar / Salah', menjodohkan: 'Menjodohkan', uraian: 'Uraian (Essay)' };
  const HURUF = (i) => String.fromCharCode(65 + i);
  const opsiObj = (o) => (o && typeof o === 'object') ? o : { teks: o || '', gambar: '' };

  /* ---------------------------------------------------------------- v43z418: satuan berpangkat dan koma desimal di rumus */
  // Teks soal sering memuat satuan ditulis datar: "240 m2", "cm3", "kg/m3". Di dokumen unduhan ditulis berpangkat (m², cm³).
  // Aturan hati-hati agar variabel seperti "m2" (massa ke-2) tidak ikut berubah:
  //   - satuan panjang bertingkat (km, hm, dam, dm, cm, mm) berubah bila tidak menempel pada huruf lain;
  //   - "m" saja hanya berubah bila didahului angka ("20 m2"), "(" atau "/" ("kg/m3"), kata "dalam/satuan/per/dari", atau bila itu seluruh teksnya;
  //   - "m^2" / "cm^3" (tanda pangkat diketik) juga diubah. Bagian di dalam $...$ (rumus) tidak disentuh.
  const PANGKAT_UNICODE = { '2': '\u00b2', '3': '\u00b3' };
  const RE_SATUAN = /(^|[^A-Za-z0-9_\u00b2\u00b3])(\d[\d.,]*[ \u00a0]*)?(km|hm|dam|dm|cm|mm|m)(\^)?([23])(?![A-Za-z0-9_\u00b2\u00b3])/g;
  function pangkatSatuanBagian(t) {
    return String(t).replace(RE_SATUAN, (semua, pra, angka, sat, caret, p, posisi, utuh) => {
      if (sat === 'm' && !angka) {
        const awal = posisi + pra.length, sebelum = utuh.slice(0, awal);
        const konteksSatuan = pra === '(' || pra === '/' || /(?:^|[\s(])(?:dalam|satuan|per|dari)[ \u00a0]+$/i.test(sebelum) || String(utuh).trim() === sat + (caret || '') + p;
        if (!konteksSatuan) return semua;
      }
      return pra + (angka || '') + sat + PANGKAT_UNICODE[p];
    });
  }
  // Koma desimal Indonesia di dalam rumus: "3,5" dalam $...$ ditulis KaTeX/Word sebagai "3 , 5" (koma dianggap pemisah daftar).
  // "{,}" membuatnya koma desimal biasa. Yang sudah "{,}" tidak berubah.
  // Satu koma di antara dua angka = desimal. Deret tiga angka atau lebih ("1,2,3,4") tidak diubah (itu daftar/koordinat, bukan desimal).
  const komaDesimalRumus = (tex) => String(tex).replace(/\d+(?:,\d+)+/g, (d) => (d.split(',').length === 2 ? d.replace(',', '{,}') : d));
  // Satu teks (satu simpul teks): bagian di luar $...$ -> satuan berpangkat; bagian di dalam $...$ -> koma desimal.
  function rapikanTeksSoal(t) {
    // bagian TEPAT setelah rumus (mis. "$20 \\times 14$ m2") dianggap didahului angka, jadi "m2" di sana juga dianggap satuan
    return String(t).split(/(\$[^$]+\$)/).map((b, i) => (i % 2 ? '$' + komaDesimalRumus(b.slice(1, -1)) + '$' : (i > 0 ? pangkatSatuanBagian('0' + b).slice(1) : pangkatSatuanBagian(b)))).join('');
  }
  // Dipakai di siapkanArea (PDF cetak, PDF cara lama, dan Word): data soal di aplikasi TIDAK diubah, hanya salinan dokumen unduhan.
  function rapikanTeksArea(root) {
    let n = 0;
    try {
      const pj = root.ownerDocument.createTreeWalker(root, 4), daftar = [];
      let nd; while ((nd = pj.nextNode())) daftar.push(nd);
      daftar.forEach((nd2) => {
        const ibu = nd2.parentElement;
        if (!ibu || (ibu.closest && ibu.closest('.katex, script, style'))) return;
        const baru = rapikanTeksSoal(nd2.nodeValue);
        if (baru !== nd2.nodeValue) { nd2.nodeValue = baru; n++; }
      });
    } catch (e) { /* abaikan: teks dibiarkan apa adanya */ }
    return n;
  }

  function mapelAktif() { return (typeof state !== 'undefined' && state.guru && state.guru.kategoriKelola) || ''; }
  function tabAktif() { return (typeof state !== 'undefined' && state.guru && state.guru.tipeTabKelola) || 'pilihan_ganda'; }
  function labelTab(t) { const x = (typeof TIPE_SOAL_TAB !== 'undefined' ? TIPE_SOAL_TAB : []).find((q) => q.tipe === t); return x ? x.label : (NAMA_TIPE[t] || t); }
  function soalAktifMapel() {
    const k = mapelAktif();
    return ((typeof state !== 'undefined' && state.guru && state.guru.bankSoal) || [])
      .filter((s) => (s.status || 'aktif') === 'aktif' && samaTeks_(s.kategori, k));
  }
  function ambilDaftar(cakupan) {
    let d = soalAktifMapel();
    if (cakupan === 'tab') { const t = tabAktif(); d = d.filter((s) => (s.tipe || 'pilihan_ganda') === t); }
    const rank = (s) => { const i = URUTAN_TIPE.indexOf(s.tipe || 'pilihan_ganda'); return i < 0 ? 99 : i; };
    return d.map((s, i) => ({ s, i })).sort((a, b) => (rank(a.s) - rank(b.s)) || (a.i - b.i)).map((x) => x.s);
  }
  function namaSekolah() {
    try { const d = UnduhPembahasan._dalam; if (d && d.namaSekolah) return d.namaSekolah(); } catch (e) { /* abaikan */ }
    return 'SMP Negeri 2 Seririt';
  }
  const bersihNama = (t) => String(t || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Soal';

  // Satu soal -> bentuk netral yang dipakai PDF dan Word.
  function modelSoal(soal) {
    const s = soalDenganOpsi_(soal);
    const st = statusKunciSoal_(soal);
    const kk = parseKunciJson_(soal.kunci_json);
    const m = { tipe: s.tipe || 'pilihan_ganda', pertanyaan: s.pertanyaan || '', gambar: s.gambar || '', audio: !!s.audio, video: !!s.video, bobot: s.bobot, pembahasan: (s.pembahasan && !richTeksKosong_(s.pembahasan)) ? s.pembahasan : '', kunciAda: st.ada, kunciLabel: st.label, kunciIdx: st.indeks || [] };
    if (m.tipe === 'menjodohkan') {
      const o = (s.opsi && !Array.isArray(s.opsi)) ? s.opsi : {};
      m.kiri = Array.isArray(o.kiri) ? o.kiri : [];
      m.kanan = lengkapiKolomKategori_(Array.isArray(o.kanan) ? o.kanan : []);
      m.kunciMap = (kk && typeof kk === 'object' && !Array.isArray(kk)) ? kk : {};
    } else if (m.tipe === 'uraian') {
      m.kataKunci = (kk && Array.isArray(kk.kataKunci)) ? kk.kataKunci.filter((x) => String(x).trim()).map((x) => String(x).trim()) : [];
    } else {
      m.opsi = (Array.isArray(s.opsi) ? s.opsi : []).map(opsiObj);
    }
    return m;
  }

  /* ---------------------------------------------------------------- dokumen HTML (dasar PDF dan sumber Word) */
  // v43z427: strip statistik peringkat (hanya dipakai dokumen "Soal Paling Sering Salah"; null = tidak ada, tampilan lama)
  function htmlStat(st) {
    return '<div class="us-stat" data-us="stat" data-persen="' + esc(st.persen) + '" style="margin:.5mm 0 2.2mm;padding:1.6mm 3mm;border-radius:2mm;background:#fdf2f2;border:.25mm solid #f0c9c9;font:600 8.5pt Poppins,\'Segoe UI\',Arial,sans-serif;color:#7a1f1f;line-height:1.5"><b>' + esc(st.judul) + '</b> &middot; ' + esc(st.teks) + '</div>';
  }
  function htmlKartu(m, no, kunci, stat) {
    let isi = '';
    if (m.tipe === 'menjodohkan') {
      isi += '<table class="us-jodoh"><thead><tr><th class="us-no">No</th><th>Pernyataan</th><th class="us-jwb">' + (kunci ? 'Pasangan (kunci)' : 'Pasangan jawaban') + '</th></tr></thead><tbody>' +
        m.kiri.map((tk, i) => {
          const j = m.kunciMap[i];
          const teksKunci = (kunci && j !== undefined && j !== null && j !== '' && m.kanan[j] != null) ? esc(String(m.kanan[j])) : '';
          return '<tr><td class="us-no">' + (i + 1) + '</td><td>' + esc(tk) + '</td><td class="us-jwb' + (teksKunci ? ' us-jwb-kunci' : '') + '" data-kunci="' + (teksKunci ? '1' : '') + '" data-kj="' + (teksKunci ? esc(String(j)) : '') + '">' + teksKunci + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div class="us-pilihan-jodoh"><span class="dj-label">Pilihan pasangan</span>' + m.kanan.map((t, j) => '<span class="us-chip" data-h="' + HURUF(j) + '">' + HURUF(j) + '. ' + esc(String(t)) + '</span>').join('') + '</div>';
    } else if (m.tipe === 'uraian') {
      isi += '<div class="us-jawab" data-us="jawab"><span class="dj-label">Jawaban</span></div>';
      if (kunci) isi += m.kataKunci.length ? '<p class="dj-catatan us-kunci-teks">Kata kunci penilaian: <strong>' + m.kataKunci.map(esc).join(', ') + '</strong></p>' : '<p class="dj-catatan us-kunci-teks">Soal uraian ini dikoreksi manual (tanpa kata kunci).</p>';
    } else {
      isi += '<div class="opsi-list">' + m.opsi.map((o, i) => {
        const benar = kunci && m.kunciIdx.indexOf(i) !== -1;
        // v43z418: Pilihan Ganda Kompleks memakai kotak (kosong; pada dokumen kunci, kotak benar terisi hijau bertanda centang), bukan huruf A-D
        const penanda = m.tipe === 'checkbox' ? '<span class="opsi-huruf us-opsi-kotak" data-kotak="1"><span class="us-kotak' + (benar ? ' us-kotak-isi' : '') + '"></span></span>' : '<span class="opsi-huruf">' + HURUF(i) + '</span>';
        return '<div class="opsi-item opsi-readonly dj-opsi' + (benar ? ' dj-benar' : '') + '" data-benar="' + (benar ? '1' : '') + '">' + penanda +
          '<span class="opsi-konten">' + kontenSoalHtml(o.teks) + (o.gambar ? tagGambarAman_(o.gambar, 'opsi-gambar-tampil', 'Gambar opsi') : '') + '</span>' + (benar ? '<span class="dj-tag">Kunci</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    let kuncirRingkas = '';
    if (kunci && m.tipe !== 'uraian') {
      if (m.tipe === 'menjodohkan') kuncirRingkas = m.kunciAda ? '' : '<p class="dj-catatan us-kunci-teks">Kunci jawaban soal ini belum lengkap.</p>';
      else if (m.tipe === 'checkbox' && m.kunciAda) kuncirRingkas = ''; // v43z418: opsi tanpa huruf, jadi "Kunci jawaban: A, C" dihapus; kotak benar sudah bertanda centang hijau
      else kuncirRingkas = m.kunciAda ? '<div class="us-kunci" data-kunci="' + esc(m.kunciLabel) + '">Kunci jawaban: <b>' + esc(m.kunciLabel) + '</b></div>' : '<p class="dj-catatan us-kunci-teks">Kunci jawaban soal ini belum ditetapkan.</p>';
    }
    const pemb = (kunci && m.pembahasan) ? '<div class="dj-pembahasan" data-us="pembahasan"><div class="dj-label">Pembahasan</div>' + kontenSoalHtml(m.pembahasan) + '</div>' : '';
    const media = (m.audio || m.video) ? '<p class="us-media">Catatan: soal ini memiliki ' + (m.audio && m.video ? 'audio dan video' : (m.audio ? 'audio' : 'video')) + ' yang hanya dapat diputar di aplikasi.</p>' : '';
    const gb = soalBergambar_(m.pertanyaan, m.gambar ? tagGambarAman_(m.gambar, 'gambar-soal', 'Gambar soal') : ''); // v43z507
    return '<article class="dj-card us-soal" data-tipe="' + esc(m.tipe) + '" data-no="' + no + '" data-bobot="' + esc(m.bobot == null ? '' : m.bobot) + '">' +
      '<header class="dj-head"><span class="dj-no">Soal ' + no + '</span><span class="dj-badge us-tipe">' + esc(labelTab(m.tipe)) + '</span>' + (m.bobot != null && m.bobot !== '' ? '<span class="dj-skor">Bobot ' + esc(m.bobot) + '</span>' : '') + '</header>' + (stat ? htmlStat(stat) : '') +
      '<div class="pertanyaan" data-us="pertanyaan">' + gb.teks + '</div>' +
      gb.luar + media + isi + kuncirRingkas + pemb + '</article>';
  }

  function infoDokumen(daftar, opsi) {
    const jumlah = {};
    daftar.forEach((s) => { const t = s.tipe || 'pilihan_ganda'; jumlah[t] = (jumlah[t] || 0) + 1; });
    const kategori = mapelAktif();
    return {
      judul: (typeof labelKategori === 'function' ? labelKategori(kategori) : kategori) || 'Soal',
      jumlah, total: daftar.length, kunci: opsi.isi === 'pembahasan',
      cakupanTeks: opsi.cakupan === 'tab' ? 'Tab ' + labelTab(tabAktif()) : 'Semua tipe soal',
      tanggal: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
      sekolah: namaSekolah()
    };
  }

  function htmlDokumen(daftar, info) {
    let nomor = 0, tipeSekarang = null, kartu = '';
    daftar.forEach((s) => {
      const t = s.tipe || 'pilihan_ganda';
      if (t !== tipeSekarang && !info.sering) { // v43z427: dokumen peringkat berurutan menurut peringkat, tanpa sekat per tipe
        tipeSekarang = t;
        kartu += '<div class="up-sekat us-bagian" data-tipe="' + esc(t) + '">' + esc(NAMA_TIPE[t] || labelTab(t)) + '</div><div class="us-petunjuk cp-sub">' + esc(PETUNJUK[t] || '') + '</div>';
      }
      const no = ++nomor;
      kartu += htmlKartu(modelSoal(s), no, info.kunci, info.sering ? info.sering.stat[no - 1] : null);
    });
    const chips = URUTAN_TIPE.filter((t) => info.jumlah[t]).map((t) => '<span class="up-chip">' + esc(NAMA_TIPE[t]) + ': ' + info.jumlah[t] + '</span>').join('');
    return '<div id="up-isi">' +
      '<header class="up-cover"><div class="up-cover-baris"><img class="up-logo" src="icons/tutwuri.png" alt=""><img class="up-logo" src="icons/smpn2.png" alt="">' +
      '<div class="up-cover-t"><span class="up-eyebrow">' + (info.eyebrow ? esc(info.eyebrow) : (info.kunci ? 'Soal, Kunci &amp; Pembahasan' : 'Naskah Soal')) + '</span><h1>' + esc(info.judul) + '</h1><p class="up-sekolah">' + esc(info.sekolah) + '</p></div></div></header>' +
      '<section class="up-peserta"><div class="up-kotak"><span>' + esc(info.labelKotak1 || 'Mata pelajaran') + '</span><b>' + esc(info.nilaiKotak1 != null ? info.nilaiKotak1 : info.judul) + '</b></div><div class="up-kotak"><span>Cakupan</span><b>' + esc(info.cakupanTeks) + '</b></div><div class="up-kotak up-nilai"><span>Jumlah soal</span><b>' + info.total + '</b></div></section>' +
      '<div class="up-ringkas">' + chips + '<span class="up-chip info">' + (info.kunci ? 'Berisi kunci &amp; pembahasan' : 'Soal saja') + '</span></div>' +
      (info.kunci ? '' : '<section class="up-peserta us-isian"><div class="up-kotak"><span>Nama</span><b>&nbsp;</b></div><div class="up-kotak"><span>Kelas</span><b>&nbsp;</b></div><div class="up-kotak"><span>Tanggal</span><b>&nbsp;</b></div></section>') +
      kartu + '<div class="up-foot">Dicetak ' + esc(info.tanggal) + ' · ' + esc(info.sekolah) + '</div></div>';
  }

  function siapkanArea(daftar, info) {
    const penampung = document.createElement('div');
    penampung.style.cssText = 'position:fixed;left:-10000px;top:0;width:182mm;background:#fff';
    const area = document.createElement('div'); area.id = 'up-area'; area.className = 'us-area';
    area.innerHTML = htmlDokumen(daftar, info);
    rapikanTeksArea(area); // v43z418
    penampung.appendChild(area); document.body.appendChild(penampung);
    return { penampung, area };
  }

  async function tungguGambar(area) {
    const belum = Array.from(area.querySelectorAll('img')).filter((im) => !im.complete).map((im) => new Promise((r) => { im.addEventListener('load', r); im.addEventListener('error', r); }));
    await Promise.race([Promise.all(belum), new Promise((r) => setTimeout(r, 6000))]);
  }

  /* ---------------------------------------------------------------- PDF */
  async function buatPdf(daftar, info, lapor) {
    const D = UnduhPembahasan && UnduhPembahasan._dalam;
    if (!D) throw new Error('Mesin PDF tidak tersedia. Muat ulang halaman (Ctrl+Shift+R).');
    lapor('Memuat pustaka PDF...');
    await D.muatH2P();
    const { penampung, area } = siapkanArea(daftar, info);
    try {
      // label "Kunci" sebelum teks opsi, sama seperti PDF detail jawaban
      area.querySelectorAll('.opsi-item').forEach((it) => { const tag = it.querySelector('.dj-tag'), isi = it.querySelector('.opsi-konten'); if (tag && isi) it.insertBefore(tag, isi); });
      renderMatika(area);
      lapor('Memuat gambar soal...');
      const gagalGambar = await D.sematkanGambar_(area, (a, b) => lapor('Memuat gambar soal (' + a + '/' + b + ')...'));
      await tungguGambar(area);
      const prof = D.profilUnduh_(); D.setProfil(prof);
      const opt = {
        margin: [13, 14, 18, 14], image: { type: 'jpeg', quality: prof.kualitas },
        html2canvas: { scale: prof.skala, scrollX: 0, scrollY: 0, useCORS: true, backgroundColor: '#ffffff', logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['.dj-card', '.up-cover', '.up-peserta', '.up-sekat', '.up-ringkas', '.dj-head', '.opsi-item', '.us-jodoh tr', '.dj-uraian', '.katex-display', 'img'] }
      };
      const beriFooter = (pdf) => {
        const n = pdf.internal.getNumberOfPages(), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
        for (let i = 1; i <= n; i++) {
          pdf.setPage(i);
          pdf.setDrawColor(201, 162, 74); pdf.setLineWidth(0.3); pdf.line(14, H - 12, W - 14, H - 12);
          pdf.setFontSize(8); pdf.setTextColor(107, 118, 134);
          pdf.text(String(info.sekolah + ' · ' + info.judul).slice(0, 80), 14, H - 8);
          pdf.text('Halaman ' + i + ' dari ' + n, W - 14, H - 8, { align: 'right' });
        }
        try { pdf.setProperties({ title: (info.kunci ? 'Soal dan Pembahasan ' : 'Soal ') + info.judul, author: info.sekolah, creator: info.sekolah }); } catch (e) { /* abaikan */ }
      };
      lapor('Menyusun halaman PDF...');
      const blob = await D.buatPdfPintar_(area, opt, beriFooter, (a, b) => lapor('Menyusun halaman PDF (' + a + '/' + b + ')...'));
      return { blob, gagalGambar, catatan: D.alasan ? D.alasan() : '' };
    } finally { penampung.remove(); }
  }

  /* ---------------------------------------------------------------- PDF teks asli (v43z411) */
  // PDF lama = "foto" halaman (html2canvas -> JPEG): teks tidak bisa disalin dan ketajaman dibatasi resolusi foto.
  // Cara baru: dokumen disusun di bingkai tersembunyi lalu DICETAK oleh browser (Simpan sebagai PDF): teks tetap teks (bisa
  // diblok/disalin/dicari, selalu tajam), rumus tetap berupa huruf KaTeX, dan gambar tertanam utuh (bukan salinan foto halaman).
  // Gambar Drive diminta pada lebar 2000 px (cara lama: 1280 px dari server, lalu 1600 px di browser).
  const LEBAR_GAMBAR_CETAK = 2000;
  // v43z413: batas ukuran gambar di PDF (mm). Sebelumnya tinggi sampai 170 mm (hampir satu halaman) sehingga gambar pindah ke halaman
  // berikutnya dan meninggalkan ruang kosong. Ubah angka ini bila ingin gambar lebih besar / lebih kecil.
  // Batas dasar (CSS) dipakai bila pengukuran gagal; ukurGambarCetak() menghalusinya per gambar menurut bentuknya (lanskap boleh lebih lebar,
  // potret boleh lebih tinggi, luas tampilan dijaga ~LUAS_GAMBAR_MM2) sehingga teks di dalam gambar tetap terbaca.
  // v43z414: lebar 120 -> 110 mm dan luas 8000 -> 7000 mm2 (halaman lebih padat; teks di dalam gambar sedikit lebih kecil).
  const MAKS_GAMBAR_LEBAR_MM = 110, MAKS_GAMBAR_TINGGI_MM = 90, MAKS_GAMBAR_OPSI_MM = 45;
  const LUAS_GAMBAR_MM2 = 7000, MAKS_TINGGI_POTRET_MM = 110;
  const PIKSEL_KOSONG = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const tunda = (ms) => new Promise((r) => setTimeout(r, ms));
  function idDriveDariSrc(src) {
    const sr = String(src || '');
    const m = sr.match(/googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,})/) || sr.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/) || (sr.indexOf('drive.google.com') !== -1 ? sr.match(/[?&]id=([A-Za-z0-9_-]{10,})/) : null);
    return m ? m[1] : '';
  }
  // Urutan alamat yang dicoba satu per satu bila yang sebelumnya gagal dimuat.
  function urutanSumberGambar(src, idDrive) {
    const id = idDrive || idDriveDariSrc(src);
    if (!id) return [src];
    const w = LEBAR_GAMBAR_CETAK;
    return [
      'https://lh3.googleusercontent.com/d/' + id + '=w' + w,
      'https://lh3.googleusercontent.com/d/' + id + '=w1000', // alamat yang sudah dipakai tampilan aplikasi (cadangan bila 2000 px ditolak)
      'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + w,
      'https://drive.google.com/uc?export=view&id=' + id,
      src
    ].filter((u, i, a) => u && a.indexOf(u) === i);
  }
  const cssStr = (t) => '"' + String(t == null ? '' : t).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ') + '"';
  function gayaCetak(info) {
    return '@page { size: A4; margin: 13mm 14mm 17mm 14mm;' +
      ' @bottom-left { content: ' + cssStr((info.sekolah + ' · ' + info.judul).slice(0, 90)) + '; font: 8pt Poppins, "Segoe UI", Arial, sans-serif; color: #6b7686; vertical-align: top; padding-top: 3mm; }' +
      ' @bottom-right { content: "Halaman " counter(page) " dari " counter(pages); font: 8pt Poppins, "Segoe UI", Arial, sans-serif; color: #6b7686; vertical-align: top; padding-top: 3mm; } }\n' +
      'html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; height: auto !important; min-height: 0 !important; overflow: visible !important; display: block !important; }\n' +
      '* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }\n' +
      '#up-area { width: auto !important; max-width: none !important; margin: 0 !important; }\n' +
      '#up-area .up-cover, #up-area .up-peserta, #up-area .up-ringkas, #up-area .dj-head, #up-area .opsi-item, #up-area tr, #up-area .dj-uraian, #up-area .katex-display, #up-area img, #up-area .us-kunci { break-inside: avoid; page-break-inside: avoid; }\n' +
      '#up-area .dj-card { break-inside: avoid; page-break-inside: avoid; box-shadow: none !important; }\n' +
      '#up-area .up-sekat, #up-area .us-petunjuk, #up-area .dj-head, #up-area .dj-label { break-after: avoid; page-break-after: avoid; }\n' +
      '#up-area .dj-card.us-panjang { break-inside: auto; page-break-inside: auto; -webkit-box-decoration-break: clone; box-decoration-break: clone; }\n' +
      '#up-area .dj-card.us-panjang .pertanyaan > *, #up-area .dj-card.us-panjang .dj-pembahasan > * { orphans: 2; widows: 2; }\n' +
      '#up-area .dj-card.us-panjang .dj-pembahasan { break-inside: auto; }\n' +
      '#up-area .dj-card.us-panjang .us-pilihan-jodoh, #up-area .dj-card.us-panjang .us-jodoh { break-inside: avoid; }\n' +
      '#up-area .katex .katex-mathml { display: none !important; }\n' + // lapisan MathML (untuk pembaca layar) ikut tercetak oleh peramban => rumus tampil dobel dan tersalin dobel
      '#up-area img { max-width: 100%; height: auto; max-height: 235mm; }\n' +
      // v43z413: gambar soal diperkecil agar tidak memenuhi satu halaman penuh (penyebab halaman separuh kosong). Berkas gambar tetap 2000 px,
      // jadi pada ukuran cetak ini resolusinya masih > 380 dpi: tajam dan teks di dalam gambar tetap terbaca.
      '#up-area .dj-card img, #up-area .dj-card img.gambar-soal { width: auto; height: auto; max-width: min(100%, ' + MAKS_GAMBAR_LEBAR_MM + 'mm); max-height: ' + MAKS_GAMBAR_TINGGI_MM + 'mm; object-fit: contain; min-width: 0; margin: 1mm 0; }\n' +
      '#up-area .dj-card .opsi-konten img, #up-area .dj-card .opsi-konten img.opsi-gambar-tampil { max-width: min(100%, ' + MAKS_GAMBAR_OPSI_MM + 'mm); max-height: ' + MAKS_GAMBAR_OPSI_MM + 'mm; }\n' +
      '#up-area .dj-card.us-panjang .opsi-list { break-inside: avoid; page-break-inside: avoid; }\n' + // pilihan A-D tetap satu blok walau kartunya terbelah

      '#up-area .us-gambar-gagal { display: inline-block; padding: 1.5mm 3mm; margin: 1mm 0; border: .2mm dashed #bbb; color: #6b7686; font: italic 8.5pt Poppins, sans-serif; background: #fafbfd; }\n';
  }
  function salinGayaHalaman() {
    return Array.from(document.querySelectorAll('link[rel="stylesheet"], link[rel="preload"][as="style"], style')).map((el) => {
      if (el.tagName === 'STYLE') return el.outerHTML;
      return el.href ? '<link rel="stylesheet" href="' + esc(el.href) + '">' : '';
    }).join('\n');
  }
  function perluCaraLama() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iOS mencetak seluruh halaman, bukan bingkai
  }
  async function tungguGayaSiap(doc) {
    const tautan = Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).filter((l) => !l.sheet);
    if (!tautan.length) return;
    await Promise.race([Promise.all(tautan.map((l) => new Promise((r) => { l.addEventListener('load', r); l.addEventListener('error', r); }))), tunda(10000)]);
  }
  // v43z414: gambar dimuat paling banyak MAKS_MUAT_BERSAMAAN sekaligus (dahulu semua serentak sehingga Google Drive menolak sebagian),
  // dan gambar yang gagal dicoba lagi setelah jeda (JEDA_ULANG_MS) sebelum diganti keterangan.
  const MAKS_MUAT_BERSAMAAN = 4, JEDA_ULANG_MS = [1500, 4000], BATAS_SATU_ALAMAT_MS = 10000, BATAS_TOTAL_MUAT_MS = 90000;
  // Satu percobaan: pasang satu alamat, tunggu muat / galat / habis waktu.
  function percobaanMuat(im, alamat) {
    return new Promise((ok) => {
      let beres = false, t = 0;
      const akhir = (b) => { if (beres) return; beres = true; clearTimeout(t); im.onload = null; im.onerror = null; ok(b); };
      t = setTimeout(() => akhir(false), BATAS_SATU_ALAMAT_MS);
      im.onload = () => akhir(im.naturalWidth > 0); im.onerror = () => akhir(false);
      im.src = alamat;
    });
  }
  // Semua alamat kandidat dicoba berurutan; bila semuanya gagal, putaran diulang setelah jeda.
  async function muatSatuGambar(im, kandidat, batal) {
    for (let putaran = 0; putaran <= JEDA_ULANG_MS.length; putaran++) {
      if (putaran > 0) await tunda(JEDA_ULANG_MS[putaran - 1]);
      for (const u of kandidat) { if (batal.v) return false; if (await percobaanMuat(im, u)) return true; }
    }
    return false;
  }
  // Pasang alamat gambar (diurutkan), tunggu semuanya selesai; gambar yang tetap gagal diganti keterangan singkat.
  async function muatGambarCetak(doc, lapor) {
    const daftar = Array.from(doc.images);
    const batal = { v: false }, antrean = [];
    let selesai = 0;
    const laporKemajuan = () => { if (lapor) lapor('Memuat gambar soal (' + Math.min(selesai, daftar.length) + '/' + daftar.length + ')...'); };
    const langsung = [];
    daftar.forEach((im) => {
      const asli = im.getAttribute('data-us-src') || '';
      if (!asli) { selesai++; return; }
      if (/^(data|blob):/i.test(asli) || !/^https?:/i.test(asli) && asli.indexOf('//') !== 0) {
        langsung.push(percobaanMuat(im, asli).then(() => { selesai++; }));
        return;
      }
      antrean.push({ im, kandidat: urutanSumberGambar(asli, im.getAttribute('data-drive-id')) });
    });
    const pekerja = async () => {
      while (antrean.length && !batal.v) {
        const t = antrean.shift();
        await muatSatuGambar(t.im, t.kandidat, batal);
        selesai++; laporKemajuan();
      }
    };
    let batas = 0;
    const kerja = Promise.all(langsung.concat(Array.from({ length: Math.min(MAKS_MUAT_BERSAMAAN, antrean.length) }, pekerja)));
    await Promise.race([kerja, new Promise((r) => { batas = setTimeout(r, BATAS_TOTAL_MUAT_MS); })]);
    clearTimeout(batas); batal.v = true;
    let gagal = 0;
    daftar.forEach((im) => {
      if (im.getAttribute('data-us-src') && (!im.complete || !im.naturalWidth)) {
        gagal++;
        const ph = doc.createElement('div'); ph.className = 'us-gambar-gagal'; ph.textContent = '[Gambar tidak dapat dimuat ke PDF - lihat di aplikasi]';
        im.replaceWith(ph);
      }
    });
    return gagal;
  }
  // Menyiapkan bingkai cetak sampai siap dicetak (dipisah dari print() supaya bisa diuji).
  async function siapkanBingkaiCetak(daftar, info, lapor, namaBerkas) {
    const { penampung, area } = siapkanArea(daftar, info);
    let isi = '';
    try {
      area.querySelectorAll('.opsi-item').forEach((it) => { const tag = it.querySelector('.dj-tag'), ik = it.querySelector('.opsi-konten'); if (tag && ik) it.insertBefore(tag, ik); });
      renderMatika(area);
      jodohKeKotak(area); // v43z416
      isi = area.innerHTML;
    } finally { penampung.remove(); }
    // alamat gambar disimpan dulu di data-us-src agar tidak dimuat dua kali; dipasang bertahap oleh muatGambarCetak
    isi = isi.replace(/(<img\b[^>]*?)\ssrc=/gi, '$1 data-us-src=');
    const html = '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><base href="' + esc(location.href) + '"><title>' + esc(namaBerkas) + '</title>' +
      salinGayaHalaman() + '<style>' + gayaCetak(info) + '</style></head><body><div id="up-area" class="us-area">' + isi + '</div></body></html>';
    const fr = document.createElement('iframe');
    fr.id = 'us-bingkai-cetak'; fr.setAttribute('aria-hidden', 'true'); fr.setAttribute('tabindex', '-1');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:182mm;height:297mm;border:0;opacity:0;pointer-events:none;z-index:-1'; // 182 mm = lebar isi A4 setelah margin 14 mm
    document.body.appendChild(fr);
    const doc = fr.contentDocument; doc.open(); doc.write(html); doc.close();
    lapor('Menyiapkan tampilan cetak...');
    await tungguGayaSiap(doc);
    lapor('Memuat gambar soal...');
    const gagalGambar = await muatGambarCetak(doc, lapor);
    try { // font rumus (KaTeX) baru diminta saat dipakai; dipaksa termuat dulu supaya tertanam di PDF dan bentuk rumus benar
      if (doc.fonts && doc.fonts.load && doc.querySelector('.katex')) {
        await Promise.race([Promise.all(['16px KaTeX_Main', 'italic 16px KaTeX_Math', 'bold 16px KaTeX_Main', '16px KaTeX_AMS', '16px KaTeX_Size1', '16px KaTeX_Size2'].map((f) => doc.fonts.load(f).catch(() => []))), tunda(8000)]);
      }
      if (doc.fonts && doc.fonts.ready) await Promise.race([doc.fonts.ready, tunda(8000)]);
    } catch (e) { /* abaikan */ }
    ukurGambarCetak(doc);
    tandaiKartuPanjang(doc);
    return { fr, doc, gagalGambar };
  }
  // v43z417: pilihan pasangan pendek (2-4 pilihan, tiap label maks. 20 huruf, mis. Benar / Salah) -> daftar label; selain itu null.
  // Dipakai bersama oleh PDF (jodohKeKotak) dan Word (jodohKotakWord) agar keduanya memakai syarat yang sama.
  function labelPilihanPendek(chips) {
    const label = chips.map((c) => c.textContent.replace(/^[A-Z]\.\s*/, '').trim());
    return (chips.length < 2 || chips.length > 4 || label.some((t) => !t || t.length > 20)) ? null : label;
  }
  const judulKolomPilihan = (t, j) => (/^(benar|salah)$/i.test(t) ? t : (String.fromCharCode(65 + j) + '. ' + t));
  // v43z416: soal Menjodohkan dengan pilihan pasangan pendek (2-4 pilihan, mis. Benar / Salah) dicetak seperti tabel soal profesional:
  // satu kolom per pilihan dengan kotak centang kosong (soal saja) atau kotak terisi hijau pada pilihan yang benar (dengan kunci).
  // Pilihan yang panjang tetap memakai tabel "Pasangan jawaban" + daftar pilihan seperti sebelumnya. Hanya PDF cetak; Word tidak berubah.
  function jodohKeKotak(area) {
    let n = 0;
    try {
      area.querySelectorAll('.us-jodoh').forEach((tb) => {
        const kartu = tb.closest('.dj-card') || tb.parentNode;
        const daftarPil = kartu.querySelector('.us-pilihan-jodoh');
        const chips = daftarPil ? Array.from(daftarPil.querySelectorAll('.us-chip')) : [];
        const label = labelPilihanPendek(chips);
        if (!label) return;
        const d = tb.ownerDocument, baru = (tag, cls, teks) => { const e = d.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; };
        const hr = tb.querySelector('thead tr'), thLama = hr && hr.querySelector('.us-jwb');
        if (!hr || !thLama) return;
        label.forEach((t, j) => { hr.insertBefore(baru('th', 'us-opt', judulKolomPilihan(t, j)), thLama); });
        thLama.remove();
        tb.querySelectorAll('tbody tr').forEach((tr) => {
          const sel = tr.querySelector('.us-jwb'); if (!sel) return;
          const kj = sel.getAttribute('data-kj');
          label.forEach((t, j) => {
            const benar = kj !== null && kj !== '' && String(kj) === String(j);
            const td = baru('td', 'us-opt' + (benar ? ' us-opt-benar' : ''));
            td.appendChild(baru('span', 'us-kotak' + (benar ? ' us-kotak-isi' : '')));
            tr.insertBefore(td, sel);
          });
          sel.remove();
        });
        daftarPil.remove(); n++;
      });
    } catch (e) { /* abaikan: tabel lama tetap dipakai */ }
    return n;
  }
  // v43z413: ukuran tampil tiap gambar soal. Lebar maksimum = min(lebar batas, akar(luas / rasio), tinggi batas / rasio); gambar yang aslinya
  // lebih kecil tidak diperbesar. Hanya mengubah max-width / max-height (gambar tidak pernah terdistorsi).
  function ukurGambarCetak(doc) {
    let n = 0;
    try {
      doc.querySelectorAll('#up-area .dj-card img').forEach((im) => {
        if (im.closest('.opsi-konten') || !im.naturalWidth || !im.naturalHeight) return;
        const r = im.naturalHeight / im.naturalWidth;
        const w = Math.max(30, Math.min(MAKS_GAMBAR_LEBAR_MM, Math.sqrt(LUAS_GAMBAR_MM2 / r), MAKS_TINGGI_POTRET_MM / r));
        im.style.maxWidth = w.toFixed(1) + 'mm'; im.style.maxHeight = (w * r).toFixed(1) + 'mm'; n++;
      });
    } catch (e) { /* abaikan: batas CSS dasar tetap berlaku */ }
    return n;
  }
  // Kartu yang tingginya lebih dari ~45% area isi satu halaman (A4 297 mm - margin 13 + 17 mm = 267 mm) boleh terbelah antar halaman;
  // bila tidak, kartu tinggi dipindah utuh ke halaman berikutnya dan meninggalkan halaman sebelumnya hampir kosong.
  const PX_ISI_HALAMAN = 267 * 96 / 25.4;
  const AMBANG_KARTU_PANJANG = 0.45;
  function tandaiKartuPanjang(doc) {
    let n = 0;
    try {
      doc.querySelectorAll('#up-area .dj-card').forEach((k) => { if (k.getBoundingClientRect().height > PX_ISI_HALAMAN * AMBANG_KARTU_PANJANG) { k.classList.add('us-panjang'); n++; } });
      // blok tepat sebelum gambar di dalam teks soal ikut pindah bersama gambarnya (judul kartu + kalimat soal tidak tertinggal sendirian di dasar halaman)
      doc.querySelectorAll('#up-area .dj-card.us-panjang .pertanyaan img').forEach((im) => {
        let blok = im; while (blok.parentElement && !blok.parentElement.classList.contains('pertanyaan')) blok = blok.parentElement;
        const sebelum = blok.previousElementSibling;
        if (sebelum) { sebelum.style.breakAfter = 'avoid'; sebelum.style.pageBreakAfter = 'avoid'; }
      });
      // v43z413: gambar soal (kolom Gambar) berada di luar teks soal: teks soalnya juga ikut pindah bersama gambar itu
      doc.querySelectorAll('#up-area .dj-card.us-panjang > img.gambar-soal, #up-area .dj-card.us-panjang > .us-gambar-gagal').forEach((im) => {
        const sebelum = im.previousElementSibling;
        if (sebelum && sebelum.classList.contains('pertanyaan')) { sebelum.style.breakAfter = 'avoid'; sebelum.style.pageBreakAfter = 'avoid'; }
      });
    } catch (e) { /* abaikan */ }
    return n;
  }
  async function buatPdfTeks(daftar, info, lapor) {
    const nama = info.namaBerkas || bersihNama('Soal ' + info.judul + (info.kunci ? ' - dengan Pembahasan' : ' - Soal Saja'));
    const { fr, doc, gagalGambar } = await siapkanBingkaiCetak(daftar, info, lapor, nama);
    lapor('Membuka dialog cetak: pilih "Simpan sebagai PDF"...');
    const judulAsli = document.title;
    let beres = false;
    const bersih = () => { if (beres) return; beres = true; try { document.title = judulAsli; } catch (e) { /* abaikan */ } try { fr.remove(); } catch (e) { /* abaikan */ } };
    const w = fr.contentWindow;
    w.addEventListener('afterprint', () => setTimeout(bersih, 500));
    setTimeout(bersih, 10 * 60 * 1000); // jaga-jaga bila peramban tidak mengirim afterprint
    document.title = nama; // nama berkas bawaan di dialog "Simpan sebagai PDF"
    await tunda(150);
    try { w.focus(); w.print(); } catch (e) { bersih(); throw new Error('Dialog cetak tidak dapat dibuka: ' + ((e && e.message) || e)); }
    return { cetak: true, gagalGambar, doc };
  }

  /* ---------------------------------------------------------------- Word (.docx) */
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
  const NAVY = '0F2A52', EMAS = 'C9A24A', KREM = 'FBF4DF', HIJAU = '15803D', HIJAU_MUDA = 'E6F4EA', ABU = '555F6E';
  const LEBAR_ISI = 9638; // twips: A4 11906 - margin 2 x 1134
  const EMU_CM = 360000;
  const x = (t) => String(t == null ? '' : t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ---- MathML (KaTeX) -> OMML ---- */
  const RFONT_M = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:cs="Cambria Math"/></w:rPr>';
  const mrun = (t, nor, tegak) => '<m:r>' + ((nor || tegak) ? '<m:rPr>' + (nor ? '<m:nor/>' : '<m:sty m:val="p"/>') + '</m:rPr>' : '') + RFONT_M + '<m:t xml:space="preserve">' + x(t) + '</m:t></m:r>';
  const kids = (n) => Array.from(n.childNodes);
  // v43z418: KaTeX memecah "3{,}5" menjadi 3 , 5 dan "10^{8}" menjadi 1 lalu 0^{8}; Word menampilkan "3 , 5" (spasi di sekitar koma) dan
  // menempelkan pangkat hanya pada angka terakhir. Di sini angka-koma-angka digabung menjadi satu angka dan basis pangkatnya utuh.
  const mnEl = (e) => !!e && e.nodeType === 1 && e.nodeName.toLowerCase() === 'mn';
  const komaDesimalEl = (e) => !!e && e.nodeType === 1 && e.nodeName.toLowerCase() === 'mo' && e.textContent === ',' && e.getAttribute('lspace') === '0em' && e.getAttribute('rspace') === '0em';
  const skripBasisMn = (e) => !!e && e.nodeType === 1 && /^(msup|msub|msubsup)$/.test(e.nodeName.toLowerCase()) && mnEl(omEls(e)[0]);
  function omSkripBasis(e, awalan) {
    const c = omEls(e), nm = e.nodeName.toLowerCase(), basis = '<m:e>' + mrun(awalan + c[0].textContent, /,/.test(awalan)) + '</m:e>', ambil = (q) => (q ? omNode(q) : mrun(''));
    if (nm === 'msup') return '<m:sSup>' + basis + '<m:sup>' + ambil(c[1]) + '</m:sup></m:sSup>';
    if (nm === 'msub') return '<m:sSub>' + basis + '<m:sub>' + ambil(c[1]) + '</m:sub></m:sSub>';
    return '<m:sSubSup>' + basis + '<m:sub>' + ambil(c[1]) + '</m:sub><m:sup>' + ambil(c[2]) + '</m:sup></m:sSubSup>';
  }
  function omKids(n) { return omDaftar(kids(n)); }
  function omDaftar(c) {
    let out = '';
    for (let i = 0; i < c.length; i++) {
      const a = c[i], b = c[i + 1], d = c[i + 2];
      if (mnEl(a) && komaDesimalEl(b) && mnEl(d)) { out += mrun(a.textContent + ',' + d.textContent, true); i += 2; continue; }
      if (mnEl(a) && komaDesimalEl(b) && skripBasisMn(d)) { out += omSkripBasis(d, a.textContent + ','); i += 2; continue; }
      if (mnEl(a) && skripBasisMn(b)) { out += omSkripBasis(b, a.textContent); i += 1; continue; }
      out += omNode(a);
    }
    return out;
  }
  function omBox(tag, n) { const e = omKids(n); return '<m:' + tag + '>' + (e || mrun('')) + '</m:' + tag + '>'; }
  function omEls(n) { return kids(n).filter((c) => c.nodeType === 1 && c.nodeName.toLowerCase() !== 'annotation'); }
  function omNode(n) {
    if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' '); return t.trim() ? mrun(t.trim()) : ''; }
    if (n.nodeType !== 1) return '';
    const nm = n.nodeName.toLowerCase(), c = omEls(n);
    switch (nm) {
      case 'annotation': case 'annotation-xml': case 'mspace': case 'mphantom': return '';
      case 'mn': return mrun(n.textContent);
      case 'mi': { const t = n.textContent; return mrun(t, false, t.length > 1 || n.getAttribute('mathvariant') === 'normal'); }
      case 'mo': return mrun(n.textContent);
      case 'mtext': return mrun(n.textContent, true);
      case 'mfrac': return '<m:f><m:num>' + (c[0] ? omNode(c[0]) : mrun('')) + '</m:num><m:den>' + (c[1] ? omNode(c[1]) : mrun('')) + '</m:den></m:f>';
      case 'msup': return '<m:sSup><m:e>' + omNode(c[0]) + '</m:e><m:sup>' + (c[1] ? omNode(c[1]) : mrun('')) + '</m:sup></m:sSup>';
      case 'msub': return '<m:sSub><m:e>' + omNode(c[0]) + '</m:e><m:sub>' + (c[1] ? omNode(c[1]) : mrun('')) + '</m:sub></m:sSub>';
      case 'msubsup': return '<m:sSubSup><m:e>' + omNode(c[0]) + '</m:e><m:sub>' + (c[1] ? omNode(c[1]) : mrun('')) + '</m:sub><m:sup>' + (c[2] ? omNode(c[2]) : mrun('')) + '</m:sup></m:sSubSup>';
      case 'msqrt': return '<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>' + (omKids(n) || mrun('')) + '</m:e></m:rad>';
      case 'mroot': return '<m:rad><m:radPr/><m:deg>' + (c[1] ? omNode(c[1]) : '') + '</m:deg><m:e>' + (c[0] ? omNode(c[0]) : mrun('')) + '</m:e></m:rad>';
      case 'mrow': { // v43z418: \left( ... \right) -> pembatas Word (m:d) supaya kurung ikut membesar; sebelumnya kurung kecil di samping pecahan tinggi
        const f = c[0];
        if (c.length >= 2 && f && f.nodeName.toLowerCase() === 'mo' && f.getAttribute('fence') === 'true') {
          const l = c[c.length - 1], tutup = (c.length >= 3 && l.nodeName.toLowerCase() === 'mo' && l.getAttribute('fence') === 'true') ? l : null;
          const isi = omDaftar(tutup ? c.slice(1, -1) : c.slice(1));
          return '<m:d><m:dPr><m:begChr m:val="' + x(f.textContent) + '"/><m:endChr m:val="' + x(tutup ? tutup.textContent : '') + '"/></m:dPr><m:e>' + (isi || mrun('')) + '</m:e></m:d>';
        }
        return omDaftar(kids(n));
      }
      case 'mover': {
        const alas = c[0] ? omNode(c[0]) : mrun(''), atas = c[1];
        if (atas && atas.nodeName.toLowerCase() === 'mo' && n.getAttribute('accent') === 'true' && /^[\u203e\u00af\u0305\u2015]$/.test(atas.textContent)) return '<m:bar><m:barPr><m:pos m:val="top"/></m:barPr><m:e>' + alas + '</m:e></m:bar>'; // \overline{AB}: garis di atas SELURUH basis (dahulu hanya tanda kecil di atas huruf pertama)
        if (atas && atas.nodeName.toLowerCase() === 'mo' && n.getAttribute('accent') === 'true' && atas.getAttribute('stretchy') === 'true' && /^[\u2192\u2190\u2194\u21d2\u21d0\u21d4]$/.test(atas.textContent)) return '<m:groupChr><m:groupChrPr><m:chr m:val="' + x(atas.textContent) + '"/><m:pos m:val="top"/><m:vertJc m:val="bot"/></m:groupChrPr><m:e>' + alas + '</m:e></m:groupChr>'; // \overrightarrow{AB}
        if (atas && atas.nodeName.toLowerCase() === 'mo' && n.getAttribute('accent') === 'true') return '<m:acc><m:accPr><m:chr m:val="' + x(atas.textContent) + '"/></m:accPr><m:e>' + alas + '</m:e></m:acc>';
        return '<m:limUpp><m:e>' + alas + '</m:e><m:lim>' + (atas ? omNode(atas) : '') + '</m:lim></m:limUpp>';
      }
      case 'munder': if (n.getAttribute('accentunder') === 'true' && c[1] && /^[\u203e\u00af\u0332\u2015_]$/.test(c[1].textContent)) return '<m:bar><m:barPr><m:pos m:val="bot"/></m:barPr><m:e>' + (c[0] ? omNode(c[0]) : mrun('')) + '</m:e></m:bar>'; // \underline{AB}
        return '<m:limLow><m:e>' + (c[0] ? omNode(c[0]) : mrun('')) + '</m:e><m:lim>' + (c[1] ? omNode(c[1]) : '') + '</m:lim></m:limLow>';
      case 'munderover': return '<m:limUpp><m:e><m:limLow><m:e>' + (c[0] ? omNode(c[0]) : mrun('')) + '</m:e><m:lim>' + (c[1] ? omNode(c[1]) : '') + '</m:lim></m:limLow></m:e><m:lim>' + (c[2] ? omNode(c[2]) : '') + '</m:lim></m:limUpp>';
      case 'mtable': {
        const baris = c.filter((r) => /^m(tr|labeledtr)$/.test(r.nodeName.toLowerCase()));
        return '<m:m><m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="' + Math.max(1, ...baris.map((r) => omEls(r).length)) + '"/><m:mcJc m:val="center"/></m:mcPr></m:mc></m:mcs></m:mPr>' +
          baris.map((r) => '<m:mr>' + omEls(r).map((td) => '<m:e>' + (omKids(td) || mrun('')) + '</m:e>').join('') + '</m:mr>').join('') + '</m:m>';
      }
      default: return omKids(n); // math, semantics, mrow, mstyle, mpadded, menclose, dll.
    }
  }
  function latexKeOmml(tex) {
    try {
      if (!(window.katex && typeof window.katex.renderToString === 'function')) return '';
      const html = window.katex.renderToString(tex, { throwOnError: true, output: 'mathml' });
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const mt = doc.querySelector('math');
      if (!mt) return '';
      const isi = omKids(mt);
      return isi ? '<m:oMath>' + isi + '</m:oMath>' : '';
    } catch (e) { return ''; }
  }
  function teksRumus(tex) { try { return latexKeTeks_(tex); } catch (e) { return tex; } }

  /* ---- gambar ---- */
  function dataUrlKeBytes(du) {
    const m = /^data:([^;,]+)(;base64)?,(.*)$/i.exec(du); if (!m) return null;
    const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i) & 255;
    return { mime: m[1].toLowerCase(), bytes: b };
  }
  function muatGambarEl(src) { return new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }); }
  function kePng(im) {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
    return dataUrlKeBytes(c.toDataURL('image/png'));
  }
  // Mengumpulkan semua <img> di area -> peta src -> {bytes, ext, w, h}
  async function kumpulGambar(area, ekstra) {
    const peta = new Map();
    const srcs = Array.from(new Set(Array.from(area.querySelectorAll('img')).map((im) => im.getAttribute('src') || '').concat(ekstra || []).filter(Boolean)));
    for (const src of srcs) {
      try {
        let du = src;
        if (!/^data:/i.test(src)) {
          const r = await fetch(src, { credentials: 'omit' }); if (!r.ok) continue;
          const b = await r.blob();
          du = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(b); });
        }
        const im = await muatGambarEl(du); if (!im || !im.naturalWidth) continue;
        let d = dataUrlKeBytes(du); if (!d) continue;
        let ext = /jpe?g/.test(d.mime) ? 'jpeg' : (/png/.test(d.mime) ? 'png' : '');
        if (!ext) { d = kePng(im); ext = 'png'; }
        peta.set(src, { bytes: d.bytes, ext, w: im.naturalWidth, h: im.naturalHeight });
      } catch (e) { /* gambar ini dilewati */ }
    }
    return peta;
  }

  function Penulis(petaGambar) {
    const media = [], rels = [];
    let idGambar = 100, nomorDocPr = 1;
    const api = {
      media, rels,
      tambahGambar(src) {
        const g = petaGambar.get(src); if (!g) return null;
        let r = media.find((q) => q.src === src);
        if (!r) { r = { src, nama: 'gambar' + (media.length + 1) + '.' + (g.ext === 'jpeg' ? 'jpg' : 'png'), id: 'rIdG' + (++idGambar), g }; media.push(r); }
        return r;
      },
      // luasCm2 (opsional, v43z414): batas luas tampil gambar; gambar soal dijaga ~70 cm2 seperti PDF (halaman Word lebih padat).
      runGambar(src, maksCm, maksTinggiCm, luasCm2) {
        const r = api.tambahGambar(src); if (!r) return '';
        let k = Math.min(1, (maksCm * EMU_CM) / (r.g.w * 9525), (maksTinggiCm * EMU_CM) / (r.g.h * 9525));
        if (luasCm2) k = Math.min(k, Math.sqrt((luasCm2 * EMU_CM * EMU_CM) / (r.g.w * 9525 * r.g.h * 9525)));
        let cx = Math.max(1, Math.round(r.g.w * 9525 * k)), cy = Math.max(1, Math.round(r.g.h * 9525 * k));
        const id = nomorDocPr++;
        return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="Gambar ' + id + '" descr=""/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + r.nama + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + r.id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
      }
    };
    return api;
  }

  function warnaHex(v) {
    v = String(v || '').trim().toLowerCase();
    let m = /^#([0-9a-f]{6})$/.exec(v); if (m) return m[1].toUpperCase();
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v); if (m) return (m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
    m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v);
    return m ? [m[1], m[2], m[3]].map((n) => Math.min(255, +n).toString(16).padStart(2, '0')).join('').toUpperCase() : '';
  }
  /* ---- bangunan paragraf ---- */
  function rpr(f) {
    let s = '';
    if (f.font) s += '<w:rFonts w:ascii="' + f.font + '" w:hAnsi="' + f.font + '" w:eastAsia="' + f.font + '" w:cs="' + f.font + '"/>';
    if (f.b) s += '<w:b/><w:bCs/>';
    if (f.i) s += '<w:i/><w:iCs/>';
    if (f.strike) s += '<w:strike/>';
    if (f.warna) s += '<w:color w:val="' + f.warna + '"/>';
    if (f.sz) s += '<w:sz w:val="' + f.sz + '"/><w:szCs w:val="' + f.sz + '"/>';
    if (f.u) s += '<w:u w:val="single"/>'; // v43z418: urutan elemen sesuai skema OOXML (color, sz, u, shd, vertAlign)
    if (f.shd) s += '<w:shd w:val="clear" w:color="auto" w:fill="' + f.shd + '"/>';
    if (f.sup) s += '<w:vertAlign w:val="superscript"/>'; else if (f.sub) s += '<w:vertAlign w:val="subscript"/>';
    return s ? '<w:rPr>' + s + '</w:rPr>' : '';
  }
  const run = (t, f) => '<w:r>' + rpr(f || {}) + '<w:t xml:space="preserve">' + x(t) + '</w:t></w:r>';
  const tab = '<w:r><w:tab/></w:r>';
  function ppr(o) {
    o = o || {}; let s = '';
    if (o.keepNext) s += '<w:keepNext/>';
    if (o.keepLines) s += '<w:keepLines/>';
    if (o.border) s += '<w:pBdr>' + o.border + '</w:pBdr>';
    if (o.shd) s += '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shd + '"/>';
    if (o.tabs) s += '<w:tabs>' + o.tabs + '</w:tabs>';
    s += '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"' + (o.line ? ' w:line="' + o.line + '" w:lineRule="auto"' : '') + '/>';
    if (o.ind || o.hanging) s += '<w:ind w:left="' + (o.ind || 0) + '"' + (o.hanging ? ' w:hanging="' + o.hanging + '"' : '') + (o.right ? ' w:right="' + o.right + '"' : '') + '/>';
    if (o.jc) s += '<w:jc w:val="' + o.jc + '"/>';
    return s ? '<w:pPr>' + s + '</w:pPr>' : '';
  }
  const para = (runs, o) => '<w:p>' + ppr(o) + (runs || '') + '</w:p>';

  /* ---- HTML kaya -> paragraf Word ---- */
  const BLOK = /^(P|DIV|UL|OL|LI|TABLE|H[1-6]|BLOCKQUOTE|PRE|HR|SECTION|ARTICLE)$/;
  function Konversi(pw) {
    // inline -> string runs (menyisipkan "pemisah blok" lewat callback)
    function teksRuns(t, f) {
      let out = '', idx = 0, m; const re = /\$([^$]+)\$/g;
      while ((m = re.exec(t))) {
        if (m.index > idx) out += run(t.slice(idx, m.index), f);
        const om = latexKeOmml(m[1]);
        out += om || run(teksRumus(m[1]), f);
        idx = re.lastIndex;
      }
      if (idx < t.length) out += run(t.slice(idx), f);
      return out;
    }
    function gayaEl(el, f) {
      const g = Object.assign({}, f), tg = el.nodeName;
      if (tg === 'B' || tg === 'STRONG' || /^H[1-6]$/.test(tg)) g.b = true;
      if (tg === 'I' || tg === 'EM') g.i = true;
      if (tg === 'U') g.u = true;
      if (tg === 'S' || tg === 'STRIKE') g.strike = true;
      if (tg === 'FONT' && el.getAttribute('color')) { const h = warnaHex(el.getAttribute('color')); if (h) g.warna = h; }
      if (tg === 'SUP') g.sup = true; if (tg === 'SUB') g.sub = true;
      const st = el.style;
      if (st) {
        if (/^(bold|[6-9]00)$/.test(st.fontWeight || '')) g.b = true;
        if (/italic/.test(st.fontStyle || '')) g.i = true;
        if (/underline/.test(st.textDecoration || st.textDecorationLine || '')) g.u = true;
        if (/line-through/.test(st.textDecoration || st.textDecorationLine || '')) g.strike = true;
        if (st.color) { const h = warnaHex(st.color); if (h && h !== '000000') g.warna = h; }
      }
      return g;
    }
    // Kumpulkan isi inline dari satu simpul. Mengembalikan string runs; blok anak diserahkan lewat akumulator.
    function walk(node, ctx, f, acc) {
      kids(node).forEach((n) => {
        if (n.nodeType === 3) { const t = n.textContent.replace(/[\r\n\t ]+/g, ' '); if (t) acc.runs += teksRuns(t, f); return; }
        if (n.nodeType !== 1) return;
        const tg = n.nodeName;
        if (tg === 'BR') { acc.runs += '<w:r><w:br/></w:r>'; return; }
        if (tg === 'IMG') { const g = pw.runGambar(n.getAttribute('src') || '', ctx.maksGambarCm || 15, ctx.maksTinggiCm || 11, ctx.luasGambarCm2); acc.runs += g || run('[gambar]', f); return; }
        if (tg === 'SCRIPT' || tg === 'STYLE') return;
        if (BLOK.test(tg) && !/^(LI)$/.test(tg)) { acc.flush(); blok(n, ctx, f, acc); return; }
        walk(n, ctx, gayaEl(n, f), acc);
      });
    }
    function blok(n, ctx, f, acc) {
      const tg = n.nodeName;
      if (tg === 'UL' || tg === 'OL') {
        let k = 0;
        kids(n).filter((c) => c.nodeName === 'LI').forEach((li) => {
          k++;
          const sub = { runs: '', out: acc.out, flush() { if (!sub.runs) return; sub.out.push(para(sub.runs, Object.assign({}, ctx.p, { ind: (ctx.p.ind || 0) + 425 * ((ctx.lvl || 0) + 1), hanging: 425, after: 30 }))); sub.runs = ''; } };
          const awal = (tg === 'UL' ? '•' : (n.getAttribute('type') === 'a' ? String.fromCharCode(96 + k) : k) + '.');
          sub.runs = run(awal, f) + tab;
          walk(li, Object.assign({}, ctx, { lvl: (ctx.lvl || 0) + 1 }), f, sub);
          sub.flush();
        });
        return;
      }
      if (tg === 'TABLE') { acc.out.push(tabel(n, ctx)); acc.out.push(para('', { after: 40 })); return; }
      if (tg === 'HR') { acc.out.push(para('', { border: '<w:bottom w:val="single" w:sz="4" w:space="1" w:color="BBBBBB"/>', after: 60 })); return; }
      const g = gayaEl(n, f);
      const sub = { runs: '', out: acc.out, flush() { if (sub.runs) { acc.out.push(ctx.emit ? ctx.emit(sub.runs, ctx.p) : para(sub.runs, ctx.p)); sub.runs = ''; } } };
      walk(n, ctx, g, sub); sub.flush();
    }
    function tabel(t, ctx) {
      const baris = Array.from(t.querySelectorAll('tr')).filter((r) => r.closest('table') === t);
      const lebarMax = Math.max(1500, (ctx.lebar || LEBAR_ISI) - (ctx.p.ind || 0));
      const kol = Math.max(1, ...baris.map((r) => Array.from(r.children).reduce((a, c) => a + (parseInt(c.getAttribute('colspan'), 10) || 1), 0)));
      const w = Math.floor(lebarMax / kol);
      const b = (n) => '<w:' + n + ' w:val="single" w:sz="4" w:space="0" w:color="9AA5B5"/>';
      return '<w:tbl><w:tblPr><w:tblW w:w="' + (w * kol) + '" w:type="dxa"/>' + ((ctx.p.ind || 0) ? '<w:tblInd w:w="' + ctx.p.ind + '" w:type="dxa"/>' : '') + '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + Array(kol).fill('<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>' +
        baris.map((r) => '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + Array.from(r.children).filter((c) => /^(TD|TH)$/.test(c.nodeName)).map((c) => {
          const span = parseInt(c.getAttribute('colspan'), 10) || 1;
          const isi = blokDari(c, { p: { after: 20 }, lebar: w * span - 160, maksGambarCm: Math.max(2, (w * span - 200) / 567 - 0.2), maksTinggiCm: 8 }, c.nodeName === 'TH' ? { b: true } : {}).join('') || para('', { after: 0 });
          return '<w:tc><w:tcPr><w:tcW w:w="' + (w * span) + '" w:type="dxa"/>' + (span > 1 ? '<w:gridSpan w:val="' + span + '"/>' : '') + (c.nodeName === 'TH' ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF3FB"/>' : '') + '</w:tcPr>' + isi + '</w:tc>';
        }).join('') + '</w:tr>').join('') + '</w:tbl>';
    }
    // Konversi satu wadah menjadi daftar paragraf (string XML). opsi: {ind, hanging, awalan(runs), keepNext, after}
    function blokDari(el, ctx, f0) {
      const out = [];
      const st = { awalan: ctx.awalan || '' };
      const p0 = Object.assign({}, ctx.p || {});
      // paragraf pertama yang benar-benar terbentuk memakai awalan (nomor / huruf opsi) dengan indentasi gantung
      const emit = (runs, o) => {
        if (st.awalan) { runs = st.awalan + runs; o = Object.assign({}, o, { hanging: ctx.hanging || 0 }); st.awalan = ''; }
        return para(runs, o);
      };
      const ctxP = Object.assign({}, ctx, { p: p0, emit });
      const acc = { runs: '', out, flush() { if (!acc.runs) return; out.push(emit(acc.runs, p0)); acc.runs = ''; } };
      walk(el, ctxP, f0 || {}, acc);
      acc.flush();
      if (st.awalan) out.push(emit('', p0)); // isi kosong: tetap tulis nomor / huruf
      return out;
    }
    return { blokDari, teksRuns };
  }

  /* ---- bagian-bagian dokumen ---- */
  function bangunDokumenXml(area, info, pw, logos) {
    const kv = Konversi(pw);
    const body = [];
    const IND = 567; // 1 cm: isi soal menjorok dari nomor
    const kunci = info.kunci;
    const batasEmas = '<w:bottom w:val="double" w:sz="6" w:space="4" w:color="' + EMAS + '"/>';

    /* kop: logo - teks - logo */
    const sel = (lebar, isi, o) => '<w:tc><w:tcPr><w:tcW w:w="' + lebar + '" w:type="dxa"/><w:vAlign w:val="center"/>' + ((o && o.shd) ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shd + '"/>' : '') + '</w:tcPr>' + isi + '</w:tc>';
    const logoRun = (i) => (logos[i] ? pw.runGambar(logos[i], 2.0, 2.0) : '');
    body.push('<w:tbl><w:tblPr><w:tblW w:w="' + LEBAR_ISI + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="40" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="1300"/><w:gridCol w:w="7038"/><w:gridCol w:w="1300"/></w:tblGrid><w:tr>' +
      sel(1300, para(logoRun(0), { jc: 'left', after: 0 })) +
      sel(7038, para(run(info.sekolah.toUpperCase(), { b: true, sz: 26, warna: NAVY }), { jc: 'center', after: 20 }) +
        para(run(info.eyebrow ? String(info.eyebrow).toUpperCase() : (kunci ? 'SOAL, KUNCI DAN PEMBAHASAN' : 'NASKAH SOAL'), { b: true, sz: 20, warna: 'A8821E' }), { jc: 'center', after: 20 }) +
        para(run(info.judul, { b: true, sz: 32, warna: NAVY }), { jc: 'center', after: 0 })) +
      sel(1300, para(logoRun(1), { jc: 'right', after: 0 })) + '</w:tr></w:tbl>');
    body.push(para('', { border: batasEmas, after: 120 }));

    /* kotak informasi */
    const kotak = (lab, val, lebar) => sel(lebar, para(run(lab.toUpperCase(), { b: true, sz: 14, warna: '6B7686' }), { after: 0 }) + para(run(val, { b: true, sz: 22, warna: NAVY }), { after: 0 }), { shd: 'FBFAF6' });
    const bk = (n) => '<w:' + n + ' w:val="single" w:sz="4" w:space="0" w:color="D9DFE8"/>';
    body.push('<w:tbl><w:tblPr><w:tblW w:w="' + LEBAR_ISI + '" w:type="dxa"/><w:tblBorders>' + '<w:top w:val="single" w:sz="12" w:space="0" w:color="' + EMAS + '"/>' + ['left', 'bottom', 'right', 'insideV'].map(bk).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="3800"/><w:gridCol w:w="3638"/><w:gridCol w:w="2200"/></w:tblGrid><w:tr>' +
      kotak(info.labelKotak1 || 'Mata pelajaran', info.nilaiKotak1 != null ? info.nilaiKotak1 : info.judul, 3800) + kotak('Cakupan', info.cakupanTeks, 3638) + kotak('Jumlah soal', String(info.total), 2200) + '</w:tr></w:tbl>');
    const ringkas = URUTAN_TIPE.filter((t) => info.jumlah[t]).map((t) => NAMA_TIPE[t] + ': ' + info.jumlah[t]).join('   •   ');
    body.push(para(run(ringkas, { sz: 18, warna: ABU }) + run('   •   ' + (kunci ? 'Berisi kunci dan pembahasan' : 'Soal saja'), { sz: 18, b: true, warna: NAVY }), { before: 100, after: 160 }));

    if (!kunci) {
      const isi3 = (lab, w) => sel(w, para(run(lab.toUpperCase(), { b: true, sz: 14, warna: '6B7686' }), { after: 0 }) + para('', { after: 0, line: 360 }), { shd: 'FFFFFF' });
      body.push('<w:tbl><w:tblPr><w:tblW w:w="' + LEBAR_ISI + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideV'].map(bk).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="4400"/><w:gridCol w:w="2638"/><w:gridCol w:w="2600"/></w:tblGrid><w:tr>' + isi3('Nama', 4400) + isi3('Kelas', 2638) + isi3('Tanggal', 2600) + '</w:tr></w:tbl>');
      body.push(para('', { after: 60 }));
    }

    /* isi */
    Array.from(area.querySelector('#up-isi').children).forEach((el) => {
      if (el.classList.contains('us-bagian')) {
        const t = el.getAttribute('data-tipe');
        body.push(para(run(el.textContent.toUpperCase(), { b: true, sz: 20, warna: 'FFFFFF' }), { shd: NAVY, before: 200, after: 40, keepNext: true, ind: 0, line: 300 }));
        body.push(para(run(PETUNJUK[t] || '', { i: true, sz: 19, warna: ABU }), { after: 100, keepNext: true }));
        return;
      }
      if (!el.classList.contains('us-soal')) return;
      kartuKeWord(el, body, kv, pw, info, IND);
    });
    return body.join('');
  }

  function kartuKeWord(el, body, kv, pw, info, IND) {
    const kunci = info.kunci, tipe = el.getAttribute('data-tipe'), no = el.getAttribute('data-no');
    const q = el.querySelector('[data-us="pertanyaan"]');
    const awal = run(no + '.', { b: true, warna: NAVY }) + tab;
    const lebarIsi = LEBAR_ISI - IND;
    const stEl = el.querySelector('[data-us="stat"]'); // v43z427: strip statistik peringkat (dokumen Soal Paling Sering Salah)
    if (stEl) body.push(para(run(stEl.textContent, { b: true, sz: 17, warna: '7A1F1F' }), { shd: 'FDF2F2', before: 160, after: 20, keepNext: true }));
    const mkCtx = (o) => Object.assign({ p: { ind: IND, keepNext: true, after: 60 }, hanging: IND, lebar: lebarIsi, maksGambarCm: 11, maksTinggiCm: 11, luasGambarCm2: 70 }, o);
    const pertanyaan = kv.blokDari(q, mkCtx({ awalan: awal, p: { ind: IND, keepNext: true, keepLines: false, before: 140, after: 60, tabs: '<w:tab w:val="left" w:pos="' + IND + '"/>' } }));
    pertanyaan.forEach((p) => body.push(p));
    // gambar soal (di luar teks pertanyaan)
    Array.from(el.children).filter((c) => c.matches('img.gambar-soal')).forEach((im) => {
      const r = pw.runGambar(im.getAttribute('src') || '', 11, 11, 70);
      body.push(para(r || run('[gambar soal tidak dapat dimuat]', { i: true, warna: ABU }), { ind: IND, after: 100, keepNext: true, jc: 'left' }));
    });
    const media = el.querySelector('.us-media');
    if (media) body.push(para(run(media.textContent, { i: true, sz: 18, warna: ABU }), { ind: IND, after: 60, keepNext: true }));

    if (tipe === 'menjodohkan' && labelPilihanPendek(Array.from(el.querySelectorAll('.us-chip')))) {
      jodohKotakWord(el, body, kunci, lebarIsi, IND, kv); // v43z417 (v43z418: kv agar rumus $...$ di pernyataan menjadi persamaan)
    } else if (tipe === 'menjodohkan') {
      const baris = Array.from(el.querySelectorAll('.us-jodoh tbody tr'));
      const w1 = 560, w3 = 3200, w2 = lebarIsi - w1 - w3 - 0;
      const bd = (n) => '<w:' + n + ' w:val="single" w:sz="4" w:space="0" w:color="9AA5B5"/>';
      const hdr = (t, w) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="EEF3FB"/></w:tcPr>' + para(run(t, { b: true, sz: 19, warna: NAVY }), { after: 20, keepNext: true }) + '</w:tc>';
      let rows = '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + hdr('No', w1) + hdr('Pernyataan', w2) + hdr(kunci ? 'Pasangan (kunci)' : 'Pasangan jawaban', w3) + '</w:tr>';
      baris.forEach((r, i) => {
        const td = r.children, ket = td[2].textContent.trim();
        rows += '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="440" w:hRule="atLeast"/></w:trPr>' +
          '<w:tc><w:tcPr><w:tcW w:w="' + w1 + '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + para(run(td[0].textContent, { b: true }), { after: 20, jc: 'center', keepNext: i < baris.length - 1 }) + '</w:tc>' +
          '<w:tc><w:tcPr><w:tcW w:w="' + w2 + '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + para(kv.teksRuns(td[1].textContent, {}), { after: 20, keepNext: i < baris.length - 1 }) + '</w:tc>' +
          '<w:tc><w:tcPr><w:tcW w:w="' + w3 + '" w:type="dxa"/><w:vAlign w:val="center"/>' + (ket ? '<w:shd w:val="clear" w:color="auto" w:fill="' + HIJAU_MUDA + '"/>' : '') + '</w:tcPr>' + para(ket ? kv.teksRuns(ket, { b: true, warna: HIJAU }) : '', { after: 20, keepNext: i < baris.length - 1 }) + '</w:tc></w:tr>';
      });
      body.push('<w:tbl><w:tblPr><w:tblW w:w="' + lebarIsi + '" w:type="dxa"/><w:tblInd w:w="' + IND + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(bd).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="' + w1 + '"/><w:gridCol w:w="' + w2 + '"/><w:gridCol w:w="' + w3 + '"/></w:tblGrid>' + rows + '</w:tbl>');
      const pil = Array.from(el.querySelectorAll('.us-chip')).map((c) => c.textContent);
      if (pil.length) body.push(para(run('Pilihan pasangan: ', { b: true, sz: 19, warna: NAVY }) + kv.teksRuns(pil.join('     '), { sz: 19 }), { ind: IND, before: 80, after: 80 }));
    } else if (tipe === 'uraian') {
      const bd = (n) => '<w:' + n + ' w:val="dashed" w:sz="6" w:space="0" w:color="9AA5B5"/>';
      body.push('<w:tbl><w:tblPr><w:tblW w:w="' + lebarIsi + '" w:type="dxa"/><w:tblInd w:w="' + IND + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right'].map(bd).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="' + lebarIsi + '"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="1700" w:hRule="atLeast"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="' + lebarIsi + '" w:type="dxa"/></w:tcPr>' + para(run('Jawaban:', { i: true, sz: 17, warna: '8A93A3' }), { after: 0 }) + '</w:tc></w:tr></w:tbl>');
      const kt = el.querySelector('.us-kunci-teks');
      if (kunci && kt) body.push(para(run(kt.textContent, { sz: 19, warna: HIJAU, b: true }), { ind: IND, before: 60, after: 60 }));
    } else {
      const opsi = Array.from(el.querySelectorAll('.opsi-item'));
      opsi.forEach((it, i) => {
        const benar = it.getAttribute('data-benar') === '1';
        const kotakOpsi = tipe === 'checkbox'; // v43z418: kotak (bukan huruf A-D); dengan kunci, kotak benar bertanda centang hijau
        const huruf = kotakOpsi ? '' : it.querySelector('.opsi-huruf').textContent;
        const f = benar ? { b: true, warna: HIJAU } : {};
        const aw = (kotakOpsi ? run(benar ? '\u2611' : '\u2610', { font: 'Segoe UI Symbol', sz: 26, warna: benar ? HIJAU : '5B6B82' }) : run(huruf + '.', { b: true, warna: benar ? HIJAU : NAVY })) + tab;
        const isLast = i === opsi.length - 1;
        const blk = kv.blokDari(it.querySelector('.opsi-konten'), { awalan: aw, hanging: 425, lebar: lebarIsi - 425, maksGambarCm: 9, maksTinggiCm: 6, p: { ind: IND + 425, after: 30, keepNext: !isLast || kunci, tabs: '<w:tab w:val="left" w:pos="' + (IND + 425) + '"/>', shd: benar ? HIJAU_MUDA : null } }, f);
        if (benar && blk.length) blk[blk.length - 1] = blk[blk.length - 1].replace('</w:p>', run('   ✔ Kunci', { b: true, sz: 17, warna: HIJAU }) + '</w:p>');
        blk.forEach((p) => body.push(p));
      });
      const kj = el.querySelector('.us-kunci');
      if (kunci) {
        const ktx = el.querySelector('.us-kunci-teks');
        if (kj) body.push(para(run('Kunci jawaban: ', { b: true, sz: 20, warna: ABU }) + run(kj.getAttribute('data-kunci'), { b: true, sz: 22, warna: HIJAU }), { ind: IND, before: 60, after: 80, keepNext: false }));
        else if (ktx) body.push(para(run(ktx.textContent, { i: true, sz: 19, warna: ABU }), { ind: IND, before: 60, after: 80 }));
      }
    }
    const pemb = el.querySelector('[data-us="pembahasan"]');
    if (kunci && pemb) {
      const isi = kv.blokDari(pemb, { lebar: lebarIsi - 300, maksGambarCm: 11, maksTinggiCm: 9, luasGambarCm2: 70, p: { after: 40 } }, {});
      // buang label "Pembahasan" bawaan (ditulis sendiri di bawah)
      const lab = pemb.querySelector('.dj-label'); if (lab) isi.shift();
      body.push('<w:tbl><w:tblPr><w:tblW w:w="' + lebarIsi + '" w:type="dxa"/><w:tblInd w:w="' + IND + '" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="E5CF93"/><w:left w:val="single" w:sz="24" w:space="0" w:color="' + EMAS + '"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="E5CF93"/><w:right w:val="single" w:sz="4" w:space="0" w:color="E5CF93"/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="160" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="' + lebarIsi + '"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="' + lebarIsi + '" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="' + KREM + '"/></w:tcPr>' +
        para(run('PEMBAHASAN', { b: true, sz: 16, warna: '8A6508' }), { after: 40, keepNext: true }) + (isi.join('') || para('', { after: 0 })) + '</w:tc></w:tr></w:tbl>');
    }
    body.push(para('', { after: 40, line: 120 }));
  }

  // v43z417: Word - soal Menjodohkan dengan pilihan pendek (mis. Benar / Salah) memakai kolom per pilihan dengan kotak centang
  // (kosong; dengan kunci: kotak benar bertanda centang hijau dan selnya hijau muda), sama seperti PDF.
  function jodohKotakWord(el, body, kunci, lebarIsi, IND, kv) {
    const teks = (t) => ((kv && kv.teksRuns) ? kv.teksRuns(t, {}) : run(t)); // v43z418: rumus $...$ di pernyataan
    const label = labelPilihanPendek(Array.from(el.querySelectorAll('.us-chip')));
    const baris = Array.from(el.querySelectorAll('.us-jodoh tbody tr'));
    const w1 = 560, wo = 1250, w2 = lebarIsi - w1 - wo * label.length;
    const bd = (n) => '<w:' + n + ' w:val="single" w:sz="4" w:space="0" w:color="9AA5B5"/>';
    const tc = (w, shd, isi) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (shd ? '<w:shd w:val="clear" w:color="auto" w:fill="' + shd + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' + isi + '</w:tc>';
    const hdr = (t, w, jc) => tc(w, 'EEF3FB', para(run(t, { b: true, sz: 19, warna: NAVY }), { after: 20, keepNext: true, jc: jc || 'left' }));
    let rows = '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + hdr('No', w1, 'center') + hdr('Pernyataan', w2) + label.map((t, j) => hdr(judulKolomPilihan(t, j), wo, 'center')).join('') + '</w:tr>';
    baris.forEach((r, i) => {
      const td = r.children, kj = td[2] ? td[2].getAttribute('data-kj') : '', keep = i < baris.length - 1;
      rows += '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="440" w:hRule="atLeast"/></w:trPr>' +
        tc(w1, '', para(run(td[0].textContent, { b: true }), { after: 20, jc: 'center', keepNext: keep })) +
        tc(w2, '', para(teks(td[1].textContent), { after: 20, keepNext: keep })) +
        label.map((t, j) => {
          const benar = !!kunci && kj !== null && kj !== '' && String(kj) === String(j);
          return tc(wo, benar ? HIJAU_MUDA : '', para(run(benar ? '\u2611' : '\u2610', { font: 'Segoe UI Symbol', sz: 28, b: benar, warna: benar ? HIJAU : '5B6B82' }), { after: 20, jc: 'center', keepNext: keep }));
        }).join('') + '</w:tr>';
    });
    body.push('<w:tbl><w:tblPr><w:tblW w:w="' + lebarIsi + '" w:type="dxa"/><w:tblInd w:w="' + IND + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(bd).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="' + w1 + '"/><w:gridCol w:w="' + w2 + '"/>' + label.map(() => '<w:gridCol w:w="' + wo + '"/>').join('') + '</w:tblGrid>' + rows + '</w:tbl>');
  }

  async function ambilBerkasBytes(url) {
    try { const r = await fetch(url, { credentials: 'omit' }); if (!r.ok) return null; return await r.arrayBuffer(); } catch (e) { return null; }
  }

  // v43z412: jalur lama (server 1280 px, lalu JPEG maks. 1600 px) membuat gambar di Word kurang tajam. Di sini gambar Drive diminta
  // langsung pada lebar 2000 px dari browser (googleusercontent mengizinkan CORS) dan dipasang sebagai data URL asli (tanpa kompresi ulang).
  // Gagal / ditolak => gambar dibiarkan, lalu ditangani jalur lama seperti biasa. Berhenti mencoba bila 3 gambar berturut-turut gagal.
  async function tingkatkanGambarWord(area, lapor) {
    const daftar = Array.from(area.querySelectorAll('img')).filter((im) => !im.classList.contains('up-logo') && /^https?:/i.test(im.getAttribute('src') || ''));
    const butir = daftar.map((im) => ({ im, id: im.getAttribute('data-drive-id') || idDriveDariSrc(im.getAttribute('src')) })).filter((b) => b.id);
    if (!butir.length) return 0;
    // Pendengar galat global aplikasi mengganti/menghapus <img> yang gagal dimuat; gambar ditahan dulu (piksel kosong) selama diambil
    // ulang, dan alamat aslinya dikembalikan bila gagal supaya jalur lama (sematkanGambar_) tetap bekerja seperti biasa.
    butir.forEach((b) => { b.asli = b.im.getAttribute('src'); b.ok = false; b.im.setAttribute('src', PIKSEL_KOSONG); });
    let selesai = 0, berhasil = 0;
    const ambilSatu = async (b) => {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
        let r; try { r = await fetch('https://lh3.googleusercontent.com/d/' + b.id + '=w' + LEBAR_GAMBAR_CETAK, { mode: 'cors', credentials: 'omit', signal: ctl.signal }); } finally { clearTimeout(t); }
        const bl = (r && r.ok) ? await r.blob() : null;
        if (!bl || !/^image\//i.test(bl.type) || bl.size > 6 * 1024 * 1024) throw new Error('ditolak');
        const du = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(bl); });
        b.im.setAttribute('src', du); b.ok = true; return true;
      } catch (e) { return false; }
    };
    // 3 pekerja; berhenti bila 3 gambar berturut-turut gagal (mis. CORS diblokir)
    const jalankan = async (antrean) => {
      let k = 0, gagalBeruntun = 0;
      const kerja = async () => {
        while (k < antrean.length && gagalBeruntun < 3) {
          const b = antrean[k++]; b.dicoba = true;
          if (await ambilSatu(b)) { gagalBeruntun = 0; berhasil++; } else gagalBeruntun++;
          selesai++; if (lapor) lapor('Memuat gambar soal (' + Math.min(selesai, butir.length) + '/' + butir.length + ')...');
        }
      };
      await Promise.all([kerja(), kerja(), kerja()]);
    };
    await jalankan(butir);
    // v43z415: gambar yang ditolak sementara diulang setelah jeda (hanya bila akses ke Google sudah terbukti jalan = ada yang berhasil)
    for (let putaran = 0; putaran < JEDA_ULANG_MS.length && berhasil > 0; putaran++) {
      const sisa = butir.filter((b) => !b.ok && b.dicoba);
      if (!sisa.length) break;
      await tunda(JEDA_ULANG_MS[putaran]);
      await jalankan(sisa);
    }
    butir.forEach((b) => { if (!b.ok) b.im.setAttribute('src', b.asli); });
    return berhasil;
  }
  async function buatDocx(daftar, info, lapor) {
    lapor('Memuat pustaka Word...');
    await muatPustaka_('jszip');
    const { penampung, area } = siapkanArea(daftar, info);
    try {
      lapor('Memuat gambar soal...');
      const D = UnduhPembahasan && UnduhPembahasan._dalam;
      let gagalGambar = 0;
      await tingkatkanGambarWord(area, lapor); // v43z412: coba ambil gambar Drive 2000 px langsung dari browser; sisanya lewat jalur lama
      if (D && D.sematkanGambar_) gagalGambar = await D.sematkanGambar_(area, (a, b) => lapor('Memuat gambar soal (' + a + '/' + b + ')...'));
      // gambar yang gagal diganti keterangan oleh sematkanGambar_ (div); logo diambil terpisah
      lapor('Menyusun berkas Word...');
      const logoSrc = ['icons/tutwuri.png', 'icons/smpn2.png'];
      area.querySelectorAll('img.up-logo').forEach((im) => im.remove()); // logo ditangani terpisah
      const peta = await kumpulGambar(area, logoSrc);
      const pw = Penulis(peta);
      const logos = logoSrc.map((s) => (peta.has(s) ? s : ''));
      const isiXml = bangunDokumenXml(area, info, pw, logos);
      const sect = '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
      const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + isiXml + sect + '</w:body></w:document>';
      const footer = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="6" w:space="4" w:color="' + EMAS + '"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="' + LEBAR_ISI + '"/></w:tabs><w:spacing w:before="0" w:after="0"/></w:pPr>' +
        run(info.sekolah + ' · ' + info.judul, { sz: 16, warna: '6B7686' }) + tab + run('Halaman ', { sz: 16, warna: '6B7686' }) +
        '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>' +
        run(' dari ', { sz: 16, warna: '6B7686' }) +
        '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7686"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>';
      const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
      const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>';
      const relsRoot = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>';
      const relsDoc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
        pw.media.map((r) => '<Relationship Id="' + r.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + r.nama + '"/>').join('') + '</Relationships>';
      const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
      const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + x((info.kunci ? 'Soal dan Pembahasan ' : 'Soal ') + info.judul) + '</dc:title><dc:creator>' + x(info.sekolah) + '</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:modified></cp:coreProperties>';
      const app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>TKA SPENDASER</Application></Properties>';
      const zip = new JSZip();
      zip.file('[Content_Types].xml', ct); zip.file('_rels/.rels', relsRoot);
      zip.file('word/document.xml', docXml); zip.file('word/styles.xml', styles); zip.file('word/footer1.xml', footer);
      zip.file('word/_rels/document.xml.rels', relsDoc); zip.file('docProps/core.xml', core); zip.file('docProps/app.xml', app);
      pw.media.forEach((r) => zip.file('word/media/' + r.nama, r.g.bytes));
      const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      return { blob, gagalGambar };
    } finally { penampung.remove(); }
  }

  /* ---------------------------------------------------------------- dialog */
  function bacaPilihan() { try { return JSON.parse(localStorage.getItem(KUNCI_SIMPAN) || '{}') || {}; } catch (e) { return {}; } }
  function simpanPilihan(p) { try { localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(p)); } catch (e) { /* abaikan */ } }

  function tutupDialog() { const el = $('us-lapisan'); if (el && !sibuk) el.remove(); document.removeEventListener('keydown', tombolEsc, true); }
  function tombolEsc(e) { if (e.key === 'Escape') tutupDialog(); }

  function buka(format) {
    if (sibuk) return;
    const semua = ambilDaftar('semua');
    if (!mapelAktif() || !semua.length) { toast('Belum ada soal aktif di Mapel ini untuk diunduh.', 'error'); return; }
    const jumlahTab = ambilDaftar('tab').length;
    const pil = bacaPilihan();
    const isiAwal = pil.isi === 'soal' ? 'soal' : (pil.isi === 'pembahasan' ? 'pembahasan' : 'soal');
    const cakAwal = (pil.cakupan === 'tab' && jumlahTab) ? 'tab' : 'semua';
    const pdf = format === 'pdf';
    const lap = document.createElement('div');
    lap.id = 'us-lapisan'; lap.className = 'us-lapisan'; lap.setAttribute('role', 'dialog'); lap.setAttribute('aria-modal', 'true'); lap.setAttribute('aria-labelledby', 'us-judul');
    lap.innerHTML =
      '<div class="us-dialog"><div class="us-dlg-kepala"><span class="us-dlg-ikon ' + (pdf ? 'us-pdf' : 'us-word') + '" aria-hidden="true"></span>' +
      '<div class="us-dlg-judul"><h3 id="us-judul">Unduh Soal sebagai ' + (pdf ? 'PDF' : 'Word') + '</h3><p>' + esc(labelKategori(mapelAktif())) + ' · ' + semua.length + ' soal aktif</p></div>' +
      '<button type="button" class="us-tutup" aria-label="Tutup" id="us-tutup">×</button></div>' +
      '<div class="us-grup"><div class="us-grup-judul">Isi dokumen</div>' +
      '<label class="us-pilih"><input type="radio" name="us-isi" value="soal"' + (isiAwal === 'soal' ? ' checked' : '') + '><span class="us-pilih-kartu"><i class="us-pilih-ik us-ik-soal"></i><span class="us-pilih-teks"><b>Soal saja</b><small>Naskah soal dan pilihan jawaban, tanpa kunci. Cocok untuk dibagikan atau dicetak sebagai lembar ujian.</small></span></span></label>' +
      '<label class="us-pilih"><input type="radio" name="us-isi" value="pembahasan"' + (isiAwal === 'pembahasan' ? ' checked' : '') + '><span class="us-pilih-kartu"><i class="us-pilih-ik us-ik-kunci"></i><span class="us-pilih-teks"><b>Soal + kunci &amp; pembahasan</b><small>Pilihan yang benar ditandai, lengkap dengan pembahasan. Cocok untuk arsip guru atau bahan belajar.</small></span></span></label></div>' +
      '<div class="us-grup"><div class="us-grup-judul">Soal yang diunduh</div>' +
      '<label class="us-pilih us-kecil"><input type="radio" name="us-cakupan" value="semua"' + (cakAwal === 'semua' ? ' checked' : '') + '><span class="us-pilih-kartu"><span class="us-pilih-teks"><b>Semua tipe soal</b><small>' + semua.length + ' soal, dikelompokkan per tipe</small></span></span></label>' +
      '<label class="us-pilih us-kecil' + (jumlahTab ? '' : ' us-mati') + '"><input type="radio" name="us-cakupan" value="tab"' + (cakAwal === 'tab' ? ' checked' : '') + (jumlahTab ? '' : ' disabled') + '><span class="us-pilih-kartu"><span class="us-pilih-teks"><b>Hanya tab ' + esc(labelTab(tabAktif())) + '</b><small>' + jumlahTab + ' soal pada tab yang sedang dibuka</small></span></span></label></div>' +
      '<div class="us-status" id="us-status" aria-live="polite"></div>' +
      (pdf ? '<p class="us-catatan">PDF dibuat lewat dialog cetak browser: pilih <b>Simpan sebagai PDF</b> pada bagian Tujuan. Teks bisa disalin dan gambar tetap tajam.</p>' : '') +
      '<div class="us-aksi"><button type="button" class="us-btn us-batal" id="us-batal">Batal</button><button type="button" class="us-btn us-unduh ' + (pdf ? 'us-pdf' : 'us-word') + '" id="us-unduh"><span>Unduh ' + (pdf ? 'PDF' : 'Word') + '</span></button></div>' +
      (pdf ? '<button type="button" class="us-lama" id="us-lama">Cara lama: langsung unduh berkas PDF (halaman berupa gambar, teks tidak bisa disalin)</button>' : '') + '</div>';
    document.body.appendChild(lap);
    $('us-tutup').onclick = tutupDialog; $('us-batal').onclick = tutupDialog;
    lap.addEventListener('mousedown', (e) => { if (e.target === lap) tutupDialog(); });
    document.addEventListener('keydown', tombolEsc, true);
    const jalankan = (cara) => {
      const isi = (lap.querySelector('input[name="us-isi"]:checked') || {}).value || 'soal';
      const cakupan = (lap.querySelector('input[name="us-cakupan"]:checked') || {}).value || 'semua';
      simpanPilihan({ isi, cakupan });
      unduh(format, cara ? { isi, cakupan, cara } : { isi, cakupan });
    };
    $('us-unduh').onclick = () => jalankan('');
    if ($('us-lama')) $('us-lama').onclick = () => jalankan('lama');
    setTimeout(() => { const f = lap.querySelector('input[name="us-isi"]:checked'); if (f) f.focus(); }, 30);
  }

  async function unduh(format, opsi) {
    if (sibuk) return;
    const daftar = ambilDaftar(opsi.cakupan);
    if (!daftar.length) { toast('Tidak ada soal untuk diunduh.', 'error'); return; }
    if (format === 'pdf' && daftar.length > 120 && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '') && !window.confirm(daftar.length + ' soal akan memakan waktu dan memori di HP. Disarankan memilih Word, atau hanya satu tab. Lanjutkan PDF?')) return;
    sibuk = true;
    const lap = $('us-lapisan'), st = $('us-status'), btn = $('us-unduh');
    const lapor = (t) => { if (st) { st.textContent = t; st.classList.add('aktif'); } };
    if (lap) lap.classList.add('sibuk');
    if (btn) btn.disabled = true;
    ['us-batal', 'us-tutup'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    try {
      const info = infoDokumen(daftar, opsi);
      lapor('Menyiapkan dokumen...');
      const caraLama = format === 'pdf' && (opsi.cara === 'lama' || perluCaraLama());
      const hasil = format === 'pdf' ? (caraLama ? await buatPdf(daftar, info, lapor) : await buatPdfTeks(daftar, info, lapor)) : await buatDocx(daftar, info, lapor);
      if (hasil.cetak) { // v43z411: PDF teks asli dicetak browser; berkasnya disimpan lewat dialog cetak
        toast('Dialog cetak dibuka. Pilih "Simpan sebagai PDF" pada bagian Tujuan untuk menyimpan.', 'info');
        if (hasil.gagalGambar) toast(hasil.gagalGambar + ' gambar tidak dapat dimuat (diganti keterangan). Gambar tetap ada di aplikasi. Google Drive kadang menolak sementara: coba unduh ulang beberapa menit lagi.', 'info');
        sibuk = false; tutupDialog(); return;
      }
      if (format === 'pdf' && !opsi.cara && caraLama) toast('Perangkat ini memakai PDF cara lama (teks berupa gambar).', 'info');
      const nama = bersihNama('Soal ' + info.judul + (info.kunci ? ' - dengan Pembahasan' : ' - Soal Saja')) + (format === 'pdf' ? '.pdf' : '.docx');
      unduhBlobBerkas_(hasil.blob, nama);
      toast((format === 'pdf' ? 'PDF' : 'Dokumen Word') + ' berhasil dibuat: ' + daftar.length + ' soal.', 'success');
      if (hasil.gagalGambar) toast(hasil.gagalGambar + ' gambar tidak dapat dimuat (diganti keterangan). Gambar tetap ada di aplikasi. Google Drive kadang menolak sementara: coba unduh ulang beberapa menit lagi.', 'info');
      if (hasil.catatan) toast('PDF dibuat dengan cara cadangan. Periksa apakah ada bagian terpotong.', 'info');
      sibuk = false; tutupDialog();
    } catch (e) {
      console.error(e);
      toast((format === 'pdf' ? 'PDF' : 'Dokumen Word') + ' gagal dibuat: ' + ((e && e.message) || e), 'error');
      sibuk = false;
      if (lap) lap.classList.remove('sibuk');
      if (btn) btn.disabled = false;
      ['us-batal', 'us-tutup'].forEach((id) => { const b = $(id); if (b) b.disabled = false; });
      if (st) st.textContent = '';
    }
  }

  /* ---------------------------------------------------------------- v43z427: dokumen "Soal Paling Sering Salah" (Analisis Soal) */
  // Memakai mesin PDF dan Word yang sama dengan Unduh Soal; soal diurutkan menurut peringkat (bukan per tipe) dan tiap kartu diberi strip statistik.
  // daftar = baris Bank Soal; o = { cakupanTeks, stat: [{ judul, teks, persen }], namaBerkas }.
  function infoSering(daftar, o) {
    const jumlah = {};
    daftar.forEach((s) => { const t = s.tipe || 'pilihan_ganda'; jumlah[t] = (jumlah[t] || 0) + 1; });
    return {
      judul: 'Soal Paling Sering Salah', jumlah, total: daftar.length, kunci: true, cakupanTeks: o.cakupanTeks,
      tanggal: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }), sekolah: namaSekolah(),
      eyebrow: 'Analisis Soal \u00b7 Kunci & Pembahasan', labelKotak1: 'Dokumen', nilaiKotak1: 'Analisis Soal',
      namaBerkas: bersihNama(o.namaBerkas || 'Soal Paling Sering Salah'), sering: { stat: o.stat || [] }
    };
  }
  async function unduhDaftar(format, daftar, info, lapor) {
    lapor = lapor || function () {};
    if (sibuk) return { sibuk: true };
    sibuk = true;
    try {
      const caraLama = format === 'pdf' && perluCaraLama();
      const hasil = format === 'pdf' ? (caraLama ? await buatPdf(daftar, info, lapor) : await buatPdfTeks(daftar, info, lapor)) : await buatDocx(daftar, info, lapor);
      if (!hasil.cetak) unduhBlobBerkas_(hasil.blob, info.namaBerkas + (format === 'pdf' ? '.pdf' : '.docx'));
      return { cetak: !!hasil.cetak, caraLama, gagalGambar: hasil.gagalGambar || 0, catatan: hasil.catatan || '' };
    } finally { sibuk = false; }
  }
  // Satu kartu soal lengkap (teks, gambar, opsi, kunci, pembahasan) untuk tampilan layar.
  function kartuHtml(soal, no) { return htmlKartu(modelSoal(soal), no, true, null); }

  return { buka, unduh, rapikanTeksArea, _uji: { rapikanTeksSoal, rapikanTeksArea, jodohKeKotak, tingkatkanGambarWord, ukurGambarCetak, tandaiKartuPanjang, modelSoal, htmlDokumen, infoDokumen, buatDocx, buatPdf, buatPdfTeks, siapkanBingkaiCetak, urutanSumberGambar, latexKeOmml, siapkanArea, ambilDaftar }, kartuHtml, infoSering, unduhDaftar };
})();
