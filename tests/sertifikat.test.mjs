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
writeFileSync(join(tmp, 'helpers.ts'), "export const latihanUjianAktif_=(u:any)=>true; export const latihanUntukSiswa_=(u:any,s:any)=>true; export const jenjangDariKelas_=(k:any)=>String(k).charAt(0); export const normKelas_=(k:any)=>String(k);");
const S = await import(pathToFileURL(join(tmp, 'sertifikat.ts')).href);
const P = createRequire(import.meta.url)(join(akar, 'sertifikat-pdf.js'));

let lulus = 0;
const tes = (nama, fn) => { try { fn(); lulus++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };
const ukur = (f, s, t, pt) => String(t).length * pt * 0.16;
const data = (d) => Object.assign({ judul: 'SERTIFIKAT', kategoriNama: 'Uji', nama: 'Ni Made Ayu', kelas: '9A', nisn: '1', uraian: 'uji', peringkat: 0, sekolah: { nama: 'SMPN 2', kota: 'Seririt' }, tahunAjaran: '2026/2027', tanggalTeks: '1 Januari 2027', nomor: '1/X', penandatangan: { nama: 'Guru', nip: '1' }, ttd: '', cap: { mode: 'otomatis' } }, d);

console.log('Server (sertifikat.ts)');
tes('kategori bawaan: Peserta Latihan TKA ada', () => { const k = S.configBawaan('G').kategori.find(x => x.id === 'peserta'); assert.match(k.nama, /TKA/); assert.match(k.teks, /TKA/); });
tes('sertifikat nonaktif secara bawaan (guru harus mengaktifkan)', () => assert.equal(S.configBawaan('G').aktif, false));
tes('desain baru & lama diterima, desain asing ditolak', () => {
  const c = S.configBawaan('G'); c.kategori.push({ id: 'K_a', nama: 'A', tipe: 'manual', desain: 'artdeco-kustom' }, { id: 'K_b', nama: 'B', tipe: 'manual', desain: '<img onerror=x>' }, { id: 'K_c', nama: 'C', tipe: 'manual', desain: 'jingga' });
  const o = S.bersihkanConfig(c, null, 'G').kategori; assert.equal(o.find(k => k.id === 'K_a').desain, 'artdeco-kustom'); assert.equal(o.find(k => k.id === 'K_b').desain, 'klasik-emas'); assert.equal(o.find(k => k.id === 'K_c').desain, 'jingga');
});
tes('warna kustom divalidasi (hex 6 digit)', () => {
  const c = S.configBawaan('G'); c.kategori.push({ id: 'K_w', nama: 'W', tipe: 'manual', desain: 'batik-kustom', warna: { u: '#112233', a: 'url(javascript:1)' } });
  const w = S.bersihkanConfig(c, null, 'G').kategori.find(k => k.id === 'K_w').warna; assert.equal(w.u, '#112233'); assert.match(w.a, /^#[0-9a-f]{6}$/);
});
tes('teks lama kategori Peserta otomatis memakai versi TKA', () => {
  const c = S.configBawaan('G'); const i = c.kategori.findIndex(k => k.id === 'peserta');
  c.kategori[i] = Object.assign({}, c.kategori[i], { nama: 'Peserta Latihan', teks: 'yang telah menyelesaikan seluruh paket latihan soal dan berpartisipasi aktif dalam kegiatan latihan Kelas IX.' });
  const k = S.bersihkanConfig(c, null, 'G').kategori.find(x => x.id === 'peserta'); assert.match(k.nama, /TKA/);
});
tes('teks buatan guru pada kategori Peserta tidak ditimpa', () => {
  const c = S.configBawaan('G'); const i = c.kategori.findIndex(k => k.id === 'peserta'); c.kategori[i].nama = 'Peserta Hebat'; c.kategori[i].teks = 'teks sendiri';
  const k = S.bersihkanConfig(c, null, 'G').kategori.find(x => x.id === 'peserta'); assert.equal(k.nama, 'Peserta Hebat'); assert.equal(k.teks, 'teks sendiri');
});
tes('kategori bawaan tidak bisa hilang & maksimal 12 kategori', () => {
  const c = S.configBawaan('G'); c.kategori = Array.from({ length: 30 }, (_, i) => ({ id: 'K_' + i, nama: 'K' + i, tipe: 'manual' }));
  const o = S.bersihkanConfig(c, null, 'G').kategori; assert.ok(o.length <= 15); ['nilai', 'rajin', 'peserta'].forEach(id => assert.ok(o.some(k => k.id === id), id));
});
tes('gambar tanda tangan non-gambar ditolak', () => assert.equal(S.bersihkanConfig({ ttd: 'javascript:alert(1)' }, null, 'G').ttd, ''));

console.log('PDF/pratinjau (sertifikat-pdf.js)');
tes('semua 104 desain + 6 desain lama menghasilkan SVG', () => {
  const ids = [...P.DESAIN]; P.infoGaya().forEach(g => P.infoPalet().forEach(p => ids.push(g.id + '-' + p.id)));
  assert.equal(ids.length, 110);
  ids.forEach(id => { const svg = P.pratinjauSvg(data({ desain: id }), ukur); assert.ok(svg.startsWith('<svg') && svg.length > 2000, id); });
});
tes('warna kustom menghasilkan SVG', () => P.infoGaya().forEach(g => assert.ok(P.pratinjauSvg(data({ desain: g.id + '-kustom', warna: { u: '#ffffff', a: '#fefefe' } }), ukur).length > 2000)));
tes('id desain tidak dikenal memakai desain cadangan tanpa galat', () => assert.ok(P.pratinjauSvg(data({ desain: 'ngawur-xyz' }), ukur).length > 2000));
tes('huruf berdiakritik diganti huruf dasar', () => { assert.equal(P.aman('Śrī Dharmā'), 'Sri Dharma'); assert.equal(P.aman('José'), 'José'); assert.equal(P.aman('D’Arc'), "D'Arc"); });
tes('tidakPersis mendeteksi nama yang berubah', () => { assert.equal(P.tidakPersis('Ni Made'), false); assert.equal(P.tidakPersis('Ōkawa'), true); });
console.log('\n' + lulus + ' tes lulus' + (process.exitCode ? ' — ADA YANG GAGAL' : ' — semua OK'));
