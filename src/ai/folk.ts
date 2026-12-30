import { clamp, damp, dampAngle, wrap } from '../core/math';
import type { Random } from '../core/random';
import type { Bank, Person } from '../crowd/bank';
import { dress, PART, type Look } from '../crowd/look';
import { Pose } from '../crowd/pose';
import { furniture } from '../world/furniture';
import { CURB, inside, rectDistance, WALK, type Block, type Grid } from '../world/grid';
import { around, cornerAt, pickLeg, SIDES, sideLength, zebra, type Corner, type Leg } from './sidewalk';
import { mayWalk } from './signals';

/** O que a pessoa está fazendo. */
export type Act = 'anda' | 'espera' | 'atravessa' | 'parado' | 'sentado' | 'empurrado' | 'xinga' | 'encara' | 'foge' | 'medo' | 'filma' | 'liga' | 'cai' | 'levanta' | 'desvia' | 'policia';
/** Algo que anda e pode bater em gente. Direção: 0 aponta para +z. */
export interface Mover { id: number; x: number; z: number; yaw: number; vx: number; vz: number; /** Meia largura, frente e traseira; zero para quem está a pé. */ w: number; front: number; rear: number; player: boolean; police?: boolean; /** Desgovernado depois de uma batida. */ loose?: boolean }
export type Deed = 'esbarrao' | 'empurrao' | 'quase' | 'buzina' | 'atropelamento' | 'batida' | 'fechada';
export interface Event { kind: Deed; who: Citizen; by: Mover; speed: number }
/** Lugar onde se senta. */
export interface Seat { key: string; x: number; z: number; yaw: number }
export interface Citizen {
  slot: number; who: number; body: Person; look: Look; pose: Pose; x: number; y: number; z: number; yaw: number; vx: number; vz: number; /** Passo natural, m/s. */ pace: number; gait: string; idle: string; phone: boolean; act: Act; t: number; /** Até quando dura o que está fazendo. */ until: number;
  at: Corner | null; leg: Leg | null; aims: [number, number][]; /** Distância do meio-fio por onde anda. */ lane: number; k: number; lead: Citizen | null; side: number; seat: Seat | null; home: { x: number; z: number; yaw: number } | null; plaza: Block | null;
  /** 0 calmo, 1 estourado; 0 medroso, 1 corajoso. */ temper: number; brave: number; foe: Mover | null; from: { x: number; z: number }; spin: number; tilt: number; stuck: number; calm: number; /** Ainda não reagiu ao mesmo carro. */ last: number; crime: number; off: number; d: number; lie: number; vendor: boolean; /** 0 invisível, 1 inteiro: aparece e some aos poucos. */ fade: number; gone: boolean; hidden: boolean; /** Policial em serviço: quem manda nele é a patrulha. */ duty: boolean;
}
export interface Scene { x: number; z: number; time: number; /** O ponto aparece na tela, sem prédio na frente? */ seen: (x: number, z: number) => boolean; /** Não há prédio entre o jogador e o ponto. */ open: (x: number, z: number) => boolean; movers: Mover[]; /** Raio em que as pessoas existem. */ reach: number; /** Cruzamentos em que ninguém começa a atravessar agora. */ hold?: ((x: number, z: number) => boolean) | undefined }
const TAU = Math.PI * 2, SHY = 0.34;
export const seatsOf = (b: Block): Seat[] => (b.kind === 'praca' ? furniture(b).fixed.banco.flatMap((s, i) => [-0.46, 0.46].map((o) => ({ key: `${b.id}:${i}:${o}`, x: s.x + Math.cos(s.yaw) * o + Math.sin(s.yaw) * 0.04, z: s.z - Math.sin(s.yaw) * o + Math.cos(s.yaw) * 0.04, yaw: s.yaw }))) : []);
/** Quem vende fica entre o carrinho e a rua; o freguês, do lado do balcão. */
export const stallsOf = (b: Block): Seat[] => furniture(b).fixed.carrinho.flatMap((s, i) => { const S = Math.sin(s.yaw), C = Math.cos(s.yaw); return [{ key: `${b.id}:v${i}`, x: s.x - S * 0.78, z: s.z - C * 0.78, yaw: s.yaw }, { key: `${b.id}:f${i}`, x: s.x + S * 0.95 + C * 0.3, z: s.z + C * 0.95 - S * 0.3, yaw: s.yaw + Math.PI }]; });
/** Coisas da calçada de que se desvia. */
const clutter = new Map<Block, { x: number; z: number; r: number }[]>();
function things(b: Block): { x: number; z: number; r: number }[] { let l = clutter.get(b); if (!l) { const f = furniture(b); l = [...f.loose.lixeira.map((s) => ({ x: s.x, z: s.z, r: 0.42 })), ...f.loose.papelao.map((s) => ({ x: s.x, z: s.z, r: 0.5 })), ...f.fixed.hidrante.map((s) => ({ x: s.x, z: s.z, r: 0.3 })), ...f.fixed.caixa_eletrica.map((s) => ({ x: s.x, z: s.z, r: 0.5 })), ...f.fixed.banco.map((s) => ({ x: s.x, z: s.z, r: 0.75 })), ...f.fixed.carrinho.map((s) => ({ x: s.x, z: s.z, r: 0.75 })), ...f.lamps.map((s) => ({ x: s.x, z: s.z, r: 0.2 })), ...f.trees.map((s) => ({ x: s.x, z: s.z, r: 0.35 })), ...f.signals.map((s) => ({ x: s.x, z: s.z, r: 0.18 }))]; clutter.set(b, l); } return l; }

/** As pessoas das calçadas e da praça. Só lógica: quem desenha é outro. */
export class Folk {
  readonly list: Citizen[] = []; readonly taken = new Set<string>(); readonly events: Event[] = []; private readonly seats = new Set<string>(); private readonly free: number[] = []; private readonly civil: number[]; private n = 0; /** Pessoas desejadas em volta do jogador. */ want = 0; /** Pontos com vendedor (carrinhos de comida). */ stalls: Seat[] = [];
  constructor(readonly grid: Grid, private readonly bank: Bank, private readonly people: Person[], readonly cap: number, private readonly r: Random) { for (let i = cap - 1; i >= 0; i--) this.free.push(i); this.civil = people.flatMap((p, i) => (p.tipo === 'civil' ? [i] : [])); }
  clear(): void { for (const c of [...this.list]) this.drop(c); this.events.length = 0; }
  drop(c: Citizen): void { const i = this.list.indexOf(c); if (i < 0) return; this.list.splice(i, 1); this.taken.delete(c.look.key); this.free.push(c.slot); if (c.seat) this.seats.delete(c.seat.key); for (const q of this.list) if (q.lead === c) { q.lead = null; this.resume(q); } }
  /** Alguém novo, com corpo e roupa que ninguém em cena tem. */
  make(x: number, z: number, yaw: number, as = -1): Citizen | null {
    const slot = this.free.pop(); if (slot === undefined) return null; const r = this.r, use = new Map<number, number>(); for (const c of this.list) use.set(c.who, (use.get(c.who) ?? 0) + 1); let who = r.pick(this.civil); for (let i = 0; i < 6; i++) { const q = r.pick(this.civil); if ((use.get(q) ?? 0) < (use.get(who) ?? 0)) who = q; } if (as >= 0) who = as;
    const body = this.people[who]!, look = dress(body, who, r, this.taken); if (as >= 0) look.key = `policia:${slot}`; if (this.taken.has(look.key)) { this.free.push(slot); return null; } this.taken.add(look.key); const old = body.id === 'h7' || body.id === 'm9' || body.id === 'm4', formal = body.id === 'h2' || body.id === 'h9', gait = old ? 'andar_idoso' : formal ? 'andar_formal' : r.chance(0.13) ? 'andar_fone' : r.chance(0.1) ? 'andar_liga' : 'andar', phone = gait === 'andar_fone' || gait === 'andar_liga', pose = new Pose(this.bank, body); pose.reset(body, 'parado', r.next());
    const c: Citizen = { slot, who, body, look, pose, x, y: this.grid.blockOf(x, z) ? CURB : 0, z, yaw, vx: 0, vz: 0, pace: (old ? 0.85 : phone ? 1.05 : 1.28) * r.range(0.9, 1.14), gait, idle: 'parado', phone, act: 'anda', t: 0, until: 0, at: null, leg: null, aims: [], lane: r.range(1.95, 3.7), k: r.range(-1, 1), lead: null, side: 0, seat: null, home: null, plaza: null, temper: r.next(), brave: r.next(), foe: null, from: { x, z }, spin: 0, tilt: 0, stuck: 0, calm: 0, last: -99, crime: 0, off: 0, d: 0, lie: 0, vendor: false, fade: 0, gone: false, hidden: false, duty: false }; this.list.push(c); return c;
  }
  /** Policial que desce da viatura. `aims[0]` diz aonde ele vai; vazio, fica parado. */
  recruit(x: number, z: number, yaw: number): Citizen | null { const cops = this.people.flatMap((p, i) => (p.tipo === 'civil' ? [] : [i])), use = this.list.filter((c) => c.duty), who = cops.find((w) => !use.some((c) => c.who === w)) ?? this.r.pick(cops), c = this.make(x, z, yaw, who); if (!c) return null; c.duty = true; c.act = 'policia'; c.pace = 4.15; c.phone = false; c.gait = 'andar'; return c; }
  // ---- quem nasce onde
  /** Coloca gente nova. `any`: vale à vista do jogador (começo e testes). */
  private spawn(s: Scene, any: boolean): void {
    const r = this.r, g = this.grid, near = g.blocks.filter((b) => rectDistance(b, s.x, s.z) < s.reach), ok = (x: number, z: number): boolean => { const d = Math.hypot(x - s.x, z - s.z); return d < s.reach && (any ? d > 3.5 && (s.open(x, z) || r.chance(0.12)) : d > 13 && (d > s.reach * 0.82 || !s.seen(x, z))) && !this.list.some((c) => Math.abs(c.x - x) + Math.abs(c.z - z) < 1.1); }; if (!near.length) return;
    for (const q of this.stalls) if (!this.seats.has(q.key) && ok(q.x, q.z)) { const c = this.make(q.x, q.z, q.yaw); if (c) { this.seats.add(q.key); c.seat = q; c.vendor = q.key.includes(':v'); c.phone = !c.vendor && r.chance(0.4); this.still(c, c.vendor ? 'parado' : c.phone ? 'parado_fone' : 'bracos'); } return; }
    const plaza = near.find((b) => b.kind === 'praca'); if (plaza && this.list.filter((c) => c.plaza === plaza).length < this.want * 0.6 && r.chance(0.75)) { this.inPlaza(plaza, ok); return; }
    for (let i = 0; i < 16; i++) {
      const b = r.pick(near), side = r.pick(SIDES), L = sideLength(b, side), t = r.range(5, L - 5), lane = r.range(1.95, 3.7), p = around(b, side, t, lane); if (!ok(p.x, p.z) || (!any && i < 11 && !s.open(p.x, p.z))) continue; if (b.i0 === 0 && side === 'W' && r.chance(0.7)) continue; const roll = r.next();
      if (roll < 0.14) { const w = around(b, side, t, r.range(3.75, 4.02)), c = this.make(w.x, w.z, p.out + r.range(-0.5, 0.5)); if (c) { const m = r.next(); c.phone = m < 0.55; this.still(c, m < 0.32 ? 'parado_fone' : m < 0.55 ? 'parado_liga' : m < 0.75 ? 'bracos' : 'parado'); } return; }
      if (roll < 0.26) { const m = around(b, side, t, 3.1); this.circle(m.x, m.z, r.int(2, 3), null, ok); return; }
      const back = r.chance(0.5), to = back ? p.a : p.c, from = back ? p.c : p.a, c = this.make(p.x, p.z, 0); if (!c) return; c.lane = lane; c.at = from; c.leg = { to, cross: null }; c.aims = [cornerAt(to, lane)]; c.yaw = Math.atan2(c.aims[0]![0] - c.x, c.aims[0]![1] - c.z); this.walk(c);
      if (roll > 0.8) { const f = this.make(p.x + (side === 'N' || side === 'S' ? 0 : 0.78), p.z + (side === 'N' || side === 'S' ? 0.78 : 0), c.yaw); if (f) { f.lead = c; f.side = r.chance(0.5) ? 1 : -1; f.pace = c.pace; c.lane = clamp(c.lane, 2.5, 3.3); c.aims = [cornerAt(to, c.lane)]; f.phone = c.phone = false; f.gait = c.gait = 'andar'; this.walk(f); this.walk(c); } } return;
    }
  }
  /** Conversa em roda. */
  private circle(x: number, z: number, n: number, plaza: Block | null, ok: (x: number, z: number) => boolean): void { const r = this.r, a0 = r.range(0, TAU), R = n > 2 ? 0.78 : 0.55; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + r.range(-0.2, 0.2), px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; if (i === 0 && !ok(px, pz)) return; const c = this.make(px, pz, a + Math.PI); if (!c) return; c.plaza = plaza; c.phone = false; this.still(c, i === 0 ? 'conversa' : r.pick(['conversa', 'bracos', 'parado'])); } }
  private inPlaza(b: Block, ok: (x: number, z: number) => boolean): void {
    const r = this.r, cx = (b.x0 + b.x1) / 2, roll = r.next(), spot = (): [number, number] => [cx + (r.chance(0.5) ? 1 : -1) * r.range(6, 11), r.range(b.z0 + 6, b.z1 - 6)];
    if (roll < 0.36) { const l = seatsOf(b).filter((s) => !this.seats.has(s.key) && ok(s.x, s.z)); if (l.length) { const s = r.pick(l), c = this.make(s.x, s.z, s.yaw); if (c) { this.seats.add(s.key); c.seat = s; c.plaza = b; const m = r.next(); c.phone = m < 0.35; c.act = 'sentado'; c.idle = m < 0.35 ? 'sentado_fone' : m < 0.6 ? 'sentado_fala' : 'sentado'; c.pose.play(c.idle, 0, r.next()); c.home = { x: s.x, z: s.z, yaw: s.yaw }; } } return; }
    const [x, z] = spot(); if (!ok(x, z)) return; if (roll < 0.66) { this.circle(x, z, r.int(2, 4), b, ok); return; } if (roll < 0.76) { const c = this.make(x, z, r.range(0, TAU)); if (c) { c.plaza = b; const m = r.next(); c.phone = m < 0.7; this.still(c, m < 0.25 ? 'filma' : m < 0.7 ? 'parado_fone' : 'bracos'); } return; }
    const c = this.make(x, z, 0); if (c) { c.plaza = b; this.stroll(c); this.walk(c); }
  }
  /** Passeio dentro da praça, contornando o monumento. */
  private stroll(c: Citizen): void { const b = c.plaza!, r = this.r, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, sx = c.x < cx ? -1 : 1, nx = r.chance(0.5) ? 1 : -1, x1 = cx + nx * r.range(6, 11), z1 = r.range(b.z0 + 6, b.z1 - 6), zc = cz + (r.chance(0.5) ? 1 : -1) * r.range(7.5, 20); c.aims = nx === sx ? [[x1, z1]] : [[cx + sx * r.range(6, 9), zc], [x1, zc], [x1, z1]]; }
  private still(c: Citizen, clip: string): void { c.act = 'parado'; c.idle = clip; c.home = { x: c.x, z: c.z, yaw: c.yaw }; c.pose.play(clip, 0.4, this.r.next()); }
  private walk(c: Citizen): void { c.act = 'anda'; c.t = 0; c.foe = null; }
  /** Volta ao que fazia antes do susto. */
  resume(c: Citizen): void { if (c.duty) { c.act = 'policia'; c.t = 0; c.aims = []; return; } c.foe = null; c.t = 0; c.calm = 6; c.tilt = 0; if (c.seat && c.home && Math.hypot(c.x - c.home.x, c.z - c.home.z) < 0.5) { c.act = 'sentado'; c.x = c.home.x; c.z = c.home.z; c.yaw = c.home.yaw; c.pose.play(c.idle, 0.4); return; } if (c.home && !c.lead) { if (Math.hypot(c.x - c.home.x, c.z - c.home.z) < 0.6) { this.still(c, c.idle); return; } if (c.seat && !c.vendor) { this.seats.delete(c.seat.key); c.seat = null; } if (!c.vendor) c.home = null; } if (c.gait === 'andar_fone' || c.gait === 'andar_liga') c.gait = 'andar'; c.phone = false; if (!c.aims.length || c.act === 'foge') this.lost(c); this.walk(c); }
  /** Sem caminho: procura o canto da quadra mais próximo e segue dali. */
  private lost(c: Citizen): void {
    if (c.home && c.vendor) { c.aims = [[c.home.x, c.home.z]]; return; } if (c.plaza && inside(c.plaza, c.x, c.z, -WALK)) { this.stroll(c); return; } c.plaza = null; let best: Corner | null = null, d = 1e9; for (const b of this.grid.blocks) { if (rectDistance(b, c.x, c.z) > 26) continue; for (const sx of [-1, 1] as const) for (const sz of [-1, 1] as const) { const q = { b, sx, sz }, [x, z] = cornerAt(q, c.lane), out = Math.max(0, rectDistance(b, c.x, c.z)) * 8, k = Math.hypot(x - c.x, z - c.z) + out; if (k < d) { d = k; best = q; } } }
    if (!best) { c.aims = []; return; } const b = best.b, inner = { x0: b.x0 + c.lane, x1: b.x1 - c.lane, z0: b.z0 + c.lane, z1: b.z1 - c.lane }, ox = Math.min(Math.abs(c.x - inner.x0), Math.abs(c.x - inner.x1)), oz = Math.min(Math.abs(c.z - inner.z0), Math.abs(c.z - inner.z1)), near: [number, number] = ox < oz ? [Math.abs(c.x - inner.x0) < Math.abs(c.x - inner.x1) ? inner.x0 : inner.x1, clamp(c.z, inner.z0, inner.z1)] : [clamp(c.x, inner.x0, inner.x1), Math.abs(c.z - inner.z0) < Math.abs(c.z - inner.z1) ? inner.z0 : inner.z1]; c.at = null; c.leg = { to: best, cross: null }; c.aims = [near, cornerAt(best, c.lane)];
  }
  /** Chegou ao canto: escolhe por onde seguir. */
  private next(c: Citizen): void {
    if (c.plaza) { if (this.r.chance(0.25)) { c.until = c.t + this.r.range(4, 12); c.act = 'espera'; c.pose.play('parado', 0.4); } this.stroll(c); return; } const from = c.at, at = c.leg?.to; if (!at) { this.lost(c); return; } const l = pickLeg(this.grid, at, from, this.r); c.at = at; c.leg = l; if (l.cross) { const z = zebra(at, l, c.k); c.aims = [z.wait]; } else { c.lane = clamp(c.lane + this.r.range(-0.4, 0.4), 1.95, 3.7); c.aims = [cornerAt(l.to, c.lane)]; }
  }
  // ---- cada instante
  step(dt: number, s: Scene): void {
    this.n++; if (this.list.length < Math.min(this.want, this.cap)) this.spawn(s, false); if (this.n % 20 === 0) this.recycle(s); for (let i = this.list.length - 1; i >= 0; i--) { const c = this.list[i]!; c.d = Math.hypot(c.x - s.x, c.z - s.z); if (!c.duty && (c.d > s.reach * 1.12 + 6 && !(c.d < s.reach * 1.6 && s.seen(c.x, c.z)) || (this.list.length > this.want + 3 && c.d > 25 && !s.seen(c.x, c.z)))) c.gone = true; c.fade = clamp(c.fade + (c.gone ? -dt : dt) * 2.2, 0, 1); if (c.gone && c.fade <= 0) { this.drop(c); continue; } const slow = c.d > 45 ? 3 : c.d > 26 ? 2 : 1; if ((this.n + c.slot) % slow) continue; this.one(c, dt * slow, s); }
  }
  /** Enche de uma vez, sem esconder: só com a tela escura. */
  fill(s: Scene): void { for (let i = 0; i < this.want * 3 && this.list.length < this.want; i++) this.spawn(s, true); for (const c of this.list) { c.fade = 1; c.d = Math.hypot(c.x - s.x, c.z - s.z); for (let k = 0; k < 5; k++) this.one(c, 0.05, s); } }
  /** Quem ficou em rua que o jogador não vê dá lugar a quem ele pode encontrar. */
  private recycle(s: Scene): void { let hid = 0, far: Citizen | null = null; for (const c of this.list) { c.hidden = !s.open(c.x, c.z); if (!c.hidden || c.duty) continue; hid++; if (c.d > 24 && c.act !== 'liga' && c.crime === 0 && !c.vendor && (!far || c.d > far.d)) far = c; } if (far && hid > this.want * 0.3) this.drop(far); }
  private one(c: Citizen, dt: number, s: Scene): void {
    c.t += dt; c.calm = Math.max(0, c.calm - dt); this.danger(c, s); let sp = 0, to: [number, number] | null = null; const P = c.pose;
    switch (c.act) {
      case 'anda': case 'atravessa': {
        if (c.lead) { const l = c.lead, a = l.yaw + (Math.PI / 2) * c.side; if (l.act === 'espera' || l.act === 'parado') { const d = Math.hypot(l.x + Math.sin(a) * 0.72 - c.x, l.z + Math.cos(a) * 0.72 - c.z); if (d < 0.35) { P.play('parado', 0.3); c.vx = damp(c.vx, 0, 9, dt); c.vz = damp(c.vz, 0, 9, dt); c.yaw = dampAngle(c.yaw, l.yaw, 5, dt); P.step(dt); return; } } const on = Math.sin(l.yaw) * 0.5, oz = Math.cos(l.yaw) * 0.5; to = [l.x + Math.sin(a) * 0.72 + on, l.z + Math.cos(a) * 0.72 + oz]; const ahead = (to[0] - c.x) * Math.sin(l.yaw) + (to[1] - c.z) * Math.cos(l.yaw); sp = clamp(l.pace + (ahead - 0.5) * 1.3, 0.2, 2.1); if (Math.hypot(to[0] - c.x, to[1] - c.z) > 9) { c.lead = null; this.lost(c); } break; }
        if (!c.aims.length) this.next(c); to = c.aims[0] ?? null; if (!to) break; sp = c.act === 'atravessa' ? Math.max(c.pace, 1.15) : c.pace; if (Math.hypot(to[0] - c.x, to[1] - c.z) < (c.leg?.cross && c.act === 'anda' ? 0.35 : 0.6)) { c.aims.shift(); if (c.vendor && c.home) { this.resume(c); return; } if (!c.aims.length) { if (c.leg?.cross && c.act === 'anda') { c.act = 'espera'; c.until = 0; P.play(c.phone ? 'parado_fone' : 'parado', 0.3, this.r.next()); } else { if (c.act === 'atravessa') this.walk(c); this.next(c); } } } break;
      }
      case 'policia': { to = c.aims[0] ?? null; sp = c.pace; if (!to || Math.hypot(to[0] - c.x, to[1] - c.z) < 0.5) { to = null; c.vx = damp(c.vx, 0, 9, dt); c.vz = damp(c.vz, 0, 9, dt); if (c.foe) c.yaw = dampAngle(c.yaw, Math.atan2(c.foe.x - c.x, c.foe.z - c.z), 8, dt); P.play(c.foe ? 'manda_parar' : 'parado', 0.25); } break; }
      case 'espera': {
        c.vx = damp(c.vx, 0, 9, dt); c.vz = damp(c.vz, 0, 9, dt); const x = c.leg?.cross; if (c.plaza || !x) { if (c.t > c.until) this.walk(c); break; } const z = zebra(c.at!, c.leg!, c.k); c.yaw = dampAngle(c.yaw, Math.atan2(z.end[0] - c.x, z.end[1] - c.z), 6, dt); if (c.t > 0.4 + c.temper * 0.8 && mayWalk(x.axis, s.time, x.width, Math.max(c.pace, 1.15)) && !this.blocked(c, z.end, s) && !s.hold?.(c.x, c.z)) { c.act = 'atravessa'; c.aims = [z.end, cornerAt(c.leg!.to, c.lane)]; } break;
      }
      case 'parado': case 'sentado': { if (c.home) { const d = Math.hypot(c.home.x - c.x, c.home.z - c.z); if (d > 0.25 && c.act === 'parado') { to = [c.home.x, c.home.z]; sp = 0.7; } else { c.vx = damp(c.vx, 0, 9, dt); c.vz = damp(c.vz, 0, 9, dt); c.yaw = dampAngle(c.yaw, c.home.yaw, 4, dt); P.play(c.idle, 0.4, this.r.next()); } } break; }
      case 'empurrado': if (c.t > 0.85) this.answer(c); break;
      case 'xinga': case 'encara': case 'filma': case 'liga': case 'medo': {
        const f = c.foe; if (f) c.yaw = dampAngle(c.yaw, Math.atan2(f.x - c.x, f.z - c.z), 7, dt); if (c.act === 'encara' && f && !f.w) { const d = Math.hypot(f.x - c.x, f.z - c.z); if (d > 1.15 && d < 9) { to = [f.x, f.z]; sp = 1.7; } else if (d <= 1.15) { c.vx = damp(c.vx, 0, 9, dt); c.vz = damp(c.vz, 0, 9, dt); P.play('xinga', 0.25); } } else { c.vx = damp(c.vx, 0, 7, dt); c.vz = damp(c.vz, 0, 7, dt); } if (c.t > c.until) { if (c.act === 'liga') c.crime = c.crime === 1 ? 2 : c.crime; if (c.act === 'medo') this.run(c, c.from); else this.resume(c); } break;
      }
      case 'foge': { if (!c.aims.length) this.away(c); to = c.aims[0] ?? null; sp = 5.2 * (c.gait === 'andar_idoso' ? 0.45 : 1); if (to && Math.hypot(to[0] - c.x, to[1] - c.z) < 1) c.aims.shift(); if (c.t > c.until) this.resume(c); break; }
      case 'desvia': { const k = Math.exp(-3.2 * dt); c.vx *= k; c.vz *= k; if (c.t > 0.7) this.answer(c); break; }
      case 'cai': { const k = Math.exp(-2.6 * dt); c.vx *= k; c.vz *= k; if (c.t > c.lie) { c.act = 'levanta'; c.t = 0; P.play('cair', 0.2, 1, -0.8); } break; }
      case 'levanta': { c.vx = c.vz = 0; if (P.left <= 0.02 || c.t > 5) { c.home = null; if (c.seat && !c.vendor) { this.seats.delete(c.seat.key); c.seat = null; } if (c.brave > 0.75 && c.foe) { c.act = 'xinga'; c.t = 0; c.until = 4; P.play('xinga', 0.3); this.lost(c); } else this.run(c, c.from); } break; }
    }
    if (to) this.move(c, to, sp, dt, s); else { c.x += c.vx * dt; c.z += c.vz * dt; } this.fence(c, s); const floor = this.grid.blockOf(c.x, c.z) ? CURB : 0; c.y += clamp(floor - c.y, -1.6 * dt, 1.6 * dt); this.gesture(c); this.gaze(c, s); P.step(dt);
  }
  /** Empurra de volta quem ficou dentro de prédio. */
  private fence(c: Citizen, _: Scene): void {
    const b = this.grid.blockOf(c.x, c.z); if (!b) return; const m = WALK - 0.24; if (b.kind === 'praca') { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, dx = c.x - cx, dz = c.z - cz, q = 4.6; if (Math.abs(dx) < q && Math.abs(dz) < q) { if (Math.abs(dx) > Math.abs(dz)) c.x = cx + Math.sign(dx) * q; else c.z = cz + Math.sign(dz) * q; } return; } if (b.kind === 'torre' || b.kind === 'parque') { if (b.kind === 'torre') return; }
    const l = c.x - b.x0, r = b.x1 - c.x, n = c.z - b.z0, s = b.z1 - c.z, d = Math.min(l, r, n, s); if (d <= m) return; if (d === l) c.x = b.x0 + m; else if (d === r) c.x = b.x1 - m; else if (d === n) c.z = b.z0 + m; else c.z = b.z1 - m;
  }
  private blocked(c: Citizen, end: [number, number], s: Scene): boolean { const L = Math.hypot(end[0] - c.x, end[1] - c.z), dx = (end[0] - c.x) / L, dz = (end[1] - c.z) / L; return s.movers.some((m) => { if (!m.w) return false; const rx = m.x - c.x, rz = m.z - c.z, a = rx * dx + rz * dz, o = Math.abs(rx * dz - rz * dx), v = Math.hypot(m.vx, m.vz); if (a < -2 || a > L + 2) return false; if (v < 0.6) return o < 1.2 + m.w && a < 4; const side = (rx * dz - rz * dx) * (m.vx * dz - m.vz * dx); return side < 0 && o / v < 2.6; }); }
  private move(c: Citizen, to: [number, number], sp: number, dt: number, s: Scene): void {
    let dx = to[0] - c.x, dz = to[1] - c.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; let px = 0, pz = 0, brake = 1; const near = c.d < 45, mind = (x: number, z: number, r: number, ox = 0, oz = 0): void => { const rx = x - c.x, rz = z - c.z, d = Math.hypot(rx, rz); if (d > r + 1.5 || d < 1e-3) return; const a = rx * dx + rz * dz, o = rx * dz - rz * dx; if (a > 0 && Math.abs(o) < r + SHY) { const k = (1 - (d - r) / 1.5) * 1.15, side = Math.abs(o) < 0.12 ? -1 : -Math.sign(o); px += dz * side * k; pz += -dx * side * k; const meet = ox * dx + oz * dz; if (d < r + 0.42 && meet > 0.2) brake = Math.min(brake, 0.6); } if (d < r + SHY) { const k = (r + SHY - d) * 2.4; px -= (rx / d) * k; pz -= (rz / d) * k; } };
    if (near) for (const q of this.list) if (q !== c && Math.abs(q.x - c.x) < 2.2 && Math.abs(q.z - c.z) < 2.2 && q !== c.lead && q.lead !== c && q.act !== 'sentado') mind(q.x, q.z, q.act === 'cai' ? 0.6 : 0.26, q.vx, q.vz); for (const m of s.movers) if (!m.w && Math.abs(m.x - c.x) < 2.5 && Math.abs(m.z - c.z) < 2.5 && c.act !== 'encara') mind(m.x, m.z, 0.3); { const b = this.grid.blockOf(c.x, c.z); if (b && near) for (const q of things(b)) if (Math.abs(q.x - c.x) < 2.2 && Math.abs(q.z - c.z) < 2.2) mind(q.x, q.z, q.r); }
    // na faixa e na calçada: não invade a rua ao desviar
    const vx = (dx + px) * sp * brake, vz = (dz + pz) * sp * brake, v = Math.hypot(vx, vz), k = v > sp * 1.05 ? (sp * 1.05) / v : 1, rate = c.act === 'foge' ? 5 : 6; c.vx = damp(c.vx, vx * k, rate, dt); c.vz = damp(c.vz, vz * k, rate, dt); const ox = c.x, oz = c.z, was = this.grid.blockOf(ox, oz); c.x += c.vx * dt; c.z += c.vz * dt; if (was && c.act === 'anda' && !c.leg?.cross && !inside(was, c.x, c.z, -0.5) && inside(was, ox, oz, -0.5)) { if (!inside(was, c.x, oz, -0.5)) c.x = ox; if (!inside(was, ox, c.z, -0.5)) c.z = oz; }
    const real = Math.hypot(c.vx, c.vz); if (real > 0.15) c.yaw = dampAngle(c.yaw, Math.atan2(c.vx, c.vz), 7, dt); c.stuck = Math.hypot(c.x - ox, c.z - oz) < sp * dt * 0.25 ? c.stuck + dt : Math.max(0, c.stuck - dt * 2); if (c.stuck > 2.5) { c.stuck = 0; c.aims = []; if (c.act === 'atravessa') this.walk(c); if (c.act !== 'encara') this.lost(c); else this.resume(c); }
  }
  /** Movimento do corpo de acordo com o que faz. */
  private gesture(c: Citizen): void {
    const v = Math.hypot(c.vx, c.vz), P = c.pose; if (c.act === 'anda' || c.act === 'atravessa' || (c.act === 'policia' && v > 0.4) || (c.act === 'encara' && v > 0.4) || (c.act === 'parado' && v > 0.35)) { if (v < 0.22 && c.act !== 'encara') P.play('parado', 0.3); else P.play(v > 2.6 ? 'correr' : c.act === 'parado' ? 'andar' : c.gait, 0.3, this.r.next()); P.pace(v); } else if (c.act === 'foge') { P.play(v < 0.3 ? 'medo' : v < 2.9 ? 'andar' : 'fugir', 0.25); P.pace(v); }
  }
  /** Olha para o jogador que passa perto ou para quem incomoda. */
  private gaze(c: Citizen, s: Scene): void { const m = c.foe ?? (c.d < 6 && c.act !== 'cai' && c.act !== 'levanta' && (c.temper + s.time * 0.05 + c.slot * 0.37) % 1 < 0.45 ? s.movers.find((q) => q.player) : null); if (!m || c.phone) { c.pose.look = 0; return; } const a = wrap(Math.atan2(m.x - c.x, m.z - c.z) - c.yaw); c.pose.look = Math.abs(a) < 1.7 ? clamp(a, -1.1, 1.1) : 0; }
  // ---- perigo e reação
  private danger(c: Citizen, s: Scene): void {
    if (c.d > 60) return; const down = c.act === 'cai' || c.act === 'levanta'; for (const m of s.movers) {
      const rx = c.x - m.x, rz = c.z - m.z; if (Math.abs(rx) > 14 || Math.abs(rz) > 14) continue;
      if (!m.w) { // a pé: esbarrão
        if (!m.player) continue; const d = Math.hypot(rx, rz); if (d > 0.52 || down || c.duty) continue; const v = Math.hypot(m.vx, m.vz), nx = d > 0.01 ? rx / d : 1, nz = d > 0.01 ? rz / d : 0, into = m.vx * nx + m.vz * nz; if (c.act !== 'sentado') { c.x += nx * (0.52 - d); c.z += nz * (0.52 - d); } if (into > 0.5 && s.time - c.last > 1.6) { c.last = s.time; c.foe = m; c.from = { x: m.x, z: m.z }; const hard = v > 3; if (c.act !== 'sentado') { c.vx = nx * (hard ? 2.4 : 0.9); c.vz = nz * (hard ? 2.4 : 0.9); if (hard) { c.act = 'empurrado'; c.t = 0; c.pose.play('empurrao', 0.08); } else { c.act = 'xinga'; c.t = 0; c.until = 1.6; c.pose.play(this.r.chance(0.5) ? 'xinga' : 'conversa', 0.2); } } this.events.push({ kind: hard ? 'empurrao' : 'esbarrao', who: c, by: m, speed: v }); } continue;
      }
      const v = Math.hypot(m.vx, m.vz); if (v < 0.4) { const S = Math.sin(m.yaw), C = Math.cos(m.yaw), a = rx * S + rz * C, o = rx * C - rz * S; if (a < m.front + 0.2 && a > -m.rear - 0.2 && Math.abs(o) < m.w + 0.22 && !down) { const e = Math.sign(o || 1) * (m.w + 0.24 - Math.abs(o)); c.x += C * e; c.z -= S * e; } continue; }
      const S = Math.sin(m.yaw), C = Math.cos(m.yaw), a = rx * S + rz * C, o = rx * C - rz * S, fwd = m.vx * S + m.vz * C, lat = Math.abs(o) - m.w;
      if (a < m.front + 0.25 && a > -m.rear - 0.25 && lat < 0.22) { if (down) continue; const rel = Math.hypot(m.vx - c.vx, m.vz - c.vz); if (rel > 2.4 && (m.player || m.loose)) this.knock(c, m, rel); else { const e = Math.sign(o || 1) * (0.26 - lat); c.x += C * e; c.z -= S * e; if (s.time - c.last > 2) { c.last = s.time; this.events.push({ kind: 'quase', who: c, by: m, speed: v }); } } continue; }
      if (down || c.duty || v < 5 || c.act === 'desvia' || s.time - c.last < 2.5) continue; const ahead = fwd > 0 ? a - m.front : -a - m.rear, t = ahead / Math.max(1, Math.abs(fwd)); if (t < 0 || t > 1.15 || lat > 1 || (!this.grid.blockOf(c.x, c.z) && !m.player && lat > 0.4)) continue; const alert = c.phone ? 0.45 : 0.86; if (((c.temper * 7.3 + s.time * 0.31) % 1) > alert) continue; // pulou para fora do caminho
      const e = Math.sign(o || (c.temper > 0.5 ? 1 : -1)); c.last = s.time; c.foe = m; c.from = { x: m.x, z: m.z }; c.act = 'desvia'; c.t = 0; c.vx = C * e * 4.6 * (c.gait === 'andar_idoso' ? 0.7 : 1); c.vz = -S * e * 4.6 * (c.gait === 'andar_idoso' ? 0.7 : 1); c.yaw = Math.atan2(c.vx, c.vz); c.pose.play('fugir', 0.1, 0.2); if (m.player) this.events.push({ kind: 'quase', who: c, by: m, speed: v });
    }
  }
  /** Derrubado: cai na direção da batida, desliza e depois levanta. */
  knock(c: Citizen, m: Mover, v: number): void { const k = Math.min(9, v * 0.62), S = Math.sin(m.yaw), C = Math.cos(m.yaw), o = (c.x - m.x) * C - (c.z - m.z) * S, L = Math.hypot(m.vx, m.vz) || 1; c.vx = (m.vx / L) * k + C * Math.sign(o || 1) * 1.6; c.vz = (m.vz / L) * k - S * Math.sign(o || 1) * 1.6; c.act = 'cai'; c.t = 0; c.lie = 2.6 + Math.min(9, v * 0.5); c.foe = m; c.from = { x: m.x, z: m.z }; c.yaw = Math.atan2(-c.vx, -c.vz); c.phone = false; c.lead = null; c.pose.play('cair', 0.07); this.events.push({ kind: 'atropelamento', who: c, by: m, speed: v }); }
  /** Depois do susto: briga, xinga ou vai embora. */
  private answer(c: Citizen): void { c.t = 0; c.vx *= 0.3; c.vz *= 0.3; if (!c.aims.length || c.leg?.cross) this.lost(c); if (c.brave > 0.72 && c.foe?.player && !c.foe.w) { c.act = 'encara'; c.until = 5; } else if (c.temper > 0.18) { c.act = 'xinga'; c.until = 2.6; c.pose.play('xinga', 0.2); } else this.run(c, c.from); }
  run(c: Citizen, from: { x: number; z: number }): void { if (c.duty) { this.resume(c); return; } c.act = 'foge'; c.t = 0; c.until = this.r.range(5, 9); c.from = { ...from }; c.phone = false; c.lead = null; if (c.seat && !c.vendor) { this.seats.delete(c.seat.key); c.seat = null; } if (!c.vendor) c.home = null; this.away(c); }
  /** Foge pela calçada, para longe. */
  private away(c: Citizen): void { if (c.plaza && inside(c.plaza, c.x, c.z, -WALK)) { const b = c.plaza, a = Math.atan2(c.x - c.from.x, c.z - c.from.z) + this.r.range(-0.5, 0.5); c.aims = [[clamp(c.x + Math.sin(a) * 26, b.x0 + 3, b.x1 - 3), clamp(c.z + Math.cos(a) * 26, b.z0 + 3, b.z1 - 3)]]; return; } this.lost(c); const b = c.leg?.to.b; if (!b) return; const l = ([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz): Corner => ({ b, sx, sz }))).map((q) => { const [x, z] = cornerAt(q, c.lane), far = Math.hypot(x - c.from.x, z - c.from.z), n = c.aims[0]!, along = Math.min(Math.abs(x - n[0]), Math.abs(z - n[1])) < 0.6; return { q, x, z, k: along ? far - Math.hypot(x - n[0], z - n[1]) * 0.5 : -1e9 }; }).sort((p, q) => q.k - p.k)[0]!; c.leg = { to: l.q, cross: null }; c.at = null; c.aims = [c.aims[0]!, [l.x, l.z]]; }
  /** Barulho ou crime por perto. Cada um reage do seu jeito; devolve quem viu. */
  alarm(kind: Deed, by: Mover, x: number, z: number, radius: number, sees: (c: Citizen) => boolean): Citizen[] {
    const out: Citizen[] = [], r = this.r, grave = kind === 'atropelamento'; let calls = Math.max(0, this.list.filter((c) => c.act === 'liga').length - 1), films = Math.max(0, this.list.filter((c) => c.act === 'filma').length - 1); for (const c of this.list) {
      const d = Math.hypot(c.x - x, c.z - z); if (d > radius || c.duty || c.act === 'cai' || c.act === 'levanta' || c.act === 'foge' || c.act === 'liga' || c.act === 'desvia' || !sees(c)) continue; out.push(c); if (c.act === 'empurrado' || (c.calm > 0 && !grave)) continue; c.foe = by; c.from = { x: by.x, z: by.z }; const roll = r.next(), set = (a: Act, clip: string, s: number, phone = false): void => { c.act = a; c.t = 0; c.until = s; c.phone = phone; c.pose.play(clip, 0.3, a === 'liga' || a === 'filma' ? r.next() : 0); if (!c.aims.length) this.lost(c); };
      if (grave) { if (d > 3 && calls < 3 && c.brave > 0.35 && roll < 0.55) { calls++; c.crime = 1; set('liga', 'parado_liga', r.range(5, 8), true); } else if (d > 5 && films < 4 && roll < 0.75) { films++; set('filma', 'filma', r.range(5, 9), true); } else if (c.brave < 0.3 && d < 8) set('medo', 'medo', r.range(1.2, 2.5)); else if (c.brave > 0.86) set('xinga', 'xinga', 3.5); else this.run(c, { x, z }); }
      else if (kind === 'batida') { if (calls < 1 && roll < 0.22 && d > 4) { calls++; c.crime = 1; set('liga', 'parado_liga', r.range(5, 8), true); } else if (films < 3 && roll < 0.5) { films++; set('filma', 'filma', r.range(4, 8), true); } else if (roll < 0.65 && d < 9) this.run(c, { x, z }); else set('xinga', 'xinga', 2.4); }
      else if (kind === 'empurrao' && calls < 1 && roll < 0.16 && d > 3) { calls++; c.crime = 1; set('liga', 'parado_liga', r.range(5, 8), true); }
      else if (roll < 0.35 && d < 12) set('xinga', 'xinga', 2.2); else c.foe = null;
    } return out;
  }
  /** Chapéu, bolsa e mochila ligados. */ static wears(c: Citizen, p: keyof typeof PART): boolean { return ((c.look.parts >> PART[p]) & 1) === 1; }
}
