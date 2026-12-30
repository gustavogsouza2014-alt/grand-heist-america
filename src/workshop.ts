import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { Game } from './game';
import { WorkOrder } from './ui/oficina';
import type { Ride, Spot } from './vehicles/ride';
import { BOONE } from './world/queens';
import { toStreet } from './world/route';
import { view } from './core/view';

/** Oficina Boone: vaga pintada no asfalto, painel de serviço e câmera girando em volta do veículo. */
export class Workshop {
  readonly spot: Spot; open = false; private turn = 0.7; private done = false; private readonly mark: Mesh; private readonly sheet: WorkOrder;
  constructor(private readonly g: Game) {
    const side = BOONE.yaw > 0 ? 1 : -1, s = toStreet(BOONE.x + side * 24, BOONE.z), to = Math.sign(BOONE.x - s.p[0]); this.spot = { x: s.p[0] + to * (s.w / 2 - 2.3), y: s.y, z: BOONE.z, yaw: to < 0 ? 0 : Math.PI };
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d')!; c.strokeStyle = c.fillStyle = '#e8a24a'; c.lineWidth = 10; c.strokeRect(9, 9, 494, 174); c.font = '600 92px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OFICINA', 256, 102); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { c.globalAlpha = 0.25; c.fillRect((i * 197) % 512, (i * 83) % 192, 3, 2); }
    const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; this.mark = new Mesh(new PlaneGeometry(9.4, 3.4).rotateX(-Math.PI / 2).rotateY((to * Math.PI) / 2), new MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.mark.position.set(this.spot.x, this.spot.y + 0.02, this.spot.z); this.mark.name = 'vaga da oficina'; this.mark.renderOrder = 2; this.mark.onBeforeRender = () => undefined; g.world.scene.add(this.mark);
    this.sheet = new WorkOrder({ change: (r) => { r.wear(); g.store(); g.audio.tick(); }, fix: (r) => { r.view.repair(); g.audio.cargo(); }, fit: () => g.audio.wrench(), close: () => this.exit(), coat: () => g.settings.coat, wear: (i) => { g.wearCoat(i); g.audio.tick(); } });
  }
  /** Mostra a vaga só de perto e, dentro dela, oferece o serviço uma vez por visita. */
  offers(r: Ride): boolean { const d = Math.hypot(r.pos.x - this.spot.x, r.pos.z - this.spot.z); if (d > 9) this.done = false; return d < 6 && !this.done; }
  cull(x: number, z: number): void { this.mark.visible = Math.hypot(x - this.spot.x, z - this.spot.z) < 90; }
  enter(): void { if (this.open) return; this.open = true; this.turn = this.g.ride.car.yaw + 0.75; this.g.hold(true); this.sheet.show(this.g.ride); this.g.menu.put(this.sheet.el, () => this.exit()); }
  exit(): void { if (!this.open) return; this.leave(); this.g.menu.close(); this.g.hold(false); }
  leave(): void { if (this.open) this.done = true; this.open = false; }
  frame(dt: number): void { const { ride: r, camera, settings } = this.g; if (!settings.reduceMotion) this.turn += dt * 0.16; r.view.update(dt, r.car, r.pos, r.rot, false, true); const s = r.spec.size, w = this.sheet.el.querySelector('section')?.clientWidth ?? 0; camera.orbit(dt, { x: r.pos.x, y: r.ground, z: r.pos.z }, Math.max(1.35, (s.front + s.rear) / 2), this.turn, Math.atan((w / Math.max(1, view.w)) * camera.cam.aspect * Math.tan((42 * Math.PI) / 360)), r.car.body); this.g.still(dt, r.pos); }
}
