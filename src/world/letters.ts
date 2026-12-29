/** Letreiros das regiões, desenhados na abertura do jogo: texto, fundo, letra. Lugares e marcas inventados. */
export const LETTERS: readonly (readonly [string, string, string])[] = [
  ['MANHATTAN', '#12432f', '#e9e6da'], ['BROOKLYN', '#12432f', '#e9e6da'], ['QUEENS', '#12432f', '#e9e6da'], ['PORT TERMINAL', '#12432f', '#e9e6da'], ['ALDER', '#12432f', '#e9e6da'], ['TUNNEL', '#12432f', '#e9e6da'], ['HIGHWAY 31', '#1c2f4a', '#e9e6da'], ['ALDER BRIDGE', '#12432f', '#e9e6da'],
  ['OSTROW AUTO BODY', '#6d1f17', '#e8dcc0'], ['TIRES & BRAKES', '#c0862c', '#1d1a17'], ['BOONE AUTO REPAIR', '#1f3a33', '#e6dfc8'], ['LEDGER GLASS', '#d6d0bf', '#20342f'], ['PELL BROS. METAL', '#3c3a36', '#d9a441'], ['24 HR TOWING', '#1f2225', '#e3b33d'], ['MERIDIAN AVE', '#1b1d20', '#e9e6da'], ['CROSSWAY LAUNDRY', '#ded8c6', '#7b2a22'],
  ['ALDER GAS', '#8a2a1c', '#f0e8d4'], ['GENERAL STORE', '#e2d9c0', '#3b2a1c'], ['DINER', '#1c2b36', '#f0a24a'], ['ALDER MOTEL', '#20342f', '#f0a24a'], ['VACANCY', '#141618', '#ff6a3a'], ['PRIVATE ROAD', '#e4dfd0', '#7b1d14'], ['HALEWARDEN', '#0d1a19', '#9fd0c4'], ['NO TRESPASSING', '#e4dfd0', '#7b1d14'],
  ['KESSLER MILLS', '#6b3526', '#e6d9bd'], ['BERTH 9', '#d9a441', '#1d1a17'], ['TARN LINE', '#20404f', '#e6e0cf'], ['ORRIN FREIGHT', '#7a3214', '#efe5cf'], ['COLD STORAGE', '#d9dcd8', '#22495c'], ['CUSTOMS', '#2b2f33', '#e6e0cf'], ['CLEARANCE 14 FT', '#c8a02e', '#1d1a17'], ['SPEED LIMIT 45', '#e4e2da', '#1d1d1d'],
];
export const ROWS = 16;
/** Coordenadas do letreiro na figura: uv de um quadro anti-horário. */
export function signCell(t: string): number[] { const i = LETTERS.findIndex((l) => l[0] === t); if (i < 0) throw new Error(`letreiro ausente: ${t}`); const c = i % 2, r = Math.floor(i / 2), e = 0.002, a = c / 2 + e, b = (c + 1) / 2 - e, d = 1 - (r + 1) / ROWS + e, u = 1 - r / ROWS - e; return [a, d, b, d, b, u, a, u]; }
