// Tes MUAT BERPELINDUNG (v43z187): untuk SETIAP aksi di core.ts (96 aksi x beberapa isi permintaan), jalankan dengan pemuatan penuh
// dan dengan pemuatan berpelindung. Aturan yang diuji: bila penjaga TIDAK terpicu, hasil + perubahan data HARUS identik;
// bila terpicu, server mengulang dengan pemuatan penuh (aman). Waktu & angka acak dibekukan agar bisa dibandingkan persis.
// Jalankan: node --experimental-strip-types tests/pelindung.test.mjs
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
// --- bekukan waktu & acak (harus sebelum core.ts dimuat) ---
const TETAP = Date.UTC(2026, 11, 4, 3, 0, 0); const DateAsli = Date;
globalThis.Date = class extends DateAsli { constructor(...a) { if (a.length) super(...a); else super(TETAP); } static now() { return TETAP; } };
let benih = 12345; const acak = () => { benih = (benih * 1664525 + 1013904223) % 4294967296; return benih / 4294967296; };
const resetAcak = () => { benih = 12345; }; Math.random = acak; const uuidAsli = crypto.randomUUID.bind(crypto);
const C = await import(pathToFileURL(dir + '/core.ts').href); const R = await import(pathToFileURL(dir + '/ringan.ts').href);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };

const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran', 'sampahSiswa'];
function dbPenuh() {
  const D = { config: { deviceLockAktif: true, tampilTokenSiswa: true, namaAplikasi: 'CBT', sertifikat_G1: { aktif: true, ttd: 'x'.repeat(2000) }, tema_G1: '{}' } }; ENT.forEach(e => D[e] = []);
  D.guru.push({ id: 'G1', username: 'guru1', password: 'rahasia', nama: 'Bu Guru' });
  D.siswa.push({ id: 'S1', username: 'a', password: 'p', nama: 'Ayu', kelas: '9A', device_id: 'dev1' }, { id: 'S2', username: 'b', password: 'p', nama: 'Bagus', kelas: '9B', blokir: 'ya' }, { id: 'S3', username: 'c', password: 'p', nama: 'Cahya', kelas: '8A' });
  D.bankSoal.push({ id: 'B1', kategori: 'IPA', tipe: 'pg', soal: 'q1', opsi_json: '{"a":"1","b":"2"}', kunci: 'a', status: 'aktif' }, { id: 'B2', kategori: 'IPA', tipe: 'pg', soal: 'q2', opsi_json: '{}', kunci: 'b', status: 'aktif' });
  D.ujian.push({ id: 'U1', nama: 'Ujian 1', anti_curang: '1', token: 'ABC123', soal_ids: 'B1,B2', status: 'aktif', durasi_menit: 60, kkm: 70, latihan: '' }, { id: 'U2', nama: 'Latihan TKA', anti_curang: '0', token: 'LAT', soal_ids: 'B1', status: 'aktif', durasi_menit: 30, latihan: '1' });
  D.sesi.push({ id: 'SE1', siswa_id: 'S1', ujian_id: 'U1', status: 'berlangsung', mulai: new Date().toISOString(), jawaban_json: '{}', ragu_json: '[]' }, { id: 'SE2', siswa_id: 'S2', ujian_id: 'U1', status: 'selesai', nilai: 80, lulus: true, jawaban_json: '{"B1":"a"}' });
  D.log.push({ id: 'L1', sesi_id: 'SE1', siswa_id: 'S1', ujian_id: 'U1', waktu: new Date().toISOString(), jenis: 'pindah_tab' }); D.buktiOrek.push({ id: 'BO1', sesi_id: 'SE1', url: 'u', nama: 'n' });
  D.riwayatLatihan.push({ id: 'RL1', siswa_id: 'S1', ujian_id: 'U2', nilai: 90, waktu: new Date().toISOString() }); D.saran.push({ id: 'SR1', isi: 'halo' }); D.pengumuman.push({ id: 'P1', judul: 'Info', isi: 'x' });
  D.sampahSiswa.push({ id: 'SP1', username: 'z', password: 'p', nama: 'Zed', kelas: '9A', sampah_sejak: '2026-01-01T00:00:00.000Z', sampah_alasan: '' }); D.survei.push({ id: 'SV1', nama: 'sv' }); D.paketSurvei.push({ id: 'PS1', nama: 'ps' });
  return D;
}
const samarkan = (j) => j.replace(/pbkdf2\$\d+\$[^"]+/g, 'pbkdf2$~');   // garam hash acak sungguhan (bukan Math.random)
const baris = (D) => { const m = new Map(); for (const e of ENT) for (const r of D[e] || []) m.set(e + '|' + r.id, samarkan(JSON.stringify(r))); for (const k of Object.keys(D.config || {})) m.set('config|' + k, JSON.stringify(D.config[k])); return m; };
function barisUntukMuat(D) {
  const rows = []; for (const e of ENT) if (!R.TABEL_DILEWATI.includes(e)) for (const r of D[e]) rows.push({ entity: e, id: r.id, data: r });
  for (const k of Object.keys(D.config)) if (!R.AWALAN_CONFIG_BERAT.some(a => k.startsWith(a))) rows.push({ entity: 'config', id: k, data: { id: k, value: D.config[k] } });
  return rows;
}
async function panggil(action, body) { try { return { hasil: JSON.parse(JSON.stringify(await C.route(action, JSON.parse(JSON.stringify(body))) ?? null)) }; } catch (e) { return { galat: String(e?.message || e) }; } }
function selisih(sebelum, sesudah) { const b = {}; for (const [k, v] of sesudah) if (sebelum.get(k) !== v) b[k] = v; for (const k of sebelum.keys()) if (!sesudah.has(k)) b[k] = '<<dihapus>>'; return b; }

const sumber = readFileSync(dir + '/core.ts', 'utf8'); const awalRoute = sumber.indexOf('async function route(');
const AKSI = [...new Set([...sumber.slice(awalRoute).matchAll(/^\s{6}case '([A-Za-z0-9_]+)'/gm)].map(m => m[1]))];
const BODY = [
  {},
  { role: 'siswa', siswaId: 'S1', sesiId: 'SE1', ujianId: 'U1', id: 'U1', kelas: '9A', deviceId: 'dev1', jawaban: '{"B1":"a"}', username: 'a', password: 'p', token: 'ABC123' },
  { role: 'guru', guruId: 'G1', siswaId: 'S2', sesiId: 'SE2', ujianId: 'U2', id: 'B1', kelas: '9B', username: 'guru1', password: 'rahasia', passwordLama: 'rahasia', data: [] }
];
let tanpaPicu = 0, terpicuN = 0, total = 0;
const tulis = [];
for (const aksi of AKSI) for (const [i, body] of BODY.entries()) {
  total++;
  const D = dbPenuh();
  const penuh = JSON.parse(JSON.stringify(D)); resetAcak(); C.setDb(penuh); const s1 = baris(penuh); const r1 = await panggil(aksi, body); const d1 = selisih(s1, baris(penuh));
  const pel = R.buatDbBerpelindung(barisUntukMuat(D)); resetAcak(); C.setDb(pel.D); const s2 = baris(pel.real); const r2 = await panggil(aksi, body);
  if (pel.terpicu()) { terpicuN++; continue; }          // server akan mengulang penuh -> aman
  tanpaPicu++; const d2 = selisih(s2, baris(pel.real));
  try { assert.deepEqual(r2, r1); assert.deepEqual(d2, d1); } catch (e) { tulis.push(aksi + ' [body ' + i + ']: ' + e.message.split('\n').slice(0, 6).join(' | ')); }
}
await tes('ada ≥ 90 aksi terdeteksi di route (sumber data pengujian lengkap)', () => assert.ok(AKSI.length >= 90, String(AKSI.length)));
await tes('SEMUA kasus tanpa pemicu menghasilkan hasil & perubahan data identik dengan pemuatan penuh', () => assert.equal(tulis.length, 0, '\n' + tulis.slice(0, 8).join('\n')));
await tes('penjaga bekerja: sebagian aksi terpicu (memakai data tak dimuat) dan sebagian lolos tanpa pemicu', () => { assert.ok(terpicuN > 0 && tanpaPicu > 0, `terpicu=${terpicuN}, lolos=${tanpaPicu}`); });
await tes('menyentuh tabel yang dilewati SELALU memicu penjaga (baca, hitung, iterasi, ganti, hapus)', () => {
  const uji = (fn) => { const p = R.buatDbBerpelindung([]); let kena = false; try { fn(p.D); } catch (e) { kena = e?.name === 'AksesTidakDimuat'; } assert.ok(kena && p.terpicu()); };
  uji(D => D.log.length); uji(D => D.log.find(x => x)); uji(D => [...D.riwayatLatihan]); uji(D => D.saran.filter(x => x)); uji(D => JSON.stringify(D.buktiOrek));
  uji(D => { D.riwayatLatihan = []; }); uji(D => { delete D.saran; }); uji(D => Object.keys(D.config)); uji(D => D.config.sertifikat_G1); uji(D => 'sertifikat_G1' in D.config); uji(D => { delete D.config.sertifikat_G1; });
  uji(D => D.sampahSiswa.length); uji(D => D.sampahSiswa.filter(x => x)); uji(D => { D.sampahSiswa = []; }); uji(D => D.riwayatLatihan[0]); uji(D => D.saran.map(x => x)); uji(D => D.buktiOrek.forEach(x => x)); uji(D => D.log.splice(0, 1)); uji(D => D.log.length = 0);
});
await tes('operasi yang diizinkan TIDAK memicu: tambah log, baca config ringan, tulis config berat, ganti tabel yang dimuat', () => {
  const p = R.buatDbBerpelindung([{ entity: 'config', id: 'deviceLockAktif', data: { id: 'deviceLockAktif', value: false } }]);
  p.D.log.push({ id: 'X' }); assert.equal(p.D.config.deviceLockAktif, false); p.D.config.sertifikat_G9 = { a: 1 }; p.D.siswa = p.D.siswa.filter(() => false); p.D.config.baru = 1;
  assert.equal(p.terpicu(), false); assert.equal(p.real.log.length, 1); assert.equal(p.real.config.sertifikat_G9.a, 1);
});
await tes('galat yang ditelan try/catch tetap terdeteksi lewat penanda', () => {
  const p = R.buatDbBerpelindung([]); try { try { p.D.log.length; } catch (e) { /* ditelan kode */ } } finally { assert.equal(p.terpicu(), true); }
});
await tes('bolehBerpelindung: aksi destruktif & yang butuh tabel berat langsung penuh', () => {
  for (const a of ['hapusSiswa', 'resetDevice', 'importSoal', 'getLogPelanggaran', 'getRiwayatLatihan', 'kirimSaran', 'getBuktiOrek', 'login', 'ping']) assert.equal(R.bolehBerpelindung(a), false, a);
  for (const a of ['mulaiUjian', 'submitUjian', 'lapor', 'getPortalSiswa', 'getDaftarUjian']) assert.equal(R.bolehBerpelindung(a), true, a);
  for (const a of R.AKSI_SAMPAH_PENUH) assert.equal(R.bolehBerpelindung(a), false, a);   // v43z352: aksi yang memakai Sampah langsung penuh
});
console.log(`\n(${AKSI.length} aksi x ${BODY.length} isi permintaan = ${total} kasus: ${tanpaPicu} lolos tanpa pemicu dan identik, ${terpicuN} terpicu -> diulang penuh)`);
console.log(n + ' tes lulus' + (process.exitCode ? ' — ADA YANG GAGAL' : ' — semua OK'));
