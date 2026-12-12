// Tes v43z354: siswa yang disampahkan kehilangan sesi login-nya (celah 6).
// Jalankan: node --experimental-strip-types tests/sampah-sesi.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id) => ({ id, username: 'u' + id, password: '1', nama: 'S' + id, kelas: '9A', nisn: '', device_id: '', last_ping: '' });
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
await tes('sampahSiswa mengembalikan ids HANYA akun yang benar-benar dipindah (bukan yang ditolak / tidak ada)', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); D.sesi.push({ id: 'S1', siswa_id: 'b', ujian_id: 'U', status: 'selesai' }); C.setDb(D);
  const r = await C.route('sampahSiswa', { siswaIds: JSON.stringify(['a', 'b', 'zzz']) });
  assert.equal(r.ok, true); assert.deepEqual(r.ids, ['a']); assert.equal(r.count, 1); assert.equal(r.ditolak.length, 1);
});
await tes('tanpa akun yang dipindah: ids kosong', async () => {
  const D = baru(); D.siswa.push(sw('a')); D.sesi.push({ id: 'S1', siswa_id: 'a', ujian_id: 'U', status: 'selesai' }); C.setDb(D);
  const r = await C.route('sampahSiswa', { siswaIds: JSON.stringify(['a']) }); assert.deepEqual(r.ids, []);
});
await tes('index.ts: sesi siswa diakhiri setelah penyimpanan berhasil, ids dibuang dari respons, hanya untuk aksi sampahSiswa', () => {
  const idx = readFileSync(dir + '/index.ts', 'utf8');
  assert.ok(/async function akhiriSesiSiswa/.test(idx) && /from\('cbt_sessions'\)\.delete\(\)\.eq\('role','siswa'\)\.in\('user_id'/.test(idx));
  const p = idx.indexOf("if(action==='sampahSiswa'&&res&&res.ok)"), s = idx.indexOf('await persistDiff(before,D)'), r = idx.indexOf('resetDirty();await trashBanyak');
  assert.ok(p > 0 && s > 0 && r > s && p > r, 'harus sesudah persistDiff dan resetDirty'); assert.ok(/delete res\.ids/.test(idx));
});
console.log(n + ' tes lolos');
