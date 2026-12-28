import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { config } from "./src/stack/config.ts";
import { MODE_KEY } from "./src/stack/theme.ts";

function stackHead(): Plugin {
  const { light, dark } = config.modes;
  const script = `if(!/^\\/(classic|beta|trace|span)(\\/|$)/.test(location.pathname)){var m=null;try{m=localStorage.getItem("${MODE_KEY}")}catch(e){}if(m!=="light"&&m!=="dark")m="${config.defaultMode}";if(m==="system")m=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var r=document.documentElement;r.dataset.stack="";r.dataset.mode=m}`;
  const style = `html[data-stack]{background:${light.skyBottom};color-scheme:light}html[data-stack][data-mode="dark"]{background:${dark.skyBottom};color-scheme:dark}html[data-stack] body{margin:0}`;
  const themeColor = (scheme: string, content: string) => ({
    tag: "meta",
    attrs: { name: "theme-color", media: `(prefers-color-scheme: ${scheme})`, content, "data-theme-color": "" },
    injectTo: "head" as const,
  });
  return {
    name: "stack-head",
    transformIndexHtml: () => [
      themeColor("light", light.skyTop),
      themeColor("dark", dark.skyTop),
      { tag: "style", children: style, injectTo: "head" },
      { tag: "script", children: script, injectTo: "head" },
    ],
  };
}

export default defineConfig({
  plugins: [react(), stackHead()],
  server: { port: 8888, strictPort: false },
  preview: { port: 8888, strictPort: false },
});
