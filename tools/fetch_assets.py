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
else:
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
