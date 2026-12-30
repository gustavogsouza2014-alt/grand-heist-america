import { BufferAttribute, type BufferGeometry } from 'three';
import type { Blow, V3 } from './vehicle';
import { PAINTED } from './fuse';

const ease = (t: number): number => { const k = t < 0 ? 0 : t > 1 ? 1 : t; return k * k * (3 - 2 * k); };
/**
 * Empurrão que uma batida dá em cada ponto: forte onde pegou, sumindo para os lados e para dentro, com ondas de lata amassada.
 * Depende só da posição, então peças vizinhas se movem juntas e não abrem frestas. As ondas são rasas de propósito: fundas, a lata se atravessa e parece papel rasgado.
 * Roda milhares de vezes por batida, por isso não cria nenhum objeto.
 */
export class Push {
  readonly depth: number; readonly radius: number; private readonly face: number; private readonly reach: number; private readonly wave: number;
  /** Dois eixos no plano da batida e os trechos de contato já nesse plano: x, y, dx, dy, comprimento². */ private readonly e: number[]; private readonly seg: Float64Array;
  constructor(readonly b: Blow, crush: number) {
    this.depth = Math.min(0.32, 0.02 + (b.dv - 1) * 0.024) * crush; this.radius = Math.min(0.92, 0.32 + b.dv * 0.04) * (0.55 + 0.45 * crush); this.reach = 0.34 + this.depth * 2.4; this.wave = Math.min(0.017, this.depth * 0.13);
    const [x, y, z] = b.dir, P = b.points, u: V3 = Math.abs(y) < 0.8 ? [z, 0, -x] : [0, -z, y], l = Math.hypot(...u); this.face = Math.min(...P.map((p) => p[0] * x + p[1] * y + p[2] * z)); u[0] /= l; u[1] /= l; u[2] /= l; const v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]]; this.e = [...u, ...v]; const q = P.map((p) => [p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * v[0]! + p[1] * v[1]! + p[2] * v[2]!] as const), S: number[] = [];
    for (let i = 0; i < q.length; i++) for (let j = q.length > 1 ? i + 1 : i; j < q.length; j++) { const dx = q[j]![0] - q[i]![0], dy = q[j]![1] - q[i]![1]; S.push(q[i]![0], q[i]![1], dx, dy, dx * dx + dy * dy); } this.seg = new Float64Array(S);
  }
  /** Força da batida num ponto, de 0 a 1. */
  weight(x: number, y: number, z: number): number {
    const d = this.b.dir, t = x * d[0] + y * d[1] + z * d[2] - this.face; if (t > this.reach || t < -0.7) return 0; const e = this.e, S = this.seg, u = x * e[0]! + y * e[1]! + z * e[2]!, v = x * e[3]! + y * e[4]! + z * e[5]!; let m = this.radius * this.radius;
    for (let i = 0; i < S.length; i += 5) { let a = u - S[i]!, b = v - S[i + 1]!; const L = S[i + 4]!; if (L > 1e-6) { let k = (a * S[i + 2]! + b * S[i + 3]!) / L; k = k < 0 ? 0 : k > 1 ? 1 : k; a -= S[i + 2]! * k; b -= S[i + 3]! * k; } const r = a * a + b * b; if (r < m) m = r; }
    return m >= this.radius * this.radius ? 0 : (1 - ease(Math.sqrt(m) / this.radius)) * (1 - ease(t / this.reach));
  }
  /** Novo lugar de um ponto, em `o` a partir de `i`. */
  move(x: number, y: number, z: number, o: Float64Array, i: number): void {
    const w = this.weight(x, y, z); if (w <= 0) { o[i] = x; o[i + 1] = y; o[i + 2] = z; return; } const d = this.b.dir, W = this.wave * w, k = this.depth * w ** 0.8 + W * (Math.sin(x * 15 + y * 9) + 0.7 * Math.sin(y * 19 - z * 11 + 1.7)), u = W * 0.6 * Math.sin(y * 17 + x * 12), v = W * 0.6 * Math.sin(z * 16 + x * 13); o[i] = x + d[0] * k + d[2] * v; o[i + 1] = y + d[1] * k + u; o[i + 2] = z + d[2] * k + d[0] * v;
  }
}
/** Abaixo disso o ponto nem se mexe. */
const LEAST = 0.008;
/** Peças que não amassam: volante e carga. */
const RIGID = (code: number): boolean => code >= 12;
/** Malha que amassa. Perto da batida os triângulos grandes são divididos, para a lata dobrar e não só entortar. */
export class Shell {
  private readonly raw: { p: Float32Array; n: Float32Array; c: Uint16Array | null; f: Uint8Array; ix: Uint32Array }; private readonly home: Float32Array; private nV: number; private nI: number; private readonly capV: number; private readonly capI: number; private readonly maxPull: number; hits = 0;
  constructor(readonly geo: BufferGeometry, crush: number, readonly glass = false) {
    const A = (k: string): BufferAttribute => geo.getAttribute(k) as BufferAttribute, col = geo.hasAttribute('color') ? A('color') : null, ix = geo.index!; this.nV = A('position').count; this.nI = ix.count; this.capV = Math.ceil(this.nV * 1.3) + (glass ? 600 : 3000); this.capI = Math.ceil(this.nI * 1.25) + (glass ? 2400 : 13000); this.maxPull = 0.46 * crush;
    this.raw = { p: (A('position').array as Float32Array).slice(), n: (A('normal').array as Float32Array).slice(), c: col ? (col.array as Uint16Array).slice() : null, f: (A('finish').array as Uint8Array).slice(), ix: new Uint32Array(ix.array) };
    const grow = <T extends Float32Array | Uint16Array | Uint8Array | Uint32Array>(a: T, n: number): T => { const b = new (a.constructor as new (n: number) => T)(n); b.set(a as never); return b; };
    geo.setAttribute('position', new BufferAttribute(grow(this.raw.p, this.capV * 3), 3)); geo.setAttribute('normal', new BufferAttribute(grow(this.raw.n, this.capV * 3), 3)); if (this.raw.c) geo.setAttribute('color', new BufferAttribute(grow(this.raw.c, this.capV * 4), 4, true)); geo.setAttribute('finish', new BufferAttribute(grow(this.raw.f, this.capV * 4), 4, true)); geo.setIndex(new BufferAttribute(grow(this.raw.ix, this.capI), 1)); geo.setDrawRange(0, this.nI); this.home = grow(this.raw.p, this.capV * 3);
  }
  private a(k: string): Float32Array { return (this.geo.getAttribute(k) as BufferAttribute).array as Float32Array; }
  /** Amassa. Devolve quantos pontos se mexeram. */
  hit(f: Push): number {
    const n0 = this.nV, i0 = this.nI, p = this.a('position'), n = this.a('normal'), H = this.home, col = this.raw.c ? (this.a('color') as unknown as Uint16Array) : null, fin = this.a('finish') as unknown as Uint8Array, ix = this.geo.index!.array as Uint32Array, w = new Float32Array(this.capV); let any = 0;
    for (let i = 0; i < n0; i++) if (!RIGID(fin[i * 4 + 3]!)) { const k = f.weight(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!); if (k > 0) { w[i] = k; any++; } }
    // só os triângulos da região entram na divisão
    const L = 0.1, W = 0.05, half = (i: number, j: number): number => f.weight((p[i * 3]! + p[j * 3]!) / 2, (p[i * 3 + 1]! + p[j * 3 + 1]!) / 2, (p[i * 3 + 2]! + p[j * 3 + 2]!) / 2), long = (i: number, j: number): boolean => Math.abs(p[i * 3]! - p[j * 3]!) + Math.abs(p[i * 3 + 1]! - p[j * 3 + 1]!) + Math.abs(p[i * 3 + 2]! - p[j * 3 + 2]!) > 0.35;
    let list: number[] = []; for (let t = 0; t < i0; t += 3) { const A = ix[t]!, B = ix[t + 1]!, C = ix[t + 2]!; if (w[A]! > W || w[B]! > W || w[C]! > W || (long(A, B) && half(A, B) > W) || (long(B, C) && half(B, C) > W) || (long(C, A) && half(C, A) > W)) list.push(t); }
    if (!any && !list.length) return 0;
    // divide as arestas longas; a escolha depende só das pontas, então os dois lados de uma aresta concordam
    for (let pass = 0; pass < 4 && list.length; pass++) {
      const mid = new Map<number, number>(), next: number[] = [], cut = (i: number, j: number): number => {
        const a = i < j ? i : j, b = i < j ? j : i, a3 = a * 3, b3 = b * 3, x = p[a3]! - p[b3]!, y = p[a3 + 1]! - p[b3 + 1]!, z = p[a3 + 2]! - p[b3 + 2]!; if (x * x + y * y + z * z <= L * L || RIGID(fin[a * 4 + 3]!)) return -1; const q = half(a, b); if (q <= W && !(w[a]! > W && w[b]! > W)) return -1;
        const key = a * 1048576 + b, old = mid.get(key); if (old !== undefined) return old; const v = this.nV++, v3 = v * 3; w[v] = q; for (let k = 0; k < 3; k++) { p[v3 + k] = (p[a3 + k]! + p[b3 + k]!) / 2; n[v3 + k] = (n[a3 + k]! + n[b3 + k]!) / 2; H[v3 + k] = (H[a3 + k]! + H[b3 + k]!) / 2; } for (let k = 0; k < 4; k++) { if (col) col[v * 4 + k] = (col[a * 4 + k]! + col[b * 4 + k]!) / 2; fin[v * 4 + k] = k === 3 ? fin[a * 4 + 3]! : (fin[a * 4 + k]! + fin[b * 4 + k]!) / 2; } mid.set(key, v); return v;
      };
      // sem espaço para a passada inteira, para antes: meia passada abriria frestas
      if (this.nV + list.length * 1.6 > this.capV || this.nI + list.length * 9 > this.capI) break;
      const add = (a: number, b: number, c: number): void => { next.push(this.nI); ix[this.nI++] = a; ix[this.nI++] = b; ix[this.nI++] = c; };
      for (const t of list) {
        const A = ix[t]!, B = ix[t + 1]!, C = ix[t + 2]!, x = cut(A, B), y = cut(B, C), z = cut(C, A), k = (x >= 0 ? 1 : 0) | (y >= 0 ? 2 : 0) | (z >= 0 ? 4 : 0); if (!k) continue; next.push(t); if (t < i0) this.cutAt.push(t); const put = (a: number, b: number, c: number): void => { ix[t] = a; ix[t + 1] = b; ix[t + 2] = c; };
        if (k === 7) { put(x, y, z); add(A, x, z); add(x, B, y); add(z, y, C); } else if (k === 1) { put(A, x, C); add(x, B, C); } else if (k === 2) { put(A, B, y); add(A, y, C); } else if (k === 4) { put(A, B, z); add(z, B, C); } else if (k === 3) { put(x, B, y); add(A, x, y); add(A, y, C); } else if (k === 6) { put(z, y, C); add(A, B, y); add(A, y, z); } else { put(A, x, z); add(x, B, C); add(x, C, z); }
      }
      list = next;
    }
    this.span = [n0, i0]; this.cutAt.sort((x, y) => x - y); let moved = 0; const e = 0.012, o = this.tmp, scrape = 0.3 + Math.min(1, f.depth * 5);
    for (let i = 0; i < this.nV; i++) {
      const k = w[i]!; if (k < LEAST) continue; moved++; const i3 = i * 3, X = p[i3]!, Y = p[i3 + 1]!, Z = p[i3 + 2]!; f.move(X, Y, Z, o, 0); let l = Math.hypot(n[i3]!, n[i3 + 1]!, n[i3 + 2]!) || 1; const a = n[i3]! / l, b = n[i3 + 1]! / l, c = n[i3 + 2]! / l;
      if (k > 0.03) { // normal nova: move dois vizinhos imaginários e vê como o plano girou
        let tx = Math.abs(b) < 0.8 ? -c : 0, ty = Math.abs(b) < 0.8 ? 0 : c, tz = Math.abs(b) < 0.8 ? a : -b; l = Math.hypot(tx, ty, tz) || 1; tx *= e / l; ty *= e / l; tz *= e / l; const ux = b * tz - c * ty, uy = c * tx - a * tz, uz = a * ty - b * tx; f.move(X + tx, Y + ty, Z + tz, o, 3); f.move(X + ux, Y + uy, Z + uz, o, 6); const ax = o[3]! - o[0]!, ay = o[4]! - o[1]!, az = o[5]! - o[2]!, bx = o[6]! - o[0]!, by = o[7]! - o[1]!, bz = o[8]! - o[2]!, mx = ay * bz - az * by, my = az * bx - ax * bz, mz = ax * by - ay * bx; l = Math.hypot(mx, my, mz); if (l > 1e-9) { n[i3] = mx / l; n[i3 + 1] = my / l; n[i3 + 2] = mz / l; }
      }
      // várias batidas no mesmo lugar têm limite: a lata não some
      const dx = o[0]! - H[i3]!, dy = o[1]! - H[i3 + 1]!, dz = o[2]! - H[i3 + 2]!, d = Math.hypot(dx, dy, dz), s = d > this.maxPull ? this.maxPull / d : 1; p[i3] = H[i3]! + dx * s; p[i3 + 1] = H[i3 + 1]! + dy * s; p[i3 + 2] = H[i3 + 2]! + dz * s;
      // a tinta só some no miolo da batida; lanterna apaga e vidro trinca
      if (this.glass) fin[i * 4] = Math.min(255, fin[i * 4]! + Math.round(255 * Math.min(1, k * scrape))); else { const hurt = ease((k - 0.5) / 0.5) * scrape * 0.62; if (col && hurt > 0 && col[i * 4 + 3]! <= PAINTED) col[i * 4 + 3] = Math.max(0, col[i * 4 + 3]! - Math.round(PAINTED * hurt)); if (k * scrape > 0.45) fin[i * 4 + 3] = fin[i * 4 + 3]! - (fin[i * 4 + 3]! % 3); }
    }
    if (moved) { this.hits++; this.flush(w); } return moved;
  }
  private readonly tmp = new Float64Array(9);
  private span = [0, 0]; private readonly cutAt: number[] = [];
  /** Soma trechos ao envio que está esperando. Nunca apaga o que ainda não foi: duas batidas antes de desenhar perderiam a primeira. Sem trechos, vai tudo. */
  private queue(t: BufferAttribute, runs: [number, number][] | null): void { if (!runs || t.updateRanges.length + runs.length > 40) { t.clearUpdateRanges(); t.addUpdateRange(0, t.array.length); } else for (const [a, b] of runs) t.addUpdateRange(a, b - a); t.needsUpdate = true; }
  /** Manda à placa só os trechos que mudaram; sem `w`, tudo. */
  private flush(w?: Float32Array): void {
    const runs: [number, number][] = []; if (w) { let a = -1, last = -1; for (let i = 0; i < this.nV; i++) if (w[i]! >= LEAST || i >= this.span[0]!) { if (a >= 0 && i - last > 160) { runs.push([a, last + 1]); a = i; } else if (a < 0) a = i; last = i; } if (a >= 0) runs.push([a, last + 1]); }
    for (const k of ['position', 'normal', 'color', 'finish']) { if (!this.geo.hasAttribute(k)) continue; const t = this.geo.getAttribute(k) as BufferAttribute; this.queue(t, w ? runs.map(([a, b]) => [a * t.itemSize, b * t.itemSize]) : null); }
    const x = this.geo.index!, cuts: [number, number][] = []; if (w && this.cutAt.length) { let a = this.cutAt[0]!, last = a; for (const t of this.cutAt) { if (t - last > 600) { cuts.push([a, last + 3]); a = t; } last = t; } cuts.push([a, last + 3]); if (this.nI > this.span[1]!) cuts.push([this.span[1]!, this.nI]); } this.cutAt.length = 0; if (!w || cuts.length) this.queue(x, w ? cuts : null); this.geo.setDrawRange(0, this.nI);
  }
  /** Lataria nova. */
  repair(): void { if (!this.hits) return; const r = this.raw; this.a('position').set(r.p); this.a('normal').set(r.n); if (r.c) (this.a('color') as unknown as Uint16Array).set(r.c); (this.a('finish') as unknown as Uint8Array).set(r.f); (this.geo.index!.array as Uint32Array).set(r.ix); this.home.set(r.p); this.nV = r.p.length / 3; this.nI = r.ix.length; this.hits = 0; this.flush(); }
  /** Para os testes: tamanho atual e maior deslocamento. */
  get state(): { vertices: number; indices: number; pull: number } { const p = this.a('position'); let m = 0; for (let i = 0; i < this.nV; i++) m = Math.max(m, Math.hypot(p[i * 3]! - this.home[i * 3]!, p[i * 3 + 1]! - this.home[i * 3 + 1]!, p[i * 3 + 2]! - this.home[i * 3 + 2]!)); return { vertices: this.nV, indices: this.nI, pull: m }; }
}
