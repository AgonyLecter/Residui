"""Scarica asset CC0 da Poly Haven (modelli glTF 1k e texture PBR 1k) per RESIDUI."""
import os, json, urllib.request, base64, io, pathlib
from PIL import Image
UA = {'User-Agent': 'RESIDUI-AgonyApp-build/1.0'}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
mode = os.environ.get('MODE', 'list')
if mode == 'list':
    out = []
    for t in ('models', 'textures'):
        d = json.loads(get(f'https://api.polyhaven.com/assets?t={t}'))
        for k, v in d.items():
            out.append(f"{t}\t{k}\t{v.get('name','')}\t{'|'.join(v.get('categories',[]))}\t{'|'.join(v.get('tags',[]))}\t{v.get('polycount','')}")
    pathlib.Path('tools/polyhaven_list.tsv').write_text('\n'.join(out), encoding='utf-8')
    print(len(out), 'voci')
elif mode == 'get':
    root = pathlib.Path('www/models/ph'); root.mkdir(parents=True, exist_ok=True)
    for mid in os.environ.get('MODELS', '').split():
        f = json.loads(get(f'https://api.polyhaven.com/files/{mid}'))
        g = f['gltf']['1k']['gltf']; gl = json.loads(get(g['url']))
        d = root / mid; d.mkdir(exist_ok=True)
        for path, inc in g.get('include', {}).items():
            data = get(inc['url'])
            if path.endswith('.bin'):
                continue_bin = data
                for b in gl['buffers']:
                    if b.get('uri') == path: b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(data).decode()
            else:
                name = pathlib.Path(path).name; ext = name.rsplit('.', 1)[-1].lower()
                im = Image.open(io.BytesIO(data)); im = im.convert('RGB'); im.thumbnail((1024, 1024))
                nn = name.rsplit('.', 1)[0] + '.jpg'; im.save(d / nn, quality=86)
                for img in gl.get('images', []):
                    if img.get('uri') == path: img['uri'] = nn; img['mimeType'] = 'image/jpeg'
        (d / 'model.json').write_text(json.dumps(gl, separators=(',', ':')))
        print('modello', mid)
    troot = pathlib.Path('www/tex'); troot.mkdir(parents=True, exist_ok=True)
    for tid in os.environ.get('TEXTURES', '').split():
        f = json.loads(get(f'https://api.polyhaven.com/files/{tid}'))
        for key, want in (('Diffuse', 'col'), ('nor_gl', 'nrm'), ('Rough', 'rgh'), ('AO', 'ao')):
            if key in f and '1k' in f[key]:
                fm = f[key]['1k']; src = fm.get('jpg') or fm.get('png')
                im = Image.open(io.BytesIO(get(src['url']))).convert('RGB'); im.thumbnail((1024, 1024))
                im.save(troot / f'{tid}_{want}.jpg', quality=85)
        print('texture', tid)

# ---------- SUONI: candidati CC0 da Freesound (anteprime HQ) e pacchetti CC0 di OpenGameArt ----------
if mode == 'sfx':
    import re, zipfile, html, subprocess, urllib.parse
    out = pathlib.Path('tools/sfxcand'); out.mkdir(parents=True, exist_ok=True)
    Q = json.loads(os.environ.get('QUERIES', '{}') or '{}')
    rows = []
    for key, q in Q.items():
        url = 'https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': 'license:"Creative Commons 0"', 's': 'Downloads desc'})
        try:
            page = get(url).decode('utf-8', 'ignore')
        except Exception as e:
            print('ERR', key, e); continue
        if key == list(Q)[0]:
            hits = [page[max(0,m.start()-250):m.end()+40] for m in re.finditer(r'previews/[0-9]+/[0-9_]+-[lh]q\.mp3', page)][:3]
            print('DEBUG len', len(page), 'mp3 hits', len(re.findall(r'-[lh]q\.mp3', page)))
            for h in hits: print('DEBUG', h.replace('\n',' '))
        n = 0; seen = set()
        for m in re.finditer(r'data-mp3="(https://cdn\.freesound\.org/previews/[^"]+-lq\.mp3)"', page):
            mp3 = m.group(1).replace('-lq.mp3', '-hq.mp3')
            if mp3 in seen: continue
            seen.add(mp3)
            win = page[max(0, m.start()-3000):m.end()+1500]
            sid = (re.findall(r'/sounds/(\d+)/', win) or [''])[-1]
            dur = re.findall(r'data-duration="([0-9.]+)"', win); dur = float(dur[-1]) if dur else 0
            tit = re.findall(r'data-title="([^"]*)"', win); tit = html.unescape(tit[-1]) if tit else ''
            if dur > 40: continue
            try:
                data = get(mp3)
            except Exception as e:
                print('ERR mp3', e); continue
            fn = f'{key}_{n}.mp3'; (out / fn).write_bytes(data)
            rows.append(f"{fn}\t{sid}\t{tit}\t{dur:.1f}")
            n += 1
            if n >= int(os.environ.get('PER', '3')): break
        print(key, n)
    oga = pathlib.Path('tools/oga'); oga.mkdir(parents=True, exist_ok=True)
    files = []
    for ent in os.environ.get('OGA', '').split():
        if ent.startswith('content/'):
            try:
                pg = get('https://opengameart.org/' + ent).decode('utf-8', 'ignore')
                files += sorted(set(re.findall(r'https://opengameart\.org/sites/default/files/[^"\']+\.(?:zip|ogg|wav|mp3|flac)', pg)))
            except Exception as e: print('ERR page', ent, e)
        else: files.append('https://opengameart.org/sites/default/files/' + ent)
    print('OGA files', files)
    for url in files:
        fn = urllib.parse.unquote(url.rsplit('/', 1)[1])
        try:
            data = get(url)
        except Exception as e:
            print('ERR oga', fn, e); continue
        if fn.endswith('.zip'):
            z = zipfile.ZipFile(io.BytesIO(data)); d = oga / fn[:-4]; d.mkdir(exist_ok=True)
            for m in z.namelist():
                if m.lower().endswith(('.wav', '.ogg', '.mp3', '.flac')):
                    tgt = d / pathlib.Path(m).name
                    tgt.write_bytes(z.read(m))
                    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(tgt), '-ac', '1', '-b:a', '96k', str(tgt.with_suffix('.mp3'))])
                    if tgt.suffix != '.mp3': tgt.unlink()
        else:
            tgt = oga / fn; tgt.write_bytes(data)
        print('oga', fn)
    pathlib.Path('tools/sfxcand/list.tsv').write_text('\n'.join(rows), encoding='utf-8')
