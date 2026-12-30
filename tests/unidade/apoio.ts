import { readFileSync } from 'node:fs';
import { Folk, type Mover, type Scene } from '../../src/ai/folk';
import { Random } from '../../src/core/random';
import { Bank, type Person } from '../../src/crowd/bank';
import { manhattan } from '../../src/world/city';

/** Lê só a ficha do arquivo de gente; os giros ficam em repouso. */
function sheet(): { bank: Bank; people: Person[] } { const b = readFileSync('public/modelos/gente.glb'), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), s = j.scenes[0].extras, rows = s.movimentos.linhas as number; return { bank: new Bank(s, new Float32Array(rows * s.ossos.length * 3), new Float32Array(rows * 3)), people: s.pessoas }; }
export const { bank, people } = sheet();
export const make = (want = 60, seed = 5): Folk => { const f = new Folk(manhattan, bank, people, 100, new Random(seed)); f.want = want; return f; };
export const scene = (x: number, z: number, time = 0, movers: Mover[] = []): Scene => ({ x, z, time, seen: () => false, open: () => true, movers, reach: 66 });
