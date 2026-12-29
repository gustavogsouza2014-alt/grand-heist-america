import { createBackend, kindFromHash } from './render/backend';
import { loadSettings } from './core/settings';
import { Game } from './game';
import { fitView } from './core/view';

fitView(); addEventListener('resize', fitView);
const host = document.getElementById('ui')!, canvas = document.getElementById('tela') as HTMLCanvasElement;
if (matchMedia('(pointer: coarse)').matches) host.classList.add('dedos');
async function start(): Promise<void> {
  const settings = loadSettings(), kind = kindFromHash(location.hash); let backend; try { backend = await createBackend(kind, canvas); } catch (e) { if (kind === 'webgl') throw e; console.warn('Renderizador indisponível, usando o padrão.', e); const c = canvas.cloneNode() as HTMLCanvasElement; canvas.replaceWith(c); backend = await createBackend('webgl', c); }
  const game = await Game.create(backend, settings, host); if (location.hash.includes('debug')) { game.debug(host); (window as unknown as { jogo: Game }).jogo = game; } if (matchMedia('(pointer: coarse)').matches) game.input.use('toque'); game.start(); document.documentElement.dataset.pronto = '1';
}
start().catch((e: unknown) => { console.error(e); const l = document.querySelector('.carregando') ?? host; l.textContent = 'O jogo não conseguiu abrir neste navegador. Atualize o navegador ou tente outro aparelho.'; });
