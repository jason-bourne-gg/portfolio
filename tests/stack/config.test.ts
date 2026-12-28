import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { config } from "../../src/stack/config.ts";
import { LAYERS, ORDER, resumeUrl } from "../../src/stack/layers.ts";
import { luminance } from "../../src/stack/layout.ts";

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("both modes have the same keys", () => {
  assert.deepEqual(Object.keys(config.modes.light), Object.keys(config.modes.dark));
});

test("every layer has an accent with readable text, a name and copy", () => {
  assert.equal(new Set(ORDER).size, Object.keys(LAYERS).length);
  for (const id of ORDER) {
    const accent = config.accents[id];
    assert.ok(accent, id);
    assert.ok(contrast(accent.fill, accent.text) >= 4.5, id);
    assert.ok(LAYERS[id].name, id);
    assert.ok(LAYERS[id].blurb, id);
    assert.ok(LAYERS[id].body.length, id);
  }
});

test("ink reads on both sky colours", () => {
  for (const look of Object.values(config.modes)) {
    for (const sky of [look.skyTop, look.skyBottom]) {
      assert.ok(contrast(look.ink, sky) >= 4.5);
      assert.ok(contrast(look.soft, sky) >= 4.5);
    }
  }
});

test("visible copy has no em dashes", () => {
  assert.ok(!JSON.stringify(LAYERS).includes("\u2014"));
});

test("the resume link points at a file that exists", () => {
  assert.equal(resumeUrl, "/aniket-charjan-resume.pdf");
  assert.ok(existsSync(new URL(`../../public${resumeUrl}`, import.meta.url)));
});
