import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "../lib/router";
import { LAYERS, type LayerId } from "./layers";
import { neighbour, pathFor, stepLayer, viewFor, type View } from "./layout";
import type { StackScene } from "./scene";
import { createTheme, cssVars, type Theme } from "./theme";
import type { ModeName } from "./config";
import { About, Contact, Go, Home, Projects, Sheet, Show } from "./views";
import "./stack.css";

const NAME = "Aniket Charjan";
const REDUCED = "(prefers-reduced-motion: reduce)";

const NAV = [
  { to: "/harkx", text: "Work", section: "work" },
  { to: "/projects", text: "Projects", section: "projects" },
  { to: "/about", text: "About", section: "about" },
  { to: "/contact", text: "Contact", section: "contact" },
];

const SECTION = { home: "", job: "work", project: "projects", projects: "projects", about: "about", contact: "contact" };

const titleFor = (view: View) => {
  if (view.kind === "home") return `${NAME}, software engineer`;
  const page = "id" in view ? LAYERS[view.id].name : view.kind[0].toUpperCase() + view.kind.slice(1);
  return `${page} | ${NAME}`;
};

function applyMode(mode: ModeName) {
  const root = document.documentElement;
  const vars = cssVars(mode);
  root.dataset.stack = "";
  root.dataset.mode = mode;
  Object.entries(vars).forEach(([name, value]) => root.style.setProperty(name, value));
  document.querySelectorAll("meta[data-theme-color]").forEach((meta) => meta.setAttribute("content", vars["--sky-top"]));
}

export default function StackApp() {
  const { path, navigate } = useRouter();
  const view = useMemo(() => viewFor(path), [path]);
  const shown: View = view ?? { kind: "home" };
  const [highlighted, setHighlighted] = useState<LayerId>("harkx");
  const [gl, setGl] = useState<"loading" | "on" | "off">("loading");
  const [mode, setMode] = useState<ModeName>("light");

  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const scene = useRef<StackScene | null>(null);
  const theme = useRef<Theme | null>(null);
  const previous = useRef(path);
  const first = useRef(path);
  const moved = useRef(false);
  moved.current ||= path !== first.current;
  const go = useRef(navigate);
  go.current = navigate;

  useEffect(() => {
    if (!view) navigate("/", { replace: true });
  }, [view, navigate]);

  useLayoutEffect(() => {
    theme.current = createTheme(window.localStorage, window.matchMedia("(prefers-color-scheme: dark)"), (next) => {
      applyMode(next);
      setMode(next);
    });
    const frame = requestAnimationFrame(() => document.documentElement.classList.add("themed"));
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      cancelAnimationFrame(frame);
      history.scrollRestoration = restoration;
      theme.current?.dispose();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let created: StackScene | null = null;
    const fail = () => !cancelled && setGl("off");
    import("./scene")
      .then(async ({ StackScene }) => {
        if (cancelled) return;
        created = new StackScene(host.current!, {
          highlight: setHighlighted,
          open: (id) => {
            setHighlighted(id);
            go.current(pathFor(id));
          },
          step: (direction) => setHighlighted((id) => stepLayer(id, direction)),
          lost: fail,
        });
        await created.ready;
        if (cancelled) return;
        scene.current = created;
        setGl("on");
      })
      .catch(fail);
    return () => {
      cancelled = true;
      scene.current = null;
      created?.dispose();
    };
  }, []);

  useEffect(() => {
    if (gl !== "off") return;
    scene.current?.dispose();
    scene.current = null;
  }, [gl]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 900px)");
    const close = () => desktop.matches && menu.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  useEffect(() => {
    const query = window.matchMedia(REDUCED);
    const update = () => scene.current?.setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [gl]);

  useLayoutEffect(() => {
    scene.current?.setMode(mode);
  }, [gl, mode]);

  useLayoutEffect(() => {
    scene.current?.setHighlight(highlighted);
  }, [gl, highlighted]);

  useLayoutEffect(() => {
    if (!view) return;
    document.title = titleFor(view);
    if ("id" in view) setHighlighted(view.id);
    if (previous.current !== path) {
      previous.current = path;
      window.scrollTo(0, 0);
      root.current?.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
    }
    scene.current?.setReduced(window.matchMedia(REDUCED).matches);
    scene.current?.setView(view, root.current!);
  }, [gl, path, view]);

  const step = useCallback(
    (direction: 1 | -1) => {
      const next = stepLayer(highlighted, direction);
      setHighlighted(next);
      if (document.activeElement?.closest("[data-layers]")) {
        root.current?.querySelector<HTMLElement>(`[data-layers] [data-id="${next}"]`)?.focus();
      }
    },
    [highlighted],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || menu.current?.open || !view) return;
      if (e.key === "Escape" && view.kind !== "home") navigate("/");
      else if (view.kind === "home" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        step(e.key === "ArrowUp" ? 1 : -1);
      } else if ("id" in view && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        navigate(pathFor(neighbour(view.id, e.key === "ArrowRight" ? 1 : -1)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, navigate, step]);

  const links = NAV.map((item) => (
    <Go key={item.to} to={item.to} aria-current={SECTION[shown.kind] === item.section ? "page" : undefined} onClick={() => menu.current?.close()}>
      {item.text}
    </Go>
  ));

  return (
    <div className="stack" ref={root} data-gl={gl} data-view={shown.kind} data-moved={moved.current || undefined}>
      <a
        className="skip"
        href="#stack-main"
        onClick={(e) => {
          e.preventDefault();
          root.current?.querySelector<HTMLElement>("main h1")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="sky" aria-hidden="true" />
      <div className="stage" ref={host} aria-hidden="true" />
      <header className="top">
        <Go className="name" to="/">
          {NAME}
        </Go>
        <nav aria-label="Main">{links}</nav>
        <button
          type="button"
          className="mode"
          aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          onClick={() => theme.current?.toggle()}
        >
          <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800" />
          </svg>
          <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />
          </svg>
        </button>
        <button type="button" className="menu-button" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          Menu
        </button>
      </header>
      <dialog className="menu" ref={menu} aria-label="Menu">
        <button type="button" className="menu-close" onClick={() => menu.current?.close()}>
          Close
        </button>
        <nav aria-label="Menu">
          <Go to="/" aria-current={shown.kind === "home" ? "page" : undefined} onClick={() => menu.current?.close()}>
            Home
          </Go>
          {links}
        </nav>
      </dialog>
      <main id="stack-main" key={path}>
        {shown.kind === "home" && <Home highlighted={highlighted} onHighlight={setHighlighted} />}
        {shown.kind === "job" && <Sheet id={shown.id} />}
        {shown.kind === "project" && (LAYERS[shown.id].shot ? <Show id={shown.id} /> : <Sheet id={shown.id} />)}
        {shown.kind === "projects" && <Projects />}
        {shown.kind === "about" && <About />}
        {shown.kind === "contact" && <Contact />}
      </main>
    </div>
  );
}
