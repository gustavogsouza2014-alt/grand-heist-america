import { CanvasTexture, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, type Scene } from 'three';
import type { Furniture } from './furniture';
/** Desenho próprio: uma pessoa andando à esquerda, uma palma à direita. */
function icons(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; const line = (w: number, ...p: number[]): void => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.stroke(); };
  g.beginPath(); g.arc(34, 11, 5.5, 0, 7); g.fill(); line(8, 32, 22, 30, 37); line(5, 31, 23, 42, 31, 47, 29); line(5, 31, 23, 21, 30, 19, 37); line(6, 30, 38, 39, 47, 41, 58); line(6, 30, 38, 25, 48, 16, 57);
  for (const [x, y] of [[84, 14], [92, 9], [100, 10], [108, 15]] as const) line(6, x, 36, x, y); g.fillRect(81, 32, 30, 16); line(7, 81, 42, 74, 33); g.beginPath(); g.ellipse(96, 48, 14, 9, 0, 0, 7); g.fill(); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
/** Sinais de pedestres nos postes: dois por esquina, em um desenho só. */
export class WalkSigns {
  readonly mesh: InstancedMesh; private readonly icon: InstancedBufferAttribute; private readonly axis: ('x' | 'z')[] = [];
  constructor(scene: Scene, poles: number) {
    const g = new PlaneGeometry(1, 1), m = new MeshBasicMaterial({ map: icons() }); this.icon = new InstancedBufferAttribute(new Float32Array(poles * 2), 1); g.setAttribute('icone', this.icon); m.onBeforeCompile = (s) => { s.vertexShader = `attribute float icone;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(vMapUv.x * .5 + icone * .5, vMapUv.y);'); }; m.customProgramCacheKey = () => 'pedestre1';
    this.mesh = new InstancedMesh(g, m, poles * 2); this.mesh.name = 'sinais de pedestre'; this.mesh.frustumCulled = false; for (let i = 0; i < poles * 2; i++) this.mesh.setColorAt(i, new Color(0, 0, 0)); this.mesh.count = 0; scene.add(this.mesh);
  }
  place(l: Furniture['signals'], at: { y: number; out: number; size: number }): void {
    this.axis.length = 0; const one = new Vector3(at.size, at.size * 1.15, 1), q = new Quaternion(), up = new Vector3(0, 1, 0), m = new Matrix4(); l.forEach((s, i) => { const sz = s.axis === 'z' ? (Math.abs(s.yaw) < 1 ? 1 : -1) : s.yaw > 0 ? -1 : 1, sx = s.axis === 'z' ? sz : -sz; this.mesh.setMatrixAt(i * 2, m.compose(new Vector3(s.x - sx * at.out, s.y + at.y, s.z), q.setFromAxisAngle(up, (-sx * Math.PI) / 2), one)); this.mesh.setMatrixAt(i * 2 + 1, m.compose(new Vector3(s.x, s.y + at.y, s.z - sz * at.out), q.setFromAxisAngle(up, sz > 0 ? Math.PI : 0), one)); this.axis.push('x', 'z'); }); this.mesh.count = l.length * 2; this.mesh.visible = l.length > 0; this.mesh.instanceMatrix.needsUpdate = true;
  }
  paint(x: 'ande' | 'pisca' | 'pare', z: 'ande' | 'pisca' | 'pare', blink: number): void { const go = new Color(3.2, 3.3, 3.1), stop = new Color(5, 1.5, 0.25), off = new Color(0.03, 0.03, 0.03); this.axis.forEach((a, i) => { const s = a === 'x' ? x : z; this.icon.setX(i, s === 'ande' ? 0 : 1); this.mesh.setColorAt(i, s === 'ande' ? go : s === 'pisca' && blink ? off : stop); }); this.icon.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
}
