import type { BoxCollider } from '../physics/physics';
import type { Sink } from './buildings';
import { CURB as cb, WATER_Y, type Dock, type Grid } from './grid';
import type { RGB } from './mesher';

/** Cais flutuante para a lancha: abertura na grade, rampa e passarela de madeira rente à água. */
/** Altura do piso do cais. */ export const DECK = WATER_Y + 0.55;
const RAMP = 8, LONG = 14, HALF = 1.5, WOOD: RGB = [0.2, 0.15, 0.1], POLE: RGB = [0.1, 0.075, 0.055], METAL: RGB = [0.075, 0.08, 0.082];
/** Borda da região e sentido para fora. */
const edgeOf = (g: Grid, d: Dock): [number, 1 | -1] => (d.side === 'W' ? [g.shore.x0, -1] : [g.shore.x1, 1]);
/** Vaga da lancha: encostada no cais, com a proa para o rio. */
export function berth(g: Grid, d: Dock): { x: number; y: number; z: number; yaw: number; name: string; quay: [number, number] } { const [e, s] = edgeOf(g, d); return { x: e + s * (RAMP + LONG / 2), y: WATER_Y, z: d.at + s * (HALF + 1.4), yaw: (s * Math.PI) / 2, name: d.name, quay: [e - s * 4, d.at] }; }
export function dockSolids(g: Grid): BoxCollider[] {
  return g.docks.flatMap((d) => {
    const [e, s] = edgeOf(g, d), H = cb - DECK, L = Math.hypot(RAMP, H), out: BoxCollider[] = [{ x: e + s * (RAMP + LONG / 2), y: DECK - 0.6, z: d.at, hx: LONG / 2, hy: 0.6, hz: HALF, friction: 1 }, ...[-0.62, 0.62].map((o) => ({ x: e - s * 0.5, y: cb + 0.5, z: d.at + o, hx: 0.1, hy: 0.5, hz: 0.1 }))];
    // a rampa desce para fora; o topo da laje encosta na calçada e no cais
    const a = Math.atan2(H, RAMP); out.push({ x: e + (s * RAMP) / 2 - s * Math.sin(a) * 0.15, y: (cb + DECK) / 2 - Math.cos(a) * 0.15, z: d.at, hx: HALF, hy: 0.15, hz: L / 2 + 0.02, yaw: (s * Math.PI) / 2, pitch: a, friction: 1 }); for (const o of [-1, 1]) out.push({ x: e + (s * RAMP) / 2, y: -0.4, z: d.at + o * (HALF + 0.05), hx: RAMP / 2, hy: 1.65, hz: 0.05 }); return out;
  });
}
export function buildDock(k: Sink, g: Grid, d: Dock): void {
  const [e, s] = edgeOf(g, d), l = k.get('liso', ''), f = k.get('fino', ''), z = d.at, H = cb - DECK, n = 16; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; l.box(e + s * RAMP * t, cb - H * t - 0.09, z, RAMP / n - 0.03, 0.09, HALF * 2, i % 2 ? WOOD : [0.17, 0.125, 0.085]); }
  for (const o of [-1, 1]) { l.tube([e, cb - 0.2, z + o * 1.35], [e + s * RAMP, DECK - 0.2, z + o * 1.35], 0.1, 0.1, METAL, 4); l.tube([e, cb + 1, z + o * HALF], [e + s * RAMP, DECK + 1, z + o * HALF], 0.035, 0.035, METAL, 5); for (let i = 0; i <= 4; i++) { const t = i / 4, y = cb - H * t; l.box(e + s * RAMP * t, y, z + o * HALF, 0.05, 1, 0.05, METAL); } }
  const x0 = e + s * RAMP, m = 35; for (let i = 0; i < m; i++) l.box(x0 + (s * LONG * (i + 0.5)) / m, DECK - 0.06, z, LONG / m - 0.02, 0.06, HALF * 2, i % 3 ? WOOD : [0.23, 0.175, 0.12]); l.box(x0 + (s * LONG) / 2, DECK - 0.75, z, LONG - 0.3, 0.68, HALF * 2 - 0.25, [0.07, 0.075, 0.075]);
  for (const o of [-1, 1]) { for (const q of [0.4, LONG / 2, LONG - 0.4]) { l.tube([x0 + s * q, -5, z + o * (HALF - 0.14)], [x0 + s * q, DECK + 1.15, z + o * (HALF - 0.14)], 0.13, 0.12, POLE, 7); l.box(x0 + s * q, DECK + 1.15, z + o * (HALF - 0.14), 0.3, 0.05, 0.3, [0.4, 0.4, 0.37]); } for (const q of [3.4, LONG - 3.4]) { f.box(x0 + s * q, DECK, z + o * (HALF - 0.16), 0.06, 0.07, 0.06, METAL); f.box(x0 + s * q, DECK + 0.07, z + o * (HALF - 0.16), 0.3, 0.04, 0.05, METAL); } }
  // dois postes baixos: passa gente, não passa carro
  for (const o of [-0.62, 0.62]) l.box(e - s * 0.5, cb, z + o, 0.18, 0.95, 0.18, [0.45, 0.33, 0.05]); const p = x0 + s * (LONG - 0.35); l.tube([p, DECK, z], [p, DECK + 2.5, z], 0.045, 0.04, METAL, 6); k.get('luz', '').box(p, DECK + 2.5, z, 0.2, 0.22, 0.2, [1, 0.72, 0.4]);
}
