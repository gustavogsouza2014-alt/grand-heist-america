import type { Random } from '../core/random';
import { Face, pickWindow, type Bucket, type Sink } from './buildings';
import type { RGB } from './mesher';
import type { V3 } from './link';
import type { BoxCollider } from '../physics/physics';
import { signCell } from './letters';

const DIRS = { S: [-1, 1, 1, 1, 0, 1], N: [1, -1, -1, -1, 0, -1], W: [-1, -1, -1, 1, -1, 0], E: [1, 1, 1, -1, 1, 0] } as const;
export type Side = keyof typeof DIRS;
/** Desenha em medidas próprias de uma construção: origem no centro do piso, frente para +z, com giro livre. */
export class Frame {
  readonly c: number; readonly s: number;
  constructor(readonly k: Sink, readonly x: number, readonly y: number, readonly z: number, readonly yaw: number) { this.c = Math.cos(yaw); this.s = Math.sin(yaw); }
  p(x: number, y: number, z: number): V3 { return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c]; }
  box(b: Bucket, x: number, y: number, z: number, w: number, h: number, d: number, col: RGB, yaw = 0, tile = 1, bottom = false): void { const p = this.p(x, y, z); this.k.get(b, '').box(p[0], p[1], p[2], w, h, d, col, this.yaw + yaw, tile, bottom); }
  quad(b: Bucket, a: V3, c: V3, d: V3, e: V3, uv: readonly number[], col: RGB | readonly RGB[]): void { this.k.get(b, '').quad(this.p(...a), this.p(...c), this.p(...d), this.p(...e), uv, col); }
  tube(b: Bucket, a: V3, c: V3, r0: number, r1: number, col: RGB, n = 6): void { this.k.get(b, '').tube(this.p(...a), this.p(...c), r0, r1, col, n); }
  /** Uma das quatro paredes de uma caixa w × d centrada em (x, z). */
  face(side: Side, w: number, d: number, x = 0, z = 0, y = 0): Face { const [a, b, e, f, nx, nz] = DIRS[side], A = this.p(x + (a * w) / 2, 0, z + (b * d) / 2), B = this.p(x + (e * w) / 2, 0, z + (f * d) / 2); return new Face(A[0], A[2], B[0], B[2], nx * this.c + nz * this.s, -nx * this.s + nz * this.c, this.y + y); }
  /** Telhado de duas águas com a cumeeira ao longo de x, com beiral e os triângulos das pontas. */
  gable(b: Bucket, wall: Bucket, x: number, y: number, z: number, w: number, d: number, rise: number, over: number, col: RGB, end: RGB, tile = 2): void {
    const X = w / 2 + over, Z = d / 2 + over, e = (rise * over) / (d / 2), sl = Math.hypot(d / 2 + over, rise + e), q = (a: number, sg: number): V3 => [x + a, y - e, z + sg * Z], R = (a: number): V3 => [x + a, y + rise, z], uv = [0, 0, (2 * X) / tile, 0, (2 * X) / tile, sl / tile, 0, sl / tile], low: RGB = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
    this.quad(b, q(-X, 1), q(X, 1), R(X), R(-X), uv, [low, low, col, col]); this.quad(b, q(X, -1), q(-X, -1), R(-X), R(X), uv, [low, low, col, col]); this.quad('liso', q(X, 1), q(-X, 1), R(-X), R(X), uv, [0.05, 0.045, 0.04]); this.quad('liso', q(-X, -1), q(X, -1), R(X), R(-X), uv, [0.05, 0.045, 0.04]);
    for (const s of [-1, 1]) { const A: V3 = [x + (s * w) / 2, y, z + (s * d) / 2], B: V3 = [x + (s * w) / 2, y, z - (s * d) / 2], T: V3 = [x + (s * w) / 2, y + rise, z]; this.quad(wall, A, B, T, T, [0, 0, d / tile, 0, d / 2 / tile, rise / tile, d / 2 / tile, rise / tile], end); }
  }
  /** Placa com letras. `w` é a largura; a altura segue a proporção. */
  sign(text: string, x: number, y: number, z: number, w: number, yaw = 0, both = false): void { const c = signCell(text), h = w / 8, a = Math.cos(yaw), b = Math.sin(yaw), P = (i: number, j: number, o: number): V3 => [x + (i * w * a) / 2 + b * o, y + j * h, z - (i * w * b) / 2 + a * o]; for (const f of both ? [1, -1] : [1]) this.quad('letra', P(-f, 0, f * 0.05), P(f, 0, f * 0.05), P(f, 1, f * 0.05), P(-f, 1, f * 0.05), c, [1, 1, 1]); }
  solid(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0): BoxCollider { const p = this.p(x, y + h / 2, z); return { x: p[0], y: p[1], z: p[2], hx: w / 2, hy: h / 2, hz: d / 2, yaw: this.yaw + yaw }; }
}
/** Janela simples com moldura, numa parede de casa. */
export function sash(k: Sink, f: Face, s: number, y: number, w: number, h: number, r: Random, trim: RGB, lit = 0.35, frame = true): void { f.pane(k.get('janela', ''), s - w / 2, s + w / 2, y, y + h, 0.025, ...pickWindow(r, false, lit)); if (!frame) return; const m = k.get('fino', ''), t = 0.09; f.slab(m, s - w / 2 - t, s + w / 2 + t, y - t, y, 0, 0.07, trim); f.slab(m, s - w / 2 - t, s + w / 2 + t, y + h, y + h + t, 0, 0.06, trim); f.slab(m, s - w / 2 - t, s - w / 2, y, y + h, 0, 0.05, trim); f.slab(m, s + w / 2, s + w / 2 + t, y, y + h, 0, 0.05, trim); }
