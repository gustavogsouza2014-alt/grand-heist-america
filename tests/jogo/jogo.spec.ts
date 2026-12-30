import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../../src/game';
declare const jogo: Game;
async function open(p: Page, tier = 'essencial'): Promise<string[]> {
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); p.on('requestfailed', (r) => errors.push(`falhou ${r.url()}`)); p.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) errors.push(`pedido externo ${r.url()}`); });
  await p.addInitScript((t) => localStorage.setItem('carga-config-v1', JSON.stringify({ tier: t, auto: false })), tier); await p.goto('/#debug'); await p.waitForSelector('html[data-pronto]', { timeout: 90_000 }); await p.evaluate(() => { jogo.skipRender = true; }); return errors;
}
const mode = (p: Page, m: string): Promise<unknown> => p.waitForFunction((v) => jogo.mode === v, m, { timeout: 25_000 });
const where = (p: Page): Promise<Game['where']> => p.evaluate(() => jogo.where);
/** Leva Marcus à calçada, ao lado do carro. */
const besideCar = (p: Page): Promise<void> => p.evaluate(() => { const q = jogo.walker.pos.clone(); q.set(-34.2, 0.15, -4.6); jogo.walker.teleport(q, -Math.PI / 2); });

test('teclado: andar, correr, entrar, dirigir, frear, sair e pausar', async ({ page: p }) => {
  const errors = await open(p); await p.click('text=Jogar'); await mode(p, 'pe'); await p.waitForTimeout(500); const a = await where(p);
  await p.keyboard.down('KeyW'); await p.waitForTimeout(1200); const walk = (await where(p)).speed; await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(1200); const run = (await where(p)).speed; await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW'); const b = await where(p);
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(2); expect(walk).toBeGreaterThan(1); expect(run).toBeGreaterThan(walk * 1.8);
  await besideCar(p); await expect(p.locator('.acao.ver')).toContainText('Entrar no carro'); await p.keyboard.press('KeyE'); await mode(p, 'dirigindo'); await p.keyboard.down('KeyW'); await p.waitForFunction(() => jogo.where.speed > 9, null, { timeout: 15_000 }); await p.keyboard.up('KeyW'); await p.keyboard.down('KeyS'); await p.waitForFunction(() => jogo.where.speed < 1, null, { timeout: 15_000 }); await p.keyboard.up('KeyS');
  await p.keyboard.down('Space'); await expect(p.locator('.acao.ver')).toContainText('Sair do carro'); await p.keyboard.up('Space'); await p.keyboard.press('KeyE'); await mode(p, 'pe'); const c = await where(p); expect(c.y).toBeLessThan(0.4);
  await p.keyboard.press('KeyP'); await expect(p.getByRole('dialog', { name: 'Pausa' })).toBeVisible(); await p.keyboard.press('KeyP'); await expect(p.getByRole('dialog')).toHaveCount(0); expect(errors).toEqual([]);
});
test('carga: 500 kg entram e saem do porta-malas', async ({ page: p }) => {
  await open(p); await p.click('text=Jogar'); await mode(p, 'pe'); await p.evaluate(() => { const q = jogo.walker.pos.clone(); q.set(-36, 0, -1.6); jogo.walker.teleport(q, Math.PI); }); await expect(p.locator('.acao.ver')).toContainText('Abrir porta-malas'); await p.keyboard.press('KeyE'); await expect(p.locator('.acao.ver')).toContainText('Carregar 500 kg'); await p.keyboard.press('KeyE'); await p.waitForFunction(() => jogo.car.load === 500); await expect(p.locator('.acao.ver')).toContainText('Descarregar');
});
test('controle: anda, entra e dirige', async ({ page: p }) => {
  await p.addInitScript(() => { const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), id: 'teste' }; (window as unknown as { pad: typeof pad }).pad = pad; navigator.getGamepads = () => [pad] as unknown as Gamepad[]; });
  const set = (f: string): Promise<void> => p.evaluate((c) => { (0, eval)(c); }, f), tap = async (i: number): Promise<void> => { await set(`pad.buttons[${i}]={pressed:true,value:1}`); await p.waitForTimeout(120); await set(`pad.buttons[${i}]={pressed:false,value:0}`); await p.waitForTimeout(120); };
  const errors = await open(p); await tap(0); await mode(p, 'pe'); await p.waitForTimeout(400); const a = await where(p); await set('pad.axes[1]=-1'); await p.waitForTimeout(1200); await set('pad.axes[1]=0'); const b = await where(p); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.6); expect(await p.evaluate(() => jogo.input.device)).toBe('controle');
  await besideCar(p); await p.waitForTimeout(200); await tap(3); await mode(p, 'dirigindo'); await set('pad.buttons[7]={pressed:true,value:1}'); await p.waitForFunction(() => jogo.where.speed > 6, null, { timeout: 15_000 }); await set('pad.buttons[7]={pressed:false,value:0}'); await tap(9); await expect(p.getByRole('dialog', { name: 'Pausa' })).toBeVisible(); expect(errors).toEqual([]);
});
test.describe('celular', () => {
  test.use({ viewport: { width: 750, height: 342 }, hasTouch: true, isMobile: true });
  test('toque: alavanca, botões e pedais', async ({ page: p, context }) => {
    const errors = await open(p); await p.tap('text=Jogar'); await mode(p, 'pe'); await p.waitForTimeout(500); const c = await context.newCDPSession(p), T = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number][]): Promise<unknown> => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
    const a = await where(p); await T('touchStart', [[140, 250]]); await T('touchMove', [[140, 170]]); await p.waitForTimeout(1300); expect((await where(p)).speed).toBeGreaterThan(2.5); await T('touchEnd', []); const b = await where(p); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(1);
    const y0 = await p.evaluate(() => jogo.camera.yaw); await T('touchStart', [[560, 120]]); await T('touchMove', [[500, 120]]); await p.waitForTimeout(200); await T('touchEnd', []); expect(Math.abs((await p.evaluate(() => jogo.camera.yaw)) - y0)).toBeGreaterThan(0.1);
    await besideCar(p); await p.tap('.tb.agir'); await mode(p, 'dirigindo'); const visible = await p.locator('.tb:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, f: parseFloat(getComputedStyle(e).fontSize) }; })); expect(visible.length).toBeLessThanOrEqual(6); for (const v of visible) { expect(v.w).toBeGreaterThanOrEqual(48); expect(v.h).toBeGreaterThanOrEqual(48); expect(v.in).toBe(true); expect(v.f).toBeGreaterThanOrEqual(16); }
    const g = (await p.locator('.tb.gas').boundingBox())!; await T('touchStart', [[g.x + 20, g.y + 30]]); await p.waitForFunction(() => jogo.where.speed > 6, null, { timeout: 15_000 }); await T('touchEnd', []); expect(errors).toEqual([]);
  });
  // O aviso "gire o aparelho" prendia o jogador quando a moldura da página não girava junto com o celular.
  test('moldura em pé: o jogo se deita sozinho, e o toque acompanha', async ({ page: p, context }) => {
    await p.setViewportSize({ width: 390, height: 760 }); const errors = await open(p); await expect(p.getByText('Gire o aparelho')).toHaveCount(0); const c = await context.newCDPSession(p), T = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number][]): Promise<unknown> => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
    // deitado: "para cima" no jogo é a direita da página, "para a direita" é para baixo
    const box = (await p.locator('text=Jogar').boundingBox())!; expect(box.height).toBeGreaterThan(box.width); expect(await p.evaluate(() => jogo.camera.cam.aspect)).toBeCloseTo(760 / 390, 2); await p.tap('text=Jogar'); await mode(p, 'pe'); await p.waitForTimeout(500);
    const a = await where(p), yaw = await p.evaluate(() => jogo.camera.yaw); await T('touchStart', [[120, 140]]); await T('touchMove', [[200, 140]]); await p.waitForTimeout(1300); expect((await where(p)).speed).toBeGreaterThan(2.5); const ahead = await p.evaluate(() => jogo.input.touch.y); expect(ahead).toBeGreaterThan(0.9); await T('touchEnd', []); const b = await where(p); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(1);
    await T('touchStart', [[270, 560]]); await T('touchMove', [[270, 500]]); await p.waitForTimeout(200); await T('touchEnd', []); expect(Math.abs((await p.evaluate(() => jogo.camera.yaw)) - yaw)).toBeGreaterThan(0.1);
    await besideCar(p); await p.tap('.tb.agir'); await mode(p, 'dirigindo'); for (const v of await p.locator('.tb:visible').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }))) expect(v).toBe(true);
    const g = (await p.locator('.tb.gas').boundingBox())!; await T('touchStart', [[g.x + 30, g.y + 30]]); await p.waitForFunction(() => jogo.where.speed > 5, null, { timeout: 15_000 }); await T('touchEnd', []);
    await p.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : undefined)); await p.waitForTimeout(300); await p.setViewportSize({ width: 760, height: 390 }); await expect(p.locator('html.deitado')).toHaveCount(0); expect(await p.evaluate(() => jogo.camera.cam.aspect)).toBeCloseTo(760 / 390, 2); expect(errors).toEqual([]);
  });
});
for (const [tier, calls, tris] of [['essencial', 150, 250_000], ['equilibrado', 350, 700_000], ['cinema', 800, 2_000_000]] as const) test(`volta completa no nível ${tier}: sem travar e dentro do orçamento`, async ({ page: p }) => {
  test.setTimeout(200_000); const errors = await open(p, tier); await p.click('text=Jogar'); await mode(p, 'pe');
  const r = await p.evaluate(async () => { // acelera a simulação e desenha só nos pontos de medição
    const g = jogo; g.setRatio(0.25); g.seatNow(); g.autodrive = true; let c = 0, t = 0, still = 0, stuck = 0, tilt = 0, s = 0; const loop = g.loop; loop.stop(); while (g.pilot.laps < 1 && s < 150) { for (let i = 0; i < 90; i++) loop.advance(1 / 60); s += 1.5; still = Math.abs(g.car.speed) < 0.6 ? still + 1.5 : 0; stuck = Math.max(stuck, still); if (!g.car.upright()) tilt++; g.skipRender = false; loop.advance(1 / 60); const q = g.backend.stats(); c = Math.max(c, q.calls); t = Math.max(t, q.triangles); g.skipRender = true; await new Promise((f) => setTimeout(f, 0)); } return { laps: g.pilot.laps, s, c, t, stuck, tilt, ...g.backend.stats() }; });
  console.log(tier, JSON.stringify(r)); expect(r.laps).toBe(1); expect(r.stuck).toBeLessThan(4); expect(r.tilt).toBe(0); expect(r.c).toBeLessThanOrEqual(calls); expect(r.t).toBeLessThanOrEqual(tris); expect(errors).toEqual([]);
});
