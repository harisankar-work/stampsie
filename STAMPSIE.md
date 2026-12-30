# Stampsie: full build specification

A browser app that turns photos into postage stamps, arranges them on a slambook page or as a collection, and exports HD images. Photos never leave the device.

This one file holds the brief, requirements, architecture, design, plan, tests and working code.

| Part | Contents |
|---|---|
| Start | Setup and prompts |
| 1 | Project rules |
| 2 | Ideas and original brief |
| 3 | Product requirements |
| 4 | Architecture |
| 5 | Design |
| 6 | Build plan |
| 7 | Testing |
| 8 | Algorithms (working code) |

## Start here

### Set up

1. Install Node.js (current LTS), Git and Claude Code: https://code.claude.com/docs/en/quickstart
2. Make a folder called `stampsie` and put this file in it as `STAMPSIE.md`.
3. Open a terminal there and run `git init`, then `claude`.

Do not rename this file to `CLAUDE.md`. Claude Code loads that file in every session, and this one is long enough to waste a lot of context. The first prompt makes a short `CLAUDE.md` that points here.

### First prompt

Switch to plan mode, then paste:

> Read STAMPSIE.md, Parts 1 to 7, and skim the headings of Part 8. Do not write code yet. Tell me: (1) anything unclear, contradictory or wrong, (2) which library versions you would use after checking they work together, and (3) your plan for Phase 0 only. Phase 0 starts by writing a short CLAUDE.md from Part 1 that points to STAMPSIE.md for details.

Settle its questions, then:

> Go ahead with Phase 0. Finish with the output of all four scripts and screenshots at both sizes.

### For each later phase

> Start Phase N from Part 6 of STAMPSIE.md. Re-read the requirements it lists. Plan first, including which functions from Part 8 you will port and which tests you will write. Wait for my go-ahead.

When it says it is done:

> Check your work against each requirement ID in this phase. For each: met, partly met or not met, with the test or screenshot that shows it. Fix the gaps, tick the plan and commit.

### When something breaks

> [What I did.] I expected [this] and got [that], on [device and browser]. Write a failing test first, find the cause, then make the smallest fix.

### Tips

- Use a new session or `/clear` for each phase. This file carries the context.
- Try the app on your own phone from Phase 1. Do not wait for Phase 9.
- You can stop after Phase 3 and already have something worth sharing.
- If you change your mind about a feature, change Part 3 first, then ask for the code.

---

## Part 1. Project rules

A browser app that turns photos into postage stamps, then arranges them on a slambook page or as a collection, and exports HD images. No server: photos never leave the device.

### Where things are

This file is the full specification. Read only the part you need:

- Part 2, ideas: the original brief in my words.
- Part 3, requirements: every one has an ID (e.g. CROP-3) and most have an acceptance check.
- Part 4, architecture: read before touching state, rendering or upscaling.
- Part 5, design: read before touching UI.
- Part 6, plan: work on one phase at a time and tick its boxes here.
- Part 7, testing.
- Part 8, algorithms: working, tested JavaScript to port into typed modules. Long, so read one section at a time.

If two parts disagree, Part 3 wins. Tell me about the conflict and fix the wrong one.

### Stack

Vite, React, TypeScript (strict), Zustand, idb, TensorFlow.js (WebGL backend), Vitest, Playwright. Static output, hosted on Vercel. Ask before adding any other runtime dependency.

### Commands

Create these scripts in Phase 0 and keep them working:

- `npm run dev`: local server
- `npm run check`: typecheck, lint and unit tests
- `npm run e2e`: Playwright, at phone and laptop sizes
- `npm run build`: production build

### Rules

- `src/core/` is plain TypeScript: no React, no store, no `document.getElementById`. It takes data in and returns canvases or numbers.
- One renderer for screen and export. Never write a second drawing path for downloads.
- Edits are non-destructive. The original photo blob is never changed or replaced.
- Never store canvases, ImageBitmaps or blobs in the Zustand state. State must survive `JSON.stringify`.
- Never send photos anywhere. No analytics, no upload endpoint, no remote fonts.
- Load TensorFlow.js only when Upscale is opened. It must not be in the first bundle.
- WebGL backend only. tfjs 4.22 WebGPU gave visibly wrong pixels with these models.
- Every pointer action also needs a button or keyboard route. Touch targets are at least 44 px.
- Respect `prefers-reduced-motion`.
- Do not draw real postal authority names, logos or currency marks by default.

### How to work

- Start each phase in plan mode. Wait for my go-ahead before writing code.
- Keep changes small and limited to the current phase.
- A phase is done only when `npm run check`, `npm run e2e` and `npm run build` pass and you have looked at screenshots at 390 x 844 and 1280 x 800.
- Report what you ran and what it printed. If something is untested, say so. Never say "works on iPhone" unless I have confirmed it on one.
- Commit once per finished task with a clear message. Do not push or deploy unless I ask.
- British English in UI copy. Short, plain sentences. No emoji.

---

## Part 2. Ideas and original brief

The original brief, in Harisankar's words, and how each idea was read. Where a later decision seems odd, come back to this part.

### Brief, 22 December 2026

> I wanna build an website that takes photos as input and turn them into stamps and option to upscale image if its blurry , export in hd to max , all insta format crops available and if u import bunch of photos u can after stamp them place them in 1 pic that looks like slambook page where i have sticked each stamp or option to display it as collections

> should be able to download any time just as , stamps , slambook or as a collection also text under stamp not mandatory cam export just stamp add animations like place stamper on pic which person add animation and sound effect when stamp is made , can recrop any time should work on mobile and laptop , reduce processing time

### What each idea became

| Idea | Requirement | How it was read |
|---|---|---|
| Photos into stamps | IMP, STY | A stamp appears at once; styling is optional |
| Upscale if blurry | UP | 2x, 4x, and a mode for blurry photos, with a hint when a photo looks soft |
| Export HD to max | DL-2 | HD, 2K, 4K, and the largest the device can make |
| All Insta crops | CROP-1 | Seven Instagram shapes plus uncropped |
| Import a bunch | IMP-1 | Any number, stamped one after another |
| Slambook page with stuck stamps | SLB | One picture, washi tape or photo corners, movable, with handwriting |
| Display as a collection | COL | Stock book, album, mint sheet, plain wall |
| Download any time | DL-1 | One button on every screen |
| Text not mandatory | STY-5, DL-3 | Words off by default; can also be left out of one download |
| Stamper on the picture | ANI-1 | Plays by itself on each added photo |
| Sound when a stamp is made | ANI-2 | Thump and peel, with a switch |
| Recrop any time | CROP-3 | From all three views, from the full original |
| Mobile and laptop | Principle 4 | Both designed and tested at every phase |
| Faster processing | Quality targets | Small previews, on-demand originals, fitted upscale tiles |

### Added along the way, not asked for

Cut any of these if they get in the way: postmark, stickers, engraved and halftone prints, undo, saving on the device, ZIP download, the name (it was "Daakbook", from *daak*, post, until 23 December 2026) and the red post-office look.

### Reading to confirm

The stamper could also be something the person **drags onto the photo themselves**. The automatic version was chosen because it needs no extra step for ten photos. Both now exist: the automatic version plays when several photos are added, and one new photo waits under the puncher, where the person moves the photo and presses Punch.

### For later

- Friends each sign or add a stamp to one page
- Several slambook pages, as a book
- Print-ready PDF or sticker sheet
- Installable app that works offline

---

## Part 3. Product requirements

### 1. Summary

**Problem.** Phone photos end up in a camera roll and are never looked at again. Making them into something worth keeping needs several apps: one to crop, one to sharpen, one to lay out.

**Product.** Stampsie turns photos into stamps in one tap, with a stamping animation, and lets people stick them on a slambook page or keep them as a collection.

**Audience (assumption, not yet tested with users).** Students and young adults in India who share photo dumps on Instagram and remember slambooks.

**Principles**

1. A photo becomes a stamp with no settings to choose first.
2. Nothing is final. Crop, style and layout can change at any time.
3. Photos stay on the device.
4. Phone and laptop are equal. Neither is a cut-down version.

### 2. Scope

**In:** import, crop, stamp styling, upscaling, stamper animation and sound, slambook page, collection, download, saving on the device.

**Out of version 1:** accounts, cloud sync, sharing links, direct posting to Instagram, multiple slambook pages, video, printing service, payments.

### 3. Requirements

Priority: **M** = must have, **S** = should have.

#### Import

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| IMP-1 | M | Add one or many photos by file picker, drag and drop, or paste | 1 and 20 photos both work in one go |
| IMP-2 | M | JPG, PNG, WebP; HEIC where the browser can open it | An unreadable file is named in a message and the rest still import |
| IMP-3 | M | Correct orientation for phone photos | An EXIF-rotated JPG appears upright |
| IMP-4 | M | The app opens with sample stamps, clearly marked as samples | The first real import removes every sample |
| IMP-5 | S | New photos copy the look of the selected stamp, but not its caption | Checked by unit test |
| IMP-6 | M | Photos picked before start-up finishes are not lost or mixed with samples | Import within 100 ms of load gives only the user's photos |

#### Crop

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| CROP-1 | M | Formats in the table below | The exported file has the exact size listed |
| CROP-2 | M | Drag to move, pinch or wheel to zoom (1x to 4x), straighten (-20° to 20°), rotate 90°, flip, reset | The photo always fills the window; no empty corners at any angle |
| CROP-3 | M | Recrop at any time from Stamps, Slambook and Collection, always from the full original | Crop tight, reopen, and the full photo is still there |
| CROP-4 | M | Cancel restores the previous crop and format; Done applies it | Escape behaves as Cancel |
| CROP-5 | M | Crop window shows the area outside the frame dimmed, with a thirds grid | Seen in a screenshot |
| CROP-7 | M | On the punch step the photo can be moved and zoomed in the puncher's window by finger, wheel, keys and buttons | A drag, with the slide after a flick, is one undo step, the stamp shows what the window showed, and a redraw or another photo chosen meanwhile never loses the move |

| Format | Ratio (w:h) | HD size, px |
|---|---|---|
| Portrait 3:4 | 3:4 | 1080 x 1440 |
| Portrait 4:5 (default) | 4:5 | 1080 x 1350 |
| Square | 1:1 | 1080 x 1080 |
| Landscape | 1.91:1 | 1080 x 566 |
| Story / Reel | 9:16 | 1080 x 1920 |
| Reel cover | 420:654 | 1080 x 1682 |
| Profile circle | 1:1, round edge | 1080 x 1080 |
| Uncropped | photo's own, limited to 0.4 to 2.5 | 1080 wide |

Instagram changes its sizes. Check its help pages before launch.

#### Stamp design

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| STY-1 | M | 5 layouts: Classic, Full picture, Heritage, Air mail, Modern | Each works in every format |
| STY-2 | M | 5 edges: Perforated, Fine teeth, Scalloped, Straight cut, Oval | Outside the edge is fully transparent in PNG |
| STY-3 | M | 6 print styles: Original, Faded print, Black & white, One ink, Engraved, Halftone | No moiré or zigzags in small previews |
| STY-4 | M | Ink, paper, light, contrast, colour, sharpness | Reset returns all to zero |
| STY-5 | M | Caption, number and name are each optional, with a switch of their own, all **off** by default; lettering | Any mix works; the photo grows into the space of what is off or empty |
| STY-8 | M | Words can be typed straight onto the finished stamp: press a word on it, or the link under it | Live on the stamp; clearing a field takes that word off |
| STY-6 | S | Optional postmark with place and date | Works with words on or off |
| STY-7 | M | "Use this look on every stamp" | Captions and values are left alone |

#### Upscale

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| UP-1 | M | 2x, 4x and "Fix a blurry photo" | Output size is shown before starting |
| UP-2 | M | Runs on the device with progress, time left and Stop | Stop leaves the photo unchanged |
| UP-3 | M | Before and after comparison, and Back to original | Original returns exactly |
| UP-4 | M | Suggests upscaling for small or soft photos | Uses the thresholds in Part 4 |
| UP-5 | M | Falls back to normal resize and sharpen on slow or unsupported devices | The message says the fallback was used |
| UP-6 | S | Upscale all small or soft photos in one go | Stop works between and during photos |

The copy must be honest: upscaling makes small photos moderately crisper. It cannot recover a missed focus or heavy motion blur.

#### Stamping moment

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| ANI-1 | M | One new photo waits under the open puncher to be lined up, and is punched by the Punch button. Several photos are punched by themselves: each lands whole, the puncher clamps over it and punches through. Either way the stamp pops out of the hole | Matches Part 5 |
| ANI-2 | M | Thump on impact, peel on lift; a sound switch that is remembered | No audio files, no autoplay errors |
| ANI-3 | M | Many photos speed up; tap to skip | 10 photos take no more than about 6 seconds |
| ANI-4 | S | "Punch again" goes back to the puncher; Crop > Done plays a short version | |
| ANI-5 | M | Reduced motion shows the stamp at once | |

#### Slambook

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| SLB-1 | M | All stamps are laid out on one page automatically, in one of 5 arrangements | 1, 5, 12 and 30 stamps fit without leaving the page |
| SLB-2 | M | Move, resize, tilt, bring to front, copy, take off | By touch, mouse and buttons; arrow keys and Delete too |
| SLB-3 | M | 20 page styles, 5 of them coloured from the photos; stuck with glue only (the default), washi tape or photo corners, for the page or for one stamp | No corners on oval stamps |
| SLB-4 | M | Add and edit writing (font, colour), and 8 stickers | Title and footer can be removed |
| SLB-5 | M | Shuffle | Text and stickers stay |
| SLB-6 | M | Hand-made layouts are never overwritten by automatic layout | Move one item, add a photo, and nothing else moves |
| SLB-7 | M | A finger on empty paper still scrolls the page on a phone | |

#### Collection

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| COL-1 | M | Stock book, Album page, Mint sheet, Plain wall | |
| COL-2 | M | Automatic or chosen number per row; any Instagram ratio or "as tall as needed" | |
| COL-3 | M | Optional title and captions | |
| COL-4 | M | Tapping a stamp opens Crop | |

#### Download

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| DL-1 | M | One Download button on every screen: this stamp, all stamps (ZIP), slambook page, collection, postcards, mixed media | Defaults to the current view. Off until there is a photo; the ZIP is offered from two stamps up |
| DL-2 | M | HD (1080 wide), 2K (1440), 4K (2160), Max; PNG, JPG, WebP | Exact pixel size shown before saving. Starts on the largest of 4K, 2K and HD that most of the photos fill, until the person picks one |
| DL-3 | M | "Just the stamps, no words anywhere", for that download only | Saved design is unchanged |
| DL-4 | M | Transparent or coloured background for single stamps | JPG never turns transparent areas black |
| DL-5 | M | Warn when the photo has less detail than the chosen size | |
| DL-6 | M | If a file cannot be saved, show the picture to press and hold | |
| DL-7 | S | On phones, offer the system share sheet when files can be shared | |

### Postcard

| ID | Must | Requirement | Check |
|---|---|---|---|
| CARD-1 | M | The postcard shows only the drawing, never the photo beside it. Shapes: 9:16, 3:4 (the default), 1:1, 4:3, 3:2 | Checked in the file |
| CARD-2 | M | The drawing is made on the device, off the main thread, with no request to any service | Every browser test fails on an outside request |
| CARD-3 | M | Colours (Pop, Like the photo, Two inks), detail, lines, small marks, zoom, Print again | Kept after a reload |
| CARD-4 | M | Drag, pinch or arrow keys choose the part that shows. The stamp's own crop does not change | |
| CARD-6 | M | Downloads: this postcard, or every postcard in a ZIP. The size names the shorter side | Checked in the files |

### Mixed media

Added on 30 December 2026: a fifth view that makes one collage picture from the photos themselves, not only from finished stamps.

| ID | Must | Requirement | Check |
|---|---|---|---|
| MIX-1 | M | Opening the view shows a finished picture. Shuffle makes another from the same photos | 1, 2, 4 and 9 photos in every style; no photo leaves the page before it is turned |
| MIX-2 | M | 5 styles: Torn paper, Pop print, Zine, Paint box, Old letters. Colours come from the photos, or from the style | All five reach the file |
| MIX-3 | M | Any piece can be moved, resized, tilted, put to the front or back, copied, taken off or changed: cut, print, paper, paint, ink mark, colour. After a change by hand only Shuffle or a new style lays it out again | By touch, mouse, buttons and keys; kept after a reload |
| MIX-4 | M | The first four photos are used. Pressing another in the row adds it; up to four added while on this view go in and the view stays | |
| MIX-5 | M | Download makes the same picture at every size | The file is compared with the screen |
| MIX-6 | M | On a phone a finger scrolls the page over a piece that is not chosen. A tap chooses it, and then it can be dragged | The pieces cover the page, so SLB-7 alone would leave nowhere to scroll |

How it is made (`src/core/mixed.ts`): until something is changed by hand, only the style, the photos and a seed are saved, and `autoMix()` works out the pieces. Photo places are tried at random and scored for overlap and holes; small things go where they hide least. Newsprint is drawn as bars, so nothing in it can be read. Piece colours are saved as `c0` to `c4`, places in the picture's own five colours, so they follow a new style.
| CARD-7 | M | A new scene is printed on a press (`src/motion/printing.ts`): the screen comes down over the photo, the squeegee moves while the drawing is made, then the colours, the lines, and the card lands. New colours are one pull. A press never waits, and reduced motion shows the card at once | Checked by browser test |
| CARD-8 | M | The back (`src/core/cardback.ts`): a message, up to four address lines, one of the person's stamps, an optional postmark, and an edge in the drawing's colours. Each photo's card keeps its own. The front never changes | Kept after a reload |
| CARD-13 | M | The stamp on a card can be another photo than the card's. It is added from the back of the card and leaves the card where it is. It can be cropped there, or designed in Stamps, with a way back to the same card | Checked by browser test |
| CARD-9 | M | Turn over flips the card. The first time, the stamp drops and a hand stamp puts the postmark on (`src/motion/posting.ts`). Stamp again repeats it at another angle. Reduced motion shows it at once | Checked by browser test |
| CARD-10 | M | A download can be the front, the back or both (ZIP), for one card or all | Checked in the files |
| CARD-11 | M | Flip video: an H.264 MP4 in the card's shape, 30 pictures a second, 1080 on the shorter side (720 where that is all the device can write). `src/core/film.ts` draws any moment from its time alone, `src/state/film.ts` encodes it with WebCodecs, `src/core/mp4.ts` writes the file. No sound. A browser without WebCodecs is told so and offered the picture | Checked in the file |
| CARD-12 | M | Both sides in one picture, side by side, or one above the other for wide cards | Checked in the file |
| CARD-5 | M | The same photo and settings always give the same drawing, on the screen and in the file | Checked by unit test |

How it is drawn (`src/core/doodle.ts`): the crop is read at about 240,000 pixels (600 x 400 for 3:2), flattened with a Kuwahara filter, sorted into a few colours and split into shapes. Shapes with no real edge between them are joined. The outlines are traced once, bent by smooth noise and drawn as short pen strokes. Eyes and letters come from a second pass that looks for thin dark strokes. That tracing is the fallback for devices without a graphics chip. Normally the lines come from the pen network (`src/pen/model.ts`, 4.3 MB, loaded when Postcard is first used), at 576 x 384 or the like for other shapes. It runs on its own WebGL2 shaders, not on tfjs, because a general library was many times slower. Its ink also decides which steps in brightness are only shadows, so a shaded object stays one flat colour. The result is a list of shapes, so it is sharp at any size.


#### Saving and undo

| ID | Pri | Requirement | Accept when |
|---|---|---|---|
| SAV-1 | M | Work returns after a reload, in the same browser | Photos, crops, layout, upscaled versions |
| SAV-2 | M | Undo, at least 50 steps; one drag is one step | Undoing Remove brings the photo back |
| SAV-3 | M | Removing every photo stays removed after a reload | |
| SAV-4 | M | Storage full or blocked: the app still works and says work will not be kept | |
| THM-1 | M | Light and dark on every page. Follows the device until the button in the header is pressed, then remembers the choice (`public/theme.js`) | No flash of the wrong colours; both pages agree |
| NAV-1 | M | The browser's Back button closes an open sheet, then returns to the view before (`state/nav.ts`) | A reload keeps the view |

### 4. Quality targets

| Area | Target | Basis |
|---|---|---|
| Import 8 x 12 MP photos, animation off | under 2 s laptop, under 6 s mid-range phone | Prototype: 0.9 s on a test machine. Phone figure is a guess; measure it |
| 4K page export | under 1.5 s laptop | Prototype: 0.4 s with 8 stamps |
| Dragging | no visible lag on a mid-range Android | Check on a real phone |
| First load | under 250 KB of JS, compressed, without TensorFlow.js | Target |
| Accessibility | WCAG 2.1 AA contrast, full keyboard use | Target |
| Browsers | Current Chrome, Edge, Safari, Firefox, iOS Safari, Android Chrome | Only Chromium has been tested so far |

### 5. How to judge it

No analytics are included, to keep the privacy promise. Test with 5 to 8 people instead:

- Do they make and save a stamp in under a minute, without help?
- Do they find Recrop on the slambook?
- Do they post or send the result?

### 6. Open questions

1. Is one slambook page enough, or do people want several?
2. Are captions wanted on the slambook page more than on the stamp?
3. Is ZIP useful on phones, or should "all stamps" use the share sheet?

---

## Part 4. Architecture

### 1. Stack and why

| Choice | Why | Trade-off |
|---|---|---|
| Vite + React + TypeScript | Static app with many linked controls; React keeps panels in step with state | Larger than the vanilla prototype |
| Not Next.js | There is no server work, routing need or SEO content beyond one page | A blog or accounts later would change this |
| Zustand | Small, works outside React, easy to snapshot for undo | |
| Canvas 2D | The same code draws the screen and a 4K file | Accessibility needs separate buttons and labels |
| TensorFlow.js, WebGL | Runs the upscaling models on the device | About 1.4 MB, so it is loaded on demand |
| IndexedDB through idb | Holds photo blobs; localStorage cannot | Browsers may clear it |

Versions on npm on 22 December 2026: vite 8.4.5, react 19.3.1, typescript 7.1.2, zustand 5.1.1, idb 8.0.4, vitest 5.1.2, @playwright/test 1.66.1, @tensorflow/tfjs 4.22.0. These were looked up, not tested together. Install the current stable versions, check peer dependencies, and commit the lockfile. **Pin tfjs to 4.22.0**, the version the models were tested with.

### 2. Folders

```
src/
  core/            no React, no store
    formats.ts     formats, layouts, edges, inks, papers, fonts
    crop.ts        crop maths
    grade.ts       print styles and colour
    edges.ts       perforation masks
    stamp.ts       renderStamp()
    slambook.ts    page themes, tape, stickers
    mixed.ts       mixed media: styles, layout and every piece
    arrange.ts     autoLayout() and the 5 arrangements
    colour.ts      reads each photo's colours and mixes the matched pages
    papers.ts      every page drawn after the first six
    collection.ts  collection layout and drawing
    export.ts      output sizes, makeStamp(), makePage()
    zip.ts         store-only ZIP writer
    canvas.ts      make, resize, toBlob, decode
  upscale/
    model.ts       load tfjs and models
    run.ts         tiling, speed check
    fallback.ts    resize and unsharp
    analyse.ts     sharpness score
  state/
    store.ts       Zustand store and actions
    history.ts     undo
    persist.ts     IndexedDB
    media.ts       blobs, previews and stamp cache (outside the store)
  motion/
    ceremony.ts    punch timeline
    sound.ts       Web Audio
    glide.ts       stamps moving between views
  ui/              React components by view
index.html         the landing page, at /
app/index.html     the app, at /app/
public/models/     slim-x2.json, slim-x4.json, pen.bin, licence
```

Dependencies point one way: `ui` -> `state` -> `core`. `core` imports nothing from the others.

### 3. Data model

```ts
type FormatId = 'p34' | 'p45' | 'sq' | 'land' | 'story' | 'cover' | 'prof' | 'orig';

interface Look {
  format: FormatId;
  layout: 'classic' | 'bleed' | 'frame' | 'air' | 'modern';
  edge: 'perf' | 'fine' | 'scallop' | 'cut' | 'round';
  paper: string; ink: string;
  filter: 'none' | 'vintage' | 'mono' | 'ink' | 'engrave' | 'dots';
  light: number; contrast: number; saturation: number; sharpness: number;
  showName: boolean; showValue: boolean; showCaption: boolean;   // each false by default
  country: string; value: string; caption: string; font: FontId;
  postmark: boolean; place: string; date: string;
}

interface Crop {
  zoom: number;                         // 1 to 4
  x: number; y: number;                 // -1 to 1, a share of the available slack
  quarterTurns: 0 | 1 | 2 | 3;
  angle: number;                        // -20 to 20 degrees
  flip: boolean;
}

interface Photo { id: string; name: string; look: Look; crop: Crop; upscaled?: string; sample: boolean }

type Item = { id: string; x: number; y: number; size: number; rotation: number } & (
  | { kind: 'stamp'; photoId: string }
  | { kind: 'text'; text: string; font: FontId; colour: string }
  | { kind: 'sticker'; sticker: StickerId; colour: string; place?: string; date?: string });

interface Doc {
  version: 1;
  photos: Photo[];
  slambook: { format: FormatId; theme: ThemeId; stick: 'tape' | 'corners' | 'none'; seed: number; touched: boolean; items: Item[] };
  collection: { mode: 'stock' | 'album' | 'sheet' | 'wall'; columns: number; title: string; background: string; names: boolean; format: FormatId | 'auto' };
  mixed: { format: FormatId; style: MixStyle; match: boolean; photos: string[] | null; seed: number; touched: boolean; items: MixItem[] };
  export: { width: 'auto' | '1080' | '1440' | '2160' | 'max'; type: 'png' | 'jpg' | 'webp'; background: string };
}
```

- `Doc` is undoable and saved. Selection, open dialogs and progress are UI state: neither undone nor saved.
- Pages are 1000 units wide. Item positions and sizes are in those units, so a layout draws the same at any resolution.
- Crop `x` and `y` are shares of the slack, not pixels, so a crop survives a change of format or resolution.
- `touched` turns true on the first manual change. Automatic layout runs only while it is false.

### 4. Photos in memory

`media.ts` holds, per photo and version (original or upscaled): the blob, a preview canvas (longest side 1500 px), true width and height, and a sharpness score worked out only when asked for.

1. Decode with `createImageBitmap`; fall back to an `Image` element.
2. Make the preview by halving repeatedly, then one smooth resize. Close the bitmap straight away.
3. Import two photos at a time, but show them in the order picked.
4. Open the full original again only for an export that needs more pixels than the preview has.

Cache drawn stamps by photo, version, width, look and crop. Limit it to about 90 entries, removing the oldest.

### 5. Algorithms

Full working code is in Part 8. Port it and cover it with tests.

#### Crop (`cropMath`, `drawCrop`)

For a window `w x h`, angle `a` and a photo `iw x ih` after quarter turns:

```
bw = w*cos|a| + h*sin|a|
bh = w*sin|a| + h*cos|a|
scale  = max(bw/iw, bh/ih) * zoom
slackX = (iw*scale - bw) / 2
slackY = (ih*scale - bh) / 2
```

The photo then always covers the window. When dragging, turn the pointer movement by `-a` before dividing by the slack.

#### Stamp (`renderStamp`)

`S` = the shorter side, so everything scales. Order: paper, layout decoration, photo in its box (`photoBox`), colour grading, lettering, postmark, edge mask with `destination-in`.

| Edge | Hole spacing |
|---|---|
| Perforated | S/16 |
| Fine teeth | S/26 |
| Scalloped | S/11 |
| Oval | S/17 around the ellipse |

Hole radius is 0.29 x spacing. Round the count so that holes meet exactly at the corners.

#### Grading (`grade`)

- Work in strips of 256 rows to limit memory.
- Engraved line spacing is S/125, halftone is based on S/95.
- Engraved and halftone stamps drawn under 720 px wide turn to zigzags. Draw them at 720 or more, then shrink.

#### Slambook layout (`autoLayout`)

> Replaced. `src/core/arrange.ts` now splits the page again and again into parts, tries hundreds of collages with a seeded generator, and keeps the one that fills the page best with one clear leader and no tiny stamps. Then it swaps pictures so that a strong one leads and similar ones stay apart. Editing words keeps automatic arranging on; moving, resizing or tilting anything turns it off. The text below and the code in Part 8 describe the first version.

Try every column count, keep the one with the largest smallest stamp, then add seeded offsets and tilt. The same seed gives the same page.

#### Export

- Width is 1080, 1440 or 2160. Max for a stamp is where one photo pixel equals one output pixel, and at least 1080. Max for a page is the device limit.
- Area limits used in the prototype: iOS 16.7 MP, Android 36 MP, desktop 64 MP. iOS fails without a useful error above its limit.
- Draw one stamp at a time and free it before the next.
- Load fonts with `document.fonts.load` before drawing, or the wrong font is exported.
- Fill white before JPG.

#### Upscale

| Item | Value |
|---|---|
| Models | ESRGAN slim 2x and 4x, from `@upscalerjs/esrgan-slim` 1.0.0, MIT, stored as 16-bit |
| Input, output | RGB floats, 0 to 255, clamped on output |
| Tiles | columns = ceil(W/184), rows = ceil(H/184), all tiles the same size, 8 px overlap |
| Outside the photo | repeat the edge pixels |
| Output limit | 12 MP phone, 24 MP desktop |
| "Fix a blurry photo" | shrink to 800 px, run 4x, unsharp 0.35 |
| Speed check | time the second tile; if the whole job would pass 75 s, use the fallback |
| Fallback | smooth resize, unsharp 0.9 |

Equal tiles matter: a new tile shape means compiling the GPU programs again.

Decisions already tested, so do not repeat them without a reason:

- The medium model looked no better than slim and is about three times the size.
- WebGPU in tfjs 4.22 differed from WebGL by about 4 levels on average and up to 61. WebGL output matched across tile sizes to within 1 level.
- Fitting tiles to the photo halved the time in one CPU-only test (71 s to 36 s). Speed on real GPUs has not been measured.

Part 8 has the script that makes the model files from the npm package.

#### Soft and small photos

Resize to 1000 px, take the variance of the Laplacian on grey values. Below 60 = soft. Shorter side below 1000 px = small. The threshold was set on five photos, so treat it as a hint and never as a block.

### 6. Undo and saving

- Compare a JSON snapshot of `Doc` 350 ms after the last change; keep at least 50.
- Write the document and blobs to IndexedDB separately. Save blobs once, not on every change.
- Keep a removed photo's blob while undo can still reach it. Delete unreachable blobs on the next start.
- Save samples nowhere.
- Give the saved document a `version` and write a migration when its shape changes.

### 7. Prototype faults to avoid

| Fault | Do this instead |
|---|---|
| Removing every photo and reloading shows the samples again, not an empty page (it used to bring the photos back) | Remember that the samples were dismissed (SAV-3) |
| The stamp was once sized before the tray loaded and covered the buttons below it | Watch the stage area itself for size changes, not only the page |
| Blobs of removed photos stay in IndexedDB for ever | Clean up on start |
| Fonts come from Google's servers | Bundle them, for example with @fontsource, and check each licence |
| All UI and state in one 350-line script | Modules above |
| Heavy drawing on the main thread | Measure first; move it to a worker with OffscreenCanvas only if a real phone stutters |
| HEIC fails in browsers that cannot decode it | Show the clear message; consider a decoder only if users hit it |

### 8. Privacy and security

- No requests carrying photo data. Serve models and fonts from the same site.
- Put file names, captions and slambook text on screen as text, never as HTML.
- Remove photo metadata from exports. Drawing to a canvas already does this; keep a test for GPS data.
- Add a Content Security Policy at deployment and check that tfjs still runs under it.

---

## Part 5. Design

### Idea

A work bench with one tool on it. The bench is pale grey-green, everything on it is printed in one green-black ink, and the big red stamp puncher is what people remember. Red is kept for the puncher, its Punch button, the photo it holds and keyboard focus.

Before this the app was an inland letter in dusty blue paper and blue-black ink.

The first build had a post-box red counter with gold and white buttons and a pink-tinted panel. It was dropped: the red fought with the stamps and the whole looked like a template.

### Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| paper, fold, bg | #e6ebe6 | #18211f | The bench: one flat colour behind everything |
| ink | #1d2b28 | #e2e9e4 | Text, main buttons, everything selected |
| on | #f4f7f4 | #18211f | Text on ink |
| mute | #4c5b56 | #a5b4ad | Notes |
| line | #b7c4bc | #41524d | Borders |
| soft | #d9e1da | #25312e | Resting cards |
| pick | #c9d4cd | #374843 | Selected cards |
| field | #f4f7f4 | #25312e | Text fields |
| enamel | #c3271d | #c3271d | The puncher, the Punch button, the photo in the puncher |
| red | #c3271d | #ff7a6b | Keyboard focus |

These sit in `src/style.css`, over the older ones in `src/shared.css`. The landing page has its own light and dark set at the top of `src/welcome/welcome.css`: pale book pages by day, black ones by night.

Selected means filled or underlined with ink, never a new colour. A switch that is off is hollow. In a panel, buttons are outlined; the filled one is the main step. Corners are 4 px, like cut paper; dialogs 8 px. Check contrast before changing any of these. Ink, paper, page and tape colours for stamps are in Part 8.

### Type

| Use | Font |
|---|---|
| App name | Yatra One |
| Interface and headings | Manrope, with Mukta for Indian scripts |
| Stamps | Rozha One, Yatra One, Oswald, Special Elite, Caveat, Kalam, Gochi Hand, and our own Scrawl (`tools/make-scrawl.py`) |

Interface text is 16 px, notes 14 px. Inputs stay at 16 px or iOS zooms in.

### Sample stamps

Six flat, drawn scenes, made as SVG so no photo rights are involved: beach sunset with palms, fishing boat, white church, cutting chai, monsoon hills, hibiscus. Give each a different layout and ink, so the first screen shows the range.

### Layout

**Phone (under 900 px).** Header with name, sound, undo. Five tabs. Stage with the puncher or the stamp, then the photos and the Punch button, or the tools and the stamps. Choices below. Fixed bottom bar with Add photos and Download, above the safe area.

**Laptop (900 px and up).** Everything in one header. On Stamps: photos on the left, the puncher or the stamp in the middle, choices on the right. On the other views the stage is on the left and controls scroll on the right.

| View | Stage | Controls |
|---|---|---|
| Stamps, punch step | The photo under the puncher, zoom out and in, Punch, photos as white-edged prints | Edge, Shape and turn |
| Stamps, finish step | Stamp, Crop, Punch again, Earlier, Later, Duplicate, Remove, tray | Tabs: Crop, Design, Words, Print & colour, Upscale |
| Slambook | Page, tools for the selected item, tray | Shuffle, Add writing, page, sticking, stickers, shape |
| Collection | Collection | Show as, title, captions, per row, shape |
| Mixed media | Picture, tools for the chosen piece, tray | The chosen piece's own settings, Shuffle, style, colours, add a piece, shape |

Crop and Download are dialogs that open from any view. They trap focus, close with Escape, and return focus.

### The stamping moment

The Punch button plays its own version, about 1600 ms, because the photo is already under the puncher (`playPunch`). While it waits, the puncher stands 3 degrees crooked and its lever is edge on, out of sight. A flicked photo slides on a little and the puncher leans with the hand. Holding the button brings the lever halfway down; letting go cuts, and letting go elsewhere springs it back. On the bite the bench dips 14 px and the small prints hop. The stamp then turns over once in the air, showing its gummed back, and lands with one small bounce. Several photos: `4500 / count`, between 450 and 1500 ms each. Above 10 photos, animate the first 8 only. After Crop > Done: 1900 ms.

| Order | What happens |
|---|---|
| 1 | The whole picture slides onto the counter as a paper print, scaled so that all of it fits |
| 2 | The puncher, an enamelled body with a steel die in the stamp's shape and its lever open, drops in a little crooked and nudges square over the whole picture. The part to be cut shows through its window |
| 3 | The lever swings down and snaps shut: thump and bite, short vibration where supported. The hole is cut and the finished stamp placed in it while hidden |
| 4 | The lever springs open, then the puncher lifts away. The stamp is still sitting in the picture |
| 5 | The stamp pops up out of its hole, with a pop and paper dots, then grows to full size. The rest of the picture drops off the counter |

The stamp's own picture lines up exactly with the print around it (`core/punch.ts`), crop, tilt and zoom included. The puncher must cover the whole print and the shut lever must cover the whole stamp, or the swap is visible. Animate only transform and opacity. A tap on the stage finishes it at once. On the Stamps screen the puncher reaches at most 0.75 of the stamp's short side past the stamp, so a photo zoomed in or pushed far to one side shows from under it.

### Other movement

Added in the first build. All of it stops with reduced motion.

- Stamps glide from their old place to their new one when the view changes (`motion/glide.ts`). The browser's View Transitions were tried and dropped: they block every press for about 0.7 s.
- The stamp tips towards the mouse, and a sideways drag flicks to the next one.
- Slambook items lift, lean with the drag and spring back. Collection stamps move to their new cells when the layout changes.
- The crop screen eases towards each change.

### Sound

Made with Web Audio, no files. Unlock audio on the first tap or key press.

| Sound | Recipe |
|---|---|
| Thump | Sine 170 to 46 Hz over 0.2 s, low-passed noise at 1500 Hz, short 420 to 190 Hz knock, two band-passed clicks at 3400 and 2400 Hz |
| Peel | High-passed noise at 2600 Hz, 0.16 s, quiet |
| Pop | Sine 190 to 620 Hz over 0.09 s, band-passed noise at 1300 Hz |
| Stick | Band-passed noise at 2100 Hz, 240 to 130 Hz tone, 0.06 s |

Silent mode on an iPhone may mute this. Nothing should depend on sound alone.

### Copy

Say what happens, in plain words: "Upscale photo", "Take off", "Use this look on every stamp". Errors say what to do next: "Could not open IMG_2.heic. Try saving as JPG first."

### Leave out

Gradients behind the stage, glass effects, emoji icons, tutorial pop-ups, and any real postal authority's name or emblem.

---

## Part 6. Build plan

One phase per session or two. Each ends with something you can open and try. Do not start a phase while the one before it has failing checks.

### Phase 0: Set up

- [x] Vite, React, TypeScript strict, lint, Vitest, Playwright (390 x 844 touch, 1280 x 800)
- [x] `CLAUDE.md` written from Part 1, under 60 lines, pointing to `STAMPSIE.md`
- [x] The four scripts in Part 1
- [x] Bundled fonts, colour tokens, empty three-tab shell with phone bottom bar
- [x] First commit

**Done when:** all four scripts pass on the empty shell.

### Phase 1: One photo, one stamp

IMP-1 to IMP-4, IMP-6, CROP-1, STY-1, STY-2, STY-5

- [x] `core`: canvas, formats, crop, edges, stamp
- [x] Media store and previews
- [x] Stage, tray, samples, Design and Words tabs

**Done when:** a photo becomes a stamp in every format, layout and edge.

### Phase 2: Crop and styles

CROP-2 to CROP-5, STY-3, STY-4, STY-6, STY-7, IMP-5

- [x] Crop dialog with touch, mouse, wheel and sliders
- [x] Print styles, colour, postmark

**Done when:** crop tests pass at -20°, 0° and 20° with no empty corners.

### Phase 3: Download

DL-1 to DL-7 for one stamp and ZIP

- [x] Export sizes, file types, share sheet, press-and-hold fallback
- [x] ZIP writer

**Done when:** tests open each downloaded file and confirm its size and transparency. *This is a usable first release.*

### Phase 4: Saving and undo

SAV-1 to SAV-4

**Done when:** reload, undo, remove-all and storage-blocked tests pass.

### Phase 5: Slambook

SLB-1 to SLB-7, page export

**Done when:** 1, 5, 12 and 30 stamps lay out well and everything works by touch and by keyboard.

### Phase 6: Collection

COL-1 to COL-4, collection export

### Phase 7: Stamping moment

ANI-1 to ANI-5

**Done when:** screenshots at impact show the stamp fully covered, and reduced motion skips it.

### Phase 8: Upscale

UP-1 to UP-6

- [x] Make the model files with the script in Part 8; add their MIT licence
- [x] Loaded on demand, tiled, progress, Stop
- [x] Speed check and fallback
- [x] Before and after

**Done when:** tiled output matches a single-tile run to within 1 level away from the photo's edges, and tfjs is not in the first bundle.

### Phase 9: Real devices and launch

- [ ] iPhone Safari, Android Chrome, laptop Safari and Firefox, by hand, with the list in Part 7
- [ ] Measure the targets in Part 3 on a real phone and replace the guesses
- [ ] Accessibility pass
- [ ] Icon, link preview image, README with credits
- [ ] Vercel preview, then production once approved

### Later

Several slambook pages, installable offline app, friends signing a page, print-ready PDF.

---

## Part 7. Testing

### Unit tests (Vitest)

| Area | Must check |
|---|---|
| Crop | The window is always covered, for random sizes, zooms, angles and turns |
| Crop | Changing format keeps x, y and zoom |
| Formats | Every HD size in Part 3 table |
| Layout | 1 to 30 stamps: none leaves the page sideways; same seed, same result |
| Layout | Runs only while `touched` is false |
| History | One drag is one step; undoing Remove restores the photo |
| Upscale plan | Output never passes the limit; small gains are marked not useful |
| ZIP | A standard unzip tool opens it, including names in Hindi or Malayalam |
| Migration | An older saved document still opens |

Canvas work needs a real browser, so test pixels in Playwright and not in jsdom.

### Browser tests (Playwright)

Run each at phone and laptop size:

1. Import 1, 5 and 20 photos, plus one broken file.
2. Import at once on page load: no samples remain.
3. Crop from all three views; Cancel, Escape and Done.
4. Download all four types; open each file and check its size.
5. PNG corner pixels are transparent; JPG corners are white.
6. "No words" changes the file but not the saved design.
7. Move, resize and tilt on the slambook, then reload.
8. Remove everything, then reload: still empty.
9. Page never scrolls sideways at 360 px.
10. No network request goes to another site.
11. No console errors.

Fixtures: generate them with a script (gradients, grids, text, an EXIF-rotated JPG, a JPG with GPS data). Do not commit personal photos.

To slow the stamper for screenshots, use the Chrome DevTools Protocol command `Animation.setPlaybackRate`.

CI machines often have no GPU, so the AI upscaler is very slow there. Test one small tile and the fallback in CI. Run the full upscale by hand.

### By hand, on real devices

The prototype was never tested on a real phone or in Safari. Check:

- [ ] Choosing 10 camera photos, including HEIC
- [ ] Pinch to zoom and rotate, without the page zooming
- [ ] Scrolling past the slambook with a finger
- [ ] Sound on the first import, and with silent mode on
- [ ] 4K and Max downloads; where the file ends up
- [ ] Upscaling a small photo: time it and note the phone
- [ ] Switching apps during import and coming back
- [ ] Dark mode, large text, landscape

---

## Part 8. Algorithms (working code)

Working code from the prototype, tested in Chromium. It is compact vanilla JavaScript: port it into typed modules with clear names, and keep the numbers unless a test shows a better one.

Short field names used here, and their names in Part 4:

| Here | Data model |
|---|---|
| `st` with `fmt`, `tpl`, `sat`, `sharp`, `pm` | `Look`: `format`, `layout`, `saturation`, `sharpness`, `postmark` |
| `c` with `z`, `x`, `y`, `q`, `a`, `f` | `Crop`: `zoom`, `x`, `y`, `quarterTurns`, `angle`, `flip` |
| item `t`, `pid`, `s`, `r`, `k`, `col` | `Item`: `kind`, `photoId`, `size`, `rotation`, `sticker`, `colour` |
| item `ar`, `oval` | worked out from the photo's look before drawing; not saved |
| `S` inside drawing code | the stamp's shorter side |

### 1. Constants and helpers

```js
const FORMATS = [
  { k: 'p34', n: 'Portrait 3:4', r: 3 / 4 }, { k: 'p45', n: 'Portrait 4:5', r: 4 / 5 }, { k: 'sq', n: 'Square 1:1', r: 1 },
  { k: 'land', n: 'Landscape 1.91:1', r: 1080 / 566 }, { k: 'story', n: 'Story / Reel 9:16', r: 9 / 16 },
  { k: 'cover', n: 'Reel cover', r: 420 / 654 }, { k: 'prof', n: 'Profile circle', r: 1 }, { k: 'orig', n: 'Uncropped', r: 0 }
];
const TPL = [['classic', 'Classic'], ['bleed', 'Full picture'], ['frame', 'Heritage'], ['air', 'Air mail'], ['modern', 'Modern']];
const EDGES = [['perf', 'Perforated'], ['fine', 'Fine teeth'], ['scallop', 'Scalloped'], ['cut', 'Straight cut'], ['round', 'Oval']];
const FILTERS = [['none', 'Original'], ['vintage', 'Faded print'], ['mono', 'Black & white'], ['ink', 'One ink'], ['engrave', 'Engraved'], ['dots', 'Halftone']];
const INKS = ['#a3142a', '#d8452b', '#b36a00', '#1c5b3f', '#0d6c74', '#1d3f94', '#5a2a7a', '#26222b'];
const PAPERS = ['#ffffff', '#fbf3df', '#fbe3e6', '#dff0f6', '#e9f2dc', '#26222b'];
const FONTS = { rozha: '"Rozha One"', yatra: '"Yatra One"', oswald: 'Oswald', type: '"Special Elite"', caveat: 'Caveat', kalam: 'Kalam', gochi: '"Gochi Hand"' };
const FONT_NAMES = { rozha: 'Heavy serif', yatra: 'Signboard', oswald: 'Condensed', type: 'Typewriter', caveat: 'Quick pen', kalam: 'School pen', gochi: 'Marker' };
const font = (k, px) => `${px}px ${FONTS[k] || FONTS.rozha}, Georgia, serif`;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => { let h = 7; for (const c of String(s)) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const isDark = h => { const [r, g, b] = rgb(h); return r * .3 + g * .59 + b * .11 < 120; };

function fit(ctx, text, fk, px, maxW) {
  ctx.font = font(fk, px); const w = ctx.measureText(text).width;
  if (w > maxW && w) { px *= maxW / w; ctx.font = font(fk, px); }
  return px;
}
function arcText(ctx, text, cx, cy, r, mid, up) {
  const ws = [...text].map(c => ctx.measureText(c).width * 1.08), tot = ws.reduce((a, b) => a + b, 0), d = up ? 1 : -1;
  let a = mid - d * tot / 2 / r;
  ctx.textAlign = 'center';
  [...text].forEach((c, i) => {
    a += d * ws[i] / 2 / r; ctx.save(); ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.rotate(a + d * Math.PI / 2);
    ctx.fillText(c, 0, 0); ctx.restore(); a += d * ws[i] / 2 / r;
  });
}
```

### 2. Stamp: crop, colour, edges, postmark, lettering

`im` is any drawable photo. `renderStamp` returns a canvas that is transparent outside the edge. Draw engraved and halftone stamps at 720 px or wider, then shrink.

```js
// ---------- one stamp ----------
const aspect = (st, c, im) => {
  const f = FORMATS.find(f => f.k === st.fmt) || FORMATS[0];
  if (f.r) return f.r;
  const r = c.q % 2 ? im.height / im.width : im.width / im.height; return clamp(r, .4, 2.5);
};
function photoBox(st, W, H) {
  const S = Math.min(W, H), m = S * .075;
  const bare = st.words === false;
  if (st.edge === 'round') { const k = st.tpl === 'bleed' ? 0 : S * (bare ? .095 : .155); return { x: k, y: k, w: W - 2 * k, h: H - 2 * k, oval: 1 }; }
  if (st.tpl === 'bleed') return { x: 0, y: 0, w: W, h: H };
  if (st.tpl === 'frame') { const k = m + S * .055; return bare ? { x: k, y: k, w: W - 2 * k, h: H - 2 * k, arch: 1 } : { x: k, y: k + S * .1, w: W - 2 * k, h: H - 2 * k - S * .23, arch: 1 }; }
  if (st.tpl === 'air') { const k = m + S * .05; return { x: k, y: k, w: W - 2 * k, h: H - 2 * k - (bare ? 0 : S * .125) }; }
  if (st.tpl === 'modern' && !bare) return { x: m + S * .1, y: m, w: W - 2 * m - S * .1, h: H - 2 * m };
  return { x: m, y: m, w: W - 2 * m, h: H - 2 * m - (bare ? 0 : S * .15) };
}
function cropMath(c, im, w, h) {
  const a = Math.abs(c.a) * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const iw = c.q % 2 ? im.height : im.width, ih = c.q % 2 ? im.width : im.height;
  const bw = w * cs + h * sn, bh = w * sn + h * cs, sc = Math.max(bw / iw, bh / ih) * c.z;
  return { sc, sx: Math.max(0, (iw * sc - bw) / 2), sy: Math.max(0, (ih * sc - bh) / 2) };
}
function drawCrop(ctx, c, im, w, h) {
  const { sc, sx, sy } = cropMath(c, im, w, h);
  ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.translate(w / 2, h / 2); ctx.rotate(c.a * Math.PI / 180); ctx.translate(c.x * sx, c.y * sy);
  if (c.f) ctx.scale(-1, 1);
  ctx.rotate(c.q * Math.PI / 2); ctx.scale(sc, sc); ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore();
}
// Colour work runs in strips, so a 40-megapixel stamp does not need one giant buffer.
function grade(cv, st, S) {
  const { filter: f, light: L, contrast: C, sat: T, sharp: K } = st;
  if (f === 'none' && !L && !C && !T && !K) return;
  const ctx = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height, ink = rgb(st.ink), pap = rgb(isDark(st.paper) ? '#fbf3df' : st.paper);
  let low = null;
  if (K) { const s = mk(Math.min(W / 2, 700), Math.min(W / 2, 700) * H / W); s.getContext('2d').drawImage(cv, 0, 0, s.width, s.height); low = mk(W, H); const g = low.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H); }
  const con = 1 + C / 100, add = L * 1.1, sat = 1 + T / 100, per = S / (f === 'engrave' ? 125 : 95), P2 = Math.PI * 2, soft = Math.max(.16, .7 / per), amt = K / 45;
  for (let y0 = 0; y0 < H; y0 += 256) {
    const h = Math.min(256, H - y0), id = ctx.getImageData(0, y0, W, h), d = id.data, q = low && low.getContext('2d').getImageData(0, y0, W, h).data;
    for (let i = 0, y = y0; y < y0 + h; y++) for (let x = 0; x < W; x++, i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];
      if (q) { r += (r - q[i]) * amt; g += (g - q[i + 1]) * amt; b += (b - q[i + 2]) * amt; }
      r = (r - 128) * con + 128 + add; g = (g - 128) * con + 128 + add; b = (b - 128) * con + 128 + add;
      let l = r * .3 + g * .59 + b * .11;
      if (T) { r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
      if (f === 'mono') r = g = b = (l - 128) * 1.12 + 128;
      else if (f === 'vintage') { r = (l + (r - l) * .72) * .82 + 46; g = (l + (g - l) * .72) * .8 + 36; b = (l + (b - l) * .72) * .68 + 38; }
      else if (f !== 'none') {
        let t = clamp(l / 255, 0, 1);
        if (f === 'engrave') { const w = .5 + .5 * Math.sin(P2 * (y + Math.sin(x / per * .2) * per * .45) / per); t = clamp((t * 1.12 - .06 - w) / soft + .5, 0, 1); }
        else if (f === 'dots') { const p = per * 1.5, u = (x + y) * .7071 / p * P2, v = (x - y) * .7071 / p * P2, w = .5 + .25 * (Math.cos(u) + Math.cos(v)); t = clamp((t * 1.1 - .05 - w) / (soft * .7) + .5, 0, 1); }
        r = ink[0] + (pap[0] - ink[0]) * t; g = ink[1] + (pap[1] - ink[1]) * t; b = ink[2] + (pap[2] - ink[2]) * t;
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    ctx.putImageData(id, 0, y0);
  }
}
function boxPath(ctx, b) {
  ctx.beginPath();
  if (b.oval) ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, 7);
  else if (b.arch) { const k = Math.min(b.h * .3, b.w * .3); ctx.moveTo(b.x, b.y + b.h); ctx.lineTo(b.x, b.y + k); ctx.quadraticCurveTo(b.x, b.y, b.x + b.w / 2, b.y); ctx.quadraticCurveTo(b.x + b.w, b.y, b.x + b.w, b.y + k); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.closePath(); }
  else ctx.rect(b.x, b.y, b.w, b.h);
}
const masks = new Map();
function edgeMask(st, W, H) {
  const k = [st.edge, W, H].join(); let c = masks.get(k);
  if (!c) { c = drawMask(st, W, H); if (W < 1600) masks.set(k, c); if (masks.size > 24) masks.delete(masks.keys().next().value); } return c;
}
function drawMask(st, W, H) {
  const c = mk(W, H), x = c.getContext('2d'), S = Math.min(W, H), e = st.edge; x.fillStyle = '#000';
  const dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  if (e === 'round') {
    x.beginPath(); x.ellipse(W / 2, H / 2, W / 2, H / 2, 0, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out';
    const per = Math.PI * (3 * (W + H) / 2 - Math.sqrt((3 * W + H) * (W + 3 * H)) / 2), n = Math.round(per / (S / 17)), pts = []; let L = 0;
    for (let i = 0; i <= 2000; i++) { const t = i / 2000 * 2 * Math.PI, p = [W / 2 + Math.cos(t) * W / 2, H / 2 + Math.sin(t) * H / 2]; if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); pts.push([p[0], p[1], L]); }
    for (let k = 0, i = 0; k < n; k++) { while (pts[i][2] < L * k / n) i++; dot(pts[i][0], pts[i][1], S / 17 * .29); }
  } else if (e === 'cut') x.fillRect(0, 0, W, H);
  else {
    const p = e === 'fine' ? S / 26 : e === 'scallop' ? S / 11 : S / 16, nx = Math.round(W / p), ny = Math.round(H / p), px = W / nx, py = H / ny, r = p * .29;
    if (e === 'scallop') { const k = p * .5; x.fillRect(k, k, W - 2 * k, H - 2 * k); for (let i = 0; i < nx; i++) { dot((i + .5) * px, k, k); dot((i + .5) * px, H - k, k); } for (let i = 0; i < ny; i++) { dot(k, (i + .5) * py, k); dot(W - k, (i + .5) * py, k); } }
    else { x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i <= nx; i++) { dot(i * px, 0, r); dot(i * px, H, r); } for (let i = 0; i <= ny; i++) { dot(0, i * py, r); dot(W, i * py, r); } }
  }
  return c;
}
function postmark(ctx, R, place, date, col = '#1b1a24') {
  ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = R * .055;
  for (const k of [1, .62]) { ctx.beginPath(); ctx.arc(0, 0, R * k, 0, 7); ctx.stroke(); }
  ctx.textBaseline = 'middle'; let px = R * .27; ctx.font = font('oswald', px); const t = (place || '').toUpperCase(), w = ctx.measureText(t).width; if (w > R * 2.1) ctx.font = font('oswald', px * R * 2.1 / w);
  arcText(ctx, t, 0, 0, R * .81, -Math.PI / 2, true); ctx.font = font('oswald', R * .2); arcText(ctx, '★ ★ ★', 0, 0, R * .81, Math.PI / 2, false);
  ctx.textAlign = 'center'; fit(ctx, date || '', 'oswald', R * .3, R * 1.02); ctx.fillText(date || '', 0, R * .02);
  ctx.lineWidth = R * .06; for (let i = -2; i <= 2; i++) { ctx.beginPath(); for (let x = 0; x <= 24; x++) { const a = R * 1.06 + x * R * .1, b = i * R * .3 + Math.sin(x * .62) * R * .08; x ? ctx.lineTo(a, b) : ctx.moveTo(a, b); } ctx.stroke(); }
}
// im: any drawable photo. W: output width in pixels. Returns a canvas with a transparent outside.
function renderStamp(im, st, c, W, seed = 1) {
  W = Math.round(W); const H = Math.round(W / aspect(st, c, im)), S = Math.min(W, H), out = mk(W, H), x = out.getContext('2d');
  const b = photoBox(st, W, H), dark = isDark(st.paper), txt = dark ? '#fff' : st.ink, m = S * .075;
  x.fillStyle = st.paper; x.fillRect(0, 0, W, H);
  if (st.tpl === 'frame') { x.fillStyle = st.ink; if (b.oval) { x.beginPath(); x.ellipse(W / 2, H / 2, W / 2 - S * .05, H / 2 - S * .05, 0, 0, 7); x.fill(); } else { x.fillRect(m, m, W - 2 * m, H - 2 * m); x.strokeStyle = st.paper; x.lineWidth = S * .005; x.strokeRect(m + S * .018, m + S * .018, W - 2 * m - S * .036, H - 2 * m - S * .036); } }
  if (st.tpl === 'air' && !b.oval) {
    const t = S * .032; x.save(); x.beginPath(); x.rect(m, m, W - 2 * m, H - 2 * m); x.rect(m + t, m + t, W - 2 * m - 2 * t, H - 2 * m - 2 * t); x.clip('evenodd');
    const s = S * .06; for (let i = -Math.ceil(H / s), k = 0; i < W / s + 1; i++, k++) { x.fillStyle = [st.ink, st.paper, '#1d4fa8', st.paper][k % 4]; x.beginPath(); x.moveTo(i * s, H); x.lineTo(i * s + s, H); x.lineTo(i * s + s + H, 0); x.lineTo(i * s + H, 0); x.fill(); } x.restore();
  }
  const ph = mk(b.w, b.h), plain = st.filter === 'none' && !st.light && !st.contrast && !st.sat && !st.sharp; drawCrop(ph.getContext('2d', { willReadFrequently: !plain }), c, im, ph.width, ph.height); grade(ph, st, S);
  x.save(); boxPath(x, b); x.clip(); x.drawImage(ph, b.x, b.y, b.w, b.h); x.restore(); ph.width = ph.height = 1;
  if (st.tpl === 'frame') { boxPath(x, b); x.strokeStyle = st.paper; x.lineWidth = S * .012; x.stroke(); }
  // lettering
  const val = st.value || '', ctry = st.country || '', cap = st.caption || '', F = st.font; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = txt;
  if (st.words === false) { /* picture only */ } else if (b.oval) {
    const col = st.tpl === 'bleed' ? '#fff' : st.tpl === 'frame' ? st.paper : txt, r = S / 2 - S * .1; x.fillStyle = col; x.textBaseline = 'middle';
    if (st.tpl === 'bleed') { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = S * .02; }
    if (Math.abs(W - H) < 3) { fit(x, ctry, F, S * .075, S * 1.05); arcText(x, ctry, W / 2, H / 2, r, -Math.PI / 2, true); const low = [cap, val].filter(Boolean).join('  ·  '); fit(x, low, F, S * .068, S * 1.05); arcText(x, low, W / 2, H / 2, r, Math.PI / 2, false); }
    else { x.textAlign = 'center'; fit(x, ctry, F, S * .07, W * .34); x.fillText(ctry, W / 2, S * .102); fit(x, val, F, S * .08, W * .3); x.fillText(val, W / 2, H - S * .1); }
    x.shadowBlur = 0; x.shadowColor = 'transparent';
  } else if (st.tpl === 'bleed') {
    const g = x.createLinearGradient(0, H - S * .42, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); x.fillStyle = g; x.fillRect(0, H - S * .42, W, S * .42);
    x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = S * .025; x.textAlign = 'right'; fit(x, val, F, S * .19, W * .5); x.fillText(val, W - m * 1.2, m * 1.1 + S * .145);
    x.textAlign = 'left'; fit(x, ctry, F, S * .088, W - m * 2.6); x.fillText(ctry, m * 1.3, H - m * 1.25 - (cap ? S * .065 : 0)); fit(x, cap, F, S * .052, W - m * 2.6); x.fillText(cap, m * 1.3, H - m * 1.25); x.shadowBlur = 0; x.shadowColor = 'transparent';
  } else if (st.tpl === 'frame') {
    x.fillStyle = st.paper; x.textAlign = 'center'; fit(x, ctry, F, S * .078, W - 2 * m - S * .12); x.textBaseline = 'middle'; x.fillText(ctry, W / 2, m + S * .1);
    const by = b.y + b.h + S * .072, bw = S * .15; for (const k of [m + S * .035, W - m - S * .035 - bw]) { x.fillStyle = st.paper; x.fillRect(k, by - S * .046, bw, S * .092); x.fillStyle = dark ? '#fff' : st.ink; fit(x, val, F, S * .078, bw * .84); x.fillText(val, k + bw / 2, by + S * .004); }
    x.fillStyle = st.paper; fit(x, cap, F, S * .06, W - 2 * m - 2 * bw - S * .12); x.fillText(cap, W / 2, by + S * .004);
  } else if (st.tpl === 'modern') {
    x.textBaseline = 'middle'; x.save(); x.translate(m + S * .042, H - m); x.rotate(-Math.PI / 2); fit(x, ctry, F, S * .07, b.h * .52); const w = x.measureText(ctry).width; x.fillText(ctry, 0, 0); fit(x, cap, F, S * .044, b.h - w - S * .3); x.globalAlpha = .75; x.fillText(cap, w + S * .04, 0); x.globalAlpha = 1; x.textAlign = 'right'; fit(x, val, F, S * .1, S * .2); x.fillText(val, b.h, 0); x.restore();
  } else {
    const by = b.y + b.h, bh = H - m - (st.tpl === 'air' ? S * .035 : 0) - by, aw = b.w; x.textBaseline = 'middle'; x.textAlign = 'right'; fit(x, val, F, S * .12, aw * .32); const vw = x.measureText(val).width; x.fillText(val, b.x + b.w, by + bh * .58);
    x.textAlign = 'left'; const mw = aw - vw - S * .04; fit(x, ctry, F, S * .068, mw); x.fillText(ctry, b.x, by + bh * (cap ? .42 : .58)); if (cap) { x.globalAlpha = .78; fit(x, cap, F, S * .044, mw); x.fillText(cap, b.x, by + bh * .82); x.globalAlpha = 1; }
  }
  if (st.pm) { const r = rng(hash(seed)), R = S * .2; x.save(); x.globalAlpha = .78; x.globalCompositeOperation = 'multiply'; x.translate(S * (.17 + r() * .06), S * (.2 + r() * .07)); x.rotate(-.35 + r() * .5); postmark(x, R, st.place, st.date); x.restore(); }
  x.globalCompositeOperation = 'destination-in'; x.drawImage(edgeMask(st, W, H), 0, 0); x.globalCompositeOperation = 'source-over';
  return out;
}
```

### 3. Stickers

```js
// ---------- small drawn stickers (unit box, centred) ----------
const STICKERS = { heart: 'Heart', star: 'Star', flower: 'Flower', smile: 'Smiley', bolt: 'Bolt', arrow: 'Arrow', squiggle: 'Squiggle', mark: 'Postmark' };
function sticker(ctx, k, s, col, it) {
  ctx.save(); ctx.scale(s, s); ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = ctx.strokeStyle = col; const P = d => new Path2D(d);
  const cut = d => { ctx.strokeStyle = '#fff'; ctx.lineWidth = .16; ctx.stroke(P(d)); ctx.fill(P(d)); };
  if (k === 'heart') cut('M0 .4C-.62-.02-.4-.46-.14-.4-.04-.38 0-.26 0-.22 0-.26 .04-.38 .14-.4 .4-.46 .62-.02 0 .4z');
  if (k === 'star') cut('M0-.45L.13-.15 .45-.13 .2 .09 .28 .41 0 .23-.28 .41-.2 .09-.45-.13-.13-.15z');
  if (k === 'bolt') cut('M.1-.45L-.27 .06H-.03L-.12 .45 .27-.1H.03z');
  if (k === 'flower') { const d = [0, 1, 2, 3, 4].map(i => { const a = i * 1.2566 - 1.57, x = Math.cos(a) * .25, y = Math.sin(a) * .25; return `M${x + .19} ${y}A.19 .19 0 1 1 ${x - .19} ${y}A.19 .19 0 1 1 ${x + .19} ${y}`; }).join(''); cut(d); ctx.fillStyle = '#ffc42e'; ctx.beginPath(); ctx.arc(0, 0, .14, 0, 7); ctx.fill(); }
  if (k === 'smile') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, .48, 0, 7); ctx.fill(); ctx.fillStyle = '#ffc42e'; ctx.beginPath(); ctx.arc(0, 0, .41, 0, 7); ctx.fill(); ctx.fillStyle = ctx.strokeStyle = '#2a1a10'; for (const e of [-.14, .14]) { ctx.beginPath(); ctx.ellipse(e, -.1, .04, .07, 0, 0, 7); ctx.fill(); } ctx.lineWidth = .05; ctx.beginPath(); ctx.arc(0, .02, .21, .3, 2.84); ctx.stroke(); }
  ctx.lineWidth = .07; ctx.strokeStyle = col;
  if (k === 'arrow') ctx.stroke(P('M-.42 .2C-.3-.3 .1-.35 .36 .08M.4-.16L.38 .1 .12 .06'));
  if (k === 'squiggle') ctx.stroke(P('M-.46 .05Q-.35-.2-.23 .05T0 .05 .23 .05 .46 .05'));
  if (k === 'mark') { ctx.globalAlpha = .75; ctx.translate(-.18, 0); postmark(ctx, .27, it.place || 'GOA', it.date || '', col); }
  ctx.restore();
}
```

### 4. Slambook page

Units: the page is 1000 wide. Scale the canvas context, then draw: `pageBase`, then each item in order.

The first six pages are below. The others are in `src/core/papers.ts`. They are drawn by code too, never from a picture file, and look the same at every size.

```js
// ---------- slambook page: 1000 units wide ----------
const THEMES = [['ruled', 'Ruled notebook'], ['pink', 'Pink diary'], ['kraft', 'Kraft album'], ['graph', 'Graph paper'], ['night', 'Night album'], ['sky', 'Inland letter']];
const PENS = { ruled: '#1d3f94', pink: '#a3143f', kraft: '#3a2113', graph: '#1d3f94', night: '#ffe9b0', sky: '#123f7a' };
const TAPES = ['#ffd257', '#ff9db5', '#8fd3e6', '#b9dd8b', '#f6a56b'];
const stampAR = it => it.ar || .8;
function pageBase(x, theme, H) {
  const W = 1000, r = rng(11), line = (a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  x.fillStyle = { ruled: '#fffef8', pink: '#ffc2d3', kraft: '#c69a68', graph: '#fdfefe', night: '#1d1a26', sky: '#a9d6ee' }[theme]; x.fillRect(0, 0, W, H);
  if (theme === 'ruled') { x.strokeStyle = '#b9d4ee'; x.lineWidth = 1.6; for (let y = 130; y < H; y += 38) line(0, y, W, y); x.strokeStyle = '#ee6f7c'; x.lineWidth = 2.4; line(92, 0, 92, H); x.fillStyle = 'rgba(40,20,30,.2)'; for (let y = 80; y < H - 40; y += (H - 160) / 3) { x.beginPath(); x.arc(42, y, 15, 0, 7); x.fill(); } }
  if (theme === 'pink') { x.fillStyle = 'rgba(255,255,255,.42)'; for (let y = 24, k = 0; y < H + 20; y += 48, k++) for (let a = k % 2 * 30 + 14; a < W; a += 60) { x.beginPath(); x.arc(a, y, 7, 0, 7); x.fill(); } x.fillStyle = '#fff7f9'; x.beginPath(); x.roundRect(34, 34, W - 68, H - 68, 34); x.fill(); x.strokeStyle = '#ef5b87'; x.lineWidth = 4; x.setLineDash([16, 12]); x.beginPath(); x.roundRect(50, 50, W - 100, H - 100, 24); x.stroke(); x.setLineDash([]); }
  if (theme === 'kraft' || theme === 'night') { for (let i = 0; i < 1500; i++) { x.fillStyle = theme === 'kraft' ? (r() < .5 ? 'rgba(80,45,15,.16)' : 'rgba(255,235,200,.2)') : 'rgba(255,255,255,.05)'; x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 6); x.fillRect(0, 0, 4 + r() * 12, 1.5); x.restore(); } x.strokeStyle = theme === 'kraft' ? 'rgba(255,248,230,.75)' : 'rgba(255,233,176,.4)'; x.lineWidth = 3; x.setLineDash([12, 9]); x.strokeRect(28, 28, W - 56, H - 56); x.setLineDash([]); }
  if (theme === 'graph') { x.strokeStyle = '#cfe4ee'; x.lineWidth = 1; for (let a = 0; a < W; a += 25) line(a, 0, a, H); for (let a = 0; a < H; a += 25) line(0, a, W, a); x.strokeStyle = '#9cc8dc'; for (let a = 0; a < W; a += 125) line(a, 0, a, H); for (let a = 0; a < H; a += 125) line(0, a, W, a); }
  if (theme === 'sky') { const s = 34; x.save(); x.beginPath(); x.rect(0, 0, W, H); x.rect(26, 26, W - 52, H - 52); x.clip('evenodd'); for (let i = -Math.ceil(H / s), k = 0; i < W / s + 1; i++, k++) { x.fillStyle = ['#d8322f', '#fff', '#1d4fa8', '#fff'][k & 3]; x.beginPath(); x.moveTo(i * s, H); x.lineTo(i * s + s, H); x.lineTo(i * s + s + H, 0); x.lineTo(i * s + H, 0); x.fill(); } x.restore(); }
}
function tape(x, it, w, h, stick) {
  const r = rng(hash(it.id));
  if (stick === 'tape') { const t = TAPES[Math.floor(r() * 5)], n = w > 330 && r() < .5 ? [[-w * .46, -h * .47, -.75], [w * .46, -h * .47, .75]] : [[(r() - .5) * w * .3, -h / 2, (r() - .5) * .3]];
    for (const [a, b, q] of n) { const L = clamp(w * .36, 50, 130), k = L * .3; x.save(); x.translate(a, b); x.rotate(q); x.globalAlpha = .8; x.fillStyle = t; x.beginPath(); x.moveTo(-L / 2, -k / 2); x.lineTo(L / 2, -k / 2); for (let i = 1; i <= 6; i++) x.lineTo(L / 2 - (i % 2) * k * .13, -k / 2 + k * i / 6); x.lineTo(-L / 2, k / 2); for (let i = 1; i <= 6; i++) x.lineTo(-L / 2 + (i % 2) * k * .13, k / 2 - k * i / 6); x.fill(); x.globalAlpha = .35; x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) x.fillRect(-L * .4 + i * L * .18, -k / 2, L * .06, k); x.restore(); } }
  if (stick === 'corners' && !it.oval) { const k = Math.min(w, h) * .17, g = 7; x.fillStyle = '#26222b'; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = a * (w / 2 + g), Y = b * (h / 2 + g); x.beginPath(); x.moveTo(X, Y); x.lineTo(X - a * k, Y); x.lineTo(X, Y - b * k); x.fill(); } }
}
function textSize(x, it) { x.font = font(it.font, it.s); const L = (it.text || ' ').split('\n'); return { w: Math.max(...L.map(l => x.measureText(l).width), 20), h: L.length * it.s * 1.12, L }; }
function drawItem(x, it, stick, cv) {
  x.save(); x.translate(it.x, it.y); x.rotate(it.r);
  if (it.t === 'stamp' && cv) { const w = it.s, h = w / stampAR(it), k = Math.hypot(x.getTransform().a, x.getTransform().b); x.save(); x.shadowColor = 'rgba(30,12,16,.42)'; x.shadowBlur = 13 * k; x.shadowOffsetX = 3 * k; x.shadowOffsetY = 6 * k; x.drawImage(cv, -w / 2, -h / 2, w, h); x.restore(); tape(x, it, w, h, stick); }
  if (it.t === 'text') { const { h, L } = textSize(x, it); x.fillStyle = it.col; x.textAlign = 'center'; x.textBaseline = 'middle'; L.forEach((l, i) => x.fillText(l, 0, -h / 2 + (i + .5) * it.s * 1.12)); }
  if (it.t === 'sticker') sticker(x, it.k, it.s, it.col, it);
  x.restore();
}
// Lays every stamp out in loose, tilted rows that fill the page.
function autoLayout(stamps, H, seed) {
  const n = stamps.length; if (!n) return; const r = rng(seed), wide = H < 800, L = 70, T = wide ? 105 : 165, w = 1000 - 2 * L, h = H - T - (wide ? 60 : 125);
  let best = { v: 0 }; for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), cw = w / c, ch = h / rows; let v = Infinity; for (const s of stamps) v = Math.min(v, Math.min(cw, ch * stampAR(s)) ** 2 / stampAR(s)); if (v > best.v) best = { v, c, rows, cw, ch }; }
  stamps.forEach((s, i) => {
    const row = Math.floor(i / best.c), inRow = Math.min(best.c, n - row * best.c), a = stampAR(s), k = n === 1 ? .84 : 1 + r() * .13;
    s.s = Math.min(best.cw, best.ch * a) * k; s.x = 500 + (i % best.c - (inRow - 1) / 2) * best.cw + (r() - .5) * best.cw * .08; s.y = T + (row + .5) * best.ch + (r() - .5) * Math.max(best.ch * .07, (best.ch - s.s / a) * .5);
    s.r = (r() - .5) * (n === 1 ? .1 : .26); s.x = clamp(s.x, 32 + s.s / 2, 968 - s.s / 2);
  });
}
```

### 5. Collection

Order: `colLayout`, `colBase`, `colCell` for each stamp, `colTop`. For the mint sheet, draw every stamp with a straight edge and the first stamp's format.

```js
// ---------- collection ----------
const COLS = [['stock', 'Stock book'], ['album', 'Album page'], ['sheet', 'Mint sheet'], ['wall', 'Plain wall']];
const WALLS = ['#d7262e', '#ffffff', '#26222b', '#1d3f94', '#ffc42e', '#ffb3c7', '#0d6c74', '#c69a68'];
// list: [{p, ar}]. Returns page height and cells, in units where the page is 1000 wide.
function colLayout(o, list, fixedAR) {
  const n = list.length, sheet = o.mode === 'sheet', M = o.mode === 'album' ? 92 : 56, gap = sheet ? 0 : o.mode === 'stock' ? 26 : 34, cap = o.mode === 'album' && o.names ? 34 : 0, head = o.title ? (o.mode === 'album' ? 150 : 118) : M, foot = o.mode === 'album' ? 80 : M;
  const ars = list.map(l => l.ar), cellAR = sheet ? (ars[0] || .8) : Math.max(.56, Math.min(...ars, 1.2)), try_ = c => { const rows = Math.max(1, Math.ceil(n / c)), cw = (1000 - 2 * M - gap * (c - 1)) / c; let ch = cw / cellAR; if (fixedAR) ch = Math.min(ch, (1000 / fixedAR - head - foot - (rows - 1) * gap - rows * cap) / rows); return { c, rows, cw, ch, v: Math.min(cw, ch * cellAR) }; };
  let g; if (o.cols) g = try_(Math.min(o.cols, Math.max(1, n))); else { g = try_(1); const lim = fixedAR ? n : Math.ceil(Math.sqrt(n * 1.1)); for (let c = 2; c <= lim; c++) { const t = try_(c); if (fixedAR ? t.v > g.v : c === lim) g = t; } }
  const body = g.rows * (g.ch + cap) + (g.rows - 1) * gap, H = fixedAR ? 1000 / fixedAR : head + body + foot, top = head + Math.max(0, (H - head - foot - body) / 2), cw = sheet ? Math.min(g.cw, g.ch * cellAR) : g.cw;
  const cells = list.map((l, i) => { const row = Math.floor(i / g.c), inRow = o.mode === 'stock' || sheet ? g.c : Math.min(g.c, n - row * g.c), cx = 500 + (i % g.c - (inRow - 1) / 2) * (cw + gap), y = top + row * (g.ch + cap + gap), w = Math.min(cw, g.ch * l.ar), h = w / l.ar; return { p: l.p, x: cx, y: y + g.ch / 2 + (o.mode === 'stock' ? (g.ch - h) / 2 : 0), w, h, cellY: y, cellH: g.ch }; });
  return { H, cells, rows: g.rows, c: g.c, top, ch: g.ch, cw, gap, cap, head };
}
function colBase(x, o, L) {
  const { H } = L, dark = o.mode === 'stock' || (o.mode === 'wall' && isDark(o.bg)), ink = o.mode === 'album' ? '#5a2a1c' : o.mode === 'sheet' ? '#1d3f94' : dark ? '#fff' : '#26222b';
  x.fillStyle = o.mode === 'stock' ? '#1b191f' : o.mode === 'album' ? '#fffaf0' : o.mode === 'sheet' ? '#fff' : o.bg; x.fillRect(0, 0, 1000, H);
  if (o.mode === 'album') { x.strokeStyle = ink; x.lineWidth = 5; x.strokeRect(30, 30, 940, H - 60); x.lineWidth = 1.6; x.strokeRect(41, 41, 918, H - 82); }
  if (o.mode === 'stock') for (let r = 0; r < L.rows; r++) { const y = L.top + r * (L.ch + L.gap); x.fillStyle = '#2a272f'; x.fillRect(26, y + L.ch * .62, 948, L.ch * .42 + 6); }
  if (o.title) { x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, o.title, 'yatra', o.mode === 'album' ? 54 : 50, 800); x.fillText(o.title, 500, o.mode === 'album' ? 100 : 62); }
}
function colCell(x, o, c, cv, name) {
  const k = Math.hypot(x.getTransform().a, x.getTransform().b), l = c.x - c.w / 2, t = c.y - c.h / 2;
  if (o.mode === 'album') { x.strokeStyle = '#b79c86'; x.lineWidth = 1.5; x.strokeRect(l - 9, t - 9, c.w + 18, c.h + 18); if (o.names && name) { x.fillStyle = '#5a2a1c'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, name, 'caveat', 26, c.w); x.fillText(name, c.x, t + c.h + 30); } }
  x.save(); if (o.mode !== 'sheet') { x.shadowColor = 'rgba(20,8,12,.4)'; x.shadowBlur = 10 * k; x.shadowOffsetY = 4 * k; } x.drawImage(cv, l, t, c.w, c.h); x.restore();
}
function colTop(x, o, L) {
  if (o.mode === 'stock') for (let r = 0; r < L.rows; r++) { const y = L.top + r * (L.ch + L.gap) + L.ch * .74; x.fillStyle = 'rgba(255,255,255,.17)'; x.fillRect(26, y, 948, L.ch * .3 + 6); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(26, y, 948, 2); }
  if (o.mode === 'sheet' && L.cells.length) {
    const x0 = L.cells[0].x - L.cells[0].w / 2, x1 = x0 + L.c * L.cw, y0 = L.top, y1 = y0 + L.rows * L.ch, d = Math.min(L.cw, L.ch) / 20; x.fillStyle = 'rgba(38,34,43,.62)';
    const dot = (a, b) => { x.beginPath(); x.arc(a, b, d * .24, 0, 7); x.fill(); };
    for (let c = 0; c <= L.c; c++) for (let y = y0; y < y1; y += d) dot(x0 + c * L.cw, y); for (let r = 0; r <= L.rows; r++) for (let a = 14; a < 992; a += d) dot(a, y0 + r * L.ch);
  }
}
```

### 6. Upscaling

The prototype loads tfjs from a CDN. In the rebuild, use a dynamic `import()` of the pinned package instead.

```js
// Photo upscaling in the browser. Models: ESRGAN from UpscalerJS (Kevin Scott, MIT licence), half precision.
const CDN = 'https://cdn.jsdelivr.net/npm/@tensorflow/', nets = {}; let tfLoad = null;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('library')); document.head.append(s); });
// WebGL only: tfjs 4.22's WebGPU backend gave visibly different pixels for these models when tested.
const loadTf = () => tfLoad ||= (async () => {
  await script(CDN + 'tfjs@4.22.0/dist/tf.min.js'); const tf = self.tf; tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 15e7); await tf.ready(); return tf;
})().catch(e => { tfLoad = null; throw e; });
const loadNet = name => nets[name] ||= fetchNet(name).catch(e => { delete nets[name]; throw e; });
async function fetchNet(name) {
  const tf = await loadTf();
  if (tf.getBackend() === 'cpu') throw new Error('no-gpu');
  const r = await fetch(`models/${name}.json`); if (!r.ok) throw new Error('model');
  const j = await r.json(), bin = atob(j.data), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
  return tf.loadLayersModel(tf.io.fromMemory({ modelTopology: j.modelTopology, weightSpecs: j.weightSpecs, weightData: u.buffer }));
}
// Runs a network tile by tile. Tiles overlap by `pad`, and edge pixels repeat outside the picture.
// `limit` is the most seconds it may take, judged from the tiles after the first (which also compiles shaders).
async function runNet(src, scale, name, tick, stop, limit = Infinity) {
  const net = await loadNet(name), tf = self.tf, W = src.width, H = src.height, pad = 8, X = Math.ceil(W / 184), Y = Math.ceil(H / 184), TW = Math.ceil(W / X), TH = Math.ceil(H / Y), NW = TW + 2 * pad, NH = TH + 2 * pad;   // tiles are cut to fit, so none is mostly padding
  const s = src.getContext('2d').getImageData(0, 0, W, H).data, out = mk(W * scale, H * scale), g = out.getContext('2d');
  const total = X * Y; let done = 0, t0 = 0;
  for (let ty = 0; ty < H; ty += TH) for (let tx = 0; tx < W; tx += TW) {
    if (stop.on) throw new Error('stopped');
    const f = new Float32Array(NW * NH * 3);
    for (let y = 0, k = 0; y < NH; y++) { const sy = clamp(ty + y - pad, 0, H - 1) * W; for (let x = 0; x < NW; x++, k += 3) { const i = (sy + clamp(tx + x - pad, 0, W - 1)) * 4; f[k] = s[i]; f[k + 1] = s[i + 1]; f[k + 2] = s[i + 2]; } }
    const w = Math.min(TW, W - tx) * scale, h = Math.min(TH, H - ty) * scale;
    const t = tf.tidy(() => net.predict(tf.tensor4d(f, [1, NH, NW, 3])).slice([0, pad * scale, pad * scale, 0], [1, h, w, 3]).clipByValue(0, 255)), d = await t.data(); t.dispose();
    const im = new ImageData(w, h), o = im.data; for (let i = 0, k = 0; k < d.length; i += 4, k += 3) { o[i] = d[k]; o[i + 1] = d[k + 1]; o[i + 2] = d[k + 2]; o[i + 3] = 255; }
    g.putImageData(im, tx * scale, ty * scale); tick(++done / total);
    if (done === 1) t0 = performance.now(); else if (done === 2 && total > 3 && (performance.now() - t0) / 1000 * total > limit) throw new Error('slow');
    await new Promise(r => setTimeout(r));
  }
  return out;
}
// Shrinks in halves so nothing shimmers; the first halving reads straight from the photo, with no full-size copy.
const resized = (im, w, h) => { let c = im, W = im.width, H = im.height; while (W > w * 2.2) { W = Math.round(W / 2); H = Math.round(H / 2); const d = mk(W, H); d.getContext('2d').drawImage(c, 0, 0, W, H); c = d; } const d = mk(w, h), g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, d.width, d.height); return d; };
function unsharp(cv, amt) {
  const W = cv.width, H = cv.height, s = resized(cv, W / 2, H / 2), low = mk(W, H), g = cv.getContext('2d'), q = low.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, W, H);
  for (let y = 0; y < H; y += 256) { const h = Math.min(256, H - y), a = g.getImageData(0, y, W, h), d = a.data, b = q.getImageData(0, y, W, h).data; for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i] += (d[i] - b[i]) * amt; g.putImageData(a, 0, y); }
  return cv;
}
// How the job will run for one photo: the size it starts from and the size it ends at.
function upscalePlan(mode, w, h, maxArea) {
  const scale = mode === '2x' ? 2 : 4; let k = 1;
  if (mode === 'blur') k = Math.min(1, 800 / Math.max(w, h));
  k = Math.min(k, Math.sqrt(maxArea / (w * h)) / scale); if (mode !== 'blur') k = Math.min(1, k);
  const iw = Math.round(w * k), ih = Math.round(h * k);
  return { scale, iw, ih, ow: iw * scale, oh: ih * scale, useful: mode === 'blur' || iw * scale > w * 1.05 };
}
async function upscale(im, mode, maxArea, tick, stop) {
  const p = upscalePlan(mode, im.width, im.height, maxArea), src = resized(im, p.iw, p.ih);
  try { const out = await runNet(src, p.scale, `slim-x${p.scale}`, tick, stop, 75); return { cv: mode === 'blur' ? unsharp(out, .35) : out, ai: true }; }
  catch (e) { if (e.message === 'stopped') throw e; console.warn('AI upscaler unavailable:', e.message); return { cv: unsharp(resized(src, p.ow, p.oh), .9), ai: false }; }
}
// Variance of the Laplacian on a small grey copy: low means few crisp edges.
function sharpness(im) {
  const k = 1000 / Math.max(im.width, im.height), c = resized(im, im.width * Math.min(1, k), im.height * Math.min(1, k)), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  let s = 0, q = 0, n = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, v = g[i - 1] + g[i + 1] + g[i - W] + g[i + W] - 4 * g[i]; s += v; q += v * v; n++; }
  return q / n - (s / n) ** 2;
}
// Gets the upscaler ready in the background, so the first press does not wait for it.
const warmUp = () => Promise.all([loadNet('slim-x4'), loadNet('slim-x2')]).catch(() => {});
```

#### Making the model files

Save as `tools/convert-models.py`. It writes two files of about 0.6 MB each. Keep the package's MIT licence beside them.

```python
"""Rebuild public/models/*.json from the @upscalerjs/esrgan-slim npm package.

  npm pack @upscalerjs/esrgan-slim@1.0.0 && tar xzf upscalerjs-esrgan-slim-1.0.0.tgz
  pip install numpy
  python tools/convert-models.py package public/models

Weights go from 32-bit to 16-bit and are stored as base64 inside JSON.
"""
import base64, json, sys
from pathlib import Path
import numpy as np

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
for scale in ("x2", "x4"):
    d = src / "models" / scale
    model = json.loads((d / "model.json").read_text())
    raw = (d / "group1-shard1of1.bin").read_bytes()
    pos, specs, packed = 0, [], b""
    for w in model["weightsManifest"][0]["weights"]:
        assert w["dtype"] == "float32" and "quantization" not in w, w
        n = int(np.prod(w["shape"]))
        a = np.frombuffer(raw, "<f4", n, pos)
        pos += 4 * n
        packed += a.astype("<f2").tobytes()
        specs.append({**w, "quantization": {"dtype": "float16", "original_dtype": "float32"}})
    assert pos == len(raw), "weights left over"
    path = out / f"slim-{scale}.json"
    path.write_text(json.dumps({"modelTopology": model["modelTopology"], "weightSpecs": specs, "data": base64.b64encode(packed).decode()}))
    print(path, path.stat().st_size, "bytes")
```

### 7. Stamping animation and sound

This is the prototype's version. The app now uses the punch described in Part 5 (`motion/ceremony.ts`, `core/punch.ts`).

```js
// The stamping moment: a wooden stamper lands on the photo and lifts off a finished stamp. Sounds are made here, with no audio files.
let audio = null, soundOn = true; try { soundOn = localStorage.getItem('daakbook-sound') !== 'off'; } catch {}
const wake = () => { try { audio ||= new (self.AudioContext || self.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch {} };
for (const e of ['pointerup', 'keydown']) addEventListener(e, wake, { passive: true });
function noise(t, len, type, freq, vol) {
  const b = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(audio.destination); s.start(t);
}
function tone(t, from, to, len, vol) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); }
function sound(kind) {
  if (!soundOn) return; wake(); if (!audio || audio.state !== 'running') return; const t = audio.currentTime + .005;
  if (kind === 'thump') { tone(t, 170, 46, .2, .8); noise(t, .09, 'lowpass', 1500, .75); tone(t + .012, 420, 190, .05, .16); noise(t + .1, .05, 'lowpass', 700, .25); }
  if (kind === 'peel') noise(t, .16, 'highpass', 2600, .16);
  if (kind === 'stick') { noise(t, .05, 'bandpass', 2100, .5); tone(t, 240, 130, .06, .2); }
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
let skipAll = false;
// box: the element that holds photo, stamp and stamper, stacked. ms: length of the whole moment.
async function ceremony(box, photo, w, h, ms) {
  const raw = box.querySelector('.raw'), tool = box.querySelector('.stamper'), stamp = box.querySelector('canvas:not(.raw)');
  if (still.matches) { sound('thump'); return; }
  raw.width = photo.width; raw.height = photo.height; raw.getContext('2d').drawImage(photo, 0, 0); for (const e of [raw, tool]) { e.style.width = w + 'px'; e.style.height = h + 'px'; e.hidden = false; } tool.style.setProperty('--u', Math.min(w, h) + 'px'); stamp.style.visibility = 'hidden';
  const run = (el, k, d, easing, fill = 'forwards') => el.animate(k, { duration: Math.max(1, d), easing, fill }), all = [];
  const step = async a => { all.push(a); if (skipAll) a.finish(); await a.finished.catch(() => {}); };
  try {
    all.push(run(raw, [{ transform: 'translateY(16px) rotate(-3deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms * .2, 'ease-out'));
    await step(run(tool, [{ transform: 'translateY(-125%) rotate(-9deg)', opacity: 1 }, { transform: 'translateY(-34%) rotate(-3deg)', opacity: 1, offset: .55, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: 'none', opacity: 1 }], ms * .42, 'ease-out'));
    sound('thump'); navigator.vibrate?.(18); raw.hidden = true; stamp.style.visibility = '';
    run(box, [{ transform: 'none' }, { transform: 'translateY(5px) scale(.985)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], ms * .22, 'ease-out', 'none');
    await step(run(tool, [{ transform: 'none' }, { transform: 'scale(.975,.955)' }, { transform: 'none' }], ms * .16, 'ease-out'));
    sound('peel'); chads(box, w, h, ms);
    await step(run(tool, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-120%) rotate(7deg)', opacity: 1, offset: .9 }, { transform: 'translateY(-130%) rotate(8deg)', opacity: 0 }], ms * .38, 'cubic-bezier(.4,0,.7,1)'));
  } finally { stamp.style.visibility = ''; raw.hidden = tool.hidden = true; for (const a of all) a.cancel(); }
}
// The little paper dots punched out of the edge.
function chads(box, w, h, ms) {
  const n = ms > 500 ? 26 : 10; for (let i = 0; i < n; i++) { const d = document.createElement('i'), side = i % 4, k = Math.random() - .5, x = side < 2 ? k * w : (side - 2.5) * w, y = side < 2 ? (side - .5) * h : k * h, s = 5 + Math.random() * 5; d.className = 'chad'; d.style.width = d.style.height = s + 'px'; box.append(d); const a = d.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 1 }, { transform: `translate(${x * 1.18}px,${y * 1.12 - 24}px)`, opacity: 1, offset: .35 }, { transform: `translate(${x * 1.3}px,${y * 1.15 + 90}px)`, opacity: 0 }], { duration: 520 + Math.random() * 380, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'both' }); a.onfinish = a.oncancel = () => d.remove(); }
}
```

Stamper markup and style. `--u` is the stamp's shorter side in pixels. The photo, stamp and stamper share one grid cell.

```html
<div class="stamper" hidden aria-hidden="true"><svg viewBox="0 0 100 156"><defs><linearGradient id="wd"><stop offset="0" stop-color="#7a3d17"/><stop offset=".35" stop-color="#d98d4c"/><stop offset="1" stop-color="#6b3212"/></linearGradient><linearGradient id="br"><stop offset="0" stop-color="#9a6a10"/><stop offset=".35" stop-color="#ffe59a"/><stop offset="1" stop-color="#8a5b0c"/></linearGradient></defs><ellipse cx="54" cy="142" rx="46" ry="15" fill="#4a210a66"/><path d="M20 134q0-12 14-16h32q14 4 14 16a30 10 0 0 1-60 0z" fill="url(#br)"/><path d="M38 120c4-20-8-34-13-50h50c-5 16-17 30-13 50a12 5 0 0 1-24 0z" fill="url(#wd)"/><ellipse cx="50" cy="42" rx="38" ry="36" fill="url(#wd)"/><ellipse cx="38" cy="26" rx="13" ry="9" fill="#ffd9a6" opacity=".6"/></svg></div>
```

```css
#stampView>*{grid-area:1/1}.raw{border:1px solid #fff;box-shadow:0 6px 14px #3a040880;pointer-events:none}
.stamper{pointer-events:none;position:relative;z-index:2;will-change:transform;display:grid;place-items:center}
.stamper::before{content:"";position:absolute;inset:-3% -4%;border-radius:calc(var(--u)*.05);background:repeating-linear-gradient(94deg,#0000 0 9px,#5a2a1022 9px 11px,#0000 11px 23px),linear-gradient(#d99a56,#a9632c);box-shadow:inset 0 0 0 calc(var(--u)*.014) #7a421b,inset 0 calc(var(--u)*.03) 0 #f0be82,0 calc(var(--u)*.055) 0 #6e3914,0 calc(var(--u)*.085) 0 #c4202b,0 calc(var(--u)*.14) calc(var(--u)*.09) #30040899}
.stamper svg{position:relative;width:calc(var(--u)*.5);height:calc(var(--u)*.78);margin-top:calc(var(--u)*-.3);overflow:visible}
.chad{pointer-events:none;border-radius:50%;background:#fff;z-index:3;place-self:center}
```

### 8. Import order

Two photos are prepared at once, and each is stamped in the order picked:

```js
const slots = [], ready = files.map((f, i) => new Promise(ok => slots[i] = ok));
let next = 0;
const work = async () => {
  while (next < files.length) {
    const i = next++;
    try { slots[i](await prepare(files[i])); } catch { failed.push(files[i].name); slots[i](null); }
  }
};
work(); work();
for (const r of ready) { const photo = await r; if (photo) { add(photo); await stampAnimation(photo); } }
```

### 9. ZIP

Store files without compression, since pictures are already compressed. Each entry needs a CRC-32, the UTF-8 name flag (0x0800), a local header, and a central directory record. Test it by opening the result with a standard unzip tool.
