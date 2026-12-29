import type { Rect } from './layout';
import type { RegionId } from './grid';
export type V3 = [number, number, number];
/** pensil: Ponte do Meridiano. arcos: Ponte dos Arcos. baixa: canal. trelica: ponte de Alder. tunel. rodovia e estrada: asfalto. terra: chão batido. */
export type LinkStyle = 'pensil' | 'arcos' | 'baixa' | 'trelica' | 'tunel' | 'rodovia' | 'estrada' | 'terra';
/** Via que não segue a malha: uma linha de pontos com altura própria. */
export interface Link { id: string; name: string; style: LinkStyle; w: number; pts: V3[]; /** Distância desde o início, em cada ponto. */ at: number[]; length: number; rect: Rect; region: RegionId }
export const walled = (l: Link): boolean => ['pensil', 'arcos', 'baixa', 'trelica', 'tunel'].includes(l.style);
export function makeLink(id: string, name: string, style: LinkStyle, w: number, region: RegionId, pts: V3[]): Link { const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![2] - pts[i - 1]![2])); const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[2]), m = w / 2 + 2; return { id, name, style, w, region, pts, at, length: at.at(-1)!, rect: { x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m } }; }
/** Ponto mais próximo no eixo da via: distância lateral, altura, posição ao longo e direção. */
export interface Near { d: number; y: number; s: number; i: number; x: number; z: number; dx: number; dz: number; side: number }
export function nearLink(l: Link, x: number, z: number, max = Infinity): Near | null {
  if (max < Infinity && (x < l.rect.x0 - max || x > l.rect.x1 + max || z < l.rect.z0 - max || z > l.rect.z1 + max)) return null; let best: Near | null = null, d2 = max * max;
  for (let i = 0; i < l.pts.length - 1; i++) { const a = l.pts[i]!, b = l.pts[i + 1]!, dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / L2)), px = a[0] + dx * t, pz = a[2] + dz * t, q = (px - x) ** 2 + (pz - z) ** 2; if (q >= d2) continue; d2 = q; const L = Math.sqrt(L2); best = { d: Math.sqrt(q), y: a[1] + (b[1] - a[1]) * t, s: l.at[i]! + L * t, i, x: px, z: pz, dx: dx / L, dz: dz / L, side: (x - px) * -dz + (z - pz) * dx > 0 ? 1 : -1 }; }
  return best;
}
/** Ponto e direção a `s` metros do início. */
export function pointAt(l: Link, s: number): { p: V3; dx: number; dz: number } { let i = 0; while (i < l.at.length - 2 && l.at[i + 1]! < s) i++; const a = l.pts[i]!, b = l.pts[i + 1]!, L = l.at[i + 1]! - l.at[i]!, t = Math.min(1, Math.max(0, (s - l.at[i]!) / L)); return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dx: (b[0] - a[0]) / L, dz: (b[2] - a[2]) / L }; }
/** Reta com altura dada pela posição, de 0 a 1. */
export function straight(a: [number, number], b: [number, number], step: number, y: (s: number, L: number) => number): V3[] { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / step); return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, y((L * i) / n, L), a[1] + ((b[1] - a[1]) * i) / n]); }
/** Curva suave que passa pelos pontos dados. */
export function curve(c: [number, number][], step = 9): [number, number][] {
  const out: [number, number][] = [], g = (i: number): [number, number] => (i < 0 ? [2 * c[0]![0] - c[1]![0], 2 * c[0]![1] - c[1]![1]] : i >= c.length ? [2 * c.at(-1)![0] - c.at(-2)![0], 2 * c.at(-1)![1] - c.at(-2)![1]] : c[i]!);
  for (let i = 0; i < c.length - 1; i++) { const [p, a, b, q] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = 24; for (let k = 0; k < n; k++) { const t = k / n, f = (u: number): number => 0.5 * (2 * a[u]! + (b[u]! - p[u]!) * t + (2 * p[u]! - 5 * a[u]! + 4 * b[u]! - q[u]!) * t * t + (3 * a[u]! - p[u]! - 3 * b[u]! + q[u]!) * t ** 3); out.push([f(0), f(1)]); } } out.push(c.at(-1)!);
  // passo uniforme
  const at = [0]; for (let i = 1; i < out.length; i++) at.push(at[i - 1]! + Math.hypot(out[i]![0] - out[i - 1]![0], out[i]![1] - out[i - 1]![1])); const L = at.at(-1)!, n = Math.max(2, Math.round(L / step)), even: [number, number][] = []; let i = 0; for (let k = 0; k <= n; k++) { const s = (L * k) / n; while (i < at.length - 2 && at[i + 1]! < s) i++; const t = (s - at[i]!) / (at[i + 1]! - at[i]!); even.push([out[i]![0] + (out[i + 1]![0] - out[i]![0]) * t, out[i]![1] + (out[i + 1]![1] - out[i]![1]) * t]); } return even;
}
