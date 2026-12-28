export type ModeName = "light" | "dark";
export type ModeChoice = ModeName | "system";

export interface ModeLook {
  skyTop: string;
  skyBottom: string;
  ink: string;
  soft: string;
  headline: string;
  layer: string;
  spine: string;
  shadow: number;
  sun: number;
  fill: number;
  exposure: number;
}

export interface Accent {
  fill: string;
  text: string;
}

export interface StackConfig {
  defaultMode: ModeChoice;
  modes: Record<ModeName, ModeLook>;
  accents: Record<string, Accent>;
  motion: {
    stiffness: {
      hover: number;
      open: number;
      stack: number;
      group: number;
      tilt: number;
      theme: number;
      idle: number;
      build: number;
      leave: number;
    };
    introStagger: number;
    swayDegrees: number;
    swaySeconds: number;
    parallaxDegrees: number;
    dragInertia: number;
  };
  stage: { maxPixelRatio: number; shadowSize: number };
}

export const config: StackConfig = {
  defaultMode: "system",
  modes: {
    light: {
      skyTop: "#b9c7cf",
      skyBottom: "#dde4e6",
      ink: "#17252c",
      soft: "#3f515a",
      headline: "#ffffff",
      layer: "#f1f3f2",
      spine: "#5d6d76",
      shadow: 0.13,
      sun: 3.1,
      fill: 1.7,
      exposure: 1.08,
    },
    dark: {
      skyTop: "#0f161b",
      skyBottom: "#1d282f",
      ink: "#e6edf0",
      soft: "#a5b3ba",
      headline: "#dfe8ec",
      layer: "#4a5860",
      spine: "#cfdadf",
      shadow: 0.34,
      sun: 2.6,
      fill: 1.4,
      exposure: 1.02,
    },
  },
  accents: {
    sigmoid: { fill: "#f0ae1e", text: "#2a1d02" },
    "youtube-alerting": { fill: "#a61f1a", text: "#ffffff" },
    "web-clipper": { fill: "#8bbf3a", text: "#162402" },
    "resume-mcp": { fill: "#1f4fae", text: "#ffffff" },
    browserstack: { fill: "#0e5c4b", text: "#f2fffa" },
    harkx: { fill: "#e8502f", text: "#240b04" },
    genesis: { fill: "#6a4bd8", text: "#ffffff" },
    directdrop: { fill: "#2fd6b0", text: "#04241c" },
    "road-clash": { fill: "#c92f6b", text: "#ffffff" },
  },
  motion: {
    stiffness: { hover: 12, open: 6, stack: 9, group: 6, tilt: 5, theme: 12, idle: 3, build: 4.2, leave: 12 },
    introStagger: 0.07,
    swayDegrees: 4,
    swaySeconds: 11,
    parallaxDegrees: 3,
    dragInertia: 0.4,
  },
  stage: { maxPixelRatio: 2, shadowSize: 2048 },
};
