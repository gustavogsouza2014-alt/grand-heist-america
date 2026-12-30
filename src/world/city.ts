import { Random } from '../core/random';
import { Grid, hash, road, WALK, type Block, type Road, type Special } from './grid';
import { FLOOR, layout, type Lot, type Rect, type Style } from './layout';

export type District = 'centro' | 'financeiro' | 'norte';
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
/** Quadras especiais: ocupam uma ou mais casas da malha. */
const SPECIAL: Special[] = [
  { i0: 5, i1: 6, j0: 2, j1: 4, kind: 'parque' }, { i0: 2, i1: 2, j0: 6, j1: 6, kind: 'torre' }, { i0: 4, i1: 4, j0: 10, j1: 10, kind: 'praca' }, { i0: 7, i1: 7, j0: 13, j1: 13, kind: 'praca' },
];
export const DISTRICT: Record<District, string> = { centro: 'Centro', financeiro: 'Distrito Financeiro', norte: 'Alto Norte' };
export const district = (_: number, z: number): District => (z > 420 ? 'financeiro' : z < -225 ? 'norte' : 'centro');
/** Travessias que saem da ilha: duas pontes a leste, o túnel e a ponte de Alder a oeste. */
export const CROSS = { meridiano: -221, arcos: 322, tunel: 322, alder: -625 };
export const manhattan = new Grid('manhattan', 'Manhattan', X, Z, { special: SPECIAL, home: HOME, areas: DISTRICT, district, gates: [{ side: 'E', at: CROSS.meridiano }, { side: 'E', at: CROSS.arcos }, { side: 'W', at: CROSS.tunel }, { side: 'W', at: CROSS.alder }], docks: [{ side: 'W', at: 56, name: 'Cais Oeste' }, { side: 'E', at: 56, name: 'Cais Leste' }], mood: { centro: { trees: 18, parked: 0.3, lamps: 27, signals: 1 }, financeiro: { trees: 26, parked: 0.3, lamps: 27, signals: 1 }, norte: { trees: 12, parked: 0.42, lamps: 27, signals: 1 } } });
export const SHORE: Rect = manhattan.shore, blocks: Block[] = manhattan.blocks;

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
          out.push({ id: `${b.id}.${n++}`, x: alongX ? [p, q] : [c0, c1], z: alongX ? [c0, c1] : [p, q], faces, shops: Array.from({ length: m }, () => r.int(0, SHOPS - 1)), ...pickLot(r, b.district as District, q - p, depth, first || last) });
        }
      } at = e;
    }
  }
  return out;
}

for (const b of blocks) {
  if (b.home) b.lots = layout.lots.filter((l) => l.x[0]! >= -30 && l.x[1]! <= 30 && l.z[0]! >= -46 && l.z[1]! <= 46); else if (b.kind === 'predios') b.lots = fill(b);
  if (b.kind === 'torre') b.lots = [{ id: 'HALE', x: [-170, -136], z: [-182, -160], style: 'hale', floors: 56, shops: [], faces: 'SWEN' }];
}
export const blockAt = (i: number, j: number): Block | undefined => manhattan.blockAt(i, j);
/** Altura total de um lote, com o recuo. */
export const lotTop = (l: Lot): number => FLOOR[l.style].ground + (l.floors - 1) * FLOOR[l.style].height;
