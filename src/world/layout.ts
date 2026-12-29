import data from '../../content/quarteirao.json';
export type Style = 'pedra' | 'tijoloA' | 'tijoloB' | 'tijoloC' | 'ferro' | 'vidro';
export interface Lot { id: string; x: number[]; z: number[]; style: Style; floors: number; shops: number[]; faces: string; escape?: boolean; shed?: boolean; setback?: number }
export interface Parked { at: number[]; yaw: number; paint?: string; covered?: boolean }
export const layout = data as unknown as {
  seed: number; name: string; block: { x: [number, number]; z: [number, number] }; sidewalk: number; curb: number;
  roads: { west: [number, number]; east: [number, number]; north: [number, number]; south: [number, number] };
  limits: { x: [number, number]; z: [number, number] };
  start: { marcus: [number, number, number]; marcusYaw: number; car: [number, number, number]; carYaw: number };
  sun: { azimuth: number; elevation: number }; lots: Lot[]; parked: Parked[];
};
/** Calçadas (retângulos elevados): o quarteirão e os oito vizinhos. */
export interface Rect { x0: number; x1: number; z0: number; z1: number }
const r = layout.roads, FAR = 270;
const xs: [number, number][] = [[-FAR, r.west[0]], [r.west[1], r.east[0]], [r.east[1], FAR]], zs: [number, number][] = [[-FAR, r.north[0]], [r.north[1], r.south[0]], [r.south[1], FAR]];
export const islands: Rect[] = xs.flatMap(([x0, x1]) => zs.map(([z0, z1]) => ({ x0, x1, z0, z1 })));
export const FLOOR: Record<Style, { ground: number; height: number; bay: number }> = { pedra: { ground: 4.8, height: 3.5, bay: 2.9 }, tijoloA: { ground: 4.2, height: 3.15, bay: 2.6 }, tijoloB: { ground: 4.2, height: 3.2, bay: 2.75 }, tijoloC: { ground: 4.4, height: 3.3, bay: 2.7 }, ferro: { ground: 5.0, height: 4.0, bay: 2.8 }, vidro: { ground: 6.2, height: 3.8, bay: 1.7 } };
export const lotHeight = (l: Lot): number => FLOOR[l.style].ground + (l.floors - 1) * FLOOR[l.style].height;
/** Só as ruas (para o minimapa e testes): o ponto está no asfalto? */
export const onRoad = (x: number, z: number): boolean => (x > r.west[0] && x < r.west[1]) || (x > r.east[0] && x < r.east[1]) || (z > r.north[0] && z < r.north[1]) || (z > r.south[0] && z < r.south[1]);
