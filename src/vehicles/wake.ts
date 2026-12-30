import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshBasicMaterial, RepeatWrapping } from 'three';
import { Random } from '../core/random';
/** Esteira de espuma da lancha: uma fita presa à água, que abre e some. Um desenho só. */
const N = 40, LIFE = 5;
/** Espuma: bolhas miúdas, densas nas bordas da esteira e ralas no meio. */
function foam(): CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = new Random(24); c.width = 128; c.height = 256; for (let i = 0; i < 1500; i++) { const e = r.next(), side = e < 0.62, q = side ? (r.next() < 0.5 ? 1 : -1) * (0.62 + 0.3 * (r.next() + r.next() - 1)) : (r.next() * 2 - 1) * 0.6, x = 64 + q * 60, y = r.next() * 256, s = 0.8 + r.next() ** 3 * 5; g.fillStyle = `rgba(255,255,255,${(side ? 0.5 : 0.22) * (0.4 + 0.6 * r.next())})`; for (const o of [-256, 0, 256]) { g.beginPath(); g.ellipse(x, y + o, s * 0.8, s * 1.7, 0, 0, 7); g.fill(); } }
  const t = new CanvasTexture(c); t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
export class Wake {
  readonly mesh: Mesh; private readonly pts: { x: number; z: number; nx: number; nz: number; t: number; k: number; s: number }[] = []; private readonly P = new Float32Array((N + 1) * 9); private readonly C = new Float32Array((N + 1) * 12); private readonly U = new Float32Array((N + 1) * 6); private wait = 0; private run = 0; private lx = 0; private lz = 0; private readonly geo = new BufferGeometry();
  constructor(private readonly y: number) {
    const map = foam(), ix: number[] = []; for (let i = 0; i <= N; i++) { if (i < N) { const a = i * 3; for (const o of [0, 1]) ix.push(a + o, a + o + 1, a + o + 4, a + o, a + o + 4, a + o + 3); } }
    this.geo.setAttribute('position', new BufferAttribute(this.P, 3)); this.geo.setAttribute('color', new BufferAttribute(this.C, 4)); this.geo.setAttribute('uv', new BufferAttribute(this.U, 2)); this.geo.setIndex(ix); this.mesh = new Mesh(this.geo, new MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.mesh.name = 'esteira'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 801; this.mesh.visible = false;
  }
  /** `x`, `z`: popa; `yaw`: rumo; `k`: força da espuma, 0 a 1. */
  update(dt: number, x: number, z: number, yaw: number, k: number): void {
    const l = this.pts, now = { x, z, nx: Math.cos(yaw), nz: -Math.sin(yaw), t: 0, k, s: (this.run += Math.min(5, Math.hypot(x - this.lx, z - this.lz))) }; this.lx = x; this.lz = z; for (const p of l) p.t += dt; while (l.length && l.at(-1)!.t > LIFE) l.pop(); if (l[0] && Math.hypot(l[0].x - x, l[0].z - z) > 25) l.length = 0; this.wait -= dt; if (k > 0.02 && this.wait <= 0) { l.unshift(now); this.wait = LIFE / N; if (l.length > N) l.pop(); }
    this.mesh.visible = l.length > 1; if (!this.mesh.visible) return; const all = [k > 0.02 ? now : l[0]!, ...l]; for (let i = 0; i <= N; i++) { const p = all[Math.min(i, all.length - 1)]!, a = p.t / LIFE, w = 0.9 + p.t * 0.95, o = i >= all.length - 1 ? 0 : p.k * (1 - a) ** 1.6; for (let j = 0; j < 3; j++) { const e = j - 1; this.P.set([p.x + p.nx * w * e, this.y + 0.03, p.z + p.nz * w * e], i * 9 + j * 3); this.C.set([0.55, 0.58, 0.6, o * 0.95], i * 12 + j * 4); this.U.set([j / 2, p.s / 9], i * 6 + j * 2); } }
    for (const k of ['position', 'uv']) this.geo.getAttribute(k).needsUpdate = true; this.geo.getAttribute('color').needsUpdate = true;
  }
}
