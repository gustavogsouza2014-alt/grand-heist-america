"""Moto esportiva Tamsin Cobre, desenho original gerado por código. Uso: python tamsin_cobre.py SAIDA.glb
Quadro de duas vigas à mostra, quatro cilindros em linha, bico pequeno e rabeta alta com um compartimento."""
from carro import *

W, AF, AR = .305, .70, -.69; D, G = [], []
# tanque, banco e rabeta
D += [blob([(.36, .84, .05, .04, 2.2), (.30, .855, .125, .085, 2.6), (.14, .875, .165, .110, 2.8), (-.02, .855, .150, .095, 2.6), (-.13, .82, .095, .060, 2.3), (-.18, .805, .05, .03, 2)], 'pintura', 22), prism([(.035 * math.cos(q), .16 + .035 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 18, endpoint=False)], 'y', .975, .992, 'cromo')]
D += [blob([(-.10, .800, .06, .025, 2.2), (-.17, .805, .115, .035, 2.6), (-.36, .812, .150, .040, 3), (-.48, .835, .130, .045, 3), (-.53, .850, .06, .03, 2.4)], 'couro', 18), blob([(-.14, .755, .07, .03, 2.4), (-.36, .762, .125, .040, 2.6), (-.62, .840, .110, .045, 2.8), (-.86, .925, .075, .035, 2.6), (-.95, .955, .035, .018, 2.2)], 'preto', 18)]
# compartimento sob a rabeta: caixa na moto, tampa pintada em peça própria
CASE = rounded([(-.112, -.50), (.112, -.50), (.075, -.90), (-.075, -.90)], .03, 4); base = prism(CASE, 'y', .825, .905, 'preto'); boolean(base, prism(frame(CASE, .010), 'y', .838, 1.3, 'interior'), 'DIFFERENCE'); D.append(base)
lid = prism([(x * 1.04, z) for x, z in CASE], 'y', .907, .985, 'pintura')
for v in lid.data.vertices:  # a rabeta sobe para trás e afina em cunha
    z, y = -v.co.y, v.co.z; t = (-.50 - z) / .40
    if y > .95: v.co.z = .945 + .065 * t; v.co.x *= .62; v.co.y += .05 * (t - .5)
q = lid.modifiers.new('v', 'BEVEL'); q.width = .016; q.segments = 3; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(40); apply(lid, q); LID = [lid, box((0, .945, -.908), (.12, .028, .014), 'lanterna', .005)]
# quadro: duas vigas largas, da coluna até o eixo do braço
for k in (1, -1):
    q = obj('viga', [(k * x, y, z) for x0, x1, z, y0, y1 in ((.030, .055, .40, .76, .88), (.105, .140, .24, .66, .79), (.145, .180, .02, .56, .68), (.140, .172, -.20, .42, .60), (.125, .150, -.30, .32, .50)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j] for i in range(4) for j in range(4)] + [[3, 2, 1, 0], [16, 17, 18, 19]], 'aro'); b = q.modifiers.new('v', 'BEVEL'); b.width = .008; b.segments = 2; b.limit_method = 'ANGLE'; apply(q, b); D.append(q)
    D += [tube([(k * .115, .52, -.20), (k * .10, .74, -.44), (k * .07, .86, -.80)], .014, 'preto', 8)]
    q = obj('braco', [(k * x, y, z) for x0, x1, z, y0, y1 in ((.10, .145, -.24, .35, .45), (.115, .155, -.46, .33, .43), (.125, .155, AR + .02, W - .035, W + .035), (.125, .155, AR - .06, W - .03, W + .03)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j] for i in range(3) for j in range(4)] + [[3, 2, 1, 0], [12, 13, 14, 15]], 'aro'); D.append(q)
    D += [tube([(k * .15, W, AR), (k * .172, W, AR)], .024, 'cromo', 12)]
    # para-pernas e pedaleiras recuadas
    D += [tube([(k * .13, .40, -.27), (k * .27, .40, -.27)], .012, 'borracha', 8), box((k * .150, .42, -.27), (.012, .13, .09), 'aro', .004, 1), tube([(k * .12, .56, -.55), (k * .24, .56, -.55)], .010, 'borracha', 8)]
# motor: quatro cilindros em linha, inclinados, com cárter e radiador
D += [turn(box((0, .545, .13), (.39, .20, .20), 'preto', .015), 18, 'x', (0, .50, .1)), turn(box((0, .665, .10), (.36, .05, .19), 'aro', .015), 18, 'x', (0, .50, .1)), blob([(.24, .36, .10, .07, 3), (.18, .37, .175, .115, 3.4), (-.04, .37, .185, .125, 3.6), (-.22, .38, .16, .11, 3.2), (-.27, .38, .08, .06, 2.6)], 'aro', 18)]
for i in range(5): D.append(turn(box((0, .47 + i * .034, .13), (.41, .009, .225), 'aro', .003, 1), 18, 'x', (0, .50, .1)))
for x0, z0 in ((.185, .06), (-.185, .06), (.18, -.12)): D.append(prism([(z0 + .075 * math.cos(w), .37 + .075 * math.sin(w)) for w in np.linspace(0, 2 * math.pi, 22, endpoint=False)], 'x', x0 - .012, x0 + .012, 'cromo'))
D += [turn(box((0, .62, .335), (.34, .24, .035), 'preto', .008), -12, 'x', (0, .62, .335)), turn(box((0, .62, .354), (.30, .20, .006), 'interior', .002), -12, 'x', (0, .62, .335))]
# escapamento 4 em 1, curto, sob o motor; bico inferior pintado
for x in (-.135, -.045, .045, .135): D.append(tube(smooth([(x, .53, .24), (x * .95, .44, .33), (x * .7, .30, .29), (x * .3, .225, .10)], 10), .019, 'cromo', 8))
D += [tube(smooth([(0, .225, .12), (0, .215, -.10), (-.08, .23, -.26), (-.145, .28, -.38)], 10), .034, 'cromo', 12), tube([(-.150, .275, -.34), (-.165, .30, -.42), (-.195, .36, -.62), (-.197, .365, -.64)], [.036, .055, .060, .045], 'preto', 14), tube([(-.196, .363, -.632), (-.198, .366, -.646)], .036, 'cromo', 12)]
D += [blob([(.36, .27, .06, .05, 2.6), (.30, .25, .13, .075, 3), (.05, .225, .155, .075, 3.4), (-.20, .225, .13, .055, 3), (-.27, .235, .05, .03, 2.4)], 'pintura', 18)]
# defletores do radiador: lâminas em cunha dos dois lados do tanque
for k in (1, -1):
    q = prism(rounded([(.47, .795), (.16, .845), (-.02, .765), (.20, .700), (.30, .585), (.37, .600)], .03), 'x', k * .172, k * .190, 'pintura'); b = q.modifiers.new('v', 'BEVEL'); b.width = .006; b.segments = 2; b.limit_method = 'ANGLE'; apply(q, b)
    for v in q.data.vertices: v.co.x -= k * max(0, -v.co.y - .20) * .16 + k * max(0, .70 - v.co.z) * .12
    D.append(q)
# bico, farol duplo e bolha
D += [blob([(.665, .83, .03, .03, 2.2), (.64, .835, .085, .060, 2.6), (.56, .855, .135, .090, 2.8), (.44, .875, .160, .095, 2.8), (.34, .87, .150, .070, 2.6)], 'pintura', 20)]
for k in (1, -1):
    D += [turn(turn(box((k * .062, .825, .640), (.080, .036, .030), 'farol_vidro', .012, 3), k * 14, 'z', (k * .062, .825, .64)), k * 22, 'y', (k * .062, .825, .64)), turn(turn(box((k * .062, .825, .652), (.050, .018, .016), 'farol', .007, 2), k * 14, 'z', (k * .062, .825, .64)), k * 22, 'y', (k * .062, .825, .64)), box((k * .20, .82, .50), (.055, .026, .04), 'seta', .010, 2), tube([(k * .11, .83, .50), (k * .19, .82, .50)], .007, 'preto', 6), tube([(0, .80, -.95), (k * .13, .78, -.99)], .007, 'preto', 6), box((k * .15, .78, -.99), (.05, .026, .04), 'seta', .010, 2)]
n = 9; V = [(math.sin(t) * (.125 - .030 * s), .925 + .16 * s - .02 * abs(math.sin(t)), .56 - .20 * s - .10 * (1 - math.cos(t))) for s in np.linspace(0, 1, 5) for t in np.linspace(-1.35, 1.35, n)]; bolha = Carro.thick(obj('bolha', V, [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(4) for j in range(n - 1)], 'vidro'), .004)
D += [box((0, .945, .43), (.17, .07, .03), 'preto', .010), turn(box((0, .955, .412), (.13, .05, .004), 'farol_vidro', .002), 0, 'x')]
def arco(z, r, a0, a1, w, m, n=12): V = [(x, W + (r - (.0 if abs(x) < w * .8 else .016)) * math.sin(q), z + (r - (.0 if abs(x) < w * .8 else .016)) * math.cos(q)) for q in np.linspace(math.radians(a0), math.radians(a1), n) for x in (-w, -w * .75, 0, w * .75, w)]; return Carro.thick(obj('paralama', V, [[i * 5 + j, i * 5 + j + 1, i * 5 + 6 + j, i * 5 + 5 + j] for i in range(n - 1) for j in range(4)], m), .006)
D += [arco(AR, W + .035, 40, 120, .095, 'preto'), tube([(0, .90, -.90), (0, .66, -1.03)], .012, 'preto', 6), box((0, .64, -1.04), (.19, .12, .008), 'placa', .003), box((.135, .315, -.48), (.018, .06, .44), 'preto', .012, 2)]
# ---------- direção: garfo invertido, semiguidões, para-lama. Origem na coluna, inclinada 24 graus ----------
R = 24; HX = (0, .84, .40); up = lambda d, x=0, f=0: (x, HX[1] + d * math.cos(math.radians(R)) + f * math.sin(math.radians(R)), HX[2] - d * math.sin(math.radians(R)) + f * math.cos(math.radians(R)))
foot = -(HX[1] - W) / math.cos(math.radians(R))
for k in (1, -1):
    x = k * .100; G += [tube([up(.07, x, .03), up(-.30, x, .03)], .029, 'dourado', 12), tube([up(-.28, x, .03), up(foot, x, .03), (x, W - .02, AF + .004)], .021, 'cromo', 10), box((x, W, AF), (.045, .10, .07), 'aro', .012), box(up(-.05, x, .03), (.072, .05, .07), 'preto', .012)]
    G += [tube([up(.055, x, .03), (k * .20, .915, .385), (k * .345, .895, .300)], .012, 'preto', 8), tube([(k * .235, .911, .365), (k * .355, .893, .294)], .018, 'borracha', 10), tube([(k * .23, .905, .405), (k * .345, .885, .345)], .006, 'cromo', 6), box((k * .215, .915, .378), (.05, .045, .045), 'preto', .01), tube([(k * .17, .93, .47), (k * .27, 1.03, .46)], .008, 'preto', 6), box((k * .305, 1.045, .455), (.12, .062, .03), 'pintura', .018, 2), box((k * .305, 1.045, .438), (.10, .046, .004), 'cromo', .002, 1)]
G += [tube([up(.05, -.13, .02), up(.05, .13, .02)], .026, 'preto', 8), tube([up(-.09, -.13, .02), up(-.09, .13, .02)], .028, 'preto', 8), arco(AF, W + .032, 25, 130, .075, 'pintura')]
wheel = [o for o in roda(W, .215, .15, 3, 'aro', True, .032)] + [lathe([(-.075, .001), (.072, .001), (.072, .028), (-.075, .028)], 'cromo', 16), lathe([(.054, .145), (.060, .145), (.060, .08), (.054, .08)], 'disco', 30), lathe([(-.060, .145), (-.054, .145), (-.054, .08), (-.060, .08)], 'disco', 30)]
gu = join(G, 'volante', 34); C.scene.cursor.location = B(HX); bpy.ops.object.select_all(action='DESELECT'); gu.select_set(True); C.view_layer.objects.active = gu; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
mo = join(D, 'carroceria', 34); vi = join([bolha], 'vidros', 60); ro = join(wheel, 'roda', 40); ma = join(LID, 'mala', 34); ca = join(crates([(0, .840, -.62, .15, .060, .16), (0, .840, -.79, .11, .055, .12)]), 'carga')
save((mo, vi, gu, ro, ma, ca))
