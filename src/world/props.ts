import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIERNS from '@dimforge/rapier3d-compat';
import { GROUP, RAPIER, type Physics } from '../physics/physics';
import type { Spot } from './street';

export type LooseKind = 'lixeira' | 'papelao' | 'cone';
/** Massa em kg, atrito e formato. Medidas de objetos reais. */
const KIND: Record<LooseKind, { mass: number; friction: number; bounce: number; heavy: boolean }> = { lixeira: { mass: 17, friction: 0.5, bounce: 0.12, heavy: true }, papelao: { mass: 3, friction: 0.55, bounce: 0.05, heavy: false }, cone: { mass: 3.2, friction: 0.75, bounce: 0.25, heavy: false } };
interface Item { mesh: InstancedMesh; index: number; scale: number; body: RAPIERNS.RigidBody; home: { p: Vector3; q: Quaternion }; last: Vector3 }

/** Objetos soltos: tombam, rolam e param por atrito quando o carro ou Marcus encostam. */
export class Props {
  private readonly items: Item[] = []; private readonly m = new Matrix4(); private readonly p = new Vector3(); private readonly q = new Quaternion(); private readonly s = new Vector3(); onHit: ((force: number) => void) | null = null;
  constructor(private readonly physics: Physics) {}
  add(kind: LooseKind, mesh: InstancedMesh, spots: Spot[], size: { x: number; y: number; z: number }, scale: number): void {
    const k = KIND[kind], h = size.y / 2, groups = k.heavy ? GROUP.heavy : GROUP.light; mesh.frustumCulled = false;
    spots.forEach((s, index) => {
      const p = new Vector3(s.x, s.y + 0.005, s.z), q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), s.yaw); const body = this.physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinearDamping(0.12).setAngularDamping(0.5).setCcdEnabled(true));
      const shapes = kind === 'lixeira' ? [RAPIER.ColliderDesc.cylinder(h, Math.min(size.x, size.z) / 2).setTranslation(0, h, 0)] : kind === 'papelao' ? [RAPIER.ColliderDesc.cuboid(size.x / 2, h, size.z / 2).setTranslation(0, h, 0)] : [RAPIER.ColliderDesc.cuboid(size.x / 2, 0.02, size.z / 2).setTranslation(0, 0.02, 0), RAPIER.ColliderDesc.cylinder(h - 0.03, 0.075).setTranslation(0, h + 0.02, 0)];
      shapes.forEach((c, i) => this.physics.world.createCollider(c.setMass(shapes.length > 1 ? k.mass * (i ? 0.35 : 0.65) : k.mass).setFriction(k.friction).setRestitution(k.bounce).setCollisionGroups(groups), body)); this.items.push({ mesh, index, scale, body, home: { p, q }, last: new Vector3() });
    });
  }
  /** Depois de cada passo da física: ouve batidas. */
  step(): void { for (const i of this.items) { if (i.body.isSleeping()) continue; const v = i.body.linvel(), d = Math.hypot(v.x - i.last.x, v.y - i.last.y, v.z - i.last.z); i.last.set(v.x, v.y, v.z); if (d > 1.1) this.onHit?.(Math.min(1, (d / 9) * Math.sqrt(i.body.mass() / 17))); } }
  /** Leva as posições da física para a imagem. */
  draw(all = false): void {
    const dirty = new Set<InstancedMesh>(); for (const i of this.items) { if (!all && i.body.isSleeping()) continue; const t = i.body.translation(), r = i.body.rotation(); if (t.y < -5) { this.home(i); continue; } i.mesh.setMatrixAt(i.index, this.m.compose(this.p.set(t.x, t.y, t.z), this.q.set(r.x, r.y, r.z, r.w), this.s.setScalar(i.scale))); dirty.add(i.mesh); } dirty.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
  private home(i: Item): void { i.body.setTranslation(i.home.p, true); i.body.setRotation(i.home.q, true); i.body.setLinvel({ x: 0, y: 0, z: 0 }, true); i.body.setAngvel({ x: 0, y: 0, z: 0 }, true); i.last.set(0, 0, 0); }
  reset(): void { this.items.forEach((i) => this.home(i)); }
  /** Para os testes. */
  get state(): { x: number; y: number; z: number; sleeping: boolean; moved: number }[] { return this.items.map((i) => { const t = i.body.translation(); return { x: t.x, y: t.y, z: t.z, sleeping: i.body.isSleeping(), moved: Math.hypot(t.x - i.home.p.x, t.z - i.home.p.z) }; }); }
}
