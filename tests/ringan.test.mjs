// Tes muat ringan (v43z185): hasil aksi ping/simpanJawaban/catatAktivitas HARUS identik antara pemuatan penuh dan ringan.
// Jalankan: node --experimental-strip-types tests/ringan.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const R = await import(pathToFileURL(dir + '/ringan.ts').href);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };

const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran'];
function dbPenuh() {
  const D = { config: { deviceLockAktif: true, besar: 'x'.repeat(5000) } }; ENT.forEach(e => D[e] = []);
  D.siswa.push({ id: 'S1', username: 'a', password: 'p', nama: 'Ayu', kelas: '9A', device_id: 'dev1', blokir: '', nonaktif: '' }, { id: 'S2', username: 'b', password: 'p', nama: 'Bagus', kelas: '9B', device_id: '', blokir: 'ya', blokir_alasan: 'uji' });
  D.ujian.push({ id: 'U1', anti_curang: '1' }, { id: 'U2', anti_curang: '0' });
  D.sesi.push({ id: 'SE1', siswa_id: 'S1', ujian_id: 'U1', status: 'berlangsung', jawaban_json: '{}', ragu_json: '[]' }, { id: 'SE2', siswa_id: 'S2', ujian_id: 'U1', status: 'selesai', jawaban_json: '{"1":"A"}' });
  for (let i = 0; i < 300; i++) { D.bankSoal.push({ id: 'B' + i, soal: 'q' + i }); D.log.push({ id: 'L' + i, sesi_id: 'SE1' }); }
  return D;
}
const baris = (D) => { const m = new Map(); for (const e of ENT) for (const r of D[e]) m.set(e + '|' + r.id, r); for (const k of Object.keys(D.config)) m.set('config|' + k, { id: k, value: D.config[k] }); return m; };
const norm = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'last_ping' || k === 'login_pertama' || k === 'login_ditolak' || k === 'waktu') ? '~' : x));
// jalankan satu aksi; kembalikan { hasil, berubah: {kunci: data} } seperti persistDiff
async function jalankan(D, action, body, ringan) {
  let kerja = D;
  if (ringan) {
    const rencana = R.rencanaRingan(action, body); assert.ok(rencana, 'seharusnya jalur ringan');
    const rows = rencana.map(b => { const r = baris(D).get(b.entity + '|' + b.id); return r ? { entity: b.entity, id: b.id, data: b.entity === 'config' ? r : r } : null; }).filter(Boolean);
    kerja = R.susunRingan(rows.map(r => r.entity === 'config' ? { entity: 'config', id: r.data.id, data: r.data } : r));
  }
  const salinan = JSON.parse(JSON.stringify(kerja)); C.setDb(salinan);
  const sebelum = new Map([...baris(salinan)].map(([k, v]) => [k, JSON.stringify(v)]));
  const hasil = await C.route(action, JSON.parse(JSON.stringify(body)));
  const berubah = {}; for (const [k, v] of baris(salinan)) if (sebelum.get(k) !== JSON.stringify(v)) berubah[k.startsWith('log|') ? 'log|baru' : k] = norm(v) && { ...norm(v), id: k.startsWith('log|') ? '~' : v.id };
  return { hasil: norm(hasil), berubah };
}
const sama = async (action, body) => { const D = dbPenuh(); const a = await jalankan(D, action, body, false), b = await jalankan(D, action, body, true); assert.deepEqual(b, a); return a; };

await tes('ping siswa normal: hasil & perubahan identik', async () => { const r = await sama('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'dev1', ujianId: 'U1' }); assert.equal(r.hasil.ok, true); assert.ok(r.berubah['siswa|S1']); });
await tes('ping perangkat lain: ditolak sama persis', async () => { const r = await sama('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'devX', ujianId: 'U1' }); assert.equal(r.hasil.ok, false); });
await tes('ping siswa terblokir menampilkan info blokir yang sama', async () => { const r = await sama('ping', { role: 'siswa', siswaId: 'S2', deviceId: '', ujianId: 'U1' }); assert.ok(r.hasil.blokir); });
await tes('ping siswa tidak ada / ujian tidak ada', async () => { await sama('ping', { role: 'siswa', siswaId: 'NOPE', ujianId: 'U1' }); await sama('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'dev1', ujianId: 'NOPE' }); });
await tes('ping guru dengan ujian anti-curang nonaktif', async () => { const r = await sama('ping', { role: 'guru', ujianId: 'U2' }); assert.equal(r.hasil.antiCurang, false); });
await tes('simpanJawaban berlangsung / selesai / tidak ada', async () => {
  const r = await sama('simpanJawaban', { sesiId: 'SE1', jawaban: '{"1":"B"}', ragu: '[1]' }); assert.equal(r.hasil.ok, true); assert.ok(r.berubah['sesi|SE1']);
  assert.equal((await sama('simpanJawaban', { sesiId: 'SE2', jawaban: '{}' })).hasil.ok, false); assert.equal((await sama('simpanJawaban', { sesiId: 'NOPE', jawaban: '{}' })).hasil.ok, false);
});
await tes('catatAktivitas menambah log yang sama (sesi berlangsung) & tidak apa-apa bila selesai', async () => {
  const r = await sama('catatAktivitas', { sesiId: 'SE1', jenis: 'pindah_tab', detail: 'x' }); assert.ok(r.berubah['log|baru']);
  assert.deepEqual((await sama('catatAktivitas', { sesiId: 'SE2', jenis: 'x' })).berubah, {});
});
await tes('rencana: hanya baris yang perlu; aksi lain & id aneh memakai pemuatan penuh', () => {
  assert.deepEqual(R.rencanaRingan('simpanJawaban', { sesiId: 'SE1' }), [{ entity: 'sesi', id: 'SE1' }]);
  assert.equal(R.rencanaRingan('getRekapNilai', { sesiId: 'SE1' }), null); assert.equal(R.rencanaRingan('lapor', { sesiId: 'SE1' }), null);
  assert.equal(R.rencanaRingan('simpanJawaban', { sesiId: 123 }), null); assert.equal(R.rencanaRingan('simpanJawaban', {}), null); assert.equal(R.rencanaRingan('ping', { role: 'siswa', siswaId: { $ne: 1 } }), null);
});

// ---------------- tahap 2: login ----------------
function dbLogin() {
  const D = dbPenuh();
  D.guru.push({ id: 'G1', username: 'guru1', password: 'rahasia', nama: 'Bu Guru' });
  D.siswa.push({ id: 'S3', username: ' Cahya09 ', password: ' pw3 ', nama: 'Cahya', kelas: '9A', device_id: '', last_ping: '' }, { id: 'S4', username: 'cahya09', password: 'lain', nama: 'Cahya Kembar', kelas: '9C' }, { id: 'S5', username: 'dewi', password: 'p', nama: 'Dewi', nonaktif: 'ya', nonaktif_alasan: 'uji' }, { id: 'S6', username: 'eka', password: 'p', nama: 'Eka', device_id: 'devA', last_ping: new Date().toISOString() });
  return D;
}
// meniru kueri: guru = semua baris guru; siswa = baris yang username-nya MENGANDUNG pola (tanpa beda huruf) + config deviceLockAktif
function dbRinganLogin(D, body) {
  const r = R.rencanaLogin(body); assert.ok(r, 'seharusnya jalur ringan');
  const rows = [];
  if (r.entity === 'guru') D.guru.forEach(g => rows.push({ entity: 'guru', id: g.id, data: g }));
  else { D.siswa.filter(s => String(s.username).toLowerCase().includes(r.pola.toLowerCase())).sort((a, b) => a.id < b.id ? -1 : 1).forEach(s => rows.push({ entity: 'siswa', id: s.id, data: s })); rows.push({ entity: 'config', id: 'deviceLockAktif', data: { id: 'deviceLockAktif', value: D.config.deviceLockAktif } }); }
  return R.susunRingan(rows);
}
async function loginSama(body) {
  const D = dbLogin(); const run = async (kerja) => { const s = JSON.parse(JSON.stringify(kerja)); C.setDb(s); const sb = new Map([...baris(s)].map(([k, v]) => [k, JSON.stringify(v)])); const h = await C.route('login', JSON.parse(JSON.stringify(body))); const b = {}; for (const [k, v] of baris(s)) if (sb.get(k) !== JSON.stringify(v)) b[k] = norm(v); return { hasil: norm(h), berubah: b }; };
  const a = await run(D), b = await run(dbRinganLogin(D, body)); assert.deepEqual(b, a); return a;
}
await tes('login siswa: berhasil, huruf besar/kecil & spasi dalam username, perubahan data identik', async () => {
  const r = await loginSama({ role: 'siswa', username: 'AYU'.toLowerCase() === 'ayu' ? 'a' : 'a', password: 'p', deviceId: 'devBaru' }); assert.equal(r.hasil.ok, true);
  const r2 = await loginSama({ role: 'siswa', username: 'CAHYA09', password: 'pw3', deviceId: 'd' }); assert.equal(r2.hasil.ok, true); assert.equal(r2.hasil.user.id, 'S3');
});
await tes('login siswa: password salah, username tidak ada, kembar (username sama beda password)', async () => {
  assert.equal((await loginSama({ role: 'siswa', username: 'a', password: 'salah', deviceId: 'd' })).hasil.ok, false);
  assert.equal((await loginSama({ role: 'siswa', username: 'tidakada', password: 'x', deviceId: 'd' })).hasil.ok, false);
  assert.equal((await loginSama({ role: 'siswa', username: 'cahya09', password: 'lain', deviceId: 'd' })).hasil.user.id, 'S4');
});
await tes('login siswa: nonaktif, terblokir, perangkat lain sedang aktif', async () => {
  assert.equal((await loginSama({ role: 'siswa', username: 'dewi', password: 'p', deviceId: 'd' })).hasil.blokir, true);
  assert.equal((await loginSama({ role: 'siswa', username: 'b', password: 'p', deviceId: 'd' })).hasil.blokir, true);
  assert.equal((await loginSama({ role: 'siswa', username: 'eka', password: 'p', deviceId: 'devLain' })).hasil.ok, false);
});
await tes('login guru: berhasil (+ upgrade hash identik bentuknya) & salah', async () => {
  const D = dbLogin(); const s1 = JSON.parse(JSON.stringify(dbRinganLogin(D, { role: 'guru' }))); C.setDb(s1);
  const h = await C.route('login', { role: 'guru', username: 'guru1', password: 'rahasia' }); assert.equal(h.ok, true); assert.ok(String(s1.guru[0].password).startsWith('pbkdf2$'));
  C.setDb(JSON.parse(JSON.stringify(dbRinganLogin(D, { role: 'guru' })))); assert.equal((await C.route('login', { role: 'guru', username: 'guru1', password: 'x' })).ok, false);
});
await tes('rencana login: username berkarakter khusus / role aneh memakai pemuatan penuh', () => {
  for (const u of ['a%b', "x'y", 'a b c', 'a,b', '(x)', '*', 'ünïcode', '', 'a'.repeat(80)]) assert.equal(R.rencanaLogin({ role: 'siswa', username: u }), null, u);
  assert.equal(R.rencanaLogin({ role: 'admin', username: 'a' }), null); assert.deepEqual(R.rencanaLogin({ role: 'guru' }), { entity: 'guru' }); assert.deepEqual(R.rencanaLogin({ role: 'siswa', username: ' Ayu.1 ' }), { entity: 'siswa', pola: 'Ayu.1' });
});

console.log('\n' + n + ' tes lulus' + (process.exitCode ? ' — ADA YANG GAGAL' : ' — semua OK'));
