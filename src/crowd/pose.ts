import type { Bank, Clip, Person } from './bank';

/** Corpo em movimento: mistura o gesto novo com o anterior e devolve as matrizes dos ossos. Sem Three.js. */
export class Pose {
  private clip: Clip; private t = 0; private was: Clip | null = null; private wasT = 0; private mix = 1; private fade = 0.25; private rate = 1; private readonly q: Float32Array; private readonly p: Float32Array; private turn = 0; private nod = 0; private readonly h = new Float32Array(3); /** Para onde a cabeça olha, em relação ao corpo. */ look = 0; pitch = 0; name = 'parado';
  constructor(private readonly bank: Bank, public body: Person) { this.clip = bank.clip('parado'); this.q = new Float32Array(bank.n * 4); this.p = new Float32Array(bank.n * 3); }
  /** Troca de gesto. `at`: ponto de partida, de 0 a 1. */
  play(name: string, fade = 0.25, at = 0, rate = 1): void { this.rate = rate; if (name === this.name) return; this.was = this.clip; this.wasT = this.t; this.name = name; this.clip = this.bank.clip(name); this.t = at * ((this.clip.quadros - 1) / this.bank.fps); this.mix = fade > 0 ? 0 : 1; this.fade = Math.max(0.001, fade); if (fade <= 0) this.was = null; }
  /** Recoloca no começo, sem transição: para quem acabou de aparecer. */
  reset(body: Person, name: string, at: number): void { this.body = body; this.name = ''; this.play(name, 0, at); this.look = this.turn = this.pitch = this.nod = 0; }
  /** Passos por segundo combinando com a velocidade do corpo. */
  pace(speed: number): void { const c = this.clip; this.rate = c.passo > 0.1 ? Math.min(1.9, Math.max(0.55, speed / (c.passo * this.body.pernas))) : 1; }
  /** Tempo que falta para um gesto único acabar. */
  get left(): number { return this.clip.repete ? Infinity : this.rate < 0 ? this.t : (this.clip.quadros - 1) / this.bank.fps - this.t; }
  step(dt: number): void {
    const end = (c: Clip): number => (c.quadros - 1) / this.bank.fps, go = (c: Clip, t: number): number => { const e = end(c), v = t + dt * this.rate; return c.repete ? ((v % e) + e) % e : Math.min(e, Math.max(0, v)); }; this.t = go(this.clip, this.t); if (this.was) { this.wasT = go(this.was, this.wasT); this.mix += dt / this.fade; if (this.mix >= 1) { this.mix = 1; this.was = null; } } const k = 1 - Math.exp(-7 * dt); this.turn += (Math.max(-1.1, Math.min(1.1, this.look)) - this.turn) * k; this.nod += (this.pitch - this.nod) * k;
  }
  /** Escreve 3 linhas de matriz por osso a partir de `at`. */
  write(out: Float32Array, at: number): void {
    const { bank: B, q, p } = this, n = B.n, J = this.body.juntas, m = this.mix * this.mix * (3 - 2 * this.mix); this.read(this.clip, this.t, 1, true); if (this.was) this.read(this.was, this.wasT, 1 - m, false);
    if (Math.abs(this.turn) > 0.01 || Math.abs(this.nod) > 0.01) for (const [b, k] of [[B.neck, 0.4], [B.head, 1]] as const) { const y = (this.turn * k) / 2, x = (this.nod * k) / 2, a = Math.sin(y), b0 = Math.cos(y), c = Math.sin(x), d = Math.cos(x), i = b * 4, qx = q[i]!, qy = q[i + 1]!, qz = q[i + 2]!, qw = q[i + 3]!, rx = b0 * c, ry = a * d, rz = -a * c, rw = b0 * d; q[i] = rw * qx + rx * qw + ry * qz - rz * qy; q[i + 1] = rw * qy - rx * qz + ry * qw + rz * qx; q[i + 2] = rw * qz + rx * qy - ry * qx + rz * qw; q[i + 3] = rw * qw - rx * qx - ry * qy - rz * qz; }
    for (let b = 0; b < n; b++) {
      const i = b * 4, x = q[i]!, y = q[i + 1]!, z = q[i + 2]!, w = q[i + 3]!, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1), X = x * l, Y = y * l, Z = z * l, W = w * l, j = J[b]!, f = B.parent[b]!;
      if (f >= 0) { const o = at + f * 12, jf = J[f]!, dx = j[0] - jf[0], dy = j[1] - jf[1], dz = j[2] - jf[2]; p[b * 3] = p[f * 3]! + out[o]! * dx + out[o + 1]! * dy + out[o + 2]! * dz; p[b * 3 + 1] = p[f * 3 + 1]! + out[o + 4]! * dx + out[o + 5]! * dy + out[o + 6]! * dz; p[b * 3 + 2] = p[f * 3 + 2]! + out[o + 8]! * dx + out[o + 9]! * dy + out[o + 10]! * dz; }
      else { const k = this.body.pernas; p[b * 3] = j[0] + this.h[0]! * k; p[b * 3 + 1] = j[1] + this.h[1]! * k; p[b * 3 + 2] = j[2] + this.h[2]! * k; }
      const e = at + b * 12, r0 = 1 - 2 * (Y * Y + Z * Z), r1 = 2 * (X * Y - Z * W), r2 = 2 * (X * Z + Y * W), r3 = 2 * (X * Y + Z * W), r4 = 1 - 2 * (X * X + Z * Z), r5 = 2 * (Y * Z - X * W), r6 = 2 * (X * Z - Y * W), r7 = 2 * (Y * Z + X * W), r8 = 1 - 2 * (X * X + Y * Y), px = p[b * 3]!, py = p[b * 3 + 1]!, pz = p[b * 3 + 2]!;
      out[e] = r0; out[e + 1] = r1; out[e + 2] = r2; out[e + 3] = px - (r0 * j[0] + r1 * j[1] + r2 * j[2]); out[e + 4] = r3; out[e + 5] = r4; out[e + 6] = r5; out[e + 7] = py - (r3 * j[0] + r4 * j[1] + r5 * j[2]); out[e + 8] = r6; out[e + 9] = r7; out[e + 10] = r8; out[e + 11] = pz - (r6 * j[0] + r7 * j[1] + r8 * j[2]);
    }
  }
  /** Lê um gesto no tempo pedido, misturando dois quadros; soma ao que já estava com o peso dado. */
  private read(c: Clip, t: number, k: number, first: boolean): void {
    const B = this.bank, n = B.n, f = Math.min(c.quadros - 1.001, Math.max(0, t * B.fps)), i = Math.floor(f), a = f - i, A = (c.linha + i) * n * 4, C = A + n * 4, q = this.q, src = B.q, ha = (c.linha + i) * 3; if (first) for (let x = 0; x < 3; x++) this.h[x] = B.hip[ha + x]! * (1 - a) + B.hip[ha + 3 + x]! * a; else for (let x = 0; x < 3; x++) this.h[x] = this.h[x]! * (1 - k) + (B.hip[ha + x]! * (1 - a) + B.hip[ha + 3 + x]! * a) * k;
    for (let b = 0; b < n * 4; b += 4) { let d = src[A + b]! * src[C + b]! + src[A + b + 1]! * src[C + b + 1]! + src[A + b + 2]! * src[C + b + 2]! + src[A + b + 3]! * src[C + b + 3]!; const s = d < 0 ? -a : a, x = src[A + b]! * (1 - a) + src[C + b]! * s, y = src[A + b + 1]! * (1 - a) + src[C + b + 1]! * s, z = src[A + b + 2]! * (1 - a) + src[C + b + 2]! * s, w = src[A + b + 3]! * (1 - a) + src[C + b + 3]! * s; if (first) { q[b] = x; q[b + 1] = y; q[b + 2] = z; q[b + 3] = w; continue; } d = x * q[b]! + y * q[b + 1]! + z * q[b + 2]! + w * q[b + 3]!; const g = d < 0 ? -k : k; q[b] = q[b]! * (1 - k) + x * g; q[b + 1] = q[b + 1]! * (1 - k) + y * g; q[b + 2] = q[b + 2]! * (1 - k) + z * g; q[b + 3] = q[b + 3]! * (1 - k) + w * g; }
  }
}
