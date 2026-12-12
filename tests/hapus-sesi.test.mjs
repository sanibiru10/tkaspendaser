// Tes v43z356: aksi hapus akun lain juga mengakhiri sesi login siswa yang akunnya hilang.
// Jalankan: node --experimental-strip-types tests/hapus-sesi.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href); const R = await import(pathToFileURL(dir + '/ringan.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, kelas = '9A', o = {}) => Object.assign({ id, username: 'u' + id, password: '1', nama: 'S' + id, kelas, nisn: '', device_id: '', last_ping: '' }, o);
const potret = (D) => { const m = new Map(); for (const r of D.siswa) m.set('siswa|' + r.id, JSON.stringify(r)); for (const r of D.sampahSiswa) m.set('sampahSiswa|' + r.id, JSON.stringify(r)); return m; };
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
await tes('hapusSiswa / hapusKelas / hapusSiswaTidakAktif: id yang hilang terdeteksi tepat', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b', '8A'), sw('c', '8A'), sw('d', '7A')); C.setDb(D);
  let s = potret(D); await C.route('hapusSiswa', { id: 'a' }); assert.deepEqual(R.idSiswaHilang(s, D), ['a']);
  s = potret(D); await C.route('hapusKelas', { kelas: '8A' }); assert.deepEqual(R.idSiswaHilang(s, D).sort(), ['b', 'c']);
  s = potret(D); await C.route('hapusSiswaTidakAktif', { siswaIds: JSON.stringify(['d']) }); assert.deepEqual(R.idSiswaHilang(s, D), ['d']);
});
await tes('tidak ada yang dihapus -> daftar kosong; akun yang berubah tetapi masih ada tidak dihitung', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b')); C.setDb(D); const s = potret(D);
  await C.route('updateSiswa', { siswa: JSON.stringify({ id: 'a', nama: 'baru' }) }); assert.deepEqual(R.idSiswaHilang(s, D), []);
});
await tes('daftar aksi lengkap dan index.ts memanggilnya sesudah penyimpanan', () => {
  assert.deepEqual(R.AKSI_HAPUS_SISWA, ['hapusSiswa', 'hapusSiswaTidakAktif', 'hapusKelas', 'hapusSiswaGanda']);
  const idx = readFileSync(dir + '/index.ts', 'utf8'); const p = idx.indexOf('if(AKSI_HAPUS_SISWA.includes(action)'), r = idx.indexOf('resetDirty();await trashBanyak');
  assert.ok(p > r && r > 0 && /idSiswaHilang\(before,D\)/.test(idx));
});
console.log(n + ' tes lolos');
