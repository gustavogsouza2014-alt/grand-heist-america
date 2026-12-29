import { findRoute, follow, type Point } from './route';
/** Destino marcado no mapa e a rota até ele, refeita quando o jogador sai do caminho. */
export class Nav {
  goal: { x: number; z: number; name: string } | null = null; route: Point[] = []; left = 0; private wait = 0;
  set(x: number, z: number, name: string, from: Point): void { this.goal = { x, z, name }; this.route = findRoute(from, [x, z]); this.left = follow(this.route, ...from).left; }
  clear(): void { this.goal = null; this.route = []; this.left = 0; }
  /** Devolve verdadeiro no instante da chegada. */
  update(dt: number, x: number, z: number): boolean {
    if (!this.goal) return false; this.wait -= dt; const f = follow(this.route, x, z); this.route = f.rest; this.left = f.left; if (f.left < 14 && f.off < 26) { this.clear(); return true; }
    if (f.off > 30 && this.wait <= 0) { this.wait = 1.5; this.route = findRoute([x, z], [this.goal.x, this.goal.z]); this.left = follow(this.route, x, z).left; } return false;
  }
}
export const metres = (m: number): string => (m >= 950 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`);
