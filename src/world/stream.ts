import { Mesh, type Material, type Scene } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import type { Physics } from '../physics/physics';
import type { Bucket, Sink } from './buildings';
import { blocks, furniture, rectDistance, type Block } from './city';
import { buildNear, buildSector, homePosts, sectors, shoreSolids, solids, type Sector } from './ground';
import { Mesher } from './mesher';

const ALPHA = new Set<Bucket>(['sombra', 'marca']), PLAIN = new Set<Bucket>(['luz', 'vitrine', 'vidro', 'sombra', 'agua']), ORDER: Partial<Record<Bucket, number>> = { sombra: 1, marca: 2, vidro: 4 };
/** O que some primeiro com a distância, em metros. */
const REACH: Partial<Record<Bucket, number>> = { marca: 150, nome: 70, vitrine: 170, fino: 130, agua: 400 };
export interface Unit { meshes: Mesh[]; job: Iterator<void> | null; dead: boolean }
const PHYS = 90, PHYS_OUT = 120;

/** Carrega e descarrega a cidade em volta do jogador, em fatias curtas. */
export class Stream {
  readonly sectors = new Map<Sector, Unit>(); readonly near = new Map<Block, Unit>(); private readonly bodies = new Map<Block, RAPIERNS.Collider[]>(); radius = 90; far = 430; detailShadows = false; fine = 90; /** Maior fatia de trabalho já feita em um quadro, em ms. */ worst = 0;
  constructor(private readonly scene: Scene, private readonly physics: Physics, private readonly mats: Record<Bucket, Material>) { for (const s of shoreSolids()) physics.box(s); for (const p of homePosts()) physics.post(p.x, 0, p.z, p.r, p.h); }
  private *assemble(u: Unit, fill: (k: Sink) => Generator<void>, shell: boolean): Generator<void> {
    const bins = new Map<Bucket, Mesher>(); yield* fill({ get: (b) => { let m = bins.get(b); if (!m) bins.set(b, (m = new Mesher(ALPHA.has(b)))); return m; } });
    for (const [b, m] of bins) { if (!m.count) continue; const mesh = new Mesh(m.geometry(), this.mats[b]); mesh.name = `${b}|${shell ? 'setor' : 'perto'}`; mesh.userData.b = b; mesh.matrixAutoUpdate = false; mesh.receiveShadow = !PLAIN.has(b) || b === 'agua'; mesh.castShadow = shell ? b === 'fachada' || b === 'torre' : this.detailShadows && (b === 'liso' || b === 'fino'); mesh.renderOrder = ORDER[b] ?? 0; if (u.dead) { mesh.geometry.dispose(); return; } u.meshes.push(mesh); this.scene.add(mesh); yield; }
  }
  private drop(u: Unit): void { u.dead = true; for (const m of u.meshes) { this.scene.remove(m); m.geometry.dispose(); } }
  /** Escolhe o que deve existir. O chão em volta do carro do jogador (`car`) nunca é descarregado. (ax, az) é onde o jogador estará em instantes. */
  want(x: number, z: number, ax: number, az: number, car?: { x: number; z: number }): void {
    const d = (r: Block | Sector['rect']): number => Math.min(rectDistance(r, x, z), rectDistance(r, ax, az));
    for (const s of sectors) { const q = d(s.rect), u = this.sectors.get(s); if (!u && q < this.far) { const n: Unit = { meshes: [], job: null, dead: false }; n.job = this.assemble(n, (k) => buildSector(k, s), true); this.sectors.set(s, n); } else if (u && q > this.far + 90) { this.drop(u); this.sectors.delete(s); } }
    for (const b of blocks) { const q = d(b), u = this.near.get(b); if (!u && q < this.radius) { const n: Unit = { meshes: [], job: null, dead: false }; n.job = this.assemble(n, (k) => buildNear(k, b), false); this.near.set(b, n); } else if (u && q > this.radius + 45) { this.drop(u); this.near.delete(b); }
      const p = car ? Math.min(q, rectDistance(b, car.x, car.z) + 60) : q, has = this.bodies.get(b); if (!has && p < PHYS) this.bodies.set(b, this.collide(b)); else if (has && p > PHYS_OUT) { for (const c of has) this.physics.world.removeCollider(c, false); this.bodies.delete(b); } }
  }
  private collide(b: Block): RAPIERNS.Collider[] {
    const p = this.physics, f = furniture(b), y = 0.1, out = solids(b).map((s) => p.box(s)); for (const s of f.lamps) out.push(p.post(s.x, y, s.z, 0.16, 6)); for (const s of f.signals) out.push(p.post(s.x, y, s.z, 0.15, 6)); for (const s of f.trees) out.push(p.post(s.x, y, s.z, 0.17, 4)); for (const s of f.fixed.hidrante) out.push(p.post(s.x, y, s.z, 0.28, 0.9)); for (const s of f.fixed.caixa_eletrica) out.push(p.post(s.x, y, s.z, 0.42, 1.3)); for (const s of f.fixed.banco) out.push(p.box({ x: s.x, y: 0.45, z: s.z, hx: 0.9, hy: 0.35, hz: 0.28, yaw: s.yaw })); return out;
  }
  /** Trabalha até `ms` milissegundos, do mais perto para o mais longe. */
  work(ms: number, x: number, z: number): void {
    const t0 = performance.now(), jobs = [...[...this.sectors].map(([s, u]) => ({ u, d: rectDistance(s.rect, x, z) })), ...[...this.near].map(([b, u]) => ({ u, d: rectDistance(b, x, z) + 1 }))].filter((j) => j.u.job).sort((a, b) => a.d - b.d); if (!jobs.length) return;
    for (const j of jobs) while (j.u.job) { if (j.u.job.next().done) j.u.job = null; if (performance.now() - t0 >= ms) { this.worst = Math.max(this.worst, performance.now() - t0); return; } }
    this.worst = Math.max(this.worst, performance.now() - t0);
  }
  get pending(): number { let n = 0; for (const u of [...this.sectors.values(), ...this.near.values()]) if (u.job) n++; return n; }
  /** Esconde detalhes que não se veem de longe. */
  show(x: number, z: number): void { const low = this.radius < 40; for (const [s, u] of this.sectors) { const d = rectDistance(s.rect, x, z); for (const m of u.meshes) m.visible = d < (REACH[m.userData.b as Bucket] ?? 1e9); } for (const [b, u] of this.near) { const d = rectDistance(b, x, z); for (const m of u.meshes) { const k = m.userData.b as Bucket; m.visible = k === 'fino' ? d < this.fine : k === 'marca' || k === 'sombra' || k === 'aco' ? d < (low ? 9 : 60) : low && k === 'vidro' ? false : k === 'janela' || k === 'vitrine' || k === 'vidro' || k === 'placa' ? d < this.radius + 20 : true; m.castShadow = this.detailShadows && (k === 'liso' || k === 'fino') && d < 14; } } }
}
