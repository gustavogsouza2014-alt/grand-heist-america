import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { Mesher, Packed } from './mesher';

/** Embrulha uma malha pronta para o Three.js. */
export function geometryOf(q: Packed): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(q.pos, 3)); g.setAttribute('normal', new BufferAttribute(q.nrm, 4, true)); if (q.uv) g.setAttribute('uv', new BufferAttribute(q.uv, 2)); g.setAttribute('color', new BufferAttribute(q.col, 4, true)); g.setIndex(new BufferAttribute(q.ix, 1)); g.boundingSphere = new Sphere(new Vector3(q.sphere[0], q.sphere[1], q.sphere[2]), q.sphere[3]); return g; }
export const toGeometry = (m: Mesher): BufferGeometry => geometryOf(m.pack());
