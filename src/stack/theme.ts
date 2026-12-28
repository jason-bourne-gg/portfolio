import { config, type ModeChoice, type ModeName } from "./config.ts";

export const MODE_KEY = "stack-mode";

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Media {
  matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

export interface Theme {
  mode(): ModeName;
  toggle(): void;
  dispose(): void;
}

export function resolveMode(choice: ModeChoice, prefersDark: boolean): ModeName {
  if (choice === "system") return prefersDark ? "dark" : "light";
  return choice;
}

function read(store: Store): ModeChoice | null {
  try {
    const value = store.getItem(MODE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function createTheme(
  store: Store,
  prefersDark: Media,
  apply: (mode: ModeName) => void,
  fallback: ModeChoice = config.defaultMode,
): Theme {
  let choice: ModeChoice = read(store) ?? fallback;
  const mode = () => resolveMode(choice, prefersDark.matches);
  const update = () => apply(mode());
  prefersDark.addEventListener("change", update);
  update();
  return {
    mode,
    toggle() {
      choice = mode() === "dark" ? "light" : "dark";
      try {
        store.setItem(MODE_KEY, choice);
      } catch {}
      update();
    },
    dispose: () => prefersDark.removeEventListener("change", update),
  };
}

export const cssVars = (mode: ModeName): Record<string, string> => {
  const look = config.modes[mode];
  return {
    "--sky-top": look.skyTop,
    "--sky-bottom": look.skyBottom,
    "--ink": look.ink,
    "--soft": look.soft,
    "--headline": look.headline,
  };
};
