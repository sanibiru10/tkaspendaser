// v43z599 — pasangan tetap bila semua jawaban sama.  node tests/kategori-599.test.mjs
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const app = readFileSync(resolve(import.meta.dirname, '../app.js'), 'utf8');
const F = new Function(app.slice(app.indexOf('const KATA_KATEGORI_ ='), app.indexOf('window.lengkapiKolomKategori_')) + 'return { l: lengkapiKolomKategori_, u: uraiKategori_, n: kolomNegatif_ };')();
for (const [a, b] of [['Fungsi', 'Bukan Fungsi'], ['Prima', 'Bukan Prima'], ['Linear', 'Bukan Linear'], ['Genap', 'Ganjil'], ['Rasional', 'Irasional'], ['Naik', 'Turun'], ['Untung', 'Rugi']]) {
  assert.deepEqual(F.l([a]), [a, b]); assert.deepEqual(F.l([b]), [b, a]);
  assert.equal(F.u('pernyataan | ' + a, new Set())[1], a); assert.equal(F.n(a), false); assert.equal(F.n(b), true);
}
assert.deepEqual(F.l(['Sesuai']), ['Sesuai', 'Tidak Sesuai']);
console.log('  ok  kategori v43z599');
