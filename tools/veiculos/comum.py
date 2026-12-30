"""Peças comuns aos geradores de veículos: materiais, cortes, caixas, rodas e gravação.
Eixos do jogo: x = esquerda, y = cima, z = frente. Metros."""
import sys, math
import bpy, bmesh
import numpy as np
from mathutils import Matrix
from scipy.interpolate import PchipInterpolator as P
from scipy.interpolate import CubicSpline

bpy.ops.wm.read_factory_settings(use_empty=True)
C = bpy.context
def B(p): return (p[0], -p[2], p[1])

MAT = {}
def mat(n, col, rough=.5, metal=0., alpha=1., emit=None, coat=0):
    m = bpy.data.materials.new(n); b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Alpha'].default_value = alpha
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    if alpha < 1: m.surface_render_method = 'BLENDED'
    m.use_fake_user = True; MAT[n] = m; return m
mat('pintura', (.035, .075, .085), .32, .55, coat=1); mat('vidro', (.012, .016, .017), .04, 0, .45); mat('preto', (.012, .012, .013), .55); mat('letreiro', (.012, .012, .013), .55); mat('borracha', (.018, .018, .019), .92)
mat('cromo', (.55, .56, .56), .22, 1); mat('aro', (.36, .37, .38), .3, 1); mat('farol_vidro', (.05, .055, .06), .08, .3); mat('farol', (.9, .9, .85), .2, 0, emit=(1, .93, .8)); mat('lanterna', (.22, .008, .006), .14, 0, emit=(.5, .01, .005))
mat('re', (.6, .6, .58), .25); mat('interior', (.045, .04, .036), .85); mat('couro', (.10, .078, .06), .7); mat('placa', (.80, .77, .68), .5); mat('disco', (.25, .25, .26), .4, .9); mat('caixa', (.30, .21, .12), .85); mat('lona', (.07, .085, .06), .9); mat('branco', (.62, .61, .57), .45); mat('seta', (.5, .16, .02), .25); mat('giroflex', (.10, .02, .08), .12); mat('dourado', (.62, .42, .12), .3, .9); mat('convés', (.36, .33, .27), .8)

def obj(n, verts, faces, m):
    me = bpy.data.meshes.new(n); me.from_pydata([B(v) for v in verts], [], faces); me.materials.append(MAT[m]); o = bpy.data.objects.new(n, me); C.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return o
def apply(o, mod): C.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=mod.name)
def boolean(o, c, op, keep=False):
    m = o.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = c; m.solver = 'EXACT'; m.material_mode = 'TRANSFER'; apply(o, m)
    if not keep: bpy.data.objects.remove(c)
    return o
def copy(o, m=None):
    n = o.copy(); n.data = o.data.copy(); C.collection.objects.link(n)
    if m: n.data.materials.clear(); n.data.materials.append(MAT[m])
    return n
def prism(poly, axis, a, b, m='preto'):
    """Polígono extrudado. axis x: poly=(z,y); axis z: poly=(x,y); axis y: poly=(x,z)."""
    f = {'x': lambda p, t: (t, p[1], p[0]), 'z': lambda p, t: (p[0], p[1], t), 'y': lambda p, t: (p[0], t, p[1])}[axis]; n = len(poly)
    return obj('c', [f(p, a) for p in poly] + [f(p, b) for p in poly], [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)], m)
def rounded(poly, r, k=5):
    out = []; n = len(poly)
    for i in range(n):
        p, a, b = (np.array(poly[j], float) for j in (i, i - 1, (i + 1) % n)); da, db = a - p, b - p; R = min(r, .45 * np.linalg.norm(da), .45 * np.linalg.norm(db))
        s, e = p + da / np.linalg.norm(da) * R, p + db / np.linalg.norm(db) * R
        out += [tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e) for t in np.linspace(0, 1, k)]
    return out
def frame(poly, w):
    q = np.array(poly); c = q.mean(0); n = len(q); out = []
    for i in range(n):
        t = q[(i + 1) % n] - q[i - 1]; t = t / (np.linalg.norm(t) + 1e-9); nn = np.array([t[1], -t[0]]); 
        if nn @ (q[i] - c) < 0: nn = -nn
        out.append(q[i] - nn * w)
    return [tuple(x) for x in out]
def cyl(c, r, a, b, n=40, m='preto'):
    return prism([(c[0] + r * math.cos(t), c[1] + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)], 'x', a, b, m)
def box(c, s, m, bev=0, seg=2):
    x, y, z = c; a, b, d = s[0] / 2, s[1] / 2, s[2] / 2
    o = obj('box', [(x + i * a, y + j * b, z + k * d) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], m)
    if bev: q = o.modifiers.new('v', 'BEVEL'); q.width = bev; q.segments = seg; apply(o, q)
    return o

def lathe(prof, m, n=48): return obj('roda', [(x, r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False) for x, r in prof], [[i * len(prof) + j, i * len(prof) + j + 1, (i + 1) % n * len(prof) + j + 1, (i + 1) % n * len(prof) + j] for i in range(n) for j in range(len(prof) - 1)], m)
def torus(R, r, m, nu=36, nv=10): return obj('anel', [((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)) for a in np.linspace(0, 2 * math.pi, nu, endpoint=False) for b in np.linspace(0, 2 * math.pi, nv, endpoint=False)], [[i * nv + j, i * nv + (j + 1) % nv, (i + 1) % nu * nv + (j + 1) % nv, (i + 1) % nu * nv + j] for i in range(nu) for j in range(nv)], m)
def turn(o, ang, axis, about=(0, 0, 0)):
    """Gira uma peça (graus) em torno de um ponto, nos eixos do jogo."""
    b = B(about); v = B({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]); import mathutils
    o.data.transform(Matrix.Translation(b) @ Matrix.Rotation(math.radians(ang), 4, mathutils.Vector(v)) @ Matrix.Translation([-q for q in b])); return o
def tube(pts, r, m, n=10, name='tubo'):
    """Cano que passa pelos pontos."""
    q = [np.array(p, float) for p in pts]; V, F = [], []; up = np.array([0, 0, 1.]) if abs((q[1] - q[0])[2]) < .9 * np.linalg.norm(q[1] - q[0]) else np.array([1., 0, 0])
    for i, p in enumerate(q):
        t = (q[min(i + 1, len(q) - 1)] - q[max(i - 1, 0)]); t /= np.linalg.norm(t); a = np.cross(t, up); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a); R = r[i] if isinstance(r, (list, tuple)) else r
        V += [tuple(p + R * (math.cos(w) * a + math.sin(w) * b)) for w in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    for i in range(len(q) - 1): F += [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for j in range(n)]
    return obj(name, V, F + [list(range(n))[::-1], [(len(q) - 1) * n + j for j in range(n)]], m)
def smooth(pts, k=8):
    """Curva suave pelos pontos dados."""
    a = np.array(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]; u = np.linspace(0, d[-1], k); return [tuple(CubicSpline(d, a[:, i])(t) for i in range(3)) for t in u]
def crates(places):
    """Carga visível: caixas com cinta."""
    out = []
    for x, y, z, a, b, c in places: out += [box((x, y + b / 2, z), (a, b, c), 'caixa', .008, 1), box((x, y + b / 2, z), (a * .16, b + .006, c + .006), 'preto')]
    return out
def join(objs, name, angle=32):
    objs = [o for o in objs if len(o.data.polygons)]; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True); C.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True); 
    if len(objs) > 1: bpy.ops.object.join()
    o = C.view_layer.objects.active; bpy.data.orphans_purge(); o.name = name; o.data.name = name
    bpy.ops.object.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(angle)); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; apply(o, w); return o
def save(objs):
    for o in objs: o.data.calc_loop_triangles(); print(o.name, len(o.data.loop_triangles), 'triângulos')
    bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_apply=True, export_yup=True, export_texcoords=False, export_animations=False)
