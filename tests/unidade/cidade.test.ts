import { MeshBasicMaterial, Scene, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import spec from '../../content/veiculos/calder-norte.json';
import { Autopilot, GRAND, TOUR } from '../../src/debug/autopilot';
import { Physics } from '../../src/physics/physics';
import { Vehicle } from '../../src/vehicles/vehicle';
import { blocks, CURB, DISTRICT, furniture, onRoad, places, rectDistance, SHORE, X, Z } from '../../src/world/city';
import { sectors, shoreSolids, solids } from '../../src/world/ground';
import { layout } from '../../src/world/layout';
import { Nav } from '../../src/world/nav';
import { findRoute, length, type Point } from '../../src/world/route';
import { Stream } from '../../src/world/stream';

const lots = blocks.flatMap((b) => b.lots.map((l) => ({ b, l }))), inLot = (x: number, z: number, m = 0): string | null => lots.find(({ l }) => x > l.x[0]! - m && x < l.x[1]! + m && z > l.z[0]! - m && z < l.z[1]! + m)?.l.id ?? null;
const mats = new Proxy({}, { get: () => new MeshBasicMaterial() }) as ConstructorParameters<typeof Stream>[2];
describe('ilha de Manhattan', () => {
  it('três distritos, dez avenidas e dezoito ruas, todas com nome próprio', () => { expect(new Set(blocks.map((b) => b.district))).toEqual(new Set(Object.keys(DISTRICT))); expect([X.length, Z.length]).toEqual([10, 18]); expect(new Set([...X, ...Z].map((r) => r.name)).size).toBe(28); });
  it('prédios cabem no quarteirão e não se atravessam', () => { const bad: string[] = []; for (const b of blocks) b.lots.forEach((l, i) => { if (l.x[0]! < b.x0 || l.x[1]! > b.x1 || l.z[0]! < b.z0 || l.z[1]! > b.z1) bad.push(`${b.id}/${l.id} fora`); for (const o of b.lots.slice(i + 1)) if (Math.min(l.x[1]!, o.x[1]!) - Math.max(l.x[0]!, o.x[0]!) > 0.01 && Math.min(l.z[1]!, o.z[1]!) - Math.max(l.z[0]!, o.z[0]!) > 0.01) bad.push(`${b.id}: ${l.id} x ${o.id}`); }); expect(bad).toEqual([]); });
  it('postes, árvores e objetos ficam fora dos prédios e da rua; carros, na rua e sem se tocar', () => {
    const bad: string[] = [], cars: [number, number, number][] = []; for (const b of blocks) { const f = furniture(b); for (const [k, l] of Object.entries({ lamps: f.lamps, trees: f.trees, signals: f.signals, ...f.loose, ...f.fixed })) for (const s of l) { if (inLot(s.x, s.z)) bad.push(`${k} ${s.x.toFixed(1)},${s.z.toFixed(1)} em ${inLot(s.x, s.z)}`); if (k !== 'cone' && !b.home && onRoad(s.x, s.z)) bad.push(`${k} na rua ${s.x.toFixed(1)},${s.z.toFixed(1)}`); } for (const p of f.parked) { if (!onRoad(p.at[0]!, p.at[1]!)) bad.push(`carro fora da rua ${p.at}`); cars.push([p.at[0]!, p.at[1]!, Math.abs(Math.sin((p.yaw * Math.PI) / 180))]); } }
    const ext = (c: [number, number, number]): number[] => (c[2] > 0.7 ? [2.4, 0.95] : [0.95, 2.4]); cars.forEach((a, i) => { for (const b of cars.slice(i + 1)) { const e = ext(a), g = ext(b); if (Math.abs(a[0] - b[0]) < e[0]! + g[0]! && Math.abs(a[1] - b[1]) < e[1]! + g[1]!) bad.push(`carros ${a} e ${b}`); } }); expect(bad).toEqual([]); expect(cars.length).toBeGreaterThan(150);
  });
  it('há rota de qualquer lugar a qualquer lugar, sempre pela rua', () => {
    for (const a of places) for (const b of places) { if (a === b) continue; const r = findRoute([a.x, a.z], [b.x, b.z]), d = Math.hypot(a.x - b.x, a.z - b.z); expect(r.length, `${a.name} → ${b.name}`).toBeGreaterThan(1); expect(length(r)).toBeLessThan(d * 1.6 + 260); for (let i = 1; i < r.length; i++) for (let k = 0; k <= 8; k++) { const x = r[i - 1]![0] + ((r[i]![0] - r[i - 1]![0]) * k) / 8, z = r[i - 1]![1] + ((r[i]![1] - r[i - 1]![1]) * k) / 8; expect(onRoad(x, z), `${a.name} → ${b.name}: ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true); } }
  });
  it('a rota encolhe no caminho, é refeita no desvio e avisa a chegada', () => {
    const n = new Nav(), p = places[4]!; n.set(p.x, p.z, p.name, [-39.4, 3]); const all = n.left, l = [...n.route]; let done = false, last = all; for (let i = 1; i < l.length && !done; i++) for (let k = 1; k <= 40 && !done; k++) { done = n.update(0.1, l[i - 1]![0] + ((l[i]![0] - l[i - 1]![0]) * k) / 40, l[i - 1]![1] + ((l[i]![1] - l[i - 1]![1]) * k) / 40); if (!done) { expect(n.left).toBeLessThanOrEqual(last + 0.5); last = n.left; } } expect(done).toBe(true); expect(n.goal).toBeNull();
    n.set(p.x, p.z, p.name, [-39.4, 3]); n.update(2, -227, 200); expect(Math.hypot(n.route[0]![0] + 227, n.route[0]![1] - 200)).toBeLessThan(25);
  });
  it('o chão é firme e contínuo em toda a ilha e a orla é fechada', async () => {
    const ph = await Physics.create(); for (const s of shoreSolids()) ph.box(s); for (const b of blocks) for (const s of solids(b)) ph.box(s); ph.step(); const bad: string[] = []; let n = 0;
    for (let x = SHORE.x0 + 3; x < SHORE.x1 - 2; x += 5.3) for (let z = SHORE.z0 + 3; z < SHORE.z1 - 2; z += 5.7) { if (inLot(x, z, 0.4)) continue; const y = ph.groundAt(x, z, 1.4, 3, 0.05); n++; if (y === null || y < -0.02 || y > 1.35) bad.push(`${x.toFixed(1)},${z.toFixed(1)}: ${y}`); else if (onRoad(x, z) && Math.abs(y) > 0.02) bad.push(`degrau na rua ${x.toFixed(1)},${z.toFixed(1)}: ${y}`); } expect(n).toBeGreaterThan(15000); expect(bad.slice(0, 20)).toEqual([]); expect(CURB).toBe(0.15);
    const open: string[] = [], gap = (x: number, z: number, dx: number, dz: number): void => { for (let k = 0; k < 14; k += 0.2) if (ph.overlaps(x + dx * k, 0.75, z + dz * k, 0.12, 0.1, 0.12)) return; open.push(`${x.toFixed(1)},${z.toFixed(1)}`); };
    for (let z = SHORE.z0 + 1; z < SHORE.z1; z += 0.5) { gap(SHORE.x0 + 9, z, -1, 0); gap(SHORE.x1 - 9, z, 1, 0); } for (let x = SHORE.x0 + 1; x < SHORE.x1; x += 0.5) { gap(x, SHORE.z0 + 9, 0, -1); gap(x, SHORE.z1 - 9, 0, 1); } expect(open.slice(0, 20)).toEqual([]);
  }, 60_000);
});
describe('batidas', () => {
  it('a 110 km/h ninguém atravessa grade, barreira de ponte, prédio nem canteiro', async () => {
    const ph = await Physics.create(); for (const s of shoreSolids()) ph.box(s); for (const b of blocks) for (const s of solids(b)) ph.box(s); const v = new Vehicle(spec as ConstructorParameters<typeof Vehicle>[0], ph, layout.start.car, 0), bad: string[] = [];
    const runs: [string, number, number, number][] = [['ponte do Meridiano', 270, -221, Math.PI / 2], ['ponte dos Arcos', 270, 322, Math.PI / 2], ['grade leste', 285, 56, Math.PI / 2], ['grade oeste', -290, 56, -Math.PI / 2], ['grade norte', -42.5, -760, Math.PI], ['grade sul', -42.5, 760, 0], ['prédio', -42.5, 20, Math.PI / 2], ['quina', 40, 90, 2.5], ['orla em diagonal', 331, 200, 0.5], ['orla em diagonal 2', -336, -200, Math.PI + 0.4]];
    for (const [name, x, z, yaw] of runs) { v.reset({ x, y: 0.75, z }, yaw); for (let i = 0; i < 20; i++) { v.step({ throttle: 0, brake: 0, steer: 0, handbrake: false }, 1 / 60); ph.step(); } v.body.setLinvel({ x: Math.sin(yaw) * 30.5, y: 0, z: Math.cos(yaw) * 30.5 }, true); for (let i = 0; i < 300; i++) { v.step({ throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 60); ph.step(); } const p = v.body.translation(); if (p.y < -0.5 || p.x < SHORE.x0 || p.x > SHORE.x1 + 1 || p.z < SHORE.z0 || p.z > SHORE.z1 || inLot(p.x, p.z)) bad.push(`${name}: ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`); } expect(bad).toEqual([]);
  }, 30_000);
});
describe('carregamento por partes', () => {
  const ride = async (path: readonly Point[], cruise: number, limit: number): Promise<{ laps: number; hits: string[]; still: number; ms: number[]; worst: number; near: number; geo: number; missing: string[]; upright: boolean }> => {
    const ph = await Physics.create(), scene = new Scene(), st = new Stream(scene, ph, mats); st.radius = 100; const s = layout.start, near = blocks.flatMap((b) => furniture(b).parked); for (const c of near) ph.box({ x: c.at[0]!, y: 0.72, z: c.at[1]!, hx: 0.88, hy: 0.66, hz: 2.28, yaw: (c.yaw * Math.PI) / 180, friction: 0.3 });
    st.want(s.car[0], s.car[2], s.car[0], s.car[2]); st.work(1e9, s.car[0], s.car[2]); st.worst = 0; const v = new Vehicle(spec as ConstructorParameters<typeof Vehicle>[0], ph, s.car, s.carYaw), a = new Autopilot(); a.follow(path, cruise); const hits: string[] = [], ms: number[] = [], missing: string[] = []; let still = 0, stuck = 0, nearMax = 0, geo = 0;
    for (let i = 0; i < limit * 60 && a.laps < 1 && stuck < 5; i++) { const p = v.body.translation(), q = v.body.linvel(); v.step(a.drive(p.x, p.z, v.yaw, v.speed), 1 / 60); ph.step(); if (v.impact > 1.2) hits.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}`); stuck = i > 180 && Math.abs(v.speed) < 0.5 ? stuck + 1 / 60 : 0; still = Math.max(still, stuck);
      if (i % 2) continue; const t = performance.now(); st.want(p.x, p.z, p.x + q.x * 2.2, p.z + q.z * 2.2); st.work(2.5, p.x, p.z); ms.push(performance.now() - t); if (i % 30) continue; nearMax = Math.max(nearMax, st.near.size); geo = Math.max(geo, scene.children.length); for (const b of blocks) if (rectDistance(b, p.x, p.z) < 38) { const u = st.near.get(b); if (!u || u.job) missing.push(`perto ${b.id} em ${p.x.toFixed(0)},${p.z.toFixed(0)}`); } for (const z of sectors) if (rectDistance(z.rect, p.x, p.z) < 300 && (!st.sectors.get(z) || st.sectors.get(z)!.job)) missing.push(`setor ${z.id}`); }
    let live = 0; for (const o of scene.children) if ((o as Mesh).geometry) live++; expect(live).toBe([...st.sectors.values(), ...st.near.values()].reduce((n, u) => n + u.meshes.length, 0)); return { laps: a.laps, hits, still, ms, worst: st.worst, near: nearMax, geo, missing, upright: v.upright() };
  };
  const pct = (l: number[], k: number): number => [...l].sort((a, b) => a - b)[Math.floor(l.length * k)]!;
  it('passeio do teste de desempenho: sem bater, sem buraco no cenário, sem fatia longa', async () => { const r = await ride(TOUR, 13, 130); console.log('passeio', JSON.stringify({ ...r, ms: [pct(r.ms, 0.5), pct(r.ms, 0.95), pct(r.ms, 0.99)] })); expect(r.laps, r.hits.join(' ')).toBe(1); expect(r.hits).toEqual([]); expect(r.missing).toEqual([]); expect(pct(r.ms, 0.99)).toBeLessThan(8); }, 60_000);
  it('volta pela ilha inteira a 60 km/h: ninguém cai, trava ou acumula memória', async () => { const r = await ride(GRAND, 17, 420); console.log('ilha', JSON.stringify({ ...r, ms: [pct(r.ms, 0.5), pct(r.ms, 0.95), pct(r.ms, 0.99)] })); expect(r.laps, r.hits.join(' ')).toBe(1); expect(r.hits).toEqual([]); expect(r.missing).toEqual([]); expect(r.upright).toBe(true); expect(r.near).toBeLessThan(34); }, 110_000);
});
