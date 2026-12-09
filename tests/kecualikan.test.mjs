// v43z283 — uji penanda "~kecuali:<id>" di kolom token_siswa (jalankan: node --experimental-strip-types tests/kecualikan.test.mjs)
import assert from 'node:assert/strict';
import * as H from '../supabase/functions/cbt-api/helpers.ts';
const u = { token_siswa: JSON.stringify(['s1', '~dari:2020-01-01T00:00:00.000Z', '~bebas:1', '~kecuali:s2', '~kecuali:s3']) };
assert.deepEqual(H.siswaKhususUjian_(u), ['s1']);                 // pembaca lama tidak rusak oleh penanda baru
assert.deepEqual(H.daftarDikecualikan_(u), ['s2', 's3']);
assert.ok(H.siswaDikecualikan_(u, 's2') && !H.siswaDikecualikan_(u, 's1') && !H.siswaDikecualikan_(u, ''));
assert.ok(H.siswaDiaktifkanKhusus_(u, 's1') && !H.siswaDiaktifkanKhusus_(u, 's2'));
assert.ok(H.siswaBebasUrutan_(u, 's1') && !H.siswaBebasUrutan_(u, 's2'));
const k = { token_siswa: JSON.stringify(['~kecuali:s9']) };       // hanya pengecualian, tanpa siswa terpilih
assert.deepEqual(H.siswaKhususUjian_(k), []); assert.ok(H.siswaDikecualikan_(k, 's9'));
assert.deepEqual(H.daftarDikecualikan_({ token_siswa: '' }), []);
console.log('kecualikan.test OK');
