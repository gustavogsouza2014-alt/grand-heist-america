import { Color } from 'three';
import type { Person } from './bank';
import type { Random } from '../core/random';

/** Peças opcionais, na ordem gravada nas malhas. */
export const PART = { fone: 1, bolsa: 2, chapeu: 3, cabeloB: 4, mochila: 5 } as const;
/** Aparência de uma pessoa: cor de cada região do corpo e peças ligadas. */
export interface Look { who: number; tall: number; /** Cores por região: fixo, cima, baixo, sapato, cabelo, dentro, gravata, pele. */ tint: Float32Array; /** 0 liso, 1 listras largas, 2 xadrez, 3 listras finas. */ weave: number; parts: number; key: string; top: string; bottom: string }
export const TOPS: [string, string][] = [['#23262b', 'preta'], ['#e4e0d6', 'branca'], ['#5d6166', 'cinza'], ['#2a3d5c', 'azul-marinho'], ['#7a2520', 'vermelha'], ['#4a5a38', 'verde'], ['#a87b3c', 'mostarda'], ['#6b4a34', 'marrom'], ['#8fa3b0', 'azul-clara'], ['#5b3048', 'vinho'], ['#c98f86', 'rosa'], ['#2f5a5a', 'petróleo'], ['#b9ab93', 'bege']];
export const BOTTOMS: [string, string][] = [['#1c1e22', 'preta'], ['#2c3a50', 'jeans escuro'], ['#4d6079', 'jeans'], ['#8a7a5e', 'cáqui'], ['#4a4b4d', 'cinza'], ['#3a3226', 'marrom'], ['#3c4433', 'verde-oliva'], ['#b3ab9a', 'clara']];
const SHOES = ['#17171a', '#3b2a1e', '#d8d6cf', '#5a4632', '#30343a', '#8a2f28'], HAIR = ['#14110f', '#1e1713', '#2e2018', '#4a3020', '#6b4326', '#94703f'], GREY = ['#8c8a86', '#b8b6b0', '#5b5a58'], INNER = ['#e6e2d8', '#8a2f28', '#2f5a5a', '#c4a24a', '#3b3f46', '#d9c9a8', '#5a2f4a'], SUITS = ['#1b1d22', '#2a2f3a', '#3d3f42', '#2b2320', '#4b4a46'];
const c = new Color(), put = (t: Float32Array, i: number, hex: string, k = 1): void => { c.set(hex); t.set([c.r * k, c.g * k, c.b * k], i * 3); };
/** Tecidos são cinza-claros na imagem: a cor de cada um compensa esse cinza. */
const CLOTH = 1.75;
/** Sorteia a roupa. `taken` guarda o que já está em cena, para ninguém sair igual. */
export function dress(p: Person, who: number, r: Random, taken: Set<string>): Look {
  const t = new Float32Array(24), police = p.tipo === 'policia', suit = p.id === 'h2' || p.id === 'h9', old = p.id === 'h2' || p.id === 'h7' || p.id === 'm4' || p.id === 'm9'; let top = 0, bottom = 0, key = ''; for (let k = 0; k < 24; k++) { top = r.int(0, TOPS.length - 1); bottom = r.int(0, BOTTOMS.length - 1); key = `${who}:${top}`; if (!taken.has(key) && Math.abs(top - bottom) > 0) break; }
  t.fill(1, 0, 3); if (police) { put(t, 1, '#1d2a44', CLOTH); put(t, 2, '#141a28', CLOTH); put(t, 3, '#121214', CLOTH); } else if (suit) { const s = r.pick(SUITS); put(t, 1, s, CLOTH); put(t, 2, s, CLOTH); put(t, 3, r.pick(['#17171a', '#3b2a1e']), CLOTH); } else { put(t, 1, TOPS[top]![0], CLOTH); put(t, 2, BOTTOMS[bottom]![0], CLOTH); put(t, 3, r.pick(SHOES), CLOTH); }
  put(t, 4, old ? r.pick(GREY) : p.origem === 'caucasian' ? r.pick(HAIR) : HAIR[r.int(0, 2)]!, 2.1); put(t, 5, suit ? '#e6e2d8' : r.pick(INNER), suit ? 1.2 : 1.3); put(t, 6, r.pick(INNER)); const s = r.range(0.92, 1.06); t.set([s, s * r.range(0.98, 1.01), s * r.range(0.96, 1.01)], 21);
  let parts = 0; const has = (n: string): boolean => p.extras.includes(n); if (has('bolsa') && r.chance(0.6)) parts |= 1 << PART.bolsa; else if (has('mochila') && r.chance(0.6)) parts |= 1 << PART.mochila; if ((has('touca') || has('bone')) && r.chance(0.45)) parts |= 1 << PART.chapeu;
  return { who, tall: police ? 1 : r.range(0.965, 1.045), tint: t, weave: police || suit || r.chance(0.72) ? 0 : r.int(1, 3), parts, key, top: TOPS[top]![1], bottom: BOTTOMS[bottom]![1] };
}
