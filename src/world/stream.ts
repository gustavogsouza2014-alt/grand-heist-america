import { Mesh, type Material, type Scene } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import type { Physics } from '../physics/physics';
import type { Bucket, Sink } from './buildings';
import { grids, WORLD } from './atlas';
import { buildStretch, collideStretch, stretches, stretchFurniture, type Stretch } from './crossings';
import { empty, furniture, type Furniture } from './furniture';
import { rectDistance, type Block } from './grid';
import { buildNear, buildSector, homePosts, sectorsOf, shoreSolids, solids, type Sector } from './ground';
import { wildlife } from './interior';
import { buildChunk, buildChunkNear, collideChunk } from './land';
import type { Rect } from './layout';
import { chunks, LAND, type Chunk } from './terrain';
import { Mesher } from './mesher';

const ALPHA = new Set<Bucket>(['sombra', 'marca']), PLAIN = new Set<Bucket>(['luz', 'vitrine', 'vidro', 'sombra', 'agua', 'tunel']), ORDER: Partial<Record<Bucket, number>> = { sombra: 1, marca: 2, vidro: 4 };
/** O que some primeiro com a distância, em metros. */
const REACH: Partial<Record<Bucket, number>> = { marca: 150, nome: 70, vitrine: 170, fino: 130, agua: 400, letra: 210 }, /** Peças que fazem sombra mesmo de longe. */ CAST = new Set<Bucket>(['fachada', 'torre', 'estrutura', 'lata', 'mata']);
/** No modo leve, miudezas do interior somem mais cedo. */
const WILD: Partial<Record<Bucket, number>> = { liso: 130, fino: 70, vitrine: 130, letra: 110, janela: 170 };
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
  const f = furniture(b), y = 0.1, out = solids(b).map((s) => p.box(s)); for (const s of f.lamps) out.push(p.post(s.x, y, s.z, 0.16, 6)); for (const s of f.signals) out.push(p.post(s.x, y, s.z, 0.15, 6)); for (const s of f.trees) out.push(p.post(s.x, y, s.z, 0.17, 4)); for (const s of f.fixed.hidrante) out.push(p.post(s.x, y, s.z, 0.28, 0.9)); for (const s of f.fixed.caixa_eletrica) out.push(p.post(s.x, y, s.z, 0.42, 1.3)); for (const s of f.fixed.banco) out.push(p.box({ x: s.x, y: 0.45, z: s.z, hx: 0.9, hy: 0.35, hz: 0.28, yaw: s.yaw })); return out;
}
export interface Unit { meshes: Mesh[]; job: Iterator<void> | null; dead: boolean; rect: Rect }
const PHYS = 90, PHYS_OUT = 120;

/** Carrega e descarrega a cidade em volta do jogador, em fatias curtas. */
export class Stream {
  readonly sectors = new Map<Shell['key'], Unit>(); readonly near = new Map<Cell['key'], Unit>(); private readonly bodies = new Map<Cell['key'], RAPIERNS.Collider[]>(); radius = 90; far = 430; detailShadows = false; fine = 90; /** Maior fatia de trabalho já feita em um quadro, em ms. */ worst = 0;
  constructor(private readonly scene: Scene, private readonly physics: Physics, private readonly mats: Record<Bucket, Material>) { for (const g of grids) for (const s of shoreSolids(g)) physics.box(s); { const { x0, x1, z0, z1 } = WORLD, y = 40, h = 60; for (const [x, z, hx, hz] of [[x0 + 10, (z0 + z1) / 2, 2, 1200], [(x0 + x1) / 2, z0 + 10, 1800, 2]] as const) physics.box({ x, y, z, hx, hy: h, hz, friction: 0 }); } for (const p of homePosts()) physics.post(p.x, 0, p.z, p.r, p.h); }
  private *assemble(u: Unit, fill: (k: Sink) => Generator<void>, shell: boolean): Generator<void> {
    const bins = new Map<Bucket, Mesher>(); yield* fill({ get: (b) => { let m = bins.get(b); if (!m) bins.set(b, (m = new Mesher(ALPHA.has(b)))); return m; } });
    for (const [b, m] of bins) { if (!m.count) continue; const mesh = new Mesh(m.geometry(), this.mats[b]); mesh.name = `${b}|${shell ? 'setor' : 'perto'}`; mesh.userData.b = b; mesh.matrixAutoUpdate = false; mesh.receiveShadow = !PLAIN.has(b) || b === 'agua'; mesh.castShadow = shell ? CAST.has(b) : this.detailShadows && (b === 'liso' || b === 'fino'); mesh.renderOrder = ORDER[b] ?? 0; if (u.dead) { mesh.geometry.dispose(); return; } u.meshes.push(mesh); this.scene.add(mesh); yield; }
  }
  private drop(u: Unit): void { u.dead = true; for (const m of u.meshes) { this.scene.remove(m); m.geometry.dispose(); } }
  /** Escolhe o que deve existir. O chão em volta do carro do jogador (`car`) nunca é descarregado. (ax, az) é onde o jogador estará em instantes. */
  want(x: number, z: number, ax: number, az: number, car?: { x: number; z: number }): void {
    const d = (r: Rect): number => Math.min(rectDistance(r, x, z), rectDistance(r, ax, az));
    for (const { key: s, rect, build } of shells) { const q = d(rect); if (q > this.far + 90 && !this.sectors.has(s)) continue; const u = this.sectors.get(s); if (!u && q < this.far) { const n: Unit = { meshes: [], job: null, dead: false, rect }; n.job = this.assemble(n, build, true); this.sectors.set(s, n); } else if (u && q > this.far + 90) { this.drop(u); this.sectors.delete(s); } }
    for (const c of cells) { const b = c.key, q = d(c.rect), p = car ? Math.min(q, rectDistance(c.rect, car.x, car.z) + 60) : q; if (q > 300 && p > 300 && !this.near.has(b) && !this.bodies.has(b)) continue; const u = this.near.get(b); if (!u && c.near && q < this.radius) { const n: Unit = { meshes: [], job: null, dead: false, rect: c.rect }; n.job = this.assemble(n, c.near, false); this.near.set(b, n); } else if (u && q > this.radius + 45) { this.drop(u); this.near.delete(b); }
      const has = this.bodies.get(b); if (!has && p < PHYS) this.bodies.set(b, c.collide(this.physics)); else if (has && p > PHYS_OUT) { for (const k of has) this.physics.world.removeCollider(k, false); this.bodies.delete(b); } }
  }
  /** Trabalha até `ms` milissegundos, do mais perto para o mais longe. */
  work(ms: number, x: number, z: number): void {
    const t0 = performance.now(), jobs = [...[...this.sectors.values()].filter((u) => u.job).map((u) => ({ u, d: rectDistance(u.rect, x, z) })), ...[...this.near.values()].filter((u) => u.job).map((u) => ({ u, d: rectDistance(u.rect, x, z) + 1 }))].sort((a, b) => a.d - b.d); if (!jobs.length) return;
    for (const j of jobs) while (j.u.job) { if (j.u.job.next().done) j.u.job = null; if (performance.now() - t0 >= ms) { this.worst = Math.max(this.worst, performance.now() - t0); return; } }
    this.worst = Math.max(this.worst, performance.now() - t0);
  }
  get pending(): number { let n = 0; for (const u of [...this.sectors.values(), ...this.near.values()]) if (u.job) n++; return n; }
  /** Esconde detalhes que não se veem de longe. */
  show(x: number, z: number): void { const low = this.radius < 40; for (const u of this.sectors.values()) { const d = rectDistance(u.rect, x, z); const wild = low && u.rect.x1 <= LAND.x1 && u.rect.z1 <= LAND.z1; for (const m of u.meshes) { const k = m.userData.b as Bucket; m.visible = d < (wild ? WILD[k] ?? 1e9 : (REACH[k] ?? 1e9)); } } for (const u of this.near.values()) { const d = rectDistance(u.rect, x, z); for (const m of u.meshes) { const k = m.userData.b as Bucket; m.visible = k === 'fino' || k === 'capim' || k === 'mata' ? d < this.fine : k === 'marca' || k === 'sombra' || k === 'aco' ? d < (low ? 9 : 60) : low && k === 'vidro' ? false : k === 'janela' || k === 'vitrine' || k === 'vidro' || k === 'placa' ? d < this.radius + 20 : true; m.castShadow = this.detailShadows && (k === 'liso' || k === 'fino') && d < 14; } } }
}
