"""Interiores vistos pelas vitrines: 4 x 2. Uso: python vitrines.py SAIDA.webp"""
import sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
random.seed(12); W, H, K = 512, 384, 2; A = Image.new('RGB', (W * 4, H * 2))
def mix(a, b, t): return tuple(int(x + (y - x) * t) for x, y in zip(a, b))
def room(wall, floor, light):
    a = Image.new('RGB', (W * K, H * K), wall); d = ImageDraw.Draw(a); d.rectangle((0, 318 * K, W * K, H * K), fill=floor); d.rectangle((0, 0, W * K, 34 * K), fill=mix(wall, (0, 0, 0), .45)); return a, d
def R(d, x0, y0, x1, y1, c): d.rectangle((x0 * K, y0 * K, x1 * K, y1 * K), fill=c)
def E(d, x, y, rx, ry, c): d.ellipse(((x - rx) * K, (y - ry) * K, (x + rx) * K, (y + ry) * K), fill=c)
def person(d, x, y, s=1, c=(15, 13, 12)):
    E(d, x, y, 11 * s, 14 * s, c); d.rounded_rectangle(((x - 5 * s) * K, (y + 8 * s) * K, (x + 5 * s) * K, (y + 26 * s) * K), 3 * K, fill=c)
    d.polygon([(p[0] * K, p[1] * K) for p in ((x - 11 * s, y + 20 * s), (x + 11 * s, y + 20 * s), (x + 27 * s, y + 30 * s), (x + 30 * s, y + 88 * s), (x + 20 * s, y + 90 * s), (x + 19 * s, y + 178 * s), (x - 18 * s, y + 178 * s), (x - 20 * s, y + 90 * s), (x - 30 * s, y + 88 * s), (x - 27 * s, y + 30 * s))], fill=c)
def shelf(d, y0, n, gap, pal, wood, w=(9, 17), h=(18, 34), same=(3, 8)):
    for r in range(n):
        y = y0 + r * gap; x = 16
        while x < W - 26:
            c = random.choice(pal); ww, hh = random.randint(*w), random.randint(*h)
            for _ in range(random.randint(*same)):
                if x > W - 26: break
                q = random.uniform(.82, 1.05); R(d, x, y - hh, x + ww - 1, y, tuple(min(255, int(v * q)) for v in c)); x += ww
            x += random.randint(1, 5)
        R(d, 8, y, W - 8, y + 5, wood); R(d, 8, y + 5, W - 8, y + 13, mix(wood, (0, 0, 0), .75))
def finish(a, i, lamps, warm, power=1.0, blur=1.5):
    m = np.asarray(a.filter(ImageFilter.GaussianBlur(blur * K)).resize((W, H), Image.LANCZOS)).astype(float) / 255; y, x = np.mgrid[0:H, 0:W]; g = np.full((H, W), .30)
    for lx, ly, s in lamps: g += .62 * np.exp(-(((x - lx) / (92 * s)) ** 2 + (np.maximum(0, y - ly) / (190 * s)) ** 2 + (np.minimum(0, y - ly) / 26) ** 2))
    m = m * np.minimum(g, 1.25)[..., None] * np.array(warm) * power
    for lx, ly, s in lamps: m += np.exp(-(((x - lx) / 13) ** 2 + ((y - ly) / 7) ** 2) ** 1.4)[..., None] * np.array(warm) * .95
    m *= (1 - .35 * (np.abs(x - W / 2) / (W / 2)) ** 3)[..., None]; A.paste(Image.fromarray((np.clip(m, 0, 1) * 255).astype('u1')), (i % 4 * W, i // 4 * H))
row = lambda n, y=24, s=1: [(W * (k + .5) / n, y, s) for k in range(n)]
# 0 mercearia: latas em fileiras, geladeira clara, balcão
a, d = room((172, 160, 138), (70, 62, 54), 0); shelf(d, 98, 4, 52, [(142, 52, 40), (166, 128, 58), (72, 92, 62), (186, 178, 158), (62, 74, 96), (120, 84, 54)], (92, 84, 74)); R(d, 352, 62, 500, 316, (52, 58, 60)); R(d, 360, 70, 422, 308, (196, 210, 212)); R(d, 430, 70, 492, 308, (196, 210, 212))
for r in range(5):
    for q in range(11): R(d, 364 + q * 11.6, 88 + r * 46, 371 + q * 11.6, 110 + r * 46, random.choice([(70, 104, 74), (150, 66, 46), (168, 140, 70), (92, 112, 128)]))
R(d, 0, 268, 250, 384, (72, 52, 38)); R(d, 0, 260, 256, 269, (150, 136, 112)); person(d, 172, 128, .95); R(d, 40, 226, 92, 262, (40, 42, 44)); finish(a, 0, row(5), (1, .86, .66))
# 1 ferragens, farmácia e chaves: parede clara, caixas pequenas e ordenadas
a, d = room((196, 196, 188), (84, 84, 80), 0); shelf(d, 92, 5, 42, [(206, 204, 196), (178, 184, 184), (120, 138, 142), (156, 96, 74), (196, 176, 132)], (150, 150, 146), (8, 14), (14, 26), (4, 11)); R(d, 60, 280, 452, 384, (150, 150, 146)); R(d, 52, 272, 460, 282, (206, 204, 198)); R(d, 318, 236, 362, 274, (46, 48, 50)); person(d, 400, 132, .92, (30, 32, 34)); finish(a, 1, row(4), (.95, .97, .92), .92)
# 2 bar
a, d = room((92, 56, 34), (32, 22, 17), 0); R(d, 70, 70, 442, 196, (38, 24, 16)); R(d, 80, 78, 432, 188, (104, 72, 44))
for r in range(3):
    for q in range(26): h = random.randint(16, 27); X = 86 + q * 13.3; R(d, X, 111 + r * 36 - h, X + 7, 111 + r * 36, random.choice([(130, 74, 26), (52, 72, 44), (166, 124, 66), (84, 30, 20), (176, 164, 140)])); R(d, X + 2, 105 + r * 36 - h, X + 5, 112 + r * 36 - h, (40, 28, 20))
    R(d, 80, 111 + r * 36, 432, 114 + r * 36, (30, 18, 12))
R(d, 0, 238, W, 250, (128, 72, 36)); R(d, 0, 250, W, 384, (52, 30, 19)); [R(d, q * 64 + 4, 262, q * 64 + 58, 372, (62, 36, 23)) for q in range(8)]; person(d, 356, 128, .98)
for q in range(6): X = 44 + q * 84; E(d, X, 282, 18, 5, (88, 40, 26)); R(d, X - 2, 284, X + 2, 372, (24, 18, 15))
for q in range(4): R(d, 80 + q * 117 - 1, 0, 80 + q * 117 + 1, 48, (20, 14, 10))
finish(a, 2, row(4, 54, .95), (1, .70, .38))
# 3 lavanderia
a, d = room((176, 184, 178), (92, 94, 92), 0)
for r in range(2):
    for q in range(6): X, Y = 14 + q * 81, 92 + r * 112; R(d, X, Y, X + 78, Y + 109, (190, 192, 188)); R(d, X + 5, Y + 5, X + 73, Y + 18, (110, 118, 122)); E(d, X + 39, Y + 64, 29, 29, (122, 128, 130)); E(d, X + 39, Y + 64, 23, 23, (28, 34, 38)); E(d, X + 33, Y + 57, 8, 6, (78, 90, 98))
R(d, 120, 336, 420, 346, (150, 96, 50)); person(d, 92, 150, 1, (28, 30, 36)); finish(a, 3, row(5), (.94, 1, .97), .9)
# 4 livraria: madeira escura e lombadas
a, d = room((110, 82, 54), (54, 36, 24), 0); shelf(d, 84, 6, 41, [(96, 34, 26), (40, 56, 48), (44, 50, 70), (138, 108, 62), (62, 40, 28), (170, 156, 126), (30, 28, 28)], (66, 42, 26), (4, 8), (22, 32), (2, 7)); [R(d, X, 40, X + 9, 330, (74, 48, 30)) for X in (6, 126, 250, 374, 498)]
R(d, 110, 300, 400, 312, (120, 78, 44)); [R(d, 120 + q * 24, 300 - h, 140 + q * 24, 300, random.choice([(150, 128, 92), (92, 40, 30), (54, 64, 72)])) for q, h in enumerate([18, 30, 12, 24, 34, 16, 22, 10, 28, 20, 14])]; R(d, 120, 312, 130, 384, (70, 44, 26)); R(d, 380, 312, 390, 384, (70, 44, 26)); finish(a, 4, row(3, 30, 1.25), (1, .78, .5), 1.05)
# 5 café e pizzaria: quadro de menu, máquina, balcão
a, d = room((158, 138, 112), (72, 54, 40), 0); R(d, 96, 62, 416, 140, (32, 34, 32))
for c in range(3): [R(d, 112 + c * 102, 76 + r * 12, 112 + c * 102 + random.randint(36, 72), 79 + r * 12, (196, 188, 168)) for r in range(5)]
R(d, 0, 236, W, 248, (166, 122, 78)); R(d, 0, 248, W, 384, (62, 74, 68)); R(d, 60, 186, 168, 236, (150, 152, 150)); R(d, 70, 196, 158, 212, (50, 52, 54)); [E(d, 84 + q * 20, 184, 7, 5, (214, 206, 190)) for q in range(5)]; R(d, 330, 196, 470, 236, (96, 104, 104)); [E(d, 350 + q * 26, 222, 11, 6, (176, 116, 58)) for q in range(5)]; person(d, 236, 118, .95, (34, 28, 24)); finish(a, 5, row(4, 46), (1, .82, .58))
# 6 alfaiate: manequins e araras
a, d = room((126, 112, 96), (58, 44, 34), 0); R(d, 24, 96, 488, 100, (40, 34, 30))
for q in range(34): X = 30 + q * 13.4; c = random.choice([(34, 36, 42), (62, 56, 50), (88, 80, 70), (28, 28, 30), (52, 38, 32)]); d.polygon([(X * K, 100 * K), ((X + 13) * K, 108 * K), ((X + 13) * K, 218 * K), (X * K, 214 * K)], fill=c)
for X, c in ((120, (36, 40, 50)), (256, (70, 62, 54)), (392, (30, 30, 32))):
    R(d, X - 2, 262, X + 2, 350, (30, 26, 24)); E(d, X, 350, 26, 6, (30, 26, 24)); d.polygon([(p[0] * K, p[1] * K) for p in ((X - 13, 140), (X + 13, 140), (X + 37, 156), (X + 33, 268), (X - 33, 268), (X - 37, 156))], fill=c); E(d, X, 136, 8, 9, (170, 146, 112)); d.polygon([(p[0] * K, p[1] * K) for p in ((X - 9, 142), (X + 9, 142), (X, 192))], fill=(200, 194, 182))
finish(a, 6, row(3, 28, 1.1), (1, .84, .62))
# 7 escritório: recepção fria e quase vazia
a, d = room((150, 160, 158), (66, 72, 74), 0); [R(d, 40 + q * 112, 60, 40 + q * 112 + 104, 306, (134, 146, 144)) for q in range(4)]; R(d, 146, 244, 372, 340, (58, 72, 72)); R(d, 138, 236, 380, 246, (186, 188, 182)); R(d, 226, 206, 268, 238, (30, 34, 36)); R(d, 424, 276, 460, 340, (74, 76, 74)); [d.polygon([(p[0] * K, p[1] * K) for p in ((442, 280), (442 + x, y), (446 + x * .7, y + 20))], fill=(52, 76, 54)) for x, y in ((-32, 190), (-14, 168), (8, 160), (28, 184), (40, 214), (-42, 222))]; person(d, 312, 132, .9, (26, 28, 30)); finish(a, 7, row(3, 22, 1.3), (.84, 1, .98), .85)
A.save(sys.argv[1], quality=86, method=6)
