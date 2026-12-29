import { grids } from './atlas';
import { X, Z } from './city';
import { links } from './crossings';
import type { Gate, Grid } from './grid';
import type { V3 } from './link';
export type Point = [number, number];
/** Trecho entre dois encontros de ruas: a linha do eixo, a altura e a largura. */
interface Edge { a: number; b: number; pts: V3[]; len: number; w: number }
const nodes: Point[] = [], edges: Edge[] = [], out: number[][] = []; const add = (x: number, z: number): number => { nodes.push([x, z]); out.push([]); return nodes.length - 1; };
const join = (a: number, b: number, pts: V3[], w: number): void => { let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![2] - pts[i - 1]![2]); edges.push({ a, b, pts, len, w }); out[a]!.push(edges.length - 1); out[b]!.push(edges.length - 1); };
const corner = new Map<Grid, number[][]>();
for (const g of grids) { const n = g.X.map((x) => g.Z.map((z) => add(x.c, z.c))); corner.set(g, n); g.X.forEach((x, i) => g.Z.forEach((z, j) => { if (g.hasV(i, j)) join(n[i]![j]!, n[i]![j + 1]!, [[x.c, 0, z.c], [x.c, 0, g.Z[j + 1]!.c]], x.w); if (g.hasH(i, j)) join(n[i]![j]!, n[i + 1]![j]!, [[x.c, 0, z.c], [g.X[i + 1]!.c, 0, z.c]], z.w); })); }
/** Cruzamento da malha onde sai a via que termina em (x, z), se houver. */
function gateOf(x: number, z: number): { n: number; p: V3 } | null { for (const g of grids) for (const q of g.gates as Gate[]) { const v = q.side === 'N' || q.side === 'S', i = v ? g.nearestX(q.at) : q.side === 'W' ? 0 : g.X.length - 1, j = v ? (q.side === 'N' ? 0 : g.Z.length - 1) : g.nearestZ(q.at), s = g.shore, gx = v ? q.at : q.side === 'W' ? s.x0 : s.x1, gz = v ? (q.side === 'N' ? s.z0 : s.z1) : q.at; if (Math.hypot(gx - x, gz - z) < 3) return { n: corner.get(g)![i]![j]!, p: [g.X[i]!.c, 0, g.Z[j]!.c] }; } return null; }
{ const loose: { n: number; x: number; z: number }[] = [], end = (p: V3): { n: number; p: V3 | null } => { const g = gateOf(p[0], p[2]); if (g) return g; const had = loose.find((q) => Math.hypot(q.x - p[0], q.z - p[2]) < 2); if (had) return { n: had.n, p: null }; const n = add(p[0], p[2]); loose.push({ n, x: p[0], z: p[2] }); return { n, p: null }; }; for (const l of links) { const a = end(l.pts[0]!), b = end(l.pts.at(-1)!); join(a.n, b.n, [...(a.p ? [a.p] : []), ...l.pts, ...(b.p ? [b.p] : [])], l.w); } }

export interface Foot { p: Point; y: number; d: number; /** Direção da via. */ yaw: number; e: number; /** Distância até o começo do trecho. */ s: number; w: number }
/** Ponto de rua mais próximo de um lugar qualquer do mundo. */
export function toStreet(x: number, z: number): Foot {
  const best: Foot = { p: [0, 0], y: 0, d: Infinity, yaw: 0, e: 0, s: 0, w: 11 }; edges.forEach((q, e) => { let s = 0; for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1]!, b = q.pts[i]!, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (L * L))), px = a[0] + dx * t, pz = a[2] + dz * t, d = Math.hypot(px - x, pz - z); if (d < best.d) { best.p = [px, pz]; best.y = a[1] + (b[1] - a[1]) * t; best.d = d; best.yaw = Math.atan2(dx, dz); best.e = e; best.s = s + L * t; best.w = q.w; } s += L; } }); return best;
}
const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const length = (l: Point[]): number => l.slice(1).reduce((s, p, i) => s + dist(l[i]!, p), 0);
/** Parte do trecho entre as distâncias s0 e s1, na ordem pedida. */
function cut(e: Edge, s0: number, s1: number): Point[] { const at = (s: number): Point => { let k = 0; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1]!, b = e.pts[i]!, L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (s <= k + L || i === e.pts.length - 1) { const t = Math.min(1, Math.max(0, (s - k) / L)); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; } k += L; } return [e.pts[0]![0], e.pts[0]![2]]; }, lo = Math.min(s0, s1), hi = Math.max(s0, s1), mid: Point[] = []; let k = 0; for (let i = 1; i < e.pts.length - 1; i++) { k += Math.hypot(e.pts[i]![0] - e.pts[i - 1]![0], e.pts[i]![2] - e.pts[i - 1]![2]); if (k > lo + 0.1 && k < hi - 0.1) mid.push([e.pts[i]![0], e.pts[i]![2]]); } const l = [at(lo), ...mid, at(hi)]; return s0 <= s1 ? l : l.reverse(); }
/** Menor caminho pelas ruas, pontes e estradas, de um ponto a outro. */
export function findRoute(from: Point, to: Point): Point[] {
  const a = toStreet(...from), b = toStreet(...to); if (a.e === b.e) return tidy(cut(edges[a.e]!, a.s, b.s));
  const cost = new Map<number, number>(), prev = new Map<number, { n: number; e: number } | null>(), open: { n: number; c: number }[] = [], A = edges[a.e]!, B = edges[b.e]!, push = (n: number, c: number, p: { n: number; e: number } | null): void => { if (c >= (cost.get(n) ?? Infinity)) return; cost.set(n, c); prev.set(n, p); open.push({ n, c }); }; push(A.a, a.s, null); push(A.b, A.len - a.s, null); const done = new Set<number>(); let end = -1, total = Infinity;
  while (open.length) { let m = 0; for (let i = 1; i < open.length; i++) if (open[i]!.c < open[m]!.c) m = i; const { n, c } = open.splice(m, 1)[0]!; if (c >= total) break; if (done.has(n)) continue; done.add(n); for (const [q, s] of [[B.a, b.s], [B.b, B.len - b.s]] as const) if (q === n && c + s < total) { total = c + s; end = n; } for (const e of out[n]!) { const E = edges[e]!; push(E.a === n ? E.b : E.a, c + E.len, { n, e }); } }
  if (end < 0) return [a.p, b.p]; let path: Point[] = cut(B, B.a === end && !(B.b === end && b.s > B.len / 2) ? 0 : B.len, b.s), n = end; for (let p = prev.get(n); p; p = prev.get(n)) { const E = edges[p.e]!; path = [...(E.a === p.n ? cut(E, 0, E.len) : cut(E, E.len, 0)), ...path]; n = p.n; } path = [...cut(A, a.s, A.a === n ? 0 : A.len), ...path]; return tidy(path);
}
/** Tira pontos repetidos e os que ficam no meio de uma reta. */
function tidy(l: Point[]): Point[] { const p = l.filter((q, i) => i === 0 || dist(q, l[i - 1]!) > 0.5); return p.filter((q, i) => { const a = p[i - 1], b = p[i + 1]; return !a || !b || Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 0.01 || (q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1]) < 0; }); }
/** Distância que falta e trecho restante a partir de onde o jogador está. */
export function follow(route: Point[], x: number, z: number): { rest: Point[]; off: number; left: number } {
  let off = Infinity, k = 0, best: Point = route[0]!; for (let i = 0; i < route.length - 1; i++) { const a = route[i]!, b = route[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), p: Point = [a[0] + dx * t, a[1] + dz * t], d = dist(p, [x, z]); if (d < off) { off = d; k = i; best = p; } }
  const rest: Point[] = [best, ...route.slice(k + 1)]; return { rest, off, left: length(rest) };
}
type Node = [number, number];
/** Caminho na faixa da direita, com curvas suaves, para o carro automático. Cruzamentos de Manhattan. */
export function lanePath(list: readonly Node[]): Point[] {
  const res: Point[] = [], P = list.map((n): Point => [X[n[0]]!.c, Z[n[1]]!.c]); const lane = (k: number): { d: Point; o: Point } => { const a = P[k]!, b = P[k + 1]!, L = dist(a, b), d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], w = d[0] ? Z[list[k]![1]]!.w : X[list[k]![0]]!.w, o = w > 12 ? 3.1 : 1.4; return { d, o: [-d[1] * o, d[0] * o] }; };
  for (let k = 0; k < P.length - 1; k++) {
    const { d, o } = lane(k), a = P[k]!, b = P[k + 1]!, L = dist(a, b), on = (t: number): Point => [a[0] + d[0] * t + o[0], a[1] + d[1] * t + o[1]]; if (k === 0) res.push(on(0)); for (let t = 20; t < L - 16; t += 12) res.push(on(t)); if (k === P.length - 2) { res.push(on(L)); break; }
    const n = lane(k + 1), turn = Math.abs(d[0] * n.d[1] - d[1] * n.d[0]) > 0.5; if (!turn) { res.push(on(L)); continue; } const s = on(L - 13), e: Point = [b[0] + n.d[0] * 13 + n.o[0], b[1] + n.d[1] * 13 + n.o[1]], c: Point = d[0] ? [e[0], s[1]] : [s[0], e[1]]; for (const t of [0, 0.25, 0.5, 0.75, 1]) res.push([s[0] * (1 - t) ** 2 + 2 * c[0] * t * (1 - t) + e[0] * t * t, s[1] * (1 - t) ** 2 + 2 * c[1] * t * (1 - t) + e[1] * t * t]);
  } return res;
}
/** Faixa da direita de uma rota qualquer, com as esquinas arredondadas. Serve às viagens automáticas entre regiões. */
export function rideLane(route: Point[]): Point[] {
  const P = route, seg = P.slice(1).map((b, i) => { const a = P[i]!, L = dist(a, b), d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], w = toStreet((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).w, o = w > 12 ? 3.1 : w < 9 ? w * 0.22 : 1.4; return { a, b, L, d, o: [-d[1] * o, d[0] * o] as Point }; }), res: Point[] = [];
  seg.forEach((s, k) => { const n = seg[k + 1], p = seg[k - 1], bend = (u: typeof s, v: typeof s): boolean => Math.abs(u.d[0] * v.d[1] - u.d[1] * v.d[0]) > 0.5, r0 = p && bend(p, s) ? 13 : 0, r1 = n && bend(s, n) ? 13 : 0, on = (t: number): Point => [s.a[0] + s.d[0] * t + s.o[0], s.a[1] + s.d[1] * t + s.o[1]], m = Math.max(1, Math.round((s.L - r0 - r1) / 12)); for (let i = r0 || !k ? 0 : 1; i <= m; i++) res.push(on(r0 + ((s.L - r0 - r1) * i) / m)); if (n && r1) { const q = on(s.L - 13), e: Point = [n.a[0] + n.d[0] * 13 + n.o[0], n.a[1] + n.d[1] * 13 + n.o[1]], u = ((e[0] - q[0]) * n.d[1] - (e[1] - q[1]) * n.d[0]) / (s.d[0] * n.d[1] - s.d[1] * n.d[0]), c: Point = [q[0] + s.d[0] * u, q[1] + s.d[1] * u]; for (const t of [0.25, 0.5, 0.75]) res.push([q[0] * (1 - t) ** 2 + 2 * c[0] * t * (1 - t) + e[0] * t * t, q[1] * (1 - t) ** 2 + 2 * c[1] * t * (1 - t) + e[1] * t * t]); } }); return res;
}
