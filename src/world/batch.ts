import { Matrix4, Sphere, type Frustum, type InstancedMesh } from 'three';

/** Peças iguais desenhadas de uma vez, mas só as que a câmera vê. As outras continuam contando para a sombra. */
export class Batch {
  private readonly m: Float32Array; private readonly on: Uint8Array; private readonly order: Int16Array; private readonly ball: Sphere; private readonly s = new Sphere(); private readonly x = new Matrix4(); private n = 0; private seen = 0; private total = 0; private dirty = true;
  constructor(readonly mesh: InstancedMesh, cap: number) {
    this.m = new Float32Array(cap * 16); this.on = new Uint8Array(cap); this.order = new Int16Array(cap).fill(-1); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); this.ball = mesh.geometry.boundingSphere!;
    mesh.onBeforeShadow = () => { mesh.count = this.total; }; mesh.onAfterShadow = () => { mesh.count = this.seen; };
  }
  set(i: number, m: Matrix4): void { m.toArray(this.m, i * 16); this.on[i] = 1; this.n = Math.max(this.n, i + 1); this.dirty = true; }
  hide(i: number): void { if (this.on[i]) this.dirty = true; this.on[i] = 0; }
  /** Fica com as `n` primeiras peças. */
  cut(n: number): void { for (let i = n; i < this.n; i++) this.on[i] = 0; this.n = n; this.dirty = true; }
  /** Sem câmera, tudo aparece: usado ao capturar reflexos. */
  cull(f: Frustum | null): void {
    const shade = this.mesh.castShadow; let k = 0, back = 0, moved = this.dirty; const place = (i: number, at: number): void => { if (this.order[at] !== i) { this.order[at] = i; moved = true; } };
    for (let i = 0; i < this.n; i++) { if (!this.on[i]) continue; if (!f || f.intersectsSphere(this.s.copy(this.ball).applyMatrix4(this.x.fromArray(this.m, i * 16)))) place(i, k++); else back++; } this.seen = k;
    if (shade && back) for (let i = 0; i < this.n; i++) if (this.on[i] && f && !f.intersectsSphere(this.s.copy(this.ball).applyMatrix4(this.x.fromArray(this.m, i * 16)))) place(i, k++);
    this.total = k; this.mesh.count = this.seen; this.mesh.visible = k > 0; if (!moved) return; this.dirty = false; const to = this.mesh.instanceMatrix.array as Float32Array; for (let i = 0; i < k; i++) { const a = this.order[i]! * 16; to.set(this.m.subarray(a, a + 16), i * 16); } this.mesh.instanceMatrix.needsUpdate = true;
  }
}
