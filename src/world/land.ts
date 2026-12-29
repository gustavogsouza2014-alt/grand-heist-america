import type RAPIER from '@dimforge/rapier3d-compat';
import { Random } from '../core/random';
import type { Physics } from '../physics/physics';
import type { Sink } from './buildings';
import { hash } from './grid';
import { grow, wildlife } from './interior';
import { partNear, partShell, partSolids } from './kit';
import { nearLink } from './link';
import type { Mesher, RGB } from './mesher';
import { CELLS, landY, patch, relief, STEP, ways, type Chunk } from './terrain';

/** Pinheiro de longe: tronco e cinco saias de galhos. De perto entram mais saias por cima. */
function pine(m: Mesher, x: number, y: number, z: number, turn: number, near: boolean): void {
  const q = Math.abs(Math.sin(turn * 7.7)), H = 7.5 + q * 7, R = 1.7 + Math.abs(Math.cos(turn * 3.1)) * 1.1, tone = 0.8 + Math.abs(Math.sin(turn * 5.3)) * 0.45, low: RGB = [0.05 * tone, 0.078 * tone, 0.038 * tone], top: RGB = [0.018 * tone, 0.03 * tone, 0.018 * tone]; if (!near) m.tube([x, y - 0.3, z], [x, y + H * 0.5, z], 0.2, 0.1, [0.06, 0.045, 0.034], 4);
  const n = near ? 9 : 5; for (let i = 0; i < n; i++) { const t = near ? (i + 0.35) / n : i / n, a = y + 1.3 + (H - 1.3) * t * 0.93, r = R * (1 - t) ** 0.85 + 0.22; m.skirt(x, a - (near ? 0.12 : 0), a + (H - 1.3) * (near ? 0.17 : 0.3), z, r * (near ? 1.05 : 1), near ? 0.5 : 0.3, near ? 9 : 5, turn + i * 1.3, low, top); }
}
const GRASS: RGB = [0.62, 0.6, 0.34], DRY: RGB = [0.86, 0.72, 0.42], MUD: RGB = [0.5, 0.42, 0.3], ROCK: RGB = [0.62, 0.6, 0.56], mix = (a: RGB, b: RGB, t: number): RGB => { const k = Math.min(1, Math.max(0, t)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
/** Relevo, mata e construções vistas de longe. */
export function* buildChunk(k: Sink, c: Chunk): Generator<void> {
  yield* relief(c); const n = CELLS + 1, y = c.y!, g = c.g; k.get('terra', '').sheet(n, n, (i, j) => { const q = j * n + i, x = c.rect.x0 + i * STEP, z = c.rect.z0 + j * STEP, sx = g[q * 2]!, sz = g[q * 2 + 1]!, L = Math.hypot(sx, 1, sz), p = patch(x, z), h = y[q]!; let col = mix(GRASS, DRY, 0.45 + p * 0.9); col = mix(col, ROCK, (Math.hypot(sx, sz) - 0.42) * 3); col = mix(col, MUD, (0.6 - h) * 0.9); const v = 0.36 + patch(z * 1.7, x * 1.7) * 0.07; return [x, h, z, -sx / L, 1 / L, -sz / L, x / 7, -z / 7, [col[0] * v, col[1] * v, col[2] * v]]; }); yield;
  const f = yield* grow(c), m = k.get('mata', ''); for (let i = 0; i < f.pines.length; i++) { const p = f.pines[i]!; pine(m, p.x, p.y, p.z, p.yaw, false); if (i % 40 === 39) yield; } yield; for (const p of c.parts) { partShell(k, p); yield; }
}
/** De perto: capim, galhos finos, janelas e varandas. */
export function* buildChunkNear(k: Sink, c: Chunk): Generator<void> {
  for (const p of c.parts) { partNear(k, p); yield; } const f = yield* grow(c), m = k.get('mata', ''); for (let i = 0; i < f.pines.length; i++) { const p = f.pines[i]!; pine(m, p.x, p.y, p.z, p.yaw, true); if (i % 20 === 19) yield; }
  const r = new Random(hash(c.rect.x0, c.rect.z0, 77)), list = ways.filter((w) => w.rect.x0 - 9 < c.rect.x1 && w.rect.x1 + 9 > c.rect.x0 && w.rect.z0 - 9 < c.rect.z1 && w.rect.z1 + 9 > c.rect.z0), blades = k.get('capim', ''); for (let i = 0; i < 3000; i++) { if (i % 150 === 149) yield; const x = r.range(c.rect.x0, c.rect.x1), z = r.range(c.rect.z0, c.rect.z1), h = r.range(0.22, 0.62), a = r.range(0, 6.28), w = r.range(0.18, 0.42), y = landY(x, z)!; if (y < 0.3 || patch(x * 2, z * 2) < -0.25 || list.some((l) => (nearLink(l, x, z, 12)?.d ?? 99) < l.w / 2 + 2.6) || c.parts.some((p) => Math.abs(p.x - x) < p.w * 0.72 && Math.abs(p.z - z) < p.w * 0.72 && p.w > 4)) continue; const t = r.range(0.7, 1.25), lo: RGB = [0.1 * t, 0.092 * t, 0.045 * t], hi: RGB = [0.3 * t, 0.26 * t, 0.13 * t]; for (let q = 0; q < 5; q++) { const g = a + q * 1.26, ox = Math.cos(g) * w * 0.5, oz = Math.sin(g) * w * 0.5, bx = -Math.sin(g) * 0.022, bz = Math.cos(g) * 0.022, H = h * (0.7 + ((q * 37) % 10) * 0.05); blades.leaf([x + ox * 0.4 - bx, y - 0.04, z + oz * 0.4 - bz], [x + ox * 0.4 + bx, y - 0.04, z + oz * 0.4 + bz], [x + ox * 2.1, y + H, z + oz * 2.1], lo, hi); } }
}
export function chunkFloor(c: Chunk): { v: Float32Array; ix: Uint32Array } { const g = relief(c); while (!g.next().done); const n = CELLS + 1, v = new Float32Array(n * n * 3), ix = new Uint32Array(CELLS * CELLS * 6); let q = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; v[k * 3] = c.rect.x0 + i * STEP; v[k * 3 + 1] = c.y![k]!; v[k * 3 + 2] = c.rect.z0 + j * STEP; if (i < CELLS && j < CELLS) { ix[q++] = k; ix[q++] = k + n + 1; ix[q++] = k + 1; ix[q++] = k; ix[q++] = k + n; ix[q++] = k + n + 1; } } return { v, ix }; }
export function collideChunk(p: Physics, c: Chunk): RAPIER.Collider[] { const f = chunkFloor(c), w = wildlife(c); return [p.mesh(f.v, f.ix, 0.9), ...c.parts.flatMap(partSolids).map((b) => p.box(b)), ...w.pines.map((s) => p.post(s.x, s.y, s.z, 0.22, 5)), ...w.trees.map((s) => p.post(s.x, s.y, s.z, 0.17, 4))]; }
