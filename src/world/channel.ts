import type { BoxCollider } from '../physics/physics';
import { grids } from './atlas';
import { brooklyn, piers } from './brooklyn';
import { crossings, landfill } from './crossings';
import { WATER_Y } from './grid';
import { berth } from './harbor';
import { porto } from './porto';

/** Tudo que a lancha encontra na água: muros da orla, pilares, aterros, píeres e o navio. */
export const moorings = grids.flatMap((g) => g.docks.map((d) => berth(g, d)));
export type Mooring = (typeof moorings)[number];
export const nearestMooring = (x: number, z: number): Mooring => moorings.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
/** Até onde se navega: perto da borda do mar uma corrente empurra de volta. */
export const SEA = { x0: -2550, x1: 1780, z0: -1650, z1: 1480 };
const LOW = -6, block = (x0: number, x1: number, z0: number, z1: number, top: number): BoxCollider => ({ x: (x0 + x1) / 2, y: (LOW + top) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: (top - LOW) / 2, hz: (z1 - z0) / 2, friction: 0.3 }), at = (x: number, z: number, w: number, d: number, top: number): BoxCollider => block(x - w / 2, x + w / 2, z - d / 2, z + d / 2, top);
export function waterSolids(): BoxCollider[] {
  const out = [...grids.map((g) => block(g.shore.x0, g.shore.x1, g.shore.z0, g.shore.z1, -1)), ...landfill.flatMap((r) => [block(r.x0, r.x1, r.z0, r.z0 + 0.6, 0.1), block(r.x0, r.x1, r.z1 - 0.6, r.z1, 0.1), r === landfill[0] ? block(r.x0, r.x0 + 0.6, r.z0, r.z1, 0.1) : block(r.x1 - 0.6, r.x1, r.z0, r.z1, 0.1)]), ...piers.map((p) => at(brooklyn.shore.x0 - p.l / 2, p.z, p.l, 15, 0.05)), at(porto.shore.x1 + 19, 566, 26, 158, 8)];
  for (const l of crossings) { const [X, , Z] = l.pts[0]!, deck = (s: number): number => l.pts[l.at.findIndex((q) => q >= s)]![1] - 1.6; if (l.style === 'pensil') for (const s of [90, 250]) for (const o of [-8.5, 8.5]) out.push(at(X + s, Z + o, 4.4, 4.4, 3)); if (l.style === 'arcos') for (let i = 0; i <= 4; i++) out.push(at(X + 22 + i * 74, Z, 5.4, 17.5, deck(22 + i * 74))); if (l.style === 'baixa') for (const s of [20, 41, 62, 83]) out.push(at(X, Z + s, 14.4, 1.8, deck(s))); if (l.style === 'trelica') l.pts.forEach((p, i) => { if (i % 10 === 5) out.push(at(p[0], p[2], 3, 15.4, Math.max(WATER_Y + 1, p[1] - 1.6))); }); }
  return out;
}
