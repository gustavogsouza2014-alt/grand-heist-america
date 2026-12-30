import { Mesh, type Material, type Scene, type Vector3 } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import type { Physics } from '../physics/physics';
import type { Bucket } from './buildings';
import { grids, WORLD } from './atlas';
import type { Order, Reply } from './builder';
import { assemble, cells, shells, type Cell, type Part, type Shell } from './catalog';
import { rectDistance } from './grid';
import { homePosts, shoreSolids } from './ground';
import { waterSolids } from './channel';
import type { Rect } from './layout';
import { geometryOf } from './geometry';
import { bytes } from './mesher';
import { LAND, type Chunk } from './terrain';
export { cells, shells } from './catalog';

const PLAIN = new Set<Bucket>(['luz', 'vitrine', 'vidro', 'sombra', 'agua', 'tunel']), ORDER: Partial<Record<Bucket, number>> = { sombra: 1, marca: 2, vidro: 4 };
/** O que some primeiro com a distância, em metros. */
const REACH: Partial<Record<Bucket, number>> = { marca: 150, nome: 70, vitrine: 170, fino: 130, agua: 400, letra: 210 }, /** Peças que fazem sombra mesmo de longe. */ CAST = new Set<Bucket>(['fachada', 'torre', 'estrutura', 'lata', 'mata']);
/** No modo leve, miudezas do interior somem mais cedo. */
const WILD: Partial<Record<Bucket, number>> = { liso: 130, fino: 70, vitrine: 130, letra: 110, janela: 170 };
/** `job`: montagem em andamento aqui mesmo. `sent`: pedido feito ao outro processo. `parts`: malhas prontas à espera de entrar em cena. */
export interface Unit { meshes: Mesh[]; job: Iterator<void, Part[]> | null; sent: number; parts: Part[]; dead: boolean; rect: Rect; shell: boolean; i: number }
const PHYS = 90, PHYS_OUT = 120, /** Quanto de malha entra em cena por quadro, em bytes. */ LOAD = 500_000, /** Pedidos ao mesmo tempo. */ ASK = 2;

/** Carrega e descarrega a cidade em volta do jogador, aos poucos. */
export class Stream {
  readonly sectors = new Map<Shell['key'], Unit>(); readonly near = new Map<Cell['key'], Unit>(); private readonly bodies = new Map<Cell['key'], RAPIERNS.Collider[]>(); radius = 90; far = 430; detailShadows = false; fine = 90; /** Malha enviada à placa no último quadro, em bytes. */ sent = 0; /** Maior fatia de trabalho já feita em um quadro, em ms. */ worst = 0;
  private worker: Worker | null = null; private next = 1; private readonly asked = new Map<number, { u: Unit; at: number }>(); private fresh: Mesh[] = []; private readonly seen = { x: 1e9, z: 1e9, ax: 1e9, az: 1e9, cx: 1e9, cz: 1e9, key: '' }; private readonly shown = { x: 1e9, z: 1e9 }; private readonly sided: { mesh: Mesh; sides: number[]; rect: Rect }[] = [];
  constructor(private readonly scene: Scene, private readonly physics: Physics, private readonly mats: Record<Bucket, Material>) { for (const g of grids) for (const s of shoreSolids(g)) physics.box(s); for (const s of waterSolids()) physics.box(s); { const { x0, x1, z0, z1 } = WORLD, y = 40, h = 60; for (const [x, z, hx, hz] of [[x0 + 10, (z0 + z1) / 2, 2, 1200], [(x0 + x1) / 2, z0 + 10, 1800, 2]] as const) physics.box({ x, y, z, hx, hy: h, hz, friction: 0 }); } for (const p of homePosts()) physics.post(p.x, 0, p.z, p.r, p.h); }
  /** Liga o processo que monta as malhas. Se o aparelho não deixar, tudo continua sendo montado aqui, em fatias. */
  help(): void { try { const w = new Worker(new URL('./builder.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Reply>) => this.receive(e.data); w.onerror = () => this.alone(); w.onmessageerror = () => this.alone(); this.worker = w; } catch { this.worker = null; } }
  get helped(): boolean { return !!this.worker; }
  private alone(): void { this.worker?.terminate(); this.worker = null; for (const { u } of this.asked.values()) u.sent = 0; this.asked.clear(); }
  private receive(r: Reply): void { const a = this.asked.get(r.id); this.asked.delete(r.id); if (!a || a.u.sent !== r.id) return; const { u } = a; u.sent = 0; u.job = null; if (r.land) { const c = (u.shell ? shells : cells)[u.i]!.key as Chunk; if (!c.y) { c.g = r.land.g; c.y = r.land.y; } } if (!u.dead) u.parts = r.parts; }
  private unit(shell: boolean, i: number, rect: Rect): Unit { return { meshes: [], job: assemble(shell, i), sent: 0, parts: [], dead: false, rect, shell, i }; }
  /** Põe em cena a próxima malha pronta. Com `soft`, ela é enviada à placa já neste quadro, para não pesar quando a câmera virar. */
  private attach(u: Unit, soft: boolean): number {
    const { b, q } = u.parts.shift()!, mesh = new Mesh(geometryOf(q), this.mats[b]); mesh.name = `${b}|${u.shell ? 'setor' : 'perto'}`; mesh.userData.b = b; mesh.matrixAutoUpdate = false; mesh.matrixWorldAutoUpdate = false; mesh.receiveShadow = !PLAIN.has(b) || b === 'agua'; mesh.castShadow = u.shell ? CAST.has(b) : this.detailShadows && (b === 'liso' || b === 'fino'); mesh.renderOrder = ORDER[b] ?? 0;
    if (q.sides) { const g = mesh.geometry, all = q.sides[4]!; this.sided.push({ mesh, sides: q.sides, rect: u.rect }); g.setDrawRange(0, all); mesh.userData.range = [0, all]; mesh.onBeforeShadow = () => g.setDrawRange(0, all); mesh.onAfterShadow = () => { const [a, n] = mesh.userData.range as [number, number]; g.setDrawRange(a, n); }; }
    u.meshes.push(mesh); this.scene.add(mesh); this.shown.x = 1e9; if (soft) { mesh.frustumCulled = false; this.fresh.push(mesh); } return bytes(q);
  }
  private drop(u: Unit): void { u.dead = true; u.parts = []; for (const m of u.meshes) { this.scene.remove(m); m.geometry.dispose(); if (m.userData.range) { const i = this.sided.findIndex((s) => s.mesh === m); if (i >= 0) this.sided.splice(i, 1); } } }
  /** Escolhe o que deve existir. O chão em volta do carro do jogador (`car`) nunca é descarregado. (ax, az) é onde o jogador estará em instantes. */
  want(x: number, z: number, ax: number, az: number, car?: { x: number; z: number }, all = false): void {
    const s0 = this.seen, cx = car?.x ?? 0, cz = car?.z ?? 0, key = `${this.far}|${this.radius}`, near = (a: number, b: number): boolean => Math.abs(a - b) < 1.2; if (key === s0.key && near(x, s0.x) && near(z, s0.z) && near(ax, s0.ax) && near(az, s0.az) && near(cx, s0.cx) && near(cz, s0.cz)) return; Object.assign(s0, { x, z, ax, az, cx, cz, key });
    let made = 0; const d = (r: Rect): number => Math.min(rectDistance(r, x, z), rectDistance(r, ax, az));
    shells.forEach(({ key: s, rect }, i) => { const q = d(rect); if (q > this.far + 90 && !this.sectors.has(s)) return; const u = this.sectors.get(s); if (!u && q < this.far) this.sectors.set(s, this.unit(true, i, rect)); else if (u && q > this.far + 90) { this.drop(u); this.sectors.delete(s); } });
    cells.forEach((c, i) => { const b = c.key, q = d(c.rect), p = car ? Math.min(q, rectDistance(c.rect, car.x, car.z) + 60) : q; if (q > 300 && p > 300 && !this.near.has(b) && !this.bodies.has(b)) return; const u = this.near.get(b); if (!u && c.near && q < this.radius) this.near.set(b, this.unit(false, i, c.rect)); else if (u && q > this.radius + 45) { this.drop(u); this.near.delete(b); }
      const has = this.bodies.get(b); if (!has && p < PHYS && (all || p < 45 || made < 1)) this.bodies.set(b, c.collide(this.physics)), made++; else if (!has && p < PHYS) s0.key = ''; else if (has && p > PHYS_OUT) { for (const k of has) this.physics.world.removeCollider(k, false); this.bodies.delete(b); } });
  }
  /** Trabalha até `ms` milissegundos, do mais perto para o mais longe. Com tempo de sobra (`ms` enorme), termina tudo aqui mesmo. */
  work(ms: number, x: number, z: number): void {
    const t0 = performance.now(), all = ms > 1e6; this.sent = 0; for (const m of this.fresh) m.frustumCulled = true; this.fresh.length = 0; const l: { u: Unit; d: number }[] = []; for (const u of this.sectors.values()) if (u.job || u.parts.length) l.push({ u, d: rectDistance(u.rect, x, z) }); for (const u of this.near.values()) if (u.job || u.parts.length) l.push({ u, d: rectDistance(u.rect, x, z) + 1 }); if (!l.length) return; l.sort((a, b) => a.d - b.d);
    // nunca soma uma malha grande a outras no mesmo quadro: ela vai sozinha
    let sent = 0; for (const { u } of l) { while (u.parts.length && (all || !sent || sent + bytes(u.parts[0]!.q) <= LOAD)) sent += this.attach(u, !all); if (!all && sent && (u.parts.length || sent >= LOAD)) break; } this.sent = sent;
    if (this.worker && !all) { for (const { u } of l) { if (this.asked.size >= ASK) break; if (!u.job || u.sent) continue; const id = (u.sent = this.next++); this.asked.set(id, { u, at: t0 }); this.worker.postMessage({ id, shell: u.shell, i: u.i } satisfies Order); } for (const a of this.asked.values()) if (t0 - a.at > 8000) { this.alone(); break; } }
    else for (const { u } of l) { while (u.job) { const r = u.job.next(); if (r.done) { u.job = null; u.sent = 0; u.parts = r.value; } if (!all && performance.now() - t0 >= ms) { this.worst = Math.max(this.worst, performance.now() - t0); return; } } while (all && u.parts.length) this.attach(u, false); }
    this.worst = Math.max(this.worst, performance.now() - t0);
  }
  get pending(): number { let n = 0; for (const u of this.sectors.values()) if (u.job || u.parts.length) n++; for (const u of this.near.values()) if (u.job || u.parts.length) n++; return n; }
  /** Esconde detalhes que não se veem de longe. */
  show(x: number, z: number): void { if (Math.abs(x - this.shown.x) < 0.5 && Math.abs(z - this.shown.z) < 0.5) return; this.shown.x = x; this.shown.z = z; const low = this.radius < 40; for (const u of this.sectors.values()) { const d = rectDistance(u.rect, x, z); const wild = low && u.rect.x1 <= LAND.x1 && u.rect.z1 <= LAND.z1; for (const m of u.meshes) { const k = m.userData.b as Bucket; m.visible = d < (wild ? WILD[k] ?? 1e9 : (REACH[k] ?? 1e9)); } } for (const u of this.near.values()) { const d = rectDistance(u.rect, x, z); for (const m of u.meshes) { const k = m.userData.b as Bucket; m.visible = k === 'fino' || k === 'capim' || k === 'mata' ? d < this.fine : k === 'marca' || k === 'sombra' || k === 'aco' ? d < (low ? 9 : 60) : low && k === 'vidro' ? false : k === 'janela' || k === 'vitrine' || k === 'vidro' || k === 'placa' ? d < this.radius + 20 : true; m.castShadow = this.detailShadows && (k === 'liso' || k === 'fino') && d < 14; } } }
  /** Muda quando o alcance muda: obriga a rever o que aparece. */
  refresh(): void { this.shown.x = 1e9; this.seen.key = ''; }
  /** Deixa de desenhar as fachadas viradas para o outro lado da quadra. Do alto, ou sem câmera, tudo aparece. */
  face(eye: Vector3 | null): void {
    for (const { mesh, sides: S, rect: r } of this.sided) { let a = 0, n = S[4]!; if (eye && eye.y < 12) { const v = sight(r, eye.x, eye.z), k = v.filter(Boolean).length; if (k === 1) { const i = v.indexOf(true); a = S[i]!; n = S[i + 1]! - a; } else if (k === 2) { const i = v[0] && v[3] ? 3 : v.indexOf(true); if (v[(i + 1) % 4]) { a = S[i]!; n = S[i + 2]! - a; } } } const g = mesh.userData.range as [number, number]; if (g[0] !== a || g[1] !== n) { g[0] = a; g[1] = n; mesh.geometry.setDrawRange(a, n); } }
  }
}
/** Lados (oeste, norte, leste, sul) da quadra que se veem de um ponto. Um lado oposto só some quando nem as peças salientes dele, na quina, apareceriam. */
export function sight(r: Rect, x: number, z: number): [boolean, boolean, boolean, boolean] {
  const beside = (depth: number, along: number): boolean => depth < 4 || along * 2.6 > depth, gx = Math.max(r.x0 - x, x - r.x1, 0), gz = Math.max(r.z0 - z, z - r.z1, 0); return [beside(x - r.x0 - 6, gz), beside(z - r.z0 - 6, gx), beside(r.x1 - 6 - x, gz), beside(r.z1 - 6 - z, gx)];
}
