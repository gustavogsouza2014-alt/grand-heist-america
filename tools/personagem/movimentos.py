"""Movimentos dos pedestres: os da biblioteca, mais poses compostas (telefone, filmar, braços cruzados, reclamar)."""
import json, sys
import numpy as np
from gente import KEEP, ST, bones, idx, name, sample, rot, mq, swing, OUT
FPS = 20; at = lambda n: ST[bones[idx[n]]]
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def frame(a, b):  # base ortonormal: a é o eixo principal, b diz para onde fica o plano
    x = unit(np.asarray(a, float)); z = unit(np.cross(x, b)); return np.stack([x, np.cross(z, x), z], -1)
UP = {}; FO = {}; HA = {}; PALM = {}; HINGE = {}; D = sample('Driving_Loop', FPS)[0]
for s in 'LR':
    UP[s] = at(f'forearm.{s}') - at(f'upper_arm.{s}'); FO[s] = at(f'hand.{s}') - at(f'forearm.{s}'); HA[s] = unit(at(f'f_middle.01.{s}') - at(f'hand.{s}')); th = at(f'thumb.02.{s}') - at(f'hand.{s}')
    # normal da palma no repouso: para dentro quando os braços estão caídos
    PALM[s] = unit(np.cross(HA[s], th)) * (1 if s == 'L' else -1); u, f = D[f'upper_arm.{s}'][0] @ UP[s], D[f'forearm.{s}'][0] @ FO[s]; HINGE[s] = unit(D[f'upper_arm.{s}'][0].T @ np.cross(u, f)); HINGE['f' + s] = unit(D[f'forearm.{s}'][0].T @ np.cross(u, f))
def arm(R, s, goal, pole, fingers, palm, k=1.0):
    """Leva a mão a um ponto medido a partir do ombro, no espaço do tronco (x para fora, y para cima, z para a frente)."""
    n = len(R['hips']); m = 1 if s == 'L' else -1; yaw = R['spine.003']; g = np.broadcast_to(np.asarray(goal, float), (n, 3)) * [m, 1, 1]; po = np.asarray(pole, float) * [m, 1, 1]; l1, l2 = np.linalg.norm(UP[s]), np.linalg.norm(FO[s])
    for i in range(n):
        C = yaw[i]; d = g[i]; L = min(np.linalg.norm(d), (l1 + l2) * .985); d = unit(d); x = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); side = unit(po - d * (po @ d)); u = d * x + side * np.sqrt(max(0, 1 - x * x)); f = unit(d * L - u * l1); h = unit(np.cross(u, f))
        new = {f'upper_arm.{s}': C @ frame(u, h) @ frame(UP[s], HINGE[s]).T, f'forearm.{s}': C @ frame(f, h) @ frame(FO[s], HINGE['f' + s]).T, f'hand.{s}': C @ frame(np.asarray(fingers[i] if np.ndim(fingers) > 1 else fingers, float) * [m, 1, 1], np.asarray(palm, float) * [m, 1, 1]) @ frame(HA[s], PALM[s]).T}
        for b, r in new.items(): R[b][i] = r
def bend(R, names, ax, deg):
    for b in names: R[b] = rot(ax, deg) @ R[b]
ARM = lambda s: [f'upper_arm.{s}', f'forearm.{s}', f'hand.{s}']; UPPER = [n for n in KEEP if n.startswith(('spine', 'neck', 'head', 'shoulder', 'upper_arm', 'forearm', 'hand'))]
def soft(R, leg, arms):  # base mais estreita e braços junto ao corpo
    for s, k in (('L', 1), ('R', -1)): bend(R, [f'thigh.{s}', f'shin.{s}'], 'z', -k * leg); bend(R, ARM(s), 'z', -k * arms)
def spine(R, deg): bend(R, UPPER, 'x', deg)
def look(R, deg): bend(R, ['neck'], 'x', deg * .4); bend(R, ['head'], 'x', deg)
def phone(R, s='R'): arm(R, s, (-.13, -.2, .27), (.9, -1, -.2), (-.35, .62, .7), (0, .75, -.65)); look(R, 24)
def call(R, s='R'): arm(R, s, (-.0, .165, .13), (1, -.75, .1), (-.35, .93, -.1), (-1, -.1, 0)); bend(R, ['head'], 'z', 7)
def film(R): arm(R, 'R', (-.13, .16, .36), (.7, -1, 0), (-.2, .95, .2), (0, .1, -1)); arm(R, 'L', (-.11, .05, .33), (.7, -1, 0), (-.45, .85, .2), (-.2, .3, -.9))
def cross(R): arm(R, 'L', (-.27, -.24, .2), (.8, -1, .25), (-.95, .1, .05), (0, -.1, -1)); arm(R, 'R', (-.22, -.2, .235), (.8, -1, .25), (-.95, .22, -.1), (0, -.1, -1))
def rage(R):
    n = len(R['hips']); t = np.arange(n) / FPS; w = np.sin(t * 2 * np.pi * 5 / ((n - 1) / FPS)); g = np.stack([.18 + .05 * w, .02 + .1 * w, .3 + .06 * w], 1); arm(R, 'R', g, (1, -1, -.2), np.stack([.1 + 0 * w, .9 + .1 * w, .4 - .3 * w], 1), (-.5, .2, -.9)); arm(R, 'L', np.stack([.24 + .03 * w, -.22 - .05 * w, .26 + 0 * w], 1), (1, -1, -.4), (.35, .1, .9), (0, 1, .1)); spine(R, 5)
def halt(R): arm(R, 'R', (.02, .0, .47), (1, -.6, 0), (0, 1, .12), (0, 0, 1))
def scare(R): arm(R, 'R', (-.1, .22, .16), (1, .1, .2), (-.75, .6, -.2), (-.3, -.6, -.8)); arm(R, 'L', (-.1, .22, .16), (1, .1, .2), (-.75, .6, -.2), (-.3, -.6, -.8)); look(R, 16)
C = [  # nome, origem, ajuste, repete
    ('parado', 'Idle_Loop', lambda R: soft(R, 8, 7), 1), ('conversa', 'Idle_Talking_Loop', lambda R: soft(R, 7, 4), 1), ('bracos', 'Idle_Loop', lambda R: (soft(R, 8, 0), cross(R)), 1),
    ('parado_fone', 'Idle_Loop', lambda R: (soft(R, 8, 7), phone(R)), 1), ('parado_liga', 'Idle_Loop', lambda R: (soft(R, 7, 7), call(R)), 1), ('filma', 'Idle_Loop', lambda R: (soft(R, 6, 0), film(R)), 1),
    ('andar', 'Walk_Loop', lambda R: soft(R, 1.5, 6), 1), ('andar_formal', 'Walk_Formal_Loop', lambda R: soft(R, 1.5, 4), 1), ('andar_idoso', 'Walk_Loop', lambda R: (soft(R, 0, 3), spine(R, 11), look(R, -9)), 1), ('andar_fone', 'Walk_Loop', lambda R: (soft(R, 1.5, 6), phone(R)), 1), ('andar_liga', 'Walk_Loop', lambda R: (soft(R, 1.5, 6), call(R)), 1),
    ('correr', 'Jog_Fwd_Loop', lambda R: (soft(R, 0, 5), spine(R, -10)), 1), ('fugir', 'Sprint_Loop', lambda R: spine(R, -6), 1), ('sentado', 'Sitting_Idle_Loop', None, 1), ('sentado_fala', 'Sitting_Talking_Loop', None, 1), ('sentado_fone', 'Sitting_Idle_Loop', phone, 1),
    ('xinga', 'Idle_Loop', lambda R: (soft(R, 6, 0), rage(R)), 1), ('manda_parar', 'Idle_Loop', lambda R: (soft(R, 4, 5), halt(R)), 1), ('medo', 'Crouch_Idle_Loop', scare, 1), ('dirigir', 'Driving_Loop', None, 1), ('empurrao', 'Hit_Chest', lambda R: soft(R, 5, 5), 0), ('cair', 'Death01', None, 0),
]
def build():
    Q, H, info = [], [], []; row = 0
    for nm, src, fix, loop in C:
        R, hip, end, n = sample(src, FPS); R = {k: np.array(v) for k, v in R.items()}
        if n > 100: R = {k: v[:81] for k, v in R.items()}; hip = hip[:81]; n = 81; end = 80 / FPS  # movimentos longos: os quatro primeiros segundos, com a volta costurada
        if loop and end == 80 / FPS and n == 81:
            for j in range(20):  # emenda o fim com o começo
                a = (j + 1) / 20; a = a * a * (3 - 2 * a); i = n - 20 + j
                for k in R: q0, q1 = mq(R[k][i][None])[0], mq(R[k][0][None])[0]; q1 = q1 if q0 @ q1 > 0 else -q1; q = q0 * (1 - a) + q1 * a; from gente import qm; R[k][i] = qm(q / np.linalg.norm(q))
                hip = hip.copy(); hip[i] = hip[i] * (1 - a) + hip[0] * a
        if fix: fix(R)
        q = np.stack([mq(R[b]) for b in KEEP], 1); q *= np.where(q[..., 3:] < 0, -1, 1); Q.append(q[..., :3]); H.append(hip)
        # velocidade natural: quanto o pé apoiado recua por segundo, com pernas do tamanho da fonte
        pos = {}
        for b in KEEP: i = bones[idx[b]]; from gente import dad; p = dad(i); pos[b] = at('hips') + hip if p is None else pos[name[p]] + (R[name[p]] @ (ST[i] - ST[p]))
        v = []
        for s in 'LR': f = pos[f'toe.{s}']; d = np.gradient(f, 1 / FPS, axis=0); low = f[:, 1] < f[:, 1].min() + .025; v.append(np.median(-d[low, 2]) if low.any() else 0)
        info.append(dict(nome=nm, linha=row, quadros=n, repete=loop, passo=round(float(np.mean(v)), 3))); row += n
    Q, H = np.concatenate(Q), np.concatenate(H); open(f'{OUT}/movimentos.bin', 'wb').write(np.round(np.clip(Q, -1, 1) * 32767).astype('i2').tobytes() + H.astype('f4').tobytes()); json.dump(dict(fps=FPS, linhas=row, clipes=info), open(f'{OUT}/movimentos.json', 'w')); print(row, 'quadros'); [print(i) for i in info]
build()
