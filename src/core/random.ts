/** Sorteio com semente: a mesma cidade em todos os aparelhos. */
export class Random {
  constructor(private s: number) {}
  /** Volta ao começo da sequência. */
  reseed(s: number): void { this.s = s; }
  next(): number { this.s = (this.s + 0x6d2b79f5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.next() * l.length)]!; }
  chance(p: number): boolean { return this.next() < p; }
}
