import { Random } from '../core/random';
import { FLOOR, layout, type Lot, type Parked, type Rect, type Style } from './layout';

/** Uma rua reta: c é o centro, w a largura. As de X correm de norte a sul; as de Z, de leste a oeste. */
export interface Road { c: number; w: number; name: string }
export type District = 'centro' | 'financeiro' | 'norte';
export type Kind = 'predios' | 'parque' | 'praca' | 'torre';
export interface Block extends Rect { id: string; i0: number; i1: number; j0: number; j1: number; kind: Kind; district: District; lots: Lot[]; home: boolean }
export interface Spot { x: number; y: number; z: number; yaw: number }
export type LooseKind = 'lixeira' | 'papelao' | 'cone';
export type FixedKind = 'hidrante' | 'caixa_eletrica' | 'banco';
export interface Furniture { lamps: Spot[]; trees: Spot[]; signals: (Spot & { axis: 'x' | 'z' })[]; steam: Spot[]; loose: Record<LooseKind, Spot[]>; fixed: Record<FixedKind, Spot[]>; parked: Parked[] }
export const SEED = layout.seed, WALK = layout.sidewalk, CURB = layout.curb;

const road = (a: number, b: number, name: string): Road => ({ c: (a + b) / 2, w: b - a, name });
/** Avenidas, do rio Oeste ao rio Leste. As duas do meio são as do primeiro quarteirão. */
export const X: Road[] = [
  road(-344.5, -328.5, 'West Quay'), road(-271.5, -260.5, 'Harrow Ave'), road(-203.5, -187.5, 'Selden Ave'), road(-118.5, -107.5, 'Brandt Ave'), road(-50.5, -34.5, 'Corliss Ave'),
  road(34.5, 45.5, 'Pruitt Ave'), road(102.5, 118.5, 'Dunmore Ave'), road(187.5, 198.5, 'Ashby Ave'), road(255.5, 266.5, 'Kellan Ave'), road(323.5, 339.5, 'East Quay'),
];
const south = [road(50.5, 61.5, 'E 41 St'), road(114.5, 125.5, 'E 40 St')], north = [road(-61.5, -50.5, 'E 42 St'), road(-125.5, -114.5, 'E 43 St')];
for (let k = 1; k <= 6; k++) { const a = 114.5 + k * 101; south.push(road(a, a + 11, `E ${40 - k} St`)); north.push(road(-a - 11, -a, `E ${43 + k} St`)); }
south.push(road(821.5, 837.5, 'South Quay')); north.push(road(-837.5, -821.5, 'North Quay'));
export const Z: Road[] = [...north.reverse(), ...south];
export const HOME = { i: 4, j: 8 };
/** Borda da ilha: calçadão, grade e água. */
export const SHORE: Rect = { x0: X[0]!.c - X[0]!.w / 2 - 10, x1: X.at(-1)!.c + X.at(-1)!.w / 2 + 10, z0: Z[0]!.c - Z[0]!.w / 2 - 10, z1: Z.at(-1)!.c + Z.at(-1)!.w / 2 + 10 };
export const WATER_Y = -2.6;
export const lo = (r: Road): number => r.c - r.w / 2, hi = (r: Road): number => r.c + r.w / 2;

/** Quadras especiais: ocupam uma ou mais casas da malha. */
const SPECIAL: { i0: number; i1: number; j0: number; j1: number; kind: Kind }[] = [
  { i0: 5, i1: 6, j0: 2, j1: 4, kind: 'parque' }, { i0: 2, i1: 2, j0: 6, j1: 6, kind: 'torre' }, { i0: 4, i1: 4, j0: 10, j1: 10, kind: 'praca' }, { i0: 7, i1: 7, j0: 13, j1: 13, kind: 'praca' },
];
const district = (z: number): District => (z > 420 ? 'financeiro' : z < -225 ? 'norte' : 'centro');
export const hash = (...n: number[]): number => n.reduce((a, b) => Math.imul(a ^ Math.round(b * 8), 0x5bd1e995) ^ (a >>> 13), SEED) >>> 1;

const SHOPS = 16;
function pickLot(r: Random, d: District, len: number, depth: number, corner: boolean): Pick<Lot, 'style' | 'floors' | 'setback' | 'escape'> {
  const brick = (): Style => r.pick(['tijoloA', 'tijoloB', 'tijoloC'] as const);
  if (d === 'financeiro') { if (len > 27) return r.chance(0.6) ? { style: 'vidro', floors: r.int(20, 42) } : { style: 'pedra', floors: r.int(18, 34), setback: r.int(7, 11) }; const style = r.pick(['pedra', 'pedra', 'ferro', 'vidro', 'tijoloC'] as const); return { style, floors: style === 'vidro' ? r.int(11, 18) : r.int(6, 15) }; }
  if (d === 'norte') { if (corner && depth > 20 && r.chance(0.45)) return { style: r.pick(['pedra', 'tijoloC'] as const), floors: r.int(10, 16), setback: r.chance(0.4) ? 8 : undefined }; const style = brick(); return { style, floors: r.int(4, 6), escape: r.chance(0.25) }; }
  if (r.chance(0.12)) return { style: 'vidro', floors: r.int(14, 26) };
  if (r.chance(0.2)) return { style: 'pedra', floors: r.int(9, 18), setback: r.chance(0.6) ? 8 : undefined };
  const style = r.chance(0.22) ? 'ferro' : brick(); return { style, floors: r.int(5, 9), escape: style !== 'ferro' && r.chance(0.4) };
}
/** Preenche uma quadra com duas fileiras de prédios, respeitando os que já foram desenhados à mão. */
function fill(b: Block): Lot[] {
  const r = new Random(hash(b.x0, b.z0)), x0 = b.x0 + WALK, x1 = b.x1 - WALK, z0 = b.z0 + WALK, z1 = b.z1 - WALK, w = x1 - x0, d = z1 - z0, alongX = w > d, depth = alongX ? d / 2 : w > 52 ? 26 : w / 2;
  const fixed = layout.lots.filter((l) => l.x[0]! > b.x0 && l.x[1]! < b.x1 && l.z[0]! > b.z0 && l.z[1]! < b.z1), out: Lot[] = [...fixed]; let n = 0;
  for (const side of [0, 1]) {
    const c0 = alongX ? (side ? z1 - depth : z0) : side ? x1 - depth : x0, c1 = c0 + depth, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1; let at = a0;
    const taken = fixed.filter((l) => { const q = alongX ? l.z : l.x; return q[0]! < c1 - 1 && q[1]! > c0 + 1; }).map((l) => (alongX ? l.x : l.z) as [number, number]).sort((a, b2) => a[0] - b2[0]);
    for (const [s, e] of [...taken, [a1, a1] as [number, number]]) {
      const gap = s - at; if (gap > 7) {
        const big = b.district === 'financeiro' && r.chance(0.65), want = big ? r.range(30, 46) : b.district === 'norte' ? r.range(11, 17) : r.range(15, 24), k = Math.max(1, Math.round(gap / want)), cuts = Array.from({ length: k + 1 }, (_, i) => at + (gap * i) / k + (i && i < k ? r.range(-0.12, 0.12) * (gap / k) : 0));
        for (let i = 0; i < k; i++) {
          const p = cuts[i]!, q = cuts[i + 1]!, first = p <= a0 + 0.1, last = q >= a1 - 0.1, faces = alongX ? (side ? 'S' : 'N') + (first ? 'W' : '') + (last ? 'E' : '') : (side ? 'E' : 'W') + (first ? 'N' : '') + (last ? 'S' : ''), m = Math.max(1, Math.round((q - p) / 9));
          out.push({ id: `${b.id}.${n++}`, x: alongX ? [p, q] : [c0, c1], z: alongX ? [c0, c1] : [p, q], faces, shops: Array.from({ length: m }, () => r.int(0, SHOPS - 1)), ...pickLot(r, b.district, q - p, depth, first || last) });
        }
      } at = e;
    }
  }
  return out;
}

export const blocks: Block[] = []; const cellBlock = new Map<string, Block>();
for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
  if (cellBlock.has(`${i},${j}`)) continue; const s = SPECIAL.find((q) => q.i0 === i && q.j0 === j) ?? { i0: i, i1: i, j0: j, j1: j, kind: 'predios' as Kind };
  const b: Block = { id: `${i}-${j}`, ...s, x0: hi(X[s.i0]!), x1: lo(X[s.i1 + 1]!), z0: hi(Z[s.j0]!), z1: lo(Z[s.j1 + 1]!), lots: [], district: 'centro', home: i === HOME.i && j === HOME.j }; b.district = district((b.z0 + b.z1) / 2);
  if (b.home) b.lots = layout.lots.filter((l) => l.x[0]! >= -30 && l.x[1]! <= 30 && l.z[0]! >= -46 && l.z[1]! <= 46); else if (b.kind === 'predios') b.lots = fill(b);
  if (b.kind === 'torre') b.lots = [{ id: 'HALE', x: [-170, -136], z: [-182, -160], style: 'hale', floors: 56, shops: [], faces: 'SWEN' }];
  blocks.push(b); for (let p = s.i0; p <= s.i1; p++) for (let q = s.j0; q <= s.j1; q++) cellBlock.set(`${p},${q}`, b);
}
export const blockAt = (i: number, j: number): Block | undefined => cellBlock.get(`${i},${j}`);
/** O trecho da avenida i entre as ruas j e j+1 existe? Dentro do parque, não. */
export const hasV = (i: number, j: number): boolean => { if (j < 0 || j >= Z.length - 1) return false; const a = blockAt(i - 1, j), b = blockAt(i, j); return !(a && a === b); };
export const hasH = (i: number, j: number): boolean => { if (i < 0 || i >= X.length - 1) return false; const a = blockAt(i, j - 1), b = blockAt(i, j); return !(a && a === b); };

const inside = (r: Rect, x: number, z: number, m = 0): boolean => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
export const onIsland = (x: number, z: number): boolean => inside(SHORE, x, z);
export const rectDistance = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
export const blockOf = (x: number, z: number): Block | null => blocks.find((b) => inside(b, x, z)) ?? null;
/** O ponto está no asfalto? */
export const onRoad = (x: number, z: number): boolean => inside({ x0: lo(X[0]!), x1: hi(X.at(-1)!), z0: lo(Z[0]!), z1: hi(Z.at(-1)!) }, x, z) && !blockOf(x, z);
const nearest = (l: Road[], v: number): number => { let b = 0; l.forEach((r, i) => { if (Math.abs(r.c - v) < Math.abs(l[b]!.c - v)) b = i; }); return b; };
export const nearestX = (x: number): number => nearest(X, x), nearestZ = (z: number): number => nearest(Z, z);
/** Nome do lugar para o jogador: praça, parque ou esquina. */
export function placeName(x: number, z: number): string {
  const b = blockOf(x, z); if (b?.kind === 'parque') return 'Parque do Reservatório'; if (b?.kind === 'praca') return b.district === 'financeiro' ? 'Praça da Balança' : 'Praça dos Estivadores'; if (b?.kind === 'torre') return 'Torre Halewarden';
  return `${X[nearestX(x)]!.name} com ${Z[nearestZ(z)]!.name}`;
}
export const DISTRICT: Record<District, string> = { centro: 'Centro', financeiro: 'Distrito Financeiro', norte: 'Alto Norte' };
export interface Place { name: string; note: string; x: number; z: number }
/** Lugares do mapa grande. */
export const places: Place[] = [
  { name: 'Quarteirão de Corliss', note: 'Onde Marcus começa', x: -39.4, z: 3 }, { name: 'Torre Halewarden', note: 'Sede de Victor Hale', x: -153, z: -120 }, { name: 'Parque do Reservatório', note: 'Alto Norte', x: 116, z: -322 }, { name: 'Praça dos Estivadores', note: 'Centro', x: 0, z: 221 },
  { name: 'Praça da Balança', note: 'Distrito Financeiro', x: 227, z: 625 }, { name: 'Ponte do Meridiano', note: 'Para Queens. Em obras', x: 331.5, z: -221 }, { name: 'Ponte dos Arcos', note: 'Para o Brooklyn. Em obras', x: 331.5, z: 322 }, { name: 'Cais Oeste', note: 'Vista para Nova Jersey', x: -336.5, z: 56 },
];

const PAINT = ['#7b2a22', '#22262b', '#b9b4a6', '#2b3a4d', '#8c8f8d', '#3f4438', '#6d5334', '#d0cbc0', '#30343a', '#4d2b2a', '#4a5c5c', '#2d2f33', '#8d8778', '#39424e'];
const empty = (): Furniture => ({ lamps: [], trees: [], signals: [], steam: [], loose: { lixeira: [], papelao: [], cone: [] }, fixed: { hidrante: [], caixa_eletrica: [], banco: [] }, parked: [] });
/** Mobiliário do primeiro quarteirão, colocado à mão na etapa 2. */
function homeFurniture(): Furniture {
  const f = empty(), { west, east, north: n, south: s } = layout.roads, r = new Random(SEED + 99), L = (x: number, z: number, nx: number, nz: number): void => { f.lamps.push({ x, y: CURB, z, yaw: Math.atan2(nx, nz) }); };
  for (const z of [-38, -15, 11, 36]) L(west[1] + 0.65, z, -1, 0); for (const z of [-27, -2, 24]) L(west[0] - 0.65, z, 1, 0); for (const z of [-34, -6, 22, 44]) L(east[0] - 0.65, z, 1, 0); for (const z of [-42, -18, 8, 34]) L(east[1] + 0.65, z, -1, 0); for (const x of [-20, 4, 26]) { L(x, n[1] + 0.65, 0, -1); L(x - 8, s[0] - 0.65, 0, 1); }
  const P = (l: Spot[], x: number, z: number, yaw = r.range(0, 6.28), y = CURB): void => { l.push({ x, y, z, yaw }); }, { hidrante, caixa_eletrica: caixa } = f.fixed, { lixeira, papelao, cone } = f.loose;
  P(hidrante, -33.6, -9.6, -1.57); P(hidrante, 33.6, 16, 1.57); P(hidrante, -51.4, 31, 1.57); P(hidrante, 6, 49.6, 0); P(hidrante, 20, -49.6, 3.14);
  for (const [x, z] of [[-33.7, -44], [-33.7, 6.6], [-33.6, 43.6], [33.6, -43], [33.6, 43], [-51.4, -20], [-51.3, 42], [-28.6, 9.1], [-26.9, 9], [-22, 12.2], [46.6, 26], [-12, 49.6]] as const) P(lixeira, x, z); for (const [x, z, a] of [[-33.5, 24.4, -1.57], [33.5, -16, 1.57], [-51.4, -40, 1.57], [-24, 8.3, 0]] as const) P(caixa, x, z, a); for (const [x, z] of [[-31.0, 25.2], [-30.8, 24.6], [-25.2, 9.0], [-19.6, 12.1], [-19.0, 11.7], [31, 12], [-54.2, 14.5]] as const) P(papelao, x, z);
  for (const [a, b] of [[0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9]] as const) P(cone, -39.4 + a, -40 + b, r.range(0, 6.28), 0); f.steam.push({ x: -39.4, y: 2.5, z: -40, yaw: 0 }, { x: -42.4, y: 0.05, z: 55.8, yaw: 0 }, { x: 40, y: 0.05, z: -14, yaw: 0 });
  for (const [x, z] of [[-33.4, -33], [-33.4, -19], [-33.4, 0], [-51.7, -32], [-51.7, -8], [-51.7, 19], [33.4, -36], [33.4, -10], [33.4, 28], [46.8, -30], [46.8, 2], [-14, -49.7], [16, 49.7]] as const) P(f.trees, x, z, r.range(0, 6)); f.parked = layout.parked; return f;
}
const homeSet = homeFurniture(), cache = new Map<Block, Furniture>();
/** Mobiliário de uma quadra: calçadas, metade das ruas em volta e o cruzamento a noroeste. Sempre igual. */
export function furniture(b: Block): Furniture {
  const had = cache.get(b); if (had) return had; const f = b.home ? structuredClone(homeSet) : empty(), r = new Random(hash(b.x0, b.z0, 5)); cache.set(b, f);
  if (!b.home) {
    const near = (l: { x: number; z: number }[], x: number, z: number, d: number): boolean => l.some((q) => Math.abs(q.x - x) + Math.abs(q.z - z) < d), posts: { x: number; z: number }[] = [...homeSet.lamps, ...homeSet.trees, ...homeSet.fixed.hidrante, ...homeSet.fixed.caixa_eletrica, ...homeSet.loose.lixeira], free = (x: number, z: number): boolean => !near(posts, x, z, 2), add = (l: Spot[], x: number, z: number, yaw: number): void => { if (!free(x, z)) return; const s = { x, y: CURB, z, yaw }; l.push(s); posts.push(s); };
    // cada lado: ponto ao longo da calçada, com n apontando para a rua
    const sides = [{ x: b.x0, z: b.z0, dx: 0, dz: 1, nx: -1, nz: 0, L: b.z1 - b.z0, w: X[b.i0]!.w }, { x: b.x1, z: b.z0, dx: 0, dz: 1, nx: 1, nz: 0, L: b.z1 - b.z0, w: X[b.i1 + 1]!.w }, { x: b.x0, z: b.z0, dx: 1, dz: 0, nx: 0, nz: -1, L: b.x1 - b.x0, w: Z[b.j0]!.w }, { x: b.x0, z: b.z1, dx: 1, dz: 0, nx: 0, nz: 1, L: b.x1 - b.x0, w: Z[b.j1 + 1]!.w }];
    sides.forEach((s, k) => {
      const at = (t: number, o: number): [number, number] => [s.x + s.dx * t - s.nx * o, s.z + s.dz * t - s.nz * o], yaw = Math.atan2(s.nx, s.nz), green = b.kind !== 'predios', shore = (k === 0 && b.i0 === 0) || (k === 1 && b.i1 === X.length - 2) || (k === 2 && b.j0 === 0) || (k === 3 && b.j1 === Z.length - 2);
      for (let t = 13 + (k % 2) * 7; t < s.L - 8; t += 27) { const [x, z] = at(t, 0.65); if (!near(homeSet.lamps, x, z, 14)) add(f.lamps, x, z, yaw); }
      const every = b.district === 'norte' || green ? 12 : b.district === 'financeiro' ? 26 : 18; for (let t = 9 + r.range(0, 5); t < s.L - 7; t += every + r.range(-2, 3)) { const [x, z] = at(t, 1.1); if (!near(homeSet.trees, x, z, 9)) add(f.trees, x, z, r.range(0, 6.28)); }
      { const [x, z] = at(r.range(12, s.L - 12), 0.9); if (r.chance(0.6)) add(f.fixed.hidrante, x, z, yaw); } { const [x, z] = at(r.range(10, s.L - 10), 1.05); if (r.chance(0.3)) add(f.fixed.caixa_eletrica, x, z, yaw + Math.PI); }
      for (const t of [6.5, s.L - 6.5]) if (r.chance(0.6)) { const [x, z] = at(t + r.range(-0.6, 0.6), 0.9); add(f.loose.lixeira, x, z, r.range(0, 6)); } if (!green && r.chance(0.35)) { const [x, z] = at(r.range(9, s.L - 9), 3.9); for (let i = 0; i < 2; i++) add(f.loose.papelao, x + s.dx * i * 1.1, z + s.dz * i * 1.1, r.range(0, 6)); }
      // estacionados junto ao meio-fio, longe das esquinas
      if (!shore) for (let t = 13; t < s.L - 13; t += 6.4) { if (!r.chance(b.district === 'norte' ? 0.42 : 0.3)) continue; const [x, z] = at(t, -1.5); if (Math.abs(x) < 53 && Math.abs(z) < 63) continue; f.parked.push({ at: [x, z], yaw: s.dx ? (s.nz < 0 ? 270 : 90) : s.nx < 0 ? 180 : 0, ...(r.chance(0.07) ? { covered: true } : { paint: r.pick(PAINT) }) }); }
    });
    if (b.kind === 'parque') park(b, r, f, posts); if (b.kind === 'praca') square(b, r, f);
    if (r.chance(0.12) && b.i0 > 0) f.steam.push({ x: X[b.i0]!.c + 1.2, y: 0.05, z: b.z0 + 24, yaw: 0 });
  }
  // cruzamentos que pertencem a esta quadra
  const own: [number, number][] = [[b.i0, b.j0]]; if (b.i1 === X.length - 2) own.push([X.length - 1, b.j0]); if (b.j1 === Z.length - 2) own.push([b.i0, Z.length - 1]); if (b.i1 === X.length - 2 && b.j1 === Z.length - 2) own.push([X.length - 1, Z.length - 1]);
  for (const [i, j] of own) for (const [sx, sz, axis] of [[1, 1, 'z'], [-1, -1, 'z'], [1, -1, 'x'], [-1, 1, 'x']] as const) { const x = sx > 0 ? hi(X[i]!) + 0.7 : lo(X[i]!) - 0.7, z = sz > 0 ? hi(Z[j]!) + 0.7 : lo(Z[j]!) - 0.7; f.signals.push({ x, y: CURB, z, yaw: axis === 'z' ? (sz > 0 ? 0 : Math.PI) : sx > 0 ? Math.PI / 2 : -Math.PI / 2, axis }); }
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
  for (const [x, z] of [[-9, -24], [9, -24], [-9, 24], [9, 24]] as const) f.lamps.push({ x: cx + x, y: CURB, z: cz + z, yaw: Math.atan2(-x, 0) });
}
/** Altura total de um lote, com o recuo. */
export const lotTop = (l: Lot): number => FLOOR[l.style].ground + (l.floors - 1) * FLOOR[l.style].height;
