import { hasH, hasV, X, Z } from './city';
export type Point = [number, number];
type Node = [number, number];
const key = (i: number, j: number): number => j * X.length + i, at = (n: Node): Point => [X[n[0]]!.c, Z[n[1]]!.c];
const links = ([i, j]: Node): Node[] => [...(hasV(i, j) ? [[i, j + 1] as Node] : []), ...(hasV(i, j - 1) ? [[i, j - 1] as Node] : []), ...(hasH(i, j) ? [[i + 1, j] as Node] : []), ...(hasH(i - 1, j) ? [[i - 1, j] as Node] : [])];
export interface Foot { p: Point; ends: Node[]; d: number }
/** Ponto de rua mais próximo e as esquinas que ele alcança. */
export function toStreet(x: number, z: number): Foot {
  let best: Foot = { p: [0, 0], ends: [], d: Infinity }; const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)), test = (px: number, pz: number, ends: Node[]): void => { const d = Math.hypot(px - x, pz - z); if (d < best.d) best = { p: [px, pz], ends, d }; };
  for (let i = 0; i < X.length; i++) for (let j = 0; j < Z.length; j++) { if (hasV(i, j)) test(X[i]!.c, clamp(z, Z[j]!.c, Z[j + 1]!.c), [[i, j], [i, j + 1]]); if (hasH(i, j)) test(clamp(x, X[i]!.c, X[i + 1]!.c), Z[j]!.c, [[i, j], [i + 1, j]]); }
  return best;
}
const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const length = (l: Point[]): number => l.slice(1).reduce((s, p, i) => s + dist(l[i]!, p), 0);
/** Menor caminho pelas ruas, de um ponto a outro. */
export function findRoute(from: Point, to: Point): Point[] {
  const a = toStreet(...from), b = toStreet(...to), same = a.ends.every((n, k) => key(...n) === key(...b.ends[k]!)); if (same) return tidy([a.p, b.p]);
  const cost = new Map<number, number>(), prev = new Map<number, Node | null>(), open: { n: Node; c: number }[] = []; for (const n of a.ends) { const c = dist(a.p, at(n)); cost.set(key(...n), c); prev.set(key(...n), null); open.push({ n, c }); } const done = new Set<number>(); let end: Node | null = null, total = Infinity;
  while (open.length) { let m = 0; open.forEach((q, i) => { if (q.c < open[m]!.c) m = i; }); const { n, c } = open.splice(m, 1)[0]!, k = key(...n); if (c >= total) break; if (done.has(k)) continue; done.add(k); if (b.ends.some((e) => key(...e) === k)) { const t = c + dist(at(n), b.p); if (t < total) { total = t; end = n; } } for (const q of links(n)) { const nc = c + dist(at(n), at(q)), qk = key(...q); if (nc < (cost.get(qk) ?? Infinity)) { cost.set(qk, nc); prev.set(qk, n); open.push({ n: q, c: nc }); } } }
  const path: Point[] = [b.p]; for (let n: Node | null | undefined = end; n; n = prev.get(key(...n))) path.unshift(at(n)); path.unshift(a.p); return tidy(path);
}
/** Tira pontos repetidos e os que ficam no meio de uma reta. */
function tidy(l: Point[]): Point[] { const p = l.filter((q, i) => i === 0 || dist(q, l[i - 1]!) > 0.5); return p.filter((q, i) => { const a = p[i - 1], b = p[i + 1]; return !a || !b || Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 0.01 || (q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1]) < 0; }); }
/** Distância que falta e trecho restante a partir de onde o jogador está. */
export function follow(route: Point[], x: number, z: number): { rest: Point[]; off: number; left: number } {
  let off = Infinity, k = 0, best: Point = route[0]!; for (let i = 0; i < route.length - 1; i++) { const a = route[i]!, b = route[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), p: Point = [a[0] + dx * t, a[1] + dz * t], d = dist(p, [x, z]); if (d < off) { off = d; k = i; best = p; } }
  const rest: Point[] = [best, ...route.slice(k + 1)]; return { rest, off, left: length(rest) };
}
/** Caminho na faixa da direita, com curvas suaves, para o carro automático. */
export function lanePath(nodes: readonly Node[]): Point[] {
  const out: Point[] = [], P = nodes.map(at); const lane = (k: number): { d: Point; o: Point } => { const a = P[k]!, b = P[k + 1]!, L = dist(a, b), d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], w = d[0] ? Z[nodes[k]![1]]!.w : X[nodes[k]![0]]!.w, o = w > 12 ? 3.1 : 1.4; return { d, o: [-d[1] * o, d[0] * o] }; };
  for (let k = 0; k < P.length - 1; k++) {
    const { d, o } = lane(k), a = P[k]!, b = P[k + 1]!, L = dist(a, b), on = (t: number): Point => [a[0] + d[0] * t + o[0], a[1] + d[1] * t + o[1]]; if (k === 0) out.push(on(0)); for (let t = 20; t < L - 16; t += 12) out.push(on(t)); if (k === P.length - 2) { out.push(on(L)); break; }
    const n = lane(k + 1), turn = Math.abs(d[0] * n.d[1] - d[1] * n.d[0]) > 0.5; if (!turn) { out.push(on(L)); continue; } const s = on(L - 13), e: Point = [b[0] + n.d[0] * 13 + n.o[0], b[1] + n.d[1] * 13 + n.o[1]], c: Point = d[0] ? [e[0], s[1]] : [s[0], e[1]]; for (const t of [0, 0.25, 0.5, 0.75, 1]) out.push([s[0] * (1 - t) ** 2 + 2 * c[0] * t * (1 - t) + e[0] * t * t, s[1] * (1 - t) ** 2 + 2 * c[1] * t * (1 - t) + e[1] * t * t]);
  } return out;
}
