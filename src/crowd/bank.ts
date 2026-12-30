import { BufferAttribute, BufferGeometry, type Mesh, type Points } from 'three';
import type { Assets } from '../render/assets';

export interface Clip { nome: string; linha: number; quadros: number; repete: number; /** Velocidade natural do passo, em m/s, para pernas de tamanho médio. */ passo: number }
export interface Person { id: string; sexo: 'male' | 'female'; tipo: 'civil' | 'policia'; /** Peças opcionais que esta pessoa sabe usar. */ extras: string; origem: 'african' | 'asian' | 'caucasian'; altura: number; pernas: number; juntas: [number, number, number][] }
interface Sheet { movimentos: { fps: number; linhas: number; clipes: Clip[] }; ossos: string[]; pais: number[]; escala: number; pessoas: Person[] }

/** Movimentos de todos: um giro por osso e quadro, medido no mundo a partir do repouso, e o caminho do quadril. */
export class Bank {
  readonly fps: number; readonly clips = new Map<string, Clip>(); readonly bones: string[]; readonly parent: number[]; readonly q: Float32Array; readonly hip: Float32Array; readonly n: number; readonly neck: number; readonly head: number;
  constructor(s: Pick<Sheet, 'movimentos' | 'ossos' | 'pais'>, turns: ArrayLike<number>, hips: ArrayLike<number>) {
    this.fps = s.movimentos.fps; this.bones = s.ossos; this.parent = s.pais; this.n = s.ossos.length; for (const c of s.movimentos.clipes) this.clips.set(c.nome, c); this.neck = s.ossos.indexOf('neck'); this.head = s.ossos.indexOf('head');
    const N = turns.length / 3; this.q = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const x = turns[i * 3]!, y = turns[i * 3 + 1]!, z = turns[i * 3 + 2]!; this.q.set([x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))], i * 4); } this.hip = Float32Array.from(hips);
  }
  clip(name: string): Clip { return this.clips.get(name) ?? this.clips.get('parado')!; }
  seconds(name: string): number { return (this.clip(name).quadros - 1) / this.fps; }
}
export interface Folk { bank: Bank; people: Person[]; /** Malhas por pessoa e nível de detalhe. */ shapes: BufferGeometry[][]; /** Multiplicador das posições gravadas. */ scale: number }
/** Lê o arquivo de gente: malhas, esqueleto e movimentos. */
export async function loadFolk(as: Assets): Promise<Folk> {
  const { scene } = await as.model('gente'), s = scene.userData as Sheet, get = (n: string): BufferGeometry => (scene.getObjectByName(n) as Mesh | Points).geometry as BufferGeometry, flat = (g: BufferGeometry): Float32Array => { const p = g.getAttribute('position'), o = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { o[i * 3] = p.getX(i); o[i * 3 + 1] = p.getY(i); o[i * 3 + 2] = p.getZ(i); } return o; };
  const bank = new Bank(s, flat(get('giros')), flat(get('quadril'))), plain = (g: BufferGeometry): BufferGeometry => { const o = new BufferGeometry(); o.setIndex(g.getIndex()); for (const [n, size, T, norm, k] of [['position', 3, Int16Array, true, 32767], ['normal', 3, Int8Array, true, 127], ['uv', 2, Uint16Array, true, 65535], ['_ossos', 4, Uint8Array, false, 1], ['_pesos', 4, Uint8Array, true, 255], ['_tipo', 4, Uint8Array, false, 1]] as const) { const a = g.getAttribute(n)!, v = new T(a.count * size); for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) v[i * size + c] = Math.round(a.getComponent(i, c) * k); o.setAttribute(n, new BufferAttribute(v, size, norm)); } return o; };
  return { bank, people: s.pessoas, scale: s.escala, shapes: s.pessoas.map((p) => [0, 1, 2].map((l) => plain(get(`${p.id}_${l}`)))) };
}
