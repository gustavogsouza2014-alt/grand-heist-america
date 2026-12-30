import { BatchedMesh, BoxGeometry, BufferAttribute, type BufferGeometry, DataTexture, FloatType, Frustum, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, NearestFilter, Object3D, Quaternion, RGBAFormat, Sphere, Vector3, Color, type PerspectiveCamera, type Scene, type Texture } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import { wrap } from '../core/math';
import type { Car, Model, Traffic } from '../ai/traffic';
import type { Mover } from '../ai/folk';
import { GROUP, RAPIER, type Physics } from '../physics/physics';
import { DARK, finishOf, shadeGeometry, shadeMaterial } from './carView';
import { fuse, type Finish } from './fuse';
import { wheelAt, type VehicleSpec } from './vehicle';

/** Molde de cada tipo: qual veículo da frota, com que cores e quanto aparece. */
const CITY = ['#22262b', '#8c8f8d', '#b9b4a6', '#2b3a4d', '#7b2a22', '#d0cbc0', '#30343a', '#4a5c5c', '#8d8778', '#3a2f3d', '#39424e'];
export const CAB = '#e2a312', CAB_NAME = 'MARLOW CAB';
export const KINDS: { spec: string; chance: number; big?: boolean; cab?: boolean; colors: string[] }[] = [
  { spec: 'calder-norte', chance: 6, colors: CITY }, { spec: 'orvane-selm', chance: 7, cab: true, colors: [CAB] }, { spec: 'orvane-selm', chance: 3, colors: ['#17191c', '#4a5157', '#c8c6bf', '#2a2030'] }, { spec: 'orvane-kestra', chance: 3, colors: ['#a3321f', '#d0cbc0', '#2f5566', '#5a6b3a', '#8c8f8d'] }, { spec: 'calder-bastio', chance: 4, colors: ['#1d2022', '#5b6b52', '#c9c6bc', '#53211c', '#2b3a4d'] },
  { spec: 'brack-ridgel', chance: 2.5, colors: ['#6d1722', '#2d2f33', '#b9b4a6', '#33475a'] }, { spec: 'brack-dolven', chance: 3, colors: ['#c9c2ae', '#dcdad2', '#3b4a40', '#a0522d'] }, { spec: 'tamsin-vanta', chance: 1, colors: ['#8e2f1c', '#d0cbc0', '#17191c'] }, { spec: 'brack-omner', chance: 2, big: true, colors: ['#2c4a6b', '#6d1f17', '#c9c6bc', '#3f4438'] }, { spec: 'calder-patrulha', chance: 0, colors: ['#1a2430'] },
];
export const PATROL = KINDS.length - 1;
export const modelsOf = (specs: VehicleSpec[]): Model[] => KINDS.map((k) => { const s = specs.find((q) => q.id === k.spec)!; return { id: k.spec, ...s.size, mass: s.mass, chance: k.chance, big: !!k.big, colors: k.colors }; });
/** Letras de traços retos: cada uma é uma lista de blocos numa grade de 3 por 5. */
const FONT: Record<string, string> = { T: '111010010010010', A: '010101111101101', X: '101101010101101', I: '111010010010111', M: '101111111101101', R: '110101110101101', L: '100100100100111', O: '111101101101111', W: '101101111111101', C: '111100100100111', B: '110101110101110', ' ': '000000000000000' };
/** Aviso no teto e nome nas portas do táxi, feitos de caixinhas. */
function cabParts(s: VehicleSpec): { mesh: Mesh; finish: Finish }[] {
  const out: { mesh: Mesh; finish: Finish }[] = [], ink: Finish = { color: new Color('#15130d'), rough: 0.6, metal: 0, env: 0.6, glow: 0 }, lamp: Finish = { color: new Color('#f4e7c4'), rough: 0.4, metal: 0, env: 1, glow: 2 }, box = (x: number, y: number, z: number, w: number, h: number, d: number, f: Finish): void => { const m = new Mesh(new BoxGeometry(w, h, d)); m.position.set(x, y, z); m.updateMatrixWorld(true); out.push({ mesh: m, finish: f }); }, top = s.size.h - 0.005, z0 = -0.18;
  box(0, top + 0.03, z0, 0.74, 0.05, 0.24, ink); box(0, top + 0.145, z0, 0.66, 0.18, 0.17, lamp); const write = (t: string, u: number, put: (a: number, b: number) => void): void => { [...t].forEach((ch, i) => { const g = FONT[ch]!; for (let k = 0; k < 15; k++) if (g[k] === '1') put((i * 4 + (k % 3) - (t.length * 4 - 1) / 2 + 0.5) * u, (2 - Math.floor(k / 3)) * u); }); };
  write('TAXI', 0.027, (a, b) => { box(a, top + 0.145 + b, z0 + 0.088, 0.026, 0.026, 0.01, ink); box(-a, top + 0.145 + b, z0 - 0.088, 0.026, 0.026, 0.01, ink); }); for (const e of [-1, 1]) for (let i = 0; i < 26; i++) for (const r of [0, 1]) if ((i + r) % 2) box(e * (s.size.w - 0.035), 0.6 + r * 0.05, -1.05 + i * 0.09, 0.02, 0.05, 0.09, ink); return out;
}
/** Forma inteira do veículo: lataria, vidros escuros e rodas. As rodas sabem onde fica o próprio eixo, para girar. */
function shape(root: Object3D, s: VehicleSpec, cab: boolean): BufferGeometry {
  const o = root.clone(true); o.updateMatrixWorld(true); const list: { mesh: Mesh; finish: Finish; part?: number; at?: Matrix4 }[] = [], tyre: { mesh: Mesh; finish: Finish }[] = [], wheel = o.getObjectByName('roda')!; wheel.removeFromParent(); wheel.position.set(0, 0, 0); wheel.updateMatrixWorld(true); wheel.traverse((q) => { const m = q as Mesh; if (m.isMesh) tyre.push({ mesh: m, finish: finishOf(m.material as MeshStandardMaterial) }); });
  o.traverse((q) => { const m = q as Mesh; if (!m.isMesh) return; for (let p: Object3D | null = m; p; p = p.parent) if (p.name === 'carga') return; const mat = m.material as MeshStandardMaterial; list.push({ mesh: m, finish: mat.name === 'vidro' ? DARK : finishOf(mat) }); }); if (cab) for (const p of cabParts(s)) list.push(p);
  const spots = wheelAt(s).flatMap(([x, z]) => (s.wheels.twin && z < 0 ? [[x, z], [x - Math.sign(x) * s.wheels.twin, z]] : [[x, z]])) as [number, number][], front: number[] = []; const body = list.reduce((a, q) => a + q.mesh.geometry.getAttribute('position').count, 0), each = tyre.reduce((a, q) => a + q.mesh.geometry.getAttribute('position').count, 0);
  const g = fuse([...list, ...spots.flatMap(([x, z]) => tyre.map((t) => ({ ...t, part: 1, at: new Matrix4().makeTranslation(x, s.wheels.radius, z).multiply(new Matrix4().makeRotationY(x < 0 ? Math.PI : 0)) })))], o), n = g.getAttribute('position').count, hub = new Float32Array(n * 3); spots.forEach(([x, z], i) => { front.push(z); for (let k = 0; k < each; k++) { const a = (body + i * each + k) * 3; hub[a] = x; hub[a + 1] = s.wheels.radius; hub[a + 2] = z; } }); g.setAttribute('eixo', new BufferAttribute(hub, 3)); return g;
}
/** Corpo de um carro do trânsito na física. */
interface Rig { body: RAPIERNS.RigidBody; car: Car; vx: number; vz: number; still: number; since: number }
const UP = new Vector3(0, 1, 0), GAP = 60;

/** Trânsito na tela e na física. Um desenho para todos; corpo de verdade só para quem está perto. */
export class Fleet {
  readonly mesh: BatchedMesh; readonly mat: MeshStandardMaterial; readonly blob: InstancedMesh; private readonly geo: number[][]; private readonly ids: number[] = []; private readonly on: number[] = []; private readonly data: Float32Array; private readonly tex: DataTexture; private readonly rigs = new Map<Car, Rig>(); private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly ball = new Sphere(); private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly p = new Vector3(); private readonly one = new Vector3(1, 1, 1); private readonly c = new Color(); /** Quantos com detalhe médio. */ mid = 2; private flash = 0; readonly crashes: { car: Car; dv: number; by: 'jogador' | 'outro' }[] = [];
  constructor(scene: Scene, parts: { mid: Object3D; far: Object3D }[], specs: VehicleSpec[], readonly cap: number, private readonly physics: Physics) {
    const shapes = KINDS.map((k) => { const i = specs.findIndex((s) => s.id === k.spec), s = specs[i]!; return [shape(parts[i]!.mid, s, !!k.cab), shape(parts[i]!.far, s, !!k.cab)]; }), all = shapes.flat(), V = all.reduce((a, g) => a + g.getAttribute('position').count, 0), I = all.reduce((a, g) => a + g.getIndex()!.count, 0);
    this.data = new Float32Array(cap * 8); this.tex = new DataTexture(this.data, 2, cap, RGBAFormat, FloatType); this.tex.minFilter = this.tex.magFilter = NearestFilter; this.tex.needsUpdate = true; this.mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: 2 }); this.mat.onBeforeCompile = (s) => this.patch(s); this.mat.customProgramCacheKey = () => 'transito1';
    this.mesh = new BatchedMesh(cap, V, I, this.mat); this.mesh.name = 'trânsito'; this.mesh.frustumCulled = this.mesh.perObjectFrustumCulled = false; this.mesh.sortObjects = false; this.mesh.receiveShadow = true; this.geo = shapes.map((l) => l.map((g) => this.mesh.addGeometry(g))); for (const g of all) g.dispose(); for (let i = 0; i < cap; i++) { const id = this.mesh.addInstance(this.geo[0]![1]!); this.mesh.setVisibleAt(id, false); this.ids.push(id); this.on.push(-1); } scene.add(this.mesh);
    this.blob = new InstancedMesh(shadeGeometry(1, 1), shadeMaterial(), cap); this.blob.renderOrder = 3; this.blob.frustumCulled = false; this.blob.name = 'sombra do trânsito'; this.blob.count = 0; scene.add(this.blob); this.sizes = KINDS.map((k) => specs.find((s) => s.id === k.spec)!);
  }
  private readonly sizes: VehicleSpec[];
  private patch(s: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void {
    s.uniforms.uFrota = { value: this.tex }; s.vertexShader = `attribute vec4 finish; attribute vec3 eixo; uniform highp sampler2D uFrota; varying vec3 vFinish; flat varying float vGlow; varying vec3 vTinta; flat varying vec4 vLuz; varying float vLado;\n${s.vertexShader}`
      .replace('#include <beginnormal_vertex>', 'int row = int(getIndirectIndex(gl_DrawID)); vec4 st = texelFetch(uFrota, ivec2(1, row), 0); vTinta = texelFetch(uFrota, ivec2(0, row), 0).rgb; vLuz = vec4(texelFetch(uFrota, ivec2(0, row), 0).a, st.xyz); int code = int(finish.w * 255. + .5); vFinish = finish.xyz; vGlow = float(code - (code / 4) * 4); vLado = position.x; float ca = cos(st.w), sa = sin(st.w); mat3 roda = code > 3 ? mat3(1., 0., 0., 0., ca, sa, 0., -sa, ca) : mat3(1.); vec3 objectNormal = roda * normal;').replace('#include <begin_vertex>', 'vec3 transformed = roda * (position - eixo) + eixo;');
    s.fragmentShader = `varying vec3 vFinish; flat varying float vGlow; varying vec3 vTinta; flat varying vec4 vLuz; varying float vLado; vec3 fin;\n${s.fragmentShader}`.replace('#include <color_fragment>', 'if (vLuz.w < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= vLuz.w) discard; fin = vFinish; if (vColor.a > .75) diffuseColor.rgb *= vColor.rgb; else { diffuseColor.rgb = vTinta; fin = vec3(.24, .45, .675); }')
      .replace('#include <envmap_physical_pars_fragment>', '#define envMapIntensity (envMapIntensity * fin.z * 2.)\n#include <envmap_physical_pars_fragment>\n#undef envMapIntensity').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= fin.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= fin.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vGlow > 2.5) totalEmissiveRadiance += vLado > 0. ? vec3(9., .12, .08) * vLuz.y : vec3(.08, .5, 11.) * vLuz.z; else if (vGlow > 1.5) totalEmissiveRadiance += vec3(6., 5.4, 4.3); else if (vGlow > .5) totalEmissiveRadiance += vec3(1., .012, .004) * vLuz.x;');
  }
  get meshes(): Object3D[] { return [this.mesh, this.blob]; }
  setReflection(t: Texture | null): void { if (this.mat.envMap !== t) this.mat.envMap = t; }
  /** `back`: quanto o desenho está atrasado em relação à física, em segundos. `siren`: carros com giroflex ligado. */
  draw(list: readonly Car[], cam: PerspectiveCamera, back: number, dt: number, siren: (c: Car) => boolean): void {
    this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.flash = (this.flash + dt * 1.9) % 1; const on = (o: number): number => { const q = ((this.flash + o) % 1) * 8; return q < 0.9 || (q > 1.6 && q < 2.5) ? 1 : 0.02; }, seen: { c: Car; d: number }[] = [], now = new Set<number>(); for (const c of list) { this.ball.center.set(c.x, 0.8, c.z); this.ball.radius = this.sizes[c.kind]!.size.rear + 0.8; if (this.fr.intersectsSphere(this.ball)) seen.push({ c, d: this.ball.center.distanceTo(cam.position) }); } seen.sort((a, b) => a.d - b.d); let n = 0;
    seen.forEach(({ c, d }, i) => {
      const id = this.ids[c.slot]!, g = this.geo[c.kind]![i < this.mid && d < 30 ? 0 : 1]!, rig = this.rigs.get(c), S = this.sizes[c.kind]!; now.add(c.slot); if (this.on[c.slot] !== g) { this.mesh.setGeometryIdAt(id, g); if (this.on[c.slot]! < 0) this.mesh.setVisibleAt(id, true); this.on[c.slot] = g; } if (rig) { const t = rig.body.translation(), r = rig.body.rotation(), v = rig.body.linvel(); this.p.set(t.x - v.x * back, t.y - 0.02, t.z - v.z * back); this.q.set(r.x, r.y, r.z, r.w); } else { this.p.set(c.x - c.vx * back, 0, c.z - c.vz * back); this.q.setFromAxisAngle(UP, c.yaw); } this.mesh.setMatrixAt(id, this.m.compose(this.p, this.q, this.one));
      const o = id * 8, D = this.data, lit = siren(c), hazard = c.state !== 'anda' && this.flash % 0.5 < 0.25; this.c.set(c.color); D[o] = this.c.r; D[o + 1] = this.c.g; D[o + 2] = this.c.b; D[o + 3] = c.state === 'anda' ? (c.brake ? 2.6 : 0.5) : hazard ? 2.6 : 0.1; D[o + 4] = lit ? on(0) : 0.004; D[o + 5] = lit ? on(0.5) : 0.004; D[o + 6] = c.fade; D[o + 7] = c.spin; if (this.p.y < 0.5) { const f = (S.size.front - S.size.rear) / 2; this.m.compose(this.p.set(this.p.x + Math.sin(c.yaw) * f, 0.03, this.p.z + Math.cos(c.yaw) * f), this.q.setFromAxisAngle(UP, c.yaw), new Vector3(S.shade[0], 1, S.shade[1]).multiplyScalar(Math.max(0.01, c.fade))); this.blob.setMatrixAt(n++, this.m); }
    }); this.blob.count = n; this.blob.instanceMatrix.needsUpdate = true; this.tex.needsUpdate = true; this.on.forEach((g, s) => { if (g >= 0 && !now.has(s)) { this.mesh.setVisibleAt(this.ids[s]!, false); this.on[s] = -1; } });
  }
  // ---- física
  private make(c: Car): Rig {
    const s = this.sizes[c.kind]!, L = (s.size.front + s.size.rear) / 2, f = (s.size.front - s.size.rear) / 2, k = s.mass, w = this.physics.world, body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, 0.02, c.z).setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }).setLinvel(c.vx, 0, c.vz).setAdditionalMassProperties(k, { x: 0, y: 0.5, z: f }, { x: k * 1.7, y: k * 1.85, z: k * 0.38 }, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(0.3)), add = (hx: number, hy: number, hz: number, y: number, z: number, fr: number): void => { w.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, z).setDensity(0).setFriction(fr).setRestitution(0.06).setCollisionGroups(GROUP.world), body); }, h = s.size.h;
    add(s.size.w - 0.12, 0.14, L * 0.68, 0.14, f, 0.6); add(s.size.w - 0.03, (h * 0.62 - 0.26) / 2, L - 0.05, 0.26 + (h * 0.62 - 0.26) / 2, f, 0.3); add(s.size.w - 0.2, h * 0.19, L * (s.kind === 'carro' ? 0.5 : 0.8), h * 0.81, f - 0.2, 0.3); body.setGravityScale(0, false); return { body, car: c, vx: c.vx, vz: c.vz, still: 0, since: 0 };
  }
  private kill(c: Car): void { const r = this.rigs.get(c); if (r) { this.physics.world.removeRigidBody(r.body); this.rigs.delete(c); } }
  clear(): void { for (const c of [...this.rigs.keys()]) this.kill(c); this.crashes.length = 0; }
  bodyOf(c: Car): RAPIERNS.RigidBody | undefined { return this.rigs.get(c)?.body; }
  /** Antes do passo da física: leva cada corpo para onde o motorista quer. */
  push(list: readonly Car[], x: number, z: number): void {
    const live = new Set(list); for (const c of this.rigs.keys()) if (!live.has(c)) this.kill(c); for (const c of list) {
      const d = Math.hypot(c.x - x, c.z - z); let r = this.rigs.get(c); if (!r) { if (d > GAP) continue; r = this.make(c); this.rigs.set(c, r); } else if (d > GAP + 12 && c.state !== 'batido') { this.kill(c); continue; } if (c.state !== 'anda') continue;
      const b = r.body, p = b.translation(), q = b.rotation(), yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); r.vx = (c.x - p.x) * 60; r.vz = (c.z - p.z) * 60; const v = Math.hypot(r.vx, r.vz), k = v > 22 ? 22 / v : 1; r.vx *= k; r.vz *= k; b.setLinvel({ x: r.vx, y: (0.02 - p.y) * 12, z: r.vz }, true); b.setAngvel({ x: -2 * q.x * q.w * 8, y: wrap(c.yaw - yaw) * 60, z: -2 * q.z * q.w * 8 }, true); r.since++;
    }
  }
  /** Depois do passo: quem levou pancada para de seguir a faixa e vira um carro solto até o motorista se recompor. */
  settle(t: Traffic, dt: number, movers: readonly Mover[]): void {
    for (const [c, r] of this.rigs) {
      const b = r.body, v = b.linvel(), p = b.translation(); if (c.state === 'anda') { const dv = Math.hypot(v.x - r.vx, v.z - r.vz); if (r.since < (c.guest ? 12 : 3) || dv < (c.guest ? 1.8 : 0.9)) continue; const s = this.sizes[c.kind]!.size, near = movers.find((m) => m.player && m.w > 0 && Math.hypot(m.x - c.x, m.z - c.z) < m.front + s.front + 1.2); this.crashes.push({ car: c, dv, by: near ? 'jogador' : 'outro' }); t.strike(c); b.setGravityScale(1, true); r.still = 0; }
      const q = b.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z); c.x = p.x; c.z = p.z; c.vx = v.x; c.vz = v.z; c.yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); if (c.state !== 'batido') continue; r.still = Math.hypot(v.x, v.z) < 0.25 ? r.still + dt : 0; if (c.guest ? c.t > 0.9 : r.still > 2.2 + c.temper * 2.5 && c.t > 3) { if (up > 0.9 && (c.guest || (up > 0.97 && c.hits < 4)) && t.recover(c)) { b.setGravityScale(0, true); r.since = 0; } else { c.state = 'parado'; c.t = 0; } }
    }
  }
}
