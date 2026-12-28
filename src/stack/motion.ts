export interface Spring {
  x: number;
  v: number;
  target: number;
}

export interface Follower extends Spring {
  last: number;
}

export const MAX_STEP = 1 / 30;

export const spring = (x = 0): Spring => ({ x, v: 0, target: x });

export const follower = (x = 0): Follower => ({ x, v: 0, target: x, last: x });

export function step(s: Spring, stiffness: number, dt: number): boolean {
  const h = Math.min(dt, MAX_STEP);
  const d = s.x - s.target;
  const t = (s.v + stiffness * d) * h;
  const e = Math.exp(-stiffness * h);
  s.x = s.target + (d + t) * e;
  s.v = (s.v - stiffness * t) * e;
  if (Math.abs(s.x - s.target) < 1e-4 && Math.abs(s.v) < 1e-3) {
    jump(s, s.target);
    return false;
  }
  return true;
}

export function jump(s: Spring, x: number): void {
  s.x = x;
  s.v = 0;
  s.target = x;
}

export function follow(f: Follower, target: number, sameSource: boolean, stiffness: number, dt: number): boolean {
  if (sameSource) f.x += target - f.last;
  f.last = target;
  f.target = target;
  return step(f, stiffness, dt);
}

export function place(f: Follower, x: number): void {
  jump(f, x);
  f.last = x;
}

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

export const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};

export type Window = readonly [from: number, to: number];

export const within = (p: number, [from, to]: Window) => smooth((p - from) / (to - from));

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const PATH = {
  spine: [0, 0.22],
  slide: [0, 0.4],
  clear: [0.32, 0.55],
  hold: [0, 0.32],
  colour: [0, 0.45],
  lift: [0.32, 0.58],
  settle: [0.72, 1],
  move: [0.32, 1],
  turn: [0.34, 0.88],
  grow: [0.45, 1],
  picture: [0.55, 0.96],
} as const satisfies Record<string, Window>;

export const FLIGHT = { out: 4.6, front: 2.6 };

export function flight(p: number, hover: number, rest: number, end: number, docked = 1, front = FLIGHT.front) {
  const move = within(p, PATH.move);
  return {
    out: mix(hover, FLIGHT.out, within(p, PATH.slide)),
    z: mix(mix(rest, front, within(p, PATH.lift)), end, within(p, PATH.settle) * docked),
    move,
    turn: within(p, PATH.turn),
    grow: within(p, PATH.grow),
  };
}

export function grown(q: number) {
  return { wide: mix(0.6, 1, smooth(q * 3)), tall: smooth(q) };
}
