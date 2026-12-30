import { brooklyn } from './brooklyn';
import { manhattan } from './city';
import { links, ROOF, tunnel } from './crossings';
import { rectDistance, type Block, type Grid, type RegionId } from './grid';
import type { Rect } from './layout';
import { nearLink, type Link, type Near } from './link';
import { porto } from './porto';
import { BOONE, queens } from './queens';
import { chunkAt, CROSSING, LAKE, LAND, landY } from './terrain';

/** As quatro regiões de ruas em malha. O interior é relevo: veja `terrain.ts`. */
export const grids: Grid[] = [manhattan, brooklyn, queens, porto]; { let n = 0; for (const g of grids) { g.sign = n; n += g.X.length + g.Z.length; } }
export const streetNames: string[] = grids.flatMap((g) => [...g.X, ...g.Z].map((r) => r.name)), allBlocks: Block[] = grids.flatMap((g) => g.blocks);
export const REGION: Record<RegionId, string> = { manhattan: 'Manhattan', brooklyn: 'Brooklyn', queens: 'Queens', porto: 'Porto de Nova Jersey', interior: 'Interior' };
/** Tudo que existe, com folga para a água. */
export const WORLD: Rect = { x0: LAND.x0, x1: 1190, z0: LAND.z0, z1: manhattan.shore.z1 };
export const gridAt = (x: number, z: number, m = 0): Grid | null => grids.find((g) => g.contains(x, z, m)) ?? null;
export const blockOf = (x: number, z: number): Block | null => gridAt(x, z)?.blockOf(x, z) ?? null;
/** Via fora da malha sob o ponto, com folga lateral `m`. */
export function linkAt(x: number, z: number, m = 0): { link: Link; near: Near } | null { let best: { link: Link; near: Near } | null = null; for (const link of links) { const near = nearLink(link, x, z, link.w / 2 + m + 0.01); if (near && near.d <= link.w / 2 + m && (!best || near.d < best.near.d)) best = { link, near }; } return best; }
export const onRoad = (x: number, z: number): boolean => { const g = gridAt(x, z); return g ? g.onRoad(x, z) : !!linkAt(x, z); };
/** Altura do piso: pista, relevo ou rua. Nulo sobre a água. */
export function heightAt(x: number, z: number): number | null { const g = gridAt(x, z); if (g) return g.blockOf(x, z) ? 0.15 : 0; const l = linkAt(x, z, 0.6); if (l) return l.near.y; return landY(x, z); }
/** 0 ao ar livre, 1 bem dentro do túnel. */
export function covered(x: number, y: number, z: number): number { if (y > 0) return 0; const n = nearLink(tunnel, x, z, 8); if (!n) return 0; return Math.min(1, Math.max(0, Math.min(n.s - ROOF[0], ROOF[1] - n.s) / 16 + 0.25)); }
export const inTrench = (x: number, z: number): boolean => { const n = nearLink(tunnel, x, z, 8); return !!n && n.d < 7.4; };

export interface Place { name: string; note: string; x: number; z: number; region: RegionId }
const P = (region: RegionId, name: string, note: string, x: number, z: number): Place => ({ region, name, note, x, z });
export const places: Place[] = [
  P('manhattan', 'Quarteirão de Corliss', 'Onde Marcus começa', -39.4, 3), P('manhattan', 'Torre Halewarden', 'Sede de Victor Hale', -153, -120), P('manhattan', 'Parque do Reservatório', 'Alto Norte', 116, -322), P('manhattan', 'Praça dos Estivadores', 'Centro', 0, 221), P('manhattan', 'Praça da Balança', 'Distrito Financeiro', 227, 625), P('manhattan', 'Cais Oeste', 'Onde a lancha fica', -336.5, 56), P('manhattan', 'Cais Leste', 'Cais para barcos', 331.5, 56),
  P('brooklyn', 'Ponte dos Arcos', 'Liga Manhattan ao Brooklyn', 519.5, 322), P('brooklyn', 'Moinho Kessler', 'A chaminé do cais', 783, 575), P('brooklyn', 'Praça Linden', 'Arches Hill', 970, 322), P('brooklyn', 'Píeres de Ferry Row', 'Armazéns sobre a água', 707.5, 262), P('brooklyn', 'Cais de Brooklyn', 'Cais para barcos', 707.5, 480),
  P('queens', 'Ponte do Meridiano', 'Liga Manhattan ao Queens', 519.5, -221), P('queens', 'Estação Meridian', 'A linha elevada', 858.5, -271), P('queens', 'Oficina Boone', 'Oficinas da Doca', BOONE.x + (BOONE.yaw > 0 ? 24 : -24), BOONE.z), P('queens', 'Doca de Queens', 'Cais para barcos', 707.5, -322), P('queens', 'Meridian Heights', 'Casas geminadas', 1008, -423),
  P('porto', 'Túnel do Rio Oeste', 'Liga Manhattan ao porto', -400, 322), P('porto', 'Guindaste 9', 'O maior do porto', -838, 540), P('porto', 'Cais 9', 'Cais para barcos', -838, 450), P('porto', 'Terminal Tarn', 'Pátio de contêineres', -1130, 400), P('porto', 'Alfândega', 'Entrada do porto', -1334, 160),
  P('interior', 'Ponte de Alder', 'Liga Manhattan ao interior', -596, -625), P('interior', 'Alder', 'Vila da caixa-d’água', CROSSING.alder![0], CROSSING.alder![2]), P('interior', 'Posto Alder', 'Rodovia 31', -1098, -205), P('interior', 'Represa', 'Água parada no vale', LAKE.x + 62, LAKE.z - 156), P('interior', 'Caminho das Fazendas', 'Celeiros e campo aberto', -1600, -75), P('interior', 'Portão de Hale', 'Fim do Caminho Fechado', CROSSING.hale![0], CROSSING.hale![2]),
];
const NAMED: Record<string, string> = { 'manhattan:4-10': 'Praça dos Estivadores', 'manhattan:7-13': 'Praça da Balança', 'brooklyn:3-1': 'Praça Linden', 'brooklyn:0-4': 'Moinho Kessler' };
/** Nome de uma quadra que é um lugar por si só. */
const special = (b: Block): string | null => (b.kind === 'parque' ? 'Parque do Reservatório' : b.kind === 'torre' ? 'Torre Halewarden' : (NAMED[`${b.grid.id}:${b.id}`] ?? null));
/** Nome para um ponto tocado no mapa. */
export function placeName(x: number, z: number): string { const b = blockOf(x, z), s = b && special(b); if (s) return s; const g = gridAt(x, z, 12); if (g) return g.corner(x, z); const l = linkAt(x, z, 25); if (l) return l.link.name; return near(x, z)?.name ?? (chunkAt(x, z) ? 'Interior' : 'Rio'); }
const near = (x: number, z: number): Place | undefined => places.find((p) => p.region === 'interior' && Math.hypot(p.x - x, p.z - z) < 110);
/** Onde o jogador está, para o aviso na tela. Nulo no meio de um cruzamento. */
export function whereIs(x: number, z: number): string | null {
  const g = gridAt(x, z); if (g) { const b = g.blockOf(x, z), s = b && special(b); if (s) return s; const r = g.X[g.nearestX(x)]!, q = g.Z[g.nearestZ(z)]!, a = Math.abs(x - r.c), c = Math.abs(z - q.c), area = g.areas[g.blocks.reduce((m, k) => (rectDistance(k, x, z) < rectDistance(m, x, z) ? k : m)).district]!, n = a < r.w / 2 + 6 && c > q.w / 2 + 8 ? r.name : c < q.w / 2 + 6 && a > r.w / 2 + 8 ? q.name : null; return n && `${n} · ${area}`; }
  const l = linkAt(x, z, 4), p = near(x, z); if (l && l.link.region !== 'interior') return l.link.name; if (l && l.link.id === 'ponte_alder') return l.link.name; if (l) return `${l.link.name} · ${p?.name ?? 'Interior'}`; return chunkAt(x, z) ? `${p?.name ?? 'Campo aberto'} · Interior` : null;
}

