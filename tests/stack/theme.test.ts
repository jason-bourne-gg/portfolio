import { test } from "node:test";
import assert from "node:assert/strict";
import { MODE_KEY, createTheme, cssVars, resolveMode, type Store } from "../../src/stack/theme.ts";

const fakeStore = (initial?: string) => {
  const data = new Map<string, string>(initial ? [[MODE_KEY, initial]] : []);
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

const fakeMedia = (matches = false) => {
  const listeners = new Set<() => void>();
  return {
    matches,
    listeners,
    addEventListener: (_: "change", l: () => void) => void listeners.add(l),
    removeEventListener: (_: "change", l: () => void) => void listeners.delete(l),
    flip() {
      this.matches = !this.matches;
      listeners.forEach((l) => l());
    },
  };
};

test("follows the system until a choice is made", () => {
  const media = fakeMedia(true);
  const seen: string[] = [];
  const theme = createTheme(fakeStore(), media, (m) => seen.push(m));
  media.flip();
  assert.deepEqual(seen, ["dark", "light"]);
  assert.equal(theme.mode(), "light");
  theme.dispose();
  assert.equal(media.listeners.size, 0);
});

test("a chosen mode is stored and then wins over the system", () => {
  const store = fakeStore();
  const media = fakeMedia(false);
  const theme = createTheme(store, media, () => {});
  theme.toggle();
  assert.equal(theme.mode(), "dark");
  assert.equal(store.data.get(MODE_KEY), "dark");
  media.flip();
  media.flip();
  assert.equal(theme.mode(), "dark");
  theme.toggle();
  assert.equal(store.data.get(MODE_KEY), "light");
});

test("a stored mode is used on the next visit, junk is ignored", () => {
  assert.equal(createTheme(fakeStore("dark"), fakeMedia(false), () => {}).mode(), "dark");
  assert.equal(createTheme(fakeStore("purple"), fakeMedia(false), () => {}).mode(), "light");
});

test("still switches when storage is blocked", () => {
  const blocked: Store = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  const theme = createTheme(blocked, fakeMedia(false), () => {});
  theme.toggle();
  assert.equal(theme.mode(), "dark");
});

test("resolves each choice", () => {
  assert.equal(resolveMode("system", true), "dark");
  assert.equal(resolveMode("system", false), "light");
  assert.equal(resolveMode("light", true), "light");
});

test("css variables come from the config", () => {
  assert.equal(cssVars("dark")["--ink"], "#e6edf0");
  assert.equal(cssVars("light")["--sky-top"], "#b9c7cf");
});
