import { Quaternion, Vector3, type Object3D, type SpotLight } from 'three';
import type { Physics } from '../physics/physics';
import { Boat } from './boat';
import { CarView } from './carView';
import { tune, type Outfit } from './tuning';
import { modelY, PARKED_INPUT, Vehicle, type Blow, type VehicleSpec } from './vehicle';

export interface Spot { x: number; y: number; z: number; yaw: number }
/** Como o jogo chama cada tipo de veículo. */
export const WORDS = {
  carro: { the: 'O carro', enter: 'Entrar no carro', leave: 'Sair do carro', flip: 'Desvirar o carro', trunk: 'Abrir porta-malas', empty: 'Porta-malas vazio', inside: 'no porta-malas' },
  picape: { the: 'A picape', enter: 'Entrar na picape', leave: 'Sair da picape', flip: 'Desvirar a picape', trunk: 'Abrir a caçamba', empty: 'Caçamba vazia', inside: 'na caçamba' },
  van: { the: 'A van', enter: 'Entrar na van', leave: 'Sair da van', flip: 'Desvirar a van', trunk: 'Abrir as portas de trás', empty: 'Compartimento vazio', inside: 'no compartimento' },
  lancha: { the: 'A lancha', enter: 'Subir na lancha', leave: 'Descer da lancha', flip: 'Desvirar a lancha', trunk: 'Abrir o cofre', empty: 'Cofre vazio', inside: 'no cofre' },
  caminhao: { the: 'O caminhão', enter: 'Entrar no caminhão', leave: 'Sair do caminhão', flip: 'Desvirar o caminhão', trunk: 'Abrir o baú', empty: 'Baú vazio', inside: 'no baú' },
  moto: { the: 'A moto', enter: 'Subir na moto', leave: 'Descer da moto', flip: 'Levantar a moto', trunk: 'Abrir o bauleto', empty: 'Bauleto vazio', inside: 'no bauleto' },
} as const;
/** Um veículo do jogador: corpo físico, imagem, vaga de origem e o que a oficina fez nele. */
export class Ride {
  readonly car: Vehicle; readonly view: CarView; readonly pos = new Vector3(); readonly rot = new Quaternion(); readonly a = { p: new Vector3(), q: new Quaternion() }; readonly b = { p: new Vector3(), q: new Quaternion() }; readonly words: (typeof WORDS)[keyof typeof WORDS];
  /** Batida à espera de aparecer na lataria. */ private hurt: Blow | null = null; private rest = 0; /** Longe demais: o corpo dorme até alguém chegar. */ asleep = false;
  constructor(readonly spec: VehicleSpec, physics: Physics, models: [Object3D, Object3D], beam: SpotLight, readonly home: Spot, readonly outfit: Outfit) { this.car = new (spec.hull ? Boat : Vehicle)(spec, physics, [home.x, home.y, home.z], home.yaw); this.view = new CarView(models[0], models[1], spec, beam); this.words = WORDS[spec.kind]; this.wear(); }
  get afloat(): boolean { return !!this.spec.hull; }
  get id(): string { return this.spec.id; }
  /** Aplica pintura e melhorias. */
  wear(): void { this.view.dress(this.outfit.paint, this.outfit.finish); this.car.retune(tune(this.spec, this.outfit.levels)); }
  /** Põe o veículo num lugar, parado. `y`: altura do piso. */
  put(s: Spot): void { this.wake(); this.car.reset({ x: s.x, y: s.y - modelY(this.spec) + 0.06, z: s.z }, s.yaw); this.view.doorOpen = this.view.trunkOpen = 0; this.snapshot(); this.a.p.copy(this.b.p); this.a.q.copy(this.b.q); this.blend(1); this.hurt = null; }
  goHome(): void { this.car.setLoad(0); this.put(this.home); this.view.repair(); }
  wake(): void { if (this.asleep) { this.asleep = false; this.car.body.setEnabled(true); } }
  sleep(): void { if (!this.asleep) { this.asleep = true; this.car.body.setEnabled(false); } }
  idle(dt: number): void { if (!this.asleep) this.car.step(PARKED_INPUT, dt); }
  /** Depois do passo da física. */
  after(): void { if (this.asleep) return; this.car.after(); const b = this.car.blow; if (b) { this.car.blow = null; if (!this.hurt || b.dv > this.hurt.dv) this.hurt = b; } this.snapshot(); }
  snapshot(): void { const p = this.car.body.translation(), q = this.car.body.rotation(); this.a.p.copy(this.b.p); this.a.q.copy(this.b.q); this.b.p.set(p.x, p.y, p.z); this.b.q.set(q.x, q.y, q.z, q.w); }
  blend(alpha: number): void { this.pos.lerpVectors(this.a.p, this.b.p, alpha); this.rot.slerpQuaternions(this.a.q, this.b.q, alpha); }
  /** Amassa no máximo uma vez a cada fração de segundo, para uma raspada longa não pesar. */
  dent(dt: number): void { this.rest -= dt; if (!this.hurt || this.rest > 0) return; this.view.hit(this.hurt); this.hurt = null; this.rest = 0.14; }
  /** Altura do piso sob o veículo. */
  get ground(): number { return this.pos.y + modelY(this.spec); }
  /** Lugar de um ponto do mundo visto do veículo. */
  see(p: Vector3): Vector3 { return p.clone().sub(this.pos).applyQuaternion(this.rot.clone().invert()); }
  /** Distância da lataria até um ponto, no plano. */
  gap(p: Vector3): number { const q = this.see(p), s = this.spec.size; return Math.hypot(Math.max(0, Math.abs(q.x) - s.w), Math.max(0, q.z - s.front, -q.z - s.rear)); }
}
