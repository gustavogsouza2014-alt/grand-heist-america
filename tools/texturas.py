"""Gera as texturas do quarteirão. Uso: python texturas.py PASTA_FONTES SAIDA
Bases: Poly Haven (CC0). Janelas, placas, vitrines e marcas são desenhadas aqui."""
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); Image.MAX_IMAGE_PIXELS = None
rng = np.random.default_rng(7); random.seed(7)
def save(im, n, q=84): im.save(f'{OUT}/{n}.webp', quality=q, method=6); print(n, im.size, os.path.getsize(f'{OUT}/{n}.webp') // 1024, 'KB')
def tex(n, k, s=1024): return Image.open(f'{SRC}/tex/{n}_{k}.jpg').convert('RGB').resize((s, s), Image.LANCZOS)
def font(n, s): return ImageFont.truetype(f'{SRC}/fonts/{n}.ttf', s)
def arr(im): return np.asarray(im).astype(float) / 255
def img(a): return Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1'))

for n, q in (('asphalt_04', 86), ('brick_wall_005', 84), ('factory_brick', 84), ('brick_wall_10', 82)):
    save(tex(n, 'd'), n + '_d', q); save(tex(n, 'n'), n + '_n', 88)

def noise(s, o=5):
    a = np.zeros((s, s))
    for i in range(o): k = 2 ** (i + 2); t = rng.random((k, k)); t = np.pad(t, ((0, 1), (0, 1)), 'wrap'); a += np.asarray(Image.fromarray((t * 255).astype('u1')).resize((s + s // k, s + s // k), Image.BICUBIC))[:s, :s] / 255 / 2 ** i
    return (a - a.min()) / (a.max() - a.min())
def slabs(base, bn, rows, cols, joint, off, tone, var, name, spots=0):
    """Placas de pedra ou concreto: base fotográfica + juntas + variação por placa."""
    s = 1024; a = arr(tex(base, 'd')); nm = arr(tex(bn, 'n')); a = a / a.mean((0, 1)) * tone
    h = np.ones((s, s)); y, x = np.mgrid[0:s, 0:s]; rh = s / rows
    for r in range(rows):
        m = (y >= r * rh) & (y < (r + 1) * rh); cw = s / cols; xx = (x + (off * cw if r % 2 else 0)) % s; c = (xx // cw).astype(int)
        for k in range(cols): a[m & (c == k)] *= 1 + rng.normal(0, var) + rng.normal(0, var * .25, 3)
        d = np.minimum(np.minimum((y - r * rh), (r + 1) * rh - y), np.minimum(xx % cw, cw - xx % cw)); h[m] = np.clip(d / joint, 0, 1)[m]
    a *= (.52 + .48 * h)[..., None]; a *= (.86 + .28 * noise(s))[..., None]
    if spots:
        im = img(a); d = ImageDraw.Draw(im, 'RGBA')
        for _ in range(spots): X, Y, r = rng.integers(0, s), rng.integers(0, s), rng.integers(2, 6); d.ellipse((X - r, Y - r * .8, X + r, Y + r * .8), fill=(35, 35, 36, int(rng.integers(70, 170))))
        a = arr(im)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 1.1; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 1.1
    nm[..., 0] -= gx * .5; nm[..., 1] += gy * .5; save(img(a), name + '_d'); save(img(nm), name + '_n', 88)
slabs('concrete_floor_worn_001', 'asphalt_04', 2, 2, 7, 0, np.array([.47, .465, .45]), .055, 'calcada', 90)
slabs('white_plaster_02', 'white_plaster_02', 4, 2, 5, .5, np.array([.60, .565, .50]), .045, 'pedra')
save(tex('painted_metal_shutter', 'd', 512), 'porta_aco_d'); save(tex('painted_metal_shutter', 'n', 512), 'porta_aco_n', 88)

# ---------- janelas: 8 x 4 tipos; cor e luz ----------
CW, CH = 128, 192; W, H = CW * 8, CH * 4; col = Image.new('RGB', (W, H)); emi = Image.new('RGB', (W, H))
WARM = [(255, 190, 112), (255, 205, 140), (250, 176, 96), (255, 214, 160)]
for i in range(32):
    x0, y0 = i % 8 * CW, i // 8 * CH; c = Image.new('RGB', (CW, CH), (16, 18, 20)); e = Image.new('RGB', (CW, CH)); dc, de = ImageDraw.Draw(c), ImageDraw.Draw(e)
    lit = i >= 20; w = random.choice(WARM); office = i in (26, 27, 28, 29)
    if lit:
        for y in range(CH): k = (.62 - .30 * y / CH) if not office else .55; de.line((0, y, CW, y), fill=tuple(int(v * k) for v in (w if not office else (225, 232, 225))))
        if office:
            for k in range(3): de.rectangle((8 + k * 6, 14 + k * 13, CW - 8 - k * 6, 18 + k * 13), fill=(255, 255, 245))
            de.rectangle((0, CH * .66, CW, CH), fill=(60, 62, 58))
            for q in range(3): X = 10 + q * 40; de.rectangle((X, CH * .57, X + 24, CH * .67), fill=(38, 42, 44))
        else:
            de.rectangle((0, CH * .74, CW, CH), fill=tuple(int(v * .20) for v in w)); X = random.randint(20, 90); de.ellipse((X - 26, 56, X + 26, 116), fill=tuple(int(v * .95) for v in w)); de.polygon([(X - 13, 78), (X + 13, 78), (X + 19, 98), (X - 19, 98)], fill=(255, 236, 200)); de.line((X, 98, X, 150), fill=(40, 26, 16), width=3)
            X2 = (X + 60) % 100; de.rectangle((X2, 44, X2 + 26, 78), fill=tuple(int(v * .25) for v in w))
        if i == 31:  # silhueta de alguém à janela
            de.ellipse((52, 74, 76, 104), fill=(20, 13, 9)); de.polygon([(38, 192), (42, 118), (64, 104), (86, 118), (92, 192)], fill=(20, 13, 9))
        e = e.filter(ImageFilter.GaussianBlur(1.6)); de = ImageDraw.Draw(e)
    k = i % 5  # cortinas e persianas
    if k in (1, 3) and not office:
        t = random.choice([(116, 108, 96), (92, 84, 78), (128, 122, 112), (70, 78, 80)]); L = random.randint(22, 44)
        for s in (0, 1):
            for q in range(L): f = .72 + .28 * np.sin(q * .85); X = q if s == 0 else CW - 1 - q; dc.line((X, 0, X, CH), fill=tuple(int(v * f) for v in t)); (de.line((X, 0, X, CH), fill=tuple(int(v * f * .42 * u / 255) for v, u in zip(t, w))) if lit else None)
    elif k == 2 or office and i % 2:
        Hh = random.randint(50, 150)
        for y in range(0, Hh, 5): f = random.uniform(.85, 1); dc.rectangle((0, y, CW, y + 3), fill=tuple(int(v * f) for v in (138, 134, 124))); (de.rectangle((0, y, CW, y + 3), fill=tuple(int(v * .5 * f) for v in w)) if lit else None)
    elif k == 4: Hh = random.randint(40, 110); dc.rectangle((0, 0, CW, Hh), fill=(150, 143, 126)); (de.rectangle((0, 0, CW, Hh), fill=tuple(int(v * .62) for v in w)) if lit else None)
    # caixilho de guilhotina
    fr = [(76, 74, 70), (40, 44, 44), (104, 100, 92), (34, 32, 30)][i // 8]
    if office: fr = (36, 40, 42)
    bars = [(0, 0, CW, 7), (0, CH - 9, CW, CH), (0, 0, 7, CH), (CW - 7, 0, CW, CH), (0, CH // 2 - 4, CW, CH // 2 + 4)]
    if i % 3 == 0: bars.append((CW // 2 - 2, 0, CW // 2 + 2, CH // 2))
    for b in bars: dc.rectangle(b, fill=fr); de.rectangle(b, fill=(0, 0, 0)); dc.line((b[0], b[3] - 1, b[2], b[3] - 1), fill=tuple(v // 2 for v in fr))
    col.paste(c, (x0, y0)); emi.paste(e, (x0, y0))
save(col, 'janelas_d', 88); save(emi, 'janelas_e', 88)

# ---------- vitrines: 4 x 2 ----------
SW, SH = 512, 384; v = Image.new('RGB', (SW * 4, SH * 2))
tones = [(255, 206, 142), (235, 240, 230), (255, 178, 96), (255, 220, 170), (200, 226, 232), (255, 198, 130), (240, 232, 214), (255, 170, 90)]
for i, w in enumerate(tones):
    a = Image.new('RGB', (SW, SH)); d = ImageDraw.Draw(a)
    for y in range(SH): k = .50 - .22 * y / SH; d.line((0, y, SW, y), fill=tuple(int(q * k) for q in w))
    d.rectangle((0, SH * .80, SW, SH), fill=tuple(int(q * .17) for q in w))
    for q in range(5): X = 50 + q * 104; d.ellipse((X - 15, 16, X + 15, 36), fill=(255, 250, 235))
    kind = i % 4
    if kind in (0, 1):  # prateleiras
        for r in range(4):
            y = 90 + r * 56; d.rectangle((14, y, SW - 14, y + 5), fill=tuple(int(q * .16) for q in w)); x = 18
            while x < SW - 40: ww, hh = random.randint(9, 26), random.randint(20, 44); c = [random.randint(50, 190) for _ in range(3)]; d.rectangle((x, y - hh, x + ww, y), fill=tuple(int(c[j] * w[j] / 255 * .72) for j in range(3))); x += ww + random.randint(1, 5)
    elif kind == 2:  # balcão e banquetas
        d.rectangle((0, 210, SW, 226), fill=(96, 50, 24)); d.rectangle((0, 226, SW, 320), fill=(44, 24, 14)); d.rectangle((60, 66, SW - 60, 150), fill=(34, 24, 18))
        for q in range(16): X = 72 + q * 23; d.rectangle((X, 92, X + 9, 138), fill=random.choice([(150, 88, 32), (70, 96, 60), (170, 130, 80), (110, 36, 26)]))
        for q in range(5): X = 60 + q * 96; d.ellipse((X - 18, 240, X + 18, 250), fill=(20, 14, 12)); d.line((X, 250, X, 320), fill=(20, 14, 12), width=5); d.line((X, 0, X, 52), fill=(20, 14, 10), width=2); d.ellipse((X - 14, 46, X + 14, 72), fill=(255, 214, 140))
    else:  # máquinas redondas (lavanderia)
        for r in range(2):
            for q in range(6): X, Y = 14 + q * 82, 100 + r * 104; d.rectangle((X, Y, X + 76, Y + 98), fill=(150, 152, 148)); d.ellipse((X + 14, Y + 24, X + 62, Y + 72), fill=(60, 64, 66)); d.ellipse((X + 21, Y + 31, X + 55, Y + 65), fill=(24, 30, 34))
    if i in (1, 2, 5):
        X = random.randint(140, 380); d.ellipse((X - 17, 130, X + 17, 172), fill=(18, 14, 12)); d.polygon([(X - 44, 330), (X - 36, 192), (X, 172), (X + 36, 192), (X + 44, 330)], fill=(18, 14, 12))
    v.paste(a.filter(ImageFilter.GaussianBlur(2.4)), (i % 4 * SW, i // 4 * SH))
save(v.resize((1536, 576), Image.LANCZOS), 'vitrines', 82)

# ---------- placas: nomes inventados ----------
SG = [('MERROW DELI', 'Oswald', (24, 58, 44), (240, 226, 190), 'CAFÉ · SANDWICHES · 24 HOURS'), ('Luna Laundry', 'Pacifico', (232, 226, 210), (36, 70, 104), 'WASH · DRY · FOLD'), ('KESTNER HARDWARE', 'BarlowCondensed', (150, 40, 26), (244, 236, 220), 'SINCE 1951'), ('The Low Tide', 'Lobster', (18, 20, 24), (236, 164, 72), 'BAR'),
      ('OAKUM BOOKS', 'PlayfairDisplay', (34, 38, 42), (222, 206, 170), 'USED & RARE'), ('Halcyon Coffee', 'AbrilFatface', (222, 212, 192), (44, 34, 28), ''), ('DOYEN & SON', 'PlayfairDisplay', (26, 22, 20), (206, 176, 112), 'TAILORS'), ('SILVERNAIL', 'BebasNeue', (196, 152, 34), (24, 22, 20), 'PAWN · GOLD · LOANS'),
      ('NOOR GROCERY', 'BarlowCondensed', (30, 84, 60), (250, 244, 226), 'FRUIT · FLOWERS · COLD DRINKS'), ('LIBERATO', 'Righteous', (120, 26, 22), (250, 232, 200), 'PIZZA BY THE SLICE'), ('TESSERA PHARMACY', 'Oswald', (228, 230, 226), (20, 96, 84), 'PRESCRIPTIONS'), ('HALEWARDEN', 'BarlowCondensed', (47, 93, 90), (237, 232, 220), 'SECURE TRANSPORT'),
      ('MARLOWE LOCKS', 'BebasNeue', (28, 40, 66), (240, 200, 84), 'KEYS · SAFES · REPAIR'), ('Orchid Nails', 'Lobster', (62, 30, 54), (244, 206, 220), ''), ('ABACUS TAX', 'Oswald', (214, 210, 200), (120, 30, 26), 'ACCOUNTING · NOTARY'), ('FOR LEASE', 'BarlowCondensed', (198, 192, 178), (30, 30, 30), 'RETAIL SPACE · GROUND FLOOR')]
s = Image.new('RGB', (1024, 1024)); 
for i, (t, f, bg, fg, sub) in enumerate(SG):
    a = Image.new('RGB', (1024, 256), bg); d = ImageDraw.Draw(a); sz = 150
    while d.textlength(t, font(f, sz)) > (700 if sub else 900): sz -= 4
    F1 = font(f, sz); w = d.textlength(t, F1); b = d.textbbox((0, 0), t, F1); d.text(((1024 - w) / 2, 112 - (b[1] + b[3]) / 2 - (0 if sub else -16)), t, fg, F1)
    if sub: F2 = font('BarlowCondensed', 42); w = d.textlength(sub, F2); d.text(((1024 - w) / 2, 192), sub, fg, F2)
    d.rectangle((10, 10, 1013, 245), outline=fg, width=4); n = noise(256, 4); q = arr(a) * (.80 + .28 * np.asarray(img(n).resize((1024, 256))) / 255)[..., None]
    s.paste(img(q).resize((512, 128), Image.LANCZOS), (i % 2 * 512, i // 2 * 128))
save(s, 'placas', 90)

# ---------- marcas do chão e placas de rua (com transparência) ----------
M = 1024; d = np.zeros((M, M, 4)); n1, n2 = noise(M, 6), noise(M, 7)
def cell(x, y, w, h, rgb, al): d[y:y + h, x:x + w, :3] = rgb; d[y:y + h, x:x + w, 3] = al[y:y + h, x:x + w] if al.shape == (M, M) else al
fine = arr(tex('asphalt_04', 'd')).mean(2); fine = (fine - fine.mean()) / fine.std(); worn = np.clip(.80 + .16 * fine + (n1 - .5) * .7, .12, .9)
cell(0, 0, 512, 256, (.76, .75, .71), worn); cell(512, 0, 512, 256, (.78, .55, .16), worn)                # tinta branca e amarela
yy, xx = np.mgrid[0:256, 0:256] / 128 - 1; r = np.hypot(xx, yy)
def put(x, y, rgb, al): h, w = al.shape; d[y:y + h, x:x + w, :3] = rgb if np.ndim(rgb) == 3 else np.broadcast_to(rgb, (h, w, 3)); d[y:y + h, x:x + w, 3] = al
put(0, 256, (.045, .045, .048), np.clip((1.0 - np.maximum(abs(xx), abs(yy))) * 9, 0, 1) * (.55 + .3 * n1[:256, :256]))        # remendo de asfalto
put(256, 256, (.02, .02, .022), np.clip(1 - r - .35 * n1[300:556, 100:356], 0, 1) ** 1.4 * .85)                                # mancha de óleo
g = Image.new('L', (256, 256), 92); q = ImageDraw.Draw(g); q.ellipse((4, 4, 251, 251), fill=48); q.ellipse((14, 14, 241, 241), fill=86)
for a in range(-7, 8):
    for b in range(-7, 8):
        X, Y = 128 + a * 15, 128 + b * 15
        if (a * a + b * b) < 44: q.rectangle((X - 5, Y - 5, X + 5, Y + 5), fill=126 if (a + b) % 2 else 58)
q.ellipse((96, 96, 160, 160), fill=74); q.text((128, 128), 'SEWER', 150, font('BarlowCondensed', 24), anchor='mm')
ga = arr(g.convert('RGB')) * np.array([.62, .58, .54]); put(512, 256, ga, np.clip((1 - r) * 60, 0, 1) * .97)                       # tampa de bueiro
g = Image.new('L', (256, 256), 60); q = ImageDraw.Draw(g); [q.rectangle((18 + k * 28, 20, 34 + k * 28, 235), fill=6) for k in range(8)]; put(768, 256, arr(g.convert('RGB')) * .8, np.ones((256, 256)))   # grelha
ck = Image.new('L', (512, 256)); q = ImageDraw.Draw(ck)
for _ in range(7):
    x, y = rng.integers(0, 512), rng.integers(0, 256); a = rng.random() * 6.3
    for _ in range(60): a += rng.normal(0, .45); X, Y = x + 9 * np.cos(a), y + 9 * np.sin(a); q.line((x, y, X, Y), fill=200, width=int(rng.integers(1, 4))); x, y = X, Y
put(0, 512, (.03, .03, .032), arr(ck.filter(ImageFilter.GaussianBlur(.7)).convert('RGB'))[..., 0] * .8)                                 # rachaduras
yy, xx = np.mgrid[0:256, 0:256] / 128 - 1; put(512, 512, (1., .62, .26), np.clip(1 - np.hypot(xx, yy), 0, 1) ** 2)                    # poça de luz quente
tr = np.zeros((256, 256)); tr[:, 60:104] = tr[:, 152:196] = 1; put(768, 512, (.02, .02, .02), arr(img(np.repeat(tr[..., None], 3, 2)).filter(ImageFilter.GaussianBlur(5)))[..., 0] * (.25 + .4 * n1[:256, :256])) # marcas de pneu
def plate(x, y, w, h, bg, fg, t, f='BarlowCondensed', sz=60, line=True):
    a = Image.new('RGB', (w, h), bg); q = ImageDraw.Draw(a); q.rectangle((4, 4, w - 5, h - 5), outline=fg, width=3) if line else 0
    ls = t.split('\n'); [q.text((w / 2, h / 2 + (i - (len(ls) - 1) / 2) * sz * 1.02), l, fg, font(f, sz), anchor='mm') for i, l in enumerate(ls)]; put(x, y, arr(a), np.ones((h, w)))
plate(0, 768, 512, 96, (20, 66, 52), (238, 236, 224), 'E 41 ST'); plate(0, 864, 512, 96, (20, 66, 52), (238, 236, 224), 'CORLISS AVE')
plate(512, 768, 128, 192, (232, 230, 222), (150, 34, 26), 'NO\nSTANDING\nANYTIME', sz=30); plate(640, 768, 256, 128, (206, 200, 184), (28, 32, 36), 'K47 1180', sz=66)
plate(640, 896, 384, 128, (214, 104, 26), (20, 18, 16), 'ROAD CLOSED', sz=70); plate(896, 768, 128, 128, (232, 230, 222), (24, 24, 24), 'ONE\nWAY', sz=50)
stripes = np.zeros((64, 640, 3)); X = np.arange(640)[None] + np.arange(64)[:, None]; stripes[:] = np.where(((X // 40) % 2)[..., None], [.80, .34, .07], [.86, .84, .78]); put(0, 960, stripes, np.ones((64, 640)))
Image.fromarray((np.clip(d, 0, 1) * 255).astype('u1')).save(f'{OUT}/marcas.webp', quality=90, method=6, alpha_quality=92)

# ---------- céu ----------
j = Image.open(f'{SRC}/sky.jpg').convert('RGB'); w, h = j.size; save(j.crop((0, 0, w, h // 2 + h // 40)).resize((4096, 1075), Image.LANCZOS), 'ceu', 80)
