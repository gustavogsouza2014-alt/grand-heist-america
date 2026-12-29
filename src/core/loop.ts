export const STEP = 1 / 60;
/** Até este atraso o jogo alcança o relógio; abaixo de 6 quadros por segundo ele desacelera em vez de travar. */
const MAX = STEP * 10;
export interface LoopHooks { step(dt: number): void; frame(dt: number, alpha: number): void }

/** Passo fixo de 1/60 s para as regras; imagem na taxa que o aparelho conseguir. */
export class Loop {
  private acc = 0; private last = 0; private id = 0;
  paused = false;
  /** Tempo de CPU do último quadro, em ms. */
  cpu = 0;
  constructor(private readonly hooks: LoopHooks) {}
  start(): void { this.last = performance.now(); const tick = (now: number) => { this.id = requestAnimationFrame(tick); this.advance((now - this.last) / 1000); this.last = now; }; this.id = requestAnimationFrame(tick); }
  stop(): void { cancelAnimationFrame(this.id); }
  advance(elapsed: number): void {
    const t0 = performance.now(); const dt = Math.min(Math.max(elapsed, 0), 0.25);
    if (!this.paused) {
      this.acc = Math.min(this.acc + dt, MAX);
      while (this.acc >= STEP - 1e-9) { this.hooks.step(STEP); this.acc -= STEP; }
    }
    this.hooks.frame(dt, Math.min(1, Math.max(0, this.acc / STEP))); this.cpu = performance.now() - t0;
  }
}
