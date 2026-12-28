import * as THREE from "three";
import { config, type ModeName } from "./config.ts";
import { LAYERS, ORDER, type LayerId } from "./layers.ts";
import { PX, FOV, cameraDistance, coverCrop, nineSlice, spineInk, worldX, worldY, type View } from "./layout.ts";
import { FLIGHT, PATH, clamp01, flight, follow, follower, grown, jump, mix, place, spring, step, within, type Follower, type Spring } from "./motion.ts";

const SIDE = 3.9;
const THICK = 0.27;
const BEVEL = 0.05;
const HALF = SIDE / 2 + BEVEL;
const CORNER = 0.62;
const GAP = 0.415;
const PIVOT = 1.8;
const FRAME = 0.06;
const PICTURE_CORNER = 0.57;
const QUARTER = Math.PI / 2;
const SLIDE = new THREE.Vector3(1.12, 0, 0.34);
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const LANE: Partial<Record<LayerId, number>> = { directdrop: 1.4, "road-clash": 2.8 };
const SWAP_AT = 0.75;
const PICTURE_FADE = 0.3;
const PRELOAD_AFTER = 1200;
const SPINE_FONT = "Switzer";
const FONT_WAIT = 1000;
const FACE_DEPTH = { panel: 0.42, shot: 0.24 };
const FACE_CORNER = { panel: 0.42, shot: 0.2 };

const STAGE = {
  home: { tilt: 0.274, sun: [-4, 12, 5], floor: 1, fit: [4.86, 4.8] },
  inner: { tilt: 0.33, sun: [-5, 13.05, 10.33], floor: 0, fit: [4.86, 4.8] },
  about: { tilt: QUARTER, sun: [-7, 12, -3], floor: 1, fit: [5.1, 5.1] },
  contact: { tilt: 0.23, sun: [-4, 12, 5], floor: 1, fit: [4.86, 4.8] },
} as const;

const BLOCK_HEIGHTS = [0.5, 1.1, 0.35, 0.8, 0.25, 0.6, 1.5, 0.9, 0.4, 1.2, 0.7, 0.3, 0.95, 0.55, 1.7, 0.45, 1.05, 0.65, 0.3, 0.85, 0.5, 1.3];
const BLOCK_ROWS = [4, 5, 4, 5, 4];
const TOWERS = [1, 3, 4];

export interface SceneEvents {
  highlight(id: LayerId): void;
  open(id: LayerId): void;
  step(direction: 1 | -1): void;
  lost(): void;
}

interface Picture {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  base: Float32Array;
  shown: number;
}

const whenIdle = (run: () => void) =>
  window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 500 }) : window.setTimeout(run, 200);

interface Box {
  x: Follower;
  y: Follower;
  w: Follower;
  h: Follower;
}

interface Slab {
  id: LayerId;
  index: number;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  base: Float32Array;
  proxy: THREE.Mesh;
  spines: THREE.Mesh[];
  ink?: THREE.MeshBasicMaterial;
  accent: THREE.Color;
  accentInk: THREE.Color;
  picture?: Picture;
  requested: boolean;
  hover: Spring;
  open: Spring;
  straight: Spring;
  docked: Spring;
  leaving: Spring;
  drop: Spring;
  box: Box;
  tilt: Follower;
  turn: Follower;
  element: HTMLElement | null;
  fresh: boolean;
  boxed: boolean;
  quarters: number;
  shape: [number, number, number];
}

const box = (): Box => ({ x: follower(), y: follower(), w: follower(1), h: follower(1) });

function outline(width: number, depth: number, radius: number): THREE.Shape {
  const a = width / 2;
  const b = depth / 2;
  const q = Math.min(radius, a, b);
  const shape = new THREE.Shape();
  shape.moveTo(-a + q, -b);
  shape.lineTo(a - q, -b);
  shape.quadraticCurveTo(a, -b, a, -b + q);
  shape.lineTo(a, b - q);
  shape.quadraticCurveTo(a, b, a - q, b);
  shape.lineTo(-a + q, b);
  shape.quadraticCurveTo(-a, b, -a, b - q);
  shape.lineTo(-a, -b + q);
  shape.quadraticCurveTo(-a, -b, -a + q, -b);
  return shape;
}

function slabGeometry(width: number, depth: number, height: number, radius: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(outline(width, depth, radius), {
    depth: height,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 6,
    curveSegments: 24,
  });
  geometry.rotateX(-QUARTER);
  return geometry;
}

function slabMesh(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, roughness: number) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function paintSpine(canvas: HTMLCanvasElement, text: string): void {
  canvas.width = 1330;
  canvas.height = 135;
  const context = canvas.getContext("2d")!;
  context.font = `600 84px ${SPINE_FONT}, sans-serif`;
  context.fillStyle = "#fff";
  context.textBaseline = "middle";
  context.fillText(text, 6, 70);
}

function spineTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  paintSpine(canvas, text);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

export class StackScene {
  readonly ready: Promise<void>;

  private events: SceneEvents;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private hemisphere = new THREE.HemisphereLight(0xffffff, 0x9fb0ba, 1);
  private sun = new THREE.DirectionalLight(0xfff1e2, 1);
  private anchor = new THREE.Object3D();
  private tilt = new THREE.Object3D();
  private spin = new THREE.Object3D();
  private floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private slabs: Slab[] = [];
  private towers = new THREE.Group();
  private towerBlocks: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; column: number; level: number }[] = [];
  private blocks = new THREE.Group();
  private blockList: { mesh: THREE.Mesh; delay: number }[] = [];
  private extra: THREE.Mesh;
  private textures: THREE.Texture[] = [];

  private view: View = { kind: "home" };
  private highlighted: LayerId = "harkx";
  private stackElement: HTMLElement | null = null;
  private barsElement: HTMLElement | null = null;
  private blocksElement: HTMLElement | null = null;
  private stackBox = { x: follower(), y: follower(), s: follower(1) };
  private barsBox = box();
  private blocksBox = box();
  private stackFresh = true;
  private stackPlaced = false;
  private barsPlaced = false;
  private blocksPlaced = false;
  private stackTilt = spring(STAGE.home.tilt);
  private sunAt = [spring(-4), spring(12), spring(5)];
  private floorAmount = spring(1);
  private sink = spring(0);
  private yaw = spring(0);
  private sway = spring(0);
  private lean = [spring(0), spring(0)];
  private dark = spring(0);
  private towerBuild = spring(0);
  private blockBuild = spring(0);
  private extraBuild = spring(0);
  private time = 0;
  private intro = 0;
  private reduced = false;
  private started = false;
  private themed = false;
  private loaded = false;
  private disposed = false;
  private preload = 0;

  private width = 0;
  private height = 0;
  private frame = 0;
  private last = 0;
  private pixelRatio: number;
  private slowTotal = 0;
  private slowCount = 0;
  private observer: ResizeObserver;
  private abort = new AbortController();

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hits: THREE.Intersection[] = [];
  private targets: THREE.Object3D[] = [];
  private drag: { id: number; x: number; y: number; yaw: number; at: number; moved: boolean } | null = null;
  private wheelTotal = 0;
  private cursorOn = false;
  private swallowTap = false;
  private wheelAt = 0;
  private steppedAt = 0;

  private looks: Record<ModeName, { layer: THREE.Color; spine: THREE.Color }>;
  private layerColor = new THREE.Color();
  private spineColor = new THREE.Color();
  private spinQ = new THREE.Quaternion();
  private quatA = new THREE.Quaternion();
  private quatB = new THREE.Quaternion();
  private quatC = new THREE.Quaternion();
  private posA = new THREE.Vector3();
  private posB = new THREE.Vector3();
  private offset = new THREE.Vector3();
  private extraTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 1.5, -0.09));

  constructor(host: HTMLElement, events: SceneEvents) {
    this.events = events;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, config.stage.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);

    const look = (mode: ModeName) => ({
      layer: new THREE.Color(config.modes[mode].layer),
      spine: new THREE.Color(config.modes[mode].spine),
    });
    this.looks = { light: look("light"), dark: look("dark") };

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(config.stage.shadowSize, config.stage.shadowSize);
    this.sun.shadow.radius = 4;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.camera.far = 90;
    const rim = new THREE.DirectionalLight(0xbfd8ff, 1.1);
    rim.position.set(7, 4, -5);
    this.scene.add(this.hemisphere, this.sun, this.sun.target, rim, this.anchor, this.towers, this.blocks);

    this.anchor.add(this.tilt);
    this.tilt.add(this.spin);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.13 }));
    this.floor.rotation.x = -QUARTER;
    this.floor.position.y = -PIVOT - BEVEL;
    this.floor.receiveShadow = true;
    this.tilt.add(this.floor);

    ORDER.forEach((id, index) => this.slabs.push(this.makeSlab(id, index)));
    this.makeTowers();
    this.makeBlocks();
    this.extra = slabMesh(slabGeometry(3.05, 3.05, THICK, 0.5), config.accents.harkx.fill, 0.45);
    this.extra.visible = false;
    this.scene.add(this.extra);

    this.observer = new ResizeObserver(() => this.wake());
    this.listen();
    this.ready = this.load();
  }

  private makeSlab(id: LayerId, index: number): Slab {
    const geometry = slabGeometry(SIDE, SIDE, THICK, CORNER);
    const mesh = slabMesh(geometry, config.modes.light.layer, 0.62);
    mesh.frustumCulled = false;
    mesh.userData.id = id;
    const proxy = new THREE.Mesh(slabGeometry(SIDE, SIDE, THICK, CORNER), mesh.material);
    proxy.userData.id = id;
    const accent = config.accents[id];
    this.scene.add(mesh);
    const shot = LAYERS[id].shot;
    return {
      id,
      index,
      mesh,
      base: Float32Array.from(geometry.getAttribute("position").array),
      proxy,
      spines: [],
      accent: new THREE.Color(accent.fill),
      accentInk: new THREE.Color(spineInk(accent.fill, accent.text)),
      requested: false,
      hover: spring(0),
      open: spring(0),
      straight: spring(0),
      docked: spring(0),
      leaving: spring(0),
      drop: spring(0),
      box: box(),
      tilt: follower(shot?.tilt ?? 0),
      turn: follower(shot?.turn ?? 0),
      element: null,
      fresh: true,
      boxed: false,
      quarters: 0,
      shape: [HALF, HALF, 1],
    };
  }

  private async load(): Promise<void> {
    const font = document.fonts.load(`600 84px ${SPINE_FONT}`).catch(() => []);
    await Promise.race([font, new Promise((done) => setTimeout(done, FONT_WAIT))]);
    if (this.disposed) return;
    this.slabs.forEach((slab) => this.addSpines(slab));
    this.loaded = true;
    const repaint = () => this.repaintSpines();
    font.then(repaint);
    document.fonts.addEventListener("loadingdone", repaint, { signal: this.abort.signal });
  }

  private repaintSpines(): void {
    if (this.disposed) return;
    for (const slab of this.slabs) {
      const texture = slab.ink?.map;
      if (!texture) continue;
      paintSpine(texture.image as HTMLCanvasElement, LAYERS[slab.id].name);
      texture.needsUpdate = true;
    }
    this.wake();
  }

  private loadPicture(slab: Slab): void {
    const shot = LAYERS[slab.id].shot;
    if (!shot || slab.requested) return;
    slab.requested = true;
    const image = new Image();
    image.src = shot.src;
    image.decode().then(
      () => whenIdle(() => this.attachPicture(slab, image)),
      () => {},
    );
  }

  private attachPicture(slab: Slab, image: HTMLImageElement): void {
    if (this.disposed) return;
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 16;
    texture.needsUpdate = true;
    this.textures.push(texture);
    this.renderer.initTexture(texture);
    const geometry = new THREE.ShapeGeometry(outline(SIDE - 0.02, SIDE - 0.02, PICTURE_CORNER), 12);
    geometry.rotateX(-QUARTER);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, transparent: true }));
    mesh.position.y = THICK + BEVEL + 0.004;
    mesh.visible = false;
    slab.mesh.add(mesh);
    slab.picture = { mesh, base: Float32Array.from(geometry.getAttribute("position").array), shown: slab.open.x > 0 ? 0 : 1 };
    this.renderer.compile(mesh, this.camera, this.scene);
    this.wake();
  }

  private addSpines(slab: Slab): void {
    const texture = spineTexture(LAYERS[slab.id].name);
    this.textures.push(texture);
    slab.ink = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, depthWrite: false });
    const geometry = new THREE.PlaneGeometry(2.66, 0.27);
    const reach = HALF + 0.004;
    for (let side = 0; side < 4; side++) {
      const plane = new THREE.Mesh(geometry, slab.ink);
      const angle = side * QUARTER;
      plane.position.set(Math.sin(angle) * reach, 0.135, Math.cos(angle) * reach);
      plane.rotation.y = angle;
      slab.spines.push(plane);
      slab.mesh.add(plane);
    }
  }

  private makeTowers(): void {
    const geometry = slabGeometry(1.22, 1.22, 0.5, 0.2);
    TOWERS.forEach((count, column) => {
      for (let level = 0; level < count; level++) {
        const mesh = slabMesh(geometry, config.modes.light.layer, column === 2 ? 0.45 : 0.62);
        if (column === 2) mesh.material.color.set(config.accents.browserstack.fill);
        mesh.position.x = (column - 1) * 1.86;
        mesh.rotation.y = 0.5 + level * 0.1;
        this.towerBlocks.push({ mesh, column, level });
        this.towers.add(mesh);
      }
    });
    this.towers.rotation.x = 0.3;
  }

  private makeBlocks(): void {
    const material = new THREE.MeshStandardMaterial({ color: config.accents.sigmoid.fill, roughness: 0.45 });
    let n = 0;
    BLOCK_ROWS.forEach((count, row) => {
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(slabGeometry(0.62, 0.62, BLOCK_HEIGHTS[n++], 0.12), material);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.position.set((i - (count - 1) / 2) * 0.88, 0, (row - 2) * 0.88);
        this.blockList.push({ mesh, delay: (i + (5 - count) / 2 + row) * 0.07 });
        this.blocks.add(mesh);
      }
    });
    this.blocks.rotation.x = 0.72;
  }

  setView(view: View, root: HTMLElement): void {
    const first = !this.started;
    this.view = view;
    this.stackElement = root.querySelector<HTMLElement>('[data-anchor="stack"]');
    this.barsElement = root.querySelector<HTMLElement>('[data-anchor="bars"]');
    this.blocksElement = root.querySelector<HTMLElement>('[data-anchor="blocks"]');
    this.stackFresh = true;

    const faces = new Map<string, HTMLElement>();
    const panel = root.querySelector<HTMLElement>('[data-anchor="panel"]');
    if (panel && "id" in view) faces.set(view.id, panel);
    root.querySelectorAll<HTMLElement>("[data-shot]").forEach((el) => faces.set(el.dataset.shot!, el));

    this.observer.disconnect();
    this.observer.observe(document.body);
    [this.stackElement, this.barsElement, this.blocksElement, ...faces.values()].forEach((el) => el && this.observer.observe(el));

    for (const slab of this.slabs) {
      const element = faces.get(slab.id) ?? null;
      slab.open.target = element ? 1 : 0;
      slab.straight.target = 0;
      if (element && element !== slab.element) {
        slab.element = element;
        slab.fresh = true;
      }
      if (element) this.loadPicture(slab);
    }
    if (first) this.preload = window.setTimeout(() => this.slabs.forEach((slab) => this.loadPicture(slab)), PRELOAD_AFTER);
    if (view.kind !== "home") {
      this.drag = null;
      this.yaw.target = Math.round(this.yaw.x / QUARTER) * QUARTER;
      this.setCursor(false);
    }
    this.syncHover();

    if (first) {
      this.started = true;
      for (const slab of this.slabs) {
        jump(slab.open, slab.open.target);
        jump(slab.docked, slab.open.target);
        jump(slab.hover, slab.hover.target);
        jump(slab.drop, this.reduced ? 0 : 1);
      }
      this.intro = 0;
      const stage = this.stage();
      jump(this.stackTilt, stage.tilt);
      this.sunAt.forEach((s, i) => jump(s, stage.sun[i]));
      jump(this.floorAmount, stage.floor);
      jump(this.sink, this.stackElement?.offsetWidth ? 0 : 1);
    }
    this.update(0);
    this.wake();
  }

  setHighlight(id: LayerId): void {
    if (id === this.highlighted) return;
    this.highlighted = id;
    this.syncHover();
    this.wake();
  }

  setMode(mode: ModeName): void {
    this.dark.target = mode === "dark" ? 1 : 0;
    if (!this.themed) jump(this.dark, this.dark.target);
    this.themed = true;
    this.wake();
  }

  setReduced(reduced: boolean): void {
    this.reduced = reduced;
    this.wake();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.preload);
    this.abort.abort();
    this.observer.disconnect();
    this.setCursor(false);
    const seen = new Set<{ dispose(): void }>(this.textures);
    const collect = (object: THREE.Object3D) => {
      if (!(object instanceof THREE.Mesh)) return;
      seen.add(object.geometry);
      seen.add(object.material as THREE.Material);
    };
    this.scene.traverse(collect);
    this.slabs.forEach((slab) => collect(slab.proxy));
    seen.forEach((item) => item.dispose());
    this.sun.shadow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private stage() {
    const kind = this.view.kind;
    if (kind === "home" || kind === "about" || kind === "contact") return STAGE[kind];
    return STAGE.inner;
  }

  private syncHover(): void {
    for (const slab of this.slabs) {
      const lit = this.view.kind === "home" && slab.id === this.highlighted;
      slab.hover.target = slab.open.target || lit ? 1 : 0;
    }
  }

  private wake(): void {
    if (this.frame || this.disposed || !this.loaded || document.hidden || !this.started) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    const elapsed = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    if (elapsed) this.adapt(elapsed);
    const moving = this.update(elapsed ? Math.min(elapsed, 1 / 30) : 1 / 60);
    this.renderer.render(this.scene, this.camera);
    if (moving) this.wake();
    else this.last = 0;
  };

  private adapt(elapsed: number): void {
    if (elapsed > 0.25) return;
    this.slowTotal += elapsed;
    if (++this.slowCount < 40) return;
    if (this.slowTotal / this.slowCount > 0.021 && this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height, false);
    }
    this.slowTotal = this.slowCount = 0;
  }

  private resize(): void {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.position.z = cameraDistance(height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const reach = (Math.max(width, height) / PX) * 0.6 + 3;
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  private go(s: Spring, stiffness: number, dt: number): boolean {
    if (!this.reduced) return step(s, stiffness, dt);
    jump(s, s.target);
    return false;
  }

  private track(f: Follower, target: number, same: boolean, dt: number, stiffness = config.motion.stiffness.group): boolean {
    if (!this.reduced) return follow(f, target, same, stiffness, dt);
    place(f, target);
    return false;
  }

  private measure(element: HTMLElement | null, into: Box, placed: boolean, same: boolean, dt: number): boolean {
    const rect = element?.getBoundingClientRect();
    if (!rect?.width) return false;
    const x = worldX(rect.left + rect.width / 2, this.width);
    const y = worldY(rect.top + rect.height / 2, this.height);
    const w = rect.width / PX;
    const h = rect.height / PX;
    if (!placed) {
      place(into.x, x);
      place(into.y, y);
      place(into.w, w);
      place(into.h, h);
      return false;
    }
    const a = this.track(into.x, x, same, dt);
    const b = this.track(into.y, y, same, dt);
    const c = this.track(into.w, w, same, dt);
    const d = this.track(into.h, h, same, dt);
    return a || b || c || d;
  }

  private update(dt: number): boolean {
    this.resize();
    const { stiffness } = config.motion;
    let moving = false;
    const run = (s: Spring, k: number) => {
      if (this.go(s, k, dt)) moving = true;
    };

    const stage = this.stage();
    const rect = this.stackElement?.getBoundingClientRect();
    const present = !!rect?.width;
    if (rect && present) {
      const x = worldX(rect.left + rect.width / 2, this.width);
      const y = worldY(rect.top + rect.height / 2, this.height);
      const s = Math.min(rect.width / PX / stage.fit[0], rect.height / PX / stage.fit[1]);
      const { stackBox } = this;
      if (!this.stackPlaced || this.sink.x > 0.98) {
        this.stackPlaced = true;
        place(stackBox.x, x);
        place(stackBox.y, y);
        place(stackBox.s, s);
      } else {
        const same = !this.stackFresh;
        const closing = Math.max(0, ...this.slabs.map((slab) => (slab.open.target ? 0 : slab.docked.x)));
        const k = mix(stiffness.stack, stiffness.idle, closing);
        const a = this.track(stackBox.x, x, same, dt, k);
        const b = this.track(stackBox.y, y, same, dt, k);
        const c = this.track(stackBox.s, s, same, dt, k);
        moving = a || b || c || moving;
      }
      if (dt) this.stackFresh = false;
      this.stackTilt.target = stage.tilt;
      this.sunAt.forEach((at, i) => (at.target = stage.sun[i]));
    }
    const leavingStack = this.sink.x < 0.01 && this.slabs.some((slab) => slab.open.target && slab.open.x < PATH.hold[1]);
    this.sink.target = present || leavingStack ? 0 : 1;
    this.floorAmount.target = present ? stage.floor : 0;
    run(this.sink, present ? stiffness.hover : stiffness.group);
    run(this.floorAmount, stiffness.group);
    run(this.stackTilt, stiffness.tilt);
    this.sunAt.forEach((at) => run(at, stiffness.group));

    const kind = this.view.kind;
    const idle = !this.reduced && (kind === "home" || kind === "about" || kind === "contact");
    this.sway.target = idle && !this.drag ? 1 : 0;
    run(this.sway, stiffness.idle);
    if (idle) moving = true;
    this.time += dt;

    if (kind !== "home" || this.reduced) {
      run(this.yaw, stiffness.group);
      this.lean[0].target = this.lean[1].target = 0;
    } else if (!this.drag) {
      this.yaw.x += this.yaw.v * dt;
      this.yaw.v *= Math.exp(-dt / config.motion.dragInertia);
      if (Math.abs(this.yaw.v) < 0.01) this.yaw.v = 0;
      else moving = true;
      this.yaw.target = this.yaw.x;
    }
    run(this.lean[0], stiffness.idle);
    run(this.lean[1], stiffness.idle);

    run(this.dark, stiffness.theme);
    this.applyLook();

    const degrees = Math.PI / 180;
    const sway = Math.sin((this.time * Math.PI * 2) / config.motion.swaySeconds) * config.motion.swayDegrees * this.sway.x;
    const spinYaw = this.yaw.x + (sway + this.lean[0].x * config.motion.parallaxDegrees) * degrees;
    this.anchor.position.set(this.stackBox.x.x, this.stackBox.y.x, 0);
    this.anchor.scale.setScalar(this.stackBox.s.x);
    this.tilt.rotation.x = this.stackTilt.x + this.lean[1].x * config.motion.parallaxDegrees * 0.5 * degrees;
    this.spin.rotation.y = spinYaw;
    this.anchor.updateMatrixWorld(true);
    this.spin.getWorldQuaternion(this.spinQ);

    if (dt) this.intro += dt;
    for (const slab of this.slabs) if (this.updateSlab(slab, spinYaw, dt)) moving = true;
    if (this.updateTowers(dt)) moving = true;
    if (this.updateBlocks(dt)) moving = true;
    if (this.updateExtra(dt)) moving = true;
    return moving;
  }

  private applyLook(): void {
    const t = this.dark.x;
    const { light, dark } = config.modes;
    this.layerColor.lerpColors(this.looks.light.layer, this.looks.dark.layer, t);
    this.spineColor.lerpColors(this.looks.light.spine, this.looks.dark.spine, t);
    this.hemisphere.intensity = mix(light.fill, dark.fill, t);
    this.sun.intensity = mix(light.sun, dark.sun, t);
    this.sun.position.set(this.sunAt[0].x, this.sunAt[1].x, this.sunAt[2].x).applyAxisAngle(AXIS_X, this.stackTilt.x).setLength(30);
    this.renderer.toneMappingExposure = mix(light.exposure, dark.exposure, t);
    this.floor.material.opacity = mix(light.shadow, dark.shadow, t) * this.floorAmount.x * (1 - this.sink.x);
    this.floor.visible = this.floor.material.opacity > 0.001;
    for (const block of this.towerBlocks) if (block.column < 2) block.mesh.material.color.copy(this.layerColor);
  }

  private updateSlab(slab: Slab, spinYaw: number, dt: number): boolean {
    const { stiffness, introStagger } = config.motion;
    const shot = LAYERS[slab.id].shot;
    let moving = false;
    const opening = slab.open.target === 1;
    if (opening && slab.element) {
      const unplaced = !slab.boxed || slab.open.x < 1e-3;
      slab.boxed = true;
      if (this.measure(slab.element, slab.box, !unplaced, !slab.fresh, dt)) moving = true;
      if (shot) {
        const page = this.view.kind === "project";
        const tilt = page ? shot.pageTilt : shot.tilt;
        const turn = page ? shot.pageTurn : shot.turn;
        if (unplaced) {
          place(slab.tilt, tilt);
          place(slab.turn, turn);
        } else {
          const a = this.track(slab.tilt, tilt, false, dt);
          const b = this.track(slab.turn, turn, false, dt);
          moving = a || b || moving;
        }
      }
      if (dt) slab.fresh = false;
    }

    const hovering = this.go(slab.hover, stiffness.hover, dt);
    const waiting = opening && slab.open.x < 1e-3 && this.slabs.some((other) => !other.open.target && other.open.x > SWAP_AT);
    const unfolding = waiting || this.go(slab.open, stiffness.open, dt);
    const straightening = this.go(slab.straight, stiffness.hover, dt);
    slab.docked.target = slab.open.target;
    if (this.go(slab.docked, stiffness.hover, dt)) moving = true;
    slab.leaving.target = opening || this.sink.target === 0 ? 0 : 1;
    if (this.go(slab.leaving, stiffness.hover, dt)) moving = true;
    let dropping = false;
    const landing = this.intro >= slab.index * introStagger;
    if (landing) {
      slab.drop.target = 0;
      dropping = this.go(slab.drop, stiffness.group, dt);
    } else if (slab.drop.x) dropping = true;
    moving = moving || hovering || unfolding || straightening || dropping;

    const p = slab.open.x;
    const scale = this.stackBox.s.x;
    const taper = 1 - slab.index * 0.026;
    const layerYaw = 0.42 + slab.index * 0.115;
    if (p < 1e-3) slab.quarters = Math.round((spinYaw + layerYaw) / QUARTER);
    const level = slab.index * GAP - PIVOT + slab.drop.x * 9;
    const sunk = (this.height / PX + 4) * this.sink.x;

    this.posA.set(0, level, 0);
    this.spin.localToWorld(this.posA);
    this.posA.y -= sunk;
    this.quatA.setFromAxisAngle(AXIS_Y, layerYaw - slab.quarters * QUARTER).premultiply(this.spinQ);
    slab.proxy.position.copy(this.posA);
    slab.proxy.quaternion.copy(this.quatA);
    slab.proxy.scale.set(scale * taper, scale, scale * taper);

    const out = flight(p, slab.hover.x, 0, 0).out;
    this.offset.copy(SLIDE).multiplyScalar(out).applyAxisAngle(AXIS_Y, -spinYaw);
    this.posA.set(this.offset.x, level, this.offset.z);
    this.spin.localToWorld(this.posA);
    this.posA.y -= sunk * (1 - within(p, PATH.clear) * (1 - slab.leaving.x));

    const { mesh } = slab;
    let halfX = HALF;
    let halfZ = HALF;
    let corner = 1;
    let swing = 0;
    if (p > 0) {
      const face = shot ? "shot" : "panel";
      const depth = FACE_DEPTH[face] / THICK;
      const loose = 1 - slab.straight.x;
      this.quatC.setFromAxisAngle(AXIS_X, QUARTER - (shot ? slab.tilt.x * loose : 0));
      this.quatB.setFromAxisAngle(AXIS_Y, shot ? slab.turn.x * loose : 0).multiply(this.quatC);
      this.posB.set(0, -(THICK + BEVEL) * depth, 0).applyQuaternion(this.quatB);
      this.posB.x += slab.box.x.x;
      this.posB.y += slab.box.y.x;
      const { move, turn, grow, z } = flight(p, slab.hover.x, this.posA.z, this.posB.z, slab.docked.x, FLIGHT.front + (LANE[slab.id] ?? 0));
      mesh.position.lerpVectors(this.posA, this.posB, move);
      mesh.position.z = z;
      mesh.quaternion.slerpQuaternions(this.quatA, this.quatB, turn);
      swing = Math.sin(Math.PI * turn);
      mesh.scale.set(mix(scale * taper, 1, grow), mix(scale, depth, grow), mix(scale * taper, 1, grow));
      halfX = mix(HALF, slab.box.w.x / 2, grow);
      halfZ = mix(HALF, slab.box.h.x / 2, grow);
      corner = mix(1, FACE_CORNER[face] / CORNER, grow);
    } else {
      mesh.position.copy(this.posA);
      mesh.quaternion.copy(this.quatA);
      mesh.scale.set(scale * taper, scale, scale * taper);
    }
    mesh.visible = p > 0 || ((landing || !slab.drop.x) && this.sink.x < 0.999);
    this.reshape(slab, halfX, halfZ, corner);

    const lit = slab.hover.x;
    const colouring = within(p, PATH.colour);
    mesh.material.color.lerpColors(this.layerColor, slab.accent, lit);
    mesh.material.color.lerp(shot ? this.layerColor : slab.accent, colouring);
    mesh.material.roughness = mix(mix(mix(0.62, 0.45, lit), shot ? 0.62 : 0.45, colouring), 1, Math.min(1, swing * 1.5));
    mesh.material.color.multiplyScalar(1 - 0.08 * swing);

    if (slab.ink) {
      slab.ink.color.lerpColors(this.spineColor, slab.accentInk, lit);
      slab.ink.opacity = 1 - within(p, PATH.spine);
      for (const plane of slab.spines) plane.visible = slab.ink.opacity > 0.001;
    }
    const { picture } = slab;
    if (picture) {
      if (picture.shown < 1) {
        picture.shown = this.reduced || !p ? 1 : Math.min(1, picture.shown + dt / PICTURE_FADE);
        moving = true;
      }
      const opacity = within(p, PATH.picture) * picture.shown;
      picture.mesh.material.opacity = opacity;
      picture.mesh.visible = opacity > 0.001;
    }
    if (opening && slab.element) (slab.element.closest<HTMLElement>(".card") ?? slab.element).style.setProperty("--open", p.toFixed(3));
    return moving;
  }

  private reshape(slab: Slab, halfX: number, halfZ: number, corner: number): void {
    const [x, z, c] = slab.shape;
    const changed = Math.abs(x - halfX) + Math.abs(z - halfZ) + Math.abs(c - corner) > 1e-4;
    const unpainted = slab.picture && !slab.picture.mesh.userData.shaped && slab.open.x > 0;
    if (!changed && !unpainted) return;
    slab.shape[0] = halfX;
    slab.shape[1] = halfZ;
    slab.shape[2] = corner;
    const position = slab.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    nineSlice(slab.base, position.array, [0, 2], [HALF, HALF], [halfX, halfZ], corner);
    position.needsUpdate = true;
    slab.mesh.geometry.computeBoundingSphere();
    if (slab.picture) this.reshapePicture(slab, slab.picture, halfX, halfZ);
  }

  private reshapePicture(slab: Slab, picture: Picture, halfX: number, halfZ: number): void {
    const shot = LAYERS[slab.id].shot!;
    const hx = halfX - FRAME;
    const hz = halfZ - FRAME;
    const grow = within(slab.open.x, PATH.grow);
    const from = SIDE / 2 - 0.01;
    const position = picture.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const uv = picture.mesh.geometry.getAttribute("uv") as THREE.BufferAttribute;
    nineSlice(picture.base, position.array, [0, 2], [from, from], [hx, hz], mix(1, 0.15 / PICTURE_CORNER, grow));
    const [u0, v0, u1, v1] = coverCrop(shot.crop, shot.size[0] / shot.size[1], hx / hz);
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, u0 + (u1 - u0) * (position.getX(i) / (2 * hx) + 0.5), 1 - (v0 + (v1 - v0) * (position.getZ(i) / (2 * hz) + 0.5)));
    }
    position.needsUpdate = true;
    uv.needsUpdate = true;
    picture.mesh.geometry.computeBoundingSphere();
    picture.mesh.userData.shaped = true;
  }

  private updateTowers(dt: number): boolean {
    const slab = this.slabs[ORDER.indexOf("browserstack")];
    const here = !!this.barsElement?.offsetWidth;
    let moving = false;
    if (here) {
      moving = this.measure(this.barsElement, this.barsBox, this.barsPlaced && this.towerBuild.x > 0.01, true, dt);
      this.barsPlaced = true;
    }
    this.towerBuild.target = here && slab.open.x > 0.55 ? 1 : 0;
    if (this.go(this.towerBuild, this.buildStiffness(this.towerBuild), dt)) moving = true;
    const build = this.towerBuild.x;
    this.towers.visible = build > 0.001;
    const shown = TOWERS.map(() => 0);
    for (const { mesh, column, level } of this.towerBlocks) {
      const from = level * 0.12 + column * 0.06;
      const { wide, tall } = grown(clamp01((build - from) / 0.5));
      shown[column] += tall / TOWERS[column];
      mesh.visible = tall > 0.001;
      mesh.position.y = level * 0.64 + (1 - tall) * 0.5;
      mesh.scale.set(wide, Math.max(tall, 0.001), wide);
    }
    shown.forEach((amount, i) => (this.barsElement?.children[i] as HTMLElement | undefined)?.style.setProperty("--built", amount.toFixed(3)));
    if (!this.towers.visible) return moving;
    const scale = this.barsBox.w.x / 5.32;
    this.towers.position.set(this.barsBox.x.x, this.barsBox.y.x - this.barsBox.h.x * 0.32, 0);
    this.towers.scale.setScalar(scale);
    return moving;
  }

  private updateBlocks(dt: number): boolean {
    const slab = this.slabs[ORDER.indexOf("sigmoid")];
    const here = !!this.blocksElement?.offsetWidth;
    let moving = false;
    if (here) {
      moving = this.measure(this.blocksElement, this.blocksBox, this.blocksPlaced && this.blockBuild.x > 0.01, true, dt);
      this.blocksPlaced = true;
    }
    this.blockBuild.target = here && slab.open.x > 0.55 ? 1 : 0;
    if (this.go(this.blockBuild, this.buildStiffness(this.blockBuild), dt)) moving = true;
    const build = this.blockBuild.x;
    this.blocks.visible = build > 0.001;
    if (!this.blocks.visible) return moving;
    const scale = Math.min(this.blocksBox.w.x / 4.5, this.blocksBox.h.x / 3.9);
    this.blocks.position.set(this.blocksBox.x.x, this.blocksBox.y.x - 0.35 * scale, 0);
    this.blocks.scale.setScalar(scale);
    for (const { mesh, delay } of this.blockList) {
      const { wide, tall } = grown(clamp01((build - delay) / 0.42));
      mesh.visible = tall > 0.001;
      mesh.scale.set(wide, Math.max(tall, 0.001), wide);
    }
    return moving;
  }

  private updateExtra(dt: number): boolean {
    this.extraBuild.target = this.view.kind === "contact" && this.stackElement?.offsetWidth ? 1 : 0;
    const moving = this.go(this.extraBuild, this.buildStiffness(this.extraBuild), dt);
    const e = this.extraBuild.x;
    this.extra.visible = e > 0.001;
    if (!this.extra.visible) return moving;
    const bob = Math.sin(this.time * 1.8) * 0.09 * this.sway.x;
    this.extra.position.set(0.1, 4.75 - PIVOT + bob, 0);
    this.spin.localToWorld(this.extra.position);
    this.extra.position.y += (1 - e) * (this.height / PX);
    this.extra.quaternion.copy(this.spinQ).multiply(this.extraTurn);
    this.extra.scale.setScalar(this.stackBox.s.x);
    return moving;
  }

  private buildStiffness(build: Spring): number {
    const { build: entering, leave } = config.motion.stiffness;
    return build.target ? entering : leave;
  }

  private pick(x: number, y: number): LayerId | null {
    if (this.sink.x > 0.5 || !this.width) return null;
    this.pointer.set((x / this.width) * 2 - 1, 1 - (y / this.height) * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.targets.length = 0;
    for (const slab of this.slabs) {
      slab.proxy.updateMatrixWorld();
      this.targets.push(slab.proxy);
      if (slab.id === this.highlighted) {
        slab.mesh.updateMatrixWorld();
        this.targets.push(slab.mesh);
      }
    }
    this.hits.length = 0;
    this.raycaster.intersectObjects(this.targets, false, this.hits);
    return (this.hits[0]?.object.userData.id as LayerId) ?? null;
  }

  private setCursor(on: boolean): void {
    if (on === this.cursorOn) return;
    this.cursorOn = on;
    document.documentElement.style.cursor = on ? "pointer" : "";
  }

  private listen(): void {
    const { signal } = this.abort;
    const interactive = (target: EventTarget | null) => target instanceof Element && !!target.closest("a, button, dialog");
    const wake = () => this.wake();
    window.addEventListener("scroll", wake, { signal, passive: true, capture: true });
    window.addEventListener("resize", wake, { signal });
    document.addEventListener(
      "visibilitychange",
      () => {
        cancelAnimationFrame(this.frame);
        this.frame = this.last = 0;
        this.wake();
      },
      { signal },
    );
    this.renderer.domElement.addEventListener(
      "webglcontextlost",
      () => {
        if (!this.disposed) this.events.lost();
      },
      { signal },
    );

    window.addEventListener(
      "pointerdown",
      (e) => {
        if (this.view.kind !== "home" || e.button !== 0 || !e.isPrimary || interactive(e.target)) return;
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.yaw.x, at: e.timeStamp, moved: false };
        this.yaw.v = 0;
        if (e.pointerType === "touch") {
          e.target?.addEventListener(
            "touchend",
            (touch) => {
              if (this.swallowTap) touch.preventDefault();
              this.swallowTap = false;
            },
            { signal, once: true },
          );
        }
      },
      { signal },
    );

    window.addEventListener(
      "pointermove",
      (e) => {
        const shot = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-shot]") : null;
        for (const slab of this.slabs) slab.straight.target = shot?.dataset.shot === slab.id ? 1 : 0;
        if (e.pointerType === "mouse") {
          this.lean[0].target = (e.clientX / window.innerWidth) * 2 - 1;
          this.lean[1].target = (e.clientY / window.innerHeight) * 2 - 1;
        }
        const drag = this.drag;
        if (drag && drag.id === e.pointerId) {
          const dx = e.clientX - drag.x;
          if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.moved = true;
          if (drag.moved) {
            const next = drag.yaw + dx * 0.008;
            const seconds = Math.max((e.timeStamp - drag.at) / 1000, 0.008);
            this.yaw.v = this.reduced ? 0 : mix(this.yaw.v, (next - this.yaw.x) / seconds, 0.6);
            this.yaw.x = this.yaw.target = next;
            drag.at = e.timeStamp;
            window.getSelection()?.removeAllRanges();
          }
        } else if (this.view.kind === "home" && e.pointerType === "mouse") {
          const hit = interactive(e.target) ? null : this.pick(e.clientX, e.clientY);
          this.setCursor(!!hit);
          if (hit) this.events.highlight(hit);
        }
        this.wake();
      },
      { signal },
    );

    window.addEventListener(
      "pointerup",
      (e) => {
        const drag = this.drag;
        if (!drag || drag.id !== e.pointerId) return;
        this.drag = null;
        if (drag.moved) {
          if (e.timeStamp - drag.at > 80) this.yaw.v = 0;
        } else {
          const hit = this.pick(e.clientX, e.clientY);
          this.swallowTap = !!hit;
          if (hit && e.pointerType !== "mouse" && hit !== this.highlighted) this.events.highlight(hit);
          else if (hit) this.events.open(hit);
        }
        this.wake();
      },
      { signal },
    );

    window.addEventListener(
      "pointercancel",
      () => {
        this.drag = null;
        this.yaw.v = 0;
        this.wake();
      },
      { signal },
    );

    window.addEventListener(
      "wheel",
      (e) => {
        const scrolls = document.documentElement.scrollHeight > window.innerHeight + 1;
        if (this.view.kind !== "home" || scrolls || e.ctrlKey || document.querySelector("dialog[open]")) return;
        if (e.timeStamp - this.wheelAt > 200) this.wheelTotal = 0;
        this.wheelAt = e.timeStamp;
        this.wheelTotal += e.deltaMode ? e.deltaY * 40 : e.deltaY;
        if (Math.abs(this.wheelTotal) < 40 || e.timeStamp - this.steppedAt < 240) return;
        this.events.step(this.wheelTotal > 0 ? -1 : 1);
        this.wheelTotal = 0;
        this.steppedAt = e.timeStamp;
      },
      { signal, passive: true },
    );
  }
}
