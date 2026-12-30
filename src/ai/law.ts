import { clamp, wrap } from '../core/math';
import type { Deed } from './folk';

/** O que dá para descrever de alguém: veículo e cor (vazios a pé) e a roupa. */
export interface Looks { car: string; color: string; coat: string }
export type Offence = Deed | 'viatura' | 'fuga';
/** Um fato que a polícia recebeu. Ela só sabe o que está aqui. */
export interface Fact { kind: Offence; origin: 'viu' | 'rádio'; x: number; z: number; time: number; /** 0 a 1. */ certainty: number; weight: number; car?: string; color?: string; coat?: string }
export interface Eye { x: number; z: number; yaw: number; foot: boolean }
export interface Me { x: number; z: number; speed: number; looks: Looks }
export const LEVELS = ['', 'Suspeita', 'Busca'] as const;
/** Quanto cada coisa pesa. A soma decide o nível. */
export const WEIGHT: Partial<Record<Offence, number>> = { empurrao: 0.5, batida: 0.7, atropelamento: 1, viatura: 1.6, fuga: 1.6 };
const TOP = 2, SIGHT = 46, CONE = 1.15, HOLD = 62, CALM = { 1: 22, 2: 42 } as const;

/** O que a polícia sabe e pensa. Nunca pergunta onde o jogador está: só usa relatos e o que uma patrulha viu. */
export class Law {
  level: 0 | 1 | 2 = 0; score = 0; /** Último lugar conhecido. */ last: { x: number; z: number; time: number } | null = null; readonly known: { car?: string; color?: string; coat?: string } = {}; /** Alguma patrulha está vendo agora. */ seen = false; /** Tempo sem pista, já com os bônus. */ cold = 0; /** A patrulha chegou ao local. */ checked = false; readonly facts: Fact[] = []; readonly notes: ('subiu' | 'viram' | 'perderam' | 'acabou' | 'fugiu')[] = []; private notice = 0; private lost = 0; private flee = 0; since = 0;
  clear(): void { this.level = 0; this.score = 0; this.last = null; this.seen = false; this.cold = this.notice = this.lost = this.flee = this.since = 0; this.checked = false; this.facts.length = 0; delete this.known.car; delete this.known.color; delete this.known.coat; }
  report(f: Fact): void {
    // várias testemunhas da mesma ocorrência confirmam, não somam
    const again = this.facts.some((o) => o.kind === f.kind && o.time === f.time && o.x === f.x && o.z === f.z); this.facts.push(f); if (this.facts.length > 12) this.facts.shift(); if (!again) this.score += f.weight * f.certainty; const was = this.level; this.level = (this.score >= 1.5 ? TOP : Math.max(1, was)) as 1 | 2; if (this.level > was) { this.notes.push('subiu'); this.since = 0; } this.cold = 0; this.checked = false; if (!this.seen || f.origin === 'viu') this.last = { x: f.x, z: f.z, time: f.time }; if (f.car) { this.known.car = f.car; this.known.color = f.color ?? ''; } if (f.coat) this.known.coat = f.coat;
  }
  /** A pessoa bate com a descrição que circula? */
  matches(l: Looks, d = 99): boolean { const k = this.known; if (l.car) return (k.car === l.car && k.color === l.color) || (d < 9 && !!k.coat && k.coat === l.coat); return !!k.coat && k.coat === l.coat; }
  /** Raio, em metros, em que procuram. */
  get radius(): number { return this.level ? Math.min(150, 40 + this.cold * 2.6) : 0; }
  /** De 0 a 1: quanto falta para desistirem. */
  get calm(): number { return this.level ? clamp(this.cold / CALM[this.level], 0, 1) : 0; }
  step(dt: number, time: number, eyes: readonly Eye[], me: Me, open: (e: { x: number; z: number }, x: number, z: number) => boolean): void {
    if (!this.level) return; this.since += dt; let sees = false, near = 99; for (const e of eyes) {
      const dx = me.x - e.x, dz = me.z - e.z, d = Math.hypot(dx, dz); if (d > (this.seen ? HOLD : SIGHT) || !open(e, me.x, me.z)) continue; near = Math.min(near, d); if (this.seen) { sees = true; continue; } if (d > 6 && Math.abs(wrap(Math.atan2(dx, dz) - e.yaw)) > (e.foot ? 1.4 : CONE)) continue; if (this.matches(me.looks, d)) { this.notice += dt / (0.3 + (d / SIGHT) * 1.3); sees = true; }
    }
    if (this.seen) {
      if (sees) { this.lost = 0; this.last = { x: me.x, z: me.z, time }; this.cold = 0; this.checked = false; const k = this.known; if (me.looks.car) { k.car = me.looks.car; k.color = me.looks.color; } if (!me.looks.car || near < 10) k.coat = me.looks.coat; if (this.level === 1) { this.flee = me.speed > 7 && near < 32 ? this.flee + dt : Math.max(0, this.flee - dt); if (this.flee > 3.2) { this.flee = 0; this.notes.push('fugiu'); this.report({ kind: 'fuga', origin: 'viu', x: me.x, z: me.z, time, certainty: 1, weight: WEIGHT.fuga! }); } } }
      else if ((this.lost += dt) > 0.8) { this.seen = false; this.notice = 0; this.flee = 0; this.notes.push('perderam'); } return;
    }
    if (!sees) this.notice = Math.max(0, this.notice - dt * 0.5); if (this.notice >= 1) { this.seen = true; this.lost = 0; this.cold = 0; this.notes.push('viram'); return; }
    const l = this.last!, far = Math.hypot(me.x - l.x, me.z - l.z) > this.radius, other = !this.matches(me.looks), rate = (1 + (far ? 0.5 : 0) + (other ? 0.8 : 0)) * (this.level === 1 && !this.checked ? 0.3 : 1); this.cold += dt * rate; if (this.cold >= CALM[this.level as 1 | 2]) { this.clear(); this.notes.push('acabou'); }
  }
}
