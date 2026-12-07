// Tes v43z191b: impor tidak menggandakan siswa; cek/hapus siswa ganda (nama+kelas / username) aman terhadap nilai & data lain.
// Jalankan: node --experimental-strip-types tests/siswa-ganda.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href); const R = await import(pathToFileURL(dir + '/ringan.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
let u = 0;
const sw = (id, o = {}) => Object.assign({ id, username: 'tp' + (++u), password: '111', nama: 'Ayu Feby', kelas: '9F', nisn: '', last_ping: '' }, o);
const orang = (id, nama, o = {}) => sw(id, Object.assign({ nama }, o));   // siswa lain (bukan dobel)
const ids = (D) => D.siswa.map(s => s.id).sort();
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };

await tes('importSiswa melewati username yang sudah ada & kembar dalam daftar', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01', { username: 'TP001' })); C.setDb(D);
  const r = await C.route('importSiswa', { siswaList: JSON.stringify([{ username: 'tp001' }, { username: 'TP002' }, { username: 'TP002' }]) });
  assert.equal(r.ok, true); assert.equal(r.count, 1); assert.equal(r.dilewati, 2); assert.equal(D.siswa.length, 2);
});
await tes('importSiswa gagal jelas bila semua sudah ada', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01', { username: 'TP001' })); C.setDb(D);
  const r = await C.route('importSiswa', { siswaList: JSON.stringify([{ username: 'TP001' }]) });
  assert.equal(r.ok, false); assert.match(r.error, /sudah terdaftar/); assert.equal(D.siswa.length, 1);
});
await tes('importSiswa juga menolak nama+kelas yang sudah ada walau username beda (migrasi), kecuali NISN keduanya terisi & berbeda', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01', { nisn: '1111111111' })); C.setDb(D);
  const L = (o) => JSON.stringify([Object.assign({ username: 'baru' + (++u), nama: ' ayu  FEBY ', kelas: '9f' }, o)]);
  let r = await C.route('importSiswa', { siswaList: L({}) }); assert.equal(r.ok, false); assert.equal(D.siswa.length, 1);           // nama+kelas sama
  r = await C.route('importSiswa', { siswaList: L({ nisn: '1111111111' }) }); assert.equal(r.ok, false);                              // NISN sama
  r = await C.route('importSiswa', { siswaList: L({ nisn: '2222222222' }) }); assert.equal(r.ok, true); assert.equal(D.siswa.length, 2); // senama, NISN beda
  r = await C.route('importSiswa', { siswaList: L({ kelas: '9A' }) }); assert.equal(r.ok, true); assert.equal(D.siswa.length, 3);       // kelas beda
});
await tes('importSiswa: kembar dalam satu daftar nama+kelas hanya masuk satu', async () => {
  const D = baru(); C.setDb(D);
  const r = await C.route('importSiswa', { siswaList: JSON.stringify([{ username: 'a1', nama: 'Budi', kelas: '9A' }, { username: 'a2', nama: 'budi', kelas: '9a' }, { username: 'a3', nama: 'Budi', kelas: '9B' }]) });
  assert.equal(r.ok, true); assert.equal(r.count, 2); assert.equal(r.dilewati, 1);
});
await tes('dobel = nama+kelas sama walau USERNAME BERBEDA; huruf besar/kecil & spasi ganda diabaikan', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01', { nama: 'I Gusti  Ayu Feby' }), sw('SW_aaaa02', { nama: ' i gusti ayu FEBY ', kelas: '9f' })); C.setDb(D);
  const r = await C.route('cekSiswaGanda', {}); assert.equal(r.kelompok, 1); assert.equal(r.akanDihapus, 1); assert.equal(D.siswa.length, 2);
  assert.equal((await C.route('hapusSiswaGanda', {})).dihapus, 1); assert.equal(D.siswa.length, 1);
});
await tes('nama sama tapi KELAS BEDA bukan dobel (tidak disentuh)', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02', { kelas: '9A' })); C.setDb(D);
  const r = await C.route('cekSiswaGanda', {}); assert.equal(r.kelompok, 0);
  assert.equal((await C.route('hapusSiswaGanda', {})).dihapus, 0); assert.equal(D.siswa.length, 2);
});
await tes('cekSiswaGanda tidak mengubah data & pratinjau memuat yang dipertahankan + yang dihapus beserta username', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01', { username: 'lama' }), sw('SW_aaaa02', { username: 'gas' }), orang('SW_bbbb01', 'Budi')); C.setDb(D);
  const r = await C.route('cekSiswaGanda', {});
  assert.equal(D.siswa.length, 3); assert.equal(r.kelompok, 1); assert.equal(r.akanDihapus, 1); assert.deepEqual(r.ids, ['SW_aaaa02']);
  assert.equal(r.grup[0].simpan.username, 'lama'); assert.deepEqual(r.grup[0].hapus.map(x => x.username), ['gas']);
});
await tes('mempertahankan akun yang punya nilai/riwayat', async () => {
  const D = baru(); D.siswa.push(sw('SW_lama01'), sw('SW_gas001'), orang('SW_zzzz01', 'Zed'));
  D.sesi.push({ id: 'S1', siswa_id: 'SW_gas001' }); C.setDb(D);
  const r = await C.route('hapusSiswaGanda', {}); assert.equal(r.dihapus, 1); assert.deepEqual(ids(D), ['SW_gas001', 'SW_zzzz01']);
});
await tes('bila keduanya kosong: pilih data paling lengkap (NISN, foto, tempat/tgl lahir, pernah login)', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02', { nisn: '121054190', foto: 'f.jpg', tempat_lahir: 'Seririt', tanggal_lahir: '2011-01-02', last_ping: '2020-01-01T00:00:00Z' })); C.setDb(D);
  const r = await C.route('hapusSiswaGanda', {}); assert.equal(r.dihapus, 1); assert.deepEqual(ids(D), ['SW_aaaa02']);
});
await tes('>= 2 akun bernilai -> SELURUH kelompok dilewati (cek manual), salinan kosong juga tidak dihapus', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02'), sw('SW_aaaa03'));
  D.sesi.push({ id: 'S1', siswa_id: 'SW_aaaa01' }, { id: 'S2', siswa_id: 'SW_aaaa02' }); C.setDb(D);
  const c = await C.route('cekSiswaGanda', {}); assert.equal(c.cekManual, 1); assert.equal(c.akanDihapus, 0);
  const r = await C.route('hapusSiswaGanda', {}); assert.equal(r.dihapus, 0); assert.equal(D.siswa.length, 3);
});
await tes('akun bernilai TIDAK terhapus walau dipaksa lewat ids', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02')); D.riwayatLatihan.push({ id: 'R1', siswa_id: 'SW_aaaa01' }); C.setDb(D);
  const r = await C.route('hapusSiswaGanda', { ids: JSON.stringify(['SW_aaaa01', 'SW_aaaa02']) });
  assert.equal(r.dihapus, 1); assert.deepEqual(ids(D), ['SW_aaaa01']);
});
await tes('TIDAK menghapus bila password berbeda / NISN bertentangan', async () => {
  for (const beda of [{ password: '999' }, { nisn: '2222222222' }]) {
    const D = baru(); D.siswa.push(sw('SW_aaaa01', { nisn: '1111111111' }), sw('SW_aaaa02', beda)); C.setDb(D);
    const r = await C.route('hapusSiswaGanda', {}); assert.equal(r.dihapus, 0); assert.equal(D.siswa.length, 2); assert.equal(r.tinjau, 1);
  }
});
await tes('akun terhubung ke ujian khusus / leaderboard / saran / log selalu tersisa; bila dua-duanya terhubung tidak ada yang dihapus', async () => {
  const kasus = [
    D => D.ujian.push({ id: 'U1', token_siswa: JSON.stringify(['SW_aaaa02']) }),
    D => { D.config.lbKecuali = { SW_aaaa02: true }; },
    D => D.saran.push({ id: 'X', siswa_id: 'SW_aaaa02' }),
    D => D.log.push({ id: 'L', siswa_id: 'SW_aaaa02' }),
  ];
  for (const k of kasus) { const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02')); k(D); C.setDb(D); await C.route('hapusSiswaGanda', {}); assert.deepEqual(ids(D), ['SW_aaaa02']); }
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02')); D.ujian.push({ id: 'U1', token_siswa: JSON.stringify(['SW_aaaa01', 'SW_aaaa02']) }); C.setDb(D);
  assert.equal((await C.route('hapusSiswaGanda', {})).dihapus, 0); assert.equal(D.siswa.length, 2);
});
await tes('akun aktif (ping < 10 menit) tidak dihapus', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02', { last_ping: new Date().toISOString() })); C.setDb(D);
  // yang aktif punya "pernah login" => dipertahankan; salinan kosong dihapus. Uji sebaliknya: salinan aktif ada di sisi yang akan dihapus
  const D2 = baru(); D2.siswa.push(sw('SW_aaaa01', { nisn: '1', foto: 'x', tempat_lahir: 'a', tanggal_lahir: 'b' }), sw('SW_aaaa02', { last_ping: new Date().toISOString() })); C.setDb(D2);
  const r = await C.route('hapusSiswaGanda', {}); assert.equal(r.dihapus, 0); assert.equal(D2.siswa.length, 2);
});
await tes('hanya menghapus id yang ada di daftar pratinjau', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02'), orang('SW_bbbb01', 'Budi'), orang('SW_bbbb02', 'Budi')); C.setDb(D);
  const r = await C.route('hapusSiswaGanda', { ids: JSON.stringify(['SW_aaaa02']) });
  assert.equal(r.dihapus, 1); assert.deepEqual(ids(D), ['SW_aaaa01', 'SW_bbbb01', 'SW_bbbb02']);
  assert.equal((await C.route('hapusSiswaGanda', { ids: 'bukan json' })).ok, false);
  assert.equal((await C.route('hapusSiswaGanda', { ids: JSON.stringify(['SW_zzzz99', 'SW_aaaa01']) })).dihapus, 0);
});
await tes('siswa beda nama tanpa username/NISN tidak pernah dianggap dobel', async () => {
  const D = baru(); D.siswa.push(orang('SW_aaaa01', 'Ayu', { username: '' }), orang('SW_aaaa02', 'Budi', { username: '' })); C.setDb(D);
  assert.equal((await C.route('hapusSiswaGanda', {})).dihapus, 0); assert.equal(D.siswa.length, 2);
});
await tes('tiga salinan identik -> tersisa satu; tabel lain tidak berubah', async () => {
  const D = baru(); D.siswa.push(sw('SW_aaaa01'), sw('SW_aaaa02'), sw('SW_aaaa03'), orang('SW_cccc01', 'Citra')); D.ujian.push({ id: 'U1' }); C.setDb(D);
  const sebelum = JSON.stringify([D.ujian, D.sesi, D.log, D.config]);
  const r = await C.route('hapusSiswaGanda', {}); assert.equal(r.dihapus, 2); assert.equal(D.siswa.length, 2);
  assert.equal(JSON.stringify([D.ujian, D.sesi, D.log, D.config]), sebelum);
});
await tes('jalur pemuatan berpelindung: cekSiswaGanda memicu penjaga sehingga server mengulang dengan data penuh', async () => {
  assert.equal(R.bolehBerpelindung('hapusSiswaGanda'), false);
  const p = R.buatDbBerpelindung([{ entity: 'siswa', id: 'SW_aaaa01', data: sw('SW_aaaa01') }, { entity: 'siswa', id: 'SW_aaaa02', data: sw('SW_aaaa02') }]);
  C.setDb(p.D); try { await C.route('cekSiswaGanda', {}); } catch (e) { /* diharapkan */ }
  assert.ok(p.terpicu());
});
console.log(n + ' tes lulus');
