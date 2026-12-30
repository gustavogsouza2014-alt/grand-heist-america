import { layout, type Lot, type Rect } from './layout';
import type { RGB } from './mesher';

export type RegionId = 'manhattan' | 'brooklyn' | 'queens' | 'porto' | 'interior';
/** Uma rua reta: c é o centro, w a largura. As de X correm de norte a sul; as de Z, de leste a oeste. */
export interface Road { c: number; w: number; name: string }
export type Kind = 'predios' | 'parque' | 'praca' | 'torre' | 'casas' | 'patio';
/** Construção que não é um prédio de fachada: casa, galpão, pilha de contêineres, guindaste. */
export interface Part { t: string; x: number; z: number; w: number; d: number; h: number; yaw: number; seed: number; /** Altura do piso: a calçada, se vazio; o relevo, se NaN. */ y?: number; c?: RGB; n?: number; s?: string }
export interface Block extends Rect { id: string; i0: number; i1: number; j0: number; j1: number; kind: Kind; district: string; lots: Lot[]; parts: Part[]; home: boolean; grid: Grid }
/** Abertura na orla por onde sai uma ponte, o túnel ou uma rodovia. */
export interface Gate { side: 'W' | 'E' | 'N' | 'S'; at: number }
export const GATE_W = 12;
/** Cais flutuante: abertura estreita na grade, só para quem está a pé. */
export interface Dock { side: 'W' | 'E'; at: number; name: string }
export const DOCK_W = 3.4;
export interface Mood { /** Distância entre árvores; 0 tira todas. */ trees: number; parked: number; lamps: number; signals: number }
export interface Special { i0: number; i1: number; j0: number; j1: number; kind: Kind }
export const SEED = layout.seed, WALK = layout.sidewalk, CURB = layout.curb, WATER_Y = -2.6, QUAY = 10, /** Linhas do conjunto de placas de rua. */ NAME_ROWS = 34;
export const lo = (r: Road): number => r.c - r.w / 2, hi = (r: Road): number => r.c + r.w / 2;
export const road = (a: number, b: number, name: string): Road => ({ c: (a + b) / 2, w: b - a, name });
export const hash = (...n: number[]): number => n.reduce((a, b) => Math.imul(a ^ Math.round(b * 8), 0x5bd1e995) ^ (a >>> 13), SEED) >>> 1;
export const inside = (r: Rect, x: number, z: number, m = 0): boolean => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
export const rectDistance = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
const nearest = (l: Road[], v: number): number => { let b = 0; l.forEach((r, i) => { if (Math.abs(r.c - v) < Math.abs(l[b]!.c - v)) b = i; }); return b; };

/** Região de ruas em malha, cercada por um calçadão com grade e aberturas para as pontes. */
export class Grid {
  /** Borda da região: calçadão, grade e água. */ readonly shore: Rect; readonly blocks: Block[] = []; readonly mood: Record<string, Mood> = {}; readonly areas: Record<string, string>; readonly gates: Gate[]; readonly docks: Dock[]; /** Primeira placa de rua desta malha no conjunto de placas. */ sign = 0; /** Avenidas sem vagas junto ao meio-fio. */ readonly noPark: number[] = []; private readonly cells = new Map<string, Block>();
  constructor(readonly id: RegionId, readonly name: string, readonly X: Road[], readonly Z: Road[], o: { special?: Special[]; gates?: Gate[]; docks?: Dock[]; areas: Record<string, string>; district: (x: number, z: number) => string; mood: Record<string, Mood>; kind?: Kind; home?: { i: number; j: number } }) {
    this.areas = o.areas; this.gates = o.gates ?? []; this.docks = o.docks ?? []; this.mood = o.mood; this.shore = { x0: lo(X[0]!) - QUAY, x1: hi(X.at(-1)!) + QUAY, z0: lo(Z[0]!) - QUAY, z1: hi(Z.at(-1)!) + QUAY };
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
      if (this.cells.has(`${i},${j}`)) continue; const s = o.special?.find((q) => q.i0 === i && q.j0 === j) ?? { i0: i, i1: i, j0: j, j1: j, kind: o.kind ?? ('predios' as Kind) };
      const b: Block = { id: `${i}-${j}`, ...s, x0: hi(X[s.i0]!), x1: lo(X[s.i1 + 1]!), z0: hi(Z[s.j0]!), z1: lo(Z[s.j1 + 1]!), lots: [], parts: [], district: '', home: i === o.home?.i && j === o.home.j, grid: this }; b.district = o.district((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
      this.blocks.push(b); for (let p = s.i0; p <= s.i1; p++) for (let q = s.j0; q <= s.j1; q++) this.cells.set(`${p},${q}`, b);
    }
  }
  blockAt(i: number, j: number): Block | undefined { return this.cells.get(`${i},${j}`); }
  /** O trecho da avenida i entre as ruas j e j+1 existe? Dentro do parque, não. */
  hasV(i: number, j: number): boolean { if (j < 0 || j >= this.Z.length - 1) return false; const a = this.blockAt(i - 1, j), b = this.blockAt(i, j); return !(a && a === b); }
  hasH(i: number, j: number): boolean { if (i < 0 || i >= this.X.length - 1) return false; const a = this.blockAt(i, j - 1), b = this.blockAt(i, j); return !(a && a === b); }
  contains(x: number, z: number, m = 0): boolean { return inside(this.shore, x, z, m); }
  blockOf(x: number, z: number): Block | null { const i = this.X.findIndex((r, k) => x > hi(r) && k < this.X.length - 1 && x < lo(this.X[k + 1]!)), j = this.Z.findIndex((r, k) => z > hi(r) && k < this.Z.length - 1 && z < lo(this.Z[k + 1]!)); if (i >= 0 && j >= 0) return this.blockAt(i, j) ?? null; return this.blocks.find((b) => (b.i0 !== b.i1 || b.j0 !== b.j1) && inside(b, x, z)) ?? null; }
  /** Trecho de rua que atravessa o calçadão até a ponte. */
  gateRect(g: Gate): Rect { const s = this.shore, a = g.at - GATE_W / 2, b = g.at + GATE_W / 2; return g.side === 'W' ? { x0: s.x0, x1: s.x0 + QUAY, z0: a, z1: b } : g.side === 'E' ? { x0: s.x1 - QUAY, x1: s.x1, z0: a, z1: b } : g.side === 'N' ? { x0: a, x1: b, z0: s.z0, z1: s.z0 + QUAY } : { x0: a, x1: b, z0: s.z1 - QUAY, z1: s.z1 }; }
  onRoad(x: number, z: number): boolean { const s = this.shore; return (inside(s, x, z, -QUAY) && !this.blockOf(x, z)) || this.gates.some((g) => inside(this.gateRect(g), x, z)); }
  nearestX(x: number): number { return nearest(this.X, x); } nearestZ(z: number): number { return nearest(this.Z, z); }
  corner(x: number, z: number): string { return `${this.X[this.nearestX(x)]!.name} com ${this.Z[this.nearestZ(z)]!.name}`; }
}
/** Partes de [a, b] fora das aberturas do lado indicado. */
export function between(a: number, b: number, gates: readonly { side: string; at: number }[], side: Gate['side'], w = GATE_W): [number, number][] { const out: [number, number][] = []; let s = a; for (const g of gates.filter((q) => q.side === side && q.at + w / 2 > a && q.at - w / 2 < b).sort((p, q) => p.at - q.at)) { if (g.at - w / 2 > s) out.push([s, g.at - w / 2]); s = g.at + w / 2; } if (b > s) out.push([s, b]); return out; }
