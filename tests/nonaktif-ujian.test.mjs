// Tes v43z192: nonaktifkanSiswa mode "tidak ikut salah satu ujian" (parameter ujianIds) + aturan lama tidak berubah.
// Jalankan: node --experimental-strip-types tests/nonaktif-ujian.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, kelas = '9A', o = {}) => Object.assign({ id, username: id, password: '1', nama: 'Siswa ' + id, kelas, nisn: '', last_ping: '' }, o);
const uj = (id, o = {}) => Object.assign({ id, judul: 'Ujian ' + id, status: 'aktif', token_kelas: '' }, o);
const ss = (siswa, ujian, status = 'selesai') => ({ id: 'S' + siswa + ujian, siswa_id: siswa, ujian_id: ujian, status });
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };
const nonaktif = (D, id) => String((D.siswa.find(s => s.id === id) || {}).nonaktif || '') === 'ya';
const kirim = (ids, extra = {}) => C.route('nonaktifkanSiswa', Object.assign({ siswaIds: JSON.stringify(ids), aktif: true, alasan: 'uji' }, extra));

await tes('aturan LAMA (tanpa ujianIds) tidak berubah: yang pernah punya sesi ditolak, yang belum pernah dinonaktifkan', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b')); D.ujian.push(uj('U1')); D.sesi.push(ss('a', 'U1')); C.setDb(D);
  const r = await kirim(['a', 'b']);
  assert.equal(r.ok, true); assert.equal(r.count, 1); assert.equal(r.ditolak.length, 1); assert.equal(r.ditolak[0].id, 'a');
  assert.equal(nonaktif(D, 'b'), true); assert.equal(nonaktif(D, 'a'), false);
});
await tes('salah satu ujian: ikut U1 tapi tidak ikut U2 -> boleh dinonaktifkan; ikut keduanya -> ditolak', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b')); D.ujian.push(uj('U1'), uj('U2'));
  D.sesi.push(ss('a', 'U1'), ss('b', 'U1'), ss('b', 'U2')); C.setDb(D);
  const r = await kirim(['a', 'b'], { ujianIds: JSON.stringify(['U1', 'U2']) });
  assert.equal(r.ok, true); assert.equal(r.count, 1); assert.deepEqual(r.ditolak.map(x => x.id), ['b']);
  assert.equal(nonaktif(D, 'a'), true); assert.equal(nonaktif(D, 'b'), false);
});
await tes('hanya hitung ujian yang DIPILIH: ikut U1, tidak ikut U2, tapi yang dipilih cuma U1 -> ditolak', async () => {
  const D = baru(); D.siswa.push(sw('a')); D.ujian.push(uj('U1'), uj('U2')); D.sesi.push(ss('a', 'U1')); C.setDb(D);
  const r = await kirim(['a'], { ujianIds: JSON.stringify(['U1']) });
  assert.equal(r.count, 0); assert.equal(r.ditolak.length, 1); assert.equal(nonaktif(D, 'a'), false);
});
await tes('siswa di luar sasaran ujian (token kelas lain) tidak dianggap bolos', async () => {
  const D = baru(); D.siswa.push(sw('a', '9A'), sw('b', '9B')); D.ujian.push(uj('U2', { token_kelas: JSON.stringify(['9A']) })); C.setDb(D);
  const r = await kirim(['a', 'b'], { ujianIds: JSON.stringify(['U2']) });
  assert.equal(r.count, 1); assert.equal(nonaktif(D, 'a'), true); assert.equal(nonaktif(D, 'b'), false); assert.equal(r.ditolak[0].id, 'b');
});
await tes('siswa yang SEDANG mengerjakan ujian apa pun ditolak', async () => {
  const D = baru(); D.siswa.push(sw('a')); D.ujian.push(uj('U1'), uj('U2')); D.sesi.push(ss('a', 'U1', 'berlangsung')); C.setDb(D);
  const r = await kirim(['a'], { ujianIds: JSON.stringify(['U2']) });
  assert.equal(r.count, 0); assert.match(r.ditolak[0].alasan, /sedang mengerjakan/); assert.equal(nonaktif(D, 'a'), false);
});
await tes('ujianIds tidak valid / ujian tidak ada -> galat jelas, data tidak berubah', async () => {
  const D = baru(); D.siswa.push(sw('a')); D.ujian.push(uj('U1')); C.setDb(D);
  let r = await kirim(['a'], { ujianIds: 'bukan-json' }); assert.equal(r.ok, false);
  r = await kirim(['a'], { ujianIds: JSON.stringify(['TIDAK_ADA']) }); assert.equal(r.ok, false);
  r = await kirim(['a'], { ujianIds: JSON.stringify([]) }); assert.equal(r.ok, false);
  assert.equal(nonaktif(D, 'a'), false);
});
await tes('akun yang sudah nonaktif (punya sesi) boleh ubah alasan; aktifkan kembali tetap jalan', async () => {
  const D = baru(); D.siswa.push(sw('a')); D.ujian.push(uj('U1'), uj('U2')); D.sesi.push(ss('a', 'U1')); C.setDb(D);
  await kirim(['a'], { ujianIds: JSON.stringify(['U1', 'U2']), alasan: 'alasan 1' });
  assert.equal(nonaktif(D, 'a'), true);
  const sejak = D.siswa[0].nonaktif_sejak;
  const r = await kirim(['a'], { alasan: 'alasan 2' });   // gaya "Ubah Alasan" modul lama (tanpa ujianIds)
  assert.equal(r.count, 1); assert.equal(D.siswa[0].nonaktif_alasan, 'alasan 2'); assert.equal(D.siswa[0].nonaktif_sejak, sejak);
  const r2 = await C.route('nonaktifkanSiswa', { siswaIds: JSON.stringify(['a']), aktif: false });
  assert.equal(r2.count, 1); assert.equal(nonaktif(D, 'a'), false);
});
console.log(n + ' tes lulus');
