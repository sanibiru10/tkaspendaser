#!/usr/bin/env node
// Cadangan cbt_records ke berkas (opsional: terenkripsi, dan diunggah ke Google Drive sekolah).
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SECRET_KEY=... node tools/cadangan-cbt.mjs [--drive] [--keluar=cadangan] [--simpan=30] [--wajib-sandi]
// Variabel: CADANGAN_SANDI (enkripsi AES-256-GCM, SANGAT disarankan: berkas berisi password siswa/guru apa adanya),
//           CADANGAN_FOLDER_ID + GOOGLE_CLIENT_ID/SECRET/REFRESH_TOKEN (untuk --drive).
import fs from 'node:fs';
import path from 'node:path';
import { env, ambilSemua, bungkus, buka, periksa, unggahDrive, rapikanDrive } from './_cadangan.mjs';

const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const bendera = (n) => process.argv.includes('--' + n);

try {
  const url = env('SUPABASE_URL', true), kunci = env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY', true), sandi = env('CADANGAN_SANDI');
  if (bendera('wajib-sandi') && !sandi) throw new Error('--wajib-sandi aktif tetapi CADANGAN_SANDI kosong. Cadangan berisi password, jangan disimpan tanpa enkripsi.');
  if (!sandi) console.warn('PERINGATAN: CADANGAN_SANDI kosong, berkas TIDAK terenkripsi dan berisi password siswa/guru.');

  const baris = await ambilSemua(url, kunci);
  if (!baris.length) throw new Error('cbt_records kosong. Kemungkinan URL/kunci salah; cadangan tidak dibuat.');
  if (!baris.some(b => b.entity === 'guru')) throw new Error('Tidak ada akun guru di data. Cadangan tidak dibuat (kemungkinan salah project).');

  const sumber = new URL(/^https?:/.test(url) ? url : 'https://' + url).host;
  const { data, ext, ringkasan } = bungkus(baris, sumber, sandi);
  const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
  const nama = `cadangan-cbt-${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}-${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}${ext}`;

  // Verifikasi bahwa berkas yang baru dibuat benar-benar bisa dibuka kembali SEBELUM dianggap berhasil.
  const cek = periksa(buka(data, sandi));
  if (cek.galat) throw new Error('Verifikasi mandiri gagal: ' + cek.temuan.filter(t => t.tingkat === 'galat').map(t => t.pesan).join('; '));

  const dir = arg('keluar', 'cadangan');
  if (!bendera('tanpa-berkas')) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, nama), data, { mode: 0o600 }); console.log(`Berkas: ${path.join(dir, nama)} (${(data.length / 1024).toFixed(1)} KB)`); }
  console.log(`Baris: ${ringkasan.jumlah} · ` + Object.entries(ringkasan.entitas).map(([e, v]) => `${e} ${v.jumlah}`).join(', '));

  if (bendera('drive')) {
    const folder = env('CADANGAN_FOLDER_ID', true);
    const f = await unggahDrive(data, nama, folder);
    console.log(`Drive: ${f.name} (id ${f.id}) terunggah.`);
    const n = await rapikanDrive(folder, Math.max(1, Number(arg('simpan', '30')) || 30));
    if (n) console.log(`Retensi: ${n} cadangan lama dipindahkan ke Sampah Drive.`);
  }
  console.log('SELESAI: cadangan dibuat dan lolos verifikasi mandiri.');
} catch (e) { console.error('GAGAL: ' + ((e && e.message) || e)); process.exit(1); }
