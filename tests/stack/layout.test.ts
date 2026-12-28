import { test } from "node:test";
import assert from "node:assert/strict";
import { LAYERS, ORDER } from "../../src/stack/layers.ts";
import {
  PX,
  FOV,
  cameraDistance,
  coverCrop,
  neighbour,
  nextOf,
  nineSlice,
  pathFor,
  spineInk,
  stepLayer,
  viewFor,
  worldX,
  worldY,
} from "../../src/stack/layout.ts";

test("page positions map to the scene, with the centre at zero and up as positive", () => {
  assert.deepEqual([0, 720, 1440].map((px) => worldX(px, 1440)), [-7.2, 0, 7.2]);
  assert.deepEqual([0, 450, 900].map((py) => worldY(py, 900)), [4.5, 0, -4.5]);
});

test("the camera shows exactly the window height at z = 0", () => {
  const visible = 2 * cameraDistance(900) * Math.tan((FOV / 2) * (Math.PI / 180));
  assert.ok(Math.abs(visible * PX - 900) < 1e-9);
});

test("nine-slice keeps corners and hits the exact size", () => {
  const base = [2, 0, 2, 1.4, 0.3, 2, -2, 0, -1.4, -1.4, 0.3, -2];
  const out = base.slice();
  nineSlice(base, out, [0, 2], [2, 2], [4, 3], 1);
  assert.equal(Math.max(...[out[0], out[3], out[6], out[9]]), 4);
  assert.equal(Math.min(...[out[0], out[3], out[6], out[9]]), -4);
  assert.equal(Math.max(...[out[2], out[5], out[8], out[11]]), 3);
  assert.ok(Math.abs(out[0] - out[3] - (base[0] - base[3])) < 1e-9);
  assert.ok(Math.abs(out[5] - out[2] - (base[5] - base[2])) < 1e-9);
  assert.equal(out[4], 0.3);
});

test("nine-slice scales the corner and never crosses the middle", () => {
  const out = [0, 0, 0];
  nineSlice([1.4, 0, -1.4], out, [0, 2], [2, 2], [4, 3], 0.5);
  assert.ok(Math.abs(out[0] - 3.7) < 1e-9);
  assert.ok(Math.abs(out[2] + 2.7) < 1e-9);
  nineSlice([1.4, 0, -1.4], out, [0, 2], [2, 2], [0.1, 0.1], 1);
  assert.equal(out[0], 0);
});

test("cover crop matches the box without leaving the crop", () => {
  for (const box of [0.8, 1.78, 3]) {
    const crop = [0.1, 0.1, 0.9, 0.9] as const;
    const [u0, v0, u1, v1] = coverCrop(crop, 1.7, box);
    assert.ok(Math.abs(((u1 - u0) / (v1 - v0)) * 1.7 - box) < 1e-9);
    assert.ok(u0 >= crop[0] - 1e-9 && u1 <= crop[2] + 1e-9 && v0 >= crop[1] - 1e-9 && v1 <= crop[3] + 1e-9);
  }
});

test("every layer has a route and unknown paths have none", () => {
  for (const id of ORDER) assert.deepEqual(viewFor(pathFor(id)), { kind: LAYERS[id].kind, id });
  assert.deepEqual(viewFor("/"), { kind: "home" });
  assert.deepEqual(viewFor("/about/"), { kind: "about" });
  assert.deepEqual(viewFor("/projects"), { kind: "projects" });
  assert.deepEqual(viewFor("/contact"), { kind: "contact" });
  assert.equal(viewFor("/nope"), null);
  assert.equal(viewFor("/harkx/more"), null);
});

test("next never dead-ends", () => {
  for (const id of ORDER) assert.ok(viewFor(nextOf(id).path));
  assert.deepEqual(
    ["harkx", "browserstack", "sigmoid"].map((id) => nextOf(id as "harkx").name),
    ["BrowserStack", "Sigmoid", "Projects"],
  );
  let id = "road-clash" as const;
  const walk: string[] = [];
  for (let next = nextOf(id); next.path !== "/about" && walk.length < 20; next = nextOf(id)) {
    walk.push(next.name);
    id = next.path.slice(1) as typeof id;
  }
  assert.equal(walk.length, 5);
});

test("neighbours wrap around and cover every layer", () => {
  const seen = new Set<string>();
  let id = ORDER[0];
  for (let i = 0; i < ORDER.length; i++) {
    seen.add(id);
    assert.equal(neighbour(neighbour(id, 1), -1), id);
    id = neighbour(id, 1);
  }
  assert.equal(seen.size, ORDER.length);
});

test("stepping through the stack stops at both ends", () => {
  assert.equal(stepLayer("sigmoid", -1), "sigmoid");
  assert.equal(stepLayer("road-clash", 1), "road-clash");
  assert.equal(stepLayer("harkx", 1), "genesis");
});

test("spine text is light on dark accents and uses the accent text on bright ones", () => {
  assert.equal(spineInk("#e8502f", "#240b04"), "#fff1ea");
  assert.equal(spineInk("#f0ae1e", "#2a1d02"), "#2a1d02");
});
