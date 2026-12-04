// Tes sandi guru (v43z184). Jalankan: node --experimental-strip-types tests/sandi.test.mjs
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import assert from 'node:assert/strict';
const S = await import(pathToFileURL(resolve(import.meta.dirname, '../supabase/functions/cbt-api/sandi.ts')).href);
let n = 0; const tes = async (nama, fn) => { try { await fn(); n++; console.log('  ok  ' + nama); } catch (e) { console.error('  GAGAL  ' + nama + '\n        ' + e.message); process.exitCode = 1; } };
await tes('hash berbeda tiap pembuatan (garam acak) & berawalan pbkdf2$', async () => { const a = await S.buatHash('rahasia'), b = await S.buatHash('rahasia'); assert.ok(a.startsWith('pbkdf2$')); assert.notEqual(a, b); });
await tes('hash tidak memuat password asli', async () => assert.ok(!(await S.buatHash('admin123')).includes('admin123')));
await tes('password benar cocok, salah tidak', async () => { const h = await S.buatHash('Sandi-Kuat1'); assert.equal((await S.cocokSandi('Sandi-Kuat1', h)).cocok, true); assert.equal((await S.cocokSandi('sandi-kuat1', h)).cocok, false); assert.equal((await S.cocokSandi('', h)).cocok, false); });
await tes('akun lama (teks biasa) tetap bisa login & ditandai untuk upgrade', async () => { const r = await S.cocokSandi('admin123', 'admin123'); assert.deepEqual(r, { cocok: true, upgrade: true }); });
await tes('teks biasa salah ditolak tanpa upgrade', async () => assert.deepEqual(await S.cocokSandi('x', 'admin123'), { cocok: false, upgrade: false }));
await tes('hash rusak/aneh ditolak tanpa galat', async () => { for (const t of ['pbkdf2$', 'pbkdf2$100000$a$b$c', 'pbkdf2$5$AAAA$AAAA', 'pbkdf2$100000$%%%$%%%']) assert.equal((await S.cocokSandi('x', t)).cocok, false, t); });
await tes('nilai kosong/null tidak membuat galat', async () => { assert.equal((await S.cocokSandi('x', null)).cocok, false); assert.equal((await S.cocokSandi('', '')).cocok, true); });
console.log('\n' + n + ' tes lulus' + (process.exitCode ? ' — ADA YANG GAGAL' : ' — semua OK'));
