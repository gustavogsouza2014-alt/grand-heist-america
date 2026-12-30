import type RAPIERNS from '@dimforge/rapier3d-compat';
import { GROUP, RAPIER, type Physics } from '../physics/physics';
import { approach, clamp, lerp } from '../core/math';
import type { Hull } from './boat';

export type V3 = [number, number, number];
/** Peça que gira numa dobradiça. A posição é no modelo: chão em y 0, frente em z positivo. */
export interface Lid { part: 'porta' | 'mala' | 'mala2'; at: V3; axis: 'x' | 'y'; turn: number }
/** Timbre do motor. `fire`: explosões por volta; `mix`: harmônicos e força de cada um; `lope`: quanto ele bate irregular. */
export interface Voice { fire: number; mix: [number, number][]; bright: number; level: number; lope: number; air: number; rattle: number; whine: number; horn: number[] }
/** Tudo que muda de um veículo para outro fica em content/veiculos. Medidas em metros, quilos e newtons. */
export interface VehicleSpec {
  kind: 'carro' | 'picape' | 'van' | 'caminhao' | 'moto' | 'lancha'; /** Só a lancha. */ hull?: Hull; /** Viatura: a buzina liga a sirene. */ siren?: boolean; class: string; model: string; paint: string; finishing: string; /** Carga que Marcus põe de uma vez. */ cargo: number; /** Peso na ficha, quando o da física inclui o piloto. */ curb?: number;
  size: { w: number; front: number; rear: number; h: number }; mount: number; hulls: { half: V3; at: [number, number]; round: number }[];
  seat: { at: V3; tilt: number }; rim: { at: V3; axis: number; radius: number; turn: number }; entry: { side: number; z: number; aside: [number, number] }; lids: Lid[]; /** Moto: manopla e pedaleira do lado esquerdo; o outro é espelhado. */ handle?: V3; peg?: V3;
  camera: { height: number; distance: number }; beam: V3; shade: [number, number]; silhouette: { w: number; p: [number, number][] }[]; /** Quanto a lataria cede numa batida. */ crush: number; voice: Voice;
  /** Parte da força do motor nas rodas da frente. */ front?: number; engineBrake?: number; hold?: number; clutch?: number;
  id: string; name: string; mass: number; halfExtents: number[]; centerOfMass: number[];
  wheels: { radius: number; track: number; front: number; rear: number; /** Distância entre os pneus de uma roda dupla atrás. */ twin?: number };
  suspension: { rest: number; travel: number; stiffness: number; compression: number; relaxation: number; /** 1: a carga faz a suspensão baixar de verdade. */ sag?: number };
  engine: { idleRpm: number; maxRpm: number; peakTorque: number; drivetrainInertia: number };
  gears: number[]; reverse: number; finalDrive: number; efficiency: number;
  brakeForce: number; handbrakeForce: number; brakeBias: number;
  steer: { max: number; speedFalloff: number; rate: number; return: number };
  grip: { front: number; rear: number; handbrakeRear: number; side: number };
  rollArm: number; pitchArm: number; dragArea: number; rollingResistance: number; loadBay: number[]; maxLoad: number;
}
export interface DriveInput { throttle: number; brake: number; steer: number; handbrake: boolean }
export const NO_INPUT: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
/** Sem motorista: freio de estacionamento puxado. */
export const PARKED_INPUT: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: true };

/** Aceleração lateral que o piloto da moto pede no máximo (m/s²): uns 38 graus de inclinação. */
const LEAN = 7.6;
/** Curva de torque: cheia no meio, caindo perto do limite. */
export function torqueAt(spec: VehicleSpec, rpm: number): number {
  const t = clamp(rpm / spec.engine.maxRpm, 0, 1.05); const c = 0.62 + 1.42 * t - 1.36 * t * t;
  return t >= 1.02 ? 0 : spec.engine.peakTorque * clamp(c, 0, 1);
}

/** Onde ficam as rodas: quatro, ou duas em linha na moto. */
export const wheelAt = (s: VehicleSpec): [number, number][] => { const w = s.wheels; if (s.hull) return []; return w.track ? [[w.track, w.front], [-w.track, w.front], [w.track, w.rear], [-w.track, w.rear]] : [[0, w.front], [0, w.rear]]; };
/** Altura do centro do corpo em relação ao chão, com a suspensão em repouso (valor negativo do modelo para o corpo). */
export const modelY = (s: VehicleSpec): number => s.hull ? s.mount : -(s.suspension.rest - s.mount - 9.81 / (wheelAt(s).length * s.suspension.stiffness) + s.wheels.radius);
/** Uma batida, no espaço do modelo: onde pegou, para onde a lataria é empurrada e a mudança de velocidade (m/s). */
export interface Blow { points: V3[]; dir: V3; dv: number }

/** Veículo com um raio de suspensão por roda. A carga é massa de verdade: muda aceleração, freio e equilíbrio. */
export class Vehicle {
  readonly body: RAPIERNS.RigidBody; readonly controller: RAPIERNS.DynamicRayCastVehicleController; readonly colliders: RAPIERNS.Collider[] = []; readonly wheels: [number, number][]; spec: VehicleSpec;
  gear = 1; rpm: number; steer = 0; speed = 0; load = 0; slip = 0; throttle = 0; braking = false; airborne = false; impact = 0; /** Inclinação da moto na curva; só a imagem inclina. */ lean = 0; /** Moto caída: ninguém a equilibra. */ fallen = false; /** Última batida que amassa, até alguém ler. */ blow: Blow | null = null;
  readonly spin = [0, 0, 0, 0]; readonly travel = [0, 0, 0, 0];
  /** Quanto a carga subiu o centro de massa (m). */ private high = 0; private latG = 0; private lonG = 0; private readonly was = { x: 0, z: 0 };
  private shift = 0; private prev = { x: 0, y: 0, z: 0 }; private readonly pre = { x: 0, y: 0, z: 0 };

  constructor(readonly base: VehicleSpec, private readonly physics: Physics, at: number[], yaw: number) {
    const w = physics.world, spec = (this.spec = base), up = -modelY(spec);
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at[0]!, at[1]!, at[2]!).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCanSleep(false).setLinearDamping(0).setAngularDamping(0.35).setCcdEnabled(true));
    // cascos arredondados: raspam e deslizam em vez de travar em quinas
    spec.hulls.forEach(({ half: [x, y, z], at: [h, l], round: r }, i) => this.colliders.push(w.createCollider(RAPIER.ColliderDesc.roundCuboid(x - r, y - r, z - r, r).setTranslation(0, h - up, l).setDensity(0).setFriction(i ? 0.3 : 0.22).setRestitution(i ? 0 : 0.08).setCollisionGroups(GROUP.car), this.body)));
    this.controller = w.createVehicleController(this.body); this.controller.indexUpAxis = 1; this.controller.setIndexForwardAxis = 2; this.wheels = wheelAt(spec);
    for (const [x, z] of this.wheels) this.controller.addWheel({ x, y: spec.mount, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, spec.suspension.rest, spec.wheels.radius);
    this.rpm = spec.engine.idleRpm; this.retune(spec);
  }
  /** Troca os números do veículo (melhorias da oficina) sem recriar o corpo. */
  retune(s: VehicleSpec): void {
    this.spec = s; const c = this.controller, u = s.suspension; this.wheels.forEach((_, i) => { c.setWheelSuspensionRestLength(i, u.rest); c.setWheelSuspensionCompression(i, u.compression); c.setWheelSuspensionRelaxation(i, u.relaxation); c.setWheelMaxSuspensionTravel(i, u.travel); c.setWheelMaxSuspensionForce(i, 25.7 * (s.mass + s.maxLoad * 0.6) * (4 / this.wheels.length)); c.setWheelSideFrictionStiffness(i, s.grip.side); }); this.setLoad(this.load);
  }
  get mass(): number { return this.spec.mass + this.load; }
  /** Coloca carga (kg) no porta-malas e recalcula massa, centro de massa e inércia. */
  setLoad(kg: number): void {
    this.load = clamp(kg, 0, this.spec.maxLoad); const { mass: m, centerOfMass: c, loadBay: b, halfExtents: h } = this.spec, M = m + this.load, k = this.load / M;
    const com = [0, 1, 2].map((i) => lerp(c[i]!, b[i]!, k)) as [number, number, number], d2 = (m * this.load / M) * (b[2]! - c[2]!) ** 2;
    const [a, y, z] = h as [number, number, number], I = { x: (m / 3) * (y * y + z * z) * 0.95 + d2, y: (m / 3) * (a * a + z * z) * 0.9 + d2, z: (m / 3) * (a * a + y * y) * 1.5 };
    this.body.setAdditionalMassProperties(M, { x: com[0], y: com[1], z: com[2] }, I, { x: 0, y: 0, z: 0, w: 1 }, true);
    // a mola é a mesma com ou sem carga: carregado, o caminhão baixa
    const soft = this.spec.suspension.sag ? m / M : 1; this.high = this.spec.suspension.sag ? Math.max(0, com[1] - c[1]!) : 0; this.wheels.forEach((_, i) => this.controller.setWheelSuspensionStiffness(i, this.spec.suspension.stiffness * soft));
  }
  step(input: DriveInput, dt: number): void {
    const s = this.spec, c = this.controller, n = this.wheels.length, per = n / 2, isFront = (i: number): boolean => i < per, power = s.front ?? 0; this.speed = c.currentVehicleSpeed(); const v = this.speed, av = Math.abs(v);
    // direção: fecha menos em velocidade, volta sozinha
    let limit = s.steer.max / (1 + av * s.steer.speedFalloff * (1 + av * 0.035)); /* na moto, o piloto não vira o guidão além do que o pneu aguenta naquela velocidade */ if (n === 2) limit = Math.min(limit, Math.atan(((s.wheels.front - s.wheels.rear) * LEAN) / Math.max(1, av * av))); const target = clamp(input.steer, -1, 1) * limit;
    this.steer = approach(this.steer, target, (Math.abs(target) < Math.abs(this.steer) ? s.steer.return : s.steer.rate) * dt * (0.35 + limit));
    for (let i = 0; i < per; i++) c.setWheelSteering(i, this.steer);
    // acelerador e freio trocam de papel ao dar ré
    let drive = input.throttle, brake = input.brake;
    if (v < 0.6 && input.brake > 0.05 && input.throttle < 0.05) { this.gear = -1; drive = input.brake; brake = 0; }
    else if (this.gear === -1 && (input.throttle > 0.05 || v > 0.8)) { if (v < -0.8) { brake = input.throttle; drive = 0; } else this.gear = 1; }
    else if (this.gear === -1 && input.brake < 0.05 && v > -0.3) this.gear = 1;
    this.throttle = drive; this.braking = brake > 0.05;
    const ratio = (this.gear === -1 ? s.reverse : s.gears[this.gear - 1]!) * s.finalDrive, wheelRpm = (av / s.wheels.radius) * 9.549 * ratio;
    // no arranque a embreagem patina: a rotação não fica presa à da roda
    const free = s.engine.idleRpm + drive * (s.clutch ?? 1700), want = Math.max(wheelRpm, av < 6 ? free : s.engine.idleRpm); this.rpm += (want - this.rpm) * Math.min(1, dt * 11);
    this.shift = Math.max(0, this.shift - dt);
    if (this.gear > 0 && this.shift === 0) {
      const up = lerp(0.46, 0.93, drive) * s.engine.maxRpm, down = lerp(0.24, 0.5, drive) * s.engine.maxRpm;
      if (wheelRpm > up && this.gear < s.gears.length) { this.gear++; this.shift = 0.28; } else if (this.gear > 1 && (wheelRpm * s.gears[this.gear - 2]!) / s.gears[this.gear - 1]! < Math.min(0.86 * s.engine.maxRpm, down * 1.55) && wheelRpm < down) { this.gear--; this.shift = 0.2; }
    }
    const cut = this.shift > 0.08 || (this.gear === -1 && v < -9) ? 0.1 : 1;
    const force = (torqueAt(s, this.rpm) * drive * ratio * s.efficiency * cut) / (s.wheels.radius * s.engine.drivetrainInertia);
    const dir = this.gear === -1 ? -1 : 1, engineBrake = drive < 0.05 && av > 1 ? s.engineBrake ?? 420 : 0, hold = drive < 0.02 && av < 0.7 && brake < 0.05 ? s.hold ?? 900 : 0;
    let grounded = 0; this.slip = 0; const hand = input.handbrake;
    const rot = this.body.rotation(), lv = this.body.linvel(), side = lateral(rot, lv);
    for (let i = 0; i < n; i++) {
      const front = isFront(i), on = c.wheelIsInContact(i); if (on) grounded++;
      // a força do motor vai para o eixo de tração; o freio é dividido entre os eixos
      c.setWheelEngineForce(i, (dir * force * (front ? power : 1 - power)) / per);
      const share = front ? s.brakeBias : 1 - s.brakeBias; c.setWheelBrake(i, ((brake * s.brakeForce * share + engineBrake * (front ? 0 : 1) + hold) / per + (hand && !front ? s.handbrakeForce / per : 0)) * dt);
      c.setWheelFrictionSlip(i, front ? s.grip.front : hand && av > 3 ? s.grip.handbrakeRear : s.grip.rear);
    }
    const slide = Math.abs(side) / Math.max(4, av); this.slip = grounded ? clamp((slide - 0.12) * 3.2 + (brake > 0.85 && av > 6 ? 0.35 : 0) + (hand && av > 4 ? 0.4 : 0) + (drive > 0.9 && av < 5 && this.gear === 1 ? 0.12 : 0), 0, 1) : 0; this.airborne = grounded === 0;
    // resistência do ar e do piso
    const sp = Math.hypot(lv.x, lv.y, lv.z); if (sp > 0.1) { const f = -(0.6 * s.dragArea * sp * sp + (grounded ? s.rollingResistance * this.mass * 9.81 : 0)) * dt / sp; this.body.applyImpulse({ x: lv.x * f, y: 0, z: lv.z * f }, true); }
    // transferência de peso: a força dos pneus age no chão, abaixo do centro de massa, e a carroceria inclina
    if (grounded > 1) { const f = forward(rot), a = { x: (lv.x - this.was.x) / dt, z: (lv.z - this.was.z) / dt }, sx = f.z, sz = -f.x, lat = clamp(a.x * sx + a.z * sz, -12, 12), lon = clamp(a.x * f.x + a.z * f.z, -12, 12); this.latG += (lat - this.latG) * Math.min(1, dt * 9); this.lonG += (lon - this.lonG) * Math.min(1, dt * 9); const r = this.latG * this.mass * (s.rollArm + this.high * 0.15) * dt, p = -this.lonG * this.mass * s.pitchArm * dt; this.body.applyTorqueImpulse({ x: f.x * r + sx * p, y: 0, z: f.z * r + sz * p }, true); } this.was.x = lv.x; this.was.z = lv.z;
    if (n === 2) this.balance(rot, side, dt);
    c.updateVehicle(dt, undefined, 0xffff_0001, (o) => o.parent()?.handle !== this.body.handle);
    for (let i = 0; i < n; i++) { const locked = hand && !isFront(i) && av > 0.5; if (!locked) this.spin[i] = (this.spin[i]! + (v / s.wheels.radius) * dt) % (Math.PI * 2); this.travel[i] = c.wheelSuspensionLength(i) ?? s.suspension.rest; }
    this.jolt();
  }
  /** Mudança brusca de velocidade desde o passo anterior. */
  protected jolt(): void {
    const q = this.body.linvel(); this.impact = Math.hypot(q.x - this.prev.x, q.z - this.prev.z); this.prev = { x: q.x, y: q.y, z: q.z }; Object.assign(this.pre, q);
  }
  /** Velocidade um passo antes da batida. */
  get velocityBefore(): { x: number; y: number; z: number } { return this.pre; }
  /** Piloto equilibrando a moto: o corpo físico fica em pé e a imagem deita na curva. */
  private balance(q: { x: number; y: number; z: number; w: number }, _side: number, dt: number): void {
    const w = this.body.angvel(), f = forward(q), turn = Math.atan2(this.speed * w.y, 9.81); this.lean += ((this.fallen ? 0 : clamp(turn, -0.82, 0.82)) - this.lean) * Math.min(1, dt * 7); if (this.fallen) return;
    const roll = Math.asin(clamp(2 * (q.x * q.y + q.w * q.z), -1, 1)), rate = w.x * f.x + w.z * f.z, I = this.mass * 0.24, k = -(roll * 170 + rate * 20) * I * dt; this.body.applyTorqueImpulse({ x: f.x * k, y: 0, z: f.z * k }, true);
    // roda da frente no ar e a de trás no chão: o piloto joga o peso à frente e segura a empinada
    if (this.controller.wheelIsInContact(1) && !this.controller.wheelIsInContact(0)) { const up = Math.asin(clamp(2 * (q.y * q.z - q.w * q.x), -1, 1)), r = -(w.x * f.z - w.z * f.x), g = Math.max(0, (up - 0.14) * 95 + r * 11) * this.mass * 0.3 * dt; this.body.applyTorqueImpulse({ x: f.z * g, y: 0, z: -f.x * g }, true); }
  }
  /** Depois do passo da física: se a velocidade mudou de repente, procura onde pegou. */
  after(): void {
    const v = this.body.linvel(), d = { x: v.x - this.pre.x, y: v.y - this.pre.y, z: v.z - this.pre.z }, dv = Math.hypot(d.x, d.z); if (dv < 1.1) return; let best = 0, dir = { x: 0, y: 0, z: 0 }, pts: { x: number; y: number; z: number }[] = [];
    for (const c of this.colliders) this.physics.world.contactPairsWith(c, (o) => this.physics.world.contactPair(c, o, (m) => {
      const n = m.normal(), k = n.x * d.x + n.y * d.y + n.z * d.z; if (Math.abs(n.y) > 0.75) return; let sum = 0; for (let i = 0; i < m.numContacts(); i++) sum += m.contactImpulse(i); const N = m.numSolverContacts(); if (!N || sum <= best) return; best = sum; const s = k < 0 ? -1 : 1; dir = { x: n.x * s, y: n.y * s, z: n.z * s }; pts = []; for (let i = 0; i < N; i++) pts.push(m.solverContactPoint(i)!);
    })); if (!pts.length) return;
    const t = this.body.translation(), q = this.body.rotation(), y = modelY(this.base), local = (p: { x: number; y: number; z: number }): V3 => { const r = unspin(q, { x: p.x - t.x, y: p.y - t.y, z: p.z - t.z }); return [r.x, r.y - y, r.z]; }, l = unspin(q, dir); if (!this.blow || this.blow.dv < dv) this.blow = { points: pts.map(local), dir: [l.x, l.y, l.z], dv };
  }
  /** Chão sob as rodas que tocam nele: direção média em `n`, ponto médio em `c`. Falso no ar ou logo depois de mudar de lugar. */
  floor(n: { x: number; y: number; z: number }, c: { x: number; y: number; z: number }): boolean {
    let k = 0; n.x = n.y = n.z = c.x = c.y = c.z = 0; const t = this.body.translation(); for (let i = 0; i < this.wheels.length; i++) { if (!this.controller.wheelIsInContact(i)) continue; const a = this.controller.wheelContactNormal(i), b = this.controller.wheelContactPoint(i); if (!a || !b || Math.hypot(b.x - t.x, b.z - t.z) > this.base.size.rear + 1) continue; k++; n.x += a.x; n.y += a.y; n.z += a.z; c.x += b.x; c.y += b.y; c.z += b.z; }
    const l = Math.hypot(n.x, n.y, n.z); if (!k || l < 1e-3 || n.y / l < 0.5) return false; n.x /= l; n.y /= l; n.z /= l; c.x /= k; c.y /= k; c.z /= k; return true;
  }
  /** Volta para as rodas quando capota. */
  upright(): boolean { const q = this.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z) > 0.35; }
  reset(at: { x: number; y: number; z: number }, yaw: number): void { this.body.setTranslation(at, true); this.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.gear = 1; this.steer = this.lean = 0; this.fallen = false; this.blow = null; Object.assign(this.pre, { x: 0, y: 0, z: 0 }); this.latG = this.lonG = this.was.x = this.was.z = 0; this.prev = { x: 0, y: 0, z: 0 }; }
  get yaw(): number { const q = this.body.rotation(); return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); }
}
export function forward(q: { x: number; y: number; z: number; w: number }): { x: number; z: number } { const x = 2 * (q.x * q.z + q.w * q.y), z = 1 - 2 * (q.x * q.x + q.y * q.y), l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; }
function lateral(q: { x: number; y: number; z: number; w: number }, v: { x: number; y: number; z: number }): number { const x = 1 - 2 * (q.y * q.y + q.z * q.z), y = 2 * (q.x * q.y + q.w * q.z), z = 2 * (q.x * q.z - q.w * q.y); return v.x * x + v.y * y + v.z * z; }
function unspin(q: { x: number; y: number; z: number; w: number }, v: { x: number; y: number; z: number }): { x: number; y: number; z: number } { const { x, y, z, w } = q, a = 2 * (z * v.y - y * v.z), b = 2 * (x * v.z - z * v.x), c = 2 * (y * v.x - x * v.y); return { x: v.x + w * a + (z * b - y * c), y: v.y + w * b + (x * c - z * a), z: v.z + w * c + (y * a - x * b) }; }
