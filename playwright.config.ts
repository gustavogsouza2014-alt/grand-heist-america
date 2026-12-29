import { defineConfig } from '@playwright/test';
// Sem placa de vídeo o jogo desenha devagar: os testes simulam sem desenhar e só renderizam para medir.
export default defineConfig({ testDir: 'tests/jogo', timeout: 110_000, workers: 2, fullyParallel: true, retries: 0, reporter: 'list', use: { baseURL: 'http://localhost:4173', trace: 'off', viewport: { width: 640, height: 360 }, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } }, webServer: { command: 'npm run preview', port: 4173, reuseExistingServer: false } });
