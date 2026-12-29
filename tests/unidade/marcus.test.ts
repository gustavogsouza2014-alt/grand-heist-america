import { beforeAll, describe, expect, it } from 'vitest';
import { Physics } from '../../src/physics/physics';
import { Walker } from '../../src/actors/marcus';
import { GROUP, RAPIER } from '../../src/physics/physics';
import { blocks } from '../../src/world/city';
import { homePosts, solids } from '../../src/world/ground';
import { layout } from '../../src/world/layout';
const dt = 1 / 60;
let ph: Physics;
const go = (w: Walker, x: number, z: number, s: number, run = false, each?: () => void): void => { for (let i = 0; i < s * 60; i++) { w.step({ x, z }, run, dt); ph.step(); each?.(); } };
beforeAll(async () => {
  ph = await Physics.create(); ph.box({ x: 0, y: -0.5, z: 0, hx: 300, hy: 0.5, hz: 300, friction: 1 }); for (const b of blocks.filter((q) => Math.abs(q.x0) < 200 && Math.abs(q.z0) < 200)) for (const q of solids(b)) ph.box(q); for (const p of homePosts()) ph.post(p.x, 0, p.z, p.r, p.h); ph.step();
});
describe('Marcus a pé', () => {
  for (const [name, run, speed] of [['anda', false, 1.55], ['corre', true, 4.7]] as const) it(`${name} no asfalto sem travar nem afundar`, () => { const w = new Walker(ph, [-43.5, 0, 80], Math.PI); go(w, 0, -1, 1, run); let slow = 9, low = 9, high = -9; go(w, 0, -1, 8, run, () => { slow = Math.min(slow, w.speed); low = Math.min(low, w.pos.y); high = Math.max(high, w.pos.y); }); expect(slow).toBeGreaterThan(speed * 0.95); expect(low).toBeGreaterThan(-0.01); expect(high).toBeLessThan(0.01); });
  it('desce e sobe o meio-fio', () => { const w = new Walker(ph, [-31.7, 0.15, 20], -Math.PI / 2); go(w, -1, 0, 5); expect(w.pos.x).toBeLessThan(-36); expect(w.pos.y).toBeCloseTo(0, 2); go(w, 1, 0, 6); expect(w.pos.x).toBeGreaterThan(-33); expect(w.pos.y).toBeCloseTo(layout.curb, 2); });
  it('para na parede e não atravessa', () => { const w = new Walker(ph, [-31.7, 0.15, 3], Math.PI / 2); go(w, 1, 0, 4, true); expect(w.pos.x).toBeLessThan(-30.2); expect(w.speed).toBeLessThan(0.1); });
  it('cai com a gravidade', () => { const w = new Walker(ph, [-43.5, 2, 80], 0); let t = 0; while (!w.grounded || t === 0) { go(w, 0, 0, dt); t += dt; if (t > 3) break; } expect(t).toBeGreaterThan(0.5); expect(t).toBeLessThan(0.8); });
  it('empurra uma caixa leve', () => { const b = ph.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(-43.5, 0.21, 76)); ph.world.createCollider(RAPIER.ColliderDesc.cuboid(0.25, 0.2, 0.2).setMass(3).setCollisionGroups(GROUP.light), b); const w = new Walker(ph, [-43.5, 0, 78], Math.PI); go(w, 0, -1, 3); expect(b.translation().z).toBeLessThan(75); expect(w.pos.z).toBeLessThan(75.5); ph.world.removeRigidBody(b); });
});
