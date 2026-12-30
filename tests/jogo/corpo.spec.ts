import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../../src/game';
declare const jogo: Game;
async function open(p: Page): Promise<void> {
  await p.addInitScript(() => localStorage.setItem('carga-config-v1', JSON.stringify({ tier: 'essencial', auto: false }))); await p.goto('/#debug'); await p.waitForSelector('html[data-pronto]', { timeout: 90_000 });
  await p.evaluate(() => { const g = jogo; g.skipRender = true; g.menu.showTitle(false); g.loop.stop(); g.input.enabled = true; });
}
/** Defeito relatado pelo jogador: a coluna se enrolava ao andar. A cabeça tem de ficar acima do quadril, em qualquer tela. */
for (const hz of [30, 60, 144]) test(`a coluna de Marcus fica reta em toda ação (${hz} quadros por segundo)`, async ({ page: p }) => {
  await open(p); const r = await p.evaluate((hz) => {
    const g = jogo, V = g.walker.pos.clone(), out: { name: string; up: number; tilt: number; low: number; speed: number }[] = [];
    for (const [name, script, crouch, secs, look] of [['parado', {}, false, 6, 0], ['andar', { moveY: 1 }, false, 20, 0], ['correr', { moveY: 1, run: true }, false, 12, 0], ['correr em curva', { moveY: 1, run: true }, false, 8, 1.5], ['agachado', {}, true, 6, 0], ['agachado andando', { moveY: 1 }, true, 12, 0]] as const) {
      g.restart(); V.set(-43.5, 0, look ? 40 : 80); g.walker.teleport(V, Math.PI); g.walker.crouch = crouch; g.camera.snap(Math.PI); g.input.script = script; let up = 9, tilt = 0, low = 9;
      for (let i = 0; i < secs * hz; i++) { g.camera.yaw += look / hz; g.loop.advance(1 / hz); if (i < hz) continue; const v = g['view'], h = v.bone('head')!.getWorldPosition(V.clone()), d = h.sub(v.hips()), f = ['footL', 'footR'].map((n) => v.bone(n)!.getWorldPosition(V.clone()).y - v.root.position.y); up = Math.min(up, d.y); tilt = Math.max(tilt, (Math.atan2(Math.hypot(d.x, d.z), d.y) * 180) / Math.PI); low = Math.min(low, ...f); }
      out.push({ name, up, tilt, low, speed: g.where.speed });
    } return out;
  }, hz);
  for (const a of r) { const c = a.name.startsWith('agachado'); expect(a.up, a.name).toBeGreaterThan(c ? 0.42 : 0.55); expect(a.tilt, a.name).toBeLessThan(c ? 48 : 30); expect(a.low, `${a.name}: pé no chão`).toBeGreaterThan(0.03); }
  expect(r[1]!.speed).toBeGreaterThan(1.45); expect(r[2]!.speed).toBeGreaterThan(4.5);
});
test('entra por todos os lados sem atravessar o carro e sai sem furar o teto', async ({ page: p }) => {
  await open(p); const r = await p.evaluate(() => {
    const g = jogo, k = g as unknown as { carPos: typeof g.walker.pos; carRot: import('three').Quaternion }, out: { side: string; mode: string; through: number; roof: number; end: string; walks: number }[] = [], run = (s: number, f?: () => void): void => { for (let i = 0; i < s * 60; i++) { g.loop.advance(1 / 60); f?.(); } };
    for (const [side, x, z] of [['motorista', 1.6, 0.3], ['carona', -1.5, 0], ['frente', -1.4, 2.6], ['traseira', -1.4, -2.6]] as const) {
      g.restart(); g.input.script = {}; run(0.4); const V = g.walker.pos.clone(); g.walker.teleport(V.set(x, 0, z).applyQuaternion(k.carRot).add(k.carPos).setY(0.15), 0); run(0.3); g.input.press('interact'); let through = 0, roof = 0;
      const local = (q: typeof V): typeof V => q.sub(k.carPos).applyQuaternion(k.carRot.clone().invert()), look = (): void => { const w = local(g.walker.pos.clone()), h = local(g['view'].bone('head')!.getWorldPosition(V.clone())); if (g['seq'] === 0 && g.mode === 'entrando' && Math.abs(w.x) < 0.85 && Math.abs(w.z) < 2.25) through++; if (Math.abs(h.x) < 0.72 && Math.abs(h.z) < 1.6 && g.mode !== 'pe') roof = Math.max(roof, h.y + 0.643 + 0.18); };
      for (let i = 0; i < 700 && g.mode !== 'dirigindo'; i++) run(1 / 60, look); const mode = g.mode; run(0.4); g.input.press('interact'); run(2.4, look); const end = g.mode, a = g.walker.pos.clone(); g.camera.snap(-Math.PI / 2); g.input.script = { moveY: 1 }; run(1.5); out.push({ side, mode, through, roof, end, walks: a.distanceTo(g.walker.pos) });
    } return out;
  });
  for (const a of r) { expect(a.mode, a.side).toBe('dirigindo'); expect(a.through, a.side).toBe(0); expect(a.roof, a.side).toBeLessThan(1.45); expect(a.end, a.side).toBe('pe'); expect(a.walks, a.side).toBeGreaterThan(1.5); }
});
test('batidas: carro estacionado anda, cone voa, parede segura, recomeçar arruma tudo', async ({ page: p }) => {
  await open(p); const r = await p.evaluate(() => {
    const g = jogo, run = (s: number): void => { for (let i = 0; i < s * 60; i++) g.loop.advance(1 / 60); }, idle = { drive: { throttle: 0, brake: 0, steer: 0, handbrake: false } }, moved = (l: { moved: number }[]): number => Math.max(...l.map((a) => a.moved));
    const hit = (x: number, z: number, yaw: number, v: number): void => { g.restart(); /* a viatura e a van ficam na faixa da batida */ g.rides[8]!.put({ x: -42, y: 0, z: 70, yaw: 0 }); g.rides[9]!.put({ x: -42, y: 0, z: 80, yaw: 0 }); g.seatNow(); g.input.script = idle; g.car.reset({ x, y: 0.7, z }, yaw); run(0.3); g.car.body.setLinvel({ x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v }, true); run(2.5); };
    g.restart(); run(2); const rest = [moved(g.world.props.state), moved(g['parked'].state)]; hit(-49, -24, Math.PI, 15); const parked = moved(g['parked'].state), upright = g.car.upright(); hit(-37.9, -28, Math.PI, 10); const cone = moved(g.world.props.state); hit(-42, 8, Math.PI / 2, 25); const wall = g.car.body.translation(); g.restart(); run(1); return { rest, parked, upright, cone, x: wall.x, y: wall.y, after: [moved(g.world.props.state), moved(g['parked'].state)] };
  });
  expect(Math.max(...r.rest)).toBeLessThan(0.03); expect(r.parked).toBeGreaterThan(0.8); expect(r.parked).toBeLessThan(12); expect(r.upright).toBe(true); expect(r.cone).toBeGreaterThan(0.3); expect(r.x).toBeLessThan(-30); expect(r.y).toBeLessThan(1.4); expect(Math.max(...r.after)).toBeLessThan(0.05);
});
