import { Random } from '../core/random';
import type { BoxCollider } from '../physics/physics';
import { buildLot, buildShell, mul, stoopAt, type Sink } from './buildings';
import { parkPaths, pondOf } from './furniture';
import { between, CURB as cb, DOCK_W, GATE_W, hash, hi, lo, NAME_ROWS, QUAY, WALK, WATER_Y, type Block, type Gate, type Grid } from './grid';
import { buildDock, dockSolids } from './harbor';
import { partNear, partShell, partSolids } from './kit';
import type { Lot, Rect } from './layout';
import type { Mesher, RGB } from './mesher';
import { MARK, STEEL, uvq } from './pieces';

type P3 = [number, number, number];
export interface Box extends BoxCollider { col: RGB; hidden?: boolean }
/** Setor: três ruas por três ruas (duas por duas no porto) de chão, casca dos prédios e pintura. */
export interface Sector { id: string; grid: Grid; a: number; b: number; nx: number; nz: number; rect: Rect; blocks: Block[] }
const span = (g: Grid): number => (g.id === 'porto' ? 2 : 3), cut = (i: number, n: number, k: number): number => Math.min(n - 1, Math.floor(i / k));
export function sectorsOf(g: Grid): Sector[] {
  const { X, Z, shore: S } = g, k = span(g), nx = Math.ceil((X.length - 1) / k), nz = Math.ceil((Z.length - 1) / k); return Array.from({ length: nx * nz }, (_, n) => { const a = n % nx, b = Math.floor(n / nx); return { id: `${g.id === 'manhattan' ? 's' : g.id}${a}${b}`, grid: g, a, b, nx, nz, rect: { x0: a ? lo(X[a * k]!) : S.x0, x1: a === nx - 1 ? S.x1 : lo(X[a * k + k]!), z0: b ? lo(Z[b * k]!) : S.z0, z1: b === nz - 1 ? S.z1 : lo(Z[b * k + k]!) }, blocks: g.blocks.filter((q) => cut(q.i0, nx, k) === a && cut(q.j0, nz, k) === b) }; });
}
export const signCell = (k: number): number[] => { const c = k % 2, r = Math.floor(k / 2); return [c / 2, 1 - (r + 1) / NAME_ROWS, (c + 1) / 2, 1 - r / NAME_ROWS]; };

const KERB: RGB = [0.44, 0.44, 0.42], KERB_D: RGB = [0.2, 0.2, 0.195], KERB_T: RGB = [0.4, 0.4, 0.385];
const flat = (m: Mesher, r: Rect, y: number, tile: number, col: (x: number, z: number) => RGB, step: number): void => { const nx = Math.max(1, Math.round((r.x1 - r.x0) / step)), nz = Math.max(1, Math.round((r.z1 - r.z0) / step)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = r.x0 + ((r.x1 - r.x0) * i) / nx, b = r.x0 + ((r.x1 - r.x0) * (i + 1)) / nx, c = r.z0 + ((r.z1 - r.z0) * j) / nz, d = r.z0 + ((r.z1 - r.z0) * (j + 1)) / nz; m.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c], [a / tile, -d / tile, b / tile, -d / tile, b / tile, -c / tile, a / tile, -c / tile], [col(a, d), col(b, d), col(b, c), col(a, c)]); } };
const worn = (x: number, z: number): RGB => { const v = 0.74 + 0.2 * Math.sin(x * 0.37 + z * 0.11) * Math.sin(z * 0.23 - x * 0.07); return [v, v, v * 1.01]; }, paved = (): RGB => [0.92, 0.92, 0.92];

/** Caixas simples de uma quadra: servem à imagem e à colisão. */
export function features(b: Block): Box[] {
  const out: Box[] = [], box = (x: number, z: number, hx: number, hz: number, h: number, col: RGB, y0 = cb): void => { out.push({ x, y: y0 + h / 2, z, hx, hy: h / 2, hz, col }); }, stone: RGB = [0.3, 0.29, 0.26], cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  if (b.home) box(-13.5, 8.95, 1.3, 0.675, 1.2, [0.1, 0.17, 0.15]);
  if (b.kind === 'parque') {
    const p = pondOf(b), m = (p.z + p.rz + 9 + b.z1) / 2, run = (a: number, e: number, gaps: number[], put: (c: number, h: number) => void): void => { let s = a; for (const g of [...gaps, e + 3.4]) { const t = g - 3.4; if (t > s) put((s + t) / 2, (t - s) / 2); s = g + 3.4; } }; const o = WALK;
    for (const z of [b.z0 + o, b.z1 - o]) run(b.x0 + o, b.x1 - o, [cx], (c, h) => box(c, z, h, 0.2, 0.8, stone)); for (const x of [b.x0 + o, b.x1 - o]) run(b.z0 + o, b.z1 - o, [p.z, m], (c, h) => box(x, c, 0.2, h, 0.8, stone));
    for (let i = 0; i < 32; i++) { const a = ((i + 0.5) / 32) * Math.PI * 2, x = p.x + Math.cos(a) * p.rx, z = p.z + Math.sin(a) * p.rz, tx = -Math.sin(a) * p.rx, tz = Math.cos(a) * p.rz; out.push({ x, y: cb + 0.35, z, hx: Math.hypot(tx, tz) * 0.1, hy: 0.35, hz: 0.22, yaw: Math.atan2(-tz, tx), col: stone }); }
  }
  if (b.kind === 'praca') { for (const s of [-1, 1]) for (let z = b.z0 + 15; z < b.z1 - 12; z += 11) box(cx + s * 17, z, 1.1, 1.1, 0.35, stone); for (const [h, w] of [[0.5, 4.2], [1.1, 1.6], [2.4, 0.7]] as const) box(cx, cz, w, w, h, h > 2 ? [0.09, 0.1, 0.09] : stone); }
  if (b.kind === 'torre') for (const z of [b.z0 + 12, b.z1 - 14]) for (let x = b.x0 + 12; x < b.x1 - 6; x += 15) box(x, z, 4.2, 1.1, 0.7, [0.06, 0.13, 0.125]);
  return out;
}
/** Tudo que segura o carro e Marcus numa quadra. */
export function solids(b: Block): BoxCollider[] {
  return [{ x: (b.x0 + b.x1) / 2, y: cb / 2 - 0.5, z: (b.z0 + b.z1) / 2, hx: (b.x1 - b.x0) / 2, hy: cb / 2 + 0.5, hz: (b.z1 - b.z0) / 2 }, ...b.lots.map((l) => ({ x: (l.x[0]! + l.x[1]!) / 2, y: 20, z: (l.z[0]! + l.z[1]!) / 2, hx: (l.x[1]! - l.x[0]!) / 2, hy: 20, hz: (l.z[1]! - l.z[0]!) / 2 })), ...features(b), ...b.lots.flatMap(steps), ...b.parts.flatMap(partSolids)];
}
/** Degraus da escadinha de rua: três lances baixos que Marcus sobe andando. */
function steps(l: Lot): BoxCollider[] {
  if (!l.stoop) return []; const [x0, x1] = l.x as [number, number], [z0, z1] = l.z as [number, number], f = l.faces[0]!, L = f === 'W' || f === 'E' ? z1 - z0 : x1 - x0, c = stoopAt(l, L); return [[0.42, 2.02], [0.74, 1.42], [1.12, 0.82]].map(([top, d]) => { const h = top! / 2, o = d! / 2; return f === 'W' ? { x: x0 - o, y: h, z: z0 + c, hx: o, hy: h, hz: 0.78 } : f === 'E' ? { x: x1 + o, y: h, z: z1 - c, hx: o, hy: h, hz: 0.78 } : f === 'N' ? { x: x1 - c, y: h, z: z0 - o, hx: 0.78, hy: h, hz: o } : { x: x0 + c, y: h, z: z1 + o, hx: 0.78, hy: h, hz: o }; });
}
/** Sempre presentes: o chão da região, o calçadão e a grade à beira d'água, abertos onde sai uma ponte. */
export function shoreSolids(g: Grid): BoxCollider[] {
  const { x0, x1, z0, z1 } = g.shore, out: BoxCollider[] = [{ x: (x0 + x1) / 2, y: -0.5, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: 0.5, hz: (z1 - z0) / 2, friction: 1 }, ...dockSolids(g)], y = cb / 2 - 0.5, h = cb / 2 + 0.5;
  for (const [side, edge, dir] of [['W', x0, -1], ['E', x1, 1], ['N', z0, -1], ['S', z1, 1]] as const) { const v = side === 'W' || side === 'E'; for (const [a, b] of between(v ? z0 : x0, v ? z1 : x1, g.gates, side)) { const c = (a + b) / 2, L = (b - a) / 2, q = edge - dir * 5, o = edge - dir * 0.5; out.push(v ? { x: q, y, z: c, hx: 5, hy: h, hz: L } : { x: c, y, z: q, hx: L, hy: h, hz: 5 }); for (const [m, n] of between(a, b, g.docks, side, DOCK_W)) out.push(v ? { x: o, y: 4, z: (m + n) / 2, hx: 0.3, hy: 4, hz: (n - m) / 2 } : { x: (m + n) / 2, y: 4, z: o, hx: (n - m) / 2, hy: 4, hz: 0.3 }); } } return out;
}
let lift = 0;
/** Pintura e manchas no chão, um fio acima do asfalto. */
const decal = (m: Mesher, x: number, z: number, w: number, d: number, c: readonly number[], yaw = 0, y = 0, a = 1): void => { lift = (lift + 1) % 7; const h = y + 0.012 + lift * 0.0007, s = Math.sin(yaw), k = Math.cos(yaw), P = (i: number, j: number): P3 => [x + (i * w * k) / 2 + (j * d * s) / 2, h, z - (i * w * s) / 2 + (j * d * k) / 2]; m.quad(P(-1, 1), P(1, 1), P(1, -1), P(-1, -1), uvq(c), [1, 1, 1], [a, a, a, a]); };
const piece = (c: readonly number[], k: number): number[] => { const w = (c[2]! - c[0]!) * 0.5, h = (c[3]! - c[1]!) * 0.25, u = c[0]! + w * ((k * 0.37) % 1), v = c[1]! + h * 3 * ((k * 0.61) % 1); return [u, v, u + w, v + h]; };
const kerbs = (k: Sink, b: Rect): void => { const l = k.get('liso', ''), e = 0.2, edge = (x0: number, z0: number, x1: number, z1: number): void => l.quad([x0, 0, z0], [x1, 0, z1], [x1, cb, z1], [x0, cb, z0], [0, 0, 1, 0, 1, 1, 0, 1], [KERB_D, KERB_D, KERB_T, KERB_T]), top = (r: Rect): void => flat(l, r, cb, 1, () => KERB, 400); edge(b.x0, b.z1, b.x1, b.z1); edge(b.x1, b.z0, b.x0, b.z0); edge(b.x1, b.z1, b.x1, b.z0); edge(b.x0, b.z0, b.x0, b.z1); top({ ...b, z1: b.z0 + e }); top({ ...b, z0: b.z1 - e }); top({ x0: b.x0, x1: b.x0 + e, z0: b.z0 + e, z1: b.z1 - e }); top({ x0: b.x1 - e, x1: b.x1, z0: b.z0 + e, z1: b.z1 - e }); };

/** Monta um setor em fatias: cada `yield` é uma pausa possível entre quadros. */
export function* buildSector(k: Sink, s: Sector): Generator<void> {
  const g = s.grid, { X, Z } = g, sp = span(g), hasV = (i: number, j: number): boolean => g.hasV(i, j), hasH = (i: number, j: number): boolean => g.hasH(i, j);
  const road = k.get('asfalto', ''), walk = k.get('calcada', ''), m = k.get('marca', ''), liso = k.get('liso', ''), name = k.get('nome', ''); let n = 0;
  const own = (i: number, j: number): boolean => cut(i, s.nx, sp) === s.a && cut(j, s.nz, sp) === s.b, asphalt = (r: Rect): void => flat(road, r, 0, 4.2, worn, 11);
  for (let j = 0; j < Z.length; j++) for (let i = 0; i < X.length; i++) { if (!own(i, j)) continue; yield;
    const x = X[i]!, z = Z[j]!, r = new Random(hash(x.c, z.c, 9)), V = hasV(i, j), H = hasH(i, j), S = hasV(i, j), N = hasV(i, j - 1), E = hasH(i, j), W = hasH(i - 1, j); if (V || H || N || W) asphalt({ x0: lo(x), x1: hi(x), z0: lo(z), z1: hi(z) });
    // faixas de pedestre e linhas de parada
    for (const [on, sg] of [[N, -1], [S, 1]] as const) if (on) { const zz = sg < 0 ? lo(z) - 2.4 : hi(z) + 2.4; for (let a = lo(x) + 0.7; a < hi(x) - 0.4; a += 1.05) decal(m, a, zz, 0.52, 3, piece(MARK.white, n++)); decal(m, x.c + (sg * x.w) / 4, zz + sg * 2.5, x.w / 2 - 0.4, 0.4, piece(MARK.white, n)); }
    for (const [on, sg] of [[W, -1], [E, 1]] as const) if (on) { const xx = sg < 0 ? lo(x) - 2.4 : hi(x) + 2.4; for (let a = lo(z) + 0.7; a < hi(z) - 0.4; a += 1.05) decal(m, xx, a, 3, 0.52, piece(MARK.white, n++)); }
    // placas com o nome das ruas
    for (const c of [1, -1]) { const px = x.c + c * (x.w / 2 + 0.7), pz = z.c + c * (z.w / 2 + 0.7); for (const [t, yaw, y] of [[X.length + j, 0, 3.35], [i, Math.PI / 2, 3.65]] as const) { const q = Math.cos(yaw), w = Math.sin(yaw), a = 0.72, h = 0.15; for (const f of [1, -1]) name.quad([px - a * q * f + w * 0.13 * f, y - h, pz + a * w * f + q * 0.13 * f], [px + a * q * f + w * 0.13 * f, y - h, pz - a * w * f + q * 0.13 * f], [px + a * q * f + w * 0.13 * f, y + h, pz - a * w * f + q * 0.13 * f], [px - a * q * f + w * 0.13 * f, y + h, pz + a * w * f + q * 0.13 * f], uvq(signCell(g.sign + t)), [1, 1, 1]); } }
    const wear = (a: Rect, v: boolean): void => { for (let q = 0; q < 3; q++) { const px = r.range(a.x0 + 2, a.x1 - 2), pz = r.range(a.z0 + 2, a.z1 - 2), t = r.int(0, 6); if (t < 2) decal(m, px, pz, r.range(1.5, 4), r.range(1.2, 3), MARK.patch, 0, 0, 0.7); else if (t < 4) decal(m, px, pz, r.range(4, 8), r.range(2, 4), MARK.crack, r.range(0, 3)); else if (t === 4) decal(m, px, pz, 2.2, 7, MARK.skid, v ? 0 : 1.57, 0, 0.7); else decal(m, px, pz, r.range(1, 2.2), r.range(1, 2.2), MARK.oil, r.range(0, 6)); } decal(m, r.range(a.x0 + 3, a.x1 - 3), r.range(a.z0 + 3, a.z1 - 3), 0.95, 0.95, MARK.manhole, r.range(0, 3)); };
    if (V) { const a: Rect = { x0: lo(x), x1: hi(x), z0: hi(z), z1: lo(Z[j + 1]!) }, big = x.w > 12; asphalt(a); wear(a, true); for (let q = a.z0 + 7.4; q < a.z1 - 10; q += 6) { if (big) for (const o of [-0.16, 0.16]) decal(m, x.c + o, q + 3, 0.12, 6.02, piece(MARK.yellow, n++)); if (Math.round(q / 6) % 2) for (const o of big ? [-3.45, 3.45] : [0]) decal(m, x.c + o, q + 1.5, 0.12, 2.6, piece(MARK.white, n++)); } }
    if (H) { const a: Rect = { x0: hi(x), x1: lo(X[i + 1]!), z0: lo(z), z1: hi(z) }, big = z.w > 12; asphalt(a); wear(a, false); for (let q = a.x0 + 7.4; q < a.x1 - 10; q += 6) { if (big) for (const o of [-0.16, 0.16]) decal(m, q + 3, z.c + o, 6.02, 0.12, piece(MARK.yellow, n++)); if (Math.round(q / 6) % 2) for (const o of big ? [-3.45, 3.45] : [0]) decal(m, q + 1.5, z.c + o, 2.6, 0.12, piece(MARK.white, n++)); } }
  } yield;
  for (const b of s.blocks) {
    kerbs(k, b); const e = 0.2, w = WALK + 0.35, inn: Rect = { x0: b.x0 + w, x1: b.x1 - w, z0: b.z0 + w, z1: b.z1 - w }, pave = (r: Rect): void => flat(walk, r, cb, 3, paved, 14); pave({ x0: b.x0 + e, x1: inn.x0, z0: b.z0 + e, z1: b.z1 - e }); pave({ x0: inn.x1, x1: b.x1 - e, z0: b.z0 + e, z1: b.z1 - e }); pave({ x0: inn.x0, x1: inn.x1, z0: b.z0 + e, z1: inn.z0 }); pave({ x0: inn.x0, x1: inn.x1, z0: inn.z1, z1: b.z1 - e });
    if (b.home) { pave({ x0: inn.x0, x1: -6.2, z0: 8, z1: 13 }); pave({ x0: -6.2, x1: 5.2, z0: -30.2, z1: 30.2 }); } else if (b.kind === 'praca' || b.kind === 'torre') pave(inn); else if (b.kind === 'predios' && b.x1 - b.x0 > 61) flat(liso, inn, cb - 0.02, 1, () => [0.16, 0.16, 0.15], 60); else if (b.kind === 'casas') flat(liso, inn, cb - 0.02, 1, () => [0.13, 0.128, 0.115], 60); else if (b.kind === 'patio') flat(road, inn, cb - 0.01, 5.5, (x, z) => { const v = worn(x * 0.6, z * 0.6)[0] * 1.12; return [v, v * 0.98, v * 0.94]; }, 12);
    if (b.kind === 'parque') { flat(liso, inn, cb - 0.01, 1, (x, z) => { const v = 0.85 + 0.3 * Math.sin(x * 0.19 + z * 0.07) * Math.sin(z * 0.13 - x * 0.05) + 0.18 * Math.sin(x * 1.7 + z) * Math.sin(z * 1.3 - x * 0.6); return [0.088 * v, 0.098 * v, 0.042 * v]; }, 4); for (const [ax, az, bx, bz] of parkPaths(b)) pave({ x0: Math.min(ax, bx) - 1.9, x1: Math.max(ax, bx) + 1.9, z0: Math.min(az, bz) - 1.9, z1: Math.max(az, bz) + 1.9 }); const p = pondOf(b), g = k.get('agua', ''); for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, c = ((i + 1) / 32) * 6.2832, A: P3 = [p.x + Math.cos(a) * p.rx, cb + 0.2, p.z + Math.sin(a) * p.rz], C: P3 = [p.x + Math.cos(c) * p.rx, cb + 0.2, p.z + Math.sin(c) * p.rz], O: P3 = [p.x, cb + 0.2, p.z]; g.quad(C, A, O, O, [C, A, O, O].flatMap((v) => [v[0] / 70, -v[2] / 70]), [1, 1, 1]); } }
    for (const f of features(b)) liso.box(f.x, f.y - f.hy, f.z, f.hx * 2, f.hy * 2, f.hz * 2, f.col, f.yaw ?? 0); for (const l of b.lots) { yield; buildShell(k, l); } for (const p of b.parts) { yield; partShell(k, p); } yield;
  }
  yield; shore(k, s);
}
/** Calçadão, muro e grade do trecho de margem deste setor. */
function shore(k: Sink, s: Sector): void {
  const g = s.grid, SHORE = g.shore, NX = s.nx, NZ = s.nz, l = k.get('liso', ''), w = k.get('calcada', ''), R = s.rect, run = (horiz: boolean, edge: number, dir: number, a: number, b: number, side: Gate['side']): void => {
    const r: Rect = horiz ? { x0: a, x1: b, z0: Math.min(edge, edge - dir * 10), z1: Math.max(edge, edge - dir * 10) } : { z0: a, z1: b, x0: Math.min(edge, edge - dir * 10), x1: Math.max(edge, edge - dir * 10) }; flat(w, r, cb, 3, paved, 14); const inner = edge - dir * 10, o = edge - dir * 0.5, bar = (y: number, h: number, t: number, L: number, c: number): void => { if (horiz) l.box(c, y, o, L, h, t, STEEL); else l.box(o, y, c, t, h, L, STEEL); };
    const face = (at: number, y0: number, y1: number, d: number, col: RGB): void => { const p = (q: number, y: number): P3 => (horiz ? [q, y, at] : [at, y, q]), f = horiz ? d > 0 : d < 0, [u, v] = f ? [a, b] : [b, a]; l.quad(p(u, y0), p(v, y0), p(v, y1), p(u, y1), [0, 0, 1, 0, 1, 1, 0, 1], [mul(col, 0.5), mul(col, 0.5), col, col]); }; face(inner, 0, cb, -dir, KERB_T); face(edge, WATER_Y - 0.5, cb, dir, [0.2, 0.2, 0.19]);
    for (const [m, n] of between(a, b, g.docks, side, DOCK_W)) { const L = n - m, c = (m + n) / 2; bar(1.1, 0.08, 0.1, L, c); bar(0.62, 0.04, 0.04, L, c); bar(cb, 0.18, 0.4, L, c); for (const d of g.docks) if (d.side === side && (Math.abs(d.at - DOCK_W / 2 - n) < 0.01 || Math.abs(d.at + DOCK_W / 2 - m) < 0.01)) l.box(o, cb, d.at < c ? m : n, 0.14, 1.05, 0.14, STEEL); }
    for (let q = a + 1.5; q < b; q += 3) if (!g.docks.some((d) => d.side === side && Math.abs(d.at - q) < DOCK_W / 2)) k.get('fino', '').box(horiz ? q : o, cb, horiz ? o : q, 0.07, 0.95, 0.07, STEEL);
  };
  const along = (horiz: boolean, edge: number, dir: number, a: number, b: number, side: Gate['side']): void => { for (const [p, q] of between(a, b, g.gates, side)) run(horiz, edge, dir, p, q, side); for (const d of g.docks) if (d.side === side && d.at >= a && d.at < b) buildDock(k, g, d); };
  if (s.a === 0) along(false, SHORE.x0, -1, R.z0, R.z1, 'W'); if (s.a === NX - 1) along(false, SHORE.x1, 1, R.z0, R.z1, 'E'); const x0 = s.a === 0 ? R.x0 + 10 : R.x0, x1 = s.a === NX - 1 ? R.x1 - 10 : R.x1; if (s.b === 0) along(true, SHORE.z0, -1, x0, x1, 'N'); if (s.b === NZ - 1) along(true, SHORE.z1, 1, x0, x1, 'S');
  // rua que atravessa o calçadão até a ponte: asfalto, meio-fio e faixas
  for (const q of g.gates) { const v = q.side === 'N' || q.side === 'S', c = g.gateRect(q), mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2; if (mx < R.x0 || mx > R.x1 || mz < R.z0 || mz > R.z1) continue; flat(k.get('asfalto', ''), c, 0, 4.2, worn, 5); const m = k.get('marca', ''), H = GATE_W / 2; for (const o of [-0.15, 0.15, -5.55, 5.55]) decal(m, v ? q.at + o : mx, v ? mz : q.at + o, v ? 0.12 : QUAY, v ? QUAY : 0.12, piece(Math.abs(o) < 1 ? MARK.yellow : MARK.white, 3)); for (const e of [-1, 1]) { const at = q.at + e * H, A: P3 = v ? [at, 0, c.z0] : [c.x0, 0, at], B: P3 = v ? [at, 0, c.z1] : [c.x1, 0, at], up = (p: P3): P3 => [p[0], cb, p[2]], f = v ? e > 0 : e < 0; if (f) l.quad(A, B, up(B), up(A), [0, 0, 1, 0, 1, 1, 0, 1], [KERB_D, KERB_D, KERB_T, KERB_T]); else l.quad(B, A, up(A), up(B), [0, 0, 1, 0, 1, 1, 0, 1], [KERB_D, KERB_D, KERB_T, KERB_T]); } }
}

/** Detalhe de uma quadra próxima, um prédio por fatia. */
export function* buildNear(k: Sink, b: Block): Generator<void> {
  for (const l of b.lots) { yield* buildLot(k, l, b.home); yield; } for (const p of b.parts) { partNear(k, p); yield; }
  // sombra de contato junto às fachadas e ao meio-fio
  const m = k.get('sombra', ''), strip = (x0: number, z0: number, x1: number, z1: number, ox: number, oz: number, y: number, a: number): void => { const p = (x: number, z: number): P3 => [x, y, z], q = [p(x0, z0), p(x1, z1), p(x1 + ox, z1 + oz), p(x0 + ox, z0 + oz)], al = [a, a, 0, 0]; if ((x1 - x0) * oz - (z1 - z0) * ox > 0) { q.reverse(); al.reverse(); } m.quad(q[0]!, q[1]!, q[2]!, q[3]!, [0, 0, 1, 0, 1, 1, 0, 1], [0, 0, 0], al); }, ring = (r: Rect, w: number, y: number, a: number): void => { strip(r.x0, r.z0, r.x0, r.z1, -w, 0, y, a); strip(r.x1, r.z0, r.x1, r.z1, w, 0, y, a); strip(r.x0, r.z0, r.x1, r.z0, 0, -w, y, a); strip(r.x0, r.z1, r.x1, r.z1, 0, w, y, a); };
  ring(b, 0.6, 0.02, 0.42); if (b.kind === 'predios') ring({ x0: b.x0 + WALK, x1: b.x1 - WALK, z0: b.z0 + WALK, z1: b.z1 - WALK }, 1.7, cb + 0.008, 0.62); else for (const l of b.lots) ring({ x0: l.x[0]!, x1: l.x[1]!, z0: l.z[0]!, z1: l.z[1]! }, 1.7, cb + 0.008, 0.6);
  const d = k.get('marca', ''), r = new Random(hash(b.x0, b.z0, 13)); for (let i = 0; i < 5; i++) { const x = i % 2 ? b.x0 + 1.9 : b.x1 - 1.9, z = r.range(b.z0 + 8, b.z1 - 8); decal(d, x, z, 1.5, 2.2, MARK.grate, 0, cb); }
  if (b.kind === 'parque') { // folhas caídas no gramado e nas alamedas
    const f = k.get('fino', ''), p = pondOf(b), tones: RGB[] = [[0.2, 0.1, 0.03], [0.26, 0.15, 0.045], [0.13, 0.075, 0.035], [0.17, 0.14, 0.05]]; for (let i = 0; i < 3200; i++) { if (i % 200 === 0) yield; const x = r.range(b.x0 + 5, b.x1 - 5), z = r.range(b.z0 + 5, b.z1 - 5); if (((x - p.x) / (p.rx + 2)) ** 2 + ((z - p.z) / (p.rz + 2)) ** 2 < 1) continue; const a = r.range(0, 6.28), s = r.range(0.07, 0.17), c = Math.cos(a) * s, q = Math.sin(a) * s, y = cb + 0.02; f.quad([x - c, y, z - q], [x - q, y + 0.03, z + c], [x + c, y, z + q], [x + q, y + 0.03, z - c], [0, 0, 1, 0, 1, 1, 0, 1], r.pick(tones)); }
  }
  if (b.home) homeDetail(k);
}
/** Detalhes feitos à mão no primeiro quarteirão. */
function homeDetail(k: Sink): void {
  const l = k.get('liso', ''), m = k.get('marca', ''), light = k.get('luz', ''), sign = (x: number, z: number, yaw: number, c: number[], w: number, h: number, y = 2.1): void => { l.tube([x, cb, z], [x, y + h, z], 0.03, 0.03, [0.2, 0.2, 0.2], 5); const q = Math.cos(yaw), s = Math.sin(yaw); m.quad([x - (w / 2) * q + s * 0.04, y, z + (w / 2) * s + q * 0.04], [x + (w / 2) * q + s * 0.04, y, z - (w / 2) * s + q * 0.04], [x + (w / 2) * q + s * 0.04, y + h, z - (w / 2) * s + q * 0.04], [x - (w / 2) * q + s * 0.04, y + h, z + (w / 2) * s + q * 0.04], uvq(c), [1, 1, 1]); };
  for (const z of [-26, 28]) sign(-33.8, z, -Math.PI / 2, MARK.no, 0.32, 0.48); sign(33.8, 2, Math.PI / 2, MARK.no, 0.32, 0.48); sign(-24, -49.8, 0, MARK.one, 0.5, 0.5); l.box(-13.5, cb + 1.2, 8.95, 2.66, 0.07, 1.42, [0.05, 0.06, 0.06]);
  { const x = -39.4, z = -40; for (let i = 0; i < 6; i++) l.tube([x, i * 0.42, z], [x, (i + 1) * 0.42, z], 0.3, 0.3, i % 2 ? [0.72, 0.71, 0.66] : [0.7, 0.22, 0.05], 14); l.box(x, 0, z, 1, 0.08, 1, [0.12, 0.12, 0.12]); }
  const X0 = -34, X1 = -30.05, a = 28, b = 45.5, wood: RGB = [0.09, 0.16, 0.14]; for (let z = a; z <= b; z += 2.5) for (const x of [X0, X1 + 0.05]) { l.tube([x, cb, z], [x, 3.3, z], 0.045, 0.045, [0.16, 0.16, 0.16], 6); l.box(x, cb, z, 0.22, 0.03, 0.22, [0.2, 0.2, 0.2]); } for (let z = a; z < b - 1; z += 2.5) { l.tube([X0, 0.7, z], [X0, 3.1, z + 2.5], 0.022, 0.022, [0.2, 0.2, 0.2], 4); l.tube([X0, 3.1, z], [X0, 0.7, z + 2.5], 0.022, 0.022, [0.2, 0.2, 0.2], 4); }
  l.box((X0 + X1) / 2, 3.3, (a + b) / 2, X1 - X0 + 0.5, 0.18, b - a + 0.6, [0.25, 0.2, 0.14], 0, 1, true); l.box(X0 - 0.2, 3.48, (a + b) / 2, 0.06, 1.1, b - a + 0.6, wood); for (const z of [a - 0.3, b + 0.3]) l.box((X0 + X1) / 2, 3.48, z, X1 - X0 + 0.5, 1.1, 0.06, wood); for (let z = a + 1.5; z < b; z += 5) light.box(-32, 3.22, z, 0.12, 0.08, 0.9, [1, 0.88, 0.66], 0, 1, true);
}
/** Postes finos feitos à mão, só para a colisão. */
export const homePosts = (): { x: number; z: number; r: number; h: number }[] => [{ x: -39.4, z: -40, r: 0.4, h: 2.5 }, ...Array.from({ length: 8 }, (_, i) => ({ x: -34, z: 28 + i * 2.5, r: 0.07, h: 3 }))];

