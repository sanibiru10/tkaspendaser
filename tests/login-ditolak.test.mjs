// Tes v43z355: login siswa yang ditolak (akun nonaktif/diblokir) dicatat, sehingga tidak dianggap "tidak pernah login" (celah 7).
// Jalankan: node --experimental-strip-types tests/login-ditolak.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, o = {}) => Object.assign({ id, username: 'u' + id, password: 'pw' + id, nama: 'S' + id, kelas: '9A', nisn: '', device_id: '', last_ping: '' }, o);
const masuk = (id, pw) => C.route('login', { role: 'siswa', username: 'u' + id, password: pw == null ? 'pw' + id : pw, deviceId: 'dev' });
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
await tes('akun diblokir: login ditolak, login_ditolak tercatat sekali (tidak bergeser), pernahLogin true', async () => {
  const D = baru(); D.siswa.push(sw('a', { blokir: 'ya', blokir_alasan: 'x' }), sw('b')); C.setDb(D);
  assert.equal((await C.route('getDaftarSiswa', {})).data.find(s => s.id === 'a').pernahLogin, false);
  const r = await masuk('a'); assert.equal(r.ok, false); assert.equal(r.blokir, true);
  const t1 = D.siswa[0].login_ditolak; assert.ok(t1); assert.equal(D.siswa[0].login_pertama, undefined); assert.equal(D.siswa[0].device_id, '');
  await masuk('a'); assert.equal(D.siswa[0].login_ditolak, t1);
  const l = (await C.route('getDaftarSiswa', {})).data; assert.equal(l.find(s => s.id === 'a').pernahLogin, true); assert.equal(l.find(s => s.id === 'b').pernahLogin, false);
});
await tes('akun nonaktif: sama (tercatat)', async () => {
  const D = baru(); D.siswa.push(sw('a', { nonaktif: 'ya' })); C.setDb(D); const r = await masuk('a'); assert.equal(r.blokir, true); assert.ok(D.siswa[0].login_ditolak);
});
await tes('kata sandi salah / akun tidak ada TIDAK dicatat (bukan pemilik akun)', async () => {
  const D = baru(); D.siswa.push(sw('a', { blokir: 'ya' })); C.setDb(D);
  assert.equal((await masuk('a', 'salah')).ok, false); assert.equal((await C.route('login', { role: 'siswa', username: 'tidakada', password: 'x', deviceId: 'd' })).ok, false);
  assert.equal(D.siswa[0].login_ditolak, undefined);
});
await tes('akun aktif biasa tidak mendapat login_ditolak; login berhasil seperti biasa', async () => {
  const D = baru(); D.siswa.push(sw('a')); C.setDb(D); const r = await masuk('a'); assert.equal(r.ok, true); assert.equal(D.siswa[0].login_ditolak, undefined); assert.ok(D.siswa[0].login_pertama);
});
await tes('Bersihkan Akun: akun yang pernah ditolak login tidak boleh dihapus permanen oleh server', async () => {
  const D = baru(); D.siswa.push(sw('a', { blokir: 'ya' }), sw('b')); C.setDb(D); await masuk('a');
  const r = await C.route('hapusSiswaTidakAktif', { siswaIds: JSON.stringify(['a', 'b']) });
  assert.equal(r.count, 1); assert.deepEqual(r.ditolak.map(x => x.id), ['a']); assert.deepEqual(D.siswa.map(s => s.id), ['a']);
});
await tes('index.ts menyimpan catatan walau login ditolak; Mode Lokal (app.js) memuat logika yang sama', () => {
  const idx = readFileSync(dir + '/index.ts', 'utf8'); assert.ok(/if\(!res\?\.ok\)\{if\(res\?\.blokir&&isDirty\(\)\)await persistDiff\(before,D\);resetDirty\(\);return out\(res\);\}/.test(idx));
  const lokal = readFileSync(resolve(import.meta.dirname, '../app.js'), 'utf8'), srv = readFileSync(dir + '/core.ts', 'utf8');
  const baris = (t) => t.split('\n').filter(l => l.includes('siswa.login_ditolak = new Date()') || l.includes('s.login_ditolak ||') || l.includes("String(s.login_ditolak || '')")).map(l => l.trim());
  assert.equal(baris(lokal).length, 3); assert.deepEqual(baris(lokal), baris(srv));
});
console.log(n + ' tes lolos');
