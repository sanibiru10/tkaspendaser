// v43z600 — filter guru tidak bertumpuk.  node tests/filter-600.test.mjs
import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const r = (f) => readFileSync(resolve(import.meta.dirname, '..', f), 'utf8');
const html = r('index.html'), css = r('filter-siswa-mewah.css');
// setiap menu guru yang punya .filter-bar wajib masuk cakupan CSS yang menyembunyikan <select> asli
const aturan = css.split('\n').find((l) => l.includes('.fs-pilih.fs-js > select:not('));
for (const p of html.split(/(?=<section id="tab-)/).slice(1)) {
  const id = p.match(/^<section id="(tab-[\w-]+)"/)[1];
  if (p.split('</section>')[0].includes('class="filter-bar')) assert.ok(new RegExp('#' + id + '[,)]').test(aturan), id);
}
assert.ok(r('tombol.js').includes('.fs-tombol, .pm-trigger'));
assert.ok(r('filter-semua-mewah.js').includes('select#ht-ujian'));
assert.ok(/spendaser-v2-hp6\d\d/.test(r('sw.js')));
console.log('  ok  filter v43z600');
