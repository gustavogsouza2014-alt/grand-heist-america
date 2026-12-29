import { AnimationMixer, Group, LoopOnce, LoopRepeat, MathUtils, Quaternion, Vector3, type AnimationAction, type AnimationClip, type Bone, type Mesh, type MeshStandardMaterial, type Object3D, type Texture } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import { clamp, damp, dampAngle, smooth, wrap } from '../core/math';
import { GROUP, RAPIER, type Physics } from '../physics/physics';

export const WALK = 1.55, RUN = 4.7, CROUCH = 1.0, RADIUS = 0.27, HEIGHT = 1.85;
/** Velocidade natural de cada passada (m/s), medida na origem para o pé não escorregar. */
const NATURAL = { andar: 1.133, trotar: 6.31, agachado_andar: 0.756 };

/** Corpo de Marcus na física: cápsula que sobe meio-fio e desliza em paredes. */
export class Walker {
  readonly body: RAPIERNS.RigidBody; readonly collider: RAPIERNS.Collider; private readonly ctl: RAPIERNS.KinematicCharacterController;
  readonly pos = new Vector3(); readonly prev = new Vector3(); yaw = 0; prevYaw = 0; speed = 0; grounded = true; crouch = false; private vy = 0; private readonly vel = new Vector3(); enabled = true; turn = 0;
  constructor(private readonly physics: Physics, at: number[], yaw: number) {
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(at[0]!, at[1]! + HEIGHT / 2, at[2]!)); this.collider = physics.world.createCollider(RAPIER.ColliderDesc.capsule(HEIGHT / 2 - RADIUS, RADIUS).setCollisionGroups(GROUP.person), this.body);
    this.ctl = physics.world.createCharacterController(0.015); this.ctl.enableAutostep(0.32, 0.12, false); this.ctl.enableSnapToGround(0.3); this.ctl.setMaxSlopeClimbAngle(0.85); this.ctl.setApplyImpulsesToDynamicBodies(false); this.pos.fromArray(at); this.prev.copy(this.pos); this.yaw = this.prevYaw = yaw;
  }
  /** wish: direção desejada no mundo, com tamanho de 0 a 1. */
  step(wish: { x: number; z: number }, run: boolean, dt: number): void {
    this.prev.copy(this.pos); this.prevYaw = this.yaw; if (!this.enabled) return; const m = Math.min(1, Math.hypot(wish.x, wish.z)), top = this.crouch ? CROUCH : run && m > 0.5 ? RUN : WALK * (0.35 + 0.65 * m);
    // peso: leva um instante para partir, parar e virar
    const tx = m > 0.08 ? (wish.x / Math.max(m, 0.001)) * top : 0, tz = m > 0.08 ? (wish.z / Math.max(m, 0.001)) * top : 0, rate = m > 0.08 ? (run ? 4.2 : 6.5) : 8.5; this.vel.x = damp(this.vel.x, tx, rate, dt); this.vel.z = damp(this.vel.z, tz, rate, dt);
    if (m > 0.08) { const y = Math.atan2(wish.x, wish.z); this.turn = damp(this.turn, clamp(wrap(y - this.yaw) * 2, -1, 1), 7, dt); this.yaw = dampAngle(this.yaw, y, run ? 8 : 9.5, dt); } else this.turn = damp(this.turn, 0, 7, dt);
    this.vy = this.grounded ? -1.2 : this.vy - 9.81 * dt; this.ctl.computeColliderMovement(this.collider, { x: this.vel.x * dt, y: this.vy * dt, z: this.vel.z * dt }, undefined, GROUP.person); const d = this.ctl.computedMovement(); this.grounded = this.ctl.computedGrounded();
    this.pos.x += d.x; this.pos.y += d.y; this.pos.z += d.z; if (this.pos.y < -3) this.pos.y = 0.2; this.speed = damp(this.speed, Math.hypot(d.x, d.z) / dt, 14, dt); if (Math.hypot(d.x, d.z) / dt < Math.hypot(this.vel.x, this.vel.z) * 0.35) { this.vel.x *= 0.8; this.vel.z *= 0.8; } this.sync();
  }
  sync(): void { this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + HEIGHT / 2, z: this.pos.z }); }
  teleport(p: Vector3, yaw: number): void { this.pos.copy(p); this.prev.copy(p); this.yaw = this.prevYaw = yaw; this.vel.set(0, 0, 0); this.speed = 0; this.vy = 0; this.body.setTranslation({ x: p.x, y: p.y + HEIGHT / 2, z: p.z }, true); this.sync(); }
  setSolid(v: boolean): void { this.collider.setEnabled(v); this.enabled = v; void this.physics; }
}

type Clip = 'parado' | 'andar' | 'trotar' | 'agachado' | 'agachado_andar' | 'dirigir' | 'interagir' | 'sentar';
export class MarcusView {
  readonly root = new Group(); readonly mats: MeshStandardMaterial[] = []; private readonly mixer: AnimationMixer; private readonly act = new Map<Clip, AnimationAction>(); private phase = 0; private readonly bones = new Map<string, Bone>(); private readonly q = new Quaternion(); private readonly e = new Vector3();
  private seat = 0; private look = { yaw: 0, pitch: 0 }; private oneShot: AnimationAction | null = null; private lean = 0; seated = false; steer = 0; onStep: ((run: boolean) => void) | null = null;
  constructor(model: Object3D, clips: AnimationClip[]) {
    this.root.add(model); this.mixer = new AnimationMixer(model); model.traverse((o) => { if ((o as Bone).isBone) this.bones.set(o.name, o as Bone); const m = o as Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const s = m.material as MeshStandardMaterial; if (!this.mats.includes(s)) this.mats.push(s); s.metalness = 0; if (s.name === 'pele') s.roughness = 0.62; else if (s.name === 'roupa') s.roughness = 0.9; else if (s.name === 'botas') s.roughness = 0.6; } });
    for (const c of clips) { const a = this.mixer.clipAction(c); a.setLoop(LoopRepeat, Infinity); a.enabled = true; a.setEffectiveWeight(0); a.play(); this.act.set(c.name as Clip, a); } this.act.get('parado')!.setEffectiveWeight(1);
  }
  private get(c: Clip): AnimationAction { return this.act.get(c)!; }
  play(c: 'interagir', speed = 1): void { const a = this.get(c); a.reset(); a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = speed; a.play(); this.oneShot = a; }
  setReflection(t: Texture | null): void { for (const m of this.mats) if (m.envMap !== t) { m.envMap = t; m.envMapIntensity = m.name === 'pele' ? 2 : 1.35; } }
  bone(n: string): Bone | undefined { return this.bones.get(n); }

  update(dt: number, w: { speed: number; turn: number; crouch: boolean }, gaze: { yaw: number; pitch: number } | null): void {
    this.seat = damp(this.seat, this.seated ? 1 : 0, 9, dt); const sp = w.speed, moving = smooth((sp - 0.12) / 0.7), run = smooth((sp - 1.75) / 1.9);
    const set = (c: Clip, v: number): void => { const a = this.get(c), n = damp(a.getEffectiveWeight(), v, 11, dt); a.setEffectiveWeight(n < 0.002 ? 0 : n); }; let one = 0;
    if (this.oneShot) { const a = this.oneShot, d = a.getClip().duration, t = a.time / d; one = smooth(t / 0.15) * (1 - smooth((t - 0.72) / 0.28)) * 0.92; a.setEffectiveWeight(one); if (t >= 0.999) { this.oneShot = null; a.setEffectiveWeight(0); } }
    const foot = (1 - this.seat) * (1 - one), up = w.crouch ? 0 : 1; set('parado', foot * (1 - moving) * up); set('andar', foot * moving * (1 - run) * up); set('trotar', foot * moving * run * up); set('agachado', foot * (1 - moving) * (1 - up)); set('agachado_andar', foot * moving * (1 - up)); this.get('dirigir').setEffectiveWeight(this.seat);
    // passadas em fase: andar e correr se misturam sem o pé escorregar
    const len = (c: 'andar' | 'trotar' | 'agachado_andar'): number => NATURAL[c] * this.get(c).getClip().duration, stride = w.crouch ? len('agachado_andar') : len('andar') + (len('trotar') - len('andar')) * run, before = this.phase; this.phase = (this.phase + (sp / stride) * dt) % 1; for (const c of ['andar', 'trotar', 'agachado_andar'] as const) { const a = this.get(c); a.timeScale = 0; a.time = this.phase * a.getClip().duration; }
    if (moving > 0.4 && !this.seated && (Math.floor(before * 2) !== Math.floor(this.phase * 2))) this.onStep?.(run > 0.5); this.mixer.update(dt);
    // inclina o corpo na curva e olha para onde a câmera aponta
    this.lean = damp(this.lean, w.turn * run * 0.12, 6, dt); this.root.children[0]!.rotation.z = -this.lean; const g = gaze ?? { yaw: 0, pitch: 0 }; this.look.yaw = damp(this.look.yaw, clamp(g.yaw, -1.05, 1.05), 4.5, dt); this.look.pitch = damp(this.look.pitch, clamp(g.pitch, -0.35, 0.3), 4.5, dt);
    // coluna mais ereta ao andar; a cabeça compensa e segue olhando para a frente
    const up2 = moving * up * foot * (1 - run * 0.4) * 0.1; for (const b of ['spine001', 'spine002']) this.twist(b, 0, -up2); this.twist('neck', 0, up2);
    this.twist('neck', this.look.yaw * 0.38, this.look.pitch * 0.3); this.twist('head', this.look.yaw * 0.5, this.look.pitch * 0.6); if (this.seat > 0.01) this.sit();
  }
  /** Gira um osso no espaço do personagem, por cima da animação. */
  private twist(name: string, yaw: number, pitch: number, roll = 0): void { const b = this.bones.get(name); if (!b?.parent) return; const pq = b.parent.getWorldQuaternion(new Quaternion()), rq = this.root.getWorldQuaternion(new Quaternion()), local = pq.clone().invert().multiply(rq); this.q.setFromAxisAngle(this.e.set(0, 1, 0), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll)); b.quaternion.premultiply(local.clone().multiply(this.q).multiply(local.invert())); b.updateMatrixWorld(true); }
  /** Ajusta a pose ao banco baixo do sedã: pernas estendidas, mãos acompanham o volante. */
  private sit(): void { const k = this.seat; for (const s of ['L', 'R']) { const f = (n: string): string => this.bones.has(`${n}.${s}`) ? `${n}.${s}` : `${n}${s}`; this.twist(f('thigh'), 0, -0.2 * k); this.twist(f('shin'), 0, -0.52 * k); const d = (s === 'L' ? 1 : -1) * this.steer * k; this.twist(f('upper_arm'), 0, -d * 0.34 + 0.05 * k); } this.twist('head', 0, 0.1 * k); }
  /** Mede onde fica o quadril na pose de dirigir, para encaixar no banco. */
  measureSeat(): Vector3 { const w = [...this.act.values()].map((a) => a.getEffectiveWeight()); this.act.forEach((a, k) => a.setEffectiveWeight(k === 'dirigir' ? 1 : 0)); this.mixer.update(0.001); this.root.updateMatrixWorld(true); const h = this.hips().applyMatrix4(this.root.matrixWorld.clone().invert()); [...this.act.values()].forEach((a, i) => a.setEffectiveWeight(w[i]!)); return h; }
  hips(): Vector3 { return (this.bones.get('hips') ?? this.root).getWorldPosition(new Vector3()); }
}
export const degrees = MathUtils.radToDeg;
