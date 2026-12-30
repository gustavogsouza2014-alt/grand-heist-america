"""Carroceria de automóvel a partir de linhas-guia: perfil, cintura, piso, largura e teto.
O sedã Calder Norte tem gerador próprio; os outros carros usam este."""
from comum import *

class Carro:
    def __init__(s, *, top, belt, bot, wmax, ends, plan, axles, wr, arch, flare, roof, cabin, lean=(.26, .10, .12, .22), floor, cage):
        """top/belt/bot/wmax: ([z], [valor]). ends: (z traseiro, z dianteiro). plan: (início, expoente a, expoente b) na frente e atrás.
        flare: (frente, trás). cabin: (meia largura, quanto fecha em cima, recuo frente, recuo trás). floor: caixa interna z0, z1, meia largura, y."""
        s.top, s.belt, s.bot, s.wmax = (P(*q) for q in (top, belt, bot, wmax)); s.ZR, s.ZF = ends; s.plan_ = plan; s.axF, s.axR = axles; s.wr = wr; s.arch = arch; s.flare = flare; s.roof = np.array(roof); s.cab = cabin; s.leans = lean; s.floor = floor; s.cage = cage
        zs = np.r_[s.spaced(s.ZR, plan[1][0], 15, 1)[:-1], np.linspace(plan[1][0], plan[0][0], 38)[:-1], s.spaced(plan[0][0], s.ZF, 18, 0)]; S = [s.section(z) for z in zs]; n = len(S[0]); V, F_ = [], []
        for z, q in zip(zs, S):
            for sg in (1, -1): V += [(sg * x, y, s.lean(y, z)) for x, y in q]
        for i in range(len(zs) - 1):
            for h in (0, 1):
                for j in range(n - 1): a = i * 2 * n + h * n + j; F_.append([a, a + 1, a + 1 + 2 * n, a + 2 * n])
        s.body = obj('lataria', V, F_, 'pintura'); s.shell = obj('cabine', *s.green(), 'pintura'); s.thick(s.shell, .028); s.glass = obj('vidros', *s.green(.011), 'vidro'); s.trims, s.parts, s.D, s.DP = [], [], [], []
    @staticmethod
    def spaced(a, b, n, first): t = np.linspace(0, 1, n); return a + (b - a) * (1 - np.cos(t * math.pi / 2) if first else np.sin(t * math.pi / 2))
    @staticmethod
    def thick(o, w): q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = w; q.offset = -1; apply(o, q); return o
    def plan(s, z):
        (f, fa, fb), (r, ra, rb) = s.plan_
        if z > f: return max(0, 1 - ((z - f) / (s.ZF - f)) ** fa) ** (1 / fb)
        if z < r: return max(0, 1 - ((r - z) / (r - s.ZR)) ** ra) ** (1 / rb)
        return 1
    def section(s, z):
        pl, w, yb, ye, yt = s.plan(z), s.wmax(z), s.bot(z), s.belt(z), s.top(z); mid = yb + (ye - yb) * .5; fl = s.flare[0] * math.exp(-((z - s.axF) / .44) ** 2) + s.flare[1] * math.exp(-((z - s.axR) / .50) ** 2); hi = (ye - yb) / .74
        pts = [(0, yb), (.6 * w, yb), (w - .09, yb + .005), (w - .055, yb + .035), (w - .045, yb + .10), (w - .035 + fl * .7, mid - .07 * hi), (w - .012 + fl, mid + .06 * hi), (w - .004 + fl * 1.05, ye - .135 * hi), (w - .008 + fl * .85, ye - .075 * hi), (w - .035 + fl * .5, ye - .028), (w - .095, ye + .004), (w * .72, ye + (yt - ye) * .62), (w * .42, ye + (yt - ye) * .92), (0, yt)]
        a = np.array(pts); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; u = np.concatenate([np.linspace(d[i], d[i + 1], k, endpoint=False) for i, k in enumerate((2, 2, 2, 2, 3, 3, 3, 2, 2, 2, 3, 3, 3))] + [[d[-1]]]); q = np.stack([P(d, a[:, 0])(u), P(d, a[:, 1])(u)], 1); q[:, 0] *= pl; return q
    def lean(s, y, z):
        (f, *_), (r, *_) = s.plan_; a, b, c, e = s.leans
        if z > f: k = ((z - f) / (s.ZF - f)) ** 2; return z - k * (a * max(0, y - .52) ** 1.25 + b * max(0, .42 - y))
        if z < r: k = ((r - z) / (r - s.ZR)) ** 2; return z + k * (c * max(0, .80 - y) ** 1.5 + e * max(0, y - .93) + .22 * max(0, .5 - y))
        return z
    def green(s, inset=0, n=40):
        R = s.roof; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=1))]; u = np.linspace(0, d[-1], n); zz, yy = CubicSpline(d, R[:, 0])(u), CubicSpline(d, R[:, 1])(u); V, F_ = [], []; m = 13; w0, shut, (fz, fk), (rz, rk) = s.cab
        for z, y in zip(zz, yy):
            hb = w0 - fk * max(0, z - fz) ** 2 - rk * max(0, rz - z) ** 2; yb = s.belt(z) - .02; h = max(y - yb, .002); wt = hb - shut * min(h, .5) ** 1.08
            pts = [(hb, yb), (hb - (hb - wt) * .5, yb + h * .47), (wt + .012, yb + h * .84), (wt - .05, yb + h * .955), (wt * .6, y - .004), (0, y)]; a = np.array(pts); q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; t = np.concatenate([np.linspace(q[i], q[i + 1], k, endpoint=False) for i, k in enumerate((3, 3, 2, 2, 2))] + [[q[-1]]])
            X, Y = P(q, a[:, 0])(t) - inset, P(q, a[:, 1])(t) - inset
            for sg in (1, -1): V += [(sg * max(x, 0), yv, z) for x, yv in zip(X, Y)]
        for i in range(len(zz) - 1):
            for h in (0, 1):
                for j in range(m - 1): a = i * 2 * m + h * m + j; F_.append([a, a + 1, a + 1 + 2 * m, a + 2 * m])
        return V, F_
    def windows(s, sides, front, rear, trim='preto'):
        """sides: polígonos (z, y); front e rear: (polígono (x, y), z0, z1)."""
        for w in sides: boolean(s.shell, prism(w, 'x', -1.3, 1.3), 'DIFFERENCE')
        for w, a, b in (front, rear): boolean(s.shell, prism(w, 'z', a, b), 'DIFFERENCE')
        for w in sides: ring = prism(frame(w, -.013), 'x', -1.3, 1.3, trim); boolean(ring, prism(w, 'x', -1.4, 1.4), 'DIFFERENCE'); s.trims.append(boolean(s.thick(obj('t', *s.green(-.004), trim), .012), ring, 'INTERSECT'))
    def arches(s):
        for z in (s.axF, s.axR):
            for k in (1, -1): boolean(s.body, cyl((z, s.wr + .012), s.arch, k * .58, k * 1.2, 44), 'DIFFERENCE')
        a, b, w, y = s.floor; boolean(s.body, prism(rounded([(-w, a), (-w, b), (w, b), (w, a)], .08), 'y', y, 1.6), 'DIFFERENCE')
    def gap(s, poly, axis, a, b, w=.0055): r = prism(poly, axis, a, b); boolean(r, prism(frame(poly, w), axis, min(a, b) - .1, max(a, b) + .1), 'DIFFERENCE'); boolean(s.body, r, 'DIFFERENCE')
    def piece(s, poly, axis, a, b, m, inset=0.):
        """Separa um pedaço da própria superfície com outro material."""
        c = prism(poly, axis, a, b, 'interior' if m == 'lanterna' else m); p = copy(s.body, m); boolean(p, c, 'INTERSECT', True); boolean(s.body, c, 'DIFFERENCE')
        if inset: p.location = B((0, 0, -inset if a > 0 else inset))
        s.parts.append(p); return p
    def z_at(s, x, y, front=True): hit, loc, *_ = s.body.ray_cast(B((x, y, 4 if front else -4)), B((0, 0, -1 if front else 1))); return -loc[1] if hit else (s.ZF if front else s.ZR)
    def lens(s, x, y, r, m, z): s.D.append(obj('lente', [(x + r * math.cos(t), y + r * math.sin(t), z) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)] + [(x, y, z + .010)], [[i, (i + 1) % 20, 20] for i in range(20)], m))
    def boot(s, poly, lip, well, floor):
        """Tampa solta, vão com paredes por baixo. well: polígono (x, z) do fundo."""
        lid = copy(s.body); boolean(lid, prism(frame(poly, .004), 'y', lip + .004, 1.6), 'INTERSECT'); u = copy(s.body, 'interior'); u.location = B((0, -.024, .024)); boolean(lid, u, 'DIFFERENCE')
        boolean(s.body, prism(poly, 'y', lip, 1.6, 'interior'), 'DIFFERENCE'); boolean(s.body, prism(well, 'y', floor, 1.6, 'interior'), 'DIFFERENCE'); s.lid = lid
    def door(s, poly, pane):
        """Porta do motorista (lado esquerdo, x positivo). pane: polígono (z, y) do vidro que vai junto."""
        c = prism(frame(poly, .004), 'x', .58, 1.3); d = copy(s.body); boolean(d, c, 'INTERSECT', True); boolean(s.body, c, 'DIFFERENCE'); c = prism(pane, 'x', .30, 1.3, 'vidro'); g = s.thick(copy(s.glass), .004); boolean(g, c, 'INTERSECT')
        q = [np.array(p) for p in pane]; n = len(q); area = sum(q[i][0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * q[i][1] for i in range(n))
        def within(z, y): return all((q[(i + 1) % n][0] - q[i][0]) * (y - q[i][1]) - (q[(i + 1) % n][1] - q[i][1]) * (z - q[i][0]) > 0 if area > 0 else (q[(i + 1) % n][0] - q[i][0]) * (y - q[i][1]) - (q[(i + 1) % n][1] - q[i][1]) * (z - q[i][0]) < 0 for i in range(n))
        bm = bmesh.new(); bm.from_mesh(s.glass.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda m: m.x > .30 and within(-m.y, m.z))(f.calc_center_median())], context='FACES'); bm.to_mesh(s.glass.data); bm.free(); s.DP += [d, g]
    def seat(s, x, y, z, back=-14, tall=.60):
        """Banco baixo: assento, encosto e apoio de cabeça. y é o quadril."""
        s.D += [box((x, y - .15, z + .06), (.48, .15, .52), 'couro', .05, 3), turn(box((x, y + tall / 2 - .06, z - .25), (.47, tall, .11), 'couro', .05, 3), back, 'x', (0, y - .06, z - .25)), turn(box((x, y + tall + .02, z - .25), (.24, .14, .08), 'couro', .035, 3), back, 'x', (0, y - .06, z - .25))]

def volante(R=.18):
    return [torus(R, .015, 'preto'), box((0, 0, .02), (.13, .10, .05), 'preto', .02, 3), box((0, 0, .008), (R * 1.86, .028, .014), 'preto', .005), box((0, -R / 2, .008), (.03, R * .88, .014), 'preto', .005)]
def roda(R, rim, w, spokes, m='aro', twin=True, hole=.045):
    """Pneu, aro, disco e raios. Eixo x, face de fora em +x."""
    t = w / 2; k = R - rim; out = [lathe([(-t + .01, rim), (-t, rim + k * .28), (-t - .004, rim + k * .6), (-t + .012, R - .013), (-t + .035, R), (-.034, R), (-.032, R - .008), (-.026, R - .008), (-.024, R), (.024, R), (.026, R - .008), (.032, R - .008), (.034, R), (t - .035, R), (t - .012, R - .013), (t + .004, rim + k * .6), (t, rim + k * .28), (t - .01, rim)], 'borracha', 52),
        lathe([(-t + .01, rim + .006), (-t + .015, rim - .007), (t - .035, rim - .010), (t - .012, rim + .004), (t - .006, rim + .004), (t - .006, rim - .006), (t - .022, rim - .016), (-t + .02, rim - .018)], m, 44), lathe([(t - .09, rim * .70), (t - .082, rim * .70), (t - .082, .06), (t - .09, .06)], 'disco', 32), lathe([(t - .11, .001), (t - .035, .001), (t - .032, .028), (t - .044, .036), (t - .06, .062), (t - .11, .07)], m, 26)]
    for i in range(spokes):
        for d in ((-.10, .10) if twin else (0,)):
            a = i * 2 * math.pi / spokes + d; v = []
            for r, q, x in ((hole, .018 if not twin else .015, t - .044), (rim * .56, .014 if not twin else .012, t - .036), (rim - .006, .017 if not twin else .013, t - .022)):
                b = a + d * .5 * (r - hole) / (rim - hole); ca, sa = math.cos(b), math.sin(b)
                for dx, dw in ((0, -q), (0, q), (-.03, q), (-.03, -q)): v.append((x + dx, r * ca - dw * sa, r * sa + dw * ca))
            o = obj('raio', v, [[i2 * 4 + j, i2 * 4 + (j + 1) % 4, i2 * 4 + 4 + (j + 1) % 4, i2 * 4 + 4 + j] for i2 in range(2) for j in range(4)] + [[3, 2, 1, 0], [8, 9, 10, 11]], m); q = o.modifiers.new('v', 'BEVEL'); q.width = .004; q.segments = 1; apply(o, q); out.append(o)
    return out
