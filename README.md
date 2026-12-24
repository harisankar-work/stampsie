# Stampsie

Turn photos into postage stamps, stick them on a slambook page or keep them as a collection, and save them in HD, 4K or larger. Everything happens in the browser: photos never leave the device.

**Open it: https://stampsie.vercel.app** (the app itself is at [/app/](https://stampsie.vercel.app/app/)). No account and nothing to install.

![The landing page in light mode: a red stamp puncher over a book of stamps](docs/landing-light.png)

![A slambook page in the app, in dark mode, with six stamps taped to ruled paper](docs/slambook-dark.png)


## Contents

- [What it does](#what-it-does)
- [How to use it](#how-to-use-it)
- [Privacy](#privacy)
- [Run it on your computer](#run-it-on-your-computer)
- [How it is built](#how-it-is-built)
- [Tests](#tests)
- [Putting it online](#putting-it-online)
- [What is not tested yet](#what-is-not-tested-yet)
- [Credits and licences](#credits-and-licences)

## What it does

**Punch stamps.** Add one photo and it waits under an open puncher until you line it up and press Punch. Add several and they are punched for you, one after another.

| Choice | Options |
|---|---|
| Edge | Perforated, Fine teeth, Scalloped, Straight cut, Oval |
| Layout | Classic, Full picture, Heritage, Air mail, Modern |
| Print style | Original, Faded print, Black & white, One ink, Engraved, Halftone |
| Colour | 8 inks, 6 papers, and sliders for light, contrast, colour and sharpness |
| Words | Name, number, caption and postmark. Each is optional and off at first. Type them straight onto the stamp |

**Crop at any time.** Move, zoom up to 4x, straighten, turn and flip. The original photo is always kept, so a tight crop can be undone later.

| Shape | Size at HD, in pixels |
|---|---|
| Portrait 4:5 (the default) | 1080 x 1350 |
| Portrait 3:4 | 1080 x 1440 |
| Square, Profile circle | 1080 x 1080 |
| Landscape | 1080 x 566 |
| Story / Reel | 1080 x 1920 |
| Reel cover | 1080 x 1682 |
| Uncropped | 1080 wide, in the photo's own shape |

**Fix small or blurry photos.** Upscale 2x or 4x, or use "Fix a blurry photo". It runs on the device, shows a before and after, and can go back to the original. Where the device is too slow for it, a simpler resize and sharpen is used and the app says so.

**Fill a slambook page.** The app arranges your stamps in one of five ways (Scrapbook, One big stamp, Mosaic, Neat rows, Loose pile). It varies the sizes, gives a strong picture the big place and keeps pictures that look alike apart. Five pages take their colours from your photos (Opposite, Deep tone, Dusk glow, Soft tint, Quiet grey), and 15 more have their own, from Ruled notebook to Festival lights. Stamps are glued down, and you can add washi tape or photo corners to all of them or to just one. Add handwriting and eight stickers. Move, resize and tilt anything, or press Shuffle.

**Build a collection.** Show the stamps as a stock book, an album page, a mint sheet or a plain wall.

**Make a postcard.** Your photo goes onto a small screen-printing press. A squeegee pulls the colours down and the black lines back up, and out comes the same scene as a crooked cartoon. Pick a shape (story, 3:4, square, 4:3 or 3:2), the colours, the detail and how wobbly the lines are, and press **Print again** for another version. A small free model on your own device draws the lines, so nothing is sent anywhere and it costs nothing. Download one postcard, or all of them in one ZIP.

**Write on the back.** Press **Turn over** and the card flips. One of your own stamps drops into the corner and a wooden hand stamp thumps a postmark over it. The stamp can be a different photo from the card, such as a café on a landscape: press the stamp, then **Use a different photo**. Write a message and who it is for, choose the pen, and the place and date on the postmark, or leave the postmark off. Download the front, the back, or both.

**Send both sides.** A picture on a phone cannot be turned over, so Stampsie can make a short **flip video**: the drawing, the card turning, the stamp, the postmark, and your message for long enough to read. It is an MP4 made on your device, with no sound. Or save **both sides in one picture**, which also prints well.

**Save or share.** Download one stamp, all of them in a ZIP, the slambook page, the collection or a postcard.

- Sizes: HD (1080 wide), 2K (1440), 4K (2160), or Max, the largest the device can make
- Files: PNG, JPG or WebP. The exact size is shown first
- Single stamps can have a clear or coloured background
- "Just the stamps" leaves out all words for that download only

**And the rest.** Light and dark mode, undo (at least 50 steps), sounds that can be turned off, full keyboard use, and calmer motion for people who ask their device for it.

## How to use it

1. Open the app. It starts with drawn sample photos to try; your first photo replaces them.
2. Press **Add photos**, drop photos on the page, or paste one.
3. Drag the photo until it sits right, then press **Punch**.
4. Change the edge, layout, print style or words, if you want to.
5. Go to **Slambook** or **Collection** to put the stamps on a page.
6. Press **Download**, pick a size and a file type, and save.

JPG, PNG and WebP work. HEIC works only where the browser can open it.

### Keys

| Where | Key | Does |
|---|---|---|
| Anywhere | Ctrl or Cmd + Z | Undo |
| Puncher and Crop | Arrow keys | Move the photo |
| Puncher and Crop | + and - | Zoom |
| Slambook, with an item chosen | Arrow keys | Move it |
| Slambook, with an item chosen | Delete or Backspace | Take it off the page |
| Slambook, with an item chosen | Escape | Let go of it |

## Privacy

- Photos are opened, drawn and saved inside the browser. There is no upload and no server code.
- There are no analytics, no accounts and no fonts loaded from other sites.
- A strict security policy (`csp.json`) lets the page connect only to its own address.
- Location and other camera details in a photo are not copied into the saved picture.
- Work is kept in this browser's own storage. Clearing browser data removes it, so download anything you want to keep.

The host, Vercel, still sees ordinary web requests for the page itself, as any host does.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints. The landing page is at `/` and the app is at `/app/`.

| Command | What it does |
|---|---|
| `npm run dev` | Starts a local server that updates as you edit |
| `npm run check` | Checks types and code style, and runs the unit tests |
| `npm run e2e` | Runs the browser tests at phone and laptop sizes |
| `npm run build` | Writes the finished site to `dist/` |
| `npm run preview` | Serves `dist/` with the real security policy |
| `node tools/standalone.mjs` | Packs the app, without the landing page, into one file, `dist/stampsie.html`. Run it after `npm run build` |

## How it is built

React, TypeScript, Vite and Zustand, with Canvas 2D for drawing, IndexedDB for saved work and TensorFlow.js for upscaling. The output is plain files; nothing runs on a server.

```
index.html          the landing page, at /
app/index.html      the app, at /app/
public/
  theme.js          sets light or dark before the page is drawn
  models/           the upscaling models and the pen model
src/
  core/             drawing and maths: stamps, edges, crops, pages, export
  upscale/          runs the models, with a plain fallback
  state/            the document, undo, saving, browser history
  motion/           the puncher, sounds, movement between views
  ui/               the app's screens
  welcome/          the landing page's script and styles
tests/unit/         tests of the maths and the document
tests/e2e/          tests in a real browser
tools/              one-file build, model conversion
```

A few rules keep it sound:

- Imports point one way: `ui` to `state` to `core`. `core` has no React.
- The screen and the saved file are drawn by the same functions, so a download looks like what was on screen.
- The original photo is never changed. Crops and styles are stored beside it as numbers.
- TensorFlow.js is large, so it loads only when Upscale is opened.
- Colours are set at the top of `src/style.css` (the app), `src/welcome/welcome.css` (the landing page) and `src/shared.css` (both).

[STAMPSIE.md](STAMPSIE.md) is the full specification: requirements, architecture, design, plan and algorithms. [CLAUDE.md](CLAUDE.md) has the short working rules.

### Changing the name

Change it in `src/name.ts`, `index.html`, `app/index.html` and this file. The picture shown when a link is shared is `public/share.png`.

The site was first called Daakbook. Browsers still keep saved work under that name (`daakbook`, `daakbook-sound` and `daakbook-theme`). Leave those as they are, or people lose their stamps.

## Tests

`npm run check` runs the unit tests. `npm run e2e` builds the site and runs the browser tests in Chromium at 390 x 844 and 1280 x 800, under the real security policy. The first time, install the browser:

```bash
npx playwright install chromium
```

The browser tests reuse a server already running on port 4173, so rebuild first if you left one open. Test photos are drawn by the tests; no personal photos are kept here.

## Putting it online

The live site is on Vercel. Every push to `main` updates it. The main address is public; test versions from other branches need a Vercel login. The first address, daakbook.vercel.app, still works. Browsers keep saved work separately for each address, so do not switch it off or redirect it without thinking of the people who saved stamps there.

Any static host works: run `npm run build` and serve `dist/` from the top of an address. Send the headers in `vercel.json` too. The security policy is written in both `vercel.json` and `csp.json`, and the two must match.

Search engines may list the site. The `canonical` lines in `index.html` and `app/index.html` tell them that stampsie.vercel.app is the main address, because the first address shows the same pages. Change both lines if the address changes. The `google-site-verification` line in `index.html` proves to Google Search Console who owns the site. It is not a secret, but the site stops being verified if it is removed.

## What is not tested yet

- Real phones, and any browser other than Chromium
- Screen readers
- HEIC photos from a real camera

## Credits and licences

- Pen lines on postcards: [Informative Drawings](https://github.com/carolineec/informative-drawings) by Caroline Chan, Fredo Durand and Phillip Isola, MIT licence (`public/models/LICENSE.txt`). It runs on your device
- Upscaling models: ESRGAN slim from [UpscalerJS](https://github.com/thekevinscott/UpscalerJS) by Kevin Scott, MIT licence (`public/models/LICENSE.txt`)
- TensorFlow.js, Apache 2.0
- The Scrawl font was drawn for this project by `tools/make-scrawl.py` (MIT, like the rest)
- Fonts through Fontsource: Yatra One, Mukta, Rozha One, Oswald, Caveat, Kalam and Gochi Hand (SIL Open Font Licence), and Special Elite (Apache 2.0). Manrope on the landing page has its own licence file (`src/welcome/fonts/LICENSE.txt`)

Stampsie's own code is under the [MIT licence](LICENSE). The items above keep their own licences, and so does the `landing-page-design` skill in `.claude/skills` (MIT, with its own licence file).

These stamps are keepsakes. They are not valid for postage.
