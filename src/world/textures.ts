import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { Random } from '../core/random';

const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const wrap = (c: HTMLCanvasElement, color: boolean, an: number, repeat = true): Texture => { const t = new CanvasTexture(c); t.colorSpace = color ? SRGBColorSpace : NoColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = an; return t; };
const WARM = ['#ffd08a', '#ffc070', '#ffe0ae', '#f2b36a'], COOL = ['#e9edda', '#d7e4ea', '#ffe6bd'];
/** Janelas desenhadas para a casca dos prédios: 8 × 8 por figura, com algumas acesas. A parede é branca e recebe a cor do prédio. */
export function windowTextures(an: number): { wall: Texture; wallLit: Texture; glass: Texture; glassLit: Texture } {
  const N = 8, S = 64, W = N * S, r = new Random(909), [a, A] = canvas(W, W), [b, B] = canvas(W, W), [c, C] = canvas(W, W), [d, D] = canvas(W, W);
  A.fillStyle = '#fff'; A.fillRect(0, 0, W, W); for (const x of [B, D]) { x.fillStyle = '#000'; x.fillRect(0, 0, W, W); } C.fillStyle = '#2c3234'; C.fillRect(0, 0, W, W);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * S, y = j * S, lit = r.chance(0.24), wx = x + 19, wy = y + 12, ww = 26, wh = 36; A.fillStyle = 'rgba(0,0,0,.10)'; for (let k = 0; k < 8; k++) A.fillRect(x, y + k * 8, S, 1); A.fillStyle = '#ffffff'; A.fillRect(wx - 3, wy - 5, ww + 6, 5); A.fillRect(wx - 3, wy + wh, ww + 6, 3); A.fillStyle = 'rgba(0,0,0,.45)'; A.fillRect(wx - 3, wy + wh + 3, ww + 6, 2); A.fillStyle = lit ? r.pick(WARM) : r.pick(['#14191d', '#1b2126', '#20272d', '#101417']); A.fillRect(wx, wy, ww, wh); if (!lit && r.chance(0.5)) { A.fillStyle = 'rgba(190,185,170,.45)'; A.fillRect(wx, wy, ww, r.range(6, 20)); } A.fillStyle = 'rgba(15,15,15,.85)'; A.fillRect(wx, wy + wh / 2 - 1, ww, 2); A.fillRect(wx, wy, ww, 2);
    if (lit) { B.fillStyle = A.fillStyle = r.pick(WARM); B.fillRect(wx, wy + 2, ww, wh - 2); B.fillStyle = 'rgba(0,0,0,.55)'; B.fillRect(wx, wy + wh / 2 - 1, ww, 2); if (r.chance(0.5)) B.fillRect(wx, wy, ww, r.range(8, 18)); }
    const g = r.chance(j % 5 === 2 ? 0.6 : 0.2), v = r.range(0.7, 1.15); C.fillStyle = `rgb(${58 * v},${72 * v},${80 * v})`; C.fillRect(x + 2, y, S - 4, 54); C.fillStyle = '#23282a'; C.fillRect(x, y + 54, S, 10); if (g) { D.fillStyle = r.pick(COOL); D.globalAlpha = r.range(0.45, 0.9); D.fillRect(x + 3, y + 3, S - 6, 30); D.globalAlpha = 0.25; D.fillRect(x + 3, y + 33, S - 6, 20); D.globalAlpha = 1; }
  }
  return { wall: wrap(a, true, an), wallLit: wrap(b, true, an), glass: wrap(c, true, an), glassLit: wrap(d, true, an) };
}
/** Placas verdes com o nome de cada rua. */
export function nameTexture(names: string[], an: number): Texture { const [c, x] = canvas(1024, 1024); x.fillStyle = '#12372a'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#ede8dc'; x.font = '600 46px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; names.forEach((n, i) => { x.save(); x.translate((i % 2) * 512 + 256, Math.floor(i / 2) * 64 + 34); x.scale(1.5, 1); x.fillText(n, 0, 0, 320); x.restore(); }); return wrap(c, true, an, false); }
/** Ondulação da água, sem emendas. */
export function waveTexture(): Texture { const S = 256, [c, x] = canvas(S, S), d = x.createImageData(S, S), w = (Math.PI * 2) / S, K = [[2, 5, 0.4], [7, -3, 0.45], [-5, 11, 0.5], [13, 8, 0.5], [17, -14, 0.45], [-23, 9, 0.4], [29, 21, 0.35], [-19, 31, 0.3], [41, -11, 0.25]] as const; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let nx = 0, ny = 0; for (const [a, b, h] of K) { const s = Math.cos((a * i + b * j) * w + a) * h * 0.4; nx += (s * a) / Math.hypot(a, b); ny += (s * b) / Math.hypot(a, b); } const l = Math.hypot(nx, ny, 1), o = (j * S + i) * 4; d.data[o] = (nx / l) * 127 + 128; d.data[o + 1] = (ny / l) * 127 + 128; d.data[o + 2] = (1 / l) * 127 + 128; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); return wrap(c, false, 2); }
