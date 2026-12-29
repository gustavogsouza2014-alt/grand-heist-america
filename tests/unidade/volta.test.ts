import { describe, expect, it } from 'vitest';
import spec from '../../content/veiculos/calder-norte.json';
import { Autopilot } from '../../src/debug/autopilot';
import { Physics } from '../../src/physics/physics';
import { Vehicle } from '../../src/vehicles/vehicle';
import { onRoad } from '../../src/world/atlas';
import { blockAt, blocks, HOME } from '../../src/world/city';
import { furniture } from '../../src/world/furniture';
import { homePosts, solids } from '../../src/world/ground';
import { layout } from '../../src/world/layout';
import { stick } from '../../src/input/input';

const home = furniture(blockAt(HOME.i, HOME.j)!), around = blocks.filter((q) => Math.abs(q.x0) < 200 && Math.abs(q.z0) < 200), info = { posts: [...homePosts(), ...around.flatMap((b) => { const f = furniture(b); return [...f.lamps, ...f.signals, ...f.trees].map((s) => ({ x: s.x, z: s.z, r: 0.17, h: 5 })); })], solids: around.flatMap(solids) };
const inLot = (x: number, z: number): boolean => layout.lots.some((l) => x > l.x[0]! && x < l.x[1]! && z > l.z[0]! && z < l.z[1]!);
describe('quarteirão', () => {
  it('ninguém começa dentro de prédio e o carro começa na rua', () => { const s = layout.start; expect(inLot(s.marcus[0], s.marcus[2])).toBe(false); expect(onRoad(s.marcus[0], s.marcus[2])).toBe(false); expect(onRoad(s.car[0], s.car[2])).toBe(true); });
  it('estacionados ficam na rua e sem se tocar', () => { const all = [...home.parked.map((p) => p.at), [layout.start.car[0], layout.start.car[2]]]; for (const p of all) expect(onRoad(p[0]!, p[1]!)).toBe(true); all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.max(Math.abs(a[0]! - b[0]!) - 1.9, Math.abs(a[1]! - b[1]!) - 4.8)).toBeGreaterThan(0))); });
  it('mobiliário não fica dentro de prédio', () => { for (const p of info.posts) expect(inLot(p.x, p.z), `${p.x},${p.z}`).toBe(false); });
  it('o carro completa a volta padrão sem travar nem capotar', async () => {
    const ph = await Physics.create(); ph.box({ x: 0, y: -0.5, z: 0, hx: 300, hy: 0.5, hz: 300, friction: 1 }); for (const s of info.solids) ph.box(s); for (const p of info.posts) ph.post(p.x, 0, p.z, p.r, p.h); for (const c of around.flatMap((b) => furniture(b).parked)) ph.box({ x: c.at[0]!, y: 0.72, z: c.at[1]!, hx: 0.88, hy: 0.66, hz: 2.28, yaw: (c.yaw * Math.PI) / 180, friction: 0.3 });
    const s = layout.start, v = new Vehicle(spec as ConstructorParameters<typeof Vehicle>[0], ph, s.car, s.carYaw), a = new Autopilot(), log: string[] = []; let t = 0, still = 0, hits = 0; while (a.laps < 1 && t < 120 && still < 5) { const p = v.body.translation(); v.step(a.drive(p.x, p.z, v.yaw, v.speed), 1 / 60); ph.step(); t += 1 / 60; still = t > 3 && Math.abs(v.speed) < 0.5 ? still + 1 / 60 : 0; if (v.impact > 1.2) hits++; if (Math.round(t * 60) % 60 === 0) log.push(`${t.toFixed(0)}s ${p.x.toFixed(1)},${p.z.toFixed(1)} yaw ${v.yaw.toFixed(2)} v ${v.speed.toFixed(1)} alvo ${a.i}`); }
    expect(a.laps, log.slice(-9).join('\n')).toBe(1); expect(hits, log.join('\n')).toBe(0); expect(v.upright()).toBe(true);
  }, 30_000);
  it('zona morta do analógico', () => { expect(stick(0.1, 0.05)).toEqual([0, 0]); expect(stick(1, 0)[0]).toBeCloseTo(1); expect(Math.hypot(...stick(0.7, 0.7))).toBeLessThanOrEqual(1.0001); });
});
