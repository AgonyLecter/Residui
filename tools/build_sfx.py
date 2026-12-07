"""Prepara i suoni di RESIDUI: mono, ritagliati, normalizzati, mp3 96k + manifest con fette (passi, tasti)."""
import subprocess, json, numpy as np, pathlib, sys
C = pathlib.Path('tools/sfxcand'); O = pathlib.Path('tools/oga'); OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'www/sfx'); OUT.mkdir(parents=True, exist_ok=True)
SR = 44100
def load(p):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def save(name, x):
    x = x / (np.abs(x).max() + 1e-9) * .89
    tmp = OUT / (name + '.raw'); tmp.write_bytes(x.astype(np.float32).tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', str(tmp), '-b:a', '96k', str(OUT / (name + '.mp3'))]); tmp.unlink()
def trim(x, th=.02, pad=.03):
    a = np.abs(x); m = a.max() + 1e-9; idx = np.where(a > th * m)[0]
    if not len(idx): return x
    s = max(0, idx[0] - int(pad * SR)); e = min(len(x), idx[-1] + int(pad * SR)); return x[s:e]
def fade(x, fi=.005, fo=.05):
    x = x.copy(); n = int(fi * SR); x[:n] *= np.linspace(0, 1, n); n = int(fo * SR); x[-n:] *= np.linspace(1, 0, n); return x
def loopify(x, xf=1.0):
    n = int(xf * SR); a = x[:n]; b = x[-n:]; t = np.linspace(0, 1, n)
    y = x[n:-n].copy() if len(x) > 3 * n else x.copy()
    y[-n:] = y[-n:] * (1 - t) + a * t if len(x) > 3 * n else y[-n:]
    return y
def onsets(x, min_gap=.18, th=.25):
    hop = 256; e = np.sqrt(np.convolve(x * x, np.ones(hop) / hop, 'same'))[::hop]; e = e / (e.max() + 1e-9)
    d = np.maximum(0, np.diff(e, prepend=0)); peaks = []; last = -1e9
    for i in range(1, len(d) - 1):
        if d[i] > th * d.max() and d[i] >= d[i - 1] and d[i] >= d[i + 1] and (i - last) * hop / SR > min_gap:
            peaks.append(i * hop / SR); last = i
    return peaks
man = {}
def one(name, src, start=0, dur=None, th=.02, fo=.08, loop=False, slices=None):
    x = load(src)
    x = x[int(start * SR):] if start else x
    if dur: x = x[:int(dur * SR)]
    if not loop: x = trim(x, th)
    x = loopify(x) if loop else fade(x, fo=fo)
    ent = {'f': name + '.mp3'}
    if slices:
        ps = onsets(x, *slices); ps = [p - .015 for p in ps]
        ent['s'] = [[round(max(0, p), 3), round(min(.6, (ps[i + 1] if i + 1 < len(ps) else len(x) / SR) - p - .01), 3)] for i, p in enumerate(ps)]
    save(name, x); man[name] = ent
F = lambda n: C / n
one('scr_m1', F('scream_m_2.mp3')); one('scr_m2', F('scream_m_0.mp3')); one('scr_attack', F('scream_m_1.mp3'))
one('scr_f1', F('scream_f_0.mp3')); one('scr_f2', F('scream_f_2.mp3')); one('scr_f3', O / 'screams.ogg'); one('scr_f4', O / 'female_scream_1.ogg')
one('scr_far1', F('scream_far_0.mp3')); one('scr_far2', F('scream_far_1.mp3'))
one('bang1', F('metal_bang_0.mp3')); one('bang2', F('metal_bang_1.mp3')); one('bang3', F('metal_bang_2.mp3')); one('slam', F('slam_0.mp3'))
one('crunch1', F('crunch_0.mp3')); one('crunch2', F('crunch_2.mp3')); one('gore1', F('gore_0.mp3')); one('bite', F('tear_0.mp3'))
for i in (1, 2, 3): one(f'eat{i}', O / '80-CC0-creature-SFX_0' / f'eat_0{i}.mp3')
one('squelch', F('squelch_0.mp3'), dur=6)
one('roar1', F('roar_0.mp3')); one('roar2', O / '80-CC0-creature-SFX_0' / 'roar_01.mp3'); one('roar3', O / '80-CC0-creature-SFX_0' / 'roar_03.mp3')
one('screech1', F('screech_0.mp3')); one('screech2', F('screech_1.mp3')); one('screech3', F('screech_2.mp3'))
one('growl1', F('growl_0.mp3')); one('growl2', F('growl_2.mp3')); one('clicks', F('clicks_2.mp3')); one('breath', F('breath_1.mp3'))
for i in (1, 3, 5): one(f'mon{i}', O / '80-CC0-creature-SFX_0' / f'monster_0{i}.mp3')
one('amb_hum', F('hum_1.mp3'), loop=True); one('drone', F('drone_1.mp3'), loop=True); one('vent', F('vent_1.mp3'), loop=True)
one('rain', O / 'water-splash-slime-sfx' / 'loop_rain.mp3', loop=True)
one('mop', F('mop_1.mp3'), loop=True); one('bucket', F('bucket_2.mp3'), dur=5); one('splash', O / 'water-splash-slime-sfx' / 'splash_03.mp3'); one('slime', O / 'water-splash-slime-sfx' / 'slime_04.mp3')
one('steps_tile', F('steps_tile_2.mp3'), slices=(.2, .3)); one('steps_carpet', F('steps_carpet_0.mp3'), slices=(.2, .3))
one('typing', F('keyboard_1.mp3'), dur=10, slices=(.07, .3))
one('door_motor', F('door_motor_1.mp3'), dur=3.5, fo=.6); one('klaxon', F('klaxon_0.mp3')); one('breaker', F('breaker_1.mp3')); one('power_down', F('power_down_2.mp3'))
one('buzzer_unlock', F('buzz_door_1.mp3')); one('phone', F('phone_ring_1.mp3')); one('heart', F('heartbeat_2.mp3'), slices=(.3, .3))
one('hatch', F('hatch_0.mp3')); one('stinger1', F('stinger_0.mp3')); one('stinger2', F('stinger_1.mp3')); one('drip', F('drip_1.mp3'), dur=8)
one('flicker', F('flicker_0.mp3')); one('drag', F('body_drag_1.mp3')); one('ding', F('elevator_0.mp3'))
one('punch_a', O / 'sfx_breaking_and_falling' / 'bfh1_metal_hit_03.mp3'); one('punch_b', O / '100-CC0-SFX_0' / 'switch_01.mp3'); one('door_close', O / '100-CC0-SFX_0' / 'door_close_02.mp3')
one('metal_hit', O / 'sfx_breaking_and_falling' / 'bfh1_metal_hit_01.mp3'); one('paper', O / '100-CC0-SFX_0' / 'paper_02.mp3')
(OUT / 'manifest.json').write_text(json.dumps(man))
print(len(man), 'suoni', sum(len(v.get('s', [])) for v in man.values()), 'fette')
