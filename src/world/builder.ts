import { assemble, cells, shells, type Part } from './catalog';
import type { Chunk } from './terrain';
/** Processo separado que monta as malhas da cidade, para o jogo não parar enquanto isso. */
export interface Order { id: number; shell: boolean; i: number }
export interface Reply { id: number; parts: Part[]; /** Alturas do relevo, quando a peça é um pedaço do interior. */ land: { y: Float32Array; g: Float32Array } | null }
const port = self as unknown as { onmessage: ((e: { data: Order }) => void) | null; postMessage(m: Reply, move: ArrayBufferLike[]): void };
port.onmessage = ({ data: o }) => {
  const g = assemble(o.shell, o.i); let r = g.next(); while (!r.done) r = g.next(); const parts = r.value, key = (o.shell ? shells : cells)[o.i]!.key as Chunk, land = key.y ? { y: key.y, g: key.g } : null;
  port.postMessage({ id: o.id, parts, land }, parts.flatMap(({ q }) => [q.pos.buffer, q.nrm.buffer, q.col.buffer, q.ix.buffer, ...(q.uv ? [q.uv.buffer] : [])]));
};
