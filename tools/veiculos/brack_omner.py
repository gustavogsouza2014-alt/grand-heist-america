"""Caminhão-baú Brack Omner, desenho original gerado por código. Uso: python brack_omner.py SAIDA.glb
Cabine quadrada com capô curto, baú de chapa canelada, duas portas atrás. O carro-forte da história usará a mesma base."""
from carro import *

W, AF, AR = .46, 2.18, -1.95
D, DP, RB = [], [], []
def shell(o, t): m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = t; m.offset = -1; apply(o, m); return o
# ---------- cabine ----------
side = rounded([(3.18, .62), (3.22, 1.10), (3.12, 1.50), (2.30, 1.66), (1.80, 2.42), (.72, 2.50), (.70, .62)], .09, 6)
cab = prism(side, 'x', -1.0, 1.0, 'pintura'); m = cab.modifiers.new('v', 'BEVEL'); m.width = .07; m.segments = 4; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50); apply(cab, m)
bm = bmesh.new(); bm.from_mesh(cab.data)  # grade de pontos: deixa as faces planas depois do afinamento e amassa melhor
for ax, lo, hi, st in ((2, .8, 2.5, .24), (1, -3.2, -.7, .24), (0, -.8, .81, .2)):
    for q in np.arange(lo, hi, st): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=tuple(q if i == ax else 0 for i in range(3)), plane_no=tuple(1 if i == ax else 0 for i in range(3)))
bm.to_mesh(cab.data); bm.free()
for v in cab.data.vertices:  # laterais fecham um pouco para cima e o capô afina na frente
    x, y, z = v.co.x, v.co.z, -v.co.y; v.co.x = x * (1 - .085 * max(0, (y - 1.5)) ) * (1 - .10 * max(0, (z - 2.35)) ** 1.3)
whole = copy(cab)
boolean(cab, prism([(.80, .92), (.80, 2.42), (1.76, 2.35), (2.24, 1.62), (2.24, .92)], 'x', -.90, .90, 'interior'), 'DIFFERENCE')
win = rounded([(2.02, 1.52), (1.72, 2.22), (1.02, 2.26), (1.02, 1.52)], .06)
pane = rounded([(-.80, 1.66), (.80, 1.66), (.74, 2.34), (-.74, 2.34)], .07)
glass = []
def cutglass(poly, axis, a, b, off):
    g = copy(whole, 'vidro'); u = copy(whole, 'vidro'); u.scale = (.985, .996, .996); u.location = B((0, .004, 0)); c = prism(poly, axis, a, b, 'vidro'); boolean(g, c, 'INTERSECT', True); boolean(g, u, 'DIFFERENCE'); boolean(cab, c, 'DIFFERENCE'); return g
glass.append(cutglass(pane, 'z', 1.70, 2.6, 0)); gl_l = cutglass(win, 'x', .70, 1.2, 0); glass.append(cutglass(win, 'x', -.70, -1.2, 0))
for z, w in ((AF, 1.3),):
    for k in (1, -1): boolean(cab, cyl((z, W + .02), .56, k * .55, k * 1.2, 40), 'DIFFERENCE')
# porta
door = rounded([(2.06, 1.46), (2.04, 1.04), (1.72, .70), (.92, .70), (.92, 2.34), (1.70, 2.30)], .06)
for k in (1, -1):
    r = prism(door, 'x', k * .90, k * 1.1); boolean(r, prism(frame(door, .008), 'x', min(k * .8, k * 1.2), max(k * .8, k * 1.2)), 'DIFFERENCE'); boolean(cab, r, 'DIFFERENCE')
c = prism(frame(door, .005), 'x', .80, 1.3); dr = copy(cab); boolean(dr, c, 'INTERSECT', True); boolean(cab, c, 'DIFFERENCE'); DP += [dr, gl_l]
def face(x, y): h, l, *_ = whole.ray_cast(B((x, y, 6)), B((0, 0, -1))); return -l[1] if h else 3.2
# frente: grade alta de barras verticais, faróis quadrados, para-choque de aço
D.append(box((0, 1.17, face(0, 1.17) + .002), (1.02, .50, .03), 'preto', .02))
for i in range(9): D.append(box(((i - 4) * .112, 1.17, face(0, 1.17) + .022), (.030, .44, .022), 'cromo', .006, 1))
D.append(box((0, 1.455, face(0, 1.42) + .004), (.40, .055, .014), 'cromo', .005))
for k in (1, -1):
    zf = face(k * .72, 1.05); D += [box((k * .72, 1.17, zf - .01), (.32, .27, .06), 'preto', .02), box((k * .72, 1.17, zf + .018), (.27, .22, .02), 'farol_vidro', .012), box((k * .72, 1.17, zf + .026), (.19, .14, .012), 'farol', .02), box((k * .72, .985, zf + .004), (.30, .06, .03), 'seta', .01)]
bump = prism(rounded([(-1.06, 2.98), (-1.04, 3.22), (-.80, 3.36), (.80, 3.36), (1.04, 3.22), (1.06, 2.98)], .06), 'y', .50, .80, 'preto'); q = bump.modifiers.new('v', 'BEVEL'); q.width = .02; q.segments = 2; q.limit_method = 'ANGLE'; apply(bump, q); D += [bump, box((0, .655, 3.363), (.31, .155, .012), 'placa', .003)]
for k in (1, -1):
    m = DP if k > 0 else D  # retrovisores grandes de haste
    m += [tube([(k * .95, 1.52, 1.96), (k * 1.20, 1.56, 2.02), (k * 1.20, 2.10, 2.00), (k * .92, 2.16, 1.86)], .014, 'preto', 8), box((k * 1.22, 1.84, 2.01), (.20, .40, .08), 'preto', .03), box((k * 1.22, 1.88, 1.967), (.165, .27, .008), 'cromo', .003), box((k * 1.22, 1.69, 1.967), (.165, .085, .008), 'cromo', .003)]
    m.append(box((k * 1.005, 1.33, 1.04), (.022, .035, .16), 'preto', .008))
    D += [box((k * .97, .47, 1.42), (.22, .035, .66), 'preto', .012), box((k * .97, .70, 1.42), (.16, .03, .60), 'preto', .010), box((k * .90, .58, 1.12), (.10, .24, .03), 'preto'), box((k * .90, .58, 1.72), (.10, .24, .03), 'preto')]  # estribos
for i in range(5): D.append(box(((i - 2) * .30, 2.525, 1.50), (.10, .04, .07), 'seta', .012, 1))
for k in (1, -1): D.append(tube([(k * .10, 1.70, 2.28), (k * .55, 1.72, 2.255)], .010, 'preto', 6))
# interior
D += [box((0, .93, 1.45), (1.78, .03, 1.5), 'interior'), box((0, 1.42, 2.12), (1.70, .30, .30), 'interior', .05, 3), box((.42, 1.60, 2.02), (.42, .08, .16), 'preto', .02), box((0, 1.10, 1.25), (.30, .34, .60), 'interior', .04), box((0, 1.60, .80), (1.76, 1.36, .03), 'interior')]
for x, w in ((.46, .54), (-.42, .80)): D += [box((x, 1.13, 1.26), (w, .24, .54), 'couro', .06, 3), turn(box((x, 1.56, .98), (w, .74, .13), 'couro', .05, 3), -7, 'x', (0, 1.2, .98)), box((x, 2.00, .90), (.28, .16, .08), 'couro', .03, 3)]
# ---------- chassi ----------
for k in (1, -1): D.append(box((k * .42, .74, -.55), (.09, .20, 6.3), 'preto', .01, 1))
for z in (1.0, -.4, -1.2, -2.7, -3.6): D.append(box((0, .74, z), (.80, .12, .10), 'preto'))
for z in (AF, AR): D.append(tube([(-.75, W, z), (.75, W, z)], .06, 'preto', 10))
D.append(box((0, W, AR), (.34, .32, .36), 'preto', .10, 3)); D += [box((.80, .66, -.35), (.42, .36, .86), 'cromo', .06, 3), box((-.82, .66, -.25), (.36, .32, .52), 'preto', .02), tube([(-.70, .52, .5), (-.70, .50, -.9), (-1.02, .48, -1.05)], .05, 'cromo', 10)]
# ---------- baú ----------
X, Y0, Y1, Z0, Z1 = 1.12, .96, 3.02, .52, -3.92; t = .05
def slab(a, b, m='branco', bev=0): return box(tuple((p + q) / 2 for p, q in zip(a, b)), tuple(abs(q - p) for p, q in zip(a, b)), m, bev, 2)
P_ = 'pintura2'
side_w = []
for k in (1, -1):
    # chapa canelada: grade fina de pontos, que também amassa bem
    n, r = 45, 9; V = [(k * (X + (.012 if i % 2 else 0)), Y0 + .10 + (Y1 - Y0 - .20) * j / r, Z0 - .06 + (Z1 - Z0 + .12) * i / n) for i in range(n + 1) for j in range(r + 1)]
    F = [[i * (r + 1) + j, i * (r + 1) + j + 1, (i + 1) * (r + 1) + j + 1, (i + 1) * (r + 1) + j] for i in range(n) for j in range(r)]; o = obj('chapa', V, F, 'branco'); side_w.append(o); D.append(slab((k * (X - t), Y0 + .05, Z0), (k * (X - .004), Y1 - .05, Z1), 'branco'))
    D += [slab((k * (X - .05), Y0, Z0 + .01), (k * (X + .022), Y0 + .12, Z1 - .01), 'aro', .012), slab((k * (X - .06), Y1 - .11, Z0 + .01), (k * (X + .022), Y1 + .012, Z1 - .01), 'aro', .02)]
    # faixa própria na lateral
    D.append(slab((k * (X + .010), 1.52, Z0 - .10), (k * (X + .020), 1.74, Z1 + .10), 'pintura'))
    for z in (-.6, -3.4): D.append(box((k * (X + .026), 1.02, z), (.012, .05, .10), 'seta', .004, 1))
n, r = 12, 8
V = [((i / r - .5) * 2 * (X - .06), Y0 + .10 + (Y1 - Y0 - .2) * j / n, Z0 + .004) for j in range(n + 1) for i in range(r + 1)]; front = obj('testa', V, [[j * (r + 1) + i, j * (r + 1) + i + 1, (j + 1) * (r + 1) + i + 1, (j + 1) * (r + 1) + i] for j in range(n) for i in range(r)], 'branco')
V = [((i / r - .5) * 2 * (X - .05), Y1 + .004 + .012 * (1 - (2 * i / r - 1) ** 2), Z0 + (Z1 - Z0) * j / 18) for j in range(19) for i in range(r + 1)]; roof = obj('teto', V, [[j * (r + 1) + i, j * (r + 1) + i + 1, (j + 1) * (r + 1) + i + 1, (j + 1) * (r + 1) + i] for j in range(18) for i in range(r)], 'branco')
D += side_w + [front, roof, slab((-X + .04, Y1 - .05, Z0), (X - .04, Y1, Z1)), slab((-X + .04, Y0 + .05, Z0 - .03), (X - .04, Y1 - .04, Z0)), slab((-X + .04, Y0, Z0), (X - .04, Y0 + .07, Z1), 'interior')]
for y in (Y0, Y1 - .09): D.append(slab((-X, y, Z0 - .03), (X, y + .10, Z0 + .022), 'aro', .015))
for k in (1, -1): D += [slab((k * (X - .06), Y0, Z0 - .04), (k * (X + .022), Y1, Z0 + .022), 'aro', .02), slab((k * (X - .06), Y0, Z1 - .012), (k * (X + .022), Y1, Z1 + .09), 'aro', .015)]
D += [slab((-X, Y1 - .10, Z1 - .012), (X, Y1 + .012, Z1 + .09), 'aro', .015), slab((-X, Y0 - .06, Z1 - .05), (X, Y0 + .02, Z1 + .09), 'aro', .012)]
for i in range(5): D.append(box(((i - 2) * .30, Y1 - .045, Z1 - .018), (.10, .035, .02), 'lanterna', .008, 1))
for k in (1, -1): D += [box((k * .92, .82, Z1 - .04), (.30, .13, .05), 'preto', .01), box((k * .97, .82, Z1 - .068), (.17, .10, .012), 'lanterna', .008), box((k * .82, .82, Z1 - .068), (.08, .10, .012), 're', .008), box((k * .42, .60, Z1 + .12), (.10, .32, .06), 'preto')]
D += [box((0, .46, Z1 + .06), (2.0, .11, .10), 'aro', .02), box((0, .80, Z1 - .045), (.31, .155, .012), 'placa', .003)]
for k in (1, -1):  # para-lamas e para-barros
    a = [(AR + .62 * math.cos(q), W + .60 * math.sin(q)) for q in np.linspace(.15, math.pi - .15, 12)]; q = obj('paralama', [(k * x, y, z) for z, y in a for x in (.60, 1.10)], [[i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2] for i in range(11)], 'preto'); D += [q, box((k * .86, .42, AR - .70), (.46, .50, .02), 'borracha')]
# duas portas de folha, com varões e trincos
def leaf(k):
    n, r = 14, 6; z = Z1 - .02; V = [(k * (.008 + (X - .07) * i / r), Y0 + .03 + (Y1 - Y0 - .15) * j / n, z) for j in range(n + 1) for i in range(r + 1)]
    o = [obj('folha', V, [[j * (r + 1) + i, j * (r + 1) + i + 1, (j + 1) * (r + 1) + i + 1, (j + 1) * (r + 1) + i] for j in range(n) for i in range(r)], 'branco'), slab((k * .008, Y0 + .03, z + .004), (k * (X - .062), Y1 - .12, z + .035), 'branco')]
    for x in (.18, .78): o += [tube([(k * x, Y0 + .04, z - .03), (k * x, Y1 - .13, z - .03)], .014, 'cromo', 8)] + [box((k * x, y, z - .015), (.07, .05, .035), 'aro', .006, 1) for y in (Y0 + .16, 1.9, Y1 - .26)]
    o.append(box((k * .26, 1.42, z - .045), (.20, .035, .02), 'cromo', .006)); o += [box((k * (X - .075), y, z - .008), (.05, .10, .03), 'aro', .006, 1) for y in (1.2, 2.0, 2.75)]; o.append(slab((k * .30, 1.52, z - .010), (k * (X - .10), 1.74, z - .002), 'pintura')); return o
load = crates([(x, Y0 + .08, z, .92, h, .86) for x, z, h in ((-.52, -.2, .95), (.52, -.2, .80), (-.52, -1.2, .80), (.52, -1.2, 1.05), (-.52, -2.2, 1.0), (.52, -2.2, .7), (-.52, -3.15, .75), (.52, -3.15, .95))])
wheel = roda(W, .30, .26, 8, 'branco', False, .10) + [lathe([(.06, .001), (.150, .001), (.150, .075), (.135, .095), (.06, .10)], 'cromo', 20)]
for k in range(8): a = (k + .5) * math.pi / 4; wheel.append(box((.094, .135 * math.cos(a), .135 * math.sin(a)), (.03, .026, .026), 'cromo', .004, 1))
vo = join(volante(.225), 'volante'); vo.location = B((.46, 1.60, 1.80)); vo.rotation_euler = (math.radians(52), 0, 0); bpy.data.objects.remove(whole)
car = join([cab, *D], 'carroceria', 30); gl = join(glass, 'vidros', 40); ro = join(wheel, 'roda', 35); po = join(DP, 'porta', 30); ma = join(leaf(1), 'mala', 30); m2 = join(leaf(-1), 'mala2', 30); ca = join(load, 'carga')
save((car, gl, vo, ro, po, ma, m2, ca))
