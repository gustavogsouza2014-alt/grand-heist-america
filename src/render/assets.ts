import { DefaultLoadingManager, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader, type AnimationClip, type Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const url = (p: string): string => new URL(p, document.baseURI).href;
/** Tudo vem da própria página: nada é buscado em outros servidores. */
export class Assets {
  private readonly gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); private readonly tex = new TextureLoader(); anisotropy = 4;
  constructor(onProgress: (k: number) => void) { let top = 0; DefaultLoadingManager.onProgress = (_u, n, t) => { top = Math.max(top, n / Math.max(t, 34)); onProgress(Math.min(1, top)); }; }
  async model(name: string): Promise<{ scene: Group; clips: AnimationClip[] }> { const g = await this.gltf.loadAsync(url(`modelos/${name}.glb`)); return { scene: g.scene, clips: g.animations }; }
  async texture(name: string, color: boolean, repeat = true): Promise<Texture> { const t = await this.tex.loadAsync(url(`texturas/${name}.webp`)); t.colorSpace = color ? SRGBColorSpace : NoColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = this.anisotropy; return t; }
}
