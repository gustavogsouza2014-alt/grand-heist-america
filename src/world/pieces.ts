import { Random } from '../core/random';
import type { Mesher, RGB } from './mesher';
/** Células do conjunto de marcas: u0, v0, u1, v1. */
const cell = (x: number, y: number, w: number, h: number): number[] => [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024];
export const MARK = { white: cell(16, 16, 480, 224), yellow: cell(528, 16, 480, 224), patch: cell(0, 256, 256, 256), oil: cell(256, 256, 256, 256), manhole: cell(512, 256, 256, 256), grate: cell(768, 256, 256, 256), crack: cell(0, 512, 512, 256), glow: cell(512, 512, 256, 256), skid: cell(768, 512, 256, 256), no: cell(512, 768, 128, 192), closed: cell(640, 896, 384, 128), one: cell(896, 768, 128, 128), stripes: cell(0, 960, 640, 64) };
export const uvq = (c: readonly number[]): number[] => [c[0]!, c[1]!, c[2]!, c[1]!, c[2]!, c[3]!, c[0]!, c[3]!];
export const STEEL: RGB = [0.075, 0.08, 0.082];
/** Poste na origem, com o braço para +z: haste, luminária acesa e a mancha de luz cortada no meio-fio. */
export function buildLamp(l: Mesher, light: Mesher, glow: Mesher): void {
  const top = 7.6; l.tube([0, 0, 0], [0, 0.7, 0], 0.17, 0.13, STEEL, 7); l.tube([0, 0.7, 0], [0, top, 0], 0.085, 0.06, STEEL, 6); let p: [number, number, number] = [0, top, 0]; for (let i = 1; i <= 4; i++) { const t = i / 4, q: [number, number, number] = [0, top + 0.75 * Math.sin((t * Math.PI) / 2), 2.3 * t]; l.tube(p, q, 0.05, 0.045, STEEL, 5); p = q; }
  l.box(0, p[1] - 0.08, 2.58, 0.3, 0.14, 0.72, STEEL); light.box(0, p[1] - 0.115, 2.6, 0.22, 0.035, 0.52, [1, 0.7, 0.36], 0, 1, true);
  const g = 5.4, c = MARK.glow, kerb = 0.65, pool = (z0: number, z1: number, y: number): void => { const w = (z: number): number => c[1]! + ((c[3]! - c[1]!) * (2.6 + g - z)) / (2 * g); glow.quad([-g, y, z1], [g, y, z1], [g, y, z0], [-g, y, z0], [c[0]!, w(z1), c[2]!, w(z1), c[2]!, w(z0), c[0]!, w(z0)], [1, 1, 1]); }; pool(kerb, 2.6 + g, 0.018 - 0.15); pool(2.6 - g, kerb, 0.016);
}
export const LAMP_HEAD = { y: 8.1, z: 2.6 };
/** Semáforo na origem, com o braço para -x e a caixa virada para +z. */
export function buildSignal(l: Mesher): void { l.tube([0, 0, 0], [0, 5.95, 0], 0.11, 0.08, STEEL, 7); l.tube([0, 5.55, 0], [-4.2, 5.85, 0], 0.06, 0.04, STEEL, 5); l.box(-4.2, 4.9, 0, 0.36, 1.05, 0.26, [0.05, 0.07, 0.06]); /* caixa do sinal de pedestres */ l.box(0, 2.35, 0, 0.36, 0.42, 0.36, [0.05, 0.07, 0.06]); }
export const SIGNAL_HEAD = { x: -4.2, y: 5.75, z: 0.14 };
/** Sinal de pedestres: altura do centro e distância do poste até o vidro. */
export const WALK_HEAD = { y: 2.56, out: 0.186, size: 0.3 };
/** Banco de praça, virado para +z. */
export function buildBench(l: Mesher): void { const w: RGB = [0.15, 0.09, 0.05]; for (const x of [-0.75, 0.75]) l.box(x, 0, 0, 0.07, 0.42, 0.45, STEEL); for (let i = 0; i < 3; i++) l.box(0, 0.42, -0.15 + i * 0.16, 1.8, 0.05, 0.13, w); for (let i = 0; i < 2; i++) l.box(0, 0.58 + i * 0.17, -0.27, 1.8, 0.12, 0.04, w); }
/** Carrinho de comida, com o balcão virado para +z: caixa de aço, rodas, chapa quente, garrafas e guarda-sol listrado. */
export function buildCart(l: Mesher): void {
  const inox: RGB = [0.5, 0.51, 0.5], red: RGB = [0.5, 0.055, 0.035], cream: RGB = [0.72, 0.64, 0.46], dark: RGB = [0.05, 0.05, 0.055]; l.box(0, 0.34, 0, 1.6, 0.58, 0.78, inox); l.box(0, 0.36, 0.392, 1.5, 0.5, 0.012, red); l.box(0, 0.54, 0.4, 1.2, 0.17, 0.012, cream); l.box(0, 0.92, 0, 1.7, 0.045, 0.88, [0.62, 0.63, 0.62]);
  for (const x of [-0.55, 0.55]) for (const z of [-0.36, 0.36]) { l.tube([x, 0.21, z - 0.03], [x, 0.21, z + 0.03], 0.21, 0.21, dark, 12); l.box(x, 0.15, z + Math.sign(z) * 0.032, 0.12, 0.12, 0.01, inox); const e = Math.sign(z), R = (t: number): [number, number, number] => [x + Math.cos(t * e) * 0.21, 0.21 + Math.sin(t * e) * 0.21, z + e * 0.03]; for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3; l.quad([x, 0.21, z + e * 0.03], R(t), R(t + Math.PI / 6), R(t + Math.PI / 3), [0, 0, 1, 0, 1, 1, 0, 1], dark); } } l.box(-0.35, 0.965, -0.05, 0.72, 0.07, 0.5, [0.16, 0.16, 0.16]); for (let i = 0; i < 5; i++) l.tube([-0.62 + i * 0.13, 1.055, -0.2], [-0.62 + i * 0.13, 1.055, 0.08], 0.022, 0.022, [0.36, 0.12, 0.05], 6);
  l.box(0.18, 0.965, 0.12, 0.26, 0.16, 0.22, cream); [[0.4, red], [0.49, [0.75, 0.5, 0.04] as RGB], [0.58, [0.12, 0.2, 0.06] as RGB]].forEach(([x, c]) => { l.tube([x as number, 0.965, 0.24], [x as number, 1.12, 0.24], 0.032, 0.03, c as RGB, 7); l.tube([x as number, 1.12, 0.24], [x as number, 1.17, 0.24], 0.012, 0.006, c as RGB, 5); }); l.box(0.72, 0.965, -0.22, 0.2, 0.3, 0.2, [0.1, 0.16, 0.22]); for (const x of [-0.98, -0.86]) l.tube([x, 0.86, -0.3], [x, 0.86, 0.3], 0.018, 0.018, inox, 5);
  // guarda-sol de oito gomos
  l.tube([0.55, 0.9, 0], [0.55, 2.5, 0], 0.022, 0.018, inox, 6); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, c = i % 2 ? cream : red, P = (t: number, r: number, y: number): [number, number, number] => [0.3 + Math.cos(t) * r + (1 - r / 1.25) * 0.25, y, Math.sin(t) * r * 0.92]; const p0 = P(a, 1.25, 2.12), p1 = P(b, 1.25, 2.12), q0 = P(a, 0.04, 2.55), q1 = P(b, 0.04, 2.55), d: RGB = [c[0] * 0.45, c[1] * 0.45, c[2] * 0.45], e0: [number, number, number] = [p0[0], 1.98, p0[2]], e1: [number, number, number] = [p1[0], 1.98, p1[2]]; l.quad(p1, p0, q0, q1, [0, 0, 1, 0, 1, 1, 0, 1], c); l.quad(p0, p1, q1, q0, [0, 0, 1, 0, 1, 1, 0, 1], d); l.quad(e1, e0, p0, p1, [0, 0, 1, 0, 1, 1, 0, 1], c); l.quad(e0, e1, p1, p0, [0, 0, 1, 0, 1, 1, 0, 1], d); }
}
/** Cone de obra, com a base na origem. */
export function buildCone(l: Mesher): void { const o: RGB = [0.72, 0.20, 0.035]; l.box(0, 0, 0, 0.38, 0.03, 0.38, [0.05, 0.05, 0.05]); l.tube([0, 0.03, 0], [0, 0.34, 0], 0.14, 0.085, o, 10); l.tube([0, 0.34, 0], [0, 0.48, 0], 0.085, 0.063, [0.75, 0.75, 0.7], 10); l.tube([0, 0.48, 0], [0, 0.7, 0], 0.063, 0.025, o, 10); }

/** Árvore de inverno: galhos nus, uma forma repetida com giro e tamanho diferentes. */
export function buildTree(t: Mesher, detail = 5): void {
  const r = new Random(31), bark: RGB = [0.062, 0.05, 0.041]; const grow = (p: [number, number, number], d: [number, number, number], len: number, rad: number, depth: number): void => { const q: [number, number, number] = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len]; const v = r.range(0.8, 1.2), col: RGB = [bark[0] * v, bark[1] * v, bark[2] * v]; t.tube(p, q, rad, rad * 0.68, col, depth > 2 ? 6 : 3); if (depth === 0) return; const n = depth > 3 ? 3 : 2; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + r.range(-0.7, 0.7), s = r.range(0.38, 0.72), v: [number, number, number] = [d[0] + Math.cos(a) * s, d[1] * 0.9 + 0.16, d[2] + Math.sin(a) * s], l = Math.hypot(...v); grow(q, [v[0] / l, v[1] / l, v[2] / l], len * r.range(0.66, 0.84), rad * 0.62, depth - 1); } }; grow([0, 0, 0], [0.02, 1, 0.01], detail < 5 ? 2.6 : 2.3, 0.115, detail); t.box(0, -0.02, 0, 1.3, 0.03, 1.3, [0.075, 0.06, 0.045]);
}
