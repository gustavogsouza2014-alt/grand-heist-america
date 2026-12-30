import { describe, expect, it } from 'vitest';
import { GameCamera } from '../../src/camera/camera';
import { Loop } from '../../src/core/loop';
import { buildShell, type Sink } from '../../src/world/buildings';
import { grids } from '../../src/world/atlas';
import { blocks, blockAt, HOME, manhattan } from '../../src/world/city';
import { buildStretch, stretches } from '../../src/world/crossings';
import { buildNear, buildSector, sectorsOf } from '../../src/world/ground';
import { buildChunk, buildChunkNear } from '../../src/world/land';
import { chunks } from '../../src/world/terrain';
import { layout } from '../../src/world/layout';
import { toGeometry } from '../../src/world/geometry';
import { Mesher } from '../../src/world/mesher';
import { buildCone, buildTree } from '../../src/world/pieces';
import type { Physics } from '../../src/physics/physics';
import type { BufferGeometry } from 'three';

type Tri = { a: number[]; b: number[]; c: number[]; n: number[] };
const tris = (g: BufferGeometry): Tri[] => { const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index!, out: Tri[] = [], V = (i: number): number[] => [p.getX(i), p.getY(i), p.getZ(i)]; for (let i = 0; i < ix.count; i += 3) { const [x, y, z] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; out.push({ a: V(x), b: V(y), c: V(z), n: [n.getX(x) + n.getX(y) + n.getX(z), n.getY(x) + n.getY(y) + n.getY(z), n.getZ(x) + n.getZ(y) + n.getZ(z)] }); } return out; };
const cross = (t: Tri): number[] => { const u = t.b.map((v, i) => v - t.a[i]!), w = t.c.map((v, i) => v - t.a[i]!); return [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!]; };
const dot = (a: number[], b: number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
/** Distância até a primeira face virada para quem olha (as de costas não são desenhadas). */
const see = (all: Tri[], o: number[], d: number[]): number => { let best = Infinity; for (const t of all) { const n = cross(t), k = dot(n, d); if (k >= -1e-9) continue; const q = dot(n, t.a.map((v, i) => v - o[i]!)) / k; if (q <= 0 || q >= best) continue; const h = o.map((v, i) => v + d[i]! * q), E = [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as const; if (E.every(([x, y]) => dot(cross({ a: x, b: y, c: h, n: [] }), n) >= -1e-6)) best = q; } return best; };

describe('formas do cenário', () => {
  it('cilindros mostram o lado de fora, com a luz do lado certo', () => {
    for (const f of [(m: Mesher) => m.tube([0, 0, 0], [0, 2, 0], 0.2, 0.1, [1, 1, 1]), (m: Mesher) => m.tube([1, 0, 0], [4, 1, 2], 0.2, 0.2, [1, 1, 1]), buildCone, (m: Mesher) => buildTree(m), (m: Mesher) => buildTree(m, 3)]) { const m = new Mesher(); f(m); const l = tris(toGeometry(m)); expect(l.length).toBeGreaterThan(5); expect(l.filter((t) => Math.hypot(...cross(t)) > 1e-9 && dot(cross(t), t.n) <= 0).length).toBe(0); }
  });
  it('o beco e o pátio têm piso e paredes: nada de vazio preto', () => {
    const bins = new Map<string, Mesher>(), sink: Sink = { get: (b, s) => { const k = `${b}|${s}`; let m = bins.get(k); if (!m) bins.set(k, (m = new Mesher())); return m; } }; for (const _ of buildNear(sink, blockAt(HOME.i, HOME.j)!)); const walkBins = new Map<string, Mesher>(); for (const s of sectorsOf(manhattan).filter((q) => q.blocks.some((b) => b.home))) for (const _ of buildSector({ get: (b) => { let m = walkBins.get(b); if (!m) walkBins.set(b, (m = new Mesher(true))); return m; } }, s));
    const floor = ['calcada', 'liso'].flatMap((b) => tris(toGeometry(walkBins.get(b)!))).filter((t) => Math.max(t.a[0]!, t.b[0]!, t.c[0]!) > -31 && Math.min(t.a[0]!, t.b[0]!, t.c[0]!) < 7 && Math.abs(t.a[2]!) < 40), wall = [...bins].filter(([k]) => /^(tijolo|pedra|liso|janela|vitrine)/.test(k) && !k.endsWith('rua')).flatMap(([, m]) => tris(toGeometry(m))).filter((t) => Math.min(t.a[1]!, t.b[1]!, t.c[1]!) < 3 && Math.abs(t.a[0]!) < 31);
    const inside = (a: number, z: number): boolean => layout.lots.some((l) => a > l.x[0]! - 0.1 && a < l.x[1]! + 0.1 && z > l.z[0]! - 0.1 && z < l.z[1]! + 0.1), bad: string[] = [];
    for (let a = -29; a < 6; a += 1.7) for (let z = -29.5; z < 30; z += 2.3) { if (inside(a, z)) continue; if (see(floor, [a, 1.6, z], [0, -1, 0]) > 2) bad.push(`piso ${a.toFixed(1)},${z.toFixed(1)}`); if (a > -4) for (const s of [-1, 1]) { const d = see(wall, [a, 1.6, z], [s, 0, 0]); if (d > 11 && !(s < 0 && Math.abs(z - 10.5) < 2.6)) bad.push(`parede ${a.toFixed(1)},${z.toFixed(1)} ${s}`); } } expect(bad).toEqual([]);
  });
  it('as vitrines distantes mostram uma loja cada, sem esticar', () => {
    const vit = new Mesher(), other = new Mesher(); for (const b of blocks) for (const l of b.lots) buildShell({ get: (k) => (k === 'vitrine' ? vit : other) }, l); const g = toGeometry(vit), p = g.getAttribute('position'), u = g.getAttribute('uv'); expect(vit.count).toBeGreaterThan(100);
    for (let i = 0; i < p.count; i += 4) { const w = Math.hypot(p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i)), h = p.getY(i + 2) - p.getY(i), du = Math.abs(u.getX(i + 1) - u.getX(i)) * 4, dv = Math.abs(u.getY(i + 2) - u.getY(i)) * 2; expect(du).toBeLessThanOrEqual(1); expect(dv).toBeLessThanOrEqual(1); const stretch = (w / du) / (h / dv) / (4 / 3); expect(stretch).toBeGreaterThan(0.5); expect(stretch).toBeLessThan(2.1); }
  });
});

const kinds: [string, (k: Sink) => Generator<void>[]][] = [...grids.map((g): [string, (k: Sink) => Generator<void>[]] => [g.name, (k) => [...sectorsOf(g).map((s) => buildSector(k, s)), ...g.blocks.map((b) => buildNear(k, b))]]), ['pontes, túnel e estradas', (k) => stretches.map((s) => buildStretch(k, s))], ['interior', (k) => chunks.flatMap((c) => [buildChunk(k, c), buildChunkNear(k, c)])]];
describe('malhas do mundo', () => {
  for (const [name, make] of kinds) it(`${name}: toda face tem direção e coordenadas válidas, sem borrão preto nem clarão`, () => {
    const bins = new Map<string, Mesher>(), k: Sink = { get: (b) => { let m = bins.get(b); if (!m) bins.set(b, (m = new Mesher(b === 'marca' || b === 'sombra'))); return m; } }; for (const g of make(k)) for (const _ of g); const bad: string[] = [];
    for (const [b, m] of bins) { const g = toGeometry(m), p = g.getAttribute('position').array, u = g.getAttribute('uv').array, n = g.getAttribute('normal').array, ix = g.index!.array; if (p.some((v) => !Number.isFinite(v)) || u.some((v) => !Number.isFinite(v))) bad.push(`${b}: número inválido`); let flat = 0, zero = 0;
      for (let i = 0; i < ix.length; i += 3) { const [x, y, z] = [ix[i]!, ix[i + 1]!, ix[i + 2]!], e = [0, 1, 2].map((q) => p[y * 3 + q]! - p[x * 3 + q]!), f = [0, 1, 2].map((q) => p[z * 3 + q]! - p[x * 3 + q]!), area = Math.hypot(e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!); if (area < 1e-3) continue; for (const v of [x, y, z]) if (Math.hypot(n[v * 4]!, n[v * 4 + 1]!, n[v * 4 + 2]!) < 60) flat++; if (['tijoloA', 'tijoloB', 'tijoloC', 'pedra', 'aco', 'asfalto', 'calcada', 'agua', 'lata', 'tabua', 'telhado', 'terra', 'tunel', 'letra'].includes(b) && Math.abs((u[y * 2]! - u[x * 2]!) * (u[z * 2 + 1]! - u[x * 2 + 1]!) - (u[z * 2]! - u[x * 2]!) * (u[y * 2 + 1]! - u[x * 2 + 1]!)) < 1e-9) zero++; } if (flat) bad.push(`${b}: ${flat} cantos sem direção`); if (zero) bad.push(`${b}: ${zero} faces sem coordenadas`); } expect(bad).toEqual([]);
  }, 40_000);
});
describe('ritmo e câmera', () => {
  it('em aparelho lento o jogo não fica em câmera lenta', () => { for (const hz of [60, 30, 15, 8]) { let t = 0; const l = new Loop({ step: (d) => { t += d; }, frame: () => undefined }); for (let i = 0; i < hz * 3; i++) l.advance(1 / hz); expect(t, `${hz} quadros por segundo`).toBeGreaterThan(2.9); } });
  it('andar na direção da câmera não a faz girar sozinha', () => { const c = new GameCamera({ sweep: () => 1 } as unknown as Physics); c.snap(0.5); const pos = c.cam.position.clone().set(0, 0, 0); for (let i = 0; i < 240; i++) c.update(1 / 60, { pos, yaw: c.yaw + Math.PI - 0.02, speed: 1.5, driving: false, run: false, crouch: false, shake: 0 }); expect(Math.abs(c.yaw - 0.5)).toBeLessThan(0.08); });
});
