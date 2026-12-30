import { BoxGeometry, BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { Push, Shell } from '../../src/vehicles/dent';
import { SPECS } from '../../src/vehicles/specs';
import { STOCK, tune } from '../../src/vehicles/tuning';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const box = (): Shell => { const g = mergeVertices(new BoxGeometry(1.8, 1, 4).deleteAttribute('uv').deleteAttribute('normal')); const n = g.getAttribute('position').count; g.setAttribute('normal', g.getAttribute('position').clone()); g.setAttribute('color', new BufferAttribute(new Uint16Array(n * 4).fill(32767), 4, true)); g.setAttribute('finish', new BufferAttribute(new Uint8Array(n * 4), 4, true)); return new Shell(g, 1); };
const blow = (dv: number) => new Push({ points: [[-0.5, 0, 2], [0.5, 0, 2]], dir: [0, 0, -1], dv }, 1);
/** Cada aresta de uma casca fechada tem exatamente dois triângulos: se sobrar uma, há fresta. */
const open = (s: Shell): number => { const ix = s.geo.index!, m = new Map<string, number>(); for (let t = 0; t < s.geo.drawRange.count; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const i = ix.getX(t + a), j = ix.getX(t + b), k = i < j ? `${i}-${j}` : `${j}-${i}`; m.set(k, (m.get(k) ?? 0) + 1); } return [...m.values()].filter((n) => n !== 2).length; };
describe('lataria', () => {
  it('amassa sem abrir frestas, mais forte amassa mais, e o conserto desfaz tudo', () => { const s = box(), w = box(); expect(open(s)).toBe(0); s.hit(blow(12)); w.hit(blow(4)); expect(s.state.vertices).toBeGreaterThan(40); expect(open(s)).toBe(0); expect(s.state.pull).toBeGreaterThan(w.state.pull * 1.8); s.repair(); expect(s.state).toEqual({ vertices: 8, indices: 36, pull: 0 }); });
  it('cem batidas no mesmo lugar não somem com o carro nem estouram a memória', () => { const s = box(); for (let i = 0; i < 100; i++) s.hit(blow(14)); expect(s.state.pull).toBeLessThan(0.47); expect(s.state.vertices).toBeLessThanOrEqual(s.geo.getAttribute('position').count); expect(open(s)).toBe(0); });
  it('batidas seguidas antes de desenhar chegam todas à placa de vídeo', () => {
    const s = box(), at = ['position', 'normal', 'color', 'finish'].map((k) => s.geo.getAttribute(k) as BufferAttribute).concat(s.geo.index!), gpu = at.map((t) => t.array.slice()), send = (): void => at.forEach((t, i) => { const r = t.updateRanges.length ? t.updateRanges : [{ start: 0, count: t.array.length }]; for (const q of r) gpu[i]!.set(t.array.subarray(q.start, q.start + q.count) as never, q.start); t.clearUpdateRanges(); }), same = (): void => at.forEach((t, i) => expect(gpu[i]).toEqual(t.array));
    const side = new Push({ points: [[0.9, 0, -1.5]], dir: [-1, 0, 0], dv: 8 }, 1); s.hit(blow(12)); s.hit(side); send(); same(); s.repair(); s.hit(side); send(); same(); for (let i = 0; i < 60; i++) s.hit(blow(3)); send(); same();
  });
  it('longe da batida nada se mexe', () => { const f = blow(14); expect(f.weight(0, 0, -1.9)).toBe(0); expect(f.weight(0, 0, 2)).toBeCloseTo(1, 5); });
});
describe('melhorias', () => {
  it('cada nível muda a física de verdade, e nível zero é o carro de fábrica', () => { for (const s of SPECS) { expect(tune(s, STOCK)).toEqual(s); const t = tune(s, { motor: 3, freios: 3, pneus: 3, suspensao: 3 }); expect(t.engine.peakTorque).toBeGreaterThan(s.engine.peakTorque * 1.25); expect(t.brakeForce).toBeGreaterThan(s.brakeForce * 1.3); expect(t.grip.front).toBeGreaterThan(s.grip.front * 1.15); expect(t.suspension.stiffness).toBeGreaterThan(s.suspension.stiffness * 1.3); } });
});
