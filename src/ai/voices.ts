import type { Random } from '../core/random';

export type Topic = 'esbarrao' | 'empurrao' | 'quase' | 'buzina' | 'encara' | 'xinga' | 'liga' | 'filma' | 'foge' | 'levantou' | 'fechada' | 'batida' | 'taxi' | 'vendedor' | 'conversa' | 'pare' | 'multa';
type Raw = string | { t: string; p: number };
export type Lines = Record<Topic, Raw[]>;
export interface Said { id: number; who: string; text: string; topic: Topic; left: number }
/** Assunto mais importante interrompe o menos importante. */
const WEIGHT: Record<Topic, number> = { conversa: 0, vendedor: 0, filma: 1, foge: 1, buzina: 1, xinga: 2, esbarrao: 2, fechada: 2, liga: 3, quase: 3, taxi: 3, encara: 3, batida: 3, empurrao: 3, levantou: 3, multa: 4, pare: 4 };
/** Quem fala o quê na rua. Uma legenda por vez, e ninguém repete o que acabou de ser dito. */
export class Voices {
  now: Said | null = null; swear = true; private readonly recent = new Map<Topic, number[]>(); private readonly quiet = new Map<number, number>(); private gap = 0; private n = 0;
  constructor(private readonly lines: Lines, private readonly r: Random) {}
  clear(): void { this.now = null; this.quiet.clear(); this.gap = 0; }
  /** Uma fala do assunto que não foi ouvida há pouco. */
  pick(topic: Topic): string | null {
    const all = this.lines[topic].map((l, i) => ({ i, t: typeof l === 'string' ? l : l.t, p: typeof l === 'string' ? 0 : l.p })).filter((l) => this.swear || !l.p); if (!all.length) return null; const old = this.recent.get(topic) ?? [], keep = Math.max(1, Math.floor(all.length * 0.7)), last = old.slice(-keep), l = this.r.pick(all.filter((q) => !last.includes(q.i)).length ? all.filter((q) => !last.includes(q.i)) : all.filter((q) => q.i !== old.at(-1))); if (!l) return null; old.push(l.i); if (old.length > 24) old.shift(); this.recent.set(topic, old); return l.t;
  }
  /** `d`: distância até o jogador, em metros. Devolve se a fala saiu. */
  say(topic: Topic, id: number, who: string, d: number): boolean {
    const w = WEIGHT[topic], reach = w === 0 ? 5.5 : w === 1 ? 11 : 20; if (d > reach || (this.quiet.get(id) ?? 0) > 0) return false; if (this.now ? w <= WEIGHT[this.now.topic] : this.gap > 0 && w < 3) return false; const text = this.pick(topic); if (!text) return false; this.now = { id: ++this.n, who, text, topic, left: 1.5 + text.length * 0.052 }; this.quiet.set(id, w === 0 ? 24 : 5); return true;
  }
  step(dt: number): void { for (const [k, v] of this.quiet) if (v <= dt) this.quiet.delete(k); else this.quiet.set(k, v - dt); this.gap = Math.max(0, this.gap - dt); if (this.now && (this.now.left -= dt) <= 0) { this.now = null; this.gap = 1.1; } }
}
