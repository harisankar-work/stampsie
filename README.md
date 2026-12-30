# Stampsie

Turn photos into postage stamps, stick them on a slambook page, keep them as a collection, draw them as cartoon postcards you can write on, or mix them into a paper and paint collage. Save everything in HD, 4K or larger. Everything happens in the browser: photos never leave the device.

**Open it: https://stampsie.vercel.app** (the app itself is at [/app/](https://stampsie.vercel.app/app/)). No account and nothing to install.

![The landing page in light mode: a red stamp puncher over a book of stamps](docs/landing-light.png)

![A slambook page in the app, in dark mode, with six stamps taped to ruled paper](docs/slambook-dark.png)

| Both sides of a postcard | The flip video |
|---|---|
| ![A cartoon postcard of a fishing boat beside its back, with a message, a stamp and a postmark](docs/postcard.png) | ![The same postcard turning over, then getting its stamp and postmark](docs/flip.gif) |

The pictures on this page were made with the drawn samples that come with the app.

## Contents

- [What it does](#what-it-does)
- [How to use it](#how-to-use-it)
- [Privacy](#privacy)
- [Run it on your computer](#run-it-on-your-computer)
- [How it is built](#how-it-is-built)
- [The algorithms](#the-algorithms)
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

**Mix paper and paint.** The **Mixed media** tab makes a collage from your photos at once: torn, cut out, round or in strips, over painted paper, brush strokes, tape and ink marks, with a stamp or two. Pick one of five styles (Torn paper, Pop print, Zine, Paint box, Old letters), press **Shuffle** for another, then move, resize, turn or change any piece, or add more.

**Save or share.** Every screen has one **Download** button.

| What | How it can be saved |
|---|---|
| One stamp, slambook page, collection, mixed media | PNG, JPG or WebP |
| All stamps | A ZIP of pictures |
| One postcard | Front, back, flip video (MP4), both sides in one picture, or both sides as a ZIP |
| All postcards | A ZIP of fronts, backs, both, or one picture of each pair |

- Sizes: HD (1080), 2K (1440), 4K (2160), or Max, the largest the device can make. This is the width, or the shorter side for a postcard. The exact size is shown first
- The flip video is 1080 pixels on its shorter side, or 720 where that is all the device can write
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

To make a postcard:

1. Open **Postcard** and add a photo. Drag it to choose the part that shows, and pick a shape and colours.
2. Press **Turn over** and write a message.
3. Press the stamp on the card to change it. **Use a different photo** puts another picture on the stamp only.
4. Press **Download** and choose **Flip video** or **Both sides in one picture** to send both sides at once.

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
| Mixed media, with a piece chosen | The same keys as the Slambook, and + - [ ] | Move, take off, let go, resize and turn |
| Postcard | Arrow keys | Choose the part of the photo that shows |
| Postcard | + and - | Zoom |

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

The finished site is plain files; nothing runs on a server.

| Part | Used for |
|---|---|
| React, TypeScript, Vite | The screens and the build |
| Zustand | The document and what is on screen |
| Canvas 2D | Every stamp, page, card and film frame |
| WebGL2 | The pen network, through shaders written for this project |
| TensorFlow.js | Upscaling only |
| Web Worker | Working out the postcard drawing away from the page |
| WebCodecs | H.264 for the flip video |
| Web Animations, Web Audio | The puncher, the press, the hand stamp and their sounds |
| IndexedDB | Saved work |

The ZIP and MP4 writers, the pen network's runner, the drawing and the page layouts are the project's own code.

```mermaid
flowchart LR
  A[Photo file] --> B[Decode and make a 1500 px preview]
  B --> C[Stamp]
  B --> D[Postcard drawing]
  C --> E[Slambook page]
  C --> F[Collection]
  B --> J[Mixed media]
  C --> J
  C --> G[Back of the postcard]
  D --> H[Flip video and both sides]
  G --> H
  E --> I[Download]
  F --> I
  J --> I
  C --> I
  H --> I
```

```
index.html          the landing page, at /
app/index.html      the app, at /app/
public/
  theme.js          sets light or dark before the page is drawn
  models/           the upscaling models and the pen model
src/
  core/             drawing and maths: stamps, edges, crops, pages, export
  pen/              the pen network's WebGL2 shaders
  upscale/          runs the upscaling models, with a plain fallback
  state/            the document, undo, saving, browser history, drawing jobs, video
  motion/           the puncher, the printing press, the hand stamp, sounds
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
- TensorFlow.js is large, so it loads only when Upscale is opened. The pen network (4.3 MB) loads only when Postcard is.
- Colours are set at the top of `src/style.css` (the app), `src/welcome/welcome.css` (the landing page) and `src/shared.css` (both).

[STAMPSIE.md](STAMPSIE.md) is the full specification: requirements, architecture, design, plan and algorithms. [CLAUDE.md](CLAUDE.md) has the short working rules.

### Changing the name

Change it in `src/name.ts`, `index.html`, `app/index.html` and this file. The picture shown when a link is shared is `public/share.png`.

The site was first called Daakbook. Browsers still keep saved work under that name (`daakbook`, `daakbook-sound` and `daakbook-theme`). Leave those as they are, or people lose their stamps.

## The algorithms

Everything here runs on the visitor's own device. The only trained models are the pen network and the two upscaling networks; the rest is ordinary geometry and image processing. Anything random in a picture comes from a seeded generator, so the same photo, settings and seed give the same result on the screen and in the file.

| Job | Method | Code |
|---|---|---|
| Postcard lines | Informative Drawings network, on WebGL2 | `src/pen/model.ts` |
| Postcard colours and shapes | Kuwahara filter, k-means, region merging, outline tracing | `src/core/doodle.ts` |
| Upscaling | ESRGAN slim, tile by tile | `src/upscale/` |
| Slambook layout | Random slicing trees, scored; then swaps | `src/core/arrange.ts` |
| Mixed media layout | Random places, scored for overlap and holes | `src/core/mixed.ts` |
| Page colours | Hue histogram, OKLCH colour schemes | `src/core/colour.ts` |
| Crop | A rotated window that the photo always covers | `src/core/crop.ts` |
| Print styles | Tone curves, sine-wave screens | `src/core/grade.ts` |
| Stamp edges | Round holes cut from a mask | `src/core/edges.ts` |
| Flip video | Frames from time alone, H.264, own MP4 writer | `src/core/film.ts`, `src/state/film.ts`, `src/core/mp4.ts` |

### From photo to cartoon postcard

```mermaid
flowchart TD
  P[Chosen part of the photo] --> N[Pen network draws the lines]
  P --> T[Even out the light]
  T --> K[Flatten with a Kuwahara filter]
  K --> Q[Sort into a few colours with k-means]
  Q --> M[Split into shapes and join false edges]
  N --> M
  M --> C[Choose comic colours]
  C --> W[Trace, smooth and wobble the outlines]
  N --> W
  W --> D[A list of shapes, drawn at any size]
```

1. **Lines.** A small network, [Informative Drawings](https://github.com/carolineec/informative-drawings) in its anime style, turns the picture into pen lines at about 200,000 pixels (384 x 512 for a 3:4 card). It has 12 convolution layers, six of them in three residual blocks, with instance normalisation. Its 4.3 million weights are stored as 8-bit numbers with one scale per output channel, which makes the file 4.3 MB.
2. **Running it.** The network has its own WebGL2 shaders. Channels are packed four to a pixel, and weights are sent as 4 x 4 matrices, so each step handles sixteen weights at once. The page is given a turn between layers, so it stays usable.
3. **Light.** The photo is read at about 240,000 pixels in OKLab, a colour space where equal steps look equal. The darkest and lightest 2% are clipped and the middle tone is moved towards the centre, so dark photos do not turn black.
4. **Flat areas.** A Kuwahara filter gives each pixel the average of the calmest of the four squares around it. That removes texture and keeps edges. It runs twice, on summed-area tables, so its cost does not grow with the size of the squares.
5. **Few colours.** K-means with k-means++ starting points sorts the pixels into 7 to 18 groups, depending on the detail setting. A majority vote among neighbours then cleans the edges of every colour.
6. **Shapes.** A flood fill finds the connected areas. A graph of neighbours, joined with union-find, merges areas with no real edge between them, weakest edge first. The network's ink helps here: a step in brightness with no pen line on it is probably a shadow, so the object stays one colour. Tiny areas go to their closest neighbour.
7. **Colour.** In Pop, each shape's colour is made warmer and stronger by rules on its lightness, strength and hue. Pale areas become cream, very dark ones near-black, and skin and wood share one family of oranges, light or deep as in the photo. "Like the photo" keeps the real colours but flatter and stronger. "Two inks" uses cream, black and two tones of the photo's main hue.
8. **The hand.** Outlines are walked round once, smoothed, and bent by two sizes of smooth noise. Each colour is printed slightly out of place, as on a cheap press. The network's lines are thickened into one brush and traced as shapes too.
9. **Small marks.** Up to four stars, ticks or rays go in the emptiest places, found with a distance map. Only areas that reach the top or sides count, so marks land on sky and walls rather than on faces.

The result is a list of shapes, not pixels, so a 4K file is as sharp as the screen. Steps 3 to 9 run in a Web Worker.

**Without a graphics chip**, or if the network fails or takes over 30 seconds, the lines are traced from the photo instead. Shape borders become short, slightly shaky pen strokes, and a difference of two blurs finds thin dark details such as eyes and letters. It looks plainer.

### The back, the flip video and both sides

- **Writing.** The message starts at a comfortable size and shrinks in steps of 7% until it fits. Pen lines get a small seeded shake. The striped edge uses the two largest strong colours in the drawing.
- **The film.** Each frame is worked out from its time alone, at 30 frames a second, so a slow phone takes longer but never drops one. The turning card is drawn in upright slices about 3 pixels wide, each scaled for perspective.
- **Length.** 6 seconds for a blank card, more for a longer message, and never more than about 22.
- **Encoding.** WebCodecs writes H.264 at 8 Mbps with a key frame every 2 seconds. The app tries the High, Main and Baseline profiles at 1080, then at 720.
- **The file.** A small writer builds the MP4 with its index first, so players can start at once. If the browser has no WebCodecs, the app says so and suggests the picture.
- **Both sides in one picture.** Tall and square cards go side by side, wide ones one above the other, on a soft tint of the drawing's main colour.

### Stamps

- **Order.** Paper, border, photo, print style, words, postmark; then the edge mask cuts the shape. Every measure is a share of the shorter side, so all sizes match.
- **Edges.** Holes are 1/16 of the shorter side apart (1/26 for fine teeth, 1/17 round an oval). The number of holes is rounded so that they meet exactly at the corners.
- **Engraved and Halftone.** Brightness is compared with a wavy sine pattern, or with a grid of dots turned by 45 degrees. Small stamps are drawn at 720 pixels and shrunk, because fine lines would turn to zigzags.
- **Memory.** Print styles work in strips of 256 rows, so a very large stamp does not need one giant buffer.

### Crop

For a window `w` by `h`, turned by angle `a`, over a photo `iw` by `ih`:

```
bw = w * cos|a| + h * sin|a|
bh = w * sin|a| + h * cos|a|
scale  = max(bw / iw, bh / ih) * zoom
slackX = (iw * scale - bw) / 2
slackY = (ih * scale - bh) / 2
```

The photo always covers the window, at any angle. The position is saved as a share of the slack, from -1 to 1, so it means the same at every size.

### Slambook layout

- **Scrapbook, One big stamp and Mosaic** split the page again and again into two parts, side by side or one above the other. In such a tree every block's height is a straight-line function of its width, so sizes and equal gaps are solved exactly, with no overlaps.
- **Choosing.** The app tries 60 to 900 random trees. The score rewards a full page and one clear leader, and marks down tiny stamps.
- **Who goes where.** Pictures of the same shape then swap places, up to 9,000 tries. A colourful, contrasty picture is drawn to the big place, and pictures with similar hues and lightness are pushed apart.
- **Neat rows** tries every number of columns and keeps the largest stamps. **Loose pile** uses a jittered grid with small overlaps.
- Moving anything by hand turns automatic arranging off, so your own layout is never overwritten.

### Colours from your photos

Each photo is read at 48 x 48 pixels: average lightness, colour strength, contrast, and a histogram of 24 hues. For the five matched pages, the app finds the hue the photos share most and the strongest hue at least 70 degrees away. The page, lines and tape are then mixed in OKLCH: Opposite uses the hue across the colour wheel, Deep tone a dark version of the shared hue, and so on. A colour the screen cannot show loses strength but keeps its hue.

### Upscaling

| Item | Value |
|---|---|
| Models | ESRGAN slim, 2x and 4x, stored as 16-bit numbers, about 0.6 MB each |
| Tiles | Up to 184 pixels a side, all one size, with an 8-pixel overlap so seams do not show |
| Largest result | 12 megapixels on a phone, 24 on a computer |
| Fix a blurry photo | Shrinks the photo to 800 pixels, runs 4x, then sharpens a little |
| Slow device | The second tile is timed. If the whole job would pass 75 seconds, a smooth resize and sharpen is used instead |

A photo is called soft when the variance of its Laplacian, a measure of crisp edges, is below 60. That limit was set on only five photos, so it is a hint and never blocks anything.

### Files, sound and saving

- **Large pictures.** The app keeps under a canvas area it can trust: 16.7 megapixels on iPhone and iPad, 36 on Android and 64 elsewhere. The full photo is opened again only when a file needs more detail than the preview has.
- **ZIP.** Files are stored without compression, because pictures are already compressed.
- **Sound.** Every thump and peel is made from noise and tones when it plays. There are no audio files.
- **Undo.** Up to 100 snapshots. Changes less than 0.35 seconds apart count as one step.
- **Saving.** Photos are written before the document that points to them, so a saved page never refers to a missing photo.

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

The automatic tests run in Chromium only. These have had no proper testing:

- Real phones, and any browser other than Chromium
- Flip videos sent through chat and social apps
- How long drawings, upscaling and videos take on different phones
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
