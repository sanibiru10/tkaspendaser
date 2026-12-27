// v43z598 — pasangan "X" / "Bukan X".  node tests/kategori-598.test.mjs
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const app = readFileSync(resolve(import.meta.dirname, '../app.js'), 'utf8');
const s = app.slice(app.indexOf('const KATA_KATEGORI_ ='), app.indexOf('window.lengkapiKolomKategori_'));
const F = new Function(s + 'return { l: lengkapiKolomKategori_, d: kumpulDasarTidak_, u: uraiKategori_, n: kolomNegatif_ };')();
const ops = ['{(1,a)} | Fungsi', '{(1,a),(1,b)} | Bukan Fungsi'], d = F.d(ops);
assert.deepEqual(ops.map(t => F.u(t, d)[1]), ['Fungsi', 'Bukan Fungsi']);
assert.deepEqual(F.l(['Bukan Fungsi']), ['Bukan Fungsi', 'Fungsi']);
assert.equal(F.n('Bukan Fungsi'), true); assert.equal(F.n('Fungsi'), false);
assert.deepEqual(F.l(['Tidak Valid']), ['Tidak Valid', 'Valid']); assert.deepEqual(F.l(['Valid']), ['Valid', 'Tidak Valid']);
// label mangga: maksimal 3 kata
const m = ['Lahan A | Bisa Ditanami', 'Lahan B | Tidak Bisa Ditanami'];
assert.deepEqual(m.map(t => F.u(t, F.d(m))[1]), ['Bisa Ditanami', 'Tidak Bisa Ditanami']);
assert.equal(F.u('Lahan B | Tidak bisa ditanami pohon mangga', new Set()), null);
console.log('  ok  kategori v43z598');
