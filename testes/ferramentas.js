// Confere, no navegador, se cada ferramenta carrega e faz uma tarefa simples de verdade.
import * as THREE from 'three';
import initJolt from 'jolt-physics';
import { init as initRecast, NavMeshQuery } from 'recast-navigation';
import { threeToSoloNavMesh } from '@recast-navigation/three';
import { MeshoptSimplifier } from 'meshoptimizer';
import FastNoiseLite from 'fastnoise-lite';

const testes = {
  // Uma caixa cai de 5 m e deve parar em cima do chão.
  async 'Jolt Physics'() {
    const J = await initJolt();
    const cfg = new J.JoltSettings();
    const pares = new J.ObjectLayerPairFilterTable(2);
    pares.EnableCollision(0, 1);
    const fases = new J.BroadPhaseLayerInterfaceTable(2, 2);
    fases.MapObjectToBroadPhaseLayer(0, new J.BroadPhaseLayer(0));
    fases.MapObjectToBroadPhaseLayer(1, new J.BroadPhaseLayer(1));
    cfg.mObjectLayerPairFilter = pares;
    cfg.mBroadPhaseLayerInterface = fases;
    cfg.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(fases, 2, pares, 2);
    const jolt = new J.JoltInterface(cfg);
    const corpos = jolt.GetPhysicsSystem().GetBodyInterface();
    const caixa = (meio, y, movimento, camada) => {
      const forma = new J.BoxShape(new J.Vec3(...meio), 0.05, null);
      const c = new J.BodyCreationSettings(forma, new J.RVec3(0, y, 0), new J.Quat(0, 0, 0, 1), movimento, camada);
      const corpo = corpos.CreateBody(c);
      corpos.AddBody(corpo.GetID(), J.EActivation_Activate);
      return corpo;
    };
    caixa([10, 0.5, 10], -0.5, J.EMotionType_Static, 0);
    const solta = caixa([0.5, 0.5, 0.5], 5, J.EMotionType_Dynamic, 1);
    for (let i = 0; i < 180; i++) jolt.Step(1 / 60, 1);
    const y = solta.GetPosition().GetY();
    if (Math.abs(y - 0.5) > 0.1) throw new Error(`caixa parou em ${y}`);
    return `caixa caiu e parou em ${y.toFixed(2)} m`;
  },
  // Um caminho precisa contornar a parede.
  async 'Recast Navigation'() {
    await initRecast();
    const chao = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 20));
    const parede = new THREE.Mesh(new THREE.BoxGeometry(1, 4, 14));
    parede.position.y = 2;
    for (const m of [chao, parede]) m.updateMatrixWorld(true);
    const { success, navMesh } = threeToSoloNavMesh([chao, parede], { cs: 0.2, ch: 0.2, walkableRadius: 2 });
    if (!success) throw new Error('não criou o mapa de caminhos');
    const { path } = new NavMeshQuery(navMesh).computePath({ x: -6, y: 0, z: 0 }, { x: 6, y: 0, z: 0 });
    const desvio = Math.max(...path.map((p) => Math.abs(p.z)));
    if (desvio < 7) throw new Error('o caminho atravessou a parede');
    return `caminho com ${path.length} pontos contornou a parede`;
  },
  async meshoptimizer() {
    await MeshoptSimplifier.ready;
    const g = new THREE.PlaneGeometry(10, 10, 40, 40);
    const antes = g.index.array.length / 3;
    const [novo] = MeshoptSimplifier.simplify(new Uint32Array(g.index.array), g.attributes.position.array, 3, 600, 0.05);
    if (novo.length / 3 >= antes) throw new Error('não reduziu');
    return `modelo reduzido de ${antes} para ${novo.length / 3} triângulos`;
  },
  async 'FastNoise Lite'() {
    const n = new FastNoiseLite(7);
    n.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    const v = Array.from({ length: 100 }, (_, i) => n.GetNoise(i * 13, i * 7));
    if (Math.max(...v) - Math.min(...v) < 0.5) throw new Error('sem variação');
    return 'gerou relevo variado';
  },
  async Effekseer() {
    const e = window.effekseer;
    await new Promise((ok, erro) => e.initRuntime('/vendor/effekseer/effekseer.wasm', ok, erro));
    const r = new THREE.WebGLRenderer({ canvas: document.getElementById('tela') });
    r.render(new THREE.Scene(), new THREE.PerspectiveCamera());
    const ctx = e.createContext();
    ctx.init(r.getContext());
    ctx.update(1);
    ctx.draw();
    r.resetState();
    const erro = r.getContext().getError();
    if (erro) throw new Error('erro de WebGL ' + erro);
    return 'iniciou e desenhou junto com o Three.js';
  },
};

const linhas = [];
let falhas = 0;
for (const [nome, teste] of Object.entries(testes)) {
  try {
    linhas.push(`OK     ${nome}: ${await teste()}`);
  } catch (e) {
    falhas++;
    linhas.push(`FALHA  ${nome}: ${e?.message ?? e}`);
  }
  document.getElementById('saida').textContent = linhas.join('\n');
}
window.resultado = { falhas, linhas };
