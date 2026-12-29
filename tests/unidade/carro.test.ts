import { beforeAll, describe, expect, it } from 'vitest';
import { Physics } from '../../src/physics/physics';
import { NO_INPUT, Vehicle, torqueAt, type DriveInput, type VehicleSpec } from '../../src/vehicles/vehicle';
import data from '../../content/veiculos/calder-norte.json';
const spec = data as VehicleSpec, dt = 1 / 60;
async function rig(load = 0) {
  const p = await Physics.create(); p.box({ x: 0, y: -0.5, z: 0, hx: 900, hy: 0.5, hz: 900, friction: 1 }); const v = new Vehicle(spec, p, [0, 0.9, 0], 0); v.setLoad(load);
  const run = (s: number, i: Partial<DriveInput>, each?: () => boolean | void) => { let t = 0; for (; t < s; t += dt) { v.step({ ...NO_INPUT, ...i }, dt); p.step(); if (each?.()) break; } return t; };
  run(1.5, {}); return { p, v, run };
}
const accel = async (load: number) => { const r = await rig(load); return { ...r, t: r.run(30, { throttle: 1 }, () => r.v.speed >= 27.78) }; };
const brake = async (load: number) => { const r = await rig(load); r.run(30, { throttle: 1 }, () => r.v.speed >= 22.2); const z = r.v.body.translation().z; r.run(15, { brake: 1 }, () => r.v.speed < 0.3); return r.v.body.translation().z - z; };

describe('Calder Norte', () => {
  let empty: number, full: number;
  beforeAll(async () => { empty = (await accel(0)).t; full = (await accel(500)).t; });
  it('fica parado e apoiado nas quatro rodas', async () => { const { v, run } = await rig(); const a = v.body.translation(); run(3, {}); const b = v.body.translation(); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.03); expect([0, 1, 2, 3].every((i) => v.controller.wheelIsInContact(i))).toBe(true); });
  it('chega a 100 km/h em tempo de sedã comum', () => { console.log('0-100 vazio', empty.toFixed(1), 's; com 500 kg', full.toFixed(1), 's'); expect(empty).toBeGreaterThan(6); expect(empty).toBeLessThan(11); });
  it('carregado acelera pior', () => expect(full).toBeGreaterThan(empty * 1.12));
  it('carregado precisa de mais rua para frear', async () => { const a = await brake(0), b = await brake(500); console.log('80-0 vazio', a.toFixed(1), 'm; com 500 kg', b.toFixed(1), 'm'); expect(a).toBeGreaterThan(18); expect(a).toBeLessThan(42); expect(b).toBeGreaterThan(a * 1.05); });
  it('não capota em curva forte a 70 km/h', async () => { const { v, run } = await rig(); run(20, { throttle: 1 }, () => v.speed >= 19.5); run(4, { steer: 1, throttle: 0.4 }); expect(v.upright()).toBe(true); });
  it('vira para o lado pedido', async () => { const { v, run } = await rig(); run(2, { throttle: 0.6 }); run(1.5, { steer: 1, throttle: 0.3 }); expect(v.yaw).toBeGreaterThan(0.2); });
  it('freio de mão solta a traseira', async () => { const turn = async (h: boolean) => { const { v, run } = await rig(); run(20, { throttle: 1 }, () => v.speed >= 15); let m = 0; run(1.1, { steer: 1, handbrake: h }, () => { m = Math.max(m, v.slip); }); return Math.abs(v.yaw); }; expect(await turn(true)).toBeGreaterThan((await turn(false)) * 1.15); });
  it('dá ré depois de parar', async () => { const { v, run } = await rig(); run(2, { throttle: 1 }); run(6, { brake: 1 }); expect(v.speed).toBeLessThan(-2); expect(v.speed).toBeGreaterThan(-12); });
  it('troca marchas sozinho', async () => { const { v, run } = await rig(); run(9, { throttle: 1 }); expect(v.gear).toBeGreaterThan(2); });
  it('torque cai no limite de giro', () => { expect(torqueAt(spec, 3200)).toBeGreaterThan(torqueAt(spec, 6100)); expect(torqueAt(spec, 6400)).toBe(0); });
});
