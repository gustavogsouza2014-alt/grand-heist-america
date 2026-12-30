"""Monta os pedestres e os policiais: corpos MakeHuman (CC0), roupas CC0 e animações Quaternius (CC0).

Uso: python gente.py PASTA_FONTES PASTA_SAIDA
Gera malhas brutas (uma por pessoa), o atlas de texturas e os movimentos; `gente.mjs` reduz e junta tudo.
As fontes não ficam no repositório; ver tools/README.md. Peças com licença AGPL não são usadas.
"""
import json, os, re, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
SYS = f'{SRC}/packs/makehuman_system_assets'; PK = f'{SRC}/packs'
UAL = f'{SRC}/ual/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb'
# Regiões que mudam de cor em cada pessoa.
FIXO, CIMA, BAIXO, SAPATO, CABELO, DENTRO, GRAVATA, PELE = range(8)
# Peças opcionais, ligadas pessoa a pessoa.
SEMPRE, FONE, BOLSA, CHAPEU, CABELO_B, MOCHILA = range(6)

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
BASE, BASE_UV, BASE_F, BASE_G = read_obj(f'{SRC}/mh/3dobjs/base.obj')
_t = {}
def target(name):
    if name not in _t:
        p = f'{SRC}/mh/targets/{name}.target'
        if not os.path.exists(p): _t[name] = None; print('sem', name)
        else:
            r = [l.split() for l in open(p) if l.strip() and l[0] != '#']
            _t[name] = (np.array([int(x[0]) for x in r], int), np.array([[float(y) for y in x[1:4]] for x in r]).reshape(-1, 3))
    return _t[name]

def three(v, lo, hi):  # 0..1 -> pesos mínimo, médio, máximo
    return {lo: max(0, 1 - 2 * v), 'average': 1 - abs(2 * v - 1), hi: max(0, 2 * v - 1)}
def body(s):
    """Forma do corpo: sexo, idade, etnia, músculo, peso, altura e traços do rosto."""
    b = BASE.copy(); sex = s['sexo']
    def add(n, w):
        if abs(w) < 1e-4: return
        t = target(n)
        if t is not None: b[t[0]] += w * t[1]
    old = s.get('idade', .15)
    for a, wa in (('young', 1 - old), ('old', old)):
        for r, wr in s['origem'].items(): add(f'macrodetails/{r}-{sex}-{a}', wa * wr)
        for m, wm in three(s.get('musculo', .5), 'min', 'max').items():
            for k, wk in three(s.get('peso', .5), 'min', 'max').items():
                q = f'{sex}-{a}-{m}muscle-{k}weight'; w = wa * wm * wk; h = s.get('altura', 0)
                add(f'macrodetails/universal-{q}', w); add(f'macrodetails/proportions/{q}-idealproportions', w * s.get('proporcao', .45))
                add(f'macrodetails/height/{q}-{"max" if h > 0 else "min"}height', w * abs(h))
    for t, w in s.get('rosto', {}).items():
        if t.startswith('2:'): add(t[2:].replace('*', 'l'), w); add(t[2:].replace('*', 'r'), w)
        else: add(t, w)
    return b

# ---------- esqueleto e movimentos da biblioteca ----------
raw = open(UAL, 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + jl]); BIN = raw[28 + jl:]
def acc(i):
    a = G['accessors'][i]; bv = G['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; dt = {5126: 'f4', 5123: 'u2', 5122: 'i2', 5121: 'u1'}[a['componentType']]
    return np.frombuffer(BIN, dt, a['count'] * n, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).astype(float)
N = G['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def qm(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0)
    return np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1).reshape(np.shape(x) + (3, 3))
def mq(m):
    m = np.asarray(m); out = np.zeros(m.shape[:-2] + (4,)); t = np.trace(m, axis1=-2, axis2=-1)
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
def dad(i):
    p = par.get(i)
    while p is not None and p not in name: p = par.get(p)
    return p
FINGER = ('thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky'); isf = lambda n: n.startswith(('thumb', 'f_'))
KEEP = [n for n in idx if not isf(n)]; kid = {n: k for k, n in enumerate(KEEP)}  # ossos que vão para o jogo; os dedos seguem a mão
SK = json.load(open(f'{SRC}/mh/rigs/default.mhskel')); F = {'thumb': 1, 'f_index': 2, 'f_middle': 3, 'f_ring': 4, 'f_pinky': 5}
def mh_head(n):
    if '.' in n and n[-1] in 'LR':
        s = n[-1]; b = n[:-2]; m = {'shoulder': 'clavicle', 'upper_arm': 'upperarm01', 'forearm': 'lowerarm01', 'hand': 'wrist', 'thigh': 'upperleg01', 'shin': 'lowerleg01', 'foot': 'foot', 'toe': 'toe1-1'}
        if b in m: return f'{m[b]}.{s}'
        f, k = b.split('.'); return f'finger{F[f]}-{int(k)}.{s}'
    return {'hips': 'spine05', 'spine.001': 'spine04', 'spine.002': 'spine03', 'spine.003': 'spine02', 'neck': 'neck01', 'head': 'head'}[n]
def bone_for(b):
    while True:
        s = b[-1] if b[-2:] in ('.L', '.R') else ''; r = b[:-2] if s else b
        for k, t in (('clavicle', 'shoulder'), ('shoulder', 'shoulder'), ('upperarm', 'upper_arm'), ('lowerarm', 'forearm'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'toe')):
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
BW = np.zeros((len(BASE), len(bones)))
for b, l in json.load(open(f'{SRC}/mh/rigs/default_weights.mhw'))['weights'].items():
    k = bone_for(b)
    for v, w in l: BW[v, k] += w
BODY = np.array(sorted({v for f, g in zip(BASE_F, BASE_G) if g == 'body' for v, _ in f}))
for v in np.where(BW.sum(1) < 1e-4)[0]: BW[v] = BW[BODY[((BASE[BODY] - BASE[v]) ** 2).sum(1).argmin()]]
BW /= BW.sum(1, keepdims=True)
HEADS = [idx[n] for n in ('neck', 'head', 'spine.003')]; HANDS = [k for n, k in idx.items() if isf(n) or n.startswith(('hand', 'forearm'))]
CH = {i: [x for x in name if dad(x) == i] for i in bones}
def main_child(i):
    n = name[i]; t = {'hips': 'spine.001', 'spine.003': 'neck', 'hand.L': 'f_middle.01.L', 'hand.R': 'f_middle.01.R', 'shoulder.L': 'upper_arm.L', 'shoulder.R': 'upper_arm.R'}.get(n)
    if t: return bones[idx[t]]
    return CH[i][0] if CH[i] else None
def swing(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def rot(ax, deg):
    a = np.radians(np.asarray(deg, float)) / 2; v = np.zeros(np.shape(a) + (4,)); v[..., 'xyz'.index(ax)] = np.sin(a); v[..., 3] = np.cos(a); return qm(v)

def sample(clip, fps):
    """Giro de cada osso no mundo, medido a partir do repouso, e o caminho do quadril."""
    an = next(a for a in G['animations'] if a['name'] == clip); ch = {(c['target']['node'], c['target']['path']): an['samplers'][c['sampler']] for c in an['channels']}
    end = max(G['accessors'][s['input']]['max'][0] for s in ch.values()); n = max(2, int(round(end * fps)) + 1); tt = np.linspace(0, end, n); R, T = {}, {}
    for i in order:
        if (i, 'rotation') in ch:
            s = ch[i, 'rotation']; t = acc(s['input'])[:, 0]; q = acc(s['output'])
            if G['accessors'][s['output']]['componentType'] == 5122: q = q / 32767
            for k in range(1, len(q)):
                if q[k] @ q[k - 1] < 0: q[k] *= -1
            q = np.stack([np.interp(tt, t, q[:, k]) for k in range(4)], 1); R[i] = qm(q / np.linalg.norm(q, axis=1, keepdims=True))
        else: R[i] = np.broadcast_to(rR[i], (n, 3, 3))
        if (i, 'translation') in ch: s = ch[i, 'translation']; t = acc(s['input'])[:, 0]; p = acc(s['output']); T[i] = np.stack([np.interp(tt, t, p[:, k]) for k in range(3)], 1)
        else: T[i] = np.broadcast_to(rT[i], (n, 3))
    GR, GT = glob(R, T); hip = bones[idx['hips']]; return {name[i]: GR[i] @ SR[i].T for i in bones}, GT[hip] - ST[hip], end, n
IDLE = sample('Idle_Loop', 20)[0]

# ---------- texturas: um atlas de 4096 x 2048, em casas de 512 ----------
ATLAS = Image.new('RGBA', (4096, 2048), (128, 128, 128, 255)); cells = {}; _free = [0]
def cell(key, im, size=512):
    """Reserva um lugar no atlas. Peças de 256 dividem a mesma casa."""
    if key in cells: return cells[key]
    if size == 512: n = _free[0]; _free[0] += 1; x, y = n % 8 * 512, n // 8 * 512
    else:
        q = cells.setdefault('_q', []); 
        if not q: n = _free[0]; _free[0] += 1; q += [(n % 8 * 512 + a * 256, n // 8 * 512 + b * 256) for b in (0, 1) for a in (0, 1)]
        x, y = q.pop(0)
    ATLAS.paste(im.resize((size, size), Image.LANCZOS), (x, y)); cells[key] = (x, y, size); return cells[key]
def rgb(p): return Image.open(p).convert('RGB')
def grey(a, lo=.42, hi=1.0, keep=1.0):
    """Tecido em cinza, com o contraste das dobras: a cor vem de cada pessoa."""
    l = a @ [.3, .59, .11]; m = np.median(l[l > .02]) if (l > .02).any() else .5; g = np.clip(.74 * (np.maximum(l, 1e-3) / m) ** keep, lo, hi); return np.repeat(g[..., None], 3, 2)

MALE, FEM = f'{SYS}/clothes/male_', f'{SYS}/clothes/female_'
def tee(a, x0, y0, x1, y1):
    """Apaga o emblema da camiseta: preenche com o tecido em volta e devolve a trama."""
    H = a.shape[0]; X0, Y0, X1, Y1 = [int(v * H) for v in (x0, y0, x1, y1)]; hole = np.zeros(a.shape[:2], bool); hole[Y0:Y1, X0:X1] = True; hole |= (a[..., 0] > a[..., 2] + .15) & (a[..., 0] > .6)  # emblema e frisos laranja
    keep = ~ndimage.binary_dilation(hole, iterations=3); w = ndimage.gaussian_filter(keep.astype(float), 50) + 1e-9; soft = np.stack([ndimage.gaussian_filter(a[..., k] * keep, 50) / w for k in range(3)], 2); near = ndimage.distance_transform_edt(~keep, return_indices=True)[1]; grain = a[near[0], near[1]]; m = np.where(keep, 0, 1)[..., None]; box = np.zeros_like(m); box[Y0 - 4:Y1 + 4, X0 - 4:X1 + 4] = 1
    rnd = np.random.default_rng(3).normal(0, .012, a.shape[:2])[..., None]; a[:] = a * (1 - m) + m * (box * (soft + rnd) + (1 - box) * grain)
def bleed(a, uv, faces):
    """Estica as bordas de cada retalho sobre o fundo, para não aparecer risco na costura. O recorte vem da malha, não da cor."""
    H = a.shape[0]; im = Image.new('L', (H, H)); d = ImageDraw.Draw(im); [d.polygon([(uv[t][0] % 1.0000001 * H, (1 - uv[t][1]) % 1.0000001 * H) for _, t in f], fill=1) for f in faces]; on = np.asarray(im) > 0; inner = ndimage.binary_erosion(on, iterations=4); inner = inner if inner.any() else on
    near = ndimage.distance_transform_edt(~inner, return_indices=True)[1]; a[:] = a[near[0], near[1]]; return on
def cloth_texture(key, uv, faces):
    """Devolve a textura em cinza e uma função que diz a região de cada ponto (u, v com v para baixo)."""
    f = {'casual': 'male_casualsuit0', 'fem': 'female_casualsuit0'}
    def load(p, s=1024): return np.asarray(rgb(p).resize((s, s), Image.LANCZOS)).astype(float) / 255
    blue = lambda c: c[2] > c[0] + .04
    if key.startswith('m0'):
        n = key[2]; a = load(f'{MALE}casualsuit0{n}/male_casualsuit0{n}_diffuse.png'); ao = f'{MALE}casualsuit0{n}/male_casualsuit0{n}_ao.png'
        if n in '24': tee(a, .45, .08, .7, .28)
        if n == '6': a[:int(.43 * 1024)] = np.clip(a[:int(.43 * 1024)], .78, .9)
        pants = {'1': lambda u, v: .35 < u < .72 and v < .97 and (v < .48 or v > .5), '2': lambda u, v: v > .4 and u < .8, '3': lambda u, v: v < .6 and .05 < u < .82 and not (u < .1 and v > .25) and not (.42 < u < .47 and v > .25), '4': lambda u, v: v > .4, '5': lambda u, v: v > .55 and u < .6, '6': lambda u, v: v > .43}[n]
        red = lambda u, v: any(x0 < u < x1 and y0 < v < y1 for x0, y0, x1, y1 in ((0, .12, .16, .17), (0, .18, .205, .22), (.58, 0, .695, .3), (.835, .25, .96, .555), (.61, .555, .8, .63)))
        reg = lambda u, v: BAIXO if pants(u, v) else DENTRO if n == '5' and red(u, v) else CIMA
    elif key.startswith('f0'):
        n = key[2]; a = load(f'{FEM}casualsuit0{n}/female_casualsuit0{n}_diffuse.png'); ao = f'{FEM}casualsuit0{n}/female_casualsuit0{n}_ao.png'; tee(a, .7, .15, .86, .32); reg = lambda u, v: BAIXO if v > .42 and u < .72 else CIMA
    elif key == 'esporte': a = load(f'{FEM}sportsuit01/female_sportsuit01_diffuse.png'); ao = f'{FEM}sportsuit01/female_sportsuit01_ao.png'; tee(a, .7, .15, .86, .32); reg = lambda u, v: BAIXO if v > .42 and u < .75 else CIMA
    elif key == 'saia': a = load(f'{FEM}elegantsuit01/female_elegantsuit01_diffuse.png'); ao = f'{FEM}elegantsuit01/female_elegantsuit01_ao.png'; reg = lambda u, v: BAIXO if u < .77 and (v < .525 or (.15 < u < .7 and v < .562)) else CIMA
    elif key == 'terno':
        a = load(f'{MALE}elegantsuit01/male_elegantsuit01_diffuse.png'); ao = f'{MALE}elegantsuit01/male_elegantsuit01_ao.png'
        def reg(u, v):
            c = src[min(1023, int(v * 1024)), min(1023, int(u * 1024))]; l = c.mean()
            return DENTRO if l > .5 else BAIXO if v > .48 and u < .72 else CIMA
    elif key == 'macacao': a = load(f'{MALE}worksuit01/male_worksuit01_diffuse.png'); ao = f'{MALE}worksuit01/male_worksuit01_ao.png'; reg = lambda u, v: CIMA if .3 < u < .72 and .05 < v < .35 else BAIXO
    src = a.copy(); on = bleed(a, uv, faces); g = np.zeros_like(a)
    R = np.array([[reg((x + .5) / 128, (y + .5) / 128) for x in range(128)] for y in range(128)]).repeat(8, 0).repeat(8, 1)
    for r in np.unique(R):
        m = R == r; l = a @ [.3, .59, .11]; ok = m & on & (l > .03) & (l < .985); med = np.median(l[ok]) if ok.any() else .5; k = {'BAIXO': .95}.get('', 1.0); g[m] = np.clip(.72 * (np.maximum(l[m], 1e-3) / med) ** k, .22, 1.15)[:, None]
    if os.path.exists(ao): o = np.asarray(Image.open(ao).convert('L').resize((1024, 1024), Image.LANCZOS)).astype(float)[..., None] / 255; g *= .4 + .6 * o
    return Image.fromarray((np.clip(g, 0, 1) * 255).astype('u1')), reg

def fit(b, path):
    """Ajusta uma peça ao corpo; devolve posições, referências para herdar pesos e vértices de pele a esconder."""
    d = os.path.dirname(path); scale = [1, 1, 1]; ref = []; mode = None; hide = set(); obj = None
    for l in open(path, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p or p[0][0] == '#': continue
        if p[0] == 'obj_file': obj = p[1]
        elif p[0] in ('x_scale', 'y_scale', 'z_scale'): k = 'xyz'.index(p[0][0]); scale[k] = abs(b[int(p[1])][k] - b[int(p[2])][k]) / float(p[3])
        elif p[0] == 'verts': mode = 'v'
        elif p[0] == 'delete_verts': mode = 'd'; p = p[1:]
        elif mode == 'v' and re.match(r'^\d+$', p[0]):
            if len(p) == 1: ref.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            elif len(p) >= 9: ref.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]]))
            continue
        elif not re.match(r'^[\d-]', p[0]): mode = mode if mode == 'v' else None
        if mode == 'd':
            for r in ' '.join(p).replace(' - ', '-').split():
                a, *q = r.split('-')
                if a.isdigit(): hide.update(range(int(a), int(q[0] if q else a) + 1))
    I = np.array([r[0] for r in ref]); W = np.array([r[1] for r in ref]); O = np.array([r[2] for r in ref]) * scale
    return f'{d}/{obj}', (b[I] * W[..., None]).sum(1) + O, I, W, hide
def inherit(I, W): w = np.clip((BW[I] * W[..., None]).sum(1), 0, None); return w / w.sum(1, keepdims=True)

def boxes(parts):
    """Caixas de cantos cortados: (centro, meia medida, giro y). Devolve pontos e faces."""
    V, Fc = [], []
    for c, h, yaw in parts:
        r = min(h) * .35; o = len(V); s = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; ring = []
        for y, k in ((-h[1], r), (-h[1] + r, 0), (h[1] - r, 0), (h[1], r)):
            for x, z in s:
                px, pz = x * (h[0] - k), z * (h[2] - k); a = np.radians(yaw); V.append([c[0] + px * np.cos(a) + pz * np.sin(a), c[1] + y, c[2] - px * np.sin(a) + pz * np.cos(a)])
        for q in range(3):
            for i in range(4): j = (i + 1) % 4; Fc.append([o + q * 4 + i, o + q * 4 + 4 + i, o + q * 4 + 4 + j, o + q * 4 + j])
        Fc.append([o + 3, o + 2, o + 1, o][::-1][::-1]); Fc.append([o + 12, o + 15, o + 14, o + 13][::-1][::-1])
    return np.array(V, float), Fc

SKINS = {}
def skin_cell(key):
    if key in SKINS: return SKINS[key]
    p = f'{SYS}/skins/{key}'; im = rgb(f'{p}/' + next(x for x in os.listdir(p) if x.endswith('.png'))).resize((2048, 2048), Image.LANCZOS)
    im = np.asarray(im).astype(float); med = np.median(im[250:350, 1150:1250].reshape(-1, 3), 0); aim = np.array([(98, 66, 48) if 'african' in key else (205, 162, 130) if 'asian' in key else (208, 166, 141)], float)[0]; im = Image.fromarray(np.clip(im * (aim / np.maximum(med, 1)) ** .8, 0, 255).astype('u1'))
    crops = {'head': (1300, 360, 2048, 1755), 'R': (730, 1630, 1150, 2048), 'L': (1155, 1630, 1575, 2048)}; place = {'head': (0, 0, 396, 512), 'R': (400, 0, 512, 112), 'L': (400, 116, 512, 228)}
    c = Image.new('RGB', (512, 512)); flat = tuple(int(v) for v in np.median(np.asarray(im.crop((1150, 250, 1250, 350))).reshape(-1, 3), 0)); c.paste(flat, (0, 0, 512, 512))
    for k, r in crops.items(): x0, y0, x1, y1 = place[k]; c.paste(im.crop(r).resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    q = cell('pele ' + key, c); SKINS[key] = (q, crops, place, flat); return SKINS[key]
WHITE = cell('liso', Image.new('RGB', (256, 256), (190, 190, 190)), 256)

def make(s):
    """Uma pessoa inteira, em repouso, com as juntas na mesma direção das animações."""
    b = body(s); parts = []; hide = set(); J = np.array([b[SK['joints'][SK['bones'][mh_head(name[i])]['head']]].mean(0) for i in bones])
    for q in 'LR': J[idx[f'toe.{q}']] = np.mean([b[SK['joints'][SK['bones'][f'toe{k}-1.{q}']['head']]].mean(0) for k in range(1, 6)], 0)
    org = np.array([0, b[BODY][:, 1].min(), 0]); tom = lambda p: (p - org) * .1; J = tom(J); P = tom(b)
    def put(pos, uv, faces, W, cel, region, part=SEMPRE):
        parts.append((np.asarray(pos), np.asarray(uv, float), faces, W, cel, region, part))
    def wear(path, key, tex=None, size=512, region=None, part=SEMPRE, keep=None, puff=0):
        o, pos, I, W, h = fit(b, path); _, uv, faces, _ = read_obj(o); p = tom(pos)
        if part == SEMPRE: hide.update(h)
        reg = region
        if tex is None: im, reg = cloth_texture(key, uv, faces); c = cell(key, im, 256 if key in ('esporte', 'saia') else size)
        else: c = cell(key, tex() if key not in cells else None, size) if key not in cells else cells[key]
        if keep: faces = [f for f in faces if keep(p[[x[0] for x in f]].mean(0))]
        if puff: # afasta um pouco do corpo, para uma peça vestir por cima de outra
            n = np.zeros_like(p)
            for f in faces: q = [x[0] for x in f]; n[q] += np.cross(p[q[1]] - p[q[0]], p[q[2]] - p[q[0]])
            p = p + puff * n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
        put(p, uv, faces, inherit(I, W), c, reg, part); return p
    def plain(path):  # textura própria da peça, em cinza
        d = os.path.dirname(path); l = [x for x in os.listdir(d) if x.lower().endswith(('.png', '.jpg')) and not re.search('norm|bump|_ao|spec|_nm|thumb', x.lower())]; im = Image.open(f'{d}/{l[0]}').convert('RGBA').resize((512, 512), Image.LANCZOS); a = np.asarray(im).astype(float) / 255; g = grey(a[..., :3]); return Image.fromarray((np.clip(np.concatenate([g, a[..., 3:]], 2), 0, 1) * 255).astype('u1'), 'RGBA')
    def item(path, region, part=SEMPRE, size=256, **k): f = f'{PK}/{path}/{os.path.basename(path)}.mhclo'; f = f if os.path.exists(f) else next(f'{PK}/{path}/{x}' for x in os.listdir(f'{PK}/{path}') if x.endswith('.mhclo')); return wear(f, path, lambda: plain(f), size, region, part, **k)
    MS = 'makehuman_system_assets'
    for r in s['roupa']:
        if r[0] in 'mf' and r[1] == '0': wear(f'{MALE if r[0] == "m" else FEM}casualsuit{r[1:]}/{"male" if r[0] == "m" else "female"}_casualsuit{r[1:]}.mhclo', r)
        elif r == 'esporte': wear(f'{FEM}sportsuit01/female_sportsuit01.mhclo', r)
        elif r == 'saia': wear(f'{FEM}elegantsuit01/female_elegantsuit01.mhclo', r)
        elif r == 'terno': wear(f'{MALE}elegantsuit01/male_elegantsuit01.mhclo', r)
        elif r == 'macacao': wear(f'{MALE}worksuit01/male_worksuit01.mhclo', r)
        elif r in ('sueter', 'polo', 'regata', 'basica'): item({'sueter': 'shirts01/clothes/toigo_fisherman_sweater', 'polo': 'shirts01/clothes/namuhekam_male_polo_shirt', 'regata': 'shirts01/clothes/toigo_keyhole_tank_top', 'basica': 'shirts01/clothes/toigo_basic_tucked_t-shirt'}[r], CIMA, puff=.013)
        elif r in ('la', 'cargo'): item({'la': 'pants01/clothes/toigo_wool_pants', 'cargo': 'pants01/clothes/cortu_cargo_pants'}[r], BAIXO, keep=lambda c: c[1] < J[idx['hips']][1] + .04)
    item({'social': f'{MS}/clothes/shoes04', 'bota': f'{PK and "shoes01"}/clothes/toigo_ankle_boots_male', 'botaf': 'shoes01/clothes/toigo_ankle_boots_female', 'tenis': f'{MS}/clothes/shoes02', 'sapatilha': 'shoes01/clothes/toigo_ballet_flats'}[s['sapato']], SAPATO)
    if s.get('cabelo'): item(s['cabelo'] if '/' in s['cabelo'] else f'{MS}/hair/{s["cabelo"]}', CABELO)
    # pele que as roupas não cobrem
    cel, crops, place, flat = skin_cell(s['pele']); uv2, sf = [], []; neck = J[idx['neck']][1] - .1
    for f, g in zip(BASE_F, BASE_G):
        if g != 'body': continue
        vs = [v for v, _ in f]
        if sum(v in hide for v in vs) >= 3: continue
        c = np.array([BASE_UV[t] for _, t in f]).mean(0) * [2048, -2048] + [0, 2048]; k = next((k for k, r in crops.items() if r[0] <= c[0] <= r[2] and r[1] <= c[1] <= r[3]), None); wv = BW[vs].mean(0); k = k if k and (wv[HEADS] if k == 'head' else wv[HANDS]).sum() > .45 else None; nf = []
        for v, t in f:
            x, y = BASE_UV[t][0] * 2048, (1 - BASE_UV[t][1]) * 2048
            if k: r, q = crops[k], place[k]; x = q[0] + (min(max(x, r[0]), r[2]) - r[0]) / (r[2] - r[0]) * (q[2] - q[0]); y = q[1] + (min(max(y, r[1]), r[3]) - r[1]) / (r[3] - r[1]) * (q[3] - q[1])
            else: x, y = 460, 400
            uv2.append([x / 512, 1 - y / 512]); nf.append((v, len(uv2) - 1))
        sf.append(nf)
    uq, inv = np.unique(np.round(np.array(uv2), 5), axis=0, return_inverse=True); inv = inv.reshape(-1); put(P, uq, [[(v, inv[t]) for v, t in f] for f in sf], BW, cel, PELE)
    e = cell('olho ' + s.get('olho', 'brown'), rgb(f'{SYS}/eyes/materials/{s.get("olho", "brown")}_eye.png'), 256); o, pos, I, W, _ = fit(b, f'{SYS}/eyes/low-poly/low-poly.mhclo'); _, uv, fc, _ = read_obj(o); put(tom(pos), uv, fc, inherit(I, W), e, FIXO)
    br = f'{SYS}/eyebrows/{s.get("sobrancelha", "eyebrow001")}/{s.get("sobrancelha", "eyebrow001")}'
    if s.get('sobrancelha') != '': 
        a = np.asarray(Image.open(br + '.png').convert('RGBA')).copy(); a[..., :3] = 150; o, pos, I, W, _ = fit(b, br + '.mhclo'); _, uv, fc, _ = read_obj(o); put(tom(pos), uv, fc, inherit(I, W), cell(br, Image.fromarray(a), 256), CABELO)
    # acessórios modelados aqui, presos a um osso
    def rigid(V, Fc, bone, region, part, cel=WHITE): W = np.zeros((len(V), len(bones))); W[:, idx[bone]] = 1; put(V, [[.5, .5]], [[(i, 0) for i in f] for f in Fc], W, cel, region, part)
    hand = J[idx['f_middle.01.R']]; h2 = J[idx['hand.R']]; d = (hand - h2) / np.linalg.norm(hand - h2); extra['fone'] = 1
    # o telefone fica na palma: ao longo da mão, do lado do polegar
    th = J[idx['thumb.02.R']]; m = hand + d * .03; side = np.cross(d, np.cross(th - h2, d)); side /= np.linalg.norm(side); nrm = np.cross(d, side); base = m + nrm * s.get('palma', -.028)
    V = np.array([base + d * a * .072 + side * c * .036 + nrm * e2 * .005 for a in (-1, 1) for c in (-1, 1) for e2 in (-1, 1)]); Fc = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]; rigid(V, Fc, 'hand.R', FIXO, FONE, cell('fone', Image.new('RGB', (256, 256), (22, 24, 28)), 256))
    allp = np.concatenate([p[0] for p in parts[:max(1, len(s['roupa']))]]); hp = J[idx['hips']]; sh = J[idx['spine.003']]
    near = allp[(abs(allp[:, 1] - hp[1]) < .09) & (abs(allp[:, 0]) < .3)]; wx = near[:, 0].max() if len(near) else .18; chest = allp[(abs(allp[:, 1] - sh[1] - .08) < .12) & (abs(allp[:, 0]) < .13)]; back = chest[:, 2].min() if len(chest) else -.12; front = chest[:, 2].max() if len(chest) else .12
    if 'bolsa' in s.get('extras', ''):
        V, Fc = boxes([((wx + .055, hp[1] - .03, hp[2] - .01), (.045, .115, .15), 0), ((wx + .02, hp[1] + .27, hp[2] - .01), (.008, .22, .018), 0)]); V[16:, 0] -= (V[16:, 1] - hp[1] - .05) * .28; rigid(V, Fc, 'hips', DENTRO, BOLSA)
    if 'mochila' in s.get('extras', ''):
        y = sh[1] + .03; V, Fc = boxes([((0, y, back - .075), (.145, .2, .075), 0), ((0, y - .07, back - .165), (.105, .09, .03), 0), ((.1, y + .05, front * .5 + back * .5), (.02, .16, (front - back) / 2 + .012), 0), ((-.1, y + .05, front * .5 + back * .5), (.02, .16, (front - back) / 2 + .012), 0)]); rigid(V, Fc, 'spine.003', DENTRO, MOCHILA)
    hd = P[BODY][(P[BODY][:, 1] > J[idx['head']][1] + .06)]; hc = (hd.max(0) + hd.min(0)) / 2; hr = (hd.max(0) - hd.min(0)) / 2; top = hd[:, 1].max()
    def dome(rings, n=14):
        V, Fc = [], []
        for y, rx, rz, dz in rings: V += [[hc[0] + np.sin(a) * rx, y, hc[2] + dz + np.cos(a) * rz] for a in np.arange(n) * 2 * np.pi / n]
        for k in range(len(rings) - 1): Fc += [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for i in range(n)]
        V.append([hc[0], rings[-1][0] + .004, hc[2] + rings[-1][3]]); l = (len(rings) - 1) * n; Fc += [[l + i, l + (i + 1) % n, len(V) - 1] for i in range(n)]; return V, Fc
    rx, rz = np.abs(hd[:, 0]).max(), hr[2]
    if 'touca' in s.get('extras', ''): V, Fc = dome([(top - .092, rx + .016, rz + .02, -.008), (top - .06, rx + .019, rz + .022, -.01), (top - .01, rx * .88, rz * .88, -.016), (top + .025, rx * .45, rz * .45, -.02)]); rigid(np.array(V), Fc, 'head', DENTRO, CHAPEU)
    if 'bone' in s.get('extras', '') or s.get('policial'):
        cop = s.get('policial'); RIM = .062 if cop else .07; V, Fc = dome([(top - RIM, rx + .012, rz + .012, -.006), (top - .045, rx + .014, rz + .014, -.006)] + ([(top - .02, rx + .045, rz + .05, .004), (top + .012, rx + .03, rz + .035, .0), (top + .02, rx * .4, rz * .4, 0)] if cop else [(top - .01, rx * .88, rz * .88, -.01), (top + .022, rx * .4, rz * .4, -.012)])); o = len(V)
        for dy, f2 in ((0, 0), (-.012, 1), (-.02, 0)): pass
        brim = [(a, r) for r in (0, 1) for a in np.radians([-55, -30, 0, 30, 55])]; L = .035 if cop else .062
        for y in (0, .007): V += [[hc[0] + np.sin(a) * (rx + .012), top - RIM + y - r * .02, hc[2] - .006 + np.cos(a) * (rz + .012) + r * L * (np.cos(a) ** .5 + .25)] for a, r in brim]
        for q, flip in ((o, 1), (o + 10, 0)): Fc += [([q + i, q + i + 1, q + 6 + i, q + 5 + i] if not flip else [q + 5 + i, q + 6 + i, q + i + 1, q + i]) for i in range(4)]
        rigid(np.array(V), Fc, 'head', FIXO if cop else DENTRO, SEMPRE if cop else CHAPEU, cell('quepe', Image.new('RGB', (256, 256), (17, 20, 30)), 256) if cop else WHITE)
    if s.get('policial'):  # cinto de serviço, distintivo e rádio no ombro
        dark = cell('couro', Image.new('RGB', (256, 256), (14, 14, 16)), 256); gold = cell('metal', Image.new('RGB', (256, 256), (188, 160, 92)), 256); y = hp[1] + .07; w = allp[(abs(allp[:, 1] - y) < .03) & (abs(allp[:, 0]) < .3)]; a, c = np.abs(w[:, 0]).max() + .012, (w[:, 2].max() - w[:, 2].min()) / 2 + .012; mz = (w[:, 2].max() + w[:, 2].min()) / 2; n = 16; V = [[np.sin(t) * a, y + k * .024, mz + np.cos(t) * c] for k in (-1, 1) for t in np.arange(n) * 2 * np.pi / n]; Fc = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]; B, Bf = boxes([((-a - .02, y - .05, mz), (.022, .075, .035), 0), ((a + .015, y - .02, mz + .03), (.018, .05, .025), 0), ((a * .7, y - .01, mz - c * .72), (.03, .04, .02), 0)]); Fc += [[i + len(V) for i in f] for f in Bf]; rigid(np.array(V + B.tolist()), Fc, 'hips', FIXO, SEMPRE, dark)
        B, Bf = boxes([((.085, sh[1] + .13, front + .004), (.02, .027, .004), 0)]); rigid(B, Bf, 'spine.003', FIXO, SEMPRE, gold); u = J[idx['upper_arm.L']]; B, Bf = boxes([((u[0] - .045, u[1] + .035, u[2] + .07), (.02, .032, .014), 0)]); rigid(B, Bf, 'spine.003', FIXO, SEMPRE, dark)
    # leva tudo para o repouso das animações: assim os movimentos servem a todos os corpos
    A = {}
    for i in bones:
        n, c = name[i], main_child(i)
        if c is None or n in ('hips', 'spine.001', 'spine.002', 'spine.003', 'neck', 'head') or n.startswith(('foot', 'toe', 'shoulder')): A[i] = A[dad(i)] if c is None and n != 'head' and not n.startswith('toe') else np.eye(3)
        else: A[i] = swing(J[idx[name[c]]] - J[idx[n]], ST[c] - ST[i])
    B = {}
    for i in bones:  # dedos meio fechados, como na pose de descanso
        n = name[i]
        if isf(n):
            h = IDLE['hand.' + n[-1]][0]; q, r = mq((h.T @ IDLE[n][0])[None])[0], np.array([0, 0, 0, 1.]); q = q if q @ r > 0 else -q; q = q * .62 + r * .38; B[i] = qm(q / np.linalg.norm(q)) @ A[i]
        else: B[i] = A[i]
    Jc = {}
    for i in bones: p = dad(i); Jc[i] = J[idx[name[i]]].copy() if p is None else Jc[p] + B[p] @ (J[idx[name[i]]] - J[idx[name[p]]])
    AA, JJ, J0 = np.array([B[i] for i in bones]), np.array([Jc[i] for i in bones]), J
    col = np.zeros((len(bones), len(KEEP)))
    for i in bones: n = name[i]; col[idx[n], kid['hand.' + n[-1] if isf(n) else n]] = 1
    out = dict(V=[], N=[], UV=[], W=[], R=[], K=[], T=[]); base = 0
    for pos, uv, faces, W, c, region, part in parts:
        q = np.einsum('vb,bvj->vj', W, np.einsum('bij,bvj->bvi', AA, pos[None] - J0[:, None]) + JJ[:, None]); nr = np.zeros_like(q)
        for f in faces:
            a = [x[0] for x in f]; n = np.cross(q[a[1]] - q[a[0]], q[a[2]] - q[a[0]])
            if len(a) > 3: n = n + np.cross(q[a[2]] - q[a[0]], q[a[3]] - q[a[0]])
            nr[a] += n
        nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-12; m = {}; tri = []; rows = []
        for f in faces:
            ct = np.array([uv[t] for _, t in f]).mean(0); rg = region(ct[0] % 1, (1 - ct[1]) % 1) if callable(region) else region; ids = []
            if rg == DENTRO and callable(region) and s['roupa'][0] == 'm05':
                w3 = pos[[x[0] for x in f]].mean(0)
                if abs(w3[0]) > .1 and w3[1] > J0[idx['spine.003']][1]: continue
            for v, t in f:
                k = (v, t, rg)
                if k not in m: m[k] = len(rows); rows.append(k)
                ids.append(m[k])
            tri += [[ids[0], ids[k], ids[k + 1]] for k in range(1, len(ids) - 1)]
        vi = np.array([r[0] for r in rows]); tt = uv[[r[1] for r in rows]]; e = 1.5 / c[2]; u, v = np.clip(tt[:, 0] % 1.0000001, e, 1 - e), np.clip((1 - tt[:, 1]) % 1.0000001, e, 1 - e)
        out['V'].append(q[vi]); out['N'].append(nr[vi]); out['UV'].append(np.stack([(c[0] + u * c[2]) / 4096, (c[1] + v * c[2]) / 2048], 1)); out['W'].append((W @ col)[vi]); out['R'] += [r[2] for r in rows]; out['K'] += [part] * len(rows); out['T'].append(np.array(tri) + base); base += len(rows)
    V = np.concatenate(out['V']); W = np.concatenate(out['W']); o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); T = np.concatenate(out['T']); jo = np.array([Jc[bones[idx[n]]] for n in KEEP]); legs = (J[idx['thigh.L']][1] - J[idx['foot.L']][1]) / (ST[bones[idx['thigh.L']]][1] - ST[bones[idx['foot.L']]][1])
    print(s['id'], 'altura', round(float(P[BODY][:, 1].max()), 3), len(V), 'vértices', len(T), 'triângulos')
    return dict(V=V, N=np.concatenate(out['N']), UV=np.concatenate(out['UV']), J=o, W=w, R=np.array(out['R']), K=np.array(out['K']), T=T, joints=jo, legs=float(legs), height=float(P[BODY][:, 1].max()))
extra = {}
from pessoas import PESSOAS
if __name__ == '__main__':
    meta = dict(ossos=KEEP, pais=[-1 if dad(bones[idx[n]]) is None else kid[name[dad(bones[idx[n]])]] for n in KEEP], pessoas=[]); blob = bytearray()
    def save(a, t): 
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(np.ascontiguousarray(a).astype(t).tobytes()); return o
    for s in PESSOAS:
        m = make(s); meta['pessoas'].append(dict(id=s['id'], sexo=s['sexo'], tipo=s.get('tipo', 'civil'), extras=s.get('extras', ''), origem=max(s['origem'], key=s['origem'].get), altura=round(m['height'], 3), pernas=round(m['legs'], 4), juntas=np.round(m['joints'], 4).tolist(), n=len(m['V']), t=len(m['T']), V=save(m['V'], 'f4'), N=save(m['N'], 'f4'), UV=save(m['UV'], 'f4'), J=save(m['J'], 'u1'), W=save(m['W'], 'f4'), R=save(m['R'], 'u1'), K=save(m['K'], 'u1'), T=save(m['T'], 'u4')))
    open(f'{OUT}/gente.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/gente.json', 'w')); ATLAS.save(f'{OUT}/atlas.png'); print(sorted(k for k in cells if k != '_q')); print('casas usadas', _free[0], 'de 32')
