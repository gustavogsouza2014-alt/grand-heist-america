import { Frustum, Matrix4, Sphere, Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import { Folk, type Mover, type Scene as Sight } from './ai/folk';
import type { TierSpec } from './core/settings';
import { Random } from './core/random';
import { loadFolk } from './crowd/bank';
import { CrowdStage } from './crowd/stage';
import type { Assets } from './render/assets';
import { manhattan } from './world/city';
import { rectDistance, WALK } from './world/grid';

const SEED = 90125;
/** A vida da cidade: gente, trânsito e polícia. Por enquanto, só em Manhattan. */
export class Town {
  /** Tempo do jogo: manda nos sinais. */ time = 0; readonly random = new Random(SEED); folk!: Folk; stage!: CrowdStage; private spec!: TierSpec; /** Desligada, a cidade fica vazia como nas etapas anteriores. */ on = true; private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly ball = new Sphere(new Vector3(), 1.4); private readonly eye = new Vector3();
  async load(as: Assets, scene: Scene): Promise<void> { const [models, atlas] = await Promise.all([loadFolk(as), as.texture('gente', true, false)]); atlas.flipY = false; this.folk = new Folk(manhattan, models.bank, models.people, 130, this.random); this.stage = new CrowdStage(scene, models, atlas, 130); }
  get meshes(): Object3D[] { return this.stage.meshes; }
  apply(t: TierSpec): void { this.spec = t; this.stage.full = t.people[1]; this.stage.mid = t.people[2]; this.stage.view.mesh.castShadow = t.shadow > 2048; }
  /** Recomeça a cidade em volta de um ponto. */
  reset(x: number, z: number, movers: Mover[]): void { this.random.reseed(SEED); this.time = 0; this.folk.clear(); this.settle(x, z, movers); }
  settle(x: number, z: number, movers: Mover[]): void { const s = this.sight(x, z, movers); this.folk.clear(); if (this.folk.want) this.folk.fill(s); }
  /** Dentro da imagem e sem quadra de prédios na frente. */
  seen(x: number, z: number): boolean {
    this.ball.center.set(x, 1, z); return this.fr.intersectsSphere(this.ball) && this.clear(this.eye, x, z);
  }
  /** Linha reta livre de quadras de prédios. */
  clear(e: { x: number; z: number }, x: number, z: number): boolean {
    const dx = x - e.x, dz = z - e.z; for (const b of manhattan.blocks) { if (b.kind !== 'predios') continue; let a = 0, c = 1; const cut = (p: number, d: number, lo: number, hi: number): void => { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) c = -1; return; } const m = (lo - p) / d, n = (hi - p) / d; a = Math.max(a, Math.min(m, n)); c = Math.min(c, Math.max(m, n)); }; cut(e.x, dx, b.x0 + WALK, b.x1 - WALK); if (a < c) cut(e.z, dz, b.z0 + WALK, b.z1 - WALK); if (a < c && c > 0) return false; } return true;
  }
  private sight(x: number, z: number, movers: Mover[]): Sight { this.folk.want = this.on && manhattan.contains(x, z, 30) ? Math.round(this.spec.people[0] * (manhattan.blocks.some((b) => b.kind === 'praca' && rectDistance(b, x, z) < 14) ? 1.4 : 1)) : 0; return { x, z, time: this.time, seen: (a, b) => this.seen(a, b), open: (a, b) => this.clear({ x, z }, a, b), movers, reach: this.spec.walk }; }
  step(dt: number, x: number, z: number, movers: Mover[]): void { this.time += dt; this.folk.step(dt, this.sight(x, z, movers)); }
  draw(cam: PerspectiveCamera): void { cam.updateMatrixWorld(); this.eye.copy(cam.position); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.stage.draw(this.folk.list, cam); }
}
