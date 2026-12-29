import { devices, expect, test, type Page } from '@playwright/test';
import type { Game } from '../../src/game';
declare const jogo: Game;
async function open(p: Page, tier = 'essencial'): Promise<string[]> {
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); p.on('requestfailed', (r) => errors.push(`falhou ${r.url()}`));
  await p.addInitScript((t) => localStorage.setItem('carga-config-v1', JSON.stringify({ tier: t, auto: false })), tier); await p.goto('/#debug'); await p.waitForSelector('html[data-pronto]', { timeout: 90_000 }); await p.evaluate(() => { jogo.skipRender = true; }); return errors;
}
const mode = (p: Page, m: string): Promise<unknown> => p.waitForFunction((v) => jogo.mode === v, m, { timeout: 25_000 });
const goal = (p: Page): Promise<{ x: number; z: number; name: string } | null> => p.evaluate(() => jogo.nav.goal);

test('mapa no computador: abre com M, marca destino, mostra a rota e avisa a chegada', async ({ page: p }) => {
  await p.setViewportSize({ width: 1100, height: 620 }); const errors = await open(p); await p.click('text=Jogar'); await mode(p, 'pe'); await p.keyboard.press('KeyM'); const map = p.getByRole('dialog', { name: 'Mapa' }); await expect(map).toBeVisible(); expect(await p.evaluate(() => jogo.loop.paused)).toBe(true);
  await map.getByRole('button', { name: /Praça da Balança/ }).click(); await expect(map.locator('.destino')).toContainText(/Praça da Balança: [\d,]+ (m|km)/); expect((await goal(p))!.name).toBe('Praça da Balança');
  await map.getByRole('button', { name: 'Limpar rota' }).click(); expect(await goal(p)).toBeNull(); await expect(map.getByRole('button', { name: 'Limpar rota' })).toBeHidden(); await map.getByRole('button', { name: 'Onde estou' }).click();
  await p.mouse.wheel(0, 0); await p.mouse.click(705, 310); const g = (await goal(p))!; expect(g).not.toBeNull(); await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(600, 260, { steps: 4 }); await p.mouse.up(); expect(await goal(p)).toEqual(g);
  await p.keyboard.press('KeyM'); await expect(map).toHaveCount(0); expect(await p.evaluate(() => jogo.loop.paused)).toBe(false); await expect(p.locator('.viagem.ver')).toContainText(/m$/);
  await p.evaluate(() => { const [x, z] = jogo.nav.route.at(-1)!, q = jogo.walker.pos.clone(); q.set(x, 0.05, z); jogo.walker.teleport(q, 0); }); await expect(p.locator('.aviso.ver')).toContainText('Você chegou ao destino'); expect(await goal(p)).toBeNull(); await p.keyboard.press('KeyM'); await p.keyboard.press('Escape'); await expect(map).toHaveCount(0); expect(errors).toEqual([]);
});
for (const turned of [false, true]) test.describe(turned ? 'celular em pé, jogo deitado' : 'celular na horizontal', () => {
  const { defaultBrowserType: _, ...phone } = devices[turned ? 'iPhone 13' : 'iPhone 13 landscape']; test.use(phone);
  test('toque no minimapa abre o mapa; tocar marca o ponto certo; arrastar move', async ({ page: p }) => {
    const errors = await open(p), W = p.viewportSize()!.width, tap = (x: number, y: number): Promise<void> => (turned ? p.touchscreen.tap(W - y, x) : p.touchscreen.tap(x, y)); expect(await p.locator('html.deitado').count()).toBe(turned ? 1 : 0); await p.getByRole('button', { name: 'Jogar', exact: true }).tap(); await mode(p, 'pe');
    await p.getByRole('button', { name: 'Abrir o mapa' }).tap(); const map = p.getByRole('dialog', { name: 'Mapa' }); await expect(map).toBeVisible(); const v = await p.evaluate(() => ({ w: innerWidth > innerHeight ? innerWidth : innerHeight, h: Math.min(innerWidth, innerHeight), me: { x: jogo.walker.pos.x, z: jogo.walker.pos.z } }));
    const side = Math.min(250, v.w * 0.36), mid = side + (v.w - side - 110) / 2, k = Math.max(0.42, v.h / 620); await tap(mid + 60, v.h / 2 - 50); const g = (await goal(p))!; expect(Math.abs(g.x - (v.me.x + 60 / k))).toBeLessThan(4); expect(Math.abs(g.z - (v.me.z - 50 / k))).toBeLessThan(4);
    await map.getByRole('button', { name: /Torre Halewarden/ }).tap(); expect((await goal(p))!.name).toBe('Torre Halewarden'); await map.getByRole('button', { name: 'Fechar o mapa' }).tap(); await expect(map).toHaveCount(0); await expect(p.locator('.viagem.ver')).toBeVisible(); expect(errors).toEqual([]);
  });
});
const SPOTS = [[-42.5, 700, 3.14], [-42.5, 560, 0], [227, 560, 0], [-195, 300, 0], [110, -190, 3.14], [40, -320, 0], [-113, -120, 3.14], [-336, 0, 3.14], [331, 300, 0.4], [-42.5, -560, 0], [-227, 625, 1.57], [193, 100, 3.14]] as const;
for (const [tier, calls, tris] of [['essencial', 150, 250_000], ['equilibrado', 350, 700_000], ['cinema', 800, 2_000_000]] as const) test(`ilha inteira no orçamento: ${tier}`, async ({ page: p }) => {
  test.setTimeout(150_000); const errors = await open(p, tier); await p.click('text=Jogar'); await mode(p, 'pe');
  const r = await p.evaluate(async (spots) => { const g = jogo, l = g.loop; l.stop(); g.setRatio(0.2); const out: (number | string)[][] = []; for (const [x, z, yaw] of spots) { const q = g.walker.pos.clone(); q.set(x, 0.05, z); g.walker.teleport(q, yaw); g.camera.snap(yaw); g.skipRender = true; for (let i = 0; i < 5; i++) l.advance(1 / 30); g.skipRender = false; l.advance(1 / 30); const s = g.backend.stats(); out.push([x, z, s.calls, s.triangles, s.geometries, g.world.stream.pending]); await new Promise((f) => setTimeout(f, 0)); } return out; }, SPOTS);
  console.log(tier, JSON.stringify(r)); for (const [x, z, c, t, geo, wait] of r as number[][]) { expect(c, `${x},${z}`).toBeLessThanOrEqual(calls); expect(t, `${x},${z}`).toBeLessThanOrEqual(tris); expect(geo).toBeLessThan(420); expect(wait).toBe(0); } expect(errors).toEqual([]);
});
test('passeio do teste de desempenho no jogo: nada batido, nada caindo, carros no lugar', async ({ page: p }) => {
  test.setTimeout(170_000); const errors = await open(p, 'cinema'); await p.click('text=Jogar'); await mode(p, 'pe');
  const r = await p.evaluate(async () => { const g = jogo, l = g.loop; l.stop(); g.runBench(); const path = (g.pilot as unknown as { path: unknown[] }).path.length; let hits = 0, moved = 0, low = 9, reach = 0, slow = 0, stuck = 0; const names = new Set<string>(), t0: number[] = []; for (let i = 0; i < 59 * 30; i++) { const t = performance.now(); l.advance(1 / 30); t0.push(performance.now() - t); reach = Math.max(reach, g.pilot.i + g.pilot.laps * path); if (g.car.impact > 1.2) hits++; slow = i > 90 && Math.abs(g.car.speed) < 0.5 ? slow + 1 : 0; stuck = Math.max(stuck, slow); if (i % 15 === 0) { const all = [...(g as unknown as { parked: { state: { moved: number; y: number }[] } }).parked.state]; moved = Math.max(moved, ...all.map((c) => c.moved)); low = Math.min(low, ...all.map((c) => c.y), ...g.world.props.state.map((c) => c.y)); names.add(document.querySelector('.local')!.textContent!); await new Promise((f) => setTimeout(f, 0)); } } t0.sort((a, b) => a - b); return { hits, moved, low, reach, path, stuck, names: [...names], ms: [t0[t0.length >> 1], t0[Math.floor(t0.length * 0.95)], t0[Math.floor(t0.length * 0.99)], t0.at(-1)], pending: g.world.stream.pending }; });
  console.log('passeio', JSON.stringify(r)); expect(r.hits).toBe(0); expect(r.stuck).toBeLessThan(20); expect(r.moved).toBeLessThan(0.3); expect(r.low).toBeGreaterThan(-0.3); expect(r.names.length).toBeGreaterThan(2); expect(errors).toEqual([]);
});
test('quem cai na água volta para a rua', async ({ page: p }) => {
  await open(p); await p.click('text=Jogar'); await mode(p, 'pe'); const r = await p.evaluate(() => { const l = jogo.loop; l.stop(); jogo.seatNow(); jogo.car.reset({ x: 380, y: 3, z: 40 }, 0); for (let i = 0; i < 240; i++) l.advance(1 / 60); return { ...jogo.where }; }); expect(r.y).toBeGreaterThan(-0.5); expect(Math.abs(r.x)).toBeLessThan(345);
});
test('carro largado na calçada continua lá; vaga ocupada pelo jogador não ganha outro carro', async ({ page: p }) => {
  const errors = await open(p); await p.click('text=Jogar'); await mode(p, 'pe');
  const r = await p.evaluate(() => { const g = jogo, parked = (jogo as unknown as { parked: { state: { x: number; z: number }[] } }).parked, l = g.loop, go = (x: number, z: number): void => { const q = g.walker.pos.clone(); q.set(x, 0.2, z); g.walker.teleport(q, 0); for (let i = 0; i < 20; i++) l.advance(1 / 30); }; l.stop(); g.skipRender = true;
    g.car.reset({ x: -31.6, y: 0.95, z: 20 }, 0); go(-36, 18); const a = { ...g.car.body.translation() }; go(-36, 600); for (let i = 0; i < 60; i++) l.advance(1 / 30); const far = { ...g.car.body.translation() }; go(-36, 18); const b = { ...g.car.body.translation() };
    const s = parked.state[0]!, spot = { x: s.x, z: s.z }; go(-36, 600); g.car.reset({ x: spot.x, y: 0.8, z: spot.z }, 0); go(-36, 620); go(-36, 18); for (let i = 0; i < 60; i++) l.advance(1 / 30); const c = g.car.body.translation(); return { a, far, b, drift: Math.hypot(c.x - spot.x, c.z - spot.z), y: c.y, near: parked.state.filter((q) => Math.hypot(q.x - spot.x, q.z - spot.z) < 4).length }; });
  expect(Math.abs(r.far.y - r.a.y)).toBeLessThan(0.02); expect(Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z)).toBeLessThan(0.05); expect(r.near).toBe(0); expect(r.drift).toBeLessThan(0.3); expect(r.y).toBeLessThan(1); expect(errors).toEqual([]);
});
