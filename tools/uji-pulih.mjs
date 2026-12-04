#!/usr/bin/env node
// Menguji cadangan: periksa isi, bandingkan dengan data hidup, atau pulihkan ke project Supabase LAIN.
//   node tools/uji-pulih.mjs cadangan/cadangan-cbt-20261203-0300.json.gz.enc                    (periksa saja)
//   ... --bandingkan                       bandingkan dengan SUPABASE_URL (hanya membaca)
//   ... --pulihkan [--ya] [--timpa]        pulihkan ke TARGET_SUPABASE_URL (default: simulasi; --ya = benar-benar menulis)
// Variabel: CADANGAN_SANDI; SUPABASE_URL + SUPABASE_SECRET_KEY (produksi, untuk --bandingkan);
//           TARGET_SUPABASE_URL + TARGET_SUPABASE_SECRET_KEY (project uji, WAJIB berbeda dari produksi).
import fs from 'node:fs';
import { env, ambilSemua, tulisSemua, buka, periksa, ringkas, normUrl } from './_cadangan.mjs';

const bendera = (n) => process.argv.includes('--' + n);
const berkas = process.argv.slice(2).find(a => !a.startsWith('--'));
const ikon = { galat: '✗', peringatan: '!', info: 'i' };
const beda = (a, b) => { const s = new Set([...Object.keys(a), ...Object.keys(b)]); return [...s].sort().filter(e => (a[e] || {}).sha256 !== (b[e] || {}).sha256).map(e => ({ e, a: (a[e] || {}).jumlah || 0, b: (b[e] || {}).jumlah || 0 })); };

try {
  if (!berkas) throw new Error('Pemakaian: node tools/uji-pulih.mjs <berkas cadangan> [--bandingkan | --pulihkan [--ya] [--timpa]]');
  const isi = buka(fs.readFileSync(berkas), env('CADANGAN_SANDI'));
  const hasil = periksa(isi);
  console.log(`Cadangan: ${berkas}\nDibuat  : ${isi.dibuat} dari ${isi.sumber}\nBaris   : ${isi.jumlah}`);
  Object.entries(isi.entitas).forEach(([e, v]) => console.log(`  - ${e}: ${v.jumlah}`));
  hasil.temuan.forEach(t => console.log(`  [${ikon[t.tingkat]}] ${t.pesan}`));
  console.log(hasil.galat ? `HASIL: cadangan TIDAK LAYAK dipakai (${hasil.galat} galat).` : 'HASIL: cadangan utuh dan terbaca.');
  if (hasil.galat) process.exit(1);

  if (bendera('bandingkan')) {
    const hidup = ringkas(await ambilSemua(env('SUPABASE_URL', true), env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY', true)));
    const b = beda(isi.entitas, hidup.entitas);
    console.log(`\nPerbandingan dengan data hidup (${hidup.jumlah} baris sekarang):`);
    if (!b.length) console.log('  Identik.'); else b.forEach(x => console.log(`  ${x.e}: cadangan ${x.a} baris, sekarang ${x.b} baris${x.a === x.b ? ' (isi berbeda)' : ''}`));
  }

  if (bendera('pulihkan')) {
    const tUrl = env('TARGET_SUPABASE_URL', true), tKunci = env('TARGET_SUPABASE_SECRET_KEY', true), prod = env('SUPABASE_URL');
    if (prod && normUrl(prod) === normUrl(tUrl)) throw new Error('TARGET_SUPABASE_URL sama dengan SUPABASE_URL (produksi). Pemulihan ke produksi ditolak; pakai project uji terpisah.');
    const ada = await ambilSemua(tUrl, tKunci);
    console.log(`\nTarget: ${normUrl(tUrl)} (sekarang berisi ${ada.length} baris)`);
    if (ada.length && !bendera('timpa')) throw new Error('Target tidak kosong. Kosongkan tabel cbt_records di project uji, atau tambahkan --timpa untuk menimpa baris yang sama.');
    if (!bendera('ya')) { console.log(`SIMULASI: ${isi.jumlah} baris akan ditulis. Tambahkan --ya untuk benar-benar memulihkan.`); process.exit(0); }
    await tulisSemua(tUrl, tKunci, isi.baris);
    const sesudah = ringkas(await ambilSemua(tUrl, tKunci));
    const b = beda(isi.entitas, sesudah.entitas);
    if (b.length) { b.forEach(x => console.error(`  TIDAK COCOK ${x.e}: cadangan ${x.a}, target ${x.b}`)); throw new Error('Verifikasi pemulihan gagal.'); }
    console.log(`PULIH: ${sesudah.jumlah} baris tertulis dan checksum tiap entity cocok dengan cadangan.`);
    console.log('Langkah berikut: arahkan salinan frontend ke Edge Function project uji, login sebagai guru, lalu periksa Data Siswa dan Rekap Nilai.');
  }
} catch (e) { console.error('GAGAL: ' + ((e && e.message) || e)); process.exit(1); }
