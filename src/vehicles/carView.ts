import { Color, ExtrudeGeometry, Frustum, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, Sphere, SpotLight, Vector3, type Object3D, type PerspectiveCamera, type Scene, type Texture } from 'three';
import { bake, carShadeTexture } from '../world/world';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import { GROUP, RAPIER, type Physics } from '../physics/physics';
import { damp } from '../core/math';
import type { Vehicle, VehicleSpec } from './vehicle';
import type { Parked } from '../world/layout';

/** Altura do modelo em relação ao corpo físico, com a suspensão em repouso. */
export const MODEL_Y = -0.643;
const wheelAt = (s: VehicleSpec): [number, number][] => { const w = s.wheels; return [[w.track, w.front], [-w.track, w.front], [w.track, w.rear], [-w.track, w.rear]]; };
/** Pintura com verniz, igual no carro do jogador e nos estacionados. */
const paint = (color: string): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness: 0.24, metalness: 0.45, envMapIntensity: 1.35 });

const shadeGeometry = (): PlaneGeometry => new PlaneGeometry(2.9, 5.7).rotateX(-Math.PI / 2) as PlaneGeometry;
const shadeMaterial = (): MeshBasicMaterial => new MeshBasicMaterial({ map: carShadeTexture(), color: '#000000', transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

/** Silhueta lateral do sedã, um pouco menor que o carro para não manchar a própria lataria. */
export function profile(): ExtrudeGeometry { const s = new Shape(); ([[-2.3, 0.34], [2.26, 0.34], [2.3, 0.62], [1.3, 0.86], [0.5, 1.28], [-0.75, 1.32], [-1.6, 0.98], [-2.3, 0.9]] as const).forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return new ExtrudeGeometry(s, { depth: 1.56, bevelEnabled: false }).translate(0, 0, -0.78).rotateY(-Math.PI / 2) as ExtrudeGeometry; }
/** Faz uma malha existir só no mapa de sombra, sem custo na imagem. */
export function shadowOnly(m: InstancedMesh, n: number): void { m.count = 0; m.onBeforeShadow = () => { m.count = n; }; m.onAfterShadow = () => { m.count = 0; }; }

/** Dobradiça da porta no modelo. A compressão do arquivo leva a origem da peça para o meio dela; aqui o eixo volta ao lugar. */
const HINGE = new Vector3(0.9, 0.6, 0.8);
export class CarView {
  readonly root = new Group(); readonly tilt = new Group(); private readonly wheels: { pivot: Group; spin: Group; side: Matrix4 }[] = []; private readonly tires: { mesh: InstancedMesh; local: Matrix4 }[] = []; private readonly tmp = new Matrix4(); private readonly door: Object3D; private readonly rim: Object3D; private readonly mats: MeshStandardMaterial[] = []; private readonly tail: MeshStandardMaterial; private readonly head: MeshStandardMaterial; readonly beam = new SpotLight('#ffe9c8', 0, 46, 0.5, 0.75, 1.5); doorOpen = 0; /** Espaço livre à frente dos faróis, 0 a 1. */ clear = 1; private doorNow = 0; lightsOn = true; /** 0 de dia, 1 à noite ou no túnel: o farol manda na luz. */ night = 0; private readonly blob: Mesh;
  constructor(model: Object3D, private readonly spec: VehicleSpec) {
    this.root.add(this.tilt); this.tilt.add(model); model.position.y = MODEL_Y; const get = (n: string): Object3D => { const o = model.getObjectByName(n); if (!o) throw new Error(`peça ausente no carro: ${n}`); return o; }; { const h = new Group(), d = get('porta'); h.position.copy(HINGE); d.parent!.add(h); h.updateWorldMatrix(true, false); h.attach(d); this.door = h; } this.rim = get('volante'); const wheel = get('roda'); this.rim.rotation.order = 'XYZ';
    const seen = new Map<string, MeshStandardMaterial>(); model.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; m.castShadow = false; m.receiveShadow = true; const src = m.material as MeshStandardMaterial; let n = seen.get(src.name); if (!n) { n = src.name === 'pintura' ? paint('#20332f') : src; if (src.name === 'vidro') { n.transparent = true; n.opacity = 0.42; n.depthWrite = false; n.roughness = 0.03; n.envMapIntensity = 1.7; } if (['cromo', 'aro'].includes(src.name)) n.envMapIntensity = 1.4; seen.set(src.name, n); this.mats.push(n); } m.material = n; if (src.name === 'vidro') m.renderOrder = 5; });
    this.tail = seen.get('lanterna')!; this.head = seen.get('farol')!; this.tail.emissive = new Color(1, 0.012, 0.004); this.head.emissive = new Color(1, 0.9, 0.72);
    wheel.removeFromParent(); wheel.position.set(0, 0, 0); for (const [x, z] of wheelAt(spec)) { const pivot = new Group(), spin = new Group(), w = wheel.clone(false); if (x < 0) w.rotation.y = Math.PI; w.updateMatrix(); const side = w.matrix.clone(); pivot.position.set(x, MODEL_Y + spec.wheels.radius, z); pivot.add(spin); this.tilt.add(pivot); this.wheels.push({ pivot, spin, side }); }
    // as quatro rodas saem em um desenho por material, e não em quatro
    wheel.updateMatrixWorld(true); const back = wheel.matrixWorld.clone().invert(); wheel.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const i = new InstancedMesh(m.geometry, m.material, 4); i.name = 'rodas'; i.receiveShadow = true; i.boundingSphere = new Sphere(new Vector3(0, MODEL_Y + 0.4, 0), 2.6); this.tilt.add(i); this.tires.push({ mesh: i, local: back.clone().multiply(m.matrixWorld) }); }); this.turnWheels();
    this.beam.position.set(0, MODEL_Y + 0.72, 2.2); this.beam.target.position.set(0, MODEL_Y - 0.4, 14); this.tilt.add(this.beam, this.beam.target);
    this.blob = new Mesh(shadeGeometry(), shadeMaterial()); this.blob.position.y = MODEL_Y + 0.03; this.blob.renderOrder = 3; this.root.add(this.blob); this.addCaster();
  }
  /** Sombra feita por uma silhueta simples, para não desenhar o carro detalhado duas vezes. */
  private addCaster(): void { const c = new InstancedMesh(profile(), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 1); c.setMatrixAt(0, new Matrix4()); c.position.y = MODEL_Y; c.castShadow = true; c.frustumCulled = false; shadowOnly(c, 1); this.tilt.add(c); }
  private turnWheels(): void { this.wheels.forEach((q, i) => { q.pivot.updateMatrix(); q.spin.updateMatrix(); for (const t of this.tires) t.mesh.setMatrixAt(i, this.tmp.multiplyMatrices(q.pivot.matrix, q.spin.matrix).multiply(q.side).multiply(t.local)); }); for (const t of this.tires) t.mesh.instanceMatrix.needsUpdate = true; }
  setReflection(t: Texture | null): void { for (const m of this.mats) m.envMap = t; }
  get doorAngle(): number { return this.doorNow; }
  update(dt: number, v: Vehicle, pos: Vector3, rot: Quaternion, occupied: boolean): void {
    this.root.position.copy(pos); this.root.quaternion.copy(rot); const w = this.spec.wheels; this.wheels.forEach((q, i) => { const y = -0.06 - v.travel[i]!; q.pivot.position.y = damp(q.pivot.position.y, y, 26, dt); q.pivot.rotation.y = i < 2 ? v.steer : 0; q.spin.rotation.x = v.spin[i]!; void w; }); this.turnWheels();
    this.doorNow = damp(this.doorNow, this.doorOpen, 7, dt); this.door.rotation.y = -this.doorNow * 1.2; this.rim.rotation.z = -v.steer * 3.4; const brake = v.braking && occupied, on = this.lightsOn && occupied; this.tail.emissiveIntensity = damp(this.tail.emissiveIntensity, brake ? 2.4 : on ? 0.42 : 0.03, 18, dt); this.head.emissiveIntensity = damp(this.head.emissiveIntensity, on ? 9 : 0.1, 10, dt); this.beam.intensity = damp(this.beam.intensity, on ? (130 + 330 * this.night) * Math.max(0.012, this.clear ** 1.6) : 0, 10, dt); this.beam.distance = 46 + 34 * this.night; this.beam.visible = this.beam.intensity > 1;
  }
}

/** Carros estacionados: a forma detalhada só para os próximos, uma leve para os outros e para a sombra. */
export class ParkedCars {
  readonly mats: MeshStandardMaterial[]; private readonly sets: InstancedMesh[][]; private readonly at: { m: Matrix4; c: Color; p: Vector3; on: boolean }[] = []; private readonly box = new Sphere(); private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly bodies: RAPIERNS.RigidBody[] = []; private readonly coverMeshes: { mesh: InstancedMesh; local: Matrix4 }[] = []; private readonly cast: InstancedMesh; private readonly blob: InstancedMesh; private readonly list: (Parked | null)[]; private readonly keys: string[]; private readonly none = new Matrix4().makeScale(0, 0, 0);
  /** `cars` e `covers`: quantas vagas são reaproveitadas em volta do jogador. */
  constructor(scene: Scene, mid: Object3D, far: Object3D, covered: Object3D, private readonly cars: number, covers: number, spec: VehicleSpec, physics: Physics) {
    const total = cars + covers, extra = wheelAt(spec).map(([x, z]) => ({ name: 'roda', at: new Matrix4().compose(new Vector3(x, spec.wheels.radius, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), x < 0 ? Math.PI : 0), new Vector3(1, 1, 1)) })), geos = [bake(mid, (n) => n !== 'roda', extra), bake(far, (n) => n !== 'roda', extra)]; this.list = Array.from({ length: total }, () => null); this.keys = this.list.map(() => '');
    this.mats = [paint('#ffffff'), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), new MeshStandardMaterial({ color: '#0d1112', roughness: 0.05, metalness: 0.2, envMapIntensity: 1.7 })]; for (let i = 0; i < cars; i++) this.at.push({ m: new Matrix4(), c: new Color(), p: new Vector3(), on: false });
    this.sets = geos.map((g, l) => [g.paint, g.rest, g.glass].map((geo, k) => { const m = new InstancedMesh(geo, this.mats[k]!, cars); m.receiveShadow = true; m.frustumCulled = false; m.name = `estacionados${l}${k}`; if (k === 0) for (let i = 0; i < cars; i++) m.setColorAt(i, this.at[i]!.c); scene.add(m); return m; }));
    // sombra: perfil simples do carro, contado só durante o passe de sombra
    const cast = new InstancedMesh(profile(), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), total); cast.castShadow = true; shadowOnly(cast, total); cast.name = 'estacionados sombra'; cast.frustumCulled = false; scene.add(cast); this.cast = cast;
    const blob = new InstancedMesh(shadeGeometry(), shadeMaterial(), total); blob.renderOrder = 3; blob.frustumCulled = false; scene.add(blob); this.blob = blob; covered.updateMatrixWorld(true);
    covered.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const i = new InstancedMesh(m.geometry, m.material, covers); i.receiveShadow = true; i.frustumCulled = false; i.name = 'coberto'; scene.add(i); this.coverMeshes.push({ mesh: i, local: m.matrixWorld.clone() }); });
    // massa de verdade, com o freio de mão puxado: só anda se levar uma batida forte
    for (let i = 0; i < total; i++) { const b = physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -40, 0).setAdditionalMassProperties(1480, { x: 0, y: 0.5, z: 0.1 }, { x: 2500, y: 2700, z: 560 }, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(0.3)); const add = (hx: number, hy: number, hz: number, y: number, f: number): void => { physics.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, 0).setDensity(0).setFriction(f).setRestitution(0.06).setCollisionGroups(GROUP.world), b); }; add(0.78, 0.14, 1.55, 0.14, 0.55); add(0.88, 0.32, 2.28, 0.6, 0.3); add(0.68, 0.24, 1.1, 1.1, 0.3); this.bodies.push(b); this.clear(i); }
  }
  /** Dá às vagas próximas os carros que ficaram longe. `wanted` vem do mais perto para o mais longe. */
  place(wanted: { key: string; s: Parked }[], x: number, z: number, keep: number): void {
    const keys = new Set(wanted.map((w) => w.key)); this.bodies.forEach((b, i) => { if (!this.keys[i] || keys.has(this.keys[i]!)) return; const t = b.translation(); if (Math.hypot(t.x - x, t.z - z) > keep) this.clear(i); }); const used = new Set(this.keys), free = this.list.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
    for (const w of wanted) { if (used.has(w.key)) continue; const n = free.findIndex((i) => i >= this.cars === !!w.s.covered); if (n < 0) continue; const i = free.splice(n, 1)[0]!, b = this.bodies[i]!; this.keys[i] = w.key; this.list[i] = w.s; b.setEnabled(true); b.setTranslation({ x: w.s.at[0]!, y: (w.s.y ?? 0) + 0.004, z: w.s.at[1]! }, true); b.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (w.s.yaw * Math.PI) / 180), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); if (i < this.cars) { this.at[i]!.on = true; this.at[i]!.c.set(w.s.paint ?? '#777777'); } }
  }
  private clear(i: number): void { this.keys[i] = ''; this.list[i] = null; this.bodies[i]!.setEnabled(false); this.cast.setMatrixAt(i, this.none); this.blob.setMatrixAt(i, this.none); if (i < this.cars) this.at[i]!.on = false; else for (const c of this.coverMeshes) { c.mesh.setMatrixAt(i - this.cars, this.none); c.mesh.instanceMatrix.needsUpdate = true; } this.cast.instanceMatrix.needsUpdate = this.blob.instanceMatrix.needsUpdate = true; }
  clearAll(): void { this.bodies.forEach((_, i) => this.clear(i)); }
  /** Copia para a imagem os carros que foram empurrados. */
  sync(all = false): void {
    let moved = false; const one = new Vector3(1, 1, 1); this.bodies.forEach((b, i) => { const p = this.list[i]; if (!p || (!all && b.isSleeping())) return; moved = true; const t = b.translation(), r = b.rotation(), m = new Matrix4().compose(new Vector3(t.x, t.y, t.z), new Quaternion(r.x, r.y, r.z, r.w), one); this.cast.setMatrixAt(i, m); this.blob.setMatrixAt(i, m.clone().multiply(new Matrix4().makeTranslation(0, 0.028, 0))); if (i >= this.cars) for (const c of this.coverMeshes) c.mesh.setMatrixAt(i - this.cars, m.clone().multiply(c.local)); else { const a = this.at[i]!; a.m.copy(m); a.p.set(t.x, t.y + 0.7, t.z); } });
    if (moved) { this.cast.instanceMatrix.needsUpdate = this.blob.instanceMatrix.needsUpdate = true; for (const c of this.coverMeshes) c.mesh.instanceMatrix.needsUpdate = true; }
  }
  get state(): { x: number; y: number; z: number; moved: number; sleeping: boolean }[] { return this.bodies.flatMap((b, i) => { const t = b.translation(), p = this.list[i]; return p ? [{ x: t.x, y: t.y, z: t.z, moved: Math.hypot(t.x - p.at[0]!, t.z - p.at[1]!), sleeping: b.isSleeping() }] : []; }); }
  /** Escolhe, a cada quadro, quais carros aparecem e com quanto detalhe. */
  update(cam: PerspectiveCamera, near: number): void { cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const seen = this.list.some((p, i) => { if (!p || i < this.cars) return false; const t = this.bodies[i]!.translation(); this.box.center.set(t.x, t.y + 0.7, t.z); this.box.radius = 2.7; return this.box.center.distanceTo(cam.position) < 100 && this.fr.intersectsSphere(this.box); }); for (const c of this.coverMeshes) c.mesh.visible = seen; const n = [0, 0]; for (const a of this.at) { if (!a.on) continue; this.box.set(a.p, 2.7); if (!this.fr.intersectsSphere(this.box)) continue; const l = a.p.distanceTo(cam.position) < near ? 0 : 1, i = n[l]!++; this.sets[l]!.forEach((m, k) => { m.setMatrixAt(i, a.m); if (k === 0) m.setColorAt(i, a.c); }); } this.sets.forEach((s, l) => s.forEach((m, k) => { m.count = n[l]!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (k === 0) m.instanceColor!.needsUpdate = true; })); }
  /** Todos visíveis: usado ao capturar reflexos. */
  all(): void { const on = this.at.filter((a) => a.on); on.forEach((a, i) => this.sets[1]!.forEach((m, k) => { m.setMatrixAt(i, a.m); if (k === 0) m.setColorAt(i, a.c); })); this.sets[0]!.forEach((m) => (m.visible = false)); this.sets[1]!.forEach((m, k) => { m.count = on.length; m.visible = true; m.instanceMatrix.needsUpdate = true; if (k === 0) m.instanceColor!.needsUpdate = true; }); }
}
