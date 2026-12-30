import { BufferAttribute, BufferGeometry, Color, Matrix4, MeshStandardMaterial, type Mesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Peças que se mexem. Todas saem no mesmo desenho: cada ponto sabe a que peça pertence e a placa de vídeo aplica o giro dela. */
export const PART = { carroceria: 0, vidros: 0, porta: 1, mala: 2, mala2: 3, volante: 4, carga: 5 } as const, PARTS = 6;
/** Como cada pedaço brilha. Fica gravado nos pontos da malha. */
export interface Finish { color: Color; rough: number; metal: number; env: number; /** 0 nada, 1 lanterna, 2 farol, 3 giroflex. */ glow: 0 | 1 | 2 | 3; /** Pintura trocável: a cor vem de fora. */ paint?: boolean }
export interface Lights { tail: { value: Color }; head: { value: Color }; /** Giroflex: lado esquerdo e direito. */ beacon: { value: Color[] } }
/** Cor e verniz da pintura; o mesmo para todos os pontos pintados. `coat`: aspereza, metal, reflexo ÷ 2. */
export interface Coat { paint: { value: Color }; coat: { value: Color } }
/** Opacidade gravada na cor: 1 é material comum; de 0 (lata nua) a 0,5 (inteira) é pintura. */
export const PAINTED = 32767, PLAIN = 65535;
/** Junta as peças em uma malha só, no espaço de `into`, com tudo fechado. */
export function fuse(parts: { mesh: Mesh; finish: Finish; part?: number; at?: Matrix4 }[], into: Object3D): BufferGeometry {
  into.updateWorldMatrix(true, true); const back = into.matrixWorld.clone().invert(); const geos = parts.map(({ mesh, finish: f, part = 0, at }) => {
    const src = mesh.geometry, g = new BufferGeometry(), p = src.getAttribute('position'), n = src.getAttribute('normal'), N = p.count, P = new Float32Array(N * 3), D = new Float32Array(N * 3), c = new Uint16Array(N * 4), s = new Uint8Array(N * 4), q = (v: number, k: number): number => Math.round(Math.min(1, v) * k);
    for (let i = 0; i < N; i++) { P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); D[i * 3] = n.getX(i); D[i * 3 + 1] = n.getY(i); D[i * 3 + 2] = n.getZ(i); c[i * 4] = q(f.color.r, 65535); c[i * 4 + 1] = q(f.color.g, 65535); c[i * 4 + 2] = q(f.color.b, 65535); c[i * 4 + 3] = f.paint ? PAINTED : PLAIN; s[i * 4] = q(f.rough, 255); s[i * 4 + 1] = q(f.metal, 255); s[i * 4 + 2] = q(f.env / 2, 255); s[i * 4 + 3] = f.glow + 4 * part; }
    g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(D, 3)); g.setAttribute('color', new BufferAttribute(c, 4, true)); g.setAttribute('finish', new BufferAttribute(s, 4, true)); g.setIndex(new BufferAttribute(new Uint32Array(src.index!.array), 1)); const m = new Matrix4().multiplyMatrices(back, mesh.matrixWorld); return g.applyMatrix4(at ? m.premultiply(at) : m);
  }); const out = mergeGeometries(geos)!; out.computeBoundingSphere(); return out;
}
const still = (): { value: Matrix4[] } => ({ value: Array.from({ length: PARTS }, () => new Matrix4()) });
export type Joints = ReturnType<typeof still>; export const joints = still;
const MOVE = 'attribute vec4 finish; uniform mat4 uPart[6]; varying vec3 vRaw;\n', TURN = '#include <beginnormal_vertex>\nint code = int(finish.w * 255. + .5); mat4 joint = uPart[code / 4]; objectNormal = mat3(joint) * objectNormal;', PLACE = '#include <begin_vertex>\nvRaw = position; transformed = (joint * vec4(transformed, 1.)).xyz;';
/** Material único da lataria: cor, aspereza, metal e reflexo vêm de cada ponto; pintura e luzes vêm de fora. Onde bateu, a tinta risca. */
export function bodywork(l: Lights, k: Coat, j: Joints): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: 2 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTail: l.tail, uHead: l.head, uBeacon: l.beacon, uPaint: k.paint, uCoat: k.coat, uPart: j }); s.vertexShader = `${MOVE}varying vec3 vFinish; flat varying float vGlow;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', TURN).replace('#include <begin_vertex>', `${PLACE} vFinish = finish.xyz; vGlow = float(code - (code / 4) * 4);`);
    s.fragmentShader = `varying vec3 vFinish; varying vec3 vRaw; flat varying float vGlow; uniform vec3 uBeacon[2]; uniform vec3 uTail, uHead, uPaint, uCoat; vec3 fin;\nfloat risco(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n${s.fragmentShader}`
      .replace('#include <color_fragment>', 'fin = vFinish; if (vColor.a > .75) diffuseColor.rgb *= vColor.rgb; else { float w = clamp(vColor.a * 2., 0., 1.); if (w < .985) { float n = risco(vRaw * vec3(19., 95., 19.)) * .6 + risco(vRaw * 41.) * .4; w = smoothstep(n * .85 - .1, n * .85 + .12, w); } else w = 1.; diffuseColor.rgb = mix(vec3(.2, .195, .19), uPaint, w); fin = mix(vec3(.5, .75, .5), uCoat, w); }')
      .replace('#include <envmap_physical_pars_fragment>', '#define envMapIntensity (envMapIntensity * fin.z * 2.)\n#include <envmap_physical_pars_fragment>\n#undef envMapIntensity').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= fin.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= fin.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow > 2.5 ? uBeacon[vRaw.x > 0. ? 0 : 1] : vGlow > 1.5 ? uHead : vGlow > .5 ? uTail : vec3(0.);');
  }; m.customProgramCacheKey = () => 'lataria5'; return m;
}
/** Vidros do veículo em um desenho só. `finish.x` guarda as trincas: 0 inteiro, 1 estilhaçado. */
export function glazing(j: Joints, color: Color): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.03, metalness: 0.1, envMapIntensity: 1.7 }); m.onBeforeCompile = (s) => {
    s.uniforms.uPart = j; s.vertexShader = `${MOVE}varying float vCrack;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', TURN).replace('#include <begin_vertex>', `${PLACE} vCrack = finish.x;`);
    s.fragmentShader = `varying float vCrack; varying vec3 vRaw; vec3 cel(vec3 p){ return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }\n${s.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vCrack > .03) { vec3 p = vRaw * 15., c = floor(p); float a = 9., b = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 o = vec3(x, y, z), d = c + o + cel(c + o) - p; float q = dot(d, d); if (q < a) { b = a; a = q; } else if (q < b) b = q; } float line = 1. - smoothstep(.0, .11, sqrt(b) - sqrt(a)); diffuseColor = mix(diffuseColor, vec4(.8, .84, .84, .85), line * smoothstep(.03, .3, vCrack)); }');
  }; m.customProgramCacheKey = () => 'vidros5'; return m;
}
