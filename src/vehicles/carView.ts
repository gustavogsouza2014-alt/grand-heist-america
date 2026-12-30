import { type BufferGeometry, Color, ExtrudeGeometry, Frustum, Group, InstancedMesh, LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Object3D, Shape, Sphere, SpotLight, Vector3, type PerspectiveCamera, type Scene, type Texture } from 'three';
import { bake, carShadeTexture } from '../world/world';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import { GROUP, RAPIER, type Physics } from '../physics/physics';
import { damp } from '../core/math';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodywork, fuse, glazing, joints, PART, type Coat, type Finish, type Joints, type Lights } from './fuse';
import { Push, Shell } from './dent';
import { modelY, wheelAt, type Blow, type Vehicle, type VehicleSpec } from './vehicle';
import type { Parked } from '../world/layout';

/** Pintura com verniz, igual no carro do jogador e nos estacionados. */
const paint = (color: string): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness: 0.24, metalness: 0.45, envMapIntensity: 1.35 });
const shadeGeometry = (w = 2.9, l = 5.7): PlaneGeometry => new PlaneGeometry(w, l).rotateX(-Math.PI / 2) as PlaneGeometry;
const shadeMaterial = (): MeshBasicMaterial => new MeshBasicMaterial({ map: carShadeTexture(), color: '#000000', transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

/** Silhueta lateral do veículo, um pouco menor que ele para não manchar a própria lataria. */
export function profile(s: VehicleSpec): BufferGeometry { return mergeGeometries(s.silhouette.map(({ w, p }) => { const q = new Shape(); p.forEach(([z, y], i) => (i ? q.lineTo(z, y) : q.moveTo(z, y))); return new ExtrudeGeometry(q, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(-Math.PI / 2); }))!; }
/** Faz uma malha existir só no mapa de sombra, sem custo na imagem. */
export function shadowOnly(m: InstancedMesh, n: number): void { m.count = 0; m.onBeforeShadow = () => { m.count = n; }; m.onAfterShadow = () => { m.count = 0; }; }

const finishOf = (m: MeshStandardMaterial): Finish => m.name === 'pintura' ? { color: m.color, rough: 0.24, metal: 0.45, env: 1.35, glow: 0, paint: true } : { color: m.color, rough: m.roughness, metal: m.metalness, env: ['cromo', 'aro'].includes(m.name) ? 1.4 : 1, glow: m.name === 'lanterna' ? 1 : m.name === 'farol' ? 2 : m.name === 'giroflex' ? 3 : 0 };
const DARK: Finish = { color: new Color('#0d1112'), rough: 0.05, metal: 0.2, env: 1.7, glow: 0 };
/** Acabamentos da oficina: aspereza, metal e reflexo da pintura. */
export const FINISHES = { metalica: ['Metálica', 0.24, 0.45, 1.35], lisa: ['Lisa', 0.2, 0.04, 1.15], fosca: ['Fosca', 0.62, 0.12, 0.8], perolada: ['Perolada', 0.16, 0.72, 1.5] } as const;
export type FinishName = keyof typeof FINISHES;
/** Um farol só para todos os veículos: quem está sendo dirigido fica com ele. */
export const makeBeam = (): SpotLight => new SpotLight('#ffe9c8', 0, 46, 0.5, 0.75, 1.5);
const Y = new Vector3(0, 1, 0), LIDS = ['porta', 'mala', 'mala2'] as const;

/** A imagem de um veículo: lataria e vidros em um desenho cada, rodas em outro, e uma forma leve de um desenho só para longe. */
export class CarView {
  readonly root = new Group(); readonly tilt = new Group(); /** Eixo da porta: marca onde ela está, sem malha própria. */ readonly door = new Group(); private readonly wheels: { x: number; z: number; y: number; side: Matrix4; i: number }[] = []; private readonly tire: InstancedMesh; private readonly tmp = new Matrix4(); private readonly mats: MeshStandardMaterial[] = []; private readonly tail = { color: new Color(1, 0.012, 0.004), power: 0 }; private readonly head = { color: new Color(1, 0.9, 0.72), power: 0 }; private readonly lights: Lights = { tail: { value: new Color() }, head: { value: new Color() }, beacon: { value: [new Color(), new Color()] } }; /** Giroflex ligado. */ beacon = false; private flash = 0; private readonly coat: Coat = { paint: { value: new Color() }, coat: { value: new Color() } }; private readonly parts: Joints = joints(); doorOpen = 0; /** 1: porta-malas aberto. */ trunkOpen = 0; /** Espaço livre à frente dos faróis, 0 a 1. */ clear = 1; private doorNow = 0; private trunkNow = 0; private leanNow = 0; lightsOn = true; /** 0 de dia, 1 à noite ou no túnel: o farol manda na luz. */ night = 0;
  readonly shells: Shell[] = []; private readonly near: Object3D[] = []; private readonly far: Mesh; readonly baseY: number; private readonly hinges: Record<string, { at: Vector3; axis: Vector3; turn: number }> = {}; private readonly rim: { at: Vector3; axis: Vector3; turn: number };
  constructor(model: Object3D, mid: Object3D, readonly spec: VehicleSpec, readonly beam: SpotLight) {
    const Y0 = (this.baseY = modelY(spec)); this.root.add(this.tilt); const get = (n: string): Object3D => { const o = model.getObjectByName(n); if (!o) throw new Error(`peça ausente no veículo ${spec.id}: ${n}`); return o; };
    // tudo que é opaco sai em um desenho só; o giro das peças é feito na placa de vídeo
    const skin = bodywork(this.lights, this.coat, this.parts), glass = glazing(this.parts, new Color('#0d1112')), tread = bodywork(this.lights, this.coat, joints()); this.mats.push(skin, glass, tread);
    const gather = (root: Object3D, all: boolean): { solid: Mesh[]; clear: Mesh[]; part: Map<Mesh, number> } => { const solid: Mesh[] = [], clear: Mesh[] = [], part = new Map<Mesh, number>(); root.updateMatrixWorld(true); root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; let p: Object3D | null = m, own = 'carroceria'; while (p) { if (p.name in PART || p.name === 'roda') { own = p.name; break; } p = p.parent; } if (own === 'roda' || (all && own === 'carga')) return; part.set(m, PART[own as keyof typeof PART]); if ((m.material as MeshStandardMaterial).name === 'vidro') { clear.push(m); if (clear.length === 1 && !all) glass.color.copy((m.material as MeshStandardMaterial).color); } else solid.push(m); }); return { solid, clear, part }; };
    const n = gather(model, false), put = (g: BufferGeometry, m: MeshStandardMaterial, order = 0): Mesh => { const o = new Mesh(g, m); o.position.y = Y0; o.receiveShadow = true; o.renderOrder = order; this.tilt.add(o); return o; };
    { const g = fuse(n.solid.map((mesh) => ({ mesh, finish: finishOf(mesh.material as MeshStandardMaterial), part: n.part.get(mesh)! })), model); this.shells.push(new Shell(g, spec.crush)); const o = put(g, skin); o.name = 'lataria'; this.near.push(o); } if (n.clear.length) { const g = fuse(n.clear.map((mesh) => ({ mesh, finish: { ...DARK, rough: 0 }, part: n.part.get(mesh)! })), model); g.deleteAttribute('color'); this.shells.push(new Shell(g, spec.crush, true)); const o = put(g, glass, 5); o.name = 'vidros'; this.near.push(o); }
    const R = spec.hull ? spec.hull.prop[1] : spec.wheels.radius, spots: [number, number][] = spec.hull ? [[0, spec.hull.prop[2]]] : wheelAt(spec), places = spots.flatMap(([x, z], i) => (spec.wheels.twin && z < 0 ? [{ x, z, i }, { x: x - Math.sign(x) * spec.wheels.twin, z, i }] : [{ x, z, i }])), roll = (x: number): Matrix4 => new Matrix4().makeRotationY(x < 0 ? Math.PI : 0); for (const q of places) this.wheels.push({ ...q, y: R, side: roll(q.x) });
    // as rodas saem em um desenho só, com material próprio para não trocar de programa no meio do quadro
    const wheelOf = (root: Object3D): { mesh: Mesh; finish: Finish }[] => { const w = root.getObjectByName('roda')!; w.removeFromParent(); w.position.set(0, 0, 0); w.updateMatrixWorld(true); const l: { mesh: Mesh; finish: Finish }[] = []; w.traverse((o) => { const m = o as Mesh; if (m.isMesh) l.push({ mesh: m, finish: finishOf(m.material as MeshStandardMaterial) }); }); return l; }; get('roda'); const flat = new Object3D(); this.tire = new InstancedMesh(fuse(wheelOf(model), flat), tread, this.wheels.length); this.tire.name = 'rodas'; this.tire.receiveShadow = true; this.tire.boundingSphere = new Sphere(new Vector3(0, Y0 + 0.4, 0), Math.max(spec.size.front, spec.size.rear) + 0.6); this.tilt.add(this.tire); this.near.push(this.tire);
    // de longe: rodas, vidros e lataria juntos, sem peças que se mexem
    { const m = gather(mid, true), tyres = wheelOf(mid), list = [...m.solid.map((mesh) => ({ mesh, finish: finishOf(mesh.material as MeshStandardMaterial) })), ...m.clear.map((mesh) => ({ mesh, finish: DARK })), ...places.flatMap((q) => tyres.map((t) => ({ ...t, at: new Matrix4().makeTranslation(q.x, R, q.z).multiply(roll(q.x)) })))], g = fuse(list, mid); this.shells.push(new Shell(g, spec.crush)); this.far = put(g, skin); this.far.name = 'veículo longe'; this.far.visible = false; }
    for (const l of spec.lids) this.hinges[l.part] = { at: new Vector3(...l.at), axis: new Vector3(l.axis === 'x' ? 1 : 0, l.axis === 'y' ? 1 : 0, 0), turn: l.turn }; { const a = (spec.rim.axis * Math.PI) / 180, bike = spec.kind === 'moto'; this.rim = { at: new Vector3(...spec.rim.at), axis: bike ? new Vector3(0, Math.cos(a), -Math.sin(a)) : new Vector3(0, -Math.sin(a), Math.cos(a)), turn: bike ? 1 : -spec.rim.turn }; }
    if (this.hinges.porta) this.door.position.copy(this.hinges.porta.at).setY(this.hinges.porta.at.y + Y0); this.tilt.add(this.door); this.turnWheels(null, 0); this.dress(spec.paint, spec.finishing as FinishName); this.addCaster();
  }
  /** O farol passa para este veículo. */
  takeBeam(): void { const [x, y, z] = this.spec.beam; this.beam.position.set(x, this.baseY + y, z); this.beam.target.position.set(0, this.baseY - 0.4, z + 11.8); this.beam.intensity = 0; this.tilt.add(this.beam, this.beam.target); }
  /** Sombra feita por uma silhueta simples, para não desenhar o carro detalhado duas vezes. */
  private addCaster(): void { const c = new InstancedMesh(profile(this.spec), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 1); c.setMatrixAt(0, new Matrix4()); c.position.y = this.baseY; c.castShadow = true; c.name = 'sombra do veículo'; c.boundingSphere = new Sphere(new Vector3(), 6); shadowOnly(c, 1); this.tilt.add(c); }
  dress(color: string, finish: FinishName): void { const [, r, m, e] = FINISHES[finish] ?? FINISHES.metalica; this.coat.paint.value.set(color); this.coat.coat.value.setRGB(r, m, e / 2, LinearSRGBColorSpace); }
  /** Lataria: amassa onde pegou. */
  hit(b: Blow): number { const f = new Push(b, this.spec.crush); return this.shells.reduce((n, s) => n + s.hit(f), 0); }
  repair(): void { for (const s of this.shells) s.repair(); }
  get dented(): boolean { return this.shells.some((s) => s.hits > 0); }
  /** Matriz de giro em torno de um ponto do modelo. */
  private swing(i: number, h: { at: Vector3; axis: Vector3 }, a: number): Matrix4 { const m = this.parts.value[i]!; m.makeRotationAxis(h.axis, a); const e = m.elements, { x, y, z } = h.at; e[12] = x - (e[0]! * x + e[4]! * y + e[8]! * z); e[13] = y - (e[1]! * x + e[5]! * y + e[9]! * z); e[14] = z - (e[2]! * x + e[6]! * y + e[10]! * z); return m; }
  /** O motor de popa gira com o volante e leva o hélice junto. */
  private turnProp(h: NonNullable<VehicleSpec['hull']>, v: Vehicle | null): void { const m = this.swing(PART.mala2, { at: this.tmpV.set(...h.pivot), axis: Y }, -(v?.steer ?? 0)), e = this.tmp.copy(m).multiply(new Matrix4().makeTranslation(...h.prop)).multiply(new Matrix4().makeRotationZ(v ? v.spin[0]! : 0)).multiply(new Matrix4().makeRotationY(Math.PI / 2)); e.elements[13]! += this.baseY; this.tire.setMatrixAt(0, e); this.tire.instanceMatrix.needsUpdate = true; }
  private readonly tmpV = new Vector3();
  private turnWheels(v: Vehicle | null, dt: number): void { if (this.spec.hull) { this.turnProp(this.spec.hull, v); return; } const s = this.spec, bike = s.kind === 'moto'; this.wheels.forEach((q, i) => { if (v) q.y = damp(q.y, s.mount - v.travel[q.i]! - this.baseY, 26, dt); const front = q.z > 0, st = v && front ? v.steer : 0, m = this.tmp.makeTranslation(q.x, q.y, q.z); if (st && !bike) m.multiply(new Matrix4().makeRotationY(st)); m.multiply(new Matrix4().makeRotationX(v ? v.spin[q.i]! : 0)).multiply(q.side); if (bike && front) m.premultiply(this.parts.value[PART.volante]!); m.elements[13]! += this.baseY; this.tire.setMatrixAt(i, m); }); this.tire.instanceMatrix.needsUpdate = true; }
  setReflection(t: Texture | null): void { for (const m of this.mats) if (m.envMap !== t) m.envMap = t; }
  /** Vermelho de um lado, azul do outro, em pares de lampejos. */
  private blink(dt: number): void { const [a, b] = this.lights.beacon.value as [Color, Color]; if (!this.beacon) { a.setRGB(0.05, 0, 0.004); b.setRGB(0, 0.006, 0.07); return; } this.flash = (this.flash + dt * 1.9) % 1; const t = this.flash, on = (o: number): number => { const q = ((t + o) % 1) * 8; return q < 0.9 || (q > 1.6 && q < 2.5) ? 1 : 0.02; }; a.setRGB(9 * on(0), 0.12 * on(0), 0.08 * on(0)); b.setRGB(0.08 * on(0.5), 0.5 * on(0.5), 11 * on(0.5)); }
  get doorAngle(): number { return this.doorNow; }
  get trunkAngle(): number { return this.trunkNow; }
  /** Onde o modelo está de verdade no mundo, já inclinado: origem no chão, sob o meio do veículo. */
  frame(pos: Vector3, rot: Quaternion): { at: Vector3; q: Quaternion } { return { at: new Vector3(0, this.baseY, 0).applyQuaternion(rot).add(pos), q: rot.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -this.leanNow)) }; }
  /** Pontos do modelo que as mãos seguram, já com o volante virado. `s`: 1 mão esquerda, -1 direita. */
  grip(s: 1 | -1, steer: number): Vector3 { const r = this.rim, p = this.spec.handle; if (p) return new Vector3(p[0] * s, p[1], p[2]).applyMatrix4(this.parts.value[PART.volante]!); const a = (this.spec.rim.axis * Math.PI) / 180, k = Math.max(-1.1, Math.min(1.1, steer * r.turn)), R = this.spec.rim.radius; return new Vector3(s * R * 0.97, Math.cos(a) * R * 0.24, Math.sin(a) * R * 0.24).applyAxisAngle(r.axis, k).add(r.at); }
  /** `close`: perto o bastante para o detalhe completo. */
  update(dt: number, v: Vehicle, pos: Vector3, rot: Quaternion, occupied: boolean, close = true): void {
    this.root.position.copy(pos); this.root.quaternion.copy(rot); for (const o of this.near) o.visible = close; this.far.visible = !close; const s = this.spec;
    this.leanNow = damp(this.leanNow, s.kind === 'moto' && !v.fallen ? (occupied ? v.lean : 0.16) : 0, 9, dt); this.tilt.rotation.z = -this.leanNow; this.tilt.position.set(-Math.sin(this.leanNow) * this.baseY, this.baseY * (1 - Math.cos(this.leanNow)), 0);
    this.doorNow = damp(this.doorNow, this.doorOpen, 7, dt); this.trunkNow = damp(this.trunkNow, this.trunkOpen, 5, dt); for (const l of LIDS) { const h = this.hinges[l]; if (h) this.swing(PART[l], h, h.turn * (l === 'porta' ? this.doorNow : this.trunkNow)); } if (this.hinges.porta) this.door.quaternion.setFromAxisAngle(Y, this.hinges.porta.turn * this.doorNow); this.swing(PART.volante, this.rim, v.steer * this.rim.turn); const c = this.parts.value[PART.carga]!; if (v.load > 0) c.identity(); else c.makeScale(0, 0, 0); this.turnWheels(v, dt);
    const brake = v.braking && occupied, on = this.lightsOn && occupied; this.tail.power = damp(this.tail.power, brake ? 2.4 : on ? 0.42 : 0.03, 18, dt); this.head.power = damp(this.head.power, on ? 9 : 0.1, 10, dt); this.lights.tail.value.copy(this.tail.color).multiplyScalar(this.tail.power); this.lights.head.value.copy(this.head.color).multiplyScalar(this.head.power); this.blink(dt); if (this.beam.parent !== this.tilt) return; this.beam.intensity = damp(this.beam.intensity, on ? (130 + 330 * this.night) * Math.max(0.012, this.clear ** 1.6) : 0, 10, dt); this.beam.distance = 46 + 34 * this.night; this.beam.visible = this.beam.intensity > 1;
  }
}

/** Sombras de contato de todos os veículos do jogador, em um desenho só. */
export class RideShade {
  readonly mesh: InstancedMesh; private readonly m = new Matrix4(); private readonly k = new Vector3(); private readonly f = new Vector3(); private readonly r = new Vector3(); private readonly u = new Vector3(); private readonly p = new Vector3();
  constructor(n: number) { this.mesh = new InstancedMesh(shadeGeometry(1, 1), shadeMaterial(), n); this.mesh.renderOrder = 3; this.mesh.frustumCulled = false; this.mesh.name = 'sombra de contato'; }
  /** A sombra fica deitada no chão que as rodas tocam: segue a ladeira, mas não a moto que inclina nem a frente que empina. `floor`: altura do piso quando o veículo está tombado. */
  set(i: number, r: { spec: VehicleSpec; car: Vehicle; pos: Vector3; rot: Quaternion }, show: boolean, floor?: number | null): void {
    const { f, r: x, u, m, p } = this, s = r.spec; if (!show || floor === null || s.hull) m.makeScale(0, 0, 0); else {
      if (floor !== undefined) { u.copy(Y); p.set(r.pos.x, floor, r.pos.z); } else if (r.car.floor(u, p)) { const high = r.pos.dot(u) - p.dot(u); p.copy(r.pos).addScaledVector(u, -high); } else { u.copy(Y).applyQuaternion(r.rot); p.copy(r.pos).addScaledVector(u, modelY(s)); }
      f.set(0, 0, 1).applyQuaternion(r.rot); x.crossVectors(u, f); if (x.lengthSq() < 0.04) x.set(1, 0, 0).applyQuaternion(r.rot).addScaledVector(u, -x.dot(u)); x.normalize(); f.crossVectors(x, u).normalize(); x.crossVectors(u, f); p.addScaledVector(u, 0.03); if (floor === undefined) p.addScaledVector(f, (s.size.front - s.size.rear) / 2); m.makeBasis(x, u, f).scale(this.k.set(s.shade[0], 1, s.shade[1])).setPosition(p);
    } this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Carros estacionados: a forma detalhada só para os próximos, uma leve para os outros e para a sombra. */
export class ParkedCars {
  readonly mats: MeshStandardMaterial[]; private readonly sets: InstancedMesh[][]; private readonly at: { m: Matrix4; c: Color; p: Vector3; on: boolean }[] = []; private readonly box = new Sphere(); private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly bodies: RAPIERNS.RigidBody[] = []; private readonly coverMeshes: { mesh: InstancedMesh; local: Matrix4 }[] = []; private readonly cast: InstancedMesh; private readonly blob: InstancedMesh; private readonly list: (Parked | null)[]; private readonly keys: string[]; private readonly none = new Matrix4().makeScale(0, 0, 0);
  /** `cars` e `covers`: quantas vagas são reaproveitadas em volta do jogador. */
  constructor(scene: Scene, mid: Object3D, far: Object3D, covered: Object3D, private readonly cars: number, covers: number, spec: VehicleSpec, physics: Physics) {
    const total = cars + covers, extra = wheelAt(spec).map(([x, z]) => ({ name: 'roda', at: new Matrix4().compose(new Vector3(x, spec.wheels.radius, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), x < 0 ? Math.PI : 0), new Vector3(1, 1, 1)) })), geos = [bake(mid, (n) => n !== 'roda' && n !== 'carga', extra), bake(far, (n) => n !== 'roda' && n !== 'carga', extra)]; this.list = Array.from({ length: total }, () => null); this.keys = this.list.map(() => '');
    this.mats = [paint('#ffffff'), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), new MeshStandardMaterial({ color: '#0d1112', roughness: 0.05, metalness: 0.2, envMapIntensity: 1.7 })]; for (let i = 0; i < cars; i++) this.at.push({ m: new Matrix4(), c: new Color(), p: new Vector3(), on: false });
    this.sets = geos.map((g, l) => [g.paint, g.rest, g.glass].map((geo, k) => { const m = new InstancedMesh(geo, this.mats[k]!, cars); m.receiveShadow = true; m.frustumCulled = false; m.name = `estacionados${l}${k}`; if (k === 0) for (let i = 0; i < cars; i++) m.setColorAt(i, this.at[i]!.c); scene.add(m); return m; }));
    // sombra: perfil simples do carro, contado só durante o passe de sombra
    const cast = new InstancedMesh(profile(spec), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), total); cast.castShadow = true; shadowOnly(cast, total); cast.name = 'estacionados sombra'; cast.frustumCulled = false; scene.add(cast); this.cast = cast;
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
