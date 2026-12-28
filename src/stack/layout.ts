import { LAYERS, ORDER, type LayerId } from "./layers.ts";

export const PX = 100;
export const FOV = 24;

export const cameraDistance = (height: number) => height / PX / (2 * Math.tan((FOV / 2) * (Math.PI / 180)));

export const worldX = (px: number, width: number) => (px - width / 2) / PX;
export const worldY = (py: number, height: number) => (height / 2 - py) / PX;

export function nineSlice(
  base: ArrayLike<number>,
  out: { [index: number]: number },
  axes: readonly [number, number],
  from: readonly [number, number],
  to: readonly [number, number],
  cornerScale: number,
): void {
  for (let i = 0; i < base.length; i += 3) {
    for (let a = 0; a < 2; a++) {
      const k = i + axes[a];
      const value = base[k];
      const reach = Math.max(to[a] - (from[a] - Math.abs(value)) * cornerScale, 0);
      out[k] = Math.sign(value) * reach;
    }
  }
}

export function coverCrop(
  crop: readonly [number, number, number, number],
  imageAspect: number,
  boxAspect: number,
): [number, number, number, number] {
  const [u0, v0, u1, v1] = crop;
  const cropAspect = ((u1 - u0) / (v1 - v0)) * imageAspect;
  if (cropAspect > boxAspect) {
    const half = ((u1 - u0) * (boxAspect / cropAspect)) / 2;
    const mid = (u0 + u1) / 2;
    return [mid - half, v0, mid + half, v1];
  }
  const half = ((v1 - v0) * (cropAspect / boxAspect)) / 2;
  const mid = (v0 + v1) / 2;
  return [u0, mid - half, u1, mid + half];
}

const channel = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) / 255) + 0.7152 * channel(((n >> 8) & 255) / 255) + 0.0722 * channel((n & 255) / 255);
}

export const spineInk = (fill: string, text: string) => (luminance(fill) < 0.3 ? "#fff1ea" : text);

export type View =
  | { kind: "home" }
  | { kind: "job"; id: LayerId }
  | { kind: "project"; id: LayerId }
  | { kind: "projects" }
  | { kind: "about" }
  | { kind: "contact" };

export const pathFor = (id: LayerId) => `/${id}`;

export function viewFor(path: string): View | null {
  const slug = path.replace(/^\/|\/$/g, "");
  if (slug === "") return { kind: "home" };
  if (slug === "projects" || slug === "about" || slug === "contact") return { kind: slug };
  if (!ORDER.includes(slug as LayerId)) return null;
  const id = slug as LayerId;
  return { kind: LAYERS[id].kind, id };
}

export interface Destination {
  path: string;
  name: string;
}

const to = (id: LayerId): Destination => ({ path: pathFor(id), name: LAYERS[id].name });
const PROJECTS: Destination = { path: "/projects", name: "Projects" };
const ABOUT: Destination = { path: "/about", name: "About" };

const NEXT: Record<LayerId, Destination> = {
  harkx: to("browserstack"),
  browserstack: to("sigmoid"),
  sigmoid: PROJECTS,
  "road-clash": to("genesis"),
  genesis: to("directdrop"),
  directdrop: to("resume-mcp"),
  "resume-mcp": to("web-clipper"),
  "web-clipper": to("youtube-alerting"),
  "youtube-alerting": ABOUT,
};

export const nextOf = (id: LayerId): Destination => NEXT[id];

const RING: LayerId[] = [
  "harkx",
  "browserstack",
  "sigmoid",
  "road-clash",
  "genesis",
  "directdrop",
  "resume-mcp",
  "web-clipper",
  "youtube-alerting",
];

export function neighbour(id: LayerId, direction: 1 | -1): LayerId {
  return RING[(RING.indexOf(id) + direction + RING.length) % RING.length];
}

export function stepLayer(id: LayerId, direction: 1 | -1): LayerId {
  const i = ORDER.indexOf(id) + direction;
  return ORDER[Math.min(Math.max(i, 0), ORDER.length - 1)];
}
