import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrap } from '../core/math';
import { GROUP, type Physics } from '../physics/physics';
import type RAPIERNS from '@dimforge/rapier3d-compat';
export interface CameraTarget { pos: Vector3; yaw: number; speed: number; driving: boolean; run: boolean; crouch: boolean; body?: RAPIERNS.RigidBody; reverse?: boolean; shake: number; /** Altura e distância da câmera para o veículo atual. */ height?: number; dist?: number }

/** Acima do ombro a pé; baixa e próxima no carro, abrindo com a velocidade. */
export class GameCamera {
  readonly cam = new PerspectiveCamera(50, 1, 0.08, 900); yaw = 0; pitch = 0.06; private idle = 0; private dist = 2.6; private free = 1; private readonly pivot = new Vector3(); private mode = 0; private t = 0; private side = -0.42; private shoulder = 1; private shake = 0; private first = true; private car = [1.32, 4.9]; reduceMotion = false; /** 0 a 1: quanto do personagem aparece. Some quando a câmera, sem espaço, encosta nele. */ body = 1;
  constructor(private readonly physics: Physics) {}
  look(dx: number, dy: number): void { if (dx || dy) this.idle = 0; this.yaw = wrap(this.yaw - dx); this.pitch = clamp(this.pitch + dy, -0.6, 1.05); }
  snap(yaw: number): void { this.yaw = yaw; this.pitch = 0.08; this.first = true; }
  update(dt: number, g: CameraTarget): void {
    this.t += dt; this.idle += dt; if (g.driving) this.car = [g.height ?? 1.32, g.dist ?? 4.9]; const D = g.driving, sp = Math.abs(g.speed); this.mode = damp(this.mode, D ? 1 : 0, 3.6, dt); const m = smooth(this.mode);
    // alinha-se sozinha atrás do carro quando o jogador não mexe na câmera
    if (D && this.idle > 0.9 && sp > 1.2) { this.yaw = dampAngle(this.yaw, g.yaw + (g.reverse ? Math.PI : 0), 1.3 + sp * 0.07, dt); this.pitch = damp(this.pitch, 0.13, 1.6, dt); } else if (!D && this.idle > 1.6 && sp > 0.8) this.yaw = wrap(this.yaw + Math.sin(wrap(g.yaw - this.yaw)) * 0.42 * dt); // só acompanha curvas: vindo na direção da câmera, ela fica parada
    const h = lerp(g.crouch ? 1.12 : 1.56, this.car[0]!, m), want = lerp(g.run && sp > 3 ? 3.05 : 2.45, this.car[1]! + Math.min(0.9, sp * 0.03), m), fov = lerp(g.run && sp > 3 ? 53 : 48, 55 + 13 * smooth(sp / 42), m); const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), cp = Math.cos(this.pitch), sy = Math.sin(this.pitch);
    const p = new Vector3(g.pos.x, g.pos.y + h, g.pos.z); if (this.first) { this.pivot.copy(p); this.dist = want; this.first = false; } const k = lerp(13, 20, m); this.pivot.x = damp(this.pivot.x, p.x, k, dt); this.pivot.z = damp(this.pivot.z, p.z, k, dt); this.pivot.y = damp(this.pivot.y, p.y, 8, dt);
    this.side = damp(this.side, lerp(-0.46, 0, m), 5, dt); this.dist = damp(this.dist, want, 4, dt); const rx = fz, rz = -fx; // direita da câmera = -(fz,-fx)
    let sx = this.pivot.x + rx * this.side, sz = this.pivot.z + rz * this.side; const a = this.physics.sweep(this.pivot, { x: sx, y: this.pivot.y, z: sz }, 0.16, GROUP.camera, g.body), room = Math.max(0, a - (a < 0.999 ? 0.2 / Math.max(0.2, Math.abs(this.side)) : 0)); this.shoulder = room < this.shoulder ? room : damp(this.shoulder, room, 3, dt); sx = lerp(this.pivot.x, sx, this.shoulder); sz = lerp(this.pivot.z, sz, this.shoulder);
    const from = { x: sx, y: this.pivot.y, z: sz }, to = { x: sx - fx * cp * this.dist, y: Math.max(g.pos.y + 0.22, this.pivot.y + sy * this.dist + lerp(0, 0.3, m)), z: sz - fz * cp * this.dist }; const hit = this.physics.sweep(from, to, 0.2, GROUP.camera, g.body); this.free = hit < this.free ? hit : damp(this.free, hit, 3.2, dt);
    this.shake = Math.max(damp(this.shake, 0, 5, dt), this.reduceMotion ? 0 : g.shake); const c = this.cam, q = this.free, br = this.reduceMotion ? 0 : (1 - m) * 0.006; c.position.set(lerp(from.x, to.x, q), lerp(from.y, to.y, q) + Math.sin(this.t * 1.1) * br, lerp(from.z, to.z, q)); const j = this.shake * 0.05; if (j > 0.0005) { c.position.x += Math.sin(this.t * 61) * j; c.position.y += Math.sin(this.t * 73) * j; }
    { const d = Math.hypot(c.position.x - g.pos.x, c.position.z - g.pos.z, Math.max(0, c.position.y - g.pos.y - 1.85)); this.body = lerp(smooth((d - 0.55) / 0.4), 1, m); } c.lookAt(c.position.x + fx * cp * 10, c.position.y - sy * 10 + lerp(0, 0.25, m), c.position.z + fz * cp * 10); if (Math.abs(c.fov - fov) > 0.02) { c.fov = damp(c.fov, fov, 3.5, dt); c.updateProjectionMatrix(); }
  }
  /** Plano de abertura do menu: câmera baixa, andando devagar pela calçada. */
  title(t: number, still: boolean): void { const k = still ? 0.3 : (Math.sin(t * 0.045) + 1) / 2; this.cam.position.set(lerp(-39.6, -37.6, k), 1.15, lerp(-12.4, -10.6, k)); this.cam.lookAt(-37.2, 1.75, 6); if (this.cam.fov !== 38) { this.cam.fov = 38; this.cam.updateProjectionMatrix(); } }
  /** Volta devagar em torno do veículo na oficina, deslocada para o lado que o painel deixa livre. */
  orbit(dt: number, at: { x: number; y: number; z: number }, size: number, turn: number, shift: number, body?: RAPIERNS.RigidBody): void { this.t += dt; const c = this.cam, d = 2.4 + size * 1.55, y = at.y + 0.55 + size * 0.24, to = { x: at.x + Math.sin(turn) * d, y: y + size * 0.13, z: at.z + Math.cos(turn) * d }, k = this.physics.sweep({ x: at.x, y, z: at.z }, to, 0.25, GROUP.camera, body), q = damp(this.free, k, 3, dt); this.free = Math.min(q, k); c.position.set(lerp(at.x, to.x, this.free), lerp(y, to.y, this.free), lerp(at.z, to.z, this.free)); if (c.fov !== 42) { c.fov = 42; c.updateProjectionMatrix(); } c.lookAt(at.x, at.y + size * 0.16, at.z); c.rotateY(shift); }
  resize(w: number, h: number): void { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
}
