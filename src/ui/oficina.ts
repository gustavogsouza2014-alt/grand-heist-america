import { COATS } from '../actors/marcus';
import { FINISHES, type FinishName } from '../vehicles/carView';
import type { Ride } from '../vehicles/ride';
import { PAINTS, TOP, tune, UPGRADES, type Part } from '../vehicles/tuning';
import { torqueAt, type VehicleSpec } from '../vehicles/vehicle';
export interface OrderHooks { change(r: Ride): void; fit(): void; fix(r: Ride): void; close(): void; /** Roupa em uso. */ coat(): number; wear(i: number): void }
/** Potência em cavalos, tirada da curva de torque. */
export function horses(s: VehicleSpec): number { let m = 0; for (let r = 800; r < s.engine.maxRpm; r += 50) m = Math.max(m, (torqueAt(s, r) * r) / 7023); return Math.round(m); }
const kg = (n: number): string => `${Math.round(n).toLocaleString('pt-BR')} kg`;

/** Painel da oficina em forma de ordem de serviço. Tudo vale na hora, e o veículo ao lado mostra. */
export class WorkOrder {
  readonly el = document.createElement('div'); private ride!: Ride; private readonly body: HTMLElement;
  constructor(private readonly h: OrderHooks) {
    this.el.className = 'folha oficina'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Oficina Boone'); this.el.innerHTML = '<section></section>'; this.body = this.el.firstElementChild as HTMLElement;
    this.el.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b || b.getAttribute('aria-disabled') === 'true') return; const o = this.ride.outfit, d = b.dataset; if (d.a === 'close') { this.h.close(); return; } if (d.a === 'fix') this.h.fix(this.ride); else { if (d.paint) o.paint = d.paint; else if (d.finish) o.finish = d.finish as FinishName; else if (d.coat) { this.h.wear(Number(d.coat)); this.fill(); return; } else if (d.part) { const k = d.part as Part, n = Math.min(TOP, Math.max(0, o.levels[k] + Number(d.d))); if (n === o.levels[k]) return; o.levels[k] = n; this.h.fit(); } this.h.change(this.ride); } this.fill(); });
  }
  show(r: Ride): void { this.ride = r; this.build(); this.fill(); this.body.scrollTop = 0; }
  private build(): void {
    const r = this.ride; this.body.innerHTML = `<header><h2>${r.spec.name}</h2><p class="ficha"></p></header>
<h3>Pintura <span class="cor"></span></h3><div class="tintas" data-row>${PAINTS.map(([c, n]) => `<button type="button" data-paint="${c}" style="--tinta:${c}" aria-label="${n}"></button>`).join('')}</div>
<div class="acabamentos" data-row>${Object.entries(FINISHES).map(([k, f]) => `<button type="button" data-finish="${k}">${f[0]}</button>`).join('')}</div>
<h3>Roupa do Marcus <span class="roupa"></span></h3><div class="tintas" data-row>${COATS.map(([n, c], i) => `<button type="button" data-coat="${i}" style="--tinta:${i ? c : '#8d7a5b'}" aria-label="Roupa ${n}"></button>`).join('')}</div>
<h3>Melhorias</h3>${(Object.keys(UPGRADES) as Part[]).map((k) => `<div class="melhoria" data-row data-k="${k}"><div><b>${UPGRADES[k].name}</b><small></small></div><i aria-hidden="true">${'<s></s>'.repeat(TOP)}</i><button type="button" data-part="${k}" data-d="-1" aria-label="Voltar um nível: ${UPGRADES[k].name}">−</button><button type="button" data-part="${k}" data-d="1" aria-label="Subir um nível: ${UPGRADES[k].name}">+</button></div>`).join('')}
<footer data-row><button type="button" data-a="fix"></button><button type="button" class="principal" data-a="close">Voltar para a rua</button></footer>`;
  }
  private fill(): void {
    const { spec, outfit: o, view } = this.ride, s = tune(spec, o.levels), q = <T extends HTMLElement>(k: string): T => this.body.querySelector<T>(k)!; q('.ficha').textContent = `${spec.class}, ${kg(spec.curb ?? spec.mass)}, ${horses(s)} cavalos, leva ${kg(spec.cargo)}`; q('.cor').textContent = PAINTS.find(([c]) => c === o.paint)?.[1] ?? 'De fábrica';
    q('.roupa').textContent = COATS[this.h.coat()]?.[0] ?? ''; for (const b of this.body.querySelectorAll<HTMLElement>('[data-coat]')) b.setAttribute('aria-pressed', String(Number(b.dataset.coat) === this.h.coat())); for (const b of this.body.querySelectorAll<HTMLElement>('[data-paint]')) b.setAttribute('aria-pressed', String(b.dataset.paint === o.paint)); for (const b of this.body.querySelectorAll<HTMLElement>('[data-finish]')) b.setAttribute('aria-pressed', String(b.dataset.finish === o.finish));
    for (const e of this.body.querySelectorAll<HTMLElement>('.melhoria')) { const k = e.dataset.k as Part, n = o.levels[k]; e.querySelector('small')!.textContent = `${UPGRADES[k].steps[n]}. ${UPGRADES[k].note}.`; e.querySelectorAll('s').forEach((x, i) => x.classList.toggle('on', i < n)); for (const b of e.querySelectorAll('button')) b.setAttribute('aria-disabled', String(b.dataset.d === '1' ? n >= TOP : n <= 0)); }
    const f = q('[data-a=fix]'); f.textContent = view.dented ? 'Consertar lataria' : 'Lataria sem amassados'; f.setAttribute('aria-disabled', String(!view.dented));
  }
}
