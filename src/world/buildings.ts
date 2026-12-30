import { Random } from '../core/random';
import { FLOOR, layout, type Lot, type Style } from './layout';
import { Mesher, type RGB } from './mesher';

export type Bucket = 'tijoloA' | 'tijoloB' | 'tijoloC' | 'pedra' | 'liso' | 'janela' | 'vitrine' | 'placa' | 'vidro' | 'aco' | 'luz' | 'fino' | 'sombra' | 'marca' | 'fachada' | 'torre' | 'agua' | 'asfalto' | 'calcada' | 'nome' | 'lata' | 'tabua' | 'letra' | 'terra' | 'estrutura' | 'tunel' | 'telhado' | 'mata' | 'capim' | /** Tijolos, pedra, asfalto e calçada juntos, e solo, tábuas e telhas: só existem depois da montagem. */ 'muro' | 'campo';
export interface Sink { get(b: Bucket, sector: string): Mesher }
const TILE: Record<string, number> = { tijoloA: 1.9, tijoloB: 1.8, tijoloC: 2.1, pedra: 2.6, liso: 1 };
const WALL: Record<Style, { mat: Bucket; tint: RGB; trim: RGB; dark: RGB }> = {
  tijoloA: { mat: 'tijoloA', tint: [0.80, 0.70, 0.66], trim: [0.44, 0.42, 0.38], dark: [0.07, 0.085, 0.08] }, tijoloB: { mat: 'tijoloB', tint: [0.86, 0.74, 0.66], trim: [0.40, 0.37, 0.32], dark: [0.09, 0.07, 0.06] },
  tijoloC: { mat: 'tijoloC', tint: [1, 0.95, 0.92], trim: [0.30, 0.29, 0.27], dark: [0.05, 0.055, 0.06] }, pedra: { mat: 'pedra', tint: [0.88, 0.86, 0.82], trim: [0.50, 0.48, 0.43], dark: [0.06, 0.065, 0.065] },
  ferro: { mat: 'liso', tint: [0.42, 0.41, 0.36], trim: [0.48, 0.46, 0.41], dark: [0.10, 0.15, 0.14] }, vidro: { mat: 'liso', tint: [0.10, 0.115, 0.12], trim: [0.16, 0.18, 0.185], dark: [0.05, 0.058, 0.06] }, hale: { mat: 'liso', tint: [0.035, 0.05, 0.05], trim: [0.05, 0.13, 0.125], dark: [0.03, 0.05, 0.05] },
  sobrado: { mat: 'pedra', tint: [0.50, 0.29, 0.20], trim: [0.30, 0.17, 0.115], dark: [0.05, 0.035, 0.03] }, creme: { mat: 'pedra', tint: [1, 0.90, 0.66], trim: [0.62, 0.55, 0.41], dark: [0.08, 0.10, 0.09] }, verde: { mat: 'tijoloC', tint: [1, 0.98, 0.94], trim: [0.17, 0.25, 0.20], dark: [0.05, 0.08, 0.065] },
};
export const glassy = (s: Style): boolean => s === 'vidro' || s === 'hale';
export const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** Escurecimento perto do chão: sujeira e luz que não chega. */
const grime = (y: number): number => 0.62 + 0.38 * Math.min(1, Math.max(0, y / 3.2));

/** Uma parede vista de frente: s corre ao longo, y sobe, o sai para a rua. */
export class Face {
  readonly len: number; private readonly dx: number; private readonly dz: number;
  constructor(readonly x: number, readonly z: number, x1: number, z1: number, readonly nx: number, readonly nz: number, readonly y0 = 0) { this.len = Math.hypot(x1 - x, z1 - z); this.dx = (x1 - x) / this.len; this.dz = (z1 - z) / this.len; }
  at(s: number, y: number, o: number): [number, number, number] { return [this.x + this.dx * s + this.nx * o, y + this.y0, this.z + this.dz * s + this.nz * o]; }
  get yaw(): number { return Math.atan2(this.nx, this.nz); }
  wall(m: Mesher, s0: number, s1: number, y0: number, y1: number, o: number, tile: number, col: RGB, shade = 1): void { if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; const a = mul(col, grime(y0) * shade), b = mul(col, grime(y1) * shade); m.quad(this.at(s0, y0, o), this.at(s1, y0, o), this.at(s1, y1, o), this.at(s0, y1, o), [s0 / tile, y0 / tile, s1 / tile, y0 / tile, s1 / tile, y1 / tile, s0 / tile, y1 / tile], [a, a, b, b]); }
  pane(m: Mesher, s0: number, s1: number, y0: number, y1: number, o: number, u0: number, v0: number, u1: number, v1: number, col: RGB = [1, 1, 1]): void { m.quad(this.at(s0, y0, o), this.at(s1, y0, o), this.at(s1, y1, o), this.at(s0, y1, o), [u0, v0, u1, v0, u1, v1, u0, v1], col); }
  /** Bloco saliente (peitoril, cornija, coluna). */
  slab(m: Mesher, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, col: RGB, tile = 1): void {
    const g = mul(col, grime(y0)), h = mul(col, grime(y1)), d = mul(col, 0.5), A = this.at.bind(this), q = (a: [number, number, number], b: [number, number, number], c: [number, number, number], e: [number, number, number], w: number, k: number, x: RGB | RGB[]) => m.quad(a, b, c, e, [0, 0, w / tile, 0, w / tile, k / tile, 0, k / tile], x);
    q(A(s0, y0, o1), A(s1, y0, o1), A(s1, y1, o1), A(s0, y1, o1), s1 - s0, y1 - y0, [g, g, h, h]); q(A(s0, y0, o0), A(s0, y0, o1), A(s0, y1, o1), A(s0, y1, o0), o1 - o0, y1 - y0, [mul(g, 0.8), g, h, mul(h, 0.8)]); q(A(s1, y0, o1), A(s1, y0, o0), A(s1, y1, o0), A(s1, y1, o1), o1 - o0, y1 - y0, [g, mul(g, 0.8), mul(h, 0.8), h]);
    q(A(s0, y1, o1), A(s1, y1, o1), A(s1, y1, o0), A(s0, y1, o0), s1 - s0, o1 - o0, h); q(A(s0, y0, o0), A(s1, y0, o0), A(s1, y0, o1), A(s0, y0, o1), s1 - s0, o1 - o0, d);
  }
  /** Laterais internas de um vão: dão a profundidade das janelas. */
  reveal(m: Mesher, s0: number, s1: number, y0: number, y1: number, depth: number, col: RGB): void {
    const A = this.at.bind(this), i = mul(col, 0.42 * grime(y0)), o = mul(col, 0.8 * grime(y0)), uv = [0, 0, 0.2, 0, 0.2, 1, 0, 1];
    m.quad(A(s0, y0, 0), A(s0, y0, -depth), A(s0, y1, -depth), A(s0, y1, 0), uv, [o, i, i, o]); m.quad(A(s1, y0, -depth), A(s1, y0, 0), A(s1, y1, 0), A(s1, y1, -depth), uv, [i, o, o, i]);
    m.quad(A(s0, y1, -depth), A(s1, y1, -depth), A(s1, y1, 0), A(s0, y1, 0), uv, [i, i, mul(o, 0.6), mul(o, 0.6)]); m.quad(A(s0, y0, 0), A(s1, y0, 0), A(s1, y0, -depth), A(s0, y0, -depth), uv, [o, o, i, i]);
  }
}

export function pickWindow(r: Random, office: boolean, lit: number): [number, number, number, number] {
  const on = r.chance(lit); let i = on ? (office ? r.int(26, 29) : r.pick([20, 21, 22, 23, 24, 25, 30, 31, 20, 24])) : r.int(0, 19); if (i === 31 && !r.chance(0.4)) i = 30;
  const c = i % 8, w = Math.floor(i / 8), e = 0.004; return [c / 8 + e, 1 - (w + 1) / 4 + e, (c + 1) / 8 - e, 1 - w / 4 - e];
}
export const signUV = (i: number): [number, number, number, number] => { const c = i % 2, w = Math.floor(i / 2); return [c / 2 + 0.002, 1 - (w + 1) / 8 + 0.004, (c + 1) / 2 - 0.002, 1 - w / 8 - 0.004]; };
export const shopUV = (i: number): [number, number, number, number] => { const c = i % 4, w = Math.floor(i / 4) % 2; return [c / 4 + 0.004, 1 - (w + 1) / 2 + 0.01, (c + 1) / 4 - 0.004, 1 - w / 2 - 0.01]; };
/** Que interior combina com cada placa. */
export const SHOP_ROOM = [0, 3, 1, 2, 4, 5, 6, 1, 0, 5, 1, 7, 1, 6, 7, -1];
const AWNING: Record<number, [RGB, RGB]> = { 0: [[0.10, 0.24, 0.18], [0.62, 0.59, 0.49]], 5: [[0.55, 0.50, 0.41], [0.55, 0.50, 0.41]], 8: [[0.11, 0.29, 0.20], [0.11, 0.29, 0.20]], 9: [[0.42, 0.09, 0.07], [0.62, 0.59, 0.52]], 6: [[0.06, 0.055, 0.05], [0.06, 0.055, 0.05]] };

function storefront(k: Sink, sec: string, f: Face, s0: number, s1: number, top: number, sign: number, wall: { mat: Bucket; tint: RGB; trim: RGB; dark: RGB }, r: Random): void {
  const liso = k.get('liso', sec), vit = k.get('vitrine', sec), glass = k.get('vidro', sec), dark = mul(wall.dark, 1), y1 = top - 1.15, w = s1 - s0, room = SHOP_ROOM[sign]!;
  const door = 1.25, ds = r.chance(0.5) ? s0 + 0.35 : s1 - 0.35 - door, wa = ds === s0 + 0.35 ? s0 + door + 0.6 : s0 + 0.3, wb = ds === s0 + 0.35 ? s1 - 0.3 : s1 - door - 0.6;
  // faixa da placa
  f.wall(liso, s0, s1, y1, top, 0, 1, mul(dark, 1.5)); f.slab(liso, s0, s1, top - 0.1, top + 0.06, 0, 0.16, wall.trim);
  const sw = Math.min(w - 0.5, 5.2), sh = Math.min(0.86, sw / 4), c = (s0 + s1) / 2, y = (y1 + top) / 2 - 0.05, u = signUV(sign); f.slab(liso, c - sw / 2 - 0.05, c + sw / 2 + 0.05, y - sh / 2 - 0.05, y + sh / 2 + 0.05, 0, 0.1, [0.05, 0.05, 0.05]); f.pane(k.get('placa', sec), c - sw / 2, c + sw / 2, y - sh / 2, y + sh / 2, 0.105, ...u);
  for (const t of [-0.32, 0.32]) { const a = f.at(c + sw * t, top + 0.02, 0.1), b = f.at(c + sw * t, top + 0.12, 0.55), e = f.at(c + sw * t, top - 0.02, 0.62); liso.tube(a, b, 0.018, 0.018, [0.05, 0.05, 0.05], 4); liso.tube(b, e, 0.03, 0.09, [0.05, 0.05, 0.05], 6); }
  if (room < 0) { // loja fechada: porta de aço
    const a = k.get('aco', sec); f.pane(a, s0 + 0.2, s1 - 0.2, 0.15, y1, -0.12, 0, 0, w / 1.6, y1 / 1.6, [0.62, 0.62, 0.6]); f.reveal(liso, s0 + 0.2, s1 - 0.2, 0.15, y1, 0.12, dark); f.wall(liso, s0, s0 + 0.2, 0.15, y1, 0, 1, dark); f.wall(liso, s1 - 0.2, s1, 0.15, y1, 0, 1, dark); return;
  }
  const uv = shopUV(room), sill = 0.62, D = 1.25;
  f.wall(liso, s0, s1, 0.15, sill, 0, 1, mul(dark, 1.25)); f.wall(liso, s0, wa, sill, y1, 0, 1, dark); f.wall(liso, wb, s1, sill, y1, 0, 1, dark); f.slab(liso, wa - 0.05, wb + 0.05, sill - 0.06, sill + 0.03, 0, 0.07, mul(dark, 1.9));
  // vitrine funda: o interior fica atrás do vidro e se desloca com o olhar
  f.pane(vit, wa, wb, sill, y1, -D, ...uv); const warm: RGB = [0.36, 0.28, 0.19]; f.reveal(liso, wa, wb, sill, y1, D, warm); f.pane(glass, wa, wb, sill, y1, -0.07, 0, 0, 1, 1);
  const n = Math.max(1, Math.round((wb - wa) / 1.9)); for (let i = 0; i <= n; i++) { const s = wa + ((wb - wa) * i) / n; f.slab(liso, s - 0.035, s + 0.035, sill, y1, -0.1, 0.02, dark); } f.slab(liso, wa, wb, y1 - 0.62, y1 - 0.56, -0.1, 0.02, dark);
  // porta recuada
  f.pane(vit, ds + 0.14, ds + door - 0.14, 0.5, 2.32, -0.42, uv[0] + 0.1, uv[1] + 0.1, uv[0] + 0.16, uv[3] - 0.08); f.reveal(liso, ds, ds + door, 0.15, 2.5, 0.42, mul(dark, 1.4)); for (const [a, b, e, g] of [[0, 0.14, 0.15, 2.5], [door - 0.14, door, 0.15, 2.5], [0, door, 0.15, 0.5], [0, door, 2.32, 2.5]] as const) f.wall(liso, ds + a, ds + b, e, g, -0.4, 1, mul(dark, 1.1)); f.wall(liso, ds, ds + door, 2.5, y1, 0.01, 1, dark);
  f.slab(liso, ds + door - 0.24, ds + door - 0.2, 1.0, 1.5, -0.4, -0.34, [0.42, 0.33, 0.18]);
  const aw = AWNING[sign]; if (aw) { const p = 0.42, m = Math.round((w - 0.3) / p); for (let i = 0; i < m; i++) { const a = s0 + 0.15 + ((w - 0.3) * i) / m, b = s0 + 0.15 + ((w - 0.3) * (i + 1)) / m, q = aw[i % 2]!; liso.quad(f.at(a, y1 - 0.62, 1.15), f.at(b, y1 - 0.62, 1.15), f.at(b, y1 + 0.02, 0.05), f.at(a, y1 + 0.02, 0.05), [0, 0, 1, 0, 1, 1, 0, 1], [q, q, mul(q, 0.8), mul(q, 0.8)]); liso.quad(f.at(a, y1 - 0.86, 1.15), f.at(b, y1 - 0.86, 1.15), f.at(b, y1 - 0.62, 1.15), f.at(a, y1 - 0.62, 1.15), [0, 0, 1, 0, 1, 1, 0, 1], q); liso.quad(f.at(b, y1 - 0.63, 1.14), f.at(a, y1 - 0.63, 1.14), f.at(a, y1, 0.05), f.at(b, y1, 0.05), [0, 0, 1, 0, 1, 1, 0, 1], mul(q, 0.35)); } }
}

/** Ar-condicionado de janela: caixa, grade funda com aletas e suporte. */
function aircon(m: Mesher, f: Face, s: number, y: number, r: Random): void { const v = r.range(0.3, 0.46), c: RGB = [v, v * 0.98, v * 0.9], w = 0.3, h = 0.4; f.slab(m, s - w, s + w, y, y + h, -0.1, 0.42, c); f.wall(m, s - w + 0.04, s + w - 0.04, y + 0.05, y + h - 0.05, 0.422, 1, [0.05, 0.05, 0.05]); for (let i = 0; i < 5; i++) f.wall(m, s - w + 0.05, s + w - 0.05, y + 0.075 + i * 0.056, y + 0.1 + i * 0.056, 0.43, 1, mul(c, 0.7)); m.tube(f.at(s, y, 0.36), f.at(s, y - 0.3, 0), 0.014, 0.014, [0.1, 0.1, 0.1], 3); }

function* escapeStairs(k: Sink, sec: string, f: Face, s: number, w: number, g: number, h: number, floors: number): Generator<void> {
  const m = k.get('fino', sec), c: RGB = [0.045, 0.045, 0.047], bar = (a: number, y0: number, o0: number, b: number, y1: number, o1: number, t = 0.02) => m.tube(f.at(a, y0, o0), f.at(b, y1, o1), t, t, c, 4), D = 1.15;
  for (let i = 1; i < floors; i++) {
    yield; const y = g + (i - 1) * h + 0.42, a = s - w / 2, b = s + w / 2; for (let j = 0; j < 7; j++) f.slab(m, a, b, y - 0.04, y, 0.06 + j * 0.165, 0.13 + j * 0.165, c);
    for (const yy of [0.5, 1.0]) { bar(a, y + yy, D, b, y + yy, D); bar(a, y + yy, 0, a, y + yy, D); bar(b, y + yy, 0, b, y + yy, D); } for (let j = 0; j <= 10; j++) bar(a + (w * j) / 10, y, D, a + (w * j) / 10, y + 1, D, 0.011); bar(a, y - 0.7, 0, a, y, D, 0.022); bar(b, y - 0.7, 0, b, y, D, 0.022);
    if (i < floors - 1) { const L = i % 2 ? 1 : -1, x0 = s - L * w * 0.36, x1 = s + L * w * 0.3; for (const o of [0.42, 0.88]) bar(x0, y, o, x1, y + h, o, 0.026); for (let j = 1; j < 11; j++) { const t = j / 11; f.slab(m, x0 + (x1 - x0) * t - 0.09, x0 + (x1 - x0) * t + 0.09, y + h * t - 0.015, y + h * t + 0.015, 0.42, 0.88, c); } bar(x0, y + 0.9, 0.9, x1, y + h + 0.9, 0.9, 0.014); }
  }
  for (const o of [-0.22, 0.22]) bar(s + w * 0.3 + o, g - 1.3, D - 0.15, s + w * 0.3 + o, g + 0.4, D - 0.15, 0.018); for (let j = 0; j < 6; j++) bar(s + w * 0.3 - 0.22, g - 1.2 + j * 0.3, D - 0.15, s + w * 0.3 + 0.22, g - 1.2 + j * 0.3, D - 0.15, 0.012);
}

function* facade(k: Sink, sec: string, lot: Lot, f: Face, r: Random, main: boolean, base = 0, floors = lot.floors, shops = lot.shops): Generator<void> {
  const st = WALL[lot.style], q = FLOOR[lot.style], wall = k.get(st.mat, sec), liso = k.get('liso', sec), fino = k.get('fino', sec), jan = k.get('janela', sec), tile = TILE[st.mat] ?? 1, L = f.len, H = base ? base + floors * q.height : q.ground + (floors - 1) * q.height, office = glassy(lot.style) || lot.style === 'pedra';
  const n = Math.max(2, Math.round(L / q.bay)), bay = L / n, y00 = base || q.ground;
  if (!base) {
    if (main && shops.length) { const e = 0.45, w = (L - e * 2) / shops.length; f.wall(wall, 0, e, 0.15, q.ground, 0, tile, st.tint); f.wall(wall, L - e, L, 0.15, q.ground, 0, tile, st.tint); for (const [i, s] of shops.entries()) { yield; const a = e + i * w, lobby = lot.style !== 'ferro' && i === shops.length - 1 && w > 8; const b = lobby ? a + w - 3.2 : a + w - (i < shops.length - 1 ? 0.4 : 0); storefront(k, sec, f, a, b, q.ground, s, st, r); if (!lobby && i < shops.length - 1) f.wall(wall, b, b + 0.4, 0.15, q.ground, 0.02, tile, st.tint); if (lobby) entrance(k, sec, f, a + w - 3.2, a + w, q.ground, st, tile); } }
    else if (lot.style === 'hale') { // saguão aceso atrás de colunas: a única base clara da rua
      f.wall(liso, 0, L, 0.15, 0.7, 0, 1, st.dark); f.wall(liso, 0, L, 6.6, q.ground, 0, 1, st.tint); f.reveal(liso, 0, L, 0.7, 6.6, 0.8, st.trim); f.pane(k.get('luz', sec), 0, L, 0.7, 2.6, -0.8, 0, 0, 1, 1, [0.11, 0.088, 0.055]); f.pane(k.get('luz', sec), 0, L, 2.6, 6.6, -0.8, 0, 0, 1, 1, [0.075, 0.072, 0.052]); f.pane(k.get('vidro', sec), 0, L, 0.7, 6.6, -0.3, 0, 0, 1, 1); f.slab(liso, 0, L, 2.55, 2.68, -0.78, -0.3, st.trim);
      const c = Math.round(L / 4.2); for (let i = 0; i <= c; i++) { const s = (L * i) / c; f.slab(liso, Math.max(0, s - 0.38), Math.min(L, s + 0.38), 0.15, q.ground, -0.4, 0.25, st.tint); } for (let i = 0; i < c * 3; i++) { const s = (L * i) / (c * 3); f.slab(liso, Math.max(0, s - 0.04), s + 0.04, 0.7, 6.6, -0.36, -0.26, st.trim); } f.slab(liso, L / 2 - 5, L / 2 + 5, 3.4, 3.75, 0, 2.6, st.trim); f.slab(k.get('luz', sec), L / 2 - 4.6, L / 2 + 4.6, 3.36, 3.4, 0.2, 2.4, [0.25, 0.2, 0.12]); }
    else if (main && lot.stoop) stoop(k, sec, f, lot, st, tile, r);
    else { f.wall(wall, 0, L, 0.15, 1.1, 0.04, tile, mul(st.tint, 0.75)); f.wall(wall, 0, L, 1.1, q.ground, 0, tile, st.tint); }
  }
  if (glassy(lot.style)) { // parede-cortina
    for (let i = 0; i < floors - (base ? 0 : 1); i++) { yield; const y = y00 + i * q.height; for (let j = 0; j < n; j++) f.pane(jan, j * bay, (j + 1) * bay, y + 0.55, y + q.height, 0, ...pickWindow(r, true, i % 5 === 2 ? 0.75 : 0.3)); f.slab(liso, 0, L, y, y + 0.55, 0, 0.05, st.tint); }
    for (let j = 0; j <= n; j += 1) if (j % 2 === 0) f.slab(liso, Math.max(0, j * bay - 0.05), Math.min(L, j * bay + 0.05), y00, H, 0, 0.16, st.trim); f.slab(liso, 0, L, H, H + 1.3, -0.2, 0.1, st.tint); return;
  }
  const ww = lot.style === 'ferro' ? bay * 0.7 : lot.style === 'pedra' ? 1.3 : 1.02, wh = lot.style === 'ferro' ? 2.75 : lot.style === 'pedra' ? 2.05 : 1.78, sy = lot.style === 'ferro' ? 0.6 : 0.82, m0 = (bay - ww) / 2;
  const rows = floors - (base ? 0 : 1), blank = !main; let lights = r.range(0.24, 0.44);
  for (let j = 0; j < n; j++) { f.wall(wall, j * bay, j * bay + m0, y00, H, 0, tile, st.tint); f.wall(wall, (j + 1) * bay - m0, (j + 1) * bay, y00, H, 0, tile, st.tint); }
  for (let i = 0; i < rows; i++) {
    yield; const y = y00 + i * q.height; if (i === rows - 1) lights *= 0.7;
    for (let j = 0; j < n; j++) {
      const a = j * bay + m0, b = a + ww, w0 = y + sy, w1 = w0 + wh; f.wall(wall, a, b, y, w0, 0, tile, st.tint); f.wall(wall, a, b, w1, y + q.height, 0, tile, st.tint);
      if (blank && r.chance(0.45)) { f.wall(wall, a, b, w0, w1, -0.04, tile, mul(st.tint, 0.8)); continue; }
      const D = lot.style === 'ferro' ? 0.34 : 0.2; if (y < 30) f.reveal(liso, a, b, w0, w1, D, lot.style === 'ferro' ? st.tint : mul(st.trim, 0.9)); f.pane(jan, a, b, w0, w1, y < 30 ? -D : -0.02, ...pickWindow(r, office && r.chance(0.6), lights));
      if (y < 34) { f.slab(fino, a - 0.08, b + 0.08, w0 - 0.13, w0, 0, 0.09, st.trim); if (lot.style !== 'ferro') f.slab(fino, a - 0.1, b + 0.1, w1, w1 + 0.2, 0, lot.style === 'pedra' ? 0.05 : 0.035, st.trim); }
      if (main && (lot.style.startsWith('tijolo') || lot.stoop) && y < 20 && r.chance(0.13)) aircon(fino, f, (a + b) / 2, w0 + 0.01, r);
    }
    if (lot.style === 'ferro') { f.slab(liso, 0, L, y - 0.16, y + 0.2, 0, 0.2, st.trim); for (let j = 0; j <= n; j++) f.slab(liso, Math.max(0, j * bay - 0.17), Math.min(L, j * bay + 0.17), y + 0.2, y + q.height - 0.16, 0, 0.15, st.trim); }
    else if (lot.style === 'pedra' && (i === 0 || i === rows - 2 || i === 4)) f.slab(liso, 0, L, y - 0.12, y + 0.16, 0, 0.18, st.trim);
  }
  // cornija
  const cy = H; if (lot.style === 'tijoloC' && !lot.stoop) { f.slab(liso, 0, L, cy, cy + 0.9, -0.3, 0.06, mul(st.trim, 0.8)); f.slab(liso, 0, L, cy + 0.8, cy + 0.98, -0.35, 0.14, st.trim); } else { const cc: RGB = lot.style === 'tijoloA' ? [0.15, 0.19, 0.17] : lot.style === 'tijoloB' ? [0.24, 0.17, 0.12] : lot.stoop ? [0.13, 0.19, 0.155] : st.trim; f.slab(liso, 0, L, cy, cy + 0.55, -0.3, 0.12, cc); f.slab(liso, -0.1, L + 0.1, cy + 0.55, cy + 0.85, -0.35, 0.62, cc); if (cy < 34) for (let s = 0.4; s < L; s += 0.95) f.slab(fino, s - 0.09, s + 0.09, cy + 0.14, cy + 0.55, 0.12, 0.5, cc); }
  yield; if (lot.escape && main && !base && f.len > 14) { const j = Math.floor(n * (r.chance(0.5) ? 0.33 : 0.6)); yield* escapeStairs(k, sec, f, j * bay, bay * 1.9, q.ground, q.height, Math.min(floors, 7)); }
}
function entrance(k: Sink, sec: string, f: Face, s0: number, s1: number, top: number, st: { mat: Bucket; tint: RGB; trim: RGB; dark: RGB }, tile: number): void {
  const w = k.get(st.mat, sec), l = k.get('liso', sec), c = (s0 + s1) / 2, d = 0.62; f.wall(w, s0, c - d, 0.15, top, 0, tile, st.tint); f.wall(w, c + d, s1, 0.15, top, 0, tile, st.tint); f.wall(w, c - d, c + d, 3, top, 0, tile, st.tint); f.reveal(l, c - d, c + d, 0.15, 3, 0.5, st.trim); f.wall(l, c - d, c + d, 0.15, 3, -0.5, 1, [0.13, 0.075, 0.05]);
  f.pane(k.get('vitrine', sec), c - 0.36, c + 0.36, 1.2, 2.3, -0.49, 0.62, 0.86, 0.68, 0.95); f.slab(l, c - d - 0.18, c - d, 0.15, 3.1, 0, 0.14, st.trim); f.slab(l, c + d, c + d + 0.18, 0.15, 3.1, 0, 0.14, st.trim); f.slab(l, c - d - 0.3, c + d + 0.3, 3.1, 3.45, 0, 0.3, st.trim); f.slab(l, c - d - 0.2, c + d + 0.2, 0.15, 0.3, 0, 0.5, st.trim);
  const p = f.at(c - d - 0.32, 2.35, 0.12); k.get('luz', sec).box(p[0], p[1], p[2], 0.13, 0.26, 0.13, [1, 0.72, 0.38]);
}

/** Onde fica a escada de rua: ao longo da fachada principal. */
export const stoopAt = (lot: Lot, L: number): number => ((lot.id.charCodeAt(lot.id.length - 1) + lot.id.length) % 2 ? 1.25 : L - 1.25);
/** Térreo elevado com escada de rua, porta alta e janelas do porão. */
function stoop(k: Sink, sec: string, f: Face, lot: Lot, st: { mat: Bucket; tint: RGB; trim: RGB; dark: RGB }, tile: number, r: Random): void {
  const w = k.get(st.mat, sec), l = k.get('liso', sec), fino = k.get('fino', sec), jan = k.get('janela', sec), L = f.len, G = FLOOR[lot.style].ground, c = stoopAt(lot, L), d = 0.56, T = 1.12, stone = mul(st.trim, 1.15); f.wall(w, 0, c - d, 0.15, G, 0, tile, st.tint); f.wall(w, c + d, L, 0.15, G, 0, tile, st.tint); f.wall(w, c - d, c + d, 0.15, T, 0, tile, mul(st.tint, 0.8)); f.wall(w, c - d, c + d, T + 2.5, G, 0, tile, st.tint);
  f.reveal(l, c - d, c + d, T, T + 2.5, 0.4, st.trim); const door: RGB = r.pick([[0.09, 0.05, 0.03], [0.03, 0.07, 0.055], [0.14, 0.03, 0.025], [0.05, 0.05, 0.055]] as const); f.wall(l, c - d, c + d, T, T + 2.05, -0.38, 1, door); f.pane(jan, c - d, c + d, T + 2.08, T + 2.5, -0.38, 0.13, 0.76, 0.24, 0.8); f.pane(jan, c - 0.3, c + 0.3, T + 1.05, T + 1.85, -0.36, ...pickWindow(r, false, 0.7));
  f.slab(l, c - d - 0.24, c - d, T, T + 2.75, 0, 0.16, st.trim); f.slab(l, c + d, c + d + 0.24, T, T + 2.75, 0, 0.16, st.trim); f.slab(l, c - d - 0.4, c + d + 0.4, T + 2.75, T + 3.05, 0, 0.36, st.trim); for (let i = 0; i < 6; i++) f.slab(l, c - 0.78, c + 0.78, 0.15 + i * 0.16, 0.31 + i * 0.16, 0, 2.02 - i * 0.3, i % 2 ? stone : mul(stone, 0.92));
  for (const o of [-0.74, 0.74]) { fino.tube(f.at(c + o, 1.15, 1.95), f.at(c + o, 2.05, 0.35), 0.025, 0.025, [0.04, 0.045, 0.045], 4); for (let i = 0; i < 6; i++) fino.tube(f.at(c + o, 0.3 + i * 0.16, 1.9 - i * 0.3), f.at(c + o, 1.18 + i * 0.165, 1.9 - i * 0.3), 0.014, 0.014, [0.04, 0.045, 0.045], 3); }
  const a = c < L / 2 ? c + 1.3 : 0.5, b = c < L / 2 ? L - 0.5 : c - 1.3, n = Math.max(1, Math.round((b - a) / 2)), q = (b - a) / n; for (let i = 0; i < n; i++) { const m = a + (i + 0.5) * q; f.pane(jan, m - 0.52, m + 0.52, 1.75, 3.55, 0.02, ...pickWindow(r, false, 0.42)); f.slab(fino, m - 0.62, m + 0.62, 1.62, 1.75, 0, 0.11, st.trim); f.slab(fino, m - 0.62, m + 0.62, 3.55, 3.78, 0, 0.09, st.trim); f.pane(jan, m - 0.45, m + 0.45, 0.42, 1.0, 0.02, ...pickWindow(r, false, 0.25)); for (let j = 0; j < 5; j++) f.slab(fino, m - 0.42 + j * 0.2, m - 0.39 + j * 0.2, 0.4, 1.02, 0.02, 0.06, [0.05, 0.05, 0.05]); }
  f.slab(l, 0, L, 1.12, 1.24, 0, 0.07, st.trim);
}

/** Fundos voltados para o pátio do quarteirão: parede e janelas simples, sem relevo. */
function backWall(k: Sink, sec: string, lot: Lot, f: Face, floors: number): void {
  const r = new Random(layout.seed + lot.id.charCodeAt(0) * 7), st = WALL[lot.style], q = FLOOR[lot.style], m = k.get(st.mat, sec), tile = TILE[st.mat]!, H = q.ground + (floors - 1) * q.height, n = Math.max(2, Math.round(f.len / 4.2)), bay = f.len / n;
  f.wall(m, 0, f.len, 0.15, 3.2, 0, tile, mul(st.tint, 0.8)); f.wall(m, 0, f.len, 3.2, H, 0, tile, mul(st.tint, 0.8)); for (let i = 0; i < Math.min(floors - 1, 7); i++) for (let j = 0; j < n; j++) if (!r.chance(0.2)) { const c = (j + 0.5) * bay, y = q.ground + i * q.height + 0.8; f.pane(k.get('janela', sec), c - 0.55, c + 0.55, y, y + 1.75, 0.015, ...pickWindow(r, false, 0.25)); }
}

/** Até este andar o prédio tem relevo de verdade; acima, a casca desenhada. */
export const CAP = 8, INSET = 0.36;
const lotRandom = (lot: Lot, k = 0): Random => new Random(layout.seed + k + [...lot.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7));
const facesOf = (x0: number, x1: number, z0: number, z1: number): Record<string, Face> => ({ W: new Face(x0, z0, x0, z1, -1, 0), E: new Face(x1, z1, x1, z0, 1, 0), N: new Face(x1, z0, x0, z0, 0, -1), S: new Face(x0, z1, x1, z1, 0, 1) });
const lowOf = (lot: Lot): number => Math.min(lot.setback ?? lot.floors, CAP);
/** Detalhe de perto: só as faces de rua. O primeiro quarteirão tem também o beco e o pátio. */
export function* buildLot(k: Sink, lot: Lot, home = false): Generator<void> {
  const r = lotRandom(lot), [x0, x1] = lot.x as [number, number], [z0, z1] = lot.z as [number, number], q = FLOOR[lot.style], faces = facesOf(x0, x1, z0, z1), low = lowOf(lot); let used = 0;
  for (const d of 'WENS') {
    const main = lot.faces.includes(d); if (!main) { if (home) { if (d === 'S' || d === 'N') yield* facade(k, '', lot, faces[d]!, r, false, 0, low, []); else backWall(k, '', lot, faces[d]!, low); } continue; }
    yield* facade(k, '', lot, faces[d]!, r, true, 0, low, d === lot.faces[0] ? lot.shops : used++ || !lot.shops.length ? [] : [lot.shops.at(-1)!]);
    if (low < lot.floors) { const H = q.ground + (low - 1) * q.height; faces[d]!.slab(k.get('liso', ''), 0, faces[d]!.len, H, H + 0.3, -INSET - 0.05, 0.14, WALL[lot.style].trim); }
  }
}
/** Cor média das paredes, para a casca combinar com o tijolo de perto. */
const SHELL: Record<Style, RGB> = { tijoloA: [0.19, 0.105, 0.058], tijoloB: [0.212, 0.114, 0.061], tijoloC: [0.056, 0.031, 0.023], pedra: [0.286, 0.252, 0.183], ferro: [0.42, 0.41, 0.36], vidro: [0.8, 0.85, 0.9], hale: [0.36, 0.5, 0.5], sobrado: [0.165, 0.085, 0.045], creme: [0.33, 0.265, 0.14], verde: [0.056, 0.031, 0.023] };
/** Casca: sempre desenhada, em toda a cidade. Também faz as sombras. As faces de rua ficam um pouco para dentro, atrás do detalhe. */
export function buildShell(k: Sink, lot: Lot): void {
  const r = lotRandom(lot, 3), [x0, x1] = lot.x as [number, number], [z0, z1] = lot.z as [number, number], q = FLOOR[lot.style], c = SHELL[lot.style], m = k.get(glassy(lot.style) ? 'torre' : 'fachada', ''), liso = k.get('liso', ''), st = WALL[lot.style], g = q.ground, H = g + (lot.floors - 1) * q.height, cut = lot.setback ? g + (lot.setback - 1) * q.height : H, faces = facesOf(x0, x1, z0, z1);
  const skin = (f: Face, s0: number, s1: number, y0: number, y1: number, o: number): void => { const n = Math.max(2, Math.round(f.len / q.bay)), u = r.int(0, 7) / 8, v = r.int(0, 7) / 8, U = (s: number): number => u + ((s / f.len) * n) / 8, V = (y: number): number => v + (y - g) / q.height / 8; f.pane(m, s0, s1, y0, y1, o, U(s0), V(y0), U(s1), V(y1), c); };
  for (const d of 'WENS') { const f = faces[d]!, main = lot.faces.includes(d), o = main ? -INSET : -0.03;
    if (main) { skin(f, 0, f.len, g, cut, o); f.wall(liso, 0, f.len, 0.1, g, -1.6, 1, st.dark); if (lot.shops.length) { const v = k.get('vitrine', ''), n = Math.max(1, Math.round(f.len / 5.6)), b = f.len / n; for (let i = 0; i < n; i++) { const t = SHOP_ROOM[lot.shops[i % lot.shops.length]!]!; if (t >= 0) f.pane(v, i * b + 0.7, (i + 1) * b - 0.7, 0.6, 3.4, -1.55, ...shopUV(t), [0.9, 0.9, 0.9]); } } }
    else if (d === 'N' || d === 'S' || glassy(lot.style)) skin(f, 0, f.len, g, cut, o); else f.wall(liso, 0, f.len, 0.1, cut, o, 1, c); if (!main) f.wall(liso, 0, f.len, 0.1, g, o, 1, c); }
  const flat = (a: number, b: number, e: number, h: number, y: number): void => liso.quad([a, y, h], [b, y, h], [b, y, e], [a, y, e], [0, 0, 1, 0, 1, 1, 0, 1], [0.1, 0.1, 0.1]); flat(x0, x1, z0, z1, cut + 0.02);
  if (cut < H) { const s = 3, up = facesOf(x0 + s, x1 - s, z0 + s, z1 - s); for (const d of 'WENS') { skin(up[d]!, 0, up[d]!.len, cut, H, 0); up[d]!.slab(liso, 0, up[d]!.len, H, H + 0.9, -0.3, 0.3, st.trim); } flat(x0 + s, x1 - s, z0 + s, z1 - s, H + 0.02); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = Math.max(0, (x1 - x0) / 2 - 5), sz = Math.max(0, (z1 - z0) / 2 - 5); if (lot.style === 'hale') { k.get('luz', '').box(cx, H, cz, x1 - x0 - 1, 7, z1 - z0 - 1, [0.02, 0.075, 0.07]); liso.box(cx, H + 7, cz, 1.2, 26, 1.2, [0.03, 0.04, 0.04]); return; }
  if (x1 - x0 < 9 || z1 - z0 < 9) return; liso.box(cx + r.range(-1, 1) * Math.min(4, sx), H, cz + r.range(-1, 1) * Math.min(3, sz), 4, 2.8, 3.5, mul(st.trim, 0.6));
  if (!glassy(lot.style) && r.chance(0.55)) { const wx = cx + r.range(-1, 1) * Math.min(5, sx), wz = cz + r.range(-1, 1) * Math.min(4, sz), w: RGB = [0.16, 0.115, 0.08]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.get('fino', '').tube([wx + a, H, wz + b], [wx + a, H + 3.4, wz + b], 0.09, 0.09, [0.06, 0.06, 0.06], 3); liso.tube([wx, H + 3.4, wz], [wx, H + 7, wz], 1.7, 1.6, w, 10); liso.tube([wx, H + 7, wz], [wx, H + 8.4, wz], 1.8, 0.05, [0.09, 0.085, 0.08], 10); }
}
