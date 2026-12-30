// Reduz malhas e texturas para o jogo. Uso: node tools/otimizar.mjs PASTA_FONTES public/modelos
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplifyPrimitive, textureCompress, resample, meshopt, flatten, join, unpartition } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
const [, , src, out, only] = process.argv; // terceiro argumento opcional: refaz só um modelo
fs.mkdirSync(out, { recursive: true });
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tris = (d) => d.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);

/** Normais novas: lisas até 38 graus de quina, vincadas daí em diante. Só para as versões de longe. */
function crease(doc, prim) {
  const P = prim.getAttribute('POSITION').getArray(), I = prim.getIndices().getArray(), n = I.length, F = new Float32Array(n), key = (v) => `${P[v * 3].toFixed(4)},${P[v * 3 + 1].toFixed(4)},${P[v * 3 + 2].toFixed(4)}`, at = new Map(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) { const p = (k) => [0, 1, 2].map((q) => P[I[i + k] * 3 + q]), [a, b, c] = [p(0), p(1), p(2)], u = b.map((v, q) => v - a[q]), w = c.map((v, q) => v - a[q]); F.set([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], i); for (let k = 0; k < 3; k++) { const s = key(I[i + k]); at.set(s, [...(at.get(s) ?? []), i]); } }
  for (let j = 0; j < n; j++) { const f = j - (j % 3), l = Math.hypot(F[f], F[f + 1], F[f + 2]) || 1, s = [0, 0, 0]; for (const g of at.get(key(I[j]))) { const m = Math.hypot(F[g], F[g + 1], F[g + 2]) || 1; if ((F[f] * F[g] + F[f + 1] * F[g + 1] + F[f + 2] * F[g + 2]) / (l * m) > 0.788) for (let q = 0; q < 3; q++) s[q] += F[g + q]; } const L = Math.hypot(...s) || 1; for (let q = 0; q < 3; q++) { pos[j * 3 + q] = P[I[j] * 3 + q]; nor[j * 3 + q] = s[q] / L; } }
  const acc = (a) => doc.createAccessor().setType('VEC3').setArray(a).setBuffer(doc.getRoot().listBuffers()[0]); prim.setAttribute('POSITION', acc(pos)).setAttribute('NORMAL', acc(nor)).setIndices(null);
}
/** ratio(nomeDoMaterial, nomeDaMalha) -> fração de triângulos a manter */
async function make(file, name, { ratio, keep, tex = 1024, texFor, error = 0.02, merge = false, format = 'webp', far = () => false }) {
  if (only && !only.split(',').includes(name)) return;
  const doc = await io.read(file); const root = doc.getRoot();
  if (keep) for (const n of root.listNodes()) if (n.getMesh() && !keep(n.getName())) n.setMesh(null);
  for (const m of root.listMeshes()) if (far(m.getName())) for (const p of m.listPrimitives()) for (const a of p.listSemantics()) if (a !== 'POSITION') p.setAttribute(a, null);
  await doc.transform(dedup(), prune(), weld());
  if (merge) await doc.transform(flatten(), join({ keepNamed: false }));
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const r = ratio(p.getMaterial()?.getName() ?? '', m.getName());
    if (r < 1) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: r, error: typeof error === 'function' ? error(m.getName(), p.getMaterial()?.getName() ?? '') : error, lockBorder: false });
  }
  { const l = root.listMeshes().filter((m) => far(m.getName())); for (const m of l) for (const p of m.listPrimitives()) if (p.getIndices().getCount()) crease(doc, p); else p.dispose(); if (l.length) await doc.transform(weld()); }
  await doc.transform(prune(), resample(), textureCompress({ encoder: sharp, targetFormat: format, resize: [tex, tex], quality: 84 }), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${out}/${name}.glb`, doc);
  console.log(name.padEnd(16), Math.round(tris(doc)), 'tri', Math.round(fs.statSync(`${out}/${name}.glb`).size / 1024), 'KB', root.listNodes().filter((n) => n.getMesh()).length, 'malhas');
}
/** Um veículo vira três arquivos: de perto (o do jogador), médio e longe. `near` ajusta quanto fica de cada material. */
const car = (n, near = {}, all = 0.62, wheel = 0.36, mid = 0.2) => { const f = `${src}/out/${n}.glb`, keep = { interior: 0.5, couro: 0.4, preto: 0.5, cromo: 0.4, vidro: 0.6, letreiro: 0.8, ...near }; return [
  make(f, n, { ratio: (m, o) => (o.startsWith('roda') ? wheel : keep[m] ?? all), error: (o) => (o.startsWith('roda') ? 0.018 : 0.006) }),
  make(f, `${n}_medio`, { ratio: (m, o) => (o.startsWith('roda') ? 0.13 : m === 'letreiro' ? 0.55 : mid), error: (o, m) => (o.startsWith('roda') ? 0.03 : m === 'letreiro' ? 0.004 : 0.012), far: (o) => o.startsWith('roda') }),
  make(f, `${n}_longe`, { ratio: (m, o) => (o.startsWith('roda') ? 0.04 : 0.06), error: (o) => (o.startsWith('roda') ? 0.08 : 0.02), far: () => true }) ]; };
const M = `${src}/out/marcus.glb`, ph = (n) => `${src}/ph/${n}/${n}.gltf`;
await Promise.all([
  make(M, 'marcus', { ratio: (m) => ({ pele: 0.5, botas: 0.7 }[m] ?? 1), error: 0.004 }),
  make(M, 'marcus_medio', { ratio: (m) => ({ pele: 0.17, botas: 0.3, roupa: 0.55 }[m] ?? 1), error: 0.02, tex: 512 }),
  ...car('calder', {}, 0.6, 0.3, 0.19), ...car('vanta'), ...car('omner', { preto: 0.8, cromo: 0.6, aro: 0.8, branco: 0.9, pintura: 0.9 }, 0.9, 0.25, 0.3), ...car('ferrel', { preto: 0.7, cromo: 0.8, aro: 0.8, couro: 0.7 }, 0.85, 0.5, 0.35),
  ...car('selm'), ...car('kestra'), ...car('bastio'), ...car('ridgel'),
  ...car('dolven', { preto: 0.7, branco: 0.8 }, 0.8), ...car('patrulha', { branco: 0.8, dourado: 0.6, giroflex: 0.6 }, 0.6, 0.3, 0.19), ...car('cobre', { preto: 0.7, cromo: 0.8, aro: 0.8, couro: 0.7 }, 0.85, 0.5, 0.35), ...car('marisk', { preto: 0.8, branco: 0.9, cromo: 0.6, convés: 1 }, 0.9, 1, 0.3),
  make(ph('fire_hydrant'), 'hidrante', { keep: (n) => /aged/.test(n) && !/chain/.test(n), ratio: () => 0.03, tex: 512, error: 0.05, merge: true }),
  make(ph('metal_trash_can'), 'lixeira', { keep: (n) => /rust/.test(n), ratio: () => 0.08, tex: 512, error: 0.05, merge: true }),
  make(ph('utility_box_01'), 'caixa_eletrica', { ratio: () => 0.2, tex: 512, error: 0.05, merge: true }),
  make(ph('cardboard_box_01'), 'papelao', { ratio: () => 0.03, tex: 512, error: 0.06, merge: true }),
  make(ph('covered_car'), 'carro_coberto', { ratio: () => 0.35, tex: 1024, error: 0.04, merge: true }),
]);
