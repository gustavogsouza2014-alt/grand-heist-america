import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Folk, type Mover, type Scene } from '../../src/ai/folk';
import { CYCLE, GREEN, HALF, light, mayWalk, walkSign, YELLOW } from '../../src/ai/signals';
import { cornerAt, legs } from '../../src/ai/sidewalk';
import { Random } from '../../src/core/random';
import { Bank, type Person } from '../../src/crowd/bank';
import { Pose } from '../../src/crowd/pose';
import { manhattan } from '../../src/world/city';
import { inside, WALK } from '../../src/world/grid';

/** Lê só a ficha do arquivo de gente; os giros ficam em repouso. */
function sheet(): { bank: Bank; people: Person[] } { const b = readFileSync('public/modelos/gente.glb'), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), s = j.scenes[0].extras, rows = s.movimentos.linhas as number; return { bank: new Bank(s, new Float32Array(rows * s.ossos.length * 3), new Float32Array(rows * 3)), people: s.pessoas }; }
export const { bank, people } = sheet();
export const make = (want = 60, seed = 5): Folk => { const f = new Folk(manhattan, bank, people, 100, new Random(seed)); f.want = want; return f; };
export const scene = (x: number, z: number, time = 0, movers: Mover[] = []): Scene => ({ x, z, time, seen: () => false, open: () => true, movers, reach: 66 });

describe('sinais', () => {
  it('avenida e rua nunca abrem juntas, e há tempo com tudo fechado', () => { let clear = 0; for (let t = 0; t < CYCLE; t += 0.1) { const z = light('z', t), x = light('x', t); expect(z === 'vermelho' || x === 'vermelho').toBe(true); if (z === 'vermelho' && x === 'vermelho') clear += 0.1; } expect(clear).toBeGreaterThan(5); });
  it('pedestre só começa se chega antes de os carros saírem', () => { for (let t = 0; t < CYCLE; t += 0.25) if (mayWalk('z', t, 16, 1.2)) { expect(light('z', t)).toBe('verde'); expect(light('x', t + 16 / 1.2)).toBe('vermelho'); } expect(walkSign('z', 1)).toBe('ande'); expect(walkSign('z', GREEN + YELLOW + 1)).toBe('pare'); expect(walkSign('x', HALF + 1)).toBe('ande'); });
});
describe('calçadas', () => {
  it('de cada canto saem dois trechos de calçada e as faixas levam à quadra da frente', () => { for (const b of manhattan.blocks) for (const sx of [-1, 1] as const) for (const sz of [-1, 1] as const) { const l = legs(manhattan, { b, sx, sz }); expect(l.filter((q) => !q.cross).length).toBe(2); for (const q of l) if (q.cross) { const a = cornerAt({ b, sx, sz }, 2), c = cornerAt(q.to, 2); expect(Math.hypot(a[0] - c[0], a[1] - c[1])).toBeLessThan(21); expect(q.to.b).not.toBe(b); } } });
});
describe('gente', () => {
  it('enche a rua sem ninguém igual e sem ninguém dentro de prédio', () => { const f = make(); f.fill(scene(-32, 0)); expect(f.list.length).toBeGreaterThan(50); expect(new Set(f.list.map((c) => c.look.key)).size).toBe(f.list.length); let s = 0; for (let i = 0; i < 60 * 60; i++) { s += 1 / 60; f.step(1 / 60, scene(-32, 0, s)); } expect(new Set(f.list.map((c) => c.look.key)).size).toBe(f.list.length); for (const c of f.list) { const b = manhattan.blockOf(c.x, c.z); if (b && b.kind === 'predios') expect(inside(b, c.x, c.z, -WALK)).toBe(false); } expect(f.list.some((c) => c.act === 'anda')).toBe(true); });
  it('ninguém pisa na rua com o sinal fechado', () => { const f = make(80); f.fill(scene(-32, 48)); let s = 0, crossed = 0; const before = new Map<number, string>(); for (let i = 0; i < 60 * 90; i++) { s += 1 / 60; f.step(1 / 60, scene(-32, 48, s)); for (const c of f.list) { if (c.act === 'atravessa' && before.get(c.slot) === 'espera') { crossed++; expect(light(c.leg!.cross!.axis, s)).toBe('verde'); } before.set(c.slot, c.act); } } expect(crossed).toBeGreaterThan(5); });
  it('a praça tem gente sentada, em roda e passeando', () => { const f = make(84); f.fill(scene(0, 170)); const p = f.list.filter((c) => c.plaza); expect(p.filter((c) => c.act === 'sentado').length).toBeGreaterThan(3); expect(p.filter((c) => c.act === 'parado').length).toBeGreaterThan(5); expect(p.filter((c) => c.act === 'anda').length).toBeGreaterThan(1); });
  it('quem é atropelado cai, avisa e depois levanta; quem está perto reage', () => { const f = make(); f.fill(scene(-32, 0)); const c = f.list.find((q) => q.act === 'anda' && q.d < 40)!, car: Mover = { id: 1, x: c.x, z: c.z - 3, yaw: 0, vx: 0, vz: 9, w: 0.9, front: 2.4, rear: 2.3, player: true }; f.step(1 / 60, scene(-32, 0, 5, [car])); for (let i = 0; i < 40 && c.act !== 'cai'; i++) { car.x = c.x; car.z += 9 / 60; f.step(1 / 60, scene(-32, 0, 5 + i / 60, [car])); } expect(c.act).toBe('cai'); expect(f.events.some((e) => e.kind === 'atropelamento' && e.who === c)).toBe(true); const w = f.alarm('atropelamento', car, c.x, c.z, 40, () => true); expect(w.length).toBeGreaterThan(3); expect(new Set(f.list.map((q) => q.act)).size).toBeGreaterThan(3); let up = false; for (let i = 0; i < 60 * 25; i++) { f.step(1 / 60, scene(-32, 0, 8 + i / 60)); if (c.act === 'levanta') up = true; } expect(up).toBe(true); });
});
describe('corpo', () => { it('as matrizes dos ossos não têm número inválido em nenhum movimento', () => { const p = new Pose(bank, people[0]!), out = new Float32Array(bank.n * 12); for (const n of bank.clips.keys()) { p.play(n, 0.2); for (let i = 0; i < 20; i++) { p.step(0.05); p.write(out, 0); expect(out.every(Number.isFinite)).toBe(true); } } }); });
