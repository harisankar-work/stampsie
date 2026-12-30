# Stampsie

A browser app that turns photos into postage stamps, arranges them on a slambook page or as a collection, and exports HD images. No server: photos never leave the device.

`STAMPSIE.md` is the full specification. Read only the part you need: 3 requirements (IDs such as CROP-3), 4 architecture, 5 design, 6 plan, 7 testing, 8 algorithms. If two parts disagree, Part 3 wins: say so and fix the wrong one.

The name lives in `src/name.ts`, `index.html`, `app/index.html` and `README.md`. The storage names `daakbook`, `daakbook-sound` and `daakbook-theme` come from the first name and must stay, or people lose saved work.

## Commands

- `npm run dev`: local server
- `npm run check`: typecheck, lint, unit tests
- `npm run e2e`: Playwright at phone and laptop sizes, on the production build with its CSP. It reuses a server already on port 4173, so rebuild first if one is running
- `npm run build`: builds the app (`app/index.html`), which opens at `/app/`, then the landing page (`index.html`, `src/welcome/`), which opens at `/`

## Rules

- Imports point one way: `ui` -> `state` -> `core`. `src/core/` has no React and no store.
- One renderer for screen and export. Screen pieces are drawn with the same functions as the file (`drawStampItem`, `collectionCell`, `drawMixItem`), then placed with CSS. Never write a second drawing path.
- The original photo blob is never changed. The store holds only JSON; blobs and canvases live in `state/media.ts`.
- Change the document only through `edit()` and the pure functions in `state/doc.ts`. A gesture is saved once, at its end.
- Never send photos anywhere. No analytics, no remote fonts. The CSP is in `csp.json` and `vercel.json`: keep them the same.
- TensorFlow.js stays pinned at 4.22.0, WebGL only, loaded only when Upscale is opened.
- Every pointer action also needs a button or key. Touch targets are at least 44 px. Respect `prefers-reduced-motion`.
- Motion must never block a press.
- No real postal authority names, logos or currency marks by default.
- Ask before adding a runtime dependency.
- British English in the interface. Short, plain sentences. No emoji.
- The `landing-page-design` skill (from github.com/elayadesign/ai-design-skills, MIT) is only for a separate page that introduces Stampsie. Do not apply it to the app: the app keeps its own look, set in `src/style.css` and Part 5 of the spec.

## Working

- Look at screenshots at 390 x 844 and 1280 x 800 before calling anything done.
- Say what is untested. Never say "works on iPhone" unless the owner has confirmed it on one.
- Commit once per finished task. Do not push or deploy unless asked.
