import { clamp, wrap } from '../core/math';
import type { Random } from '../core/random';
import type { Grid } from '../world/grid';
import type { Mover } from './folk';
import { light, type Axis } from './signals';

/** Tipo de veículo que circula. Medidas a partir da origem do modelo, em metros. */
export interface Model { id: string; w: number; front: number; rear: number; mass: number; /** Peso no sorteio; caminhões só andam nas avenidas. */ chance: number; big?: boolean; colors: string[] }
/** Trecho com mão: sai do cruzamento (i, j) na direção (di, dj). */
export interface Seg { i: number; j: number; di: number; dj: number }
export interface Path { pts: [number, number][]; acc: number[]; len: number }
export type Drive = 'anda' | 'batido' | 'parado';
export interface Car {
  slot: number; id: number; kind: number; color: string; seg: Seg; next: Seg; path: Path; turning: boolean; s: number; v: number; a: number; /** Desvio lateral dentro da rua; positivo à direita. */ lat: number; aim: number; x: number; z: number; yaw: number; vx: number; vz: number; spin: number; state: Drive; t: number; /** Já tem a vez no cruzamento. */ go: boolean; gap: number; lead: number; /** Quem está na frente. */ who: Mover | null; stuck: number; honk: number; /** Buzinando agora. */ horn: number; temper: number; brake: boolean; off: { x: number; z: number; yaw: number }; d: number; fade: number; gone: boolean; swerve: number; wait: number; hits: number; /** Viatura: não segue a faixa, quem dirige é a patrulha. */ guest: boolean; siren: boolean;
}
export interface Honk { car: Car; why: 'fila' | 'jogador' | 'desvio' | 'batida' }
export interface Road { x: number; z: number; time: number; seen: (x: number, z: number) => boolean; /** Rua à vista do jogador, sem prédio no meio. */ open?: (x: number, z: number) => boolean; /** Tudo que não é trânsito: veículos do jogador, carros fora do lugar, obras. */ others: Mover[]; /** Pessoas no asfalto. */ feet: { x: number; z: number; vx: number; vz: number; r: number; player: boolean }[]; reach: number; /** Cruzamentos fechados para o trânsito: passeio de teste ou sirene. */ clear?: ((x: number, z: number) => boolean) | undefined; /** Trechos em que ninguém entra. */ ban?: Set<string> | undefined; /** Viaturas com a sirene ligada: todos encostam. */ sirens?: { x: number; z: number }[] }
/** Distância entre a borda do cruzamento e o começo da curva, e até onde os carros param. */
export const MOUTH = 4.5, STOP = 5.3;
export const segKey = (s: Seg): string => `${s.i},${s.j},${s.di},${s.dj}`;
const offset = (w: number): number => (w > 12 ? 3.1 : 1.4);
export function makePath(pts: [number, number][]): Path { const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1])); return { pts, acc, len: acc.at(-1)! }; }
/** Ponto e direção a `s` metros do começo; passa reto das pontas. */
export function along(p: Path, s: number): { x: number; z: number; yaw: number } { let i = 1; while (i < p.pts.length - 1 && p.acc[i]! < s) i++; const a = p.pts[i - 1]!, b = p.pts[i]!, L = p.acc[i]! - p.acc[i - 1]! || 1, t = (s - p.acc[i - 1]!) / L, dir = (k: number): number => { const u = p.pts[k - 1]!, v = p.pts[k]!; return Math.atan2(v[0] - u[0], v[1] - u[1]); }; let yaw = dir(i); if (p.pts.length > 2) { const h = t < 0.5 ? i - 1 : i + 1; if (h >= 1 && h < p.pts.length) yaw += wrap(dir(h) - yaw) * Math.abs(clamp(t, 0, 1) - 0.5); } return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw }; }

/** O trânsito da malha de ruas: cada carro segue sua faixa, os sinais e quem vai na frente. Só lógica. */
export class Traffic {
  readonly list: Car[] = []; readonly honks: Honk[] = []; want = 0; private readonly free: number[] = []; private readonly paths = new Map<string, Path>(); private readonly cross = new Map<string, boolean>(); private n = 0; private ids = 1000; private readonly total: number;
  constructor(readonly grid: Grid, readonly models: Model[], readonly cap: number, private readonly r: Random) { for (let i = cap - 1; i >= 0; i--) this.free.push(i); this.total = models.reduce((a, m) => a + m.chance, 0); }
  // ---- ruas
  private half(s: Seg, end: boolean): number { const i = end ? s.i + s.di : s.i, j = end ? s.j + s.dj : s.j; return (s.di ? this.grid.X[i]!.w : this.grid.Z[j]!.w) / 2; }
  private width(s: Seg): number { return s.di ? this.grid.Z[s.j]!.w : this.grid.X[s.i]!.w; }
  exists(s: Seg): boolean { return s.di ? this.grid.hasH(Math.min(s.i, s.i + s.di), s.j) && !!this.grid.Z[s.j] : this.grid.hasV(s.i, Math.min(s.j, s.j + s.dj)) && !!this.grid.X[s.i]; }
  axis(s: Seg): Axis { return s.di ? 'x' : 'z'; }
  node(s: Seg): [number, number] { return [this.grid.X[s.i + s.di]!.c, this.grid.Z[s.j + s.dj]!.c]; }
  lane(s: Seg): Path { const k = segKey(s); let p = this.paths.get(k); if (!p) { const o = offset(this.width(s)), a: [number, number] = [this.grid.X[s.i]!.c - s.dj * o, this.grid.Z[s.j]!.c + s.di * o], b = this.node(s), h0 = this.half(s, false) + MOUTH, h1 = this.half(s, true) + MOUTH; p = makePath([[a[0] + s.di * h0, a[1] + s.dj * h0], [b[0] - s.dj * o - s.di * h1, b[1] + s.di * o - s.dj * h1]]); this.paths.set(k, p); } return p; }
  /** Caminho por dentro do cruzamento. */
  turn(a: Seg, b: Seg): Path { const k = `${segKey(a)}>${b.di},${b.dj}`; let p = this.paths.get(k); if (!p) { const s = this.lane(a).pts.at(-1)!, e = this.lane(b).pts[0]!; if (a.di === b.di && a.dj === b.dj) p = makePath([s, e]); else { const c: [number, number] = a.di ? [e[0], s[1]] : [s[0], e[1]], l: [number, number][] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t; l.push([s[0] * u * u + 2 * c[0] * t * u + e[0] * t * t, s[1] * u * u + 2 * c[1] * t * u + e[1] * t * t]); } p = makePath(l); } this.paths.set(k, p); } return p; }
  private left(a: Seg, b: Seg): boolean { return a.di * b.dj - a.dj * b.di < 0; }
  /** Duas passagens pelo mesmo cruzamento se tocam? */
  private clash(a: Seg, an: Seg, b: Seg, bn: Seg): boolean { const p = `${segKey(a)}>${an.di},${an.dj}`, q = `${segKey(b)}>${bn.di},${bn.dj}`, k = p < q ? `${p}|${q}` : `${q}|${p}`; let v = this.cross.get(k); if (v === undefined) { v = false; const A = this.turn(a, an), B = this.turn(b, bn), S: { x: number; z: number }[] = []; for (let s = 0; s <= B.len; s += 0.8) S.push(along(B, s)); for (let s = 0; s <= A.len && !v; s += 0.8) { const u = along(A, s); v = S.some((w) => Math.hypot(w.x - u.x, w.z - u.z) < 2.35); } this.cross.set(k, v); } return v; }
  private options(s: Seg): Seg[] { const i = s.i + s.di, j = s.j + s.dj; return ([[s.di, s.dj], [-s.dj, s.di], [s.dj, -s.di]] as const).map(([di, dj]) => ({ i, j, di, dj })).filter((q) => this.grid.X[q.i + q.di] && this.grid.Z[q.j + q.dj] && this.exists(q)); }
  pick(s: Seg, big = false, ban?: Set<string>): Seg { const l = this.options(s), ok = ban ? l.filter((q) => !ban.has(segKey(q))) : l, from = ok.length ? ok : l, straight = from.find((q) => q.di === s.di && q.dj === s.dj); if (straight && (big || this.r.chance(0.62))) return straight; if (big) { const v = from.find((q) => q.dj); if (v) return v; } return from.length ? this.r.pick(from) : { i: s.i + s.di, j: s.j + s.dj, di: -s.di, dj: -s.dj }; }
  // ---- nascer e sumir
  clear(): void { for (const c of [...this.list]) this.drop(c); this.honks.length = 0; }
  drop(c: Car): void { const i = this.list.indexOf(c); if (i < 0) return; this.list.splice(i, 1); this.free.push(c.slot); }
  place(kind: number, seg: Seg, s: number, ban?: Set<string>): Car | null {
    const slot = this.free.pop(); if (slot === undefined) return null; const path = this.lane(seg), m = this.models[kind]!, p = along(path, s), c: Car = { slot, id: this.ids++, kind, color: this.r.pick(m.colors), seg, next: this.pick(seg, m.big, ban), path, turning: false, s, v: 0, a: 0, lat: 0, aim: 0, x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, spin: 0, state: 'anda', t: 0, go: false, gap: 99, lead: 0, who: null, stuck: 0, honk: 0, horn: 0, temper: this.r.next(), brake: false, off: { x: 0, z: 0, yaw: 0 }, d: 0, fade: 0, gone: false, swerve: 0, wait: 0, hits: 0, guest: false, siren: false }; this.list.push(c); return c;
  }
  /** Veículo fora do trânsito (viatura), com lugar no mesmo desenho. */
  guest(kind: number, x: number, z: number, yaw: number): Car | null { const c = this.place(kind, { i: 0, j: 0, di: 0, dj: 1 }, 0); if (!c) return null; this.list.pop(); c.guest = true; c.x = x; c.z = z; c.yaw = yaw; return c; }
  release(c: Car): void { this.free.push(c.slot); }
  private spawn(q: Road, any: boolean): void {
    const g = this.grid, r = this.r; for (let n = 0; n < 40; n++) {
      const v = r.chance(0.72), i = r.int(0, g.X.length - 1), j = r.int(0, g.Z.length - 1), k = r.chance(0.5) ? 1 : -1, seg: Seg = v ? { i, j, di: 0, dj: k } : { i, j, di: k, dj: 0 }; if (!g.X[seg.i + seg.di] || !g.Z[seg.j + seg.dj] || !this.exists(seg) || q.ban?.has(segKey(seg))) continue;
      const path = this.lane(seg), s = r.range(5, Math.max(6, path.len - 9)), p = along(path, s), d = Math.hypot(p.x - q.x, p.z - q.z); if (d > q.reach || d < (any ? 16 : 45) || (!any && d < q.reach * 0.86 && q.seen(p.x, p.z))) continue; if (q.open && n < 28 && !q.open(p.x, p.z)) continue; if (!any && (q.x - p.x) * seg.di + (q.z - p.z) * seg.dj < 0 && r.chance(0.6)) continue;
      if (this.list.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 13) || q.others.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 9) || q.feet.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 7)) continue;
      let roll = r.next() * this.total, kind = this.models.findIndex((m) => (roll -= m.chance) < 0); if (kind < 0) kind = 0; if (this.models[kind]!.big && !v) kind = 0; const c = this.place(kind, seg, s, q.ban); if (c) { c.v = light(this.axis(seg), q.time) === 'verde' ? this.limit(c) * 0.7 : any ? 0 : Math.min(this.limit(c) * 0.7, Math.sqrt(4 * Math.max(0, path.len - s - 7))); if (any) c.fade = 1; } return;
    }
  }
  fill(q: Road): void { for (let i = 0; i < this.want * 5 && this.list.length < this.want; i++) this.spawn(q, true); }
  // ---- direção
  private limit(c: Car): number { const w = this.width(c.turning ? c.next : c.seg); return (w > 12 ? 11.5 : 8.2) * (0.88 + 0.24 * c.temper) * (this.models[c.kind]!.big ? 0.85 : 1); }
  private bend(c: Car): number { return c.seg.di === c.next.di && c.seg.dj === c.next.dj ? 99 : this.left(c.seg, c.next) ? 5.6 : 4.4; }
  /** Primeiro obstáculo à frente, seguindo a curva e com o carro deslocado `lat` para o lado. */
  scan(c: Car, lat: number, look: number, q: Road, back = 0): { gap: number; v: number; who: Mover | null; soft: boolean } {
    const m = this.models[c.kind]!, R = m.w + 0.3, first = m.front - m.w, near: Mover[] = [], N = look + 9; for (const o of this.list) if (o !== c && Math.abs(o.x - c.x) < N && Math.abs(o.z - c.z) < N) near.push(this.mover(o)); for (const o of q.others) if (Math.abs(o.x - c.x) < N && Math.abs(o.z - c.z) < N) near.push(o); const feet = q.feet.filter((o) => Math.abs(o.x - c.x) < N && Math.abs(o.z - c.z) < N), best = { gap: 99, v: 0, who: null as Mover | null, soft: false }; if (!near.length && !feet.length) return best;
    for (let k = -back; k < look; k += 1.3) {
      let s = c.s + first + k, p = c.path, yaw = 0; const pass = c.turning ? null : c.go ? this.turn(c.seg, c.next) : null; if (s > p.len && c.turning) { s -= p.len; p = this.lane(c.next); } else if (s > p.len && pass) { s -= p.len; p = pass; if (s > p.len) { s -= p.len; p = this.lane(c.next); } } const at = along(p, s); yaw = at.yaw; const nx = -Math.cos(yaw), nz = Math.sin(yaw), x = at.x + nx * lat, z = at.z + nz * lat, dx = Math.sin(yaw), dz = Math.cos(yaw);
      for (const o of near) { const S = Math.sin(o.yaw), C = Math.cos(o.yaw), rx = x - o.x, rz = z - o.z, a = rx * S + rz * C, b = Math.abs(rx * C - rz * S), da = a > 0 ? Math.max(0, a - o.front) : Math.max(0, -a - o.rear), db = Math.max(0, b - o.w); if (da * da + db * db < R * R) return { gap: Math.max(0, k), v: Math.max(0, o.vx * dx + o.vz * dz), who: o, soft: false }; }
      for (const o of feet) for (const t of [0, 0.7, 1.4]) { const rx = x - o.x - o.vx * t, rz = z - o.z - o.vz * t, e = R + o.r + (t ? -0.1 : 0.15); if (rx * rx + rz * rz < e * e) return { gap: Math.max(0, k - 0.4), v: 0, who: { id: -1, x: o.x, z: o.z, yaw: 0, vx: o.vx, vz: o.vz, w: 0, front: 0, rear: 0, player: o.player }, soft: true }; }
    } return best;
  }
  mover(c: Car): Mover { const m = this.models[c.kind]!; return { id: c.id, x: c.x, z: c.z, yaw: c.yaw, vx: c.vx, vz: c.vz, w: m.w, front: m.front, rear: m.rear, player: false, loose: c.state === 'batido' }; }
  /** Pode entrar no cruzamento? */
  private grant(c: Car, stop: number, q: Road): boolean {
    const L = light(this.axis(c.seg), q.time), m = this.models[c.kind]!; if (L === 'vermelho' || (L === 'amarelo' && stop > (c.v * c.v) / 7 - 0.5)) return false; const [nx, nz] = this.node(c.seg); if (q.clear?.(nx, nz)) return false; if (q.ban?.has(segKey(c.next))) { c.next = this.pick(c.seg, m.big, q.ban); if (q.ban.has(segKey(c.next))) return false; }
    const turnLeft = this.left(c.seg, c.next), ni = c.seg.i + c.seg.di, nj = c.seg.j + c.seg.dj; let room = 60, coming = 0; const exit = this.lane(c.next), eKey = segKey(c.next), key = segKey(c.seg);
    for (const o of this.list) {
      if (o === c) continue; const om = this.models[o.kind]!, same = o.seg.i + o.seg.di === ni && o.seg.j + o.seg.dj === nj; if (same && o.go && segKey(o.seg) !== key && this.clash(c.seg, c.next, o.seg, o.next)) return false; // alguém já está passando
      if (!o.turning && segKey(o.seg) === eKey) { if (o.s < om.rear - 2 && o.v < 2.5) return false; room = Math.min(room, o.s - om.rear + o.v * 2); } if (same && o.go && segKey(o.next) === eKey) coming += om.front + om.rear + 2.5;
      if (turnLeft && same && !o.turning && o.seg.di === -c.seg.di && o.seg.dj === -c.seg.dj && !this.left(o.seg, o.next) && L === 'verde' && o.state === 'anda' && (this.lane(o.seg).len - o.s) / Math.max(o.v, 2.2) < 4.2 && o.gap > 6) return false;
    }
    for (const o of q.others) { const ex = o.x - exit.pts[0]![0], ez = o.z - exit.pts[0]![1], a = ex * c.next.di + ez * c.next.dj, b = Math.abs(ex * c.next.dj - ez * c.next.di), v = Math.hypot(o.vx, o.vz); if (b < o.w + m.w && a > -4 && a < 40 && v < 3) room = Math.min(room, a - o.rear); if (v > 3 && o.player) { const rx = nx - o.x, rz = nz - o.z, d = Math.hypot(rx, rz), to = (rx * o.vx + rz * o.vz) / (d * v || 1), ahead = (o.vx * c.seg.di + o.vz * c.seg.dj) / v > 0.7; if (!ahead && to > 0.8 && d / v < 3.4) return false; if (!ahead && d < 9) return false; } }
    return room - coming > m.front + m.rear - 1;
  }
  private toot(c: Car, why: Honk['why'], len: number): void { if (c.honk > 0) return; c.honk = 2.5 + c.temper * 5; c.horn = len; this.honks.push({ car: c, why }); }
  step(dt: number, q: Road): void {
    this.n++; if (this.list.length < Math.min(this.want, this.cap) && this.n % 6 === 0) this.spawn(q, false); if (this.n % 45 === 0 && q.open) { const hid = this.list.filter((c) => !q.open!(c.x, c.z) && c.d > 50 && c.state === 'anda').sort((a, b) => b.d - a.d); if (hid.length > this.want * 0.35) hid[0]!.gone = true; }
    for (let i = this.list.length - 1; i >= 0; i--) { const c = this.list[i]!; c.d = Math.hypot(c.x - q.x, c.z - q.z); const hid = !q.seen(c.x, c.z); if (c.d > q.reach * 1.15 + 5 && (hid || c.d > q.reach * 1.5) || (hid && c.d > 40 && (c.state === 'parado' || c.stuck > 30 || this.list.length > this.want))) c.gone = true; c.fade = clamp(c.fade + (c.gone ? -dt : dt) * 2, 0, 1); if (c.gone && c.fade <= 0) { this.drop(c); continue; } c.honk = Math.max(0, c.honk - dt); c.horn = Math.max(0, c.horn - dt); c.t += dt; if (c.state === 'anda') this.one(c, dt, q, (this.n + c.slot) % 3 === 0); }
  }
  private one(c: Car, dt: number, q: Road, think: boolean): void {
    const m = this.models[c.kind]!, stop = c.path.len - m.front - (STOP - MOUTH) - c.s;
    if (think) {
      const look = Math.min(34, 7 + c.v * 2.4 + m.w), r = this.scan(c, c.aim, c.turning || c.go ? look : Math.min(look, Math.max(2, stop + 6)), q); c.gap = r.who && !r.soft && r.who.id < 1000 && r.v < 0.5 && Math.abs(c.aim - c.lat) < 0.3 ? Math.max(0.1, r.gap - 4) : r.gap; c.lead = r.v; c.who = r.who; if (!c.turning && !c.go && stop < 10 + (c.v * c.v) / 5) { c.go = this.grant(c, stop, q); if (c.go) c.wait = 0; } else if (c.go && !c.turning && stop > (c.v * c.v) / 7 - 0.3 && stop > 0.1 && light(this.axis(c.seg), q.time) !== 'verde') c.go = false;
      this.dodge(c, r, q, look);
    }
    const lim = this.limit(c); let v0 = c.turning ? Math.min(lim, this.bend(c)) : lim; const T = this.bend(c); if (!c.turning && T < 50) v0 = Math.min(v0, Math.sqrt(T * T + 2 * 1.9 * Math.max(0, c.path.len - c.s))); if (Math.abs(c.aim - c.lat) > 0.4 || Math.abs(c.lat) > 1) v0 = Math.min(v0, 6.5);
    const cop = q.sirens?.find((p) => Math.abs(p.x - c.x) < 30 && Math.abs(p.z - c.z) < 30); if (cop && !c.turning) { v0 = Math.min(v0, 2.2); c.aim = this.width(c.seg) > 12 ? 1.1 : 0.55; c.swerve = 1; }
    const A = m.big ? 1.2 : 1.9, B = 2.6, idm = (gap: number, v: number): number => { const s = 1.9 + Math.max(0, c.v * 1.1 + (c.v * (c.v - v)) / (2 * Math.sqrt(A * B))); return -A * (s / Math.max(0.15, gap)) ** 2; }; let a = A * (1 - (c.v / Math.max(0.5, v0)) ** 4); if (c.gap < 90) { a += idm(c.gap, c.lead); if (c.gap < 2.6 && c.lead < 0.3 && c.v < 1.2) a = Math.min(a, -3); } if (!c.turning && !c.go) { const g = stop + 1.9; a = Math.min(a, g < 0.2 ? -6 : A * (1 - (c.v / Math.max(0.5, v0)) ** 4) + idm(Math.max(0.2, g), 0)); if (stop < 0.25 && c.v < 1) a = -6; }
    a = clamp(a, -8.5, A); c.a = a; c.brake = a < -0.7 || c.v < 0.3; c.v = Math.max(0, c.v + a * dt); if (c.v < 0.05 && a < 0) c.v = 0; c.s += c.v * dt;
    if (c.s >= c.path.len) { c.s -= c.path.len; if (!c.turning) { c.turning = true; c.path = this.turn(c.seg, c.next); c.go = true; } else { c.turning = false; c.seg = c.next; c.path = this.lane(c.seg); c.next = this.pick(c.seg, m.big, q.ban); c.go = false; } }
    const slide = Math.min(1.9, c.v * 0.5) * dt, dl = clamp(c.aim - c.lat, -slide, slide); c.lat += dl; const p = along(c.path, c.s), nx = -Math.cos(p.yaw), nz = Math.sin(p.yaw), k = Math.exp(-Math.min(c.v, 8) * 0.28 * dt), ox = c.x, oz = c.z; c.off.x *= k; c.off.z *= k; c.off.yaw *= k; c.x = p.x + nx * c.lat + c.off.x; c.z = p.z + nz * c.lat + c.off.z; c.yaw = p.yaw - (c.v > 0.3 ? Math.atan2(dl / dt, Math.max(c.v, 3)) : 0) + c.off.yaw; c.vx = (c.x - ox) / dt; c.vz = (c.z - oz) / dt; c.spin = (c.spin + (c.v * dt) / 0.35) % (Math.PI * 2);
    c.stuck = c.v < 0.4 ? c.stuck + dt : 0; c.wait = c.go && !c.turning && c.v < 0.2 ? c.wait + dt : 0; if (c.wait > 3 && stop > -0.5) { c.go = false; c.wait = 0; }
  }
  /** Desvia do que está parado no caminho, se houver espaço e ninguém vindo. */
  private dodge(c: Car, r: { gap: number; v: number; who: Mover | null; soft: boolean }, q: Road, look: number): void {
    const o = r.who, car = o && o.id >= 1000 ? this.list.find((l) => l.id === o.id) : null, queue = !!car && car.state === 'anda', need = r.gap < 90 ? (c.v * c.v - r.v * r.v) / (2 * Math.max(0.4, r.gap - 0.5)) : 0; c.swerve = Math.max(0, c.swerve - 0.05);
    if (c.aim !== 0) { if (c.swerve <= 0 && this.scan(c, 0, look, q, 9).gap > 60) c.aim = 0; if (r.gap > 5 || queue) return; }
    if (!o || r.v > 1.5) return; if (queue) { if (car.v < 0.3 && car.gap > 12 && (car.go || c.turning) && c.stuck > 4 + (1 - c.temper) * 5) this.toot(c, 'fila', 0.35 + c.temper * 0.5); return; }
    const sudden = need > 6.5 && c.v > 3, player = o.player; if (player && r.gap < 9 && (c.stuck > 1.6 + (1 - c.temper) * 2 || sudden)) this.toot(c, 'jogador', sudden ? 0.9 : 0.4 + c.temper * 0.7); if (!sudden && r.soft && c.stuck < 5) return; if (!sudden && player && c.stuck < 3) return; if (c.turning || (c.path.len - c.s < 14 && !sudden)) return;
    const wide = this.width(c.seg) > 12; for (const lat of sudden ? [-1.7, 1.2] : wide ? [-1.7, -2.6, -3.4, -4.4, 1.2] : [-1.3, -2.3, -3]) { const at = lat; if (this.scan(c, at, sudden ? look : Math.max(look, 16), q).gap < Math.max(12, r.gap + 6)) continue; if (at < -2 && this.oncoming(c, at, q)) continue; c.aim = at; c.swerve = 1.2; if (sudden) this.toot(c, 'desvio', 0.8); return; }
  }
  /** Alguém vem na contramão deste desvio nos próximos metros? */
  private oncoming(c: Car, lat: number, q: Road): boolean { const S = Math.sin(along(c.path, c.s).yaw), C = Math.cos(along(c.path, c.s).yaw), w = this.models[c.kind]!.w, l = [...this.list.filter((o) => o !== c).map((o) => this.mover(o)), ...q.others], p = along(c.path, c.s); return l.some((o) => { const rx = o.x - p.x, rz = o.z - p.z, a = rx * S + rz * C, b = -rx * C + rz * S - lat; return a > 0 && a < 26 + Math.hypot(o.vx, o.vz) * 3.2 && Math.abs(b) < w + o.w + 0.25 && o.vx * S + o.vz * C < -0.5; }); }
  // ---- batidas: quem cuida do corpo na física avisa aqui
  strike(c: Car): void { c.state = 'batido'; c.t = 0; c.hits++; c.go = c.turning; c.v = 0; }
  /** Depois da batida: volta para a faixa se der; senão fica parado onde está. */
  recover(c: Car): boolean { if (c.guest) { c.state = 'anda'; c.t = c.v = 0; return true; } let best = 1e9, at = c.s; for (let s = Math.max(0, c.s - 6); s <= Math.min(c.path.len, c.s + 14); s += 0.4) { const p = along(c.path, s), d = Math.hypot(p.x - c.x, p.z - c.z); if (d < best) { best = d; at = s; } } const p = along(c.path, at), y = wrap(c.yaw - p.yaw); if (best > 4.2 || Math.abs(y) > 0.95) { c.state = 'parado'; c.t = 0; return false; } c.s = at; c.lat = c.aim = 0; c.off = { x: c.x - p.x, z: c.z - p.z, yaw: y }; c.state = 'anda'; c.t = 0; c.v = 0; c.vx = c.vz = 0; return true; }
}
