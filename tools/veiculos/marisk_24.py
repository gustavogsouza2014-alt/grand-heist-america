"""Lancha Marisk 24, desenho original gerado por código. Uso: python marisk_24.py SAIDA.glb
Casco em V de 7,4 m, console no meio, motor de popa que gira com o volante. y = 0 é a linha d'água."""
from carro import *

ZR, ZB = -3.35, 3.95; Z = [-3.35, -2.0, -.5, 1.0, 2.2, 3.1, 3.65, 3.95]
quilha = P(Z, [-.42, -.43, -.43, -.40, -.27, .02, .38, .86]); quina = P(Z, [-.13, -.13, -.12, -.06, .08, .32, .60, .90]); xq = P(Z, [1.02, 1.05, 1.06, .98, .74, .42, .18, .03]); borda = P(Z, [.70, .72, .76, .84, .93, 1.01, 1.06, 1.08]); xb = P(Z, [1.16, 1.21, 1.24, 1.21, 1.03, .70, .36, .06]); PISO = .16
D, V_ = [], []
zs = np.r_[np.linspace(ZR, 1.0, 20)[:-1], np.linspace(1.0, ZB, 22)]
def casca(z, y): r = lado(z, 1); return float(np.interp(y, [p[1] for p in r], [p[0] for p in r]))
def loft(rows, m, close=False):
    n = len(rows[0]); V = [p for r in rows for p in r]; return obj('casco', V, [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(len(rows) - 1) for j in range(n - 1)], m)
def lado(z, k):  # do fundo à borda: fundo em V, quina, costado abaulado
    a, b, x0, x1, y1 = float(quilha(z)), float(quina(z)), float(xq(z)), float(xb(z)), float(borda(z)); return [(0, a, z), (k * x0 * .5, a + (b - a) * .46, z), (k * x0, b, z), (k * (x0 + .035), b + .015, z), (k * (x0 + (x1 - x0) * .55), b + (y1 - b) * .38, z), (k * (x0 + (x1 - x0) * .86), b + (y1 - b) * .70, z), (k * x1, y1, z)]
dentro = lambda z: min(float(xb(z)) - .27, casca(z, PISO) - .05)
for k in (1, -1):
    R = [lado(z, k) for z in zs]; D += [loft([r[:4] for r in R], 'preto'), loft([r[3:6] for r in R], 'pintura'), loft([r[5:] for r in R], 'branco')]
    D.append(tube([(k * (float(xb(z)) + .008), float(borda(z)) - .03, z) for z in np.linspace(ZR, ZB - .02, 26)], .028, 'preto', 6))
    # borda larga e parede de dentro
    I = [[(k * float(xb(z)), float(borda(z)), z), (k * max(.0, float(xb(z)) - .06), float(borda(z)) + .025, z), (k * max(0, float(xb(z)) - .24), float(borda(z)) + .02, z), (k * dentro(z), PISO, z)] for z in np.linspace(ZR, 2.0, 16)]; D.append(loft(I, 'branco'))
    D.append(loft([[(k * dentro(z), PISO, z), (0, PISO, z)] for z in np.linspace(ZR, 2.0, 10)], 'convés'))
    # convés da proa, fechado e um pouco abaulado
    D.append(loft([[(k * float(xb(z)), float(borda(z)), z), (k * float(xb(z)) * .8, float(borda(z)) + .03, z), (k * float(xb(z)) * .4, float(borda(z)) + .06, z), (0, float(borda(z)) + .07, z)] for z in np.linspace(1.98, ZB, 14)], 'branco'))
    # popa
    r = lado(ZR, k); D.append(obj('popa', [*r, (0, .70, ZR)], [[0, 1, 2, 3, 4, 5, 6, 7]], 'branco'))
# antepara da proa com portinhola, espelho de popa por dentro
an = [(casca(2.0, y) - .03, y) for y in np.linspace(PISO - .02, float(borda(2.0)) - .01, 6)]; an += [(.45, .985), (0, .995)]; D += [prism(an + [(-x, y) for x, y in an[-2::-1]], 'z', 1.975, 2.005, 'branco'), box((0, .56, 1.970), (.62, .52, .02), 'aro', .02), box((0, .56, 1.962), (.56, .46, .02), 'preto', .02), box((0, .44, ZR + .12), (2.02, .54, .24), 'branco', .02)]
# guarda-mancebo e cunhos
for k in (1, -1):
    s = lambda t: min(1, t) ** 2 * (3 - 2 * min(1, t)); q = [(k * max(0, float(xb(z)) - .10), float(borda(z)) + .02 + .27 * s((z - 1.5) / .5), z) for z in np.linspace(1.5, 3.70, 20)] + [(k * .14, 1.37, 3.80), (0, 1.375, 3.83)]; D.append(tube(q, .014, 'cromo', 8))
    for z in (2.3, 3.0, 3.5): D.append(tube([(k * (float(xb(z)) - .10), float(borda(z)) + .01, z), (k * (float(xb(z)) - .10), float(borda(z)) + .28, z)], .010, 'cromo', 6))
    for z in (-2.9, 1.2): D += [box((k * (float(xb(z)) - .14), float(borda(z)) + .055, z), (.03, .022, .20), 'cromo', .008), box((k * (float(xb(z)) - .14), float(borda(z)) + .035, z), (.03, .03, .06), 'cromo', .006)]
    D += [box((k * .10, 1.135, 3.50), (.09, .05, .12), 'farol', .015, 2), box((k * 1.02, .755, -3.28), (.10, .05, .06), 'lanterna', .012, 2), box((k * 1.0, .30, -3.36), (.16, .10, .012), 'lanterna', .004)]
# console: base, painel inclinado, para-brisa curvo
con = prism(rounded([(.98, PISO), (.90, .92), (.52, 1.10), (.30, .90), (.36, PISO)], .06), 'x', -.42, .42, 'branco'); q = con.modifiers.new('v', 'BEVEL'); q.width = .04; q.segments = 3; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(50); apply(con, q); D.append(con)
D += [turn(box((0, 1.005, .400), (.70, .24, .02), 'preto', .010), 40, 'x', (0, 1.005, .400)), turn(box((-.22, 1.025, .386), (.20, .14, .012), 'farol_vidro', .006), 40, 'x', (-.22, 1.025, .386)), box((-.36, .98, .34), (.05, .14, .05), 'cromo', .015), tube([(-.36, 1.03, .34), (-.36, 1.12, .30)], .014, 'preto', 8), box((0, .50, .975), (.60, .40, .04), 'couro', .03, 3)]
n = 13; pb = [(math.sin(t) * .44, 1.04 + .34 * s - .05 * abs(math.sin(t)), .60 + .30 * math.cos(t) - .16 * s) for s in np.linspace(0, 1, 5) for t in np.linspace(-1.25, 1.25, n)]; vid = Carro.thick(obj('para-brisa', pb, [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(4) for j in range(n - 1)], 'vidro'), .006)
D.append(tube([pb[4 * n + j] for j in range(n)], .010, 'cromo', 6))
# banco do piloto e banco de popa, que é o cofre de carga
D += [box((0, .36, -.36), (.80, .40, .46), 'branco', .03, 3), box((0, .605, -.34), (.84, .12, .50), 'couro', .05, 3), turn(box((0, .90, -.60), (.84, .46, .10), 'couro', .045, 3), -8, 'x', (0, .70, -.60))]
for k in (1, -1): D.append(tube([(k * .40, .42, -.58), (k * .42, .80, -.62), (k * .42, 1.08, -.67)], .014, 'cromo', 6))
cofre = box((0, .345, -2.42), (1.30, .37, .74), 'branco', .02); boolean(cofre, box((0, .52, -2.42), (1.18, .62, .62), 'interior'), 'DIFFERENCE'); D.append(cofre)
lid = [box((0, .555, -2.42), (1.32, .03, .76), 'branco', .010), box((0, .610, -2.42), (1.28, .09, .72), 'couro', .035, 3)]
D += [turn(box((0, .82, -2.86), (1.30, .34, .09), 'couro', .04, 3), -10, 'x', (0, .66, -2.86))]
# motor de popa: capô, coluna, rabeta. Peça própria: gira com o volante em torno do suporte
M = [blob([(-3.42, .84, .06, .10, 3), (-3.47, .88, .19, .25, 3.4), (-3.70, .92, .215, .30, 3.6), (-3.98, .90, .20, .27, 3.4), (-4.10, .86, .10, .14, 2.8), (-4.13, .85, .03, .04, 2.2)], 'preto', 22), box((0, .72, -3.76), (.440, .045, .60), 'pintura', .015), box((0, .28, -3.74), (.16, .70, .30), 'preto', .05, 3), prism(rounded([(-3.60, .10), (-3.96, .10), (-3.92, -.78), (-3.74, -.86), (-3.62, -.50)], .05), 'x', -.045, .045, 'preto'), blob([(-3.52, -.55, .02, .02, 2), (-3.58, -.55, .055, .055, 2), (-3.80, -.55, .070, .070, 2), (-3.94, -.55, .055, .055, 2)], 'preto', 14), box((0, -.18, -3.84), (.34, .018, .42), 'preto', .006)]
D += [box((0, .50, -3.42), (.34, .50, .12), 'aro', .03)]
for k in range(3): M.append(box((0, 1.02 - k * .05, -4.105), (.20, .018, .03), 'cromo', .005, 1))
# hélice, com o eixo em x como as rodas
hel = [lathe([(-.09, .001), (-.09, .040), (.06, .052), (.10, .030), (.12, .001)], 'aro', 18)]
for k in range(3):
    a = k * 2 * math.pi / 3; v = [(dx * (.055 - .018 * (r > .1)) + (r - .1) * .1, r * math.cos(a + w * .75), r * math.sin(a + w * .75)) for r, w0 in ((.045, .42), (.11, .60), (.17, .55), (.205, .22)) for w, dx in ((-w0, -1), (0, 0), (w0, 1))]; hel.append(Carro.thick(obj('pá', v, [[i * 3 + j, i * 3 + j + 1, i * 3 + 4 + j, i * 3 + 3 + j] for i in range(3) for j in range(2)], 'aro'), .008))
# emblema próprio: três ondas; nome no costado
for k in (1, -1):
    for i in range(3): D.append(tube([(k * (float(xq(z)) + (float(xb(z)) - float(xq(z))) * (.62 + .10 * i) + .035), float(quina(z)) + (float(borda(z)) - float(quina(z))) * (.45 + .10 * i) + .012 * math.sin((z + 1.9) * 21), z) for z in np.linspace(-1.9, -1.45, 13)], .008, 'cromo', 5))
vo = join(volante(.185), 'volante'); vo.location = B((0, 1.055, .285)); vo.rotation_euler = (math.radians(40), 0, 0)
car = join(D, 'carroceria', 34); gl = join([vid], 'vidros', 60); ro = join(hel, 'roda', 40); ma = join(lid, 'mala'); mo = join(M, 'mala2', 34); ca = join(crates([(-.32, .215, -2.42, .48, .26, .46), (.24, .215, -2.44, .46, .30, .44)]), 'carga')
save((car, gl, vo, ro, ma, mo, ca))
