import type RAPIERNS from '@dimforge/rapier3d-compat';
import type { Physics } from '../physics/physics';
import type { Bucket, Sink } from './buildings';
import { grids } from './atlas';
import { buildStretch, collideStretch, stretches, stretchFurniture, type Stretch } from './crossings';
import { empty, furniture, type Furniture } from './furniture';
import type { Block } from './grid';
import { buildNear, buildSector, sectorsOf, solids, type Sector } from './ground';
import { wildlife } from './interior';
import { buildChunk, buildChunkNear, collideChunk } from './land';
import type { Rect } from './layout';
import { chunks, type Chunk } from './terrain';
import { Mesher, skin, type Packed } from './mesher';

/** Lista de tudo que existe no mundo. Não usa Three.js: o mesmo arquivo serve ao jogo e ao processo que monta as malhas. */
/** O que se vê de longe: setor de ruas, trecho de ponte ou estrada, pedaço de relevo. */
export interface Shell { key: Sector | Stretch | Chunk; rect: Rect; build: (k: Sink) => Generator<void> }
/** O que só existe em volta do jogador: detalhe fino, colisão e mobiliário. */
export interface Cell { key: Block | Stretch | Chunk; rect: Rect; near: ((k: Sink) => Generator<void>) | null; collide: (p: Physics) => RAPIERNS.Collider[]; furniture: () => Furniture }
const NOTHING = empty();
export const shells: Shell[] = [...grids.flatMap(sectorsOf).map((s) => ({ key: s, rect: s.rect, build: (k: Sink) => buildSector(k, s) })), ...stretches.map((s) => ({ key: s, rect: s.rect, build: (k: Sink) => buildStretch(k, s) })), ...chunks.map((c) => ({ key: c, rect: c.rect, build: (k: Sink) => buildChunk(k, c) }))];
export const cells: Cell[] = [...grids.flatMap((g) => g.blocks).map((b) => ({ key: b, rect: b, near: (k: Sink) => buildNear(k, b), collide: (p: Physics) => collideBlock(p, b), furniture: () => furniture(b) })), ...stretches.map((s) => ({ key: s, rect: s.rect, near: null, collide: (p: Physics) => collideStretch(p, s), furniture: () => stretchFurniture(s) })),
  // mata e luzes só depois que o relevo ficou pronto
  ...chunks.map((c) => ({ key: c, rect: c.rect, near: (k: Sink) => buildChunkNear(k, c), collide: (p: Physics) => collideChunk(p, c), furniture: () => (c.y ? wildlife(c) : NOTHING) }))];
function collideBlock(p: Physics, b: Block): RAPIERNS.Collider[] {
  const f = furniture(b), y = 0.1, out = solids(b).map((s) => p.box(s)); for (const s of f.lamps) out.push(p.post(s.x, y, s.z, 0.16, 6)); for (const s of f.signals) out.push(p.post(s.x, y, s.z, 0.15, 6)); for (const s of f.trees) out.push(p.post(s.x, y, s.z, 0.17, 4)); for (const s of f.fixed.hidrante) out.push(p.post(s.x, y, s.z, 0.28, 0.9)); for (const s of f.fixed.caixa_eletrica) out.push(p.post(s.x, y, s.z, 0.42, 1.3)); for (const s of f.fixed.banco) out.push(p.box({ x: s.x, y: 0.45, z: s.z, hx: 0.9, hy: 0.35, hz: 0.28, yaw: s.yaw })); for (const s of f.fixed.carrinho) out.push(p.box({ x: s.x, y: 0.75, z: s.z, hx: 0.85, hy: 0.62, hz: 0.42, yaw: s.yaw }), p.post(s.x + Math.cos(s.yaw) * 0.55, 1.2, s.z - Math.sin(s.yaw) * 0.55, 0.04, 1.3)); return out;
}

const ALPHA = new Set<Bucket>(['sombra', 'marca']), /** Sem textura: não precisam de coordenadas. */ BARE = new Set<Bucket>(['liso', 'fino', 'estrutura', 'mata', 'capim', 'luz', 'sombra', 'vidro']), /** Detalhes que se separam por lado da quadra. */ SIDED = new Set<Bucket>(['liso', 'fino', 'janela']);
/** Texturas empilhadas do material `muro`, na ordem. */
export const LAYERS: Bucket[] = ['tijoloA', 'tijoloB', 'tijoloC', 'pedra', 'asfalto', 'calcada'];
/** Texturas do material `campo`; nele, 255 quer dizer luz acesa. */
export const FIELD: Bucket[] = ['terra', 'tabua', 'telhado'];
export interface Part { b: Bucket; q: Packed }
/** Monta uma peça do mundo e devolve as malhas prontas. Cada `yield` é uma pausa possível entre quadros. */
export function* assemble(shell: boolean, i: number): Generator<void, Part[]> {
  /* só nas quadras fechadas por prédios: em praças, casas e no beco se vê de um lado ao outro */ const src = shell ? shells[i]!.build : cells[i]!.near!, key = shell ? shells[i]!.key : cells[i]!.key, bins = new Map<Bucket, Mesher>(), out: Part[] = []; yield* src({ get: (b) => { let m = bins.get(b); if (!m) bins.set(b, (m = new Mesher(ALPHA.has(b)))); return m; } });
  // nas quadras, as luzes vão na mesma malha dos detalhes lisos; paredes e pisos dividem um material só
  const block = 'lots' in key ? key : null, luz = bins.get('luz'), liso = bins.get('liso'); if (luz && liso && (block || 'blocks' in key)) { liso.take(luz, 0); bins.delete('luz'); }
  for (const [name, list] of [['muro', LAYERS], ['campo', FIELD]] as const) { const all = new Mesher(true); list.forEach((b, n) => { const m = bins.get(b); if (m?.count) all.take(m, n); bins.delete(b); }); const lamp = bins.get('luz'); if (name === 'campo' && all.count && lamp) { all.take(lamp, 255); bins.delete('luz'); } if (all.count) bins.set(name, all); } yield;
  const R = shell ? shells[i]!.rect : cells[i]!.rect, uv = (b: Bucket): boolean => !BARE.has(b), closed = block?.kind === 'predios' && !block.home; for (const [b, m] of bins) {
    if (!m.count) continue; if (shell || !block || !SIDED.has(b) || m.triangles < 1500) out.push({ b, q: m.pack(uv(b)) });
    // só nas quadras fechadas por prédios: em praças, casas e no beco se vê de um lado ao outro
    else if (closed) { const [face, core] = m.divide(2, skin(R)); yield; if (face!.count) { out.push({ b, q: face!.pack(uv(b), R) }); yield; } if (core!.count) out.push({ b, q: core!.pack(uv(b)) }); }
    else if (m.triangles < 12000) out.push({ b, q: m.pack(uv(b)) }); else { const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2; for (const q of m.divide(4, (x, z) => (x > cx ? 1 : 0) + (z > cz ? 2 : 0))) { yield; if (q.count) out.push({ b, q: q.pack(uv(b)) }); } } yield;
  }
  return out;
}
