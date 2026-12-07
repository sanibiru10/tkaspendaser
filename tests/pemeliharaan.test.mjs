// Tes v43z203: Nonaktifkan Aplikasi Sementara (mode pemeliharaan).
// Jalankan: node --experimental-strip-types tests/pemeliharaan.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const R = await import(pathToFileURL(dir + '/ringan.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran'];
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };
function baru() {
  const D = { config: {} }; ENT.forEach(e => D[e] = []);
  D.guru.push({ id: 'G1', username: 'guru1', password: 'rahasia', nama: 'Bu Ayu' });
  D.siswa.push({ id: 'S1', username: 'ani', password: '1', nama: 'Ani', kelas: '9A', device_id: '', last_ping: '' }, { id: 'S2', username: 'budi', password: '1', nama: 'Budi', kelas: '9A', device_id: '', last_ping: '' });
  D.ujian.push({ id: 'U1', judul: 'Ujian 1', status: 'aktif', token: 'ABC123', soal_ids: 'B1', durasi_menit: 30, kategori: 'literasi' });
  D.bankSoal.push({ id: 'B1', tipe: 'pilihan_ganda', pertanyaan: 'q', opsi_json: '["a","b"]', kunci: '0', bobot: 1 });
  C.setDb(D); return D;
}
const nonaktifkan = (catatan = 'Kembali pukul 15.00 WIB') => C.route('simpanPemeliharaan', { aktif: true, catatan, guruId: 'G1' });

await tes('bawaan: aplikasi aktif; getPemeliharaan melaporkan tidak dinonaktifkan', async () => {
  baru(); const r = await C.route('getPemeliharaan', {}); assert.equal(r.ok, true); assert.equal(r.aktif, false);
  const l = await C.route('login', { role: 'siswa', username: 'ani', password: '1', deviceId: 'd1' }); assert.equal(l.ok, true);
});
await tes('menonaktifkan menyimpan catatan (maks 300), waktu, dan nama guru', async () => {
  const D = baru(); const r = await nonaktifkan('x'.repeat(500));
  assert.equal(r.ok, true); assert.equal(r.aktif, true); assert.equal(r.catatan.length, 300); assert.equal(r.oleh, 'Bu Ayu'); assert.ok(!isNaN(Date.parse(r.sejak)));
  assert.equal(D.config.aplikasiNonaktif.aktif, true);
});
await tes('siswa TIDAK bisa login saat nonaktif (pesan + info), tanpa membuat sesi/perangkat', async () => {
  const D = baru(); await nonaktifkan();
  const l = await C.route('login', { role: 'siswa', username: 'ani', password: '1', deviceId: 'd1' });
  assert.equal(l.ok, false); assert.equal(l.pemeliharaan.aktif, true); assert.match(l.error, /dinonaktifkan sementara/); assert.match(l.error, /15\.00/);
  assert.equal(D.siswa[0].device_id, '');
  const salah = await C.route('login', { role: 'siswa', username: 'ani', password: 'salah', deviceId: 'd1' }); assert.ok(salah.pemeliharaan);   // tidak membocorkan benar/salahnya password
});
await tes('GURU tetap bisa login saat nonaktif', async () => {
  baru(); await nonaktifkan();
  const l = await C.route('login', { role: 'guru', username: 'guru1', password: 'rahasia' }); assert.equal(l.ok, true); assert.equal(l.user.role, 'guru');
});
await tes('memasukkan token ditolak saat nonaktif; kembali normal setelah diaktifkan', async () => {
  baru(); await nonaktifkan();
  let r = await C.route('cekToken', { token: 'ABC123', siswaId: 'S1' }); assert.equal(r.ok, false); assert.ok(r.pemeliharaan);
  r = await C.route('cekToken', { token: 'SALAH', siswaId: 'S1' }); assert.ok(r.pemeliharaan);
  r = await C.route('mulaiUjian', { ujianId: 'U1', siswaId: 'S1', deviceId: 'd1' }); assert.equal(r.ok, false); assert.ok(r.pemeliharaan);
  await C.route('simpanPemeliharaan', { aktif: false, guruId: 'G1' });
  r = await C.route('cekToken', { token: 'ABC123', siswaId: 'S1' }); assert.equal(r.ok, true);
});
await tes('siswa yang SEDANG ujian tidak diputus: simpanJawaban, submitUjian, lapor, catatAktivitas, ping tetap jalan', async () => {
  const D = baru();
  const m = await C.route('mulaiUjian', { ujianId: 'U1', siswaId: 'S1', deviceId: 'd1' }); assert.equal(m.ok, true);
  const sesiId = D.sesi[0].id; await nonaktifkan();
  let r = await C.route('simpanJawaban', { sesiId, jawaban: '{"B1":"0"}', ragu: '[]' }); assert.equal(r.ok, true); assert.equal(D.sesi[0].jawaban_json, '{"B1":"0"}');
  r = await C.route('catatAktivitas', { sesiId, jenis: 'pindah_tab', detail: 'x' }); assert.ok(r.ok !== false);
  r = await C.route('lapor', { sesiId, siswaId: 'S1', jenis: 'pindah_tab', detail: 'x' }); assert.ok(r.ok !== false);
  r = await C.route('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'd1', ujianId: 'U1' }); assert.equal(r.ok, true); assert.equal(r.pemeliharaan.aktif, true);   // kabar dibawa, tetapi TIDAK memutus
  r = await C.route('cekToken', { token: 'ABC123', siswaId: 'S1' }); assert.equal(r.ok, true); assert.equal(r.ujian.lanjutan, true);   // tersambung lagi ke sesi yang berjalan
  r = await C.route('mulaiUjian', { ujianId: 'U1', siswaId: 'S1', deviceId: 'd1' }); assert.equal(r.ok, true);
  r = await C.route('submitUjian', { sesiId, jawaban: '{"B1":"0"}' }); assert.equal(r.ok, true); assert.equal(D.sesi[0].status, 'selesai');
});
await tes('siswa lain yang BELUM mulai tetap ditolak walau ujian itu sedang dikerjakan siswa lain', async () => {
  baru(); await C.route('mulaiUjian', { ujianId: 'U1', siswaId: 'S1', deviceId: 'd1' }); await nonaktifkan();
  const r = await C.route('cekToken', { token: 'ABC123', siswaId: 'S2' }); assert.equal(r.ok, false); assert.ok(r.pemeliharaan);
});
await tes('ping siswa membawa status ke portal (diminta keluar); ping guru tidak', async () => {
  baru(); let r = await C.route('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'd1', ujianId: '' }); assert.equal(r.pemeliharaan, null);
  await nonaktifkan('Sebentar ya');
  r = await C.route('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'd1', ujianId: '' }); assert.equal(r.ok, true); assert.equal(r.pemeliharaan.catatan, 'Sebentar ya');
  r = await C.route('ping', { role: 'guru', ujianId: '' }); assert.equal(r.pemeliharaan, null);
});
await tes('layar portal siswa (portal, latihan, pengumuman, sertifikat, saran, foto) ditolak; logout tetap boleh', async () => {
  baru(); await nonaktifkan();
  for (const a of ['getPortalSiswa', 'getPengumumanSiswa', 'getDaftarLatihan', 'mulaiLatihan', 'getRiwayatLatihan', 'getSertifikatSiswa', 'kirimSaran', 'uploadFotoProfil', 'simpanKarakterProfil', 'hapusFotoProfil']) {
    const r = await C.route(a, { siswaId: 'S1' }); assert.equal(r.ok, false, a); assert.ok(r.pemeliharaan, a);
  }
  assert.equal((await C.route('logout', { role: 'siswa', siswaId: 'S1' })).ok, true);
});
await tes('mengaktifkan kembali: login & portal normal, catatan dihapus, ping bersih', async () => {
  const D = baru(); await nonaktifkan();
  const r = await C.route('simpanPemeliharaan', { aktif: false, catatan: 'abaikan', guruId: 'G1' });
  assert.equal(r.aktif, false); assert.equal(r.catatan, ''); assert.equal(D.config.aplikasiNonaktif.aktif, false);
  assert.equal((await C.route('login', { role: 'siswa', username: 'ani', password: '1', deviceId: 'd1' })).ok, true);
  assert.equal((await C.route('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'd1' })).pemeliharaan, null);
  assert.equal((await C.route('getPortalSiswa', { siswaId: 'S1' })).ok, true);
});
await tes('mengubah catatan saat nonaktif tidak menggeser waktu "sejak"', async () => {
  baru(); const a = await nonaktifkan('satu'); await new Promise(r => setTimeout(r, 15)); const b = await nonaktifkan('dua');
  assert.equal(b.sejak, a.sejak); assert.equal(b.catatan, 'dua');
});
await tes('jalur ringan: ping & login memuat baris config aplikasiNonaktif', async () => {
  assert.ok(R.rencanaRingan('ping', { role: 'siswa', siswaId: 'S1' }).some(b => b.entity === 'config' && b.id === 'aplikasiNonaktif'));
  // hasil ping pada db sebagian (hanya baris yang dimuat) sama dengan db penuh
  const D = baru(); await nonaktifkan('uji');
  const rows = [{ entity: 'siswa', id: 'S1', data: D.siswa[0] }, { entity: 'config', id: 'aplikasiNonaktif', data: { id: 'aplikasiNonaktif', value: D.config.aplikasiNonaktif } }];
  C.setDb(R.susunRingan(rows)); const r = await C.route('ping', { role: 'siswa', siswaId: 'S1', deviceId: '' }); assert.equal(r.pemeliharaan.catatan, 'uji');
  C.setDb(R.susunRingan(rows)); const l = await C.route('login', { role: 'siswa', username: 'ani', password: '1', deviceId: 'd' }); assert.ok(l.pemeliharaan);
});
await tes('mode paksa: yang sedang ujian juga ditolak token/mulai; ping membawa paksa; jawaban tetap bisa disimpan', async () => {
  const D = baru(); await C.route('mulaiUjian', { ujianId: 'U1', siswaId: 'S1', deviceId: 'd1' }); const sesiId = D.sesi[0].id;
  const r = await C.route('simpanPemeliharaan', { aktif: true, paksa: true, catatan: '', guruId: 'G1' }); assert.equal(r.paksa, true);
  assert.equal((await C.route('getPemeliharaan', {})).paksa, true);
  assert.equal((await C.route('ping', { role: 'siswa', siswaId: 'S1', deviceId: 'd1', ujianId: 'U1' })).pemeliharaan.paksa, true);
  assert.ok((await C.route('cekToken', { token: 'ABC123', siswaId: 'S1' })).pemeliharaan);
  assert.ok((await C.route('mulaiUjian', { ujianId: 'U1', siswaId: 'S1', deviceId: 'd1' })).pemeliharaan);
  assert.equal((await C.route('simpanJawaban', { sesiId, jawaban: '{"B1":"1"}', ragu: '[]' })).ok, true);
  const n2 = await C.route('simpanPemeliharaan', { aktif: true, guruId: 'G1' }); assert.equal(n2.paksa, false);   // tanpa paksa = perilaku semula
  assert.equal((await C.route('simpanPemeliharaan', { aktif: false, paksa: true, guruId: 'G1' })).paksa, false);
});
console.log(n + ' tes lulus');
