#!/usr/bin/env python3
"""Ganti ikon aplikasi (layar utama HP) dengan salah satu set warna di icons/tema/.

Pemakaian:   python3 ganti-ikon.py            (menampilkan daftar warna)
             python3 ganti-ikon.py rose-gold  (pasang set rose-gold)

Skrip menyalin berkas ikon ke icons/, lalu menaikkan nomor versi ikon (?v=) di
manifest.json dan index.html serta versi cache di sw.js, dan mengganti warna layar pembuka (background_color) agar serasi, supaya HP mengambil ikon baru.
Setelah itu unggah ulang berkas yang berubah (icons/*, manifest.json, index.html, sw.js).
"""
import os, re, shutil, sys
R = os.path.dirname(os.path.abspath(__file__))
TEMA = os.path.join(R, 'icons', 'tema')
LATAR = {"burgundy-wine": "#7a1535", "rose-gold": "#d98a8a", "royal-plum": "#6a2c91", "midnight-black": "#1a1a26",
         "champagne-pink": "#f2c4cf", "pink-mewah": "#e83e8c", "emerald-green": "#127256", "deep-teal": "#0e6773"}
daftar = sorted(d for d in os.listdir(TEMA) if os.path.isdir(os.path.join(TEMA, d)))
if len(sys.argv) != 2 or sys.argv[1] not in daftar:
    print('Pilihan warna:', ', '.join(daftar)); sys.exit(0 if len(sys.argv) == 1 else 1)
s = os.path.join(TEMA, sys.argv[1])
for f in os.listdir(s):
    shutil.copyfile(os.path.join(s, f), os.path.join(R, 'icons', f))
shutil.copyfile(os.path.join(s, 'apple-touch-icon.png'), os.path.join(R, 'icons', 'logo-test-180.png'))
def ubah(nama, pola, fn):
    p = os.path.join(R, nama); t = open(p, encoding='utf-8').read()
    t2 = re.sub(pola, fn, t); open(p, 'w', encoding='utf-8').write(t2)
for nama in ('manifest.json', 'index.html'):
    ubah(nama, r'(icons/[a-z0-9.-]+\.(?:png|ico))\?v=(\d+)', lambda m: f'{m.group(1)}?v={int(m.group(2))+1}')
ubah('manifest.json', r'("background_color":\s*")#[0-9a-fA-F]{6}', lambda m: m.group(1) + LATAR[sys.argv[1]])
ubah('sw.js', r"(spendaser-v2-hp)(\d+)", lambda m: f'{m.group(1)}{int(m.group(2))+1}')
print('Ikon diganti ke:', sys.argv[1])
