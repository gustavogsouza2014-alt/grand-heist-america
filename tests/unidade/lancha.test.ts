import { describe, expect, it } from 'vitest';
import { Physics } from '../../src/physics/physics';
import { Boat } from '../../src/vehicles/boat';
import { modelY, NO_INPUT, type DriveInput, type VehicleSpec } from '../../src/vehicles/vehicle';
import marisk from '../../content/veiculos/marisk-24.json';
import { moorings, waterSolids } from '../../src/world/channel';
import { grids } from '../../src/world/atlas';
import { WATER_Y } from '../../src/world/grid';
import { shoreSolids } from '../../src/world/ground';
import { DECK } from '../../src/world/harbor';

const dt = 1 / 60, S = marisk as unknown as VehicleSpec;
async function rig(at: [number, number, number] = [0, 0, 0], world = false, load = 0) {
  const p = await Physics.create(); if (world) { for (const g of grids) for (const s of shoreSolids(g)) p.box(s); for (const s of waterSolids()) p.box(s); }
  const lv = world ? WATER_Y : 0, v = new Boat(S, p, [at[0], lv - modelY(S), at[1]], at[2]); v.level = lv; v.setLoad(load);
  const run = (s: number, i: Partial<DriveInput>, each?: () => boolean | void) => { let t = 0; for (; t < s; t += dt) { v.step({ ...NO_INPUT, ...i }, dt); p.step(); v.after(); if (each?.()) break; } return t; }; run(3, {}); return { p, v, run };
}
describe('lancha', () => {
  it('flutua na linha certa, parada e de pé; com carga, afunda mais', async () => {
    const a = await rig(), b = await rig([0, 0, 0], false, 250), y = a.v.body.translation().y + modelY(S), y2 = b.v.body.translation().y + modelY(S); console.log({ y, y2 });
    expect(Math.abs(y)).toBeLessThan(0.12); expect(y - y2).toBeGreaterThan(0.02); expect(a.v.upright()).toBe(true); a.run(10, { handbrake: true }); expect(a.v.body.translation().x).toBeCloseTo(0, 0);
  });
  it('acelera até planar, faz curva sem virar, para sem freio de roda e anda de ré', async () => {
    const { v, run } = await rig(), t = run(60, { throttle: 1 }, () => v.speed > 15); run(40, { throttle: 1 }); const top = v.speed * 3.6; let lean = 1, w = 0; run(8, { throttle: 1, steer: 1 }, () => { const q = v.body.rotation(); lean = Math.min(lean, 1 - 2 * (q.x * q.x + q.z * q.z)); w = Math.max(w, Math.abs(v.body.angvel().y)); }); const z = v.body.translation(), stop = run(30, { brake: 1 }, () => v.speed < 0.5), e = v.body.translation(), d = Math.hypot(e.x - z.x, e.z - z.z); run(6, { brake: 1 }); console.log({ t, top, tilt: Math.acos(lean) * 57.3, w, stop, d, back: v.speed });
    expect(t).toBeLessThan(14); expect(top).toBeGreaterThan(68); expect(top).toBeLessThan(90); expect(Math.acos(lean) * 57.3).toBeLessThan(30); expect(w).toBeGreaterThan(0.25); expect(d).toBeGreaterThan(8); expect(d).toBeLessThan(70); expect(v.speed).toBeLessThan(-0.8);
  });
  it('nenhuma velocidade vira a lancha', async () => { for (const load of [0, 250]) for (const g of [0.3, 0.6, 1]) { const { v, run } = await rig([0, 0, 0], false, load); run(15, { throttle: g }); let m = 1; for (const st of [1, -1, 1]) run(5, { throttle: g, steer: st }, () => { const q = v.body.rotation(); m = Math.min(m, 1 - 2 * (q.x * q.x + q.z * q.z)); }); expect(Math.acos(m) * 57.3, `${load} ${g}`).toBeLessThan(32); } });
  it('vira para o lado do volante', async () => { const { v, run } = await rig(); run(6, { throttle: 1 }); run(3, { throttle: 1, steer: 1 }); expect(v.body.angvel().y).toBeGreaterThan(0.1); });
  it('em cada cais há água livre, piso para o pé e saída para o rio', async () => {
    expect(moorings.length).toBeGreaterThanOrEqual(4);
    for (const m of moorings) { const { p, v, run } = await rig([m.x, m.z, m.yaw], true), a = v.body.translation(); expect(Math.hypot(a.x - m.x, a.z - m.z), m.name).toBeLessThan(0.6); expect(v.upright(), m.name).toBe(true); const s = Math.sign(Math.sin(m.yaw)); expect(p.groundAt(m.x, m.z - s * 2.6, DECK + 1, 2)!, m.name).toBeCloseTo(DECK, 1); run(12, { throttle: 1 }); const b = v.body.translation(); expect(Math.hypot(b.x - m.x, b.z - m.z), m.name).toBeGreaterThan(60); }
  });
  it('não atravessa a orla', async () => { const m = moorings[0]!, { v, run } = await rig([m.x - 60, m.z + 60, Math.PI / 2], true); run(12, { throttle: 1 }); expect(v.body.translation().x).toBeLessThan(grids[0]!.shore.x0); expect(v.upright()).toBe(true); });
});
