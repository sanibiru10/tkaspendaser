/* ============================================================================
   KEPUTUSAN GURU UNTUK SISWA YANG DIBLOKIR "TERLALU CEPAT" (v43z267, versi 2)
   Nilai siswa yang dikumpulkan terlalu cepat SUDAH tersimpan dan tampil di Rekap Nilai (tidak pernah diubah/dihapus).
   Status tiap sesi (disimpan di server pada data kecepatan: cepat.kp):
     - menunggu keputusan (bawaan): nilai tampil, TIDAK dihitung di rata-rata/lulus-remedial dan tidak ikut peringkat
     - sah   : guru menganggap nilai sah -> blokir dibuka, nilai dihitung penuh, ikut peringkat
     - tolak : nilai tidak dihitung (tetap tersimpan sebagai arsip), tidak ikut peringkat
   Fitur: penanda status, banner "menunggu keputusan" + tombol saring, filter "Hanya diblokir" ikut menampilkan
   mereka, statistik rekap yang konsisten, dan dialog keputusan. Butuh server v43z267 (aksi setKeputusanCepat).
   ============================================================================ */
(function () {
  'use strict';
  if (typeof Guru === 'undefined') return;
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const cari = (sesiId) => (state.guru._rekapAktif || []).find((x) => String(x.sesiId) === String(sesiId));
  const kunciBlokir = (r) => !!(r && r.cepat && r.cepat.b);                       // diblokir otomatis karena terlalu cepat
  const kp = (r) => (r && r.cepat && r.cepat.kp) || '';                           // '' | 'sah' | 'tolak'
  const tidakDihitung = (r) => kunciBlokir(r) && kp(r) !== 'sah';                 // menunggu keputusan atau ditolak
  const menunggu = (r) => kunciBlokir(r) && !kp(r);

  // ---------- 1) penanda status di kolom kecepatan ----------
  const _sel = Guru.selCepatRekap_;
  Guru.selCepatRekap_ = function (r) {
    const html = _sel.apply(this, arguments);
    if (!kunciBlokir(r)) return html;
    const s = kp(r);
    const klik = `onclick="Guru.bukaDetailCepat_('${esc(r.sesiId)}')" style="cursor:pointer" role="button" tabindex="0"`;
    const tag = s === 'sah' ? `<span class="badge ok kc-tag" ${klik} title="Guru menganggap nilai sah. Klik untuk rincian.">Dianggap sah</span>`
      : s === 'tolak' ? `<span class="badge no kc-tag" ${klik} title="Nilai tidak dihitung di rata-rata dan peringkat. Klik untuk rincian.">Tidak dihitung</span>`
        : `<span class="badge warn kc-tag" ${klik} title="Akun diblokir otomatis. Nilai belum dihitung di rata-rata dan peringkat. Klik untuk keputusan.">Menunggu keputusan</span>`;
    return html + ' ' + tag;
  };

  // ---------- 2) filter "Hanya diblokir" ikut menampilkan siswa terblokir otomatis ----------
  const _tersaring = Guru.rekapTersaring_;
  Guru.rekapTersaring_ = function () {
    const cek = document.getElementById('blokir-rekap');
    if (!cek || !cek.checked) return _tersaring.apply(this, arguments);
    cek.checked = false;                              // ambil hasil tanpa filter blokir, lalu saring ulang
    let dasar; try { dasar = _tersaring.apply(this, arguments); } finally { cek.checked = true; }
    return dasar.filter((r) => r.status === 'diblokir' || tidakDihitung(r));
  };

  // ---------- 3) statistik konsisten + banner ----------
  const _render = Guru.renderTabelRekap_;
  Guru.renderTabelRekap_ = function () {
    const hasil = _render.apply(this, arguments);
    try {
      const data = Guru.rekapTersaring_();
      const info = document.getElementById('kelas-rekap-info');
      const semua = state.guru._rekapAktif || [];
      const nTahan = data.filter(tidakDihitung).length;
      if (info && nTahan && data.length) {
        const dihitung = data.filter((r) => !tidakDihitung(r));
        const angka = dihitung.map((r) => Number(r.nilai)).filter((n) => !isNaN(n));
        const rata = angka.length ? angka.reduce((a, b) => a + b, 0) / angka.length : null;
        const lulus = dihitung.filter((r) => String(r.lulus) === 'true').length;
        const kat = { istimewa: 0, baik: 0, memadai: 0, kurang: 0 };
        dihitung.forEach((r) => { kat[kategoriNilai_(r.nilai).kode]++; });
        info.textContent = `Menampilkan ${data.length} dari ${semua.length} siswa • ` + (rata === null ? '' : 'rata-rata nilai ' + fmtNilai_(rata) + ' • ')
          + `${lulus} lulus, ${dihitung.length - lulus} remedial • Istimewa ${kat.istimewa}, Baik ${kat.baik}, Memadai ${kat.memadai}, Kurang ${kat.kurang}`
          + ` • (${dihitung.length} siswa dihitung; ${nTahan} siswa terlalu cepat tidak dihitung)`;
      }
      const tunggu = semua.filter(menunggu).length;
      const cont = document.getElementById('tabel-rekap');
      if (cont && tunggu) {
        const aktif = !!document.getElementById('cepat-rekap')?.checked;
        cont.insertAdjacentHTML('afterbegin', `<div class="kc-banner"><i class="fa-solid fa-bolt"></i><span><b>${tunggu} siswa</b> diblokir karena mengerjakan terlalu cepat dan <b>menunggu keputusan guru</b>. Nilainya tetap tercatat, tetapi belum dihitung di rata-rata dan peringkat.</span><button type="button" class="secondary small" onclick="KeputusanCepat.saring()">${aktif ? 'Tampilkan semua' : 'Lihat siswa'}</button></div>`);
      }
    } catch (e) { /* abaikan: tampilan asli tetap */ }
    return hasil;
  };

  // ---------- 4) dialog keputusan ----------
  const _detail = Guru.bukaDetailCepat_;
  async function simpan(r, keputusan, el) {
    const res = await api('setKeputusanCepat', { sesiId: r.sesiId, keputusan });
    if (!(res && res.ok)) { toast('Gagal menyimpan keputusan: ' + ((res && res.error) || 'server belum diperbarui (deploy ulang cbt-api v43z267).'), 'error'); return; }
    r.cepat.kp = keputusan || undefined;
    if (!keputusan) delete r.cepat.kp;
    toast(keputusan === 'sah' ? (res.blokirDibuka ? 'Nilai dianggap sah dan blokir akun dibuka.' : 'Nilai dianggap sah. (Blokir akun tidak diubah karena alasannya sudah berbeda.)')
      : keputusan === 'tolak' ? 'Nilai tidak dihitung di rata-rata dan peringkat.' : 'Dikembalikan ke status menunggu keputusan.', 'success');
    el.remove();
    try { Guru.renderTabelRekap_(); } catch (e) { /* abaikan */ }
  }
  Guru.bukaDetailCepat_ = function (sesiId) {
    const r = cari(sesiId);
    if (!kunciBlokir(r)) return _detail.apply(this, arguments);
    const c = r.cepat, s = kp(r);
    const status = s === 'sah' ? 'Dianggap sah oleh guru' : s === 'tolak' ? 'Nilai tidak dihitung (keputusan guru)' : 'Menunggu keputusan guru';
    const li = (c.a || []).map((a) => `<li>${esc(a)}</li>`).join('');
    const el = document.createElement('div');
    el.className = 'kc-bg';
    el.innerHTML = `<div class="kc-box" role="dialog" aria-modal="true">
      <h3 class="kc-h">⚡ Kecepatan Mengerjakan</h3>
      <p class="kc-sub">${esc(r.nama)} • ${esc(r.kelas)} • Nilai tercatat: <b>${esc(fmtNilai_(r.nilai))}</b></p>
      <p class="kc-status kc-${s || 'tunggu'}">${esc(status)}</p>
      <table class="ledger" style="margin:8px 0"><tbody>
        <tr><td>Rata-rata per soal terjawab</td><td><b>${esc(String(c.r == null ? '-' : c.r).replace('.', ','))} detik</b></td></tr>
        <tr><td>Soal terjawab</td><td>${esc(c.n == null ? '-' : c.n)}</td></tr>
        <tr><td>Soal dijawab sangat cepat</td><td>${esc(c.k == null ? '-' : c.k)}</td></tr>
        <tr><td>Waktu terpakai</td><td>${c.m ? esc(String(c.m).replace('.', ',')) + ' menit' : '-'}${c.d ? ' dari ' + esc(c.d) + ' menit' : ''}</td></tr>
      </tbody></table>
      ${li ? `<p style="margin:6px 0 2px"><b>Alasan terdeteksi:</b></p><ul style="margin:0 0 8px;padding-left:20px">${li}</ul>` : ''}
      <div class="kc-aksi"><p class="kc-judul">Keputusan guru</p>
        <p class="kc-ket">Nilai tidak pernah dihapus. Periksa Detail Jawaban sebelum memutuskan.</p>
        <div class="kc-tombol">
          ${s === 'sah' ? '' : '<button type="button" class="ok small" data-k="sah"><i class="fa-solid fa-lock-open"></i> Anggap Sah &amp; Buka Blokir</button>'}
          ${s === 'tolak' ? '' : '<button type="button" class="secondary small" data-k="tolak"><i class="fa-solid fa-user-slash"></i> Nilai Tidak Dihitung</button>'}
          ${s ? '<button type="button" class="secondary small" data-k="tunggu"><i class="fa-solid fa-rotate-left"></i> Kembali Menunggu</button>' : ''}
        </div></div>
      <div style="text-align:right;margin-top:10px"><button type="button" class="secondary" data-k="tutup">Tutup</button></div></div>`;
    el.addEventListener('click', async (ev) => {
      if (ev.target === el) { el.remove(); return; }
      const b = ev.target.closest('[data-k]'); if (!b || b.disabled) return;
      const k = b.dataset.k;
      if (k === 'tutup') { el.remove(); return; }
      const peta = { sah: ['Anggap Sah & Buka Blokir?', 'success', 'fa-lock-open', `Nilai **${r.nama}** dianggap sah, blokir akun dibuka, dan nilai ikut rata-rata serta peringkat.`, 'Ya, Anggap Sah'],
        tolak: ['Nilai Tidak Dihitung?', 'warning', 'fa-user-slash', `Nilai **${r.nama}** tetap tersimpan, tetapi tidak dihitung di rata-rata dan peringkat. Akun tetap diblokir sampai Anda membukanya.`, 'Ya, Tidak Dihitung'],
        tunggu: ['Kembali Menunggu Keputusan?', 'info', 'fa-rotate-left', `Status **${r.nama}** dikembalikan ke menunggu keputusan.`, 'Ya, Kembalikan'] }[k];
      if (!peta) return;
      const ya = await Dialog.konfirmasi({ judul: peta[0], tipe: peta[1], ikon: peta[2], pesan: peta[3], rincian: [['Siswa', r.nama], ['Kelas', r.kelas], ['Nilai', fmtNilai_(r.nilai)]], teksYa: peta[4] });
      if (ya) simpan(r, k === 'tunggu' ? '' : k, el);
    });
    document.body.appendChild(el);
  };

  window.KeputusanCepat = {
    saring() {
      const cek = document.getElementById('cepat-rekap'); if (!cek) return;
      cek.checked = !cek.checked;
      Guru.renderTabelRekap_();
    }
  };
})();
