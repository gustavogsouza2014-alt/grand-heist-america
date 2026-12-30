/** Semáforos de Manhattan. Todos seguem o mesmo relógio: primeiro as avenidas (eixo z), depois as ruas (eixo x). */
export type Axis = 'x' | 'z';
export type Light = 'verde' | 'amarelo' | 'vermelho';
export const GREEN = 16, YELLOW = 3, CLEAR = 3, HALF = GREEN + YELLOW + CLEAR, CYCLE = HALF * 2;
/** Tempo dentro da vez de cada eixo. */
const turn = (axis: Axis, t: number): number => ((((t - (axis === 'z' ? 0 : HALF)) % CYCLE) + CYCLE) % CYCLE);
/** Luz para os carros que andam naquele eixo. */
export function light(axis: Axis, t: number): Light { const s = turn(axis, t); return s < GREEN ? 'verde' : s < GREEN + YELLOW ? 'amarelo' : 'vermelho'; }
/** Segundos até o eixo ficar verde de novo; 0 se já está. */
export function untilGreen(axis: Axis, t: number): number { const s = turn(axis, t); return s < GREEN ? 0 : CYCLE - s; }
/** Quem atravessa andando no eixo pedido vai junto com os carros daquele eixo. Só começa se der tempo de chegar. */
export function mayWalk(axis: Axis, t: number, width: number, speed: number): boolean { const s = turn(axis, t); return s < GREEN && s + width / Math.max(0.3, speed) < HALF - 0.5; }
/** O que o sinal de pedestre mostra: andando, piscando (não comece) ou parado. */
export function walkSign(axis: Axis, t: number): 'ande' | 'pisca' | 'pare' { const s = turn(axis, t); return s < 7 ? 'ande' : s < GREEN + YELLOW ? 'pisca' : 'pare'; }
