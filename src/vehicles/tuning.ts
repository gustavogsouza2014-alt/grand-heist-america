import type { FinishName } from './carView';
import type { VehicleSpec } from './vehicle';

/** Melhorias da oficina. Cada nível muda os números da física, não só a ficha. */
export const UPGRADES = {
  motor: { name: 'Motor', note: 'Mais força para acelerar', steps: ['De fábrica', 'Admissão', 'Comando', 'Preparado'] },
  freios: { name: 'Freios', note: 'Para em menos rua', steps: ['De fábrica', 'Pastilhas', 'Discos', 'Competição'] },
  pneus: { name: 'Pneus', note: 'Segura mais na curva', steps: ['De fábrica', 'Rua', 'Esportivos', 'Macios'] },
  suspensao: { name: 'Suspensão', note: 'Mais baixa e firme', steps: ['De fábrica', 'Firme', 'Baixa', 'Pista'] },
} as const;
export type Part = keyof typeof UPGRADES; export type Levels = Record<Part, number>;
export const TOP = 3; export const STOCK: Levels = { motor: 0, freios: 0, pneus: 0, suspensao: 0 };
/** Cores da oficina. Nomes de tinta de verdade: descrevem a cor. */
export const PAINTS: [string, string][] = [['#0f1113', 'Preto'], ['#d9d5c9', 'Osso'], ['#8b9094', 'Prata'], ['#4a5157', 'Grafite'], ['#8e2f1c', 'Ferrugem'], ['#6d1722', 'Vinho'], ['#2c4a6b', 'Azul-marinho'], ['#20332f', 'Verde-garrafa'], ['#b0701c', 'Âmbar'], ['#6d5a3c', 'Bronze'], ['#c9b98f', 'Areia'], ['#5b6b52', 'Oliva']];
export interface Outfit { paint: string; finish: FinishName; levels: Levels }
export const stock = (s: VehicleSpec): Outfit => ({ paint: s.paint, finish: s.finishing as FinishName, levels: { ...STOCK } });
/** Números do veículo com as melhorias. */
export function tune(s: VehicleSpec, l: Levels): VehicleSpec {
  const g = 1 + 0.055 * l.pneus + 0.02 * l.freios, u = s.suspension, k = l.suspensao;
  return { ...s, engine: { ...s.engine, peakTorque: s.engine.peakTorque * (1 + 0.1 * l.motor), maxRpm: s.engine.maxRpm * (1 + 0.02 * l.motor) }, brakeForce: s.brakeForce * (1 + 0.12 * l.freios), handbrakeForce: s.handbrakeForce * (1 + 0.05 * l.freios), grip: { ...s.grip, front: s.grip.front * g, rear: s.grip.rear * g, handbrakeRear: s.grip.handbrakeRear * (1 + 0.03 * l.pneus) }, suspension: { ...u, stiffness: u.stiffness * (1 + 0.12 * k), compression: u.compression * (1 + 0.07 * k), relaxation: u.relaxation * (1 + 0.07 * k), rest: u.rest - 0.012 * k }, rollArm: s.rollArm * (1 - 0.14 * k), pitchArm: s.pitchArm * (1 - 0.12 * k) };
}
const KEY = 'carga-oficina-v1', hex = /^#[0-9a-f]{6}$/i;
/** Lê o que foi feito na oficina. Dados estragados ou ausentes voltam ao de fábrica. */
export function loadOutfits(list: VehicleSpec[], finishes: readonly string[]): Outfit[] {
  let d: Record<string, Partial<Outfit>> = {}; try { d = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as typeof d) ?? {}; } catch { d = {}; }
  return list.map((s) => { const o = stock(s), q = d[s.id]; if (!q || typeof q !== 'object') return o; if (typeof q.paint === 'string' && hex.test(q.paint)) o.paint = q.paint; if (q.finish && finishes.includes(q.finish)) o.finish = q.finish; for (const k of Object.keys(STOCK) as Part[]) { const v = Number(q.levels?.[k]); if (Number.isFinite(v)) o.levels[k] = Math.min(TOP, Math.max(0, Math.round(v))); } return o; });
}
export function saveOutfits(l: { id: string; outfit: Outfit }[]): void { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(l.map((r) => [r.id, r.outfit])))); } catch { /* sem dados locais: vale até fechar a página */ } }
