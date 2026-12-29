import { islands, layout } from '../world/layout';
import type { Device } from '../input/input';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export const KEYS: Record<Device, { act: string; hint: { foot: string; car: string } }> = {
  teclado: { act: 'E', hint: { foot: 'WASD ou setas andam, Shift corre, C agacha. O mouse move a câmera.', car: 'W acelera, S freia e dá ré, Espaço é o freio de mão. H buzina, L liga os faróis.' } },
  controle: { act: 'Y / △', hint: { foot: 'Analógico esquerdo anda, A / ✕ corre. O direito move a câmera.', car: 'Gatilho direito acelera, esquerdo freia e dá ré. B / ○ é o freio de mão.' } },
  toque: { act: '', hint: { foot: 'Arraste à esquerda para andar; além da borda, corre. Arraste à direita para olhar.', car: 'Arraste à esquerda para virar. Acelerador e freio ficam à direita.' } },
};
/** Quando a página não deixa prender o mouse. */
export const LOOSE = 'WASD ou setas andam, Shift corre, C agacha. O mouse move a câmera: leve-o à borda para girar mais.';
/** Interface discreta: o que não é necessário some depois de alguns segundos. */
export class Hud {
  readonly root = el('div', 'hud'); private readonly map = el('canvas', 'mapa'); private readonly speed = el('div', 'velocidade', '<b>0</b><span>km/h</span><small></small>'); private readonly place = el('div', 'local'); private readonly hint = el('div', 'dica'); private readonly act = el('div', 'acao', '<kbd></kbd><span></span>'); private readonly note = el('div', 'aviso'); readonly fade = el('div', 'preto'); readonly pauseBtn = el('button', 'pausar'); private readonly timers = new Map<HTMLElement, number>(); private last = ''; private cx: CanvasRenderingContext2D;
  constructor(host: HTMLElement) { this.note.setAttribute('role', 'status'); this.pauseBtn.type = 'button'; this.pauseBtn.setAttribute('aria-label', 'Pausar'); this.map.setAttribute('aria-hidden', 'true'); this.root.append(this.map, this.speed, this.place, this.hint, this.act, this.note, this.pauseBtn); host.append(this.fade, this.root); this.map.width = 352; this.map.height = 232; this.cx = this.map.getContext('2d')!; }
  show(v: boolean): void { this.root.classList.toggle('ver', v); }
  private flash(e: HTMLElement, text: string, s: number): void { e.textContent = text; e.classList.add('ver'); clearTimeout(this.timers.get(e)); this.timers.set(e, window.setTimeout(() => e.classList.remove('ver'), s * 1000)); }
  /** Aviso importante: a dica sai da frente. */
  tell(t: string, s = 4): void { this.hint.classList.remove('ver'); this.flash(this.note, t, s); } where(t: string): void { this.flash(this.place, t, 4); } help(t: string): void { this.flash(this.hint, t, 7); }
  action(label: string | null, d: Device): void { const k = label ? KEYS[d].act + label : ''; if (k === this.last) return; this.last = k; this.act.classList.toggle('ver', !!label); if (label) { this.act.children[0]!.textContent = KEYS[d].act; this.act.children[1]!.textContent = label; } }
  car(on: boolean, kmh: number, gear: number, load: number): void { this.speed.classList.toggle('ver', on); if (!on) return; const b = this.speed.children[0]!, t = String(Math.round(kmh)); if (b.textContent !== t) b.textContent = t; const s = `${gear < 0 ? 'Ré' : `${gear}ª`}${load > 0 ? ` · carga ${Math.round(load)} kg` : ''}`, m = this.speed.children[2]!; if (m.textContent !== s) m.textContent = s; }
  minimap(x: number, z: number, camYaw: number, yaw: number, car: { x: number; z: number; yaw: number } | null): void {
    const c = this.cx, W = 352, H = 232, S = 2.35; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#4a4f52'; c.fillRect(0, 0, W, H); c.translate(W / 2, H * 0.6); c.rotate(camYaw + Math.PI); c.scale(S, S); c.translate(-x, -z);
    c.fillStyle = '#24282b'; for (const r of islands) c.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); c.fillStyle = '#343a3d'; for (const l of layout.lots) c.fillRect(l.x[0]! + 0.4, l.z[0]! + 0.4, l.x[1]! - l.x[0]! - 0.8, l.z[1]! - l.z[0]! - 0.8);
    const L = layout.limits, R = layout.roads; c.fillStyle = '#a6452e'; for (const r of [R.west, R.east]) for (const z2 of L.z) c.fillRect(r[0], z2 - 0.8, r[1] - r[0], 1.6); for (const r of [R.north, R.south]) for (const x2 of L.x) c.fillRect(x2 - 0.8, r[0], 1.6, r[1] - r[0]);
    const mark = (a: number, b: number, w: number, f: () => void): void => { c.save(); c.translate(a, b); c.rotate(-w); f(); c.restore(); }; if (car) mark(car.x, car.z, car.yaw, () => { c.fillStyle = '#e8a24a'; c.fillRect(-1.5, -3, 3, 6); }); mark(x, z, yaw, () => { c.fillStyle = '#ede8dc'; c.beginPath(); c.moveTo(0, 4.6); c.lineTo(3, -3.2); c.lineTo(0, -1.6); c.lineTo(-3, -3.2); c.fill(); });
    c.setTransform(1, 0, 0, 1, 0, 0); const a = camYaw + Math.PI, nx = Math.sin(a), ny = -Math.cos(a), k = Math.min((W / 2 - 18) / Math.max(0.001, Math.abs(nx)), (ny < 0 ? H * 0.6 - 18 : H * 0.4 - 18) / Math.max(0.001, Math.abs(ny))); c.fillStyle = '#1b1e21'; const px = W / 2 + nx * k, py = H * 0.6 + ny * k; c.fillRect(px - 14, py - 14, 28, 28); c.fillStyle = '#ede8dc'; c.font = '600 24px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', px, py + 1);
  }
}
