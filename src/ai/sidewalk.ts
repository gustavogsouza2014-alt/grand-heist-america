import type { Random } from '../core/random';
import { hi, lo, type Block, type Grid } from '../world/grid';
import type { Axis } from './signals';

/** Canto de uma quadra: `sx` e `sz` dizem qual (-1 oeste ou norte, 1 leste ou sul). */
export interface Corner { b: Block; sx: 1 | -1; sz: 1 | -1 }
/** Próximo trecho de quem anda: pela calçada até outro canto, ou pela faixa até a quadra da frente. */
export interface Leg { to: Corner; cross: null | { axis: Axis; width: number; /** Avenida ou rua atravessada: posição do eixo dela. */ road: number } }
export const cornerAt = (c: Corner, o: number): [number, number] => [c.sx < 0 ? c.b.x0 + o : c.b.x1 - o, c.sz < 0 ? c.b.z0 + o : c.b.z1 - o];
/** Distância da faixa de pedestres até a esquina, ao longo da calçada. */
export const ZEBRA = 2.4;
/** Trechos que saem de um canto. */
export function legs(g: Grid, c: Corner): Leg[] {
  const { b, sx, sz } = c, out: Leg[] = [{ to: { b, sx: -sx as 1 | -1, sz }, cross: null }, { to: { b, sx, sz: -sz as 1 | -1 }, cross: null }], i = sx < 0 ? b.i0 : b.i1 + 1, j = sz < 0 ? b.j0 : b.j1 + 1, ci = sx < 0 ? b.i0 : b.i1, cj = sz < 0 ? b.j0 : b.j1;
  const over = (p: number, q: number, d: Corner['sx'], e: Corner['sz'], axis: Axis, r: { c: number; w: number }): void => { const n = g.blockAt(p, q); if (!n || n === b) return; const edge = axis === 'x' ? (d < 0 ? n.i0 === p : n.i1 === p) && (e < 0 ? n.j0 === q : n.j1 === q) : (d < 0 ? n.i0 === p : n.i1 === p) && (e < 0 ? n.j0 === q : n.j1 === q); if (edge) out.push({ to: { b: n, sx: d, sz: e }, cross: { axis, width: r.w, road: r.c } }); };
  over(ci + sx, cj, -sx as 1 | -1, sz, 'x', g.X[i]!); over(ci, cj + sz, sx, -sz as 1 | -1, 'z', g.Z[j]!); return out;
}
/** Pontos onde se espera e onde se chega na faixa. `k`: posição na largura da faixa, -1 a 1. */
export function zebra(from: Corner, l: Leg, k: number): { wait: [number, number]; end: [number, number] } {
  const c = l.cross!, at = (q: Corner, o: number): [number, number] => { const w = ZEBRA + k * 1.05; return c.axis === 'x' ? [q.sx < 0 ? q.b.x0 + o : q.b.x1 - o, q.sz < 0 ? q.b.z0 + w : q.b.z1 - w] : [q.sx < 0 ? q.b.x0 + w : q.b.x1 - w, q.sz < 0 ? q.b.z0 + o : q.b.z1 - o]; }; return { wait: at(from, 0.55), end: at(l.to, 0.7) };
}
/** Ponto qualquer da calçada em volta da quadra: `t` metros a partir do canto noroeste, no sentido oeste → sul. */
export function around(b: Block, side: 'W' | 'E' | 'N' | 'S', t: number, o: number): { x: number; z: number; /** Direção da rua, vista da calçada. */ out: number; a: Corner; c: Corner } {
  const C = (sx: 1 | -1, sz: 1 | -1): Corner => ({ b, sx, sz }); if (side === 'W') return { x: b.x0 + o, z: b.z0 + t, out: -Math.PI / 2, a: C(-1, -1), c: C(-1, 1) }; if (side === 'E') return { x: b.x1 - o, z: b.z0 + t, out: Math.PI / 2, a: C(1, -1), c: C(1, 1) }; if (side === 'N') return { x: b.x0 + t, z: b.z0 + o, out: Math.PI, a: C(-1, -1), c: C(1, -1) }; return { x: b.x0 + t, z: b.z1 - o, out: 0, a: C(-1, 1), c: C(1, 1) };
}
export const sideLength = (b: Block, s: 'W' | 'E' | 'N' | 'S'): number => (s === 'W' || s === 'E' ? b.z1 - b.z0 : b.x1 - b.x0);
export const SIDES = ['W', 'E', 'N', 'S'] as const;
/** Sorteia o próximo trecho: raramente volta por onde veio, e atravessa cerca de metade das vezes. */
export function pickLeg(g: Grid, at: Corner, from: Corner | null, r: Random): Leg {
  const same = (p: Corner, q: Corner): boolean => p.b === q.b && p.sx === q.sx && p.sz === q.sz, l = legs(g, at).filter((q) => !from || !same(q.to, from)), over = l.filter((q) => q.cross), stay = l.filter((q) => !q.cross); return over.length && (r.chance(0.55) || !stay.length) ? r.pick(over) : r.pick(stay.length ? stay : l);
}
/** Está em cima de alguma rua da malha? */
export const inRoad = (g: Grid, x: number, z: number, m = 0): boolean => g.X.some((q) => x > lo(q) + m && x < hi(q) - m) || g.Z.some((q) => z > lo(q) + m && z < hi(q) - m);
