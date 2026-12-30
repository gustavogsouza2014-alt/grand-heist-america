import RAPIER from '@dimforge/rapier3d-compat';
export type Rapier = typeof RAPIER;
/** Grupos: quem é (16 bits altos) e com quem colide (16 bits baixos). */
export const GROUP = { world: 0x0001_ffff, car: 0x0002_ffff, person: 0x0004_0018, light: 0x0008_ffff, heavy: 0x0010_ffff, ray: 0xffff_0001, rayCar: 0xffff_0013, camera: 0xffff_0003 } as const;
export interface BoxCollider { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw?: number; /** Inclinação para a frente, em torno do próprio eixo x. */ pitch?: number; friction?: number }

export class Physics {
  readonly world: RAPIER.World;
  readonly events: RAPIER.EventQueue;
  private constructor() { this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.world.timestep = 1 / 60; this.events = new RAPIER.EventQueue(true); }
  private static ready: Promise<void> | null = null;
  /** A biblioteca só pode ser iniciada uma vez: duas ao mesmo tempo trocam a memória de quem já existe. */
  static async create(): Promise<Physics> { await (Physics.ready ??= RAPIER.init()); return new Physics(); }
  box(b: BoxCollider): RAPIER.Collider {
    const y = (b.yaw ?? 0) / 2, p = (b.pitch ?? 0) / 2;
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setRotation({ x: Math.cos(y) * Math.sin(p), y: Math.sin(y) * Math.cos(p), z: -Math.sin(y) * Math.sin(p), w: Math.cos(y) * Math.cos(p) }).setFriction(b.friction ?? 0.6).setCollisionGroups(GROUP.world));
  }
  post(x: number, y: number, z: number, r: number, h: number): RAPIER.Collider { return this.world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y + h / 2, z).setCollisionGroups(GROUP.world)); }
  /** Piso inclinado ou relevo, por triângulos. */
  mesh(v: Float32Array, ix: Uint32Array, friction = 1): RAPIER.Collider { return this.world.createCollider(RAPIER.ColliderDesc.trimesh(v, ix).setFriction(friction).setCollisionGroups(GROUP.world)); }
  step(): void { this.world.step(this.events); }
  /** Altura do piso sob um círculo pequeno, procurando de `top` para baixo. Nulo se não houver chão até `reach`. */
  groundAt(x: number, z: number, top: number, reach: number, r = 0.13, ignore?: RAPIER.RigidBody): number | null {
    let best: number | null = null;
    for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] as const) { const h = this.world.castRay(new RAPIER.Ray({ x: x + a, y: top, z: z + b }, { x: 0, y: -1, z: 0 }), reach, true, undefined, GROUP.ray, undefined, ignore); if (h && h.timeOfImpact > 0) best = Math.max(best ?? -1e9, top - h.timeOfImpact); }
    return best;
  }
  /** Distância livre de uma esfera entre dois pontos (0 a 1). Usada pela câmera. */
  sweep(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, radius: number, groups: number = GROUP.ray, ignore?: RAPIER.RigidBody): number {
    const hit = this.world.castShape(from, { x: 0, y: 0, z: 0, w: 1 }, { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, new RAPIER.Ball(radius), 0, 1, true, undefined, groups, undefined, ignore);
    return hit ? Math.max(0, hit.time_of_impact) : 1;
  }
  overlaps(x: number, y: number, z: number, hx: number, hy: number, hz: number, ignore?: RAPIER.RigidBody, yaw = 0): boolean {
    let found = false; this.world.intersectionsWithShape({ x, y, z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, new RAPIER.Cuboid(hx, hy, hz), () => { found = true; return false; }, undefined, GROUP.rayCar, undefined, ignore); return found;
  }
}
export { RAPIER };
