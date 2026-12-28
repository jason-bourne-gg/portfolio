import { test } from "node:test";
import assert from "node:assert/strict";
import { FLIGHT, PATH, flight, follow, follower, grown, place, spring, step, jump, within, smooth } from "../../src/stack/motion.ts";

const toward = (target: number) => Object.assign(spring(0), { target });

test("one 1/30 step matches two 1/60 steps", () => {
  const a = toward(1);
  const b = toward(1);
  a.v = b.v = 0.7;
  step(a, 9, 1 / 30);
  step(b, 9, 1 / 60);
  step(b, 9, 1 / 60);
  assert.ok(Math.abs(a.x - b.x) < 1e-12);
  assert.ok(Math.abs(a.v - b.v) < 1e-12);
});

test("a long frame is clamped to 1/30", () => {
  const a = toward(1);
  const b = toward(1);
  step(a, 9, 2);
  step(b, 9, 1 / 30);
  assert.equal(a.x, b.x);
});

test("never overshoots from rest and settles exactly", () => {
  const s = toward(1);
  let previous = 0;
  let frames = 0;
  while (step(s, 6, 1 / 60)) {
    assert.ok(s.x >= previous && s.x <= 1);
    previous = s.x;
    assert.ok(++frames < 600);
  }
  assert.equal(s.x, 1);
  assert.equal(s.v, 0);
});

test("keeps its speed when the target changes", () => {
  const s = toward(1);
  for (let i = 0; i < 12; i++) step(s, 6, 1 / 60);
  const { x, v } = s;
  s.target = 0;
  step(s, 6, 1e-6);
  assert.ok(v > 0);
  assert.ok(Math.abs(s.v - v) < 1e-3);
  assert.ok(Math.abs(s.x - x) < 1e-5);
});

test("jump stops dead on the new value", () => {
  const s = toward(1);
  step(s, 6, 1 / 60);
  jump(s, 3);
  assert.deepEqual(s, { x: 3, v: 0, target: 3 });
});

test("a follower moves with its own source and springs to a new one", () => {
  const f = follower();
  place(f, 10);
  follow(f, 14, true, 6, 1 / 60);
  assert.equal(f.x, 14);
  follow(f, 20, false, 6, 1 / 60);
  assert.ok(f.x > 14 && f.x < 15);
});

test("blend windows run from 0 to 1 without jumps", () => {
  for (const [name, window] of Object.entries(PATH)) {
    assert.equal(within(0, window), 0, name);
    assert.equal(within(1, window), 1, name);
    let previous = 0;
    for (let i = 1; i <= 1000; i++) {
      const value = within(i / 1000, window);
      assert.ok(value >= previous, name);
      assert.ok(value - previous < 0.02, name);
      previous = value;
    }
  }
});

const frames = Array.from({ length: 1001 }, (_, i) => flight(i / 1000, 1, 1.3, -0.4));

test("the flight starts in the stack and ends exactly on the panel", () => {
  assert.deepEqual(frames[0], { out: 1, z: 1.3, move: 0, turn: 0, grow: 0 });
  const { z, ...last } = frames[1000];
  assert.deepEqual(last, { out: FLIGHT.out, move: 1, turn: 1, grow: 1 });
  assert.ok(Math.abs(z + 0.4) < 1e-12);
});

test("the flight never steps backwards or jumps", () => {
  for (const key of ["out", "move", "turn", "grow"] as const) {
    for (let i = 1; i < frames.length; i++) {
      assert.ok(frames[i][key] >= frames[i - 1][key], key);
      assert.ok(frames[i][key] - frames[i - 1][key] < 0.02, key);
    }
  }
  for (let i = 1; i < frames.length; i++) assert.ok(Math.abs(frames[i].z - frames[i - 1].z) < 0.03);
});

test("a closing slab comes forward while still on the panel", () => {
  assert.equal(flight(1, 1, 1.3, -0.4, 0).z, FLIGHT.front);
});

test("the slab is out of the stack before it turns, moves or grows", () => {
  for (const f of frames) if (f.turn > 0 || f.move > 0 || f.grow > 0) assert.ok((f.out - 1) / (FLIGHT.out - 1) > 0.9);
});

test("the slab stays in front of the stack until late in the move", () => {
  for (let i = 580; i <= 720; i++) assert.equal(frames[i].z, FLIGHT.front);
  assert.ok(frames[720].move > 0.6);
});

test("a growing block is wide early and tall late", () => {
  assert.deepEqual(grown(0), { wide: 0.6, tall: 0 });
  assert.deepEqual(grown(1), { wide: 1, tall: 1 });
  assert.equal(grown(1 / 3).wide, 1);
  assert.ok(grown(1 / 3).tall < 0.25);
});

test("smooth clamps outside its range", () => {
  assert.equal(smooth(-1), 0);
  assert.equal(smooth(2), 1);
  assert.equal(smooth(0.5), 0.5);
});
