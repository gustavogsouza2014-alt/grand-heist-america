export type Tier = 'essencial' | 'equilibrado' | 'cinema';
export interface Settings { tier: Tier; auto: boolean; look: number; invertY: boolean; volume: number; steerHelp: boolean; reduceMotion: boolean; /** Palavrões nas falas da rua. */ swear: boolean; /** Roupa do Marcus: posição na lista `COATS`. */ coat: number }
export interface TierSpec { scale: [number, number]; shadow: number; lamps: number; post: boolean; anisotropy: number; detailShadows: boolean; probe: number; fine: number; carNear: number; /** Raio, em metros, do detalhe completo dos prédios. */ detail: number; trees: number; /** Até onde os prédios existem, em metros. */ far: number; /** Quantas pessoas em volta do jogador, quantas com detalhe completo e médio, e até que distância existem. */ people: [number, number, number]; walk: number; /** Carros no trânsito e quantos com detalhe médio. */ traffic: [number, number] }
export const TIERS: Record<Tier, TierSpec> = {
  essencial: { scale: [0.6, 1.0], shadow: 2048, lamps: 2, post: false, anisotropy: 2, detailShadows: false, probe: 64, fine: 3.5, carNear: 12, detail: 22, trees: 20, far: 320, people: [40, 2, 7], walk: 56, traffic: [9, 0] },
  equilibrado: { scale: [0.75, 1.35], shadow: 2048, lamps: 3, post: true, anisotropy: 4, detailShadows: true, probe: 128, fine: 34, carNear: 24, detail: 80, trees: 45, far: 430, people: [64, 6, 14], walk: 66, traffic: [14, 2] },
  cinema: { scale: [1, 2], shadow: 4096, lamps: 4, post: true, anisotropy: 8, detailShadows: true, probe: 256, fine: 48, carNear: 45, detail: 100, trees: 70, far: 430, people: [92, 12, 24], walk: 78, traffic: [18, 4] },
};
const KEY = 'carga-config-v1';
const isTouch = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** Nome da placa de vídeo, quando o navegador informa. */
export const machine = { gpu: '' };
export const software = (): boolean => /swiftshader|llvmpipe|software|basic render/i.test(machine.gpu);
/** Quadros por segundo que o jogo persegue. Depende do aparelho, e não do nível: 30 no celular, 60 no computador. */
export const goalFps = (touch = isTouch()): number => (touch ? 30 : 60);
/** Do mais bonito para o mais leve. A escolha automática fica com o primeiro que cabe no tempo de um quadro. */
export const LADDER: { tier: Tier; ratio: number }[] = [{ tier: 'cinema', ratio: 1.25 }, { tier: 'cinema', ratio: 1 }, { tier: 'equilibrado', ratio: 1 }, { tier: 'essencial', ratio: 1 }];
/** Parte do quadro que a imagem pode ocupar na medição: o resto fica para trechos mais pesados e para o aparelho quente. */
export const ROOM = 0.68;
/** Escolhe o degrau medindo cada um, do mais bonito para o mais leve. `cost` devolve milissegundos por quadro. */
export async function pickRung(cost: (r: { tier: Tier; ratio: number }) => Promise<number>, fps: number, dpr = 9): Promise<{ tier: Tier; ratio: number; ms: number }> {
  let last = { ...LADDER.at(-1)!, ms: 0 }; for (const r of LADDER) { if (r.ratio > 1 && dpr <= 1) continue; const ms = await cost(r); last = { ...r, ms }; if (ms <= (1000 / fps) * ROOM) return last; } return last;
}
/** Ponto de partida, antes de medir. */
export function guessTier(): Tier { return software() ? 'essencial' : 'cinema'; }
export function loadSettings(): Settings {
  const base: Settings = { tier: guessTier(), auto: true, look: 1, invertY: false, volume: 0.8, steerHelp: true, swear: true, coat: 0, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return base; }
}
/** Dados locais podem falhar no artifact; o jogo segue sem eles. */
export function saveSettings(s: Settings): boolean { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
