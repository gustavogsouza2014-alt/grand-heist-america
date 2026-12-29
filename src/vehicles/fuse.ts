import { BufferAttribute, BufferGeometry, Color, Matrix4, MeshStandardMaterial, type Mesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Como cada peça do carro brilha. Fica gravado nos pontos da malha, para a lataria inteira sair em um desenho só. */
export interface Finish { color: Color; rough: number; metal: number; env: number; /** 0 nada, 1 lanterna, 2 farol. */ glow: 0 | 1 | 2 }
export interface Lights { tail: { value: Color }; head: { value: Color } }
/** Junta as peças opacas de um grupo em uma malha só, no espaço dele. */
export function fuse(parts: { mesh: Mesh; finish: Finish }[], into: Object3D): BufferGeometry {
  into.updateWorldMatrix(true, true); const back = into.matrixWorld.clone().invert(); const geos = parts.map(({ mesh, finish: f }) => {
    const src = mesh.geometry, g = new BufferGeometry(), p = src.getAttribute('position'), n = src.getAttribute('normal'), N = p.count, P = new Float32Array(N * 3), D = new Float32Array(N * 3), c = new Uint16Array(N * 4), s = new Uint8Array(N * 4), q = (v: number, k: number): number => Math.round(Math.min(1, v) * k);
    for (let i = 0; i < N; i++) { P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); D[i * 3] = n.getX(i); D[i * 3 + 1] = n.getY(i); D[i * 3 + 2] = n.getZ(i); c[i * 4] = q(f.color.r, 65535); c[i * 4 + 1] = q(f.color.g, 65535); c[i * 4 + 2] = q(f.color.b, 65535); c[i * 4 + 3] = 65535; s[i * 4] = q(f.rough, 255); s[i * 4 + 1] = q(f.metal, 255); s[i * 4 + 2] = q(f.env / 2, 255); s[i * 4 + 3] = q(f.glow / 2, 255); }
    g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(D, 3)); g.setAttribute('color', new BufferAttribute(c, 4, true)); g.setAttribute('finish', new BufferAttribute(s, 4, true)); g.setIndex(new BufferAttribute(new Uint32Array(src.index!.array), 1)); return g.applyMatrix4(new Matrix4().multiplyMatrices(back, mesh.matrixWorld));
  }); const out = mergeGeometries(geos)!; out.computeBoundingSphere(); return out;
}
/** Material único da lataria: cor, aspereza, metal e reflexo vêm de cada ponto; as luzes acendem por fora. */
export function bodywork(l: Lights): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: 2 }); m.onBeforeCompile = (s) => {
    s.uniforms.uTail = l.tail; s.uniforms.uHead = l.head; s.vertexShader = `attribute vec4 finish; varying vec4 vFinish;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    s.fragmentShader = `varying vec4 vFinish; uniform vec3 uTail, uHead;\n${s.fragmentShader}`.replace('#include <envmap_physical_pars_fragment>', '#define envMapIntensity (envMapIntensity * vFinish.z * 2.)\n#include <envmap_physical_pars_fragment>\n#undef envMapIntensity').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vFinish.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vFinish.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vFinish.w > .75 ? uHead : vFinish.w > .25 ? uTail : vec3(0.);');
  }; m.customProgramCacheKey = () => 'lataria'; return m;
}
