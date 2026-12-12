// Tes v43z351: Naik Kelas / Arsip Kelas ikut memindahkan kelas akun di Sampah (aksi server ubahKelasSampah).
// Jalankan: node --experimental-strip-types tests/ubah-kelas-sampah.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
const baru = () => { const D = { config: {} }; ENT.forEach(e => D[e] = []); return D; };
const sw = (id, kelas, o = {}) => Object.assign({ id, username: 'u' + id, password: '1', nama: 'Siswa ' + id, kelas, nisn: '', device_id: '', last_ping: '' }, o);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
const J = (x) => JSON.stringify(x);
const sampahkan = async (D, ...ids) => { C.setDb(D); const r = await C.route('sampahSiswa', { siswaIds: J(ids) }); assert.equal(r.ok, true); };
const kelasDi = (D) => Object.fromEntries(D.sampahSiswa.map(s => [s.id, s.kelas]));

await tes('pindah per kelas: dibandingkan tanpa peduli huruf besar/spasi; kelas lain tidak tersentuh; akun aktif tidak tersentuh', async () => {
  const D = baru(); D.siswa.push(sw('a', '8A'), sw('b', ' 8a '), sw('c', '8B'), sw('d', '8A')); await sampahkan(D, 'a', 'b', 'c');
  const r = await C.route('ubahKelasSampah', { perubahan: J([{ dari: '8A', ke: '9A' }]) });
  assert.equal(r.ok, true); assert.equal(r.count, 2); assert.deepEqual(r.data.map(x => x.id).sort(), ['a', 'b']);
  assert.deepEqual(kelasDi(D), { a: '9A', b: '9A', c: '8B' }); assert.equal(D.siswa.find(s => s.id === 'd').kelas, '8A');
});
await tes('dihitung dari kelas SEKARANG sekaligus (tidak berantai): 9A -> arsip dan 8A -> 9A dalam satu permintaan', async () => {
  const D = baru(); D.siswa.push(sw('x9', '9A'), sw('y8', '8A')); await sampahkan(D, 'x9', 'y8');
  await C.route('ubahKelasSampah', { perubahan: J([{ dari: '9A', ke: '[Arsip 2026/2027] 9A' }, { dari: '8A', ke: '9A' }]) });
  assert.deepEqual(kelasDi(D), { x9: '[Arsip 2026/2027] 9A', y8: '9A' });
});
await tes('arsip: akun belum diblokir ikut diblokir; yang sudah diblokir dibiarkan (alasan lama utuh)', async () => {
  const D = baru(); D.siswa.push(sw('a', '9A'), sw('b', '9A', { blokir: 'ya', blokir_alasan: 'manual', blokir_sejak: '2026-01-01' })); await sampahkan(D, 'a', 'b');
  await C.route('ubahKelasSampah', { perubahan: J([{ dari: '9A', ke: '[Arsip 2026/2027] 9A', arsip: '[ARSIP] Kelas 9A diarsipkan (tahun ajaran 2026/2027).' }]) });
  const a = D.sampahSiswa.find(s => s.id === 'a'), b = D.sampahSiswa.find(s => s.id === 'b');
  assert.equal(a.blokir, 'ya'); assert.ok(a.blokir_alasan.startsWith('[ARSIP]')); assert.ok(a.blokir_sejak); assert.equal(a.blokir_massal, '');
  assert.equal(b.blokir_alasan, 'manual'); assert.equal(b.blokir_sejak, '2026-01-01');
});
await tes('kembalikan arsip (bukaArsip): hanya blokir buatan arsip yang dibuka; blokir manual tetap', async () => {
  const D = baru(); D.siswa.push(sw('a', '[Arsip 2026/2027] 9A', { blokir: 'ya', blokir_alasan: '[ARSIP] x', blokir_sejak: 's' }), sw('b', '[Arsip 2026/2027] 9A', { blokir: 'ya', blokir_alasan: 'manual', blokir_sejak: 's' })); await sampahkan(D, 'a', 'b');
  const r = await C.route('ubahKelasSampah', { perubahan: J([{ dari: '[Arsip 2026/2027] 9A', ke: '9A', bukaArsip: true }]) });
  assert.equal(r.count, 2);
  const a = D.sampahSiswa.find(s => s.id === 'a'), b = D.sampahSiswa.find(s => s.id === 'b');
  assert.equal(a.kelas, '9A'); assert.equal(a.blokir, ''); assert.equal(a.blokir_alasan, ''); assert.equal(b.kelas, '9A'); assert.equal(b.blokir, 'ya'); assert.equal(b.blokir_alasan, 'manual');
});
await tes('per id (Urungkan): hanya akun itu dan hanya bila kelasnya SEKARANG = dari; akun lain di kelas yang sama tidak ikut', async () => {
  const D = baru(); D.siswa.push(sw('a', '9A'), sw('b', '9A'), sw('c', '9B')); await sampahkan(D, 'a', 'b', 'c');
  const r = await C.route('ubahKelasSampah', { perubahan: J([{ id: 'a', dari: '9A', ke: '8A' }, { id: 'c', dari: '9A', ke: '8A' }]) });
  assert.equal(r.count, 1); assert.deepEqual(kelasDi(D), { a: '8A', b: '9A', c: '9B' });
});
await tes('akun yang kelasnya sudah sama dengan tujuan tidak dihitung', async () => {
  const D = baru(); D.siswa.push(sw('a', '9A')); await sampahkan(D, 'a');
  const r = await C.route('ubahKelasSampah', { perubahan: J([{ dari: '9A', ke: '9a' }]) }); assert.equal(r.count, 0);
});
await tes('dikembalikan dari Sampah setelah naik kelas: muncul di kelas baru', async () => {
  const D = baru(); D.siswa.push(sw('a', '8A')); await sampahkan(D, 'a');
  await C.route('ubahKelasSampah', { perubahan: J([{ dari: '8A', ke: '9A' }]) });
  const r = await C.route('kembalikanSiswa', { siswaIds: J(['a']) }); assert.equal(r.count, 1); assert.equal(D.siswa[0].kelas, '9A');
});
await tes('masukan tidak valid ditolak dan tidak mengubah apa pun', async () => {
  const D = baru(); D.siswa.push(sw('a', '8A')); await sampahkan(D, 'a');
  for (const p of ['bukan-json', '[]', J([{ dari: '', ke: '9A' }]), J([{ dari: '8A', ke: '' }]), J([{ dari: '8A', ke: 'x'.repeat(61) }]), J('teks')]) {
    const r = await C.route('ubahKelasSampah', { perubahan: p }); assert.equal(r.ok, false, p);
  }
  assert.deepEqual(kelasDi(D), { a: '8A' });
});
await tes('data lama (config.sampahSiswa): ikut dipindah dan dijadikan baris', async () => {
  const D = baru(); D.config.sampahSiswa = [sw('x', '8A'), sw('y', '7A')]; C.setDb(D);
  const r = await C.route('ubahKelasSampah', { perubahan: J([{ dari: '8A', ke: '9A' }]) });
  assert.equal(r.count, 1); assert.equal(D.config.sampahSiswa, undefined); assert.deepEqual(kelasDi(D), { x: '9A', y: '7A' });
});
// ---- dua permintaan bersamaan (peniru penyimpanan seperti tes sampah-siswa) ----
const kunci = (e, id) => e + '|' + id;
const muatDari = (toko) => { const D = baru(); for (const [k, v] of toko) { const [e, id] = k.split('|'); const d = JSON.parse(v); if (e === 'config') D.config[id] = d.value; else D[e].push(d); } return D; };
const potret = (D) => { const m = new Map(); for (const e of ENT) for (const r of D[e] || []) m.set(kunci(e, r.id), J(r)); for (const k of Object.keys(D.config)) m.set(kunci('config', k), J({ id: k, value: D.config[k] })); return m; };
const terapkan = (toko, sebelum, D) => { const kini = potret(D); for (const [k, v] of kini) if (sebelum.get(k) !== v) toko.set(k, v); for (const k of sebelum.keys()) if (!kini.has(k)) toko.delete(k); };
await tes('dua permintaan bersamaan: pindah kelas Sampah + memindahkan akun lain ke Sampah, tidak ada yang hilang', async () => {
  const D0 = baru(); D0.siswa.push(sw('a', '8A'), sw('b', '8A'), sw('c', '7A')); await sampahkan(D0, 'a'); const toko = potret(D0);
  const A = muatDari(toko); C.setDb(A); const sa = potret(A); await C.route('ubahKelasSampah', { perubahan: J([{ dari: '8A', ke: '9A' }]) });
  const B = muatDari(toko); C.setDb(B); const sb = potret(B); await C.route('sampahSiswa', { siswaIds: J(['b']) });   // b (8A) disampahkan bersamaan
  terapkan(toko, sa, A); terapkan(toko, sb, B);
  const hasil = muatDari(toko); const sm = Object.fromEntries(hasil.sampahSiswa.map(s => [s.id, s.kelas]));
  assert.deepEqual(Object.keys(sm).sort(), ['a', 'b']); assert.equal(sm.a, '9A');   // b tetap ada di Sampah (kelasnya tetap 8A: ia masih akun aktif saat pemindahan jalan; batas yang dicatat di CATATAN_v43z351)
  assert.deepEqual(hasil.siswa.map(s => s.id), ['c']);
});
await tes('aksi terdaftar khusus guru di index.ts; Mode Lokal (app.js) memuat blok yang sama', async () => {
  const idx = readFileSync(dir + '/index.ts', 'utf8'); assert.ok(/GURU_ACTIONS=new Set\(\[[^\]]*'ubahKelasSampah'/.test(idx));
  const ambil = (t) => { const i = t.indexOf("case 'ubahKelasSampah': {"), j = t.indexOf("case 'hapusSiswaTidakAktif': {"); assert.ok(i > 0 && j > i); return t.slice(i, j); };
  const norm = (t) => t.replace(/: any\[\]/g, '').replace(/: any/g, '').replace(/\s*pindahSampahLama_\(D\);/g, '').replace(/\s*\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim();
  const server = norm(ambil(readFileSync(dir + '/core.ts', 'utf8'))), lokal = norm(ambil(readFileSync(resolve(import.meta.dirname, '../app.js'), 'utf8')));
  assert.equal(lokal, server);
});
console.log(n + ' tes lolos');
