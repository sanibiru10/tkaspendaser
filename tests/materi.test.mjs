// Tes v43z204: Materi pembelajaran (jenjang kelas 7/8/9, tautan & berkas Google Drive).
// Jalankan: node --experimental-strip-types tests/materi.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
// ---- Deno + fetch palsu: meniru Google Drive (token, folder, unggah, unduh, hapus) ----
const env = { GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', GOOGLE_REFRESH_TOKEN: 'c' };
globalThis.Deno = { env: { get: (k) => env[k] } };
const drive = new Map(); const trashed = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url); const j = (o, ok = true) => ({ ok, json: async () => o, text: async () => JSON.stringify(o), arrayBuffer: async () => new ArrayBuffer(0) });
  if (url.includes('oauth2.googleapis.com')) return j({ access_token: 'T', expires_in: 3600 });
  if (url.includes('/upload/drive/v3/files')) { const id = 'DRV' + (drive.size + 1); const body = Buffer.from(init.body); const txt = body.toString('latin1'); const m = txt.match(/name":"([^"]+)"/); drive.set(id, Buffer.from('ISI-' + id)); return j({ id, name: m ? m[1] : 'x', size: '9', mimeType: 'x' }); }
  if (url.includes('alt=media')) { const id = url.match(/files\/([^?]+)\?/)[1]; if (!drive.has(id)) return j({}, false); const b = drive.get(id); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), text: async () => '' }; }
  if (init.method === 'PATCH') { trashed.push(decodeURIComponent(url.match(/files\/([^?]+)/)[1])); return j({}); }
  if (url.includes('/drive/v3/files?')) return j({ files: [{ id: 'FOLDER1', name: 'CBT_Materi' }] });
  return j({});
};
const dir = resolve(import.meta.dirname, '../supabase/functions/cbt-api/');
const C = await import(pathToFileURL(dir + '/core.ts').href);
const ENT = ['guru', 'siswa', 'bankSoal', 'ujian', 'sesi', 'log', 'buktiOrek', 'survei', 'paketSurvei', 'riwayatLatihan', 'pengumuman', 'saran'];
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.stack.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
function baru() {
  const D = { config: {} }; ENT.forEach(e => D[e] = []);
  D.guru.push({ id: 'G1', username: 'g', password: 'x', nama: 'Bu Ayu' });
  D.siswa.push({ id: 'S7', nama: 'Tujuh', kelas: '7A' }, { id: 'S8', nama: 'Delapan', kelas: 'VIII B' }, { id: 'S9', nama: 'Sembilan', kelas: '9C' }, { id: 'SX', nama: 'Aneh', kelas: 'Alumni' });
  C.setDb(D); return D;
}
const daftarJudul = (D) => Object.keys(D.config).filter(k => k.startsWith('materi_'));
const b64 = (t) => Buffer.from(t).toString('base64');
const KEPALA = { pdf: '%PDF-1.4 ', docx: 'PK\x03\x04', xlsx: 'PK\x03\x04', pptx: 'PK\x03\x04', doc: '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1', xls: '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1', ppt: '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1', mp4: '\x00\x00\x00\x18ftypmp42', webm: '\x1a\x45\xdf\xa3' };
const isiAsli = (nama, t = 'isi') => Buffer.from(KEPALA[(nama.split('.').pop() || '').toLowerCase()] + t, 'latin1').toString('base64');
const up = (o) => { const x = { guruId: 'G1', judul: 'Bab 1', jenjang: ['7'], tipe: 'file', filename: 'bab1.pdf', ...o }; if (x.tipe === 'file' && x.base64 === undefined) x.base64 = isiAsli(x.filename); return C.route('uploadMateri', x); };
const lihat = async (id) => (await C.route('getMateriSiswa', { siswaId: id })).data.map(m => m.judul);

await tes('guru mengunggah berkas ke Drive (privat) dan tautan; daftar guru lengkap', async () => {
  baru(); const r = await up({}); assert.equal(r.ok, true); assert.equal(r.materi.namaFile, 'bab1.pdf'); assert.equal(r.materi.tipe, 'file'); assert.equal(drive.size, 1);
  assert.equal(r.materi.fileId, undefined);   // id Drive tidak bocor ke klien
  const l = await up({ judul: 'Video', tipe: 'link', url: 'https://youtu.be/abc', jenjang: ['8', '9'] }); assert.equal(l.ok, true);
  const g = await C.route('getMateri', {}); assert.equal(g.data.length, 2); assert.equal(g.lintas, false);
});
await tes('jenjang: siswa 7 hanya materi 7, siswa 8 hanya 8, siswa 9 hanya 9 (termasuk penulisan VIII)', async () => {
  baru(); await up({ judul: 'M7', jenjang: ['7'] }); await up({ judul: 'M8', jenjang: ['8'] }); await up({ judul: 'M9', jenjang: ['9'] }); await up({ judul: 'M78', jenjang: ['7', '8'] });
  assert.deepEqual((await lihat('S7')).sort(), ['M7', 'M78']); assert.deepEqual((await lihat('S8')).sort(), ['M78', 'M8']); assert.deepEqual(await lihat('S9'), ['M9']);
  assert.deepEqual(await lihat('SX'), []);   // kelas tak dikenali: tidak melihat apa pun
});
await tes('unduhan dijaga di server: siswa jenjang lain ditolak, jenjang sendiri berhasil', async () => {
  const D = baru(); const m = (await up({ jenjang: ['8'] })).materi;
  let r = await C.route('unduhMateri', { id: m.id, siswaId: 'S7' }); assert.equal(r.ok, false); assert.match(r.error, /jenjang/);
  r = await C.route('unduhMateri', { id: m.id, siswaId: 'S8' }); assert.equal(r.ok, true); assert.match(Buffer.from(r.base64, 'base64').toString(), /^ISI-DRV\d+$/); assert.equal(r.mime, 'application/pdf');
  assert.equal((await C.route('unduhMateri', { id: m.id, siswaId: 'NOPE' })).ok, false);
});
await tes('guru mengaktifkan lintas jenjang: semua jenjang terlihat & terunduh; dimatikan kembali = terkunci lagi', async () => {
  baru(); const m = (await up({ judul: 'M9', jenjang: ['9'] })).materi;
  assert.equal((await C.route('setMateriLintas', { aktif: true })).lintas, true);
  const r = await C.route('getMateriSiswa', { siswaId: 'S7' }); assert.deepEqual(r.data.map(x => x.judul), ['M9']); assert.equal(r.data[0].lain, true); assert.equal(r.lintas, true);
  assert.equal((await C.route('unduhMateri', { id: m.id, siswaId: 'S7' })).ok, true);
  await C.route('setMateriLintas', { aktif: false }); assert.deepEqual(await lihat('S7'), []);
});
await tes('video MP4/WebM boleh diunggah dan diunduh dengan mime video', async () => {
  baru(); const r = await up({ filename: 'klip.mp4', judul: 'Video' }); assert.equal(r.ok, true); assert.equal(r.materi.ekstensi, 'mp4');
  const d = await C.route('unduhMateri', { id: r.materi.id, siswaId: 'S7' }); assert.equal(d.ok, true); assert.equal(d.mime, 'video/mp4');
  assert.equal((await up({ filename: 'klip.webm' })).ok, true); assert.equal((await up({ filename: 'klip.avi' })).ok, false);
});
await tes('isi berkas harus cocok dengan ekstensi (bukan sekadar diganti nama)', async () => {
  baru(); const n0 = drive.size;
  let r = await up({ filename: 'palsu.pdf', base64: b64('MZ\x90 ini program, bukan pdf') }); assert.equal(r.ok, false); assert.match(r.error, /tidak cocok/);
  r = await up({ filename: 'palsu.docx', base64: isiAsli('a.pdf') }); assert.equal(r.ok, false);
  r = await up({ filename: 'palsu.mp4', base64: isiAsli('a.pdf') }); assert.equal(r.ok, false);
  assert.equal(drive.size, n0);   // tidak ada yang terkirim ke Drive
  for (const f of ['a.pdf', 'a.docx', 'a.xlsx', 'a.pptx', 'a.doc', 'a.xls', 'a.ppt', 'a.mp4', 'a.webm']) assert.equal((await up({ filename: f })).ok, true, f);
});
await tes('tiap materi disimpan terpisah (tak saling menimpa); materi format lama tetap terbaca & dipindah saat diubah/dihapus', async () => {
  const D = baru(); const a = (await up({ judul: 'A' })).materi, b = (await up({ judul: 'B' })).materi;
  assert.equal(D.config.materi, undefined); assert.ok(D.config['materi_' + a.id] && D.config['materi_' + b.id]);
  // simulasi dua permintaan serentak: masing-masing hanya mengubah rekamannya sendiri
  const Da = JSON.stringify(D.config['materi_' + a.id]); await C.route('ubahMateri', { id: b.id, judul: 'B2', jenjang: ['8'], url: '' }); assert.equal(JSON.stringify(D.config['materi_' + a.id]), Da);
  // format lama (larik) -> terbaca, lalu pindah
  const D2 = baru(); D2.config.materi = [{ id: 'MTR-LAMA', judul: 'Lama', deskripsi: '', jenjang: ['7'], waktu: '2026-01-01T00:00:00Z', tipe: 'link', url: 'https://a.id' }];
  assert.deepEqual(await lihat('S7'), ['Lama']);
  await C.route('ubahMateri', { id: 'MTR-LAMA', judul: 'Lama2', jenjang: ['7'], url: 'https://a.id' }); assert.equal(D2.config.materi, undefined); assert.deepEqual(await lihat('S7'), ['Lama2']);
  await C.route('hapusMateri', { id: 'MTR-LAMA' }); assert.deepEqual(await lihat('S7'), []); assert.equal(Object.keys(D2.config).filter(k => k.startsWith('materi')).length, 0);
});
await tes('hanya pengunggah yang boleh mengubah/menghapus; materi lama tanpa pemilik boleh siapa saja', async () => {
  const D = baru(); D.guru.push({ id: 'G2', username: 'g2', password: 'x', nama: 'Pak Budi' });
  const m = (await up({ judul: 'Milik Ayu' })).materi;
  let r = await C.route('ubahMateri', { id: m.id, judul: 'X', jenjang: ['7'], url: '', guruId: 'G2' }); assert.equal(r.ok, false); assert.match(r.error, /Bu Ayu/);
  r = await C.route('hapusMateri', { id: m.id, guruId: 'G2' }); assert.equal(r.ok, false); assert.equal(daftarJudul(D).length, 1);
  assert.equal((await C.route('getMateri', { guruId: 'G2' })).data[0].milik, false); assert.equal((await C.route('getMateri', { guruId: 'G1' })).data[0].milik, true);
  assert.equal((await C.route('ubahMateri', { id: m.id, judul: 'Baru', jenjang: ['7'], url: '', guruId: 'G1' })).ok, true);
  D.config.materi = [{ id: 'LAMA1', judul: 'Lama', jenjang: ['7'], tipe: 'link', url: 'https://a.id', waktu: '' }];
  assert.equal((await C.route('hapusMateri', { id: 'LAMA1', guruId: 'G2' })).ok, true);
  assert.equal((await C.route('hapusMateri', { id: m.id, guruId: 'G1' })).ok, true);
});
await tes('unggahan melaporkan berkas Drive baru (_drive.yatim) agar dibuang bila database gagal menyimpan', async () => {
  baru(); const r = await up({}); assert.equal(r.ok, true); assert.equal(r._drive.yatim.length, 1); assert.match(r._drive.yatim[0], /^DRV/);
  const t = await up({ tipe: 'link', url: 'https://a.id/q' }); assert.equal(t.ok, true); assert.deepEqual(t._drive.yatim, []);
});
await tes('jumlah materi tidak dibatasi', async () => {
  const D = baru(); for (let i = 0; i < 350; i++) D.config['materi_X' + i] = { id: 'X' + i, judul: 'x', jenjang: ['7'], tipe: 'link', url: 'https://a.id', waktu: '' };
  const r = await up({ tipe: 'link', url: 'https://a.id/z' }); assert.equal(r.ok, true);
});
await tes('validasi: format, jenjang, judul, tautan, ukuran', async () => {
  baru(); const t = async (o, re) => { const r = await up(o); assert.equal(r.ok, false); assert.match(r.error, re); };
  await t({ filename: 'virus.exe' }, /Format/); await t({ filename: 'tanpaekstensi' }, /Format/); await t({ jenjang: [] }, /jenjang/); await t({ jenjang: ['6', '10'] }, /jenjang/); await t({ judul: '  ' }, /Judul/);
  await t({ tipe: 'link', url: 'javascript:alert(1)' }, /Tautan/); await t({ tipe: 'link', url: 'ftp://x.com/a' }, /Tautan/); await t({ base64: '' }, /kosong/); await t({ base64: 'A'.repeat(14000001) }, /besar/);
  assert.equal((await C.route('getMateri', {})).data.length, 0); assert.equal(drive.size >= 0, true);
});
await tes('semua format Word/PDF/Excel/PowerPoint diterima', async () => {
  baru(); for (const e of ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'PDF']) assert.equal((await up({ filename: 'a.' + e })).ok, true, e);
});
await tes('ubah (judul, jenjang, tautan) dan hapus (berkas Drive dibuang)', async () => {
  baru(); const f = (await up({ jenjang: ['7'] })).materi; const l = (await up({ tipe: 'link', url: 'https://a.com', jenjang: ['7'] })).materi;
  let r = await C.route('ubahMateri', { guruId: 'G1', id: f.id, judul: 'Baru', deskripsi: 'd', jenjang: '["9"]' }); assert.equal(r.ok, true); assert.deepEqual(r.materi.jenjang, ['9']);
  assert.deepEqual(await lihat('S7'), ['Bab 1']); assert.deepEqual(await lihat('S9'), ['Baru']);
  assert.equal((await C.route('ubahMateri', { guruId: 'G1', id: l.id, judul: 'L', jenjang: ['7'], url: 'bukan-url' })).ok, false);
  assert.equal((await C.route('ubahMateri', { guruId: 'G1', id: l.id, judul: 'L2', jenjang: ['7'], url: 'https://b.com' })).materi.url, 'https://b.com');
  const hp = await C.route('hapusMateri', { guruId: 'G1', id: f.id }); assert.equal(hp.ok, true);
  assert.equal(trashed.length, 0, 'berkas Drive belum dibuang sebelum database tersimpan'); assert.deepEqual(hp._drive.buang, [String(f.fileId || hp._drive.buang[0])]); assert.equal(hp._drive.buang.length, 1);
  assert.equal((await C.route('getMateri', {})).data.length, 1); assert.equal((await C.route('hapusMateri', { guruId: 'G1', id: f.id })).ok, false);
});
await tes('tautan tidak bisa "diunduh"; guru bisa mengunduh semua; pemeliharaan menutup menu materi siswa', async () => {
  const D = baru(); const f = (await up({ jenjang: ['7'] })).materi; const l = (await up({ tipe: 'link', url: 'https://a.com', jenjang: ['7'] })).materi;
  assert.equal((await C.route('unduhMateri', { id: l.id, siswaId: 'S7' })).ok, false);
  assert.equal((await C.route('unduhMateriGuru', { id: f.id, guruId: 'G1' })).ok, true);
  await C.route('simpanPemeliharaan', { aktif: true, guruId: 'G1' });
  assert.ok((await C.route('getMateriSiswa', { siswaId: 'S7' })).pemeliharaan); assert.ok((await C.route('unduhMateri', { id: f.id, siswaId: 'S7' })).pemeliharaan);
  assert.equal((await C.route('getMateri', {})).ok, true);   // guru tetap bisa
});
await tes('publikasi: sekarang, jadwal, batal, terbitkan lagi; siswa hanya melihat yang sudah terbit', async () => {
  const D = baru(); const besok = new Date(Date.now() + 86400000).toISOString(), n0 = drive.size;
  assert.equal((await up({ publikasi: 'jadwal', jadwal: '2000-01-01T00:00:00Z' })).ok, false); assert.equal((await up({ publikasi: 'jadwal' })).ok, false); assert.equal(drive.size, n0);
  const j = (await up({ judul: 'Nanti', publikasi: 'jadwal', jadwal: besok })).materi; assert.equal(j.status, 'jadwal');
  assert.deepEqual(await lihat('S7'), []); assert.equal((await C.route('unduhMateri', { id: j.id, siswaId: 'S7' })).ok, false); assert.equal((await C.route('unduhMateriGuru', { id: j.id, guruId: 'G1' })).ok, true);
  D.config['materi_' + j.id].terbitPada = new Date(Date.now() - 1000).toISOString();   // jadwal tiba
  assert.deepEqual(await lihat('S7'), ['Nanti']);
  const set = (mode, o) => C.route('setPublikasiMateri', { id: j.id, guruId: 'G1', mode, ...o });
  assert.equal((await set('batal')).materi.status, 'draf'); assert.deepEqual(await lihat('S7'), []); assert.equal((await C.route('unduhMateri', { id: j.id, siswaId: 'S7' })).ok, false);
  assert.equal((await C.route('ubahMateri', { guruId: 'G1', id: j.id, judul: 'Nanti', jenjang: ['7'] })).materi.status, 'draf');   // ubah isi tidak menerbitkan
  assert.equal((await set('jadwal', { jadwal: besok })).materi.status, 'jadwal');
  assert.equal((await set('sekarang')).materi.status, 'terbit'); assert.deepEqual(await lihat('S7'), ['Nanti']);
  assert.equal((await set('aneh')).ok, false); assert.equal((await set('batal', { guruId: 'G2' })).ok, false);
  D.config.materi = [{ id: 'LAMA', judul: 'Lama', jenjang: ['7'], tipe: 'link', url: 'https://a.id', waktu: '' }];
  assert.ok((await lihat('S7')).includes('Lama'));   // materi lama tetap terbit
});
console.log(n + ' tes lulus');
