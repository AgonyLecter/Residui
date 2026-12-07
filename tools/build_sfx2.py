"""Secondo lotto di suoni (eventi, jumpscare, vittime) aggiunto al manifest esistente."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location('b', 'tools/build_sfx.py')
src = pathlib.Path('tools/build_sfx.py').read_text().split("F = lambda n: C / n")[0]
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'www/sfx')
ns = {'__name__': 'b', 'sys': type('x', (), {'argv': ['', str(OUT)]})}
exec(src.replace("sys.argv[1] if len(sys.argv) > 1 else 'www/sfx'", repr(str(OUT))), ns)
one = ns['one']; man = ns['man']; C = ns['C']; F = lambda n: C / n
one('help1', F('help_scream_0.mp3')); one('crying', F('crying_1.mp3'), dur=12, fo=1.5); one('groan', F('groan_2.mp3')); one('groan_s', F('groan_0.mp3'))
one('gasp', F('gasp_0.mp3'), dur=3); one('choke', F('choke_2.mp3')); one('jump1', F('jumpscare_2.mp3')); one('jump2', F('jumpscare_0.mp3'))
one('impact', F('impact_0.mp3')); one('hit', F('impact_2.mp3')); one('whoosh', F('whoosh_0.mp3')); one('ghost', F('whoosh_2.mp3'))
one('scrape', F('scrape_1.mp3')); one('ceil_rattle', F('vent_rattle_1.mp3'), dur=6, fo=1); one('printer', F('printer_0.mp3'), dur=6, fo=.5); one('pc_boot', F('pc_boot_2.mp3'))
one('radio', F('radio_2.mp3'), dur=6, fo=.5); one('whisper1', F('whisper_1.mp3')); one('whisper2', F('whisper_2.mp3'), dur=6, fo=1); one('creak', F('creak_2.mp3'), dur=4, fo=.5)
one('door_creak', F('door_creak_1.mp3'), dur=6, fo=1); one('glass', F('glass_0.mp3')); one('bodyfall', F('body_fall_2.mp3')); one('vending', F('vending_0.mp3'))
one('handle', F('handle_1.mp3'), dur=5, fo=.5); one('tape', F('tape_2.mp3'), dur=4, fo=.3); one('thunder', F('thunder_1.mp3'), dur=10, fo=2); one('laugh', F('laugh_0.mp3')); one('sub', F('sub_1.mp3'))
m = json.loads((OUT / 'manifest.json').read_text()); m.update(man); (OUT / 'manifest.json').write_text(json.dumps(m)); print(len(man), 'nuovi, totale', len(m))
