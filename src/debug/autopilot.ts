import { lanePath, type Point } from '../world/route';
import { clamp, wrap } from '../core/math';
import type { DriveInput } from '../vehicles/vehicle';
/** Volta padrão pelo quarteirão, sempre igual. Serve ao teste de desempenho e aos testes automáticos. */
export const LOOP: readonly (readonly [number, number])[] = [[-39.4, -14], [-39.9, -26], [-41.8, -36], [-41.8, -44], [-38.6, -51.6], [-31, -54.6], [18, -54.6], [31, -54.8], [37, -53.4], [39.4, -47], [38.9, -34], [38.9, 34], [39.4, 47], [37, 53.4], [30, 54.8], [18, 54.9], [-20, 54.9], [-31, 54.8], [-37.4, 53.2], [-39.8, 46], [-39.6, 34], [-39.4, 8]];
/** Desvia da obra que ocupa a faixa da direita perto de Corliss. */
const dodge = (l: Point[]): Point[] => l.map(([x, z]) => (Math.abs(x + 39.4) < 0.6 && z > -58 && z < -16 ? [z > -54 && z < -26 ? -42.8 : -41, z] : [x, z]));
/** Passeio do teste de desempenho: Centro, borda do parque e volta por Dunmore, cruzando bastante cidade nova. */
/** Cruzamentos da volta padrão. */
export const TOUR_NODES: readonly (readonly [number, number])[] = [[4, 9], [4, 8], [4, 7], [4, 6], [5, 6], [6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [5, 10], [4, 10], [4, 9], [4, 8]];
export const TOUR: readonly Point[] = dodge(lanePath(TOUR_NODES as [number, number][])).filter((p, i) => i > 6 || p[1] < -16);
/** Contorna a ilha e cruza os três distritos. Só para os testes. */
export const GRAND: readonly Point[] = dodge(lanePath([[4, 9], [4, 8], [4, 7], [4, 6], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0], [0, 0], ...Array.from({ length: 17 }, (_, j) => [0, j + 1] as [number, number]), ...Array.from({ length: 9 }, (_, i) => [i + 1, 17] as [number, number]), ...Array.from({ length: 11 }, (_, j) => [9, 16 - j] as [number, number]), [8, 6], [7, 6], [7, 7], [7, 8], [7, 9], [7, 10], [7, 11], [7, 12], [7, 13], [7, 14], [6, 14], [5, 14], [4, 14], [4, 13], [4, 12], [4, 11], [4, 10], [4, 9], [4, 8]])).filter((p, i) => i > 6 || p[1] < -16);
export class Autopilot {
  i = 0; laps = 0; private path: readonly (readonly [number, number])[] = LOOP; private cap: number[] | null = null; constructor(private cruise = 10.5) {}
  /** Troca o caminho. Nas curvas do caminho novo ele freia antes. */
  follow(path: readonly (readonly [number, number])[], cruise: number): void { this.path = path; this.cruise = cruise; this.i = this.laps = 0; this.cap = path === LOOP ? null : path.map((p, i) => { const a = path[i - 1], b = path[i + 1]; if (!a || !b) return cruise; const t = Math.abs(wrap(Math.atan2(b[0] - p[0], b[1] - p[1]) - Math.atan2(p[0] - a[0], p[1] - a[1]))); return t > 0.12 ? 6.2 : cruise; }); }
  drive(x: number, z: number, yaw: number, speed: number): DriveInput {
    const L = this.path; let p = L[this.i]!; if (Math.hypot(p[0] - x, p[1] - z) < 5.2) { this.i = (this.i + 1) % L.length; if (this.i === 0) this.laps++; p = L[this.i]!; } const n = L[(this.i + 1) % L.length]!, a = wrap(Math.atan2(p[0] - x, p[1] - z) - yaw), bend = Math.abs(wrap(Math.atan2(n[0] - p[0], n[1] - p[1]) - Math.atan2(p[0] - x, p[1] - z))), near = Math.hypot(p[0] - x, p[1] - z); let want = this.cruise * clamp(1 - Math.abs(a) * 0.7 - (!this.cap && near < 16 ? bend * 0.45 : 0), 0.42, 1);
    if (this.cap) { let d = near; for (let k = this.i; k < L.length && d < 70; k++) { want = Math.min(want, Math.sqrt(this.cap[k]! ** 2 + 2 * 3.4 * Math.max(0, d - 3))); const q = L[k + 1]; if (q) d += Math.hypot(q[0] - L[k]![0], q[1] - L[k]![1]); } }
    return { throttle: clamp((want - speed) * 0.5, 0, 0.9), brake: clamp((speed - want - (this.cap ? 0.4 : 1)) * 0.3, 0, 0.7), steer: clamp(a * 2.1, -1, 1), handbrake: false };
  }
}
