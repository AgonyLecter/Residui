# Genera il modello 3D della creatura di RESIDUI: superficie organica unica (SDF + marching cubes),
# scheletro a 15 ossa, pesi di skinning, occlusione ambientale nei colori, esportazione glTF 2.0 (JSON incorporato).
import json, base64, struct, numpy as np
from skimage.measure import marching_cubes
from scipy import sparse

B = json.load(open('tools/beast_bind.json'))
M = {k: np.array(v, dtype=np.float64).reshape(4, 4).T for k, v in B.items() if not k.endswith('_len')}
LEN = {k[:-4]: v for k, v in B.items() if k.endswith('_len')}

def tp(m, p):  # trasforma punti locali -> spazio creatura
    p = np.atleast_2d(np.asarray(p, dtype=np.float64))
    return p @ m[:3, :3].T + m[:3, 3]

def inv_tp(m, P):
    mi = np.linalg.inv(m); return P @ mi[:3, :3].T + mi[:3, 3]

# ---------- primitive SDF (P: N x 3) ----------
def sd_capsule(P, a, b, ra, rb):
    a = np.asarray(a); b = np.asarray(b); ba = b - a; L2 = ba @ ba
    t = np.clip(((P - a) @ ba) / L2, 0, 1)
    d = np.linalg.norm(P - (a + t[:, None] * ba), axis=1)
    return d - (ra + (rb - ra) * t)

def sd_ellipsoid(P, c, r):
    q = (P - c) / r; k0 = np.linalg.norm(q, axis=1); k1 = np.linalg.norm(q / r, axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)

def sd_sphere(P, c, r): return np.linalg.norm(P - c, axis=1) - r

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def smax(a, b, k): return -smin(-a, -b, k)

def noise3(P, f, seed=0.0):
    x, y, z = P[:, 0] * f, P[:, 1] * f, P[:, 2] * f
    return (np.sin(x + seed) * np.sin(y * 1.31 + seed * 2.1) * np.sin(z * .87 + seed * 3.3)
            + .5 * np.sin(x * 2.13 + y * 1.7 + seed) * np.sin(z * 2.31 - y * .7)
            + .25 * np.sin(x * 4.7 - z * 3.9 + seed * 5) * np.sin(y * 4.3))

PROF = [(.0, .02), (.11, .0), (.125, .06), (.085, .18), (.065, .28), (.09, .4), (.13, .52), (.155, .66), (.16, .8), (.14, .9), (.08, .98), (.03, 1.0)]
PY = np.array([p[1] for p in PROF]); PR = np.array([p[0] for p in PROF])
order = np.argsort(PY); PY, PR = PY[order], PR[order]

def torso(P):
    q = inv_tp(M['body'], P)
    y = q[:, 1]; r = np.interp(np.clip(y, 0, 1), PY, PR)
    rad = np.sqrt((q[:, 0] / 1.25) ** 2 + (q[:, 2] / .62) ** 2)
    d = (rad - r) * .7
    d = smax(d, -y - .01, .03); d = smax(d, y - 1.0, .03)
    # costole sotto pelle (davanti e ai lati)
    for i in range(6):
        yi = .46 + i * .08; ri = np.interp(yi, PY, PR) * .99
        ring = np.sqrt((rad - ri) ** 2 * .55 + (y - yi) ** 2) - .012
        ang = np.arctan2(q[:, 0], q[:, 2]); ring = np.where(np.abs(ang) < 1.9, ring, 1.0)
        d = smin(d, ring, .012)
    # vertebre sporgenti sulla schiena
    for i in range(14):
        yi = .03 + i * .072; ri = np.interp(yi, PY, PR)
        d = smin(d, sd_ellipsoid(q, np.array([0, yi, -ri * .62 * .97]), np.array([.022, .028, .02])), .015)
    # scapole e ventre incavato
    for s in (-1, 1):
        d = smin(d, sd_ellipsoid(q, np.array([s * .11, .8, -.075]), np.array([.08, .1, .03])), .03)
    d = smax(d, -sd_ellipsoid(q, np.array([0, .3, .07]), np.array([.07, .1, .04])), .03)
    return d

def neck(P):
    q = inv_tp(M['neck'], P)
    d = sd_capsule(q, [0, -.05, 0], [0, .36, .0], .065, .048)
    for s in (-1, 1): d = smin(d, sd_capsule(q, [s * .03, .0, .03], [s * .02, .33, .05], .016, .012), .02)
    for i in range(5): d = smin(d, sd_sphere(q, np.array([0, .03 + i * .068, -.048]), .018), .015)
    return d

def head(P):
    q = inv_tp(M['head'], P)  # spazio testa non scalato (la scala 1.45 è nella matrice)
    d = sd_ellipsoid(q, np.array([0, .03, -.17]), np.array([.15, .123, .218]))
    d = smin(d, sd_ellipsoid(q, np.array([0, .0, .04]), np.array([.105, .1, .08])), .04)  # colletto della bocca
    for s in (-1, 1):
        d = smin(d, sd_ellipsoid(q, np.array([s * .1, -.02, -.04]), np.array([.05, .05, .09])), .03)  # zigomi
    d = smin(d, sd_ellipsoid(q, np.array([0, .13, -.12]), np.array([.03, .03, .16])), .03)  # cresta
    d = smax(d, q[:, 2] - .1, .02)  # apertura della bocca
    for (x, y, z) in [(.045, .075, .13), (.085, .055, .1), (.03, .105, .07), (.105, .025, .05), (.06, .1, .02)]:
        for s in (-1, 1): d = smax(d, -sd_sphere(q, np.array([s * x, y, z]), .016), .008)
    return d * 1.45

LIMBS = {'armL': (.07, .048, .03), 'armR': (.07, .048, .03), 'legL': (.09, .058, .034), 'legR': (.09, .058, .034)}
def limb(P, n):
    ra, rb, rc = LIMBS[n]; a, b = LEN[n]
    s0 = tp(M[n + '_up'], [0, 0, 0])[0]; s1 = tp(M[n + '_up'], [0, a, 0])[0]; s2 = tp(M[n + '_lo'], [0, b, 0])[0]
    d = sd_capsule(P, s0, s1, ra, rb)
    q = inv_tp(M[n + '_up'], P)
    d = smin(d, sd_ellipsoid(q, np.array([0, a * .3, .012]), np.array([ra * 1.15, a * .28, ra * 1.0])), .03)  # muscolo
    d = smin(d, sd_capsule(P, s1, s2, rb * .9, rc), .025)
    d = smin(d, sd_sphere(P, s1, rb * 1.3), .02)  # gomito/ginocchio
    q2 = inv_tp(M[n + '_lo'], P)
    d = smin(d, sd_capsule(q2, [rb * .55, b * .1, 0], [rc * .5, b * .85, 0], .011, .008), .015)  # tendine
    d = smin(d, sd_ellipsoid(inv_tp(M[n + '_hand'], P), np.array([0, .03, 0]), np.array([rc * 1.5, .055, rc * 1.1])), .02)  # mano/piede
    d = smin(d, sd_sphere(P, s0, ra * 1.25), .03)  # spalla/anca
    return d

def sdf(P):
    d = torso(P)
    d = smin(d, neck(P), .04)
    d = smin(d, head(P), .035)
    for n in LIMBS: d = smin(d, limb(P, n), .045)
    d = d + noise3(P, 70, 1.3) * .0022 + noise3(P, 190, 4.1) * .0008
    return d

# ---------- griglia ----------
pts = [tp(M[k], [0, 0, 0])[0] for k in M]
for n in LIMBS: pts.append(tp(M[n + '_hand'], [0, .12, 0])[0])
pts.append(tp(M['head'], [0, .2, .2])[0]); pts.append(tp(M['head'], [0, .2, -.45])[0])
pts = np.array(pts); lo = pts.min(0) - .2; hi = pts.max(0) + .2
h = .015
xs = np.arange(lo[0], hi[0], h); ys = np.arange(lo[1], hi[1], h); zs = np.arange(lo[2], hi[2], h)
print('griglia', len(xs), len(ys), len(zs))
G = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
vals = np.concatenate([sdf(G[i:i + 400000]) for i in range(0, len(G), 400000)]).reshape(len(xs), len(ys), len(zs))
V, F, _, _ = marching_cubes(vals, 0.0, spacing=(h, h, h))
V = V + lo
print('vertici', len(V), 'triangoli', len(F))

# Taubin (leviga senza restringere)
n = len(V); I = np.concatenate([F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]]); J = np.concatenate([F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])
A = sparse.coo_matrix((np.ones(len(I)), (I, J)), shape=(n, n)).tocsr(); A.data[:] = 1
deg = np.asarray(A.sum(1)).ravel(); Wn = sparse.diags(1 / np.maximum(deg, 1)) @ A
for _ in range(6):
    V = V + .5 * (Wn @ V - V); V = V - .53 * (Wn @ V - V)

# normali dal gradiente SDF
e = .002
def grad(P):
    gx = sdf(P + [e, 0, 0]) - sdf(P - [e, 0, 0]); gy = sdf(P + [0, e, 0]) - sdf(P - [0, e, 0]); gz = sdf(P + [0, 0, e]) - sdf(P - [0, 0, e])
    g = np.stack([gx, gy, gz], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
N = grad(V)
# occlusione ambientale approssimata
ao = np.zeros(len(V))
for dd in (.015, .035, .07):
    ao += np.clip(sdf(V + N * dd) / dd, 0, 1)
ao = (ao / 3) ** .8
col = np.stack([.55 + .45 * ao, .5 + .5 * ao, .5 + .5 * ao], 1) * ao[:, None] ** .5

# ---------- ossa e pesi ----------
BONES = ['body', 'neck', 'head'] + [f'{n}_{p}' for n in LIMBS for p in ('up', 'lo', 'hand')]
def seg(b):
    m = M[b]
    if b == 'body': return tp(m, [0, 0, 0])[0], tp(m, [0, .95, 0])[0], .14
    if b == 'neck': return tp(m, [0, -.02, 0])[0], tp(m, [0, .33, 0])[0], .055
    if b == 'head': return tp(m, [0, .03, -.3])[0], tp(m, [0, 0, .08])[0], .16
    n, p = b.split('_'); a, bb = LEN[n]; ra, rb, rc = LIMBS[n]
    if p == 'up': return tp(m, [0, 0, 0])[0], tp(m, [0, a, 0])[0], ra
    if p == 'lo': return tp(m, [0, 0, 0])[0], tp(m, [0, bb, 0])[0], rb
    return tp(m, [0, 0, 0])[0], tp(m, [0, .1, 0])[0], rc
D = np.zeros((len(V), len(BONES)))
for i, b in enumerate(BONES):
    a, c, r = seg(b); ba = c - a; t = np.clip(((V - a) @ ba) / (ba @ ba), 0, 1)
    D[:, i] = np.linalg.norm(V - (a + t[:, None] * ba), axis=1) - r
dmin = D.min(1, keepdims=True); Wt = np.exp(-(D - dmin) / .03)
idx = np.argsort(-Wt, 1)[:, :4]; w4 = np.take_along_axis(Wt, idx, 1); w4[w4 < .02] = 0; w4 /= w4.sum(1, keepdims=True)

# UV: proiezione cilindrica sull'osso dominante (continua sul corpo, sufficiente per la texture di pelle)
dom = idx[:, 0]; uv = np.zeros((len(V), 2))
for i, b in enumerate(BONES):
    s = dom == i
    if not s.any(): continue
    q = inv_tp(M[b], V[s]); uv[s, 0] = (np.arctan2(q[:, 0], q[:, 2]) / (2 * np.pi) + .5) * (2 if b in ('body', 'head') else 1)
    uv[s, 1] = q[:, 1] * 1.4

# ---------- glTF ----------
F = F[:, [0, 2, 1]] if np.mean(np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), N[F[:, 0]])) < 0 else F
buf = bytearray(); views = []; accs = []
def add(arr, comp, typ, target=None, minmax=False, norm=False):
    arr = np.ascontiguousarray(arr); off = len(buf); buf.extend(arr.tobytes())
    while len(buf) % 4: buf.append(0)
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes}
    if target: v['target'] = target
    views.append(v); a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': int(arr.shape[0]), 'type': typ}
    if norm: a['normalized'] = True
    if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
aP = add(V.astype(np.float32), 5126, 'VEC3', 34962, True)
aN = add(N.astype(np.float32), 5126, 'VEC3', 34962)
aT = add(uv.astype(np.float32), 5126, 'VEC2', 34962)
aC = add((np.clip(col, 0, 1) * 255).astype(np.uint8).repeat(1, 0), 5121, 'VEC3', 34962, norm=True)
aJ = add(idx.astype(np.uint8), 5121, 'VEC4', 34962)
aW = add(w4.astype(np.float32), 5126, 'VEC4', 34962)
aI = add(F.astype(np.uint16 if len(V) < 65535 else np.uint32).ravel(), 5123 if len(V) < 65535 else 5125, 'SCALAR', 34963)
nodes = []
for b in BONES:
    m = M[b]; sc = np.linalg.norm(m[:3, :3], axis=0); R = m[:3, :3] / sc
    tr = np.trace(R)
    if tr > 0:
        S = np.sqrt(tr + 1) * 2; qw = .25 * S; qx = (R[2, 1] - R[1, 2]) / S; qy = (R[0, 2] - R[2, 0]) / S; qz = (R[1, 0] - R[0, 1]) / S
    else:
        i = np.argmax(np.diag(R))
        if i == 0: S = np.sqrt(1 + R[0, 0] - R[1, 1] - R[2, 2]) * 2; qw = (R[2, 1] - R[1, 2]) / S; qx = .25 * S; qy = (R[0, 1] + R[1, 0]) / S; qz = (R[0, 2] + R[2, 0]) / S
        elif i == 1: S = np.sqrt(1 + R[1, 1] - R[0, 0] - R[2, 2]) * 2; qw = (R[0, 2] - R[2, 0]) / S; qx = (R[0, 1] + R[1, 0]) / S; qy = .25 * S; qz = (R[1, 2] + R[2, 1]) / S
        else: S = np.sqrt(1 + R[2, 2] - R[0, 0] - R[1, 1]) * 2; qw = (R[1, 0] - R[0, 1]) / S; qx = (R[0, 2] + R[2, 0]) / S; qy = (R[1, 2] + R[2, 1]) / S; qz = .25 * S
    nodes.append({'name': b, 'translation': m[:3, 3].tolist(), 'rotation': [float(qx), float(qy), float(qz), float(qw)], 'scale': sc.tolist()})
ibm = np.stack([np.linalg.inv(M[b]).T.ravel() for b in BONES]).astype(np.float32)
aIB = add(ibm, 5126, 'MAT4')
nodes.append({'name': 'creature', 'mesh': 0, 'skin': 0})
nodes.append({'name': 'Armature', 'children': list(range(len(BONES)))})
gl = {'asset': {'version': '2.0', 'generator': 'RESIDUI gen_beast.py (AgonyApp)'},
      'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1, len(nodes) - 2]}], 'nodes': nodes,
      'meshes': [{'name': 'creature', 'primitives': [{'attributes': {'POSITION': aP, 'NORMAL': aN, 'TEXCOORD_0': aT, 'COLOR_0': aC, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}, 'indices': aI, 'material': 0}]}],
      'materials': [{'name': 'pelle', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': .35}}],
      'skins': [{'joints': list(range(len(BONES))), 'inverseBindMatrices': aIB, 'skeleton': len(nodes) - 1}],
      'accessors': accs, 'bufferViews': views,
      'buffers': [{'byteLength': len(buf), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()}]}
json.dump(gl, open('www/models/creature.json', 'w'), separators=(',', ':'))
print('ok', len(buf) // 1024, 'KB')
