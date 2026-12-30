import { BatchedMesh, BufferGeometry, DataTexture, DoubleSide, FloatType, Matrix4, MeshDepthMaterial, MeshStandardMaterial, NearestFilter, Quaternion, RGBADepthPacking, RGBAFormat, Vector3, type Material, type Scene, type Texture } from 'three';
import type { Folk } from './bank';
import type { Look } from './look';
import type { Pose } from './pose';

/** Uma pessoa a desenhar. */
export interface Actor { at: Vector3; yaw: number; look: Look; pose: Pose; /** Gira o corpo inteiro (queda, colisão). */ tilt?: Quaternion; phone: boolean; /** 0 a 1: aparece por pontinhos. */ fade?: number }
const EXTRA = 9;
/** Todas as pessoas em um desenho só. Os ossos são calculados no processador e vão para a placa numa imagem de números. */
export class CrowdView {
  readonly mesh: BatchedMesh; readonly mat: MeshStandardMaterial; private readonly data: Float32Array; private readonly tex: DataTexture; private readonly geo: number[][]; private readonly slot: { id: number; geo: number; on: boolean; look: Look | null; phone: boolean }[] = []; private readonly W: number; private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly s = new Vector3(); private static readonly UP = new Vector3(0, 1, 0);
  constructor(scene: Scene, private readonly folk: Folk, atlas: Texture, readonly cap: number) {
    const all = folk.shapes.flat(), V = all.reduce((a, g) => a + g.getAttribute('position').count, 0), I = all.reduce((a, g) => a + g.getIndex()!.count, 0); this.W = folk.bank.n * 3 + EXTRA; this.data = new Float32Array(this.W * cap * 4); this.tex = new DataTexture(this.data, this.W, cap, RGBAFormat, FloatType); this.tex.minFilter = this.tex.magFilter = NearestFilter; this.tex.needsUpdate = true;
    this.mat = new MeshStandardMaterial({ map: atlas, roughness: 1, metalness: 0, alphaTest: 0.42, side: DoubleSide, envMapIntensity: 0.9 }); this.mat.onBeforeCompile = (s) => this.patch(s, true); this.mat.customProgramCacheKey = () => 'gente2'; const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); depth.onBeforeCompile = (s) => this.patch(s, false); depth.customProgramCacheKey = () => 'gente-sombra1';
    this.mesh = new BatchedMesh(cap, V, I, this.mat as Material); this.mesh.name = 'gente'; this.mesh.frustumCulled = false; this.mesh.perObjectFrustumCulled = false; this.mesh.sortObjects = false; this.mesh.customDepthMaterial = depth; this.mesh.receiveShadow = true; this.geo = folk.shapes.map((l) => l.map((g) => this.mesh.addGeometry(g))); for (const g of all) (g as BufferGeometry).dispose();
    for (let i = 0; i < cap; i++) { const id = this.mesh.addInstance(this.geo[0]![0]!); this.mesh.setVisibleAt(id, false); this.slot.push({ id, geo: this.geo[0]![0]!, on: false, look: null, phone: false }); } scene.add(this.mesh);
  }
  private patch(s: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }, full: boolean): void {
    const B = this.folk.bank.n * 3; s.uniforms.uBody = { value: this.tex };
    const head = `attribute vec4 _ossos; attribute vec4 _pesos; attribute vec4 _tipo; uniform highp sampler2D uBody; ${full ? 'varying vec3 vTint; varying vec3 vKind; varying vec3 vRest;' : ''}\nvec4 corpo(int x, int y){ return texelFetch(uBody, ivec2(x, y), 0); }\n`;
    // peça desligada: todos os pontos no mesmo lugar, não desenha nada
    const bones = `int row = int(getIndirectIndex(gl_DrawID)); vec4 b0 = vec4(0.), b1 = vec4(0.), b2 = vec4(0.); for (int k = 0; k < 4; k++) { float w = _pesos[k]; if (w <= 0.) continue; int x = int(_ossos[k]) * 3; b0 += w * corpo(x, row); b1 += w * corpo(x + 1, row); b2 += w * corpo(x + 2, row); } vec4 how = corpo(${B + 8}, row); int part = int(_tipo.y); bool shown = part == 0 || ((int(how.x) >> part) & 1) == 1;`;
    s.vertexShader = (head + s.vertexShader).replace(full ? '#include <beginnormal_vertex>' : '//sem normal', `${bones}\nvec3 objectNormal = vec3(dot(b0.xyz, normal), dot(b1.xyz, normal), dot(b2.xyz, normal));`).replace('#include <begin_vertex>', `${full ? '' : bones}\nvec4 rest = vec4(position * ${this.folk.scale.toFixed(3)}, 1.); if (int(_tipo.x) == 4 && ((int(how.x) >> 3) & 1) == 1 && rest.y > how.z) rest.xyz = mix(vec3(0., how.z, how.w), rest.xyz, vec3(.84, .5, .84)); vec3 transformed = shown ? vec3(dot(b0, rest), dot(b1, rest), dot(b2, rest)) : vec3(0., -9., 0.);${full ? `int kind = int(_tipo.x); vTint = corpo(${B} + kind, row).rgb; vKind = vec3(float(kind), how.y, corpo(${B}, row).a); vRest = rest.xyz;` : ''}`);
    if (!full) return;
    s.fragmentShader = `varying vec3 vTint; varying vec3 vKind; varying vec3 vRest;\n${s.fragmentShader}`.replace('#include <map_fragment>', 'if (vKind.z < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= vKind.z) discard;\n#include <map_fragment>\nint kind = int(vKind.x + .5), weave = int(vKind.y + .5); if (kind != 4) diffuseColor.a = 1.; diffuseColor.rgb *= vTint; if (kind == 1 && weave > 0) { float a = weave == 3 ? 150. : 62., y = sin(vRest.y * a), x = sin(vRest.x * a); float k = weave == 2 ? (step(.2, y) + step(.2, x)) * .5 : step(.1, y); diffuseColor.rgb *= mix(1.25, .42, k); }').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kind == 7 ? .58 : kind == 4 ? .5 : kind == 3 ? .5 : kind == 0 ? .35 : .88;');
  }
  /** Coloca uma pessoa num lugar da lista. `lod`: 0 perto, 1 médio, 2 longe. */
  set(i: number, a: Actor, lod: number): void {
    const s = this.slot[i]!, g = this.geo[a.look.who]![lod]!; if (s.geo !== g) { this.mesh.setGeometryIdAt(s.id, g); s.geo = g; } if (!s.on) { this.mesh.setVisibleAt(s.id, true); s.on = true; } const k = a.look.tall; this.q.setFromAxisAngle(CrowdView.UP, a.yaw); if (a.tilt) this.q.premultiply(a.tilt); this.mesh.setMatrixAt(s.id, this.m.compose(a.at, this.q, this.s.set(k, k, k)));
    const o = s.id * this.W * 4, e = o + this.folk.bank.n * 12; if (s.look !== a.look || s.phone !== a.phone) { s.look = a.look; s.phone = a.phone; for (let r = 0; r < 8; r++) { this.data[e + r * 4] = a.look.tint[r * 3]!; this.data[e + r * 4 + 1] = a.look.tint[r * 3 + 1]!; this.data[e + r * 4 + 2] = a.look.tint[r * 3 + 2]!; } this.data[e + 32] = a.look.parts | (a.phone ? 2 : 0); this.data[e + 33] = a.look.weave; const p = this.folk.people[a.look.who]!; this.data[e + 34] = p.altura - 0.115; this.data[e + 35] = p.juntas[this.folk.bank.head]![2] + 0.02; } this.data[e + 3] = a.fade ?? 1; a.pose.write(this.data, o); this.tex.needsUpdate = true;
  }
  hide(i: number): void { const s = this.slot[i]!; if (s.on) { this.mesh.setVisibleAt(s.id, false); s.on = false; } }
}
