"""Monta Marcus: corpo MakeHuman (CC0) + roupas CC0 + animações Quaternius (CC0) -> GLB.

Uso: python marcus.py PASTA_FONTES SAIDA.glb
As fontes não ficam no repositório; ver tools/README.md.
"""
import io, json, re, struct, sys
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
SYS = f'{SRC}/packs/makehuman_system_assets'
UAL = f'{SRC}/ual/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb'

# ---------- leitura ----------
def read_obj(path):
    v, vt, faces, groups, g = [], [], [], [], ''
    for l in open(path, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            c = [x.split('/') for x in p[1:]]
            faces.append([(int(a[0]) - 1, int(a[1]) - 1 if len(a) > 1 and a[1] else 0) for a in c]); groups.append(g)
    return np.array(v), np.array(vt or [[0, 0]]), faces, groups

base, base_uv, base_faces, base_groups = read_obj(f'{SRC}/mh/3dobjs/base.obj')

def add(name, w):
    for l in open(f'{SRC}/mh/targets/{name}.target'):
        if l[0] == '#' or not l.strip(): continue
        i, x, y, z = l.split(); base[int(i)] += w * np.array([float(x), float(y), float(z)])

OLD = (36 - 25) / (90 - 25); AGE = {'young': 1 - OLD, 'old': OLD}
MUS = {'averagemuscle': .45, 'maxmuscle': .55}; WEI = {'averageweight': .86, 'maxweight': .14}
for a, wa in AGE.items():
    add(f'macrodetails/african-male-{a}', wa * .8); add(f'macrodetails/caucasian-male-{a}', wa * .2)
    for m, wm in MUS.items():
        for k, wk in WEI.items():
            add(f'macrodetails/universal-male-{a}-{m}-{k}', wa * wm * wk)
            add(f'macrodetails/proportions/male-{a}-{m}-{k}-idealproportions', wa * wm * wk * .55)
            add(f'macrodetails/height/male-{a}-{m}-{k}-maxheight', wa * wm * wk * .078)
import os
for t, w in {'head/head-square': .35, 'chin/chin-width-incr': .25, 'eyebrows/eyebrows-trans-down': .3,
             'eyes/l-eye-bag-incr': .35, 'eyes/r-eye-bag-incr': .35, 'cheek/l-cheek-bones-incr': .3, 'cheek/r-cheek-bones-incr': .3,
             'torso/torso-vshape-incr': .2, 'neck/neck-scale-horiz-incr': .3}.items():
    if os.path.exists(f'{SRC}/mh/targets/{t}.target'): add(t, w)
    else: print('sem', t)

def fit(path):
    """Ajusta uma peça ao corpo; devolve posições, referências para herdar pesos e vértices de pele a esconder."""
    d = os.path.dirname(path); scale = [1, 1, 1]; ref = []; mode = None; hide = set(); obj = None
    for l in open(path, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p or p[0][0] == '#': continue
        if p[0] == 'obj_file': obj = p[1]
        elif p[0] in ('x_scale', 'y_scale', 'z_scale'):
            k = 'xyz'.index(p[0][0]); scale[k] = abs(base[int(p[1])][k] - base[int(p[2])][k]) / float(p[3])
        elif p[0] == 'verts': mode = 'v'
        elif p[0] == 'delete_verts': mode = 'd'; p = p[1:]
        elif mode == 'v' and re.match(r'^\d+$', p[0]):
            if len(p) == 1: ref.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            elif len(p) >= 9: ref.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]]))
            continue
        elif not re.match(r'^[\d-]', p[0]): mode = None
        if mode == 'd':
            t = ' '.join(p).replace(' - ', '-')
            for r in t.split():
                a, *b = r.split('-')
                if a.isdigit(): hide.update(range(int(a), int(b[0] if b else a) + 1))
    I = np.array([r[0] for r in ref]); W = np.array([r[1] for r in ref]); O = np.array([r[2] for r in ref]) * scale
    pos = (base[I] * W[..., None]).sum(1) + O
    return f'{d}/{obj}', pos, I, W, hide

# ---------- esqueleto da biblioteca de animações ----------
raw = open(UAL, 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + jl]); BIN = raw[28 + jl:]
def acc(i):
    a = G['accessors'][i]; bv = G['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; dt = {5126: 'f4', 5123: 'u2', 5121: 'u1'}[a['componentType']]
    o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(BIN, dt, a['count'] * n, o).reshape(-1, n).astype(float)
N = G['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def qm(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0)
    return np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1).reshape(np.shape(x) + (3, 3))
def mq(m):
    m = np.asarray(m); t = np.trace(m, axis1=-2, axis2=-1); out = np.zeros(m.shape[:-2] + (4,))
    for ix in np.ndindex(t.shape):
        a = m[ix]; k = np.array([a[0,0]-a[1,1]-a[2,2], a[1,1]-a[0,0]-a[2,2], a[2,2]-a[0,0]-a[1,1], t[ix]]); i = int(k.argmax()); s = np.sqrt(max(k[i] + 1, 1e-9)) * 2
        out[ix] = [(s/4, (a[0,1]+a[1,0])/s, (a[0,2]+a[2,0])/s, (a[2,1]-a[1,2])/s), ((a[0,1]+a[1,0])/s, s/4, (a[1,2]+a[2,1])/s, (a[0,2]-a[2,0])/s),
                   ((a[0,2]+a[2,0])/s, (a[1,2]+a[2,1])/s, s/4, (a[1,0]-a[0,1])/s), ((a[2,1]-a[1,2])/s, (a[0,2]-a[2,0])/s, (a[1,0]-a[0,1])/s, s/4)][i]
    return out
order = []
def walk(i): order.append(i); [walk(c) for c in N[i].get('children', [])]
walk(next(i for i, n in enumerate(N) if n['name'] == 'root'))
def glob(R, T):
    WR, WT = {}, {}
    for i in order:
        p = par.get(i)
        if p in WR: WR[i] = WR[p] @ R[i]; WT[i] = WT[p] + (WR[p] @ T[i][..., None])[..., 0]
        else: WR[i] = R[i]; WT[i] = T[i]
    return WR, WT
rR = {i: qm(np.array(N[i].get('rotation', [0, 0, 0, 1]), float)) for i in order}; rT = {i: np.array(N[i].get('translation', [0, 0, 0]), float) for i in order}
SR, ST = glob(rR, rT)
bones = [i for i in order if N[i]['name'].startswith('DEF')]; name = {i: N[i]['name'][4:] for i in bones}; idx = {name[i]: k for k, i in enumerate(bones)}
print('frente da fonte (pé->dedo):', (ST[bones[idx['toe.L']]] - ST[bones[idx['foot.L']]]).round(3))

# ---------- juntas de Marcus ----------
SK = json.load(open(f'{SRC}/mh/rigs/default.mhskel'))
def joint(b, end='head'): return base[SK['joints'][SK['bones'][b][end]]].mean(0)
F = {'thumb': 1, 'f_index': 2, 'f_middle': 3, 'f_ring': 4, 'f_pinky': 5}
def mh_head(n):
    if '.' in n and n[-1] in 'LR':
        s = n[-1]; b = n[:-2]
        m = {'shoulder': 'clavicle', 'upper_arm': 'upperarm01', 'forearm': 'lowerarm01', 'hand': 'wrist', 'thigh': 'upperleg01', 'shin': 'lowerleg01', 'foot': 'foot', 'toe': 'toe1-1'}
        if b in m: return f'{m[b]}.{s}'
        f, k = b.split('.'); return f'finger{F[f]}-{int(k)}.{s}'
    return {'hips': 'spine05', 'spine.001': 'spine04', 'spine.002': 'spine03', 'spine.003': 'spine02', 'neck': 'neck01', 'head': 'head'}[n]
J = np.array([joint(mh_head(name[i])) for i in bones])
for s in 'LR':
    t = np.mean([joint(f'toe{k}-1.{s}') for k in range(1, 6)], 0); J[idx[f'toe.{s}']] = t
body_used = sorted({v for f, g in zip(base_faces, base_groups) if g == 'body' for v, _ in f})
ymin = base[body_used][:, 1].min(); ORIG = np.array([0, ymin, J[idx['hips']][2] * 0])
def tom(p): return (p - ORIG) * .1
J = tom(J); print('altura', tom(base[body_used])[:, 1].max().round(3))

# ---------- pesos ----------
def bone_for(b):
    while True:
        s = b[-1] if b[-2:] in ('.L', '.R') else ''; r = b[:-2] if s else b
        for k, t in (('clavicle', 'shoulder'), ('shoulder', 'shoulder'), ('upperarm', 'upper_arm'), ('lowerarm', 'forearm'), ('wrist', 'hand'), ('metacarpal', 'hand'),
                     ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'toe')):
            if r.startswith(k): return idx[f'{t}.{s}']
        if r.startswith('finger'):
            f, k = r[6:].split('-'); return idx[f"{[n for n, v in F.items() if v == int(f)][0]}.0{k}.{s}"]
        if r in ('root', 'pelvis', 'spine05'): return idx['hips']
        if r == 'spine04': return idx['spine.001']
        if r == 'spine03': return idx['spine.002']
        if r in ('spine02', 'spine01', 'breast'): return idx['spine.003']
        if r.startswith('neck'): return idx['neck']
        if r == 'head': return idx['head']
        b = SK['bones'][b]['parent']
BW = np.zeros((len(base), len(bones)))
for b, l in json.load(open(f'{SRC}/mh/rigs/default_weights.mhw'))['weights'].items():
    k = bone_for(b)
    for v, w in l: BW[v, k] += w
# Vértices auxiliares sem peso herdam do vizinho mais próximo da pele.
bu = np.array(body_used); empty = np.where(BW.sum(1) < 1e-4)[0]
for v in empty: BW[v] = BW[bu[((base[bu] - base[v]) ** 2).sum(1).argmin()]]
BW /= BW.sum(1, keepdims=True)

# ---------- peças ----------
parts = []
def build(nm, pos, uv, faces, W, img):
    m, V, UV, WW, tri = {}, [], [], [], []
    for f in faces:
        ids = []
        for v, t in f:
            if (v, t) not in m: m[v, t] = len(V); V.append(pos[v]); UV.append(uv[t]); WW.append(W[v])
            ids.append(m[v, t])
        for k in range(1, len(ids) - 1): tri.append([ids[0], ids[k], ids[k + 1]])
    V = np.array(V); tri = np.array(tri); nrm = np.zeros_like(pos)
    for f in faces:
        a = [x[0] for x in f]; n = np.cross(pos[a[1]] - pos[a[0]], pos[a[2]] - pos[a[0]])
        if len(a) > 3: n = n + np.cross(pos[a[2]] - pos[a[0]], pos[a[3]] - pos[a[0]])
        for v in a: nrm[v] += n
    nv = np.array([nrm[k[0]] for k in m]); nv /= np.linalg.norm(nv, axis=1, keepdims=True) + 1e-12
    UV = np.array(UV); UV[:, 1] = 1 - UV[:, 1]
    parts.append(dict(name=nm, V=V, N=nv, UV=UV, W=np.array(WW), T=tri, img=img)); print(nm, len(V), 'vértices', len(tri), 'triângulos')

def inherit(I, W): 
    w = np.clip((BW[I] * W[..., None]).sum(1), 0, None); return w / w.sum(1, keepdims=True)
hide = set()
def cloth(nm, path, keep=None, img=None, lift=0):
    o, pos, I, W, h = fit(path); hide.update(h)
    _, uv, faces, _ = read_obj(o); p = tom(pos)
    if keep: faces = [f for f in faces if keep(p[[x[0] for x in f]].mean(0))]
    build(nm, p, uv, faces, inherit(I, W), img); return p

suit = Image.open(f'{SYS}/clothes/male_casualsuit05/male_casualsuit05_diffuse.png').convert('RGB')
a = np.asarray(suit).astype(float) / 255; H = a.shape[0]; yy, xx = np.mgrid[0:H, 0:H] / H
lum = (a @ [.3, .59, .11])[..., None]
red = np.zeros((H, H), bool)
for x0, y0, x1, y1 in ((0, .12, .16, .22), (.58, 0, .695, .305), (.835, .25, .96, .555), (.61, .555, .8, .63)): red |= (xx > x0) & (xx < x1) & (yy > y0) & (yy < y1)
jeans = (yy > .55) & (xx < .6); jacket = ~red & ~jeans
out = a.copy()
rng = np.random.default_rng(4); noise = rng.normal(0, .012, (H, H, 1))
out[jacket] = (np.clip(lum / .27, 0, 1.6) ** 1.25 * np.array([.40, .335, .225]) + noise)[jacket]        # cáqui gasto
out[red] = (np.array([.105, .115, .125]) + noise * .8 + (((yy * 420) % 1 < .5) * .012)[..., None])[red]   # malha grafite canelada
out[jeans] = (lum ** 1.35 * np.array([.50, .60, .74]) * .82 + noise * .5)[jeans]                          # jeans escuro
tag = (xx > .37) & (xx < .44) & (yy > .568) & (yy < .592); out[tag] = np.array([.09, .115, .15])
suit = Image.fromarray((np.clip(out, 0, 1) * 255).astype('u1'))

cloth('roupa', f'{SYS}/clothes/male_casualsuit05/male_casualsuit05.mhclo', img='suit')
boots = Image.open(f'{SRC}/packs/shoes01/clothes/toigo_ankle_boots_male/BootsAnkleM.png').convert('RGB')
boots = Image.fromarray((np.asarray(boots) * np.array([.62, .55, .5])).astype('u1'))
bootY = cloth('botas', f'{SRC}/packs/shoes01/clothes/toigo_ankle_boots_male/toigo_ankle_boots_male.mhclo', img='boots')

# Pele: só cabeça, pescoço e mãos. O resto do corpo não é exportado.
P = tom(base); neck = J[idx['neck']][1] - .075; wrist = abs(J[idx['hand.L']][0]) - .05
skinf = [f for f, g in zip(base_faces, base_groups) if g == 'body' and (P[[x[0] for x in f]][:, 1].min() > neck and abs(P[[x[0] for x in f]][:, 0]).max() < .2 or abs(P[[x[0] for x in f]][:, 0]).min() > wrist)]
skin = Image.open(f'{SYS}/skins/middleage_african_male/middleage_darkskinned_male_diffuse.png').convert('RGB')
S = skin.size[0]; crops = {'head': (1300, 360, 2048, 1755), 'handR': (730, 1630, 1150, 2048), 'handL': (1155, 1630, 1575, 2048)}
atlas = Image.new('RGB', (1024, 1024), (95, 62, 45)); place = {'head': (0, 0, 549, 1024), 'handR': (556, 0, 976, 418), 'handL': (556, 430, 976, 848)}
for k, c in crops.items(): x0, y0, x1, y1 = place[k]; atlas.paste(skin.crop(c).resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
atlas.paste(skin.getpixel((1200, 300)), (980, 0, 1024, 1024))
uv2, sf = [], []
for f in skinf:
    c = np.array([base_uv[t] for _, t in f]); px = c.mean(0) * [S, -S] + [0, S]
    k = next((k for k, r in crops.items() if r[0] <= px[0] <= r[2] and r[1] <= px[1] <= r[3]), None)
    nf = []
    for (v, t) in f:
        x, y = base_uv[t][0] * S, (1 - base_uv[t][1]) * S
        if k: r, q = crops[k], place[k]; x = q[0] + (min(max(x, r[0]), r[2]) - r[0]) / (r[2] - r[0]) * (q[2] - q[0]); y = q[1] + (min(max(y, r[1]), r[3]) - r[1]) / (r[3] - r[1]) * (q[3] - q[1])
        else: x, y = 1002, 512
        uv2.append([x / 1024, 1 - y / 1024]); nf.append((v, len(uv2) - 1))
    sf.append(nf)
# une UVs repetidos para não multiplicar vértices
uq, inv = np.unique(np.round(np.array(uv2), 5), axis=0, return_inverse=True); inv = inv.reshape(-1); sf = [[(v, inv[t]) for v, t in f] for f in sf]
build('pele', P, uq, sf, BW, 'skin')
eye = Image.open(f'{SYS}/eyes/materials/brown_eye.png').convert('RGB').resize((256, 256), Image.LANCZOS)
cloth('olhos', f'{SYS}/eyes/low-poly/low-poly.mhclo', img='eye')
import glob as gl
brow = Image.open(f'{SYS}/eyebrows/eyebrow001/eyebrow001.png').convert('RGBA'); ba = np.asarray(brow).copy(); ba[..., :3] = (18, 13, 10); brow = Image.fromarray(ba).resize((256, 256), Image.LANCZOS)
cloth('sobrancelhas', f'{SYS}/eyebrows/eyebrow001/eyebrow001.mhclo', img='brow')

# ---------- animações: rotações de mundo da fonte aplicadas às juntas de Marcus ----------
CH = {}
for k, i in enumerate(bones): 
    c = [x for x in N[i].get('children', []) if x in name]; CH[k] = c
def main_child(i):
    n = name[i]; t = {'hips': 'spine.001', 'spine.003': 'neck', 'hand.L': 'f_middle.01.L', 'hand.R': 'f_middle.01.R', 'shoulder.L': 'upper_arm.L', 'shoulder.R': 'upper_arm.R'}.get(n)
    if t: return bones[idx[t]]
    c = CH[idx[n]]; return c[0] if c else None
def swing(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
A = {}
for i in bones:
    n = name[i]; c = main_child(i)
    # tronco, pés e cabeça mantêm a própria forma; membros se alinham à pose de repouso da fonte
    if c is None or n in ('hips', 'spine.001', 'spine.002', 'spine.003', 'neck', 'head') or n.startswith(('foot', 'toe', 'shoulder')): A[i] = A[par[i]] if c is None and n not in ('head',) and not n.startswith('toe') else np.eye(3)
    else: A[i] = swing(J[idx[name[c]]] - J[idx[n]], ST[c] - ST[i])
hipscale = J[idx['hips']][1] / ST[bones[idx['hips']]][1]; legs = (J[idx['thigh.L']][1] - J[idx['foot.L']][1]) / (ST[bones[idx['thigh.L']]][1] - ST[bones[idx['foot.L']]][1])
print('escala pernas', round(legs, 3))
CLIPS = {'Idle_Loop': 'parado', 'Walk_Loop': 'andar', 'Jog_Fwd_Loop': 'trotar', 'Sprint_Loop': 'correr', 'Crouch_Idle_Loop': 'agachado', 'Crouch_Fwd_Loop': 'agachado_andar',
         'Driving_Loop': 'dirigir', 'Sitting_Enter': 'sentar', 'Sitting_Exit': 'levantar', 'Interact': 'interagir', 'Jump_Start': 'pular', 'Jump_Loop': 'no_ar', 'Jump_Land': 'pousar'}
def rot(ax, deg):
    a = np.radians(deg) / 2; v = np.zeros(4); v['xyz'.index(ax)] = np.sin(a); v[3] = np.cos(a); return qm(v)
# Postura própria de Marcus: base mais estreita, braços junto ao corpo, mãos soltas.
SOFT = {'parado': (8, 7, .6), 'andar': (1.5, 6, .55), 'trotar': (0, 5, .25), 'interagir': (6, 0, .3), 'agachado': (0, 0, .4), 'agachado_andar': (0, 0, .4)}
def soften(clip, out):
    if clip in ('trotar', 'correr'):  # corrida menos inclinada
        lean = 16 if clip == 'trotar' else 8; deg = {'spine.001': .35, 'spine.002': .7}
        for i in bones:
            n = name[i]
            if n == 'hips' or n.startswith(('thigh', 'shin', 'foot', 'toe')): continue
            k = .55 if n == 'head' else 1; out[i] = rot('x', -lean * deg.get(n, k)) @ out[i]
    if clip not in SOFT: return
    leg, arm, hand = SOFT[clip]
    for s, k in (('L', 1), ('R', -1)):
        for b in ('thigh', 'shin'): i = bones[idx[f'{b}.{s}']]; out[i] = rot('z', -k * leg) @ out[i]
        chain = [b for b in bones if name[b].endswith('.' + s) and name[b].split('.')[0] in ('upper_arm', 'forearm', 'hand', 'thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky')]
        for i in chain: out[i] = rot('z', -k * arm) @ out[i]
        h = out[bones[idx[f'hand.{s}']]]; hA = A[bones[idx[f'hand.{s}']]]
        for i in chain:
            if name[i][0] in 'tf' and name[i][:2] in ('th', 'f_'):
                q = mq(np.swapaxes(h, 1, 2) @ out[i]); r = mq((hA.T @ A[i])[None])[0]
                sg = np.sign(q @ r)[:, None]; q = q * (1 - hand) + r * sg * hand; q /= np.linalg.norm(q, axis=1, keepdims=True); out[i] = h @ qm(q)
bvs, accs, blob = [], [], bytearray()
def put(arr, typ, target=None, norm=False, mm=False):
    arr = np.ascontiguousarray(arr)
    while len(blob) % 4: blob.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes, **({'target': target} if target else {})}); blob.extend(arr.tobytes())
    ct = {'float32': 5126, 'uint16': 5123, 'uint8': 5121, 'int16': 5122, 'uint32': 5125}[arr.dtype.name]
    a = {'bufferView': len(bvs) - 1, 'componentType': ct, 'count': len(arr), 'type': typ}
    if norm: a['normalized'] = True
    if mm: a['min'] = np.atleast_1d(arr.min(0)).tolist(); a['max'] = np.atleast_1d(arr.max(0)).tolist()
    accs.append(a); return len(accs) - 1
anims, info = [], {}
for an in G['animations']:
    if an['name'] not in CLIPS: continue
    ch = {(c['target']['node'], c['target']['path']): an['samplers'][c['sampler']] for c in an['channels']}
    end = max(G['accessors'][s['input']]['max'][0] for s in ch.values()); n = max(2, int(round(end * 30)) + 1); tt = np.linspace(0, end, n)
    R, T = {}, {}
    for i in order:
        if (i, 'rotation') in ch:
            s = ch[i, 'rotation']; t = acc(s['input'])[:, 0]; q = acc(s['output'])
            if G['accessors'][s['output']]['componentType'] == 5122: q /= 32767
            for k in range(1, len(q)):
                if q[k] @ q[k - 1] < 0: q[k] *= -1
            q = np.stack([np.interp(tt, t, q[:, k]) for k in range(4)], 1); q /= np.linalg.norm(q, axis=1, keepdims=True); R[i] = qm(q)
        else: R[i] = np.broadcast_to(rR[i], (n, 3, 3))
        if (i, 'translation') in ch: s = ch[i, 'translation']; t = acc(s['input'])[:, 0]; p = acc(s['output']); T[i] = np.stack([np.interp(tt, t, p[:, k]) for k in range(3)], 1)
        else: T[i] = np.broadcast_to(rT[i], (n, 3))
    GR, GT = glob(R, T); out = {i: GR[i] @ SR[i].T @ A[i] for i in bones}
    soften(CLIPS[an['name']], out)
    ti = put(tt.astype('f4'), 'SCALAR', mm=True); sam, cha = [], []
    hip = bones[idx['hips']]; hp = J[idx['hips']] + (GT[hip] - ST[hip]) * legs
    sam.append({'input': ti, 'output': put(hp.astype('f4'), 'VEC3')}); cha.append({'sampler': 0, 'target': {'node': idx['hips'], 'path': 'translation'}})
    W_ = {}; pos = {}
    for i in bones:
        p = par[i]; L = np.swapaxes(out[p], 1, 2) @ out[i] if p in out else out[i]
        pos[i] = hp if i == hip else pos[p] + (out[p] @ (J[idx[name[i]]] - J[idx[name[p]]]))
        q = mq(L)
        for k in range(1, n):
            if q[k] @ q[k - 1] < 0: q[k] *= -1
        if np.abs(q - q[0]).max() < 1e-4: qq = q[[0, 0]]; tin = put(np.array([0, end], 'f4'), 'SCALAR', mm=True) if 'still' not in W_ else W_['still']; W_['still'] = tin
        else: qq = q; tin = ti
        sam.append({'input': tin, 'output': put(np.round(qq * 32767).astype('i2'), 'VEC4', norm=True)}); cha.append({'sampler': len(sam) - 1, 'target': {'node': idx[name[i]], 'path': 'rotation'}})
    # velocidade natural: quanto o pé apoiado recua por segundo
    sp = []
    for s in 'LR':
        f = pos[bones[idx[f'toe.{s}']]]; d = np.gradient(f, tt, axis=0); low = f[:, 1] < f[:, 1].min() + .025; sp.append(np.median(-d[low, 2]) if low.any() else 0)
    info[CLIPS[an['name']]] = {'duracao': round(end, 3), 'velocidade': round(float(np.mean(sp)), 3)}
    anims.append({'name': CLIPS[an['name']], 'samplers': sam, 'channels': cha})
print(json.dumps(info, ensure_ascii=False))

# ---------- gravação ----------
nodes = [{'name': name[i], 'translation': (J[k] - (J[idx[name[par[i]]]] if par[i] in name else 0)).tolist(), **({'children': [idx[name[c]] for c in CH[k]]} if CH[k] else {})} for k, i in enumerate(bones)]
ibm = np.tile(np.eye(4), (len(bones), 1, 1)); ibm[:, 3, :3] = -J
skn = {'joints': list(range(len(bones))), 'inverseBindMatrices': put(ibm.reshape(-1, 16).astype('f4'), 'MAT4'), 'skeleton': idx['hips']}
def enc(im, fmt='WEBP', **k): b = io.BytesIO(); im.save(b, fmt, **({'quality': 86, 'method': 6} | k)); return b.getvalue()
sn = Image.open(f'{SYS}/clothes/male_casualsuit05/male_casualsuit05_normal.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)
sao = Image.open(f'{SYS}/clothes/male_casualsuit05/male_casualsuit05_ao.png').convert('L').resize((2048, 2048))
sa = np.asarray(suit).astype(float) * (.45 + .55 * np.asarray(sao)[..., None] / 255); suit = Image.fromarray(sa.astype('u1')).resize((1024, 1024), Image.LANCZOS)
bn = Image.open(f'{SRC}/packs/shoes01/clothes/toigo_ankle_boots_male/BootsAnkle-norm.png').convert('RGB').resize((256, 256), Image.LANCZOS)
imgs = {'suit': enc(suit), 'suitN': enc(sn, quality=90), 'boots': enc(boots.resize((512, 512), Image.LANCZOS)), 'bootsN': enc(bn), 'skin': enc(atlas, quality=92), 'eye': enc(eye), 'brow': enc(brow)}
images, tex = [], {}
for k, b in imgs.items():
    while len(blob) % 4: blob.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}); blob.extend(b); images.append({'bufferView': len(bvs) - 1, 'mimeType': 'image/webp', 'name': k}); tex[k] = len(images) - 1
def mat(nm, k, rough, normal=None, **e): return {'name': nm, 'pbrMetallicRoughness': {'baseColorTexture': {'index': tex[k]}, 'roughnessFactor': rough, 'metallicFactor': 0}, **({'normalTexture': {'index': tex[normal]}} if normal else {}), **e}
MATS = [mat('roupa', 'suit', .88, 'suitN', doubleSided=True), mat('botas', 'boots', .62, 'bootsN'), mat('pele', 'skin', .56), mat('olhos', 'eye', .12), mat('sobrancelhas', 'brow', .8, alphaMode='MASK', alphaCutoff=.35, doubleSided=True)]
prims = []
for p in parts:
    o = np.argsort(-p['W'], axis=1)[:, :4]; w = np.take_along_axis(p['W'], o, 1); w /= w.sum(1, keepdims=True); wi = np.round(w * 65535).astype(int); wi[:, 0] += 65535 - wi.sum(1)
    prims.append({'attributes': {'POSITION': put(p['V'].astype('f4'), 'VEC3', 34962, mm=True), 'NORMAL': put(p['N'].astype('f4'), 'VEC3', 34962), 'TEXCOORD_0': put(p['UV'].astype('f4'), 'VEC2', 34962),
        'JOINTS_0': put(o.astype('u1'), 'VEC4', 34962), 'WEIGHTS_0': put(wi.astype('u2'), 'VEC4', 34962, norm=True)}, 'indices': put(p['T'].reshape(-1).astype('u2'), 'SCALAR', 34963), 'material': [m['name'] for m in MATS].index(p['name'])})
nb = len(bones); nodes += [{'name': 'corpo', 'mesh': 0, 'skin': 0}, {'name': 'Marcus', 'children': [idx['hips'], nb]}]
doc = {'asset': {'version': '2.0', 'generator': 'tools/personagem/marcus.py'}, 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': [nb + 1]}], 'nodes': nodes, 'meshes': [{'name': 'Marcus', 'primitives': prims}],
       'skins': [skn], 'materials': MATS, 'textures': [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(images))], 'images': images, 'animations': anims, 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': (len(blob) + 3) // 4 * 4}]}
while len(blob) % 4: blob.append(0)
j = json.dumps(doc, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob)
json.dump(info, open(OUT.replace('.glb', '.clipes.json'), 'w'), ensure_ascii=False, indent=1)
print('GLB', round(os.path.getsize(OUT) / 1e6, 2), 'MB')
