import { contact, featured, alsoBuilt } from "../site/content.ts";

export type LayerId =
  | "sigmoid"
  | "youtube-alerting"
  | "web-clipper"
  | "resume-mcp"
  | "browserstack"
  | "harkx"
  | "genesis"
  | "directdrop"
  | "road-clash";

export interface Link {
  text: string;
  href: string;
}

export interface Shot {
  src: string;
  alt: string;
  size: readonly [number, number];
  crop: readonly [number, number, number, number];
  tilt: number;
  turn: number;
  pageTilt: number;
  pageTurn: number;
}

export interface Card {
  lead: string;
  wide?: string;
  rest: string;
  link: Link;
}

export interface Layer {
  name: string;
  kind: "job" | "project";
  blurb: string;
  meta?: readonly [role: string, dates: string];
  body: string[];
  stat?: { value: string; label: string }[];
  note?: string;
  built?: string;
  links: Link[];
  shot?: Shot;
  card?: Card;
}

export const resumeUrl: string | null = "/aniket-charjan-resume.pdf";

export const ORDER: LayerId[] = [
  "sigmoid",
  "youtube-alerting",
  "web-clipper",
  "resume-mcp",
  "browserstack",
  "harkx",
  "genesis",
  "directdrop",
  "road-clash",
];

const project = (name: string) => [...featured, ...alsoBuilt].find((p) => p.name === name)!;

const genesis = project("Genesis");
const roadClash = project("Road Clash");
const directDrop = project("DirectDrop");

export const profiles = contact;

export const LAYERS: Record<LayerId, Layer> = {
  harkx: {
    name: "HarkX",
    kind: "job",
    blurb: "The data and AI agents behind an AI\u00a0SOC, since September\u00a02026.",
    meta: ["Senior Member of Technical Staff", "September 2026 to now"],
    body: [
      "I build the security data lake behind an AI SOC, where billions of events have to stay quick to search.",
      "I'm also working on autonomous threat exposure management (CTEM), designed to judge the real risk a threat poses to an organization and respond to it.",
    ],
    stat: [{ value: "900+", label: "detection rules added across cloud, identity, endpoint, SaaS and network sources" }],
    links: [],
  },
  browserstack: {
    name: "BrowserStack",
    kind: "job",
    blurb: "An AI agent that writes and runs end-to-end tests, February 2025 to September 2026.",
    meta: ["Software Engineer, AI Products", "February 2025 to September 2026"],
    body: [
      "I built an AI agent that writes and runs end-to-end tests for Salesforce apps, then rebuilt how it uses models so it answers faster and costs less.",
      "I also helped redesign Low-Code Automation around AI agents and reach alpha within a month.",
    ],
    stat: [
      { value: "90%", label: "lower response time" },
      { value: "80%", label: "lower cost per session" },
    ],
    links: [],
  },
  sigmoid: {
    name: "Sigmoid",
    kind: "job",
    blurb: "Budgeting and marketing backends, July 2022 to February 2025.",
    meta: ["Backend Engineer", "July 2022 to February 2025"],
    body: [
      "I worked on the tool that replaced a global beverage company's yearly budgeting process. It shares each budget across about 70 tiers, for teams in 22 countries.",
      "Before that, I built the backend of a marketing tool for Amazon Ads.",
    ],
    stat: [{ value: "370%", label: "more revenue from the products it advertised" }],
    links: [],
  },
  "road-clash": {
    name: "Road Clash",
    kind: "project",
    blurb: "A combat racing game in the browser. Race the AI, or your friends with no server in between.",
    body: [
      "A motorbike racing game with fists, in the spirit of Road Rash. It runs entirely in the browser.",
      "Open a room and your friends' browsers connect straight to each other, so there's no server and no sign-up.",
      "Every computer builds the same track, and the game predicts your moves so steering never feels late.",
    ],
    built: "Built with TypeScript, Canvas and WebRTC",
    links: [
      { text: "Play it", href: roadClash.live! },
      { text: "See the code", href: roadClash.repo! },
    ],
    shot: {
      src: roadClash.image!,
      alt: "Road Clash: a rider on a highway at dusk, with the lap timer above",
      size: [1200, 703],
      crop: [88 / 1200, 65 / 703, 1112 / 1200, 637 / 703],
      tilt: 0.34,
      turn: 0.2,
      pageTilt: 0.24,
      pageTurn: 0.2,
    },
    card: {
      lead: "",
      wide: "A combat racing game in the browser. ",
      rest: "Race the AI, or your friends with no server in between.",
      link: { text: "Play it", href: roadClash.live! },
    },
  },
  genesis: {
    name: "Genesis",
    kind: "project",
    blurb: "Describe an internal tool in a chat box and watch it get built.",
    body: [
      "Describe an internal tool in a chat box and watch it get built, with a live preview beside the code.",
      "The code it writes is treated as untrusted from start to finish, so the preview runs in a sandbox and every call back is checked on the server.",
    ],
    note: "Building is switched off in the live demo. Sign-in and the preview still work.",
    links: [
      { text: "See it", href: genesis.live! },
      { text: "See the code", href: genesis.repo! },
    ],
    shot: {
      src: genesis.image!,
      alt: "Genesis: a code editor beside a live preview of a contact dashboard",
      size: [1400, 719],
      crop: [0.27, 0, 1, 0.84],
      tilt: 0.3,
      turn: -0.1,
      pageTilt: 0.22,
      pageTurn: 0.16,
    },
    card: {
      lead: "Describe an internal tool ",
      wide: "in a chat box ",
      rest: "and watch it get built.",
      link: { text: "See it", href: genesis.live! },
    },
  },
  directdrop: {
    name: "DirectDrop",
    kind: "project",
    blurb: "Send a file straight to someone else's browser, with no upload.",
    body: [
      "Send a file straight to someone else's browser. Pick it, share the link, and it goes directly to them.",
      "Nothing is uploaded, so the file never touches a server.",
    ],
    links: [
      { text: "Try it", href: directDrop.live! },
      { text: "See the code", href: directDrop.repo! },
    ],
    shot: {
      src: directDrop.image!,
      alt: "DirectDrop: a box to choose a file or drop it in",
      size: [1280, 760],
      crop: [0.27, 0.19, 0.73, 0.79],
      tilt: 0.3,
      turn: -0.2,
      pageTilt: 0.22,
      pageTurn: 0.18,
    },
    card: {
      lead: "",
      rest: "Send a file straight to someone else's browser, with no upload.",
      link: { text: "Try it", href: directDrop.live! },
    },
  },
  "resume-mcp": {
    name: "Resume MCP Server",
    kind: "project",
    blurb: "Ask an AI assistant about my background and get answers from sourced data.",
    body: [
      "Ask an AI assistant about my background and it answers from sourced data, not a guess. It's an MCP server with 11 tools, 3 resources and 2 prompts.",
    ],
    built: "Built with TypeScript, MCP and Node.js",
    links: [{ text: "See the code", href: project("Resume MCP Server").repo! }],
  },
  "web-clipper": {
    name: "Web Clipper",
    kind: "project",
    blurb: "One click turns any page into clean Markdown or JSON.",
    body: [
      "One click turns any page into clean Markdown or JSON. It strips the menus and ads, and keeps the tables. I built it for feeding pages to AI agents.",
    ],
    built: "Built with JavaScript as a Chrome extension",
    links: [{ text: "See the code", href: project("Web Clipper").repo! }],
  },
  "youtube-alerting": {
    name: "YouTube alerting",
    kind: "project",
    blurb: "Watches YouTube playlist numbers and sends a Telegram alert when they change.",
    body: [
      "It watches the numbers on YouTube playlists as a live stream and sends an alert to Telegram when they change.",
    ],
    built: "Built with Python, Kafka and Avro",
    links: [],
  },
};
