import FastNoiseLite from 'fastnoise-lite';
import { SEED, type Part } from './grid';
import type { Rect } from './layout';
import { curve, makeLink, nearLink, type Link, type LinkStyle, type V3 } from './link';

/** O interior: morros de verdade a oeste do rio, com as estradas cavadas no relevo. */
export const LAND: Rect = { x0: -1960, x1: -808, z0: -1010, z1: 142 };
export const CHUNK = 144, STEP = 6, CELLS = CHUNK / STEP;
const noise = (seed: number, f: number, oct: number): ((x: number, z: number) => number) => { const n = new FastNoiseLite(seed); n.SetNoiseType('OpenSimplex2'); n.SetFrequency(f); if (oct > 1) { n.SetFractalType('FBm'); n.SetFractalOctaves(oct); } return (x, z) => n.GetNoise(x, z); };
const hills = noise(SEED, 0.0021, 4), broad = noise(SEED + 1, 0.0009, 2); export const patch = noise(SEED + 2, 0.011, 2), woods = noise(SEED + 3, 0.0042, 2);
/** Represa: um vale fundo o bastante para o nível da água aparecer. */
export const LAKE = { x: -1185, z: -470 };
const S = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Relevo antes das estradas: sobe para as bordas do mapa e desce até a água a leste e ao sul. */
export function wild(x: number, z: number): number {
  const edge = Math.max(1 - S(0, 230, x - LAND.x0), 1 - S(0, 210, z - LAND.z0)), y = 9 + broad(x, z) * 9 + hills(x, z) * 11 + edge * (34 + hills(x * 2, z * 2) * 16) - 15 * (1 - S(18, 118, Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.8)));
  const port = S(10, 190, LAND.z1 - z), west = S(-1470, -1425, x), flat = x > -1470 ? y * port : y * S(26, 150, LAND.z1 - z) - 7 * (1 - S(8, 70, LAND.z1 - z)) * (1 - west); return flat * S(4, 90, LAND.x1 - 14 - x) - 8 * (1 - S(6, 34, LAND.x1 - x)) * (z > 96 ? 0 : 1);
}
const calm = (x: number, z: number): number => { let s = 0, n = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { s += wild(x + i * 22, z + j * 22); n++; } return s / n; };

/** Encontros das estradas. O do porto e o da ponte têm altura fixa. */
export const CROSSING: Record<string, V3> = {}; const knot = (id: string, x: number, z: number, y = calm(x, z)): void => { CROSSING[id] = [x, y, z]; };
knot('porto', -1130, 142, 0); knot('ponte', -838, -625, 5); knot('trevo', -1116, -150); knot('represa', -958, -470); knot('alder', -1345, -330); knot('moinho', -1560, -520); knot('hale', -1790, -800); knot('fazenda', -1735, -190); knot('mirante', -1180, -640);
interface Way { id: string; name: string; style: LinkStyle; w: number; a: string; b: string; via: [number, number][] }
const WAYS: Way[] = [
  { id: 'r31s', name: 'Rodovia 31', style: 'rodovia', w: 12, a: 'porto', b: 'trevo', via: [[-1130, 100], [-1150, -20]] }, { id: 'r31c', name: 'Rodovia 31', style: 'rodovia', w: 12, a: 'trevo', b: 'represa', via: [[-1052, -270], [-1010, -380]] }, { id: 'r31n', name: 'Rodovia 31', style: 'rodovia', w: 12, a: 'represa', b: 'ponte', via: [[-930, -560], [-890, -615]] },
  { id: 'alder', name: 'Estrada de Alder', style: 'estrada', w: 8.4, a: 'trevo', b: 'alder', via: [[-1190, -190], [-1262, -300]] }, { id: 'moinho', name: 'Estrada do Moinho', style: 'estrada', w: 8.4, a: 'alder', b: 'moinho', via: [[-1432, -360], [-1490, -470]] },
  { id: 'represa', name: 'Estrada da Represa', style: 'estrada', w: 8.4, a: 'alder', b: 'mirante', via: [[-1332, -430], [-1270, -560]] }, { id: 'mirante', name: 'Estrada da Represa', style: 'estrada', w: 8.4, a: 'mirante', b: 'represa', via: [[-1100, -630], [-1040, -520]] },
  { id: 'hale', name: 'Caminho Fechado', style: 'terra', w: 7, a: 'moinho', b: 'hale', via: [[-1610, -630], [-1700, -690]] }, { id: 'fazenda', name: 'Caminho das Fazendas', style: 'terra', w: 7, a: 'moinho', b: 'fazenda', via: [[-1660, -460], [-1750, -340]] }, { id: 'baixada', name: 'Caminho das Fazendas', style: 'terra', w: 7, a: 'fazenda', b: 'trevo', via: [[-1640, -80], [-1440, -90], [-1270, -60]] },
];
/** Altura da estrada: o relevo suavizado, sem rampa acima de `max`. Os primeiros 8 m de cada ponta são planos, para o cruzamento não ter degrau. */
function level(p: [number, number][], y0: number, y1: number, max = 0.075): V3[] {
  const n = p.length, raw = p.map(([x, z]) => calm(x, z)); let y = raw.map((_, i) => { let s = 0, w = 0; for (let k = -11; k <= 11; k++) { const j = i + k; if (j < 0 || j >= n) continue; const g = Math.exp(-(k * k) / 50); s += raw[j]! * g; w += g; } return s / w; });
  y = y.map((v, i) => { const a = Math.min(1, i / 12), b = Math.min(1, (n - 1 - i) / 12), s = (t: number): number => t * t * (3 - 2 * t); return y0 * (1 - s(a)) + (y1 * (1 - s(b)) + v * s(b)) * s(a); }); const d = Math.hypot(p[1]![0] - p[0]![0], p[1]![1] - p[0]![1]), E = Math.ceil(8 / d) + 1, pin = (i: number): boolean => i < E || i >= n - E; for (let i = 0; i < E; i++) { y[i] = y0; y[n - 1 - i] = y1; }
  for (let r = 0; r < 400; r++) { let moved = 0; for (let i = 1; i < n; i++) { const e = y[i]! - y[i - 1]!, over = Math.abs(e) - max * d; const A = pin(i - 1), B = pin(i); if (over <= 0 || (A && B)) continue; const k = (Math.sign(e) * over) / 2; if (!A) y[i - 1]! += B ? k * 2 : k; if (!B) y[i]! -= A ? k * 2 : k; moved = Math.max(moved, over); } if (moved < 0.002) break; }
  for (let r = 0; r < 3; r++) for (let i = 1; i < n - 1; i++) if (!pin(i)) y[i] = (y[i - 1]! + y[i]! * 2 + y[i + 1]!) / 4; return p.map(([x, z], i) => [x, y[i]!, z]);
}
export const ways: (Link & { a: string; b: string })[] = WAYS.map((w) => { const A = CROSSING[w.a]!, B = CROSSING[w.b]!; return { ...makeLink(w.id, w.name, w.style, w.w, 'interior', level(curve([[A[0], A[2]], ...w.via, [B[0], B[2]]]), A[1], B[1])), a: w.a, b: w.b }; });
/** Terrenos planos para casas, celeiros e o posto. */
export interface Pad { x: number; z: number; r: number; y: number }
export const pads: Pad[] = []; export const pad = (x: number, z: number, r: number): number => { let y = calm(x, z), near = 1e9; for (const w of ways) { const n = nearLink(w, x, z, r + 40); if (n && n.d < near) { near = n.d; const k = S(0, 45, n.d - r - w.w / 2); y = n.y * (1 - k) + y * k; } } pads.push({ x, z, r, y }); return y; };
/** Altura com estradas e terrenos. `list` e `flats` já filtrados deixam a conta rápida. */
function raw(x: number, z: number, list: readonly Link[], flats: readonly Pad[]): number {
  let sum = 0, w = 0, top = 0, floor = Infinity; const add = (d: number, y: number, fade: number): void => { const t = 1 - S(0, fade, d), k = t / (1.0005 - t); if (t <= 0) return; if (t > 0.999) floor = Math.min(floor, y); sum += y * k; w += k; top = Math.max(top, t); };
  for (const l of list) { const n = nearLink(l, x, z, 58); if (n) add(n.d - l.w / 2 - 9, n.y - 0.34, 40); } for (const p of flats) add(Math.hypot(p.x - x, p.z - z) - p.r - 5, p.y - 0.02, 34); const y = wild(x, z); return floor < Infinity ? floor : w ? y * (1 - top) + (sum / w) * top : y;
}
export interface Chunk { id: string; i: number; j: number; rect: Rect; y: Float32Array | null; /** Inclinação em x e em z de cada ponto. */ g: Float32Array; parts: Part[] }
const N = Math.round((LAND.x1 - LAND.x0) / CHUNK), M = Math.round((LAND.z1 - LAND.z0) / CHUNK);
export const chunks: Chunk[] = Array.from({ length: N * M }, (_, n) => { const i = n % N, j = Math.floor(n / N), x0 = LAND.x0 + i * CHUNK, z0 = LAND.z0 + j * CHUNK; return { id: `t${i}-${j}`, i, j, rect: { x0, x1: x0 + CHUNK, z0, z1: z0 + CHUNK }, y: null, g: new Float32Array(0), parts: [] }; });
/** Alturas do pedaço, calculadas uma vez. Cada `yield` é uma pausa possível entre quadros. */
export function* relief(c: Chunk): Generator<void, Float32Array> {
  if (c.y) return c.y; const n = CELLS + 1, e = n + 2, big = new Float32Array(e * e), m = 62, R = c.rect, near = (r: Rect): boolean => r.x0 - m < R.x1 && r.x1 + m > R.x0 && r.z0 - m < R.z1 && r.z1 + m > R.z0, list = ways.filter((w) => near(w.rect)), flats = pads.filter((p) => near({ x0: p.x - p.r, x1: p.x + p.r, z0: p.z - p.r, z1: p.z + p.r }));
  for (let j = 0; j < e; j++) { for (let i = 0; i < e; i++) big[j * e + i] = raw(R.x0 + (i - 1) * STEP, R.z0 + (j - 1) * STEP, list, flats); if (j % 3 === 2) yield; }
  const y = new Float32Array(n * n), g = new Float32Array(n * n * 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j + 1) * e + i + 1, k = j * n + i; y[k] = big[q]!; g[k * 2] = (big[q + 1]! - big[q - 1]!) / (2 * STEP); g[k * 2 + 1] = (big[q + e]! - big[q - e]!) / (2 * STEP); } c.g = g; c.y = y; return y;
}
export const chunkAt = (x: number, z: number): Chunk | null => { const i = Math.floor((x - LAND.x0) / CHUNK), j = Math.floor((z - LAND.z0) / CHUNK); return i < 0 || j < 0 || i >= N || j >= M ? null : chunks[j * N + i]!; };
/** Altura do chão batido, igual à da malha desenhada. */
export function landY(x: number, z: number): number | null {
  const c = chunkAt(x, z); if (!c) return null; if (!c.y) { const g = relief(c); while (!g.next().done); } const y = c.y!, n = CELLS + 1, u = (x - c.rect.x0) / STEP, v = (z - c.rect.z0) / STEP, i = Math.min(CELLS - 1, Math.floor(u)), j = Math.min(CELLS - 1, Math.floor(v)), a = u - i, b = v - j, A = y[j * n + i]!, B = y[j * n + i + 1]!, C = y[(j + 1) * n + i + 1]!, D = y[(j + 1) * n + i]!;
  return a > b ? A + (B - A) * a + (C - B) * b : A + (C - D) * a + (D - A) * b;
}
/** Inclinação aproximada, de 0 (plano) para cima. */
export const steep = (x: number, z: number): number => Math.hypot((landY(x + 3, z) ?? 0) - (landY(x - 3, z) ?? 0), (landY(x, z + 3) ?? 0) - (landY(x, z - 3) ?? 0)) / 6;
