import { Frustum, Matrix4, Sphere, Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import { Folk, stallsOf, type Mover, type Scene as Sight } from './ai/folk';
import { Traffic, type Road } from './ai/traffic';
import type { Physics } from './physics/physics';
import { Fleet, modelsOf } from './vehicles/fleet';
import { SPECS } from './vehicles/specs';
import type { TierSpec } from './core/settings';
import { Random } from './core/random';
import { loadFolk } from './crowd/bank';
import { CrowdStage } from './crowd/stage';
import type { Assets } from './render/assets';
import { manhattan } from './world/city';
import { rectDistance, WALK } from './world/grid';

const SEED = 90125, CARS_MAX = 30;
/** Obra na avenida Corliss: os carros contornam. */
const WORKS: Mover = { id: 500, x: -39.4, z: -40, yaw: 0, vx: 0, vz: 0, w: 1.1, front: 1.2, rear: 1.2, player: false };
/** A vida da cidade: gente, trânsito e polícia. Por enquanto, só em Manhattan. */
export class Town {
  /** Tempo do jogo: manda nos sinais. */ time = 0; readonly random = new Random(SEED); folk!: Folk; traffic!: Traffic; fleet!: Fleet; /** Coisas paradas na rua: obras e estacionados empurrados. */ hazards: Mover[] = []; /** Passeio de teste: sem ninguém no caminho. */ escort: { ban: Set<string> } | null = null; stage!: CrowdStage; private spec!: TierSpec; /** Desligada, a cidade fica vazia como nas etapas anteriores. */ on = true; private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly ball = new Sphere(new Vector3(), 1.4); private readonly eye = new Vector3();
  async load(as: Assets, scene: Scene): Promise<void> { const [models, atlas] = await Promise.all([loadFolk(as), as.texture('gente', true, false)]); atlas.flipY = false; this.folk = new Folk(manhattan, models.bank, models.people, 130, this.random); this.stage = new CrowdStage(scene, models, atlas, 130); }
  /** Os veículos da rua usam os mesmos modelos da garagem. */
  garage(scene: Scene, parts: { mid: Object3D; far: Object3D }[], physics: Physics): void { this.traffic = new Traffic(manhattan, modelsOf(SPECS), CARS_MAX, this.random); this.fleet = new Fleet(scene, parts, SPECS, CARS_MAX, physics); }
  get meshes(): Object3D[] { return [...this.stage.meshes, ...this.fleet.meshes]; }
  apply(t: TierSpec): void { this.spec = t; this.stage.full = t.people[1]; this.stage.mid = t.people[2]; this.stage.view.mesh.castShadow = this.fleet.mesh.castShadow = t.shadow > 2048; this.fleet.mid = t.traffic[1]; }
  /** Recomeça a cidade em volta de um ponto. */
  reset(x: number, z: number, movers: Mover[]): void { this.random.reseed(SEED); this.time = 0; this.folk.clear(); this.settle(x, z, movers); }
  settle(x: number, z: number, movers: Mover[]): void { const s = this.sight(x, z, movers), q = this.road(s); this.folk.clear(); this.traffic.clear(); this.fleet.clear(); this.stalls(x, z); if (this.traffic.want) this.traffic.fill(q); if (this.folk.want) this.folk.fill(s); }
  private stalls(x: number, z: number): void { this.folk.stalls = manhattan.blocks.filter((b) => rectDistance(b, x, z) < this.spec.walk).flatMap(stallsOf).filter((s) => Math.hypot(s.x - x, s.z - z) < this.spec.walk * 0.95); }
  /** Dentro da imagem e sem quadra de prédios na frente. */
  seen(x: number, z: number): boolean {
    this.ball.center.set(x, 1, z); return this.fr.intersectsSphere(this.ball) && this.clear(this.eye, x, z);
  }
  /** Linha reta livre de quadras de prédios. */
  clear(e: { x: number; z: number }, x: number, z: number): boolean {
    const dx = x - e.x, dz = z - e.z; for (const b of manhattan.blocks) { if (b.kind !== 'predios') continue; let a = 0, c = 1; const cut = (p: number, d: number, lo: number, hi: number): void => { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) c = -1; return; } const m = (lo - p) / d, n = (hi - p) / d; a = Math.max(a, Math.min(m, n)); c = Math.min(c, Math.max(m, n)); }; cut(e.x, dx, b.x0 + WALK, b.x1 - WALK); if (a < c) cut(e.z, dz, b.z0 + WALK, b.z1 - WALK); if (a < c && c > 0) return false; } return true;
  }
  private sight(x: number, z: number, movers: Mover[]): Sight { this.folk.want = this.on && manhattan.contains(x, z, 30) ? Math.round(this.spec.people[0] * (manhattan.blocks.some((b) => b.kind === 'praca' && rectDistance(b, x, z) < 14) ? 1.4 : 1)) : 0; return { x, z, time: this.time, seen: (a, b) => this.seen(a, b), open: (a, b) => this.clear({ x, z }, a, b), movers, reach: this.spec.walk, hold: this.escort ? (a, b) => Math.hypot(a - x, b - z) < 75 : undefined }; }
  /** O mundo do ponto de vista dos motoristas. */
  private road(s: Sight): Road { this.traffic.want = this.folk.want ? this.spec.traffic[0] : 0; const feet: Road['feet'] = []; for (const c of this.folk.list) if (c.y < 0.12 && Math.abs(c.x - s.x) < 130) feet.push({ x: c.x, z: c.z, vx: c.vx, vz: c.vz, r: c.act === 'cai' || c.act === 'levanta' ? 0.8 : 0.32, player: false }); for (const m of s.movers) if (!m.w && !manhattan.blockOf(m.x, m.z)) feet.push({ x: m.x, z: m.z, vx: m.vx, vz: m.vz, r: 0.35, player: true }); return { x: s.x, z: s.z, time: s.time, seen: s.seen, open: s.open, others: [...s.movers.filter((m) => m.w > 0), WORKS, ...this.hazards], feet, reach: 125, clear: this.escort ? (a, b) => Math.hypot(a - s.x, b - s.z) < 60 : undefined, ban: this.escort?.ban }; }
  step(dt: number, x: number, z: number, movers: Mover[]): void { this.time += dt; const s = this.sight(x, z, movers); this.traffic.step(dt, this.road(s)); if ((this.tick = (this.tick + 1) % 60) === 0) this.stalls(x, z); this.folk.step(dt, { ...s, movers: [...movers, ...this.traffic.list.filter((c) => c.d < 90).map((c) => this.traffic.mover(c))] }); this.fleet.push(this.traffic, x, z); }
  private tick = 0;
  /** Depois do passo da física. */
  after(dt: number, movers: Mover[]): void { this.fleet.settle(this.traffic, dt, movers); }
  private last = 0;
  /** `back`: atraso do desenho em relação à física, em segundos. */
  draw(cam: PerspectiveCamera, back = 0): void { const dt = Math.min(0.1, Math.max(0, this.time - this.last)); this.last = this.time; cam.updateMatrixWorld(); this.eye.copy(cam.position); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.stage.draw(this.folk.list, cam, back); this.fleet.draw(this.traffic.list, cam, back, dt, () => false); }
}
