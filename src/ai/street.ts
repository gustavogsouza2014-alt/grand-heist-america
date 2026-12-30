import type { Random } from '../core/random';
import type { Fleet } from '../vehicles/fleet';
import type { Citizen, Deed, Folk, Mover } from './folk';
import { Law, WEIGHT, type Fact, type Looks, type Offence } from './law';
import type { Patrols } from './patrol';
import type { Car, Traffic } from './traffic';
import { Voices, type Lines, type Topic } from './voices';

export interface Noise { kind: 'buzina' | 'baque' | 'queda'; x: number; z: number; /** Tom da buzina ou força do baque. */ v: number; len: number }
export interface Around { x: number; z: number; time: number; looks: Looks; open: (e: { x: number; z: number }, x: number, z: number) => boolean; player: Mover | null; /** O jogador está buzinando. */ horn: boolean }
/** Junta o que aconteceu na rua e decide quem fala, quem se assusta e quem chama a polícia. */
export class Street {
  readonly voices: Voices; readonly law = new Law(); readonly noises: Noise[] = []; private readonly calls = new Map<Citizen, Fact>(); private readonly was = new WeakMap<Citizen, string>(); private readonly cause = new WeakMap<Citizen, Deed>(); private toot = 0; private chat = 0; /** Batidas do jogador em pessoas neste passo, para o carro sentir. */ readonly bumps: { speed: number }[] = [];
  constructor(lines: Lines, r: Random, private readonly folk: Folk, private readonly t: Traffic, private readonly fleet: Fleet, private readonly cops: Patrols) { this.voices = new Voices(lines, r); }
  clear(): void { this.voices.clear(); this.law.clear(); this.cops.clear(this.folk); this.calls.clear(); this.noises.length = this.bumps.length = 0; }
  private far(p: { x: number; z: number }, a: Around): number { return Math.hypot(p.x - a.x, p.z - a.z); }
  private driver(c: Car): string { return c.guest ? 'Policial' : this.t.models[c.kind]!.colors.length === 1 ? 'Taxista' : 'Motorista'; }
  /** Algo grave: assusta quem viu; quem ligar leva a descrição para a polícia. Patrulha que viu avisa na hora. */
  private crime(kind: Offence, x: number, z: number, radius: number, a: Around, boost = 1): void {
    const by = a.player; if (!by) return; const L = a.looks, desc = (certainty: number, origin: Fact['origin']): Fact => ({ kind, origin, x, z, time: a.time, certainty, weight: (WEIGHT[kind] ?? 0) * boost, ...(L.car ? { car: L.car, color: L.color } : { coat: L.coat }) }), cop = this.cops.eyes().some((e) => Math.hypot(e.x - x, e.z - z) < 46 && a.open(e, x, z)); if (kind === 'viatura' || cop) this.law.report(desc(1, 'viu'));
    if (kind === 'viatura' || kind === 'fuga') return; for (const c of this.folk.alarm(kind, by, x, z, radius, (q) => a.open(q, x, z))) { this.cause.set(c, kind); if (c.crime === 1 && !this.calls.has(c)) this.calls.set(c, desc(c.d < 18 ? 1 : 0.85, 'rádio')); }
  }
  step(dt: number, a: Around): void {
    this.voices.step(dt); const V = this.voices, folk = this.folk; this.toot = Math.max(0, this.toot - dt); this.chat -= dt;
    for (const e of folk.events) { if (e.kind === 'atropelamento') this.noises.push({ kind: 'queda', x: e.who.x, z: e.who.z, v: Math.min(1, e.speed / 12), len: 0 }); if (!e.by.player) continue; this.cause.set(e.who, e.kind); const d = this.far(e.who, a);
      if (e.kind === 'esbarrao') V.say('esbarrao', e.who.slot, this.name(e.who), d); else if (e.kind === 'empurrao') { V.say('empurrao', e.who.slot, this.name(e.who), d); this.crime('empurrao', e.who.x, e.who.z, 11, a); } else if (e.kind === 'quase') V.say('quase', e.who.slot, this.name(e.who), d); else if (e.kind === 'atropelamento') { this.bumps.push({ speed: e.speed }); this.crime('atropelamento', e.who.x, e.who.z, 38, a, e.speed > 9 ? 1.25 : 1); } } folk.events.length = 0;
    // mudou de atitude: fala o que cabe
    for (const c of folk.list) { const old = this.was.get(c); if (old !== c.act) { this.was.set(c, c.act); if (old === undefined || c.d > 20) continue; const T: Partial<Record<string, Topic>> = { encara: 'encara', liga: 'liga', filma: 'filma', foge: 'foge' }, k = c.act === 'xinga' ? (old === 'levanta' ? 'levantou' : this.cause.get(c) === 'buzina' ? 'buzina' : 'xinga') : old === 'levanta' ? 'levantou' : T[c.act]; if (k && c.foe) V.say(k, c.slot, this.name(c), c.d); } }
    if (this.chat <= 0) { this.chat = 1.5; const near = folk.list.filter((c) => c.d < 5.5 && (c.vendor || c.idle === 'conversa' || c.idle === 'sentado_fala') && (c.act === 'parado' || c.act === 'sentado')).sort((p, q) => p.d - q.d)[0]; if (near) V.say(near.vendor ? 'vendedor' : 'conversa', near.slot, this.name(near), near.d); }
    for (const h of this.t.honks) { const c = h.car, d = this.far(c, a); if (d < 90) this.noises.push({ kind: 'buzina', x: c.x, z: c.z, v: 310 + ((c.id * 37) % 9) * 24, len: c.horn }); if (h.why === 'jogador' || (h.why === 'desvio' && c.who?.player)) V.say(this.driver(c) === 'Taxista' && c.temper > 0.4 ? 'taxi' : 'fechada', c.id, this.driver(c), d); } this.t.honks.length = 0;
    const pace = a.player ? Math.hypot(a.player.vx, a.player.vz) : 0; for (const h of this.fleet.crashes) { const c = h.car, d = this.far(c, a); this.noises.push({ kind: 'baque', x: c.x, z: c.z, v: Math.min(1, h.dv / 9), len: 0 }); if (h.by !== 'jogador' || pace < 2) continue; if (c.guest) { if (h.dv > 1.6) this.crime('viatura', c.x, c.z, 0, a); continue; } if (h.dv > 1.2) V.say(this.driver(c) === 'Taxista' ? 'taxi' : 'batida', c.id, this.driver(c), d); if (h.dv > 2.6) this.crime('batida', c.x, c.z, 26, a, h.dv > 7 ? 1.4 : 1); } this.fleet.crashes.length = 0;
    if (a.horn && a.player && this.toot <= 0) { this.toot = 1.6; const S = Math.sin(a.player.yaw), C = Math.cos(a.player.yaw); for (const c of folk.alarm('buzina', a.player, a.x + S * 7, a.z + C * 7, 12, (q) => a.open(q, a.x, a.z))) this.cause.set(c, 'buzina'); }
    // quem ligou até o fim passa o recado; quem foi interrompido, não
    for (const [c, f] of this.calls) if (c.crime === 2) { this.law.report(f); c.crime = 0; this.calls.delete(c); } else if (c.act !== 'liga' || !folk.list.includes(c)) { c.crime = 0; this.calls.delete(c); }
    for (const k of this.cops.calls) { const o = k.unit.officer; V.say(k.topic, k.unit.car.id, 'Policial', this.far(o ?? k.unit.car, a)); } this.cops.calls.length = 0;
  }
  /** Alguém está ao telefone com a polícia agora. */ get calling(): number { return this.calls.size; }
  private name(c: Citizen): string { return c.duty ? 'Policial' : c.vendor ? 'Vendedor' : 'Pedestre'; }
}
