export type Tier = 'essencial' | 'equilibrado' | 'cinema';
export interface Settings { tier: Tier; auto: boolean; look: number; invertY: boolean; volume: number; steerHelp: boolean; reduceMotion: boolean }
export interface TierSpec { fps: number; scale: [number, number]; shadow: number; lamps: number; post: boolean; anisotropy: number; detailShadows: boolean; probe: number; fine: number; carNear: number; /** Raio, em metros, do detalhe completo dos prédios. */ detail: number; trees: number; /** Até onde os prédios existem, em metros. */ far: number }
export const TIERS: Record<Tier, TierSpec> = {
  essencial: { fps: 30, scale: [0.6, 1.0], shadow: 2048, lamps: 2, post: false, anisotropy: 2, detailShadows: false, probe: 64, fine: 3.5, carNear: 12, detail: 22, trees: 20, far: 320 },
  equilibrado: { fps: 45, scale: [0.75, 1.35], shadow: 2048, lamps: 3, post: true, anisotropy: 4, detailShadows: true, probe: 128, fine: 34, carNear: 24, detail: 80, trees: 45, far: 430 },
  cinema: { fps: 60, scale: [1, 2], shadow: 4096, lamps: 4, post: true, anisotropy: 8, detailShadows: true, probe: 256, fine: 48, carNear: 45, detail: 100, trees: 70, far: 430 },
};
const KEY = 'carga-config-v1';
const isTouch = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** Nome da placa de vídeo, quando o navegador informa. */
export const machine = { gpu: '' };
export function guessTier(): Tier {
  if (/swiftshader|llvmpipe|software|basic render/i.test(machine.gpu)) return 'essencial';
  const cores = navigator.hardwareConcurrency || 4;
  if (isTouch()) return cores >= 8 ? 'equilibrado' : 'essencial';
  return cores >= 8 && !/intel(?!.*arc)|uhd graphics|iris/i.test(machine.gpu) ? 'cinema' : 'equilibrado';
}
export function loadSettings(): Settings {
  const base: Settings = { tier: guessTier(), auto: true, look: 1, invertY: false, volume: 0.8, steerHelp: true, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return base; }
}
/** Dados locais podem falhar no artifact; o jogo segue sem eles. */
export function saveSettings(s: Settings): boolean { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
