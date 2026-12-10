// Tes otomatis fitur Sertifikat (v43z183). Jalankan dari folder proyek:  node --experimental-strip-types tests/sertifikat.test.mjs
// Memerlukan Node 22.6+. Tidak memerlukan internet atau paket tambahan.
import { mkdtempSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const akar = resolve(import.meta.dirname, '..');
const tmp = mkdtempSync(join(tmpdir(), 'sertifikat-'));
copyFileSync(join(akar, 'supabase/functions/cbt-api/sertifikat.ts'), join(tmp, 'sertifikat.ts'));
writeFileSync(join(tmp, 'helpers.ts'), "export const latihanUjianAktif_=(u:any)=>true; export const latihanUntukSiswa_=(u:any,s:any)=>true; export const jenjangDariKelas_=(k:any)=>String(k).charAt(0); export const normKelas_=(k:any)=>String(k); export const kelasAktifUjian_=(u:any)=>null; export const siswaTerdaftarKhusus_=(u:any,id:any)=>false; export const tokenSusulanSampai_=(u:any)=>null; export const ptJenisUjian_=(u:any)=>''; export const ptLabelTes_=(j:any)=>String(j||''); export const siswaDikecualikan_=(u:any,s:any)=>false;");
const S = await import(pathToFileURL(join(tmp, 'sertifikat.ts')).href);
const P = createRequire(import.meta.url)(join(akar, 'sertifikat-pdf.js'));

const gayaVektor = () => P.infoGaya().filter(g => !g.id.startsWith('asli'));
let lulus = 0;
const tes = (nama, fn) => { try { fn(); lulus++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };
const ukur = (f, s, t, pt) => String(t).length * pt * 0.16;
const data = (d) => Object.assign({ judul: 'SERTIFIKAT', kategoriNama: 'Uji', nama: 'Ni Made Ayu', kelas: '9A', nisn: '1', uraian: 'uji', peringkat: 0, sekolah: { nama: 'SMPN 2', kota: 'Seririt' }, tahunAjaran: '2026/2027', tanggalTeks: '1 Januari 2027', nomor: '1/X', penandatangan: { nama: 'Guru', nip: '1' }, ttd: '', cap: { mode: 'otomatis' } }, d);

console.log('Server (sertifikat.ts)');
tes('kategori bawaan: Peserta Ujian Literasi dan Numerasi ada', () => { const k = S.configBawaan('G').kategori.find(x => x.id === 'peserta'); assert.match(k.nama, /Literasi dan Numerasi/); assert.match(k.teks, /Literasi/i); });
tes('sertifikat nonaktif secara bawaan (guru harus mengaktifkan)', () => assert.equal(S.configBawaan('G').aktif, false));
tes('desain baru & lama diterima, desain asing ditolak', () => {
  const c = S.configBawaan('G'); c.kategori.push({ id: 'K_a', nama: 'A', tipe: 'manual', desain: 'artdeco-kustom' }, { id: 'K_b', nama: 'B', tipe: 'manual', desain: '<img onerror=x>' }, { id: 'K_c', nama: 'C', tipe: 'manual', desain: 'jingga' });
  const o = S.bersihkanConfig(c, null, 'G').kategori; assert.equal(o.find(k => k.id === 'K_a').desain, 'artdeco-kustom'); assert.equal(o.find(k => k.id === 'K_b').desain, 'klasik-emas'); assert.equal(o.find(k => k.id === 'K_c').desain, 'jingga');
});
tes('warna kustom divalidasi (hex 6 digit)', () => {
  const c = S.configBawaan('G'); c.kategori.push({ id: 'K_w', nama: 'W', tipe: 'manual', desain: 'batik-kustom', warna: { u: '#112233', a: 'url(javascript:1)' } });
  const w = S.bersihkanConfig(c, null, 'G').kategori.find(k => k.id === 'K_w').warna; assert.equal(w.u, '#112233'); assert.match(w.a, /^#[0-9a-f]{6}$/);
});
tes('teks lama kategori Peserta otomatis memakai versi Literasi & Numerasi', () => {
  const c = S.configBawaan('G'); const i = c.kategori.findIndex(k => k.id === 'peserta');
  c.kategori[i] = Object.assign({}, c.kategori[i], { nama: 'Peserta Latihan', teks: 'yang telah menyelesaikan seluruh paket latihan soal dan berpartisipasi aktif dalam kegiatan latihan Kelas IX.' });
  const k = S.bersihkanConfig(c, null, 'G').kategori.find(x => x.id === 'peserta'); assert.match(k.nama, /Literasi dan Numerasi/);
});
tes('teks buatan guru pada kategori Peserta tidak ditimpa', () => {
  const c = S.configBawaan('G'); const i = c.kategori.findIndex(k => k.id === 'peserta'); c.kategori[i].nama = 'Peserta Hebat'; c.kategori[i].teks = 'teks sendiri';
  const k = S.bersihkanConfig(c, null, 'G').kategori.find(x => x.id === 'peserta'); assert.equal(k.nama, 'Peserta Hebat'); assert.equal(k.teks, 'teks sendiri');
});
tes('kategori bawaan tidak bisa hilang & maksimal 12 kategori + kategori bawaan', () => {
  const c = S.configBawaan('G'); c.kategori = Array.from({ length: 30 }, (_, i) => ({ id: 'K_' + i, nama: 'K' + i, tipe: 'manual' }));
  const o = S.bersihkanConfig(c, null, 'G').kategori; assert.ok(o.length <= 12 + S.configBawaan('G').kategori.length); S.configBawaan('G').kategori.map(k => k.id).forEach(id => assert.ok(o.some(k => k.id === id), id));
});
tes('gambar tanda tangan non-gambar ditolak', () => assert.equal(S.bersihkanConfig({ ttd: 'javascript:alert(1)' }, null, 'G').ttd, ''));

console.log('PDF/pratinjau (sertifikat-pdf.js)');
tes('semua gaya x semua palet + 6 desain lama menghasilkan SVG (357 gaya x 41 palet; desain asli butuh kanvas peramban)', () => {
  assert.equal(P.infoGaya().length, 357); assert.equal(P.infoPalet().length, 41); assert.equal(P.infoGaya().length - gayaVektor().length, 6);
  const ids = [...P.DESAIN]; const pal = P.infoPalet(); gayaVektor().forEach((g, i) => ids.push(g.id + '-' + pal[i % pal.length].id)); pal.forEach(p => ids.push('klasik-' + p.id));
  assert.equal(ids.length, 6 + 351 + 41);
  ids.forEach(id => { const svg = P.pratinjauSvg(data({ desain: id }), ukur); assert.ok(svg.startsWith('<svg') && svg.length > 2000, id); });
});
tes('warna kustom menghasilkan SVG', () => gayaVektor().forEach(g => assert.ok(P.pratinjauSvg(data({ desain: g.id + '-kustom', warna: { u: '#ffffff', a: '#fefefe' } }), ukur).length > 2000)));
tes('id desain tidak dikenal memakai desain cadangan tanpa galat', () => assert.ok(P.pratinjauSvg(data({ desain: 'ngawur-xyz' }), ukur).length > 2000));
tes('huruf berdiakritik diganti huruf dasar', () => { assert.equal(P.aman('Śrī Dharmā'), 'Sri Dharma'); assert.equal(P.aman('José'), 'José'); assert.equal(P.aman('D’Arc'), "D'Arc"); });
tes('tidakPersis mendeteksi nama yang berubah', () => { assert.equal(P.tidakPersis('Ni Made'), false); assert.equal(P.tidakPersis('Ōkawa'), true); });

console.log('v43z188: desain tak terbatas, huruf, hiasan');
tes('palet acak x<angka>: deterministik, valid di semua gaya, tiap angka beda warna', () => {
  assert.deepEqual(P.paletAcakInfo(77), P.paletAcakInfo(77)); assert.notDeepEqual(P.paletAcakInfo(77), P.paletAcakInfo(78));
  gayaVektor().forEach(g => [0, 1, 7, 99999, 999999].forEach(n => { const id = g.id + '-x' + n; assert.ok(P.uraiDesain(id), id); assert.ok(P.pratinjauSvg(data({ desain: id }), ukur).length > 2000, id); }));
  assert.equal(P.uraiDesain('klasik-x1234567'), null); assert.equal(P.uraiDesain('klasik-xabc'), null);
});
tes('palet acak: warna utama cukup gelap & aksen terbaca (1000 contoh)', () => {
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) & 255) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114; };
  for (let n = 0; n < 1000; n++) { const w = P.paletAcakInfo(n); assert.ok(lum(w.u) <= 125, 'u#' + n); assert.ok(lum(w.a) <= 175, 'a#' + n); }
});
tes('tiap huruf x tiap hiasan menghasilkan SVG (termasuk desain lama)', () => {
  assert.equal(P.infoHuruf().length, 7); assert.equal(P.infoHiasan().length, 7);
  P.infoHuruf().forEach(h => P.infoHiasan().forEach(a => ['klasik-emas', 'lengkung-x5', 'emas'].forEach(des => assert.ok(P.pratinjauSvg(data({ desain: des, huruf: h.id, hiasan: a.id, peringkat: 2 }), ukur).length > 2000))));
});
tes('huruf/hiasan tak dikenal memakai bawaan tanpa galat', () => assert.ok(P.pratinjauSvg(data({ huruf: 'ngawur', hiasan: '<x>' }), ukur).length > 2000));
tes('server menerima gaya/palet baru & palet acak, menolak yang di luar batas', () => {
  const c = S.configBawaan('G');
  c.kategori.push({ id: 'K_1', nama: 'A', tipe: 'manual', desain: 'kristal-laut' }, { id: 'K_2', nama: 'B', tipe: 'manual', desain: 'daun-x424242' }, { id: 'K_3', nama: 'C', tipe: 'manual', desain: 'daun-x1234567' }, { id: 'K_4', nama: 'D', tipe: 'manual', desain: 'daun-xabc' });
  const o = S.bersihkanConfig(c, null, 'G').kategori, d = (id) => o.find(k => k.id === id).desain;
  assert.equal(d('K_1'), 'kristal-laut'); assert.equal(d('K_2'), 'daun-x424242'); assert.equal(d('K_3'), 'klasik-emas'); assert.equal(d('K_4'), 'klasik-emas');
});
tes('server menyimpan huruf & hiasan sah, menolak yang asing, dan default untuk data lama', () => {
  const c = S.configBawaan('G');
  c.kategori.push({ id: 'K_h', nama: 'H', tipe: 'manual', huruf: 'anggun', hiasan: 'segel' }, { id: 'K_i', nama: 'I', tipe: 'manual', huruf: '<script>', hiasan: 'x' }, { id: 'K_j', nama: 'J', tipe: 'manual' });
  const o = S.bersihkanConfig(c, null, 'G').kategori, g = (id) => o.find(k => k.id === id);
  assert.equal(g('K_h').huruf, 'anggun'); assert.equal(g('K_h').hiasan, 'segel');
  assert.equal(g('K_i').huruf, 'klasik'); assert.equal(g('K_i').hiasan, 'medali');
  assert.equal(g('K_j').huruf, 'klasik'); assert.equal(g('K_j').hiasan, 'medali');
});
tes('enam desain lama tetap sama persis (huruf/hiasan bawaan tidak mengubah tampilan)', () => {
  P.DESAIN.forEach(id => assert.equal(P.pratinjauSvg(data({ desain: id }), ukur), P.pratinjauSvg(data({ desain: id, huruf: 'klasik', hiasan: 'medali' }), ukur), id));
});

console.log('\n' + lulus + ' tes lulus' + (process.exitCode ? ' — ADA YANG GAGAL' : ' — semua OK'));
