import { AnimationMixer, Group, LoopOnce, LoopRepeat, MathUtils, Quaternion, Vector3, type AnimationAction, type AnimationClip, type Bone, type Mesh, type MeshStandardMaterial, type Object3D, type Texture } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import { clamp, damp, dampAngle, smooth, wrap } from '../core/math';
import { GROUP, RAPIER, type Physics } from '../physics/physics';

export const WALK = 1.55, RUN = 4.7, CROUCH = 1.0, RADIUS = 0.27, HEIGHT = 1.85;
/** Velocidade natural de cada passada (m/s), medida na origem para o pé não escorregar. */
const NATURAL = { andar: 1.133, trotar: 6.31, agachado_andar: 0.756 };

/** Degrau que ele sobe sem parar (m) e massa (kg). */
const STEP_UP = 0.34, MASS = 84;

/**
 * Corpo de Marcus na física. O movimento é separado em dois: o tronco (cápsula acima do degrau) decide
 * paredes e carros; os pés seguem a altura medida do piso, e ele cai com a gravidade quando falta chão.
 */
export class Walker {
  readonly body: RAPIERNS.RigidBody; readonly collider: RAPIERNS.Collider; private readonly ctl: RAPIERNS.KinematicCharacterController; private readonly trunk: RAPIERNS.Collider; private readonly shape: RAPIERNS.Capsule;
  readonly pos = new Vector3(); readonly prev = new Vector3(); yaw = 0; prevYaw = 0; speed = 0; grounded = true; crouch = false; private vy = 0; private readonly vel = new Vector3(); enabled = true; turn = 0;
  private readonly mid = STEP_UP + (HEIGHT - STEP_UP) / 2;
  constructor(private readonly physics: Physics, at: number[], yaw: number) {
    const w = physics.world, half = (HEIGHT - STEP_UP) / 2 - RADIUS; this.shape = new RAPIER.Capsule(half, RADIUS); this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(at[0]!, at[1]! + HEIGHT / 2, at[2]!));
    // corpo inteiro: só empurra objetos soltos; tronco: só consulta, para não atravessar nada
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(HEIGHT / 2 - RADIUS, RADIUS).setFriction(0.3).setCollisionGroups(GROUP.person), this.body); this.trunk = w.createCollider(RAPIER.ColliderDesc.capsule(half, RADIUS).setTranslation(0, STEP_UP / 2, 0).setSensor(true).setCollisionGroups(0x0004_0000), this.body);
    this.ctl = w.createCharacterController(0.02); this.ctl.setApplyImpulsesToDynamicBodies(true); this.ctl.setCharacterMass(MASS); this.pos.fromArray(at); this.prev.copy(this.pos); this.yaw = this.prevYaw = yaw;
  }
  /** wish: direção desejada no mundo, com tamanho de 0 a 1. */
  step(wish: { x: number; z: number }, run: boolean, dt: number): void {
    this.prev.copy(this.pos); this.prevYaw = this.yaw; if (!this.enabled) return; const m = Math.min(1, Math.hypot(wish.x, wish.z)), go = m > 0.08, y = go ? Math.atan2(wish.x, wish.z) : this.yaw, off = wrap(y - this.yaw);
    // ninguém anda de costas para onde olha: enquanto o corpo vira, o passo encurta
    const top = (this.crouch ? CROUCH : run && m > 0.5 ? RUN : WALK * (0.35 + 0.65 * m)) * (0.12 + 0.88 * Math.max(0, Math.cos(off)) ** 1.5), rate = go ? (run ? 4.2 : 6.5) : 8.5, tx = go ? (wish.x / m) * top : 0, tz = go ? (wish.z / m) * top : 0; this.vel.x = damp(this.vel.x, tx, rate, dt); this.vel.z = damp(this.vel.z, tz, rate, dt);
    this.turn = damp(this.turn, go ? clamp(off * 2, -1, 1) : 0, 7, dt); if (go) this.yaw = dampAngle(this.yaw, y, run ? 8 : 9.5, dt);
    this.ctl.computeColliderMovement(this.trunk, { x: this.vel.x * dt, y: 0, z: this.vel.z * dt }, undefined, 0xffff_0013); const d = this.ctl.computedMovement(), out = this.escape(); this.pos.x += d.x + out.x; this.pos.z += d.z + out.z; this.floor(dt);
    const real = Math.hypot(d.x, d.z) / dt; this.speed = damp(this.speed, real, 14, dt); if (real < Math.hypot(this.vel.x, this.vel.z) * 0.35) { this.vel.x *= 0.8; this.vel.z *= 0.8; } this.sync();
  }
  /** Pés no piso: sobe e desce degraus depressa, mas sem salto; sem chão por perto, cai. */
  private floor(dt: number): void {
    const g = this.physics.groundAt(this.pos.x, this.pos.z, this.pos.y + STEP_UP + 0.05, 3); if (g !== null && g > this.pos.y - (this.grounded ? STEP_UP : 0.02)) { this.grounded = true; this.vy = 0; const dy = g - this.pos.y; this.pos.y += clamp(dy, -1.9 * dt, 1.9 * dt); return; }
    this.grounded = false; this.vy -= 9.81 * dt; this.pos.y += this.vy * dt; if (g !== null && this.pos.y <= g) { this.pos.y = g; this.grounded = true; this.vy = 0; }
  }
  /** Se algo foi empurrado para cima dele, afasta-se devagar em vez de ficar preso dentro. */
  private escape(): { x: number; z: number } {
    const at = { x: this.pos.x, y: this.pos.y + this.mid, z: this.pos.z }, rot = { x: 0, y: 0, z: 0, w: 1 }, o = { x: 0, z: 0 }; this.physics.world.intersectionsWithShape(at, rot, this.shape, (c) => { const k = c.contactShape(this.shape, at, rot, 0); if (k && k.distance < 0) { const l = Math.hypot(k.normal1.x, k.normal1.z); if (l > 0.2) { const p = Math.min(0.06, -k.distance + 0.005) / l; o.x += k.normal1.x * p; o.z += k.normal1.z * p; } } return true; }, undefined, 0xffff_0013); return o;
  }
  sync(): void { this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + HEIGHT / 2, z: this.pos.z }); }
  teleport(p: Vector3, yaw: number): void { this.pos.copy(p); this.prev.copy(p); this.yaw = this.prevYaw = yaw; this.vel.set(0, 0, 0); this.speed = 0; this.vy = 0; this.body.setTranslation({ x: p.x, y: p.y + HEIGHT / 2, z: p.z }, true); this.sync(); }
  setSolid(v: boolean): void { this.collider.setEnabled(v); this.enabled = v; }
}

/** Tons de roupa que a oficina vende. A polícia descreve pelo nome. */
export const COATS: [string, string][] = [['de sempre', '#ffffff'], ['preta', '#4a4a4e'], ['vinho', '#a85560'], ['azul', '#6d8fc0'], ['verde', '#7fa07c'], ['ocre', '#d9a860']];
type Clip = 'parado' | 'andar' | 'trotar' | 'agachado' | 'agachado_andar' | 'dirigir' | 'interagir' | 'sentar';
export class MarcusView {
  readonly root = new Group(); readonly mats: MeshStandardMaterial[] = []; private readonly mixer: AnimationMixer; private readonly act = new Map<Clip, AnimationAction>(); private phase = 0; private readonly bones = new Map<string, Bone>(); private readonly q = new Quaternion(); private readonly e = new Vector3();
  private seat = 0; private look = { yaw: 0, pitch: 0 }; private oneShot: AnimationAction | null = null; private lean = 0; seated = false; steer = 0; /** 1 inteiro, 0 invisível; a sombra continua. */ readonly show = { value: 1 }; onStep: ((run: boolean) => void) | null = null;
  /** Pontos do mundo que mãos e pés seguram, com o peso `on` de 0 a 1. `q`: direção do veículo. */ readonly hold = { on: 0, L: new Vector3(), R: new Vector3(), FL: new Vector3(), FR: new Vector3(), feet: false, q: new Quaternion() };
  /** Como ele senta em cada veículo. */ stance: 'sedã' | 'baixo' | 'alto' | 'moto' = 'sedã';
  /** Sentado no carro, a sombra do próprio carro já cobre a dele. */
  shade(on: boolean): void { this.root.traverse((o) => { if ((o as Mesh).isMesh) o.castShadow = on; }); }
  constructor(model: Object3D, clips: AnimationClip[]) {
    this.root.add(model); this.mixer = new AnimationMixer(model); model.traverse((o) => { if ((o as Bone).isBone) this.bones.set(o.name, o as Bone); const m = o as Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const s = m.material as MeshStandardMaterial; if (!this.mats.includes(s)) { this.mats.push(s); s.onBeforeCompile = (h) => { h.uniforms.uShow = this.show; h.fragmentShader = h.fragmentShader.replace('void main() {', 'uniform float uShow;\nvoid main() {\n if (uShow < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uShow) discard;'); }; } s.metalness = 0; if (s.name === 'pele') s.roughness = 0.62; else if (s.name === 'roupa') s.roughness = 0.9; else if (s.name === 'botas') s.roughness = 0.6; } });
    for (const c of clips) { const a = this.mixer.clipAction(c); a.setLoop(LoopRepeat, Infinity); a.enabled = true; a.setEffectiveWeight(0); a.play(); this.act.set(c.name as Clip, a); } this.act.get('parado')!.setEffectiveWeight(1);
  }
  private get(c: Clip): AnimationAction { return this.act.get(c)!; }
  play(c: 'interagir', speed = 1): void { const a = this.get(c); a.reset(); a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = speed; a.play(); this.oneShot = a; }
  setReflection(t: Texture | null): void { for (const m of this.mats) if (m.envMap !== t) { m.envMap = t; m.envMapIntensity = m.name === 'pele' ? 2 : 1.35; } }
  /** Tinge a roupa. */
  dress(i: number): void { for (const m of this.mats) if (m.name === 'roupa') m.color.set((COATS[i] ?? COATS[0]!)[1]); }
  bone(n: string): Bone | undefined { return this.bones.get(n); }

  update(dt: number, w: { speed: number; turn: number; crouch: boolean }, gaze: { yaw: number; pitch: number } | null): void {
    this.seat = damp(this.seat, this.seated ? 1 : 0, 9, dt); const sp = w.speed, moving = smooth((sp - 0.12) / 0.7), run = smooth((sp - 1.75) / 1.9);
    const set = (c: Clip, v: number): void => { const a = this.get(c), n = damp(a.getEffectiveWeight(), v, 11, dt); a.setEffectiveWeight(n < 0.002 ? 0 : n); }; let one = 0;
    if (this.oneShot) { const a = this.oneShot, d = a.getClip().duration, t = a.time / d; one = smooth(t / 0.15) * (1 - smooth((t - 0.72) / 0.28)) * 0.92; a.setEffectiveWeight(one); if (t >= 0.999) { this.oneShot = null; a.setEffectiveWeight(0); } }
    const foot = (1 - this.seat) * (1 - one), up = w.crouch ? 0 : 1; set('parado', foot * (1 - moving) * up); set('andar', foot * moving * (1 - run) * up); set('trotar', foot * moving * run * up); set('agachado', foot * (1 - moving) * (1 - up)); set('agachado_andar', foot * moving * (1 - up)); this.get('dirigir').setEffectiveWeight(this.seat);
    // passadas em fase: andar e correr se misturam sem o pé escorregar
    const len = (c: 'andar' | 'trotar' | 'agachado_andar'): number => NATURAL[c] * this.get(c).getClip().duration, stride = w.crouch ? len('agachado_andar') : len('andar') + (len('trotar') - len('andar')) * run, before = this.phase; this.phase = (this.phase + (sp / stride) * dt) % 1; for (const c of ['andar', 'trotar', 'agachado_andar'] as const) { const a = this.get(c); a.timeScale = 0; a.time = this.phase * a.getClip().duration; }
    if (moving > 0.4 && !this.seated && (Math.floor(before * 2) !== Math.floor(this.phase * 2))) this.onStep?.(run > 0.5); this.unpose(); this.mixer.update(dt);
    // inclina o corpo na curva e olha para onde a câmera aponta
    this.lean = damp(this.lean, w.turn * run * 0.12, 6, dt); this.root.children[0]!.rotation.z = -this.lean; const g = gaze ?? { yaw: 0, pitch: 0 }; this.look.yaw = damp(this.look.yaw, clamp(g.yaw, -1.05, 1.05), 4.5, dt); this.look.pitch = damp(this.look.pitch, clamp(g.pitch, -0.35, 0.3), 4.5, dt);
    // coluna mais ereta que nas animações de origem; o pescoço compensa e ele segue olhando para a frente
    const w1 = (c: Clip): number => this.get(c).getEffectiveWeight(), back = w1('andar') * 0.05 + w1('trotar') * 0.13 + (w1('agachado') + w1('agachado_andar')) * 0.2; for (const b of ['spine001', 'spine002', 'spine003']) this.twist(b, 0, -back); this.twist('neck', 0, back * 1.5); this.twist('head', 0, back * 1.2);
    this.twist('neck', this.look.yaw * 0.38, this.look.pitch * 0.3); this.twist('head', this.look.yaw * 0.5, this.look.pitch * 0.6); this.relax((1 - this.seat) * (1 - one)); if (this.seat > 0.01) this.sit();
  }
  /** Mãos soltas a pé: punho na linha do antebraço e dedos levemente curvados, mais fechados no mindinho e na corrida. */
  private relax(k: number): void {
    if (k < 0.01) return; this.root.updateMatrixWorld(true); const run = this.get('trotar').getEffectiveWeight();
    for (const s of ['L', 'R'] as const) {
      const B = (n: string): Bone | undefined => this.bones.get(this.bn(n, s)), P = (b: Bone): Vector3 => b.getWorldPosition(new Vector3()), fa = B('forearm'), h = B('hand'), mid = B('f_middle01'), ix = B('f_index01'), pk = B('f_pinky01'); if (!fa || !h || !mid || !ix || !pk) continue;
      const arm = P(h).sub(P(fa)).normalize(); this.aim(h, P(mid).sub(P(h)), arm.clone(), 0.85 * k);
      const m = s === 'L' ? 1 : -1, dir = P(mid).sub(P(h)).normalize(), palmOf = (): Vector3 => dir.clone().cross(P(pk).sub(P(ix))).normalize().multiplyScalar(-m);
      // palma voltada para a coxa e um pouco para trás, não para a frente
      const now = palmOf(), want = new Vector3(-m, 0, -0.45).applyQuaternion(this.root.getWorldQuaternion(new Quaternion())); want.addScaledVector(dir, -want.dot(dir)).normalize(); this.turn(h, dir, clamp(Math.atan2(now.clone().cross(want).dot(dir), now.dot(want)), -1.1, 1.1) * 0.8 * k);
      const palm = palmOf(), hinge = dir.clone().cross(palm).normalize();
      for (const [i, n] of ['f_index', 'f_middle', 'f_ring', 'f_pinky'].entries()) { const c = (1 + i * 0.12) * (1 + run * 0.75), b1 = B(`${n}01`), b2 = B(`${n}02`), b3 = B(`${n}03`); if (!b1 || !b2 || !b3) continue; const to = (a: number): Vector3 => dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(palm, Math.sin(a)); this.aim(b1, P(b2).sub(P(b1)), to(0.28 * c), k); this.aim(b2, P(b3).sub(P(b2)), to(0.8 * c), k); this.turn(b3, hinge, 0.3 * c * k); }
    }
  }
  /**
   * Devolve os ossos ajustados à pose pura da animação. O mixer só regrava um osso quando o valor animado muda;
   * sem isto, o ajuste do quadro anterior ficaria no osso e se somaria ao novo, enrolando a coluna.
   */
  private readonly pure = new Map<Bone, Quaternion>();
  /** Corta qualquer gesto em andamento (recomeço). */
  settle(): void { if (this.oneShot) { this.oneShot.setEffectiveWeight(0); this.oneShot = null; } }
  private unpose(): void { this.pure.forEach((q, b) => b.quaternion.copy(q)); this.pure.clear(); }
  /** Gira um osso no espaço do personagem, por cima da animação. */
  private twist(name: string, yaw: number, pitch: number, roll = 0): void { const b = this.bones.get(name); if (!b?.parent) return; if (!this.pure.has(b)) this.pure.set(b, b.quaternion.clone()); const pq = b.parent.getWorldQuaternion(new Quaternion()), rq = this.root.getWorldQuaternion(new Quaternion()), local = pq.clone().invert().multiply(rq); this.q.setFromAxisAngle(this.e.set(0, 1, 0), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll)); b.quaternion.premultiply(local.clone().multiply(this.q).multiply(local.invert())); b.updateMatrixWorld(true); }
  private bn(n: string, s: 'L' | 'R'): string { return this.bones.has(`${n}.${s}`) ? `${n}.${s}` : `${n}${s}`; }
  /** Ajusta a pose ao veículo: no sedã e no esportivo, pernas estendidas; no caminhão, sentado alto; na moto, inclinado para o guidão. */
  private sit(): void {
    const k = this.seat, P = { sedã: [-0.2, -0.52, 0], baixo: [-0.2, -0.5, 0.09], alto: [0.02, -0.14, 0.03], moto: [0, 0, 0.1] }[this.stance]; for (const s of ['L', 'R'] as const) { this.twist(this.bn('thigh', s), 0, P[0]! * k); this.twist(this.bn('shin', s), 0, P[1]! * k); if (this.stance === 'sedã') { const d = (s === 'L' ? 1 : -1) * this.steer * k; this.twist(this.bn('upper_arm', s), 0, -d * 0.34 + 0.05 * k); } }
    if (P[2]) for (const b of ['spine001', 'spine002', 'spine003']) this.twist(b, 0, P[2] * k); this.twist('head', 0, (0.1 - P[2]! * 1.5) * k); if (this.hold.on > 0.01) this.reach();
  }
  /** Leva mãos (e pés, na moto) até onde devem ficar, dobrando cotovelos e joelhos para o lado certo. */
  private reach(): void {
    const h = this.hold; this.root.updateMatrixWorld(true); const out = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(h.q);
    for (const [s, m, p] of [['L', 1, h.L], ['R', -1, h.R]] as const) { const a = this.bones.get(this.bn('upper_arm', s)); if (!a) continue; const o = a.getWorldPosition(new Vector3()).sub(p).setLength(0.075); this.limb(this.bn('upper_arm', s), this.bn('forearm', s), this.bn('hand', s), p.clone().add(o), out(m * (this.stance === 'moto' ? 0.8 : 0.55), -1, -0.2), h.on); this.close(s, m, p, h.on); }
    if (h.feet) for (const [s, m, p] of [['L', 1, h.FL], ['R', -1, h.FR]] as const) { this.limb(this.bn('thigh', s), this.bn('shin', s), this.bn('foot', s), p.clone().add(out(0, 0.085, -0.06)), out(m * 0.45, 0.6, 1), h.on); }
  }
  /** Vira a mão para o que ela segura e fecha os dedos: em volta do aro no volante, por cima da manopla na moto. */
  private close(s: 'L' | 'R', m: number, p: Vector3, k: number): void {
    const a = this.bones.get(this.bn('hand', s)), f = this.bones.get(this.bn('f_middle01', s)) ?? this.bones.get(this.bn('f_middle.01', s)); if (!a || !f) return; const o = a.getWorldPosition(new Vector3()); this.aim(a, f.getWorldPosition(new Vector3()).sub(o), p.clone().sub(o), k); const at = (n: string): Vector3 => (this.bones.get(this.bn(`${n}01`, s)) ?? this.bones.get(this.bn(`${n}.01`, s))!).getWorldPosition(new Vector3()), d = p.clone().sub(o).normalize(), flat = (v: Vector3): Vector3 => v.addScaledVector(d, -v.dot(d)).normalize(), now = flat(at('f_pinky').sub(at('f_index'))), to = flat((this.stance === 'moto' ? new Vector3(m, 0, 0) : new Vector3(0, -1, 0)).applyQuaternion(this.hold.q));
    /* gira a palma: para baixo na manopla, para dentro no volante */ this.turn(a, d, Math.atan2(now.clone().cross(to).dot(d), now.dot(to)) * k); const axis = (this.stance === 'moto' ? new Vector3(1, 0, 0) : new Vector3(0.25 * m, 1, 0).multiplyScalar(-m)).normalize().applyQuaternion(this.hold.q);
    for (const n of ['f_index', 'f_middle', 'f_ring', 'f_pinky']) for (const [i, t] of [['01', 0.75], ['02', 1.05], ['03', 0.7]] as const) { const b = this.bones.get(this.bn(`${n}${i}`, s)) ?? this.bones.get(this.bn(`${n}.${i}`, s)); if (b) this.turn(b, axis, t * k); }
  }
  private turn(b: Bone, axis: Vector3, t: number): void { if (!this.pure.has(b)) this.pure.set(b, b.quaternion.clone()); const q = b.parent!.getWorldQuaternion(new Quaternion()); b.quaternion.premultiply(q.clone().invert().multiply(this.tq.setFromAxisAngle(axis, t)).multiply(q)); b.updateMatrixWorld(true); }
  private readonly va = new Vector3(); private readonly vb = new Vector3(); private readonly vc = new Vector3(); private readonly tq = new Quaternion();
  private aim(b: Bone, from: Vector3, to: Vector3, k: number): void { if (!this.pure.has(b)) this.pure.set(b, b.quaternion.clone()); const r = this.tq.setFromUnitVectors(from.normalize(), to.normalize()); if (k < 1) r.slerp(new Quaternion(), 1 - k); const pq = b.parent!.getWorldQuaternion(new Quaternion()); b.quaternion.premultiply(pq.clone().invert().multiply(r).multiply(pq)); b.updateMatrixWorld(true); }
  /** Dois ossos até um ponto; `pole` diz para onde a junta aponta. */
  private limb(A: string, B: string, C: string, goal: Vector3, pole: Vector3, k: number): void {
    const a = this.bones.get(A), b = this.bones.get(B), c = this.bones.get(C); if (!a || !b || !c) return; const pa = a.getWorldPosition(this.va), pb = b.getWorldPosition(this.vb), pc = c.getWorldPosition(this.vc), l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc), d = goal.clone().sub(pa), D = clamp(d.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.985); d.normalize(); const x = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), elbow = d.clone().multiplyScalar(x * l1).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - x * x))), end = d.clone().multiplyScalar(D).add(pa);
    this.aim(a, pb.clone().sub(pa), elbow, k); b.getWorldPosition(pb); c.getWorldPosition(pc); this.aim(b, pc.clone().sub(pb), end.sub(pb), k);
  }
  /** Mede onde fica o quadril na pose de dirigir, para encaixar no banco. */
  measureSeat(): Vector3 { const w = [...this.act.values()].map((a) => a.getEffectiveWeight()); this.act.forEach((a, k) => a.setEffectiveWeight(k === 'dirigir' ? 1 : 0)); this.mixer.update(0.001); this.root.updateMatrixWorld(true); const h = this.hips().applyMatrix4(this.root.matrixWorld.clone().invert()); [...this.act.values()].forEach((a, i) => a.setEffectiveWeight(w[i]!)); return h; }
  hips(): Vector3 { return (this.bones.get('hips') ?? this.root).getWorldPosition(new Vector3()); }
}
export const degrees = MathUtils.radToDeg;
