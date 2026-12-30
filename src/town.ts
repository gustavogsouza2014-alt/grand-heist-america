import { Frustum, Matrix4, Sphere, Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import { Folk, stallsOf, type Mover, type Scene as Sight } from './ai/folk';
import falas from '../content/falas.json';
import type { Looks } from './ai/law';
import { Patrols } from './ai/patrol';
import { sightline } from './ai/sight';
import { Street } from './ai/street';
import type { Lines } from './ai/voices';
import { Traffic, type Car, type Road } from './ai/traffic';
import type { Physics } from './physics/physics';
import { Fleet, modelsOf, PATROL } from './vehicles/fleet';
import { SPECS } from './vehicles/specs';
import type { TierSpec } from './core/settings';
import { Random } from './core/random';
import { loadFolk } from './crowd/bank';
import { CrowdStage } from './crowd/stage';
import type { Assets } from './render/assets';
import { manhattan } from './world/city';
import { rectDistance } from './world/grid';

const SEED = 90125, CARS_MAX = 30;
/** Obra na avenida Corliss: os carros contornam. */
const WORKS: Mover = { id: 500, x: -39.4, z: -40, yaw: 0, vx: 0, vz: 0, w: 1.1, front: 1.2, rear: 1.2, player: false };
/** A vida da cidade: gente, trânsito e polícia. Por enquanto, só em Manhattan. */
export class Town {
  /** Tempo do jogo: manda nos sinais. */ time = 0; readonly random = new Random(SEED); folk!: Folk; traffic!: Traffic; fleet!: Fleet; cops!: Patrols; street!: Street; /** Como o jogador está: o jogo atualiza a cada passo. */ looks: Looks = { car: '', color: '', coat: '' }; horn = false; /** Coisas paradas na rua: obras e estacionados empurrados. */ hazards: Mover[] = []; /** Passeio de teste: sem ninguém no caminho. */ escort: { ban: Set<string> } | null = null; stage!: CrowdStage; private spec!: TierSpec; /** Desligada, a cidade fica vazia como nas etapas anteriores. */ on = true; private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly ball = new Sphere(new Vector3(), 1.4); private readonly eye = new Vector3();
  async load(as: Assets, scene: Scene): Promise<void> { const [models, atlas] = await Promise.all([loadFolk(as), as.texture('gente', true, false)]); atlas.flipY = false; this.folk = new Folk(manhattan, models.bank, models.people, 130, this.random); this.stage = new CrowdStage(scene, models, atlas, 130); }
  /** Os veículos da rua usam os mesmos modelos da garagem. */
  garage(scene: Scene, parts: { mid: Object3D; far: Object3D }[], physics: Physics): void { this.traffic = new Traffic(manhattan, modelsOf(SPECS), CARS_MAX, this.random); this.fleet = new Fleet(scene, parts, SPECS, CARS_MAX, physics); this.cops = new Patrols(manhattan, this.traffic, PATROL, this.random); this.street = new Street(falas as unknown as Lines, this.random, this.folk, this.traffic, this.fleet, this.cops); }
  get meshes(): Object3D[] { return [...this.stage.meshes, ...this.fleet.meshes]; }
  apply(t: TierSpec): void { this.spec = t; this.stage.full = t.people[1]; this.stage.mid = t.people[2]; this.stage.view.mesh.castShadow = this.fleet.mesh.castShadow = t.shadow > 2048; this.fleet.mid = t.traffic[1]; }
  /** Recomeça a cidade em volta de um ponto. */
  reset(x: number, z: number, movers: Mover[]): void { this.random.reseed(SEED); this.time = 0; this.street.clear(); this.folk.clear(); this.settle(x, z, movers); }
  settle(x: number, z: number, movers: Mover[]): void { const s = this.sight(x, z, movers), q = this.road(s); this.cops.clear(this.folk); this.folk.clear(); this.traffic.clear(); this.fleet.clear(); this.stalls(x, z); if (this.traffic.want) this.traffic.fill(q); if (this.folk.want) this.folk.fill(s); }
  private stalls(x: number, z: number): void { this.folk.stalls = manhattan.blocks.filter((b) => rectDistance(b, x, z) < this.spec.walk).flatMap(stallsOf).filter((s) => Math.hypot(s.x - x, s.z - z) < this.spec.walk * 0.95); }
  /** Dentro da imagem e sem quadra de prédios na frente. */
  seen(x: number, z: number): boolean {
    this.ball.center.set(x, 1, z); return this.fr.intersectsSphere(this.ball) && this.clear(this.eye, x, z);
  }
  /** Linha reta livre de quadras de prédios. */
  clear(e: { x: number; z: number }, x: number, z: number): boolean { return sightline(manhattan, e, x, z); }
  private sight(x: number, z: number, movers: Mover[]): Sight { this.folk.want = this.on && manhattan.contains(x, z, 30) ? Math.round(this.spec.people[0] * (manhattan.blocks.some((b) => b.kind === 'praca' && rectDistance(b, x, z) < 14) ? 1.4 : 1)) : 0; return { x, z, time: this.time, seen: (a, b) => this.seen(a, b), open: (a, b) => this.clear({ x, z }, a, b), movers, reach: this.spec.walk, hold: this.escort ? (a, b) => Math.hypot(a - x, b - z) < 75 : undefined }; }
  /** O mundo do ponto de vista dos motoristas. */
  private road(s: Sight): Road { this.traffic.want = this.folk.want ? this.spec.traffic[0] : 0; const feet: Road['feet'] = []; for (const c of this.folk.list) if (c.y < 0.12 && Math.abs(c.x - s.x) < 130) feet.push({ x: c.x, z: c.z, vx: c.vx, vz: c.vz, r: c.act === 'cai' || c.act === 'levanta' ? 0.8 : 0.32, player: false }); for (const m of s.movers) if (!m.w && !manhattan.blockOf(m.x, m.z)) feet.push({ x: m.x, z: m.z, vx: m.vx, vz: m.vz, r: 0.35, player: true }); return { x: s.x, z: s.z, time: s.time, seen: s.seen, open: s.open, sirens: this.cops.units.filter((u) => u.car.siren && u.car.v > 3).map((u) => u.car), others: [...s.movers.filter((m) => m.w > 0), ...this.patrols(), WORKS, ...this.hazards], feet, reach: 125, clear: this.escort ? (a, b) => Math.hypot(a - s.x, b - s.z) < 60 : undefined, ban: this.escort?.ban }; }
  /** As viaturas em movimento, do jeito que os outros as veem. */
  private patrols(): Mover[] { return this.cops.units.map((u) => ({ ...this.traffic.mover(u.car), police: true })); }
  private get cars(): Car[] { return this.cops.units.length ? [...this.traffic.list, ...this.cops.units.map((u) => u.car)] : this.traffic.list; }
  step(dt: number, x: number, z: number, movers: Mover[]): void { this.time += dt; const s = this.sight(x, z, movers); this.traffic.step(dt, this.road(s)); if ((this.tick = (this.tick + 1) % 60) === 0) this.stalls(x, z); this.folk.step(dt, { ...s, movers: [...movers, ...this.cars.filter((c) => c.d < 90).map((c) => this.traffic.mover(c))] }); this.police(dt, s); this.fleet.push(this.cars, x, z); }
  private police(dt: number, s: Sight): void {
    const player = s.movers.find((m) => m.player) ?? null, me = { x: s.x, z: s.z, speed: player ? Math.hypot(player.vx, player.vz) : 0, looks: this.looks }, open = (e: { x: number; z: number }, a: number, b: number): boolean => sightline(manhattan, e, a, b); if (this.escort) { if (this.street.law.level || this.cops.units.length) this.street.clear(); this.folk.events.length = this.traffic.honks.length = this.fleet.crashes.length = 0; return; }
    this.street.step(dt, { x: s.x, z: s.z, time: this.time, looks: this.looks, open, player, horn: this.horn }); this.street.law.step(dt, this.time, this.cops.eyes(), me, open); this.cops.step(dt, this.street.law, { x: s.x, z: s.z, time: this.time, me, seen: s.seen, open, movers: s.movers, foot: !player?.w, player }, this.folk, this.folk.want ? 3 : 0);
  }
  private tick = 0;
  /** Depois do passo da física. */
  after(dt: number, movers: Mover[]): void { this.fleet.settle(this.traffic, dt, movers); }
  private last = 0;
  /** `back`: atraso do desenho em relação à física, em segundos. */
  draw(cam: PerspectiveCamera, back = 0): void { const dt = Math.min(0.1, Math.max(0, this.time - this.last)); this.last = this.time; cam.updateMatrixWorld(); this.eye.copy(cam.position); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.stage.draw(this.folk.list, cam, back); this.fleet.draw(this.cars, cam, back, dt, (c) => c.siren); }
}
