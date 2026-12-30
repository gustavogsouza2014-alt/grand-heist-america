"""Moto Tamsin Ferrel, desenho original gerado por código. Uso: python tamsin_ferrel.py SAIDA.glb
Estradeira de dois cilindros em V, tanque comprido, rodas de liga e uma caixa de carga atrás do banco."""
from carro import *

W, AF, AR = .315, .74, -.72; D, G = [], []
def blob(rings, m, n=18, name='corpo'):
    """Forma arredondada por anéis: (z, y do centro, meia largura, meia altura, expoente)."""
    zz = [r[0] for r in rings]; u = np.linspace(0, 1, (len(rings) - 1) * 4 + 1) * (len(rings) - 1); A = np.array(rings, float); f = [P(range(len(rings)), A[:, i]) for i in range(5)]; V = []
    for t in u:
        z, y, a, b, e = (float(g(t)) for g in f)
        for w in np.linspace(0, 2 * math.pi, n, endpoint=False): c, s = math.cos(w), math.sin(w); V.append((a * abs(c) ** (2 / e) * np.sign(c), y + b * abs(s) ** (2 / e) * np.sign(s), z))
    F = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(u) - 1) for j in range(n)]; return obj(name, V, F + [list(range(n))[::-1], [(len(u) - 1) * n + j for j in range(n)]], m)
# tanque, banco e rabeta
tank = blob([(.40, .80, .03, .04, 2), (.36, .80, .105, .085, 2.3), (.22, .825, .155, .120, 2.5), (.02, .815, .150, .115, 2.5), (-.12, .775, .105, .070, 2.3), (-.17, .765, .05, .03, 2)], 'pintura', 22)
D += [tank, prism([(.045 * math.cos(q), .17 + .045 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 20, endpoint=False)], 'y', .935, .955, 'cromo')]
D.append(blob([(-.02, .765, .06, .03, 2.2), (-.10, .775, .125, .045, 2.6), (-.28, .770, .165, .052, 3), (-.42, .795, .150, .060, 3), (-.52, .835, .13, .05, 2.8), (-.80, .845, .115, .045, 2.8), (-.86, .845, .05, .02, 2.2)], 'couro', 18))
D.append(blob([(-.15, .70, .07, .04, 2.4), (-.40, .715, .125, .055, 2.6), (-.75, .785, .115, .045, 2.6), (-1.00, .815, .075, .035, 2.4), (-1.04, .815, .03, .015, 2)], 'pintura', 18))
# quadro de tubo
for k in (1, -1):
    D += [tube(smooth([(k * .035, .86, .44), (k * .10, .66, .38), (k * .13, .40, .33), (k * .12, .25, .20), (k * .12, .23, -.18), (k * .13, .33, -.34), (k * .12, .62, -.36)], 16), .017, 'preto', 8), tube([(k * .035, .86, .44), (k * .06, .72, -.05), (k * .10, .68, -.40), (k * .10, .76, -.95)], .015, 'preto', 8)]
    D += [tube([(k * .135, .36, -.30), (k * .135, W, AR)], [.032, .024], 'preto', 10), box((k * .135, W, AR), (.03, .07, .10), 'aro', .012), tube([(k * .15, W + .05, AR + .06), (k * .145, .70, -.50)], .030, 'preto', 12), tube([(k * .15, W + .12, AR + .10), (k * .147, .62, -.53)], .038, 'cromo', 12)]
# motor em V: cárter, dois cilindros com aletas, filtro
D += [blob([(.30, .37, .06, .06, 2.6), (.24, .37, .15, .13, 3.2), (.0, .36, .165, .135, 3.4), (-.22, .37, .15, .12, 3.2), (-.30, .37, .06, .06, 2.6)], 'aro', 18), *[prism([(q * .0 + z + .088 * math.cos(w), .37 + .088 * math.sin(w)) for w in np.linspace(0, 2 * math.pi, 22, endpoint=False)], 'x', a, b, 'cromo') for z, a, b, q in ((.08, .15, .185, 0), (-.16, .15, .178, 0), (.08, -.185, -.15, 0))]]
for ang, zc in ((24, .10), (-26, -.02)):
    for i in range(6): D.append(turn(box((0, .50 + i * .028, zc), (.205 - .004 * i, .013, .175), 'aro', .005, 1), ang, 'x', (0, .40, zc)))
    D += [turn(box((0, .56, zc), (.165, .17, .135), 'preto'), ang, 'x', (0, .40, zc)), turn(box((0, .675, zc), (.185, .05, .165), 'cromo', .018, 2), ang, 'x', (0, .40, zc))]
D.append(prism([(.035 + .070 * math.cos(w), .605 + .070 * math.sin(w)) for w in np.linspace(0, 2 * math.pi, 22, endpoint=False)], 'x', -.22, -.12, 'preto'))
# escapamento duplo do lado direito
for y, z0 in ((.0, .22), (.095, -.10)):
    D += [tube(smooth([(-.09, .60, z0), (-.17, .54, z0 + .05), (-.185, .34 + y, z0 - .02), (-.185, .265 + y, z0 - .18), (-.19, .275 + y, -.45)], 14), .024, 'cromo', 10), tube([(-.19, .275 + y, -.42), (-.195, .29 + y, -.50), (-.205, .335 + y, -1.02), (-.205, .338 + y, -1.04)], [.026, .042, .046, .036], 'cromo', 14), tube([(-.205, .338 + y, -1.035), (-.205, .339 + y, -1.043)], .028, 'preto', 12)]
# corrente, pedais, descanso lateral
D += [box((.10, .335, -.50), (.022, .075, .48), 'preto', .02, 2), tube([(.12, .27, .12), (.17, .10, .06), (.24, .035, .02)], .011, 'preto', 8)]
for k in (1, -1): D += [tube([(k * .13, .28, .06), (k * .30, .28, .06)], .017, 'borracha', 10), tube([(k * .13, .40, -.42), (k * .27, .40, -.42)], .014, 'borracha', 8)]
# para-lama traseiro, placa, lanterna, setas
def fender(z, r, a0, a1, w, m, n=14): V = [(x, W + (r + (.0 if abs(x) < w * .8 else -.018)) * math.sin(q), z + (r + (.0 if abs(x) < w * .8 else -.018)) * math.cos(q)) for q in np.linspace(math.radians(a0), math.radians(a1), n) for x in (-w, -w * .75, 0, w * .75, w)]; return Carro.thick(obj('paralama', V, [[i * 5 + j, i * 5 + j + 1, i * 5 + 6 + j, i * 5 + 5 + j] for i in range(n - 1) for j in range(4)], m), .006)
D += [fender(AR, W + .045, 75, 188, .105, 'pintura'), box((0, .56, -1.09), (.20, .13, .008), 'placa', .003), box((0, .70, -1.075), (.16, .055, .05), 'lanterna', .015, 2), tube([(0, .77, -.95), (0, .58, -1.08)], .014, 'preto', 6)]
for k in (1, -1): D += [tube([(0, .72, -1.04), (k * .16, .72, -1.04)], .008, 'preto', 6), box((k * .18, .72, -1.04), (.06, .042, .05), 'seta', .012, 2)]
# caixa de carga: base na moto, tampa em peça própria
CASE = rounded([(-.235, -.80), (.235, -.80), (.215, -1.20), (-.215, -1.20)], .05, 4); base = prism(CASE, 'y', .905, 1.13, 'preto'); boolean(base, prism(frame(CASE, .012), 'y', .922, 1.3, 'interior'), 'DIFFERENCE')
D += [base, box((0, .89, -.98), (.26, .03, .34), 'aro', .008), *[tube([(k * .10, .76, -.90), (k * .11, .885, -.96)], .010, 'preto', 6) for k in (1, -1)], box((0, 1.075, -1.205), (.09, .06, .014), 'cromo', .005), box((0, 1.02, -1.207), (.30, .025, .008), 'lanterna', .003)]
lid = prism(CASE, 'y', 1.134, 1.225, 'pintura'); q = lid.modifiers.new('v', 'BEVEL'); q.width = .028; q.segments = 3; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(60); apply(lid, q); boolean(lid, prism(frame(CASE, .014), 'y', 1.0, 1.205, 'interior'), 'DIFFERENCE')
# ---------- direção: garfo, guidão, farol, para-lama. Origem na coluna, inclinada 27 graus ----------
R = 27; HX = (0, .86, .455); up = lambda d, x=0, f=0: (x, HX[1] + d * math.cos(math.radians(R)) + f * math.sin(math.radians(R)), HX[2] - d * math.sin(math.radians(R)) + f * math.cos(math.radians(R)))
foot = -(HX[1] - W) / math.cos(math.radians(R)); off = AF - up(foot)[2]
for k in (1, -1):
    x = k * .105; G += [tube([up(.06, x, .035), up(-.34, x, .035)], .024, 'cromo', 12), tube([up(-.32, x, .035), up(foot, x, .035), (x, W - .02, AF + .005)], .033, 'aro', 12), box(up(-.06, x, .035), (.07, .05, .06), 'preto', .012)]
    G += [tube(smooth([(0, .975, .40), (k * .10, .985, .405), (k * .16, 1.035, .37), (k * .27, 1.045, .30), (k * .39, 1.035, .235)], 14), .012, 'cromo', 8), tube([(k * .275, 1.045, .297), (k * .40, 1.034, .230)], .018, 'borracha', 10), tube([(k * .27, 1.035, .335), (k * .38, 1.025, .295)], .006, 'cromo', 6), box((k * .255, 1.045, .315), (.05, .045, .045), 'preto', .01)]
    G += [tube([(k * .24, 1.05, .32), (k * .31, 1.20, .33)], .007, 'preto', 6), box((k * .335, 1.225, .325), (.13, .078, .03), 'preto', .022, 2), box((k * .335, 1.225, .308), (.11, .060, .004), 'cromo', .002, 1), box((k * .175, .90, .545), (.05, .042, .05), 'seta', .012, 2), tube([(k * .10, .90, .53), (k * .16, .90, .545)], .008, 'preto', 6)]
G += [tube([up(.05, -.13, .02), up(.05, .13, .02)], .030, 'preto', 8), tube([up(-.10, -.13, .02), up(-.10, .13, .02)], .030, 'preto', 8), box((0, .965, .43), (.10, .05, .05), 'preto', .015)]
lamp = [(0, 0), ]; zc, yc = .60, .865
def disc(z, r, m, n=24, bulge=0): return obj('disco', [(r * math.cos(t), yc + r * math.sin(t), z) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)] + [(0, yc, z + bulge)], [[i, (i + 1) % n, n] for i in range(n)], m)
def bowl(prof, m, n=24): return obj('copo', [(r * math.cos(t), yc + r * math.sin(t), z) for t in np.linspace(0, 2 * math.pi, n, endpoint=False) for z, r in prof], [[i * len(prof) + j, i * len(prof) + j + 1, ((i + 1) % n) * len(prof) + j + 1, ((i + 1) % n) * len(prof) + j] for i in range(n) for j in range(len(prof) - 1)], m)
G += [bowl([(.505, .001), (.51, .045), (.54, .080), (.585, .092), (.605, .094)], 'preto'), bowl([(.600, .094), (.612, .098), (.620, .092), (.614, .084)], 'cromo'), disc(.610, .086, 'farol_vidro', 24, .012), disc(.624, .045, 'farol', 20, .004), tube([(0, 1.02, .475), (0, 1.035, .44)], .050, 'preto', 18), tube([(0, 1.0355, .4385), (0, 1.0375, .4345)], .042, 'branco', 18)]
G.append(fender(AF, W + .04, 18, 128, .085, 'pintura')); G += [tube([(k * .085, W + .16, AF - .10), (k * .10, W + .06, AF - .02)], .007, 'cromo', 6) for k in (1, -1)]
wheel = [o for o in roda(W, .215, .13, 5, 'aro', True, .035)] + [lathe([(-.075, .001), (.072, .001), (.072, .03), (-.075, .03)], 'cromo', 16), lathe([(.050, .135), (.056, .135), (.056, .06), (.050, .06)], 'disco', 30)]
gu = join(G, 'volante', 34); C.scene.cursor.location = B(HX); bpy.ops.object.select_all(action='DESELECT'); gu.select_set(True); C.view_layer.objects.active = gu; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
mo = join(D, 'carroceria', 34); ro = join(wheel, 'roda', 40); ma = join([lid], 'mala', 34); ca = join(crates([(0, .925, -.99, .34, .15, .28)]), 'carga')
save((mo, gu, ro, ma, ca))
