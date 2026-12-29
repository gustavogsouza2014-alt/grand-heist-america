import { clamp, wrap } from '../core/math';
import type { DriveInput } from '../vehicles/vehicle';
/** Volta padrão pelo quarteirão, sempre igual. Serve ao teste de desempenho e aos testes automáticos. */
export const LOOP: readonly (readonly [number, number])[] = [[-39.4, -14], [-39.9, -26], [-41.8, -36], [-41.8, -44], [-38.6, -51.6], [-31, -54.6], [18, -54.6], [31, -54.8], [37, -53.4], [39.4, -47], [38.9, -34], [38.9, 34], [39.4, 47], [37, 53.4], [30, 54.8], [18, 54.9], [-20, 54.9], [-31, 54.8], [-37.4, 53.2], [-39.8, 46], [-39.6, 34], [-39.4, 8]];
export class Autopilot {
  i = 0; laps = 0; constructor(private readonly cruise = 10.5) {}
  start(x: number, z: number): void { let d = 1e9; LOOP.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; this.i = i; } }); }
  drive(x: number, z: number, yaw: number, speed: number): DriveInput {
    let p = LOOP[this.i]!; if (Math.hypot(p[0] - x, p[1] - z) < 5.2) { this.i = (this.i + 1) % LOOP.length; if (this.i === 0) this.laps++; p = LOOP[this.i]!; } const n = LOOP[(this.i + 1) % LOOP.length]!, a = wrap(Math.atan2(p[0] - x, p[1] - z) - yaw), bend = Math.abs(wrap(Math.atan2(n[0] - p[0], n[1] - p[1]) - Math.atan2(p[0] - x, p[1] - z))), near = Math.hypot(p[0] - x, p[1] - z), want = this.cruise * clamp(1 - Math.abs(a) * 0.7 - (near < 16 ? bend * 0.45 : 0), 0.42, 1);
    return { throttle: clamp((want - speed) * 0.5, 0, 0.9), brake: clamp((speed - want - 1) * 0.3, 0, 0.7), steer: clamp(a * 2.1, -1, 1), handbrake: false };
  }
}
