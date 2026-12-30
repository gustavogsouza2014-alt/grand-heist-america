import { Random } from '../core/random';
import { CURB, hash, hi, lo, SEED, type Block } from './grid';
import { layout, type Parked } from './layout';
export interface Spot { x: number; y: number; z: number; yaw: number; /** Inclinação da rua ao longo da calçada: deita a mancha de luz. */ roll?: number }
export type LooseKind = 'lixeira' | 'papelao' | 'cone';
export type FixedKind = 'hidrante' | 'caixa_eletrica' | 'banco' | 'carrinho';
export const FIXED: readonly FixedKind[] = ['hidrante', 'caixa_eletrica', 'banco', 'carrinho'];
export interface Furniture { lamps: Spot[]; /** Luzes sem poste: teto do túnel, posto, refletores. */ glows: Spot[]; trees: Spot[]; /** Pinheiros da mata. */ pines: Spot[]; signals: (Spot & { axis: 'x' | 'z' })[]; steam: Spot[]; loose: Record<LooseKind, Spot[]>; fixed: Record<FixedKind, Spot[]>; parked: Parked[] }
export const PAINT = ['#7b2a22', '#22262b', '#b9b4a6', '#2b3a4d', '#8c8f8d', '#3f4438', '#6d5334', '#d0cbc0', '#30343a', '#4d2b2a', '#4a5c5c', '#2d2f33', '#8d8778', '#39424e'];
export const empty = (): Furniture => ({ lamps: [], glows: [], trees: [], pines: [], signals: [], steam: [], loose: { lixeira: [], papelao: [], cone: [] }, fixed: { hidrante: [], caixa_eletrica: [], banco: [], carrinho: [] }, parked: [] });
/** Mobiliário do primeiro quarteirão, colocado à mão na etapa 2. */
function homeFurniture(): Furniture {
  const f = empty(), { west, east, north: n, south: s } = layout.roads, r = new Random(SEED + 99), L = (x: number, z: number, nx: number, nz: number): void => { f.lamps.push({ x, y: CURB, z, yaw: Math.atan2(nx, nz) }); };
  for (const z of [-38, -15, 11, 36]) L(west[1] + 0.65, z, -1, 0); for (const z of [-27, -2, 24]) L(west[0] - 0.65, z, 1, 0); for (const z of [-34, -6, 22, 44]) L(east[0] - 0.65, z, 1, 0); for (const z of [-42, -18, 8, 34]) L(east[1] + 0.65, z, -1, 0); for (const x of [-20, 4, 26]) { L(x, n[1] + 0.65, 0, -1); L(x - 8, s[0] - 0.65, 0, 1); }
  const P = (l: Spot[], x: number, z: number, yaw = r.range(0, 6.28), y = CURB): void => { l.push({ x, y, z, yaw }); }, { hidrante, caixa_eletrica: caixa } = f.fixed, { lixeira, papelao, cone } = f.loose;
  P(hidrante, -33.6, -9.6, -1.57); P(hidrante, 33.6, 16, 1.57); P(hidrante, -51.4, 31, 1.57); P(hidrante, 6, 49.6, 0); P(hidrante, 20, -49.6, 3.14);
  for (const [x, z] of [[-33.7, -44], [-33.7, 6.6], [-33.6, 43.6], [33.6, -43], [33.6, 43], [-51.4, -20], [-51.3, 42], [-28.6, 9.1], [-26.9, 9], [-22, 12.2], [46.6, 26], [-12, 49.6]] as const) P(lixeira, x, z); for (const [x, z, a] of [[-33.5, 24.4, -1.57], [33.5, -16, 1.57], [-51.4, -40, 1.57], [-24, 8.3, 0]] as const) P(caixa, x, z, a); for (const [x, z] of [[-31.0, 25.2], [-30.8, 24.6], [-25.2, 9.0], [-19.6, 12.1], [-19.0, 11.7], [31, 12], [-54.2, 14.5]] as const) P(papelao, x, z);
  for (const [a, b] of [[0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9]] as const) P(cone, -39.4 + a, -40 + b, r.range(0, 6.28), 0); f.steam.push({ x: -39.4, y: 2.5, z: -40, yaw: 0 }, { x: -42.4, y: 0.05, z: 55.8, yaw: 0 }, { x: 40, y: 0.05, z: -14, yaw: 0 });
  for (const [x, z] of [[-33.4, -33], [-33.4, -19], [-33.4, 0], [-51.7, -32], [-51.7, -8], [-51.7, 19], [33.4, -36], [33.4, -10], [33.4, 28], [46.8, -30], [46.8, 2], [-14, -49.7], [16, 49.7]] as const) P(f.trees, x, z, r.range(0, 6)); f.parked = layout.parked; P(f.fixed.carrinho, 32.75, -23, -Math.PI / 2); return f;
}
const homeSet = homeFurniture(), cache = new Map<Block, Furniture>();
/** Mobiliário de uma quadra: calçadas, metade das ruas em volta e o cruzamento a noroeste. Sempre igual. */
export function furniture(b: Block): Furniture {
  const had = cache.get(b); if (had) return had; const { X, Z } = b.grid, mood = b.grid.mood[b.district]!, f = b.home ? structuredClone(homeSet) : empty(), r = new Random(hash(b.x0, b.z0, 5)); cache.set(b, f);
  if (!b.home) {
    const near = (l: { x: number; z: number }[], x: number, z: number, d: number): boolean => l.some((q) => Math.abs(q.x - x) + Math.abs(q.z - z) < d), posts: { x: number; z: number }[] = [...homeSet.lamps, ...homeSet.trees, ...homeSet.fixed.hidrante, ...homeSet.fixed.caixa_eletrica, ...homeSet.loose.lixeira], free = (x: number, z: number): boolean => !near(posts, x, z, 2), add = (l: Spot[], x: number, z: number, yaw: number): void => { if (!free(x, z)) return; const s = { x, y: CURB, z, yaw }; l.push(s); posts.push(s); };
    // cada lado: ponto ao longo da calçada, com n apontando para a rua
    const sides = [{ x: b.x0, z: b.z0, dx: 0, dz: 1, nx: -1, nz: 0, L: b.z1 - b.z0, w: X[b.i0]!.w }, { x: b.x1, z: b.z0, dx: 0, dz: 1, nx: 1, nz: 0, L: b.z1 - b.z0, w: X[b.i1 + 1]!.w }, { x: b.x0, z: b.z0, dx: 1, dz: 0, nx: 0, nz: -1, L: b.x1 - b.x0, w: Z[b.j0]!.w }, { x: b.x0, z: b.z1, dx: 1, dz: 0, nx: 0, nz: 1, L: b.x1 - b.x0, w: Z[b.j1 + 1]!.w }];
    sides.forEach((s, k) => {
      const at = (t: number, o: number): [number, number] => [s.x + s.dx * t - s.nx * o, s.z + s.dz * t - s.nz * o], yaw = Math.atan2(s.nx, s.nz), green = b.kind === 'parque' || b.kind === 'praca', shore = (k === 0 && b.i0 === 0) || (k === 1 && b.i1 === X.length - 2) || (k === 2 && b.j0 === 0) || (k === 3 && b.j1 === Z.length - 2);
      for (let t = 13 + (k % 2) * 7; t < s.L - 8; t += mood.lamps) { const [x, z] = at(t, 0.65); if (!near(homeSet.lamps, x, z, 14)) add(f.lamps, x, z, yaw); }
      const every = green ? 12 : mood.trees; if (every) for (let t = 9 + r.range(0, 5); t < s.L - 7; t += every + r.range(-2, 3)) { const [x, z] = at(t, 1.1); if (!near(homeSet.trees, x, z, 9)) add(f.trees, x, z, r.range(0, 6.28)); }
      { const [x, z] = at(r.range(12, s.L - 12), 0.9); if (r.chance(0.6)) add(f.fixed.hidrante, x, z, yaw); } { const [x, z] = at(r.range(10, s.L - 10), 1.05); if (r.chance(0.3)) add(f.fixed.caixa_eletrica, x, z, yaw + Math.PI); }
      for (const t of [6.5, s.L - 6.5]) if (r.chance(0.6)) { const [x, z] = at(t + r.range(-0.6, 0.6), 0.9); add(f.loose.lixeira, x, z, r.range(0, 6)); } if (!green && r.chance(0.35)) { const [x, z] = at(r.range(9, s.L - 9), 3.9); for (let i = 0; i < 2; i++) add(f.loose.papelao, x + s.dx * i * 1.1, z + s.dz * i * 1.1, r.range(0, 6)); }
      // estacionados junto ao meio-fio, longe das esquinas
      if (!shore && !((k === 0 && b.grid.noPark.includes(b.i0)) || (k === 1 && b.grid.noPark.includes(b.i1 + 1)))) for (let t = 13; t < s.L - 13; t += 6.4) { if (!r.chance(mood.parked)) continue; const [x, z] = at(t, -1.5); if (Math.abs(x) < 53 && Math.abs(z) < 63) continue; f.parked.push({ at: [x, z], yaw: s.dx ? (s.nz < 0 ? 270 : 90) : s.nx < 0 ? 180 : 0, ...(r.chance(0.07) ? { covered: true } : { paint: r.pick(PAINT) }) }); }
    });
    // carrinhos de comida: sorteio à parte, para não mudar o resto da rua
    if (b.grid.id === 'manhattan') { const c = new Random(hash(b.x0, b.z0, 77)); for (const s of sides) if (c.chance(b.kind === 'praca' ? 0.9 : s.dz ? 0.34 : 0.14)) for (let k = 0; k < 6; k++) { const t = c.range(15, s.L - 15), x = s.x + s.dx * t - s.nx * 1.25, z = s.z + s.dz * t - s.nz * 1.25; if (near(posts, x, z, 3.2) || near(homeSet.lamps, x, z, 4)) continue; const q = { x, y: CURB, z, yaw: Math.atan2(-s.nx, -s.nz) }; f.fixed.carrinho.push(q); posts.push(q); break; } }
    if (b.kind === 'parque') park(b, r, f, posts); if (b.kind === 'praca') square(b, r, f);
    if (r.chance(0.12) && b.i0 > 0) f.steam.push({ x: X[b.i0]!.c + 1.2, y: 0.05, z: b.z0 + 24, yaw: 0 });
  }
  // cruzamentos que pertencem a esta quadra
  if (!mood.signals) return f; const own: [number, number][] = [[b.i0, b.j0]]; if (b.i1 === X.length - 2) own.push([X.length - 1, b.j0]); if (b.j1 === Z.length - 2) own.push([b.i0, Z.length - 1]); if (b.i1 === X.length - 2 && b.j1 === Z.length - 2) own.push([X.length - 1, Z.length - 1]);
  for (const [i, j] of own) if (mood.signals === 1 || (i * 3 + j) % mood.signals === 0) for (const [sx, sz, axis] of [[1, 1, 'z'], [-1, -1, 'z'], [1, -1, 'x'], [-1, 1, 'x']] as const) { const x = sx > 0 ? hi(X[i]!) + 0.7 : lo(X[i]!) - 0.7, z = sz > 0 ? hi(Z[j]!) + 0.7 : lo(Z[j]!) - 0.7; f.signals.push({ x, y: CURB, z, yaw: axis === 'z' ? (sz > 0 ? 0 : Math.PI) : sx > 0 ? Math.PI / 2 : -Math.PI / 2, axis }); }
  return f;
}
export const POND = { x: 0.5, z: 0.36, rx: 38, rz: 46 };
export const pondOf = (b: Block): { x: number; z: number; rx: number; rz: number } => ({ x: b.x0 + (b.x1 - b.x0) * POND.x, z: b.z0 + (b.z1 - b.z0) * POND.z, rx: POND.rx, rz: POND.rz });
/** Caminhos do parque: retas entre entradas, em volta do reservatório. */
export function parkPaths(b: Block): [number, number, number, number][] { const cx = (b.x0 + b.x1) / 2, p = pondOf(b), s = p.z + p.rz + 9, n = p.z - p.rz - 9, w = cx - p.rx - 9, e = cx + p.rx + 9, m = (s + b.z1) / 2; return [[cx, b.z1 - 4, cx, s], [cx, b.z0 + 4, cx, n], [w, n, e, n], [w, s, e, s], [w, n, w, s], [e, n, e, s], [b.x0 + 4, m, b.x1 - 4, m], [b.x0 + 4, p.z, w, p.z], [b.x1 - 4, p.z, e, p.z]]; }
function park(b: Block, r: Random, f: Furniture, posts: { x: number; z: number }[]): void {
  const p = pondOf(b), paths = parkPaths(b), off = (x: number, z: number): number => Math.min(...paths.map(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); }));
  for (let i = 0; i < 900 && f.trees.length < 210; i++) { const x = r.range(b.x0 + 7, b.x1 - 7), z = r.range(b.z0 + 7, b.z1 - 7); if (off(x, z) < 3 || Math.hypot((x - p.x) / (p.rx + 4), (z - p.z) / (p.rz + 4)) < 1 || posts.some((q) => Math.hypot(q.x - x, q.z - z) < 5.5)) continue; const s = { x, y: CURB, z, yaw: r.range(0, 6.28) }; f.trees.push(s); posts.push(s); }
  for (const [ax, az, bx, bz] of paths) { const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; for (let t = 9; t < L - 5; t += 24) { const x = ax + dx * t, z = az + dz * t; f.lamps.push({ x: x + dz * 2.4, y: CURB, z: z - dx * 2.4, yaw: Math.atan2(-dz, dx) }); f.fixed.banco.push({ x: x + dx * 7 - dz * 2.3, y: CURB, z: z + dz * 7 + dx * 2.3, yaw: Math.atan2(dz, -dx) }); } }
}
function square(b: Block, r: Random, f: Furniture): void {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; for (const sx of [-1, 1]) for (let z = b.z0 + 15; z < b.z1 - 12; z += 11) { f.trees.push({ x: cx + sx * 17, y: CURB, z, yaw: r.range(0, 6) }); f.fixed.banco.push({ x: cx + sx * 13, y: CURB, z: z + 5, yaw: (-sx * Math.PI) / 2 }); }
  for (const [x, z, a] of [[-7.5, -15, 1.57], [7.5, 13, -1.57]] as const) f.fixed.carrinho.push({ x: cx + x, y: CURB, z: cz + z, yaw: a }); for (const [x, z] of [[-9, -24], [9, -24], [-9, 24], [9, 24]] as const) f.lamps.push({ x: cx + x, y: CURB, z: cz + z, yaw: Math.atan2(-x, 0) });
}
