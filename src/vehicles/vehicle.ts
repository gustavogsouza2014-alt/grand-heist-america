import type RAPIERNS from '@dimforge/rapier3d-compat';
import { GROUP, RAPIER, type Physics } from '../physics/physics';
import { approach, clamp, lerp } from '../core/math';

export interface VehicleSpec {
  id: string; name: string; mass: number; halfExtents: number[]; centerOfMass: number[];
  wheels: { radius: number; track: number; front: number; rear: number };
  suspension: { rest: number; travel: number; stiffness: number; compression: number; relaxation: number };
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

/** Curva de torque: cheia no meio, caindo perto do limite. */
export function torqueAt(spec: VehicleSpec, rpm: number): number {
  const t = clamp(rpm / spec.engine.maxRpm, 0, 1.05); const c = 0.62 + 1.42 * t - 1.36 * t * t;
  return t >= 1.02 ? 0 : spec.engine.peakTorque * clamp(c, 0, 1);
}

/** Carro com quatro raios de suspensão. A carga é massa de verdade: muda aceleração, freio e equilíbrio. */
export class Vehicle {
  readonly body: RAPIERNS.RigidBody; readonly controller: RAPIERNS.DynamicRayCastVehicleController; readonly collider: RAPIERNS.Collider;
  gear = 1; rpm: number; steer = 0; speed = 0; load = 0; slip = 0; throttle = 0; braking = false; airborne = false; impact = 0;
  readonly spin = [0, 0, 0, 0]; readonly travel = [0, 0, 0, 0];
  private latG = 0; private lonG = 0; private readonly was = { x: 0, z: 0 };
  private shift = 0; private prev = { x: 0, y: 0, z: 0 };

  constructor(readonly spec: VehicleSpec, physics: Physics, at: number[], yaw: number) {
    const w = physics.world, [hx, hy, hz] = spec.halfExtents as [number, number, number];
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at[0]!, at[1]!, at[2]!).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCanSleep(false).setLinearDamping(0).setAngularDamping(0.35).setCcdEnabled(true));
    // casco arredondado: raspa e desliza em vez de travar em quinas
    this.collider = w.createCollider(RAPIER.ColliderDesc.roundCuboid(hx - 0.12, hy - 0.12, hz - 0.12, 0.12).setTranslation(0, 0.02, 0).setDensity(0).setFriction(0.22).setRestitution(0.08).setCollisionGroups(GROUP.car), this.body);
    w.createCollider(RAPIER.ColliderDesc.roundCuboid(0.52, 0.2, 0.95, 0.1).setTranslation(0, 0.62, -0.3).setDensity(0).setFriction(0.3).setCollisionGroups(GROUP.car), this.body);
    this.controller = w.createVehicleController(this.body); this.controller.indexUpAxis = 1; this.controller.setIndexForwardAxis = 2;
    const s = spec.suspension, r = spec.wheels;
    for (const [x, z] of [[r.track, r.front], [-r.track, r.front], [r.track, r.rear], [-r.track, r.rear]] as const) {
      const i = this.controller.numWheels(); this.controller.addWheel({ x, y: -0.06, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, s.rest, r.radius);
      this.controller.setWheelSuspensionStiffness(i, s.stiffness); this.controller.setWheelSuspensionCompression(i, s.compression); this.controller.setWheelSuspensionRelaxation(i, s.relaxation);
      this.controller.setWheelMaxSuspensionTravel(i, s.travel); this.controller.setWheelMaxSuspensionForce(i, 40000); this.controller.setWheelSideFrictionStiffness(i, spec.grip.side);
    }
    this.rpm = spec.engine.idleRpm; this.setLoad(0);
  }
  get mass(): number { return this.spec.mass + this.load; }
  /** Coloca carga (kg) no porta-malas e recalcula massa, centro de massa e inércia. */
  setLoad(kg: number): void {
    this.load = clamp(kg, 0, this.spec.maxLoad); const { mass: m, centerOfMass: c, loadBay: b, halfExtents: h } = this.spec, M = m + this.load, k = this.load / M;
    const com = [0, 1, 2].map((i) => lerp(c[i]!, b[i]!, k)) as [number, number, number], d2 = (m * this.load / M) * (b[2]! - c[2]!) ** 2;
    const [a, y, z] = h as [number, number, number], I = { x: (m / 3) * (y * y + z * z) * 0.95 + d2, y: (m / 3) * (a * a + z * z) * 0.9 + d2, z: (m / 3) * (a * a + y * y) * 1.5 };
    this.body.setAdditionalMassProperties(M, { x: com[0], y: com[1], z: com[2] }, I, { x: 0, y: 0, z: 0, w: 1 }, true);
  }
  step(input: DriveInput, dt: number): void {
    const s = this.spec, c = this.controller; this.speed = c.currentVehicleSpeed(); const v = this.speed, av = Math.abs(v);
    // direção: fecha menos em velocidade, volta sozinha
    const limit = s.steer.max / (1 + av * s.steer.speedFalloff * (1 + av * 0.035)), target = clamp(input.steer, -1, 1) * limit;
    this.steer = approach(this.steer, target, (Math.abs(target) < Math.abs(this.steer) ? s.steer.return : s.steer.rate) * dt * (0.35 + limit));
    c.setWheelSteering(0, this.steer); c.setWheelSteering(1, this.steer);
    // acelerador e freio trocam de papel ao dar ré
    let drive = input.throttle, brake = input.brake;
    if (v < 0.6 && input.brake > 0.05 && input.throttle < 0.05) { this.gear = -1; drive = input.brake; brake = 0; }
    else if (this.gear === -1 && (input.throttle > 0.05 || v > 0.8)) { if (v < -0.8) { brake = input.throttle; drive = 0; } else this.gear = 1; }
    else if (this.gear === -1 && input.brake < 0.05 && v > -0.3) this.gear = 1;
    this.throttle = drive; this.braking = brake > 0.05;
    const ratio = (this.gear === -1 ? s.reverse : s.gears[this.gear - 1]!) * s.finalDrive, wheelRpm = (av / s.wheels.radius) * 9.549 * ratio;
    // no arranque a embreagem patina: a rotação não fica presa à da roda
    const free = s.engine.idleRpm + drive * 1700, want = Math.max(wheelRpm, av < 6 ? free : s.engine.idleRpm); this.rpm += (want - this.rpm) * Math.min(1, dt * 11);
    this.shift = Math.max(0, this.shift - dt);
    if (this.gear > 0 && this.shift === 0) {
      const up = lerp(0.46, 0.93, drive) * s.engine.maxRpm, down = lerp(0.24, 0.5, drive) * s.engine.maxRpm;
      if (wheelRpm > up && this.gear < s.gears.length) { this.gear++; this.shift = 0.28; } else if (this.gear > 1 && (wheelRpm * s.gears[this.gear - 2]!) / s.gears[this.gear - 1]! < Math.min(0.86 * s.engine.maxRpm, down * 1.55) && wheelRpm < down) { this.gear--; this.shift = 0.2; }
    }
    const cut = this.shift > 0.08 || (this.gear === -1 && v < -9) ? 0.1 : 1;
    const force = (torqueAt(s, this.rpm) * drive * ratio * s.efficiency * cut) / (s.wheels.radius * s.engine.drivetrainInertia);
    const dir = this.gear === -1 ? -1 : 1, engineBrake = drive < 0.05 && av > 1 ? 420 : 0, hold = drive < 0.02 && av < 0.7 && brake < 0.05 ? 900 : 0;
    let grounded = 0; this.slip = 0; const hand = input.handbrake;
    const rot = this.body.rotation(), lv = this.body.linvel(), side = lateral(rot, lv);
    for (let i = 0; i < 4; i++) {
      const front = i < 2, on = c.wheelIsInContact(i); if (on) grounded++;
      // o motor empurra as rodas traseiras; o freio é dividido entre os eixos
      c.setWheelEngineForce(i, front ? 0 : (dir * force) / 2);
      const share = front ? s.brakeBias : 1 - s.brakeBias; c.setWheelBrake(i, ((brake * s.brakeForce * share + engineBrake * (front ? 0 : 1) + hold) / 2 + (hand && !front ? s.handbrakeForce / 2 : 0)) * dt);
      c.setWheelFrictionSlip(i, front ? s.grip.front : hand && av > 3 ? s.grip.handbrakeRear : s.grip.rear);
    }
    const slide = Math.abs(side) / Math.max(4, av); this.slip = grounded ? clamp((slide - 0.12) * 3.2 + (brake > 0.85 && av > 6 ? 0.35 : 0) + (hand && av > 4 ? 0.4 : 0) + (drive > 0.9 && av < 5 && this.gear === 1 ? 0.12 : 0), 0, 1) : 0; this.airborne = grounded === 0;
    // resistência do ar e do piso
    const sp = Math.hypot(lv.x, lv.y, lv.z); if (sp > 0.1) { const f = -(0.6 * s.dragArea * sp * sp + (grounded ? s.rollingResistance * this.mass * 9.81 : 0)) * dt / sp; this.body.applyImpulse({ x: lv.x * f, y: 0, z: lv.z * f }, true); }
    // transferência de peso: a força dos pneus age no chão, abaixo do centro de massa, e a carroceria inclina
    if (grounded > 1) { const f = forward(rot), a = { x: (lv.x - this.was.x) / dt, z: (lv.z - this.was.z) / dt }, sx = f.z, sz = -f.x, lat = clamp(a.x * sx + a.z * sz, -12, 12), lon = clamp(a.x * f.x + a.z * f.z, -12, 12); this.latG += (lat - this.latG) * Math.min(1, dt * 9); this.lonG += (lon - this.lonG) * Math.min(1, dt * 9); const r = this.latG * this.mass * s.rollArm * dt, p = -this.lonG * this.mass * s.pitchArm * dt; this.body.applyTorqueImpulse({ x: f.x * r + sx * p, y: 0, z: f.z * r + sz * p }, true); } this.was.x = lv.x; this.was.z = lv.z;
    c.updateVehicle(dt, undefined, 0xffff_0001, (o) => o.parent()?.handle !== this.body.handle);
    for (let i = 0; i < 4; i++) { const locked = (hand && i > 1 && av > 0.5); if (!locked) this.spin[i] = (this.spin[i]! + (v / s.wheels.radius) * dt) % (Math.PI * 2); this.travel[i] = c.wheelSuspensionLength(i) ?? s.suspension.rest; }
    const n = this.body.linvel(), jump = Math.hypot(n.x - this.prev.x, n.z - this.prev.z); this.impact = jump; this.prev = { x: n.x, y: n.y, z: n.z };
  }
  /** Volta para as rodas quando capota. */
  upright(): boolean { const q = this.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z) > 0.35; }
  reset(at: { x: number; y: number; z: number }, yaw: number): void { this.body.setTranslation(at, true); this.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.gear = 1; this.steer = 0; this.latG = this.lonG = this.was.x = this.was.z = 0; this.prev = { x: 0, y: 0, z: 0 }; }
  get yaw(): number { const q = this.body.rotation(); return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); }
}
function forward(q: { x: number; y: number; z: number; w: number }): { x: number; z: number } { const x = 2 * (q.x * q.z + q.w * q.y), z = 1 - 2 * (q.x * q.x + q.y * q.y), l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; }
function lateral(q: { x: number; y: number; z: number; w: number }, v: { x: number; y: number; z: number }): number { const x = 1 - 2 * (q.y * q.y + q.z * q.z), y = 2 * (q.x * q.y + q.w * q.z), z = 2 * (q.x * q.z - q.w * q.y); return v.x * x + v.y * y + v.z * z; }
