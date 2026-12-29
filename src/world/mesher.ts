import { BufferAttribute, BufferGeometry } from 'three';
export type RGB = readonly [number, number, number];
type V3 = readonly [number, number, number];
/** Junta milhares de faces em uma malha só: menos chamadas de desenho. */
export class Mesher {
  private cap = 256; private icap = 512; private p = new Float32Array(768); private n = new Int8Array(768); private u = new Float32Array(512); private c: Uint8Array; private ix = new Uint32Array(512); private tris = 0; count = 0; private readonly cs: number;
  constructor(private readonly alpha = false) { this.cs = alpha ? 4 : 3; this.c = new Uint8Array(256 * this.cs); }
  /** Garante espaço para mais `v` pontos e `i` índices. Escreve direto no formato final: montar a malha vira só uma cópia. */
  private room(v: number, i: number): void {
    if (this.count + v > this.cap) { while (this.count + v > this.cap) this.cap *= 2; const g = <T extends Float32Array | Int8Array | Uint8Array>(o: T, n: T): T => { n.set(o as never); return n; }; this.p = g(this.p, new Float32Array(this.cap * 3)); this.n = g(this.n, new Int8Array(this.cap * 3)); this.u = g(this.u, new Float32Array(this.cap * 2)); this.c = g(this.c, new Uint8Array(this.cap * this.cs)); }
    if (this.tris + i > this.icap) { while (this.tris + i > this.icap) this.icap *= 2; const n = new Uint32Array(this.icap); n.set(this.ix); this.ix = n; }
  }
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, col: RGB, al: number): void {
    const k = this.count++, a = k * 3, c = k * this.cs, q = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 255 : Math.round(t * 255)); this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.n[a] = Math.round(nx * 127); this.n[a + 1] = Math.round(ny * 127); this.n[a + 2] = Math.round(nz * 127); this.u[k * 2] = u; this.u[k * 2 + 1] = v; this.c[c] = q(col[0]); this.c[c + 1] = q(col[1]); this.c[c + 2] = q(col[2]); if (this.alpha) this.c[c + 3] = q(al);
  }
  private tri(a: number, b: number, c: number): void { this.ix[this.tris++] = a; this.ix[this.tris++] = b; this.ix[this.tris++] = c; }
  /** a, b, c, d em sentido anti-horário visto de fora. Cores: uma ou uma por canto. */
  quad(a: V3, b: V3, c: V3, d: V3, uv: readonly number[], col: RGB | readonly RGB[], al: readonly number[] = [1, 1, 1, 1]): void {
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = d[0] - a[0], by = d[1] - a[1], bz = d[2] - a[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; this.room(4, 6);
    const many = Array.isArray(col[0]), k = this.count; for (let i = 0; i < 4; i++) { const v = i === 0 ? a : i === 1 ? b : i === 2 ? c : d; this.vert(v[0], v[1], v[2], nx, ny, nz, uv[i * 2]!, uv[i * 2 + 1]!, many ? (col as readonly RGB[])[i]! : (col as RGB), al[i]!); }
    this.tri(k, k + 1, k + 2); this.tri(k, k + 2, k + 3);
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
    const vx = t[1] * uz - t[2] * uy, vy = t[2] * ux - t[0] * uz, vz = t[0] * uy - t[1] * ux, k = this.count; this.room((n + 1) * 2, n * 6);
    for (let i = 0; i <= n; i++) { const g = (i / n) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), x = ux * c + vx * s, y = uy * c + vy * s, z = uz * c + vz * s;
      for (const [q, r, v] of [[a, r0, 0], [b, r1, 1]] as const) this.vert(q[0] + x * r, q[1] + y * r, q[2] + z * r, x, y, z, i / n, v * l, col, 1);
      if (i < n) { const j = k + i * 2; this.tri(j, j + 2, j + 1); this.tri(j + 2, j + 3, j + 1); } }
  }
  /** Folha contínua de nx × nz pontos com normais próprias: o relevo. `f` devolve posição, normal, uv e cor. A diagonal vai de (i, j) a (i+1, j+1). */
  sheet(nx: number, nz: number, f: (i: number, j: number) => readonly [number, number, number, number, number, number, number, number, RGB]): void { const k = this.count; this.room(nx * nz, (nx - 1) * (nz - 1) * 6); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = f(i, j); this.vert(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], 1); } for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = k + j * nx + i, b = a + 1, d = a + nx, c = d + 1; this.tri(a, c, b); this.tri(a, d, c); } }
  /** Saia de galhos: cone de borda irregular, claro embaixo e escuro junto ao tronco. */
  skirt(x: number, y0: number, y1: number, z: number, r: number, jag: number, n: number, turn: number, low: RGB, top: RGB): void { const k = this.count; this.room(n * 2 + 1, n * 6); this.vert(x, y1, z, 0, 1, 0, 0, 0, top, 1); for (let i = 0; i < n * 2; i++) { const a = turn + (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r * (1 - jag) : r, c = Math.cos(a), s = Math.sin(a); this.vert(x + c * q, y0 + (i % 2 ? r * 0.16 : 0), z + s * q, c * 0.86, 0.5, s * 0.86, 0, 0, low, 1); } for (let i = 0; i < n * 2; i++) this.tri(k, k + 1 + ((i + 1) % (n * 2)), k + 1 + i); }
  /** Folha de capim: um triângulo, com luz de cima. */
  leaf(a: V3, b: V3, c: V3, low: RGB, top: RGB): void { const k = this.count; this.room(3, 3); this.vert(a[0], a[1], a[2], 0, 1, 0, 0, 0, low, 1); this.vert(b[0], b[1], b[2], 0, 1, 0, 1, 0, low, 1); this.vert(c[0], c[1], c[2], 0, 1, 0, 0.5, 1, top, 1); this.tri(k, k + 1, k + 2); }
  /** Tampa redonda, vista de cima ou, com `under`, de baixo. */
  disc(x: number, y: number, z: number, r: number, col: RGB, n = 10, under = false): void { const up = under ? -1 : 1, k = this.count; this.room(n + 2, n * 3); this.vert(x, y, z, 0, up, 0, 0.5, 0.5, col, 1); for (let i = 0; i <= n; i++) { const g = (i / n) * Math.PI * 2; this.vert(x + Math.cos(g) * r, y, z + Math.sin(g) * r, 0, up, 0, 0.5 + Math.cos(g) / 2, 0.5 + Math.sin(g) / 2, col, 1); if (i < n) this.tri(k, k + (under ? 1 : 2) + i, k + (under ? 2 : 1) + i); } }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), v = this.count, ix = this.ix.subarray(0, this.tris); g.setAttribute('position', new BufferAttribute(this.p.slice(0, v * 3), 3)); g.setAttribute('normal', new BufferAttribute(this.n.slice(0, v * 3), 3, true)); g.setAttribute('uv', new BufferAttribute(this.u.slice(0, v * 2), 2)); g.setAttribute('color', new BufferAttribute(this.c.slice(0, v * this.cs), this.cs, true)); g.setIndex(new BufferAttribute(v > 65535 ? ix.slice() : new Uint16Array(ix), 1)); g.computeBoundingSphere(); return g;
  }
}
