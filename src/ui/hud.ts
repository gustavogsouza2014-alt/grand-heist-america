import type { Nav } from '../world/nav';
import { metres } from '../world/nav';
import { drawCar, drawCity, drawGoal, drawPlayer, drawRoute, type Marker } from './map';
import type { Device } from '../input/input';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export const KEYS: Record<Device, { act: string; hint: { foot: string; car: string; boat: string; cop: string } }> = {
  teclado: { act: 'E', hint: { foot: 'WASD ou setas andam, Shift corre, C agacha. O mouse move a câmera. M abre o mapa.', car: 'W acelera, S freia e dá ré, Espaço é o freio de mão. H buzina, L liga os faróis.', boat: 'W acelera, S freia e dá ré. A lancha demora a parar: solte antes. Para descer, encoste num cais.', cop: 'H liga e desliga a sirene.' } },
  controle: { act: 'Y / △', hint: { foot: 'Analógico esquerdo anda, A / ✕ corre. O direito move a câmera. Select abre o mapa.', car: 'Gatilho direito acelera, esquerdo freia e dá ré. B / ○ é o freio de mão.', boat: 'Gatilho direito acelera, esquerdo freia e dá ré. A lancha demora a parar. Para descer, encoste num cais.', cop: 'LB / L1 liga e desliga a sirene.' } },
  toque: { act: '', hint: { foot: 'Arraste à esquerda para andar; além da borda, corre. Arraste à direita para olhar. Toque no mapa para marcar um destino.', car: 'Arraste à esquerda para virar. Acelerador e freio ficam à direita.', boat: 'Arraste à esquerda para virar. A lancha demora a parar: solte antes. Para descer, encoste num cais.', cop: 'O botão Buzina liga e desliga a sirene.' } },
};
/** Quando a página não deixa prender o mouse. */
export const LOOSE = 'WASD ou setas andam, Shift corre, C agacha. O mouse move a câmera: leve-o à borda para girar mais.';
/** Interface discreta: o que não é necessário some depois de alguns segundos. */
export class Hud {
  readonly root = el('div', 'hud'); readonly map = el('canvas', 'mapa'); private readonly trip = el('div', 'viagem'); private readonly speed = el('div', 'velocidade', '<b>0</b><span>km/h</span><small></small>'); private readonly place = el('div', 'local'); private readonly hint = el('div', 'dica'); private readonly act = el('div', 'acao', '<kbd></kbd><span></span>'); private readonly note = el('div', 'aviso'); readonly fade = el('div', 'preto'); readonly pauseBtn = el('button', 'pausar'); private readonly timers = new Map<HTMLElement, number>(); private last = ''; private cx: CanvasRenderingContext2D;
  constructor(host: HTMLElement) { this.note.setAttribute('role', 'status'); this.pauseBtn.type = 'button'; this.pauseBtn.setAttribute('aria-label', 'Pausar'); this.map.setAttribute('role', 'button'); this.map.setAttribute('aria-label', 'Abrir o mapa'); this.root.append(this.map, this.trip, this.speed, this.place, this.hint, this.act, this.note, this.pauseBtn); host.append(this.fade, this.root); this.map.width = 352; this.map.height = 232; this.cx = this.map.getContext('2d')!; }
  show(v: boolean): void { this.root.classList.toggle('ver', v); }
  private flash(e: HTMLElement, text: string, s: number): void { e.textContent = text; e.classList.add('ver'); clearTimeout(this.timers.get(e)); this.timers.set(e, window.setTimeout(() => e.classList.remove('ver'), s * 1000)); }
  /** Aviso importante: a dica sai da frente. */
  tell(t: string, s = 4): void { this.hint.classList.remove('ver'); this.flash(this.note, t, s); } where(t: string): void { this.flash(this.place, t, 4); } help(t: string): void { this.flash(this.hint, t, 7); }
  action(label: string | null, d: Device): void { const k = label ? KEYS[d].act + label : ''; if (k === this.last) return; this.last = k; this.act.classList.toggle('ver', !!label); if (label) { this.act.children[0]!.textContent = KEYS[d].act; this.act.children[1]!.textContent = label; } }
  car(on: boolean, kmh: number, gear: number, load: number): void { this.speed.classList.toggle('ver', on); if (!on) return; const b = this.speed.children[0]!, t = String(Math.round(kmh)); if (b.textContent !== t) b.textContent = t; const s = `${gear < 0 ? 'Ré' : gear ? `${gear}ª` : 'Avante'}${load > 0 ? ` · carga ${Math.round(load)} kg` : ''}`, m = this.speed.children[2]!; if (m.textContent !== s) m.textContent = s; }
  minimap(me: Marker, camYaw: number, cars: Marker[], nav: Nav, wide: boolean): void {
    const c = this.cx, W = 352, H = 232, S = wide ? 1.35 : 2.1, r = 240 / S; c.setTransform(1, 0, 0, 1, 0, 0); c.translate(W / 2, H * 0.6); c.rotate(camYaw + Math.PI); c.scale(S, S); c.translate(-me.x, -me.z); drawCity(c, me.x, me.z, r, true); drawRoute(c, nav.route, 11 / S); for (const q of cars) if (Math.hypot(q.x - me.x, q.z - me.z) < r) drawCar(c, q, 3.2 / S); const g = nav.goal; if (g && Math.hypot(g.x - me.x, g.z - me.z) < r) drawGoal(c, g.x, g.z, 4 / S, -(camYaw + Math.PI)); drawPlayer(c, me, 4.6 / S);
    const t = g ? metres(nav.left) : ''; if (this.trip.textContent !== t) { this.trip.textContent = t; this.trip.classList.toggle('ver', !!t); }
    c.setTransform(1, 0, 0, 1, 0, 0); const a = camYaw + Math.PI, nx = Math.sin(a), ny = -Math.cos(a), k = Math.min((W / 2 - 18) / Math.max(0.001, Math.abs(nx)), (ny < 0 ? H * 0.6 - 18 : H * 0.4 - 18) / Math.max(0.001, Math.abs(ny))); c.fillStyle = '#1b1e21'; const px = W / 2 + nx * k, py = H * 0.6 + ny * k; c.fillRect(px - 14, py - 14, 28, 28); c.fillStyle = '#ede8dc'; c.font = '600 24px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', px, py + 1);
  }
}
