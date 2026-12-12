// Tes v43z352: Hapus Kelas ikut menghapus akun Sampah yang kelasnya sama (celah 4).
// Jalankan: node --experimental-strip-types tests/hapus-kelas-sampah.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, kelas, o = {}) => Object.assign({ id, username: 'u' + id, password: '1', nama: 'Siswa ' + id, kelas, nisn: '', device_id: '', last_ping: '' }, o);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
const J = (x) => JSON.stringify(x);
const sampahkan = async (D, ...ids) => { C.setDb(D); const r = await C.route('sampahSiswa', { siswaIds: J(ids) }); assert.equal(r.ok, true); };
const A = '[Arsip 2026/2027] 9A';

await tes('akun Sampah di kelas yang dihapus ikut terhapus; kelas lain (aktif maupun Sampah) tidak tersentuh', async () => {
  const D = baru(); D.siswa.push(sw('a', A), sw('b', A), sw('c', A), sw('d', '8A'), sw('e', '8A')); await sampahkan(D, 'c', 'e');
  const r = await C.route('hapusKelas', { kelas: A });
  assert.equal(r.ok, true); assert.equal(r.count, 2); assert.equal(r.countSampah, 1);
  assert.deepEqual(D.siswa.map(s => s.id), ['d']); assert.deepEqual(D.sampahSiswa.map(s => s.id), ['e']);
});
await tes('tanpa akun Sampah: countSampah 0 dan perilaku lama tidak berubah', async () => {
  const D = baru(); D.siswa.push(sw('a', A), sw('d', '8A')); C.setDb(D);
  const r = await C.route('hapusKelas', { kelas: A }); assert.equal(r.count, 1); assert.equal(r.countSampah, 0); assert.deepEqual(D.siswa.map(s => s.id), ['d']);
});
await tes('data lama config.sampahSiswa: ikut diperiksa, dipindah jadi baris, dan yang sekelas terhapus', async () => {
  const D = baru(); D.siswa.push(sw('a', A)); D.config.sampahSiswa = [sw('x', A), sw('y', '7A')]; C.setDb(D);
  const r = await C.route('hapusKelas', { kelas: A }); assert.equal(r.countSampah, 1);
  assert.equal(D.config.sampahSiswa, undefined); assert.deepEqual(D.sampahSiswa.map(s => s.id), ['y']);
});
await tes('nama kelas kosong ditolak dan tidak menyentuh Sampah', async () => {
  const D = baru(); D.siswa.push(sw('a', '8A')); await sampahkan(D, 'a');
  const r = await C.route('hapusKelas', { kelas: '' }); assert.equal(r.ok, false); assert.equal(D.sampahSiswa.length, 1);
});
// ---- bersamaan dengan permintaan lain (peniru penyimpanan seperti tes sampah-siswa) ----
const kunci = (e, id) => e + '|' + id;
const muatDari = (toko) => { const D = baru(); for (const [k, v] of toko) { const [e, id] = k.split('|'); const d = JSON.parse(v); if (e === 'config') D.config[id] = d.value; else D[e].push(d); } return D; };
const potret = (D) => { const m = new Map(); for (const e of ENT) for (const r of D[e] || []) m.set(kunci(e, r.id), J(r)); for (const k of Object.keys(D.config)) m.set(kunci('config', k), J({ id: k, value: D.config[k] })); return m; };
const terapkan = (toko, sebelum, D) => { const kini = potret(D); for (const [k, v] of kini) if (sebelum.get(k) !== v) toko.set(k, v); for (const k of sebelum.keys()) if (!kini.has(k)) toko.delete(k); };
await tes('bersamaan dengan akun kelas lain masuk Sampah: akun kelas lain tidak ikut hilang', async () => {
  const D0 = baru(); D0.siswa.push(sw('a', A), sw('b', A), sw('d', '8A'), sw('e', '8A')); await sampahkan(D0, 'a'); const toko = potret(D0);
  const X = muatDari(toko); C.setDb(X); const sx = potret(X); const r = await C.route('hapusKelas', { kelas: A });
  const Y = muatDari(toko); C.setDb(Y); const sy = potret(Y); await C.route('sampahSiswa', { siswaIds: J(['e']) });
  terapkan(toko, sx, X); terapkan(toko, sy, Y);
  const h = muatDari(toko); assert.equal(r.countSampah, 1);
  assert.deepEqual(h.sampahSiswa.map(s => s.id), ['e']); assert.deepEqual(h.siswa.map(s => s.id), ['d']);
});
await tes('Mode Lokal (app.js) memuat logika yang sama dan UI memberi tahu jumlah akun Sampah', async () => {
  const ambil = (t) => { const i = t.indexOf("case 'hapusKelas': {"), j = t.indexOf("case 'updateAkunGuru': {"); assert.ok(i > 0 && j > i); return t.slice(i, j); };
  const lokal = ambil(readFileSync(resolve(import.meta.dirname, '../app.js'), 'utf8'));
  assert.ok(/countSampah: sebelumSampah - D\.config\.sampahSiswa\.length/.test(lokal) && /filter\(s => s\.kelas !== kelas\)/.test(lokal));
  const ak = readFileSync(resolve(import.meta.dirname, '../arsip-kelas.js'), 'utf8');
  assert.ok(ak.includes("api('getSampahSiswa'") && ak.includes('r.countSampah'));
});
console.log(n + ' tes lolos');
