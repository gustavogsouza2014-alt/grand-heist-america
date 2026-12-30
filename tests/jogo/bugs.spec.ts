import { expect, test, type Page } from '@playwright/test';
import type { InstancedMesh, Material, Mesh } from 'three';
import type { Game } from '../../src/game';
declare const jogo: Game;
/** Cada teste daqui nasceu de um defeito encontrado jogando. */
async function open(p: Page, opts: { lock?: boolean } = {}): Promise<string[]> {
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message)); if (!opts.lock) await p.addInitScript(() => { HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('recusado')); });
  await p.addInitScript(() => localStorage.setItem('carga-config-v1', JSON.stringify({ tier: 'essencial', auto: false }))); await p.goto('/#debug'); await p.waitForSelector('html[data-pronto]', { timeout: 90_000 }); await p.evaluate(() => { jogo.skipRender = true; }); return errors;
}
const mode = (p: Page, m: string): Promise<unknown> => p.waitForFunction((v) => jogo.mode === v, m, { timeout: 25_000 });
const play = async (p: Page): Promise<void> => { await p.click('text=Jogar'); await mode(p, 'pe'); await p.waitForTimeout(300); };
const put = (p: Page, x: number, z: number, yaw: number): Promise<void> => p.evaluate(([a, b, c]) => { const q = jogo.walker.pos.clone(); q.set(a!, 0.15, b!); jogo.walker.teleport(q, c!); jogo.camera.snap(c!); }, [x, z, yaw]);

test('as setas também andam, na mesma velocidade', async ({ page: p }) => {
  await open(p); await play(p); for (const k of ['ArrowUp', 'KeyW']) { await p.keyboard.down(k); await p.waitForFunction(() => jogo.where.speed > 1.2, null, { timeout: 6000 }); await p.keyboard.up(k); await p.waitForFunction(() => jogo.where.speed < 0.2, null, { timeout: 6000 }); }
});
test('mouse gira a câmera mesmo quando a página não deixa prendê-lo', async ({ page: p }) => {
  const errors = await open(p); await play(p); await p.mouse.move(500, 300); await p.waitForTimeout(150); const yaw = (): Promise<number> => p.evaluate(() => jogo.camera.yaw), a = await yaw(); await p.mouse.move(640, 300, { steps: 6 }); await p.waitForTimeout(200); const b = await yaw(); expect(Math.abs(b - a)).toBeGreaterThan(0.1);
  const w = p.viewportSize()!.width; await p.mouse.move(w - 3, 300, { steps: 4 }); await p.waitForTimeout(200); const c = await yaw(); await p.waitForTimeout(500); expect(Math.abs((await yaw()) - c)).toBeGreaterThan(0.2); await p.mouse.move(w / 2, 300); await p.waitForTimeout(250); const d = await yaw(); await p.waitForTimeout(400); expect(Math.abs((await yaw()) - d)).toBeLessThan(0.02); expect(errors).toEqual([]);
});
test('Esc fecha as opções mesmo com uma caixa selecionada', async ({ page: p }) => {
  await open(p); await play(p); await p.keyboard.press('KeyP'); await p.click('.folha [data-a=options]'); await p.locator('.folha select').first().focus(); await p.keyboard.press('Escape'); await expect(p.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
});
test('carga e porta esperam a pausa; recomeçar cancela', async ({ page: p }) => {
  await open(p); await play(p); await put(p, -36, -1.6, Math.PI); await expect(p.locator('.acao.ver')).toContainText('Abrir porta-malas'); await p.keyboard.press('KeyE'); await expect(p.locator('.acao.ver')).toContainText('Carregar 500 kg'); await p.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); }); await p.waitForTimeout(60); await p.keyboard.press('KeyP'); const v = await p.evaluate(() => jogo.car.load); await p.waitForTimeout(900); expect(await p.evaluate(() => jogo.car.load)).toBe(v);
  await p.evaluate(() => { jogo.restart(); jogo.resume(); }); await p.waitForTimeout(700); expect(await p.evaluate(() => jogo.car.load)).toBe(0);
});
test('apertar E sem parar não quebra a entrada nem a saída', async ({ page: p }) => {
  const errors = await open(p); await play(p); await put(p, -34.2, -4.6, -Math.PI / 2); await expect(p.locator('.acao.ver')).toContainText('Entrar'); for (let i = 0; i < 40; i++) { await p.keyboard.press('KeyE'); await p.waitForTimeout(70); } await p.waitForFunction(() => jogo.mode === 'pe' || jogo.mode === 'dirigindo', null, { timeout: 8000 });
  const s = await p.evaluate(() => ({ m: jogo.mode, y: jogo.where.y, solid: jogo.walker.collider.isEnabled(), door: (jogo as unknown as { carView: { doorOpen: number } }).carView.doorOpen })); expect(s.solid).toBe(s.m === 'pe'); expect(s.door).toBe(0); expect(s.y).toBeLessThan(1); expect(errors).toEqual([]);
});
test('tudo que recebe luz recebe sombra', async ({ page: p }) => {
  await open(p); const bad = await p.evaluate(() => { const l: string[] = []; jogo.world.scene.traverse((o) => { const m = o as Mesh | InstancedMesh; if (!m.isMesh || m.receiveShadow || !m.visible) return; const mat = m.material as Material; if (!(mat as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial || mat.transparent) return; if (/^(luz|proxy|vitrine|vidro)/.test(m.name)) return; l.push(m.name || mat.name || mat.type); }); return l; }); expect(bad).toEqual([]);
});
test('sem espaço, a câmera não mostra a cabeça gigante de Marcus', async ({ page: p }) => {
  await open(p); await play(p); const min = await p.evaluate(() => { const g = jogo, q = g.walker.pos.clone(), out: number[] = []; for (const [x, z, y] of [[-30.4, 4, -Math.PI / 2], [-30.4, -12, -Math.PI / 2], [-14, 8.35, 0], [3, 20, -Math.PI / 2]] as const) { q.set(x, 0.15, z); g.walker.teleport(q, y); g.camera.snap(y); for (let i = 0; i < 90; i++) g.camera.update(1 / 60, { pos: g.walker.pos, yaw: y, speed: 0, driving: false, run: false, crouch: false, shake: 0 }); const c = g.camera.cam.position, d = Math.hypot(c.x - g.walker.pos.x, c.z - g.walker.pos.z); out.push(d < 0.5 && g.camera.body > 0.3 ? d : 9); } return Math.min(...out); }); expect(min).toBe(9);
});
test.describe('celular', () => {
  test.use({ viewport: { width: 750, height: 342 }, hasTouch: true, isMobile: true });
  test('o botão de pausa responde ao toque, a pé e no carro', async ({ page: p }) => {
    await open(p); await p.tap('text=Jogar'); await mode(p, 'pe'); await p.waitForTimeout(300); for (const inCar of [false, true]) { if (inCar) await p.evaluate(() => jogo.seatNow()); await p.locator('.pausar').tap({ timeout: 4000 }); await expect(p.getByRole('dialog', { name: 'Pausa' })).toBeVisible(); await p.tap('text=Continuar'); await expect(p.getByRole('dialog')).toHaveCount(0); }
  });
});
type Inside = { bench: number; benchTick(dt: number, ms: number): void; adapt(dt: number): void; ratio: number; time: number };
test('teste de desempenho termina no relatório; recomeçar o cancela', async ({ page: p }) => {
  await open(p); await play(p); expect(await p.evaluate(() => { const j = jogo as unknown as Inside; jogo.runBench(); const a = j.bench; jogo.restart(); return [a > 0, j.bench]; })).toEqual([true, 0]);
  await p.evaluate(() => { const j = jogo as unknown as Inside; jogo.runBench(); jogo.loop.stop(); for (let i = 0; i < 70 && j.bench > 0; i++) j.benchTick(1, 16); }); await expect(p.getByRole('dialog')).toContainText(/Quadros por segundo|desempenho/i); expect(await p.evaluate(() => [jogo.paused, jogo.mode])).toEqual([true, 'pe']);
});
test('aparelho fraco: a imagem se ajusta em segundos e não fica oscilando', async ({ page: p }) => {
  await open(p); await play(p); const r = await p.evaluate(() => { const g = jogo, j = g as unknown as Inside; g.loop.stop(); g.settings.auto = true; g.settings.tier = 'cinema'; g.apply(); const run = (cost: () => number, secs: number): { changes: number; low: number } => { let last = j.ratio, changes = 0, low = j.ratio, t = 0; while (t < secs * 1000) { const ms = cost(); t += ms; j.time += ms / 1000; j.adapt(ms / 1000); if (Math.abs(j.ratio - last) > 0.005) { changes++; last = j.ratio; low = Math.min(low, last); } } return { changes, low }; };
    const slow = run(() => 90, 12), tier = g.settings.tier; g.settings.tier = 'equilibrado'; g.apply(); const border = run(() => 9 + 11 * (j.ratio / 1) ** 2, 60), back = j.ratio; run(() => 8, 90); return { slow, tier, border, back, after: j.ratio }; });
  expect(r.tier).toBe('essencial'); expect(r.border.changes).toBeLessThan(8); expect(r.after).toBeGreaterThanOrEqual(r.back);
});
type Auto = Inside & { real: boolean; goal: number; auto: boolean; checked: boolean; trial: { tier: string } | null; choose(): Promise<void> };
test('qualidade automática: fica com o melhor nível que o aparelho aguenta, sem confundir trava de 30 quadros com lentidão', async ({ page: p }) => {
  test.setTimeout(150_000); const errors = await open(p); await play(p);
  const r = await p.evaluate(async () => {
    const g = jogo, j = g as unknown as Auto, b = g.backend as unknown as { cost(): number }; g.loop.stop(); g.setRatio(0.1); (g as unknown as { locked: boolean }).locked = false; g.settings.auto = true; j.auto = j.real = true; g.resize = () => undefined; const at = (c: number, e: number, s: number) => (): number => ({ cinema: c * j.ratio, equilibrado: e, essencial: s })[g.settings.tier];
    const choose = async (goal: number, cost: () => number): Promise<string> => { j.goal = goal; b.cost = cost; await j.choose(); return `${g.settings.tier} ${j.ratio}`; }, run = (ms: number, secs: number): string => { for (let t = 0; t < secs * 1000; t += ms) { j.time += ms / 1000; j.adapt(ms / 1000); } return g.settings.tier; }, out: Record<string, string | number> = {};
    out.celularBom = await choose(30, at(17, 10, 6)); out.presoEm30 = run(33.34, 90); out.celularQuente = run(60, 40); out.celularMedio = await choose(30, at(40, 20, 9)); out.celularFraco = await choose(30, at(90, 50, 20)); out.celularSobe = await choose(30, at(17, 10, 6));
    out.pcBom = await choose(60, at(8, 6, 4)); out.pcMedio = await choose(60, at(20, 9, 6)); await choose(60, at(8, 6, 4)); j.checked = false; b.cost = () => 5; out.pcPresoEm30 = run(33.34, 60); out.meta = j.goal; return out;
  });
  expect(r).toEqual({ celularBom: 'cinema 1', presoEm30: 'cinema', celularQuente: 'essencial', celularMedio: 'equilibrado 1', celularFraco: 'essencial 1', celularSobe: 'cinema 1', pcBom: 'cinema 1', pcMedio: 'equilibrado 1', pcPresoEm30: 'cinema', meta: 30 }); expect(errors).toEqual([]);
});
test('a porta gira na dobradiça e não atravessa Marcus', async ({ page: p }) => {
  await open(p); await play(p); const r = await p.evaluate(() => {
    const g = jogo; g.restart(); /* o Norte volta a ser o veículo atual */ const c = g as unknown as { carPos: typeof g.walker.pos; carRot: import('three').Quaternion; carView: { door: import('three').Object3D; doorNow: number }; view: { bone(n: string): import('three').Bone | undefined } }, door = c.carView.door, v = g.walker.pos.clone(), hit = new Set<string>(); let bones = 0; g.loop.stop();
    const names = ['hand', 'forearm', 'shin', 'foot', 'toe', 'thigh', 'upper_arm'].flatMap((n) => ['L', 'R'].flatMap((s) => [`${n}.${s}`, `${n}${s}`])).filter((n) => c.view.bone(n)); bones = names.length;
    const run = (n: number): void => { for (let i = 0; i < n; i++) { g.loop.advance(1 / 60); if (g.mode === 'dirigindo' || c.carView.doorNow < 0.2) continue; g.world.scene.updateMatrixWorld(true); for (const b of names) { c.view.bone(b)!.getWorldPosition(v); door.worldToLocal(v); if (v.z < 0.08 && v.z > -1.05 && v.y > -0.35 && v.y < 0.32 && v.x > -0.1 && v.x < 0.3) hit.add(`${g.mode} ${b}`); } } };
    g.restart(); run(25); g.walker.teleport(v.set(1.6, 0, 0.3).applyQuaternion(c.carRot).add(c.carPos).setY(0.15), 0); run(20); g.input.press('interact'); run(400); const inside = g.mode; g.input.press('interact'); run(180);
    const V = c.carView as unknown as { doorOpen: number; parts: { value: import('three').Matrix4[] }; shells: { geo: import('three').BufferGeometry }[]; update(...a: unknown[]): void }, geo = V.shells[0]!.geo, q = geo.getAttribute('position'), f = geo.getAttribute('finish'); let doorPoints = 0;
    const z = (a: number): number[] => { V.doorOpen = a; V.update(9, g.car, c.carPos, c.carRot, false); let front = -9; doorPoints = 0; const w = v.clone(); for (let i = 0; i < geo.drawRange.count; i++) { const k = geo.index!.getX(i); if (Math.floor(Math.round(f.getW(k) * 255) / 3) !== 1) continue; doorPoints++; front = Math.max(front, w.fromBufferAttribute(q, k).applyMatrix4(V.parts.value[1]!).z); } return [front]; }; const shift = Math.abs(z(0)[0]! - z(1)[0]!); return { bones, hit: [...hit], inside, out: g.mode, shift, doorPoints };
  });
  expect(r.bones).toBeGreaterThanOrEqual(12); expect(r.inside).toBe('dirigindo'); expect(r.out).toBe('pe'); expect(r.hit).toEqual([]); expect(r.doorPoints).toBeGreaterThan(300); expect(r.shift).toBeLessThan(0.16);
});
