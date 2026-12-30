import { clamp } from '../core/math';
import type { DriveInput } from '../vehicles/vehicle';
export type Device = 'teclado' | 'controle' | 'toque';
export type Press = 'interact' | 'crouch' | 'lights' | 'pause' | 'reset' | 'confirm' | 'cancel' | 'camera' | 'map' | 'up' | 'down' | 'left' | 'right';
export interface Actions { moveX: number; moveY: number; lookX: number; lookY: number; run: boolean; drive: DriveInput; horn: boolean }
/** Zona morta circular com resposta suave perto do centro. */
export function stick(x: number, y: number, dead = 0.14): [number, number] { const m = Math.hypot(x, y); if (m < dead) return [0, 0]; const k = clamp((m - dead) / (1 - dead), 0, 1) ** 1.4 / m; return [x * k, y * k]; }

/** Teclado, mouse, controle e toque viram as mesmas ações. */
export class Input {
  device: Device = 'teclado'; onDevice: ((d: Device) => void) | null = null; enabled = false; sensitivity = 1; invertY = false; steerHelp = true;
  /** Roteiro automático dos testes: substitui o jogador. */
  script: Partial<Actions> | null = null;
  readonly touch = { x: 0, y: 0, run: false, gas: 0, brake: 0, hand: false, horn: false }; private readonly keys = new Set<string>(); private readonly pressed = new Set<Press>(); private readonly pad = new Set<number>(); private lx = 0; private ly = 0; private steer = 0; private edge = 0; locked = false;
  constructor(private readonly canvas: HTMLElement) {
    const map: Record<string, Press> = { KeyE: 'interact', KeyC: 'crouch', KeyL: 'lights', Escape: 'pause', KeyP: 'pause', KeyR: 'reset', Enter: 'confirm', KeyV: 'camera', KeyM: 'map', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    addEventListener('keydown', (e) => { if (e.code !== 'Escape' && (e.target as HTMLElement).closest?.('input,select')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && this.enabled) e.preventDefault(); if (!e.repeat) { const p = map[e.code]; if (p) this.pressed.add(p); } this.keys.add(e.code); if (this.device !== 'teclado') this.use('teclado'); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.release());
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { this.use('teclado'); if (this.enabled && !this.locked) { try { canvas.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ } this.lock(); } } });
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !this.enabled) return; this.addLook(e.movementX, e.movementY); const x = e.clientX / innerWidth; this.edge = this.locked ? 0 : x > 0.93 ? (x - 0.93) / 0.07 : x < 0.07 ? (x - 0.07) / 0.07 : 0; });
    document.documentElement.addEventListener('pointerleave', () => (this.edge = 0)); document.addEventListener('pointerlockchange', () => { this.edge = 0; const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked && this.enabled) this.pressed.add('pause'); });
  }
  lock(): void { try { const p = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => undefined); } catch { /* sem captura: o mouse solto e as bordas da tela continuam girando a câmera */ } }
  unlock(): void { if (document.pointerLockElement) document.exitPointerLock(); }
  use(d: Device): void { if (d !== this.device) { this.device = d; this.onDevice?.(d); } }
  addLook(dx: number, dy: number): void { this.lx += dx * 0.0023; this.ly += dy * 0.0021; }
  press(p: Press): void { this.pressed.add(p); }
  take(p: Press): boolean { return this.pressed.delete(p); }
  release(): void { this.keys.clear(); this.edge = 0; Object.assign(this.touch, { x: 0, y: 0, run: false, gas: 0, brake: 0, hand: false, horn: false }); }
  flush(): void { this.pressed.clear(); this.lx = this.ly = 0; }

  private gamepad(): Gamepad | null { try { for (const g of navigator.getGamepads?.() ?? []) if (g?.connected && g.buttons.length > 8) return g; } catch { /* bloqueado pela página */ } return null; }
  /** Lê tudo uma vez por quadro. */
  read(dt: number, speed: number): Actions {
    const k = (c: string): number => (this.keys.has(c) ? 1 : 0), t = this.touch; if (this.enabled && this.device === 'teclado') this.lx += clamp(this.edge, -1, 1) * dt * 2.2; let mx = clamp(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), -1, 1), my = clamp(k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), -1, 1), run = !!(k('ShiftLeft') || k('ShiftRight')), gas = Math.max(k('KeyW'), k('ArrowUp')), brake = Math.max(k('KeyS'), k('ArrowDown')), hand = !!k('Space'), horn = !!k('KeyH'), analog = 0;
    if (this.device === 'toque') { mx = t.x; my = t.y; run = t.run; gas = t.gas; brake = t.brake; hand = t.hand; horn = t.horn; analog = t.x; }
    const g = this.gamepad(); if (g) {
      const b = (i: number): number => g.buttons[i]?.value ?? 0, on: Partial<Record<number, Press>> = { 3: 'interact', 11: 'crouch', 9: 'pause', 0: 'confirm', 1: 'cancel', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 10: 'camera', 8: 'map', 2: 'lights' }; g.buttons.forEach((q, i) => { if (q.pressed && !this.pad.has(i)) { this.pad.add(i); this.use('controle'); const p = on[i]; if (p) this.pressed.add(p); } else if (!q.pressed) this.pad.delete(i); });
      const [ax, ay] = stick(g.axes[0] ?? 0, g.axes[1] ?? 0), [bx, by] = stick(g.axes[2] ?? 0, g.axes[3] ?? 0); if (ax || ay || bx || by) this.use('controle'); if (this.device === 'controle') { mx = ax; my = -ay; analog = ax; run = b(0) > 0.4; gas = b(7); brake = b(6); hand = b(1) > 0.4 || b(5) > 0.4; horn = b(4) > 0.4; this.lx += bx * dt * 2.7; this.ly += by * dt * 1.9; }
    }
    // volante: teclado vira aos poucos; analógico e toque seguem o dedo
    const kb = this.device === 'teclado', want = kb ? mx : analog, sp = Math.abs(speed); this.steer = kb ? this.steer + clamp(want - this.steer, -dt * (want ? 3.4 : 5.5), dt * (want ? 3.4 : 5.5)) : want;
    const s: Actions = { moveX: mx, moveY: my, lookX: this.lx * this.sensitivity, lookY: this.ly * this.sensitivity * (this.invertY ? -1 : 1), run, horn, drive: { throttle: gas, brake, steer: -this.steer * (this.steerHelp ? 1 - Math.min(0.28, sp * 0.009) : 1), handbrake: hand } }; this.lx = this.ly = 0; if (!this.enabled) return { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false, horn: false, drive: { throttle: 0, brake: 0, steer: 0, handbrake: false } };
    return this.script ? { ...s, ...this.script } : s;
  }
}
