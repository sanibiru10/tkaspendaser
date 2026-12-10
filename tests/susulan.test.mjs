// v43z302 — "Susulan terbuka" per ujian (penanda "~susulan:<ISO batas>" di token_siswa).
// Jalankan: node --experimental-strip-types tests/susulan.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const H = await import(pathToFileURL(dir + '/helpers.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, kelas = '9A', o = {}) => Object.assign({ id, username: id, password: '1', nama: 'Siswa ' + id, kelas, nisn: '', last_ping: '' }, o);
const jam = (j) => new Date(Date.now() + j * 3600000).toISOString();
const uj = (id, judul, o = {}) => Object.assign({ id, judul, status: 'aktif', token: 'T' + id, token_kelas: '', soal_ids: 'q1', durasi_menit: 30, mulai: jam(-300), selesai: jam(-200), toleransi_menit: 0 }, o);
const ss = (siswa, ujian, status = 'selesai') => ({ id: 'S' + siswa + ujian, siswa_id: siswa, ujian_id: ujian, status });
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
const judulAktif = async (D, id) => { C.setDb(D); const r = await C.route('getTokenAktif', { siswaId: id }); assert.equal(r.ok, true); return r.ujian.map(x => x.judul); };

// Data meniru kasus nyata: Literasi(1) nonaktif, Numerasi(1) sudah lewat + kelas terkunci [], Literasi(2) aktif untuk semua.
const dunia = (o1 = {}, o2 = {}) => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c'));
  D.ujian.push(
    uj('L1', 'LITERASI + SULINGJAR (1)', Object.assign({ status: 'nonaktif', mulai: jam(-800), selesai: jam(-500), token_kelas: '[]' }, o1)),
    uj('N1', 'NUMERASI + SURVEI KARAKTER (1)', Object.assign({ mulai: jam(-400), selesai: jam(-168), token_kelas: '[]' }, o2)),
    uj('L2', 'LITERASI + SULINGJAR (2)', { mulai: jam(-168), selesai: jam(20) }));
  D.bankSoal.push({ id: 'q1', tipe: 'pilihan_ganda', opsi_json: '["a","b"]', kunci: '0', bobot: 1, teks: 'x' });
  return D;
};

await tes('helper: tokenSusulanSampai_ membaca penanda; pembaca lama tidak rusak', () => {
  const iso = jam(5), u = { token_siswa: JSON.stringify(['s1', '~susulan:' + iso, '~kecuali:s2']) };
  assert.equal(H.tokenSusulanSampai_(u), Date.parse(iso)); assert.deepEqual(H.siswaKhususUjian_(u), ['s1']);
  assert.equal(H.tokenSusulanSampai_({ token_siswa: '' }), null); assert.equal(H.tokenSusulanSampai_({ token_siswa: JSON.stringify(['~susulan:rusak']) }), null);
});
await tes('KASUS ASLI (tanpa fitur): siswa yang belum mengerjakan hanya melihat Literasi (2)', async () => {
  assert.deepEqual(await judulAktif(dunia(), 'a'), ['LITERASI + SULINGJAR (2)']);
});
await tes('simpan lewat setTokenSiswa: susulanSampai disimpan; tanpa isian = dipertahankan; kosong = dihapus', async () => {
  const D = dunia(); C.setDb(D); const iso = jam(48);
  let r = await C.route('setTokenSiswa', { ujianId: 'N1', siswa: '[]', susulanSampai: iso }); assert.equal(r.ok, true);
  assert.equal(H.tokenSusulanSampai_(D.ujian.find(u => u.id === 'N1')), Date.parse(iso));
  r = await C.route('setTokenSiswa', { ujianId: 'N1', siswa: '[]' }); assert.equal(r.ok, true);   // klien lama
  assert.equal(H.tokenSusulanSampai_(D.ujian.find(u => u.id === 'N1')), Date.parse(iso));
  r = await C.route('setTokenSiswa', { ujianId: 'N1', siswa: '[]', susulanSampai: '' }); assert.equal(r.ok, true);
  assert.equal(H.tokenSusulanSampai_(D.ujian.find(u => u.id === 'N1')), null);
});
await tes('validasi: batas sudah lewat / tidak valid / > 90 hari ditolak', async () => {
  const D = dunia(); C.setDb(D);
  for (const v of [jam(-1), 'bukan-tanggal', jam(24 * 91)]) { const r = await C.route('setTokenSiswa', { ujianId: 'N1', siswa: '[]', susulanSampai: v }); assert.equal(r.ok, false, v); }
});
await tes('susulan di Literasi(1) nonaktif + Numerasi(1): hanya N1 yang jadi giliran (L1 tetap nonaktif)', async () => {
  const D = dunia(); C.setDb(D);
  for (const id of ['L1', 'N1']) assert.equal((await C.route('setTokenSiswa', { ujianId: id, siswa: '[]', susulanSampai: jam(72) })).ok, true);
  assert.deepEqual(await judulAktif(D, 'a'), ['NUMERASI + SURVEI KARAKTER (1)']);   // L1 masih nonaktif -> dilewati; N1 (susulan) jadi giliran sebelum L2
});
await tes('Literasi(1) berstatus aktif + susulan: giliran L1, lalu N1, lalu L2 (berurutan)', async () => {
  const D = dunia({ status: 'aktif' }); C.setDb(D);
  for (const id of ['L1', 'N1']) assert.equal((await C.route('setTokenSiswa', { ujianId: id, siswa: '[]', susulanSampai: jam(72) })).ok, true);
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (1)']);
  let r = await C.route('cekToken', { token: 'TL2', siswaId: 'a' }); assert.equal(r.ok, false); assert.match(r.error, /belum bisa mengikuti ujian ini/);   // L2 ditahan
  r = await C.route('cekToken', { token: 'TL1', siswaId: 'a' }); assert.equal(r.ok, true, r.error);
  D.sesi.push(ss('a', 'L1'));
  assert.deepEqual(await judulAktif(D, 'a'), ['NUMERASI + SURVEI KARAKTER (1)']);
  r = await C.route('cekToken', { token: 'TN1', siswaId: 'a' }); assert.equal(r.ok, true, r.error);
  D.sesi.push(ss('a', 'N1'));
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (2)']);
  // siswa b yang sudah mengerjakan semuanya tidak terganggu
  D.sesi.push(ss('b', 'L1'), ss('b', 'N1'), ss('b', 'L2')); C.setDb(D);
  const rb = await C.route('getTokenAktif', { siswaId: 'b' }); assert.equal(rb.ujian.length, 0); assert.equal(rb.semuaSelesai, true);
});
await tes('status nonaktif tetap dihormati: Literasi(1) nonaktif + susulan -> tidak muncul', async () => {
  const D = dunia(); C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', susulanSampai: jam(72) });
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (2)']);
  const r = await C.route('cekToken', { token: 'TL1', siswaId: 'a' }); assert.equal(r.ok, false);
});
await tes('akun nonaktif / terblokir tidak terbuka; siswa dikecualikan tidak terbuka; batas lewat -> normal lagi', async () => {
  const D = dunia({ status: 'aktif' }); D.siswa.push(sw('n', '9A', { nonaktif: 'ya' }), sw('k', '9A', { blokir: 'ya' }), sw('x'));
  C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', kecuali: JSON.stringify(['x']), susulanSampai: jam(72) });
  assert.deepEqual(await judulAktif(D, 'x'), ['LITERASI + SULINGJAR (2)']);   // x dikecualikan dari L1; N1 tidak bersusulan
  for (const id of ['n', 'k']) { const r = await C.route('cekToken', { token: 'TL1', siswaId: id }); assert.equal(r.ok, false, id); }
  D.ujian.find(u => u.id === 'L1').token_siswa = JSON.stringify(['~susulan:' + jam(-1)]);   // batas lewat
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (2)']);
});
await tes('susulan membuka siswa di kelas yang terkunci ([]) tetapi tidak membuka ujian yang tidak bersusulan', async () => {
  const D = dunia({ status: 'aktif' }); C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', susulanSampai: jam(72) });
  assert.equal((await C.route('cekToken', { token: 'TN1', siswaId: 'a' })).ok, false);   // N1: kelas terkunci, jadwal lewat, tanpa susulan
});
await tes('siswa yang sedang mengerjakan tetap bisa lanjut setelah batas susulan lewat', async () => {
  const D = dunia({ status: 'aktif' }); D.sesi.push(ss('a', 'L1', 'berlangsung'));
  D.ujian.find(u => u.id === 'L1').token_siswa = JSON.stringify(['~susulan:' + jam(-1)]); C.setDb(D);
  const r = await C.route('cekToken', { token: 'TL1', siswaId: 'a' }); assert.equal(r.ok, true, r.error);
});
console.log('susulan.test: ' + n + ' lulus');

// ---- uji ujung-ke-ujung: siswa benar-benar MEMULAI, menjawab, dan menyelesaikan ujian susulan ----
await tes('mulaiUjian -> simpanJawaban -> submitUjian pada ujian susulan (jadwal lewat, kelas terkunci) berhasil; waktu tidak langsung habis', async () => {
  const D = dunia({ status: 'aktif' }); C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', susulanSampai: jam(72) });
  let r = await C.route('mulaiUjian', { ujianId: 'L2', siswaId: 'a' }); assert.equal(r.ok, false); assert.match(r.error, /belum bisa mengikuti ujian ini/);   // urutan: L1 dulu
  r = await C.route('mulaiUjian', { ujianId: 'L1', siswaId: 'a' }); assert.equal(r.ok, true, r.error);
  assert.ok(r.sisaDetik > 29 * 60, 'sisaDetik=' + r.sisaDetik);
  r = await C.route('submitUjian', { sesiId: r.sesiId, siswaId: 'a', jawaban: JSON.stringify({}) }); assert.equal(r.ok, true, r.error);
  const sesi = D.sesi.find(x => x.ujian_id === 'L1' && x.siswa_id === 'a'); assert.equal(sesi.status, 'selesai');
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (2)']);   // L1 selesai; N1 tidak bersusulan -> langsung L2
});
await tes('mulaiUjian ditolak untuk akun terblokir / nonaktif walau susulan terbuka', async () => {
  const D = dunia({ status: 'aktif' }); D.siswa.push(sw('k', '9A', { blokir: 'ya' }), sw('n', '9A', { nonaktif: 'ya' })); C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', susulanSampai: jam(72) });
  for (const id of ['k', 'n']) { const r = await C.route('mulaiUjian', { ujianId: 'L1', siswaId: id }); assert.equal(r.ok, false, id); }
});
console.log('susulan.test (lanjutan) selesai');

await tes('siswa yang sedang di tengah ujian (2) saat susulan (1) dibuka: (2) tetap tampil lebih dulu untuk dilanjutkan, (1) tetap bisa dimulai', async () => {
  const D = dunia({ status: 'aktif' }); D.sesi.push(Object.assign(ss('a', 'L2', 'berlangsung'), { mulai: new Date().toISOString(), urutan_json: '{"order":["q1"]}', jawaban_json: '{}', ragu_json: '[]' })); C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', susulanSampai: jam(72) });
  const j = await judulAktif(D, 'a'); assert.deepEqual(j, ['LITERASI + SULINGJAR (2)', 'LITERASI + SULINGJAR (1)']);
  assert.equal((await C.route('cekToken', { token: 'TL2', siswaId: 'a' })).ok, true);   // lanjut ujian yang berjalan
  assert.equal((await C.route('cekToken', { token: 'TL1', siswaId: 'a' })).ok, true);   // (1) tetap boleh dimulai
  // siswa lain (tanpa sesi berjalan) tetap berurutan: hanya (1)
  assert.deepEqual(await judulAktif(D, 'b'), ['LITERASI + SULINGJAR (1)']);
});
console.log('susulan.test (giliran) selesai');

await tes('sesi BASI (berlangsung tetapi waktunya sudah lama habis) tidak didahulukan: (1) tetap giliran pertama', async () => {
  const D = dunia({ status: 'aktif' }); D.sesi.push(Object.assign(ss('a', 'L2', 'berlangsung'), { mulai: jam(-6), urutan_json: '{"order":["q1"]}', jawaban_json: '{}', ragu_json: '[]' })); C.setDb(D);
  await C.route('setTokenSiswa', { ujianId: 'L1', siswa: '[]', susulanSampai: jam(72) });
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (1)']);
  // tambahan waktu dari pengawas membuat sesi itu hidup lagi -> didahulukan
  D.sesi.find(x => x.siswa_id === 'a').tambahan_detik = 7 * 3600; C.setDb(D);
  assert.deepEqual(await judulAktif(D, 'a'), ['LITERASI + SULINGJAR (2)', 'LITERASI + SULINGJAR (1)']);
});
console.log('susulan.test (sesi basi) selesai');
