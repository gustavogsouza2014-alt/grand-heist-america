import { BufferAttribute, BufferGeometry } from 'three';
export type RGB = readonly [number, number, number];
type V3 = readonly [number, number, number];
/** Junta milhares de faces em uma malha só: menos chamadas de desenho. */
export class Mesher {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private ix: number[] = []; count = 0;
  constructor(private readonly alpha = false) {}
  /** a, b, c, d em sentido anti-horário visto de fora. Cores: uma ou uma por canto. */
  quad(a: V3, b: V3, c: V3, d: V3, uv: readonly number[], col: RGB | readonly RGB[], al: readonly number[] = [1, 1, 1, 1]): void {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let nx = e1[1]! * e2[2]! - e1[2]! * e2[1]!, ny = e1[2]! * e2[0]! - e1[0]! * e2[2]!, nz = e1[0]! * e2[1]! - e1[1]! * e2[0]!; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const many = Array.isArray(col[0]), k = this.count, vs = [a, b, c, d];
    for (let i = 0; i < 4; i++) { this.p.push(...vs[i]!); this.n.push(nx, ny, nz); this.u.push(uv[i * 2]!, uv[i * 2 + 1]!); const q = (many ? (col as readonly RGB[])[i]! : col) as RGB; this.c.push(q[0], q[1], q[2]); if (this.alpha) this.c.push(al[i]!); }
    this.ix.push(k, k + 1, k + 2, k, k + 2, k + 3); this.count += 4;
  }
  /** Caixa girada em torno de y, com base em (x, y, z). */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: RGB, yaw = 0, tile = 1, bottom = false): void {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (i: number, j: number, k: number): V3 => { const X = (i * w) / 2, Z = (k * d) / 2; return [x + X * c + Z * s, y + j * h, z - X * s + Z * c]; };
    const W = w / tile, H = h / tile, D = d / tile, dk: RGB = [col[0] * 0.72, col[1] * 0.72, col[2] * 0.72];
    this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), [0, 0, W, 0, W, H, 0, H], [dk, dk, col, col]); this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), [0, 0, W, 0, W, H, 0, H], [dk, dk, col, col]);
    this.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), [0, 0, D, 0, D, H, 0, H], [dk, dk, col, col]); this.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), [0, 0, D, 0, D, H, 0, H], [dk, dk, col, col]);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 0, W, 0, W, D, 0, D], col); if (bottom) this.quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), [0, 0, W, 0, W, D, 0, D], dk);
  }
  /** Tubo entre dois pontos. */
  tube(a: V3, b: V3, r0: number, r1: number, col: RGB, n = 6): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1, t = d.map((v) => v / l) as [number, number, number];
    const up: V3 = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let ux = t[1] * up[2] - t[2] * up[1], uy = t[2] * up[0] - t[0] * up[2], uz = t[0] * up[1] - t[1] * up[0]; const m = Math.hypot(ux, uy, uz); ux /= m; uy /= m; uz /= m;
    const vx = t[1] * uz - t[2] * uy, vy = t[2] * ux - t[0] * uz, vz = t[0] * uy - t[1] * ux, k = this.count;
    for (let i = 0; i <= n; i++) { const g = (i / n) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), x = ux * c + vx * s, y = uy * c + vy * s, z = uz * c + vz * s;
      for (const [q, r, v] of [[a, r0, 0], [b, r1, 1]] as const) { this.p.push(q[0] + x * r, q[1] + y * r, q[2] + z * r); this.n.push(x, y, z); this.u.push(i / n, v * l); this.c.push(...col); if (this.alpha) this.c.push(1); }
      if (i < n) { const j = k + i * 2; this.ix.push(j, j + 2, j + 1, j + 2, j + 3, j + 1); } }
    this.count += (n + 1) * 2;
  }
  /** Tampa redonda, vista de cima ou, com `under`, de baixo. */
  disc(x: number, y: number, z: number, r: number, col: RGB, n = 10, under = false): void { const up = under ? -1 : 1, k = this.count; this.p.push(x, y, z); this.n.push(0, up, 0); this.u.push(0.5, 0.5); this.c.push(...col); if (this.alpha) this.c.push(1); for (let i = 0; i <= n; i++) { const g = (i / n) * Math.PI * 2; this.p.push(x + Math.cos(g) * r, y, z + Math.sin(g) * r); this.n.push(0, up, 0); this.u.push(0.5 + Math.cos(g) / 2, 0.5 + Math.sin(g) / 2); this.c.push(...col); if (this.alpha) this.c.push(1); if (i < n) this.ix.push(k, k + (under ? 1 : 2) + i, k + (under ? 2 : 1) + i); } this.count += n + 2; }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), f = (a: number[], size: number) => new BufferAttribute(new Float32Array(a), size);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.n, (v) => Math.round(v * 127)), 3, true)); g.setAttribute('uv', f(this.u, 2));
    g.setAttribute('color', new BufferAttribute(Uint8Array.from(this.c, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), this.alpha ? 4 : 3, true));
    g.setIndex(new BufferAttribute(this.count > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
