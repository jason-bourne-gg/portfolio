import { StrictMode, Suspense, lazy, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, useRouter } from "./lib/router";

/**
 * The stack owns the site. The earlier versions stay reachable behind /classic,
 * /beta and /trace, and every version is loaded on demand so none of them can
 * drag in another's stylesheet or bundle.
 */
const StackApp = lazy(() => import("./stack/StackApp"));
const ClassicApp = lazy(() => import("./App"));
const V2App = lazy(() => import("./v2/V2App"));
const TraceApp = lazy(() => import("./v2/TraceApp"));
const BetaApp = lazy(() => import("./site/App"));

const OLD_FONTS =
  "https://fonts.googleapis.com/css2?family=Oxanium:wght@400;600;700;800&family=Saira:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap";

function oldVersion(path: string) {
  if (path === "/beta" || path === "/beta/world") return <BetaApp />;
  if (path === "/beta/v2") return <V2App />;
  if (path === "/trace" || path.startsWith("/span/")) return <TraceApp />;
  if (path === "/classic") return <ClassicApp />;
  return null;
}

function Routes() {
  const { path } = useRouter();
  const old = oldVersion(path);
  const isOld = old !== null;

  useEffect(() => {
    if (!isOld) return;
    delete document.documentElement.dataset.stack;
    if (document.querySelector(`link[href="${OLD_FONTS}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = OLD_FONTS;
    document.head.appendChild(link);
  }, [isOld]);

  return (
    <Suspense fallback={isOld ? <div style={{ position: "fixed", inset: 0, background: "#0b0c0f" }} /> : null}>
      {old ?? <StackApp />}
    </Suspense>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider>
      <Routes />
    </RouterProvider>
  </StrictMode>
);
