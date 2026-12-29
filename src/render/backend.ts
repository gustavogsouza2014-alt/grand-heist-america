import { ACESFilmicToneMapping, AgXToneMapping, CubeCamera, HalfFloatType, LinearFilter, PCFShadowMap, SRGBColorSpace, Vector2, type PerspectiveCamera, type Scene, type Texture, type Vector3 } from 'three';
import { machine } from '../core/settings';

/** 'webgl' é o padrão. Os outros dois existem para comparar no mesmo aparelho (#gl2 e #webgpu). */
export type BackendKind = 'webgl' | 'gl2' | 'webgpu';
export interface Backend {
  readonly kind: BackendKind; readonly canvas: HTMLCanvasElement; readonly label: string;
  size(w: number, h: number, ratio: number): void; shadows(on: boolean): void; post(on: boolean): void; exposure: number;
  render(scene: Scene, camera: PerspectiveCamera): void; stats(): { calls: number; triangles: number; textures: number; geometries: number };
  /** Fotografa a cena em volta de um ponto para usar como reflexo. */
  probe(scene: Scene, at: Vector3, size: number): Texture;
  warm(scene: Scene, camera: PerspectiveCamera): Promise<void>;
  /** Desenha um quadro e espera a placa terminar. Devolve os milissegundos gastos; null quando não dá para medir. */
  cost(scene: Scene, camera: PerspectiveCamera): number | null; /** Tempo da placa de vídeo por quadro, em ms, quando o navegador informa. */ readonly gpu: number[]; readonly maxAnisotropy: number;
}
export const kindFromHash = (h: string): BackendKind => (/webgpu/.test(h) ? 'webgpu' : /gl2/.test(h) ? 'gl2' : 'webgl');

export async function createBackend(kind: BackendKind, canvas: HTMLCanvasElement): Promise<Backend> { return kind === 'webgl' ? classic(canvas) : modern(canvas, kind); }

async function classic(canvas: HTMLCanvasElement): Promise<Backend> {
  const T = await import('./webgl');
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); r.outputColorSpace = SRGBColorSpace; r.toneMapping = AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = location.hash.includes('debug');
  try { const gl = r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); if (x) machine.gpu = String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)); } catch { /* o navegador esconde o nome */ }
  let on = false, chain: ReturnType<typeof T.buildPost> | null = null; const s = new Vector2(), pm = new T.PMREMGenerator(r), gl2 = r.getContext() as WebGL2RenderingContext, clock = gpuClock(gl2), px = new Uint8Array(4), snap = { calls: 0, triangles: 0, textures: 0, geometries: 0 };
  const b: Backend = {
    kind: 'webgl', canvas, label: 'WebGL 2', maxAnisotropy: r.capabilities.getMaxAnisotropy(), get exposure() { return r.toneMappingExposure; }, set exposure(v) { r.toneMappingExposure = v; },
    size(w, h, k) { r.setPixelRatio(k); r.setSize(w, h, false); if (chain) { r.getDrawingBufferSize(s); chain.setSize(s.x, s.y); } }, shadows(v) { r.shadowMap.enabled = v; },
    post(v) { on = v; if (!v && chain) { chain.dispose(); chain = null; } },
    gpu: clock.ms,
    render(scene, camera) { r.info.reset(); clock.begin(); if (on) { chain ??= T.buildPost(r); chain.render(scene, camera); } else r.render(scene, camera); clock.end(); snap.calls = r.info.render.calls; snap.triangles = r.info.render.triangles; snap.textures = r.info.memory.textures; snap.geometries = r.info.memory.geometries; },
    stats: () => snap,
    probe(scene, at, size) { const t = new T.WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: false, minFilter: LinearFilter }), c = new CubeCamera(0.3, 700, t); c.position.copy(at); const tm = r.toneMapping; r.toneMapping = 0; c.update(r, scene); r.toneMapping = tm; const e = pm.fromCubemap(t.texture); t.dispose(); return e.texture; },
    cost(scene, camera) { const t = performance.now(); b.render(scene, camera); r.setRenderTarget(null); gl2.readPixels(0, 0, 1, 1, gl2.RGBA, gl2.UNSIGNED_BYTE, px); return performance.now() - t; },
    // os efeitos de imagem pedem outra versão de cada material: prepara a que o jogo vai mesmo usar
    async warm(scene, camera) { if (on) { chain ??= T.buildPost(r); const done = chain.compile(scene, camera); await done; } else await r.compileAsync(scene, camera); },
  }; return b;
}

/** Cronômetro da placa de vídeo. Uma medida por vez; em aparelhos que escondem o tempo, a lista fica vazia. */
function gpuClock(gl: WebGL2RenderingContext): { ms: number[]; begin(): void; end(): void } {
  const x = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null, ms: number[] = []; let q: WebGLQuery | null = null, open = false; if (!x) return { ms, begin: () => undefined, end: () => undefined };
  return { ms, begin() { if (q) { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { ms.push(Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6); if (ms.length > 4000) ms.shift(); } gl.deleteQuery(q); q = null; } q = gl.createQuery(); if (!q) return; gl.beginQuery(x.TIME_ELAPSED_EXT, q); open = true; }, end() { if (open) gl.endQuery(x.TIME_ELAPSED_EXT); open = false; } };
}

async function modern(canvas: HTMLCanvasElement, kind: 'gl2' | 'webgpu'): Promise<Backend> {
  const G = await import('./webgpu'); const r = new G.WebGPURenderer({ canvas, antialias: true, forceWebGL: kind === 'gl2', powerPreference: 'high-performance' }); await r.init();
  r.toneMapping = ACESFilmicToneMapping; r.toneMapping = AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.info.autoReset = false; const real = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2 (renderizador novo)', pm = new G.PMREMGenerator(r);
  return {
    kind, canvas, label: real, maxAnisotropy: r.getMaxAnisotropy(), get exposure() { return r.toneMappingExposure; }, set exposure(v) { r.toneMappingExposure = v; }, size(w, h, k) { r.setPixelRatio(k); r.setSize(w, h, false); }, shadows(v) { r.shadowMap.enabled = v; }, post() { /* os efeitos de imagem só existem no WebGL 2 clássico */ },
    render(scene, camera) { r.info.reset(); r.render(scene, camera); }, stats: () => ({ calls: r.info.render.drawCalls, triangles: r.info.render.triangles, textures: r.info.memory.textures, geometries: r.info.memory.geometries }),
    probe(scene, at, size) { const t = new G.CubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: false, minFilter: LinearFilter }), c = new CubeCamera(0.3, 700, t as never); c.position.copy(at); const tm = r.toneMapping; r.toneMapping = 0; c.update(r as never, scene); r.toneMapping = tm; return pm.fromCubemap(t.texture).texture; },
    gpu: [], cost: () => null, async warm(scene, camera) { await r.compileAsync(scene, camera); },
  };
}
