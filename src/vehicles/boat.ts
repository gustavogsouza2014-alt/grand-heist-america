import { approach, clamp } from '../core/math';
import { forward, Vehicle, type DriveInput } from './vehicle';

/** Números que só a lancha tem. */
export interface Hull { /** Empuxo máximo (N). */ thrust: number; /** Velocidade máxima sem carga (m/s). */ top: number; /** Quanto o casco afunda parado (m). */ draft: number; /** Pontos de flutuação [x, z]. */ floats: [number, number][]; prop: [number, number, number]; /** Eixo em que o motor gira. */ pivot: [number, number, number] }
/** Onda pequena, igual para todos: só balança o casco. */
export const swell = (x: number, z: number, t: number): number => 0.035 * Math.sin(x * 0.35 + t * 1.1) + 0.03 * Math.sin(z * 0.28 - t * 0.9);
/** Lancha: flutua por pontos, empurra pela popa, demora a parar e escorrega de lado nas curvas. */
export class Boat extends Vehicle {
  private t = 0; /** Fora da área navegável. */ astray = false; /** 0 parada, 1 planando. */ plane = 0; /** Altura da água e limites, dados pelo mundo. */ level = 0; sea: { x0: number; x1: number; z0: number; z1: number } | null = null;
  override step(input: DriveInput, dt: number): void {
    const s = this.spec, h = s.hull!, b = this.body, q = b.rotation(), p = b.translation(), v = b.linvel(), w = b.angvel(), M = this.mass, f = forward(q), l = { x: f.z, z: -f.x }, u = v.x * f.x + v.z * f.z, lat = v.x * l.x + v.z * l.z, au = Math.abs(u); this.speed = u; this.t += dt; const parked = input.handbrake;
    this.steer = approach(this.steer, clamp(input.steer, -1, 1) * s.steer.max, (Math.abs(input.steer) < 0.02 ? s.steer.return : s.steer.rate) * dt);
    // acelerador à frente; freio reverte o hélice e, parada, dá ré
    if (this.gear > 0 && u < 0.6 && input.brake > 0.05 && input.throttle < 0.05) this.gear = -1; else if (this.gear < 0 && (input.throttle > 0.05 || (input.brake < 0.05 && u > -0.3))) this.gear = 1;
    const drive = this.gear < 0 ? input.brake : input.throttle, astern = this.gear > 0 ? input.brake : 0; this.throttle = Math.max(drive, astern); this.braking = false;
    const E = s.engine, want = E.idleRpm + (E.maxRpm - E.idleRpm) * Math.min(1, 0.62 * this.throttle + 0.38 * this.throttle * Math.min(1, au / h.top)); this.rpm += (want - this.rpm) * Math.min(1, dt * 4.5); const spool = clamp((this.rpm - E.idleRpm) / (E.maxRpm - E.idleRpm) / 0.62, 0, 1);
    // flutuação: cada ponto empurra conforme afunda. A carga faz a lancha assentar de verdade
    const n = h.floats.length, k = (s.mass * 9.81) / (n * h.draft), keel = s.mount - h.draft, r = this.rows(q); let wet = 0;
    for (const [x, z] of h.floats) { const X = p.x + r[0]! * x + r[1]! * keel + r[2]! * z, Y = p.y + r[3]! * x + r[4]! * keel + r[5]! * z, Z = p.z + r[6]! * x + r[7]! * keel + r[8]! * z, d = this.level + swell(X, Z, this.t) - Y; if (d <= 0) continue; wet++; const at = { x: X, y: Y, z: Z }, vy = b.velocityAtPoint(at).y; b.applyImpulseAtPoint({ x: 0, y: (k * Math.min(d, 1.1) - ((M / n) * 5.2) * vy) * dt, z: 0 }, at, true); }
    this.airborne = !wet; const on = wet / n; this.plane += (clamp((au - 5) / 8, 0, 1) - this.plane) * Math.min(1, dt * 2);
    // empuxo e arrasto: há um morro a vencer antes de planar
    const heavy = (M / s.mass) ** 1.4, C = 1 - 1 / 1.7, push = (h.thrust * spool * (this.gear < 0 ? -0.35 * drive : drive - 0.55 * astern) * (1 - clamp(u / (h.top * 1.7), -0.3, 1))) * on, drag = (h.thrust * C * (u / h.top) ** 2 + h.thrust * 0.13 * Math.exp(-(((au - 5.5) / 2.2) ** 2)) + M * (0.035 * Math.min(1, au) + 0.75 * (1 - spool) * Math.min(1, au / 5))) * heavy * Math.sign(u) * on, hold = parked ? M * 1.6 * clamp(u, -2, 2) : 0, F = push - drag - hold, S = -M * lat * (parked ? 1.6 : 1.15) * on; b.applyImpulse({ x: (f.x * F + l.x * S) * dt, y: M * 9.81 * 0.42 * this.plane * on * dt, z: (f.z * F + l.z * S) * dt }, true);
    // direção: sem motor nem velocidade, o leme não faz quase nada
    const [a, , c] = s.halfExtents as [number, number, number], Iy = (M / 3) * (a * a + c * c), turn = (this.steer / s.steer.max) * Math.sign(u || 1) * Math.min(0.085 * au + 0.34 * Math.abs(drive) * spool, 0.72, 7 / Math.max(1, au)), yaw = Iy * (turn - w.y) * 2.6 * on, sx = h.floats.reduce((t, [x]) => t + x * x, 0), zc = h.floats.reduce((t, [, z]) => t + z, 0) / n, sz = h.floats.reduce((t, [, z]) => t + (z - zc) ** 2, 0);
    // deita para dentro da curva e levanta a proa antes de planar
    const bank = clamp((u * w.y) / 9.81, -1, 1) * 0.2 * k * sx + (w.x * f.x + w.z * f.z) * Iy * 0.55, trim = (0.085 * Math.exp(-(((u - 6) / 3.4) ** 2)) * clamp(push / h.thrust + 0.35, 0, 1) + 0.03 * this.plane) * k * sz; b.applyTorqueImpulse({ x: (-f.x * bank - l.x * trim) * dt, y: yaw * dt, z: (-f.z * bank - l.z * trim) * dt }, true);
    // corrente na borda do mapa
    const e = this.sea; if (e) { const ox = p.x < e.x0 ? e.x0 - p.x : p.x > e.x1 ? e.x1 - p.x : 0, oz = p.z < e.z0 ? e.z0 - p.z : p.z > e.z1 ? e.z1 - p.z : 0; this.astray = ox !== 0 || oz !== 0; if (this.astray) b.applyImpulse({ x: M * clamp(ox * 0.12, -7, 7) * dt, y: 0, z: M * clamp(oz * 0.12, -7, 7) * dt }, true); }
    this.spin[0] = (this.spin[0]! + (this.rpm - (this.throttle > 0.02 ? 0 : E.idleRpm)) * 0.021 * this.gear * dt) % (Math.PI * 2); this.jolt();
  }
  private rows(q: { x: number; y: number; z: number; w: number }): number[] { const { x, y, z, w } = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; }
}
