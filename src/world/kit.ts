import { Random } from '../core/random';
import type { BoxCollider } from '../physics/physics';
import type { Sink } from './buildings';
import { Frame } from './frame';
import { CURB, type Block, type Part } from './grid';
import type { RGB } from './mesher';
import { landY } from './terrain';
/** Receita de uma construção: o que se vê de longe, o que só aparece de perto e o que segura o carro. */
export interface Kit { shell?: (f: Frame, p: Part, r: Random) => void; near?: (f: Frame, p: Part, r: Random) => void; solids?: (f: Frame, p: Part) => BoxCollider[]; /** Miolo que só serve para fazer sombra: altura relativa. */ cast?: number }
export const KITS: Record<string, Kit> = {};
const none: Sink = { get: () => { throw new Error('esta receita só mede'); } };
const frame = (k: Sink, p: Part): Frame => new Frame(k, p.x, p.y === undefined ? CURB : Number.isNaN(p.y) ? (landY(p.x, p.z) ?? 0) : p.y, p.z, p.yaw);
export const partShell = (k: Sink, p: Part): void => { const q = KITS[p.t]!, f = frame(k, p); q.shell?.(f, p, new Random(p.seed)); if (q.cast) f.box('estrutura', 0, 0, 0, p.w - 0.3, p.h * q.cast, p.d - 0.3, [0.06, 0.055, 0.05]); };
export const partNear = (k: Sink, p: Part): void => KITS[p.t]!.near?.(frame(k, p), p, new Random(p.seed + 1));
export const partSolids = (p: Part): BoxCollider[] => KITS[p.t]!.solids?.(frame(none, p), p) ?? [];
/** Caixa única do tamanho da construção. */
export const whole = (f: Frame, p: Part): BoxCollider[] => [f.solid(0, 0, 0, p.w, p.h, p.d)];
/** Põe uma construção numa quadra. */
export function put(b: Block, t: string, x: number, z: number, w: number, d: number, h: number, yaw = 0, o: Partial<Part> = {}): Part { const p: Part = { t, x, z, w, d, h, yaw, seed: (Math.round(x * 13) * 7919 + Math.round(z * 17)) | 0, ...o }; b.parts.push(p); return p; }
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Cerca de tela com postes, ao longo de x. `h` é a altura. */
KITS.tela = {
  shell: (f, p) => { const n = Math.max(1, Math.round(p.w / 3)), c: RGB = [0.16, 0.17, 0.17]; for (let i = 0; i <= n; i++) f.box('fino', -p.w / 2 + (p.w * i) / n, 0, 0, 0.07, p.h, 0.07, c); for (const y of [0.1, p.h * 0.5, p.h - 0.05]) f.box('liso', 0, y, 0, p.w, 0.05, 0.05, c); },
  near: (f, p) => { const c: RGB = [0.2, 0.21, 0.21], n = Math.round(p.w / 0.32); for (let i = 0; i < n; i++) { const x = -p.w / 2 + (p.w * (i + 0.5)) / n; f.tube('fino', [x - 0.16, 0.1, 0], [x + 0.16, p.h, 0], 0.006, 0.006, c, 3); f.tube('fino', [x + 0.16, 0.1, 0], [x - 0.16, p.h, 0], 0.006, 0.006, c, 3); } },
  solids: (f, p) => [f.solid(0, 0, 0, p.w, p.h, 0.16)],
};
/** Muro baixo de tijolo ou concreto. */
KITS.muro = { shell: (f, p) => { f.box('liso', 0, 0, 0, p.w, p.h, p.d, p.c ?? [0.2, 0.19, 0.17]); f.box('liso', 0, p.h, 0, p.w + 0.1, 0.08, p.d + 0.1, shade(p.c ?? [0.2, 0.19, 0.17], 1.4)); }, solids: whole };
/** Portal de estrada com placas verdes. `s` traz os textos separados por barra. */
KITS.placa = {
  shell: (f, p) => { const c: RGB = [0.14, 0.15, 0.155], l = (p.s ?? 'ALDER').split('|'); if (p.w < 5) { for (const x of l.length > 1 || p.w > 2.4 ? [-p.w * 0.36, p.w * 0.36] : [0]) f.tube('estrutura', [x, 0, 0], [x, p.h, 0], 0.05, 0.05, c, 5); l.forEach((t, i) => { const h = p.w / 8; f.sign(t, 0, p.h - (i + 1) * (h + 0.06), 0.04, p.w); f.box('liso', 0, p.h - (i + 1) * (h + 0.06), 0, p.w + 0.06, h, 0.07, [0.09, 0.095, 0.1]); }); return; }
    for (const x of [-p.w / 2, p.w / 2]) { f.box('estrutura', x, 0, 0, 0.36, p.h, 0.36, c); f.box('liso', x, 0, 0, 0.9, 0.7, 0.9, [0.35, 0.34, 0.32]); } for (const y of [p.h - 0.4, p.h - 1.5]) f.box('estrutura', 0, y, 0, p.w, 0.16, 0.16, c); const n = Math.round(p.w / 1.4); for (let i = 0; i < n; i++) f.tube('estrutura', [-p.w / 2 + (p.w * i) / n, i % 2 ? p.h - 0.4 : p.h - 1.4, 0], [-p.w / 2 + (p.w * (i + 1)) / n, i % 2 ? p.h - 1.4 : p.h - 0.4, 0], 0.04, 0.04, c, 4);
    l.forEach((t, i) => { const w = Math.min(6.4, p.w / l.length - 0.4), x = -p.w / 2 + (p.w * (i + 0.5)) / l.length; f.box('liso', x, p.h - 1.5, 0.14, w + 0.1, 0.95, 0.06, [0.07, 0.18, 0.13]); f.sign(t, x, p.h - 1.42, 0.13, w); }); },
  solids: (f, p) => (p.w < 5 ? [f.solid(0, 0, 0, Math.min(p.w, 1.2), p.h, 0.12)] : [f.solid(-p.w / 2, 0, 0, 0.8, p.h, 0.8), f.solid(p.w / 2, 0, 0, 0.8, p.h, 0.8)]),
};
