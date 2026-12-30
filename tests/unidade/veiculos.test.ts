import { beforeAll, describe, expect, it } from 'vitest';
import { Physics } from '../../src/physics/physics';
import { modelY, NO_INPUT, Vehicle, type DriveInput, type VehicleSpec } from '../../src/vehicles/vehicle';
import norte from '../../content/veiculos/calder-norte.json';
import vanta from '../../content/veiculos/tamsin-vanta.json';
import omner from '../../content/veiculos/brack-omner.json';
import ferrel from '../../content/veiculos/tamsin-ferrel.json';
import selm from '../../content/veiculos/orvane-selm.json';
import kestra from '../../content/veiculos/orvane-kestra.json';
import bastio from '../../content/veiculos/calder-bastio.json';
import ridgel from '../../content/veiculos/brack-ridgel.json';
import dolven from '../../content/veiculos/brack-dolven.json';
import patrulha from '../../content/veiculos/calder-patrulha.json';
import cobre from '../../content/veiculos/tamsin-cobre.json';

const dt = 1 / 60, specs = { norte, vanta, omner, ferrel, selm, kestra, bastio, ridgel, dolven, patrulha, cobre } as unknown as Record<string, VehicleSpec>;
async function rig(s: VehicleSpec, load = 0) {
  const p = await Physics.create(); p.box({ x: 0, y: -0.5, z: 0, hx: 9000, hy: 0.5, hz: 9000, friction: 1 }); const v = new Vehicle(s, p, [0, -modelY(s) + 0.05, 0], 0); v.setLoad(load);
  const run = (t1: number, i: Partial<DriveInput>, each?: () => boolean | void) => { let t = 0; for (; t < t1; t += dt) { v.step({ ...NO_INPUT, ...i }, dt); p.step(); v.after(); if (each?.()) break; } return t; }; run(2, {}); return { p, v, run };
}
const tilt = (v: Vehicle): number => { const q = v.body.rotation(); return Math.acos(Math.min(1, 1 - 2 * (q.x * q.x + q.z * q.z))) * 57.3; };
interface Sheet { rest: number; still: number; to80: number; stop: number; top: number; radius: number; g: number; tilt: number; upright: boolean; hand: number; free: number }
async function measure(s: VehicleSpec, load = 0): Promise<Sheet> {
  const a = await rig(s, load), y0 = a.v.body.translation().y + modelY(s), x0 = a.v.body.translation(); a.run(2, {}); const x1 = a.v.body.translation(), still = Math.hypot(x1.x - x0.x, x1.z - x0.z); const to80 = a.run(60, { throttle: 1 }, () => a.v.speed >= 22.2), z = a.v.body.translation().z; a.run(20, { brake: 1 }, () => a.v.speed < 0.3); const stop = a.v.body.translation().z - z;
  const t = await rig(s, load); t.run(70, { throttle: 1 }); const top = t.v.speed * 3.6;
  // curva em círculo a uns 50 km/h, com o volante todo virado
  const c = await rig(s, load); c.run(40, { throttle: 1 }, () => c.v.speed >= 13.9); let w = 0, sp = 0, n = 0, lean = 0; c.run(5, { steer: 1, throttle: 0.5 }, () => { lean = Math.max(lean, tilt(c.v)); if (++n > 90) { w += Math.abs(c.v.body.angvel().y); const l = c.v.body.linvel(); sp += Math.hypot(l.x, l.z); } }); const k = n - 90, W = w / k, S = sp / k;
  const spin = async (h: boolean): Promise<number> => { const r = await rig(s, load); r.run(40, { throttle: 1 }, () => r.v.speed >= 15); let y = 0; r.run(1.2, { steer: 1, handbrake: h }, () => { y += r.v.body.angvel().y * dt; }); return Math.abs(y); };
  return { rest: y0, still, to80, stop, top, radius: S / W, g: (S * W) / 9.81, tilt: lean, upright: c.v.upright(), hand: await spin(true), free: await spin(false) };
}
describe('cada veículo tem o seu jeito', () => {
  const R: Record<string, Sheet> = {};
  beforeAll(async () => { await Promise.all([...Object.entries(specs).map(async ([k, s]) => { R[k] = await measure(s); }), measure(specs.omner!, 3000).then((r) => { R.cheio = r; }), measure(specs.ridgel!, 900).then((r) => { R.ridgelCheia = r; })]); console.table(Object.fromEntries(Object.entries(R).map(([k, r]) => [k, Object.fromEntries(Object.entries(r).map(([a, b]) => [a, typeof b === 'number' ? Number(b.toFixed(2)) : b]))]))); });
  it('todos param em pé e na altura certa', () => { for (const [k, r] of Object.entries(R)) { if (!k.startsWith('chei') && !k.endsWith('Cheia')) expect(Math.abs(r.rest), k).toBeLessThan(0.03); expect(r.still, k).toBeLessThan(0.05); expect(r.upright, k).toBe(true); } });
  it('o esportivo anda mais e segura mais que o sedã', () => { expect(R.vanta!.to80).toBeLessThan(R.norte!.to80 * 0.65); expect(R.vanta!.g).toBeGreaterThan(R.norte!.g * 1.15); expect(R.vanta!.stop).toBeLessThan(R.norte!.stop * 0.85); expect(R.vanta!.top).toBeGreaterThan(R.norte!.top * 1.15); });
  it('o caminhão é lento, inclina e precisa de rua; carregado, mais ainda', () => { expect(R.omner!.to80).toBeGreaterThan(R.norte!.to80 * 2); expect(R.omner!.tilt).toBeGreaterThan(R.norte!.tilt); expect(R.omner!.stop).toBeGreaterThan(R.norte!.stop * 1.1); expect(R.cheio!.to80).toBeGreaterThan(R.omner!.to80 * 1.25); expect(R.cheio!.stop).toBeGreaterThan(R.omner!.stop * 1.05); expect(R.cheio!.rest).toBeLessThan(R.omner!.rest - 0.03); expect(R.omner!.top).toBeLessThan(135); });
  it('a moto acelera forte e deita na curva', async () => { expect(R.ferrel!.to80).toBeLessThan(R.norte!.to80 * 0.7); const { v, run } = await rig(specs.ferrel!); run(20, { throttle: 1 }, () => v.speed >= 12); run(2, { steer: 0.6, throttle: 0.3 }); expect(v.lean).toBeGreaterThan(0.2); expect(tilt(v)).toBeLessThan(10); });
  it('sedã de luxo macio, esportivo compacto ágil, SUV pesado e picape que muda com a carga', () => {
    expect(R.selm!.tilt).toBeGreaterThan(R.norte!.tilt * 1.5); expect(R.selm!.to80).toBeGreaterThan(R.norte!.to80); expect(R.kestra!.to80).toBeLessThan(R.norte!.to80 * 0.75); expect(R.kestra!.radius).toBeLessThan(R.vanta!.radius * 0.7); expect(R.kestra!.top).toBeLessThan(R.vanta!.top * 0.92); expect(R.bastio!.to80).toBeGreaterThan(R.norte!.to80 * 1.2); expect(R.bastio!.stop).toBeGreaterThan(R.norte!.stop * 1.1); expect(R.bastio!.tilt).toBeGreaterThan(R.norte!.tilt * 1.8);
    expect(R.ridgel!.hand).toBeGreaterThan(R.bastio!.hand * 1.1); expect(R.ridgelCheia!.to80).toBeGreaterThan(R.ridgel!.to80 * 1.25); expect(R.ridgelCheia!.stop).toBeGreaterThan(R.ridgel!.stop * 1.15); expect(R.ridgelCheia!.rest).toBeLessThan(R.ridgel!.rest - 0.02);
  });
  it('van alta e lenta, viatura mais forte que o sedã e moto esportiva arisca', () => {
    expect(R.dolven!.to80).toBeGreaterThan(R.norte!.to80 * 1.7); expect(R.dolven!.to80).toBeLessThan(R.omner!.to80 * 0.7); expect(R.dolven!.tilt).toBeGreaterThan(R.norte!.tilt * 1.4); expect(R.dolven!.top).toBeLessThan(155); expect(R.patrulha!.to80).toBeLessThan(R.norte!.to80 * 0.9); expect(R.patrulha!.stop).toBeLessThan(R.norte!.stop * 0.95); expect(R.patrulha!.g).toBeGreaterThan(R.norte!.g * 1.05); expect(R.cobre!.to80).toBeLessThan(R.ferrel!.to80 * 0.9); expect(R.cobre!.top).toBeGreaterThan(R.ferrel!.top * 1.1);
  });
  it('o freio de mão solta a traseira de todos', () => { for (const k of ['norte', 'vanta', 'ferrel', 'selm', 'kestra', 'bastio', 'ridgel', 'dolven', 'patrulha', 'cobre']) expect(R[k]!.hand, k).toBeGreaterThan(R[k]!.free * 1.1); });
  it('uma batida diz onde pegou', async () => { for (const [k, s] of Object.entries(specs)) { const { v, run, p } = await rig(s); p.box({ x: 0, y: 2, z: 60, hx: 20, hy: 3, hz: 1 }); run(30, { throttle: 1 }, () => !!v.blow); expect(v.blow, k).not.toBeNull(); expect(v.blow!.dir[2], k).toBeLessThan(-0.7); expect(v.blow!.points[0]![2], k).toBeGreaterThan(s.size.front * 0.75); expect(v.blow!.dv, k).toBeGreaterThan(3); } });
  it('moto: virar o guidão em qualquer velocidade faz curva de verdade, sem rodar nem tombar', async () => {
    for (const s of [ferrel, cobre] as unknown as VehicleSpec[]) for (const v0 of [9, 15, 25, 36]) for (const hold of [0.3, 1, 3]) {
      const { v, run } = await rig(s); run(40, { throttle: 1 }, () => v.speed >= v0); let slide = 0, lean = 0, g = 0; const look = (): void => { const l = v.body.linvel(), sp = Math.hypot(l.x, l.z); lean = Math.max(lean, tilt(v)); g = Math.max(g, (sp * Math.abs(v.body.angvel().y)) / 9.81); if (sp < 4) return; const a = Math.atan2(l.x, l.z) - v.yaw; slide = Math.max(slide, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 57.3); };
      run(hold, { steer: 1 }, look); run(0.35, {}, look); run(hold, { steer: -1 }, look); run(1, {}, look); expect(slide, `${s.name} a ${v0} m/s por ${hold} s`).toBeLessThan(15); expect(lean).toBeLessThan(20); if (hold >= 1) expect(g, `${s.name} a ${v0} m/s: curva`).toBeGreaterThan(0.4);
    }
  });
});
