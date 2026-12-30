"""Sedã Calder Norte, desenho original gerado por código. Uso: python calder_norte.py SAIDA.glb [patrulha]"""
from comum import *

# ---------- linhas do carro ----------
ZF, ZR = 2.36, -2.38; AX_F, AX_R = 1.42, -1.40; WR = .335
top = P([-2.38, -2.2, -1.75, -1.35, .75, 1.05, 1.6, 2.05, 2.25, 2.36], [.985, 1.055, 1.07, 1.05, 1.0, .985, .925, .845, .785, .72])
belt = P([-2.38, -2.0, -1.0, 0, 1.0, 1.7, 2.1, 2.36], [.93, .965, .955, .925, .895, .845, .78, .68])
bot = P([-2.38, -2.1, -1.7, -.9, 1.0, 1.9, 2.2, 2.36], [.36, .27, .2, .185, .185, .2, .21, .235])
wmax = P([-2.38, -1.4, -.5, .4, 1.42, 2.36], [.90, .932, .918, .915, .928, .90])
def plan(z):
    if z > 1.55: t = (z - 1.55) / (ZF - 1.55); return max(0, 1 - t ** 3.4) ** (1 / 2.3)
    if z < -1.6: t = (-1.6 - z) / (-1.6 - ZR); return max(0, 1 - t ** 3.8) ** (1 / 2.6)
    return 1
def section(z):
    pl = plan(z); w = wmax(z); yb, ye, yt = bot(z), belt(z), top(z); mid = yb + (ye - yb) * .52; fl = .012 * (math.exp(-((z - AX_F) / .42) ** 2) + math.exp(-((z - AX_R) / .45) ** 2))
    pts = [(0, yb), (.6 * w, yb), (w - .075, yb + .005), (w - .045, yb + .035), (w - .03, yb + .10), (w - .012 + fl, mid - .06), (w + fl, mid + .05), (w - .006 + fl * .6, ye - .125), (w + .006, ye - .075), (w - .022, ye - .03), (w - .075, ye + .004), (w * .72, ye + (yt - ye) * .62), (w * .42, ye + (yt - ye) * .92), (0, yt)]
    a = np.array(pts); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; u = np.concatenate([np.linspace(d[i], d[i + 1], k, endpoint=False) for i, k in enumerate((2, 2, 2, 2, 3, 3, 3, 2, 2, 2, 3, 3, 3))] + [[d[-1]]])
    s = np.stack([P(d, a[:, 0])(u), P(d, a[:, 1])(u)], 1); s[:, 0] *= pl; return s
def lean(y, z):  # frente e traseira recuam conforme a altura
    if z > 1.6: k = ((z - 1.6) / .76) ** 2; return z - k * (.26 * max(0, y - .56) ** 1.25 + .10 * max(0, .42 - y))
    if z < -1.6: k = ((-1.6 - z) / .78) ** 2; return z + k * (.12 * max(0, .80 - y) ** 1.5 + .22 * max(0, y - .98) + .16 * max(0, .5 - y))
    return z
def spaced(a, b, n, e0, e1): t = np.linspace(0, 1, n); return a + (b - a) * (t if not (e0 or e1) else np.sin(t * math.pi / 2) if e1 else 1 - np.cos(t * math.pi / 2))
zs = np.r_[spaced(ZR, -1.6, 16, 1, 0)[:-1], np.linspace(-1.6, 1.55, 40)[:-1], spaced(1.55, ZF, 18, 0, 1)]
S = [section(z) for z in zs]; n = len(S[0]); V, F_ = [], []
for z, s in zip(zs, S):
    for sg in (1, -1): V += [(sg * x, y, lean(y, z)) for x, y in s]
for i in range(len(zs) - 1):
    for h in (0, 1):
        for j in range(n - 1): a = i * 2 * n + h * n + j; F_.append([a, a + 1, a + 1 + 2 * n, a + 2 * n])
body = obj('lataria', V, F_, 'pintura')

# ---------- cabine ----------
roof_pts = np.array([(1.12, .955), (.78, 1.12), (.40, 1.298), (.08, 1.40), (-.35, 1.44), (-.75, 1.425), (-1.12, 1.345), (-1.45, 1.20), (-1.78, 1.045)])
def green(inset=0):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(roof_pts, axis=0), axis=1))]; u = np.linspace(0, d[-1], 40); zz, yy = CubicSpline(d, roof_pts[:, 0])(u), CubicSpline(d, roof_pts[:, 1])(u); V, F_ = [], []; m = 13
    for z, y in zip(zz, yy):
        hb = .80 - .10 * max(0, (z - .3) / .8) ** 2 - .10 * max(0, (-.7 - z) / 1.0) ** 2; yb = belt(z) - .02; h = max(y - yb, .002); wt = hb - .30 * min(h, .5) ** 1.08
        # lateral inclinada, canto arredondado e teto levemente abaulado
        pts = [(hb, yb), (hb - (hb - wt) * .5, yb + h * .47), (wt + .012, yb + h * .84), (wt - .05, yb + h * .955), (wt * .6, y - .004), (0, y)]; a = np.array(pts); q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; t = np.concatenate([np.linspace(q[i], q[i + 1], k, endpoint=False) for i, k in enumerate((3, 3, 2, 2, 2))] + [[q[-1]]])
        X, Y = P(q, a[:, 0])(t) - inset, P(q, a[:, 1])(t) - inset
        for sg in (1, -1): V += [(sg * max(x, 0), yv, z) for x, yv in zip(X, Y)]
    for i in range(len(zz) - 1):
        for h in (0, 1):
            for j in range(m - 1): a = i * 2 * m + h * m + j; F_.append([a, a + 1, a + 1 + 2 * m, a + 2 * m])
    return V, F_
shell = obj('cabine', *green(), 'pintura'); q = shell.modifiers.new('s', 'SOLIDIFY'); q.thickness = .028; q.offset = -1; apply(shell, q)
glass = obj('vidros', *green(.011), 'vidro')
side_f = rounded([(.72, .955), (.17, 1.335), (-.20, 1.372), (-.235, .955)], .035); side_r = rounded([(-.315, .955), (-.29, 1.372), (-.72, 1.362), (-1.20, 1.185), (-1.33, 1.03), (-1.26, .975)], .04)
for w in (side_f, side_r): boolean(shell, prism(w, 'x', -1.2, 1.2), 'DIFFERENCE')
boolean(shell, prism(rounded([(-.70, 1.0), (.70, 1.0), (.545, 1.372), (-.545, 1.372)], .06), 'z', .16, 1.3), 'DIFFERENCE')
boolean(shell, prism(rounded([(-.62, 1.10), (.62, 1.10), (.50, 1.365), (-.50, 1.365)], .06), 'z', -2.0, -.92), 'DIFFERENCE')
# friso cromado ao redor das janelas laterais
trims = []
for w in (side_f, side_r):
    ring = prism(frame(w, -.014), 'x', -1.2, 1.2, 'cromo'); boolean(ring, prism(w, 'x', -1.3, 1.3), 'DIFFERENCE'); s2 = obj('t', *green(-.004), 'cromo'); q = s2.modifiers.new('s', 'SOLIDIFY'); q.thickness = .012; q.offset = -1; apply(s2, q); trims.append(boolean(s2, ring, 'INTERSECT'))

# ---------- recortes da lataria ----------
for z in (AX_F, AX_R):
    for s in (1, -1): boolean(body, cyl((z, WR + .012), .385, s * .60, s * 1.1, 44), 'DIFFERENCE')
boolean(body, prism(rounded([(-.735, .80), (-.735, -1.22), (.735, -1.22), (.735, .80)], .08), 'y', .235, 1.5), 'DIFFERENCE')
def gap(poly, axis, a, b, w=.0055):
    r = prism(poly, axis, a, b); boolean(r, prism(frame(poly, w), axis, min(a, b) - .1, max(a, b) + .1), 'DIFFERENCE'); boolean(body, r, 'DIFFERENCE')
door_f = rounded([(.80, .90), (.86, .62), (.80, .275), (-.27, .275), (-.27, 1.1), (.70, 1.1)], .05); door_r = rounded([(-.275, 1.1), (-.275, .275), (-.93, .275), (-1.06, .55), (-1.32, .80), (-1.34, 1.1)], .05)
# frestas rasas: a extrusão cobre só a pele externa
for s in (1, -1):
    for d in (door_f, door_r): gap(d, 'x', s * .80, s * 1.0)
gap(rounded([(-.80, .86), (.80, .86), (.735, 2.12), (-.735, 2.12)], .09), 'y', .70, 1.2)
for z0, z1 in ((1.72, 1.7255), (-1.7455, -1.74)):  # para-choques
    for s in (1, -1): boolean(body, prism([(z0, .15), (z1, .15), (z1 + .07 * (1 if z0 > 0 else -1), .70), (z0 + .07 * (1 if z0 > 0 else -1), .70)], 'x', s * .80, s * 1.0), 'DIFFERENCE')
def piece(poly, axis, a, b, m, inset=0.):
    """Separa um pedaço da própria superfície com outro material."""
    c = prism(poly, axis, a, b, 'interior' if m == 'lanterna' else m); p = copy(body, m)  # o fundo da lanterna aparece dentro do porta-malas
    boolean(p, c, 'INTERSECT', True); boolean(body, c, 'DIFFERENCE')
    if inset: p.location = B((0, 0, -inset if a > 0 else inset))
    return p
parts = []
for s in (1, -1):
    hl = rounded([(s * .455, .655), (s * .48, .735), (s * .80, .80), (s * 1.0, .80), (s * 1.0, .69), (s * .84, .665)], .02)
    parts.append(piece(hl, 'z', 1.70, 2.6, 'farol_vidro', .006))
    tl = rounded([(s * .43, .80), (s * .41, .905), (s * .80, .925), (s * 1.0, .925), (s * 1.0, .835), (s * .80, .80)], .02); parts.append(piece(tl, 'z', -1.80, -2.6, 'lanterna', .004))
parts.append(piece(rounded([(-.40, .505), (-.44, .69), (.44, .69), (.40, .505)], .03), 'z', 2.0, 2.6, 'preto', .035))
parts.append(piece(rounded([(-.62, .27), (-.56, .40), (.56, .40), (.62, .27)], .03), 'z', 2.0, 2.6, 'preto', .04))
parts.append(piece(rounded([(-.60, .30), (-.56, .41), (.56, .41), (.60, .30)], .03), 'z', -2.0, -2.6, 'preto', .02))

# porta-malas: tampa em peça própria, caixa funda por baixo e carga visível
LID = rounded([(-.68, -1.72), (.68, -1.72), (.66, -2.6), (-.66, -2.6)], .05); LIP = .94
lid = copy(body); boolean(lid, prism(frame(LID, .004), 'y', LIP + .004, 1.3), 'INTERSECT'); under = copy(body, 'interior'); under.location = B((0, -.026, .026)); boolean(lid, under, 'DIFFERENCE')
WELL = rounded([(-.60, -1.80), (.60, -1.80), (.56, -2.27), (-.56, -2.27)], .05)
for poly, y in ((LID, LIP), (WELL, .42)): boolean(body, prism(poly, 'y', y, 1.3, 'interior'), 'DIFFERENCE')
load = crates([(-.27, .43, -2.03, .46, .20, .36), (.27, .43, -2.03, .44, .26, .38), (-.24, .64, -2.04, .38, .18, .30)])

# ---------- detalhes ----------
def surf_z(x, y, front=True):  # onde a pele está, visto de frente ou de trás
    hit, loc, *_ = body.ray_cast(B((x, y, 4 if front else -4)), B((0, 0, -1 if front else 1))); return -loc[1] if hit else (2.3 if front else -2.3)
D, DP = [], []
def lamp(x, y, r, m, front=True, dz=0):
    z = max([-l[1] for o in parts for h, l, *_ in [o.ray_cast((B((x, y, 4))[0], B((x, y, 4))[1] , y), (0, 1, 0))] if h] or [2.2]) if front else -2.2
    o = obj('lente', [(x + r * math.cos(t), y + r * math.sin(t), z + .002 + dz) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)] + [(x, y, z + .010 + dz)], [[i, (i + 1) % 24, 24] for i in range(24)], m); D.append(o)
for s in (1, -1): lamp(s * .565, .698, .030, 'farol'); lamp(s * .665, .716, .030, 'farol')
for k in range(5):  # grade horizontal
    y = .528 + k * .034; hw = .40 + (y - .505) * .2; pts = [(x, 2.338 - .42 * abs(x) ** 2.6 - .02) for x in np.linspace(-hw + .02, hw - .02, 15)]
    v = [(x, y + dy, z + dz) for x, z in pts for dy, dz in ((-.0055, 0), (.0055, 0), (.0055, -.02), (-.0055, -.02))]; f = [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j] for i in range(14) for j in range(4)] + [[3, 2, 1, 0], [56, 57, 58, 59]]; D.append(obj('barra', v, f, 'cromo'))
zf, zr = surf_z(0, .46), surf_z(0, .70, False)
D += [box((0, .455, zf + .004), (.31, .155, .012), 'preto', .004), box((0, .455, zf + .010), (.30, .145, .008), 'placa', .003), box((0, .70, zr - .004), (.31, .155, .012), 'preto', .004), box((0, .70, zr - .010), (.30, .145, .008), 'placa', .003)]
D.append(box((0, .80, surf_z(0, .80, False) - .008), (.70, .016, .014), 'cromo', .004))
# emblema próprio: três barras de alturas crescentes
for k, h in enumerate((.022, .032, .042)):
    D.append(box(((k - 1) * -.018, .733 - .02 + h / 2, surf_z(0, .73) + .004), (.011, h, .008), 'cromo', .002)); D.append(box(((k - 1) * .018, .855 + h / 2, surf_z(0, .87, False) - .004), (.011, h, .008), 'cromo', .002))
for s in (1, -1):
    for z in (-.11, -1.08): x = .905; (DP if s > 0 and z > -.5 else D).append(box((s * (x + .012), .835, z), (.018, .024, .19), 'pintura', .008, 3))
    # retrovisor
    m = box((s * .985, 1.0, .60), (.20, .125, .085), 'pintura', .035, 4); T_ = DP if s > 0 else D; T_.append(m); T_.append(box((s * .985, 1.002, .555), (.165, .095, .006), 'cromo', .002)); T_.append(box((s * .87, .965, .615), (.09, .03, .05), 'preto', .01))
    D.append(box((s * .885, .235, 0), (.03, .05, 1.95), 'preto', .012))
    D.append(prism([(s * .52 + .036 * math.cos(t), .292 + .024 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18, endpoint=False)], 'z', -2.10, -2.275, 'cromo'))
D.append(box((0, 1.392, -1.02), (.035, .05, .12), 'preto', .015, 3))  # antena
for x0 in (.30, -.28): D.append(box((x0, 1.012, .93), (.50, .012, .016), 'preto', .003))
# porta do motorista: peça própria, com dobradiça
c = prism(frame(door_f, .004), 'x', .60, 1.2); door = copy(body); boolean(door, c, 'INTERSECT', True); boolean(body, c, 'DIFFERENCE')
c = prism([(.95, .90), (.16, 1.42), (-.27, 1.42), (-.27, .90)], 'x', .30, 1.2, 'vidro'); dglass = copy(glass); q = dglass.modifiers.new('s', 'SOLIDIFY'); q.thickness = .004; apply(dglass, q); boolean(dglass, c, 'INTERSECT')
c = prism([(.95, .90), (.16, 1.42), (-.27, 1.42), (-.27, .90)], 'x', .30, 1.2, 'vidro'); bm = bmesh.new(); bm.from_mesh(glass.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda m: m.x > .30 and -.27 < -m.y < .95 and m.z > .9 and -m.y < .95 - (m.z - .9) * 1.52)(f.calc_center_median())], context='FACES'); bm.to_mesh(glass.data); bm.free(); bpy.data.objects.remove(c)
DOOR = [door, dglass]
# interior
D += [box((0, .25, -.2), (1.46, .03, 1.98), 'interior'), box((0, .86, .66), (1.44, .20, .34), 'interior', .05, 3), box((0, .45, .15), (.22, .40, .95), 'interior', .04, 3), box((.37, .965, .56), (.36, .07, .16), 'preto', .025, 3), box((0, .93, .50), (.24, .13, .02), 'preto', .008)]
for x in (.37, -.37):
    D += [box((x, .365, -.14), (.50, .19, .54), 'couro', .06, 4), box((x, .575 + .19, -.455), (.48, .66, .13), 'couro', .06, 4), box((x, 1.155, -.56), (.25, .16, .08), 'couro', .04, 4)]
    o = D[-2]; o.data.transform(Matrix.Translation((0, .455, .47)) @ Matrix.Rotation(math.radians(-10), 4, 'X') @ Matrix.Translation((0, -.455, -.47)))
D += [box((0, .42, -1.0), (1.30, .20, .50), 'couro', .06, 4), box((0, .76, -1.24), (1.30, .56, .14), 'couro', .06, 4)]
# volante em objeto próprio
st = [torus(.182, .015, 'preto'), box((0, 0, .02), (.13, .10, .05), 'preto', .02, 3), box((0, 0, .008), (.34, .028, .014), 'preto', .005), box((0, -.09, .008), (.03, .16, .014), 'preto', .005)]

# ---------- roda ----------
tw = .11; wheel = [lathe([(-tw + .01, .232), (-tw, .262), (-tw - .004, .295), (-tw + .012, .322), (-tw + .035, WR), (-.034, WR), (-.032, WR - .008), (-.026, WR - .008), (-.024, WR), (.024, WR), (.026, WR - .008), (.032, WR - .008), (.034, WR), (tw - .035, WR), (tw - .012, .322), (tw + .004, .295), (tw, .262), (tw - .01, .232)], 'borracha', 56),
    lathe([(-.10, .238), (-.095, .225), (.075, .222), (.098, .236), (.104, .236), (.104, .226), (.088, .216), (-.09, .214)], 'aro', 48), lathe([(.02, .16), (.028, .16), (.028, .06), (.02, .06)], 'disco', 36), lathe([(.0, .001), (.075, .001), (.078, .028), (.066, .036), (.05, .062), (.0, .07)], 'aro', 30)]
for k in range(5):  # cinco raios duplos
    for d in (-.115, .115):
        a = k * 2 * math.pi / 5 + d; v = []
        for r, w, x in ((.045, .016, .066), (.13, .0125, .074), (.222, .014, .088)):
            ca, sa = math.cos(a + (d * .55 * (r - .045) / .18)), math.sin(a + (d * .55 * (r - .045) / .18))
            for dx, dw in ((0, -w), (0, w), (-.03, w), (-.03, -w)): v.append((x + dx, r * ca - dw * sa, r * sa + dw * ca))
        o = obj('raio', v, [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j] for i in range(2) for j in range(4)] + [[3, 2, 1, 0], [8, 9, 10, 11]], 'aro'); q = o.modifiers.new('v', 'BEVEL'); q.width = .004; q.segments = 1; apply(o, q); wheel.append(o)
for k in range(5): a = (k + .5) * 2 * math.pi / 5; wheel.append(box((.062, .045 * math.cos(a), .045 * math.sin(a)), (.012, .012, .012), 'cromo', .003))

if 'patrulha' in sys.argv[2:]: import calder_patrulha; calder_patrulha.equipar(body, DOOR[0], shell, D, DP, door_f, door_r)
car = join([body, shell, *trims, *parts, *D], 'carroceria'); gl = join([glass], 'vidros', 60); vo = join(st, 'volante'); vo.location = B((.37, .955, .415)); vo.rotation_euler = (math.radians(24), 0, 0)
ro = join(wheel, 'roda', 40); po = join([*DOOR, *DP], 'porta'); C.scene.cursor.location = B((.90, .60, .80)); bpy.ops.object.select_all(action='DESELECT'); po.select_set(True); C.view_layer.objects.active = po; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
ma = join([lid], 'mala'); ca = join(load, 'carga')
save((car, gl, vo, ro, po, ma, ca))
