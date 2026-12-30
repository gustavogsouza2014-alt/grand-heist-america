import { WALK, type Grid } from '../world/grid';
/** Linha reta entre dois pontos, livre de quadras de prédios. */
export function sightline(g: Grid, e: { x: number; z: number }, x: number, z: number): boolean {
  const dx = x - e.x, dz = z - e.z; for (const b of g.blocks) { if (b.kind !== 'predios') continue; let a = 0, c = 1; const cut = (p: number, d: number, lo: number, hi: number): void => { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) c = -1; return; } const m = (lo - p) / d, n = (hi - p) / d; a = Math.max(a, Math.min(m, n)); c = Math.min(c, Math.max(m, n)); }; cut(e.x, dx, b.x0 + WALK, b.x1 - WALK); if (a < c) cut(e.z, dz, b.z0 + WALK, b.z1 - WALK); if (a < c && c > 0) return false; } return true;
}
