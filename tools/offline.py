"""Prepara www/ per l'APK: Three.js e font locali al posto dei CDN (gioco 100% offline)."""
import re, pathlib
p = pathlib.Path('www/index.html'); s = p.read_text(encoding='utf-8')
s = s.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', './lib/three/build/three.module.js')
s = s.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', './lib/three/examples/jsm/')
s = re.sub(r'<link rel="preconnect"[^>]*>\n?', '', s)
fonts = ("<style>@font-face{font-family:'VT323';src:url(fonts/VT323-Regular.ttf) format('truetype');font-display:block}"
         "@font-face{font-family:'Share Tech Mono';src:url(fonts/ShareTechMono-Regular.ttf) format('truetype');font-display:block}</style>")
s, n = re.subn(r'<link href="https://fonts\.googleapis\.com[^>]*>', fonts, s)
assert n == 1, 'link font non trovato'
assert 'jsdelivr' not in s and 'googleapis' not in s
p.write_text(s, encoding='utf-8')
print('index.html pronto per l\'uso offline')
