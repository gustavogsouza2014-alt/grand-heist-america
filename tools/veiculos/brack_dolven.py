"""Van de carga Brack Dolven, desenho original gerado por código. Uso: python brack_dolven.py SAIDA.glb
Focinho curto, teto alto e reto, compartimento fechado e duas folhas atrás. Do lado direito, porta de correr."""
from carro import *

W = .36
c = Carro(ends=(-2.78, 2.56), axles=(1.74, -1.62), wr=W, arch=.418, flare=(.018, .014),
    top=([-2.78, -2.5, -1.5, 1.2, 1.7, 2.1, 2.36, 2.56], [1.19, 1.20, 1.20, 1.21, 1.205, 1.15, 1.07, .95]),
    belt=([-2.78, -2.4, -1.4, 0, 1.2, 1.8, 2.2, 2.56], [1.155, 1.165, 1.165, 1.165, 1.155, 1.12, 1.045, .88]),
    bot=([-2.78, -2.6, -2.1, -1.0, 1.2, 2.0, 2.35, 2.56], [.47, .42, .37, .35, .35, .33, .34, .38]),
    wmax=([-2.78, -1.62, -.5, .6, 1.74, 2.56], [.975, .985, .985, .985, .980, .94]), plan=((1.92, 3.4, 2.4), (-2.60, 6.0, 4.0)), lean=(.10, .10, .0, .0),
    roof=[(2.08, 1.17), (1.84, 1.40), (1.56, 1.70), (1.30, 1.965), (1.05, 2.105), (.70, 2.165), (.0, 2.185), (-1.2, 2.185), (-2.30, 2.170), (-2.60, 2.110), (-2.685, 1.90), (-2.715, 1.17)], cabin=(.925, .13, (1.2, .16), (-2.45, .3)), floor=(.16, 1.28, .80, .44), cage=None)
f0 = rounded([(1.74, 1.215), (1.34, 1.64), (1.30, 1.64), (1.30, 1.215)], .03); f1 = rounded([(1.23, 1.215), (1.23, 1.72), (1.00, 1.955), (.40, 1.975), (.40, 1.215)], .045)
pane = rounded([(.10, 1.34), (.70, 1.34), (.665, 1.93), (.10, 1.93)], .04); other = [(-x, y) for x, y in pane][::-1]
c.windows([f0, f1], (rounded([(-.80, 1.235), (.80, 1.235), (.70, 1.985), (-.70, 1.985)], .07), 1.05, 2.4), (pane, -3.0, -2.5)); boolean(c.shell, prism(other, 'z', -3.0, -2.5), 'DIFFERENCE')
c.arches()
door = rounded([(1.27, 1.13), (1.285, .84), (1.20, .43), (.32, .43), (.32, 1.4), (1.2, 1.4)], .05); slide = rounded([(.22, 1.4), (.22, .43), (-1.06, .43), (-1.10, .80), (-1.10, 1.4)], .05)
for s in (1, -1): c.gap(door, 'x', s * .82, s * 1.1)
c.gap(slide, 'x', -.82, -1.1); c.gap(rounded([(-.80, 1.75), (.80, 1.75), (.76, 2.36), (-.76, 2.36)], .10), 'y', .98, 1.4)
# a fresta da porta de correr sobe pela lateral; do outro lado, uma emenda de chapa
def seam(poly, k): ring = prism(frame(poly, -.004), 'x', min(k * .5, k * 1.3), max(k * .5, k * 1.3), 'preto'); boolean(ring, prism(frame(poly, .004), 'x', -1.4, 1.4), 'DIFFERENCE'); c.trims.append(boolean(c.thick(obj('t', *c.green(-.002), 'preto'), .006), ring, 'INTERSECT'))
seam(rounded([(.22, 1.0), (.22, 2.03), (-1.10, 2.03), (-1.10, 1.0)], .05), -1)
for k in (1, -1): seam([(-1.13, 1.0), (-1.13, 2.4), (-1.16, 2.4), (-1.16, 1.0)], k) if k > 0 else None
# frente: grade preta única, faróis em pé nas pontas, para-choque sem pintura
for s in (1, -1): c.piece(rounded([(s * .60, .700), (s * .64, .960), (s * 1.1, 1.010), (s * 1.1, .700)], .035), 'z', 1.98, 3.0, 'farol_vidro', .006)
c.piece(rounded([(-.56, .715), (-.60, .900), (.60, .900), (.56, .715)], .04), 'z', 2.05, 3.0, 'preto', .03)
c.piece([(-1.2, .25), (-1.2, .615), (1.2, .615), (1.2, .25)], 'z', 2.00, 3.0, 'preto'); c.piece([(-1.2, .30), (-1.2, .565), (1.2, .565), (1.2, .30)], 'z', -2.50, -3.0, 'preto')
for s in (1, -1): c.piece(rounded([(s * .835, .66), (s * .835, 1.13), (s * 1.2, 1.13), (s * 1.2, .66)], .02), 'z', -2.62, -3.0, 'lanterna', .003)
c.hollow(-2.68, .06, .60, .60); c.hollow(-2.68, .06, .83, .86)
leaf = rounded([(.006, .600), (.79, .600), (.815, 1.16), (.735, 2.070), (.006, 2.070)], .02); left = c.gate(leaf, -2.55); c.rear = (other, -3.0, -2.5); right = c.gate([(-x, y) for x, y in leaf][::-1], -2.55); c.lid = [left[0], right[0]]
D = c.D
for s in (1, -1):
    c.lamp(s * .715, .795, .085, .085, e=2.2); c.lamp(s * .715, .895, .085, .05); c.lamp(s * .835, .84, .05, .15, 'seta')
    D += [box((s * .972, .60, -.30), (.030, .06, 2.0), 'preto', .010), box((s * .76, .90, c.axR), (.18, .60, .96), 'interior', .05, 3), box((s * .955, .40, .78), (.10, .05, .90), 'preto', .014)]
    for z0 in (c.axF, c.axR): D.append(box((s * .5, .18 + W * .5, z0), (.6, .06, .06), 'preto'))
D += [box((-.945, 1.235, -1.88), (.020, .030, 1.36), 'preto', .006), tube([(-.6, .36, -2.3), (-.6, .36, -2.74)], .032, 'cromo', 14)]
for z in np.linspace(-2.2, .6, 5): D.append(box((0, c.roof_y(0, z) + .004, z), (1.10, .014, .05), 'pintura', .005, 1))
for z in (1.0, -2.5):
    for k in (1, -1): D.append(box((k * .55, c.roof_y(.55, z) + .008, z), (.10, .03, .05), 'seta' if z > 0 else 'lanterna', .010, 1))
for k in range(3): D.append(box((0, .765 + k * .045, c.z_at(0, .66) - .012), (1.08, .014, .03), 'aro', .004, 1))
c.mirror(1.36, 1.24, (.20, .32, .11), .12); c.handles(1.045, (.44,), 'preto'); D += [box((-.995, 1.045, .10), (.020, .035, .17), 'preto', .008)]; D += c.plate(.47)
# folhas: maçanetas, dobradiças e placa
zr = c.ZR + .004
for l, k in ((left, 1), (right, -1)):
    for y in (.80, 1.24, 1.98): l.append(box((k * .775 if y < 1.9 else k * .70, y, zr - .002 if y < 1.9 else -2.672), (.07, .09, .03), 'preto', .008, 1))
left += [box((.075, 1.02, zr - .012), (.045, .17, .03), 'preto', .010), box((.38, .80, zr - .004), (.31, .155, .012), 'preto', .004), box((.38, .80, zr - .010), (.30, .145, .008), 'placa', .003)]
# emblema Brack: um B de três blocos
for front, y, l in ((True, .955, D), (False, 1.02, right)):
    k = 1 if front else -1; X0 = 0 if front else -.38; z = c.z_at(0, y) + .004 if front else zr - .008
    for dx, dy, w, h in ((-.030, 0, .016, .070), (.012, .019, .050, .026), (.016, -.019, .058, .026)): l.append(box((X0 + dx * k, y + dy, z), (w, h, .010), 'cromo', .002, 1))
c.door(door, [(1.265, 1.10), (1.265, 1.76), (1.03, 2.03), (.32, 2.06), (.32, 1.10)])
D += [box((0, .455, .74), (1.60, .03, 1.18), 'interior'), box((0, 1.16, 1.22), (1.62, .24, .40), 'interior', .05, 3), box((.43, 1.285, 1.10), (.40, .07, .18), 'preto', .025, 3), box((0, 1.22, 1.02), (.30, .16, .02), 'preto', .008), box((0, 1.31, .10), (1.66, 1.50, .03), 'interior'), box((0, .600, -1.30), (1.64, .02, 2.72), 'preto'), box((-.18, .72, .50), (.30, .20, .56), 'interior', .04, 3)]
for x in (.43, -.43): c.seat(x, .90, .42, -6, .66)
vo = join(volante(.20), 'volante'); vo.location = B((.43, 1.285, .93)); vo.rotation_euler = (math.radians(38), 0, 0)
car = join([c.body, c.shell, *c.trims, *c.parts, *D], 'carroceria'); gl = join([c.glass], 'vidros', 60); ro = join(roda(W, .215, .23, 8, 'branco', False), 'roda', 40); po = join(c.DP, 'porta'); ma = join(left, 'mala'); m2 = join(right, 'mala2')
ca = join(crates([(-.38, .612, -.45, .62, .66, .70), (.34, .612, -.42, .66, .52, .66), (-.32, .612, -1.25, .54, .50, .66), (.30, .612, -1.22, .50, .74, .62), (-.38, .612, -2.18, .66, .44, .60), (.36, .612, -2.20, .60, .56, .58), (-.34, 1.056, -2.16, .50, .34, .48)]), 'carga')
save((car, gl, vo, ro, po, ma, m2, ca))
