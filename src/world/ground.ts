import { Random } from '../core/random';
import type { BoxCollider } from '../physics/physics';
import { buildLot, buildShell, mul, type Sink } from './buildings';
import { blocks, CURB as cb, hasH, hasV, hash, hi, lo, onRoad, parkPaths, pondOf, SEED, SHORE, WALK, WATER_Y, X, Z, type Block } from './city';
import { layout, type Rect } from './layout';
import type { Mesher, RGB } from './mesher';
import { MARK, STEEL, uvq } from './pieces';

type P3 = [number, number, number];
export interface Box extends BoxCollider { col: RGB; hidden?: boolean }
const NX = 3, NZ = 6;
/** Setor: três ruas por três ruas de chão, casca dos prédios e pintura. */
export interface Sector { id: string; a: number; b: number; rect: Rect; blocks: Block[] }
const sx = (i: number): number => Math.min(NX - 1, Math.floor(i / 3)), sz = (j: number): number => Math.min(NZ - 1, Math.floor(j / 3));
export const sectors: Sector[] = Array.from({ length: NX * NZ }, (_, n) => { const a = n % NX, b = Math.floor(n / NX); return { id: `s${a}${b}`, a, b, rect: { x0: a ? lo(X[a * 3]!) : SHORE.x0, x1: a === NX - 1 ? SHORE.x1 : lo(X[a * 3 + 3]!), z0: b ? lo(Z[b * 3]!) : SHORE.z0, z1: b === NZ - 1 ? SHORE.z1 : lo(Z[b * 3 + 3]!) }, blocks: blocks.filter((q) => sx(q.i0) === a && sz(q.j0) === b) }; });
export const signCell = (k: number): number[] => { const c = k % 2, r = Math.floor(k / 2); return [c / 2, 1 - (r + 1) / 16, (c + 1) / 2, 1 - r / 16]; };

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
  return [{ x: (b.x0 + b.x1) / 2, y: cb / 2 - 0.5, z: (b.z0 + b.z1) / 2, hx: (b.x1 - b.x0) / 2, hy: cb / 2 + 0.5, hz: (b.z1 - b.z0) / 2 }, ...b.lots.map((l) => ({ x: (l.x[0]! + l.x[1]!) / 2, y: 20, z: (l.z[0]! + l.z[1]!) / 2, hx: (l.x[1]! - l.x[0]!) / 2, hy: 20, hz: (l.z[1]! - l.z[0]!) / 2 })), ...features(b)];
}
/** Sempre presentes: o chão da ilha, o calçadão e a grade à beira d'água. */
export function shoreSolids(): BoxCollider[] {
  const { x0, x1, z0, z1 } = SHORE, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, y = cb / 2 - 0.5, h = cb / 2 + 0.5;
  return [{ x: cx, y: -0.5, z: cz, hx: hx + 12, hy: 0.5, hz: hz + 12, friction: 1 }, { x: x0 + 5, y, z: cz, hx: 5, hy: h, hz }, { x: x1 - 5, y, z: cz, hx: 5, hy: h, hz }, { x: cx, y, z: z0 + 5, hx, hy: h, hz: 5 }, { x: cx, y, z: z1 - 5, hx, hy: h, hz: 5 }, { x: x0 + 0.5, y: 4, z: cz, hx: 0.3, hy: 4, hz }, { x: x1 - 0.5, y: 4, z: cz, hx: 0.3, hy: 4, hz }, { x: cx, y: 4, z: z0 + 0.5, hx, hy: 4, hz: 0.3 }, { x: cx, y: 4, z: z1 - 0.5, hx, hy: 4, hz: 0.3 }];
}
let lift = 0;
/** Pintura e manchas no chão, um fio acima do asfalto. */
const decal = (m: Mesher, x: number, z: number, w: number, d: number, c: readonly number[], yaw = 0, y = 0, a = 1): void => { lift = (lift + 1) % 7; const h = y + 0.012 + lift * 0.0007, s = Math.sin(yaw), k = Math.cos(yaw), P = (i: number, j: number): P3 => [x + (i * w * k) / 2 + (j * d * s) / 2, h, z - (i * w * s) / 2 + (j * d * k) / 2]; m.quad(P(-1, 1), P(1, 1), P(1, -1), P(-1, -1), uvq(c), [1, 1, 1], [a, a, a, a]); };
const piece = (c: readonly number[], k: number): number[] => { const w = (c[2]! - c[0]!) * 0.5, h = (c[3]! - c[1]!) * 0.25, u = c[0]! + w * ((k * 0.37) % 1), v = c[1]! + h * 3 * ((k * 0.61) % 1); return [u, v, u + w, v + h]; };
const kerbs = (k: Sink, b: Rect): void => { const l = k.get('liso', ''), e = 0.2, edge = (x0: number, z0: number, x1: number, z1: number): void => l.quad([x0, 0, z0], [x1, 0, z1], [x1, cb, z1], [x0, cb, z0], [0, 0, 1, 0, 1, 1, 0, 1], [KERB_D, KERB_D, KERB_T, KERB_T]), top = (r: Rect): void => flat(l, r, cb, 1, () => KERB, 400); edge(b.x0, b.z1, b.x1, b.z1); edge(b.x1, b.z0, b.x0, b.z0); edge(b.x1, b.z1, b.x1, b.z0); edge(b.x0, b.z0, b.x0, b.z1); top({ ...b, z1: b.z0 + e }); top({ ...b, z0: b.z1 - e }); top({ x0: b.x0, x1: b.x0 + e, z0: b.z0 + e, z1: b.z1 - e }); top({ x0: b.x1 - e, x1: b.x1, z0: b.z0 + e, z1: b.z1 - e }); };

/** Monta um setor em fatias: cada `yield` é uma pausa possível entre quadros. */
export function* buildSector(k: Sink, s: Sector): Generator<void> {
  const road = k.get('asfalto', ''), walk = k.get('calcada', ''), m = k.get('marca', ''), liso = k.get('liso', ''), name = k.get('nome', ''); let n = 0;
  const own = (i: number, j: number): boolean => sx(i) === s.a && sz(j) === s.b, asphalt = (r: Rect): void => flat(road, r, 0, 4.2, worn, 11);
  for (let j = 0; j < Z.length; j++) for (let i = 0; i < X.length; i++) { if (!own(i, j)) continue; yield;
    const x = X[i]!, z = Z[j]!, r = new Random(hash(x.c, z.c, 9)), V = hasV(i, j), H = hasH(i, j), S = hasV(i, j), N = hasV(i, j - 1), E = hasH(i, j), W = hasH(i - 1, j); if (V || H || N || W) asphalt({ x0: lo(x), x1: hi(x), z0: lo(z), z1: hi(z) });
    // faixas de pedestre e linhas de parada
    for (const [on, sg] of [[N, -1], [S, 1]] as const) if (on) { const zz = sg < 0 ? lo(z) - 2.4 : hi(z) + 2.4; for (let a = lo(x) + 0.7; a < hi(x) - 0.4; a += 1.05) decal(m, a, zz, 0.52, 3, piece(MARK.white, n++)); decal(m, x.c + (sg * x.w) / 4, zz + sg * 2.5, x.w / 2 - 0.4, 0.4, piece(MARK.white, n)); }
    for (const [on, sg] of [[W, -1], [E, 1]] as const) if (on) { const xx = sg < 0 ? lo(x) - 2.4 : hi(x) + 2.4; for (let a = lo(z) + 0.7; a < hi(z) - 0.4; a += 1.05) decal(m, xx, a, 3, 0.52, piece(MARK.white, n++)); }
    // placas com o nome das ruas
    for (const c of [1, -1]) { const px = x.c + c * (x.w / 2 + 0.7), pz = z.c + c * (z.w / 2 + 0.7); for (const [t, yaw, y] of [[X.length + j, 0, 3.35], [i, Math.PI / 2, 3.65]] as const) { const q = Math.cos(yaw), w = Math.sin(yaw), a = 0.72, h = 0.15; for (const f of [1, -1]) name.quad([px - a * q * f + w * 0.13 * f, y - h, pz + a * w * f + q * 0.13 * f], [px + a * q * f + w * 0.13 * f, y - h, pz - a * w * f + q * 0.13 * f], [px + a * q * f + w * 0.13 * f, y + h, pz - a * w * f + q * 0.13 * f], [px - a * q * f + w * 0.13 * f, y + h, pz + a * w * f + q * 0.13 * f], uvq(signCell(t)), [1, 1, 1]); } }
    const wear = (a: Rect, v: boolean): void => { for (let q = 0; q < 3; q++) { const px = r.range(a.x0 + 2, a.x1 - 2), pz = r.range(a.z0 + 2, a.z1 - 2), t = r.int(0, 6); if (t < 2) decal(m, px, pz, r.range(1.5, 4), r.range(1.2, 3), MARK.patch, 0, 0, 0.7); else if (t < 4) decal(m, px, pz, r.range(4, 8), r.range(2, 4), MARK.crack, r.range(0, 3)); else if (t === 4) decal(m, px, pz, 2.2, 7, MARK.skid, v ? 0 : 1.57, 0, 0.7); else decal(m, px, pz, r.range(1, 2.2), r.range(1, 2.2), MARK.oil, r.range(0, 6)); } decal(m, r.range(a.x0 + 3, a.x1 - 3), r.range(a.z0 + 3, a.z1 - 3), 0.95, 0.95, MARK.manhole, r.range(0, 3)); };
    if (V) { const a: Rect = { x0: lo(x), x1: hi(x), z0: hi(z), z1: lo(Z[j + 1]!) }, big = x.w > 12; asphalt(a); wear(a, true); for (let q = a.z0 + 7.4; q < a.z1 - 10; q += 6) { if (big) for (const o of [-0.16, 0.16]) decal(m, x.c + o, q + 3, 0.12, 6.02, piece(MARK.yellow, n++)); if (Math.round(q / 6) % 2) for (const o of big ? [-3.45, 3.45] : [0]) decal(m, x.c + o, q + 1.5, 0.12, 2.6, piece(MARK.white, n++)); } }
    if (H) { const a: Rect = { x0: hi(x), x1: lo(X[i + 1]!), z0: lo(z), z1: hi(z) }, big = z.w > 12; asphalt(a); wear(a, false); for (let q = a.x0 + 7.4; q < a.x1 - 10; q += 6) { if (big) for (const o of [-0.16, 0.16]) decal(m, q + 3, z.c + o, 6.02, 0.12, piece(MARK.yellow, n++)); if (Math.round(q / 6) % 2) for (const o of big ? [-3.45, 3.45] : [0]) decal(m, q + 1.5, z.c + o, 2.6, 0.12, piece(MARK.white, n++)); } }
  } yield;
  for (const b of s.blocks) {
    kerbs(k, b); const e = 0.2, w = WALK + 0.35, inn: Rect = { x0: b.x0 + w, x1: b.x1 - w, z0: b.z0 + w, z1: b.z1 - w }, pave = (r: Rect): void => flat(walk, r, cb, 3, paved, 14); pave({ x0: b.x0 + e, x1: inn.x0, z0: b.z0 + e, z1: b.z1 - e }); pave({ x0: inn.x1, x1: b.x1 - e, z0: b.z0 + e, z1: b.z1 - e }); pave({ x0: inn.x0, x1: inn.x1, z0: b.z0 + e, z1: inn.z0 }); pave({ x0: inn.x0, x1: inn.x1, z0: inn.z1, z1: b.z1 - e });
    if (b.home) { pave({ x0: inn.x0, x1: -6.2, z0: 8, z1: 13 }); pave({ x0: -6.2, x1: 5.2, z0: -30.2, z1: 30.2 }); } else if (b.kind === 'praca' || b.kind === 'torre') pave(inn); else if (b.kind === 'predios' && b.x1 - b.x0 > 61) flat(liso, inn, cb - 0.02, 1, () => [0.16, 0.16, 0.15], 60);
    if (b.kind === 'parque') { flat(liso, inn, cb - 0.01, 1, (x, z) => { const v = 0.85 + 0.3 * Math.sin(x * 0.19 + z * 0.07) * Math.sin(z * 0.13 - x * 0.05) + 0.18 * Math.sin(x * 1.7 + z) * Math.sin(z * 1.3 - x * 0.6); return [0.088 * v, 0.098 * v, 0.042 * v]; }, 4); for (const [ax, az, bx, bz] of parkPaths(b)) pave({ x0: Math.min(ax, bx) - 1.9, x1: Math.max(ax, bx) + 1.9, z0: Math.min(az, bz) - 1.9, z1: Math.max(az, bz) + 1.9 }); const p = pondOf(b), g = k.get('agua', ''); for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, c = ((i + 1) / 32) * 6.2832, A: P3 = [p.x + Math.cos(a) * p.rx, cb + 0.2, p.z + Math.sin(a) * p.rz], C: P3 = [p.x + Math.cos(c) * p.rx, cb + 0.2, p.z + Math.sin(c) * p.rz], O: P3 = [p.x, cb + 0.2, p.z]; g.quad(C, A, O, O, [C, A, O, O].flatMap((v) => [v[0] / 70, -v[2] / 70]), [1, 1, 1]); } }
    for (const f of features(b)) liso.box(f.x, f.y - f.hy, f.z, f.hx * 2, f.hy * 2, f.hz * 2, f.col, f.yaw ?? 0); for (const l of b.lots) { yield; buildShell(k, l); } yield;
  }
  yield; shore(k, s);
}
/** Calçadão, muro e grade do trecho de margem deste setor. */
function shore(k: Sink, s: Sector): void {
  const l = k.get('liso', ''), w = k.get('calcada', ''), R = s.rect, run = (horiz: boolean, edge: number, dir: number, a: number, b: number): void => {
    const r: Rect = horiz ? { x0: a, x1: b, z0: Math.min(edge, edge - dir * 10), z1: Math.max(edge, edge - dir * 10) } : { z0: a, z1: b, x0: Math.min(edge, edge - dir * 10), x1: Math.max(edge, edge - dir * 10) }; flat(w, r, cb, 3, paved, 14); const inner = edge - dir * 10, L = b - a, c = (a + b) / 2, o = edge - dir * 0.5, bar = (y: number, h: number, t: number): void => { if (horiz) l.box(c, y, o, L, h, t, STEEL); else l.box(o, y, c, t, h, L, STEEL); };
    const face = (at: number, y0: number, y1: number, d: number, col: RGB): void => { const p = (q: number, y: number): P3 => (horiz ? [q, y, at] : [at, y, q]), f = horiz ? d > 0 : d < 0, [u, v] = f ? [a, b] : [b, a]; l.quad(p(u, y0), p(v, y0), p(v, y1), p(u, y1), [0, 0, 1, 0, 1, 1, 0, 1], [mul(col, 0.5), mul(col, 0.5), col, col]); }; face(inner, 0, cb, -dir, KERB_T); face(edge, WATER_Y - 0.5, cb, dir, [0.2, 0.2, 0.19]);
    bar(1.1, 0.08, 0.1); bar(0.62, 0.04, 0.04); bar(cb, 0.18, 0.4); for (let q = a + 1.5; q < b; q += 3) k.get('fino', '').box(horiz ? q : o, cb, horiz ? o : q, 0.07, 0.95, 0.07, STEEL);
  };
  if (s.a === 0) run(false, SHORE.x0, -1, R.z0, R.z1); if (s.a === NX - 1) run(false, SHORE.x1, 1, R.z0, R.z1); const x0 = s.a === 0 ? R.x0 + 10 : R.x0, x1 = s.a === NX - 1 ? R.x1 - 10 : R.x1; if (s.b === 0) run(true, SHORE.z0, -1, x0, x1); if (s.b === NZ - 1) run(true, SHORE.z1, 1, x0, x1);
}

/** Detalhe de uma quadra próxima, um prédio por fatia. */
export function* buildNear(k: Sink, b: Block): Generator<void> {
  for (const l of b.lots) { yield* buildLot(k, l, b.home); yield; }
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

/** Pontes ainda fechadas e a outra margem na névoa: cenário, sem colisão além da grade. */
export function buildAcross(k: Sink): void {
  const l = k.get('liso', ''), f = k.get('fachada', ''), light = k.get('luz', ''), m = k.get('marca', ''), r = new Random(SEED + 7), E = SHORE.x1, deck: RGB = [0.13, 0.135, 0.13];
  const bridge = (z: number, arches: boolean): void => {
    const y = (x: number): number => 0.2 + 13 * Math.min(1, Math.max(0, (x - E) / 120)) ** 0.85, end = E + 330, col: RGB = arches ? [0.24, 0.2, 0.16] : [0.1, 0.16, 0.17]; for (let x = E; x < end; x += 15) { const a = y(x), b = y(x + 15); for (const [o, w, h, c] of [[0, 14, 0.9, deck], [-7, 0.5, 1.9, col], [7, 0.5, 1.9, col]] as const) { const z0 = z + o - w / 2, z1 = z + o + w / 2, t = h - 0.9; l.quad([x, a + t, z1], [x + 15, b + t, z1], [x + 15, b + t, z0], [x, a + t, z0], [0, 0, 1, 0, 1, 1, 0, 1], c); for (const [q, d] of [[z1, 1], [z0, -1]] as const) { const A: P3 = [x, a + t - h, q], B: P3 = [x + 15, b + t - h, q], C: P3 = [x + 15, b + t, q], D: P3 = [x, a + t, q]; if (d > 0) l.quad(A, B, C, D, [0, 0, 1, 0, 1, 1, 0, 1], c); else l.quad(B, A, D, C, [0, 0, 1, 0, 1, 1, 0, 1], c); } } }
    if (arches) for (let i = 0; i < 4; i++) { const a = E + 45 + i * 74, R = 34; for (const o of [-7, 7]) for (let q = 0; q < 12; q++) { const p = (t: number): P3 => { const g = (t / 12) * Math.PI, x = a + R - Math.cos(g) * R; return [x, y(x) + Math.sin(g) * 21, z + o]; }; l.tube(p(q), p(q + 1), 0.75, 0.75, col, 5); const h = p(q + 0.5); if (q > 0 && q < 11) l.tube(h, [h[0], y(h[0]), h[2]], 0.13, 0.13, col, 3); } l.box(a - 3, WATER_Y - 1, z, 5, y(a) + 3, 17, [0.27, 0.25, 0.21]); }
    else for (const x of [E + 90, E + 250]) { for (const o of [-8, 8]) { l.box(x, WATER_Y - 1, z + o, 3.4, 70, 3, col); light.box(x, 69, z + o, 1, 1, 1, [1, 0.12, 0.05]); } for (const h of [26, 46, 62]) l.box(x, h, z, 2.2, 2.6, 16, col); for (const o of [-7.4, 7.4]) for (const s of [-1, 1]) for (let q = 1; q <= 5; q++) l.tube([x, 66 - q * 2, z + o], [x + s * q * 15, y(x + s * q * 15) + 1, z + o], 0.14, 0.14, col, 3); }
    // obra: bloqueio, placa e luzes
    const bx = E - 1.4; for (let i = -3; i <= 3; i++) l.box(bx, cb, z + i * 2.1, 0.5, 0.85, 2, [0.46, 0.45, 0.42]); for (const [h, c, w, t] of [[1.5, MARK.closed, 3.6, 1.15], [1.05, MARK.stripes, 6, 0.4]] as const) m.quad([bx - 0.3, h, z - w / 2], [bx - 0.3, h, z + w / 2], [bx - 0.3, h + t, z + w / 2], [bx - 0.3, h + t, z - w / 2], uvq(c), [1, 1, 1]); for (const o of [-2, 2]) { l.tube([bx - 0.2, cb, z + o], [bx - 0.2, 2.7, z + o], 0.05, 0.05, [0.5, 0.5, 0.48], 5); light.box(bx - 0.2, 2.7, z + o, 0.16, 0.2, 0.2, [1, 0.45, 0.08]); }
  };
  bridge(-221, false); bridge(322, true);
  for (const side of [-1, 1]) for (let z = -960; z < 960;) { const w = r.range(18, 46), h = side > 0 ? r.range(10, 34) : r.range(6, 20), x = side * (E + 300 + r.range(0, 30)), c: RGB = side > 0 ? [0.16, 0.1, 0.07] : [0.12, 0.12, 0.12], q = r.int(0, 7) / 8, a = x - side * 10, n = Math.round(w / 3) / 8, v = Math.round(h / 3.2) / 8; if (side > 0) f.quad([a, WATER_Y, z], [a, WATER_Y, z + w], [a, h, z + w], [a, h, z], [q, q, q + n, q, q + n, q + v, q, q + v], c); else f.quad([a, WATER_Y, z + w], [a, WATER_Y, z], [a, h, z], [a, h, z + w], [q, q, q + n, q, q + n, q + v, q, q + v], c); z += w + r.range(0, 9); }
}
export { onRoad, layout };
