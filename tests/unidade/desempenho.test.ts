import { beforeAll, describe, expect, it } from 'vitest';
import { Frustum, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, SphereGeometry } from 'three';
import { goalFps, pickRung } from '../../src/core/settings';
import { grids } from '../../src/world/atlas';
import { Batch } from '../../src/world/batch';
import { assemble, cells } from '../../src/world/catalog';
import type { Block } from '../../src/world/grid';
import { sight } from '../../src/world/stream';

describe('qualidade automática', () => {
  const by = (c: number, e: number, s: number) => async (r: { tier: string; ratio: number }): Promise<number> => ({ cinema: c * r.ratio, equilibrado: e, essencial: s })[r.tier]!;
  it('a meta é do aparelho, não do nível', () => { expect(goalFps(true)).toBe(30); expect(goalFps(false)).toBe(60); });
  it('fica com o degrau mais bonito que cabe no quadro', async () => { const go = async (fps: number, c: number, e: number, s: number): Promise<string> => { const r = await pickRung(by(c, e, s), fps); return `${r.tier} ${r.ratio}`; }; expect(await go(30, 17, 9, 5)).toBe('cinema 1.25'); expect(await go(30, 21, 9, 5)).toBe('cinema 1'); expect(await go(30, 30, 15, 5)).toBe('equilibrado 1'); expect(await go(30, 80, 40, 30)).toBe('essencial 1'); expect(await go(60, 17, 9, 5)).toBe('equilibrado 1'); });
});
describe('desenhar só o que se vê', () => {
  it('peças repetidas: as de trás não são desenhadas, mas continuam na sombra', () => {
    const mesh = new InstancedMesh(new SphereGeometry(0.5, 4, 3), new MeshBasicMaterial(), 4), b = new Batch(mesh, 4), cam = new PerspectiveCamera(60, 1, 0.1, 100), f = new Frustum(); cam.updateMatrixWorld(); f.setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); [[0, 9], [0, -9], [0, -20], [80, -5]].forEach(([x, z], i) => b.set(i, new Matrix4().makeTranslation(x!, 0, z!)));
    const first = (n: number): number[] => Array.from({ length: n }, (_, i) => mesh.instanceMatrix.array[i * 16 + 14]!); b.cull(f); expect(mesh.count).toBe(2); expect(first(2)).toEqual([-9, -20]); mesh.castShadow = true; b.hide(2); b.cull(f); expect(mesh.count).toBe(1); (mesh.onBeforeShadow as () => void)(); expect(mesh.count).toBe(3); expect(new Set(first(3))).toEqual(new Set([-9, 9, -5])); (mesh.onAfterShadow as () => void)(); expect(mesh.count).toBe(1); b.cull(null); expect(mesh.count).toBe(3); b.cut(1); b.cull(null); expect(mesh.count).toBe(1);
  });
  it('lados da quadra: some só o que está virado para longe', () => { const r = { x0: 0, x1: 60, z0: 0, z1: 90 }; expect(sight(r, -5, 45)).toEqual([true, false, false, false]); expect(sight(r, 65, 45)).toEqual([false, false, true, false]); expect(sight(r, 30, -5)).toEqual([false, true, false, false]); expect(sight(r, -8, -8).slice(0, 2)).toEqual([true, true]); });
});
describe('malhas prontas para a placa', () => {
  let parts: ReturnType<typeof run> = []; const run = (i: number): { b: string; tris: number; q: import('../../src/world/mesher').Packed }[] => { const g = assemble(false, i); let r = g.next(); while (!r.done) r = g.next(); return r.value.map(({ b, q }) => ({ b, q, tris: (q.sides ? q.sides[4]! : q.ix.length) / 3 })); };
  beforeAll(() => { const i = cells.findIndex((c) => 'kind' in c.key && (c.key as Block).grid === grids[0] && (c.key as Block).kind === 'predios' && !(c.key as Block).home); parts = run(i); });
  it('paredes de todos os tijolos saem juntas, e as luzes vão com as peças lisas', () => { const names = parts.map((p) => p.b); expect(names.filter((n) => n === 'muro').length).toBe(1); for (const n of ['tijoloA', 'tijoloB', 'tijoloC', 'pedra', 'luz']) expect(names).not.toContain(n); });
  it('quatro bytes por normal e por cor; sem coordenadas onde não há textura', () => { for (const { b, q } of parts) { const n = q.pos.length / 3; expect(q.nrm.length).toBe(n * 4); expect(q.col.length).toBe(n * 4); if (b === 'liso' || b === 'fino') expect(q.uv).toBeNull(); expect(Math.max(...q.ix.slice(0, 5000))).toBeLessThan(n); } });
  it('o índice por lados cobre todas as faces, com o primeiro lado repetido no fim', () => { const l = parts.filter((p) => p.q.sides); expect(l.length).toBeGreaterThan(0); for (const { q } of l) { const s = q.sides!; expect(s.length).toBe(6); expect(s[5]).toBe(q.ix.length); expect(s[5]! - s[4]!).toBe(s[1]! - s[0]!); expect([...q.ix.slice(s[4]!, s[4]! + 60)]).toEqual([...q.ix.slice(0, Math.min(60, s[1]!))]); } });
});
