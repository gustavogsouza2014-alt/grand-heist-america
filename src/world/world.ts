import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, Scene, Vector2, Vector3, type Material, type Object3D, type Texture, CanvasTexture, Points, PointsMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Assets } from '../render/assets';
import type { Backend } from '../render/backend';
import type { TierSpec } from '../core/settings';
import type { Physics } from '../physics/physics';
import { Random } from '../core/random';
import { buildFar, buildLot, type Bucket, type Sink } from './buildings';
import { layout, lotHeight } from './layout';
import { Mesher, type RGB } from './mesher';
import { Props } from './props';
import { buildCone, buildStreet, buildTree, type Spot, type StreetInfo } from './street';

const UP = new Vector3(0, 1, 0);
const matrix = (s: Spot, k = 1): Matrix4 => new Matrix4().compose(new Vector3(s.x, s.y, s.z), new Quaternion().setFromAxisAngle(UP, s.yaw), new Vector3(k, k, k));

export class World {
  readonly scene = new Scene(); readonly sun = new DirectionalLight('#ffb873', 7.5); readonly sunDir = new Vector3(); info!: StreetInfo; props!: Props;
  private readonly detail: Mesh[] = []; private readonly fine: Mesh[] = []; private fineRange = 90; private readonly lamps: PointLight[] = []; private readonly probes: { at: Vector3; tex: Texture }[] = []; private readonly dome = new Group(); private steam!: Points; private signals!: InstancedMesh; private phase = -1; private time = 0;
  constructor() { const a = (layout.sun.azimuth * Math.PI) / 180, e = (layout.sun.elevation * Math.PI) / 180; this.sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); this.scene.fog = new FogExp2('#77809a', 0.0042); }

  async build(as: Assets, physics: Physics): Promise<void> {
    const names = ['brick_wall_005', 'factory_brick', 'brick_wall_10', 'pedra', 'asphalt_04', 'calcada', 'porta_aco'], sets = await Promise.all(names.map(async (n) => Promise.all([as.texture(`${n}_d`, true), as.texture(`${n}_n`, false)])));
    const [jd, je, vit, pla, mar, ceu] = await Promise.all([as.texture('janelas_d', true), as.texture('janelas_e', true), as.texture('vitrines', true, false), as.texture('placas', true, false), as.texture('marcas', true, false), as.texture('ceu', true, false)]);
    const pbr = (i: number, rough: number, ns = 1): MeshStandardMaterial => new MeshStandardMaterial({ map: sets[i]![0], normalMap: sets[i]![1], normalScale: new Vector2(ns, ns), roughness: rough, vertexColors: true });
    const mats: Record<Bucket, Material> = {
      tijoloA: pbr(0, 0.92), tijoloB: pbr(1, 0.92, 0.8), tijoloC: pbr(2, 0.8), pedra: pbr(3, 0.88, 0.7), liso: new MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.05 }),
      janela: new MeshStandardMaterial({ map: jd, emissiveMap: je, emissive: new Color('#ffffff'), emissiveIntensity: 1.5, roughness: 0.09, metalness: 0.12, vertexColors: true, envMapIntensity: 1.5 }), vitrine: new MeshStandardMaterial({ map: vit, emissiveMap: vit, emissive: new Color('#ffffff'), emissiveIntensity: 1.9, roughness: 0.8, color: '#555555' }),
      placa: new MeshStandardMaterial({ map: pla, emissiveMap: pla, emissive: new Color('#ffd9a8'), emissiveIntensity: 0.5, roughness: 0.6 }), vidro: new MeshStandardMaterial({ color: '#0b1012', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.2, envMapIntensity: 2.2, depthWrite: false }), aco: pbr(6, 0.55),
      luz: new MeshBasicMaterial({ vertexColors: true, color: new Color(6, 6, 6) }), sombra: new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), proxy: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), fino: new MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.05 }),
    };
    const bins = new Map<string, Mesher>(), single = new Set<Bucket>(['placa', 'vidro', 'luz', 'aco', 'proxy', 'vitrine']);
    const sink: Sink = { get: (b, sec) => { const k = `${b}|${single.has(b) ? '*' : sec}`; let m = bins.get(k); if (!m) bins.set(k, (m = new Mesher())); return m; } };
    for (const l of layout.lots) { buildLot(sink, l); const h = lotHeight(l) / 2; physics.box({ x: (l.x[0]! + l.x[1]!) / 2, y: h, z: (l.z[0]! + l.z[1]!) / 2, hx: (l.x[1]! - l.x[0]!) / 2, hy: h, hz: (l.z[1]! - l.z[0]!) / 2 }); }
    buildFar(sink, new Random(layout.seed)); this.skyline(sink);
    const sec = (x: number, z: number): string => `${x < -42 ? 'O' : x < 0 ? 'o' : x < 40 ? 'l' : 'L'}${z < -56 ? 'N' : z < 0 ? 'n' : z < 56 ? 's' : 'S'}`;
    const asphalt = new Mesher(), walk = new Mesher(), marks = new Mesher(true), shade = new Mesher(true), glow = new Mesher();
    this.info = buildStreet({ asphalt, walk, marks, shade, glow, liso: (x, z) => sink.get('liso', Math.abs(x) > 95 || Math.abs(z) > 100 ? 'longe' : sec(x, z)), light: sink.get('luz', '*') });
    for (const [k, m] of bins) { if (!m.count) continue; const b = k.split('|')[0] as Bucket, mesh = new Mesh(m.geometry(), mats[b]); mesh.name = k; mesh.matrixAutoUpdate = false; mesh.receiveShadow = !['luz', 'proxy', 'vitrine', 'vidro'].includes(b); if (b === 'proxy') { mesh.castShadow = true; mesh.frustumCulled = false; } if (b === 'liso' && !k.includes('|longe')) this.detail.push(mesh); if (b === 'fino') { this.detail.push(mesh); this.fine.push(mesh); } if (b === 'vidro') mesh.renderOrder = 4; this.scene.add(mesh); }
    const ground = (m: Mesher, mat: Material, order = 0): Mesh => { const g = new Mesh(m.geometry(), mat); g.receiveShadow = true; g.renderOrder = order; g.matrixAutoUpdate = false; this.scene.add(g); return g; };
    ground(asphalt, pbr(4, 0.74, 0.8)); ground(walk, pbr(5, 0.86, 0.8)); ground(shade, mats.sombra, 1);
    ground(marks, new MeshStandardMaterial({ map: mar, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 2);
    ground(glow, new MeshBasicMaterial({ map: mar, vertexColors: true, color: new Color(0.42, 0.40, 0.38), blending: AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 3).receiveShadow = false;
    // colisões do chão e do mobiliário
    physics.box({ x: 0, y: -0.5, z: 0, hx: 300, hy: 0.5, hz: 300, friction: 1 }); for (const s of this.info.solids) physics.box(s); for (const p of this.info.posts) physics.post(p.x, 0, p.z, p.r, p.h);
    this.props = new Props(physics); { const t = new Mesher(); buildCone(t); const s = this.info.props.cone, i = new InstancedMesh(t.geometry(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.66 }), s.length); i.castShadow = i.receiveShadow = true; i.name = 'cone'; this.detail.push(i); this.scene.add(i); this.props.add('cone', i, s, { x: 0.38, y: 0.7, z: 0.38 }, 1); }
    await Promise.all((['hidrante', 'lixeira', 'caixa_eletrica', 'papelao'] as const).map((n) => this.scatter(as, n, this.info.props[n], { hidrante: 0.78, lixeira: 0.84, caixa_eletrica: 1.35, papelao: 0.42 }[n]))); this.props.draw(true);
    this.trees(); this.buildSignals(); this.buildSteam(); this.sky(ceu); this.lights();
  }
  private skyline(k: Sink): void {
    const r = new Random(77), j = k.get('janela', 'horizonte'); const tower = (x: number, z: number, w: number, d: number, h: number, dark: number): void => { const q = r.next(), c: RGB = [dark, dark, dark]; for (const [ax, az, bx, bz, l] of [[-1, 1, 1, 1, w], [1, 1, 1, -1, d], [1, -1, -1, -1, w], [-1, -1, -1, 1, d]] as const) { const u = Math.round(l / 22) || 1, v = Math.round(h / 14); j.quad([x + (ax * w) / 2, 0, z + (az * d) / 2], [x + (bx * w) / 2, 0, z + (bz * d) / 2], [x + (bx * w) / 2, h, z + (bz * d) / 2], [x + (ax * w) / 2, h, z + (az * d) / 2], [q, q, q + u, q, q + u, q + v, q, q + v], c); } };
    for (let i = 0; i < 70; i++) { const a = r.range(0, 6.283), d = r.range(170, 420), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x + 42.5) < 24 || Math.abs(x - 40) < 20 || Math.abs(z + 56) < 20 || Math.abs(z - 56) < 20) continue; if (Math.abs(x) < 95 && Math.abs(z) < 105) continue; const w = r.range(20, 38); tower(x, z, w, r.range(20, 36), r.range(45, 120) + (d < 280 ? 35 : 0), r.range(0.5, 0.95)); if (r.chance(0.3)) tower(x, z, w * 0.55, w * 0.5, r.range(130, 190), 0.6); }
    // Torre Halewarden: lâmina escura com topo verde-petróleo
    tower(-128, -196, 30, 17, 212, 0.35); const g = k.get('luz', '*'); g.box(-128, 212, -196, 30.4, 5, 17.4, [0.05, 0.16, 0.155]);
  }
  private async scatter(as: Assets, name: string, spots: Spot[], height: number): Promise<void> {
    if (!spots.length) return; const { scene } = await as.model(name); scene.updateMatrixWorld(true); const m = first(scene); if (!m) return; const g = m.geometry.clone().applyMatrix4(m.matrixWorld) as BufferGeometry; g.computeBoundingBox(); const b = g.boundingBox!, k = height / (b.max.y - b.min.y); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    const i = new InstancedMesh(g, m.material, spots.length); if (name === 'lixeira' || name === 'papelao') this.props.add(name, i, spots, { x: (b.max.x - b.min.x) * k, y: height, z: (b.max.z - b.min.z) * k }, k); spots.forEach((s, n) => i.setMatrixAt(n, matrix(s, k))); i.castShadow = i.receiveShadow = true; i.computeBoundingSphere(); i.name = name; this.detail.push(i); this.scene.add(i);
  }
  private trees(): void { const t = new Mesher(); buildTree(t); const i = new InstancedMesh(t.geometry(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), this.info.trees.length); const r = new Random(5); this.info.trees.forEach((s, n) => i.setMatrixAt(n, matrix(s, r.range(0.8, 1.08)))); i.receiveShadow = true; i.computeBoundingSphere(); i.name = 'arvores'; this.detail.push(i); this.scene.add(i); }
  private buildSignals(): void { const s = this.info.signals, i = new InstancedMesh(new PlaneGeometry(0.2, 0.2), new MeshBasicMaterial({ map: roundTexture(), transparent: true, depthWrite: false }), s.length * 3); s.forEach((p, n) => { for (let k = 0; k < 3; k++) i.setMatrixAt(n * 3 + k, matrix({ x: p.x, y: p.y - k * 0.33, z: p.z, yaw: p.yaw })); }); i.frustumCulled = false; this.signals = i; this.scene.add(i); this.paintSignals(0); }
  private paintSignals(t: number): void { const c = t % 34, ph = c < 14 ? 0 : c < 17 ? 1 : c < 31 ? 2 : 3; if (ph === this.phase) return; this.phase = ph; const on = [new Color(9, 0.55, 0.25), new Color(8, 4, 0.3), new Color(0.4, 7, 3.4)], off = new Color(0.035, 0.03, 0.03); this.info.signals.forEach((s, n) => { const lit = s.axis === 'z' ? [2, 1, 0, 0][ph]! : [0, 0, 2, 1][ph]!; for (let k = 0; k < 3; k++) this.signals.setColorAt(n * 3 + k, k === lit ? on[k]! : off); }); this.signals.instanceColor!.needsUpdate = true; }
  private buildSteam(): void { const n = this.info.steam.length * 16, g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(n * 4), 4)); this.steam = new Points(g, new PointsMaterial({ map: puffTexture(), size: 2.6, transparent: true, depthWrite: false, vertexColors: true, sizeAttenuation: true })); this.steam.frustumCulled = false; this.steam.renderOrder = 6; this.scene.add(this.steam); }
  private animateSteam(): void { const p = this.steam.geometry.getAttribute('position') as BufferAttribute, c = this.steam.geometry.getAttribute('color') as BufferAttribute; let i = 0; for (const s of this.info.steam) for (let k = 0; k < 16; k++, i++) { const a = (this.time * (0.13 + (k % 5) * 0.012) + k / 16) % 1, w = Math.sin(k * 7.3 + this.time * 0.5) * 0.35 * a; p.setXYZ(i, s.x + w + a * a * 1.7, s.y + a * (s.y > 1 ? 6 : 2.8), s.z + Math.cos(k * 4.1 + this.time * 0.4) * 0.35 * a - a * 1.1); const f = Math.sin(a * Math.PI) * (s.y > 1 ? 0.3 : 0.16); c.setXYZW(i, 0.62, 0.6, 0.62, f); } p.needsUpdate = c.needsUpdate = true; }
  private sky(map: Texture): void {
    const n = 48, m = 20, R = 640, low = (-4.5 * Math.PI) / 180, p: number[] = [], u: number[] = [], ix: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * Math.PI * 2, e = low + (Math.PI / 2 - low) * (j / m) ** 1.35; p.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); u.push(i / n, (e - low) / (Math.PI / 2 - low)); if (i < n && j < m) { const q = j * (n + 1) + i; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(ix); const d = new Mesh(g, new MeshBasicMaterial({ map, side: DoubleSide, fog: false, depthWrite: false, color: new Color(1.05, 1.0, 1.02) })); d.frustumCulled = false; d.renderOrder = -10;
    this.dome.add(d); this.dome.rotation.y = (0.6123 - 0.5) * Math.PI * 2 - Math.atan2(this.sunDir.z, this.sunDir.x); const s = new Mesh(new PlaneGeometry(150, 150), new MeshBasicMaterial({ map: puffTexture(), color: new Color(3.6, 2.1, 1.0), blending: AdditiveBlending, transparent: true, fog: false, depthWrite: false })); s.position.copy(this.sunDir).multiplyScalar(600); s.lookAt(0, 0, 0); s.renderOrder = -9; this.scene.add(this.dome, s); void BackSide;
  }
  private lights(): void {
    const s = this.sun; s.position.copy(this.sunDir).multiplyScalar(330).add(new Vector3(0, 6, 0)); s.target.position.set(0, 6, 0); s.castShadow = true; Object.assign(s.shadow.camera, { left: -96, right: 96, bottom: -28, top: 44, near: 20, far: 520 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.05; s.shadow.radius = 2.2; this.scene.add(s, s.target, new HemisphereLight('#8ea3c9', '#3b332c', 0.35));
    for (let i = 0; i < 4; i++) { const l = new PointLight('#ff9d4a', 0, 17, 1.6); this.lamps.push(l); this.scene.add(l); }
  }
  /** Captura reflexos em oito pontos da volta e um ambiente geral para a rua. */
  capture(b: Backend, size: number, hide: Object3D[]): void {
    const was = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); this.scene.environment = null; for (const p of this.probes) p.tex.dispose(); this.probes.length = 0; const w = -42.5, e = 40, n = -56, s = 56, y = 1.7;
    this.scene.environment = b.probe(this.scene, new Vector3(w, 7, 6), 64); this.scene.environmentIntensity = 1.15;
    for (const [x, z] of [[w, -28], [w, 2], [w, 30], [w, s], [0, s], [e, s], [e, 0], [e, n], [0, n], [w, n]] as const) this.probes.push({ at: new Vector3(x, y, z), tex: b.probe(this.scene, new Vector3(x, y, z), size) }); hide.forEach((o, i) => (o.visible = was[i]!));
  }
  reflection(at: Vector3): Texture | null { let best: Texture | null = null, d = 1e9; for (const p of this.probes) { const q = p.at.distanceToSquared(at); if (q < d) { d = q; best = p.tex; } } return best; }
  apply(t: TierSpec): void { const s = this.sun.shadow; if (s.mapSize.x !== t.shadow) { s.mapSize.set(t.shadow, t.shadow / 2); s.map?.dispose(); s.map = null; } for (const m of this.detail) m.castShadow = t.detailShadows; this.lamps.forEach((l, i) => (l.visible = i < t.lamps)); this.fineRange = t.fine; }
  update(dt: number, focus: Vector3): void {
    this.time += dt; this.paintSignals(this.time); this.animateSteam(); this.dome.position.set(focus.x, 0, focus.z); for (const m of this.fine) { const b = m.geometry.boundingBox!; m.visible = Math.hypot(Math.max(b.min.x - focus.x, 0, focus.x - b.max.x), Math.max(b.min.z - focus.z, 0, focus.z - b.max.z)) < this.fineRange; }
    // as poucas luzes reais acompanham os postes mais próximos e somem antes de trocar de lugar
    const near = this.info.lamps.map((l) => ({ l, d: Math.hypot(l.x - focus.x, l.z - focus.z) })).sort((a, b) => a.d - b.d), n = this.lamps.filter((l) => l.visible).length, edge = near[n]?.d ?? 30;
    this.lamps.forEach((p, i) => { const q = near[i]; if (!q || !p.visible) return; p.position.set(q.l.x, q.l.y, q.l.z); p.intensity = 95 * Math.min(1, Math.max(0, (edge - q.d) / 4)) * (q.l.y < 4 ? 0.22 : 1); });
  }
}
function first(o: Object3D): Mesh | null { let m: Mesh | null = null; o.traverse((c) => { if (!m && (c as Mesh).isMesh) m = c as Mesh; }); return m; }
function canvasTex(draw: (c: CanvasRenderingContext2D) => void): Texture { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')!); return new CanvasTexture(c); }
export function puffTexture(): Texture { return canvasTex((c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }); }
function roundTexture(): Texture { return canvasTex((c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(32, 32, 27, 0, 7); c.fill(); }); }
/** Sombra de contato em forma de carro: retângulo de cantos macios. */
export function carShadeTexture(): Texture { return canvasTex((c) => { const d = c.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x - 31.5) / 32, v = Math.abs(y - 31.5) / 32, e = Math.max(0, 1 - Math.hypot(Math.max(0, u - 0.5) / 0.5, Math.max(0, v - 0.68) / 0.32)); d.data[(y * 64 + x) * 4 + 3] = 255 * e * e * (3 - 2 * e); } c.putImageData(d, 0, 0); }); }
/** Junta as peças de um modelo em poucas malhas: pintura, resto opaco e vidro. */
export function bake(root: Object3D, include: (name: string) => boolean, extra: { name: string; at: Matrix4 }[] = []): { paint: BufferGeometry; rest: BufferGeometry; glass: BufferGeometry } {
  root.updateMatrixWorld(true); const out: Record<'paint' | 'rest' | 'glass', BufferGeometry[]> = { paint: [], rest: [], glass: [] };
  const add = (m: Mesh, x: Matrix4): void => { const src = m.material as MeshStandardMaterial, g = new BufferGeometry(); for (const k of ['position', 'normal'] as const) { const a = m.geometry.getAttribute(k), f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new BufferAttribute(f, 3)); } g.setIndex(m.geometry.index!.clone()); g.applyMatrix4(x); const n = g.getAttribute('position').count, c = new Float32Array(n * 3), q = src.name === 'pintura' ? new Color(1, 1, 1) : src.color; for (let i = 0; i < n; i++) q.toArray(c, i * 3); g.setAttribute('color', new BufferAttribute(c, 3)); g.setIndex(new BufferAttribute(new Uint32Array(g.index!.array), 1)); out[src.name === 'pintura' ? 'paint' : src.name === 'vidro' ? 'glass' : 'rest'].push(g); };
  root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; let p: Object3D | null = m, own = ''; while (p) { if (['carroceria', 'vidros', 'porta', 'volante', 'roda'].includes(p.name)) own = p.name; p = p.parent; } if (include(own)) add(m, m.matrixWorld); for (const e of extra) if (e.name === own) add(m, e.at.clone().multiply(new Matrix4().copy(m.matrixWorld))); });
  return { paint: mergeGeometries(out.paint)!, rest: mergeGeometries(out.rest)!, glass: mergeGeometries(out.glass)! };
}
