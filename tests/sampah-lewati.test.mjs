// Tes v43z352: Sampah tidak dibaca pada permintaan yang tidak memakainya (celah 5).
// Jalankan: node --experimental-strip-types tests/sampah-lewati.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href); const R = await import(pathToFileURL(dir + '/ringan.ts').href);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack); process.exitCode = 1; } };
const sw = (id, kelas) => ({ id, username: 'u' + id, password: '1', nama: 'Siswa ' + id, kelas, nisn: '', device_id: '', last_ping: '' });
const rows = () => [{ entity: 'guru', id: 'G1', data: { id: 'G1', username: 'g', password: 'x', nama: 'G' } }, { entity: 'siswa', id: 'a', data: sw('a', '9A') }];

await tes('Sampah masuk daftar tabel yang dilewati; barisnya tidak ikut dibuat dari baris yang dimuat', () => {
  assert.ok(R.TABEL_DILEWATI.includes('sampahSiswa'));
  const p = R.buatDbBerpelindung(rows()); assert.equal(p.real.siswa.length, 1); assert.equal(p.real.sampahSiswa.length, 0);
});
await tes('aksi umum (mis. getPortalSiswa, mulaiUjian) memakai muat berpelindung; aksi Sampah langsung penuh', () => {
  for (const a of ['getPortalSiswa', 'mulaiUjian', 'getDaftarUjian', 'submitUjian']) assert.equal(R.bolehBerpelindung(a), true, a);
  assert.equal(R.bolehBerpelindung('getDaftarSiswa'), true);   // v43z357: jumlah Sampah dari database
  for (const a of ['getSampahSiswa', 'sampahSiswa', 'kembalikanSiswa', 'hapusPermanenSiswa', 'ubahKelasSampah', 'hapusKelas']) assert.equal(R.bolehBerpelindung(a), false, a);
});
await tes('semua aksi Sampah di core.ts tercantum di AKSI_SAMPAH_PENUH (tidak ada yang ketinggalan)', () => {
  const src = readFileSync(dir + '/core.ts', 'utf8'); const awal = src.indexOf('async function route(');
  const kasus = [...src.slice(awal).matchAll(/^ {6}case '([A-Za-z0-9_]+)': \{([\s\S]*?)(?=^ {6}case '|\n {2}\}\n)/gm)];
  const pakai = kasus.filter(m => /daftarSampah_\(|D\.sampahSiswa|sampahSiswa/.test(m[2])).map(m => m[1]);
  assert.ok(pakai.length >= 7, pakai.join(','));
  for (const a of pakai) if (a !== 'getDaftarSiswa') assert.ok(R.AKSI_SAMPAH_PENUH.includes(a), 'tidak tercantum: ' + a);   // getDaftarSiswa: lihat tes jumlah Sampah di bawah
});
await tes('bila aksi tak terdaftar menyentuh Sampah, penjaga memicu (permintaan diulang penuh, hasil tidak salah)', async () => {
  const p = R.buatDbBerpelindung(rows()); C.setDb(p.D);
  let kena = false; try { await C.route('getDaftarSiswa', {}); } catch (e) { kena = e?.name === 'AksesTidakDimuat'; }
  assert.ok(kena && p.terpicu());
});
await tes('aksi yang tidak memakai Sampah berjalan tanpa memicu penjaga', async () => {
  const p = R.buatDbBerpelindung(rows()); C.setDb(p.D);
  const r = await C.route('getDaftarUjian', {}); assert.equal(r.ok, true); assert.equal(p.terpicu(), false);
});
await tes('akun Sampah yang tidak dimuat tidak dianggap terhapus: before/now berbasis objek nyata tidak memuat baris Sampah', () => {
  const idx = readFileSync(dir + '/index.ts', 'utf8');
  assert.ok(/TABEL_DILEWATI/.test(idx) && /buatDbBerpelindung\(\[\.\.\.lain,\.\.\.cfg\]\)/.test(idx) && /snapshot\(pel\.real\)/.test(idx));
});
await tes('getDaftarSiswa dengan _jumlahSampah: lencana benar TANPA menyentuh Sampah (tidak memicu penjaga); hasil sama dengan pemuatan penuh', async () => {
  const baris = () => rows().concat([{ entity: 'config', id: 'deviceLockAktif', data: { id: 'deviceLockAktif', value: true } }]);
  const penuh = { config: {}, guru: [], siswa: [sw('a', '9A')], bankSoal: [], ujian: [], sesi: [], log: [], buktiOrek: [], survei: [], paketSurvei: [], riwayatLatihan: [], pengumuman: [], saran: [], sampahSiswa: [sw('x', '9A'), sw('y', '9A'), sw('z', '8A')] };
  C.setDb(penuh); const r1 = await C.route('getDaftarSiswa', {}); assert.equal(r1.sampah, 3);
  const p = R.buatDbBerpelindung(baris()); C.setDb(p.D); const r2 = await C.route('getDaftarSiswa', { _jumlahSampah: 3 });
  assert.equal(p.terpicu(), false); assert.equal(r2.sampah, 3); assert.deepEqual(r2.data.map(s => s.id), r1.data.map(s => s.id));
});
await tes('data lama config.sampahSiswa: nilai kiriman diabaikan dan dihitung dari data (tidak salah hitung)', async () => {
  const D = { config: { sampahSiswa: [sw('x', '9A'), sw('y', '9A')] }, guru: [], siswa: [], bankSoal: [], ujian: [], sesi: [], log: [], buktiOrek: [], survei: [], paketSurvei: [], riwayatLatihan: [], pengumuman: [], saran: [], sampahSiswa: [] };
  C.setDb(D); assert.equal((await C.route('getDaftarSiswa', { _jumlahSampah: 0 })).sampah, 2);
});
await tes('index.ts: jumlah Sampah dihitung database hanya untuk getDaftarSiswa dan nilai kiriman klien dibuang', () => {
  const idx = readFileSync(dir + '/index.ts', 'utf8');
  assert.ok(/if\(action==='getDaftarSiswa'\)\{[^}]*delete body\._jumlahSampah;[\s\S]*?count:'exact',head:true\}\)\.eq\('entity','sampahSiswa'\)/.test(idx));
});
console.log(n + ' tes lolos');
