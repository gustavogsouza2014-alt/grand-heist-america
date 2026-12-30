"""Equipamento da viatura: transforma o Calder Norte no Norte Patrulha, da Polícia Metropolitana (órgão fictício).
Usado por calder_norte.py quando chamado com `patrulha`."""
from comum import *

def letras(texto, alto, m, prof=.004):
    """Letreiro em malha, de frente para +z, centrado na origem."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = texto; c.size = 1; c.resolution_u = 2; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.space_character = 1.08; c.offset = .018; o = bpy.data.objects.new('t', c); C.collection.objects.link(o); C.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); bpy.data.objects.remove(o); k = alto / max(v.co.y for v in me.vertices) / 2
    return obj('letras', [(v.co.x * k, v.co.y * k, prof) for v in me.vertices], [list(p.vertices) for p in me.polygons], m)
def deitar(o, x, y, z, k, pele):
    """Assenta o letreiro na lateral k (1 esquerda, -1 direita), acompanhando a chapa."""
    for v in o.data.vertices:
        a, b = v.co.x, v.co.z; zz = z - k * a; yy = y + b; v.co = B((k * (pele(yy, zz) + .004), yy, zz))
    return o
def equipar(body, door, shell, D, DP, front, rear):
    # portas brancas, com faixa dourada na base do vidro
    def dentro(z, y, q): n = len(q); return sum((q[i][1] > y) != (q[i - 1][1] > y) and z < (q[i - 1][0] - q[i][0]) * (y - q[i][1]) / (q[i - 1][1] - q[i][1]) + q[i][0] for i in range(n)) % 2 == 1
    pele = lambda y, z: next((h[1][0] for h in (o.ray_cast(B((3, y, z)), B((-1, 0, 0))) for o in (door, body)) if h[0]), .92)
    marks = []
    for k, z, txt, h in ((1, .27, 'POLICE', .135), (-1, .27, 'POLICE', .135), (1, -1.93, '27', .10), (-1, -1.93, '27', .10)): marks.append((k, z, deitar(letras(txt, h, 'letreiro' if h > .12 else 'dourado'), 0, .60 if h > .12 else .66, z, k, pele)))
    for o in (body, door):
        me = o.data; me.materials.append(MAT['branco']); w = len(me.materials) - 1; pt = [i for i, m in enumerate(me.materials) if m.name == 'pintura']
        for f in me.polygons:
            c = f.center
            if f.material_index in pt and abs(c.x) > .74 and any(dentro(-c.y, c.z, q) for q in (front, rear)): f.material_index = w
    for k, z, o in marks: (DP if k > 0 and z > 0 else D).append(o)  # o letreiro do lado do motorista abre com a porta
    # barra de luzes no teto: metade vermelha, metade azul, com refletor no meio
    y0 = 1.452; D += [box((0, y0 + .012, -.30), (1.02, .024, .20), 'preto', .008), box((0, y0 + .052, -.30), (.16, .055, .22), 'cromo', .015)]
    for k in (1, -1):
        D += [box((k * .335, y0 + .056, -.30), (.47, .068, .24), 'giroflex', .028, 3), box((k * .50, y0 - .02, -.30), (.05, .06, .08), 'preto', .01)]
    # quebra-mato, holofote na coluna, antenas e luzes na grade
    for k in (1, -1):
        D += [tube([(k * .30, .30, 2.36), (k * .30, .46, 2.45), (k * .30, .74, 2.44), (k * .28, .80, 2.36)], .024, 'preto', 8), box((k * .20, .600, 2.335), (.12, .032, .03), 'giroflex', .008), box((k * .40, 1.13, -1.62), (.14, .035, .04), 'giroflex', .008)]
    for y in (.46, .72): D.append(tube([(-.30, y, 2.45), (.30, y, 2.45)], .022, 'preto', 8))
    D += [tube([(.80, 1.10, .74), (.90, 1.14, .80)], .012, 'preto', 6), tube([(.905, 1.15, .76), (.905, 1.15, .87)], .052, 'preto', 14), tube([(.905, 1.15, .868), (.905, 1.15, .876)], .046, 'farol_vidro', 14)]
    for x, z, h in ((-.35, -1.90, .62), (.30, -.95, .28)): b = 1.06 if z < -1.5 else 1.40; D.append(tube([(x, b, z), (x, b + h, z - h * .12)], .005, 'preto', 5))
    # grade entre os bancos da frente e de trás, rádio e computador de bordo
    D += [box((0, .95, -.72), (1.16, .52, .012), 'preto'), box((0, .82, .34), (.22, .16, .10), 'preto', .02), turn(box((0, .98, .30), (.28, .19, .02), 'preto', .008), -20, 'x', (0, .98, .30))]
    # escudo próprio: ponta para baixo e três barras
    for k in (1, -1):
        e = obj('escudo', [(a, b, .004) for a, b in ((-.055, .07), (0, .085), (.055, .07), (.055, -.01), (0, -.08), (-.055, -.01))], [[0, 1, 2, 3, 4, 5]], 'dourado'); D.append(deitar(e, 0, .60, -.80, k, pele))
