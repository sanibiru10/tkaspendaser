// Tes v43z349: Sampah Siswa (sampah / kembalikan / hapus permanen) + hapus akun tidak pernah aktif + catatan login pertama.
// Jalankan: node --experimental-strip-types tests/sampah-siswa.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, kelas = '9A', o = {}) => Object.assign({ id, username: 'u' + id, password: '1', nama: 'Siswa ' + id, kelas, nisn: '', device_id: '', last_ping: '' }, o);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
const ids = (...a) => JSON.stringify(a);

await tes('sampah: akun pindah ke D.sampahSiswa dan hilang dari getDaftarSiswa; akun bersesi ditolak', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); D.sesi.push({ id: 'S1', siswa_id: 'c', ujian_id: 'U1', status: 'selesai' }); C.setDb(D);
  const r = await C.route('sampahSiswa', { siswaIds: ids('a', 'c'), alasan: 'pindah sekolah' });
  assert.equal(r.ok, true); assert.equal(r.count, 1); assert.deepEqual(r.ditolak.map(x => x.id), ['c']);
  assert.deepEqual(D.siswa.map(s => s.id), ['b', 'c']);
  const l = await C.route('getDaftarSiswa', {}); assert.deepEqual(l.data.map(s => s.id), ['b', 'c']); assert.equal(l.sampah, 1);
  const s = await C.route('getSampahSiswa', {}); assert.equal(s.data.length, 1); assert.equal(s.data[0].id, 'a'); assert.equal(s.data[0].sampahAlasan, 'pindah sekolah'); assert.ok(s.data[0].sampahSejak);
});
await tes('login akun yang ada di sampah ditolak seperti akun tidak dikenal', async () => {
  const D = baru(); D.siswa.push(sw('a')); C.setDb(D);
  await C.route('sampahSiswa', { siswaIds: ids('a') });
  const r = await C.route('login', { role: 'siswa', username: 'ua', password: '1', deviceId: 'x' });
  assert.equal(r.ok, false);
});
await tes('kembalikan perakun: data utuh (blokir, nonaktif, nisn) kembali, penanda sampah hilang', async () => {
  const D = baru(); D.siswa.push(sw('a', '9A', { nisn: '123', nonaktif: 'ya', nonaktif_alasan: 'x', blokir: 'ya', blokir_alasan: 'y' }), sw('b')); C.setDb(D);
  await C.route('sampahSiswa', { siswaIds: ids('a', 'b') });
  assert.equal(D.siswa.length, 0);
  const r = await C.route('kembalikanSiswa', { siswaIds: ids('a') });
  assert.equal(r.count, 1); const a = D.siswa.find(s => s.id === 'a');
  assert.equal(a.nisn, '123'); assert.equal(a.nonaktif, 'ya'); assert.equal(a.blokir, 'ya'); assert.equal('sampah_sejak' in a, false); assert.equal('sampah_alasan' in a, false);
  assert.deepEqual(D.sampahSiswa.map(s => s.id), ['b']);
});
await tes('kembalikan masal (semua)', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); C.setDb(D);
  await C.route('sampahSiswa', { siswaIds: ids('a', 'b', 'c') });
  const r = await C.route('kembalikanSiswa', { semua: true });
  assert.equal(r.count, 3); assert.equal(D.siswa.length, 3); assert.equal(D.sampahSiswa.length, 0);
});
await tes('kembalikan: username yang sudah dipakai akun lain ditolak dan tetap di sampah', async () => {
  const D = baru(); D.siswa.push(sw('a')); C.setDb(D);
  await C.route('sampahSiswa', { siswaIds: ids('a') });
  D.siswa.push(sw('z', '9A', { username: 'UA ' }));
  const r = await C.route('kembalikanSiswa', { semua: true });
  assert.equal(r.count, 0); assert.equal(r.ditolak.length, 1); assert.equal(D.sampahSiswa.length, 1); assert.equal(D.siswa.length, 1);
});
await tes('hapus permanen dari sampah: satu / semua; tidak menyentuh akun aktif', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); C.setDb(D);
  await C.route('sampahSiswa', { siswaIds: ids('a', 'b') });
  let r = await C.route('hapusPermanenSiswa', { siswaIds: ids('a') }); assert.equal(r.count, 1); assert.deepEqual(D.sampahSiswa.map(s => s.id), ['b']);
  r = await C.route('hapusPermanenSiswa', { siswaIds: ids('c') }); assert.equal(r.count, 0); assert.equal(D.siswa.length, 1);
  r = await C.route('hapusPermanenSiswa', { semua: true }); assert.equal(r.count, 1); assert.equal(D.sampahSiswa.length, 0); assert.equal(D.siswa.length, 1);
});
await tes('login siswa mencatat login_pertama sekali saja; pernahLogin ikut true', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b')); C.setDb(D);
  assert.equal((await C.route('getDaftarSiswa', {})).data.find(s => s.id === 'a').pernahLogin, false);
  const r = await C.route('login', { role: 'siswa', username: 'ua', password: '1', deviceId: 'd1' }); assert.equal(r.ok, true);
  const t1 = D.siswa.find(s => s.id === 'a').login_pertama; assert.ok(t1);
  await C.route('logout', { role: 'siswa', siswaId: 'a' });
  await new Promise(r => setTimeout(r, 5));
  await C.route('login', { role: 'siswa', username: 'ua', password: '1', deviceId: 'd1' });
  assert.equal(D.siswa.find(s => s.id === 'a').login_pertama, t1);
  await C.route('logout', { role: 'siswa', siswaId: 'a' });
  const l = (await C.route('getDaftarSiswa', {})).data;
  assert.equal(l.find(s => s.id === 'a').pernahLogin, true); assert.equal(l.find(s => s.id === 'b').pernahLogin, false);
});
await tes('hapusSiswaTidakAktif: hanya yang benar-benar tidak pernah aktif; server menolak yang pernah login/foto/sesi/online', async () => {
  const D = baru();
  D.siswa.push(sw('kosong'), sw('login', '9A', { login_pertama: '2026-01-01' }), sw('foto', '9A', { foto: 'x' }), sw('sesi'), sw('online', '9A', { device_id: 'd' }), sw('nonaktif', '9A', { nonaktif: 'ya' }));
  D.sesi.push({ id: 'S', siswa_id: 'sesi', ujian_id: 'U', status: 'selesai' }); C.setDb(D);
  const r = await C.route('hapusSiswaTidakAktif', { siswaIds: ids('kosong', 'login', 'foto', 'sesi', 'online', 'nonaktif') });
  assert.equal(r.count, 2); assert.deepEqual(r.ditolak.map(x => x.id).sort(), ['foto', 'login', 'online', 'sesi']);
  assert.deepEqual(D.siswa.map(s => s.id).sort(), ['foto', 'login', 'online', 'sesi']);
});
await tes('masukan tidak valid ditolak', async () => {
  const D = baru(); D.siswa.push(sw('a')); C.setDb(D);
  for (const a of ['sampahSiswa', 'kembalikanSiswa', 'hapusPermanenSiswa', 'hapusSiswaTidakAktif']) { const r = await C.route(a, { siswaIds: 'bukan-json' }); assert.equal(r.ok, false, a); }
  assert.equal(D.siswa.length, 1);
});

// ---- v43z350: setiap akun Sampah = satu baris (entity 'sampahSiswa'); permintaan bersamaan tidak saling menimpa ----
// Peniru penyimpanan sederhana: meniru cara index.ts bekerja (muat semua baris -> jalankan aksi -> tulis HANYA baris yang berubah/hilang).
const ENT_TULIS = ENT;
const kunci = (e, id) => e + '|' + id;
const muatDari = (toko) => { const D = { config: {} }; ENT_TULIS.forEach(e => D[e] = []); for (const [k, v] of toko) { const [e, id] = k.split('|'); const d = JSON.parse(v); if (e === 'config') D.config[id] = d.value; else D[e].push(d); } return D; };
const potret = (D) => { const m = new Map(); for (const e of ENT_TULIS) for (const r of D[e] || []) m.set(kunci(e, r.id), JSON.stringify(r)); for (const k of Object.keys(D.config)) m.set(kunci('config', k), JSON.stringify({ id: k, value: D.config[k] })); return m; };
const terapkan = (toko, sebelum, D) => { const kini = potret(D); for (const [k, v] of kini) if (sebelum.get(k) !== v) toko.set(k, v); for (const k of sebelum.keys()) if (!kini.has(k)) toko.delete(k); };
// Dua permintaan "terbang bersamaan": keduanya memuat dari keadaan yang sama, baru kemudian menyimpan satu per satu.
const bersamaan = async (toko, aksiA, aksiB) => {
  const mulai = (a) => { const D = muatDari(toko); C.setDb(D); return { D, sebelum: potret(D), a }; };
  const A = mulai(aksiA); const resA = await C.route(...A.a);
  const B = mulai(aksiB); const resB = await C.route(...B.a);   // dimuat dari keadaan SEBELUM A tersimpan
  terapkan(toko, A.sebelum, A.D); terapkan(toko, B.sebelum, B.D);
  return [resA, resB];
};
const tokoDari = (D) => potret(D);
const baris = (toko, ent) => [...toko.keys()].filter(k => k.startsWith(ent + '|')).map(k => k.split('|')[1]).sort();

await tes('dua permintaan memindahkan akun berbeda bersamaan: keduanya masuk Sampah, tidak ada yang hilang', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); const toko = tokoDari(D);
  const [ra, rb] = await bersamaan(toko, ['sampahSiswa', { siswaIds: ids('a') }], ['sampahSiswa', { siswaIds: ids('b') }]);
  assert.equal(ra.count, 1); assert.equal(rb.count, 1);
  assert.deepEqual(baris(toko, 'sampahSiswa'), ['a', 'b']);
  assert.deepEqual(baris(toko, 'siswa'), ['c']);
});
await tes('dua permintaan mengembalikan akun berbeda bersamaan: keduanya kembali', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); C.setDb(D); await C.route('sampahSiswa', { siswaIds: ids('a', 'b', 'c') });
  const toko = tokoDari(D);
  await bersamaan(toko, ['kembalikanSiswa', { siswaIds: ids('a') }], ['kembalikanSiswa', { siswaIds: ids('b') }]);
  assert.deepEqual(baris(toko, 'siswa'), ['a', 'b']); assert.deepEqual(baris(toko, 'sampahSiswa'), ['c']);
});
await tes('Kosongkan Sampah yang berjalan bersamaan dengan akun baru masuk Sampah: akun baru tidak ikut terhapus', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('b'), sw('c')); C.setDb(D); await C.route('sampahSiswa', { siswaIds: ids('a') });
  const toko = tokoDari(D);
  await bersamaan(toko, ['hapusPermanenSiswa', { semua: true }], ['sampahSiswa', { siswaIds: ids('b') }]);
  assert.deepEqual(baris(toko, 'sampahSiswa'), ['b']); assert.deepEqual(baris(toko, 'siswa'), ['c']);
});
await tes('data lama v43z349 (daftar di config.sampahSiswa): tetap terbaca; saat Sampah berubah dipindah jadi baris, tidak ada yang hilang', async () => {
  const D = baru(); D.siswa.push(sw('a'), sw('z')); D.config.sampahSiswa = [Object.assign(sw('x'), { sampah_sejak: '2026-01-01T00:00:00.000Z', sampah_alasan: 'lama' }), Object.assign(sw('y'), { sampah_sejak: '2026-01-01T00:00:00.000Z', sampah_alasan: 'lama' })];
  C.setDb(D);
  const l = await C.route('getDaftarSiswa', {}); assert.equal(l.sampah, 2);
  const g = await C.route('getSampahSiswa', {}); assert.deepEqual(g.data.map(s => s.id).sort(), ['x', 'y']);
  const toko = tokoDari(D);
  await bersamaan(toko, ['sampahSiswa', { siswaIds: ids('a') }], ['kembalikanSiswa', { siswaIds: ids('x') }]);
  assert.ok(!toko.has('config|sampahSiswa'), 'daftar lama harus hilang dari config');
  // Jendela satu kali: dua permintaan yang SAMA-SAMA memindahkan daftar lama dan menyentuh akun lama yang sama bisa membuat akun itu tercatat ganda
  // (di Siswa dan di Sampah). Yang dijamin: TIDAK ADA akun yang hilang. (Ganda dibersihkan lewat Hapus Permanen dari Sampah.)
  const sampah = baris(toko, 'sampahSiswa'), aktif = baris(toko, 'siswa'), semua = new Set([...sampah, ...aktif]);
  for (const id of ['a', 'x', 'y', 'z']) assert.ok(semua.has(id), 'akun ' + id + ' tidak boleh hilang');
  assert.ok(sampah.includes('a') && sampah.includes('y')); assert.ok(aktif.includes('x') && aktif.includes('z'));
});
await tes('data lama: hapus permanen dan kembalikan tetap bekerja lewat daftar lama', async () => {
  const D = baru(); D.config.sampahSiswa = [sw('x'), sw('y')]; C.setDb(D);
  let r = await C.route('hapusPermanenSiswa', { siswaIds: ids('x') }); assert.equal(r.count, 1);
  assert.deepEqual(D.sampahSiswa.map(s => s.id), ['y']); assert.equal(D.config.sampahSiswa, undefined);
  r = await C.route('kembalikanSiswa', { semua: true }); assert.equal(r.count, 1); assert.deepEqual(D.siswa.map(s => s.id), ['y']); assert.equal(D.sampahSiswa.length, 0);
});
await tes('server memuat/menyimpan entity sampahSiswa (daftar entitas di index.ts dan ringan.ts tidak ketinggalan)', async () => {
  const { readFileSync } = await import('node:fs');
  const idx = readFileSync(dir + '/index.ts', 'utf8'), rng = readFileSync(dir + '/ringan.ts', 'utf8');
  assert.equal((idx.match(/'sampahSiswa'\]/g) || []).length, 2, 'snapshot & currentRecords');
  assert.ok(/sampahSiswa:\[\]/.test(idx), 'loadDb');
  assert.ok(/const ENTITAS = \[[^\]]*'sampahSiswa'/.test(rng), 'susunRingan');
});
console.log(n + ' tes lolos');
