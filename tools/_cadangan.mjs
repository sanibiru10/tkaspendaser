// Pustaka bersama untuk cadangan-cbt.mjs dan uji-pulih.mjs. Hanya memakai Node bawaan (Node 18+), tanpa npm install.
import crypto from 'node:crypto';
import zlib from 'node:zlib';

export const FORMAT = 'cbt-cadangan-v1';
const MAGIC = Buffer.from('CBTENC1');
const HALAMAN = 1000;

export const env = (n, wajib = false) => { const v = String(process.env[n] || '').trim(); if (!v && wajib) throw new Error(`Variabel lingkungan ${n} belum diisi.`); return v; };
export const normUrl = (u) => String(u || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

// Kunci rahasia baru Supabase ("sb_secret_...") hanya boleh di header apikey; kunci JWT lama juga dikirim sebagai Bearer.
function header(kunci, tambahan = {}) {
  const h = { apikey: kunci, ...tambahan };
  if (/^eyJ/.test(kunci)) h.Authorization = 'Bearer ' + kunci;
  return h;
}

// ---------------------------------------------------------------- baca / tulis cbt_records lewat REST
export async function ambilSemua(url, kunci) {
  const baris = [];
  for (let dari = 0; ; dari += HALAMAN) {
    const r = await fetch(`${normUrl(url)}/rest/v1/cbt_records?select=entity,id,data,updated_at&order=entity.asc,id.asc`, {
      headers: header(kunci, { 'Range-Unit': 'items', Range: `${dari}-${dari + HALAMAN - 1}` })
    });
    if (!r.ok && r.status !== 206) throw new Error(`Gagal membaca cbt_records (HTTP ${r.status}): ${(await r.text()).slice(0, 300)}`);
    const bagian = await r.json();
    if (!Array.isArray(bagian)) throw new Error('Jawaban Supabase tidak berbentuk daftar baris.');
    baris.push(...bagian);
    if (bagian.length < HALAMAN) break;
  }
  return baris;
}

export async function tulisSemua(url, kunci, baris) {
  for (let i = 0; i < baris.length; i += 500) {
    const potong = baris.slice(i, i + 500).map(b => ({ entity: b.entity, id: b.id, data: b.data, updated_at: b.updated_at }));
    const r = await fetch(`${normUrl(url)}/rest/v1/cbt_records?on_conflict=entity,id`, {
      method: 'POST', headers: header(kunci, { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify(potong)
    });
    if (!r.ok) throw new Error(`Gagal menulis baris ${i}–${i + potong.length} (HTTP ${r.status}): ${(await r.text()).slice(0, 300)}`);
  }
}

// ---------------------------------------------------------------- ringkasan & integritas
export function kanonik(baris) {
  return JSON.stringify(baris.map(b => [b.entity, String(b.id), b.data]).sort((a, b) => (a[0] + '\u0000' + a[1]).localeCompare(b[0] + '\u0000' + b[1])));
}
export function ringkas(baris) {
  const per = {};
  baris.forEach(b => { per[b.entity] = (per[b.entity] || 0) + 1; });
  const entitas = {};
  Object.keys(per).sort().forEach(e => { entitas[e] = { jumlah: per[e], sha256: sha(kanonik(baris.filter(b => b.entity === e))) }; });
  return { jumlah: baris.length, entitas, sha256: sha(kanonik(baris)) };
}

// ---------------------------------------------------------------- bungkus / buka berkas
export function bungkus(baris, sumber, sandi) {
  const r = ringkas(baris);
  const isi = { format: FORMAT, dibuat: new Date().toISOString(), sumber, ...r, baris };
  let data = zlib.gzipSync(Buffer.from(JSON.stringify(isi), 'utf8'), { level: 9 });
  let ext = '.json.gz';
  if (sandi) {
    const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
    const k = crypto.scryptSync(sandi, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
    const c = crypto.createCipheriv('aes-256-gcm', k, iv);
    const ct = Buffer.concat([c.update(data), c.final()]);
    data = Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), ct]);
    ext = '.json.gz.enc';
  }
  return { data, ext, ringkasan: r };
}

export function buka(buf, sandi) {
  let data = buf;
  if (buf.subarray(0, MAGIC.length).equals(MAGIC)) {
    if (!sandi) throw new Error('Berkas terenkripsi. Isi variabel CADANGAN_SANDI dengan sandi yang dipakai saat membuat cadangan.');
    const salt = buf.subarray(7, 23), iv = buf.subarray(23, 35), tag = buf.subarray(35, 51), ct = buf.subarray(51);
    try {
      const k = crypto.scryptSync(sandi, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
      const d = crypto.createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag);
      data = Buffer.concat([d.update(ct), d.final()]);
    } catch (e) { throw new Error('Gagal membuka berkas: sandi salah atau berkas rusak/diubah.'); }
  }
  let isi;
  try { isi = JSON.parse(zlib.gunzipSync(data).toString('utf8')); }
  catch (e) { throw new Error('Isi berkas tidak bisa dibaca (bukan cadangan CBT atau rusak).'); }
  if (isi.format !== FORMAT || !Array.isArray(isi.baris)) throw new Error('Format cadangan tidak dikenali.');
  return isi;
}

// Memeriksa isi cadangan: checksum, jumlah, struktur, dan keterkaitan data (sesi yatim dsb.).
export function periksa(isi) {
  const temuan = [], r = ringkas(isi.baris);
  if (r.sha256 !== isi.sha256) temuan.push({ tingkat: 'galat', pesan: 'Checksum isi tidak cocok dengan manifest (berkas diubah atau rusak).' });
  if (r.jumlah !== isi.jumlah) temuan.push({ tingkat: 'galat', pesan: `Jumlah baris ${r.jumlah} berbeda dari manifest ${isi.jumlah}.` });
  const lihat = new Set(); let ganda = 0, rusak = 0;
  isi.baris.forEach(b => { const k = b.entity + '|' + b.id; if (lihat.has(k)) ganda++; lihat.add(k); if (!b.entity || b.id == null || typeof b.data !== 'object' || b.data === null) rusak++; });
  if (ganda) temuan.push({ tingkat: 'galat', pesan: `${ganda} baris ganda (entity+id).` });
  if (rusak) temuan.push({ tingkat: 'galat', pesan: `${rusak} baris tidak berstruktur benar.` });
  const idDari = (e) => new Set(isi.baris.filter(b => b.entity === e).map(b => String(b.id)));
  const siswa = idDari('siswa'), ujian = idDari('ujian'), sesi = isi.baris.filter(b => b.entity === 'sesi');
  if (!idDari('guru').size) temuan.push({ tingkat: 'galat', pesan: 'Tidak ada akun guru di cadangan.' });
  if (!siswa.size) temuan.push({ tingkat: 'peringatan', pesan: 'Tidak ada data siswa.' });
  const yatimSiswa = sesi.filter(b => !siswa.has(String(b.data.siswa_id))).length, yatimUjian = sesi.filter(b => !ujian.has(String(b.data.ujian_id))).length;
  if (yatimSiswa) temuan.push({ tingkat: 'info', pesan: `${yatimSiswa} sesi milik siswa yang sudah dihapus (tampil “(tidak dikenal)”).` });
  if (yatimUjian) temuan.push({ tingkat: 'info', pesan: `${yatimUjian} sesi milik ujian yang sudah dihapus.` });
  if (isi.jumlah >= HALAMAN) temuan.push({ tingkat: 'info', pesan: `Data ${isi.jumlah} baris (≥ ${HALAMAN}). Pastikan Edge Function cbt-api versi paginasi sudah di-deploy, kalau tidak sebagian data tidak termuat aplikasi.` });
  return { temuan, ringkasan: r, galat: temuan.filter(t => t.tingkat === 'galat').length };
}

// ---------------------------------------------------------------- Google Drive (OAuth refresh token, sama dengan backend)
const TOKEN_URL = () => env('CADANGAN_TOKEN_URL') || 'https://oauth2.googleapis.com/token';
const DRIVE = () => env('CADANGAN_DRIVE_BASE') || 'https://www.googleapis.com/drive/v3';
const UPLOAD = () => env('CADANGAN_UPLOAD_BASE') || 'https://www.googleapis.com/upload/drive/v3/files';
async function tokenGoogle() {
  const body = new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID', true), client_secret: env('GOOGLE_CLIENT_SECRET', true), refresh_token: env('GOOGLE_REFRESH_TOKEN', true), grant_type: 'refresh_token' });
  const r = await fetch(TOKEN_URL(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const j = await r.json(); if (!r.ok || !j.access_token) throw new Error('Gagal mendapatkan token Google Drive: ' + JSON.stringify(j).slice(0, 300));
  return j.access_token;
}
export async function unggahDrive(data, nama, folderId) {
  const t = await tokenGoogle(), batas = 'cbt_' + crypto.randomUUID().replaceAll('-', '');
  const meta = JSON.stringify({ name: nama, parents: [folderId], description: 'Cadangan otomatis cbt_records' });
  const kepala = Buffer.from(`--${batas}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${batas}\r\nContent-Type: application/octet-stream\r\n\r\n`);
  const ekor = Buffer.from(`\r\n--${batas}--`);
  const r = await fetch(`${UPLOAD()}?uploadType=multipart&fields=id,name,size`, { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': `multipart/related; boundary=${batas}` }, body: Buffer.concat([kepala, data, ekor]) });
  const j = await r.json(); if (!r.ok) throw new Error('Unggah Drive gagal: ' + JSON.stringify(j).slice(0, 300));
  if (Number(j.size) !== data.length) throw new Error(`Ukuran file di Drive (${j.size}) berbeda dari yang dikirim (${data.length}).`);
  return j;
}
// Retensi: hanya memindahkan ke Sampah cadangan lama di FOLDER cadangan (bukan hapus permanen, bukan folder lain).
export async function rapikanDrive(folderId, simpan) {
  const t = await tokenGoogle();
  const q = `'${folderId}' in parents and name contains 'cadangan-cbt-' and trashed = false`;
  const r = await fetch(`${DRIVE()}/files?` + new URLSearchParams({ q, orderBy: 'createdTime desc', fields: 'files(id,name)', pageSize: '1000' }), { headers: { Authorization: 'Bearer ' + t } });
  const j = await r.json(); if (!r.ok) throw new Error('Gagal membaca folder cadangan: ' + JSON.stringify(j).slice(0, 300));
  const lama = (j.files || []).filter(f => /^cadangan-cbt-\d{8}-\d{4}\.json\.gz(\.enc)?$/.test(f.name)).slice(simpan);
  for (const f of lama) await fetch(`${DRIVE()}/files/${encodeURIComponent(f.id)}`, { method: 'PATCH', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
  return lama.length;
}
