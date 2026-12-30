import { Frustum, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Sphere, Vector3, type PerspectiveCamera, type Scene, type Texture } from 'three';
import type { Citizen } from '../ai/folk';
import type { Folk as Models } from './bank';
import { CrowdView } from './crowd';
import { puffTexture } from '../world/world';

/** Leva as pessoas para a tela: escolhe o detalhe de cada uma e junta as sombras de contato num desenho. */
export class CrowdStage {
  readonly view: CrowdView; private readonly blob: InstancedMesh; private readonly fr = new Frustum(); private readonly pv = new Matrix4(); private readonly ball = new Sphere(new Vector3(), 1.15); private readonly at = new Vector3(); private readonly m = new Matrix4(); private readonly on = new Set<number>(); /** Quantas com detalhe completo e médio. */ full = 2; mid = 7; private n = 0; private readonly was = new Map<number, number>();
  constructor(scene: Scene, models: Models, atlas: Texture, readonly cap: number) { this.view = new CrowdView(scene, models, atlas, cap); this.blob = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: puffTexture(), color: '#000000', transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), cap); this.blob.name = 'sombra das pessoas'; this.blob.renderOrder = 3; this.blob.frustumCulled = false; scene.add(this.blob); }
  get meshes(): InstancedMesh[] { return [this.view.mesh as unknown as InstancedMesh, this.blob]; }
  show(v: boolean): void { this.view.mesh.visible = this.blob.visible = v; }
  setReflection(t: Texture | null): void { if (this.view.mat.envMap !== t) this.view.mat.envMap = t; }
  draw(list: readonly Citizen[], cam: PerspectiveCamera, back = 0): void {
    cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const seen: { c: Citizen; d: number }[] = []; for (const c of list) { this.ball.center.set(c.x, c.y + 0.95, c.z); if (this.fr.intersectsSphere(this.ball)) seen.push({ c, d: this.ball.center.distanceTo(cam.position) }); } seen.sort((a, b) => a.d - b.d); const now = new Set<number>(); this.n++;
    seen.forEach(({ c, d }, i) => {
      // perto do limite, guarda o detalhe que já tinha: não fica piscando entre dois
      const old = this.was.get(c.slot) ?? 2, slack = old === 0 ? 1.25 : 1, lod = i < this.full && d < 9 * slack ? 0 : i < this.full + this.mid && d < 26 * (old < 2 ? 1.2 : 1) ? 1 : 2; this.was.set(c.slot, lod); now.add(c.slot); this.on.add(c.slot); this.view.set(c.slot, { at: this.at.set(c.x - c.vx * back, c.y, c.z - c.vz * back), yaw: c.yaw, look: c.look, pose: c.pose, phone: c.phone, fade: c.fade }, lod); const lie = c.act === 'cai' || c.act === 'levanta', w = (lie ? 1.5 : 0.95) * Math.max(0.01, c.fade); this.m.makeScale(w, 1, w).setPosition(c.x, c.y + 0.014, c.z); this.blob.setMatrixAt(i, this.m);
    }); this.blob.count = seen.length; this.blob.instanceMatrix.needsUpdate = true; for (const s of [...this.on]) if (!now.has(s)) { this.view.hide(s); this.on.delete(s); this.was.delete(s); }
  }
}
