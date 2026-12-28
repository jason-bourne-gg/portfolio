# Aniket Charjan — Portfolio

A 3D stack where every layer is something I've made. Pull one out and it turns
into its page.

**Live:** https://aniket-charjan.vercel.app

**Stack:** Vite · React 18 · TypeScript · three.js

---

## Change the look

Everything about the stack lives in `src/stack/`:

- `config.ts`: light and dark colours, each layer's colour, animation speeds and
  the default mode (`system`, `light` or `dark`)
- `layers.ts`: the words, links and order of the layers, and the resume link

The resume is `public/aniket-charjan-resume.pdf`. Replace the file to update it.

---

## Versions

The stack owns `/`. The earlier sites stay reachable at their own addresses, and
each version is code-split, so visiting `/` never downloads the others.

| Route | What it is |
| ----- | ---------- |
| `/` | **The stack**. This is production. Every layer has its own address, such as `/harkx` or `/road-clash`. |
| `/classic` | **v1**, the CS2-themed site with swappable themes. |
| `/beta` | **v3**, a portfolio you ride through: an isometric 3D road at dusk with a stop for every place I've been. Falls back to a plain page for reduced motion. |
| `/beta/v2` | **v2**, the page that assembles itself as an agent run, every section citing the call that built it. |
| `/trace` | v2's trace explorer, with deep links at `/span/:id`. |

Each version keeps its own stylesheet and loads it only on its own route —
v1's CSS hides the native cursor for the crosshair, which would break the
others. v3's content lives in `src/site/content.ts`, separate from v1's
`src/data.ts`.

---

## Develop

Requires Node 20+, and Node 22.18+ to run the tests.

```bash
npm install
npm run dev        # dev server → http://localhost:8888
npm test           # unit tests
npm run build      # type-check + production bundle → dist/
npm run preview    # serve the production build
npm run typecheck  # tsc, no emit
```

---

## Deploy

It's a static SPA — `npm run build` emits `dist/`. Any of these work:

- **Vercel / Netlify** — import the repo; framework preset auto-detects Vite
  (build `npm run build`, output `dist`). Every push to `main` auto-deploys.
- **Firebase Hosting** — `firebase init hosting` with public dir `dist`, then
  `npm run build && firebase deploy`.
- **GitHub Pages / Cloudflare Pages** — same build command + `dist` output.

---

**[Working on the classic site](docs/CONTRIBUTING.md)**: theming, editing content, the contact
form and the file layout.
