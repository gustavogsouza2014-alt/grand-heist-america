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
  readonly root = new Group(); readonly tilt = new Group(); private readonly wheels: { pivot: Group; spin: Group }[] = []; private readonly door: Object3D; private readonly rim: Object3D; private readonly mats: MeshStandardMaterial[] = []; private readonly tail: MeshStandardMaterial; private readonly head: MeshStandardMaterial; readonly beam = new SpotLight('#ffe9c8', 0, 46, 0.5, 0.75, 1.5); doorOpen = 0; /** Espaço livre à frente dos faróis, 0 a 1. */ clear = 1; private doorNow = 0; lightsOn = true; private readonly blob: Mesh;
  constructor(model: Object3D, private readonly spec: VehicleSpec) {
    this.root.add(this.tilt); this.tilt.add(model); model.position.y = MODEL_Y; const get = (n: string): Object3D => { const o = model.getObjectByName(n); if (!o) throw new Error(`peça ausente no carro: ${n}`); return o; }; { const h = new Group(), d = get('porta'); h.position.copy(HINGE); d.parent!.add(h); h.updateWorldMatrix(true, false); h.attach(d); this.door = h; } this.rim = get('volante'); const wheel = get('roda'); this.rim.rotation.order = 'XYZ';
    const seen = new Map<string, MeshStandardMaterial>(); model.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; m.castShadow = false; m.receiveShadow = true; const src = m.material as MeshStandardMaterial; let n = seen.get(src.name); if (!n) { n = src.name === 'pintura' ? paint('#20332f') : src; if (src.name === 'vidro') { n.transparent = true; n.opacity = 0.42; n.depthWrite = false; n.roughness = 0.03; n.envMapIntensity = 1.7; } if (['cromo', 'aro'].includes(src.name)) n.envMapIntensity = 1.4; seen.set(src.name, n); this.mats.push(n); } m.material = n; if (src.name === 'vidro') m.renderOrder = 5; });
    this.tail = seen.get('lanterna')!; this.head = seen.get('farol')!; this.tail.emissive = new Color(1, 0.012, 0.004); this.head.emissive = new Color(1, 0.9, 0.72);
    wheel.removeFromParent(); wheel.position.set(0, 0, 0); for (const [x, z] of wheelAt(spec)) { const pivot = new Group(), spin = new Group(), w = wheel.clone(); if (x < 0) w.rotation.y = Math.PI; pivot.position.set(x, MODEL_Y + spec.wheels.radius, z); spin.add(w); pivot.add(spin); this.tilt.add(pivot); this.wheels.push({ pivot, spin }); }
    this.beam.position.set(0, MODEL_Y + 0.72, 2.2); this.beam.target.position.set(0, MODEL_Y - 0.4, 14); this.tilt.add(this.beam, this.beam.target);
    this.blob = new Mesh(shadeGeometry(), shadeMaterial()); this.blob.position.y = MODEL_Y + 0.03; this.blob.renderOrder = 3; this.root.add(this.blob); this.addCaster();
  }
  /** Sombra feita por uma silhueta simples, para não desenhar o carro detalhado duas vezes. */
  private addCaster(): void { const c = new InstancedMesh(profile(), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 1); c.setMatrixAt(0, new Matrix4()); c.position.y = MODEL_Y; c.castShadow = true; c.frustumCulled = false; shadowOnly(c, 1); this.tilt.add(c); }
  setReflection(t: Texture | null): void { for (const m of this.mats) m.envMap = t; }
  get doorAngle(): number { return this.doorNow; }
  update(dt: number, v: Vehicle, pos: Vector3, rot: Quaternion, occupied: boolean): void {
    this.root.position.copy(pos); this.root.quaternion.copy(rot); const w = this.spec.wheels; this.wheels.forEach((q, i) => { const y = -0.06 - v.travel[i]!; q.pivot.position.y = damp(q.pivot.position.y, y, 26, dt); q.pivot.rotation.y = i < 2 ? v.steer : 0; q.spin.rotation.x = v.spin[i]!; void w; });
    this.doorNow = damp(this.doorNow, this.doorOpen, 7, dt); this.door.rotation.y = -this.doorNow * 1.2; this.rim.rotation.z = -v.steer * 3.4; const brake = v.braking && occupied, on = this.lightsOn && occupied; this.tail.emissiveIntensity = damp(this.tail.emissiveIntensity, brake ? 2.4 : on ? 0.42 : 0.03, 18, dt); this.head.emissiveIntensity = damp(this.head.emissiveIntensity, on ? 9 : 0.1, 10, dt); this.beam.intensity = damp(this.beam.intensity, on ? 130 * Math.max(0.012, this.clear ** 1.6) : 0, 10, dt); this.beam.visible = this.beam.intensity > 1;
  }
}

/** Carros estacionados: a forma detalhada só para os próximos, uma leve para os outros e para a sombra. */
export class ParkedCars {
  readonly mats: MeshStandardMaterial[]; private readonly sets: InstancedMesh[][]; private readonly at: { m: Matrix4; c: Color; p: Vector3 }[]; private readonly box = new Sphere(); private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly bodies: RAPIERNS.RigidBody[] = []; private readonly coverMeshes: { mesh: InstancedMesh; local: Matrix4 }[] = []; private readonly cast: InstancedMesh; private readonly blob: InstancedMesh;
  constructor(scene: Scene, mid: Object3D, far: Object3D, covered: Object3D, private readonly list: Parked[], spec: VehicleSpec, physics: Physics) {
    const extra = wheelAt(spec).map(([x, z]) => ({ name: 'roda', at: new Matrix4().compose(new Vector3(x, spec.wheels.radius, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), x < 0 ? Math.PI : 0), new Vector3(1, 1, 1)) })), M = (p: Parked): Matrix4 => new Matrix4().compose(new Vector3(p.at[0]!, 0, p.at[1]!), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (p.yaw * Math.PI) / 180), new Vector3(1, 1, 1)), geos = [bake(mid, (n) => n !== 'roda', extra), bake(far, (n) => n !== 'roda', extra)], cars = list.filter((p) => !p.covered);
    this.mats = [paint('#ffffff'), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), new MeshStandardMaterial({ color: '#0d1112', roughness: 0.05, metalness: 0.2, envMapIntensity: 1.7 })]; this.at = cars.map((p) => ({ m: M(p), c: new Color(p.paint), p: new Vector3(p.at[0]!, 0.7, p.at[1]!) }));
    this.sets = geos.map((g, l) => [g.paint, g.rest, g.glass].map((geo, k) => { const m = new InstancedMesh(geo, this.mats[k]!, cars.length); m.receiveShadow = true; m.frustumCulled = false; m.name = `estacionados${l}${k}`; if (k === 0) for (let i = 0; i < cars.length; i++) m.setColorAt(i, this.at[i]!.c); scene.add(m); return m; }));
    // sombra: perfil simples do carro, contado só durante o passe de sombra
    const cast = new InstancedMesh(profile(), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), list.length); list.forEach((p, i) => cast.setMatrixAt(i, M(p))); cast.computeBoundingSphere(); cast.castShadow = true; shadowOnly(cast, list.length); cast.name = 'estacionados sombra'; cast.frustumCulled = false; scene.add(cast); this.cast = cast;
    const blob = new InstancedMesh(shadeGeometry(), shadeMaterial(), list.length); list.forEach((p, i) => blob.setMatrixAt(i, M(p).setPosition(p.at[0]!, 0.028, p.at[1]!))); blob.renderOrder = 3; blob.frustumCulled = false; scene.add(blob); this.blob = blob; covered.updateMatrixWorld(true);
    const cs = list.filter((p) => p.covered); covered.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const i = new InstancedMesh(m.geometry, m.material, cs.length); cs.forEach((p, n) => i.setMatrixAt(n, M(p).multiply(m.matrixWorld))); i.receiveShadow = true; i.frustumCulled = false; i.name = 'coberto'; scene.add(i); this.coverMeshes.push({ mesh: i, local: m.matrixWorld.clone() }); });
    // massa de verdade, com o freio de mão puxado: só anda se levar uma batida forte
    for (const p of list) { const b = physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.at[0]!, 0.004, p.at[1]!).setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (p.yaw * Math.PI) / 180)).setAdditionalMassProperties(1480, { x: 0, y: 0.5, z: 0.1 }, { x: 2500, y: 2700, z: 560 }, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(0.3)); const add = (hx: number, hy: number, hz: number, y: number, f: number): void => { physics.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, 0).setDensity(0).setFriction(f).setRestitution(0.06).setCollisionGroups(GROUP.world), b); }; add(0.78, 0.14, 1.55, 0.14, 0.55); add(0.88, 0.32, 2.28, 0.6, 0.3); add(0.68, 0.24, 1.1, 1.1, 0.3); this.bodies.push(b); }
  }
  /** Copia para a imagem os carros que foram empurrados. */
  sync(all = false): void {
    let car = 0, cov = 0, moved = false; const one = new Vector3(1, 1, 1); this.bodies.forEach((b, i) => { const covered = !!this.list[i]!.covered, n = covered ? cov++ : car++; if (!all && b.isSleeping()) return; moved = true; const t = b.translation(), r = b.rotation(), m = new Matrix4().compose(new Vector3(t.x, t.y, t.z), new Quaternion(r.x, r.y, r.z, r.w), one); this.cast.setMatrixAt(i, m); this.blob.setMatrixAt(i, m.clone().multiply(new Matrix4().makeTranslation(0, 0.028, 0))); if (covered) for (const c of this.coverMeshes) c.mesh.setMatrixAt(n, m.clone().multiply(c.local)); else { const a = this.at[n]!; a.m.copy(m); a.p.set(t.x, t.y + 0.7, t.z); } });
    if (moved) { this.cast.instanceMatrix.needsUpdate = this.blob.instanceMatrix.needsUpdate = true; for (const c of this.coverMeshes) c.mesh.instanceMatrix.needsUpdate = true; }
  }
  reset(): void { this.bodies.forEach((b, i) => { const p = this.list[i]!; b.setTranslation({ x: p.at[0]!, y: 0.004, z: p.at[1]! }, true); b.setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (p.yaw * Math.PI) / 180), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }); }
  get state(): { x: number; y: number; z: number; moved: number; sleeping: boolean }[] { return this.bodies.map((b, i) => { const t = b.translation(), p = this.list[i]!; return { x: t.x, y: t.y, z: t.z, moved: Math.hypot(t.x - p.at[0]!, t.z - p.at[1]!), sleeping: b.isSleeping() }; }); }
  /** Escolhe, a cada quadro, quais carros aparecem e com quanto detalhe. */
  update(cam: PerspectiveCamera, near: number): void { cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const n = [0, 0]; for (const a of this.at) { this.box.set(a.p, 2.7); if (!this.fr.intersectsSphere(this.box)) continue; const l = a.p.distanceTo(cam.position) < near ? 0 : 1, i = n[l]!++; this.sets[l]!.forEach((m, k) => { m.setMatrixAt(i, a.m); if (k === 0) m.setColorAt(i, a.c); }); } this.sets.forEach((s, l) => s.forEach((m, k) => { m.count = n[l]!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (k === 0) m.instanceColor!.needsUpdate = true; })); }
  /** Todos visíveis: usado ao capturar reflexos. */
  all(): void { this.at.forEach((a, i) => this.sets[1]!.forEach((m, k) => { m.setMatrixAt(i, a.m); if (k === 0) m.setColorAt(i, a.c); })); this.sets[0]!.forEach((m) => (m.visible = false)); this.sets[1]!.forEach((m, k) => { m.count = this.at.length; m.visible = true; m.instanceMatrix.needsUpdate = true; if (k === 0) m.instanceColor!.needsUpdate = true; }); }
}
