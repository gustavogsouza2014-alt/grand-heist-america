import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, Vector2 } from 'three';
import { FIELD, LAYERS } from './catalog';

/** Empilha imagens do mesmo tamanho em uma textura só. As imagens são soltas da memória assim que chegam à placa. */
function stack(images: Texture[], SIZE: number, color: boolean, anisotropy: number): DataArrayTexture {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true })!, data = new Uint8Array(SIZE * SIZE * 4 * images.length); g.translate(0, SIZE); g.scale(1, -1);
  images.forEach((t, i) => { g.drawImage(t.image as CanvasImageSource, 0, 0, SIZE, SIZE); data.set(g.getImageData(0, 0, SIZE, SIZE).data, i * SIZE * SIZE * 4); t.dispose(); }); const a = new DataArrayTexture(data, SIZE, SIZE, images.length);
  a.colorSpace = color ? SRGBColorSpace : NoColorSpace; a.wrapS = a.wrapT = RepeatWrapping; a.magFilter = LinearFilter; a.minFilter = LinearMipmapLinearFilter; a.generateMipmaps = true; a.anisotropy = anisotropy; a.needsUpdate = true; return a;
}
/** Tijolos, pedra, asfalto e calçada em um material só: a opacidade gravada no ponto diz qual das texturas usar. */
export function masonry(color: Texture[], relief: Texture[], look: { rough: number; bump: number }[], anisotropy: number): MeshStandardMaterial {
  if (color.length !== LAYERS.length) throw new Error('texturas de parede fora de ordem'); const maps = stack(color, 1024, true, anisotropy), bumps = stack(relief, 1024, false, anisotropy), one = new Texture(), n = look.length, list = (k: 'rough' | 'bump'): string => look.map((l) => l[k].toFixed(3)).join(', ');
  // a textura de um ponto só existe para o Three.js preparar as coordenadas e o relevo
  const c = document.createElement('canvas'); c.width = c.height = 1; one.image = c; one.needsUpdate = true; const m = new MeshStandardMaterial({ map: one, normalMap: one, normalScale: new Vector2(1, 1), roughness: 1, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWall = { value: maps }; s.uniforms.uBump = { value: bumps };
    s.fragmentShader = `uniform highp sampler2DArray uWall, uBump;\nconst float ROUGH[${n}] = float[${n}](${list('rough')}); const float BUMP[${n}] = float[${n}](${list('bump')});\n${s.fragmentShader}`
      .replace('#include <map_fragment>', 'int layer = int(vColor.a * 255. + .5); diffuseColor *= texture(uWall, vec3(vMapUv, float(layer)));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * ROUGH[layer];')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture(uBump, vec3(vNormalMapUv, float(layer))).xyz * 2. - 1.; mapN.xy *= BUMP[layer]; normal = normalize(tbn * mapN);');
  }; m.customProgramCacheKey = () => 'muro'; return m;
}
/** Solo, tábuas, telhas e luzes acesas do interior em um material só. */
export function field(color: Texture[], rough: number[], glow: number, anisotropy: number): MeshStandardMaterial {
  if (color.length !== FIELD.length) throw new Error('texturas do campo fora de ordem'); const maps = stack(color, 256, true, anisotropy), n = rough.length, one = new Texture(), c = document.createElement('canvas'); c.width = c.height = 1; one.image = c; one.needsUpdate = true; const m = new MeshStandardMaterial({ map: one, roughness: 1, vertexColors: true });
  m.onBeforeCompile = (s) => { s.uniforms.uWall = { value: maps }; s.fragmentShader = `uniform highp sampler2DArray uWall;\nconst float ROUGH[${n}] = float[${n}](${rough.map((v) => v.toFixed(3)).join(', ')});\n${s.fragmentShader}`
    .replace('#include <map_fragment>', `int layer = int(vColor.a * 255. + .5); bool lamp = layer > 100; if (lamp) layer = 0; diffuseColor *= texture(uWall, vec3(vMapUv, float(layer)));`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * ROUGH[layer];').replace('#include <opaque_fragment>', `if (lamp) outgoingLight = vColor.rgb * ${glow.toFixed(1)};\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'campo'; return m;
}
