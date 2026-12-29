/**
 * Área do jogo, sempre deitada. No celular, a moldura da página pode continuar em pé mesmo com o aparelho virado
 * (rotação travada, ou aplicativo que não gira). Nesse caso o próprio jogo se desenha girado 90° para a direita.
 */
export const view = { w: 1, h: 1, turned: false };
export function fitView(): void {
  const W = Math.max(1, innerWidth), H = Math.max(1, innerHeight), e = document.documentElement; view.turned = H > W && matchMedia('(pointer: coarse)').matches; view.w = view.turned ? H : W; view.h = view.turned ? W : H;
  e.classList.toggle('deitado', view.turned); e.classList.toggle('baixo', view.h <= 430); e.style.setProperty('--lw', `${view.w}px`); e.style.setProperty('--lh', `${view.h}px`);
}
/** Ponto da página -> ponto na área do jogo. */
export const toView = (x: number, y: number): [number, number] => (view.turned ? [y, innerWidth - x] : [x, y]);
