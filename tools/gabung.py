#!/usr/bin/env python3
# Membuat index.html + gabung-*.css/js dari tools/index-sumber.html. Jalankan lagi setiap kali ada CSS/JS yang diubah.
import re, json, hashlib
h = open('tools/index-sumber.html', encoding='utf-8', newline='').read()
ISI = lambda f: open(f, encoding='utf-8-sig').read()
def gabung(h, pola, jenis):
    hasil, pos, n = [], 0, 0
    celah = re.compile(r'(?:\s|<!--(?:(?!-->).)*-->|<link[^>]*href="https:[^>]*>)*', re.S)
    cocok = list(re.finditer(pola, h)); i = 0
    while i < len(cocok):
        grup = [cocok[i]]
        while i + 1 < len(cocok) and celah.fullmatch(h[grup[-1].end():cocok[i+1].start()]):
            i += 1; grup.append(cocok[i])
        i += 1
        if len(grup) < 2: continue
        n += 1
        if jenis == 'css':
            isi = '\n'.join('/* %s */\n%s' % (m[1], ISI(m[1]).replace('@charset "UTF-8";', '')) for m in grup)
        else:
            # tiap berkas tetap dijalankan sebagai skrip terpisah: galat satu berkas tidak menghentikan yang lain
            data = json.dumps([ISI(m[1]) + '\n//# sourceURL=' + m[1] for m in grup], ensure_ascii=False)
            isi = ';(function(a){for(var i=0;i<a.length;i++){var s=document.createElement("script");s.textContent=a[i];document.head.appendChild(s);s.remove();}})(' + data + ');\n'
        nama = 'gabung-%d.%s' % (n, jenis)
        open(nama, 'w', encoding='utf-8').write(isi)
        v = hashlib.md5(isi.encode()).hexdigest()[:8]
        tag = '<link rel="stylesheet" href="%s?v=%s">' % (nama, v) if jenis == 'css' else '<script src="%s?v=%s"></script>' % (nama, v)
        # tautan luar (huruf) di dalam rentang tetap dipertahankan
        luar = ''.join('\n' + x for x in re.findall(r'<link[^>]*href="https:[^>]*>', h[grup[0].start():grup[-1].end()]))
        hasil.append((grup[0].start(), grup[-1].end(), tag + luar, [m[1] for m in grup]))
    for a, b, t, _ in reversed(hasil): h = h[:a] + t + h[b:]
    return h, [f for x in hasil for f in x[3]], len(hasil)
h, c, nc = gabung(h, r'<link rel="stylesheet" href="([\w.-]+\.css)(?:\?[^"]*)?">', 'css')
h, j, nj = gabung(h, r'<script src="([\w./-]+\.js)(?:\?[^"]*)?"></script>', 'js')
open('index.html', 'w', encoding='utf-8', newline='').write(h)
# sw.js: berkas yang sudah tergabung tidak diunduh dua kali saat pemasangan
s = open('sw.js', encoding='utf-8', newline='').read()
a = s.index('const SHELL = ['); b = s.index('];', a)
daftar = [x for x in re.findall(r"'([^']+)'", s[a:b]) if x not in c + j and not x.startswith('gabung-')]
daftar += re.findall(r'(gabung-\d\.(?:css|js)\?v=\w+)', h)
s = s[:a] + 'const SHELL = [\n  ' + ', '.join("'%s'" % x for x in daftar) + '\n' + s[b:]
open('sw.js', 'w', encoding='utf-8', newline='').write(s)
print('css', len(c), '->', nc, '| js', len(j), '->', nj)
