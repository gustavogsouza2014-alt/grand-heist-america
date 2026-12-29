import { Color } from 'three';
import { grids } from './atlas';
import { rectDistance, type RegionId } from './grid';
import { LAND } from './terrain';

/** Ar de cada região. As cores se misturam nas pontes e estradas, conforme a distância. */
export interface Air { fog: Color; density: number; sun: Color; power: number; sky: Color; hemi: number; env: number; /** 1 é noite: estrelas, lua e faróis. */ night: number; halo: Color }
const air = (fog: string, density: number, sun: string, power: number, sky: [number, number, number], hemi: number, env: number, night: number, halo: [number, number, number]): Air => ({ fog: new Color(fog), density, sun: new Color(sun), power, sky: new Color(...sky), hemi, env, night, halo: new Color(...halo) });
export const AIR: Record<RegionId, Air> = {
  manhattan: air('#77809a', 0.0037, '#ffb873', 7.5, [1.05, 1, 1.02], 0.35, 1.15, 0, [3.6, 2.1, 1]),
  brooklyn: air('#9b7f6a', 0.0036, '#ffa650', 8.4, [1.2, 0.98, 0.86], 0.34, 1.15, 0, [4.4, 2.2, 0.8]),
  queens: air('#94907f', 0.0042, '#ffcf98', 6.6, [1, 0.99, 0.94], 0.44, 1.2, 0, [2.4, 1.8, 1.15]),
  porto: air('#646c72', 0.0082, '#d3bfa8', 3.1, [0.5, 0.47, 0.44], 0.5, 1.15, 0.35, [1.1, 0.95, 0.8]),
  interior: air('#1b2638', 0.0040, '#86a2d8', 2.3, [0.10, 0.145, 0.27], 0.42, 1.15, 1, [1.5, 1.6, 1.8]),
};
const zones = [...grids.map((g) => ({ id: g.id, r: g.shore })), { id: 'interior' as RegionId, r: LAND }], SOFT = 60, CUT = 1 / 500 ** 2;
/** Peso de cada região num ponto. A soma é sempre 1, e a troca ocupa a travessia inteira. */
export function weights(x: number, z: number): { id: RegionId; w: number }[] { const l = zones.map((q) => ({ id: q.id, d: rectDistance(q.r, x, z), w: 0 })); let sum = 0; for (const q of l) { q.w = Math.max(0, 1 / (q.d + SOFT) ** 2 - CUT); sum += q.w; } if (sum < 1e-9) { l.sort((a, b) => a.d - b.d); return [{ id: l[0]!.id, w: 1 }]; } return l.filter((q) => q.w > 0).map((q) => ({ id: q.id, w: q.w / sum })); }
const UNDER = { fog: new Color('#5a4630'), density: 0.0062 };
/** Mistura o ar do ponto em `out`. `roof`: quanto o túnel cobre. */
export function blend(out: Air, x: number, z: number, roof: number): Air {
  out.fog.setRGB(0, 0, 0); out.sun.setRGB(0, 0, 0); out.sky.setRGB(0, 0, 0); out.halo.setRGB(0, 0, 0); out.density = out.power = out.hemi = out.env = out.night = 0; for (const { id, w } of weights(x, z)) { const a = AIR[id]; for (const k of ['fog', 'sun', 'sky', 'halo'] as const) { out[k].r += a[k].r * w; out[k].g += a[k].g * w; out[k].b += a[k].b * w; } for (const k of ['density', 'power', 'hemi', 'env', 'night'] as const) out[k] += a[k] * w; }
  if (roof > 0) { out.fog.lerp(UNDER.fog, roof); out.density += (UNDER.density - out.density) * roof; out.power *= 1 - roof; out.hemi *= 1 + roof * 0.6; out.env *= 1 - 0.72 * roof; out.night = Math.max(out.night, roof); } return out;
}
export const blankAir = (): Air => air('#000000', 0, '#000000', 0, [0, 0, 0], 0, 0, 0, [0, 0, 0]);
