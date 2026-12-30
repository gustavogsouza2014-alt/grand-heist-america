import { fitView, view } from './core/view';
import { Euler, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Quaternion, Vector3 } from 'three';
import { clamp, damp, dampAngle, smooth, wrap } from './core/math';
import { Loop } from './core/loop';
import { goalFps, guessTier, pickRung, saveSettings, software, TIERS, type Settings, type Tier } from './core/settings';
import { GROUP, Physics } from './physics/physics';
import { Input, type Actions } from './input/input';
import { TouchControls } from './input/touch';
import { GameCamera } from './camera/camera';
import { COATS, MarcusView, Walker } from './actors/marcus';
import { modelY, NO_INPUT, PARKED_INPUT, type Vehicle } from './vehicles/vehicle';
import { FINISHES, makeBeam, ParkedCars, RideShade, type CarView } from './vehicles/carView';
import { Ride, type Spot } from './vehicles/ride';
import { SPECS } from './vehicles/specs';
import { loadOutfits, PAINTS, saveOutfits } from './vehicles/tuning';
import { Workshop } from './workshop';
import { Town } from './town';
import type { Mover } from './ai/folk';
import { LEVELS, type Looks } from './ai/law';
import { CARS, COVERS, puffTexture, World } from './world/world';
import { layout } from './world/layout';
import { inTrench, onRoad, whereIs } from './world/atlas';
import { WATER_Y } from './world/grid';
import { Nav } from './world/nav';
import { toStreet } from './world/route';
import { BigMap, type Hunt } from './ui/map';
import { Assets } from './render/assets';
import type { Backend } from './render/backend';
import { GameAudio } from './audio/audio';
import { Hud, KEYS, LOOSE } from './ui/hud';
import { Menu } from './ui/menu';
import { Boat } from './vehicles/boat';
import { Wake } from './vehicles/wake';
import { nearestMooring, moorings, SEA } from './world/channel';
import { DECK } from './world/harbor';
import { Autopilot, TOUR, TOUR_NODES } from './debug/autopilot';
import { mean, Meter, percentile, report } from './debug/meter';

/** Trechos por onde passa o carro do teste automático: ninguém entra na frente dele. */
const ESCORT = { ban: new Set(TOUR_NODES.slice(1).map(([i, j], k) => { const [a, b] = TOUR_NODES[k]!; return `${a},${b},${Math.sign(i - a)},${Math.sign(j - b)}`; })) };
type Mode = 'menu' | 'pe' | 'entrando' | 'dirigindo' | 'saindo' | 'queda';
export class Game {
  readonly physics: Physics; readonly input: Input; readonly camera: GameCamera; readonly world = new World(); readonly audio = new GameAudio(); readonly hud: Hud; readonly menu: Menu; readonly loop: Loop; readonly touch: TouchControls; readonly pilot = new Autopilot(); readonly meter = new Meter(); readonly nav = new Nav(); readonly map: BigMap; /** Gente, trânsito e polícia. */ readonly town = new Town();
  mode: Mode = 'menu'; walker!: Walker; private view!: MarcusView; private parked!: ParkedCars; private acts: Actions = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false, horn: false, drive: NO_INPUT };
  private readonly feet = new Mesh(new PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: puffTexture(), color: '#000000', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  private t = 0; private seq = 0; private path: Vector3[] = []; private from = { pos: new Vector3(), yaw: 0 }; private seatHip = new Vector3(); /** Veículos do jogador. `ride` é o que ele dirige ou o mais perto quando está a pé. */ readonly rides: Ride[] = []; ride!: Ride; private shade!: RideShade; readonly beam = makeBeam(); shop!: Workshop; private fall = { v: new Vector3(), spin: 0, down: 0 }; private stepBack = 0; private wake: Wake | null = null;
  get car(): Vehicle { return this.ride.car; } private get carView(): CarView { return this.ride.view; } private get carPos(): Vector3 { return this.ride.pos; } private get carRot(): Quaternion { return this.ride.rot; } private get b(): Ride['b'] { return this.ride.b; }
  private ratio = 1; private slow = 0; private ok = 0; private cap = 9; private capUntil = 0; private bench = 0; private windowMs: number[] = []; private exitSide = 1; /** Lado por onde se sobe: só a moto aceita os dois. */ private mount = 1; private sideFree = true; /** Ações com hora marcada no tempo do jogo: param na pausa e somem no recomeço. */ private readonly delayed: { t: number; run: () => void }[] = []; private action: { label: string; run: () => void } | null = null; private shake = 0; paused = false; private debugEl: HTMLElement | null = null; private readonly hinted = new Set<string>(); private lastTier: Tier | null = null; /** Quadros por segundo que se persegue neste aparelho. */ goal = goalFps(); private readonly parts: Record<'física' | 'mundo' | 'desenho', number[]> = { física: [], mundo: [], desenho: [] }; private physMs = 0; private frozen = false;

  private constructor(physics: Physics, readonly backend: Backend, readonly settings: Settings, host: HTMLElement) {
    this.physics = physics; this.input = new Input(backend.canvas); this.camera = new GameCamera(physics); this.hud = new Hud(host); this.touch = new TouchControls(this.input, host);
    this.menu = new Menu(host, settings, { play: () => this.play(), resume: () => this.resume(), restart: () => { this.restart(); this.resume(); }, change: () => { const was = this.auto; this.auto = settings.auto; saveSettings(settings); this.apply(); if (settings.auto && !was) void this.choose(); }, bench: () => this.runBench(), garage: () => this.rides.map((r) => ({ name: r.spec.name, note: r.spec.class, here: r === this.ride })), bring: (i) => this.bring(i), toShop: () => this.visitShop(), click: () => { this.audio.start(); this.audio.tick(); } });
    this.loop = new Loop({ step: (dt) => this.step(dt), frame: (dt, a) => this.frame(dt, a) }); this.map = new BigMap(this.nav, () => this.menu.back(), () => this.audio.tick()); this.hud.map.addEventListener('click', () => this.openMap()); this.hud.pauseBtn.addEventListener('click', () => this.pause()); this.input.onDevice = (d) => this.deviceChanged(d); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.playing) this.pause(); this.audio.suspend(true); } else this.audio.suspend(false); }); backend.canvas.addEventListener('webglcontextrestored', () => this.capture()); addEventListener('resize', () => this.resize());
  }
  static async create(backend: Backend, settings: Settings, host: HTMLElement): Promise<Game> { const g = new Game(await Physics.create(), backend, settings, host); await g.load(); return g; }
  get playing(): boolean { return this.mode !== 'menu' && !this.paused; }

  private async load(): Promise<void> {
    if (this.settings.auto) this.settings.tier = guessTier();
    const as = new Assets((k) => this.menu.progress(k * 0.9)); as.anisotropy = Math.min(this.backend.maxAnisotropy, TIERS[this.settings.tier].anisotropy); const lite = this.settings.tier === 'essencial'; this.auto = this.settings.auto; if (this.auto && !lite && this.goal === 30) as.anisotropy = Math.min(as.anisotropy, 4);
    const s = layout.start, models = SPECS.flatMap((q) => [as.model(q.model), as.model(`${q.model}_medio`), as.model(`${q.model}_longe`)]), own = as.model('calder_medio'); const [marcus, mid, far, covered] = await Promise.all([as.model(lite ? 'marcus_medio' : 'marcus'), own, as.model('calder_longe'), as.model('carro_coberto'), this.world.build(as, this.physics), this.town.load(as, this.world.scene)]), cars = await Promise.all(models), spec = SPECS[0]!;
    this.walker = new Walker(this.physics, s.marcus, s.marcusYaw); this.view = new MarcusView(marcus.scene, marcus.clips); this.feet.renderOrder = 3; this.world.scene.add(this.view.root, this.feet); this.view.dress(this.settings.coat); this.seatHip = this.view.measureSeat(); this.view.onStep = (run) => this.audio.footstep(run, onRoad(this.walker.pos.x, this.walker.pos.z), this.walker.crouch);
    this.parked = new ParkedCars(this.world.scene, mid.scene, far.scene, covered.scene, CARS, COVERS, spec, this.physics); /* antes da garagem, que desmonta os modelos */ this.town.garage(this.world.scene, SPECS.map((_, i) => ({ mid: cars[i * 3 + 1]!.scene, far: cars[i * 3 + 2]!.scene })), this.physics); const outfits = loadOutfits(SPECS, Object.keys(FINISHES)); SPECS.forEach((q, i) => { const g = layout.garage[q.id], h: Spot = q.hull ? moorings[0]! : g ? { x: g[0], y: 0, z: g[1], yaw: g[2] } : { x: s.car[0], y: 0, z: s.car[2], yaw: s.carYaw }; const r = new Ride(q, this.physics, [cars[i * 3]!.scene, cars[i * 3 + 1]!.scene, cars[i * 3 + 2]!.scene], this.beam, h, outfits[i]!); this.rides.push(r); this.world.scene.add(r.view.root); if (r.car instanceof Boat) { r.car.level = WATER_Y; r.car.sea = SEA; } }); this.wake = new Wake(WATER_Y); this.world.scene.add(this.wake.mesh); this.shade = new RideShade(SPECS.length); this.world.scene.add(this.shade.mesh); this.ride = this.rides[0]!; this.take(this.ride); this.shop = new Workshop(this); this.world.onParked = (l, x, z, k) => { this.parked.place(l, x, z, k); this.parked.sync(true); }; this.world.apply(TIERS[this.settings.tier]); this.town.apply(TIERS[this.settings.tier]); this.world.settle(this.walker.pos); this.world.props.onHit = (k) => { if (this.playing) this.audio.thud(k * 0.5); };
    for (const r of this.rides) r.put(r.home); for (let i = 0; i < 90; i++) { for (const r of this.rides) r.idle(1 / 60); this.physics.step(); } this.parked.sync(true); this.world.props.draw(true); for (const r of this.rides) { r.snapshot(); r.snapshot(); } this.placeCar(1); this.resize(); this.apply(); this.camera.title(0, true); this.town.reset(this.walker.pos.x, this.walker.pos.z, this.movers()); this.world.update(0, this.walker.pos); this.view.update(0.016, this.walker, null); this.poseOnFoot(1); this.menu.progress(0.94);
    this.capture(); this.menu.progress(0.96); await this.prime(); if (this.auto) await this.choose(); this.drawOnce(); this.menu.progress(1);
  }
  private auto = true; /** Falso em computador sem placa de vídeo: medir ali não diz nada. */ real = !software();
  private drawOnce(): void { this.town.draw(this.camera.cam); this.world.cull(this.camera.cam); this.parked.update(this.camera.cam, TIERS[this.settings.tier].carNear); this.backend.render(this.world.scene, this.camera.cam); }
  /** Prepara todos os efeitos antes de jogar, com e sem o farol, para nada ser montado no meio de um quadro. */
  private async prime(): Promise<void> {
    const S = this.world.scene, back: (() => void)[] = []; this.parked.all(); this.world.cull(null); S.traverse((o) => { const v = o.visible, f = o.frustumCulled; if (o instanceof PointLight || o === this.beam) return; if (v && !f) return; back.push(() => { o.visible = v; o.frustumCulled = f; }); o.visible = true; o.frustumCulled = false; });
    const beam = this.beam, was = beam.visible; for (const v of [true, false]) { beam.visible = v; await this.backend.warm(S, this.camera.cam); this.backend.render(S, this.camera.cam); } beam.visible = was; back.forEach((f) => f());
  }
  /** Mede o aparelho desenhando a rua de verdade e fica com o nível mais bonito que cabe no quadro. */
  async choose(): Promise<void> {
    if (!this.real || this.backend.cost(this.world.scene, this.camera.cam) === null) return; const cam = this.camera.cam, keep = { p: cam.position.clone(), q: cam.quaternion.clone(), was: this.frozen, at: this.mode === 'menu' ? this.walker.pos : this.where }; this.choosing = true; this.frozen = true; if (this.mode === 'menu') { cam.position.set(-42.5, 1.9, 20); cam.lookAt(-38, 1.9, -60); }
    try {
      const best = await pickRung(async (r) => { const changed = this.lastTier !== r.tier; this.settings.tier = r.tier; this.apply(); this.ratio = Math.min(devicePixelRatio, r.ratio); this.resize(); if (changed) { this.world.settle(new Vector3(keep.at.x, keep.at.y, keep.at.z)); await this.prime(); } const l: number[] = [];
        for (let i = 0; i < 14; i++) { this.town.draw(cam); this.world.cull(cam); this.parked.update(cam, TIERS[r.tier].carNear); const ms = this.backend.cost(this.world.scene, cam)!; if (i > 3) l.push(ms); if (i % 4 === 3) await new Promise((f) => setTimeout(f, 0)); if (i === 6 && ms > 120) break; } return percentile(l, 0.6); }, this.goal, devicePixelRatio);
      this.trial = best; this.settings.tier = best.tier; this.apply(); this.ratio = Math.min(devicePixelRatio, best.ratio); this.capUntil = 0; this.slow = this.ok = 0; this.windowMs = []; this.resize();
    } finally { cam.position.copy(keep.p); cam.quaternion.copy(keep.q); this.frozen = keep.was; this.choosing = false; }
  }
  /** Resultado da última medição do aparelho. */
  trial: { tier: Tier; ratio: number; ms: number } | null = null; private choosing = false;
  private capture(): void { this.parked.all(); this.world.cull(null); this.world.capture(this.backend, Math.min(TIERS[this.settings.tier].probe, this.goal === 30 ? 128 : 256), [...this.rides.map((r) => r.view.root), this.shade.mesh, this.view.root, this.feet, ...(this.wake ? [this.wake.mesh] : []), ...this.town.meshes]); const e = this.world.reflection(this.carPos); for (const m of this.parked.mats) m.envMap = e; this.parked.update(this.camera.cam, TIERS[this.settings.tier].carNear); for (const r of this.rides) r.view.setReflection(e); }
  start(): void { this.menu.ready(); this.loop.start(); }

  // ---- estados
  play(): void { this.audio.start(); this.audio.setVolume(this.settings.volume); this.menu.showTitle(false); this.hud.fade.classList.add('ver'); if (this.input.device === 'toque') this.fullscreen(); if (this.input.device === 'teclado') this.input.lock(); setTimeout(() => { this.restart(); this.hud.fade.classList.remove('ver'); this.hud.show(true); this.street = ''; this.hud.where(layout.name); this.hud.help(this.input.device === 'teclado' && !this.input.locked ? LOOSE : KEYS[this.input.device].hint.foot); this.input.enabled = true; this.input.flush(); }, 380); }
  private fullscreen(): void { try { void document.documentElement.requestFullscreen?.().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => undefined); } catch { /* iPhone não permite: segue normal */ } }
  restart(): void { const s = layout.start; this.delayed.length = 0; this.arrested = false; this.bench = 0; this.nav.clear(); this.parked.clearAll(); this.world.car = { x: s.car[0], z: s.car[2] }; this.world.settle(new Vector3().fromArray(s.marcus), true); this.view.settle(); this.t = this.seq = 0; this.view.seated = false; this.walker.teleport(new Vector3().fromArray(s.marcus), s.marcusYaw); this.walker.setSolid(true); this.walker.crouch = false; this.take(this.rides[0]!); for (const r of this.rides) r.goHome(); this.stepBack = 0; this.shop.leave(); this.mode = 'pe'; this.camera.snap(s.marcusYaw + 0.12); this.hinted.clear(); this.town.reset(s.marcus[0], s.marcus[2], this.movers()); }
  pause(): void { if (!this.playing) return; this.paused = true; this.loop.paused = true; this.input.enabled = false; this.input.release(); this.input.unlock(); this.audio.setHorn(false); this.audio.hush(true); this.menu.pause(); }
  private shaded = true; openMap(): void { if (!this.playing || this.bench > 0) return; this.pause(); const f = this.mode === 'dirigindo' ? { x: this.carPos.x, z: this.carPos.z, yaw: this.car.yaw } : { x: this.walker.pos.x, z: this.walker.pos.z, yaw: this.walker.yaw }; this.menu.put(this.map.el, null); this.map.open(f, this.marks()); }
  /** Os veículos do jogador no mapa, menos o que ele está dirigindo. */
  private marks(): { x: number; z: number; yaw: number }[] { const inside = this.mode === 'dirigindo'; return this.rides.filter((r) => !inside || r !== this.ride).map((r) => ({ x: r.pos.x, z: r.pos.z, yaw: r.car.yaw })); }
  resume(): void { if (this.mode === 'menu') { this.menu.showTitle(true); return; } this.paused = false; this.loop.paused = false; this.menu.close(); this.input.enabled = true; this.input.flush(); if (this.input.device === 'teclado') this.input.lock(); this.audio.hush(false); this.audio.setVolume(this.settings.volume); }
  private deviceChanged(d: string): void { document.getElementById('ui')!.classList.toggle('dedos', d === 'toque'); }
  apply(): void {
    const s = this.settings; if (s.auto && !this.lastTier) s.tier = guessTier(); this.cap = 9; const t = TIERS[s.tier]; this.input.sensitivity = s.look; this.input.invertY = s.invertY; this.input.steerHelp = s.steerHelp; this.camera.reduceMotion = s.reduceMotion; this.audio.setVolume(s.volume); if (this.lastTier !== s.tier) { this.lastTier = s.tier; this.cap = 9; this.world.apply(t); this.town.apply(t); this.backend.post(t.post); this.ratio = Math.min(devicePixelRatio, t.scale[1], s.auto ? 1.25 : 9); this.resize(); }
  }
  resize(): void { this.sized = true; fitView(); const { w, h } = view; if (this.map.el.isConnected) this.map.draw(); this.backend.size(w, h, this.ratio); this.camera.resize(w, h); }

  // ---- entrar, sair e carregar
  private local(v: Vector3): Vector3 { return v.clone().applyQuaternion(this.carRot).add(this.carPos).setY(v.y); }
  /** Altura do piso num ponto ao lado do carro: rua ou calçada. */
  private floorAt(p: Vector3): number { return this.physics.groundAt(p.x, p.z, this.footing() + 0.6, 2, 0.1, this.car.body) ?? this.footing(); }
  /** Altura de onde se embarca: a rua, ou o cais no caso da lancha. */
  private footing(): number { return this.ride.afloat ? DECK : this.ground(); }
  private foot(dt: number): void { const w = this.walker; w.pos.y += clamp(this.floorAt(w.pos) - w.pos.y, -1.9 * dt, 1.9 * dt); }
  /** Caminho a pé até a porta do motorista, sem atravessar carros nem paredes. Vazio se não houver. */
  private route(p: Vector3, at: (x: number, z: number) => Vector3): Vector3[] {
    const y = this.footing() + 1.15, clear = (a: Vector3, b: Vector3): boolean => this.physics.sweep({ x: a.x, y, z: a.z }, { x: b.x, y, z: b.z }, 0.24, GROUP.rayCar, this.car.body) > 0.985, ok = (l: Vector3[]): boolean => { let a = this.walker.pos; for (const b of l) { if (!clear(a, b)) return false; a = b; } return !this.physics.overlaps(l.at(-1)!.x, y, l.at(-1)!.z, 0.24, 0.6, 0.24, this.car.body); };
    const { size: { w, front, rear }, entry: { aside: [ax, az] } } = this.ride.spec, m = this.mount, end = (f: number): number => (f > 0 ? front : rear), door = at(ax * m, az), far = p.z > front - 0.35 || p.z < 0.35 - rear; if (p.x * m >= w + 0.03) { const f = Math.sign(p.z), l = far ? [at((w + 0.48) * m, f * (end(f) - 0.45)), door] : [door]; return ok(l) ? l : []; }
    const near = p.z > 0 ? 1 : -1; for (const f of [near, -near]) for (const k of [0.5, 0.33]) { const z = f * (end(f) + k), l = [...(p.x * m < -0.5 || Math.abs(p.z) < end(near) + 0.05 ? [at(-(w + 0.43) * m, z)] : []), at((w + 0.43) * m, z), door]; if (ok(l)) return l; } return [];
  }
  private ground(): number { return this.ride.ground; }
  /** Passa a cuidar de outro veículo: o farol, o som e as ações seguem com ele. */
  take(r: Ride): void { this.ride = r; r.wake(); r.view.takeBeam(); }
  /** A pé, o veículo mais perto é o que responde às ações. Uma folga evita que ele fique trocando. */
  private nearest(): void { const w = this.walker.pos, now = this.ride.gap(w); let best = this.ride, d = now; for (const r of this.rides) { if (r.asleep) continue; const g = r.gap(w); if (g < 5 && g < d - 0.35) { best = r; d = g; } } if (best !== this.ride) { this.ride.view.trunkOpen = this.ride.view.doorOpen = 0; this.take(best); } }
  private findAction(): void {
    this.action = null; const r = this.ride, W = r.words, S = r.spec.size; if (this.mode === 'dirigindo') { if (Math.abs(this.car.speed) < 2.2) this.action = this.shop.offers(r) && !this.town.street.law.seen ? { label: 'Entrar na oficina', run: () => this.shop.enter() } : { label: W.leave, run: () => this.leave() }; return; } if (this.mode !== 'pe') return;
    const p = r.see(this.walker.pos), side = Math.abs(p.x) - S.w, end = p.z > 0 ? p.z - S.front : -p.z - S.rear; if (!this.car.upright()) { if (r.gap(this.walker.pos) < 1.9) this.action = { label: W.flip, run: () => this.flip() }; return; }
    const lid = r.spec.lids.some((l) => l.part === 'mala'), open = r.view.trunkOpen > 0, kg = r.spec.cargo; const aft = r.afloat && p.z < -1.7 && side < 1.5 && end < 0; if (aft || (lid && !r.afloat && p.z < 0.15 - S.rear && end < ({ caminhao: 2.6, van: 1.9, picape: 1.6, moto: 1.2, carro: 1.2, lancha: 0 }[r.spec.kind]) && Math.abs(p.x) < S.w + 0.2)) { const facing = this.car.yaw - (aft ? (Math.sign(p.x) * Math.PI) / 2 : 0);
      if (!open) { this.action = { label: W.trunk, run: () => { this.view.play('interagir', 1.7); this.walker.yaw = facing; const back = { caminhao: 1.9, van: 1.3, picape: 0.95, moto: 0, carro: 0, lancha: 0 }[r.spec.kind]; if (back) this.stepBack = Math.max(0, back - end); this.later(0.3, () => { r.view.trunkOpen = 1; this.audio.lid(true, r.spec.kind); }); } }; return; }
      const full = this.car.load > 0; this.action = { label: full ? 'Descarregar' : `Carregar ${kg.toLocaleString('pt-BR')} kg`, run: () => { this.view.play('interagir', 1.5); this.walker.yaw = facing; this.later(0.42, () => { r.car.setLoad(full ? 0 : kg); this.audio.cargo(); this.hud.tell(full ? `${W.empty}. ${W.the} voltou ao peso normal.` : `${kg.toLocaleString('pt-BR')} kg ${W.inside}. Sinta a diferença ao frear e fazer curva.`, 5); }); } }; return; }
    if (side < 1.5 && end < 0.7) this.action = { label: W.enter, run: () => this.enter() };
  }
  /** Fecha sozinho o porta-malas quando Marcus se afasta. */
  private tidy(): void { const v = this.carView; if (v.trunkOpen && (this.mode !== 'pe' || this.ride.gap(this.walker.pos) > 3.1 || this.ride.see(this.walker.pos).z > (this.ride.afloat ? -1.4 : 0.4 - this.ride.spec.size.rear))) { v.trunkOpen = 0; const k = this.ride.spec.kind; this.later(0.3, () => this.audio.lid(false, k)); } }
  flip(): void { const p = this.car.body.translation(); if (this.ride.afloat) { this.car.reset({ x: p.x, y: WATER_Y - modelY(this.ride.spec) + 0.3, z: p.z }, this.car.yaw); return; } this.car.reset({ x: p.x, y: (this.physics.groundAt(p.x, p.z, p.y + 0.8, 3, 0.1, this.car.body) ?? p.y - 0.6) - modelY(this.ride.spec) + 0.45, z: p.z }, this.car.yaw); this.audio.thud(0.4); }
  private enter(): void {
    const p = this.ride.see(this.walker.pos), g = this.walker.pos.y; this.mount = (this.ride.spec.kind === 'moto' || this.ride.afloat) && p.x < 0 ? -1 : 1; const L = (x: number, z: number): Vector3 => this.local(new Vector3(x, 0, z)).setY(g); this.path = this.route(p, L); if (!this.path.length) { this.hud.tell(this.ride.spec.kind === 'moto' ? 'Sem espaço para chegar à moto.' : this.ride.afloat ? 'Chegue mais perto da lancha pelo cais.' : 'Sem espaço para chegar à porta do motorista.'); return; } this.mode = 'entrando'; this.seq = 0; this.t = 0; this.walker.crouch = false; this.walker.setSolid(false);
  }
  private leave(): void { const free = (x: number, z: number): boolean => { const p = this.local(new Vector3(x, 0, z)); if (this.ride.afloat && this.physics.groundAt(p.x, p.z, this.footing() + 0.6, 0.9) === null) return false; return !this.physics.overlaps(p.x, this.footing() + 1.12, p.z, 0.26, 0.7, 0.26, this.car.body); }; const { side: dx, z: dz, aside: [ax, az] } = this.ride.spec.entry; this.exitSide = free(dx, dz) ? 1 : free(-dx, dz) ? -1 : 0; if (!this.exitSide) { this.hud.tell(this.ride.afloat ? 'Encoste num cais para descer. Eles aparecem no mapa.' : 'Sem espaço para abrir a porta.'); return; } this.sideFree = free(ax, az); this.mode = 'saindo'; this.seq = 0; this.t = 0; this.audio.setHorn(false); }
  /** Sequências curtas de entrar e sair. Rodam no passo fixo. */
  private sequence(dt: number): void {
    if (this.mode === 'queda') { this.tumble(dt); return; } const w = this.walker, r = this.ride, E = r.spec.entry, bike = r.spec.kind === 'moto' || r.afloat, DOOR = new Vector3(E.side * (this.mode === 'entrando' ? this.mount : 1), 0, E.z), ASIDE = new Vector3(E.aside[0] * (this.mode === 'entrando' ? this.mount : 1), 0, E.aside[1]), slam = (open: boolean): void => (bike ? this.audio.stand() : this.audio.door(open)); this.t += dt; w.prev.copy(w.pos); w.prevYaw = w.yaw; const face = this.car.yaw - (this.mount * Math.PI) / 2;
    if (this.mode === 'entrando') {
      if (this.seq === 0) { const q = this.path[0]!, d = q.clone().sub(w.pos).setY(0), l = d.length(), v = l > 1.6 || this.path.length > 1 ? 2.1 : 1.45; if (l < 0.09 || this.t > 7) { this.path.shift(); if (!this.path.length || this.t > 7) { this.seq = 1; this.t = 0; w.speed = 0; this.view.play('interagir', 1.7); } } else { d.multiplyScalar(Math.min(1, (v * dt) / l)); w.pos.add(d); this.foot(dt); w.speed = damp(w.speed, v, 8, dt); w.yaw = dampAngle(w.yaw, Math.atan2(d.x, d.z), 9, dt); } }
      else if (this.seq === 1) { w.speed = damp(w.speed, 0, 14, dt); w.yaw = dampAngle(w.yaw, face, 10, dt); const q = this.local(this.t < 0.6 ? ASIDE : DOOR); w.pos.x = damp(w.pos.x, q.x, 9, dt); w.pos.z = damp(w.pos.z, q.z, 9, dt); this.foot(dt); if (this.t > 0.38 && !this.carView.doorOpen) { this.carView.doorOpen = 1; slam(true); } if (this.t > 1.05) { this.seq = 2; this.t = 0; this.from.pos.copy(w.pos); this.from.yaw = w.yaw; this.view.seated = true; } }
      else if (this.t > 1.2 && this.carView.doorOpen) { this.carView.doorOpen = 0; if (!bike) this.later(0.26, () => slam(false)); } else if (this.t > 1.65) { this.mode = 'dirigindo'; this.audio.ignition(); this.hud.where(r.spec.name); this.camera.look(0, 0); const h = r.afloat ? 'boat' : r.spec.siren ? 'cop' : 'car'; if (!this.hinted.has(h)) { this.hud.help(KEYS[this.input.device].hint[h]); this.hinted.add(h); } }
    } else {
      const q = this.local(new Vector3(DOOR.x * this.exitSide, 0, DOOR.z)); q.y = this.floorAt(q); if (this.seq === 0) { if (this.exitSide > 0) this.carView.doorOpen = 1; slam(true); this.seq = 1; this.t = 0; }
      else if (this.seq === 1 && this.t > 0.42) { this.seq = 2; this.t = 0; this.from.pos.copy(q); this.from.yaw = this.car.yaw + (this.exitSide * Math.PI) / 2; w.teleport(q, this.from.yaw); } else if (this.seq === 2 && this.exitSide > 0 && this.t > 1.05 && this.t < 1.5 && this.sideFree) { const k = smooth((this.t - 1.05) / 0.4), a = this.local(ASIDE); this.from.pos.set(q.x + (a.x - q.x) * k, q.y, q.z + (a.z - q.z) * k); w.pos.copy(this.from.pos); w.speed = 0.9; } else if (this.seq === 2 && this.t > (this.exitSide > 0 ? 1.5 : 1.35)) { q.copy(this.from.pos); q.y = this.floorAt(q); this.carView.doorOpen = 0; if (!bike) this.later(0.26, () => slam(false)); w.teleport(q, this.from.yaw); w.setSolid(true); this.mode = 'pe'; }
    }
  }

  // ---- laço
  /** Agenda algo no tempo do jogo. */
  private later(t: number, run: () => void): void { this.delayed.push({ t, run }); }
  private step(dt: number): void { const t = performance.now(); this.tick(dt); this.physMs += performance.now() - t; }
  private tick(dt: number): void {
    for (let i = this.delayed.length - 1; i >= 0; i--) { const d = this.delayed[i]!; if ((d.t -= dt) <= 0) { this.delayed.splice(i, 1); d.run(); } }
    const A = this.acts, w = this.walker; if (this.mode === 'pe') { const y = this.camera.yaw, s = Math.sin(y), c = Math.cos(y); w.step({ x: s * A.moveY - c * A.moveX, z: c * A.moveY + s * A.moveX }, A.run && !w.crouch, dt); } else if (this.mode !== 'dirigindo') this.sequence(dt); if (this.mode === 'pe') { this.nearest(); if (this.stepBack > 0) this.backOff(dt); } this.tidy();
    const d = this.mode !== 'dirigindo' ? PARKED_INPUT : this.bench > 0 || this.autodrive ? this.pilot.drive(this.b.p.x, this.b.p.z, this.car.yaw, this.car.speed) : A.drive; this.car.step(d, dt); { const at = this.mode === 'dirigindo' ? this.b.p : w.pos; if (this.frames % 30 === 0) this.town.hazards = this.parked.loose(); this.town.escort = this.bench > 0 || this.autodrive ? ESCORT : null; this.town.looks = this.looks(); this.town.horn = this.mode === 'dirigindo' && this.acts.horn && !this.ride.spec.siren; this.town.step(dt, at.x, at.z, this.movers()); this.world.clock = this.town.time; this.answerFor(); } for (const r of this.rides) if (r !== this.ride) { const far = Math.hypot(r.pos.x - this.b.p.x, r.pos.z - this.b.p.z) > 82 && Math.hypot(r.pos.x - w.pos.x, r.pos.z - w.pos.z) > 82; if (far) r.sleep(); else r.wake(); r.idle(dt); } this.physics.step(); this.town.after(dt, this.movers()); this.world.props.step(); this.rescue(); for (const r of this.rides) r.after(); if (this.mode === 'dirigindo' && this.ride.spec.kind === 'moto' && this.car.impact > 7.5 && !this.bench) this.throwOff(); if (this.car.impact > 0.9) { const k = clamp(this.car.impact / 9, 0.12, 1); this.audio.thud(k); this.shake = Math.max(this.shake, k); this.rumble(k); }
  }
  /** Como uma testemunha descreveria o jogador agora. */
  private looks(): Looks { const inside = this.mode === 'dirigindo' || (this.mode === 'entrando' && this.seq === 2), r = this.ride; return { car: inside ? r.spec.id : '', color: inside ? r.outfit.paint : '', coat: String(this.settings.coat) }; }
  wearCoat(i: number): void { this.settings.coat = i; this.view.dress(i); saveSettings(this.settings); }
  /** O que a rua devolve ao jogador: o tranco de quem foi atingido, a advertência e a prisão. */
  private answerFor(): void {
    const S = this.town.street, b = this.car.body; for (const k of S.bumps) { const v = b.linvel(), m = Math.min(75, this.ride.spec.mass * 0.2); b.applyImpulse({ x: -v.x * m, y: 0, z: -v.z * m }, true); this.shake = Math.max(this.shake, Math.min(0.6, k.speed / 14)); this.rumble(0.5); } S.bumps.length = 0; const w = this.town.cops.verdict; if (!w) return; this.town.cops.verdict = ''; S.law.clear(); if (w === 'multa') { this.hud.tell('Advertência da Polícia Metropolitana. Desta vez, você está liberado.', 5); return; }
    if (this.arrested) return; this.arrested = true; this.town.cops.clear(this.town.folk); this.input.enabled = false; this.audio.setHorn(false); this.hud.fade.classList.add('ver'); this.hud.tell('Detido pela Polícia Metropolitana.', 3); this.later(1.4, () => { this.arrested = false; const p = this.paused; this.restart(); this.paused = p; this.input.enabled = !p; this.input.flush(); this.hud.fade.classList.remove('ver'); this.hud.tell('Solto horas depois, sem provas. Ande com cuidado.', 5); });
  }
  arrested = false;
  /** Sons, legenda e linha do rádio. */
  private listen(focus: Vector3, inCar: boolean): void {
    const S = this.town.street, y = this.camera.yaw, side = (p: { x: number; z: number }): { d: number; pan: number } => { const dx = p.x - focus.x, dz = p.z - focus.z, d = Math.hypot(dx, dz); return { d, pan: clamp((-dx * Math.cos(y) + dz * Math.sin(y)) / Math.max(6, d), -0.9, 0.9) }; }, mute = inCar ? 0.6 : 1; for (const n of S.noises) { const q = side(n), g = Math.max(0, 1 - q.d / 95) ** 2; if (n.kind === 'buzina') this.audio.honk(n.v, Math.max(0.2, n.len), g * 0.12 * mute, q.pan); else if (g > 0.05 && !(n.kind === 'baque' && this.car.impact > 0.9)) this.audio.bump(g * n.v * 0.8, n.kind === 'queda'); } S.noises.length = 0;
    let car = { g: 0, pan: 0, speed: 0 }, wail = { g: 0, pan: 0 }; for (const c of this.town.traffic.list) { if (c.d > 32) continue; const q = side(c), g = (1 - c.d / 32) ** 2 * (0.25 + Math.min(1, c.v / 9) * 0.75) * mute; if (g > car.g) car = { g, pan: q.pan, speed: c.v }; } for (const u of this.town.cops.units) if (u.car.siren) { const q = side(u.car), g = Math.max(0, 1 - q.d / 190) ** 2 * mute; if (g > wail.g) wail = { g, pan: q.pan }; } this.audio.street(car, wail);
    S.voices.swear = this.settings.swear; this.hud.speak(S.voices.now); const L = S.law; this.hud.police(L.level ? { level: L.level, name: LEVELS[L.level], seen: L.seen, line: this.wanted() } : null); for (const n of L.notes) { if (n === 'acabou') this.hud.tell('A polícia desistiu da busca.', 5); else if (n === 'fugiu') this.hud.tell('Você fugiu da abordagem.', 4); } L.notes.length = 0;
  }
  /** A descrição que circula no rádio, em uma frase. */
  private wanted(): string { const L = this.town.street.law, k = L.known, i = SPECS.findIndex((s) => s.id === k.car), car = i >= 0 ? `${SPECS[i]!.name} ${(PAINTS.find(([c]) => c === k.color)?.[1] ?? '').toLowerCase()}`.trim() : '', coat = k.coat ? `roupa ${COATS[Number(k.coat)]?.[0] ?? ''}` : '', who = [car, coat].filter(Boolean).join(', ') || 'sem descrição', off = !L.matches(this.looks()); return L.seen ? who : off ? `Procuram: ${who}. Você não bate mais com isso` : `Procuram: ${who}`; }
  /** Área de busca e viaturas que dá para ver daqui, para o minimapa. */
  private hunt(): Hunt | null { const L = this.town.street.law, f = this.where; if (!L.level || !L.last) return null; return { x: L.last.x, z: L.last.z, r: L.seen ? 14 : L.radius, seen: L.seen, units: this.town.cops.units.filter((u) => u.car.d < 100 && this.town.clear(f, u.car.x, u.car.z)).map((u) => ({ x: u.car.x, z: u.car.z, yaw: u.car.yaw })) }; }
  /** O jogador e os veículos dele, do jeito que a cidade os vê. */
  private movers(): Mover[] {
    const out: Mover[] = this.rides.flatMap((r, i) => { if (r.asleep || r.afloat) return []; const v = r.car.body.linvel(), p = r.car.body.translation(), s = r.spec.size; return [{ id: i, x: p.x, z: p.z, yaw: r.car.yaw, vx: v.x, vz: v.z, w: s.w, front: s.front, rear: s.rear, player: r === this.ride && this.mode === 'dirigindo' }]; }), w = this.walker; if (this.mode === 'pe') out.push({ id: 99, x: w.pos.x, z: w.pos.z, yaw: w.yaw, vx: (w.pos.x - w.prev.x) * 60, vz: (w.pos.z - w.prev.z) * 60, w: 0, front: 0, rear: 0, player: true }); return out;
  }
  /** Rede de segurança: quem cair na água ou para fora do mapa volta para a rua mais próxima. */
  private warned = 0;
  private rescue(): void {
    for (const r of this.rides) if (r.afloat && !r.asleep && r.car instanceof Boat && r === this.ride && this.mode === 'dirigindo' && r.car.astray && this.time > this.warned) { this.warned = this.time + 8; this.hud.tell('Mar aberto: a corrente empurra de volta.', 5); }
    const lost = (p: { x: number; y: number; z: number }): boolean => p.y < WATER_Y - 0.9 && (p.y < -30 || !inTrench(p.x, p.z)); for (const r of this.rides) { if (r.asleep) continue; const p = r.car.body.translation(); if (!lost(p)) continue; if (r.afloat) { r.put(nearestMooring(p.x, p.z)); continue; } const s = toStreet(p.x, p.z); r.put({ x: s.p[0], y: s.y + 0.25, z: s.p[1], yaw: s.yaw }); if (this.mode === 'dirigindo' && r === this.ride) this.hud.tell(`${r.words.the} ${r.words.the.startsWith('A ') ? 'foi tirada' : 'foi tirado'} da água.`); }
    const w = this.walker; if (lost(w.pos)) { const s = toStreet(w.pos.x, w.pos.z); w.teleport(new Vector3(s.p[0], s.y + 0.2, s.p[1]), w.yaw); }
  }
  /** Usado pelos testes automáticos: o carro segue a volta padrão. */
  autodrive = false;
  private rumble(k: number): void { if (this.input.device !== 'controle') return; try { for (const g of navigator.getGamepads()) void (g?.vibrationActuator as unknown as { playEffect?: (t: string, o: object) => Promise<unknown> } | undefined)?.playEffect?.('dual-rumble', { duration: 160, strongMagnitude: k, weakMagnitude: k * 0.6 })?.catch(() => undefined); } catch { /* sem vibração */ } }
  private placeCar(alpha: number): void { for (const r of this.rides) if (!r.asleep) r.blend(alpha); }
  private poseOnFoot(alpha: number): void { const w = this.walker, r = this.view.root; r.position.lerpVectors(w.prev, w.pos, alpha); r.quaternion.setFromEuler(new Euler(0, w.prevYaw + wrap(w.yaw - w.prevYaw) * alpha, 0)); }
  /** e: 1 no banco, 0 em pé ao lado; turn: giro do corpo. Andam separados para ele não atravessar o teto. */
  private poseSeated(e: number, turn: number): void { const r = this.view.root, S = this.ride.spec.seat, f0 = this.carView.frame(this.carPos, this.carRot), tilt = new Quaternion().setFromEuler(new Euler(S.tilt, 0, 0)), p = new Vector3(...S.at).sub(this.seatHip.clone().applyQuaternion(tilt)).applyQuaternion(f0.q).add(f0.at), q = f0.q.multiply(tilt); if (e >= 1 && turn >= 1) { r.position.copy(p); r.quaternion.copy(q); return; } const f = new Quaternion().setFromEuler(new Euler(0, this.from.yaw, 0)); r.position.lerpVectors(this.from.pos, p, e); r.quaternion.slerpQuaternions(f, q, turn); }
  /** Mãos no volante ou no guidão, pés nas pedaleiras. */
  private holdOn(inCar: boolean): void {
    const h = this.view.hold, s = this.ride.spec, bike = s.kind === 'moto'; this.view.stance = s.id === 'calder-norte' ? 'sedã' : s.kind === 'moto' ? 'moto' : s.seat.at[1] > 0.7 ? 'alto' : 'baixo'; h.on = damp(h.on, inCar && s.id !== 'calder-norte' && (this.mode === 'dirigindo' || (this.mode === 'entrando' && this.t > 0.75)) ? 1 : 0, 9, 1 / 60); if (h.on < 0.01) return;
    const f = this.carView.frame(this.carPos, this.carRot), out = (v: Vector3): Vector3 => v.applyQuaternion(f.q).add(f.at); h.L.copy(out(this.carView.grip(1, this.car.steer))); h.R.copy(out(this.carView.grip(-1, this.car.steer))); h.feet = bike; if (bike && s.peg) { const [x, y, z] = s.peg; h.FL.copy(out(new Vector3(x, y, z))); h.FR.copy(out(new Vector3(-x, y, z))); } h.q.copy(f.q);
  }
  /** Marcus dá um passo para trás para as portas do baú passarem. */
  private backOff(dt: number): void { const d = Math.min(this.stepBack, 1.5 * dt), y = this.car.yaw, w = this.walker, to = { x: w.pos.x - Math.sin(y) * d, y: w.pos.y + 1.1, z: w.pos.z - Math.cos(y) * d }; this.stepBack -= d; if (this.physics.sweep({ x: w.pos.x, y: to.y, z: w.pos.z }, { x: w.pos.x - Math.sin(y) * (d + 0.3), y: to.y, z: w.pos.z - Math.cos(y) * (d + 0.3) }, 0.2, GROUP.rayCar) < 1) { this.stepBack = 0; return; } w.pos.x = to.x; w.pos.z = to.z; w.speed = 0.9; }
  /** Batida forte de moto: Marcus é jogado para a frente, rola e levanta. */
  private throwOff(): void { const v = this.car.velocityBefore, w = this.walker, r = this.view.root, k = Math.min(1, 9 / Math.max(0.1, Math.hypot(v.x, v.z))) * 0.8; w.teleport(new Vector3(r.position.x, r.position.y + 0.25, r.position.z), this.car.yaw); this.fall = { v: new Vector3(v.x * k, 2.6, v.z * k), spin: 0, down: 0 }; this.car.fallen = true; this.view.seated = false; this.mode = 'queda'; this.t = 0; this.audio.setHorn(false); }
  private tumble(dt: number): void {
    const w = this.walker, f = this.fall, L = Math.hypot(f.v.x, f.v.z); this.t += dt; w.prev.copy(w.pos); w.prevYaw = w.yaw; f.v.y -= 9.81 * dt; if (L > 0.05) { const d = { x: f.v.x * dt, z: f.v.z * dt }, n = 0.35 / L; if (this.physics.sweep({ x: w.pos.x, y: w.pos.y + 0.75, z: w.pos.z }, { x: w.pos.x + d.x + f.v.x * n, y: w.pos.y + 0.75, z: w.pos.z + d.z + f.v.z * n }, 0.24, GROUP.rayCar, this.car.body) < 1) { f.v.x *= -0.12; f.v.z *= -0.12; } else { w.pos.x += d.x; w.pos.z += d.z; } }
    w.pos.y += f.v.y * dt; const g = this.physics.groundAt(w.pos.x, w.pos.z, w.pos.y + 1, 4, 0.13, this.car.body) ?? w.pos.y - 1; if (w.pos.y <= g) { if (!f.down) { f.down = this.t; this.audio.thud(0.5); } w.pos.y = g; f.v.y = 0; const k = Math.exp(-3.4 * dt); f.v.x *= k; f.v.z *= k; } w.speed = 0; w.crouch = true;
    f.spin = f.down ? Math.min(1, f.spin + dt * 1.25) : Math.min(0.42, f.spin + dt * 0.8); if (f.down && this.t - f.down > 1.15) w.crouch = false; if (f.down && this.t - f.down > 1.5) { w.teleport(w.pos.clone(), w.yaw); w.setSolid(true); this.mode = 'pe'; }
  }
  /** Rola em torno do meio do corpo encolhido. */
  private poseFall(alpha: number): void { this.poseOnFoot(alpha); const r = this.view.root, a = smooth(this.fall.spin) * Math.PI * 2, c = new Vector3(0, 0.55, 0), q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), a); r.position.add(c.clone().sub(c.clone().applyQuaternion(q)).applyQuaternion(r.quaternion)); r.quaternion.multiply(q); }

  private frame(dt: number, alpha: number): void {
    const I = this.input; const driving = this.mode === 'dirigindo'; this.acts = I.read(dt, this.car.speed); this.menuKeys(); if (this.paused || this.frozen) { this.physMs = 0; if (this.shop.open) this.shop.frame(dt); if (!this.frozen && !this.skipRender) this.backend.render(this.world.scene, this.camera.cam); return; }
    this.time += dt; this.placeCar(alpha); this.parked.sync(); this.world.props.draw(); this.camera.look(this.acts.lookX, this.acts.lookY); if (this.mode !== 'menu') this.playerKeys();
    const inCar = driving || (this.mode === 'entrando' && this.seq === 2) || (this.mode === 'saindo' && this.seq < 2); const t = this.t; if (this.mode === 'entrando' && this.seq === 2) this.poseSeated(smooth((t - 0.1) / 0.62), smooth((t - 0.5) / 0.6)); else if (inCar) this.poseSeated(1, 1); if (driving === this.shaded) { this.shaded = !driving; this.view.shade(!driving); } if (this.mode === 'entrando' && this.seq === 2 || inCar) { /* já posicionado */ } else if (this.mode === 'saindo') { if (t > 0.8) this.view.seated = false; this.poseSeated(1 - smooth((t - 0.4) / 0.62), 1 - smooth(t / 0.5)); } else if (this.mode === 'queda') this.poseFall(alpha); else this.poseOnFoot(alpha);
    const w = this.walker, look = wrap(this.camera.yaw - w.yaw), title = this.mode === 'menu'; this.drawRides(dt, driving); this.foam(dt); this.holdOn(inCar); this.view.steer = this.car.steer * 2; this.view.update(dt, w, title ? { yaw: Math.sin(this.time * 0.23) * 0.7, pitch: 0 } : inCar ? { yaw: -this.car.steer * 1.1 - (this.car.gear < 0 ? 0.9 : 0), pitch: 0 } : Math.abs(look) < 1.9 ? { yaw: look, pitch: this.camera.pitch * 0.5 } : null);
    const foot = this.view.root.position, focus = inCar ? this.carPos : foot;
    this.carView.night = this.world.night; if (title) this.camera.title(this.time, this.settings.reduceMotion); else this.camera.update(dt, { pos: inCar ? new Vector3(this.carPos.x, this.ground(), this.carPos.z) : foot, yaw: inCar ? this.car.yaw : w.yaw, speed: inCar ? this.car.speed : this.mode === 'queda' ? 0 : w.speed, driving: inCar, run: this.acts.run, crouch: w.crouch, body: inCar || this.mode !== 'pe' ? this.car.body : undefined, reverse: this.car.gear < 0 && this.car.speed < -1, shake: this.shake, height: this.ride.spec.camera.height, dist: this.ride.spec.camera.distance }); this.shake = damp(this.shake, 0, 6, dt); this.view.show.value = title || inCar || this.mode !== 'pe' ? 1 : this.camera.body; if (inCar) { const f = new Vector3(0, 0, 1).applyQuaternion(this.carRot), n = this.ride.spec.size.front - 0.35, o = { x: this.carPos.x + f.x * n, y: this.ground() + 0.74, z: this.carPos.z + f.z * n }; this.carView.clear = this.physics.sweep(o, { x: o.x + f.x * 9, y: o.y, z: o.z + f.z * 9 }, 0.2, GROUP.rayCar, this.car.body); }
    this.feet.visible = !inCar && this.mode !== 'saindo' && this.mode !== 'queda'; this.feet.position.set(foot.x, foot.y + 0.012, foot.z); for (const r of this.rides) if (!r.asleep) r.view.setReflection(this.world.reflection(r.pos)); this.view.setReflection(this.world.reflection(foot)); this.world.car = this.carPos; this.shop.cull(focus.x, focus.z); const w0 = performance.now(); this.world.update(dt, focus); const w1 = performance.now();
    this.audio.engine({ on: driving, rpm: this.car.rpm, load: this.car.throttle, speed: this.car.speed, slip: this.car.slip, cargo: this.car.load / this.ride.spec.maxLoad, brake: this.car.braking, gear: this.car.gear, inside: inCar && this.ride.spec.kind !== 'moto' && !this.ride.afloat ? 1 : 0 }, this.ride.spec); this.sound(driving); this.audio.ambience(dt, Math.hypot(focus.x + 39.4, focus.z + 40)); if (title) this.audio.engine({ on: false, rpm: 0, load: 0, speed: 0, slip: 0, cargo: 0, brake: false, gear: 1, inside: 0 }, this.ride.spec);
    this.findAction(); if (!title) { this.listen(focus, inCar); this.hud.action(this.action?.label ?? null, I.device); this.hud.car(driving, Math.abs(this.car.speed) * 3.6, this.ride.afloat && this.car.gear > 0 ? 0 : this.car.gear, this.car.load); if (++this.frames % 2 === 0) this.hud.minimap({ x: focus.x, z: focus.z, yaw: inCar ? this.car.yaw : w.yaw }, this.camera.yaw, this.marks(), this.nav, driving, this.hunt()); if (this.nav.update(dt, focus.x, focus.z)) this.hud.tell('Você chegou ao destino.'); this.nameStreet(focus); } this.touch.update(I.device === 'toque' && this.playing, driving, this.action ? (this.action.label === 'Entrar na oficina' ? 'Oficina' : this.action.label.split(' ')[0]!) : null);
    if (this.skipRender) { this.physMs = 0; return; } const d0 = performance.now(); { const e = this.world.reflection(focus); this.town.stage.setReflection(e); this.town.fleet.setReflection(e); this.town.draw(this.camera.cam, (1 - alpha) / 60); } this.world.cull(this.camera.cam); this.parked.update(this.camera.cam, TIERS[this.settings.tier].carNear); this.backend.render(this.world.scene, this.camera.cam); if (this.bench > 0 && this.bench < 60) { this.parts.física.push(this.physMs); this.parts.mundo.push(w1 - w0); this.parts.desenho.push(performance.now() - d0); } this.physMs = 0; this.adapt(dt);
  }
  /** Buzina, ou a sirene da viatura: um toque liga, outro desliga. */
  private siren = false; private wasHorn = false;
  private sound(driving: boolean): void { const cop = !!this.ride.spec.siren, h = driving && this.acts.horn; if (cop && h && !this.wasHorn) this.siren = !this.siren; if (!driving || !cop) this.siren = false; this.wasHorn = h; this.audio.siren(this.siren); this.audio.setHorn(h && !cop); for (const r of this.rides) r.view.beacon = this.siren && r === this.ride; }
  /** Espuma atrás da lancha. */
  private foam(dt: number): void { const r = this.rides.find((q) => q.afloat); if (!r || !this.wake) return; const c = r.car as Boat, y = c.yaw, k = r.asleep || c.airborne ? 0 : clamp(Math.abs(c.speed) / 9, 0, 1) * 0.85; this.wake.update(dt, r.pos.x - Math.sin(y) * 3.7, r.pos.z - Math.cos(y) * 3.7, y, k); }
  /** Desenha os veículos do jogador: detalhe completo só para o dele e para os que estão perto. */
  /** Sombra de contato: tombado ou no chão, procura o piso embaixo. */
  private cast(i: number, show: boolean): void { const r = this.rides[i]!, lying = show && (r.car.fallen || !r.car.upright()); this.shade.set(i, r, show, lying ? this.physics.groundAt(r.pos.x, r.pos.z, r.pos.y + 0.2, 3, 0.1, r.car.body) ?? null : undefined); }
  private drawRides(dt: number, driving: boolean): void {
    const cam = this.camera.cam.position, near = TIERS[this.settings.tier].carNear * 0.55; this.rides.forEach((r, i) => { const d = cam.distanceTo(r.pos), mine = r === this.ride, show = d < (mine ? 130 : 110); r.view.root.visible = show; this.cast(i, show); if (!show) return; const busy = r.view.trunkOpen > 0 || r.view.trunkAngle > 0.02 || r.view.doorAngle > 0.02 || (mine && this.mode !== 'pe'); r.dent(dt); r.view.update(dt, r.car, r.pos, r.rot, mine && driving, busy || d < near, d > near * 2.6); });
  }
  /** Lugar livre junto ao meio-fio, perto de um ponto, para o veículo aparecer sem tocar em nada. */
  private curb(r: Ride, x: number, z: number): Spot | null {
    const s = r.spec.size, half = (s.front + s.rear) / 2; for (const d of [0, 7, -7, 14, -14, 21, -21, 28, -28]) for (const side of [1, -1]) { const q = toStreet(x, z), fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), n = toStreet(q.p[0] + fx * d, q.p[1] + fz * d), nx = Math.sin(n.yaw), nz = Math.cos(n.yaw), o = side * (n.w / 2 - s.w - 0.45), px = n.p[0] - nz * o, pz = n.p[1] + nx * o, yaw = side > 0 ? n.yaw : n.yaw + Math.PI; const g = this.physics.groundAt(px, pz, n.y + 1.5, 3); if (g === null) continue; const cx = px + (Math.sin(yaw) * (s.front - s.rear)) / 2, cz = pz + (Math.cos(yaw) * (s.front - s.rear)) / 2; if (!this.physics.overlaps(cx, g + 0.95, cz, s.w + 0.12, 0.6, half + 0.35, r.car.body, yaw) && Math.hypot(px - this.walker.pos.x, pz - this.walker.pos.z) > 1.8) return { x: px, y: g, z: pz, yaw }; } return null;
  }
  /** Traz um veículo para perto. Dirigindo, troca pelo atual no mesmo lugar. */
  bring(i: number): void {
    const r = this.rides[i]; if (!r) return; { const L = this.town.street.law; if (L.level === 2 || L.seen) { this.hud.tell('Com a polícia atrás, ninguém traz um veículo. Despiste primeiro.', 5); return; } } if (this.mode === 'dirigindo' && r === this.ride) return; if (r.afloat) { const f = this.where, m = nearestMooring(f.x, f.z); r.put(m); this.nav.set(...m.quay, m.name, [f.x, f.z]); this.hud.tell(`A lancha espera na água: ${m.name}. A rota está no mapa.`, 6); return; } if (this.ride.afloat && this.mode === 'dirigindo') { this.hud.tell('Encoste num cais e desça antes de pedir outro veículo.', 5); return; } if (this.mode === 'dirigindo') { const old = this.ride, at: Spot = { x: this.b.p.x, y: this.physics.groundAt(this.b.p.x, this.b.p.z, this.b.p.y + 0.8, 4, 0.13, old.car.body) ?? old.ground, z: this.b.p.z, yaw: old.car.yaw }; r.wake(); old.goHome(); if (Math.hypot(r.home.x - at.x, r.home.z - at.z) < 0.1) old.put({ ...old.home, z: old.home.z - 12 }); r.put(at); this.take(r); this.hud.where(r.spec.name); return; }
    if (this.mode !== 'pe') return; const s = this.curb(r, this.walker.pos.x, this.walker.pos.z); if (!s) { this.hud.tell('Sem vaga livre por perto. Ande um pouco e tente de novo.'); return; } r.put(s); this.take(r); this.hud.tell(`${r.spec.name} chegou. Está junto ao meio-fio.`);
  }
  /** Leva Marcus e o veículo atual direto para a oficina. */
  visitShop(): void { { const L = this.town.street.law; if (L.level) { this.resume(); this.hud.tell('Com a polícia atrás, vá até a oficina dirigindo.', 5); return; } } if (this.mode !== 'pe' && this.mode !== 'dirigindo') return; if (this.ride.afloat) { this.resume(); this.hud.tell('A oficina fica em terra. Vá com outro veículo.', 5); return; } const s = this.shop.spot; this.hud.fade.classList.add('ver'); setTimeout(() => { this.world.car = { x: s.x, z: s.z }; this.world.settle(new Vector3(s.x, s.y, s.z), true); this.town.settle(s.x, s.z, []); this.ride.put(s); this.seatNow(); this.camera.snap(s.yaw); this.hud.fade.classList.remove('ver'); this.resume(); this.shop.enter(); }, 380); }
  /** Usado pela oficina: para o jogo, mas segue mostrando o veículo. */
  hold(on: boolean): void { this.paused = this.loop.paused = on; this.input.enabled = !on; this.hud.show(!on); if (on) { this.input.release(); this.input.unlock(); this.audio.setHorn(false); this.audio.hush(true); this.touch.update(false, true, null); } else { this.input.flush(); this.audio.hush(false); if (this.input.device === 'teclado') this.input.lock(); } }
  /** Mundo parado visto pela câmera da oficina. */
  still(dt: number, at: Vector3): void { this.shop.cull(at.x, at.z); const cam = this.camera.cam.position; this.rides.forEach((r, i) => { const show = cam.distanceTo(r.pos) < 130; r.view.root.visible = show; this.cast(i, show); }); this.world.update(dt, at); this.town.draw(this.camera.cam); this.world.cull(this.camera.cam); this.parked.update(this.camera.cam, TIERS[this.settings.tier].carNear); this.ride.view.setReflection(this.world.reflection(at)); }
  store(): void { saveOutfits(this.rides); }
  private frames = 0; time = 0; private checked = false;
  private playerKeys(): void { const I = this.input; if (this.arrested) return; if (I.take('interact')) this.action?.run(); if (I.take('crouch') && this.mode === 'pe') this.walker.crouch = !this.walker.crouch; if (I.take('lights') && this.mode === 'dirigindo') { this.carView.lightsOn = !this.carView.lightsOn; this.audio.tick(); } if (I.take('reset') && !this.car.upright() && (this.mode === 'dirigindo' || (this.mode === 'pe' && this.ride.gap(this.walker.pos) < 1.9))) this.flip(); if (I.take('pause')) this.pause(); else if (I.take('map')) this.openMap(); }
  private street = '';
  /** Mostra o nome da rua ou do lugar quando o jogador entra nele. */
  private nameStreet(p: Vector3): void { if (this.frames % 15) return; const n = whereIs(p.x, p.z); if (n === null) return; if (n === this.street) return; const first = !this.street; this.street = n; if (!first) this.hud.where(n); }
  private menuKeys(): void { const I = this.input; if (this.playing) { I.take('confirm'); for (const k of ['cancel', 'up', 'down', 'left', 'right', 'camera'] as const) I.take(k); return; } const pad = I.device === 'controle'; if (I.take('up')) this.menu.move(-1, true); if (I.take('down')) this.menu.move(1, true); if (I.take('left')) { if (this.shop.open) this.menu.move(-1); else if (pad) this.menu.adjust(-1); } if (I.take('right')) { if (this.shop.open) this.menu.move(1); else if (pad) this.menu.adjust(1); } if (I.take('confirm') && pad) this.menu.activate(); if (I.take('pause') || I.take('cancel')) this.menu.back(); if (I.take('map') && this.map.el.isConnected) this.menu.back(); I.take('interact'); }

  /** Ajusta a resolução interna devagar, com margem para não oscilar. */
  private adapt(dt: number): void {
    const ms = dt * 1000; if (this.bench > 0) this.benchTick(dt, ms); this.windowMs.push(ms); if (this.debugEl && this.frames % 20 === 0) { const s = this.backend.stats(); this.debugEl.textContent = `${this.backend.label}  ${(1000 / mean(this.windowMs)).toFixed(0)} q/s  p95 ${percentile(this.windowMs, 0.95).toFixed(0)} ms  cpu ${this.loop.cpu.toFixed(1)} ms\n${s.calls} chamadas  ${(s.triangles / 1000).toFixed(0)} mil tri  escala ${this.ratio.toFixed(2)}  ${this.settings.tier}`; }
    const span = this.windowMs.reduce((a, b) => a + b, 0); if (this.windowMs.length < 12 || span < 750) return; const T = TIERS[this.settings.tier], k = (percentile(this.windowMs, 0.7) * this.goal) / 1000, lo = Math.min(devicePixelRatio, T.scale[0]), hi = Math.min(devicePixelRatio, T.scale[1], this.time < this.capUntil ? this.cap : 9, this.auto && this.goal === 30 ? (this.trial?.ratio ?? 1.25) : 9); this.windowMs = []; if (this.locked) return;
    if (k > 1.12) { this.slow++; this.ok = 0; } else if (k < 1.06) { this.ok++; this.slow = 0; } else this.slow = this.ok = 0;
    // alguns navegadores e o modo de economia prendem o jogo em 30 quadros: se a placa está folgada, isso não é lentidão
    if (this.slow && this.goal === 60 && k > 1.7 && k < 2.2 && !this.checked && this.real) { this.checked = true; const l = [0, 1, 2, 3].map(() => this.backend.cost(this.world.scene, this.camera.cam) ?? 99); if (percentile(l.slice(1), 0.5) < 11) { this.goal = 30; this.slow = 0; return; } }
    if (this.slow >= (k > 1.5 ? 1 : 2)) { // quanto mais lento, maior o corte; e não volta tão cedo ao tamanho que pesou
      this.slow = 0; if (this.ratio > lo + 0.02) { this.cap = this.ratio * 0.94; this.capUntil = this.time + 60; this.ratio = Math.max(lo, this.ratio * clamp(0.98 / Math.sqrt(k), 0.6, 0.9)); this.resize(); } else if (this.settings.auto && this.settings.tier !== 'essencial' && this.bench <= 0) { this.settings.tier = this.settings.tier === 'cinema' ? 'equilibrado' : 'essencial'; this.apply(); }
    } else if (this.ok >= 5 && this.ratio < hi - 0.02) { this.ok = 0; this.ratio = Math.min(hi, this.ratio * 1.1); this.resize(); }
  }
  /** Testes em máquina sem placa de vídeo: simula sem desenhar. */
  skipRender = false;
  /** Trava a resolução (prints e testes). */
  locked = false;
  setRatio(r: number): void { this.ratio = r; this.locked = true; this.resize(); }
  debug(host: HTMLElement): void { this.debugEl = document.createElement('div'); this.debugEl.className = 'depurar'; host.append(this.debugEl); }
  /** Passeio padrão de 60 s com o carro no automático; no fim mostra um texto para copiar. */
  runBench(): void { if (this.choosing) return; if (this.auto && this.real) { this.menu.close(); this.hud.tell('Medindo o aparelho para escolher a qualidade.', 4); this.restart(); void this.choose().then(() => this.startBench()); } else this.startBench(); }
  private startBench(): void { this.audio.start(); if (this.mode === 'menu') { this.menu.showTitle(false); this.hud.show(true); } this.restart(); this.resume(); this.input.enabled = false; this.seatNow(); this.pilot.follow(TOUR, 13); this.world.stream.worst = 0; this.meter.clear(); for (const l of Object.values(this.parts)) l.length = 0; this.bench = 61; this.hud.tell('Teste em andamento: 60 segundos. Não toque na tela.', 6); }
  seatNow(): void { this.mode = 'dirigindo'; this.view.seated = true; this.walker.setSolid(false); this.carView.doorOpen = 0; }
  private benchTick(dt: number, ms: number): void { this.bench -= dt; if (this.bench >= 60) this.backend.gpu.length = 0; if (this.bench < 60) { this.meter.add(ms, this.loop.cpu, this.backend); if (ms > 100) this.meter.stalls.push({ at: 60 - this.bench, ms, ...this.was }); } this.was = { cpu: this.loop.cpu, sent: this.world.stream.sent, sized: this.sized }; this.sized = false; if (this.bench > 0) return; this.bench = 0; const t = report(this.meter, this.backend, { tier: this.settings.tier, auto: this.settings.auto, goal: this.goal, parts: this.parts, ratio: this.ratio, w: view.w, h: view.h, slice: this.world.stream.worst }); this.lastReport = t; this.restart(); this.paused = true; this.loop.paused = true; this.input.unlock(); this.audio.hush(true); this.menu.report(t); }
  /** O que o quadro anterior fez: é ele que atrasa o seguinte. */
  private was = { cpu: 0, sent: 0, sized: false }; private sized = false;
  lastReport = '';
  /** Para os testes: posição de quem está sendo controlado. */
  get where(): { x: number; y: number; z: number; mode: Mode; speed: number } { const p = this.mode === 'dirigindo' ? this.b.p : this.walker.pos; return { x: p.x, y: p.y, z: p.z, mode: this.mode, speed: this.mode === 'dirigindo' ? this.car.speed : this.walker.speed }; }
  /** Câmera livre para prints. */
  shot(pos: number[], at: number[], fov: number): void { const c = this.camera.cam; this.frozen = true; c.position.fromArray(pos); c.fov = fov; c.updateProjectionMatrix(); c.lookAt(new Vector3().fromArray(at)); this.world.update(0, new Vector3(pos[0]!, 0, pos[2]!)); this.town.draw(c); this.world.cull(c); this.parked.update(c, TIERS[this.settings.tier].carNear); this.backend.render(this.world.scene, c); }
  thaw(): void { this.frozen = false; }
}
