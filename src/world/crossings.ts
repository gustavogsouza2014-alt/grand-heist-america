import type RAPIER from '@dimforge/rapier3d-compat';
import type { BoxCollider, Physics } from '../physics/physics';
import type { Bucket, Sink } from './buildings';
import { Frame } from './frame';
import { empty, type Furniture } from './furniture';
import { CURB, WATER_Y } from './grid';
import type { Rect } from './layout';
import { makeLink, straight, walled, type Link, type V3 } from './link';
import type { RGB } from './mesher';
import { MARK } from './pieces';
import { ways } from './terrain';

const S = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hump = (h: number) => (s: number, L: number): number => (h * (1 - Math.cos((2 * Math.PI * s) / L))) / 2;
/** Pontes e túnel. Os dois lados encostam na borda das regiões, na altura da rua. */
export const crossings: Link[] = [
  makeLink('meridiano', 'Ponte do Meridiano', 'pensil', 12, 'queens', straight([349.5, -221], [689.5, -221], 8.5, hump(11))),
  makeLink('arcos', 'Ponte dos Arcos', 'arcos', 12, 'brooklyn', straight([349.5, 322], [689.5, 322], 8.5, hump(11))),
  makeLink('canal', 'Ponte do Canal', 'baixa', 12, 'queens', straight([858.5, -1], [858.5, 102], 5.15, hump(3))),
  makeLink('tunel', 'Túnel do Rio Oeste', 'tunel', 12, 'porto', straight([-354.5, 322], [-820, 322], 5, (s, L) => -11 * (S(14, 164, s) - S(L - 164, L - 14, s)))),
  makeLink('ponte_alder', 'Ponte de Alder', 'trelica', 12, 'interior', straight([-354.5, -625], [-838, -625], 8, (s, L) => 5 * S(0, L, s) + 9 * Math.sin((Math.PI * s) / L) ** 2)),
];
export const tunnel = crossings[3]!;
export const links: Link[] = [...crossings, ...ways];
/** Altura livre do túnel, e o trecho com teto (em metros desde Manhattan). */
export const CEIL = 5.2, ROOF: [number, number] = ((): [number, number] => { const i = tunnel.pts.findIndex((p) => p[1] < -5.9), a = tunnel.at[i]!; return [a, tunnel.length - a]; })();
const PLAT = 28, HALF = 15;
/** Aterros onde o túnel mergulha: a água não entra neles. */
export const landfill: Rect[] = [{ x0: tunnel.pts[0]![0] - ROOF[0] - PLAT, x1: tunnel.pts[0]![0], z0: 322 - HALF, z1: 322 + HALF }, { x0: tunnel.pts.at(-1)![0], x1: tunnel.pts.at(-1)![0] + ROOF[0] + PLAT, z0: 322 - HALF, z1: 322 + HALF }];

/** Trecho de cerca de 96 m de uma via: a unidade que carrega e descarrega. */
export interface Stretch { id: string; link: Link; a: number; b: number; rect: Rect }
export const stretches: Stretch[] = links.flatMap((l) => { const step = l.length / (l.pts.length - 1), k = Math.max(2, Math.round(96 / step)), n = Math.max(1, Math.round((l.pts.length - 1) / k)); return Array.from({ length: n }, (_, i) => { const a = Math.round(((l.pts.length - 1) * i) / n), b = Math.round(((l.pts.length - 1) * (i + 1)) / n), p = l.pts.slice(a, b + 1), m = l.w / 2 + 4; return { id: `${l.id}:${i}`, link: l, a, b, rect: { x0: Math.min(...p.map((q) => q[0])) - m, x1: Math.max(...p.map((q) => q[0])) + m, z0: Math.min(...p.map((q) => q[2])) - m, z1: Math.max(...p.map((q) => q[2])) + m } }; }); });

const sides = new Map<Link, [number, number][]>();
/** Direção para a direita em cada ponto, com a quina já repartida entre os dois trechos. */
function rights(l: Link): [number, number][] { let r = sides.get(l); if (!r) { r = l.pts.map((_, i) => { const a = l.pts[Math.max(0, i - 1)]!, b = l.pts[Math.min(l.pts.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz); return [-dz / L, dx / L]; }); sides.set(l, r); } return r; }
/** Ponto da via: `t` é a posição entre os pontos do eixo, `o` metros à direita, `dy` acima do piso. */
export function on(l: Link, t: number, o: number, dy = 0): V3 { const i = Math.min(l.pts.length - 2, Math.max(0, Math.floor(t))), f = t - i, a = l.pts[i]!, b = l.pts[i + 1]!, R = rights(l), p = R[i]!, q = R[i + 1]!, m = (u: number, v: number): number => u + (v - u) * f; return [m(a[0], b[0]) + m(p[0], q[0]) * o, m(a[1], b[1]) + dy, m(a[2], b[2]) + m(p[1], q[1]) * o]; }
type Sec = readonly (readonly [number, number])[];
/** Estica um corte transversal ao longo da via. Da esquerda para a direita, a face olha para cima. */
function extrude(k: Sink, b: Bucket, l: Link, a: number, e: number, sec: Sec, tile: number, col: RGB | ((i: number, j: number) => RGB), uv?: (i: number, j: number) => [number, number], every = 1): void {
  const m = k.get(b, ''), run = [0]; for (let j = 1; j < sec.length; j++) run.push(run[j - 1]! + Math.hypot(sec[j]![0] - sec[j - 1]![0], sec[j]![1] - sec[j - 1]![1])); const U = uv ?? ((i: number, j: number): [number, number] => [run[j]! / tile, (l.at[Math.min(l.at.length - 1, i)] ?? 0) / tile]), C = typeof col === 'function' ? col : (): RGB => col;
  for (let i = a; i < e; i += every) { const n = Math.min(e, i + every); for (let j = 0; j < sec.length - 1; j++) { const [o0, y0] = sec[j]!, [o1, y1] = sec[j + 1]!; m.quad(on(l, i, o0, y0), on(l, i, o1, y1), on(l, n, o1, y1), on(l, n, o0, y0), [...U(i, j), ...U(i, j + 1), ...U(n, j + 1), ...U(n, j)], [C(i, j), C(i, j + 1), C(n, j + 1), C(n, j)]); } }
}
/** Faixa pintada de t0 a t1. */
function stripe(k: Sink, l: Link, t0: number, t1: number, o: number, w: number, c: readonly number[], n: number): void { const u = c[0]! + (c[2]! - c[0]!) * 0.5 * ((n * 0.37) % 1), v = c[1]! + (c[3]! - c[1]!) * 0.75 * ((n * 0.61) % 1), W = (c[2]! - c[0]!) * 0.5, H = (c[3]! - c[1]!) * 0.25, y = 0.016; k.get('marca', '').quad(on(l, t0, o - w / 2, y), on(l, t0, o + w / 2, y), on(l, t1, o + w / 2, y), on(l, t1, o - w / 2, y), [u, v, u + W, v, u + W, v + H, u, v + H], [1, 1, 1]); }
function lines(k: Sink, s: Stretch): void {
  const l = s.link, step = l.length / (l.pts.length - 1), edge = l.w / 2 - 0.45; for (let i = s.a; i < s.b; i++) { for (const o of [-edge, edge]) stripe(k, l, i, i + 1, o, 0.12, MARK.white, i); if (l.w > 9) for (const o of [-0.15, 0.15]) stripe(k, l, i, i + 1, o, 0.12, MARK.yellow, i); else if (i % 2) stripe(k, l, i, i + Math.min(1, 4 / step), 0, 0.13, MARK.yellow, i); }
}
const asphalt = (l: Link, k = 1) => (i: number, j: number): RGB => { const p = l.pts[Math.min(l.pts.length - 1, i)]!, v = (0.74 + 0.2 * Math.sin(p[0] * 0.37 + p[2] * 0.11 + j) * Math.sin(p[2] * 0.23 - p[0] * 0.07)) * k; return [v, v, v * 1.01]; };
const sub = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** Mureta dos dois lados e o tabuleiro por baixo. */
function deck(k: Sink, s: Stretch, thick: number, wall: RGB, under: RGB, b: Bucket = 'estrutura'): void {
  const l = s.link, h = 0.92, i = 6, o = 6.5; extrude(k, 'asfalto', l, s.a, s.b, [[-i, 0], [0, 0], [i, 0]], 4.2, asphalt(l)); lines(k, s);
  extrude(k, 'liso', l, s.a, s.b, [[i, 0], [i, h], [o, h]], 3, (_, j) => (j ? wall : sub(wall, 0.55))); extrude(k, 'liso', l, s.a, s.b, [[-o, h], [-i, h], [-i, 0]], 3, (_, j) => (j < 2 ? wall : sub(wall, 0.55))); extrude(k, b, l, s.a, s.b, [[o, h], [o, -thick], [-o, -thick], [-o, h]], 3, (_, j) => (j === 0 || j === 3 ? under : sub(under, 0.5)));
}
/** Trilho duplo sobre a mureta. */
function rail(k: Sink, s: Stretch, col: RGB): void { const l = s.link; for (const o of [-6.25, 6.25]) { for (let i = s.a; i < s.b; i++) { for (const y of [1.2, 1.45]) k.get('liso', '').tube(on(l, i, o, y), on(l, i + 1, o, y), 0.045, 0.045, col, 4); for (const t of [0, 0.5]) k.get('fino', '').tube(on(l, i + t, o, 0.9), on(l, i + t, o, 1.45), 0.04, 0.04, col, 4); } } }
const deckY = (l: Link, s: number): number => { let i = 0; while (i < l.at.length - 2 && l.at[i + 1]! < s) i++; const t = (s - l.at[i]!) / (l.at[i + 1]! - l.at[i]!); return l.pts[i]![1] + (l.pts[i + 1]![1] - l.pts[i]![1]) * Math.min(1, Math.max(0, t)); };
/** Quem cuida de uma peça a `s` metros do início: o trecho que a contém. */
const mine = (st: Stretch, s: number): boolean => s >= st.link.at[st.a]! - 1e-6 && (s < st.link.at[st.b]! || st.b === st.link.pts.length - 1);

const STEEL_B: RGB = [0.1, 0.16, 0.17], RUST: RGB = [0.24, 0.2, 0.16];
function* pensil(k: Sink, st: Stretch): Generator<void> {
  const l = st.link, X = l.pts[0]![0], z = l.pts[0]![2], e = k.get('estrutura', ''), light = k.get('luz', ''), T = [90, 250], top = 64; deck(k, st, 1.5, [0.27, 0.29, 0.29], STEEL_B); rail(k, st, [0.12, 0.17, 0.18]); yield;
  // treliça sob o tabuleiro
  for (let i = st.a; i < st.b; i++) for (const o of [-6.1, 6.1]) { const a = on(l, i, o, -3.6), b = on(l, i + 1, o, -3.6); if (Math.min(a[1], b[1]) < WATER_Y + 0.4) continue; e.tube(a, b, 0.17, 0.17, STEEL_B, 4); e.tube(on(l, i, o, -1.4), i % 2 ? a : b, 0.1, 0.1, STEEL_B, 4); e.tube(on(l, i + 1, o, -1.4), i % 2 ? a : b, 0.1, 0.1, STEEL_B, 4); } yield;
  /** Altura do cabo principal: curva entre as torres e reta até a ancoragem. */
  const cable = (s: number): number => (s <= T[0]! ? 1.6 + (top - 1.6) * (s / T[0]!) ** 1.25 : s >= T[1]! ? 1.6 + (top - 1.6) * ((l.length - s) / (l.length - T[1]!)) ** 1.25 : 14.5 + (top - 14.5) * ((s - 170) / 80) ** 2), step = 10;
  for (let s = 0; s < l.length; s += step) if (mine(st, s)) for (const o of [-6.9, 6.9]) { e.tube([X + s, cable(s), z + o], [X + s + step, cable(s + step), z + o], 0.26, 0.26, [0.13, 0.19, 0.2], 6); if (s > 10 && s < l.length - 10) e.tube([X + s, cable(s), z + o], [X + s, deckY(l, s) + 0.9, z + o], 0.06, 0.06, [0.13, 0.19, 0.2], 3); if (s % 20 === 0) light.box(X + s, cable(s) + 0.3, z + o, 0.22, 0.22, 0.22, [1, 0.78, 0.45]); } yield;
  for (const s of T) if (mine(st, s)) { const x = X + s; for (const o of [-8.5, 8.5]) { e.box(x, WATER_Y - 1, z + o, 4.4, 6.5, 4.4, [0.3, 0.29, 0.26]); e.box(x, 3.4, z + o, 3.4, top - 3.4, 3, STEEL_B); e.box(x, top, z + o, 4, 1.6, 3.6, sub(STEEL_B, 1.3)); light.box(x, top + 1.6, z + o, 0.9, 0.9, 0.9, [1, 0.12, 0.05]); for (let y = 16; y < top - 6; y += 9) for (const f of [-1, 1]) e.box(x + f * 1.75, y, z + o, 0.16, 6, 1.9, sub(STEEL_B, 0.55)); } for (const y of [22, 40, 58]) { e.box(x, y, z, 2.4, 2.8, 15, STEEL_B); if (y < 50) for (const q of [-1, 1]) e.tube([x, y + 2.8, z - q * 7], [x, y + 18, z + q * 7], 0.3, 0.3, STEEL_B, 5); } new Frame(k, x, 0, z, -Math.PI / 2).sign('QUEENS', 0, 22.6, 1.25, 11); new Frame(k, x, 0, z, Math.PI / 2).sign('MANHATTAN', 0, 22.6, 1.25, 11); }
}
function* arcos(k: Sink, st: Stretch): Generator<void> {
  const l = st.link, X = l.pts[0]![0], z = l.pts[0]![2], e = k.get('estrutura', ''); deck(k, st, 1.4, [0.36, 0.3, 0.23], RUST); rail(k, st, [0.2, 0.16, 0.12]); yield;
  for (let i = 0; i < 4; i++) { const a = 22 + i * 74, R = 37; for (const o of [-7.1, 7.1]) for (let q = 0; q < 14; q++) { const p = (t: number): V3 => { const g = (t / 14) * Math.PI, s = a + R - Math.cos(g) * R; return [X + s, deckY(l, s) + 0.4 + Math.sin(g) * 20, z + o]; }, m = p(q + 0.5); if (!mine(st, m[0] - X)) continue; e.tube(p(q), p(q + 1), 0.62, 0.62, RUST, 6); if (q > 0 && q < 13) e.tube(m, [m[0], deckY(l, m[0] - X) + 0.9, m[2]], 0.11, 0.11, RUST, 4); if (o > 0 && q > 3 && q < 11) e.tube(p(q), [p(q)[0], p(q)[1], z - 7.1], 0.22, 0.22, sub(RUST, 0.8), 4); } yield; }
  for (let i = 0; i <= 4; i++) { const s = 22 + i * 74; if (!mine(st, s)) continue; const y = deckY(l, s) - 1.4; e.box(X + s, WATER_Y - 1, z, 5.4, y - WATER_Y + 1, 17.5, [0.28, 0.24, 0.19]); for (const o of [-8, 8]) { e.box(X + s, y, z + o, 3.2, 5.4, 2.4, [0.3, 0.26, 0.2]); e.box(X + s, y + 5.4, z + o, 3.7, 0.5, 2.9, [0.38, 0.33, 0.26]); k.get('luz', '').box(X + s, y + 5.9, z + o, 0.7, 0.9, 0.7, [1, 0.7, 0.36]); } }
}
function* baixa(k: Sink, st: Stretch): Generator<void> { const l = st.link, x = l.pts[0]![0], Z = l.pts[0]![2], e = k.get('estrutura', ''); deck(k, st, 0.9, [0.34, 0.33, 0.29], [0.24, 0.23, 0.2]); rail(k, st, [0.13, 0.19, 0.16]); yield; for (const s of [20, 41, 62, 83]) if (mine(st, s)) { e.box(x, WATER_Y - 1, Z + s, 14.4, deckY(l, s) - 0.9 - WATER_Y + 1, 1.8, [0.27, 0.26, 0.23]); for (const o of [-6.9, 6.9]) { e.box(x + o, deckY(l, s) - 0.9, Z + s, 1.2, 2.9, 1.2, [0.36, 0.35, 0.31]); k.get('luz', '').box(x + o, deckY(l, s) + 2, Z + s, 0.34, 0.34, 0.34, [0.6, 0.42, 0.22]); } } if (mine(st, 52)) { const y = deckY(l, 52); e.box(x + 9.2, y - 0.4, Z + 52, 4.6, 0.4, 5, [0.2, 0.2, 0.18]); e.box(x + 9.2, WATER_Y - 1, Z + 52, 2, y - WATER_Y + 0.6, 2, [0.2, 0.2, 0.18]); k.get('tabua', '').box(x + 9.3, y, Z + 52, 3.8, 2.9, 4.2, [0.14, 0.22, 0.19], 0, 2.4); e.box(x + 9.3, y + 2.9, Z + 52, 4.5, 0.3, 4.9, [0.1, 0.1, 0.1]); k.get('luz', '').box(x + 7.36, y + 1.2, Z + 52, 0.06, 1, 2.2, [0.12, 0.09, 0.05]); } }
function* trelica(k: Sink, st: Stretch): Generator<void> {
  const l = st.link, e = k.get('estrutura', ''), c: RGB = [0.17, 0.12, 0.09], H = 6.6; deck(k, st, 1, [0.25, 0.24, 0.22], c); yield;
  for (let i = st.a; i < st.b; i++) { for (const o of [-6.8, 6.8]) { e.tube(on(l, i, o, -0.6), on(l, i, o, H), 0.17, 0.17, c, 4); e.tube(on(l, i, o, H), on(l, i + 1, o, H), 0.22, 0.22, c, 5); e.tube(on(l, i, o, i % 2 ? 0 : H), on(l, i + 1, o, i % 2 ? H : 0), 0.12, 0.12, c, 4); } e.tube(on(l, i, -6.8, H), on(l, i, 6.8, H), 0.15, 0.15, c, 4); if (i % 2) e.tube(on(l, i, -6.8, H), on(l, i + 1, 6.8, H), 0.07, 0.07, c, 3); if (i % 10 === 5) { const p = on(l, i, 0, 0), y = p[1] - 1; e.box(p[0], WATER_Y - 1, p[2], 3, y - WATER_Y + 1, 15.4, [0.25, 0.24, 0.21]); } if (i % 4 === 2) k.get('luz', '').box(...on(l, i, 0, H - 0.4), 0.3, 0.16, 0.7, [1, 0.72, 0.38]); if (i % 14 === 13) yield; }
  if (st.a === 0) new Frame(k, l.pts[0]![0], 0, l.pts[0]![2], Math.PI / 2).sign('ALDER BRIDGE', 0, H - 1.1, 0.3, 8);
}
const v2 = (a: number, b: number) => (t: number): number => a + (b - a) * t;
/** Partes da figura do túnel: pista, azulejo e teto. */
export const TUBE = { road: [0.004, 0.496], tile: [0.504, 0.871], roof: [0.879, 0.996] } as const;
function* tunel(k: Sink, st: Stretch): Generator<void> {
  const l = st.link, W = 6.4, conc: RGB = [0.24, 0.235, 0.22], open = (i: number): boolean => l.at[i]! < ROOF[0] - 1e-6 || l.at[i]! >= ROOF[1] - 1e-6, B = (i: number): number => { const a = l.at[i]!, d = Math.min(a - ROOF[0], ROOF[1] - a); return 0.62 + 0.3 * Math.cos((a / 10) * Math.PI * 2) + 0.9 * (1 - S(0, 14, d)); }, warm = (g: number) => (i: number): RGB => { const v = B(i) * g; return [Math.min(1, v), Math.min(1, v * 0.86), Math.min(1, v * 0.62)]; }, U = (part: readonly [number, number], n: number) => (i: number, j: number): [number, number] => [(l.at[i]! / 8) % 1e6, v2(part[0], part[1])(j / n)];
  for (let i = st.a; i < st.b; i++) {
    if (open(i)) { extrude(k, 'asfalto', l, i, i + 1, [[-W, 0], [0, 0], [W, 0]], 4.2, asphalt(l)); for (const o of [-5.55, 5.55]) stripe(k, l, i, i + 1, o, 0.12, MARK.white, i); for (const o of [-0.15, 0.15]) stripe(k, l, i, i + 1, o, 0.12, MARK.yellow, i); const m = k.get('liso', ''), a = l.pts[i]!, b = l.pts[i + 1]!, z = a[2], d = a[0] > b[0] ? 1 : -1; for (const s of [-1, 1]) { const o = z + s * W, P = [[a[0], a[1]], [b[0], b[1]]] as const, flip = s * d > 0, A: V3 = [P[0][0], P[0][1], o], C: V3 = [P[1][0], P[1][1], o], A1: V3 = [P[0][0], 1.05, o], C1: V3 = [P[1][0], 1.05, o]; const col = [sub(conc, 0.6), sub(conc, 0.6), conc, conc]; if (flip) m.quad(C, A, A1, C1, [0, 0, 1, 0, 1, 1, 0, 1], col); else m.quad(A, C, C1, A1, [0, 0, 1, 0, 1, 1, 0, 1], col); const cx = (a[0] + b[0]) / 2, L = Math.abs(a[0] - b[0]); m.box(cx, CURB, z + s * (W + 0.26), L, 0.9, 0.5, conc); k.get('estrutura', '').box(cx, Math.min(a[1], b[1]) - 1, z + s * (W + 0.5), L, 1 - Math.min(a[1], b[1]), 0.9, sub(conc, 0.7)); } }
    else { extrude(k, 'tunel', l, i, i + 1, [[-W, 0], [W, 0]], 1, warm(0.62), U(TUBE.road, 1)); extrude(k, 'tunel', l, i, i + 1, [[W, 0], [W, CEIL]], 1, warm(1), U(TUBE.tile, 1)); extrude(k, 'tunel', l, i, i + 1, [[-W, CEIL], [-W, 0]], 1, warm(1), (n, j) => U(TUBE.tile, 1)(n, 1 - j)); extrude(k, 'tunel', l, i, i + 1, [[W, CEIL], [-W, CEIL]], 1, warm(0.55), U(TUBE.roof, 1)); extrude(k, 'estrutura', l, i, i + 1, [[-W - 0.6, -0.4], [-W - 0.6, CEIL + 0.8], [W + 0.6, CEIL + 0.8], [W + 0.6, -0.4]], 3, [0.12, 0.12, 0.11]); for (const o of [-4.6, 4.6]) k.get('luz', '').tube(on(l, i + 0.2, o, CEIL - 0.1), on(l, i + 0.75, o, CEIL - 0.1), 0.07, 0.07, [1, 0.8, 0.5], 4); if (i % 6 === 0) { const g = k.get('luz', ''); g.box(...on(l, i, W - 0.05, 1.2), 0.3, 0.3, 0.06, [0.1, 0.9, 0.5]); } }
    if (i % 8 === 7) yield;
  } yield;
  // aterro, portal e torre de ventilação de cada lado
  for (const [n, r] of landfill.entries()) { const own = n === 0 ? st.a === 0 : st.b === l.pts.length - 1; if (!own) continue; const z = 322, sg = n === 0 ? -1 : 1, shore = n === 0 ? r.x1 : r.x0, px = shore + sg * ROOF[0], end = n === 0 ? r.x0 : r.x1, m = k.get('liso', ''), e = k.get('estrutura', ''), top = CURB, w = k.get('calcada', ''), lay = (x0: number, x1: number, z0: number, z1: number): void => { const a = Math.min(x0, x1), b = Math.max(x0, x1), q = Math.max(1, Math.round((b - a) / 12)); for (let i = 0; i < q; i++) { const u = a + ((b - a) * i) / q, v = a + ((b - a) * (i + 1)) / q; w.quad([u, top, z1], [v, top, z1], [v, top, z0], [u, top, z0], [u / 3, -z1 / 3, v / 3, -z1 / 3, v / 3, -z0 / 3, u / 3, -z0 / 3], [0.7, 0.7, 0.68]); } };
    lay(shore, px, r.z0, z - W); lay(shore, px, z + W, r.z1); lay(px, end, r.z0, r.z1); const side = (A: V3, B: V3): void => m.quad(A, B, [B[0], top, B[2]], [A[0], top, A[2]], [0, 0, 1, 0, 1, 1, 0, 1], [[0.1, 0.1, 0.095], [0.1, 0.1, 0.095], conc, conc]), y = WATER_Y - 0.6; side([r.x0, y, r.z1], [r.x1, y, r.z1]); side([r.x1, y, r.z0], [r.x0, y, r.z0]); if (n === 0) side([r.x0, y, r.z0], [r.x0, y, r.z1]); else side([r.x1, y, r.z1], [r.x1, y, r.z0]);
    const py = l.pts[n === 0 ? l.at.findIndex((q) => q >= ROOF[0] - 1e-6) : l.at.findIndex((q) => q >= ROOF[1] - 1e-6)]![1] + CEIL; e.box(px + sg * 0.5, py, z, 1, 2.6 - py, 2 * W + 2, conc); m.box(px + sg * 0.4, 2.6, z, 1.4, 0.35, 2 * W + 2.6, sub(conc, 1.4)); const f = new Frame(k, px, 0, z, n === 0 ? Math.PI / 2 : -Math.PI / 2); f.sign('TUNNEL', 0, 1.15, 0.06, 9); f.sign('CLEARANCE 14 FT', 0, py + 0.12, 0.06, 5); for (const o of [-5.2, 5.2]) k.get('luz', '').box(px - sg * 0.1, 1.3, z + o, 0.14, 0.4, 0.4, [1, 0.6, 0.2]);
    const tx = px + sg * 14; e.box(tx, top, z, 13, 17, 11, [0.3, 0.2, 0.14]); e.box(tx, top + 17, z, 14, 0.9, 12, [0.36, 0.33, 0.27]); e.box(tx, top + 17.9, z, 9, 3.4, 7, [0.26, 0.18, 0.13]); for (const s of [-1, 1]) for (let q = -4.4; q <= 4.4; q += 2.2) { m.box(tx + q, 6, z + s * 5.52, 1.3, 9, 0.1, [0.05, 0.055, 0.055]); m.box(tx + s * 6.52, 6, z + q, 0.1, 9, 1.3, [0.05, 0.055, 0.055]); } k.get('luz', '').box(tx, top + 21.3, z, 0.7, 0.7, 0.7, [1, 0.12, 0.05]);
    const fence = (x0: number, z0: number, x1: number, z1: number): void => { const L = Math.hypot(x1 - x0, z1 - z0), N = Math.round(L / 3), v = L > 0 && Math.abs(x1 - x0) > 1; m.box((x0 + x1) / 2, 1.2, (z0 + z1) / 2, v ? L : 0.08, 0.08, v ? 0.08 : L, [0.075, 0.08, 0.082]); for (let i = 0; i <= N; i++) k.get('fino', '').box(x0 + ((x1 - x0) * i) / N, top, z0 + ((z1 - z0) * i) / N, 0.07, 1.05, 0.07, [0.075, 0.08, 0.082]); }; fence(r.x0, r.z0 + 0.4, r.x1, r.z0 + 0.4); fence(r.x0, r.z1 - 0.4, r.x1, r.z1 - 0.4); fence(end - sg * 0.4, r.z0, end - sg * 0.4, r.z1); }
}
/** Estrada sobre o relevo: asfalto com acostamento, ou chão batido com sulcos. */
function* roadway(k: Sink, st: Stretch): Generator<void> {
  const l = st.link, h = l.w / 2, lift = (ways.indexOf(l as (typeof ways)[number]) % 5) * 0.006, dirt: RGB = [0.5, 0.41, 0.29], sh: RGB = [0.36, 0.34, 0.29]; if (l.style === 'terra') { extrude(k, 'terra', l, st.a, st.b, [[-h - 3, -0.8], [-h, 0], [-2.1, lift], [-1.3, lift - 0.03], [-0.6, lift + 0.02], [0.6, lift + 0.02], [1.3, lift - 0.03], [2.1, lift], [h, 0], [h + 3, -0.8]], 6, (i, j) => { const v = 0.9 + 0.18 * Math.sin(i * 1.7 + j), c = [0.24, 0.42, 0.95, 0.62, 0.9, 0.9, 0.62, 0.95, 0.42, 0.24][j]!; return [dirt[0] * c * v, dirt[1] * c * v, dirt[2] * c * v]; }); return; }
  extrude(k, 'asfalto', l, st.a, st.b, [[-h, lift], [0, lift + 0.05], [h, lift]], 4.2, asphalt(l, l.w > 9 ? 1 : 0.88)); yield; for (const s of [-1, 1]) { const sec: Sec = [[h, lift], [h + 1.3, -0.05], [h + 4, -0.95]]; extrude(k, 'terra', l, st.a, st.b, s > 0 ? sec : sec.map(([o, y]) => [-o, y] as const).reverse(), 5, (i, j) => { const q = s > 0 ? j : 2 - j, v = 0.9 + 0.16 * Math.sin(i * 2.1 + s); return q === 0 ? sub(sh, v) : q === 1 ? sub(sh, v * 0.9) : [0.2 * v, 0.19 * v, 0.12 * v]; }); } lines(k, st);
  // balizas com refletor
  const step = l.length / (l.pts.length - 1), n = Math.max(2, Math.round(30 / step)); for (let i = st.a; i < st.b; i++) if (i % n === 0 && i > 2 && i < l.pts.length - 3) for (const s of [-1, 1]) { const p = on(l, i, s * (h + 1), -0.1); k.get('fino', '').box(...p, 0.1, 1.05, 0.1, [0.5, 0.5, 0.46]); k.get('luz', '').box(p[0], p[1] + 0.84, p[2], 0.12, 0.1, 0.12, s > 0 ? [0.3, 0.12, 0.02] : [0.2, 0.2, 0.18]); }
}
export function buildStretch(k: Sink, s: Stretch): Generator<void> { switch (s.link.style) { case 'pensil': return pensil(k, s); case 'arcos': return arcos(k, s); case 'baixa': return baixa(k, s); case 'trelica': return trelica(k, s); case 'tunel': return tunel(k, s); default: return roadway(k, s); } }

/** Piso por triângulos, uma laje de segurança por baixo e as muretas altas. */
export function stretchFloor(s: Stretch): { v: Float32Array; ix: Uint32Array } { const l = s.link, h = l.w / 2, sec: Sec = walled(l) ? [[-6.6, 0], [6.6, 0]] : [[-h - 4, -0.95], [-h, 0], [h, 0], [h + 4, -0.95]], m = sec.length, v: number[] = [], ix: number[] = []; for (let i = s.a; i <= s.b; i++) { for (const [o, y] of sec) v.push(...on(l, i, o, y)); if (i < s.b) for (let j = 0; j < m - 1; j++) { const a = (i - s.a) * m + j; ix.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); } } return { v: new Float32Array(v), ix: new Uint32Array(ix) }; }
export function stretchBoxes(s: Stretch): BoxCollider[] {
  const l = s.link, out: BoxCollider[] = []; if (!walled(l)) return out; const W = l.style === 'tunel' ? 6.7 : 6.28;
  for (let i = s.a; i < s.b; i++) { const seg = (o: number, dy: number, hx: number, hy: number): void => { const a = on(l, i, o, dy), b = on(l, i + 1, o, dy), dx = b[0] - a[0], dy2 = b[1] - a[1], dz = b[2] - a[2], f = Math.hypot(dx, dz); out.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, hx, hy, hz: Math.hypot(f, dy2) / 2 + 0.02, yaw: Math.atan2(dx, dz), pitch: -Math.atan2(dy2, f), friction: hx > 1 ? 1 : 0.3 }); }; seg(0, -0.85, 6.6, 0.6); for (const o of [-W, W]) seg(o, 2, 0.28, 3); }
  if (l.style === 'tunel') { // teto: impede a câmera de sair do tubo
    for (let i = s.a; i < s.b; i += 1) if (l.at[i]! >= ROOF[0] - 1e-6 && l.at[i]! < ROOF[1] - 1e-6) { const a = on(l, i, 0, CEIL), b = on(l, i + 1, 0, CEIL), dx = b[0] - a[0], dy = b[1] - a[1], f = Math.abs(dx); out.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 + 0.5, z: a[2], hx: 6.6, hy: 0.5, hz: Math.hypot(f, dy) / 2 + 0.02, yaw: Math.atan2(dx, 0), pitch: -Math.atan2(dy, f) }); } }
  return out;
}
export function collideStretch(p: Physics, s: Stretch): RAPIER.Collider[] { const f = stretchFloor(s); return [p.mesh(f.v, f.ix), ...stretchBoxes(s).map((b) => p.box(b))]; }
const cache = new Map<Stretch, Furniture>();
/** Postes das pontes e as luzes do túnel. */
export function stretchFurniture(s: Stretch): Furniture {
  const had = cache.get(s); if (had) return had; const f = empty(), l = s.link; cache.set(s, f); const step = l.length / (l.pts.length - 1); if (['pensil', 'arcos', 'baixa'].includes(l.style)) for (let i = s.a; i < s.b; i++) { const n = Math.round(34 / step); if (i % n !== Math.floor(n / 2)) continue; const e = Math.round(i / n) % 2 ? 1 : -1, p = on(l, i, e * 6.25, 0.15), R = rights(l)[i]!, a = l.pts[i]!, b = l.pts[i + 1]!, grade = Math.atan2(b[1] - a[1], step); f.lamps.push({ x: p[0], y: p[1], z: p[2], yaw: Math.atan2(-R[0] * e, -R[1] * e), roll: -grade * e }); }
  if (l.style === 'tunel' || l.style === 'trelica') { const n = Math.round((l.style === 'tunel' ? 20 : 32) / step); for (let i = s.a; i < s.b; i++) if (i % n === 0) { const roof = l.style === 'trelica' || (l.at[i]! >= ROOF[0] && l.at[i]! < ROOF[1]); if (roof) { const p = on(l, i, 0, 4.4); f.glows.push({ x: p[0], y: p[1], z: p[2], yaw: 0 }); } } }
  return f;
}
